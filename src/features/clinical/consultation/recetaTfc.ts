import { z } from "zod";
import type { RecetaMedicamento, RecetaServicios } from "@lopior2/snre-receta";

const code = z.string().regex(/^\d+$/);
const tfcSearchPath = "/bahmni/api/receta-tfc-en-linea";
const respuestaTfc = z.object({ code: code.nullable(), edition: z.string().min(1), display: z.string().nullable().optional() });
export const recetaTfcConfig = z.object({
  edicionTabla: z.string().min(1),
  medicamento: z.object({ codigo: code, drugUuid: z.uuid(), forma: code, via: code, nombreVia: z.string().min(1) }),
});

export function conDetalleTfcLocal(
  servicios: RecetaServicios,
  piloto: z.infer<typeof recetaTfcConfig>,
  unidades: Record<string, [string, string] | undefined>,
): RecetaServicios {
  const base = servicios.terminologia;
  const esperado = piloto.medicamento;
  return {
    ...servicios,
    terminologia: {
      ...base,
      async detalleMedicamento(medicamento: RecetaMedicamento) {
        if (medicamento.origen !== "catalogo" || medicamento.code !== esperado.codigo) {
          return base.detalleMedicamento(medicamento);
        }
        const tabla = await base.tabla();
        if (medicamento.drug?.uuid !== esperado.drugUuid || tabla?.etiqueta !== piloto.edicionTabla ||
            tabla.nivel(esperado.codigo) !== "MC" || !tabla.prescribibleComoMc(esperado.codigo) ||
            !tabla.comercializado(esperado.codigo) || tabla.forma(esperado.codigo) !== esperado.forma) {
          throw new Error("No se pudo verificar la equivalencia del medicamento con la edición TFC del piloto.");
        }

        const condicionVenta = tabla.condicionDeVenta(esperado.codigo);
        const unidad = tabla.unidadPresentacion(esperado.codigo);
        const nombres = unidad ? unidades[unidad] : undefined;
        if (!condicionVenta || !unidad || !nombres) throw new Error("La presentación TFC carece de datos de clasificación o unidad.");

        const tipoReceta = condicionVenta === "cheque" || condicionVenta === "retenida" ? condicionVenta : "simple";
        return {
          nivel: "MC", mc: esperado.codigo, inactivo: false, prescribibleComoMc: true,
          condicionVenta, tipoReceta, via: esperado.via, viaNombre: esperado.nombreVia,
          unidadPresentacion: { system: "http://snomed.info/sct", code: unidad, nombres },
          envase: null,
        };
      },
    },
  };
}

export function conTfcEnLinea(
  servicios: RecetaServicios,
  piloto: z.infer<typeof recetaTfcConfig>,
  nombreDelCatalogo: string,
): RecetaServicios {
  const catalogo = servicios.catalogo;
  if (!catalogo) return servicios;
  const { codigo, drugUuid, via, nombreVia } = piloto.medicamento;
  const coincide = (item: RecetaMedicamento) => item.code === codigo && item.drug?.uuid === drugUuid;

  async function consultar(params: Record<string, string>) {
    const r = await fetch(`${tfcSearchPath}?${new URLSearchParams(params)}`, { credentials: "include" });
    if (!r.ok) throw new Error("No se pudo verificar el medicamento en la edición TFC de abril de 2026.");
    return respuestaTfc.parse(await r.json());
  }

  return {
    ...servicios,
    catalogo: {
      async buscar(texto, opciones) {
        const local = catalogo.buscar(texto, opciones);
        const query = texto.trim();
        if (query.length < 3 || query.length > 80) return local;
        const [items, match] = await Promise.all([local, consultar({ q: query }).catch(() => null)]);
        if (match?.code !== codigo) return items;
        const mapped = items.find(coincide) ?? (await catalogo.buscar(nombreDelCatalogo)).find(coincide);
        if (!mapped) return items;
        return [{ ...mapped, display: match.display ?? mapped.display, version: match.edition, nivel: "MC" },
          ...items.filter(item => item.drug?.uuid !== drugUuid)];
      },
    },
    terminologia: {
      ...servicios.terminologia,
      async detalleMedicamento(medicamento) {
        if (!coincide(medicamento)) return servicios.terminologia.detalleMedicamento(medicamento);
        const dato = await consultar({ detalle: codigo });
        if (dato.code !== codigo) throw new Error("La TFC no confirmó la equivalencia del medicamento.");
        return {
          nivel: "MC", mc: codigo, inactivo: false, prescribibleComoMc: true, condicionVenta: "venta-directa",
          tipoReceta: "simple", via, viaNombre: nombreVia,
          unidadPresentacion: { system: "http://snomed.info/sct", code: "732936001", nombres: ["comprimido", "comprimidos"] },
          envase: null,
        };
      },
    },
  };
}
