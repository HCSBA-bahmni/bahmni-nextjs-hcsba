import type { MpiIdentifier } from "@/services/mpi/identifiers";
import { MpiLookupTrace } from "./MpiLookupTrace";
import { useQuery } from "@tanstack/react-query";
import { Button } from "primereact/button";
import { useEffect, useRef, useState } from "react";
import { getConceptAnswers, type PersonAttributeType } from "@/services/bahmni/metadata";
import { lookupMpiPatientByIdentifier, type MpiPatient, type MpiLookup } from "@/services/mpi/admission";
import { mergeMpiDemographics } from "@/services/mpi/demographics";
import type { PatientFormValues } from "@/types/bahmni";
import { PATIENT_ATTRIBUTE_CATALOG_STALE_TIME_MS } from "./useRequiredPatientAttributeCatalogs";

export function MpiDemographicsReview({ run, current, attributeTypes, onApply, initialPatient, onHandled, fromLegacyIdentifier = false, identifier }: {
  identifier?: MpiIdentifier;
  run: string; current: Partial<PatientFormValues>; attributeTypes: PersonAttributeType[];
  onApply(patch: Partial<PatientFormValues>): void;
  initialPatient?: MpiPatient;
  onHandled?(): void;
  fromLegacyIdentifier?: boolean;
}) {
  const nationality = attributeTypes.find(type => (type.name ?? type.display) === "nationality");
  const conceptUuid = nationality?.concept?.uuid;
  const catalog = useQuery({ queryKey: ["concept-answers", conceptUuid], queryFn: () => getConceptAnswers(conceptUuid!), enabled: Boolean(conceptUuid), staleTime: PATIENT_ATTRIBUTE_CATALOG_STALE_TIME_MS });
  const [candidate, setCandidate] = useState<MpiPatient | undefined>(initialPatient);
  const [lastLookup, setLastLookup] = useState<MpiLookup>();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState(initialPatient ? "Se conservan los datos MPI que acaba de consultar. Compárelos antes de aplicarlos a esta ficha." : "");
  const controller = useRef<AbortController | null>(null);
  useEffect(() => () => controller.current?.abort(), []);
  const preview = mergeMpiDemographics(candidate, current, attributeTypes, { [conceptUuid ?? ""]: catalog.data ?? [] });
  const consult = async (force: boolean) => {
      controller.current?.abort();
      const request = new AbortController(); controller.current = request;
      setBusy(true); setCandidate(undefined); setMessage("");
      onHandled?.();
      try {
        const result = await lookupMpiPatientByIdentifier(identifier ?? { type: "RUN", value: run }, request.signal, force);
        if (request.signal.aborted) return;
        setLastLookup(result);
        if (result.stale) setMessage("MPI devolvió datos sin vigencia confirmada. No se aplicaron cambios; vuelva a consultar cuando esté disponible.");
        else if (result.outcome !== "match-unique") setMessage(result.outcome === "ambiguous" ? "MPI encontró más de una identidad. Resuelva la identidad antes de aplicar datos." : "MPI no encontró una identidad. Se conservan los datos locales.");
        else { setCandidate(result.patients[0]); setMessage("Compare los datos con el documento presentado antes de aplicarlos."); }
      } catch (error) { if (!request.signal.aborted) setMessage(error instanceof Error ? error.message : "No fue posible consultar MPI."); }
      finally { if (!request.signal.aborted) setBusy(false); }

  };
  return <section className="panel" aria-label="Nacionalidad y fallecimiento MPI">
    <h2>Datos demográficos desde MPI</h2>
    <p>Consulte y coteje nacionalidad y fallecimiento. Se conserva la nacionalidad local informada. Los cambios se guardan al seleccionar Guardar.</p>
    {fromLegacyIdentifier && <p>RUN de consulta obtenido del identificador histórico de esta ficha.</p>}
    <Button type="button" outlined label="Consultar datos MPI" loading={busy} disabled={busy || Boolean(conceptUuid && catalog.isPending)} onClick={() => void consult(false)} />
    <Button type="button" text label="Actualizar desde MPI nacional" disabled={busy || Boolean(conceptUuid && catalog.isPending)} onClick={() => void consult(true)} />
    {lastLookup && <MpiLookupTrace lookup={lastLookup} />}
    {catalog.isError && <p role="alert" className="error-banner">No fue posible cargar el catálogo de nacionalidad. Reintente la consulta del catálogo antes de aplicar datos. <Button type="button" label="Reintentar catálogo" text onClick={() => void catalog.refetch()} /></p>}
    <div role="status" aria-live="polite">
      {message && <p>{message}</p>}
      {candidate && <><ul>{preview.messages.map((text, index) => <li key={index}>{text}</li>)}</ul><Button type="button" label="Aplicar datos al formulario" disabled={catalog.isError || Boolean(conceptUuid && catalog.isPending)} onClick={() => {
        onApply(preview.patch); setCandidate(undefined); onHandled?.(); setMessage("Datos aplicados al formulario. Revise los campos y seleccione Guardar para persistirlos.");
      }} /><Button type="button" text label="Descartar datos MPI" onClick={() => { setCandidate(undefined); onHandled?.(); setMessage("Se conservaron los datos del formulario."); }} /></>}
    </div>
  </section>;
}

