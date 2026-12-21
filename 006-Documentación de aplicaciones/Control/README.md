# Monitor del equipo · Ayuda y documentación

Control de la UD6, «Documentación de aplicaciones», de Desarrollo de interfaces (2.º DAM).

La aplicación documentada es el **Monitor del equipo** del control de la UD5: una aplicación web local (Flask + SQLite) que registra el uso del ordenador y genera informes. Se ha copiado aquí para añadirle el sistema de ayuda sin tocar la entrega de la UD5. **Lo que se evalúa en este control es nuevo**: la ayuda integrada en la aplicación y la documentación de `docs/`.

**Estado:** terminado. Están las seis fases: herramienta, ayuda sensible al contexto, datos, manuales, tutorial y mejoras (guía rápida, preguntas frecuentes, recorrido guiado, API OpenAPI, PDF, accesibilidad comprobada y publicación automática).

## Arrancar la aplicación y la ayuda

```bash
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt          # la aplicación
pip install -r requirements-docs.txt     # la herramienta de ayuda

mkdocs build --strict                    # genera la ayuda en site/
python -m monitor --demo                 # http://127.0.0.1:8765, con datos simulados
```

**Cada vez que abras una terminal nueva, activa antes el entorno virtual** (`source .venv/bin/activate`; la línea empieza entonces por `(.venv)`). Si no, se usan el Python y el MkDocs del sistema, que no tienen las librerías del proyecto, y aparecen errores como:

- `cannot find module 'pymdownx.superfences'` o `Unrecognised theme name: 'material'`: es el MkDocs del sistema (por ejemplo, el de `sudo apt install mkdocs`), sin el tema ni las extensiones. Activa el entorno virtual. `which mkdocs` tiene que dar `.venv/bin/mkdocs`.
- `No module named 'flask'`: lo mismo con `python -m monitor`.

| Orden | Para qué sirve |
|---|---|
| `mkdocs serve` | Vista previa de la ayuda en <http://127.0.0.1:8000>, que se recarga al guardar un `.md` |
| `mkdocs build --strict` | Genera `site/`. Con `--strict`, un enlace roto o un docstring mal escrito paran la generación |
| `python -m unittest` | Tests de la aplicación, de la ruta `/ayuda/`, de los metadatos de `docs/` y de que el diccionario de datos recoge todo el esquema |
| `node --test tests/*.mjs` | Tests de las exportaciones, de los idiomas y de la ayuda contextual (`tests/ayuda.test.mjs`) |
| `python -m monitor.admin …` | Copias de seguridad, comprobación, borrar escaneos, compactar y restaurar la base (ver la ayuda, *Administración*) |
| `APP=http://127.0.0.1:8791 node herramientas/capturas.mjs` | Rehace las 19 capturas de `docs/img/` con la demo recién arrancada en ese puerto |
| `node herramientas/pdf.mjs` | Después de `mkdocs build`: la ayuda completa en `site/pdf/ayuda-monitor.pdf` |
| `node herramientas/accesibilidad.mjs` | axe-core (WCAG 2.2 AA) en todas las páginas de la ayuda y, con `APP=…`, en la aplicación. Necesita `npm install --no-save axe-core@4.14.1` |

Los tres scripts de `herramientas/` usan Node.js 22 y Chrome o Chromium (`CHROME=/ruta` si no lo encuentran), sin librerías.

La ayuda generada (`site/`) también se puede abrir directamente con doble clic en `site/index.html`: los enlaces y el buscador funcionan sin servidor.

## Herramienta elegida: MkDocs + Material + mkdocstrings

La ayuda se genera con **[MkDocs](https://www.mkdocs.org/)**, el tema **[Material for MkDocs](https://squidfunk.github.io/mkdocs-material/)** y el plugin **[mkdocstrings](https://mkdocstrings.github.io/)**. Es una herramienta de la familia *docs-as-code*: la documentación se escribe en Markdown, vive en el mismo repositorio que el código y se genera con una orden.

### Por qué esta y no otra

Respondo a las cuatro preguntas que se plantearon en clase para elegir herramienta:

| Pregunta | En este proyecto | Consecuencia |
|---|---|---|
| ¿Quién escribe? | El propio desarrollador, desde el editor de código | *Docs-as-code*. Una HAT (Flare, RoboHelp, HelpNDoc) está pensada para redactores sin repositorio |
| ¿Cuántas variantes? | Una sola edición del producto | No hace falta el contenido condicional de una HAT |
| ¿Hay traducción? | La interfaz está en tres idiomas, pero la ayuda solo en español | Lo que traduce bien una HAT (XLIFF) no compensa aquí |
| ¿Dónde vive el contenido? | En el repositorio, junto al código | Si cambia una pantalla, su página de ayuda se cambia en el mismo commit |

Y frente a las otras herramientas *docs-as-code*:

- **MkDocs frente a Docusaurus**: Docusaurus necesita Node y npm, y la aplicación es de Python. MkDocs se instala con el mismo `pip` y en el mismo entorno virtual.
- **MkDocs frente a Sphinx**: Sphinx usa reStructuredText por defecto y su tema por defecto es más pobre. MkDocs usa Markdown, que ya se usa en todo el repositorio.
- **El tema Material** trae ya lo que pide el control: tabla de contenidos, migas de pan, enlaces anterior y siguiente, **buscador** en español, tema claro y oscuro, avisos y diagramas Mermaid (para el diagrama entidad-relación).
- **mkdocstrings** es el equivalente en Python de Javadoc: genera la referencia del código desde los *docstrings* y la pone en el mismo sitio que el manual. Así hay dos fuentes (Markdown y código) y un solo sitio de ayuda.

### Fuente única

Todo se escribe una vez en Markdown, en `docs/`, y de ahí salen:

- el **sitio HTML** navegable (`site/`), que la aplicación abre desde el botón **?** y la tecla F1, y que funciona también abierto desde el disco;
- la versión **publicada en GitHub Pages**, con el mismo `site/`;
- el **PDF** (`site/pdf/ayuda-monitor.pdf`), con portada, índice, marcadores y etiquetas de accesibilidad. El plugin `print-site` junta todas las páginas en una y `herramientas/pdf.mjs` la imprime con Chrome.

La referencia del código también sale de una sola fuente, los *docstrings*. La de la API sale de `docs/api/openapi.yaml`, y una prueba la compara con el código.

### Decisiones de configuración (`mkdocs.yml`)

- **`use_directory_urls: false`** y el plugin **`offline`**: las páginas son `pagina.html`, así que la misma carpeta `site/` funciona abierta desde el disco, servida por la aplicación en `/ayuda/` o publicada en GitHub Pages.
- **Nada se carga de internet.** Igual que la aplicación, que tiene sus librerías en `static/vendor/`:
  - `font: false` evita Google Fonts.
  - El script que el plugin `offline` traería de unpkg.com (`iframe-worker`, MIT) está copiado en `docs/assets/vendor/`.
- **Colores de la marca.** `docs/css/ayuda.css` aplica los mismos colores que la aplicación (petróleo y vino), un foco visible y enlaces subrayados dentro del texto, para que no se distingan solo por el color (WCAG 1.4.1).
- **Accesibilidad que Material no trae de serie.** Algunos colores de Material se quedan en 4,47:1 de contraste, cuando WCAG AA pide 4,5:1: el pie en el tema claro, los comentarios del código y algunos tonos del resaltado. `ayuda.css` los oscurece. Además, `docs/js/codigo-enfocable.js` hace que un bloque de código que se desborda se pueda enfocar y desplazar con el teclado. Material solo lo hace al cambiar el tamaño de la ventana. Con eso, axe-core 4.14.1 no encuentra fallos WCAG 2.2 A/AA en ninguna de las 25 páginas de la ayuda, ni en el tema claro ni en el oscuro.
- **Enlaces comprobados.** `validation.anchors: warn` hace que `mkdocs build --strict` falle también si un enlace apunta a un apartado (`#ancla`) que no existe, no solo a una página.
- **Rótulos de la referencia en español.** mkdocstrings solo trae inglés, japonés y chino. La traducción está en `plantillas-docs/python/material/languages/es.html.jinja`.
- **Docstrings en estilo Google.** Los rótulos (`Args:`, `Returns:`…) van en inglés porque es lo que reconoce el analizador, y en la página salen traducidos.
- **Cabecera YAML en cada página** con `titulo`, `producto`, `version`, `destinatario` y `ultima_revision`, como se vio en clase, para saber a quién va dirigida cada página y cuándo se revisó.

### Un límite que hay que saber

Al generar, MkDocs avisa de que **Material for MkDocs deja de mantenerse el 5 de mayo de 2027**. Hasta entonces recibe arreglos de seguridad, y su sucesor (Zensical, del mismo equipo) lee el mismo `mkdocs.yml`. Para este proyecto no cambia nada, pero en un proyecto que fuera a durar años habría que planificar esa migración. El aviso se puede ocultar con `NO_MKDOCS_2_WARNING=1`.

## Ayuda sensible al contexto

La ayuda no es un enlace genérico: cada pantalla y cada campo que lo necesita llevan a **su** apartado. Sigue los niveles que se vieron en clase, de lo más breve a lo más completo:

| Nivel | En la aplicación | Cómo está hecho |
|---|---|---|
| Pista breve | Botón **?** junto a 13 campos. Al pasar el ratón o llegar con el tabulador, aparece una frase con el formato, un ejemplo o la consecuencia del dato | `role="tooltip"` unido con `aria-describedby`. Cumple WCAG 1.4.13: Escape lo cierra sin mover el foco, se puede pasar el ratón por encima del globo y no desaparece solo |
| Texto de ayuda fijo | Texto gris bajo los campos que lo necesitan (nombre de la marca, límite, plantilla, proceso, carpeta, anonimizar…) | `<p class="ayuda">` unido al campo con `aria-describedby` |
| Mensaje de error | Si el servidor rechaza un dato, el campo se marca y el motivo aparece debajo. El foco va al campo | `aria-invalid="true"`, y el mensaje se añade el primero en `aria-describedby`. Se quita al corregir el campo |
| Nombre accesible | El **?** se anuncia como «Ayuda sobre «Límite»» | `aria-label` |
| Artículo completo | Tecla **F1**, botón **? Ayuda de esta pantalla** o un clic en un **?** abren el apartado en un panel lateral, sin salir de la pantalla | `<dialog>` modal con la ayuda en un `<iframe>`. Al cerrarlo, el foco vuelve a donde estaba |

**F1 entiende dónde está el usuario.** Si el foco está en un campo con apartado propio (por ejemplo, «Una línea cada»), abre la entrada de ese campo. Si no, abre la página de la pantalla que se ve. El navegador no abre su propia ayuda.

**Las direcciones de la ayuda solo están en un sitio**: `static/js/articulosAyuda.js`, un mapa de clave de contexto → página y ancla. El HTML solo dice la clave (`data-ayuda="informe.tramo"`). Si un apartado de la ayuda cambia de sitio, solo se toca ese fichero. Para que la aplicación y la ayuda no se separen, `tests/ayuda.test.mjs` comprueba que:

- cada página del mapa existe en `docs/` y tiene su ancla;
- cada `data-ayuda` del HTML está en el mapa;
- cada **?** tiene su texto en los ficheros de idioma.

Las anclas se escriben a mano en el Markdown (`### Límite {#limite}`), así que no cambian aunque se reescriba el título.

**La aplicación sirve la ayuda.** Flask sirve `site/` en `/ayuda/`. Si todavía no se ha generado, explica cómo generarla en vez de dar un error. La ayuda lleva una política de seguridad propia: puede ejecutar los scripts de MkDocs, pero no cargar nada de fuera, y solo se puede mostrar dentro de la propia aplicación. Dentro del panel usa el mismo tema que la aplicación (`docs/js/tema-app.js`).

Las pistas, los textos y los mensajes están en español, inglés y valenciano, como el resto de la interfaz.

**Comprobado** en Chromium headless sobre la aplicación en modo demo:
- F1 sobre un campo y sobre la pantalla.
- Escape desde la aplicación y desde dentro del panel.
- El ratón pasando del **?** al globo.
- Errores en el límite, en el nombre de la marca y en las fechas.
- **axe-core 4.14.1** sin fallos WCAG 2.2 A/AA en las cuatro pantallas, con una pista abierta, con un error en un campo y con el panel abierto, en los dos temas.

## Documentación de los datos

Está en `docs/datos/` y va dirigida a quien mantiene o administra la aplicación:

- **[Modelo de datos](docs/datos/index.md)**:
  - qué ficheros hay en `data/` y cómo se abre la base (WAL, claves foráneas);
  - las convenciones (epoch UTC, bytes, `NULL` en los sensores, intervalos semiabiertos);
  - el **diagrama entidad-relación**, en tres partes;
  - las relaciones con **qué pasa al borrar** (`ON DELETE CASCADE`) y las que van por tiempo o por nombre sin clave foránea;
  - las reglas que impone la propia base (`CHECK`, índice único parcial);
  - los índices y para qué consulta sirve cada uno;
  - el **ciclo de vida**: qué se borra solo y a los cuántos días;
  - cuánto ocupa, **medido** sobre la base de demostración;
  - los **datos personales** y qué hace el anonimizado;
  - la evolución del esquema.
- **[Diccionario de datos](docs/datos/diccionario.md)**: una tabla por cada una de las 10 tablas, con campo, tipo, restricción y descripción, y además los valores calculados que no se guardan.
- **[Datos del navegador](docs/datos/navegador.md)**: las dos claves de `localStorage`, su valor por defecto, qué fichero las lee y las escribe, la clave que añade la propia ayuda y cómo borrarlas.

Decisiones:

- **Los diagramas se escriben en Mermaid, dentro del Markdown**, y Material los dibuja. Como son texto, se revisan y se versionan como el resto. Mermaid 11.17.2 (MIT) está copiado en `docs/assets/vendor/mermaid/` y solo lo carga la página que tiene diagramas. Si no estuviera, Material lo traería de unpkg.com.
- **Cada diagrama lleva título y descripción accesibles** (`accTitle` y `accDescr`), que Mermaid pone en el SVG. La tabla de relaciones que va debajo dice lo mismo en texto.
- **El diccionario no se puede quedar atrás.** `tests/test_documentacion.py` crea en memoria la base de `esquema.sql` y comprueba que cada tabla y cada columna están en el diccionario, que no hay columnas documentadas que no existan y que cada índice aparece en el modelo.
- **Se documenta lo que falta.** La aplicación no tiene migraciones versionadas: una columna nueva no llegaría a las bases que ya existen. Se explica, junto con cómo se haría con `PRAGMA user_version`.

## Manual de usuario y administración

- **Manual de usuario** (`docs/manual/`): una página por tarea («Generar y exportar un informe», «Vigilar un límite»…). Cada tarea dice qué hace falta antes, da los pasos numerados y acaba con el **resultado** que se debe ver. Tiene capturas (19 entre manual y tutorial) con texto alternativo que describe lo que se ve. Es distinta de la guía de referencia: el manual explica *cómo hacer algo*; la referencia, *qué es cada cosa*.
- **Capturas automáticas** (`herramientas/capturas.mjs`): un script de Node.js, sin dependencias, que maneja Chrome por el protocolo DevTools. Abre la demo, deja cada pantalla en el estado que hace falta (una pista abierta, un error en un campo, el panel de ayuda…) y la captura a 1366 × 768 con el tema oscuro. Si cambia la interfaz, se rehacen todas con una orden, en vez de a mano.
- **Instalación, configuración y administración** (`docs/admin/`): requisitos con la versión probada, dependencias y para qué sirve cada una, pasos de instalación y cómo comprobarla. También todos los ajustes de `config.py`, copias de seguridad, restauración, espacio en disco, la grabación como servicio de systemd, registros, usuarios y permisos, cómo actualizar y desinstalar, y una tabla de problemas frecuentes con los mensajes tal como salen en pantalla.
- **Una herramienta de administración en la aplicación** (`monitor/admin.py`). Escribir «haz una copia con `sqlite3 .backup`» no servía: el programa `sqlite3` no viene instalado. Copiar `monitor.db` con `cp` mientras graba puede dar una copia incompleta, porque lo último está en `monitor.db-wal`. Por eso `python -m monitor.admin` hace la copia con la API de SQLite y la comprueba. Antes de compactar o restaurar mira el bloqueo de grabación, y al restaurar guarda la base anterior. Tiene sus tests (`tests/test_admin.py`) y su página en la referencia del código.
- **Todo lo que se cuenta está probado.** Cada orden de las páginas de administración se ha ejecutado sobre una copia de la base de la demo. El servicio de systemd se ha validado con `systemd-analyze verify`, también con una ruta con espacios. La instalación se ha repetido desde cero en una carpeta limpia (sin `.venv`, `data` ni `site`), siguiendo la guía paso a paso.

## Tutorial y mejoras (fases 4 y 5)

- **Tutorial** (`docs/tutorial.md`): «Mide una tarea y entrega su informe». Son 7 pasos numerados, cada uno con su resultado esperado y su captura, y se hace con los datos simulados en 10 minutos. Recorre objetivos, marcas, informe, anonimizado y exportación. Sus capturas las hace `capturas.mjs`, que sigue el tutorial de verdad, con un minuto de espera incluido.
- **Recorrido guiado en la aplicación** (`static/js/recorrido.js`): 11 pasos por las cuatro pantallas, en los tres idiomas.
    - No es modal: se puede probar la interfaz mientras está abierto.
    - Se puede pausar con el botón o con Escape, y continúa por el mismo paso aunque se cierre el navegador (`localStorage`).
    - Lleva el foco a cada paso y señala con un borde discontinuo, no solo con color.
    - Se coloca donde no tapa lo que señala; probado a 1366, 1024 y 800 px.
    - `tests/recorrido.test.mjs` comprueba que cada paso apunta a algo que existe en su pantalla y tiene texto en los tres idiomas.
- **Guía rápida y preguntas frecuentes** (`docs/guia-rapida.md`, `docs/faq.md`). La guía rápida cabe en una página: las tareas, las teclas y qué hacer si algo falla. Las preguntas están escritas como las haría un usuario («¿Mis datos salen de mi equipo?») y van plegadas.
- **API documentada con OpenAPI 3.1** (`docs/api/`):
    - una página legible, en español, con los ejemplos `curl` probados;
    - la especificación;
    - un explorador con Swagger UI 5.36.0, copiado dentro del proyecto. Abierto desde la aplicación, *Try it out* funciona de verdad.
    - `tests/test_openapi.py` evita que la especificación mienta: cada ruta de Flask está documentada y no sobra ninguna, y las respuestas reales de la demo traen los campos y tipos que dice. Al escribirla ya detectó dos errores míos: que un informe sin datos no trae `cifras`, y que `pageHeader.marca` es un texto.
- **Accesibilidad comprobada** (`docs/accesibilidad.md`, `herramientas/accesibilidad.mjs`):
    - axe-core no encuentra fallos WCAG 2.2 AA en 68 comprobaciones: las 30 páginas de la ayuda y las 4 pantallas de la aplicación, cada una en los dos temas.
    - Para llegar ahí se corrigieron colores de Material que se quedaban en 4,4:1.
    - La página dice también qué se ha revisado a mano y los límites conocidos. Por ejemplo, el explorador de Swagger UI conserva un fallo estructural, y por eso se ofrece la página de la API como alternativa.
- **Publicación automática** (`.github/workflows/ayuda-monitor.yml`, en la raíz del repositorio, porque GitHub no lee flujos de subcarpetas). En cada cambio de esta carpeta ejecuta, por orden:
    1. las pruebas;
    2. `mkdocs build --strict`;
    3. el PDF;
    4. axe sobre la ayuda y sobre la aplicación en modo demo.

    Si todo pasa y es `main`, publica en GitHub Pages. Esos mismos pasos se han ejecutado en local sobre una copia limpia del proyecto; lo que no se ha podido probar es el propio GitHub Actions.

## Estructura de la documentación

| Ruta | Contenido |
|---|---|
| `mkdocs.yml` | Configuración: tema, buscador, plugins y menú de navegación |
| `docs/` | Fuente de la ayuda, en Markdown |
| `docs/datos/` | Modelo de datos (E-R), diccionario de datos y datos del navegador |
| `docs/referencia/` | Guía de referencia: una página por pantalla y una entrada, con ancla fija, por control |
| `docs/manual/` | Manual de usuario: tareas paso a paso con capturas |
| `docs/admin/` | Instalación, configuración, administración y problemas frecuentes |
| `docs/img/` | Capturas de pantalla, generadas con `herramientas/capturas.mjs` |
| `docs/codigo/` | Referencia del código, generada con mkdocstrings |
| `docs/tutorial.md`, `guia-rapida.md`, `faq.md`, `accesibilidad.md` | Tutorial, guía rápida, preguntas frecuentes y declaración de accesibilidad |
| `docs/api/` | API: página, `openapi.yaml` y explorador con Swagger UI |
| `docs/js/tema-app.js` | Dentro del panel de la aplicación, la ayuda usa el tema de la aplicación |
| `docs/css/ayuda.css` | Colores de marca, foco visible, contraste del código y borde de las capturas |
| `docs/js/codigo-enfocable.js` | Los bloques de código que se desbordan se pueden desplazar con el teclado |
| `docs/assets/` | Icono y librerías copiadas |
| `plantillas-docs/` | Rótulos de mkdocstrings en español y portada del PDF |
| `requirements-docs.txt` | Versiones exactas de las herramientas de ayuda |
| `site/` | Ayuda generada; no se sube al repositorio (`.gitignore`) |
| `static/js/articulosAyuda.js` | Mapa pantalla o campo → apartado de la ayuda. Es el único sitio con direcciones de la ayuda |
| `static/js/ayuda.js` | Panel de ayuda, F1, pistas «?» y errores en el campo |
| `monitor/api/servidor.py` | Ruta `/ayuda/` y su política de seguridad |
| `monitor/admin.py` | `python -m monitor.admin`: copias, comprobación, escaneos, compactar y restaurar |
| `static/js/recorrido.js` | Recorrido guiado |
| `herramientas/navegador.mjs` | Chrome sin ventana por CDP, sin librerías: lo usan los otros tres scripts |
| `herramientas/capturas.mjs` | Capturas de pantalla automáticas de la demo, también las del tutorial |
| `herramientas/pdf.mjs` | PDF de la ayuda |
| `herramientas/accesibilidad.mjs` | Comprobación WCAG 2.2 AA con axe-core |
| `../../.github/workflows/ayuda-monitor.yml` | Comprobar, generar y publicar en GitHub Pages |

## Criterios de la UD6

| Criterio | Estado | Dónde |
|---|---|---|
| 1. Sistema de generación de ayudas | Hecho | MkDocs + Material + mkdocstrings; el porqué, en este README |
| 2. Ayuda en un formato habitual | Hecho | HTML navegable con índice, tabla de contenidos, buscador y enlaces, y PDF desde la misma fuente |
| 3. Ayuda sensible al contexto | Hecho | F1, botón de ayuda en cada pantalla, 13 pistas «?», textos de ayuda, errores en el campo y recorrido guiado |
| 4. Información persistente | Hecho | Diagrama E-R, diccionario de las 10 tablas, relaciones, índices, ciclo de vida y `localStorage`: `docs/datos/` |
| 5. Manual de usuario y guía de referencia | Hecho | `docs/manual/` (tareas paso a paso, con capturas) y `docs/referencia/` (cada control) |
| 6. Instalación, configuración y administración | Hecho | `docs/admin/`: requisitos, dependencias, pasos, configuración, copias de seguridad, usuarios y problemas frecuentes; con `python -m monitor.admin` |
| 7. Tutorial | Hecho | `docs/tutorial.md`: 7 pasos numerados con captura y resultado esperado |

| Mejora que sube nota | Dónde |
|---|---|
| Búsqueda en la ayuda | Buscador de Material, en español, que funciona también sin servidor |
| Guía rápida y FAQ | `docs/guia-rapida.md`, `docs/faq.md` |
| API documentada con OpenAPI | `docs/api/`: especificación 3.1, página legible, explorador Swagger UI y prueba de que coincide con el código |
| Generación y publicación automática | `.github/workflows/ayuda-monitor.yml` → GitHub Pages |
| Tutorial interactivo | Recorrido guiado dentro de la aplicación |
| Documentación accesible | `docs/accesibilidad.md`; axe sin fallos en las 30 páginas y en la aplicación, comprobado en cada publicación |
| Fuente única, varios formatos | HTML, ayuda en la aplicación, PDF y GitHub Pages desde los mismos `.md` |

## Fases

0. ~~Estructura, herramienta y README~~
1. ~~Ayuda sensible al contexto en la aplicación: «?», F1, tooltips y textos de ayuda~~
2. ~~Modelo de datos: diagrama entidad-relación, diccionario de datos y `localStorage`~~
3. ~~Manual de usuario con capturas, instalación, configuración y administración~~
4. ~~Tutorial paso a paso~~
5. ~~Mejoras: guía rápida y FAQ, OpenAPI, PDF, recorrido guiado, accesibilidad y publicación automática~~

## La aplicación

La descripción técnica completa de la aplicación (cómo funciona, plantillas, formatos, decisiones de diseño, seguridad y límites) está en el README del control de la UD5 (`../../005-Creación de informes/Control/README.md`). Lo que necesita quien la usa, la instala o la programa está ahora en la ayuda de `docs/`.

## Licencias de terceros

- **Aplicación:** Chart.js 4.6.3, pdfmake 0.3.16 y ExcelJS 4.4.0 (MIT) y la fuente Ubuntu (Ubuntu Font Licence), en `static/vendor/`.
- **Ayuda:** MkDocs (BSD-2), Material for MkDocs (MIT), mkdocstrings (ISC), mkdocs-print-site-plugin (MIT), iframe-worker 1.0.4 y Mermaid 11.17.2 (MIT, en `docs/assets/vendor/`) y Swagger UI 5.36.0 (Apache 2.0, con su LICENSE y NOTICE en `docs/assets/vendor/swagger-ui/`).
- **Comprobación:** axe-core 4.14.1 (MPL 2.0), que se instala con npm solo para `herramientas/accesibilidad.mjs` y no se copia al proyecto.
