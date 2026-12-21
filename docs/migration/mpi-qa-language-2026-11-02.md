# Corrección de idioma de documento y perfiles QA MPI

La campaña `MPI-225-20261102-R01` encontró `html-has-lang` en Registro y Gestión de pacientes. El documento generado no declaraba idioma, aunque la sesión conservaba `bahmni.locale` y `NG_TRANSLATE_LANG_KEY`.

El documento Next declara español desde el HTML inicial. Al montar la aplicación se restaura la preferencia existente; el mismo guardado de locale usado por autenticación y ubicación sincroniza `document.documentElement.lang`. Los códigos Bahmni con guion bajo se normalizan como BCP 47 y un valor inválido conserva español. No cambia las traducciones, cookies, permisos ni contratos clínicos.

La segunda limitación era del ensayo: `E2E_MPI_PREVIEW=true` seleccionaba tests pero no convertía una imagen integrada en preview. La suite declara ahora su perfil esperado y verifica ambos comportamientos contra compilaciones separadas del mismo manifest. El perfil preview sigue sin permitir guardado clínico. Las solicitudes de identidad sintética permanecen interceptadas en esos E2E.

La repetición requiere una campaña nueva, build standalone/imagen inmutable, PRE completo y pruebas POST reales en `.225`, incluyendo Registro y Gestión como consumidores, tres navegadores, axe global, permisos y lectura durable. Mantener resultados, fixtures y secretos fuera de Git según `docs/qa/pauta-qa.md`.
