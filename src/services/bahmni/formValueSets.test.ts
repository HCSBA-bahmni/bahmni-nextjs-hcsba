import { afterEach, describe, expect, it, vi } from "vitest";
import { getFormValueSet } from "./formValueSets";
afterEach(() => vi.unstubAllGlobals());
describe("Form2 configured terminology catalogs", () => {
  it("uses the legacy same-origin endpoint, decodes ECL once and keeps system/code identities", async () => {
    const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => { void input; void init; return Response.json([{ conceptSystem: "http://snomed.info/sct", conceptUuid: "195967001", conceptName: "asma" }]); });
    vi.stubGlobal("fetch", fetchMock);
    await expect(getFormValueSet("http://snomed.info/sct/449081005?fhir_vs=ecl/%3C%3C404684003", "asma", 40)).resolves.toEqual([{ value: "http://snomed.info/sct/195967001", label: "asma" }]);
    const url = new URL(String(fetchMock.mock.calls[0]?.[0]), "https://hcsba.local");
    expect(url.pathname).toBe("/openmrs/ws/rest/v1/terminologyServices/getObservationValueSet");
    expect(url.searchParams.get("valueSetUrl")).toBe("http://snomed.info/sct/449081005?fhir_vs=ecl/<<404684003");
    expect(url.searchParams.get("term")).toBe("asma");
    expect(url.searchParams.get("limit")).toBe("40");
    expect(fetchMock.mock.calls[0]?.[1]?.credentials).toBe("include");
  });
});
