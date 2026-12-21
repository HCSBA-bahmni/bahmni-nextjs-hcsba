# Ensayos MPI en el navegador normal de desarrollo .225

La entrega `2026.11.19-mpi-ensayo.1` mantiene los contratos clínicos de
`2026.11.18-mpi-identidad.7` y agrega procedencia visible para respuestas
preparadas en el mediador de desarrollo. El proveedor
`mpi-local-qa-simulation` muestra **Simulación de ensayo en .225.** y evita
presentar la respuesta como consulta MINSAL o mostrar un sello nacional
como fecha de esa propuesta. Los guardados posteriores siguen usando
OpenMRS y MPI local reales; la simulación no escribe por sí sola.

El mediador requiere un archivo de escenarios montado de sólo lectura,
`MPI_QA_SCENARIOS_FILE`, `NODE_ENV=development` y ruta
`/mpi225-admision`. Los documentos de prueba reservados se consultan en el entorno privado. Los escenarios
no consultan nacional, no renuevan `mpiSyncedAt` y no migran sellos
anteriores. Si se deshabilitan o vencen, estos documentos se bloquean;
no caen a la consulta nacional. Otros documentos siguen su recorrido
habitual. Una coincidencia local ambigua exige revisión.

Las respuestas preparadas vencen el 26-11-2026 a las 23:59:59 de Santiago.
No cambiar fechas nacionales ni borrar fichas para repetir una presentación.
La excepción autorizada de Urgencia y los bloqueos clínicos existentes
se conservan sin cambios.

La campaña privada `2026-11-19-mpi-ensayo-navegador-r02` conserva manifest
de ambas imágenes, PRE/POST, transacciones OpenHIM y lecturas posteriores.
Se comprobaron consultas y formularios sin interceptores en Chrome,
Firefox y Edge, con los perfiles existentes. A/B/C quedan sin alta y
D sigue viva para la confirmación del usuario. Esto acredita la preparación
del ensayo; las altas y confirmaciones reservadas se ejecutarán siguiendo
el manual privado versión 4 y no se declaran realizadas por esta entrega.
