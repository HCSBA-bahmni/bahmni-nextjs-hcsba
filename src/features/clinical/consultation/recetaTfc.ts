import { z } from "zod";
import type { RecetaMedicamento, RecetaServicios } from "@lopior2/snre-receta";

const code = z.string().regex(/^\d+$/);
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
