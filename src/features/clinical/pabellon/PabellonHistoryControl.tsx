import { useInfiniteQuery } from "@tanstack/react-query";
import { Button } from "primereact/button";
import { PabellonDialog as Dialog } from "./PabellonDialog";
import { useEffect, useState } from "react";
import type { DashboardControlProps } from "../dashboardContext";
import { getPabellonHistory, mergePabellonPages, PabellonReadError, QA_PABELLON_SOURCE, DEV_PABELLON_SOURCE, type PabellonItem } from "@/services/bahmni/pabellon";
import { PabellonProtocolsDialog } from "./PabellonProtocolsDialog";
import { PabellonNewbornsDialog } from "./PabellonNewbornsDialog";
import { PabellonRequestPDF } from "./PabellonRequestPDF";
import { PabellonRequestConsultation } from "./PabellonRequestConsultation";
import { PabellonRequestLauncher } from "./PabellonRequestLauncher";
import { ClinicalBlock, ClinicalField } from "./PabellonClinicalBlock";
import styles from "./PabellonProtocols.module.css";
import { formatPabellonSourceDate as dateLabel } from "./pabellonDates";
import { PabellonSnapshotNotices } from "./PabellonSnapshotNotices";
import { groupPabellonVisits } from "./pabellonVisitGroups";
import { formatPabellonVisit } from "./pabellonDates";

const labels: Record<string, string> = { normal: "Normal", regularization: "Regularizada", urgency: "Urgencia", unknown: "Origen no determinado" };
const label = (code: { display: string | null; code: string } | null | undefined) => code?.display || code?.code || "—";

function RequestDetail({ item }: { item: PabellonItem }) {
  const data = item.request; if (!data) return null;
  const name = data.patientAtRegistration;
  return <div className={styles.detail}>
    <PabellonRequestPDF key={item.id + ":" + item.source.revision} item={item} />
    <ClinicalBlock title="Identificación de la solicitud" icon="pi-id-card">
      <h3 className={styles.patient}>{[name?.givenNames, name?.familyName, name?.secondFamilyName].filter(Boolean).join(" ") || "Nombre no disponible en esta snapshot"}</h3>
      <p className={styles.version}>Versión clínica: {item.requestSnapshot.version ?? "—"} · Captura: {dateLabel(item.requestSnapshot.capturedAt)}</p>
      <p className={styles.version}>Horarios de Pabellón mostrados según el registro de origen, sin convertir una zona horaria no informada.</p>
      <dl className={styles.grid}><ClinicalField title="Origen">{labels[data.origin]}</ClinicalField><ClinicalField title="Estado según snapshot">{label(data.stateAtSnapshot)}</ClinicalField></dl>
    </ClinicalBlock>
    {data.sections?.length ? <PabellonRequestConsultation item={item} /> : <>
    <ClinicalBlock title="Información clínica" icon="pi-heart"><dl className={styles.fields}>
      <ClinicalField title="Diagnóstico">{data.diagnosis}</ClinicalField><ClinicalField title="Especialidad">{label(data.specialty)}</ClinicalField><ClinicalField title="Prestaciones">{data.plannedProcedures?.map(label).join(" · ")}</ClinicalField>
    </dl></ClinicalBlock>
    <ClinicalBlock title="Hospitalización y servicio de ingreso" icon="pi-building"><dl className={styles.grid}>
      <ClinicalField title="Paciente hospitalizado">{data.hospitalization.value === null ? "—" : data.hospitalization.value ? "Sí" : "No"}{data.hospitalization.provenance === "legacy-default" ? " (registro histórico)" : ""}</ClinicalField><ClinicalField title="Servicio de ingreso">{label(data.admissionService)}</ClinicalField>
    </dl></ClinicalBlock>
    </>}
    <ClinicalBlock title="Información de programación" icon="pi-calendar">
    <p>Información conservada en esta snapshot; no se completa desde la agenda actual.</p>
    {!data.schedulesAtSnapshot?.length ? <p>Sin información de programación en esta captura.</p> : <div className={styles.fields}>{data.schedulesAtSnapshot.map((schedule) => <dl className={styles.fields} key={schedule.sourceId}><ClinicalField title="Quirófano asignado">{label(schedule.theatre)} / {label(schedule.room)}</ClinicalField><ClinicalField title="Fecha/hora de inicio">{dateLabel(schedule.start)}</ClinicalField><ClinicalField title="Fecha/hora de salida">{dateLabel(schedule.end)}</ClinicalField>{schedule.active !== true && <ClinicalField title="Vigencia de la programación">{schedule.active === false ? "Histórica/inactiva" : "No informada"}</ClinicalField>}</dl>)}</div>}
    </ClinicalBlock><ClinicalBlock title="Seguimiento operativo" icon="pi-history">
    {!data.operationalAtSnapshot ? <p>Esta snapshot no contiene una captura operativa verificada. No se interpreta como estado actual.</p> : <>
      <p>Actualización: {dateLabel(data.operationalAtSnapshot.updatedAt)}</p>
      <ul className={styles.timeline}>{data.operationalAtSnapshot.events.map((event) => <li key={event.sourceId}><strong>{label(event.type)} · {label(event.option)}</strong><span>{dateLabel(event.occurredAt)}{!event.active ? " · Histórico/inactivo" : ""}</span></li>)}</ul>
      {data.operationalAtSnapshot.events.length === 0 && <p>Sin hitos en esta captura operativa.</p>}
    </>}</ClinicalBlock>
  </div>;
}

export function PabellonHistoryControl({ context, section, reportState, autoRequest = false }: DashboardControlProps & { autoRequest?: boolean }) {
  const patientUuid = context.patient.uuid;
  const actorUuid = context.user?.uuid ?? "";
  const source = section.config.source === "pabellon43-dev" ? DEV_PABELLON_SOURCE : QA_PABELLON_SOURCE;
  const enabled = ["qa-isolated", "pabellon43-dev"].includes(String(section.config.source)) && Boolean(actorUuid && patientUuid);
  const viewKey = source.environment + ":" + actorUuid + ":" + patientUuid;
  const [selected, setSelected] = useState<string | null>(null);
  const [protocolSelection, setProtocolSelection] = useState<string | null>(null);
  const [newbornSelection, setNewbornSelection] = useState<string | null>(null);
  const query = useInfiniteQuery({
    queryKey: ["pabellon-history-qa", source.environment, actorUuid, patientUuid], enabled, initialPageParam: undefined as string | undefined,
    queryFn: ({ pageParam, signal }) => getPabellonHistory(patientUuid, pageParam, signal, source), getNextPageParam: (last) => last.nextCursor ?? undefined,
    retry: false, staleTime: 0, gcTime: 0, refetchOnWindowFocus: false, refetchOnReconnect: false,
  });
  let items: PabellonItem[] = []; let contractError: unknown;
  try { items = mergePabellonPages(query.data?.pages ?? [], source); } catch (error) { contractError = error; }
  const error = query.error ?? contractError;
  const missingPersonas = error instanceof PabellonReadError && error.code === "PERSONAS_NOT_FOUND";
  const groups = groupPabellonVisits(items, context.visits ?? [], context.visit);
  const { hasNextPage, isFetching, fetchNextPage } = query;
  // Complete the paginated read in sequence: an older request may have been
  // explicitly linked to today's visit. Never leave that visit hidden on page 2.
  useEffect(() => {
    if (enabled && hasNextPage && !isFetching && !error) void fetchNextPage({ cancelRefetch: false });
  }, [enabled, hasNextPage, isFetching, fetchNextPage, error]);
  useEffect(() => reportState({ settled: enabled && !query.isPending && !query.hasNextPage && !error, empty: enabled && !query.isPending && !query.hasNextPage && !error && items.length === 0 }), [enabled, query.isPending, query.hasNextPage, error, items.length, reportState]);
  const detail = items.find((item) => selected === viewKey + ":" + item.id);
  const protocolItem = items.find((item) => protocolSelection === viewKey + ":" + item.id);
  const newbornItem = items.find((item) => newbornSelection === viewKey + ":" + item.id);
  const refresh = () => { setSelected(null); setProtocolSelection(null); setNewbornSelection(null); void query.refetch({ cancelRefetch: false }); };
  if (!enabled) return <p role="status">Integración no configurada. Este control requiere activación explícita de su ambiente.</p>;
  const historyReady = !query.isPending && !error;
  return <div>
    {historyReady && <>
      <p role="note" className="warning-banner">{source === DEV_PABELLON_SOURCE ? "Pabellón DEV: entorno de desarrollo. No utilizar para atención clínica." : "Entorno QA: solo datos sintéticos. No utilizar para atención clínica."}</p>
      <p>Datos de la solicitud desde su snapshot. Las capturas sin seguimiento operativo no acreditan el estado actual.</p>
    </>}
    <PabellonRequestLauncher autoOpen={autoRequest && (historyReady || missingPersonas)} key={viewKey} context={context} source={source} onCreated={() => { void query.refetch({ cancelRefetch: false }); }} />
    {query.isPending && <p role="status"><i className="pi pi-spin pi-spinner" aria-hidden="true" /> Cargando historial de Pabellón…</p>}
    {error ? <div role={missingPersonas ? "status" : "alert"} className={missingPersonas ? "warning-banner" : "error-banner"}><p>{error instanceof PabellonReadError ? error.message : "No fue posible consultar Pabellón."}</p><Button label={missingPersonas ? "Actualizar consulta" : "Reintentar"} icon="pi pi-refresh" loading={query.isFetching} disabled={query.isFetching} onClick={refresh} /></div> : null}
    {historyReady && <>
    <Button label="Actualizar" icon="pi pi-refresh" loading={query.isFetching} disabled={query.isFetching} onClick={refresh} />
    {query.hasNextPage && <p role="status"><i className="pi pi-spin pi-spinner" aria-hidden="true" /> Cargando el resto del historial para completar los grupos de visitas…</p>}
    {!items.length ? <p>Sin solicitudes registradas para el paciente vinculado.</p> : <div className={styles.visitGroups}>{groups.map(group => <details key={viewKey + ":" + group.key} className={styles.visitGroup} open={group.current || groups.length === 1}>
      <summary><span className={styles.visitHeading}>{group.current && <strong className={styles.currentVisit}>Visita actual</strong>}{group.key === "unlinked" ? "Sin visita vinculada" : group.visit ? `${group.visit.visitType?.display ?? "Visita"} · ${formatPabellonVisit(group.visit.startDatetime, context.timeZone)}${group.visit.stopDatetime ? " · Cerrada" : " · Activa"}` : "Visita vinculada · detalle no disponible"}</span><span className={styles.visitCount}>{group.items.length} {group.items.length === 1 ? "solicitud" : "solicitudes"}</span></summary>
      {group.key === "unlinked" && <p className={styles.visitNote}>Estos registros no tienen una visita asociada. No se asignan automáticamente por fecha.</p>}
      <div className="dashboard-matrix-scroll"><table className="dashboard-matrix"><thead><tr><th>N° solicitud</th><th>Origen</th><th>Especialidad</th><th>Estado según snapshot</th><th>Snapshot</th><th>Detalle</th></tr></thead><tbody>{group.items.map((item) => <tr key={item.source.system + ":" + item.source.environment + ":" + item.id}>
      <td>{item.request?.requestNumber ?? "No disponible"}</td><td>{item.request ? labels[item.request.origin] : "—"}</td><td>{label(item.request?.specialty)}</td><td>{label(item.request?.stateAtSnapshot)}</td>
      <td>{item.requestSnapshot.status === "available" ? "Versión " + item.requestSnapshot.version : item.requestSnapshot.status === "unavailable" ? "No disponible" : "Requiere revisión"}<PabellonSnapshotNotices item={item} /></td>
      <td><span className="dashboard-inline-actions"><Button text icon="pi pi-eye" label="Ver solicitud" disabled={!item.request || query.isFetching} onClick={() => setSelected(viewKey + ":" + item.id)} /><Button text icon="pi pi-file" label="Protocolos" disabled={query.isFetching} onClick={() => setProtocolSelection(viewKey + ":" + item.id)} />{item.newborns && (item.newborns.eligible || item.newborns.records.length > 0) && <Button text icon="pi pi-users" label="Recién nacidos" disabled={query.isFetching} onClick={() => setNewbornSelection(viewKey + ":" + item.id)} />}</span></td>
    </tr>)}</tbody></table></div></details>)}</div>}
    <Dialog draggable={false} modal blockScroll maximizable className={styles.dialog} visible={Boolean(detail && !query.isFetching)} header={"Solicitud " + (detail?.request?.requestNumber ?? "")} onHide={() => setSelected(null)} style={{ width: "min(1500px, 96vw)", maxHeight: "94dvh" }}>{detail && <RequestDetail item={detail} />}</Dialog>
    {newbornItem && !query.isFetching && <PabellonNewbornsDialog key={viewKey + ":" + newbornItem.id} item={newbornItem} onHide={() => setNewbornSelection(null)} />}
    {protocolItem && <PabellonProtocolsDialog key={viewKey + ":" + protocolItem.id} source={source} actorUuid={actorUuid} patientUuid={patientUuid} surgeryId={protocolItem.id} onHide={() => setProtocolSelection(null)} />}
    </>}
  </div>;
}
