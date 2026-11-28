# Especificación Funcional y Requisitos de la Aplicación

## 1. Contexto Operativo

- **Equipo del profesor:** Ejecuta la aplicación de escritorio Electron + React.
- **Equipos de alumnos:** Rango de IPs en red local (por defecto `172.30.136.209` a `172.30.136.244`, editable).
- **Credenciales administrativas remotas:** Usuario SSH con permisos `sudo` (por defecto `mantenimiento`) y contraseña introducida por el docente en la interfaz (nunca almacenada en disco).

---

## 2. Arquitectura de Componentes React (UI)

La ventana principal (`App.jsx`) se organizará en un layout de dos columnas: **Panel de Configuración (`<ConfigPanel />`)** a la izquierda y **Monitor de Aula en Tiempo Real (`<ClassroomGrid />`)** a la derecha.

### A. `<ConfigPanel />` (Formulario de Control)

1. **Configuración de Red y SSH:**
   - **Rango de IPs:** Input controlado que soporte rangos (`172.30.136.209-244`), listas separadas por comas o IPs sueltas. Al escribir, actualiza dinámicamente la vista previa de tarjetas en `<ClassroomGrid />`.
   - **Usuario SSH (`sudo`):** Input de texto (valor por defecto: `mantenimiento`).
   - **Contraseña SSH / `sudo`:** Input de tipo `password` con botón de icono (Lucide `Eye`/`EyeOff`) para mostrar/ocultar.
   - **Timeout de conexión:** Input numérico (por defecto `5000 ms`) para descartar rápidamente equipos apagados.

2. **Configuración del Examen:**
   - **Usuario alumno a crear/borrar:** Input de texto (ej. `UT04`).
   - **Contraseña del alumno:** Input de texto (ej. `FGFeoFeoXJ`).
   - **Archivo ZIP del examen:** Botón que invoca `window.examAPI.selectZipFile()` (conectado a `dialog.showOpenDialog` en `main`) y muestra el nombre/ruta del `.zip` seleccionado.
   - **Carpeta destino del proyecto:** Input de texto (ej. `UT04`). _Nota: El sistema debe manejar automáticamente la extracción en `/home/<USUARIO>/Escritorio/<CARPETA_PROYECTO>`._

3. **Botones de Acción:**
   - **Desplegar Examen (Primario - Verde/Azul):** Deshabilitado mientras haya un proceso en curso o falten campos obligatorios. Inicia el despliegue paralelo.
   - **Limpiar Aula (Destructivo - Rojo):** Abre un diálogo de confirmación antes de lanzar la eliminación de usuarios en los equipos.
   - **Detener / Cancelar:** Aborta las conexiones SSH pendientes.

### B. `<ClassroomGrid />` y `<ComputerCard />` (Monitor del Aula)

- **Barra superior de resumen:** Contadores reactivos con el total de equipos detectados, en progreso, completados con éxito y con error.
- **Cuadrícula responsiva (`grid-cols-4` / `grid-cols-6`):** Renderiza un componente `<ComputerCard />` por cada IP del rango.
- **Estados visuales de cada `<ComputerCard />` (estilizados con Tailwind CSS):**
  - `PENDIENTE` (Gris neutro): En espera de iniciar.
  - `CONECTANDO` (Azul con animación `animate-pulse`): Estableciendo sesión SSH.
  - `SUBIENDO_ZIP` (Cian con barra de progreso): Transfiriendo el `.zip` vía SFTP.
  - `CONFIGURANDO` (Ámbar): Creando usuario, descomprimiendo y ejecutando `npm install`.
  - `COMPLETADO` (Verde esmeralda): Todo el proceso finalizó con código de salida `0`.
  - `ERROR` (Rojo): Fallo de conexión (`ECONNREFUSED`/`ETIMEDOUT`), error de autenticación o fallo en algún comando.

### C. `<LogModal />` (Consola de Depuración por Puesto)

- Al hacer clic sobre cualquier `<ComputerCard />`, se abre un modal o panel lateral con el historial en tiempo real de `stdout` y `stderr` acumulado para esa IP específica, permitiendo diagnosticar errores de `npm install` o red sin salir de la aplicación.

---

## 3. Flujo de Comandos Remotos (Equivalencia con `examen.sh`)

### Flujo 1: Despliegue (`--crear`)

Para cada IP activa en paralelo:

1. **Conexión SSH:** Conectar como `mantenimiento` usando la contraseña proporcionada.
2. **Transferencia SFTP:** Subir el archivo `.zip` local a `/tmp/examen_deploy.zip`.
3. **Ejecución Privilegiada (`sudo -S`):** Ejecutar secuencia controlada en Bash remoto:
   - Verificar/crear usuario: `id -u "$USER" &>/dev/null || useradd -m -s /bin/bash "$USER"`
   - Establecer contraseña: `echo "$USER:$PASS" | chpasswd`
   - Preparar escritorio: `mkdir -p "/home/$USER/Escritorio/$CARPETA"`
   - Extraer ZIP: `unzip -oq /tmp/examen_deploy.zip -d "/home/$USER/Escritorio/$CARPETA"`
   - Limpiar temporal: `rm -f /tmp/examen_deploy.zip`
   - Ajustar permisos: `chown -R "$USER:$USER" "/home/$USER/Escritorio"`
   - Instalar dependencias (si existe `package.json`):
     `sudo -u "$USER" bash -c "cd '/home/$USER/Escritorio/$CARPETA' && [ -f package.json ] && npm install"`
4. **Cierre:** Cerrar sesión SSH y emitir estado `COMPLETADO` hacia React.

### Flujo 2: Limpieza (`--borrar`)

Para cada IP activa en paralelo:

1. **Conexión SSH:** Conectar como `mantenimiento`.
2. **Ejecución Privilegiada (`sudo -S`):**
   - Comprobar existencia y eliminar:
     `if id -u "$USER" &>/dev/null; then pkill -u "$USER" || true; sleep 1; userdel -r "$USER"; fi`
   - _(Nota: `pkill -u` asegura que si el alumno dejó una sesión gráfica o proceso abierto, `userdel -r` no falle por usuario ocupado)._
3. **Cierre:** Cerrar sesión SSH y emitir estado `COMPLETADO` hacia React.
