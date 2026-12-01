import { afterEach, describe, expect, it, vi } from "vitest";
import { searchAddressEntries } from "./address";

afterEach(() => vi.unstubAllGlobals());

describe("address hierarchy runtime contract", () => {
  it("accepts nullable hierarchy IDs and the root's null parent returned by HCSBA", async () => {
    const response = [{ uuid: "region", name: "METROPOLITANA", userGeneratedId: null, addressField: "stateProvince", parent: { uuid: "country", name: "CHILE", userGeneratedId: null, addressField: "country", parent: null } }];
    const fetchMock = vi.fn(async (input: RequestInfo | URL) => { void input; return Response.json(response); });
    vi.stubGlobal("fetch", fetchMock);
    await expect(searchAddressEntries("stateProvince", "Metro", "country")).resolves.toEqual(response);
    const url = new URL(String(fetchMock.mock.calls[0]?.[0]), "https://hcsba.local");
    expect(url.searchParams.get("parentUuid")).toBe("country");
  });
});
