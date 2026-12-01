import { describe, expect, it } from "vitest";
import { emergencyVisitAuthorization, type PatientCarePolicy } from "./carePolicy";

const policy: PatientCarePolicy = { patientUuid: "p", dead: true, emergencyVisitTypeUuid: "urgent", reasonAttributeTypeUuid: "reason", canRegisterEmergency: true, guardedServices: [] };
describe("deceased emergency admission", () => {
  it("blocks ordinary care, missing privilege, missing metadata, and absent reason", () => {
    expect(() => emergencyVisitAuthorization(policy, "outpatient", "Motivo informado de prueba")).toThrow();
    expect(() => emergencyVisitAuthorization({ ...policy, canRegisterEmergency: false }, "urgent", "Motivo informado de prueba")).toThrow();
    expect(() => emergencyVisitAuthorization({ ...policy, reasonAttributeTypeUuid: "" }, "urgent", "Motivo informado de prueba")).toThrow();
    expect(() => emergencyVisitAuthorization(policy, "urgent", " ")).toThrow();
  });
  it("retains the configured attribute and reason only for authorized emergency", () => {
    expect(emergencyVisitAuthorization(policy, "urgent", "  Motivo informado de prueba  ")).toEqual({ attributeType: "reason", reason: "Motivo informado de prueba" });
    expect(emergencyVisitAuthorization({ ...policy, dead: false }, "outpatient", undefined)).toBeUndefined();
  });
});
