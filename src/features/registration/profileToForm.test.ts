import { describe, expect, it } from "vitest";
import { profileToForm } from "@/pages/registration/patient/[patientUuid]";
import { toPatientProfilePayload } from "./mappers";

describe("edit patient profile mapping", () => {
  it("does not restore voided identifiers, nationality rows or relationships while saving MPI data", () => {
    const form = profileToForm({ patient: { person: { names: [], attributes: [{ uuid: "active-nat", attributeType: { uuid: "nationality" }, value: "chile" }, { uuid: "voided-nat", attributeType: { uuid: "nationality" }, value: "old", voided: true }] }, identifiers: [{ uuid: "voided-id", identifier: "old", preferred: true, voided: true }, { uuid: "active-id", identifier: "current", identifierType: { uuid: "clinical" } }] }, relationships: [{ uuid: "voided-link", relationshipType: { uuid: "maternal" }, personA: { uuid: "mother" }, personB: { uuid: "child" }, voided: true }] }, "child", []);
    expect(form.identifierUuid).toBe("active-id");
    expect(form.attributes).toEqual({ nationality: "chile" });
    expect(form.attributeUuids).toEqual({ nationality: "active-nat" });
    expect(form.relationships).toEqual([]);
  });
  it("preserves mother and child endpoints when saving from the child's chart", () => {
    const form = profileToForm({ patient: { person: { names: [{ givenName: "QA", familyName: "Newborn" }] }, identifiers: [] }, relationships: [{ uuid: "maternal-link", relationshipType: { uuid: "maternal" }, personA: { uuid: "mother", display: "QA mother" }, personB: { uuid: "child" } }] }, "child", []);
    const payload = toPatientProfilePayload({ givenName: "QA", familyName: "Newborn", gender: "U", attributes: {}, relationships: [], ...form });
    expect(payload.relationships).toEqual([{ uuid: "maternal-link", relationshipType: { uuid: "maternal" }, personA: { uuid: "mother" }, personB: { uuid: "child" }, voided: false }]);
  });
  it("preserves the OpenMRS location of every existing identifier", () => {
    const result = profileToForm({
      patient: {
        uuid: "patient-1",
        person: { names: [{ givenName: "Persona", familyName: "Prueba" }], attributes: [] },
        identifiers: [
          { uuid: "primary-id", identifier: "HCSBA100", preferred: true, identifierType: { uuid: "clinical" }, location: { uuid: "original-location" } },
          { uuid: "run-id", identifier: "12345678-5", preferred: false, identifierType: { uuid: "run" }, location: "document-location" },
        ],
      },
      relationships: [],
    }, "patient-1", []);

    expect(result.locationUuid).toBe("original-location");
    expect(result.additionalIdentifiers).toEqual([
      expect.objectContaining({ uuid: "run-id", locationUuid: "document-location" }),
    ]);
  });
});
