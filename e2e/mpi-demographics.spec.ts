import { expect, test, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

test.skip(process.env.E2E_MPI_PROFILE !== "integrated", "Requires the integrated MPI profile; all clinical/national services are intercepted.");
const ext = "https://hl7chile.cl/fhir/ig/clcore/StructureDefinition/CodigoPaises";
const system = "https://hl7chile.cl/fhir/ig/clcore/CodeSystem/CodPais";
const patient = { resourceType: "Patient", id: "mpi-synthetic", identifier: [{ value: "12345678-5" }], name: [{ family: "Prueba", given: ["QA"] }], gender: "female", birthDate: "1990-01-01", extension: [{ url: ext, valueCodeableConcept: { coding: [{ system, code: "152" }] } }], deceasedDateTime: "2026-11-06T23:30:00-03:00" };
const answers = [["cl", "152", "Chilena"], ["pe", "604", "Peruana"], ["unknown", "999", "Desconocida"]].map(([uuid, code, display]) => ({ uuid, display, mappings: [{ conceptReferenceTerm: { code: `ISO3166-1-${code}`, conceptSource: { name: "EIS-820" } } }] }));
const bundle = (patients: unknown[]) => ({ resourceType: "Bundle", type: "searchset", entry: patients.map(resource => ({ resource })) });

async function setupDemographics(page: Page, localNationality = "pe") {
  await page.route("**/openmrs/**", route => route.fulfill({ status: 404, json: {} }));
  const routes: [string, unknown][] = [
    ["session**", { authenticated: true, user: { uuid: "user-1", display: "superman" }, sessionLocation: { uuid: "location-1", display: "HCSBA" } }],
    ["user**", { results: [{ uuid: "user-1", username: "superman", privileges: [{ name: "Edit Patients" }], roles: [] }] }],
    ["provider**", { results: [{ uuid: "provider-1", retired: false, attributes: [] }] }],
    ["location**", { results: [{ uuid: "location-1", display: "HCSBA" }] }],
    ["idgen/identifiertype**", [{ uuid: "local-id", name: "Patient Identifier", primary: true, identifierSources: [] }, { uuid: "run-id", name: "RUN", identifierSources: [] }]],
    ["personattributetype**", { results: [{ uuid: "nat-type", name: "nationality", description: "Nacionalidad", format: "org.openmrs.Concept", concept: { uuid: "nat-set" } }] }],
    ["concept/nat-set?*", { answers }], ["relationshiptype**", { results: [] }], ["visittype**", { results: [] }], ["visit?*", { results: [] }],
    ["eisidentity/care-policy?*", { patientUuid: "synthetic", dead: false, emergencyVisitTypeUuid: "emergency", reasonAttributeTypeUuid: "reason", canRegisterEmergency: false, guardedServices: [] }], ["patient?q=*", { results: [] }], ["eisidentity/identifier-metadata**", []],
    ["patientprofile/synthetic?*", { patient: { uuid: "synthetic", person: { uuid: "synthetic", names: [{ uuid: "name-1", givenName: "QA", familyName: "Prueba", preferred: true }], addresses: [], attributes: [{ uuid: "nat-row", attributeType: { uuid: "nat-type" }, value: { uuid: localNationality } }], gender: "F", birthdate: "1990-01-01", dead: false }, identifiers: [{ uuid: "local-row", identifier: "HCSBAQA0001", preferred: true, identifierType: { uuid: "local-id" }, location: { uuid: "location-1" } }, { uuid: "run-row", identifier: "12345678-5", identifierType: { uuid: "run-id" }, location: { uuid: "location-1" } }] }, relationships: [] }],
  ];
  for (const [path, json] of routes) await page.route(`**/openmrs/ws/rest/v1/${path}`, route => route.fulfill({ json }));
  await page.route("**/openmrs/module/addresshierarchy/**", route => route.fulfill({ json: [] }));
  await page.route("**/openmrs/ws/fhir2/R4/Patient?*", route => route.fulfill({ json: bundle([]) }));
  await page.route("**/openmrs/mpi-admission-gateway/_identity", route => route.fulfill({ json: { enabled: false, identifierMap: [] } }));
  await page.route("**/bahmni_config/openmrs/apps/registration/app.json", route => route.fulfill({ json: { config: { showEnterID: true, prominentExtraIdentifierTypes: ["RUN"], mandatoryPersonAttributes: ["nationality"], identifierMetadata: { RUN: { typeCode: "1", use: "official" } }, patientInformation: [{ title: "Demografía", attributes: ["nationality"] }] } } }));
  await page.route("**/implementation_config/openmrs/apps/registration/app.json", route => route.fulfill({ status: 404 }));
  await page.route("**/openmrs/mpi-admission-gateway/fhir/Patient?*", route => route.fulfill({ headers: { "X-MPI-Outcome": "match-unique", "X-MPI-Source": "minsal", "X-MPI-Purpose": "admision" }, json: bundle([patient]) }));
}

test("new deceased identity is visible but cannot continue ordinary admission", async ({ page }) => {
  await setupDemographics(page);
  await page.goto("/bahmni/registration/patient/new");
  await page.getByLabel("RUN", { exact: true }).fill("12345678-5");
  await page.getByRole("button", { name: "Consultar identidad" }).click();
  await expect(page.getByRole("alert", { name: "Admisión bloqueada por fallecimiento" })).toContainText("2026-11-06");
  await expect(page.getByRole("button", { name: "Admisión bloqueada", exact: true })).toBeDisabled();
  await expect(page.getByRole("button", { name: "Continuar con estos datos" })).toHaveCount(0);
  await page.getByRole("button", { name: "Registrar identidad de paciente fallecido", exact: true }).click();
  await page.getByRole("link", { name: /^3 Información adicional/ }).click();
  await expect(page.getByRole("button", { name: "Guardar identidad sin iniciar atención", exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: /^Iniciar visita/ })).toHaveCount(0);
});

for (const lostResponse of [false, true]) test(`central entry confirms death without replacing identity or starting care${lostResponse ? " after a lost save response" : ""}`, async ({ page }) => {
  await setupDemographics(page, "pe");
  let stored = false, writes = 0, syncs = 0;
  const profile = () => ({ patient: { uuid: "synthetic", person: { uuid: "synthetic", names: [{ uuid: "name-1", givenName: "QA", familyName: "Prueba", preferred: true }], addresses: [], attributes: [{ uuid: "nat-row", attributeType: { uuid: "nat-type" }, value: { uuid: "pe" } }], gender: "F", birthdate: "1990-01-01", birthdateEstimated: false, dead: stored, ...(stored ? { deathDate: "2026-11-06" } : {}) }, identifiers: [{ uuid: "local-row", identifier: "HCSBAQA0001", preferred: true, identifierType: { uuid: "local-id" }, location: { uuid: "location-1" } }, { uuid: "run-row", identifier: "12345678-5", identifierType: { uuid: "run-id" }, location: { uuid: "location-1" } }] }, relationships: [] });
  await page.route("**/openmrs/ws/fhir2/R4/Patient?*", r => r.fulfill({ json: bundle([{ ...patient, id: "synthetic", deceasedDateTime: undefined }]) }));
  await page.route("**/openmrs/ws/rest/v1/patientprofile/synthetic?*", r => r.fulfill({ json: profile() }));
  await page.route("**/openmrs/ws/rest/v1/eisidentity/care-policy?*", r => r.fulfill({ json: { patientUuid: "synthetic", dead: stored, ...(stored ? { deathDate: "2026-11-06" } : {}), emergencyVisitTypeUuid: "emergency", reasonAttributeTypeUuid: "reason", canRegisterEmergency: false, guardedServices: [] } }));
  await page.route("**/openmrs/ws/rest/v1/bahmnicore/patientprofile/synthetic", async r => { writes++; const p = r.request().postDataJSON(); expect(p.patient.person).toMatchObject({ dead: true, deathDate: "2026-11-06", birthdateEstimated: false, attributes: [{ value: "pe", voided: false }] }); expect(p.patient.identifiers.map((i: { uuid: string }) => i.uuid)).toEqual(["local-row", "run-row"]); stored = true; await r.fulfill(lostResponse ? { status: 400, contentType: "text/html", body: "Controlled response loss after native commit" } : { json: { uuid: "synthetic" } }); });
  await page.route("**/openmrs/mpi-admission-gateway/_sync/synthetic", r => { syncs++; return r.fulfill({ json: { resultado: "actualizado", vinculado: true, crid: "same-crid" } }); });
  await page.goto("/bahmni/registration/patient/new"); await page.getByLabel("RUN", { exact: true }).fill("12345678-5"); await page.getByRole("button", { name: "Consultar identidad", exact: true }).click(); await page.getByRole("button", { name: "Ver ficha (solo consulta)", exact: true }).click();
  const confirm = page.getByRole("button", { name: "Confirmar y guardar fallecimiento", exact: true }); await expect(confirm).toBeDisabled(); expect(writes).toBe(0);
  await page.getByRole("checkbox", { name: "Confirmo que cotejé la identidad y el fallecimiento informado por MPI.", exact: true }).check(); await confirm.click();
  await expect.poll(() => syncs).toBe(1); await expect(confirm).toHaveCount(0); expect(writes).toBe(1);
  await expect(page.getByRole("button", { name: /^Iniciar visita/ })).toHaveCount(0);
});

test("existing record preserves local nationality and requires applying before saving", async ({ page }) => {
  await setupDemographics(page);
  let writes = 0;
  await page.route("**/openmrs/ws/rest/v1/bahmnicore/patientprofile/synthetic", async route => {
    writes++;
    const payload = route.request().postDataJSON();
    expect(payload.patient.person).toMatchObject({ birthdate: "1990-01-01", birthdateEstimated: false, dead: true, deathDate: "2026-11-06", attributes: [{ uuid: "nat-row", attributeType: { uuid: "nat-type" }, value: "pe", voided: false }] });
    await route.fulfill({ status: 400, json: { error: { message: "Controlled save response: payload verified" } } });
  });
  await page.goto("/bahmni/registration/patient/synthetic");
  await expect(page.getByLabel("Fecha estimada", { exact: true })).not.toBeChecked();
  await page.getByRole("button", { name: "Consultar datos MPI" }).click();
  await expect(page.getByText("Se conserva la nacionalidad registrada localmente.", { exact: true })).toBeVisible();
  expect(writes).toBe(0);
  await expect(page.getByLabel("Paciente fallecido", { exact: true })).not.toBeChecked();
  const accessibility = await new AxeBuilder({ page }).include('section[aria-label="Nacionalidad y fallecimiento MPI"]').analyze();
  expect(accessibility.violations.filter(item => ["serious", "critical"].includes(item.impact ?? ""))).toEqual([]);
  await page.getByRole("button", { name: "Aplicar datos al formulario" }).click();
  await expect(page.getByLabel("Paciente fallecido", { exact: true })).toBeChecked();
  await expect(page.getByLabel("Fecha de fallecimiento", { exact: true })).toHaveValue("2026-11-06");
  expect(writes).toBe(0);
  await page.getByRole("button", { name: "Siguiente" }).click();
  await page.getByRole("button", { name: "Siguiente" }).click();
  await page.locator(".patient-registration-actions").getByRole("button", { name: /^Guardar/ }).click();
  await expect.poll(() => writes).toBe(1);
});

test("only changing the age makes an exact birth date estimated", async ({ page }) => {
  await setupDemographics(page);
  await page.goto("/bahmni/registration/patient/synthetic");
  const estimated = page.getByLabel("Fecha estimada", { exact: true });
  await expect(estimated).not.toBeChecked();
  const years = page.getByRole("spinbutton", { name: "Años", exact: true });
  await years.focus();
  await years.press("Tab");
  await expect(estimated).not.toBeChecked();
  await years.fill("30");
  await years.press("Tab");
  await expect(estimated).toBeChecked();
});

test("fills an unknown local nationality but rejects an MPI result for another RUN", async ({ page }) => {
  await setupDemographics(page, "unknown");
  await page.goto("/bahmni/registration/patient/synthetic");
  await page.getByRole("button", { name: "Consultar datos MPI" }).click();
  await expect(page.getByText("Nacionalidad desde MPI: Chilena.", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Descartar datos MPI" }).click();
  await page.route("**/openmrs/mpi-admission-gateway/fhir/Patient?*", route => route.fulfill({ headers: { "X-MPI-Outcome": "match-unique", "X-MPI-Source": "minsal", "X-MPI-Purpose": "admision" }, json: bundle([{ ...patient, identifier: [{ value: "11111111-1" }] }]) }));
  await page.getByRole("button", { name: "Consultar datos MPI" }).click();
  await expect(page.getByText("El RUN devuelto por MPI no corresponde al consultado. No se aplicaron datos.")).toBeVisible();
  await expect(page.getByRole("button", { name: "Aplicar datos al formulario" })).toHaveCount(0);
});

test("stale and unavailable MPI preserve local data", async ({ page }) => {
  await setupDemographics(page);
  await page.route("**/openmrs/mpi-admission-gateway/fhir/Patient?*", route => route.fulfill({ headers: { "X-MPI-Outcome": "match-unique", "X-MPI-Source": "local", "X-MPI-Purpose": "admision", "X-MPI-Stale": "true" }, json: bundle([patient]) }));
  await page.goto("/bahmni/registration/patient/synthetic");
  await page.getByRole("button", { name: "Consultar datos MPI" }).click();
  await expect(page.getByText(/MPI devolvió datos sin vigencia confirmada/)).toBeVisible();
  await expect(page.getByRole("button", { name: "Aplicar datos al formulario" })).toHaveCount(0);
  await page.route("**/openmrs/mpi-admission-gateway/fhir/Patient?*", route => route.fulfill({ status: 503, json: {} }));
  await page.getByRole("button", { name: "Consultar datos MPI" }).click();
  await expect(page.getByText("No fue posible consultar el MPI.", { exact: true })).toBeVisible();
});

test("a serialized HTTP 200 exception stops metadata, MPI and the success message", async ({ page }) => {
  await setupDemographics(page);
  let syncs = 0;
  await page.route("**/openmrs/mpi-admission-gateway/_sync/**", route => { syncs++; return route.fulfill({ json: {} }); });
  await page.route("**/openmrs/ws/rest/v1/bahmnicore/patientprofile/synthetic", route => route.fulfill({ json: { stackTrace: [], message: "Controlled native failure" } }));
  await page.goto("/bahmni/registration/patient/synthetic");
  await page.getByRole("button", { name: "Siguiente" }).click(); await page.getByRole("button", { name: "Siguiente" }).click();
  await page.locator(".patient-registration-actions").getByRole("button", { name: /^Guardar/ }).click();
  await expect(page.locator(".patient-form-error-summary")).toContainText("OpenMRS no confirmó el guardado");
  expect(syncs).toBe(0);
  await expect(page.getByText("Paciente guardado correctamente.", { exact: true })).toHaveCount(0);
});

test("country 999 cannot satisfy a required nationality", async ({ page }) => {
  await setupDemographics(page, "unknown");
  let writes = 0;
  await page.route("**/openmrs/ws/rest/v1/bahmnicore/patientprofile/synthetic", route => { writes++; return route.fulfill({ json: { patient: { uuid: "synthetic" } } }); });
  await page.goto("/bahmni/registration/patient/synthetic");
  await page.getByRole("button", { name: "Siguiente" }).click(); await page.getByRole("button", { name: "Siguiente" }).click();
  await page.locator(".patient-registration-actions").getByRole("button", { name: /^Guardar/ }).click();
  await expect(page.getByText("Seleccione una nacionalidad conocida; MPI informó un dato desconocido (999).", { exact: true })).toBeVisible();
  expect(writes).toBe(0);
});

test("MPI apply visibly selects nationality on an existing chart with an empty nationality", async ({ page }) => {
  await setupDemographics(page, "");
  await page.goto("/bahmni/registration/patient/synthetic");
  await page.getByRole("button", { name: "Consultar datos MPI" }).click();
  await expect(page.getByText("Nacionalidad desde MPI: Chilena.", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Aplicar datos al formulario" }).click();
  await page.getByRole("link", { name: /^3 Información adicional/ }).click();
  await expect(page.getByLabel("Nacionalidad", { exact: true })).toHaveValue("cl");
  await expect(page.getByLabel("Nacionalidad", { exact: true }).locator("xpath=ancestor::div[@data-pc-name='dropdown']").locator(".p-dropdown-label")).toHaveText("Chilena");
});

test("opening an existing legacy RUT chart retains the consulted MPI nationality for explicit apply", async ({ page }) => {
  await setupDemographics(page, "");
  const run = "12345678-5";
  let queries = 0;
  let writes = 0;
  await page.route("**/openmrs/ws/rest/v1/patientprofile/synthetic?*", route => route.fulfill({ json: { patient: {
    uuid: "synthetic", person: { uuid: "synthetic", names: [{ uuid: "name-1", givenName: "QA", familyName: "Prueba", preferred: true }], addresses: [], attributes: [], gender: "F", birthdate: "1990-01-01", dead: false },
    identifiers: [{ uuid: "legacy-row", identifier: `RUT*${run}`, preferred: true, identifierType: { uuid: "local-id" }, location: { uuid: "location-1" } }],
  }, relationships: [] } }));
  await page.route("**/openmrs/ws/rest/v1/patient?q=*", route => route.fulfill({ json: { results: [{ uuid: "synthetic", identifiers: [{ identifier: `RUT*${run}` }] }] } }));
  await page.route("**/openmrs/ws/fhir2/R4/Patient/synthetic", route => route.fulfill({ json: { ...patient, deceasedDateTime: undefined, id: "synthetic", identifier: [{ value: `RUT*${run}` }] } }));
  await page.route("**/openmrs/mpi-admission-gateway/fhir/Patient?*", route => { queries++; return route.fulfill({ headers: { "X-MPI-Outcome": "match-unique", "X-MPI-Source": "minsal", "X-MPI-Purpose": "admision" }, json: bundle([{ ...patient, deceasedDateTime: undefined }]) }); });
  await page.route("**/openmrs/ws/rest/v1/bahmnicore/patientprofile/synthetic", async route => {
    writes++;
    const payload = route.request().postDataJSON();
    expect(payload.patient.person.attributes).toContainEqual(expect.objectContaining({ attributeType: { uuid: "nat-type" }, value: "cl" }));
    expect(payload.patient.identifiers).toEqual([expect.objectContaining({ uuid: "legacy-row", identifier: `RUT*${run}`, identifierType: "local-id", preferred: true })]);
    await route.fulfill({ json: { patient: { uuid: "synthetic" } } });
  });
  await page.goto("/bahmni/registration/patient/new");
  await page.getByLabel("RUN", { exact: true }).fill(run);
  await page.getByRole("button", { name: "Consultar identidad" }).click();
  await page.getByRole("button", { name: "Abrir ficha existente" }).click();
  await expect(page).toHaveURL(/\/registration\/patient\/synthetic$/);
  await expect(page.getByRole("button", { name: "Aplicar datos al formulario" })).toBeVisible();
  expect(queries).toBe(1);
  await page.getByRole("button", { name: "Aplicar datos al formulario" }).click();
  await page.getByRole("link", { name: /^3 Información adicional/ }).click();
  await expect(page.getByLabel("Nacionalidad", { exact: true })).toHaveValue("cl");
  await expect(page.getByLabel("Nacionalidad", { exact: true }).locator("xpath=ancestor::div[@data-pc-name='dropdown']").locator(".p-dropdown-label")).toHaveText("Chilena");
  await expect(page.getByLabel("RUN", { exact: true })).toHaveValue("");
  expect(writes).toBe(0);
  await page.locator(".patient-registration-actions").getByRole("button", { name: /^Guardar/ }).click();
  await expect.poll(() => writes).toBe(1);
});
const nipSystem = "urn:oid:2.16.840.1.113883.2.22.1.152.8";
async function setupNip(page: Page, existing: boolean) {
  await setupDemographics(page, "");
  await page.route("**/openmrs/mpi-admission-gateway/_identity", route => route.fulfill({ json: { enabled: true, deferredReviews: true, identifierMap: [{ name: "RUN", teiTypeCode: "01" }, { name: "Provisorio configurado", teiTypeCode: "08", issuerCountryCode: "152" }] } }));
  await page.route("**/openmrs/ws/rest/v1/idgen/identifiertype**", route => route.fulfill({ json: [{ uuid: "local-id", name: "Patient Identifier", primary: true, identifierSources: [] }, { uuid: "run-id", name: "RUN", identifierSources: [] }, { uuid: "nip-id", name: "Provisorio configurado", identifierSources: [] }] }));
  await page.route("**/bahmni_config/openmrs/apps/registration/app.json", route => route.fulfill({ json: { config: { showEnterID: true, mandatoryPersonAttributes: ["nationality"], identifierMetadata: { RUN: { typeCode: "1", use: "official" }, "Provisorio configurado": { typeCode: "6", use: "temp", issuerCountryCode: "152", systemUri: nipSystem } }, patientInformation: [{ title: "Demografía", attributes: ["nationality"] }] } } }));
  const nipPatient = { ...patient, deceasedDateTime: undefined, identifier: [{ system: nipSystem, value: "NIP-QA17", type: { coding: [{ code: "08" }] } }] };
  await page.route("**/openmrs/mpi-admission-gateway/fhir/Patient?*", route => {
    expect(new URL(route.request().url()).searchParams.get("identifier")).toBe(nipSystem + "|NIP-QA17");
    return route.fulfill({ headers: { "X-MPI-Outcome": "match-unique", "X-MPI-Source": "minsal", "X-MPI-Purpose": "admision", "X-MPI-Provider": "mpi-minsal", "X-MPI-Queried-At": "2026-11-17T12:30:00Z", "X-MPI-Synced-At": "2026-11-17T12:30:00Z", "X-Correlation-Id": "qa-correlation-17" }, json: bundle([nipPatient]) });
  });
  await page.route("**/openmrs/ws/rest/v1/patient?q=*", route => route.fulfill({ json: { results: existing ? [{ uuid: "synthetic", identifiers: [{ identifier: "NIP-QA17", identifierType: { uuid: "nip-id" } }] }] : [] } }));
  await page.route("**/openmrs/ws/fhir2/R4/Patient/synthetic", route => route.fulfill({ json: { ...nipPatient, id: "synthetic" } }));
  await page.route("**/openmrs/ws/rest/v1/patientprofile/synthetic?*", route => route.fulfill({ json: { patient: { uuid: "synthetic", person: { uuid: "synthetic", names: [{ uuid: "name-1", givenName: "QA", familyName: "Prueba", preferred: true }], addresses: [], attributes: [], gender: "F", birthdate: "1990-01-01", dead: false }, identifiers: [{ uuid: "local-row", identifier: "HCSBAQA17", preferred: true, identifierType: { uuid: "local-id" }, location: { uuid: "location-1" } }, { uuid: "nip-row", identifier: "NIP-QA17", identifierType: { uuid: "nip-id" }, location: { uuid: "location-1" } }] }, relationships: [] } }));
}

test("NIP uses its configured type and system without RUN validation", async ({ page }) => {
  await setupNip(page, false);
  await page.goto("/bahmni/registration/patient/new");
  await page.getByLabel("Tipo de identificador MPI", { exact: true }).selectOption("NIP");
  await page.getByLabel("NIP", { exact: true }).fill("nip-qa17");
  await page.getByRole("button", { name: "Consultar identidad", exact: true }).click();
  await page.getByText("Origen y trazabilidad de la consulta", { exact: true }).click();
  await expect(page.getByText("MPI MINSAL", { exact: true })).toBeVisible();
  await expect(page.getByText("qa-correlation-17", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Continuar con estos datos", exact: true }).click();
  await expect(page.getByLabel("RUN", { exact: true })).toHaveValue("");
  await page.getByRole("link", { name: /^3 Información adicional/ }).click();
  await expect(page.getByRole("textbox", { name: "Provisorio configurado", exact: true })).toHaveValue("NIP-QA17");
});

test("a maternal identifier returned with the same RUN text cannot open a child's chart", async ({ page }) => {
  await setupDemographics(page);
  await page.route("**/openmrs/mpi-admission-gateway/fhir/Patient?*", route => route.fulfill({ headers: { "X-MPI-Outcome": "match-unique", "X-MPI-Purpose": "admision", "X-MPI-Source": "minsal" }, json: bundle([{ ...patient, identifier: [{ system: "urn:oid:2.16.840.1.113883.2.22.1.152.1", value: "12345678-5", type: { coding: [{ code: "03" }] } }] }]) }));
  await page.goto("/bahmni/registration/patient/new");
  await page.getByLabel("RUN", { exact: true }).fill("12345678-5");
  await page.getByRole("button", { name: "Consultar identidad", exact: true }).click();
  await expect(page.getByRole("alert").filter({ hasText: "El RUN devuelto por MPI no corresponde al consultado." })).toContainText("no cree una ficha a partir de esta consulta");
  await expect(page.getByRole("button", { name: "Continuar con estos datos", exact: true })).toHaveCount(0);
});

test("NIP existing chart retains proposal and exact identifier type", async ({ page }) => {
  await setupNip(page, true);
  await page.goto("/bahmni/registration/patient/new");
  await page.getByLabel("Tipo de identificador MPI", { exact: true }).selectOption("NIP");
  await page.getByLabel("NIP", { exact: true }).fill("NIP-QA17");
  await page.getByRole("button", { name: "Consultar identidad", exact: true }).click();
  await page.getByRole("button", { name: "Abrir ficha existente", exact: true }).click();
  await expect(page).toHaveURL(/\/registration\/patient\/synthetic$/);
  await page.getByRole("button", { name: "Aplicar datos al formulario", exact: true }).click();
  await page.getByRole("link", { name: /^3 Información adicional/ }).click();
  await expect(page.getByLabel("Nacionalidad", { exact: true })).toHaveValue("cl");
});

test("new manual NIP omits IDGen properties and blocks retries after an HTML conversion failure", async ({ page }) => {
  await setupNip(page, false);
  let writes = 0;
  await page.route("**/openmrs/mpi-admission-gateway/_match", route => route.fulfill({ json: { token: "qa-token", provider: "opencr", candidates: [] } }));
  await page.route("**/openmrs/ws/rest/v1/bahmnicore/patientprofile", async route => {
    writes++;
    const identifiers = route.request().postDataJSON().patient.identifiers;
    const nip = identifiers.find((id: Record<string, unknown>) => id.identifierType === "nip-id");
    expect(nip).toMatchObject({ identifier: "NIP-QA17", preferred: false });
    expect(nip).not.toHaveProperty("identifierPrefix");
    expect(nip).not.toHaveProperty("identifierSourceUuid");
    await route.fulfill({ status: 400, contentType: "text/html", body: "<html>Unable to convert object into response content</html>" });
  });
  await page.goto("/bahmni/registration/patient/new");
  await page.getByLabel("Tipo de identificador MPI", { exact: true }).selectOption("NIP");
  await page.getByLabel("NIP", { exact: true }).fill("NIP-QA17");
  await page.getByRole("button", { name: "Consultar identidad", exact: true }).click();
  await page.getByRole("button", { name: "Continuar con estos datos", exact: true }).click();
  await page.getByRole("link", { name: /^3 Información adicional/ }).click();
  await page.locator("#identifier").fill("HCSBAQA19");
  const save = page.locator(".patient-registration-actions").getByRole("button", { name: /^Guardar/ });
  await save.click();
  await expect(page.locator(".patient-form-error-summary")).toContainText("OpenMRS no confirmó el guardado");
  await expect(save).toBeDisabled();
  expect(writes).toBe(1);
});

test("ordinary MPI consultation respects freshness; explicit refresh is separate", async ({ page }) => {
  await setupDemographics(page);
  const requests: URL[] = [];
  await page.route("**/openmrs/mpi-admission-gateway/fhir/Patient?*", route => {
    requests.push(new URL(route.request().url()));
    return route.fulfill({ headers: { "X-MPI-Outcome": "match-unique", "X-MPI-Source": "local", "X-MPI-Purpose": "admision" }, json: bundle([patient]) });
  });
  await page.goto("/bahmni/registration/patient/synthetic");
  await page.getByRole("button", { name: "Consultar datos MPI", exact: true }).click();
  await expect(page.getByRole("button", { name: "Aplicar datos al formulario", exact: true })).toBeVisible();
  expect(requests[0]!.searchParams.has("_refresh")).toBe(false);
  await page.getByRole("button", { name: "Actualizar desde MPI nacional", exact: true }).click();
  await expect.poll(() => requests.length).toBe(2);
  expect(requests[1]!.searchParams.get("_refresh")).toBe("true");
});
async function setupDeceasedCare(page: Page, authorized: boolean) {
  await setupDemographics(page, "cl");
  await page.route("**/openmrs/ws/rest/v1/user**", route => route.fulfill({ json: { results: [{ uuid: "user-1", username: "qa", privileges: [{ name: "Add Visits" }, { name: "app:registration" }], roles: [] }] } }));
  await page.route("**/openmrs/ws/rest/v1/eisidentity/care-policy?*", route => route.fulfill({ json: { patientUuid: "synthetic", dead: true, deathDate: "2026-11-06", emergencyVisitTypeUuid: "urgent", reasonAttributeTypeUuid: "reason", canRegisterEmergency: authorized, guardedServices: ["org.openmrs.api.VisitService"] } }));
  await page.route("**/openmrs/ws/rest/v1/visittype**", route => route.fulfill({ json: { results: [{ uuid: "opd", name: "OPD", display: "Ambulatorio" }, { uuid: "urgent", name: "EMERGENCY", display: "Urgencia" }] } }));
  await page.route("**/openmrs/ws/rest/v1/bahmnicore/visitLocation/**", route => route.fulfill({ json: { uuid: "location-1", display: "HCSBA" } }));
  await page.route("**/bahmni_config/openmrs/apps/registration/app.json", route => route.fulfill({ json: { config: { showStartVisitButton: true, defaultVisitType: "OPD", mandatoryPersonAttributes: ["nationality"], patientInformation: [{ title: "Demografía", attributes: ["nationality"] }] } } }));
}

test("persisted deceased state opens consultation only even with a stale alive profile", async ({ page }) => {
  await setupDeceasedCare(page, false);
  await page.goto("/bahmni/registration/patient/synthetic");
  await expect(page.getByRole("status", { name: "Paciente fallecido", exact: true })).toContainText("2026-11-06");
  await expect(page.getByText("Ficha en modo consulta", { exact: true })).toBeVisible();
  await expect(page.locator('.patient-registration-actions')).toHaveCount(0);
  await expect(page.getByRole("button", { name: /^Guardar/ })).toHaveCount(0);
});

test("read-only deceased chart offers only the authorized configured emergency", async ({ page }) => {
  await setupDeceasedCare(page, true);
  await page.goto("/bahmni/registration/patient/synthetic");
  await page.getByText("Ingreso excepcional de Urgencia autorizado", { exact: true }).click();
  const action=page.getByRole("button", { name: "Registrar ingreso de Urgencia", exact: true });
  await expect(action).toBeDisabled();
  await page.getByLabel("Motivo del ingreso de Urgencia", { exact: true }).fill("Ingreso autorizado para procedimiento de Urgencia");
  await expect(action).toBeEnabled();
  const accessibility=await new AxeBuilder({page}).analyze();
  expect(accessibility.violations.filter(v=>['serious','critical'].includes(v.impact ?? ''))).toEqual([]);
});

test("existing deceased identity has a red gate notice and a read-only handoff", async ({ page }) => {
  await setupDeceasedCare(page, false);
  await page.route("**/openmrs/ws/fhir2/R4/Patient?*", r=>r.fulfill({json:bundle([{...patient,id:"synthetic"}])}));
  await page.goto("/bahmni/registration/patient/new");
  await page.getByLabel("RUN",{exact:true}).fill("12345678-5");
  await page.getByRole("button",{name:"Consultar identidad"}).click();
  await expect(page.getByRole("alert",{name:"Admisión bloqueada por fallecimiento"})).toContainText("2026-11-06");
  await expect(page.locator('.mpi-admission-patient--deceased')).toHaveCount(2);
  await page.getByRole("button",{name:"Ver ficha (solo consulta)",exact:true}).click();
  await expect(page).toHaveURL(/view=readonly/);
  await expect(page.getByText("Ficha en modo consulta",{exact:true})).toBeVisible();
  await expect(page.getByRole("button",{name:/^Guardar/})).toHaveCount(0);
  const accessibility=await new AxeBuilder({page}).analyze();
  expect(accessibility.violations.filter(v=>['serious','critical'].includes(v.impact ?? ''))).toEqual([]);
});


test("demographic save requires Edit Patients before any write", async ({ page }) => {
  await setupDemographics(page);
  await page.route("**/openmrs/ws/rest/v1/user**", route => route.fulfill({ json: { results: [{ uuid: "user-1", username: "consulta", privileges: [{ name: "app:registration" }], roles: [] }] } }));
  let writes = 0;
  page.on("request", request => { if (request.method() === "POST" && /bahmnicore\/patientprofile|mpi-admission-gateway\/_(sync|reviews)/.test(request.url())) writes += 1; });
  await page.goto("/bahmni/registration/patient/synthetic");
  await expect(page.getByText(/Tu cuenta permite consultar esta ficha/)).toBeVisible();
  await page.getByRole("link", { name: /^3 / }).click();
  await expect(page.getByRole("button", { name: /^Guardar/ })).toBeDisabled();
  expect(writes).toBe(0);
});
