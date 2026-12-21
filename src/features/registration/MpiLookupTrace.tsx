import type { MpiLookup } from "@/services/mpi/admission";

function clock(value: string): string {
  const date = new Date(value);
  return Number.isFinite(date.getTime()) ? `${date.toLocaleString("es-CL", { timeZone: "America/Santiago" })} (America/Santiago) · ${date.toISOString()} (UTC)` : "Fecha no verificable";
}

export function MpiLookupTrace({ lookup }: { lookup: MpiLookup }) {
  const simulated = lookup.provider === "mpi-local-qa-simulation";
  const provider = lookup.provider === "mpi-minsal-qa" ? "MPI MINSAL (QA)" : lookup.provider === "mpi-minsal" ? "MPI MINSAL" : lookup.provider === "persona-contingency" || lookup.provider === "persona-api" ? "API Persona" : lookup.provider === "mpi-minsal+persona-contingency" ? "MPI y API Persona" : "No informado";
  return <>{simulated && <p className="warning-banner" role="status"><strong>Simulación de ensayo en .225.</strong> Los datos de identidad de esta propuesta están preparados para la prueba y no proceden de una consulta nacional. Al guardar se modifican los datos reales del hospital y su MPI local.</p>}
    <details className="mpi-admission-provenance"><summary>Origen y trazabilidad de la consulta</summary>
    <dl><div><dt>Respuesta actual</dt><dd>{simulated ? "Respuesta local simulada para ensayo" : lookup.source === "local" ? "Índice MPI local" : "Consulta nacional"}</dd></div><div><dt>{simulated ? "Procedencia de la propuesta" : "Proveedor nacional registrado"}</dt><dd>{simulated ? "Caso sintético preparado en HIS .225" : provider}</dd></div>
      {lookup.queriedAt && <div><dt>Esta consulta</dt><dd>{clock(lookup.queriedAt)}</dd></div>}
      {!simulated && lookup.syncedAt && <div><dt>Última consulta nacional confirmada</dt><dd>{clock(lookup.syncedAt)}</dd></div>}
      {lookup.correlationId && <div><dt>Correlación para OpenHIM</dt><dd style={{ overflowWrap: "anywhere" }}>{lookup.correlationId}</dd></div>}
    </dl><p>El cambio de la ficha local no renueva la consulta nacional. El detalle original y el Bundle se revisan con una cuenta autorizada de OpenHIM; no se copian a los logs generales.</p>
  </details></>;
}
