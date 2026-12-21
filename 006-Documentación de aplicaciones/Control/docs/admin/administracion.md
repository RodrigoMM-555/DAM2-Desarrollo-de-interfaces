---
titulo: "Administración"
producto: Monitor del equipo
version: "1.0"
destinatario: administradores
ultima_revision: 2026-12-18
---

# Administración

Las tareas de mantenimiento se hacen con un comando incluido en la aplicación, `python -m monitor.admin`, desde la carpeta del proyecto y con el entorno virtual activado. No hace falta instalar nada más: el programa `sqlite3` no es necesario.

| Orden | Qué hace | ¿Con la aplicación abierta? |
|---|---|---|
| `copia [FICHERO]` | Copia de seguridad, ya comprobada | Sí, incluso grabando |
| `comprobar` | Integridad de la base y cuántos datos hay | Sí |
| `escaneos` | Lista los escaneos de carpetas guardados | Sí |
| `borrar-escaneo N` | Borra el escaneo número N con sus carpetas | Sí |
| `compactar` | Devuelve al disco el espacio de lo borrado | No: detén la grabación y cierra la aplicación |
| `restaurar COPIA` | Sustituye la base por una copia | No: detén la grabación y cierra la aplicación |

Todas trabajan sobre `data/monitor.db`. Para otra base, añade `--base RUTA` antes de la orden, por ejemplo `python -m monitor.admin --base data/demo.db comprobar`.

Si algo sale mal, la orden escribe `Error:` con el motivo y termina con código 1, sin haber cambiado nada.

## Hacer una copia de seguridad {#copia}

**Antes de empezar:** entorno virtual activado. Puede estar grabando.

1. Ejecuta:

    ```bash
    python -m monitor.admin copia
    ```

**Resultado:** `Copia hecha y comprobada: data/copias/monitor-2026-12-18_1030.db (10.4 MB)`. La copia es un único fichero `.db` con todo.

Para guardarla en otro sitio, da la ruta: `python -m monitor.admin copia /media/usb/monitor.db`. Si ese fichero ya existe, no se sobrescribe.

!!! warning "No copies `monitor.db` con el explorador de archivos o con `cp` mientras graba"
    La base usa un diario aparte (`monitor.db-wal`) con lo último grabado. Copiar solo el `.db`, o copiarlo mientras se escribe, puede dar una copia incompleta o dañada. `monitor.admin copia` usa la función de copia de SQLite, que copia la base completa en un instante y comprueba el resultado.

`data/copias/` está dentro de `data/`, así que se pierde con el disco. Lleva de vez en cuando alguna copia a otro sitio. Recuerda que contiene [datos personales](../datos/index.md#datos-personales).

### Copia automática cada día {#copia-automatica}

1. Abre la tabla de tareas programadas de tu usuario: `crontab -e`.
2. Añade una línea como esta, con la ruta de tu carpeta entre comillas (aquí, a las 3:00):

    ```
    0 3 * * * cd "/home/usuario/monitor" && .venv/bin/python -m monitor.admin copia
    ```

3. Guarda y cierra el editor.

**Resultado:** `crontab -l` muestra la línea, y cada día aparece una copia nueva en `data/copias/`. Las antiguas no se borran solas: cada una ocupa lo que la base, unos 300 MB con el uso continuo.

## Comprobar la base {#comprobar}

```bash
python -m monitor.admin comprobar
```

**Resultado** (con la base de la demostración):

```
Integridad: correcta
Muestras del 17/12/2026 22:29 al 18/12/2026 22:36
  equipo                     1 filas
  goal_events               35 filas
  goals                      6 filas
  marks                      5 filas
  samples_net_disk       32619 filas
  samples_process       110000 filas
  samples_sensors        32619 filas
  samples_system         32619 filas
  storage_nodes             59 filas
  storage_scans              2 filas
```

Si dice `N problemas`, la base está dañada (por ejemplo, tras un corte de luz durante una escritura o un disco con fallos). [Restaura la última copia](#restaurar).

## Restaurar una copia {#restaurar}

**Antes de empezar:** grabación detenida y aplicación cerrada (++ctrl+c++ en su terminal). Si usas el [grabador independiente](#grabar-sin-interfaz), páralo también.

1. Mira qué copias tienes: `ls data/copias/`.
2. Restaura la que quieras:

    ```bash
    python -m monitor.admin restaurar data/copias/monitor-2026-12-18_1030.db
    ```

3. Arranca de nuevo la aplicación.

**Resultado:** `Restaurada desde data/copias/monitor-2026-12-18_1030.db.` y `La base anterior está en data/monitor.antes-de-restaurar-….db`. La base que había no se pierde: queda con ese nombre por si te equivocas de copia. Bórrala cuando compruebes que todo está bien.

Antes de sustituir nada se comprueba que la copia está bien. Si se está grabando, la orden se niega: `Error: Se está grabando. Detén la grabación y cierra la aplicación antes.`

## Controlar el espacio en disco {#espacio}

Las muestras de más de 30 días y los procesos de más de 7 se borran solos cada hora mientras se graba (se cambia en [`config.py`](configuracion.md#config-grabacion)). Con el uso continuo, la base se queda en unos 300 MB.

Lo que **no** se borra solo:

- **Los escaneos de carpetas.** Cada uno ocupa poco, pero se acumulan. La aplicación no tiene botón para borrarlos.
- **Las marcas y los objetivos**, que ocupan muy poco.

### Borrar escaneos antiguos {#borrar-escaneos}

1. Lista los escaneos:

    ```bash
    python -m monitor.admin escaneos
    ```

    ```
       1  04/12/2026 22:29     176.5 GB  /home/demo
       2  18/12/2026 22:29     186.2 GB  /home/demo
    ```

2. Borra el que quieras por su número: `python -m monitor.admin borrar-escaneo 1`.

**Resultado:** `Escaneo 1 borrado, con sus carpetas.` Ya no aparece en *Almacenamiento* ni en los informes.

### Recuperar el espacio {#compactar}

SQLite no devuelve al disco el espacio de lo borrado: lo reutiliza para lo nuevo. Si has borrado mucho y quieres que el fichero encoja:

1. Detén la grabación y cierra la aplicación.
2. Ejecuta `python -m monitor.admin compactar`.

**Resultado:** `Compactada: de 10.4 MB a 9.7 MB`. Mientras compacta necesita tanto espacio libre como ocupa la base.

### Empezar de cero {#empezar-de-cero}

Para borrar **todos** los datos: haz antes una [copia](#copia) si los quieres conservar, cierra la aplicación y borra `data/monitor.db`, `data/monitor.db-wal` y `data/monitor.db-shm`. Al arrancar se crea una base vacía.

## Grabar sin la interfaz {#grabar-sin-interfaz}

La grabación de la interfaz se para al cerrar la aplicación. Para grabar siempre, aunque no esté abierta, hay un grabador independiente:

```bash
python -m monitor.collector
```

Escribe `Grabando cada 2 s en …/data/monitor.db. Ctrl+C para parar.` Mientras funciona, la cabecera de la aplicación dice **Grabando (proceso independiente)**. Solo graba uno a la vez: si la interfaz ya está grabando, el grabador se niega con `Ya hay un recolector grabando (¿el de la interfaz?). No se inicia otro.`

### Que grabe al iniciar sesión {#servicio}

En Linux con systemd se puede dejar como servicio de tu usuario, sin `sudo`.

1. Crea la carpeta de servicios de usuario: `mkdir -p ~/.config/systemd/user`.
2. Crea en ella el fichero `monitor-grabador.service` con este contenido. `%h` es tu carpeta personal: cambia `monitor` por la ruta de la carpeta del proyecto dentro de ella.

    ```ini
    [Unit]
    Description=Grabador del Monitor del equipo

    [Service]
    WorkingDirectory=%h/monitor
    ExecStart=%h/monitor/.venv/bin/python -m monitor.collector
    Restart=on-failure
    RestartSec=30

    [Install]
    WantedBy=default.target
    ```

    Si la ruta tiene espacios, la de `ExecStart` va entre comillas; la de `WorkingDirectory`, no:

    ```ini
    WorkingDirectory=%h/mi monitor
    ExecStart="%h/mi monitor/.venv/bin/python" -m monitor.collector
    ```

3. Comprueba el fichero: `systemd-analyze --user verify ~/.config/systemd/user/monitor-grabador.service`. Si la ruta está mal, dice `Command … is not executable`; si está bien, no escribe nada.
4. Actívalo:

    ```bash
    systemctl --user daemon-reload
    systemctl --user enable --now monitor-grabador
    ```

**Resultado:** `systemctl --user status monitor-grabador` dice `active (running)`. Graba cada vez que inicias sesión.

- Para pararlo: `systemctl --user stop monitor-grabador`. Para que no arranque más: `systemctl --user disable monitor-grabador`.
- Para ver sus mensajes: `journalctl --user -u monitor-grabador`.
- Si quieres grabar desde la interfaz, para antes el servicio.

## Registros {#registros}

La aplicación no escribe ficheros de registro. Los avisos y los errores salen en la terminal donde se arrancó (o en `journalctl`, con el servicio):

- `No se ha podido guardar una muestra`, seguido del detalle. Un fallo puntual (disco lleno, sensor ocupado) no detiene la grabación; se intenta de nuevo en la siguiente muestra.
- `El escaneo ha fallado`, con el detalle.
- Una línea por petición del navegador, con el código de respuesta. Un `500` indica un error del servidor; su detalle aparece justo encima.

Para guardar los mensajes en un fichero: `python -m monitor 2>&1 | tee -a data/monitor.log`.

## Usuarios y permisos {#usuarios}

- **No hay cuentas en la aplicación.** Quien pueda abrir `http://127.0.0.1:8765` en el equipo la usa con todos los datos. En un equipo compartido, cada persona debería tener su propia copia de la carpeta, con su usuario del sistema.
- **Protege la carpeta de datos** para que otros usuarios del equipo no puedan leerla: `chmod 700 data`.
- **Permisos para escanear:** el escaneo lee las carpetas con los permisos de quien arrancó la aplicación. Lo que ese usuario no puede leer se cuenta como «sin permiso» y no se mide. No arranques la aplicación con `sudo` para medir más: tendría acceso a todo el sistema, y los ficheros de `data/` quedarían a nombre de root.

## Actualizar la aplicación {#actualizar}

1. Haz una [copia de seguridad](#copia).
2. Cierra la aplicación.
3. Sustituye los ficheros del programa por los de la versión nueva. **Conserva la carpeta `data/`.**
4. Con el entorno virtual activado, instala las dependencias de la versión nueva y regenera la ayuda:

    ```bash
    pip install -r requirements.txt -r requirements-docs.txt
    mkdocs build
    ```

5. Arranca la aplicación y ejecuta `python -m monitor.admin comprobar`.

**Resultado:** la aplicación abre con tus datos y la comprobación dice `Integridad: correcta`. Si la versión nueva añade tablas, se crean solas al arrancar. Si algo falla, vuelve a la versión anterior y [restaura la copia](#restaurar). Cómo cambia la base entre versiones lo explica [Evolución del esquema](../datos/index.md#evolucion).

## Regenerar la ayuda, el PDF y las capturas {#ayuda}

Toda la ayuda sale de una sola fuente, los ficheros Markdown de `docs/`. De ahí se generan la web (`site/`), la que abre la aplicación (`/ayuda/`), el PDF y la versión publicada en internet.

| Para | Orden | Resultado |
|---|---|---|
| La web | `mkdocs build --strict` | `site/`. Se para si hay un enlace a una página o a un apartado que no existe |
| Ver los cambios mientras escribes | `mkdocs serve` | Vista previa en <http://127.0.0.1:8000> que se recarga al guardar |
| El PDF | `node herramientas/pdf.mjs`, después de `mkdocs build` | `site/pdf/ayuda-monitor.pdf`, con portada, índice y marcadores |
| Comprobar la accesibilidad | `node herramientas/accesibilidad.mjs` | Lista de fallos WCAG 2.2 AA, o «Sin fallos». Ver [Accesibilidad](../accesibilidad.md#como-se-comprueba) |
| Las capturas | `node herramientas/capturas.mjs` | Las 19 imágenes de `docs/img/` |

No hace falta reiniciar la aplicación: sirve lo que haya en `site/` en cada momento. Los tres scripts de `herramientas/` necesitan **Node.js 22** y **Chrome o Chromium**; si no encuentran el navegador, indica su ruta con `CHROME=/ruta/a/chrome`.

### Rehacer las capturas {#capturas}

**Antes de empezar:** que no esté abierta la demostración en otro sitio.

1. En una terminal, arranca la demo recién creada: `python -m monitor --demo --puerto 8791`.
2. En otra, ejecuta: `APP=http://127.0.0.1:8791 node herramientas/capturas.mjs`. Tarda unos dos minutos, porque el tutorial espera un minuto con una marca abierta.
3. Cierra la demo y regenera la ayuda con `mkdocs build`.

**Resultado:** las imágenes de `docs/img/` se rehacen con el aspecto actual de la aplicación, a 1366 × 768, con el tema oscuro y en español. Con `capturas.mjs tutorial` o `capturas.mjs manual` se rehacen solo las de una parte.

## Publicar la ayuda en internet {#publicar}

El fichero `.github/workflows/ayuda-monitor.yml`, en la raíz del repositorio, publica la ayuda en **GitHub Pages** cada vez que se sube a `main` un cambio de esta carpeta.

**Antes de empezar:** el repositorio en GitHub, y permiso para cambiar su configuración.

1. En GitHub, abre el repositorio y ve a **Settings → Pages**.
2. En **Build and deployment → Source**, elige **GitHub Actions**.
3. Sube a `main` cualquier cambio de esta carpeta, o lanza el flujo a mano desde **Actions → Ayuda del Monitor (UD6) → Run workflow**.

**Resultado:** en **Actions**, el flujo termina en verde y la ayuda queda publicada en `https://<usuario>.github.io/<repositorio>/`, con el PDF en `pdf/ayuda-monitor.pdf`.

Antes de publicar, el flujo comprueba todo, y si algo falla, no publica:

1. las pruebas de Python y de JavaScript;
2. `mkdocs build --strict`;
3. el PDF;
4. la accesibilidad con axe-core, en la ayuda y en la aplicación arrancada con `--demo`.

En las *pull requests* hace las mismas comprobaciones, sin publicar.

!!! note "En la versión publicada no hay aplicación detrás"
    Todo se lee igual. Lo único que no funciona es **Try it out** en el [explorador de la API](../api/explorador.html), que necesita la aplicación en marcha. Los datos que se ven son los de las capturas, de la demostración.

## Desinstalar {#desinstalar}

1. Para el servicio si lo creaste: `systemctl --user disable --now monitor-grabador` y borra `~/.config/systemd/user/monitor-grabador.service`.
2. Quita la copia automática si la creaste: `crontab -e` y borra su línea.
3. Guarda las copias de seguridad que quieras conservar.
4. Borra la carpeta del proyecto.

**Resultado:** no queda nada en el sistema, salvo el idioma y el tema guardados en el navegador. Se borran con [estos pasos](../datos/navegador.md#borrar).
