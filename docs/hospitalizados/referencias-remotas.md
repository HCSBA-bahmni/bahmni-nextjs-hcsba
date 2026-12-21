# Hospitalizados · Repositorios, servicios y accesos

[Instalación paso a paso](primer-dia.md) · [Guía funcional](README.md) · [Piloto](piloto.md)

En esta guía **local** significa el código y los contenedores de tu equipo. **Origen Git** es el repositorio del que descargaste el código. **HIS remoto** es la versión de desarrollo publicada en `10.68.174.225`. Estos tres puntos pueden tener revisiones distintas.

## Qué acceso pedir y a quién

| Trabajo | Acceso necesario | Referente sugerido |
| --- | --- | --- |
| Leer la guía y ejecutar pruebas simuladas | Lectura de GitHub, descarga de paquetes npm y navegadores Playwright. | Equipo de desarrollo |
| Montar el entorno integrado | Acceso a los siete repositorios, registros de imágenes y paquetes, Docker Desktop, confianza local autorizada y red institucional hacia .225 por HTTPS. | Soporte de puesto de trabajo y redes |
| Entrar al HIS y ver Camas | Usuario individual de desarrollo, método de autenticación habilitado, ubicación y perfil con acceso a Camas. Verificar `app:adt`. | Administración funcional de OpenMRS |
| Ensayar operaciones de ingreso | Servicio y casos sintéticos acordados, permisos por acción y, cuando corresponda, proveedor asociado. Revisar `Assign Beds` con el administrador. | Referentes de Camas, Admisión, UGP y QA |
| Subir una contribución | Permiso para publicar una rama y solicitar revisión en el repositorio que cambia. | Mantenedor del repositorio |
| Consultar el levantamiento original | Copia institucional autorizada de P1.0 y subprocesos. Los anexos incluyen datos identificables. | Análisis funcional |
| Probar integración externa | Entorno, canal, caso de prueba y acceso específico de desarrollo. | Interoperabilidad y responsable del sistema |

Para empezar con HOS-D01 basta el primer nivel. Si necesitas revisar lo publicado, solicita también acceso de lectura por la red del hospital. Mantén credenciales y claves en los canales privados del equipo. El trabajo de frontend no requiere acceso SSH, base de datos ni cuentas de administrador.

## Las siete carpetas del entorno

El [script de instalación de Docker](https://github.com/HCSBA-bahmni/bahmni-docker-HCSBA/blob/master/dev-environment.ps1) define los seis repositorios hermanos que comprueba al ejecutar `bootstrap`. Una carpeta existente con `.git` se conserva, incluso si está en una rama diferente. Verifica la rama antes de interpretar un resultado.

| Repositorio y enlace al código | Rama de referencia | Revisión consultada | Para qué abrirlo |
| --- | --- | --- | --- |
| [bahmni-nextjs-hcsba](https://github.com/HCSBA-bahmni/bahmni-nextjs-hcsba/tree/main) | `main` | `db187c3` | Frontend del ensayo, pruebas y esta guía. Aquí empieza la nueva aplicación. |
| [bahmni-docker-HCSBA](https://github.com/HCSBA-bahmni/bahmni-docker-HCSBA/tree/master) | `master` | [`4d46981`](https://github.com/HCSBA-bahmni/bahmni-docker-HCSBA/commit/4d46981079f7845b881564f065b8c53fbd66cea8) | Instalador con Node 24 y `legacy-deps`, proxy TLS, Compose y verificación de servicios. |
| [standard-config-HCSBA](https://github.com/HCSBA-bahmni/standard-config-HCSBA/tree/master/openmrs/apps) | `master` | `05b0137` | Menú, extensiones, formularios, traducciones y configuración por módulo. |
| [openmrs-module-bahmniapps-hcsba-2024](https://github.com/HCSBA-bahmni/openmrs-module-bahmniapps-hcsba-2024/tree/master/ui/app/adt/controllers) | `master` | `ee8770c` | Comportamiento anterior de ingreso, traslado, alta, salas y camas. |
| [openmrs-module-ipd-frontend-hcsba-2024](https://github.com/HCSBA-bahmni/openmrs-module-ipd-frontend-hcsba-2024/tree/main/src) | `main` | `dc6fa69` | Referencia del tablero IPD y cuidados. Compose usa la imagen IPD y editar esta copia no la reconstruye automáticamente. |
| [openmrs-module-ipd](https://github.com/HCSBA-bahmni/openmrs-module-ipd/tree/hcsba/1.1.1-fix-ward-patients) | `hcsba/1.1.1-fix-ward-patients` | `93fadf1` | Contratos Java en `api` y `omod`. El entorno de frontend no publica módulos en OpenMRS. |
| [api_reconocimiento_facial](https://github.com/HCSBA-bahmni/api_reconocimiento_facial/tree/main) | `main` | `8869288` | Servicio biométrico que requiere el arranque integrado. Para el primer recorrido verificar únicamente su salud. |

Estas revisiones identifican el material consultado. Trabaja sobre la rama vigente para nuevos cambios. Las ramas `codex/respaldo-pre-hospitalizados` preservan trabajo previo sobre bases anteriores. No son la base de instalación del piloto. Los módulos EIS, OAuth2 y los mediadores MPI se revisan aparte cuando la tarea incluye esos contratos.

### Comprobar la copia y el remoto sin mezclar cambios

Ejecuta en PowerShell tras definir `$HIS` como en el [paso 1](primer-dia.md). El bloque muestra rama y commit de cada repositorio, sin imprimir direcciones con posibles credenciales.

```powershell
Get-ChildItem -Directory $HIS | ForEach-Object {
    if (Test-Path (Join-Path $_.FullName '.git')) {
        Write-Output $_.Name
        git -C $_.FullName status -sb --untracked-files=no | Select-Object -First 1
        git -C $_.FullName rev-parse --short HEAD
    }
}
Set-Location "$HIS\bahmni-nextjs-hcsba"
git fetch origin
git status -sb
git branch -r
git rev-list --left-right --count HEAD...origin/main
```

El primer número cuenta commits exclusivos de tu rama y el segundo los que sólo tiene `origin/main`. Si ves `0 0`, los commits coinciden. Revisa además `git status` para detectar archivos sin confirmar. Para comparar Docker o configuración cambia de carpeta y usa `origin/master`. El comando `fetch` actualiza referencias sin integrar automáticamente cambios en tu trabajo.

## Qué servicio responde a cada solicitud

| Recurso | Desde el equipo integrado | Referencia de desarrollo | Qué comprobar |
| --- | --- | --- | --- |
| Inicio | [localhost](https://localhost/) | [Inicio en .225](https://10.68.174.225/bahmni/home) | El sitio local ejecuta tu frontend. El remoto sirve la versión publicada. |
| Salud de Next | [Local](https://localhost/bahmni/api/health) | [Remoto](https://10.68.174.225/bahmni/api/health) | HTTP 200 y estado `ok`. La versión declarada por el paquete no identifica por sí sola el commit. |
| Camas | [Local](https://localhost/bahmni/bedmanagement) | [Remoto](https://10.68.174.225/bahmni/bedmanagement) | Carga de la página y, tras autenticar, acceso por ubicación y perfil. |
| OpenMRS | [Sesión a través del proxy](https://localhost/openmrs/ws/rest/v1/session) | [Sesión en .225](https://10.68.174.225/openmrs/ws/rest/v1/session) | Revisar sólo el estado de autenticación. Los dos orígenes pueden tener sesiones distintas sobre el mismo backend. |
| Biometría | [Salud local](https://localhost/biometric-api/health) | Servicio local del montaje | Comprobar HTTP 200. No hace falta enrolar a nadie. |

El proxy local atiende `/bahmni` y envía `/openmrs` al HIS de desarrollo. Mantén rutas del mismo origen en los componentes. Abrir la dirección remota sirve para comparar. Guardar desde localhost puede modificar el mismo registro compartido.

**Los dos tramos TLS** tienen autoridades distintas. El navegador confía en el certificado de localhost generado para el usuario. Apache verifica el servidor .225 mediante [la CA incluida en Docker](https://github.com/HCSBA-bahmni/bahmni-docker-HCSBA/blob/master/bahmni-standard/hcsba-integration-ca-cert.pem) en la revisión indicada. Si el navegador rechaza la IP directa, pide a soporte la cadena institucional aprobada. Una referencia antigua a .205 en documentación o archivos históricos no cambia el destino actual.

### Configuración que conviene comparar

En el repositorio de configuración, partir de `openmrs/apps/`. El navegador solicita la base en `/bahmni_config/openmrs/apps/` y puede aplicar personalizaciones desde `/implementation_config/openmrs/apps/`. Revisa la respuesta que recibe el navegador y la combinación en [config.ts](../../src/services/bahmni/config.ts).

| Archivo | Local | Remoto .225 | Qué controla |
| --- | --- | --- | --- |
| `home/extension.json` | [Ver local](https://localhost/bahmni_config/openmrs/apps/home/extension.json) | [Ver remoto](https://10.68.174.225/bahmni_config/openmrs/apps/home/extension.json) | Tarjetas, orden, rutas y privilegios. |
| `ipd/app.json` | [Ver local](https://localhost/bahmni_config/openmrs/apps/ipd/app.json) | [Ver remoto](https://10.68.174.225/bahmni_config/openmrs/apps/ipd/app.json) | Parámetros de IPD. |
| `ipd/extension.json` | [Ver local](https://localhost/bahmni_config/openmrs/apps/ipd/extension.json) | [Ver remoto](https://10.68.174.225/bahmni_config/openmrs/apps/ipd/extension.json) | Extensiones y listas del módulo. |
| `ipdDashboard/app.json` | [Ver local](https://localhost/bahmni_config/openmrs/apps/ipdDashboard/app.json) | [Ver remoto](https://10.68.174.225/bahmni_config/openmrs/apps/ipdDashboard/app.json) | Secciones del tablero de hospitalizados. |
| `clinical/visit.json` | [Ver local](https://localhost/bahmni_config/openmrs/apps/clinical/visit.json) | [Ver remoto](https://10.68.174.225/bahmni_config/openmrs/apps/clinical/visit.json) | Configuración de la visita clínica. |
| `clinical/extension.json` | [Ver local](https://localhost/bahmni_config/openmrs/apps/clinical/extension.json) | [Ver remoto](https://10.68.174.225/bahmni_config/openmrs/apps/clinical/extension.json) | Accesos y extensiones de Clínico. |

**Ejercicio de lectura**. Con el entorno integrado iniciado, ejecuta el bloque completo en PowerShell. Compara el archivo del equipo, el menú publicado en .225 y lo que sirve el proxy local. La consulta directa usa la CA pública del checkout Docker de referencia. No necesita cookies.

```powershell
Set-Location "$HIS\bahmni-nextjs-hcsba"
@'
const fs = require('node:fs')
const https = require('node:https')
const file = 'openmrs/apps/home/extension.json'
const ca = fs.readFileSync('../bahmni-docker-HCSBA/bahmni-standard/hcsba-integration-ca-cert.pem')
const config = JSON.parse(fs.readFileSync('../standard-config-HCSBA/' + file, 'utf8').replace(/^\uFEFF/, ''))
function show(source, data) {
  const card = data.bahmniIpd
  console.log(source, card?.id, card?.requiredPrivilege, card?.order, 'patientManagement:', !!data.patientManagement)
}
show('Archivo local', config)
https.get('https://10.68.174.225/bahmni_config/' + file, { ca, timeout: 10000 }, res => {
  if (res.statusCode !== 200) throw Error('HTTP ' + res.statusCode)
  let text = ''
  res.setEncoding('utf8')
  res.on('data', part => { text += part })
  res.on('end', () => show('Remoto .225', JSON.parse(text)))
}).on('timeout', function () { this.destroy(Error('Tiempo de espera agotado')) })
'@ | node
$inicioLocal = Invoke-RestMethod 'https://localhost/bahmni_config/openmrs/apps/home/extension.json'
$inicioLocal.bahmniIpd | Select-Object id, requiredPrivilege, order
```

En la revisión consultada, Camas aparece como `bahmni.ipd`, con privilegio `app:adt` y orden 7. El archivo de configuración `05b0137` y la respuesta de .225 diferían en `patientManagement` y `labLite`. En Clínico también diferían las entradas de Receta SNRE y facturación. Los otros cuatro JSON de la tabla coincidían al comparar su contenido. Repite la lectura antes de usar estas diferencias como diagnóstico. Conserva las personalizaciones de cada ambiente.

## Por dónde seguir el código

| Pregunta | Primera referencia | Comprobación siguiente |
| --- | --- | --- |
| ¿Cómo aparece una aplicación en Inicio? | [Página de Inicio](../../src/pages/home/index.tsx) | [Resolución de rutas e iconos](../../src/config-compat/legacyRoutes.ts), traducción y filtro de privilegios. |
| ¿Por qué una cama no se puede asignar? | [Reglas de ocupación](../../src/features/ipd/domain.ts) | [Pruebas del dominio](../../src/features/ipd/domain.test.ts) y [mapa de Camas](../../src/features/ipd/BedManagementWorkspace.tsx). |
| ¿Qué registra un ingreso o traslado? | [Construcción del encuentro](../../src/features/ipd/workflow.ts) | [Cliente IPD](../../src/services/bahmni/ipd.ts), [pruebas de navegador](../../e2e/ipd.spec.ts) y [documentación ADT](../migration/ipd-bedmanagement.md). |
| ¿Dónde continúa el episodio? | [Tablero IPD](../migration/ipd-dashboard.md) | [Diseño del piloto y estados pendientes](piloto.md). |

## Integraciones fuera del arranque base

Las nuevas integraciones pasan por **OpenHIM 10.68.174.206**. Los mediadores del circuito de Pabellón están en **10.68.174.227**. El sistema externo de Pabellón de desarrollo está en **10.68.174.40** con frontend 8103, cirugía 8101, protocolos 8104 y mantenedores 8106. Son referencias para coordinar contratos. El navegador de la aplicación no debe llamar directamente a estos hosts. Mantener OT nativo oculto y dejar fuera kits e insumos.

El perfil inicial desactiva el gateway de admisión MPI y el mediador IPS. Biometría local y gateway MPI son componentes distintos. Si la tarea requiere MPI, consultar [admisión MPI](../migration/mpi-admission.md) y coordinar la configuración con interoperabilidad. Mantener las claves fuera del frontend y de Git. No enviar pacientes de ensayo a servicios nacionales productivos.

## Alcance de la comprobación de esta guía

El 21 de diciembre de 2026 se repitió el montaje desde una carpeta vacía con los siete repositorios y cachés nuevas de npm y Playwright. Pasaron el chequeo de tipos, la compilación, 78 pruebas unitarias y 11 escenarios de IPD en Chromium con servicios simulados. La instalación de Angular, PrimeFlex y PrimeIcons terminó con Node 24 sin intervención manual. También se comprobó la recuperación de una instalación parcial y la segunda ejecución sin reinstalar.

El ensayo usó un nombre de proyecto, una red, volúmenes y puertos propios para proteger la instalación activa. Se generó una CA temporal de uso exclusivo del ensayo. Con MPI e IPS desactivados arrancaron diez servicios y pasaron las 14 comprobaciones de `verify`. Se verificó por HTTPS la entrega de los tres recursos y las seis configuraciones de la tabla. La recarga automática de Inicio se comprobó con sesión simulada.

El equipo ya tenía Docker y las herramientas de desarrollo. Quedan fuera de esta prueba la instalación de esas herramientas en Windows, la importación de la CA al almacén del usuario, el inicio con credenciales reales y las escrituras clínicas. El resultado corresponde al montaje local y no certifica una entrega en .225.
