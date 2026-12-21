# Gestión de Hospitalizaciones · HCSBA

**¿Es tu primera vez en el proyecto?** Empieza por [montar el entorno y ejecutar tu primer ingreso simulado](primer-dia.md). Consulta el [mapa de repositorios, ramas, accesos y servicios remotos](referencias-remotas.md) para ubicar las fuentes y comparar con desarrollo.

**Guía de continuidad del levantamiento del 10 de diciembre de 2026.** El equipo puede iniciar la definición del ingreso (F0). La nueva tarjeta, la ruta y el circuito de solicitud están propuestos. Aún falta acordar el contrato con las áreas y construir el piloto.

**Empezar por una solicitud médica programada en un servicio piloto.** Seguir el mismo caso con cama disponible y sin cama ese día. El resultado esperado en el segundo recorrido es una solicitud recuperable por el siguiente turno, con responsable y próximo paso, sin registrar una hospitalización anticipada.

| Si necesitas… | Abre |
| --- | --- |
| Entender el recorrido completo en una reunión | [Plan visual en HTML](plan-hospitalizados.html). Descarga el archivo desde GitHub con **Download raw file** y ábrelo en el navegador. Las dos últimas figuras cubren ingreso y estancia hasta el cierre. Funciona sin conexión. |
| Preparar la reunión con Admisión, UGP y el servicio | [Ficha de solicitud y reglas por validar](solicitud.md). Distingue lo observado en los formularios de lo propuesto para el sistema. |
| Tomar una tarea de configuración, desarrollo o integración | [Plan detallado por código HOS](fuente/candidate.archify.md). Cada fila incluye dependencias, criterio de término y equipo sugerido. |
| Revisar contratos, transiciones y pruebas | [Guía técnica del piloto](piloto.md). El primer trabajo es HOS-D01. |

## Qué haría la nueva aplicación

Agregar en **Inicio → Aplicaciones** una tarjeta **Gestión de Hospitalizaciones** junto a **Gestión de las camas**. Abriría una bandeja de trabajo según perfil y ubicación. Desde **Clínico** se podría iniciar la misma solicitud con el paciente seleccionado. Ambos accesos llevarían al mismo registro y a su historial.

Por ejemplo, el médico envía una solicitud desde la ficha. La Unidad de Gestión del Paciente (UGP) la ve en su bandeja y coordina con el servicio. Si el servicio acepta y la cama se libera mañana, el caso permanece en espera. Al cambiar de turno, el siguiente operador ve la decisión, el motivo de espera y qué falta. Cuando el paciente llega, Admisión verifica sus antecedentes y el servicio confirma la recepción. En ese momento se concilia el ingreso con Camas.

| Sección propuesta | Trabajo del usuario | Primera entrega |
| --- | --- | --- |
| Panel principal | Ver pendientes por servicio, responsable y antigüedad. Abrir el conjunto que explica cada conteo. | F1, vista de la bandeja |
| Nueva solicitud | Identificar al paciente y registrar antecedentes médicos o quirúrgicos según corresponda. | F1, primero el caso médico programado |
| Bandeja de solicitudes | Buscar por ficha o folio, filtrar por origen, destino, fecha y estado, retomar pendientes. | F1 |
| Gestión UGP | Revisar, pedir antecedentes, priorizar y registrar la resolución del servicio receptor. | F1 |
| Lista de espera | Mantener motivo, fecha de entrada, próxima revisión y responsable. | F1 |
| Programación | Acordar fecha, reservar para un paciente, reprogramar o liberar con motivo. | F1 |
| Admisión cerrada | Verificar identidad, documentación y llegada, coordinar recepción y comprobar el ingreso. | F1 |
| Hospitalizados | Consultar ubicación y abrir la ficha IPD, cuidados, órdenes o traslado en contexto. | Enlace en F1, continuidad en F2 |
| Egresos | Diferenciar alta indicada, salida, documentación, liberación y cierre administrativo. | F3 |
| Historial | Consultar decisiones, fechas, cambios de responsable y vínculos al episodio. | Desde F1, transversal |

En el primer incremento se pueden reunir panel, bandeja, espera y programación en una vista con filtros. La prioridad es poder crear, revisar, aceptar y retomar una solicitud antes de ampliar las pantallas.

## Qué se conserva y qué falta

| Área | Capacidad identificada | Brecha institucional |
| --- | --- | --- |
| Registro, Gestión de pacientes y MPI | Identificación, ficha y gestión de visitas. | Vincular cada solicitud a la identidad vigente y conciliar referencias externas. |
| Clínico y Órdenes | Diagnósticos, formularios, evoluciones, indicaciones y órdenes. | Iniciar la solicitud en contexto y verificar las prestaciones realizadas por otros sistemas. |
| Camas y ADT (admisión, traslado y alta) | Mapa, colas, estados de cama, asignación, traslado y alta. | Coordinar aceptación, espera y reserva nominativa. La cola «por admitir» parte de una disposición clínica y deja fuera solicitudes previas a la visita. |
| Hospitalización (IPD) y enfermería | Tablero por visita, equipos, tareas y administración de medicamentos. | Validar formularios por servicio, continuidad por turno y dosis variables por etapas. |
| Alta y Estadísticas | Resumen de alta configurable y operación de egreso en ADT. | Validar epicrisis, salida real, cierre de visita y administrativo, IEEH y GRD. |

La revisión se basó en **OK P1.0 Proceso_Atencion_Cerrada_Final.docx**, sus anexos, código y consultas de configuración de desarrollo. Los anexos contienen datos de pacientes y se mantienen bajo acceso institucional. El HTML conserva el contexto de la revisión original, incluidas rutas locales históricas. Sus referencias a archivos internos no son necesarias para visualizarlo. La presencia de una función o configuración no acredita una prueba integral en el hospital.

## Quién decide en el piloto

La siguiente distribución se debe ratificar con los referentes. La persona que transcribe una solicitud externa debe quedar identificada por separado del profesional que la indica.

| Acción | Responsable propuesto | Decisión pendiente |
| --- | --- | --- |
| Indicar y firmar la solicitud | Médico solicitante | Firma válida y respaldo exigible según origen. |
| Registrar por delegación | Admisión o UGP, con respaldo | Qué perfiles transcriben y quién completa antecedentes. |
| Priorizar y coordinar destino | UGP | Criterios, plazos, avisos y escalamiento. |
| Aceptar, observar o reorientar | Servicio receptor | Profesional autorizado de medicina o enfermería para cada acción. |
| Coordinar reserva y determinar la cama | UGP coordina y el servicio receptor identifica la cama | Quién confirma, cambia, vence o libera la reserva. |
| Preparar y formalizar la admisión | Admisión | Hitos y documentación exigible por vía. |
| Confirmar recepción física | Enfermería del servicio receptor, por validar | Responsable de ejecutar ADT y momento del inicio del episodio. |
| Indicar alta, registrar salida y cerrar | Médico, servicio y Admisión respectivamente | Secuencia y tratamiento de pendientes con Estadísticas. |

## Orden de trabajo

| Fase | Configuración | Desarrollo | Integraciones | Condición para avanzar |
| --- | --- | --- | --- | --- |
| F0 · Acuerdo de ingreso | C01–C04, catálogos, ficha, ubicaciones y permisos | D01, modelo y contrato | I01, I02 e I06, fuentes, MPI y decisión sobre cuenta y ORDEN | Servicio piloto identificado y reglas de ingreso, reserva, responsables y persistencia acordadas. |
| F1 · Piloto | Aplicar C02–C04 | D02–D05, solicitud, UGP, espera, reserva y recepción | I02 y captura trazable del origen | Demostrar ambos recorridos y recuperación de un ingreso parcial. |
| F2 · Estancia | C05, formularios del servicio | D06, pendientes clínicos reproducibles | I01, I03 e I04 por origen, Pabellón, resultados y farmacia | Continuidad verificada por visita, perfil y turno. |
| F3 · Egreso | C06–C07, epicrisis y datos estadísticos | D07–D08, cierre y conciliación | I05, Estadísticas, IEEH y GRD | Cada hito verificable y reenvíos sin doble contabilización. |
| F4 · Ampliación | Repetir por vía y servicio | Resolver variantes validadas | Incorporar emisores verificados | Aceptación por revisión y servicio. |

Los códigos corresponden a los identificadores HOS del [plan detallado](fuente/candidate.archify.md). No hay servicio elegido ni fechas de entrega comprometidas.

## Primera reunión de trabajo

1. **Análisis funcional** obtiene las versiones vigentes de `Proceso_AsignaciónCamaPaciente.docx`, `Descripcion_Proceso_Admisión_Cerrada.docx` y `Descripcion_Proceso_Egreso_Paciente.docx` (R01). Registrar la versión revisada y cualquier diferencia con el flujo visual.
2. **Admisión, UGP y servicio** eligen el piloto y recorren los dos casos. Marcar cada campo como requerido, condicional, opcional o diferible por vía. Acordar qué hora inicia la estadía y quién decide cuando falta una cama (R02–R05).
3. **Clínicos, Estadísticas y Admisión** identifican los hitos de alta, avisos, cierre y continuidad con ORDEN o recaudación (R06–R07, I06). Registrar qué queda fuera del piloto.
4. **Desarrollo e interoperabilidad** contrastan cada decisión con los contratos disponibles. Dejar en HOS-D01 un ejemplo sintético de solicitud, su historial y el mecanismo de persistencia propuesto. Documentar cualquier necesidad de backend antes de implementar.
5. **Responsable funcional del piloto** agrega aquí las decisiones con fecha, referente que las valida, alcance, fuente y tema pendiente. Mantener los códigos HOS en cambios y pruebas para poder seguirlos sin este chat.

## Mantener el material

El [HTML original](plan-hospitalizados.html) corresponde a la propuesta v1. Esta guía añade la propuesta de aplicación y el diccionario de la solicitud. Para editar el plan visual, mantener juntos el [texto fuente de Archify](fuente/candidate.archify.md) y el [diagrama de ingreso](fuente/flujo-ingreso.workflow.json). El segundo diagrama está en el texto fuente. Generar la revisión con Archify, abrirla sin conexión y revisar ambas figuras antes de sustituir la versión publicada. Registrar qué decisión cambió y conservar la versión anterior en Git.

## Flujo refinado

```mermaid
flowchart TD
    A["Solicitud desde Clínico o derivación"] --> B["Verificar identidad en Registro y MPI"]
    B --> C{"¿Antecedentes suficientes?"}
    C -- "Faltan" --> D["Pedir antecedentes y conservar el folio"]
    D --> C
    C -- "Sí" --> E["UGP prioriza y coordina destino"]
    E --> F{"¿Servicio acepta?"}
    F -- "Reorientar" --> E
    F -- "Rechazo definitivo" --> G["Registrar motivo y avisar a origen"]
    F -- "Sí" --> H{"¿Cama compatible para la fecha?"}
    H -- "Sin cupo" --> I["Espera con responsable y próxima revisión"]
    I -- "Reevaluar" --> H
    H -- "Con cupo" --> J["Programar o verificar reserva nominativa"]
    J --> K["Preparar admisión y confirmar llegada"]
    K -- "Reprogramar o perdió cupo" --> I
    K -- "Paciente presente" --> L["Servicio confirma recepción"]
    L --> M{"¿Visita, ADMISSION y cama coinciden?"}
    M -- "Falta un paso" --> N["Conciliar antes de reintentar"]
    N --> M
    M -- "Sí" --> O["Estancia, cuidados y órdenes"]
    O -- "Traslado interno" --> P["Actualizar ubicación y mantener episodio"]
    P --> O
    O --> Q["Alta indicada y epicrisis"]
    Q --> R["Comprobar salida, DISCHARGE y liberación de cama"]
    R --> S["Verificar cierre administrativo y de visita"]
    S --> T["Estadísticas, IEEH y GRD"]
    T -- "Error de envío" --> U["Conciliar y reenviar sin reabrir la estadía"]
    U --> T
```
