# Solicitud de hospitalización

[Volver a la guía](README.md) · [Contrato y pruebas del piloto](piloto.md)

**Objetivo de la ficha**. Dejar trazable quién solicita la hospitalización, para qué paciente, por qué motivo, dónde y en qué plazo. UGP y el servicio agregan sus decisiones sobre la misma solicitud. La fecha y el número de cama pueden conocerse después del envío.

Las primeras tres secciones sintetizan el proceso P1.0 y los ejemplos médico y quirúrgico. Un campo visto en una muestra puede aplicar sólo a ese servicio. Los formatos, reglas de envío, datos automáticos y estados que siguen son propuestas para validar en HOS-C01/C02 y HOS-D01. Este documento no establece criterios médicos de prioridad.

## 1. Encabezado común

| Bloque | Datos que interesa conservar | Cómo obtenerlos en el piloto |
| --- | --- | --- |
| Paciente | Ficha, RUN u otro documento, nombres y apellidos, nombre social si aplica, nacimiento, edad y sexo registrado. | Resolver en Registro/MPI. Vincular por UUID interno, mostrar sólo lo pertinente y calcular la edad para la fecha de solicitud. Una persona sin RUN sigue el circuito de identificación institucional. |
| Contacto y cobertura | Domicilio y comuna, teléfono, contacto o representante cuando corresponda, previsión. | Recuperar de la ficha. Derivar correcciones a Registro y verificar los datos necesarios en Admisión. |
| Procedencia | Fecha de la indicación, establecimiento, unidad o servicio de origen, vía de ingreso y referencia de orden o derivación. | Usar contexto de la consulta o registrar el emisor externo. Distinguir cuándo se indicó de cuándo se digitó. |
| Petición | Tipo médico o quirúrgico, servicio solicitado, diagnóstico o hipótesis, motivo de hospitalización y plazo clínico. | Capturar al solicitar. Usar catálogo cuando exista y conservar el detalle clínico necesario. El destino finalmente aceptado tiene campo propio. |
| Profesional y respaldo | Nombre e identificador profesional, especialidad, centro, contacto, fecha y constancia de firma o documento de origen. | Recuperar al autor de la sesión cuando corresponda. Si otra persona transcribe, conservar ambos responsables y el respaldo. Acordar cómo se valida una firma externa. |

## 2. Sección médica

| Grupo | Campos del ejemplo que conviene recuperar | Regla a validar |
| --- | --- | --- |
| Finalidad | Cuadro agudo, reagudización, procedimiento o estudio. Detalle de la finalidad. | Definir selección única o múltiple y cuándo pedir detalle. |
| Antecedentes | Patologías concomitantes, necesidades de aislamiento, antecedentes de infecciones asociadas a la atención de salud (IAAS) y antecedentes sociales relevantes. | Permitir diferenciar dato pendiente, antecedente presente y ausencia confirmada. Limitar el detalle al perfil autorizado. |
| Estudios e indicaciones | Exámenes pertinentes con fecha y resultado o referencia, pendientes e indicaciones para el ingreso. | Enlazar a resultados disponibles y registrar la procedencia de los externos. |
| Tiempo de espera indicado | Inmediato, 24–48 horas, 48 horas–7 días, más de 7 días. | Son opciones de un ejemplo. Revisar intervalos y límites con el servicio antes de codificarlos. Conservar aparte la prioridad operativa asignada por UGP. |

## 3. Sección quirúrgica

| Grupo | Campos que conviene recuperar | Regla a validar |
| --- | --- | --- |
| Intervención | Diagnóstico, intervención propuesta, tipo de cirugía, juicio clínico e indicación. | Distinguir procedimiento solicitado de intervención confirmada en Pabellón. |
| Preparación | Evaluación y exámenes preoperatorios, fechas, resultados disponibles, requisitos pendientes y profilaxis indicada. | Acordar qué se necesita al enviar y qué se completa al programar. |
| Técnica y evaluación | Técnica propuesta, riesgo consignado, antecedentes o evaluación de anestesia e indicaciones especiales. | Registrar lo informado por el profesional. Verificar catálogo y responsable de completar cada dato. |
| Coordinación | Referencia a la solicitud o programación de Pabellón, fecha tentativa y confirmación si existe. | Vínculo propuesto en HOS-I03. La fecha quirúrgica y la fecha de ingreso pueden diferir. |

## 4. Datos de gestión propuestos

| Cuándo | Qué se guarda | Responsable |
| --- | --- | --- |
| Crear | Folio único, paciente, identificador externo junto con emisor si existe, usuario, ubicación, versión, fecha de creación y estado. | Sistema y usuario que registra |
| Enviar o devolver | Fecha de envío, antecedentes pendientes, responsable de completar, motivo, referencias a documentos y versión enviada. | Solicitante, Admisión o UGP según acción |
| Evaluar | Prioridad UGP, fundamento, servicio consultado y fecha de evaluación. | UGP |
| Resolver | Aceptación, solicitud de antecedentes, reorientación o rechazo, motivo, profesional, fecha y destino. Conservar las decisiones previas. | Servicio receptor |
| Esperar | Fecha de entrada en espera, motivo, necesidad de cama, restricciones, responsable y próxima revisión. | UGP y servicio |
| Programar o reservar | Fecha solicitada, programada y confirmada por separado. Para reserva, identificador, paciente, folio, cama, servicio, vigencia, estado y motivo de cambio o liberación. | UGP coordina con el servicio |
| Admitir y recibir | Antecedentes verificados, llegada, entrega y recepción, responsables, visita, encuentro de ingreso, cama efectiva y hora de ocupación. | Admisión, servicio y ADT |
| Conciliar o cerrar | Resultado de operación, vínculo al episodio, motivo de cancelación o corrección, autor y fecha. Conservar la secuencia de cambios. | Perfil autorizado y sistema |

## 5. Qué pedir en cada momento

- **Guardar borrador** con identidad vinculada, autor y folio. Acordar aparte el manejo de personas todavía sin identificar. Evitar crear una segunda ficha para completar la solicitud.
- **Enviar el caso médico programado** con origen, tipo, fecha, servicio solicitado, diagnóstico o hipótesis, motivo, plazo indicado y profesional responsable con respaldo. Validar este mínimo en el piloto. Si falta información, mostrar exactamente qué falta y conservar el folio.
- **Aceptar y programar** con decisión del servicio, responsable y fecha. Para quedar en espera basta registrar el motivo y el siguiente paso tras la evaluación. Reservar requiere identificar la cama y la vigencia.
- **Confirmar ingreso** con recepción verificada y comprobación posterior de visita, encuentro y cama. Si ya existe admisión, revisar a qué episodio pertenece antes de escribir.
- **Corregir o cancelar** registrando causa, antes y después, responsable y fecha. Si ya hubo ingreso, coordinar la corrección con el circuito de ADT y conservar su historia.

## 6. Variantes de entrada

| Vía del levantamiento | Qué debe verificar el operador |
| --- | --- |
| CDT programado, médico o quirúrgico | Recuperar ficha y orden. Si ya tiene cama para hoy, comprobar paciente, vigencia, aceptación y ocupación antes de continuar a admisión y recepción. Sin cama, mantener la coordinación abierta. |
| Hallazgo agudo en consulta CDT | Mantener la referencia a la atención de origen. Definir con UGP y el servicio qué pasos pueden completarse después. |
| Urgencia infantil o Maternidad | Buscar el registro y la atención que ya existen. Verificar la documentación y coordinar recepción evitando duplicar el ingreso. |
| Red pública, MacroRed o SSMC | Recuperar derivación y coordinación previa con UGP. Verificar identidad y aceptación. Admisión incorpora al paciente si no existe en el HIS. |
| Red privada | Identificar establecimiento y folio externo, validar coordinación con UGP, verificar ficha y conservar respaldo. |

El piloto programado no define bloqueos para urgencias. Antes de extenderlo, acordar excepciones, datos diferibles, perfiles y momentos de regularización por vía (HOS-R04).

## 7. Cierre del diccionario

Para cada campo, registrar en la revisión acordada el nombre funcional, definición, tipo, catálogo y versión, fuente de verdad, obligatoriedad por vía y etapa, quién lo edita y quién lo ve. Agregar el identificador de concepto o atributo sólo después de comprobarlo en el entorno. Si el dato ya existe, documentar cómo se recupera y qué hacer ante diferencias. Mantener los formularios originales y los ejemplos identificables bajo acceso institucional.
