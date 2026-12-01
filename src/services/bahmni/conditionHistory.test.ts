import { afterEach, expect, it, vi } from "vitest";
import { getPatientConditionHistory } from "./conditionHistory";

afterEach(() => vi.restoreAllMocks());

const reply = (value: unknown, status = 200) => new Response(JSON.stringify(value), {
  status, headers: { "Content-Type": "application/json" },
});

it("retains the history provided by an installation with the legacy endpoint", async () => {
  const history = [{ conditions: [{ uuid: "legacy", status: "ACTIVE" }] }];
  const fetchMock = vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(reply(history));
  expect(await getPatientConditionHistory("fixture")).toEqual(history);
  expect(fetchMock).toHaveBeenCalledTimes(1);
});

it("reads native conditions from all pages when the old controller is missing", async () => {
  const fetchMock = vi.spyOn(globalThis, "fetch")
    .mockResolvedValueOnce(reply({ message: "No adapter for handler [org.openmrs.module.webservices.rest.web.v1_0.controller.UnknownResourceController@123]" }))
    .mockResolvedValueOnce(reply({
      results: [{
        uuid: "updated", condition: { nonCoded: "Condición sintética" }, clinicalStatus: "RESOLVED",
        previousVersion: { uuid: "original" }, onsetDate: "2026-12-01", voided: false,
      }], links: [{ rel: "next" }],
    }))
    .mockResolvedValueOnce(reply({
      results: [{ uuid: "coded", condition: { coded: { uuid: "concept", display: "Concepto" } },
        clinicalStatus: "ACTIVE", voided: false }],
    }));
  expect(await getPatientConditionHistory("fixture")).toEqual([
    { conditions: [expect.objectContaining({ uuid: "updated", status: "INACTIVE",
      conditionNonCoded: "Condición sintética", previousConditionUuid: "original", clinicalStatus: "RESOLVED" })] },
    { conditions: [expect.objectContaining({ uuid: "coded", status: "ACTIVE",
      concept: { uuid: "concept", display: "Concepto" } })] },
  ]);
  expect(String(fetchMock.mock.calls[1]?.[0])).toContain("/ws/rest/v1/condition?patientUuid=fixture&includeInactive=true");
  expect(String(fetchMock.mock.calls[2]?.[0])).toContain("startIndex=1");
});

it("surfaces authorization errors instead of showing an empty clinical history", async () => {
  const fetchMock = vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(reply({ message: "Forbidden" }, 403));
  await expect(getPatientConditionHistory("fixture")).rejects.toMatchObject({ status: 403 });
  expect(fetchMock).toHaveBeenCalledTimes(1);
});
