import { useQuery } from "@tanstack/react-query";
import { getPatientCarePolicy, type PatientCarePolicy } from "@/services/bahmni/carePolicy";

export function usePatientCarePolicy(patientUuid?: string) {
  return useQuery({ queryKey: ["patient-care-policy", patientUuid], queryFn: () => getPatientCarePolicy(patientUuid!), enabled: Boolean(patientUuid), staleTime: 0, retry: false });
}

export function PatientDeceasedNotice({ policy, unavailable = false }: { policy?: PatientCarePolicy; unavailable?: boolean }) {
  if (unavailable) return <p role="alert" className="warning-banner">No fue posible comprobar la condición de fallecimiento. El servidor volverá a verificarla antes de iniciar una atención.</p>;
  if (!policy?.dead) return null;
  return <div role="status" className="patient-deceased-notice" aria-label="Paciente fallecido"><strong>Paciente fallecido.</strong> {policy.deathDate ? `Fecha de defunción: ${policy.deathDate}.` : "Fecha de defunción no informada."} Puede consultar la historia. No se permite agendar, iniciar atención ambulatoria ni hospitalizar. El ingreso de Urgencia requiere autorización y motivo.</div>;
}

/** Read-only history stays available; enforcement of writes also lives in native OpenMRS services. */
export function PatientDeceasedBanner({ patientUuid }: { patientUuid?: string }) {
  const policy = usePatientCarePolicy(patientUuid);
  return <PatientDeceasedNotice policy={policy.data} unavailable={policy.isError} />;
}
