# Primer día en Hospitalizados · Desde un equipo nuevo

[Guía funcional](README.md) · [Repositorios, servicios y accesos](referencias-remotas.md) · [Primera tarea HOS-D01](piloto.md)

Al terminar podrás ejecutar pruebas de Camas, observar un ingreso simulado, abrir el HIS integrado si tienes acceso y localizar dónde harías tu primer cambio. Los comandos están preparados para **Windows 10/11 y PowerShell**. Ejecuta cada bloque en orden. Si falla un comando, detente en ese paso y consulta el diagnóstico del final.

**Cómo se organiza el sistema**. Next.js muestra la interfaz de Bahmni. OpenMRS guarda la información clínica. En el código, **ADT** agrupa admisión, traslado y alta, mientras que **IPD** identifica la atención de hospitalizados. **UGP** es la Unidad de Gestión del Paciente y **MPI** es el índice maestro de pacientes. El primer trabajo propuesto consiste en seguir la solicitud desde que se emite hasta que el servicio recibe al paciente.

| Situación | Recorrido | Cómo saber que terminaste |
| --- | --- | --- |
| Tengo GitHub y acceso a internet, aún sin red hospitalaria | 1 → 2 → 3 → 6 | Las pruebas locales pasan y puedo explicar cómo se asigna una cama. |
| Quiero usar Inicio, Clínico y Camas desde mi equipo | 1 → 2 → 3 → 4 → 5 → 6 | El proxy local pasa `verify` y el usuario autorizado puede abrir Camas. |
| Ya tengo el entorno integrado instalado | 5 → 6 | Confirmé qué carpeta está montada y en qué rama estoy trabajando. |

> **Antes de guardar cualquier dato.** El navegador en `https://localhost` usa el OpenMRS compartido de desarrollo **10.68.174.225**. Un ingreso, traslado o alta desde esa ventana puede afectar a otros equipos. El recorrido de bienvenida integrado es de lectura. Para practicar escrituras usa las pruebas simuladas del paso 3.

## 1. Preparar herramientas y carpeta

Instala [Git para Windows](https://git-scm.com/download/win) y [Node.js](https://nodejs.org/en/download) de la serie **24.x** con npm. Usa PowerShell 7 o Windows PowerShell 5.1. Para el paso 4 instala también [Docker Desktop para Windows](https://docs.docker.com/desktop/setup/install/windows-install/) con motor de contenedores Linux y Compose. Si el equipo está administrado, solicita a soporte la instalación y permisos de virtualización.

Abre una PowerShell nueva. Las variantes `npm.cmd` y `npx.cmd` usan los ejecutables de Windows aun cuando la política local impide cargar los lanzadores de npm en PowerShell.

```powershell
$PSVersionTable.PSVersion
git --version
node --version
npm.cmd --version
git ls-remote --exit-code --heads https://github.com/HCSBA-bahmni/bahmni-nextjs-hcsba.git refs/heads/main
```

Espera una versión `v24.x` de Node y una línea con un identificador Git seguido de `refs/heads/main`. Sólo se necesita lectura para comenzar. Revisa los [accesos por actividad](referencias-remotas.md) si no tienes permiso.

Elige una carpeta nueva, corta y fuera de carpetas sincronizadas. Los ejemplos usan `C:\HIS`. Puedes cambiar el valor de `$HIS` por una carpeta con permisos de escritura. Si abres otra consola, vuelve a definir la variable.

```powershell
$HIS = 'C:\HIS'
New-Item -ItemType Directory -Path $HIS -Force | Out-Null
Set-Location $HIS
Get-ChildItem -Name
```

Si ya hay repositorios en esa carpeta, comprueba sus ramas y cambios antes de reutilizarlos. No clones un repositorio dentro de otro. La carpeta raíz agrupa repositorios independientes.

## 2. Descargar el frontend y probar la base

Desde `$HIS`, clona sólo si falta el directorio de Next.js. Docker reutilizará esta carpeta.

```powershell
Set-Location $HIS
git clone --branch main https://github.com/HCSBA-bahmni/bahmni-nextjs-hcsba.git
Set-Location "$HIS\bahmni-nextjs-hcsba"
git remote get-url origin
git status -sb
git rev-parse --short HEAD
npm.cmd ci
npm.cmd run typecheck
npm.cmd test -- src/features/adt src/features/ipd src/services/bahmni/ipd.test.ts
```

En una copia nueva verás `main...origin/main`. `npm ci` instala según el archivo de bloqueo. El chequeo de tipos debe terminar sin errores y Vitest debe mostrar pruebas aprobadas. En la revisión de referencia pasaron **78 pruebas en 16 archivos**. El número puede crecer. Todavía no necesitas Docker, cuenta clínica, variables privadas ni una base de datos.

## 3. Observar un ingreso simulado en Chromium

Playwright levanta automáticamente el servidor compilado en el puerto 3000 y reemplaza las respuestas de OpenMRS por ejemplos del [archivo IPD](../../e2e/ipd.spec.ts). Usa una consola limpia. Si hay un servidor previo en el puerto, identifica a su responsable antes de continuar. Una variable `E2E_BASE_URL` definida cambia el destino de la prueba.

```powershell
Set-Location "$HIS\bahmni-nextjs-hcsba"
if (Test-Path Env:E2E_BASE_URL) { throw 'Abre una sesión sin E2E_BASE_URL para la prueba local.' }
if (Get-NetTCPConnection -State Listen -LocalPort 3000 -ErrorAction SilentlyContinue) { throw 'El puerto 3000 está ocupado.' }
npx.cmd playwright install chromium
npm.cmd run build
npm.cmd run e2e -- e2e/ipd.spec.ts --project=chromium --workers=1
```

En la referencia pasaron **11 escenarios**. Incluyen el mapa de camas, ingreso, conflicto de ocupación, traslado, alta y cuidados. El servidor se cierra al terminar. Para ver la asignación paso a paso en una ventana, ejecuta el siguiente caso en esa misma consola. Usa **Step over** en el inspector de Playwright para avanzar y **Resume** para terminar.

```powershell
npm.cmd run e2e -- e2e/ipd.spec.ts --project=chromium --grep "re-reads an AVAILABLE bed" --debug
```

Busca la lectura previa de disponibilidad, el encuentro de admisión y la confirmación de ocupación. Tras modificar el código, repite `npm.cmd run build` antes de repetir estos escenarios. La compilación puede cambiar automáticamente la ruta de tipos en `next-env.d.ts`. Revisa el diff y deja ese cambio generado fuera de tu entrega.

**Si aún no tienes acceso a la red hospitalaria, puedes ir al paso 6.** El servidor de pruebas y `npm run dev` por separado carecen del proxy, la configuración y la sesión clínica del entorno integrado.

## 4. Montar el HIS integrado por primera vez

### 4.1. Comprobar los requisitos

Conecta el equipo a la red institucional o al acceso remoto autorizado. Inicia Docker Desktop y espera hasta que el motor esté disponible.

```powershell
docker version --format '{{.Server.Os}}'
docker compose version
docker compose ls
docker ps -a --filter "name=^/ipd$"
Get-Command curl.exe, Import-Certificate
Test-NetConnection 10.68.174.225 -Port 443 -InformationLevel Quiet
Get-NetTCPConnection -State Listen -LocalPort 80,443 -ErrorAction SilentlyContinue |
    Select-Object LocalPort, OwningProcess
```

Debes ver `linux`, una versión de Compose, ambos comandos disponibles y `True` para el puerto remoto. En una instalación nueva los puertos locales 80 y 443 deben estar libres. Si ya aparece **bahmni-hcsba-dev**, revisa la columna de archivos de configuración y usa el paso 5 desde la carpeta correspondiente. Si existe un contenedor llamado `ipd`, identifica a qué proyecto pertenece antes de continuar. Otra carpeta en el mismo equipo comparte los nombres de Docker y los puertos. Para un segundo ensayo independiente puedes seguir los pasos 1 a 3 sin arrancar otra pila.

### 4.2. Clonar Docker como hermano de Next.js

```powershell
Set-Location $HIS
git clone --branch master https://github.com/HCSBA-bahmni/bahmni-docker-HCSBA.git
Set-Location "$HIS\bahmni-docker-HCSBA"
git status -sb
git rev-parse --short HEAD
Get-Command .\dev-environment.ps1
```

Revisa el [instalador](https://github.com/HCSBA-bahmni/bahmni-docker-HCSBA/blob/master/dev-environment.ps1) antes de ejecutarlo. Descarga repositorios faltantes junto a Docker y prepara un certificado para `localhost`. En Windows incorpora la autoridad certificadora local al almacén de confianza del **usuario actual**. Si tu organización restringe esta operación, coordínala con soporte.

> **Sólo para una instalación nueva.** `bootstrap` conserva los repositorios existentes, pero actualiza valores de `bahmni-standard/.env`, entre ellos las rutas, el destino, `MPI_ADMISSION_MODE=off` e `IPS_MEDIATOR_ENABLED=false`. En la revisión comprobada Git ya incluye ese archivo. No lo publiques ni lo copies de otro equipo. En una instalación personalizada evita repetir `bootstrap` como método de arranque.

```powershell
.\dev-environment.ps1 bootstrap
```

Espera las líneas `OK  Angular, PrimeFlex y PrimeIcons` y `Workspace preparado` con el backend `https://10.68.174.225/openmrs`. El instalador usa Yarn en un contenedor temporal `node:24-alpine` para la interfaz antigua. Comprueba los archivos antes de omitir la instalación y vuelve a comprobarlos al terminar. Next recibe un `.env.local` desde `.example-env` si faltaba. Las contraseñas y claves nunca se incluyen en `NEXT_PUBLIC_*`.

**Si habías intentado instalar con Node 10** y viste `TypeError: fs.cpSync is not a function`, el instalador antiguo pudo dejar la carpeta de componentes incompleta. Con los siete repositorios descargados, abre la carpeta de Docker y ejecuta el bloque de recuperación. Si la primera instalación terminó bien, pasa al punto 4.3.

```powershell
Set-Location "$HIS\bahmni-docker-HCSBA"
git status -sb
Select-String -Path .\dev-environment.ps1 -SimpleMatch '"legacy-deps"'
```

Si la búsqueda no devuelve resultados, necesitas el instalador actualizado. Sólo en la rama `master` sin cambios locales puedes actualizar con `git pull --ff-only origin master`. Si tienes cambios en `.env` o en el instalador, conserva tu copia y coordina la actualización con el responsable del entorno. Con la opción disponible, ejecuta lo siguiente.

```powershell
.\dev-environment.ps1 legacy-deps
```

Este comando revisa los recursos de la interfaz antigua sin repetir `bootstrap`, cambiar MPI, importar certificados ni reiniciar los servicios. Si detecta contenido local en `ui/app/components` en lugar del enlace esperado, se detiene antes de reemplazarlo. Conserva ese contenido y revísalo con el equipo. Continúa cuando veas `OK  Angular, PrimeFlex y PrimeIcons`.

### 4.3. Revisar la instalación antes de iniciar

```powershell
Set-Location "$HIS\bahmni-docker-HCSBA"
Get-ChildItem -Directory $HIS | Select-Object Name
Test-Path "$HIS\bahmni-nextjs-hcsba\.env.local"
$componentes = "$HIS\openmrs-module-bahmniapps-hcsba-2024\ui\node_modules\@bower_components"
foreach ($archivo in 'angular\angular.js','primeflex\primeflex.css','primeicons\primeicons.css') {
    $ruta = Join-Path $componentes $archivo
    if (-not (Test-Path -LiteralPath $ruta -PathType Leaf) -or (Get-Item -LiteralPath $ruta).Length -eq 0) {
        throw "Falta $archivo o está vacío. Revisa el paso 4.2."
    }
    Write-Output "OK $archivo"
}
Select-String -Path .\bahmni-standard\.env -Pattern '^(OPENMRS_HOST|OPENMRS_PORT|COMPOSE_PROFILES|MPI_ADMISSION_MODE|IPS_MEDIATOR_ENABLED)='
docker compose --project-name bahmni-hcsba-dev --env-file .\bahmni-standard\.env -f .\bahmni-standard\docker-compose.yml -f .\bahmni-standard\docker-compose.next-dev.yml config --quiet
```

Compara las siete carpetas con el [mapa de repositorios](referencias-remotas.md). Debes ver `True` para el archivo de Next y tres líneas `OK` para los componentes. El perfil base es `emr`, el destino es `10.68.174.225` por `443`, MPI está en `off` e IPS en `false`. Si aparecen otros valores, revisa la configuración antes de continuar. El último comando valida la composición base sin imprimir secretos y suele terminar sin salida.

### 4.4. Arrancar

```powershell
.\dev-environment.ps1 up
```

El primer arranque descarga imágenes, prepara la API biométrica, instala las dependencias de Next en un volumen Docker y ejecuta la verificación integrada. El `npm ci` del paso 2 sirve a las herramientas del equipo. El contenedor gestiona su propia instalación. No levantes otro servidor Next sobre esa misma carpeta.

## 5. Verificar, trabajar y detener

En cada sesión nueva recupera la ruta de trabajo. Si la pila está detenida, ejecuta `.\dev-environment.ps1 up` después de consultar el estado. Si ya está en ejecución basta verificarla.

```powershell
$HIS = 'C:\HIS'
Set-Location "$HIS\bahmni-docker-HCSBA"
.\dev-environment.ps1 status
```

```powershell
.\dev-environment.ps1 verify
```

Busca líneas `OK` de salud de Next, biometría, Camas, configuración, sesión OpenMRS y `WebSocket Fast Refresh`. La prueba de sesión puede responder HTTP 200 aunque el usuario todavía no haya iniciado sesión.

1. Abre [Inicio local](https://localhost/). La raíz redirige a Inicio y, si corresponde, al ingreso de usuario. Usa la cuenta de desarrollo asignada y selecciona la ubicación autorizada.
2. Abre **Clínico** y **Gestión de las camas**. Revisa las colas y el mapa sin seleccionar pacientes reales ni guardar cambios. La nueva tarjeta **Gestión de Hospitalizaciones** es una propuesta pendiente.
3. Abre las herramientas de desarrollo del navegador, pestaña **Red**, y vuelve a Inicio. Comprueba que `home/extension.json` se obtiene desde `localhost`. No compartas cookies, respuestas clínicas ni exportaciones de red sin anonimizar.
4. Para comprobar Fast Refresh, añade temporalmente «prueba local» al título de Aplicaciones en [Inicio](../../src/pages/home/index.tsx). Guarda y observa el cambio sin reiniciar. Deshaz sólo esa edición en el editor y confirma que el título vuelve al original.
5. Al terminar, cierra la sesión clínica. Si necesitas detener el proyecto local, ejecuta `.\dev-environment.ps1 down` desde Docker. Conserva sus volúmenes. Evita `down -v` y las limpiezas globales.

## 6. Hacer una primera contribución

La primera tarea sugerida es documentar **HOS-D01**. Sigue el caso de una solicitud aceptada sin cama hoy. Identifica qué información se puede recuperar mañana y qué dato necesita un contrato nuevo. Usa el [ejemplo de solicitud en espera](piloto.md), el [diccionario](solicitud.md) y el [mapa del código](referencias-remotas.md).

Para una copia nueva de Next basada en `main`, crea una rama propia. Si ya tienes trabajo en curso, conserva tu rama y revisa el estado antes de cambiar de base.

```powershell
Set-Location "$HIS\bahmni-nextjs-hcsba"
git status -sb
git fetch origin
git switch -c trabajo/hos-d01-espera origin/main
```

Abre la carpeta de Next en tu editor. Como ejercicio, prepara en `docs/hospitalizados/hos-d01-espera.md` una tabla con operación, archivo o contrato observado, datos disponibles, brecha y pregunta para UGP. Diferencia lo observado de lo que falta validar. Si agregas reglas, acompáñalas de pruebas. Repite las comprobaciones de los pasos 2 y 3 según el cambio.

| Operación | Fuente observada | Dato disponible | Brecha | Pregunta para UGP |
| --- | --- | --- | --- | --- |
| Reservar una cama | [updateBedStatus en el cliente IPD](../../src/services/bahmni/ipd.ts) | Identificador de cama en la ruta y estado en el cuerpo | Esta petición no guarda el folio, el paciente ni la vigencia. Falta comprobar dónde se vinculan. | ¿Quién puede confirmar la reserva y qué ocurre si vence antes de la llegada? |

Cuando el archivo esté listo y revisado, publica sólo tu rama si tienes permisos. Para contribuciones posteriores cambia el nombre de rama y archivo de ejemplo.

```powershell
git status --short
git add -- docs/hospitalizados/hos-d01-espera.md
git diff --cached --check
git diff --cached
git commit -m "docs(hospitalizados): caracterizar espera sin cama para HOS-D01"
git push -u origin trabajo/hos-d01-espera
```

Abre una solicitud de revisión hacia `main`. Indica el código HOS, resultado esperado, qué probaste, qué sigue pendiente y si usaste simulación o entorno integrado. Para cambios funcionales sigue la [pauta QA](../qa/pauta-qa.md). Subir una rama no despliega el HIS.

## Si algo falla

| Síntoma | Comprobación y acción |
| --- | --- |
| No se reconoce Git, Node, npm o Docker | Abre otra PowerShell tras instalar. Repite las comprobaciones de versiones. Si `node --version` no da 24.x, cambia de versión antes de repetir `npm.cmd ci`. |
| Git rechaza el acceso o la rama | Revisa el [nombre exacto y la rama](referencias-remotas.md). Ejecuta `git ls-remote --heads origin` dentro del repositorio. Gestiona permisos con el equipo. |
| PowerShell impide ejecutar el instalador | Consulta `Get-ExecutionPolicy -List`. Revisa con soporte la ejecución autorizada del script descargado. Conserva las políticas corporativas. |
| El script encuentra una carpeta existente sin Git | Comprueba la ruta y el contenido. Continúa en una raíz nueva si hay archivos ajenos. El instalador identifica repositorios por su carpeta `.git`. |
| El puerto 80, 443 o 3000 está ocupado | Identifica el proceso con `Get-Process -Id` seguido del número de `OwningProcess`. Revisa `docker compose ls` antes de detener nada. |
| Falla la descarga de una imagen o de Yarn | Distingue error de permisos, conectividad y espacio. Verifica red, proxy corporativo y acceso a los registros. Conserva el nombre de la imagen o dependencia fallida para soporte. |
| Yarn advierte sobre `gifsicle` opcional | Si Yarn termina correctamente y los tres recursos pasan el punto 4.3, continúa con el arranque. La compilación de imágenes de la interfaz antigua requiere una prueba aparte. |
| Aparece `fs.cpSync` o faltan estilos aunque exista `@bower_components` | Sigue la recuperación del punto 4.2 con `legacy-deps` y repite los tres controles de archivos del punto 4.3. |
| Next no llega a saludable | Desde Docker ejecuta `.\dev-environment.ps1 status` y `.\dev-environment.ps1 logs`. Usa Ctrl+C para salir del seguimiento. Busca el primer fallo de instalación, montaje o compilación. |
| Error de certificado o 502 al abrir OpenMRS | Comprueba la red y el destino .225. Identifica si falla el certificado de localhost o la confianza del proxy en el HIS. Consulta los [dos tramos TLS](referencias-remotas.md). Mantén la validación HTTPS. |
| Inicio funciona pero falta Camas | Comprueba sesión, ubicación, extensión `bahmni.ipd` y privilegio `app:adt`. Solicita el perfil apropiado. |
| El cambio no aparece al guardar | Confirma la carpeta montada por el proyecto activo, el resultado de `verify` y el WebSocket HTTP 101. El módulo Java y la imagen IPD antigua tienen ciclos de publicación separados. |
| Falla Playwright al buscar el servidor o navegador | Comprueba el puerto 3000, la ausencia de `E2E_BASE_URL`, la instalación de Chromium y que existe `.next/standalone/server.js` tras el build. |

Al pedir ayuda incluye el paso exacto, la rama y commit del repositorio afectado, la herramienta y versión, el primer error anonimizado y si se reproduce en local, en .225 o en ambos. Excluye archivos de entorno, claves, identificadores de pacientes y datos clínicos.
