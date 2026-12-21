---
titulo: "Problemas frecuentes"
producto: Monitor del equipo
version: "1.0"
destinatario: administradores y usuarios
ultima_revision: 2026-12-18
---

# Problemas frecuentes

Busca el mensaje que ves, o el síntoma, en el apartado que corresponda. Usa también el buscador de arriba: encuentra los mensajes escritos tal cual.

## Al instalar o arrancar {#entorno}

| Mensaje o síntoma | Causa | Solución |
|---|---|---|
| `ModuleNotFoundError: No module named 'flask'` (o `psutil`) | El entorno virtual no está activado, o no se instalaron las dependencias | `source .venv/bin/activate` y, si sigue, `pip install -r requirements.txt` |
| `cannot find module 'pymdownx.superfences'` o `Unrecognised theme name: 'material'` al hacer `mkdocs build` | Se está usando el MkDocs del sistema (por ejemplo, el de `sudo apt install mkdocs`), que no trae el tema ni las extensiones | Activa el entorno virtual. `which mkdocs` tiene que dar `…/.venv/bin/mkdocs`. Puedes quitar el del sistema con `sudo apt remove mkdocs` |
| `The virtual environment was not created successfully because ensurepip is not available` | Falta el módulo de entornos virtuales de la distribución | `sudo apt install python3-venv` (Ubuntu, Debian) y vuelve a crear el entorno |
| `externally-managed-environment` al hacer `pip install` | Se está instalando en el Python del sistema, que la distribución protege | Activa el entorno virtual. No uses `--break-system-packages` |
| `TypeError: unsupported operand type(s) for \|` al arrancar | Python anterior a 3.10 | Instala Python 3.10 o posterior y crea de nuevo el entorno con él |
| `Address already in use` / `Port 8765 is in use by another program` | La aplicación ya está abierta en otra terminal, u otro programa usa ese puerto | Usa la que ya está abierta, o arranca en otro puerto: `python -m monitor --puerto 8766` |

## En el navegador {#navegador}

| Mensaje o síntoma | Causa | Solución |
|---|---|---|
| «No se puede conectar» / «Unable to connect» | La aplicación no está en marcha, o se cerró la terminal | Arráncala con `python -m monitor` y deja la terminal abierta |
| **No hay respuesta del servidor. Comprueba que sigue abierto en la terminal.** | Se cerró la aplicación con la página abierta | Arráncala de nuevo y recarga la página |
| **La ayuda todavía no está generada** al pulsar F1 o un botón de ayuda | Falta la carpeta `site/` | `mkdocs build` con el entorno activado. No hace falta reiniciar la aplicación |
| **El servidor ha rechazado la orden. Recarga la página.** | La página es de una versión anterior, o la orden no salió de la interfaz | Recarga con ++ctrl+shift+r++ |
| **Ha fallado algo en el servidor. Mira el mensaje en la terminal.** | Un error inesperado | El detalle está en la terminal. Si se repite, [comprueba la base](administracion.md#comprobar) |
| La página se ve sin estilos o desordenada después de actualizar | El navegador guarda los ficheros antiguos | Recarga con ++ctrl+shift+r++ |

## Grabación y datos {#grabacion}

| Mensaje o síntoma | Causa | Solución |
|---|---|---|
| **Ya hay un recolector independiente grabando. Páralo en su terminal si quieres usar este.** | El [grabador independiente](administracion.md#grabar-sin-interfaz) ya está grabando | No hace falta hacer nada: los datos se guardan igual. Para grabar desde la interfaz, para el otro (++ctrl+c++ en su terminal o `systemctl --user stop monitor-grabador`) |
| `Ya hay un recolector grabando (¿el de la interfaz?). No se inicia otro.` al arrancar el grabador | La interfaz está grabando | Pulsa **Detener** en la cabecera de la interfaz y arranca el grabador de nuevo |
| Faltan datos de cuando la aplicación estaba cerrada | La grabación de la interfaz se para al cerrarla | Deja el [grabador como servicio](administracion.md#servicio) |
| La GPU aparece como «–» | No hay GPU NVIDIA, o no tiene su controlador | Es normal sin NVIDIA. Con NVIDIA, comprueba que `nvidia-smi` funciona |
| La GPU tarda en reflejar que empieza a trabajar | Para no despertar una GPU dormida, se lee menos cuando no trabaja | Es normal: hasta 30 s. Ver [GPU y temperaturas](configuracion.md#gpu) |
| La temperatura aparece como «–» | El sistema no expone el sensor (Windows, macOS, algunas máquinas virtuales) | En Linux, comprueba que `sensors` (paquete `lm-sensors`) muestra la CPU |
| En modo demo, lo que hice ha desaparecido | La base de la demostración se rehace en cada arranque | Es lo previsto. Usa el modo normal para conservar datos |
| La base ocupa mucho | Grabación continua, escaneos acumulados o retención aumentada | Normal hasta unos 300 MB. Ver [Controlar el espacio en disco](administracion.md#espacio) |
| `Error: Se está grabando. Detén la grabación y cierra la aplicación antes.` en `monitor.admin` | `compactar` y `restaurar` no se hacen mientras se graba | Detén la grabación, cierra la aplicación (y el servicio, si lo hay) y repite |
| `database is locked` | Otro programa tiene la base ocupada demasiado tiempo (por ejemplo, un visor de SQLite con cambios sin guardar) | Cierra ese programa |

## Informes {#informes}

| Mensaje o síntoma | Causa | Solución |
|---|---|---|
| **No hay datos en ese intervalo** | No se grabó nada en esas fechas | Pulsa **Usar el intervalo con datos**, o graba primero |
| **El informe pasaría de 1000 líneas. Elige líneas más largas o un intervalo más corto.** | Intervalo largo con líneas muy cortas | Elige en **Una línea cada** un valor mayor (por ejemplo, 1 hora) |
| **Este navegador no muestra PDF dentro de la página.** | El navegador no tiene visor de PDF integrado | Elige PDF y pulsa **Exportar** para abrirlo con otro programa |
| **El navegador ha bloqueado la ventana de impresión.** | El bloqueador de ventanas emergentes | Permite ventanas emergentes para `127.0.0.1` o exporta el PDF y imprímelo desde tu visor |
| Las horas del informe no coinciden con las del reloj | La zona horaria configurada no es la tuya | Cambia `NOMBRE_ZONA` en [`config.py`](configuracion.md#config-pantallas) |

## Almacenamiento {#almacenamiento}

| Mensaje o síntoma | Causa | Solución |
|---|---|---|
| **Escanear** desactivado | Modo demostración, que no mide carpetas reales | Arranca sin `--demo` |
| **Esa carpeta no existe. Escribe la ruta completa, por ejemplo /home/usuario.** | Ruta mal escrita, o la carpeta se ha borrado | Escribe la ruta completa o elígela en el árbol |
| **Esa carpeta la crea el sistema y no ocupa disco. Elige otra.** | Se pidió `/proc`, `/sys` o similar | Elige una carpeta normal |
| **No tienes permiso para leer esa carpeta.** | El usuario que arrancó la aplicación no puede leerla | Elige otra. No arranques la aplicación con `sudo` (ver [Usuarios y permisos](administracion.md#usuarios)) |
| **Ya hay un escaneo en marcha. Espera a que termine o cancélalo.** | Solo se hace un escaneo a la vez | Espera o pulsa **Cancelar escaneo** |
| El resultado dice que hay carpetas «sin permiso» | Subcarpetas que tu usuario no puede leer | Lo que hay dentro no se cuenta. Es normal en carpetas de otros usuarios o del sistema |
| Quiero borrar escaneos antiguos | La aplicación no tiene botón para ello | `python -m monitor.admin borrar-escaneo N` (ver [Borrar escaneos antiguos](administracion.md#borrar-escaneos)) |

## Si nada de esto lo resuelve {#mas-ayuda}

1. Mira los mensajes de la terminal donde arrancaste la aplicación.
2. [Comprueba la base](administracion.md#comprobar): `python -m monitor.admin comprobar`.
3. Prueba con `python -m monitor --demo`. Si la demostración funciona, el problema está en tus datos: [restaura una copia](administracion.md#restaurar).
