#!/bin/bash

# Configuración del servicio web en el ordenador del profesor.
# python3 -m http.server 8080

# CSSH
# sudo cssh mantenimiento@172.30.136.{209..244}

#IP ordenador profesor (2025-2026)
# 172.30.136.254

# Eliminar usuarios creados (manualmente)
# userdel -r USER 

# Descargar el fichero sh desde el servidor
# wget http://172.30.136.254:8080/examen.sh

# Añadir permisos de ejecución al script.
# chmod +x examen.sh

# Ejecutar el script
# sudo ./examen.sh

# ==========================================
# CONFIGURACIÓN DE VARIABLES
# ==========================================
NUEVO_USUARIO="UT04"
CONTRASENA="FGFeoFeoXJ"

# Configuración de red y ficheros
IP_SERVIDOR="172.30.136.254:8080"           # La IP local del ordenador/servidor
NOMBRE_ZIP="UT04.zip"                       # Nombre del archivo a descargar
URL_ZIP="http://$IP_SERVIDOR/$NOMBRE_ZIP"

# Nombre de la carpeta que se extrae del ZIP
# (Necesario para que el script sepa dónde hacer 'cd' para el npm install)
CARPETA_PROYECTO="UT04"    

# ==========================================
# COMPROBACIÓN DE PRIVILEGIOS
# ==========================================
if [ "$EUID" -ne 0 ]; then
  echo "Error: este script debe ejecutarse con sudo."
  exit 1
fi

# ==========================================
# LÓGICA DE PARÁMETROS
# ==========================================
if [ "$1" == "--crear" ]; then
    echo "Preparando el examen..."

    # 1. Crear el usuario.
    echo "Creando el usuario '$NUEVO_USUARIO'..."
    if id "$NUEVO_USUARIO" &>/dev/null; then
        echo "El usuario '$NUEVO_USUARIO' ya existe. Omitiendo creación..."
    else
        useradd -m -s /bin/bash "$NUEVO_USUARIO"
        echo "$NUEVO_USUARIO:$CONTRASENA" | chpasswd
        echo "Usuario creado correctamente."
    fi

    DIR_ESCRITORIO="/home/$NUEVO_USUARIO/Escritorio"
    mkdir -p "$DIR_ESCRITORIO"

    # 2. Descargar el archivo ZIP desde la IP local.
    ARCHIVO_DESTINO="$DIR_ESCRITORIO/$NOMBRE_ZIP"
    echo "Descargando $NOMBRE_ZIP desde $IP_SERVIDOR..."
    # Se usa wget con la IP local configurada arriba.
    wget -q --show-progress -O "$ARCHIVO_DESTINO" "$URL_ZIP"

    if [ $? -ne 0 ]; then
        echo "Error: Fallo al descargar el archivo. Comprueba la IP y que el servidor web esté activo."
        exit 1
    fi

    # 3. Extraer el archivo ZIP en el Escritorio.
    echo "Extrayendo el contenido en el Escritorio..."
    unzip -q "$ARCHIVO_DESTINO" -d "$DIR_ESCRITORIO/$CARPETA_PROYECTO"

    # 4. Borrar el archivo ZIP descargado.
    echo "Eliminando el archivo ZIP descargado..."
    rm "$ARCHIVO_DESTINO"

    # Ajustar permisos generales del Escritorio antes de instalar dependencias.
    chown -R "$NUEVO_USUARIO:$NUEVO_USUARIO" "$DIR_ESCRITORIO"

    # 5. Entrar en la carpeta e instalar dependencias (npm install).
    RUTA_PROYECTO="$DIR_ESCRITORIO/$CARPETA_PROYECTO"
    if [ -d "$RUTA_PROYECTO" ]; then
        echo "Instalando dependencias del proyecto (npm install)..."
        # Se ejecuta npm install haciéndose pasar por el alumno para evitar problemas de permisos.
        sudo -u "$NUEVO_USUARIO" bash -c "cd '$RUTA_PROYECTO' && npm install"
        echo "Dependencias instaladas."
    else
        echo "Advertencia: No se encontró la carpeta '$RUTA_PROYECTO'."
        echo "Asegúrate de que el ZIP al extraerse crea una carpeta llamada exactamente como la variable CARPETA_PROYECTO."
    fi

    echo "¡Entorno listo! El discente ya puede empezar el examen."

elif [ "$1" == "--borrar" ]; then
    echo "INICIANDO MODO LIMPIEZA..."

    # Comprobar si el usuario existe antes de intentar borrarlo.
    if id "$NUEVO_USUARIO" &>/dev/null; then
        echo "Eliminando al usuario '$NUEVO_USUARIO' y todos sus archivos personales..."
        # El parámetro -r de userdel borra el usuario y todo su directorio /home
        userdel -r "$NUEVO_USUARIO"
        echo "Usuario, Escritorio y archivos de examen eliminados sin dejar rastro."
    else
        echo "El usuario '$NUEVO_USUARIO' no existe. No hay nada que borrar."
    fi

else
    # Si no se pasa parámetro o es incorrecto, mostrar la ayuda.
    echo "Error: Parámetro no válido o ausente."
    echo ""
    echo "Opciones de uso:"
    echo "  sudo $0 --crear   -> Descarga, crea el usuario y prepara el proyecto (npm install)."
    echo "  sudo $0 --borrar  -> Elimina al usuario y borra todos sus archivos (userdel -r)."
fi