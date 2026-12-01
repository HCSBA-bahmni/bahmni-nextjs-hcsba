import { describe, expect, it } from "vitest";
import type { ConceptAnswer, PersonAttributeType } from "@/services/bahmni/metadata";
import { toPatientProfilePayload } from "@/features/registration/mappers";
import type { PatientFormValues } from "@/types/bahmni";
import { COUNTRY_SYSTEM, NATIONALITY_EXTENSION, confirmedMpiDeath, mergeMpiDemographics, mpiDeathDate } from "./demographics";

describe("explicit administrative confirmation of MPI death", () => {
  it("preserves a civil date across a timezone offset and allows missing dates without inventing one", () => {
    expect(confirmedMpiDeath({ deceasedDateTime: "2026-11-06T23:30:00-03:00" }, "1990-01-01", "2026-11-18")).toEqual({ dead: true, deathDate: "2026-11-06" });
    expect(confirmedMpiDeath({ deceasedBoolean: true })).toEqual({ dead: true });
  });
  it("rejects alive, incomplete, contradictory, future and pre-birth death dates", () => {
    for (const value of [{ deceasedBoolean: false }, {}, { deceasedDateTime: "2026-11" }, { deceasedDateTime: "2026-11-06", deceasedBoolean: false }, { deceasedDateTime: "2099-01-01" }, { deceasedDateTime: "1980-01-01" }]) {
      expect(() => confirmedMpiDeath(value, "1990-01-01", "2026-11-18")).toThrow();
    }
  });
});

const type: PersonAttributeType = { uuid: "nat-type", name: "nationality", concept: { uuid: "nat-set" } };
const answer = (uuid: string, code: string, display: string): ConceptAnswer => ({ uuid, display, mappings: [{ conceptReferenceTerm: { code: `ISO3166-1-${code}`, conceptSource: { name: "EIS-820" } } }] });
const answers = [answer("cl", "152", "Chilena"), answer("pe", "604", "Peruana"), answer("unknown", "999", "Desconocida")];
const catalog = { "nat-set": answers };
const mpi = (code: string) => ({ extension: [{ url: NATIONALITY_EXTENSION, valueCodeableConcept: { coding: [{ system: COUNTRY_SYSTEM, code }] } }] });
const merge = (patient: Record<string, unknown>, current: Partial<PatientFormValues> = {}) => mergeMpiDemographics(patient, current, [type], catalog);

describe("MPI demographics and the native patient profile contract", () => {
  it("maps country codes through EIS mappings even when display names differ", () => {
    expect(merge(mpi("152")).patch).toEqual({ attributes: { "nat-type": "cl" } });
  });
  it("keeps a locally recorded nationality when MPI reports a different or unknown country", () => {
    for (const code of ["604", "999"]) expect(merge(mpi(code), { attributes: { "nat-type": "cl", phone: "unchanged" } }).patch).toEqual({});
  });
  it("fills an unknown local nationality and keeps unrelated attributes", () => {
    expect(merge(mpi("604"), { attributes: { "nat-type": "unknown", phone: "unchanged" } }).patch.attributes).toEqual({ "nat-type": "pe", phone: "unchanged" });
  });
  it("leaves code 999 unfilled rather than pretending it is a known nationality", () => {
    expect(merge(mpi("999")).patch).toEqual({});
    expect(merge(mpi("999"), { attributes: { "nat-type": "unknown" } }).patch.attributes).toEqual({ "nat-type": "" });
  });
  it("does not guess nationality from issuer country, country of origin, or another code system", () => {
    const patient = { identifier: [{ type: { extension: mpi("152").extension } }], extension: [
      { url: "country-of-origin", valueCodeableConcept: { coding: [{ system: COUNTRY_SYSTEM, code: "152" }] } },
      { url: NATIONALITY_EXTENSION, valueCodeableConcept: { coding: [{ system: "other", code: "152" }] } },
    ] };
    expect(merge(patient).patch).toEqual({});
  });
  it("rejects an ambiguous mapping rather than picking the first concept", () => {
    const result = mergeMpiDemographics(mpi("152"), {}, [type], { "nat-set": [...answers, answer("duplicate", "152", "Duplicate")] });
    expect(result.patch).toEqual({}); expect(result.messages.join(" ")).toContain("No se pudo traducir");
  });
  it("keeps an existing value even when its concept is not in the current catalogue", () => {
    expect(merge(mpi("152"), { attributes: { "nat-type": "retired-local" } }).patch).toEqual({});
  });
  it("preserves the source civil date instead of moving it across midnight", () => {
    expect(merge({ deceasedDateTime: "2026-11-06T23:30:00-03:00" }).patch).toMatchObject({ dead: true, deathDate: "2026-11-06" });
  });
  it("records deceased without inventing a date", () => {
    expect(merge({ deceasedBoolean: true }).patch).toMatchObject({ dead: true });
    expect(merge({ deceasedBoolean: true }).patch.causeOfDeathNonCoded).toBe("Causa no informada por MPI");
    expect(merge({ deceasedBoolean: true }, { causeOfDeathUuid: "local-cause" }).patch.causeOfDeathNonCoded).toBeUndefined();
    expect(merge({ deceasedBoolean: true }, { causeOfDeathNonCoded: "Causa local" }).patch.causeOfDeathNonCoded).toBeUndefined();
    expect(merge({ deceasedDateTime: "2026-11" }).patch).toMatchObject({ dead: true });
  });
  it("preserves local death data on missing, false, or conflicting MPI data", () => {
    const local = { dead: true, deathDate: "2026-10-01" };
    expect(merge({}, local).patch).toEqual({});
    expect(merge({ deceasedBoolean: false }, local).patch).toEqual({});
    expect(merge({ deceasedDateTime: "2026-11-06" }, local).patch).toMatchObject({ dead: true });
    expect(merge({ deceasedDateTime: "2026-11-06" }, local).messages.join(" ")).toContain("Se conserva la fecha local");
  });
  it.each(["2026-02-30", "2026-13-01", "2026", "nonsense", "2026-11-06T99:00:00Z", null])("does not invent a date from %s", value => {
    expect(mpiDeathDate(value)).toBeUndefined();
  });
  it("writes concept UUID, dead and deathDate using the existing Bahmni contract", () => {
    const initial: PatientFormValues = { uuid: "synthetic", givenName: "QA", familyName: "MPI", gender: "F", birthDate: "1990-01-01", relationships: [], attributes: { "nat-type": "pe", unrelated: "preserve" }, attributeUuids: { "nat-type": "attribute-row" }, dead: false };
    const merged = merge({ ...mpi("152"), deceasedDateTime: "2026-11-06" }, initial);
    const person = toPatientProfilePayload({ ...initial, ...merged.patch }).patient.person;
    expect(person).toMatchObject({ uuid: "synthetic", dead: true, deathDate: "2026-11-06", attributes: [{ uuid: "attribute-row", attributeType: { uuid: "nat-type" }, value: "pe", voided: false }, { attributeType: { uuid: "unrelated" }, value: "preserve", voided: false }] });
  });
});
