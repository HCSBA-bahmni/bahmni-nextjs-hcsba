import { z } from "zod";
import { BahmniApiError, bahmniRequest, queryString } from "./http";
import type { PatientFormValues, PatientSearchResult } from "@/types/bahmni";
import { toPatientProfilePayload, withPatientUuid } from "@/features/registration/mappers";

const patientResultSchema = z.object({ uuid: z.string() }).loose();
const searchSchema = z.object({ pageOfResults: z.array(patientResultSchema).optional(), results: z.array(patientResultSchema).optional(), totalCount: z.number().optional() }).loose();

export interface SearchPatientsParams {
  q?: string;
  identifier?: string;
  customAttribute?: string;
  patientAttributes?: string[];
  addressFieldName?: string;
  address?: string;
  page?: number;
  pageSize?: number;
  locationUuid?: string;
  filterOnAllIdentifiers?: boolean;
}

function parseJsonObject(value: unknown): Record<string, unknown> {
  if (value && typeof value === "object" && !Array.isArray(value)) return value as Record<string, unknown>;
  if (typeof value !== "string") return {};
  try { const parsed: unknown = JSON.parse(value); return parsed && typeof parsed === "object" && !Array.isArray(parsed) ? parsed as Record<string, unknown> : {}; } catch { return {}; }
}

export function normalizePatientSearchResult(raw: Record<string, unknown>): PatientSearchResult {
  const custom = parseJsonObject(raw.customAttribute);
  const addressValues = parseJsonObject(raw.addressFieldValue);
  const name = String(raw.name ?? raw.personName ?? "").trim().split(/\s+/);
  return {
    ...raw,
    uuid: String(raw.uuid),
    identifier: String(raw.identifier ?? raw.primaryIdentifier ?? ""),
    givenName: String(raw.givenName ?? name.shift() ?? ""),
    middleName: typeof raw.middleName === "string" ? raw.middleName : undefined,
    familyName: String(raw.familyName ?? name.join(" ") ?? ""),
    familyName2: typeof raw.familyName2 === "string" ? raw.familyName2 : undefined,
    gender: typeof raw.gender === "string" ? raw.gender : undefined,
    age: typeof raw.age === "number" || typeof raw.age === "string" ? raw.age : undefined,
    birthDate: typeof raw.birthDate === "string" ? raw.birthDate : typeof raw.birthdate === "string" ? raw.birthdate : undefined,
    phoneNumber: String(raw.phoneNumber ?? custom.phoneNumber ?? custom.alternatePhoneNumber ?? ""),
    address: String(raw.address ?? raw.addressFieldValueString ?? Object.values(addressValues).filter((value) => typeof value === "string").join(", ") ?? ""),
    activeVisitUuid: typeof raw.activeVisitUuid === "string" ? raw.activeVisitUuid : undefined,
  };
}

export async function searchPatients(params: SearchPatientsParams): Promise<{ results: PatientSearchResult[]; total: number }> {
  const useLucene = Boolean(params.q || params.identifier);
  const resource = useLucene ? "/ws/rest/v1/bahmni/search/patient/lucene" : "/ws/rest/v1/bahmni/search/patient";
  const page = params.page ?? 1;
  const pageSize = params.pageSize ?? 20;
  const startIndex = (page - 1) * pageSize;
  const requestSearch = (path: string, fallback = false) => {
    const lucene = path.endsWith("/lucene");
    return bahmniRequest(`${path}${queryString({
    q: params.q || (fallback ? params.customAttribute || params.address : undefined),
    identifier: params.identifier || (lucene && params.q ? params.q : undefined),
    s: lucene ? "byIdOrName" : "byIdOrNameOrVillage",
    addressFieldName: !lucene && !fallback && params.address ? params.addressFieldName : undefined,
    addressFieldValue: !lucene && !fallback ? params.address : undefined,
    customAttribute: params.customAttribute,
    patientAttributes: params.patientAttributes?.join(","),
    startIndex,
    limit: pageSize,
    loginLocationUuid: params.locationUuid,
    filterOnAllIdentifiers: lucene && params.q ? true : params.filterOnAllIdentifiers,
  })}`, { schema: searchSchema });
  };
  let response;
  try { response = await requestSearch(resource); }
  catch (error) {
    if (useLucene || !(error instanceof BahmniApiError) || ![400, 500].includes(error.status)) throw error;
    response = await requestSearch("/ws/rest/v1/bahmni/search/patient/lucene", true);
  }
  const rawResults = (response.pageOfResults ?? response.results ?? []) as Array<Record<string, unknown>>;
  const results = rawResults.map(normalizePatientSearchResult);
  const inferredTotal = startIndex + results.length + (results.length === pageSize ? 1 : 0);
  return { results, total: response.totalCount ?? inferredTotal };
}

export async function getPatientProfile(uuid: string, signal?: AbortSignal): Promise<Record<string, unknown>> { return bahmniRequest(`/ws/rest/v1/patientprofile/${encodeURIComponent(uuid)}?v=full`, { signal, cache: "no-store" }); }

export function patientSummaryFromProfile(profile: Record<string, unknown>, fallbackUuid: string): PatientSearchResult {
  const patient = (profile.patient ?? profile) as Record<string, unknown>;
  const person = (profile.person ?? (patient.person as Record<string, unknown> | undefined) ?? profile) as Record<string, unknown>;
  const names = (person.names as Array<Record<string, unknown>> | undefined) ?? [];
  const name = names.find((entry) => entry.preferred === true) ?? names[0] ?? {};
  const identifiers = (patient.identifiers as Array<Record<string, unknown>> | undefined) ?? [];
  const identifier = identifiers.find((entry) => entry.preferred === true) ?? identifiers[0] ?? {};
  const addresses = (person.addresses as Array<Record<string, unknown>> | undefined) ?? [];
  const address = addresses.find((entry) => entry.preferred === true) ?? addresses[0] ?? {};
  return {
    uuid: String(patient.uuid ?? person.uuid ?? fallbackUuid),
    identifier: String(identifier.identifier ?? ""),
    givenName: String(name.givenName ?? ""),
    middleName: typeof name.middleName === "string" ? name.middleName : undefined,
    familyName: String(name.familyName ?? ""),
    familyName2: typeof name.familyName2 === "string" ? name.familyName2 : undefined,
    gender: typeof person.gender === "string" ? person.gender : undefined,
    birthDate: typeof person.birthdate === "string" ? person.birthdate : undefined,
    address: [address.address1, address.cityVillage, address.stateProvince].filter((value) => typeof value === "string" && value).join(", "),
  };
}

export async function getPatientSummaries(patientUuids: string[]): Promise<Map<string, PatientSearchResult>> {
  const settled = await Promise.allSettled(patientUuids.map(async (uuid) => patientSummaryFromProfile(await getPatientProfile(uuid), uuid)));
  return new Map(settled.flatMap((entry, index) => entry.status === "fulfilled" ? [[patientUuids[index]!, entry.value] as const] : []));
}

export function patientImageUrl(patientUuid: string, cacheKey?: string | number): string {
  const query = new URLSearchParams({ patientUuid });
  if (cacheKey !== undefined) query.set("q", String(cacheKey));
  return `/openmrs/ws/rest/v1/patientImage?${query.toString()}`;
}

export function isPatientImageDataUrl(image?: string): image is string {
  return Boolean(image && /^data:image\/[a-z0-9.+-]+;base64,/i.test(image));
}

export async function savePatient(values: PatientFormValues, jumpAccepted = false): Promise<Record<string, unknown>> {
  const payload = toPatientProfilePayload(values);
  const path = values.uuid ? `/ws/rest/v1/bahmnicore/patientprofile/${encodeURIComponent(values.uuid)}` : "/ws/rest/v1/bahmnicore/patientprofile";
  let saved: Record<string, unknown>;
  try {
    saved = await bahmniRequest<Record<string, unknown>>(path, { method: "POST", headers: { "Jump-Accepted": String(jumpAccepted) }, body: JSON.stringify(values.uuid ? withPatientUuid(payload, values.uuid) : payload) });
  } catch (error) {
    // Native response conversion can fail even with HTTP 400. Without a
    // structured response, the status alone cannot confirm a failed write.
    if (error instanceof BahmniApiError && (typeof error.payload !== "object" || error.payload === null)) {
      throw new BahmniApiError(502, "OpenMRS no confirmó el guardado. Busque la ficha y compruebe sus datos antes de intentar guardar otra vez.", { code: "PATIENT_SAVE_NOT_CONFIRMED", upstreamStatus: error.status });
    }
    throw error;
  }
  const uuid = saved.uuid ?? (saved.patient as { uuid?: unknown } | undefined)?.uuid;
  // Bahmni Core may serialize an exception with HTTP 200. Do not proceed to metadata,
  // MPI or the clinical workflow without a confirmed patient identity.
  if (typeof uuid !== "string" || !uuid || (values.uuid && uuid !== values.uuid)) {
    throw new BahmniApiError(502, "OpenMRS no confirmó el guardado. Vuelva a consultar esta ficha y verifique sus datos antes de intentar guardar otra vez.", { code: "PATIENT_SAVE_NOT_CONFIRMED" });
  }
  return saved;
}

export async function generateIdentifier(identifierSourceName?: string): Promise<string> {
  const result = await bahmniRequest<string | { identifier?: string }>("/ws/rest/v1/idgen", { method: "POST", headers: { Accept: "text/plain" }, body: JSON.stringify({ identifierSourceName: identifierSourceName ?? "" }) });
  return typeof result === "string" ? result : result.identifier ?? "";
}

export async function uploadPatientImage(patientUuid: string, image: string): Promise<void> {
  if (!isPatientImageDataUrl(image)) return;
  const base64EncodedImage = image.replace(/^data:image\/[^;]+;base64,/, "");
  await bahmniRequest("/ws/rest/v1/personimage/", { method: "POST", body: JSON.stringify({ person: { uuid: patientUuid }, base64EncodedImage }) });
}
