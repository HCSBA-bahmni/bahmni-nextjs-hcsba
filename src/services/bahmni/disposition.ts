/**
 * DispositionController legacy sends UUID-only concept references for notes.
 * REST Concept.name is an object; the encounter DTO expects a String.
 * Keep observation identity/void metadata when editing or clearing a note.
 */
export function dispositionWire(value: unknown): Record<string, unknown> | undefined {
  if (!value || typeof value !== "object" || Array.isArray(value)) return undefined;
  const disposition = value as Record<string, unknown>;
  // A note alone is kept in the draft until an action is selected, as in legacy.
  if (!disposition.code && disposition.voided !== true) return undefined;
  const observations = Array.isArray(disposition.additionalObs) ? disposition.additionalObs as Array<Record<string, unknown>> : [];
  return {
    ...disposition,
    additionalObs: observations
      .filter((observation) => Boolean(observation.uuid) || (observation.value !== undefined && observation.value !== null && observation.value !== ""))
      .map((observation) => {
        const concept = observation.concept as { uuid?: string } | undefined;
        return { ...observation, concept: { uuid: concept?.uuid } };
      }),
  };
}
