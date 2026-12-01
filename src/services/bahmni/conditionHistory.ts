import { z } from "zod";
import { BahmniApiError, bahmniRequest, queryString } from "./http";

const legacyHistory = z.array(z.record(z.string(), z.unknown()));
const legacyMissing = z.object({ message: z.string() });
const reference = z.object({ uuid: z.string(), display: z.string().optional() }).loose();
const conditionSchema = z.object({
  uuid: z.string(),
  condition: z.object({
    coded: reference.nullish(),
    nonCoded: z.string().nullish(),
  }),
  clinicalStatus: z.string(),
  onsetDate: z.string().nullish(),
  endDate: z.string().nullish(),
  previousVersion: reference.nullish(),
  additionalDetail: z.string().nullish(),
  auditInfo: z.object({ creator: reference.nullish() }).nullish(),
  voided: z.boolean(),
});

const conditionPage = z.object({
  results: z.array(conditionSchema),
  links: z.array(z.object({ rel: z.string() })).optional(),
});

const statusLabels: Record<string, string> = {
  RECURRENCE: "ACTIVE",
  RELAPSE: "ACTIVE",
  REMISSION: "HISTORY_OF",
  RESOLVED: "INACTIVE",
};

function toLegacyRow(condition: z.infer<typeof conditionSchema>) {
  return {
    conditions: [{
      uuid: condition.uuid,
      concept: condition.condition.coded ?? undefined,
      conditionNonCoded: condition.condition.nonCoded ?? undefined,
      status: statusLabels[condition.clinicalStatus] ?? condition.clinicalStatus,
      clinicalStatus: condition.clinicalStatus,
      onSetDate: condition.onsetDate ?? undefined,
      endDate: condition.endDate ?? undefined,
      additionalDetail: condition.additionalDetail ?? undefined,
      creator: condition.auditInfo?.creator?.display,
      previousConditionUuid: condition.previousVersion?.uuid,
      voided: condition.voided,
    }],
  };
}

export async function getPatientConditionHistory(patientUuid: string): Promise<Record<string, unknown>[]> {
  try {
    const legacyResponse = await bahmniRequest<unknown>(`/ws/rest/emrapi/conditionhistory${queryString({ patientUuid })}`);
    const parsed = legacyHistory.safeParse(legacyResponse);
    if (parsed.success) return parsed.data;
    const body = legacyMissing.safeParse(legacyResponse);
    // This REST runtime serializes the exception for a removed controller as HTTP 200.
    if (!body.success || !/^No adapter for handler .*\.UnknownResourceController\b/.test(body.data.message)) {
      return legacyHistory.parse(legacyResponse);
    }
  } catch (error) {
    if (!(error instanceof BahmniApiError) || error.status !== 404) throw error;
  }

  const conditions: ReturnType<typeof toLegacyRow>[] = [];
  let startIndex = 0;
  for (;;) {
    const page = await bahmniRequest(`/ws/rest/v1/condition${queryString({ patientUuid, includeInactive: true, v: "full", limit: 100, startIndex })}`, { schema: conditionPage });
    conditions.push(...page.results.map(toLegacyRow));
    if (!page.links?.some((link) => link.rel === "next")) return conditions;
    if (page.results.length === 0) throw new Error("OpenMRS no pudo completar la paginación de condiciones.");
    startIndex += page.results.length;
  }
}
