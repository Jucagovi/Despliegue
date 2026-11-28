# Stack Tecnológico y Arquitectura del Sistema

## 1. Visión General

Aplicación de escritorio multiplataforma (orientada principalmente a Linux en el equipo del docente) desarrollada con **Electron**, **Vite** y **React**. Su objetivo es automatizar el despliegue y limpieza de entornos de examen en un aula de ordenadores Ubuntu/Debian mediante conexiones SSH y transferencias SFTP paralelas, sustituyendo el flujo manual basado en `python3 -m http.server`, `cssh` y scripts Bash remotos.

---

## 2. Stack Tecnológico

### Core, Build y Runtime

- **Node.js (v20 LTS o superior):** Entorno de ejecución principal. Gestiona la concurrencia de múltiples conexiones de red mediante su bucle de eventos asíncrono sin bloquear la interfaz.
- **Electron (v30+):** Framework para empaquetar la interfaz React como una aplicación de escritorio nativa con acceso directo al sistema de archivos local del profesor.
- **Vite (`electron-vite` o `vite` + `electron-builder`):** Bundler ultrarrápido encargado de compilar React, gestionar Hot Module Replacement (HMR) en desarrollo y empaquetar los procesos `main`, `preload` y `renderer`.

### Backend (Proceso Principal de Electron - `src/main/`)

- **`ssh2` (v1.15+):** Cliente SSH2 y SFTP puro en JavaScript. Permite abrir sesiones SSH simultáneas contra el rango de IPs del aula, transferir el archivo `.zip` directamente vía SFTP y ejecutar comandos privilegiados pasando la contraseña por entrada estándar (`sudo -S`).
- **Módulos nativos de Node.js:** `path`, `fs`, `os` para validación de rutas locales y gestión de logs.

### Comunicación entre Procesos (IPC)

- **`contextBridge` e `ipcMain` / `ipcRenderer`:** Arquitectura segura de Electron con `contextIsolation: true` y `nodeIntegration: false` para emitir progreso en tiempo real desde los workers SSH hacia el estado global de React.

### Frontend (Proceso de Renderizado - `src/renderer/`)

- **React (v18 / v19):** Construcción de la interfaz declarativa basada en componentes reutilizables y gestión reactiva del estado de los 36 equipos del aula en tiempo real.
- **Tailwind CSS (v3 / v4):** Framework de utilidades CSS para estilizar de forma rápida y limpia el panel de control, los formularios y los estados visuales de cada tarjeta.
- **Lucide React (`lucide-react`):** Librería ligera de iconos vectoriales para representar estados de red, terminales, archivos ZIP y acciones de control.

### Empaquetado y Distribución

- **`electron-builder`:** Para generar un ejecutable `.AppImage` o paquete `.deb` instalable en el ordenador del profesor (`172.30.136.254`).

---

## 3. Estructura de Directorios del Proyecto

```text
exam-deployer-electron/
├── package.json                  # Dependencias, scripts de Vite/Electron y configuración de build
├── electron.vite.config.js       # Configuración de compilación para main, preload y renderer (React)
├── tailwind.config.js            # Configuración de estilos Tailwind CSS
├── src/
│   ├── main/
│   │   ├── index.js              # Proceso principal: ventana Electron, diálogo de archivos e IPC
│   │   └── ssh/
│   │       ├── ipRangeParser.js  # Utilidad para expandir rangos (ej. 172.30.136.209-244)
│   │       ├── sftpUploader.js   # Lógica de subida SFTP del archivo .zip a /tmp
│   │       └── examRunner.js     # Orquestador de comandos remotos (--crear y --borrar)
│   ├── preload/
│   │   └── index.js              # Puente seguro de API entre main y React (window.examAPI)
│   └── renderer/
│       ├── index.html            # Punto de entrada HTML de Vite
│       └── src/
│           ├── main.jsx          # Montaje raíz de React
│           ├── App.jsx           # Contenedor principal y gestión de estado global del aula
│           ├── index.css         # Directivas base de Tailwind CSS
│           └── components/
│               ├── ConfigPanel.jsx   # Formulario de red, credenciales y selector de ZIP
│               ├── ClassroomGrid.jsx # Cuadrícula responsiva con resumen de estado global
│               ├── ComputerCard.jsx  # Tarjeta individual por IP con estado visual en vivo
│               └── LogModal.jsx      # Consola/drawer con salida stdout/stderr de una IP
└── docs/                         # Documentación de especificaciones (estos archivos)
```

---

## 4. Decisiones de Arquitectura Clave

1. **Sustitución de HTTP por SFTP:** Se elimina la necesidad de levantar un servidor HTTP temporal (`python3 -m http.server 8080`). El `.zip` se transmite cifrado dentro de la propia conexión SSH abierta con el usuario administrador (`mantenimiento`) hacia `/tmp/<nombre_zip>`.
2. **Ejecución sin script externo obligatorio:** En lugar de descargar un `examen.sh` desde el servidor, el backend envía los comandos shell directamente encapsulados en una ejecución `sudo -S bash -c "..."`, eliminando problemas de permisos de descarga o caché.
3. **Estado Reactivo Desacoplado:** El proceso `main` emite eventos atómicos (`ssh:progress`, `ssh:log`) con la IP como clave. React mantiene un diccionario `{ [ip]: { status, logs, progress } }` en memoria, actualizando únicamente las tarjetas afectadas sin recargas ni manipulaciones imperativas del DOM.
4. **Concurrencia controlada:** Uso de un pool de concurrencia configurable (10-15 conexiones simultáneas) para desplegar en 36 equipos a la vez sin saturar la interfaz de red del equipo docente.

---

## 5. Reglas de Desarrollo

Convenciones de Nomenclatura

- **Archivos y Carpetas:** utilizar minúsculas siempre (ej. `misdocumentos`).
- **Variables y Funciones:** utilizar `camelCase` (ej. `calcularNotaMedia`).
- **Componentes:** utilizar `PascalCase` (ej. `EstudianteComponente`) y crearlos siempre componentes funcionales con funciones flecha y el export en la última línea del archivo.
- **Extensiones de ficheros:** para componentes que contengan código JSX utilizar siempre `.jsx` y para ficheros de JavaScript `.js` (incluidos los hooks que sólo tengan código de JavaScript).
- **Constantes Globales:** utilizar `UPPER_SNAKE_CASE` (ej. `NOTA_MAXIMA`).
- **Idioma del Código:** todo el código (variables, funciones, comentarios) debe escribirse en **castellano**.

Reglas Específicas y Buenas Prácticas

- **Imports y nombres de los ficheros:** colocar siempre la extensión de los ficheros en su importación y en cualquier referencia a ellos (ya sean componentes, css, javascript o de cualquier otro tipo).
- **Manejo de Errores:** evitar los `try/catch` vacíos. Todo error debe registrarse en la consola (o logger) y devolver una respuesta HTTP estructurada al frontend (ej. `{ "error": "Mensaje", "status": 400 }`).
- **Comentarios:** comentar bloques complejos y la lógica de negocio en estilo impersonal (Ejemplo: "se descargan" en lugar de "descargo"). Las frases terminan con un punto, y después de dos puntos (:) no se escribe con mayúscula.

Componentización y Principio de Responsabilidad Única (SRP)

- **Prohibido crear componentes monolíticos:** ningún archivo debe gestionar múltiples áreas complejas de la interfaz. Si una vista tiene filtros, una tabla de datos y un modal de edición, el agente **DEBE** dividir el código en múltiples archivos (ej. `MantenimientoPagina.jsx` importará a `<FiltrosMantenimiento />`, `<TablaDatos />` y `<ModalEdicion />`).
- **Patrón Contenedor-Presentacional:** las páginas (`src/pages/`) actúan como "Orquestadores" o contenedores. Son los únicos que llaman a los Custom Hooks para obtener los datos. Estos orquestadores deben pasar los datos mediante `props` a componentes presentacionales "tontos" ubicados en `src/components/`, los cuales solo se encargarán de renderizar la UI de PrimeReact.
- **Granularidad:** si un componente supera razonablemente las 150-200 líneas de código, es un indicador estricto de que el agente debe extraer partes de su interfaz a subcomponentes independientes.
- **IMPORTANTE** Si durante la generación de código detectas que se debe crear un componente de estas características, informa al usuario con la posibilidad de generar ese componente y añadirlo a la carpeta `src/components/common`.
