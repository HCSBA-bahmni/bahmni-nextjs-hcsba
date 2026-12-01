import { createHash } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";

const source = readFileSync("node_modules/@lopior2/snre-receta/public/receta-snre-tfc.json");
const sha = createHash("sha256").update(source).digest("hex");
if (sha !== "1a8c91505df97041aa19808206ff3110e0d7688d9664bdd2b4655b310e9151a6") {
  throw new Error("La tabla TFC del piloto no corresponde al artefacto validado.");
}
const edition = JSON.parse(source.toString("utf8"));
const code = "686341000167108";
if (edition.formato !== 1 || !Array.isArray(edition.mc?.[code])) {
  throw new Error("Falta el medicamento clínico autorizado en la tabla TFC.");
}
writeFileSync("public/receta-tfc-piloto.json", JSON.stringify({
  formato: edition.formato, etiqueta: edition.etiqueta, mc: { [code]: edition.mc[code] }, pc: {},
}) + "\n");
