import { z } from "zod";
import { bahmniRequest, queryString } from "./http";

export interface AddressLevel { name: string; addressField: string; required?: boolean }
export interface AddressEntry { uuid?: string | null; name: string; userGeneratedId?: string | null; addressField?: string | null; parent?: AddressEntry | null; [key: string]: unknown }

const level = z.object({ name: z.string(), addressField: z.string(), required: z.boolean().optional() }).loose();
const entry: z.ZodType<AddressEntry> = z.object({ uuid: z.string().nullish(), name: z.string(), userGeneratedId: z.string().nullish(), addressField: z.string().nullish(), parent: z.lazy(() => entry).nullish() }).loose();

export async function getAddressLevels(): Promise<AddressLevel[]> { return await bahmniRequest("/module/addresshierarchy/ajax/getOrderedAddressHierarchyLevels.form", { schema: z.array(level) }); }
export async function searchAddressEntries(addressField: string, searchString: string, parentUuid?: string, signal?: AbortSignal): Promise<AddressEntry[]> { return await bahmniRequest(`/module/addresshierarchy/ajax/getPossibleAddressHierarchyEntriesWithParents.form${queryString({ addressField, searchString, parentUuid, limit: 20 })}`, { schema: z.array(entry), signal }); }
