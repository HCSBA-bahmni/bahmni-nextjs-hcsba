import { describe, expect, it } from "vitest";
import { dispositionWire } from "./disposition";

describe("legacy disposition note write contract", () => {
  it("does not send REST Concept.name objects to the encounter String field", () => {
    const input = { code: "ADMIT", conceptName: "Admit Patient", additionalObs: [{ concept: { uuid: "note", name: { name: "Disposition Note" }, links: [] }, value: "Synthetic admission", voided: false }] };
    expect(dispositionWire(input)).toEqual({ code: "ADMIT", conceptName: "Admit Patient", additionalObs: [{ concept: { uuid: "note" }, value: "Synthetic admission", voided: false }] });
    expect(input.additionalObs[0]?.concept.name).toEqual({ name: "Disposition Note" });
  });

  it("preserves observation UUIDs, dates, void flags and reasons for an edited note", () => {
    const note = { uuid: "note-obs", concept: { uuid: "note", name: "Disposition Note" }, value: "", voided: true, voidReason: "Cleared", observationDateTime: "2026-10-30T10:00:00Z" };
    expect(dispositionWire({ code: "ADMIT", voided: true, additionalObs: [note] })).toEqual({ code: "ADMIT", voided: true, additionalObs: [{ ...note, concept: { uuid: "note" } }] });
  });

  it("omits a new empty note but keeps the existing note to void", () => {
    expect(dispositionWire({ code: "ADMIT", additionalObs: [{ concept: { uuid: "note" }, value: "", voided: true }] })?.additionalObs).toEqual([]);
    expect(dispositionWire(undefined)).toBeUndefined();
    expect(dispositionWire({ additionalObs: [{ concept: { uuid: "note" }, value: "Unselected action" }] })).toBeUndefined();
  });
});
