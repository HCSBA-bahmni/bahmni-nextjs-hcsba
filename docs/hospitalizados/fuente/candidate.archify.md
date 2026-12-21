# Plan de trabajo de hospitalizados HCSBA {#plan-hospitalizados}

Recomendamos comenzar por **solicitud de hospitalización, coordinación UGP y servicio receptor, espera o reserva de cama e ingreso efectivo**. Bahmni aporta la base clínica y de camas; el primer incremento debe conectar esas capacidades con el proceso institucional.

- Separar identidad, solicitud, admisión administrativa y ocupación efectiva de cama.
- Conservar la solicitud pendiente cuando no haya cama o falten antecedentes.
- Reutilizar ADT, IPD, formularios y permisos antes de crear capacidades nuevas.
- Completar egreso, epicrisis y salidas estadísticas en incrementos verificables.

@answer scope="Propuesta v1 · 10 diciembre 2026 · Desarrollo .225 · Sin implementación ni certificación clínica"
@meta locale=es style=editorial

## Recomendación de inicio y alcance {#inicio span=12}

El primer entregable es un **contrato funcional del ingreso hospitalario**, acordado con Admisión, UGP y un servicio piloto. Debe fijar estados, responsables, datos obligatorios y el momento exacto en que comienza la hospitalización. El servicio piloto queda por elegir con las áreas usuarias.

Después se implementa un recorrido acotado: paciente identificado, solicitud médica programada, revisión UGP, aceptación del servicio, espera o reserva, preparación administrativa y recepción efectiva. Debe probarse tanto con cama disponible como sin disponibilidad el mismo día. Las vías urgentes y derivadas se incorporan con sus excepciones validadas; esta secuencia de desarrollo no define una regla de atención clínica.

Esta primera versión documenta brechas, tareas y dependencias. No asigna compromisos personales ni fechas de entrega: los referentes son sugeridos y la estimación requiere completar los subprocesos y revisar los contratos disponibles.

| Entidad o hito | Significado propuesto | Distinción necesaria |
| --- | --- | --- |
| Paciente | Identidad y ficha clínica existentes o creadas en Registro | Tener ficha no significa estar hospitalizado. |
| Solicitud | Necesidad de hospitalización, origen, prioridad y servicio solicitado | Puede permanecer pendiente sin visita IPD ni cama ocupada. |
| Preparación administrativa | Antecedentes y ficha de admisión preparados | No confirma presencia física ni recepción del paciente. |
| Reserva | Compromiso de cama para paciente y fecha, sujeto a reglas locales | No equivale a ocupación; el estado RESERVED actual no contiene esa vinculación. |
| Ingreso efectivo | Recepción confirmada, episodio hospitalario y asignación vigente | Debe quedar alineado con la visita IPD y el encuentro ADMISSION. |
| Egreso efectivo y cierre | Salida, liberación de cama, documentación y cierre administrativo | Indicación de alta, encuentro DISCHARGE y cierre de visita son hitos diferentes. |

## Base existente y límites de la evidencia {#base span=12}

La revisión identificó capacidades en código y configuración; no midió un porcentaje de cobertura. Una función implementada necesita validación del proceso HCSBA y pruebas de la revisión que se entregue.

| Capacidad | Base encontrada | Límite para este plan |
| --- | --- | --- |
| Registro e identidad | Búsqueda, edición, MPI y visitas | Reutilizar la ficha vigente y conservar identificadores; no duplicar registro por una nueva solicitud. |
| Admisión y camas | Colas por admitir/admitidos/por alta, mapa, asignación, traslado y estados de cama | La cola por admitir deriva de disposición clínica; no representa por sí sola aceptación UGP, programación ni lista de espera. |
| Admisión operativa | Creación de encuentro y asignación a cama disponible | Falta separar preparación, reserva y recepción efectiva según el levantamiento institucional. |
| Atención clínica | Diagnósticos, evoluciones, formularios, indicaciones, prescripciones y órdenes | Validar formularios y resultados por servicio; emitir una orden no acredita su cumplimiento externo. |
| Enfermería y medicamentos | Care View, equipos por turno, tareas y administración/omisión | La documentación conserva pendientes de validación y programación de dosis variable por etapas. |
| Resumen y alta | Resumen configurable, alta ADT y confirmación de liberación de cama | No acredita epicrisis institucional completa, cierre administrativo ni envío IEEH/GRD. |
| Evidencia histórica .225 | Auditoría del 30 de octubre: admisión con nota y traslado observados | Es evidencia de aquella revisión; sus pendientes y resultados no certifican una entrega actual. |

El 10 de diciembre se leyeron cinco configuraciones públicas de .225. Coincidieron con el checkout local `ipd/app.json`, `ipd/extension.json` y `clinical/visit.json`.

Hubo diferencias en `clinical/extension.json` e `ipdDashboard/app.json`: el remoto incorpora Receta SNRE y una sección de Pabellón. Esta lectura acredita configuración publicada, no funcionamiento integral ni cierre de esos proyectos.

## Brechas de configuración {#configuracion span=12}

Configuración comprende catálogos, formularios, ubicaciones, permisos y reglas declarativas soportadas por motores existentes. Si una regla exige persistencia o transiciones que esos motores no ofrecen, se deriva al desarrollo correspondiente.

| ID y fase | Punto faltante y acción | Base que se aprovecha | Criterio de aceptación | Referente sugerido |
| --- | --- | --- | --- | --- |
| HOS-C01 · F0 | Definir vías de ingreso, establecimientos de origen, tipo médico/quirúrgico, servicio solicitado y prioridades institucionales. | Catálogos y metadatos OpenMRS. | Diccionario aprobado con códigos, obligatoriedad y reglas por vía; no deducir prioridad por nombre del origen. | Admisión + UGP + clínicos. |
| HOS-C02 · F0/F1 | Caracterizar y configurar la ficha de admisión cerrada y los antecedentes de la solicitud. | Registro, atributos de visita y formularios configurables. | Mapeo campo a campo con la ficha institucional; paciente, solicitud y episodio diferenciados; sin datos obligatorios inventados. | Admisión + analista funcional. |
| HOS-C03 · F0/F1 | Confirmar servicios, salas, habitaciones, camas, tipos y restricciones operativas del piloto. | Admission Locations, layout y estados AVAILABLE/OCCUPIED/RESERVED/BLOCKED. | Estructura revisada con el servicio; disponibilidad consistente con ocupación; cambios auditables. | UGP + servicio piloto. |
| HOS-C04 · F0/F1 | Definir perfiles y permisos para Admisión, UGP, servicio receptor y consulta. | app:adt, Assign Beds y privilegios clínicos/IPD existentes. | Matriz por acción y rol; pruebas positivas y negativas con perfiles reales. Si la separación exige otra acción backend, enlazar HOS-D03. | Seguridad funcional + referentes de cada área. |
| HOS-C05 · F2 | Ajustar ingreso médico/enfermería, evoluciones e indicaciones por servicio. | Form2, conceptos y controles del dashboard. | Formularios versionados y validados por profesión, con reglas de edición y campos mínimos acordados. | Referentes médicos y enfermería. |
| HOS-C06 · F2/F3 | Definir epicrisis institucional y datos de egreso, incluidos destino y condición. | Discharge Summary, diagnósticos, notas y tratamientos existentes. | Mapeo de contenido, responsables, revisión, impresión y corrección; identificar lo que necesita HOS-D07. | Equipo clínico + Admisión + Estadísticas. |
| HOS-C07 · F3 | Definir catálogos y correspondencias para IEEH y conjunto de datos GRD. | Datos clínicos/administrativos existentes. | Matriz origen-destino, reglas y versión del formato aceptadas por Estadísticas/GRD; obligatoriedad por caso. | Estadísticas + GRD. |

## Brechas de desarrollo {#desarrollo span=12}

El desarrollo agrega comportamientos faltantes y conserva los contratos clínicos existentes. El almacenamiento del nuevo flujo debe definirse antes de construir la interfaz; no basta con guardar estados en el navegador ni con convertirlos en notas libres.

| ID y fase | Punto faltante y acción | Dependencia principal | Criterio de aceptación | Referente sugerido |
| --- | --- | --- | --- | --- |
| HOS-D01 · F0 | Modelar solicitud, decisiones y estados; caracterizar APIs y decidir persistencia, auditoría y vínculo con el episodio. | Documentos de subprocesos, C01/C02 y contratos actuales. | Contrato revisable con identificadores, actores, transiciones, fechas, anulaciones y recuperación. Si falta soporte backend, propuesta específica antes de cambiar OpenMRS. | Análisis funcional + desarrollo. |
| HOS-D02 · F1 | Crear registro y bandeja de solicitudes con búsqueda, filtros, antecedentes, adjuntos y seguimiento. | D01 y C01/C02/C04. | Solicitud durable visible tras recarga y desde otro perfil; conservar autoría y vínculo al paciente vigente. | Desarrollo frontend/backend según D01. |
| HOS-D03 · F1 | Implementar evaluación UGP y aceptación del servicio receptor con motivos y trazabilidad. | D01/D02 y C04. | Sólo el perfil autorizado decide; cada decisión guarda responsable, fecha y motivo; rechazo o reorientación no desaparecen. | Desarrollo + UGP + servicio. |
| HOS-D04 · F1 | Implementar espera, programación, reserva nominativa, vencimiento/reprogramación y cancelación según reglas acordadas. | C03, D01/D03 y definición de reserva. | Sin cama el caso queda pendiente recuperable; reserva vincula paciente, solicitud, cama y fecha; detectar conflictos concurrentes. | Desarrollo + UGP. |
| HOS-D05 · F1 | Confirmar preparación administrativa y recepción efectiva; enlazar con ADT y asignación actual. | C02/C03, D03/D04 y APIs ADT. | No ocupar cama por programar; al ingreso confirmar encuentro, visita y cama por lectura posterior; recuperar resultados parciales sin duplicarlos. | Desarrollo + Admisión + servicio. |
| HOS-D06 · F2 | Cerrar brechas clínicas/IPD confirmadas: dosis variable por etapas y pendientes reales de Care View, medicación, signos vitales y órdenes. | C05 y caracterización de la revisión actual. | Completar sólo brechas reproducidas; demostrar contrato y operación por perfil/turno/visita, con lectura posterior y auditoría. | Desarrollo + enfermería + equipo clínico. |
| HOS-D07 · F3 | Completar el circuito de epicrisis, egreso y cierre administrativo con pendientes visibles. | C06/C07 y subproceso de egreso. | Distinguir indicación de alta, salida efectiva, cama libre, encuentro DISCHARGE y cierre de visita; no informar cierre total con un paso parcial. | Desarrollo + clínicos + Admisión. |
| HOS-D08 · F3/F4 | Incorporar seguimiento de entregas estadísticas y errores de conciliación. | C07, I05 y D07. | Separar egreso asistencial del envío externo; conservar versión enviada, resultado y corrección. Un envío fallido no vuelve a hospitalizar al paciente. | Desarrollo + interoperabilidad + Estadísticas. |

## Brechas de integraciones {#integraciones span=12}

Todas las integraciones externas nuevas pasan por OpenHIM `10.68.174.206`, con destino HIS de desarrollo `.225`. Los contratos, emisores y capacidades se deben verificar antes de acordar implementación. Una ficha adjunta o una sección configurada no demuestra una integración operativa.

| ID y fase | Integración y brecha | Acción propuesta y dependencia | Criterio de aceptación | Referente sugerido |
| --- | --- | --- | --- | --- |
| HOS-I01 · F0/F2 | Origen de solicitudes desde CDT/SINA, urgencias y derivadores públicos/privados. | Inventariar por vía si existe API/mensaje, documento o registro manual. Acordar emisor, identificadores, campos y cambios/cancelaciones; depende de D01. | No duplicar paciente ni solicitud ante reenvío; conservar procedencia y conciliación visible. El piloto puede usar captura manual trazable sin acreditar integración automática. | Interoperabilidad + referentes de origen. |
| HOS-I02 · F0/F1 | Reutilización de identidad MPI y correlación entre sistemas. | Caracterizar contratos existentes y vínculo paciente-solicitud-visita; definir tratamiento de identidad pendiente o consolidada. | Usar UUID/ficha vigente, conservar IDs externos y auditar correlación; no volver a crear el paciente por cada ingreso. | Equipo MPI + interoperabilidad. |
| HOS-I03 · F2 | Continuidad con Pabellón hospitalario externo. | Reutilizar el trabajo existente y verificar vínculo solicitud/episodio/programación/protocolo con el sistema de desarrollo `.40`. | Recorrido contextual desde el episodio, información del caso actual y estados concordantes; sin duplicar programación. OT nativo permanece oculto. | Equipo Pabellón + interoperabilidad + servicio. |
| HOS-I04 · F2 | Exámenes, resultados y continuidad de prescripción/dispensación. | Inventariar contratos LIS/RIS/PACS y farmacia aplicables al piloto; distinguir orden, ejecución, resultado y administración. | Trazabilidad por paciente/episodio/orden y pruebas reales de cada frontera incluida. Reutilizar Receta SNRE donde corresponda; su configuración publicada no acredita el ciclo hospitalario. | Laboratorio, imagenología y farmacia + interoperabilidad. |
| HOS-I05 · F3 | Entrega de información a Estadísticas, IEEH y GRD. | Acordar destino, formato, frecuencia, homologaciones y mecanismo de recepción con C07/D07. No asumir una API externa disponible. | Dataset validado, recepción comprobable, conciliación de errores y correcciones por versión, sin doble contabilización. | Estadísticas/GRD + interoperabilidad. |
| HOS-I06 · F0, ejecución condicionada | Cuenta corriente/recaudación y convivencia con ORDEN. | Resolver alcance y autoridad por dato: el esquema inicial las menciona, pero el flujo detallado no desarrolla sus reglas. | Decisión documentada sobre mantener, integrar o postergar; si se incluye, levantar contratos y conciliación en un plan específico. | Admisión/recaudación + dirección del proyecto. |

La integración de kits e insumos está excluida por decisión previa del proyecto. Esa exclusión se mantiene también para Pabellón y no se incorpora indirectamente mediante cuenta corriente.

## Secuencia de trabajo y dependencias {#secuencia span=12}

Las fases expresan orden de ejecución, no fechas comprometidas. La prioridad funcional no reemplaza la clasificación de severidad de hallazgos QA.

| Fase | Trabajo y prioridad | Entregable verificable | Condición para avanzar |
| --- | --- | --- | --- |
| F0 · Definir el ingreso | Primera prioridad: C01–C04, D01, caracterización I01/I02 y decisión I06. | Diccionario de datos, matriz de roles, estados, reglas de reserva, contrato de persistencia y alcance del piloto. | Acuerdo Admisión–UGP–servicio; incertidumbres identificadas y decisión técnica sobre backend. |
| F1 · Piloto de ingreso | D02–D05, configuración C02–C04 y reutilización MPI. | Solicitud a ingreso efectivo con captura manual inicial o emisor verificado; dos casos: con cama y sin cama el mismo día. | Espera durable, aceptación trazable, reserva diferenciada y visita/encuentro/cama coherentes. |
| F2 · Estancia y continuidad | C05, D06 e I01/I03/I04 por frontera priorizada. | Registros del servicio piloto, cuidados por turno y continuidad con sistemas incluidos. | Flujos clínicos y contratos probados con perfiles reales, sin pérdidas ni duplicaciones. |
| F3 · Egreso completo | C06/C07, D07/D08 e I05. | Epicrisis, egreso, cierre administrativo y dataset estadístico conciliable. | Evidencia de cada hito y gestión separada de envíos pendientes; aceptación de Estadísticas/GRD. |
| F4 · Ampliación controlada | Repetir configuración y pruebas por servicio y vía de ingreso. | Catálogo de variantes, operación documentada y seguimiento de incidencias. | QA PRE/POST de cada revisión y criterios de aceptación del alcance cumplidos. |

Antes de programar pantallas, cerrar D01 y contrastar los tres subprocesos citados por el documento. En F0 puede avanzar en paralelo la caracterización de fuentes y catálogos. La adaptación de formularios clínicos puede prepararse mientras se desarrolla F1; su entrega depende de validación usuaria.

## Reglas y decisiones pendientes {#decisiones span=12}

Las siguientes decisiones no están resueltas por el documento principal. Las alternativas del flujo final son propuestas para revisión, no reglas clínicas ya aprobadas.

| Decisión | Qué debe acordarse | Efecto en el plan |
| --- | --- | --- |
| HOS-R01 · Detalle de subprocesos | Incorporar Proceso_AsignaciónCamaPaciente, Descripcion_Proceso_Admisión_Cerrada y Descripcion_Proceso_Egreso_Paciente, en su versión vigente. | Determina campos, secuencia obligatoria, excepciones y responsables. |
| HOS-R02 · Inicio y fechas | Distinguir fecha solicitada, programada, llegada, recepción, ADMISSION y ocupación; definir cuál gobierna cada indicador. | Evita hospitalización ficticia o estadía calculada desde una reserva. |
| HOS-R03 · Reserva | Quién puede reservar/confirmar/liberar, vigencia, conflictos, bloqueos y eventual uso compartido de camas. | D04 no se resuelve sólo con el estado RESERVED; no deducir capacidad compartida de un parámetro aislado. |
| HOS-R04 · Vías urgentes y derivadas | Condiciones de atención inmediata, antecedentes diferibles, aceptación, entrega clínica, aislamiento y documentos necesarios. | Definir excepciones por vía sin trasladar automáticamente las reglas de un formulario de ejemplo. |
| HOS-R05 · Cambio de situación | No presentación, cancelación, rechazo del servicio, reorientación y pérdida de reserva. | Definir motivos, autoridad, notificación y retorno a espera; conservar historia. |
| HOS-R06 · Alta y cierre | Responsable de epicrisis, salida efectiva, liberación, cierre de visita, correcciones y requisitos de Estadísticas/GRD. | Evita confundir alta indicada con egreso terminado. |
| HOS-R07 · Avisos y sistemas vigentes | Quién recibe avisos y dónde trabaja; qué datos conserva ORDEN durante la transición. | Validar destino y canal; no automatizar correos a partir de las muestras adjuntas. |

## Validación prevista y criterios de entrega {#validacion span=12}

Se aplicará `his-qa-release` y la pauta mantenida en `bahmni-nextjs-hcsba/docs/qa/`, con campañas PRE y POST por revisión. El harness registra y evalúa evidencia; no ejecuta pruebas ni despliega. Este documento no contiene resultados de una campaña nueva.

| Caso de aceptación previsto | Resultado esperado | Puntos relacionados |
| --- | --- | --- |
| Paciente existente y nuevo | Reutilizar ficha vigente o crear una sola ficha conforme al flujo de identidad; correlacionar solicitud y episodio. | C02, D02, I02. |
| Sin cama el mismo día | La solicitud permanece visible y recuperable, sin ocupación ni ingreso efectivo falsos. | D04. |
| Reserva y recepción en fechas distintas | La reserva identifica paciente/fecha; sólo la recepción efectiva inicia el ingreso según R02. | D04/D05. |
| Dos operadores sobre una cama | Detectar conflicto; no confirmar dos asignaciones incompatibles ni repetir encuentros por recuperación. | C03, D04/D05. |
| Cambio de servicio y cancelación | Mantener decisión, motivo y responsable; liberar o conservar reserva según regla validada. | D03/D04, R05. |
| Fallo entre encuentro y asignación | Mostrar resultado parcial; releer recursos y recuperar sin duplicar el ingreso. | D05. |
| Perfiles restringidos y sesión expirada | Rechazar acciones no autorizadas también en backend; preservar contexto y trazabilidad. | C04, D03–D07. |
| Estancia, turnos y traslado | Mantener paciente/visita correctos, órdenes y tareas asociadas; historial de ubicación consistente. | C05, D06, I04. |
| Egreso y cierre | Verificar por separado encuentro de alta, cama liberada, documentación y cierre administrativo/visita. | C06, D07. |
| Fallo o repetición de envío estadístico | Mantener pendiente de entrega, evitar doble contabilización y conciliar sin revertir el egreso. | D08, I05. |

La política vigente exige aceptación ponderada de al menos 95%, ejecución de 100%, compuertas y casos P0/P1 aprobados y ningún hallazgo P0/P1 abierto. El POST requiere evidencia real de .225 y la misma revisión/imagen de la candidata. Los criterios se aplican al alcance probado, sin convertir pruebas locales, simuladas o históricas en certificación de la entrega.

Cada caso conservará precondiciones, perfil, pasos, esperado, obtenido, evidencia, aceptación y sugerencia/responsable ante incumplimientos. Se usarán datos sintéticos y se documentará su estado final; no se reproducen datos personales de las imágenes adjuntas.

## Fuentes, alcance técnico y control de cambios {#fuentes span=12}

| Fuente revisada | Ubicación | Qué sustenta |
| --- | --- | --- |
| Levantamiento principal | `C:/Users/user/Downloads/OK P1.0 Proceso_Atencion_Cerrada_Final.docx` | Vías de ingreso, UGP, admisión, camas, hospitalización, egreso y anexos de ejemplo. |
| Código Next y matriz de camas | `bahmni-nextjs-hcsba/src/features/ipd/` y `src/services/bahmni/ipd.ts`; `docs/migration/ipd-bedmanagement.md` | Acciones ADT, guardas, estados y contratos de camas; existen cambios locales sin commit. |
| Dashboard individual | `bahmni-nextjs-hcsba/docs/migration/ipd-dashboard.md` | Base clínica y pendientes documentados de certificación/dosis variable. |
| Configuración y colas | `standard-config-HCSBA/openmrs/apps/ipd/`, `clinical/visit.json` y `masterdata/configuration/globalproperties/gp_patient_queue_identity.xml` | Colas, configuración clínica y alcance de disposición Admit Patient/Discharge Patient. |
| Auditoría histórica | `bahmni-nextjs-hcsba/docs/migration/flow-audit-225-2026-10-30.md` | Evidencia y pendientes de aquella revisión, conservados como antecedentes. |
| Lectura de configuración actual | `https://10.68.174.225/bahmni_config/openmrs/apps/` | Comparación de las cinco configuraciones señaladas; no se ejecutaron nuevas escrituras. |
| Reglas del proyecto y QA | `F:/Proyectos/HIS/AGENTS.md`; `bahmni-nextjs-hcsba/docs/qa/pauta-qa.md` | Ambiente .225, OpenHIM, restricciones Pabellón y compuertas de entrega. |

Los repositorios locales revisados residen en `C:/Users/user/Desktop/Proyectos/bahmni/DEV_VERSION`. Se conserva como referencia de lectura el HEAD `ce2d7ee3093af2918b2217bf93820434c497d8bf` de Next, junto a cambios locales; ese commit no identifica por sí solo el código desplegado actualmente.

Se mantienen Next.js/React/TypeScript, configuración dinámica y consumo clínico same-origin con sesión OpenMRS. No se propone un BFF clínico en Next. Cualquier cambio backend/OMOD requiere diseño, autorización de implementación y entrega específicos; no se habilita por documentar este plan.

Versión 1, 10 de diciembre de 2026. Estado: propuesta de trabajo para revisión funcional. Elaborada a partir del levantamiento y evidencia disponible. Las futuras revisiones conservarán los identificadores HOS y registrarán decisiones y fuentes nuevas, sin sobrescribir campañas QA cerradas.

## Flujo refinado propuesto: solicitud e ingreso {#flujo-ingreso span=12}

El flujo separa preparación administrativa de ocupación efectiva. La espera continúa abierta; no termina por falta de cama el mismo día. La aceptación del servicio y las excepciones urgentes se validarán con R01–R05. Las dos figuras forman un mismo proceso: el ingreso efectivo continúa en estancia y egreso.

@diagram workflow source=flujo-ingreso.workflow.json

## Flujo refinado propuesto: estancia y egreso {#flujo-egreso span=12}

Se continúa con el mismo episodio. Un traslado interno cambia ubicación, conservando el vínculo clínico. La indicación de alta no libera por sí sola la cama. Los requisitos de epicrisis y cierre se acordarán en R06; la figura muestra la secuencia objetivo sin imponer bloqueos clínicos nuevos.

@workflow id=flujo-estancia title="De la estancia al cierre del episodio"
| lane clinica | 5. Atención del servicio |
| lane salida | 6. Egreso y Admisión |
| lane estadistica | 7. Estadísticas y GRD |
| inicioestancia | Ingreso confirmado | external | clinica |
| atender | Atención y cuidados | backend | clinica |
| trasladar | Traslado interno | backend | clinica |
| alta | Indicar alta | backend | clinica |
| epicrisis | Epicrisis e indicaciones | backend | salida |
| egreso | Salida efectiva | backend | salida |
| liberar | Alta y cama libre | backend | salida |
| cerrar | Cierre administrativo | backend | salida |
| prepararenvio | Validar egreso | backend | estadistica |
| entregar | Estadísticas y GRD | backend | estadistica |
| recepciondatos | ¿Entrega confirmada? | backend | estadistica |
| conciliar | Conciliar entrega | backend | estadistica |
| fin | Cierre trazable | external | estadistica |
| inicioestancia > atender | |
| atender > trasladar | Si requiere |
| trasladar > atender | Continuar |
| atender > alta | |
| alta > epicrisis | |
| epicrisis > egreso | |
| egreso > liberar | |
| liberar > cerrar | |
| cerrar > prepararenvio | |
| prepararenvio > entregar | |
| entregar > recepciondatos | |
| recepciondatos > fin | Sí |
| recepciondatos > conciliar | No |
| conciliar > entregar | Conciliar |
