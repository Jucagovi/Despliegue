# Plan de Desarrollo por Fases para Antigravity CLI

Este documento divide la implementación en **4 fases incrementales** adaptadas al stack **Electron + Vite + React + Tailwind CSS**. Puedes ejecutar cada fase como una instrucción directa en **Antigravity CLI** referenciando `01-stack-tecnologico.md` y `02-especificacion-funcional.md`.

---

## Fase 1: Inicialización del Proyecto Electron + Vite + React + Tailwind

**Objetivo:** Crear la estructura base del proyecto con compilación integrada, ventana principal segura, puente IPC (`preload`) y diálogo nativo de selección de archivos.

### Instrucción sugerida para Antigravity CLI:

> "Basándote en `01-stack-tecnologico.md`, inicializa un proyecto con `electron`, `electron-vite` (o `vite`), `react`, `react-dom`, `tailwindcss`, `lucide-react` y `ssh2`. Configura `src/main/index.js` para abrir una ventana de 1280x850 con `contextIsolation: true`, implementa `src/preload/index.js` exponiendo `window.examAPI` con un canal `selectZipFile` (usando `dialog.showOpenDialog` filtrado a `.zip`), y crea una pantalla inicial en React (`src/renderer/src/App.jsx`) con Tailwind CSS activo para verificar que la interfaz renderiza correctamente."

**Criterio de aceptación:** Al ejecutar `npm run dev`, se abre la ventana de Electron cargando la app React con estilos Tailwind y el selector nativo de archivos `.zip` funciona.

---

## Fase 2: Motor SSH, SFTP y Parser de IPs (Backend Node.js)

**Objetivo:** Implementar la lógica pura de red y ejecución remota en `src/main/ssh/` independiente de React.

### Instrucción sugerida para Antigravity CLI:

> "Implementa los módulos de backend en `src/main/ssh/` siguiendo las especificaciones de `02-especificacion-funcional.md`:

> 1. `ipRangeParser.js`: Función que reciba strings como `'172.30.136.209-244'` o `'172.30.136.210, 172.30.136.215'` y devuelva un array limpio de IPs válidas.
> 2. `sftpUploader.js`: Función que reciba una conexión `ssh2` activa y suba el archivo `.zip` local a `/tmp/examen_deploy.zip` reportando porcentaje de progreso.
> 3. `examRunner.js`: Orquestador que conecte por SSH a una IP con timeout configurable, ejecute el flujo de despliegue (SFTP + comandos con `sudo -S` inyectando la contraseña por `stdin` y manejando `pkill -u` antes de `userdel -r` en el modo limpieza) y emita eventos de estado (`CONECTANDO`, `SUBIENDO_ZIP`, `CONFIGURANDO`, `COMPLETADO`, `ERROR`) y logs (`stdout`/`stderr`) mediante callbacks. Conecta este orquestador mediante IPC en `src/main/index.js`."

**Criterio de aceptación:** El backend ejecuta conexiones paralelas con concurrencia controlada y maneja errores de red (equipos apagados o credenciales inválidas) sin bloquear el proceso principal.

---

## Fase 3: Interfaz React del Panel de Aula y Suscripción IPC

**Objetivo:** Construir los componentes React (`ConfigPanel`, `ClassroomGrid`, `ComputerCard`, `LogModal`) y conectarlos en tiempo real con los eventos IPC.

### Instrucción sugerida para Antigravity CLI:

> "Desarrolla los componentes React en `src/renderer/src/components/` según `02-especificacion-funcional.md`:

> - `ConfigPanel.jsx`: Formulario con los parámetros de red/SSH, datos del examen (`UT04`, contraseña, carpeta destino), selector de `.zip` y botones de 'Desplegar Examen' y 'Limpiar Aula' (con modal de confirmación).
> - `ClassroomGrid.jsx` y `ComputerCard.jsx`: Vista previa automática de las tarjetas según el rango de IPs introducido, barra de contadores superiores (Total, Activos, Completados, Errores) y cambio visual de estado en tiempo real mediante suscripción a los eventos IPC de `window.examAPI`.
> - `LogModal.jsx`: Modal interactivo que se abre al hacer clic en una `ComputerCard` mostrando en vivo su salida `stdout` y `stderr`."

**Criterio de aceptación:** Al introducir un rango de IPs se dibujan las tarjetas al instante; al iniciar el despliegue, cada tarjeta actualiza su estado, barra de progreso y consola individual de forma reactiva.

---

## Fase 4: Persistencia, Reintento de Fallidos y Empaquetado Linux

**Objetivo:** Añadir mejoras de productividad para el uso diario en clase y generar el binario instalable.

### Instrucción sugerida para Antigravity CLI:

> "En `App.jsx`, añade persistencia mediante `localStorage` para recordar el último rango de IPs, el usuario SSH y el nombre de la carpeta del proyecto (excluyendo siempre las contraseñas). Además, implementa un sistema de guardado en ficheros para que se puedan almacenar la configuración diferenetes sesiones (sólo la consiguración y nunca los ficheros de proyectos) de despliegue (por ejemplo una para la UT01, otro para la UT02...) y que permita cargarlas para ver la contraseña y usuario creados (imprescindible). Añade un botón 'Reintentar fallidos' en `ClassroomGrid.jsx` que relance la última operación únicamente sobre las IPs en estado `ERROR`. Finalmente, configura `electron-builder` en `package.json` para generar un `.AppImage` y un paquete `.deb` para Linux."

**Criterio de aceptación:** La aplicación conserva la configuración habitual del aula entre reinicios, permite reintentar puestos concretos con un clic y compila correctamente el instalador para Linux.
