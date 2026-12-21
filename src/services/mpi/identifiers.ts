import { formatChileRun, normalizeChileRun, validateChileRun } from "@/config-compat/validators";
import type { MpiPatient } from "./admission";

export const MPI_IDENTIFIER_SYSTEMS = { RUN: "urn:oid:2.16.840.1.113883.2.22.1.152.1", NIP: "urn:oid:2.16.840.1.113883.2.22.1.152.8" } as const;
export type MpiIdentifierType = keyof typeof MPI_IDENTIFIER_SYSTEMS;
export interface MpiIdentifier { type: MpiIdentifierType; value: string }

export function normalizedMpiIdentifier(identifier: MpiIdentifier): MpiIdentifier {
  if (identifier.type === "RUN") {
    if (!validateChileRun(identifier.value)) throw new Error("Ingrese un RUN válido con dígito verificador.");
    return { type: "RUN", value: formatChileRun(identifier.value) };
  }
  const value = identifier.value.trim().toUpperCase();
  if (identifier.type !== "NIP" || !/^[A-Z0-9-]{4,20}$/.test(value)) throw new Error("Ingrese un NIP de 4 a 20 caracteres alfanuméricos o guiones. El NIP no usa dígito verificador RUN.");
  return { type: "NIP", value };
}

export function mpiIdentifierToken(identifier: MpiIdentifier): string {
  const normalized = normalizedMpiIdentifier(identifier);
  return `${MPI_IDENTIFIER_SYSTEMS[normalized.type]}|${normalized.value}`;
}

export function mpiPatientMatchesIdentifier(patient: MpiPatient, identifier: MpiIdentifier): boolean {
  const wanted = normalizedMpiIdentifier(identifier);
  return Boolean(patient.identifier?.some(id => {
    const typeCodes = id.type?.coding?.filter(code => !code.system || (typeof code.system === "string" && code.system.endsWith("/CSTipoIdentificador"))).map(code => code.code).filter(Boolean) ?? [];
    const expectedCode = wanted.type === "RUN" ? "01" : "08";
    if (typeCodes.some(code => code !== expectedCode)) return false;
    const opposite = wanted.type === "RUN" ? "08" : "01";
    if (typeCodes.includes(opposite) || id.system === MPI_IDENTIFIER_SYSTEMS[wanted.type === "RUN" ? "NIP" : "RUN"]) return false;
    if (wanted.type === "RUN") {
      const knownSystem = id.system === MPI_IDENTIFIER_SYSTEMS.RUN || id.system === "http://clientregistry.org/nationalid";
      const legacyBareValue = !id.system && !id.type;
      return (knownSystem || typeCodes.includes("01") || legacyBareValue) && normalizeChileRun(id.value ?? "") === normalizeChileRun(wanted.value);
    }
    return (id.system === MPI_IDENTIFIER_SYSTEMS.NIP || typeCodes.includes("08")) && id.value?.trim().toUpperCase() === wanted.value;
  }));
}
