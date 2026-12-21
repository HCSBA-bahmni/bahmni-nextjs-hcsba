# Piloto de ingreso · HOS-D01 a HOS-D05

[Guía funcional](README.md) · [Campos de la solicitud](solicitud.md) · [Plan visual](plan-hospitalizados.html)

**Primera tarea para desarrollo**. Demostrar dónde se puede guardar una solicitud antes de que exista una visita hospitalaria y cómo la recuperará otro usuario autorizado. Definir el contrato y las decisiones de HOS-D01 antes de construir la bandeja. Este documento describe una propuesta de trabajo pendiente.

## 1. Punto de partida

Si todavía no tienes el entorno local, sigue la [instalación desde cero](primer-dia.md) y comprueba las [ramas y referencias remotas](referencias-remotas.md).

Partir de `main` actualizado de [bahmni-nextjs-hcsba](https://github.com/HCSBA-bahmni/bahmni-nextjs-hcsba) y revisar el [entorno de desarrollo](../../README.md). Las referencias técnicas de esta guía se contrastaron con [2d36945](https://github.com/HCSBA-bahmni/bahmni-nextjs-hcsba/tree/2d369456ee6a670de45e2d24d52d6870393d0d31). La versión anterior del plan visual conserva su propio contexto. Registrar el commit, las configuraciones efectivas y la imagen desplegada antes de concluir que una brecha sigue vigente.

| Punto de entrada | Qué inspeccionar |
| --- | --- |
| [Inicio](../../src/pages/home/index.tsx) y [carga de extensiones](../../src/services/bahmni/config.ts) | Se combinan configuración estándar y de implementación. Inicio filtra por privilegio y disponibilidad. Verificar el resultado de `home/extension.json` en el entorno y la extensión de Camas. |
| [Rutas e iconos](../../src/config-compat/legacyRoutes.ts) y [barra superior](../../src/components/AppShell.tsx) | Resolver URL, traducción e icono de la tarjeta. La barra superior se administra por separado. |
| [Reglas de ADT](../../src/features/adt/adtRules.ts), [flujo](../../src/features/ipd/workflow.ts) y [dominio de camas](../../src/features/ipd/domain.ts) | Identificar cola clínica, visitas activas, ingreso previo, acciones ADT y condiciones de asignación. |
| [Operación de Camas](../../src/features/ipd/BedManagementWorkspace.tsx) y [cliente IPD](../../src/services/bahmni/ipd.ts) | Revisar la secuencia de lecturas y escrituras, las respuestas parciales y cómo se confirma el resultado. |

**Acceso propuesto**. Crear una página en `src/pages/hospitalization/index.tsx` bajo la ruta pública prevista `/bahmni/hospitalization`. Mantener las reglas de negocio de la interfaz en `src/features/hospitalization/`. Usar las extensiones de Inicio autorizadas por el proyecto y verificar la resolución del prefijo `/bahmni`. Evitar alterar el orden o los permisos de Camas. Probar acceso directo y desde Clínico con el UUID de paciente y, cuando exista, el contexto de visita. Evitar datos personales en las URL.

Conservar sesión, ubicación, proveedor, privilegios, auditoría y acceso a OpenMRS por el proxy del mismo origen. Comprobar autorización por acción en el servidor incluso con URL directa. La nueva aplicación vive en el mismo frontend. Registro mantiene la identidad, Clínico la ficha y Camas el estado operativo. Evitar crear almacenamiento clínico en Next.js o en el navegador.

## 2. Entregables de HOS-D01

1. **Matriz de contratos reales.** Para crear, consultar, listar, corregir, decidir, reservar y conciliar, identificar recurso existente, permiso, cuerpo y resultado anonimizado, filtros, historial y control de concurrencia. Marcar cada operación como cubierta, parcial o faltante. Distinguir evidencia de lectura de una escritura comprobada.
2. **Decisión de persistencia.** Verificar si el backend admite solicitud sin visita IPD, decisiones sucesivas, búsqueda por servicio y estado, atribución y control de versión. Si no alcanza, describir la extensión mínima y su impacto para revisión técnica antes de modificar OpenMRS o Bahmni. Aún no se ha elegido recurso ni API.
3. **Contrato funcional.** Acordar campos, transiciones, roles y fechas con los referentes de la [guía](README.md). Resolver las excepciones de urgencia en un circuito propio. Registrar catálogo y fuente para cada dato, incluidos los que se aplazan.
4. **Prueba de recuperación.** Con identidad sintética, recuperar la misma solicitud desde otra sesión y demostrar que reenviar o reintentar una acción no produce una segunda solicitud, admisión ni asignación.

Ejemplo conceptual de una solicitud aceptada que sigue esperando cupo. Los identificadores y nombres de campos son ilustrativos. El evento conserva la decisión del servicio aunque cambie el estado de trabajo.

```json
{
  "folio": "HOS-DEMO-01",
  "pacienteRef": "PACIENTE-SINTETICO-A",
  "origen": {"via": "CDT_PROGRAMADO", "emisor": "CDT-DEMO", "folio": "ORD-DEMO-01"},
  "tipo": "MEDICA",
  "servicioSolicitado": "SERVICIO-A",
  "estado": "EN_ESPERA",
  "version": 4,
  "historial": [
    {"evento": "ENVIADA", "actor": "MEDICO-A", "hora": "2026-12-10T09:00:00-03:00"},
    {"evento": "EVALUADA", "actor": "UGP-A", "hora": "2026-12-10T09:15:00-03:00"},
    {"evento": "ACEPTADA", "actor": "SERVICIO-A", "hora": "2026-12-10T09:25:00-03:00"},
    {"evento": "EN_ESPERA", "actor": "UGP-A", "hora": "2026-12-10T09:30:00-03:00", "motivo": "SIN_CUPO"}
  ],
  "responsable": "UGP-A",
  "proximaRevision": "2026-12-10T14:00:00-03:00",
  "reserva": null,
  "episodioHospitalario": null
}
```

El ejemplo omite el detalle clínico. Usar la referencia de origen junto con el emisor para detectar reenvíos. Puede haber solicitudes distintas del mismo paciente. Para captura manual, acordar un identificador estable de operación. Ante versión obsoleta, volver a leer la decisión vigente y mostrar el conflicto al operador.

## 3. Estados y recuperación

| Desde | Acción y responsable | Resultado esperado |
| --- | --- | --- |
| Borrador | Solicitante envía | Recibida, con folio y autoría. |
| Recibida o en evaluación | UGP solicita información | Observada, con motivo y responsable. Al completar vuelve a revisión con el mismo folio. |
| En evaluación | UGP prioriza y consulta al servicio | Pendiente de aceptación. Registrar plazo indicado y prioridad operativa por separado. |
| Pendiente de aceptación | Servicio resuelve | Aceptada, reorientada a UGP o rechazada con motivo y notificación pendiente. |
| Aceptada | UGP y servicio coordinan cupo | En espera o programada. La reserva tiene vigencia y ciclo propios. |
| En espera o programada | Aparece cupo, vence reserva o cambia fecha | Reevaluar, mantener el historial y liberar sólo la reserva correspondiente. Acordar tratamiento de inasistencia. |
| Programada o aceptada para hoy | Admisión prepara y el servicio confirma llegada y recepción | Registrar hitos separados. Pasar a conciliación de ingreso sin anticipar ocupación. |
| Ingreso en conciliación | Operador ADT verifica visita, encuentro y ocupante | Ingresada sólo al comprobar los tres. Ante resultado parcial, mostrar qué falta y reanudar desde la lectura. |
| Antes del ingreso | Perfil autorizado cancela | Cancelada con motivo, auditoría y tratamiento de la reserva. Si ya hubo ingreso, seguir el circuito de corrección de ADT. |

Después del ingreso, seguir el episodio en IPD. Un traslado conserva la referencia del episodio. Para el alta, verificar por separado indicación, epicrisis, salida, encuentro `DISCHARGE`, liberación, cierre de visita y cierre administrativo. Una entrega estadística pendiente se gestiona por separado.

## 4. Riesgo principal de HOS-D04 y D05

- `updateBedStatus(bedUuid, status)` transmite únicamente el estado. Para una reserva nominativa falta vincular paciente, solicitud, cama, vigencia y responsable.
- `canAssignBed` exige una cama `AVAILABLE` sin ocupantes. `assignBed` utiliza el identificador de cama, `patientUuid` y `encounterUuid`. Definir cómo consumir la reserva de forma exclusiva al recibir al paciente. Marcarla disponible y luego asignarla en dos pasos desprotegidos permitiría que otro operador tome la cama.
- Antes de escribir, releer visita activa, admisión, reserva y ocupación. Si la cama venía preasignada, comprobar titular, vigencia y estado. Ante un episodio activo compatible, reconciliarlo. Ante ambigüedad, mostrarla al operador.
- Si se creó `ADMISSION` y la asignación falló o no hubo respuesta, conservar el identificador conocido, volver a consultar y completar sólo el paso faltante. No repetir a ciegas una escritura clínica. Exigir protección frente a dos operadores en el servidor.
- Verificar el alta con la lectura del resumen, incluido `dischargeDetails.uuid`, y la liberación de cama. Verificar el cierre de la visita de manera independiente.

## 5. Límites de integración

El HIS de desarrollo es `10.68.174.225`. Las integraciones nuevas pasan por OpenHIM en `10.68.174.206`. Para Pabellón hospitalario, usar el sistema externo de desarrollo en `10.68.174.40` mediante los mediadores en `10.68.174.227`. Mantener OT nativo oculto y excluir kits e insumos. Correlacionar solicitud, episodio, programación y protocolo antes de ofrecer acciones de escritura.

En F0 comprobar por emisor si existe contrato para CDT/SINA, urgencias y derivadores. Conservar captura manual trazable donde aún dependa de documentos. Registrar aparte las decisiones sobre ORDEN, cuenta corriente y recaudación. En F2 y F3 probar por separado órdenes, resultados, farmacia y recepción estadística. Una pantalla visible o un mensaje enviado no demuestran que el receptor procesó el caso.

## 6. Casos de aceptación que debe ejecutar el equipo

Preparar dos perfiles habilitados de servicios distintos, uno sin permisos, un paciente sintético existente, otro caso de identidad pendiente, una cama disponible y otra no disponible. Registrar la revisión, ubicación y estado inicial. Estos son resultados esperados de pruebas futuras.

| Caso | Acción | Comprobación |
| --- | --- | --- |
| HOS-T01 | Abrir desde Inicio y desde Clínico. Intentar acceso directo sin permiso. | Mismo paciente y solicitud en ambas entradas. Acceso y operaciones restringidos también por servidor. |
| HOS-T02 | Enviar una solicitud, observarla, corregirla y volver a abrirla en otro turno. | Un folio, historial completo, responsable identificable y datos visibles según perfil. |
| HOS-T03 | Aceptar sin cama para hoy y recargar la bandeja. | Sigue en espera con motivo y revisión. Sin admisión IPD ni ocupación creadas por la espera. |
| HOS-T04 | Programar para mañana, reservar, cambiar fecha y luego cancelar. | Reserva nominativa trazable. Sin ocupación prematura ni reserva huérfana. |
| HOS-T05 | Recibir hoy con cama disponible o preasignada. Repetir la confirmación. | Paciente, visita, único encuentro de ingreso y cama coinciden al releer. |
| HOS-T06 | Dos operadores intentan confirmar la misma cama para personas diferentes. | Una sola operación compatible. El otro operador ve el conflicto y recupera su caso. |
| HOS-T07 | Simular pérdida de respuesta después de crear el encuentro. | Detectar el estado parcial y recuperar sin duplicar el ingreso. |
| HOS-T08 | Reenviar la referencia de origen, reorientar a otro servicio y revisar el historial. | Sin duplicar ficha o solicitud. Ambos destinos y las decisiones quedan trazables. |
| HOS-T09 | En F2/F3, trasladar, indicar alta, confirmar salida y simular fallo de entrega estadística. | Mismo episodio en traslado. Cierre verificable por hito y reenvío estadístico independiente. |

Aplicar la [pauta QA vigente](../qa/pauta-qa.md), ampliar el [catálogo](../qa/catalogo.json) por revisión y usar el [harness](../../scripts/qa-release.mjs). Ejecutar PRE antes de publicar y POST en .225 sobre la misma imagen. Guardar esperado, obtenido, evidencia anonimizada y modo de prueba. Ante un fallo o bloqueo, anotar sugerencia y responsable. Mantener resultados privados fuera de Git y no enviar datos de prueba a MPI nacional.

La política inicial exige 100 % de ejecución, aceptación ponderada de al menos 95 %, compuertas y P0/P1 aprobados, sin hallazgos P0/P1 abiertos. Una prueba local o simulada no certifica .225.
