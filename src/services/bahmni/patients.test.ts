import { afterEach, describe, expect, it, vi } from "vitest";
import { isPatientImageDataUrl, normalizePatientSearchResult, patientImageUrl, patientSummaryFromProfile, savePatient } from "./patients";
afterEach(() => vi.unstubAllGlobals());

describe("confirmed clinical save", () => {
  it("treats an HTML 400 conversion error as an unconfirmed write without retrying", async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response("<html>Unable to convert object into response content</html>", { status: 400, headers: { "Content-Type": "text/html" } }));
    vi.stubGlobal("fetch", fetchMock);
    await expect(savePatient({ givenName: "QA", familyName: "MPI", gender: "F", attributes: {}, relationships: [] })).rejects.toMatchObject({ status: 502, payload: { code: "PATIENT_SAVE_NOT_CONFIRMED", upstreamStatus: 400 } });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
  const values = { uuid: "synthetic", givenName: "QA", familyName: "MPI", gender: "F", attributes: {}, relationships: [] };
  it.each([{ stackTrace: [], message: "SQL constraint violation" }, {}, { uuid: "another-patient" }])("rejects an unconfirmed HTTP 200 response", async body => {
    const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify(body), { status: 200, headers: { "Content-Type": "application/json" } }));
    vi.stubGlobal("fetch", fetchMock);
    await expect(savePatient(values)).rejects.toMatchObject({ status: 502, payload: { code: "PATIENT_SAVE_NOT_CONFIRMED" } });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
  it("accepts the native patient envelope and the legacy UUID response", async () => {
    for (const body of [{ patient: { uuid: "synthetic" } }, { uuid: "synthetic" }]) {
      vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(JSON.stringify(body), { status: 200, headers: { "Content-Type": "application/json" } })));
      await expect(savePatient(values)).resolves.toEqual(body);
    }
  });
});

describe("patient search response", () => {
  it("normalizes the Bahmni search wire format", () => {
    expect(normalizePatientSearchResult({ uuid: "p1", identifier: "12-3", name: "Ana Pérez", age: "36", customAttribute: '{"phoneNumber":"555"}', addressFieldValue: '{"cityVillage":"Santiago"}' })).toMatchObject({ uuid: "p1", identifier: "12-3", givenName: "Ana", familyName: "Pérez", phoneNumber: "555", address: "Santiago" });
  });
});

describe("patient image", () => {
  it("builds the authenticated OpenMRS image URL", () => {
    expect(patientImageUrl("patient/1", "refresh-token")).toBe("/openmrs/ws/rest/v1/patientImage?patientUuid=patient%2F1&q=refresh-token");
  });

  it("normalizes a full patient profile for biometric candidate review", () => {
    expect(patientSummaryFromProfile({ patient: { uuid: "p1", identifiers: [{ identifier: "RUN-1", preferred: true }] }, person: { gender: "F", names: [{ givenName: "Ana", familyName: "Pérez", preferred: true }], addresses: [{ cityVillage: "Santiago" }] } }, "fallback")).toMatchObject({ uuid: "p1", identifier: "RUN-1", givenName: "Ana", familyName: "Pérez", gender: "F", address: "Santiago" });
  });

  it("distinguishes a newly captured image from the persisted image URL", () => {
    expect(isPatientImageDataUrl("data:image/jpeg;base64,QUJD")).toBe(true);
    expect(isPatientImageDataUrl(patientImageUrl("p1"))).toBe(false);
  });
});
