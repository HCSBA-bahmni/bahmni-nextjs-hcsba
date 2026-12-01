import { useRef, useState } from "react";
import { useRouter } from "next/router";
import { Button } from "primereact/button";
import { InputTextarea } from "primereact/inputtextarea";
import { useAuth } from "@/features/auth/AuthContext";
import { getPatientCarePolicy, emergencyVisitAuthorization, type PatientCarePolicy } from "@/services/bahmni/carePolicy";
import { getActiveVisits, startVisit } from "@/services/bahmni/visits";
import { audit } from "@/services/bahmni/audit";
import type { PatientFormValues } from "@/types/bahmni";

export function DeceasedPatientReadOnly({ values, policy, locationUuid, unavailable = false, reportedDate, reportedDead = false, onConfirmDeath, syncPending = false, onRetrySync }: {
  values: Partial<PatientFormValues>; policy?: PatientCarePolicy; locationUuid?: string; unavailable?: boolean; reportedDate?: string; reportedDead?: boolean;
  onConfirmDeath?(): Promise<void>; syncPending?: boolean; onRetrySync?(): Promise<void>;
}) {
  const router = useRouter();
  const { user } = useAuth();
  const [reason, setReason] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [uncertain, setUncertain] = useState(false);
  const submitted = useRef(false);
  const [confirmed, setConfirmed] = useState(false);
  const [deathBusy, setDeathBusy] = useState(false);
  const [deathUncertain, setDeathUncertain] = useState(false);
  const deathSubmitted = useRef(false);
  const syncSubmitted = useRef(false);
  const confirmDeath = async () => {
    if (!onConfirmDeath || !confirmed || deathSubmitted.current) return;
    deathSubmitted.current = true; setDeathBusy(true); setError("");
    try { await onConfirmDeath(); }
    catch (cause) { setDeathUncertain(true); setError(`${cause instanceof Error ? cause.message : "No se pudo confirmar el registro."} Vuelva a abrir la ficha y revise el estado guardado antes de otra confirmación.`); }
    finally { setDeathBusy(false); }
  };
  const date = policy?.deathDate ?? values.deathDate ?? reportedDate;
  const knownDeceased = Boolean(policy?.dead || values.dead || reportedDead);
  const emergencyAllowed = policy?.dead === true && policy.canRegisterEmergency && Boolean(locationUuid) && !syncPending;
  const enterEmergency = async () => {
    if (submitted.current || !values.uuid || !locationUuid || !emergencyAllowed) return;
    submitted.current = true; setBusy(true); setError("");
    let attemptedWrite = false;
    try {
      const latest = await getPatientCarePolicy(values.uuid);
      if (!latest.dead) throw new Error("La condición del paciente cambió. Vuelva a consultar la ficha antes de continuar.");
      const authorization = emergencyVisitAuthorization(latest, latest.emergencyVisitTypeUuid, reason);
      const active = await getActiveVisits(values.uuid);
      if (active.length) throw new Error("El paciente ya tiene una visita activa. Revise esa visita; no se inició otra.");
      attemptedWrite = true;
      const visit = await startVisit(values.uuid, latest.emergencyVisitTypeUuid, locationUuid, authorization);
      void audit("OPEN_VISIT", JSON.stringify({ visitUuid: visit.uuid, visitType: "Urgencia" }), values.uuid, "MODULE_LABEL_REGISTRATION_KEY");
      setUncertain(true); // Never repeat a confirmed creation if navigation subsequently fails.
      await router.push({ pathname: `/registration/patient/${values.uuid}/visit`, query: { visitUuid: visit.uuid } });
    } catch (cause) {
      if (attemptedWrite) {
        setUncertain(true);
        setError("El ingreso de Urgencia no quedó confirmado en pantalla. Revise las visitas de esta ficha antes de intentar otro ingreso.");
      } else {
        submitted.current = false;
        setError(cause instanceof Error ? cause.message : "No fue posible comprobar la autorización de Urgencia.");
      }
    } finally { setBusy(false); }
  };
  return <section className="panel patient-read-only" aria-labelledby="patient-read-only-title">
    <h2 id="patient-read-only-title">Ficha en modo consulta</h2>
    {knownDeceased && !policy?.dead && <div className="patient-deceased-notice" role="status" aria-label="Admisión ordinaria bloqueada"><strong>Paciente fallecido</strong><p>{date ? `Fecha de defunción: ${date}.` : "Fecha de defunción no informada."} La admisión ordinaria y la edición desde este ingreso están bloqueadas. La identidad se conserva en el MPI local.</p>{reportedDead && !values.dead && <p>El fallecimiento informado por MPI requiere conciliación con la ficha clínica antes de continuar.</p>}</div>}
    {unavailable && <p role="alert" className="warning-banner">No fue posible verificar la condición de fallecimiento. La ficha permanece en modo consulta hasta completar esa comprobación.</p>}
    {onConfirmDeath && reportedDead && !values.dead && !policy?.dead && !unavailable && <section className="panel" aria-label="Confirmar fallecimiento informado por MPI"><h3>Registrar fallecimiento en la ficha existente</h3><p>Se conserva la identidad y la demografía local. Esta confirmación guarda únicamente el cambio de fallecimiento en la ficha del hospital y sincroniza su identidad; no inicia una atención.</p><label className="checkbox-row"><input type="checkbox" checked={confirmed} disabled={deathBusy || deathUncertain} onChange={event => setConfirmed(event.target.checked)} /> Confirmo que cotejé la identidad y el fallecimiento informado por MPI.</label><Button type="button" label="Confirmar y guardar fallecimiento" icon="pi pi-save" loading={deathBusy} disabled={!confirmed || deathBusy || deathUncertain} onClick={() => void confirmDeath()} /></section>}
    {syncPending && <div role="alert" className="warning-banner"><p>El fallecimiento quedó guardado en el hospital. Falta completar la sincronización de identidad; no repita el guardado.</p>{onRetrySync && <Button type="button" label="Completar sincronización de identidad" disabled={deathBusy} onClick={async () => { if (syncSubmitted.current) return; syncSubmitted.current = true; setDeathBusy(true); setError(""); try { await onRetrySync(); } catch { setError("La sincronización de identidad sigue pendiente. La defunción local permanece guardada."); } finally { syncSubmitted.current = false; setDeathBusy(false); } }} />}</div>}
    <dl className="patient-read-only-data"><div><dt>Paciente</dt><dd>{[values.givenName, values.middleName, values.familyName, values.familyName2].filter(Boolean).join(" ")}</dd></div><div><dt>Número clínico</dt><dd>{values.identifier}</dd></div><div><dt>Sexo registral</dt><dd>{({ F: "Femenino", M: "Masculino", O: "Otro", U: "Desconocido" } as Record<string, string>)[values.gender ?? ""] ?? "No informado"}</dd></div><div><dt>Nacimiento</dt><dd>{values.birthDate || "No informado"}</dd></div></dl>
    <p>Puede revisar los antecedentes disponibles. Este ingreso no permite guardar cambios ni iniciar atención ambulatoria u hospitalización.</p>
    {policy?.dead && policy.canRegisterEmergency && <details className="patient-emergency-exception"><summary>Ingreso excepcional de Urgencia autorizado</summary><p>Se registra sólo el tipo de visita de Urgencia configurado, con motivo y verificación nativa de sus permisos.</p><label htmlFor="read-only-emergency-reason">Motivo del ingreso de Urgencia</label><InputTextarea id="read-only-emergency-reason" value={reason} maxLength={500} rows={3} onChange={event => setReason(event.target.value)} disabled={busy || uncertain} aria-describedby="read-only-emergency-help" /><small id="read-only-emergency-help">Entre 10 y 500 caracteres. {user?.display ? `Operador: ${user.display}.` : "Se registra el usuario autenticado."}</small><Button type="button" label="Registrar ingreso de Urgencia" icon="pi pi-exclamation-circle" loading={busy} disabled={!emergencyAllowed || reason.trim().length < 10 || reason.trim().length > 500 || busy || uncertain} onClick={() => void enterEmergency()} /></details>}
    {error && <p role="alert" className="error-banner">{error}</p>}
  </section>;
}
