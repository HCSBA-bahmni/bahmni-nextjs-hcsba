# Backend único de desarrollo .225

El 4 de noviembre de 2026 se redirigieron las dependencias conocidas de OpenMRS `.205` a `.225`, por instrucción del responsable. `.225` continúa siendo desarrollo. La operación no apagó `.205`, no migró bases de datos y no certifica todos los flujos clínicos del HIS.

## Cambios efectivos

- Los 14 servicios de interoperabilidad en `.209` utilizan las URL REST, FHIR y AtomFeed de `.225`. Se conservaron sus Image ID y los 64 canales existentes de OpenHIM.
- El checkpoint de AtomFeed se conservó con 127 eventos vistos y se montó desde `/home/arki/.local/share/his-interoperability/feed/seen_entries.json`. Recrear el servicio debe conservar ese archivo. No reiniciar ni sembrar el historial para resolver un problema de lectura.
- El ingress MPI de `.227` dirige tanto el prefijo compatible `/openmrs/ws` como `/mpi225-openmrs/ws` a `.225`, verificando su CA. Los identificadores de fuente MPI se mantienen: cambiar el transporte no adjudica ni fusiona fuentes de identidad.
- El entorno local utiliza `.225` en el proxy, el servicio documental y el bootstrap. La CA pública se monta desde `bahmni-standard/his225-ca.pem`. `dev-environment.ps1 verify` aprobó después del cambio, incluyendo sesión same-origin y WebSocket de Fast Refresh.
- El consumidor Bahmni de Pediatría en `.40` se redirigió a `.225` conservando su imagen. No se modificaron los contenedores de Pabellón ni los demás servicios de ese host.
- Se incorporaron en `.225` los 19 documentos y 4 imágenes que faltaban. Una imagen con contenido diferente conservó la versión de `.225`; la versión de `.205` quedó respaldada privadamente. No se sobrescribieron archivos existentes ni se modificaron registros clínicos en la base de datos.

## Verificación y límites

Se comprobaron autenticación REST y metadata FHIR por ambos prefijos de OpenHIM, lectura AtomFeed autenticada de `.225`, checkpoint sin reinicio, proxy FHIR de `.209`, composición de los servicios y ausencia de referencias a la IP anterior en los consumidores auditados. No se generaron nuevas atenciones ni se enviaron pacientes sintéticos al MPI nacional.

Las alertas de healthcheck de ITI-65, ITI-67/68 y PDQm ya existían antes de la redirección. Esta operación no certifica envíos clínicos IPS/LAC-PASS ni resuelve esos problemas previos. Los informes de QA conservan los resultados y límites del alcance probado.

Los respaldos operativos viven fuera de Git, bajo `/home/arki/.local/state/his-cutover205/` en cada host intervenido. La reversión debe conservar el checkpoint más reciente de AtomFeed; no restaurar un checkpoint antiguo después de procesar eventos nuevos.
