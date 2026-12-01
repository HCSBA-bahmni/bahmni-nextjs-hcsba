import { z } from "zod";
import { bahmniRequest, queryString } from "./http";

const terminologyConcept = z.object({ conceptSystem: z.string(), conceptUuid: z.string(), conceptName: z.string() }).loose();
export interface FormValueSetOption { value: string; label: string }

/** bahmni-form-controls Util.getAnswers + Util.formatConcepts, through OpenMRS. */
export async function getFormValueSet(valueSetUrl: string, term = "", limit = 30): Promise<FormValueSetOption[]> {
  // Legacy interpolates this already-escaped URL into the request query. Decode
  // its existing escaping once before URLSearchParams encodes the parameter.
  const url = decodeURIComponent(valueSetUrl);
  const concepts = await bahmniRequest(`/ws/rest/v1/terminologyServices/getObservationValueSet${queryString({ valueSetUrl: url, term, limit })}`, { schema: z.array(terminologyConcept) });
  return concepts.map((concept) => ({ value: `${concept.conceptSystem}/${concept.conceptUuid}`, label: concept.conceptName }));
}
