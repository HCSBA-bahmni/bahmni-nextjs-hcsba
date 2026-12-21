import { Button } from "primereact/button";
import { InputText } from "primereact/inputtext";
import { useEffect, useRef, useState } from "react";
import { formatChileRun } from "@/config-compat/validators";
import {
  lookupLocalPatientByRun, lookupLocalPatientByNip, lookupMpiPatientByIdentifier, lookupMpiIdentityForAdmission, mpiPatientDisplay,
  type MpiLookup, type MpiPatient,
} from "@/services/mpi/admission";
import { normalizedMpiIdentifier, type MpiIdentifier, type MpiIdentifierType } from "@/services/mpi/identifiers";
import { MpiLookupTrace } from "./MpiLookupTrace";
import { mpiDeceasedStatus } from "@/services/mpi/demographics";

export interface ConfirmedMpiIdentity { run?: string; identifier?: MpiIdentifier; patient?: MpiPatient; source?: string; crid?: string }

interface Props {
  localIdentityEnabled?: boolean;
  nipTypeUuid?: string;
  onContinue(identity: ConfirmedMpiIdentity): void;
  onOpenExisting(patientUuid: string, identity?: ConfirmedMpiIdentity, readOnly?: boolean): void;
}

function PatientCard({ patient, label }: { patient: MpiPatient; label: string }) {
  const details = mpiPatientDisplay(patient);
  const deceased = mpiDeceasedStatus(patient);
  return <article className={`mpi-admission-patient${deceased.dead ? " mpi-admission-patient--deceased" : ""}`}>
    <span>{label}</span>
    <strong>{details.name || "Nombre no informado"}</strong>
    <dl><div><dt>Sexo registral</dt><dd>{details.gender}</dd></div><div><dt>Nacimiento</dt><dd>{details.birthDate}</dd></div></dl>
    {deceased.dead && <p className="mpi-admission-deceased-label"><strong>Paciente fallecido</strong><span>{deceased.date ? `Fecha de defunción: ${deceased.date}` : "Fecha de defunción no informada"}</span></p>}
  </article>;
}

export function MpiAdmissionGate({ onContinue, onOpenExisting, localIdentityEnabled = false, nipTypeUuid }: Props) {
  const [run, setRun] = useState("");
  const [identifierType, setIdentifierType] = useState<MpiIdentifierType>("RUN");
  const [local, setLocal] = useState<MpiPatient[] | null>(null);
  const [mpi, setMpi] = useState<MpiLookup | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [otherDocumentChecked, setOtherDocumentChecked] = useState(false);
  const controller = useRef<AbortController | null>(null);
  useEffect(() => () => controller.current?.abort(), []);

  const changeRun = (value: string) => {
    controller.current?.abort();
    setLoading(false);
    setRun(value); setLocal(null); setMpi(null); setError(""); setOtherDocumentChecked(false);
  };
  const search = async () => {
    let identifier: MpiIdentifier;
    try { identifier = normalizedMpiIdentifier({ type: identifierType, value: run }); }
    catch (error) { return setError(error instanceof Error ? error.message : "Revise el documento."); }
    controller.current?.abort();
    const active = new AbortController();
    controller.current = active;
    setLoading(true); setError(""); setLocal(null); setMpi(null);
    try {
      // A failed local lookup must never be interpreted as permission to create a new record.
      const localPatients = identifierType === "RUN" ? await lookupLocalPatientByRun(run, active.signal) : await lookupLocalPatientByNip(run, nipTypeUuid ?? "", active.signal);
      if (active.signal.aborted) return;
      setLocal(localPatients);
      const lookup = identifierType === "RUN" ? await lookupMpiIdentityForAdmission(run, active.signal) : await lookupMpiPatientByIdentifier(identifier, active.signal);
      if (!active.signal.aborted) setMpi(lookup);
    } catch (cause) {
      if (!active.signal.aborted) setError(cause instanceof Error ? cause.message : "No fue posible verificar la identidad.");
    } finally {
      if (!active.signal.aborted) setLoading(false);
    }
  };
  const formattedRun = identifierType === "RUN" ? formatChileRun(run) : run.trim().toUpperCase();
  const confirmed = (patient?: MpiPatient): ConfirmedMpiIdentity => ({ ...(identifierType === "RUN" ? { run: formattedRun } : {}), identifier: { type: identifierType, value: formattedRun }, patient, source: mpi?.source, crid: mpi?.crid });
  const localPatient = local?.length === 1 ? local[0] : undefined;
  const localDeath = mpiDeceasedStatus(localPatient);
  const mpiDeath = mpiDeceasedStatus(mpi?.outcome === "match-unique" ? mpi.patients[0] : undefined);
  const deceased = localDeath.dead || mpiDeath.dead;
  const deathDate = localDeath.date ?? mpiDeath.date;
  const canOpenLocal = Boolean(localPatient?.id && mpi && !loading && !error && mpi.outcome !== "ambiguous");
  const canCreate = local?.length === 0 && mpi && !loading && !error && !mpi.stale && (mpi.outcome === "match-unique" || (mpi.outcome === "no-match" && mpi.source === "minsal"));

  return <section className="panel mpi-admission-gate" aria-labelledby="mpi-admission-title">
    <div className="mpi-admission-heading"><span className="pi pi-id-card" aria-hidden="true" /><div><h2 id="mpi-admission-title">Verificar datos del paciente</h2><p>Busque el RUN o NIP y compare los datos con el documento presentado antes de registrar una ficha.</p></div></div>
    <div className="toolbar mpi-admission-search"><div className="field"><label htmlFor="mpi-admission-type">Tipo de identificador MPI</label><select id="mpi-admission-type" className="p-inputtext" value={identifierType} onChange={event => { setIdentifierType(event.target.value as MpiIdentifierType); changeRun(""); }}><option value="RUN">RUN</option><option value="NIP" disabled={!nipTypeUuid}>NIP</option></select></div><div className="field"><label htmlFor="mpi-admission-run">{identifierType}</label><InputText id="mpi-admission-run" value={run} placeholder={identifierType === "RUN" ? "12345678-5" : "Identificador provisorio"} onChange={(event) => changeRun(event.target.value)} onBlur={() => setRun((current) => current ? (identifierType === "RUN" ? formatChileRun(current) : current.trim().toUpperCase()) : current)} onKeyDown={(event) => { if (event.key === "Enter") void search(); }} /></div><Button type="button" icon="pi pi-search" label="Consultar identidad" loading={loading} disabled={!run.trim()} onClick={() => void search()} /></div>
    {error && <p role="alert" className="error-banner">{error} Revise la búsqueda local y siga el procedimiento de contingencia; no cree una ficha a partir de esta consulta.</p>}
    {local && local.length > 1 && <p role="alert" className="error-banner">El identificador aparece en varias fichas del hospital. Solicite al gestor que revise estas fichas antes de continuar.</p>}
    {mpi?.stale && <p role="alert" className="warning-banner">El MPI nacional no pudo confirmar la identidad. La información disponible puede estar desactualizada. No se permite crear una ficha nueva desde esta verificación.</p>}
    {mpi?.outcome === "ambiguous" && <p role="alert" className="error-banner">Se encontró más de una identidad con este documento. Solicite revisión al gestor antes de crear una ficha.</p>}
    {mpi?.outcome === "no-match" && mpi.source !== "minsal" && !mpi.stale && <p role="alert" className="warning-banner">El índice interno no encontró una identidad, pero falta confirmación del MPI nacional. No cree una ficha nueva con este resultado.</p>}
    {mpi && <MpiLookupTrace lookup={mpi} />}{mpi && <div className="mpi-admission-provenance"><span>{mpi.provider === "mpi-local-qa-simulation" ? "Datos simulados del caso de ensayo" : mpi.source === "minsal" ? "Datos consultados en MINSAL" : "Datos del registro de identidad del hospital"}</span>{mpi.provider !== "mpi-local-qa-simulation" && mpi.syncedAt && <span>Última consulta nacional: {new Date(mpi.syncedAt).toLocaleString("es-CL", { timeZone: "America/Santiago" })}</span>}</div>}
    {deceased && <div role="alert" className="patient-deceased-notice" aria-label="Admisión bloqueada por fallecimiento"><strong>Paciente fallecido</strong><p>{deathDate ? `Fecha de defunción: ${deathDate}.` : "Fecha de defunción no informada."} La admisión ordinaria está bloqueada. Puede consultar la ficha existente. Urgencia requiere autorización y motivo.</p><p>Este bloqueo no elimina ni modifica la identidad registrada en el MPI local.</p></div>}
    {(local?.length || mpi?.patients.length) ? <div className="mpi-admission-candidates">{local?.map((patient, index) => <PatientCard key={`local-${patient.id ?? index}`} patient={patient} label="Ficha del hospital" />)}{mpi?.patients.map((patient, index) => <PatientCard key={`mpi-${patient.id ?? index}`} patient={patient} label={mpi.provider === "mpi-local-qa-simulation" ? "Datos simulados del caso preparado" : mpi.source === "minsal" ? "Datos informados por MINSAL" : "Registro de identidad del hospital"} />)}</div> : null}
    {mpi?.outcome === "no-match" && mpi.source === "minsal" && !mpi.stale && local?.length === 0 && <p className="success-banner">No se encontraron antecedentes para este {identifierType}. Complete los datos del paciente con el documento a la vista.</p>}
    <div className="actions mpi-admission-actions">
      {deceased && <Button type="button" icon="pi pi-ban" label="Admisión bloqueada" disabled />}
      {canOpenLocal && <Button type="button" icon={deceased ? "pi pi-eye" : "pi pi-user"} outlined={deceased} label={deceased ? "Ver ficha (solo consulta)" : "Abrir ficha existente"} onClick={() => onOpenExisting(localPatient!.id!, mpi && !mpi.stale && mpi.outcome === "match-unique"
        ? confirmed(mpi.patients[0]) : undefined, deceased)} />}
      {canCreate && <Button type="button" icon={deceased ? "pi pi-id-card" : "pi pi-check"} label={deceased ? "Registrar identidad de paciente fallecido" : "Continuar con estos datos"} onClick={() => onContinue(confirmed(mpi.outcome === "match-unique" ? mpi.patients[0] : undefined))} />}
    </div>
    <details className="mpi-admission-without-run"><summary>La persona no tiene RUN</summary><p>{localIdentityEnabled ? "Puede registrarse con pasaporte u otro documento. Antes de guardar se buscarán posibles coincidencias. Si hay dudas, un gestor revisará la identidad y la ficha podrá seguir utilizándose." : "Busque primero la ficha con el documento disponible. Si corresponde crearla, la verificación de identidad quedará pendiente."}</p><label className="checkbox-row"><input type="checkbox" checked={otherDocumentChecked} onChange={(event) => setOtherDocumentChecked(event.target.checked)} /> Confirmo que revisé la búsqueda local con el documento presentado.</label><Button type="button" outlined label="Continuar con otro documento" disabled={deceased || Boolean(run.trim()) || !otherDocumentChecked} onClick={() => onContinue({})} /></details>
  </section>;
}
