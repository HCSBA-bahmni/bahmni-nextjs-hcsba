import { skipToken, useQuery, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/router";
import { Button } from "primereact/button";
import { useState } from "react";
import { AppShell } from "@/components/AppShell";
import { hasPrivilege } from "@/services/bahmni/auth";
import { parseRegistrationConfig } from "@/config-compat/registrationConfig";
import { AuthGuard } from "@/features/auth/AuthGuard";
import { useAuth } from "@/features/auth/AuthContext";
import { LegacyPatientMigrationDialog, type LegacyPatientMigrationRequest } from "@/features/registration/LegacyPatientMigrationDialog";
import { PatientForm } from "@/features/registration/PatientForm";
import { DeceasedPatientReadOnly } from "@/features/registration/DeceasedPatientReadOnly";
import { usePatientCarePolicy } from "@/features/clinical/PatientDeceasedNotice";
import { confirmedMpiDeath, mpiDeceasedStatus } from "@/services/mpi/demographics";
import { executeRegistrationWorkflow } from "@/features/registration/executeWorkflow";
import { existingInstitutionalIdentifier, generateInstitutionalIdentifier, migrateLegacyPrimaryIdentifier, preMpiRunAddition } from "@/features/registration/legacyPatientMigration";
import { useRequiredPatientAttributeCatalogs } from "@/features/registration/useRequiredPatientAttributeCatalogs";
import { useRegistrationWorkflow } from "@/features/registration/useRegistrationWorkflow";
import { useMpiIdentityReview } from "@/features/registration/useMpiIdentityReview";
import { MPI_DEMOGRAPHICS_HANDOFF_TTL_MS, mpiDemographicsHandoffKey, validMpiDemographicsHandoff, type MpiDemographicsHandoff } from "@/features/registration/mpiDemographicsHandoff";
import { IdentityReviewStatus } from "@/features/registration/IdentityReviewStatus";
import { ClinicalChartGuard } from "@/features/registration/ClinicalChartGuard";
import { valuesForPendingReview } from "@/services/mpi/localIdentity";
import { getAddressLevels } from "@/services/bahmni/address";
import { loadAppConfig } from "@/services/bahmni/config";
import { getIdentifierTypes, getPersonAttributeTypes, getRelationshipTypes, type PersonAttributeType } from "@/services/bahmni/metadata";
import { getPatientIdentifierMetadata, metadataValues, savePatientIdentifierMetadata, type IdentifierMetadataRecord } from "@/services/bahmni/identifierMetadata";
import { generateIdentifier, getPatientProfile, isPatientImageDataUrl, patientImageUrl, savePatient, uploadPatientImage } from "@/services/bahmni/patients";
import { enrollPatientBiometrics } from "@/services/biometrics";
import { hasRunChanged, mpiAdmissionMode, runFromForm, syncPatientWithMpi } from "@/services/mpi/admission";
import type { PatientFormValues } from "@/types/bahmni";

interface PendingLegacyMigration extends LegacyPatientMigrationRequest {
  resolve(confirmed: boolean): void;
}

export function profileToForm(profile: Record<string, unknown>, uuid: string, attributeTypes: PersonAttributeType[], identifierMetadata: IdentifierMetadataRecord[] = []): Partial<PatientFormValues> {
  const person = (profile.person ?? (profile.patient as Record<string, unknown> | undefined)?.person ?? profile) as Record<string, unknown>;
  const patient = (profile.patient ?? profile) as Record<string, unknown>;
  const nameRows = ((person.names as Array<Record<string, unknown>> | undefined) ?? []).filter(n=>n.voided!==true);
  const names = nameRows.find(n=>n.preferred===true) ?? nameRows[0] ?? {};
  const addressRows = ((person.addresses as Array<Record<string, unknown>> | undefined) ?? []).filter(a=>a.voided!==true);
  const address = addressRows.find(a=>a.preferred===true) ?? addressRows[0] ?? {};
  const rawIdentifiers = ((patient.identifiers as Array<Record<string, unknown>> | undefined) ?? []).filter(item => item.voided !== true);
  const identifier = rawIdentifiers.find((item) => item.preferred === true) ?? rawIdentifiers[0] ?? {};
  const additionalIdentifiers = rawIdentifiers.filter((item) => item !== identifier).flatMap((item) => {
    const identifierType = item.identifierType as { uuid?: string } | string | undefined;
    const typeUuid = typeof identifierType === "string" ? identifierType : identifierType?.uuid;
    if (!typeUuid) return [];
    const source = item.identifierSource as { uuid?: string; prefix?: string } | undefined;
    const identifierLocation = item.location as { uuid?: string } | string | undefined;
    const identifierUuid = typeof item.uuid === "string" ? item.uuid : undefined;
    const metadata = identifierMetadata.find((entry) => entry.identifierUuid === identifierUuid);
    return [{ uuid: identifierUuid, identifier: String(item.identifier ?? ""), identifierTypeUuid: typeUuid, identifierSourceUuid: source?.uuid ?? (typeof item.identifierSourceUuid === "string" ? item.identifierSourceUuid : undefined), identifierPrefix: source?.prefix ?? (typeof item.identifierPrefix === "string" ? item.identifierPrefix : undefined), locationUuid: typeof identifierLocation === "string" ? identifierLocation : identifierLocation?.uuid, metadata: metadataValues(metadata) }];
  });
  const primaryIdentifierMetadata = metadataValues(identifierMetadata.find(entry => entry.identifierUuid === identifier.uuid));
  const rawAttributes = ((person.attributes as Array<{ attributeType?: { uuid?: string; name?: string; display?: string }; value?: unknown; voided?: boolean }> | undefined) ?? []).filter(item => item.voided !== true);
  const rawRelationships = ((profile.relationships as Array<Record<string, unknown>> | undefined) ?? []).filter(item => item.voided !== true);
  const attributes = Object.fromEntries(rawAttributes.flatMap((item) => item.attributeType?.uuid ? [[item.attributeType.uuid, typeof item.value === "object" && item.value && "uuid" in item.value ? (item.value as { uuid: string }).uuid : item.value]] : []));
  const attributeUuids = Object.fromEntries(rawAttributes.flatMap((item) => item.attributeType?.uuid && "uuid" in item && typeof item.uuid === "string" ? [[item.attributeType.uuid, item.uuid]] : []));
  const phoneUuid = attributeTypes.find((type) => (type.name ?? type.display) === "phoneNumber")?.uuid;
  const relationships = rawRelationships.flatMap((item) => {
    const type = item.relationshipType as { uuid?: string } | undefined;
    const personA = item.personA as { uuid?: string; display?: string } | undefined;
    const personB = item.personB as { uuid?: string; display?: string } | undefined;
    const related = personA?.uuid === uuid ? personB : personA;
    return type?.uuid && related?.uuid ? [{ relationshipTypeUuid: type.uuid, personUuid: related.uuid, personDisplay: related.display, relationshipUuid: typeof item.uuid === "string" ? item.uuid : undefined, patientIsA: personA?.uuid === uuid }] : [];
  });
  const birthtime = typeof person.birthtime === "string" && person.birthtime.includes("T") ? person.birthtime.split("T")[1]?.slice(0, 5) : undefined;
  const primaryIdentifierLocation = identifier.location as { uuid?: string } | string | undefined;
  return {
    uuid, primaryIdentifierMetadata, nameUuid: typeof names.uuid === "string" ? names.uuid : undefined, addressUuid: typeof address.uuid === "string" ? address.uuid : undefined, identifierUuid: typeof identifier.uuid === "string" ? identifier.uuid : undefined, givenName: String(names.givenName ?? ""), middleName: String(names.middleName ?? ""), familyName: String(names.familyName ?? ""), familyName2: String(names.familyName2 ?? ""), gender: String(person.gender ?? ""),
    birthDate: typeof person.birthdate === "string" ? person.birthdate.slice(0, 10) : "", birthDateEstimated: Boolean(person.birthdateEstimated), birthTime: birthtime,
    identifier: String(identifier.identifier ?? ""), identifierTypeUuid: String((identifier.identifierType as { uuid?: string } | undefined)?.uuid ?? identifier.identifierType ?? ""), identifierSourceUuid: String((identifier.identifierSource as { uuid?: string } | undefined)?.uuid ?? identifier.identifierSourceUuid ?? "") || undefined, identifierPrefix: String((identifier.identifierSource as { prefix?: string } | undefined)?.prefix ?? identifier.identifierPrefix ?? "") || undefined, locationUuid: typeof primaryIdentifierLocation === "string" ? primaryIdentifierLocation : primaryIdentifierLocation?.uuid, additionalIdentifiers,
    address1: String(address.address1 ?? ""), address2: String(address.address2 ?? ""), address3: String(address.address3 ?? ""), address4: String(address.address4 ?? ""), address5: String(address.address5 ?? ""), address6: String(address.address6 ?? ""), cityVillage: String(address.cityVillage ?? ""), countyDistrict: String(address.countyDistrict ?? ""), stateProvince: String(address.stateProvince ?? ""), country: String(address.country ?? ""), postalCode: String(address.postalCode ?? ""),
    phoneNumber: phoneUuid ? String(attributes[phoneUuid] ?? "") : "", attributes, attributeUuids, relationships, dead: Boolean(person.dead), deathDate: typeof person.deathDate === "string" ? person.deathDate.slice(0, 10) : undefined,
    image: patientImageUrl(uuid, Date.now()),
    causeOfDeathUuid: typeof person.causeOfDeath === "string" ? person.causeOfDeath : (person.causeOfDeath as { uuid?: string } | undefined)?.uuid,
    causeOfDeathNonCoded: typeof person.causeOfDeathNonCoded === "string" ? person.causeOfDeathNonCoded : undefined,
  };
}

export default function EditPatient() {
  const router = useRouter();
  const identityReview = useMpiIdentityReview(target => void router.push(`/registration/patient/${encodeURIComponent(target)}`));
  const { location, user } = useAuth();
  const saveDisabledReason = hasPrivilege(user, "Edit Patients") ? undefined : "Tu cuenta permite consultar esta ficha. Se requiere el permiso de edición de pacientes para guardar cambios demográficos.";
  const [mpiRetrying, setMpiRetrying] = useState(false);
  const [mpiRetryError, setMpiRetryError] = useState("");
  const [mpiRecovered, setMpiRecovered] = useState(false);
  const [pendingMigration, setPendingMigration] = useState<PendingLegacyMigration>();
  const queryClient = useQueryClient();
  const uuid = typeof router.query.patientUuid === "string" ? router.query.patientUuid : "";
  const handoffKey = mpiDemographicsHandoffKey(uuid, user?.uuid ?? "", location?.uuid ?? "");
  const handoff = useQuery<MpiDemographicsHandoff>({ queryKey: handoffKey, queryFn: skipToken, enabled: false, gcTime: MPI_DEMOGRAPHICS_HANDOFF_TTL_MS });
  const profile = useQuery({ queryKey: ["patient", uuid], queryFn: () => getPatientProfile(uuid), enabled: Boolean(uuid) });
  const carePolicy = usePatientCarePolicy(uuid);
  const identifiers = useQuery({ queryKey: ["identifier-types"], queryFn: getIdentifierTypes });
  const attributes = useQuery({ queryKey: ["person-attribute-types"], queryFn: getPersonAttributeTypes });
  const relationships = useQuery({ queryKey: ["relationship-types"], queryFn: getRelationshipTypes });
  const addressLevels = useQuery({ queryKey: ["address-levels"], queryFn: getAddressLevels });
  const identifierMetadata = useQuery({ queryKey: ["identifier-metadata", uuid], queryFn: () => getPatientIdentifierMetadata(uuid), enabled: Boolean(uuid), retry: false });
  const descriptor = useQuery({ queryKey: ["app-config", "registration"], queryFn: () => loadAppConfig("registration") });
  const config = descriptor.data ? parseRegistrationConfig(descriptor.data) : undefined;
  const requiredAttributeCatalogs = useRequiredPatientAttributeCatalogs(attributes.data ?? [], config?.mandatoryAttributeNames ?? []);
  const workflow = useRegistrationWorkflow(uuid, config);
  const queries = [profile, identifiers, attributes, descriptor];
  const loading = queries.some((query) => query.isLoading) || carePolicy.isLoading || identifierMetadata.isLoading || requiredAttributeCatalogs.isLoading;
  const failed = queries.some((query) => query.isError) || requiredAttributeCatalogs.isError;
  const optionalFailure = relationships.isError || addressLevels.isError || identifierMetadata.isError;
  const initialValues = profile.data ? profileToForm(profile.data, uuid, attributes.data ?? [], identifierMetadata.data ?? []) : undefined;
  const initialMpiIdentity = initialValues ? validMpiDemographicsHandoff(handoff.data, uuid, initialValues, identifiers.data ?? [], undefined, identityReview.identifierMap) : undefined;
  const resolveMigration = (confirmed: boolean) => {
    const pending = pendingMigration;
    setPendingMigration(undefined);
    pending?.resolve(confirmed);
  };
  const confirmLegacyMigration = (request: LegacyPatientMigrationRequest) => new Promise<boolean>((resolve) => {
    setPendingMigration({ ...request, resolve });
  });

  const mpiDeath = mpiDeceasedStatus(initialMpiIdentity?.patient);
  const invalidateDeath = async () => {
    await Promise.all([queryClient.invalidateQueries({ queryKey: ["patient", uuid] }), queryClient.invalidateQueries({ queryKey: ["patient-care-policy", uuid] })]);
  };
  const syncConfirmedDeath = async () => {
    await syncPatientWithMpi(uuid);
    await router.replace({ pathname: `/registration/patient/${encodeURIComponent(uuid)}`, query: { view: "readonly" } });
  };
  const confirmReportedDeath = async () => {
    if (saveDisabledReason) throw new Error(saveDisabledReason);
    // Re-read the native chart and its documents immediately before changing death status.
    const [latest, metadata] = await Promise.all([getPatientProfile(uuid), getPatientIdentifierMetadata(uuid)]);
    const current = profileToForm(latest, uuid, attributes.data ?? [], metadata);
    const identity = validMpiDemographicsHandoff(handoff.data, uuid, current, identifiers.data ?? [], undefined, identityReview.identifierMap);
    if (!identity) throw new Error("La verificación MPI expiró o cambió el documento. Consulte nuevamente la identidad.");
    const death = confirmedMpiDeath(identity.patient, current.birthDate);
    if (current.dead && death.deathDate && current.deathDate !== death.deathDate) throw new Error("La ficha ya tiene otro registro de fallecimiento. Solicite conciliación especializada.");
    if (!current.dead) {
      const values = { ...current, ...death, causeOfDeathNonCoded: current.causeOfDeathUuid || current.causeOfDeathNonCoded ? current.causeOfDeathNonCoded : "Causa no informada por MPI" } as PatientFormValues;
      try { await savePatient(values); }
      catch (error) {
        // A lost/HTML response is not evidence that OpenMRS rolled back. Read before recovery.
        const recovered = profileToForm(await getPatientProfile(uuid), uuid, attributes.data ?? [], metadata);
        await invalidateDeath();
        if (!recovered.dead || (death.deathDate && recovered.deathDate !== death.deathDate)) throw error;
      }
    }
    const stored = profileToForm(await getPatientProfile(uuid), uuid, attributes.data ?? [], metadata);
    if (!stored.dead || (death.deathDate && stored.deathDate !== death.deathDate)) { await invalidateDeath(); throw new Error("No se confirmó la defunción en la lectura posterior del hospital."); }
    queryClient.removeQueries({ queryKey: handoffKey, exact: true });
    try { await syncConfirmedDeath(); }
    catch { await router.replace({ pathname: `/registration/patient/${encodeURIComponent(uuid)}`, query: { view: "readonly", mpi: "pending" } }); }
    await invalidateDeath();
  };
  if (profile.data && initialValues && (router.query.view === "readonly" || initialValues.dead || mpiDeath.dead || carePolicy.data?.dead || carePolicy.isError)) {
    return <AuthGuard><AppShell title="Consultar paciente"><ClinicalChartGuard patientUuid={uuid}><DeceasedPatientReadOnly values={initialValues} policy={carePolicy.data} locationUuid={workflow.visitLocationUuid} unavailable={carePolicy.isError} reportedDate={mpiDeath.date} reportedDead={mpiDeath.dead} onConfirmDeath={!saveDisabledReason && !loading && !failed && !initialValues.dead && mpiDeath.dead && !carePolicy.data?.dead && !carePolicy.isError ? confirmReportedDeath : undefined} syncPending={router.query.mpi === "pending"} onRetrySync={syncConfirmedDeath} /></ClinicalChartGuard></AppShell></AuthGuard>;
  }

  return <AuthGuard><AppShell title="Editar paciente">
    <ClinicalChartGuard patientUuid={uuid}>
    {identityReview.dialog}
    <IdentityReviewStatus patientUuid={uuid} />
    {router.query.saved === "1" && <p role="status" className="success-banner">Paciente guardado correctamente.</p>}
    {router.query.workflow === "pending" && <p role="alert" className="warning-banner">La ficha se guardó, pero falta completar la continuación de Registro. Revise las visitas de esta misma ficha antes de reintentar.</p>}
    {router.query.eis === "pending" && <p role="alert" className="warning-banner">La ficha se guardó, pero faltan los datos complementarios del documento. Revise el documento y guarde esta misma ficha para completar el registro; no cree otro paciente.</p>}
    {router.query.mpi === "no-run" && <p role="status" className="warning-banner">La ficha se creó sin RUN. El vínculo MPI queda pendiente hasta contar con un identificador admitido para el pareo.</p>}
    {router.query.mpi === "pending" && !mpiRecovered && <div role="alert" className="warning-banner mpi-retry-banner"><span>La ficha se guardó, pero falta completar la verificación de identidad. No cree otra ficha.</span>{mpiAdmissionMode === "integrated" && <Button type="button" label="Completar verificación" loading={mpiRetrying} onClick={async () => { setMpiRetrying(true); setMpiRetryError(""); try { if (!initialValues) throw new Error("Espere la carga de la ficha antes de reintentar."); const review = typeof router.query.reviewCase === "string" ? { caseId: router.query.reviewCase, patientUuid: uuid } : await identityReview.prepare(initialValues as PatientFormValues, identifiers.data ?? [], uuid, initialValues); if (review === null) return; await syncPatientWithMpi(uuid, review); setMpiRecovered(true); await queryClient.invalidateQueries({ queryKey: ["patient", uuid] }); await queryClient.invalidateQueries({ queryKey: ["identity-reviews", uuid] }); } catch (error) { setMpiRetryError(error instanceof Error ? error.message : "No fue posible vincular la ficha."); } finally { setMpiRetrying(false); } }} />}</div>}
    {mpiRetryError && <p role="alert" className="error-banner">{mpiRetryError}</p>}
    {mpiRecovered && <p role="status" className="success-banner">Se completó el envío de los antecedentes de identidad.</p>}
    {router.query.photo === "pending" && <p role="alert" className="warning-banner">La ficha se creó, pero la fotografía quedó pendiente. Puede volver a adjuntarla en esta ficha.</p>}
    {router.query.biometric === "failed" && <p role="alert" className="warning-banner">El paciente y su fotografía se guardaron, pero no fue posible registrar la plantilla biométrica. Puede volver a tomar la foto e intentarlo nuevamente.</p>}
    {loading && <p role="status">Cargando paciente y configuración…</p>}
    {failed && <p role="alert" className="error-banner">No fue posible cargar el perfil completo del paciente.</p>}
    {optionalFailure && <p role="status" className="warning-banner">Relaciones o dirección jerárquica no están disponibles temporalmente; el resto del perfil puede editarse.</p>}
    {pendingMigration && <LegacyPatientMigrationDialog request={pendingMigration} onCancel={() => resolveMigration(false)} onConfirm={() => resolveMigration(true)} />}
    {!loading && !failed && profile.data && config && <PatientForm initial={{ ...initialValues, locationUuid: initialValues?.locationUuid ?? location?.uuid }} initialMpiIdentity={initialMpiIdentity} onMpiDemographicsHandled={() => queryClient.removeQueries({ queryKey: handoffKey, exact: true })} activeLocationUuid={location?.uuid} config={config} workflow={workflow} identifierTypes={identifiers.data ?? []} mpiIdentifierMap={identityReview.identifierMap} attributeTypes={attributes.data ?? []} relationshipTypes={relationships.data ?? []} addressLevels={addressLevels.data ?? []} onGenerateId={(identifierSourceName) => generateIdentifier(identifierSourceName ?? config.defaultIdentifierPrefix)} saveDisabledReason={saveDisabledReason} onSave={async (values, jumpAccepted, intent) => {
      if (saveDisabledReason) throw new Error(saveDisabledReason);
      const identifierTypes = identifiers.data ?? [];
      const original = profileToForm(profile.data, uuid, attributes.data ?? [], identifierMetadata.data ?? []);
      let valuesToSave = values;
      if (identityReview.enabled && hasRunChanged(original, values, identifierTypes) && runFromForm(original, identifierTypes)) {
        throw new Error("Cambiar o retirar un RUN existente requiere adjudicación especializada; no se modificó la ficha.");
      }
      if (mpiAdmissionMode === "integrated") {
        if (hasRunChanged(original, values, identifiers.data ?? []) && (!identityReview.enabled || preMpiRunAddition(original, values, identifierTypes))) {
          const addition = preMpiRunAddition(original, values, identifierTypes);
          if (!addition) {
            throw new Error(runFromForm(original, identifierTypes)
              ? "El RUN cambió. Verifique la identidad en admisión antes de guardar la corrección."
              : "El RUN ingresado no coincide con el identificador histórico de esta ficha. Se requiere adjudicar la identidad antes de guardar.");
          }
          const defaultPrefix = config.defaultIdentifierPrefix;
          if (!defaultPrefix) throw new Error("La configuración no define la fuente IDGen para regularizar la ficha clínica.");
          const existingHcsba = existingInstitutionalIdentifier(values, identifierTypes, defaultPrefix);
          const confirmed = await confirmLegacyMigration({ patientUuid: uuid, run: addition.run, legacyIdentifier: addition.legacyIdentifier });
          if (!confirmed) return;
          const generated = existingHcsba ? undefined : await generateInstitutionalIdentifier(
            identifierTypes, original.identifierTypeUuid, defaultPrefix, generateIdentifier,
          );
          valuesToSave = migrateLegacyPrimaryIdentifier(original, values, identifierTypes, defaultPrefix, generated);
        }
      }
      const currentRun = runFromForm(valuesToSave, identifierTypes);
      const review = typeof router.query.reviewCase === "string"
        ? { caseId: router.query.reviewCase, patientUuid: uuid }
        : await identityReview.prepare(valuesToSave, identifierTypes, uuid, original);
      if (review === null) return;
      valuesToSave = valuesForPendingReview(valuesToSave, identifierTypes, review);
      await savePatient(valuesToSave, jumpAccepted);
      await queryClient.invalidateQueries({ queryKey: ["patient-care-policy", uuid] });
      try { await savePatientIdentifierMetadata(uuid, valuesToSave); }
      catch {
        await queryClient.invalidateQueries({ queryKey: ["patient", uuid] });
        await queryClient.invalidateQueries({ queryKey: ["identifier-metadata", uuid] });
        await router.replace(`/registration/patient/${encodeURIComponent(uuid)}?saved=1&eis=pending${review?.caseId ? `&reviewCase=${encodeURIComponent(review.caseId)}` : ""}`);
        return;
      }
      if (mpiAdmissionMode === "integrated" && (currentRun || identityReview.enabled)) {
        try { await syncPatientWithMpi(uuid, review); }
        catch { await router.replace(`/registration/patient/${encodeURIComponent(uuid)}?saved=1&mpi=pending${review?.caseId ? `&reviewCase=${encodeURIComponent(review.caseId)}` : ""}`); return; }
      }
      if (isPatientImageDataUrl(valuesToSave.image)) await uploadPatientImage(uuid, valuesToSave.image);
      if (valuesToSave.biometricEnrollmentRequested && isPatientImageDataUrl(valuesToSave.image)) {
        try { await enrollPatientBiometrics(uuid, valuesToSave.image); }
        catch { await router.replace(`/registration/patient/${encodeURIComponent(uuid)}?saved=1&biometric=failed`); return; }
      }
      await queryClient.invalidateQueries({ queryKey: ["patient", uuid] });
      await queryClient.invalidateQueries({ queryKey: ["identifier-metadata", uuid] });
      await queryClient.invalidateQueries({ queryKey: ["identity-reviews", uuid] });
      if (review?.caseId && intent.kind === "save") { await router.replace(`/registration/patient/${encodeURIComponent(uuid)}?saved=1&identity=pending`); return; }
      try { await executeRegistrationWorkflow(intent, uuid, workflow.visitLocationUuid, router); }
      catch (error) { await queryClient.invalidateQueries({ queryKey: ["active-visits", uuid] }); throw error; }
    }} />}
    </ClinicalChartGuard>
  </AppShell></AuthGuard>;
}
