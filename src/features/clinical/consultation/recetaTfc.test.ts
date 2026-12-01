import { describe, expect, it, vi } from "vitest";
import type { RecetaTablaTfc } from "@lopior2/snre-receta";
import { conDetalleTfcLocal } from "./recetaTfc";

const piloto = {
  edicionTabla: "edición piloto",
  medicamento: { codigo: "686341000167108", drugUuid: "e8265115-66d3-459c-852e-b9963b2e38eb",
    forma: "385268001", via: "26643006", nombreVia: "oral" },
};
const medicamento = { origen: "catalogo", code: piloto.medicamento.codigo, drug: { uuid: piloto.medicamento.drugUuid } };

function detalle(cambios: Partial<RecetaTablaTfc> = {}) {
  const tabla = vi.fn(async () => ({
    etiqueta: piloto.edicionTabla,
    nivel: () => "MC",
    condicionDeVenta: () => "venta-directa",
    prescribibleComoMc: () => true,
    comercializado: () => true,
    forma: () => piloto.medicamento.forma,
    unidadPresentacion: () => "732936001",
    ...cambios,
  }));
  const externo = vi.fn(async () => ({ tipoReceta: null }));
  const servicios = conDetalleTfcLocal({ terminologia: { tabla, detalleMedicamento: externo } }, piloto,
    { "732936001": ["comprimido", "comprimidos"] });
  return { tabla, externo, consultar: servicios.terminologia.detalleMedicamento };
}

describe("clasificación TFC del medicamento local", () => {
  it("resuelve el mapeo exacto con la tabla de la edición y sin consulta externa", async () => {
    const { consultar, externo } = detalle();
    await expect(consultar(medicamento)).resolves.toMatchObject({
      mc: medicamento.code,
      condicionVenta: "venta-directa",
      tipoReceta: "simple",
      via: "26643006",
      unidadPresentacion: { code: "732936001" },
    });
    expect(externo).not.toHaveBeenCalled();
  });

  it("conserva el flujo original de medicamentos sin código TFC", async () => {
    const { consultar, externo, tabla } = detalle();
    const sinCodigo = { ...medicamento, code: null };
    await expect(consultar(sinCodigo)).resolves.toEqual({ tipoReceta: null });
    expect(tabla).not.toHaveBeenCalled();
    expect(externo).toHaveBeenCalledWith(sinCodigo);
  });

  it("rechaza otro UUID para el código aprobado, una edición distinta y una presentación inactiva", async () => {
    await expect(detalle().consultar({ ...medicamento, drug: { uuid: "otro" } })).rejects.toThrow("equivalencia");
    await expect(detalle({ etiqueta: "otra edición" }).consultar(medicamento)).rejects.toThrow("equivalencia");
    await expect(detalle({ comercializado: () => false }).consultar(medicamento)).rejects.toThrow("equivalencia");
  });
});
