import type { NextApiRequest, NextApiResponse } from "next";

const edition = "http://snomed.info/sct/1121951000167102/version/20260408";
const code = "686341000167108";
const eligibility = `${code} AND (<1113951000167108 : 1113241000167100 = 1113911000167105, 1113091000167106 = 1113481000167100)`;
const attributes = [
  "1113181000167101=1113541000167108", "1113241000167100=1113911000167105",
  "1113091000167106=1113481000167100", "410675002=26643006",
  "411116001=421026006", "763032000=732936001", "762949000=387517004",
  "732945000=258684004", "1142135004=#500.0", "1142136003=#1.0", "732947008=732936001",
];

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  res.setHeader("Cache-Control", "no-store");
  if (req.method !== "GET") {
    res.setHeader("Allow", "GET");
    return res.status(405).end();
  }
  const text = typeof req.query.q === "string" ? req.query.q.trim() : "";
  const detail = req.query.detalle === code && req.query.q === undefined;
  if (!detail && (text.length < 3 || text.length > 80 || req.query.detalle !== undefined)) return res.status(400).end();
  const base = process.env.TFC_SEARCH_ORIGIN;
  if (!base) return res.status(503).end();

  try {
    const url = new URL(detail ? "/fhir/CodeSystem/$lookup" : "/fhir/ValueSet/$expand", base);
    url.search = new URLSearchParams(detail
      ? { system: "http://snomed.info/sct", version: edition, code, property: "*", displayLanguage: "es" }
      : { url: `${edition}?fhir_vs=ecl/${eligibility}`, filter: text, count: "1", displayLanguage: "es" }).toString();
    const response = await fetch(url, {
      headers: { Accept: "application/fhir+json", "Accept-Language": "es" },
      signal: AbortSignal.timeout(3500),
      redirect: "error",
    });
    if (!response.ok) return res.status(502).end();
    const result = await response.json();
    if (detail) {
      const parameter: Array<{ name: string; valueString?: string; part?: Array<{ name: string; valueString?: string }> }> =
        result.resourceType === "Parameters" && Array.isArray(result.parameter) ? result.parameter : [];
      const props = new Map(parameter.filter(({ name }) => name === "property").map(({ part }) => [
        part?.find(({ name }) => name === "code")?.valueString,
        part?.find(({ name }) => name.startsWith("value"))?.valueString,
      ]));
      const form = props.get("normalFormTerse")?.replace(/\s/g, "").split(/[,:{}]/);
      if (parameter.find(({ name }) => name === "version")?.valueString !== edition ||
          props.get("inactive") !== "false" || !form || !attributes.every(attribute => form.includes(attribute))) {
        return res.status(409).end();
      }
      return res.status(200).json({ code, edition });
    }
    if (result.resourceType !== "ValueSet" || !result.expansion) return res.status(502).end();
    const match = result.expansion.contains?.find((item: { code: string; display?: string }) => item.code === code);
    return res.status(200).json({ code: match?.code ?? null, display: match?.display ?? null, edition });
  } catch {
    return res.status(502).end();
  }
}
