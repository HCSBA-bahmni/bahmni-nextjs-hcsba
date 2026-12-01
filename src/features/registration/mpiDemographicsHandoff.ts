import { normalizeChileRun, validateChileRun } from "@/config-compat/validators";
import type { IdentifierType } from "@/services/bahmni/metadata";
import { runFromForm } from "@/services/mpi/admission";
import type { PatientFormValues } from "@/types/bahmni";
import type { ConfirmedMpiIdentity } from "./MpiAdmissionGate";
import { runFromLegacyPrimaryIdentifier } from "./legacyPatientMigration";
import { mpiPatientMatchesIdentifier, normalizedMpiIdentifier, type MpiIdentifier } from "@/services/mpi/identifiers";
import type { IdentityCapabilities } from "@/services/mpi/localIdentity";

export const MPI_DEMOGRAPHICS_HANDOFF_TTL_MS = 5 * 60 * 1000;
export const mpiDemographicsHandoffKey = (uuid: string, actorUuid: string, locationUuid: string) => ["mpi-demographics-handoff", uuid, actorUuid, locationUuid] as const;
export interface MpiDemographicsHandoff { patientUuid: string; receivedAt: number; identity: ConfirmedMpiIdentity }

export function nipForMpiDemographics(original: Partial<PatientFormValues>, current: Partial<PatientFormValues>, types: IdentifierType[], mapping: IdentityCapabilities["identifierMap"]): MpiIdentifier | undefined {
  const name = mapping.find(entry => entry.teiTypeCode === "08")?.name;
  const type = types.find(type => (type.name ?? type.display) === name);
  if (!type) return undefined;
  const documents = (values: Partial<PatientFormValues>) => [...(values.additionalIdentifiers ?? []), { identifierTypeUuid: values.identifierTypeUuid, identifier: values.identifier, voided: false }]
    .filter(document => !document.voided && document.identifierTypeUuid === type.uuid && document.identifier);
  const before = documents(original), after = documents(current);
  if (before.length !== 1 || after.length !== 1 || before[0]!.identifier !== after[0]!.identifier) return undefined;
  try { return normalizedMpiIdentifier({ type: "NIP", value: before[0]!.identifier! }); } catch { return undefined; }
}

/** Consultation may use a verified historical RUN without promoting or editing the document. */
export function runForMpiDemographics(original: Partial<PatientFormValues>, current: Partial<PatientFormValues>, types: IdentifierType[]): string | undefined {
  const originalRun = runFromForm(original, types);
  const currentRun = runFromForm(current, types);
  if (originalRun) return currentRun && normalizeChileRun(currentRun) === normalizeChileRun(originalRun) ? currentRun : undefined;
  const primary = types.find(type => type.uuid === original.identifierTypeUuid);
  const legacyRun = primary?.primary ? runFromLegacyPrimaryIdentifier(original.identifier) : undefined;
  if (!legacyRun || current.identifier !== original.identifier) return undefined;
  if (currentRun && normalizeChileRun(currentRun) !== normalizeChileRun(legacyRun)) return undefined;
  return legacyRun;
}

export function makeMpiDemographicsHandoff(patientUuid: string, identity: ConfirmedMpiIdentity | undefined, now = Date.now()): MpiDemographicsHandoff | undefined {
  if (!patientUuid || !identity?.patient) return undefined;
  const identifier = identity.identifier ?? (identity.run && validateChileRun(identity.run) ? { type: "RUN" as const, value: identity.run } : undefined);
  if (!identifier || !mpiPatientMatchesIdentifier(identity.patient, identifier)) return undefined;
  return { patientUuid, identity, receivedAt: now };
}

export function validMpiDemographicsHandoff(pending: MpiDemographicsHandoff | undefined, patientUuid: string, original: Partial<PatientFormValues>, types: IdentifierType[], now = Date.now(), mapping: IdentityCapabilities["identifierMap"] = []): ConfirmedMpiIdentity | undefined {
  if (!pending || pending.patientUuid !== patientUuid || !Number.isFinite(pending.receivedAt)) return undefined;
  const age = now - pending.receivedAt;
  if (age < 0 || age > MPI_DEMOGRAPHICS_HANDOFF_TTL_MS) return undefined;
  if (pending.identity.identifier?.type === "NIP") {
    const local = nipForMpiDemographics(original, original, types, mapping);
    return local?.value === pending.identity.identifier.value ? pending.identity : undefined;
  }
  const run = runForMpiDemographics(original, original, types);
  return run && normalizeChileRun(run) === normalizeChileRun(pending.identity.run ?? "") ? pending.identity : undefined;
}
