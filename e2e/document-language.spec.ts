import { expect, test } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

test.beforeEach(async ({ page }) => {
  // Isolate all patient/session calls, including synthetic login credentials.
  let authenticated = false;
  await page.route("**/openmrs/**", async route => {
    const url = new URL(route.request().url());
    const json = (body: unknown) => route.fulfill({ json: body });
    if (url.pathname.endsWith("/session")) {
      if (route.request().headers().authorization) authenticated = true;
      return json({ authenticated, user: authenticated ? { uuid: "language-user", display: "Operador sintético" } : undefined,
        sessionLocation: { uuid: "language-location", display: "Registro" } });
    }
    if (url.pathname.endsWith("/user")) return json({ results: [{ uuid: "language-user", username: "language-qa", privileges: [], roles: [] }] });
    if (url.pathname.endsWith("/provider")) return json({ results: [{ uuid: "language-provider", display: "Operador sintético", attributes: [] }] });
    if (url.pathname.endsWith("/location")) return json({ results: [{ uuid: "language-location", display: "Registro" }] });
    if (url.pathname.endsWith("/globalproperty")) return route.fulfill({ contentType: "text/plain",
      body: url.searchParams.get("property") === "locale.allowed.list" ? "es,en" : "" });
    return json({});
  });
  await page.route("**/implementation_config/**", route => route.fulfill({ status: 404 }));
  await page.route("**/bahmni_config/**", route => route.fulfill({ json: route.request().url().endsWith("locale_languages.json")
    ? { locales: [{ code: "es", nativeName: "Español" }, { code: "en", nativeName: "English" }] } : {} }));
  await page.route("**/cgi-bin/systemdate", route => route.fulfill({ json: {} }));
});

test("initial HTML declares Spanish and the whole login has no serious accessibility violations", async ({ page, request }) => {
  const response = await request.get("/bahmni/login");
  expect(response.ok()).toBe(true);
  expect(await response.text()).toMatch(/<html[^>]*\blang="es"/);
  await page.goto("/bahmni/login");
  await expect(page.locator("html")).toHaveAttribute("lang", "es");
  await expect(page.getByLabel("Usuario", { exact: true })).toBeVisible();
  const accessibility = await new AxeBuilder({ page }).analyze();
  expect(accessibility.violations.filter(v => ["serious", "critical"].includes(v.impact ?? ""))).toEqual([]);
});

for (const [stored, expected] of [["pt_BR", "pt-BR"], ["invalid_locale_!", "es"]]) {
  test(`restored locale ${stored} gives a valid document language after reload`, async ({ page, context, baseURL }) => {
    await context.addCookies([{ name: "bahmni.locale", value: stored!, url: baseURL! }]);
    await page.goto("/bahmni/login");
    await expect(page.locator("html")).toHaveAttribute("lang", expected!);
    await page.reload();
    await expect(page.locator("html")).toHaveAttribute("lang", expected!);
  });
}

test("login applies the chosen locale and navigation/reload retain it", async ({ page }) => {
  await page.goto("/bahmni/login?returnUrl=%2Fhome");
  await page.getByLabel("Idioma", { exact: true }).selectOption("en");
  await page.getByLabel("Usuario", { exact: true }).fill("language-qa");
  await page.getByLabel("Contraseña", { exact: true }).fill("synthetic-language-password");
  await page.getByRole("button", { name: "Ingresar", exact: true }).click();
  await expect(page).toHaveURL(/\/bahmni\/home$/);
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
});
