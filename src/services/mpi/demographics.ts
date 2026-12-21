import type { ConceptAnswer, PersonAttributeType } from "@/services/bahmni/metadata";
import type { PatientFormValues } from "@/types/bahmni";
import { DateTime } from "luxon";

/** Validates an explicit MPI death confirmation without inventing or shifting its civil date. */
export function confirmedMpiDeath(patient: Record<string, unknown> | undefined, birthDate?: string, today = DateTime.now().setZone("America/Santiago").toISODate()!) {
  if (!patient || (!patient.deceasedDateTime && patient.deceasedBoolean !== true)) throw new Error("MPI no confirmó el fallecimiento. Vuelva a consultar la identidad.");
  const raw = patient.deceasedDateTime;
  const date = mpiDeathDate(raw);
  if (raw !== undefined && raw !== null && (!date || typeof patient.deceasedBoolean === "boolean")) throw new Error("MPI informó una fecha o condición de fallecimiento incompatible. Solicite revisión antes de guardar.");
  if (date && (date > today || Boolean(birthDate && date < birthDate))) throw new Error("La fecha de defunción MPI no puede ser futura ni anterior al nacimiento.");
  return { dead: true as const, ...(date ? { deathDate: date } : {}) };
}

export const NATIONALITY_EXTENSION = "https://hl7chile.cl/fhir/ig/clcore/StructureDefinition/CodigoPaises";
export const COUNTRY_SYSTEM = "https://hl7chile.cl/fhir/ig/clcore/CodeSystem/CodPais";

export function nationalityAnswerCode(answer: ConceptAnswer): string | undefined {
  const codes = [...new Set((answer.mappings ?? []).flatMap(mapping => {
    const term = mapping.conceptReferenceTerm;
    const code = term?.conceptSource?.name === "EIS-820" ? /^ISO3166-1-(\d{3})$/.exec(term.code ?? "")?.[1] : undefined;
    return code ? [code] : [];
  }))];
  return codes.length === 1 ? codes[0] : undefined;
}

/** Use the civil date reported by the source, including its offset; OpenMRS stores a date. */
export function mpiDeathDate(value: unknown): string | undefined {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}(?:T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2}))?$/.test(value)) return undefined;
  const day = value.slice(0, 10);
  const date = new Date(`${day}T00:00:00Z`);
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === day
    && (value.length === 10 || Number.isFinite(Date.parse(value))) ? day : undefined;
}

/** A missing/invalid date never turns an explicit deceased flag into an alive patient. */
export function mpiDeceasedStatus(patient?: Record<string, unknown>) {
  const date = mpiDeathDate(patient?.deceasedDateTime);
  return { dead: patient?.deceasedBoolean === true || Boolean(patient?.deceasedDateTime), date };
}

export interface MpiDemographicsResult {
  patch: Partial<PatientFormValues>;
  messages: string[];
}

/** Missing MPI fields never clear local data. A known local nationality always wins. */
export function mergeMpiDemographics(
  patient: Record<string, unknown> | undefined,
  current: Partial<PatientFormValues>,
  attributeTypes: PersonAttributeType[],
  answersByConcept: Record<string, ConceptAnswer[]>,
): MpiDemographicsResult {
  const patch: Partial<PatientFormValues> = {};
  const messages: string[] = [];
  if (!patient) return { patch, messages };
  const nationality = attributeTypes.find(type => (type.name ?? type.display) === "nationality");
  const answers = answersByConcept[nationality?.concept?.uuid ?? ""] ?? [];
  const local = nationality ? current.attributes?.[nationality.uuid] : undefined;
  const localAnswer = answers.find(answer => answer.uuid === local);
  const localKnown = Boolean(local && (!localAnswer || nationalityAnswerCode(localAnswer) !== "999"));
  const extensions = Array.isArray(patient.extension) ? patient.extension as { url?: string; valueCodeableConcept?: { coding?: { system?: string; code?: string }[] } }[] : [];
  const codes = [...new Set(extensions.filter(extension => extension?.url === NATIONALITY_EXTENSION)
    .flatMap(extension => extension.valueCodeableConcept?.coding ?? [])
    .filter(coding => coding?.system === COUNTRY_SYSTEM).map(coding => coding.code).filter((code): code is string => Boolean(code)))];
  if (localKnown) messages.push("Se conserva la nacionalidad registrada localmente.");
  else {
    if (nationality && localAnswer && nationalityAnswerCode(localAnswer) === "999") {
      patch.attributes = { ...current.attributes, [nationality.uuid]: "" };
    }
    if (codes.length === 1 && codes[0] !== "999") {
      const matches = answers.filter(answer => nationalityAnswerCode(answer) === codes[0]);
      if (nationality && matches.length === 1) {
        patch.attributes = { ...current.attributes, [nationality.uuid]: matches[0]!.uuid };
        messages.push(`Nacionalidad desde MPI: ${matches[0]!.display ?? matches[0]!.name ?? codes[0]}.`);
      } else messages.push("No se pudo traducir la nacionalidad MPI al catálogo local. Selecciónela con el documento presentado.");
    } else messages.push(codes.length > 1 ? "MPI informó nacionalidades incompatibles. Revise el documento presentado." : "MPI no informó una nacionalidad conocida. Complete el campo local.");
  }
  const rawDate = patient.deceasedDateTime;
  const hasDate = rawDate !== undefined && rawDate !== null;
  const date = mpiDeathDate(rawDate);
  if (hasDate && !date) messages.push("La fecha de defunción MPI no es una fecha completa válida. Revísela antes de guardar.");
  if (hasDate && typeof patient.deceasedBoolean === "boolean") messages.push("MPI informó dos campos de fallecimiento incompatibles. Revise la condición y fecha de defunción.");
  if (hasDate || patient.deceasedBoolean === true) {
    patch.dead = true;
    if (!current.causeOfDeathUuid && !current.causeOfDeathNonCoded) patch.causeOfDeathNonCoded = "Causa no informada por MPI";
    if (date && !current.deathDate) patch.deathDate = date;
    if (date && current.deathDate && date !== current.deathDate) messages.push("La fecha de defunción MPI difiere de la local. Se conserva la fecha local para su revisión.");
    messages.push(`Paciente fallecido según MPI${date ? `. Fecha de defunción: ${date}` : ". MPI no informó una fecha de defunción válida"}.`);
  } else if (current.dead && patient.deceasedBoolean === false) {
    messages.push("MPI difiere del fallecimiento local. Se conserva el dato local; revise la documentación antes de corregirlo.");
  }
  return { patch, messages };
}
