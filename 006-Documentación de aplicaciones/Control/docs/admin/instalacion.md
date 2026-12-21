---
titulo: "Instalación"
producto: Monitor del equipo
version: "1.0"
destinatario: administradores
ultima_revision: 2026-12-18
---

# Instalación

## Requisitos {#requisitos}

| | Mínimo | Probado |
|---|---|---|
| Sistema | Linux. En Windows y macOS funciona sin temperaturas y sin el bloqueo que impide grabar dos veces | Linux (kernel 7.0) |
| Python | 3.10 o posterior, con `venv` | 3.14.4 |
| Navegador | Uno actual con visor de PDF: Firefox, Chrome, Edge | Chrome 159 |
| Disco | 300 MB para la base con un uso continuo, más unos 50 MB para el programa, el entorno virtual y la ayuda | |
| Red | Solo durante la instalación, para descargar las dependencias | |

Para la ayuda y las pruebas de la interfaz hace falta además:

- **Node.js 22 o posterior**, para las pruebas de JavaScript y para los scripts de `herramientas/` (capturas, PDF y accesibilidad). No hace falta para usar la aplicación.
- **Chrome o Chromium**, solo para esos scripts.

!!! tip "¿Cuánto ocupa la base?"
    Con la grabación siempre encendida, unos 5,5 MB al día de muestras y unos 20 MB al día de procesos. Como se guardan 30 y 7 días, la base se estabiliza en torno a 300 MB. Lo explica [Ciclo de vida de los datos](../datos/index.md#ciclo-de-vida).

## Dependencias {#dependencias}

Se instalan con `pip` dentro de un entorno virtual. Las versiones están fijadas para que la instalación sea igual en todos los equipos.

`requirements.txt`, para la aplicación:

| Paquete | Para qué |
|---|---|
| Flask 3.1.3 | El servidor web local que sirve la interfaz y los datos |
| psutil 7.1.0 | Leer CPU, RAM, red, disco, temperaturas y procesos |
| nvidia-ml-py 13.620.70 | Leer la GPU NVIDIA. Si no hay GPU NVIDIA, se instala igual y no hace nada |
| tzdata | Solo en Windows, que no trae la base de zonas horarias |

`requirements-docs.txt`, solo para generar esta ayuda:

| Paquete | Para qué |
|---|---|
| mkdocs 1.6.1 | Convierte los `.md` de `docs/` en la web de ayuda |
| mkdocs-material 9.8.3 | El tema: buscador, modo oscuro, navegación |
| mkdocstrings[python] 1.0.8 y mkdocstrings-python 2.0.11 | La [referencia del código](../codigo/index.md), sacada de los comentarios del código |
| mkdocs-print-site-plugin 3.0.1 | Junta todas las páginas en una, de la que sale el PDF |

El PDF, el Excel y las gráficas se generan en el navegador con bibliotecas que ya vienen dentro de `static/vendor/` (pdfmake, ExcelJS y Chart.js), igual que la fuente Ubuntu. No se descarga nada al usarla.

## Pasos {#pasos}

**Antes de empezar:** Python 3.10 o posterior instalado. Compruébalo con `python3 --version`.

1. Copia la carpeta del proyecto donde quieras tenerla y abre una terminal dentro de ella.

2. Crea el entorno virtual. Es una carpeta `.venv` con un Python propio del proyecto:

    ```bash
    python3 -m venv .venv
    ```

    Si dice `ensurepip is not available`, instala antes el paquete de venv de tu distribución (en Ubuntu o Debian: `sudo apt install python3-venv`) y repite el paso.

3. Actívalo. La línea de la terminal empieza entonces por `(.venv)`:

    ```bash
    source .venv/bin/activate
    ```

    En Windows: `.venv\Scripts\activate`.

4. Instala las dependencias de la aplicación y las de la ayuda:

    ```bash
    pip install -r requirements.txt -r requirements-docs.txt
    ```

5. Genera la ayuda, que queda en `site/`:

    ```bash
    mkdocs build
    ```

    Sin este paso la aplicación funciona, pero los botones de ayuda muestran un aviso en lugar de la ayuda.

6. Arranca la aplicación:

    ```bash
    python -m monitor
    ```

**Resultado:** la terminal muestra `Abre http://127.0.0.1:8765 en el navegador. Ctrl+C para cerrar.` La base `data/monitor.db` se crea sola la primera vez.

!!! warning "Activa el entorno virtual en cada terminal nueva"
    Si no, se usan el Python y el MkDocs del sistema, que no tienen las librerías del proyecto. Es la causa de los errores `No module named 'flask'` y `cannot find module 'pymdownx.superfences'`. No instales MkDocs con `sudo apt install mkdocs`: ese no trae el tema ni las extensiones. Más en [Problemas frecuentes](problemas.md#entorno).

## Comprobar la instalación {#comprobar}

1. Abre <http://127.0.0.1:8765>. Tiene que aparecer la pantalla *Monitor*.
2. Pulsa **Iniciar**, arriba a la derecha. A los pocos segundos, las gráficas se mueven.
3. Pulsa **Ayuda de esta pantalla**. Se abre el panel con esta ayuda.
4. Opcional, para comprobar que todo el código está bien instalado, ejecuta las pruebas:

    ```bash
    python -m unittest          # pruebas del servidor y de la ayuda
    node --test tests/*.mjs     # pruebas de la interfaz (requiere Node.js)
    mkdocs build --strict       # la ayuda, sin enlaces rotos
    ```

**Resultado:** las pruebas terminan con `OK` y `fail 0`, y `mkdocs build --strict` sin avisos.

Para probar sin tocar tus datos, arranca con `python -m monitor --demo`: usa una base aparte (`data/demo.db`) con 24 horas de datos inventados.

## Qué se crea al instalar y usar {#ficheros}

| Ruta | Qué es | ¿Se puede borrar? |
|---|---|---|
| `.venv/` | El entorno virtual | Sí; se vuelve a crear con los pasos 2 a 4 |
| `site/` | La ayuda generada | Sí; se vuelve a crear con `mkdocs build` |
| `data/monitor.db` y `data/monitor.db-wal`, `-shm` | Tus datos | **No** sin hacer antes una [copia](administracion.md#copia) |
| `data/demo.db` | Datos de la demostración | Sí; se rehace en cada `--demo` |
| `data/*.lock` | Bloqueos para que solo grabe un programa | Sí, con la aplicación cerrada |
| `data/copias/` | Copias de seguridad hechas con `monitor.admin` | Las que ya no necesites |
