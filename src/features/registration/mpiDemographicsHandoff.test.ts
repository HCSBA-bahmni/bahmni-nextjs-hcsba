import { describe, expect, it } from "vitest";
import type { IdentifierType } from "@/services/bahmni/metadata";
import type { PatientFormValues } from "@/types/bahmni";
import { makeMpiDemographicsHandoff, mpiDemographicsHandoffKey, MPI_DEMOGRAPHICS_HANDOFF_TTL_MS, runForMpiDemographics, validMpiDemographicsHandoff } from "./mpiDemographicsHandoff";

const types: IdentifierType[] = [{ uuid: "clinical", name: "Patient Identifier", primary: true, identifierSources: [] }, { uuid: "run", name: "RUN", identifierSources: [] }];
const legacy: Partial<PatientFormValues> = { uuid: "chart-a", identifier: "RUT*12345678-5", identifierTypeUuid: "clinical", additionalIdentifiers: [] };
const identity = { run: "12345678-5", source: "minsal", patient: { resourceType: "Patient" as const, identifier: [{ value: "12345678-5" }] } };

describe("demographic handoff to an existing chart", () => {
  it("binds the proposal to the exact chart and historical RUN without editing its document", () => {
    const original = structuredClone(legacy);
    const pending = makeMpiDemographicsHandoff("chart-a", identity, 100);
    expect(validMpiDemographicsHandoff(pending, "chart-a", legacy, types, 101)).toEqual(identity);
    expect(legacy).toEqual(original);
    expect(runForMpiDemographics(legacy, legacy, types)).toBe("12345678-5");
  });
  it("rejects another chart, another RUN, expired or future proposals", () => {
    const pending = makeMpiDemographicsHandoff("chart-a", identity, 100)!;
    expect(validMpiDemographicsHandoff(pending, "chart-b", legacy, types, 101)).toBeUndefined();
    expect(validMpiDemographicsHandoff(pending, "chart-a", { ...legacy, identifier: "RUT*11111111-1" }, types, 101)).toBeUndefined();
    expect(validMpiDemographicsHandoff(pending, "chart-a", legacy, types, 101 + MPI_DEMOGRAPHICS_HANDOFF_TTL_MS)).toBeUndefined();
    expect(validMpiDemographicsHandoff(pending, "chart-a", legacy, types, 99)).toBeUndefined();
  });
  it("does not reuse a response whose returned RUN differs from the request", () => {
    expect(makeMpiDemographicsHandoff("chart-a", { ...identity, patient: { ...identity.patient, identifier: [{ value: "11111111-1" }] } })).toBeUndefined();
    expect(makeMpiDemographicsHandoff("chart-a", undefined)).toBeUndefined();
  });
  it("does not consult a changed or removed RUN or an unrelated clinical number", () => {
    const formal = { ...legacy, identifier: "HCSBA100001", additionalIdentifiers: [{ identifierTypeUuid: "run", identifier: "12345678-5" }] };
    expect(runForMpiDemographics(formal, { ...formal, additionalIdentifiers: [] }, types)).toBeUndefined();
    expect(runForMpiDemographics(legacy, { ...legacy, identifier: "RUT*11111111-1" }, types)).toBeUndefined();
    expect(runForMpiDemographics(legacy, { ...legacy, additionalIdentifiers: [{ identifierTypeUuid: "run", identifier: "11111111-1" }] }, types)).toBeUndefined();
    expect(runForMpiDemographics({ ...legacy, identifier: "HCSBA12345678-5" }, { ...legacy, identifier: "HCSBA12345678-5" }, types)).toBeUndefined();
  });
  it("keeps the in-memory proposal scoped to the operator and location", () => {
    expect(mpiDemographicsHandoffKey("chart-a", "operator-a", "location-a")).not.toEqual(mpiDemographicsHandoffKey("chart-a", "operator-b", "location-a"));
    expect(mpiDemographicsHandoffKey("chart-a", "operator-a", "location-a")).not.toEqual(mpiDemographicsHandoffKey("chart-a", "operator-a", "location-b"));
  });
});
