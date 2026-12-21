# Nacionalidad y fallecimiento desde MPI

Primera entrega solicitada el 2026-11-16, derivada de la revisión MINSAL del 2026-11-06. Alcance: Registro, conservación del dato local, persistencia nativa y proyección al MPI local. Las alertas de todos los módulos de atención, NIP y API Persona pertenecen a entregas posteriores.

## Contrato

- La nacionalidad procede de la extensión de Patient `CodigoPaises` de CL Core y del sistema `CodPais`. No se toma del país emisor del documento ni del país de origen.
- Se resuelve contra los conceptos configurados en `nationality`, usando mappings `EIS-820 / ISO3166-1-NNN`; no nombres visibles ni UUIDs fijos. `999` significa desconocido y no satisface un atributo obligatorio.
- Una nacionalidad local informada se conserva. Sólo se completa un dato vacío o desconocido. Una equivalencia ausente o ambigua se explica al operador.
- En el alta se precargan los datos de la identidad confirmada. En una ficha existente, la consulta exige RUN sin modificaciones y devuelve un único RUN coincidente, vigente y autorizado para admisión. El operador coteja y aplica al formulario; después guarda por el circuito habitual.
- `deceasedBoolean: true` marca fallecido sin inventar una fecha. `deceasedDateTime` conserva la fecha civil informada por la fuente, sin trasladarla por UTC. No se borra un fallecimiento o fecha local por ausencia, `false` o discrepancia del MPI.
- OpenMRS exige causa codificada o no codificada. Si MPI no la entrega y no hay una local, se registra de forma visible y editable `Causa no informada por MPI` en `causeOfDeathNonCoded`. No se atribuye una causa médica. Se conservan causas locales y se recuperan al volver a abrir la ficha.
- Persistencia mediante `bahmnicore/patientprofile`: concepto en `person_attribute`, condición/fecha/causa en `person`. Se conservan UUIDs, atributos ajenos, ubicación y documentos.
- Filas opcionales de documentos vacías no solicitan generación automática. Una excepción serializada con HTTP 200 o una respuesta sin UUID coincidente detiene el guardado, metadatos, sincronización y continuación clínica. No se reintenta una escritura ambigua.
- El mediador vuelve a leer persona/FHIR2, resuelve el concepto de nacionalidad por su mapping y emite `PatientLE` con nacionalidad y un solo elemento FHIR `deceased[x]`. Si falta la equivalencia se informa sincronización pendiente en vez de publicar una omisión silenciosa. No consulta al MPI nacional durante `_sync`.

## Verificación

Unitarios de equivalencias, conservación, fechas y payloads; pruebas de navegador de alta/edición, cotejo, errores y documentos opcionales; guardado y lectura nativa de fichas sintéticas; SQL de sólo lectura filtrado por UUID; fuente OpenCR y auditoría. Pautas/evidencia PRE y POST se conservan fuera de Git en `F:/Proyectos/HIS/outputs/private/qa/`.

Las respuestas nacionales se aíslan en los ensayos sintéticos. Eso acredita el procesamiento del contrato recibido y los servicios locales, no disponibilidad ni certificación de MINSAL. No se envían identidades sintéticas a MINSAL.

## Guion de prueba y presentación

El capítulo privado `MPI-01` documenta preparación, recorrido del operador, resultado esperado por paso, aprobación y evidencia. Su índice está en `F:/Proyectos/HIS/outputs/private/mpi-validacion/indice-validacion-mpi.html`; el catálogo estructurado y el capítulo conservan IDs estables para consolidarlos con las siguientes entregas.

La guía diferencia la lectura de fichas ya guardadas de una repetición controlada con respuesta nacional aislada. Los valores iniciales históricos no son el estado actual de las fichas. Cualquier nueva ejecución registra resultados en otra revisión; no sobrescribe el QA R03 ni convierte las instrucciones pendientes en pruebas aprobadas.

## Hallazgo de revisión manual y fichas históricas

El usuario reabrió el punto el 2026-11-16: nacionalidad vacía tras consultar MPI y abrir una ficha existente. La revisión de sólo lectura confirmó un identificador primario histórico `RUT*`, sin RUN formal ni atributo nacionalidad. La respuesta nacional y la respuesta del mediador contenían país 152; el catálogo servido tenía 251 equivalencias EIS únicas. La brecha estaba en el paso desde admisión a la ficha existente: se conservaba sólo el UUID y se descartaba la propuesta MPI, y el panel demográfico exigía RUN formal.

La corrección conserva temporalmente la propuesta en memoria, vinculada al paciente, operador, ubicación y RUN consultado, con vigencia de cinco minutos. La ficha contrasta el RUN formal o el histórico válido antes de mostrarla. Aplicar o descartar consume la propuesta. No viajan datos personales en la URL ni se almacenan en localStorage. Una respuesta obsoleta o no verificable no se transfiere.

Una ficha histórica puede consultar demografía por su RUN reconocido sin promoverlo ni modificar sus documentos. La aplicación sigue siendo explícita; el guardado conserva el identificador histórico y la regularización sigue su cotejo propio. El punto continúa pendiente de comprobación manual del usuario en `.225`; las pruebas anteriores permanecen como evidencia de su alcance, sin acreditar este recorrido omitido.
