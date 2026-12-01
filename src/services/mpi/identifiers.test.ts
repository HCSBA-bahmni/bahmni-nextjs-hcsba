import { describe, expect, it } from "vitest";
import { mpiIdentifierToken, mpiPatientMatchesIdentifier, normalizedMpiIdentifier, MPI_IDENTIFIER_SYSTEMS } from "./identifiers";

describe("typed national identifiers", () => {
  it("does not attribute a maternal or other typed document to the queried person", () => {
    for (const code of ["03", "05", "07"]) {
      expect(mpiPatientMatchesIdentifier({ resourceType: "Patient", identifier: [{ system: MPI_IDENTIFIER_SYSTEMS.RUN, value: "12345678-5", type: { coding: [{ code }] } }] }, { type: "RUN", value: "12345678-5" })).toBe(false);
    }
    expect(mpiPatientMatchesIdentifier({ resourceType: "Patient", identifier: [{ system: "urn:hcsba:mpi:document:03", value: "12345678-5" }] }, { type: "RUN", value: "12345678-5" })).toBe(false);
  });
  it("recognizes the declared TEI type alongside coding from another vocabulary", () => {
    expect(mpiPatientMatchesIdentifier({ resourceType: "Patient", identifier: [{ value: "12345678-5", type: { coding: [{ system: "https://hl7chile.cl/fhir/ig/clcore/CodeSystem/CSTipoIdentificador", code: "01" }, { system: "http://terminology.hl7.org/CodeSystem/v2-0203", code: "NI" }] } }] }, { type: "RUN", value: "12345678-5" })).toBe(true);
  });
  it("normalizes RUN but accepts NIP without applying RUN checksum", () => {
    expect(normalizedMpiIdentifier({ type: "RUN", value: "12.345.678-5" })).toEqual({ type: "RUN", value: "12345678-5" });
    expect(mpiIdentifierToken({ type: "NIP", value: " nip-ab12 " })).toBe(MPI_IDENTIFIER_SYSTEMS.NIP + "|NIP-AB12");
    expect(() => normalizedMpiIdentifier({ type: "RUN", value: "12345678-6" })).toThrow();
    expect(() => normalizedMpiIdentifier({ type: "NIP", value: "foo|bar" })).toThrow();
  });
  it("never recognizes a RUN response as the queried NIP, even with equal text", () => {
    const value = "12345678-5";
    const patient = { resourceType: "Patient" as const, identifier: [{ system: MPI_IDENTIFIER_SYSTEMS.RUN, value }] };
    expect(mpiPatientMatchesIdentifier(patient, { type: "NIP", value })).toBe(false);
    expect(mpiPatientMatchesIdentifier({ ...patient, identifier: [{ system: MPI_IDENTIFIER_SYSTEMS.NIP, value }] }, { type: "RUN", value })).toBe(false);
    expect(mpiPatientMatchesIdentifier({ ...patient, identifier: [{ system: MPI_IDENTIFIER_SYSTEMS.NIP, value }] }, { type: "NIP", value })).toBe(true);
  });
});
