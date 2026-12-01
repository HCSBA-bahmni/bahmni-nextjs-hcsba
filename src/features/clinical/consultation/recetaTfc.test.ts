import { afterEach, describe, expect, it, vi } from "vitest";
import type { RecetaTablaTfc } from "@lopior2/snre-receta";
import { conDetalleTfcLocal, conTfcEnLinea } from "./recetaTfc";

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

describe("búsqueda TFC en línea", () => {
  afterEach(() => vi.unstubAllGlobals());
  const edition = "http://snomed.info/sct/1121951000167102/version/20260408";
  const display = "paracetamol 500 mg comprimido";
  const localName = "Paracetamol 500 mg";
  const lookup = vi.fn(async () => null);

  it("reutiliza un mapeo nativo exacto si el nombre TFC encuentra el medicamento", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => Response.json({ code: medicamento.code, edition, display })));
    const buscar = vi.fn(async (query: string) => query === localName ? [medicamento] : []);
    const servicio = conTfcEnLinea({ catalogo: { buscar }, terminologia: { tabla: async () => null, detalleMedicamento: lookup } }, piloto, localName);
    await expect(servicio.catalogo?.buscar("paracetamol comprimido")).resolves.toEqual([
      { ...medicamento, display, version: edition, nivel: "MC" },
    ]);
    await expect(servicio.terminologia.detalleMedicamento(medicamento)).resolves.toMatchObject({ condicionVenta: "venta-directa" });
  });

  it("devuelve el catálogo local si Snowstorm no responde y rechaza el detalle TFC sin verificar", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response(null, { status: 502 })));
    const servicio = conTfcEnLinea({ catalogo: { buscar: async () => [medicamento] },
      terminologia: { tabla: async () => null, detalleMedicamento: lookup } }, piloto, localName);
    await expect(servicio.catalogo?.buscar(localName)).resolves.toEqual([medicamento]);
    await expect(servicio.terminologia.detalleMedicamento(medicamento)).rejects.toThrow("No se pudo verificar");
  });
});
