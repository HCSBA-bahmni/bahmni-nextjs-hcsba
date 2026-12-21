/** Bahmni locale codes can contain underscores; HTML expects a BCP 47 tag. */
export function setDocumentLanguage(locale: string): void {
  let language = "es";
  try { language = Intl.getCanonicalLocales(locale.trim().replaceAll("_", "-"))[0] ?? language; }
  catch { /* Keep the initial Spanish language for an invalid stored locale. */ }
  if (typeof document !== "undefined") document.documentElement.lang = language;
}
