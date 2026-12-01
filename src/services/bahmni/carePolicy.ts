import { z } from "zod";
import { bahmniRequest } from "./http";

const schema = z.object({ patientUuid: z.string(), dead: z.boolean(), deathDate: z.string().nullish(), emergencyVisitTypeUuid: z.string(), reasonAttributeTypeUuid: z.string(), canRegisterEmergency: z.boolean(), guardedServices: z.array(z.string()) }).loose();
export type PatientCarePolicy = z.infer<typeof schema>;

export function getPatientCarePolicy(patientUuid: string): Promise<PatientCarePolicy> {
  return bahmniRequest(`/ws/rest/v1/eisidentity/care-policy?patientUuid=${encodeURIComponent(patientUuid)}`, { schema, cache: "no-store" });
}

export function emergencyVisitAuthorization(policy: PatientCarePolicy, visitTypeUuid: string, reason: string | undefined) {
  if (!policy.dead) return undefined;
  if (!policy.canRegisterEmergency || !policy.emergencyVisitTypeUuid || !policy.reasonAttributeTypeUuid || visitTypeUuid !== policy.emergencyVisitTypeUuid)
    throw new Error("Paciente fallecido. No se permite iniciar atención ambulatoria ni hospitalización. El ingreso de Urgencia requiere autorización.");
  const text = reason?.trim() ?? "";
  if (text.length < 10 || text.length > 500) throw new Error("Ingrese el motivo del ingreso de Urgencia, entre 10 y 500 caracteres.");
  return { attributeType: policy.reasonAttributeTypeUuid, reason: text };
}
