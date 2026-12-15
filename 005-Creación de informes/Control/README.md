# Monitor del equipo con informes

Aplicación web **local** que registra el uso del ordenador (CPU, RAM, GPU, temperaturas, disco, red y procesos), mide en qué carpetas se gasta el espacio y genera, a partir de esos datos, informes que se pueden ver, imprimir y exportar a PDF, Excel, CSV, HTML, JSON y Markdown, en español, inglés o valenciano. Es el control de la UD5, «Creación de informes», de Desarrollo de interfaces (2.º DAM).

**Estado: las cuatro fases están terminadas.** Hay vista en vivo, histórico, marcas, objetivos, seis plantillas de informe, seis formatos de exportación, anonimizado y tres idiomas.

## Instalar y arrancar

Probado en Ubuntu con Python 3.14.

```bash
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt

python -m monitor --demo     # con datos simulados
python -m monitor            # con los datos reales del equipo
```

Después se abre <http://127.0.0.1:8765>. No hace falta internet: las librerías están en `static/vendor/`. Con `--demo`, los datos simulados se crean de nuevo en cada arranque: 24 horas con una descarga grande y un «incidente», y después siguen en directo.

La GPU necesita una tarjeta NVIDIA y la biblioteca `nvidia-ml-py`, que es opcional. Si falta la tarjeta, la biblioteca o un sensor, lo demás funciona igual.

| Orden | Para qué sirve |
|---|---|
| `python -m monitor.collector` | Graba siempre, sin abrir la interfaz |
| `python -m unittest` | Tests del modelo, la API, el recolector, los objetivos y el escaneo |
| `node --test tests/*.mjs` | Tests del formato, del PDF, de las exportaciones y de los ficheros de idioma (solo si tienes Node) |

## Cómo funciona

```
psutil → recolector → SQLite → consulta con filtro → modelo del informe (JSON) ─┬→ pdfmake → PDF
         (Python)              (SQL)                  (Python)                     └→ aplanar ─┬→ ExcelJS → Excel
                                                                                               └→ CSV, HTML, JSON, Markdown
                                                                                     (JavaScript)
```

1. El **recolector** toma una muestra cada 2 segundos y la guarda. Los procesos los mira cada 5 segundos.
   Después compara cada medida con los objetivos y, si supera un límite, anota un evento.
2. El **escáner** mide las carpetas cuando el usuario lo pide y guarda el resultado.
3. El usuario elige una plantilla o marca las secciones, y después los filtros que esas secciones necesitan.
4. La **API** valida los filtros y la base de datos devuelve solo lo pedido.
5. Python construye el **modelo del informe**: un JSON organizado por bandas, con todos los cálculos hechos.
6. JavaScript **da formato** al modelo en el idioma elegido: dibuja los gráficos con Chart.js y crea el PDF con pdfmake o el fichero del formato pedido.

### Secciones y plantillas

Todas las secciones tienen la misma forma: `datos` (valores sueltos), `graficos` y `tablas`. Por eso el PDF se pinta con el mismo código para todas, y añadir una sección no obliga a tocarlo.

Una plantilla es solo una lista de secciones ya marcadas (`catalogo.py`):

| Plantilla | Secciones |
|---|---|
| Resumen de sesión | Equipo, resumen, procesos y detalle de todas las métricas |
| Incidente | Equipo, resumen, eventos, procesos y un subinforme de cada proceso implicado |
| Seguimiento de un proceso | Equipo y evolución de un proceso, con su parte del uso total |
| Métricas por separado | Equipo, CPU, RAM, red, disco, GPU y temperaturas, cada una con su gráfico y su tabla |
| Almacenamiento y evolución | Equipo, reparto por carpetas y cambios entre dos escaneos |
| Informe para IA | Equipo (sistema, CPU, RAM, GPU), resumen con medias y picos, eventos (anomalías), procesos, objetivos y marcas. Se exporta a Markdown por defecto, para pegarlo en un chat |

### Formatos de exportación

Se elige el formato junto al botón *Exportar*. El fichero se llama con la plantilla, la fecha y la hora (`informe-sesion-2026-12-15_1508.xlsx`), así que dos exportaciones no se pisan.

| Formato | Cómo es | Código |
|---|---|---|
| PDF | El más cuidado: bandas, gráficos, grupos que no se parten y «Página X de Y» | `renderers/pdf.js` |
| Excel | Una hoja «Informe» y una por sección. Sin celdas fusionadas; números, fechas y duraciones de verdad, con su formato; filtro y, si la hoja tiene una sola tabla, fila de títulos fija | `renderers/excel.js` |
| CSV | Todas las tablas en un fichero. Separador `;`, UTF-8 con BOM, CRLF. Columnas «Grupo» y «Fila» (detalle, subtotal o total) para poder filtrar | `renderers/csv.js` |
| HTML | Una sola página con el estilo y los gráficos dentro. Al imprimir: A4 apaisado, cada sección en una página nueva y contador de páginas | `renderers/html.js` |
| JSON | Filas con los nombres de las columnas como claves y números sin formato | `renderers/json.js` |
| Markdown | Tablas simples y totales en negrita, para una nota o un chat | `renderers/markdown.js` |

Todos salvo el PDF parten de `aplanar.js`, que convierte el modelo en tablas planas. Cada celda lleva su **texto** («1,5 MB»), para leerlo, y su **valor** (`1.5`), para calcular. Así cada formato solo decide cómo se escribe, no qué se escribe.

Con **Anonimizar** marcado, el servidor sustituye el nombre del equipo por «equipo», el nombre de usuario por «usuario» y la carpeta personal (`/home/…`, `C:\Users\…`) por `~` en todo el modelo, así que afecta a todos los formatos. El informe lo indica en su cabecera (`anonimizar.py`).

### Idiomas

Español, inglés y valenciano, en el selector de la cabecera. Los textos están en `static/i18n/es.json`, `en.json` y `va.json`, con las mismas claves (un test lo comprueba). Los números y las fechas usan `Intl` con la configuración del idioma: `1.234,5` en español y valenciano, `1,234.5` en inglés. La elección se guarda en el navegador; la primera vez se toma la del navegador.

### Vista en vivo, marcas y objetivos

- **Monitor** enseña los últimos 5 minutos o un intervalo del histórico. Los gráficos salen de la base; la tabla de procesos y los núcleos se leen al momento, así que funcionan aunque no se esté grabando. Al pulsar un proceso se ve su parte del uso total.
- Una **marca** es un rato con nombre: «Empiezo a compilar» la abre y «Terminar» la cierra. Sirve de filtro en el histórico y en los informes. Solo puede haber una abierta.
- Un **objetivo** es un límite («RAM > 85 %») o un proceso que se quiere seguir. Cada vez que se supera el límite se guarda un evento con su inicio, su fin y su máximo.

### Aspecto

- **Tema oscuro con vino** por defecto; el botón de la luna cambia al claro (los colores de siempre) y se recuerda. El tema solo afecta a la pantalla: el PDF y las exportaciones usan siempre los colores de marca (`marca.css`).
- **Cambio de pantalla deslizado**: la pantalla nueva entra por el lado de su pestaña y la pastilla de la pestaña activa se desplaza. Lo hace el navegador con la View Transitions API; sin ella, o con «reducir movimiento» activado, cambia sin animación.
- **Gráficos en vivo continuos**: los datos llegan cada 2 s, pero el eje de tiempo avanza en cada fotograma (`requestAnimationFrame`) y cada valor nuevo se alcanza poco a poco en 0,6 s. Las curvas son suaves (`monotone`, que no inventa picos) y llevan un degradado debajo, solo en pantalla.

### Escaneo de carpetas

- Mide el espacio que ocupa cada archivo en el disco, como el comando `du`, y no abre ninguno.
- No sigue enlaces, no entra en otros discos y cuenta una sola vez los archivos con varios nombres.
- Si no puede leer una carpeta, sigue con las demás y anota cuántas ha saltado.
- Se guardan 4 niveles de carpetas (`PROFUNDIDAD_ESCANEO`). Lo más profundo se suma en el último nivel.
- La carpeta se puede escribir o **elegir en un árbol**, que empieza en la carpeta personal y en `/`. Cada carpeta pide sus subcarpetas al servidor (`/api/arbol`) la primera vez que se despliega. Sigue el patrón *tree* de ARIA: una sola parada de tabulador, flechas para moverse, ← y → para plegar y desplegar, e Intro para elegir. En la demostración, el árbol sale del escaneo simulado y no enseña las carpetas reales.

## Estructura

| Ruta | Contenido |
|---|---|
| `monitor/config.py` | Todos los ajustes: puerto, frecuencia, retención, zona horaria |
| `monitor/collector/recolector.py` | Bucle de grabación |
| `monitor/collector/lectura.py`, `procesos.py`, `sensores.py` | Lectura del equipo, de los procesos, y de la GPU y las temperaturas |
| `monitor/collector/vigilante.py` | Compara las medidas con los objetivos y anota los eventos |
| `monitor/collector/bloqueo.py` | Impide que graben dos a la vez |
| `monitor/storage_scan/` | Medición de carpetas, control del escaneo y árbol para elegir la carpeta (`arbol.py`) |
| `monitor/db/` | Esquema, conexión y todas las consultas SQL |
| `monitor/reports/catalogo.py` | Qué secciones y plantillas hay |
| `monitor/reports/filtros.py` | Validación de los parámetros del usuario |
| `monitor/reports/calculos.py` | Acumuladores y grupos |
| `monitor/reports/modelo.py` | Reúne las secciones en el modelo del informe |
| `monitor/reports/secciones_tiempo.py` | Resumen, CPU, RAM, red, disco, sensores y detalle |
| `monitor/reports/secciones_procesos.py` | Procesos, seguimiento y subinformes |
| `monitor/reports/secciones_objetivos.py` | Eventos, objetivos y marcas |
| `monitor/reports/secciones_carpetas.py` | Almacenamiento y evolución |
| `monitor/reports/piezas.py` | Piezas comunes: sumas, tablas y gráficos |
| `monitor/reports/panel.py` | Datos de la pantalla Monitor, con los mismos cálculos que el informe |
| `monitor/api/servidor.py`, `rutas_objetivos.py` | Rutas de Flask |
| `monitor/api/en_directo.py` | Lectura al momento de procesos y núcleos |
| `static/js/app.js` | Arranque, navegación y estado del recolector |
| `static/js/vistaMonitor.js` | Pantalla en vivo e histórico |
| `static/js/vistaMarcas.js` | Pantalla de marcas y objetivos |
| `static/js/vistaInforme.js` | Pantalla de informes: filtros, vista previa, imprimir y exportar |
| `static/js/vistaAlmacenamiento.js` | Pantalla de escaneos y explorador de carpetas |
| `static/js/arbolCarpetas.js` | Árbol accesible para elegir qué carpeta escanear |
| `static/js/interfaz.js` | Utilidades comunes de las pantallas |
| `static/js/graficos.js` | Gráficos |
| `static/js/renderers/pdf.js` | Modelo → PDF |
| `static/js/renderers/aplanar.js` | Modelo → tablas planas, para los demás formatos |
| `static/js/renderers/excel.js`, `csv.js`, `html.js`, `json.js`, `markdown.js` | Un renderizador por formato |
| `static/js/renderers/exportar.js` | Lista de formatos; carga ExcelJS solo la primera vez que hace falta |
| `monitor/reports/anonimizar.py` | Quita del modelo el nombre del equipo, el de usuario y la carpeta personal |
| `static/js/textos.js` | Carga el idioma y traduce la página |
| `static/i18n/es.json`, `en.json`, `va.json` | Todos los textos, uno por idioma |
| `static/css/marca.css` | Colores y fuente; también los usan los gráficos y el PDF |
| `demo/simulador.py`, `generar_datos.py` | Datos simulados y creación de la base de demostración |

## Equivalencias con JasperReports

| Jasper | Aquí | Dónde |
|---|---|---|
| `title` | Título, alcance (intervalo o escaneo) y datos del equipo | `bandaTitle` y `portada` en `pdf.js` |
| `pageHeader` | Nombre del informe, equipo y alcance en cada página | `bandaPageHeader` |
| `columnHeader` | Encabezado de columnas, repetido al cambiar de página | `cabeceraColumnas` |
| `groupHeader` | Fila con la hora, el día, la carpeta, el objetivo o «Han crecido» | `rotuloGrupo` |
| `detail` | Líneas numeradas | `tablaPorGrupos` |
| `groupFooter` | Subtotal del grupo | `filaAgregada` |
| `pageFooter` | Fecha de generación y «Página X de Y» | `bandaPageFooter` |
| `summary` | Total general de cada tabla. La sección «Resumen» va al principio | `tablaPorGrupos`, `_resumen` en `secciones_tiempo.py` |
| `noData` | Mensaje en pantalla; no se genera el PDF. Si solo falta una sección, el informe lo dice en su sitio | `modelo.py`, `mostrarSinDatos` en `vistaInforme.js` |
| `subreport` | Sección dentro de otra sección: recibe un parámetro (el proceso) y tiene sus propios datos, tabla y gráficos | `subinformes` en `secciones_procesos.py`, `pintarSeccion` en `pdf.js` |
| `printWhenExpression` | Casillas: una sección sin marcar no entra en el modelo | `catalogo.py`, `modelo.py` |
| `REPORT_COUNT` | Número de línea, que no se reinicia en cada grupo | `tabla_por_tramos` en `secciones_tiempo.py` |
| Variables Sum, Count, Average, Highest, Lowest | Clase `Acumulador`; en las carpetas, `sumar` | `calculos.py`, `secciones_carpetas.py` |
| `resetType="Group"` / `"Report"` | Un acumulador nuevo por grupo / uno para todo el informe | `calculos.py` |
| Datos ordenados por la clave del grupo | `ORDER BY inicio`; `groupby` abre un grupo cada vez que cambia la clave | `consultas.py`, `calculos.py` |
| Parámetros `$P{}` | `:desde`, `:hasta`, `:tramo`, `:nombre` (proceso) y `:escaneo` | `consultas*.py` |
| `$R{}` y ficheros de recursos (`.properties` por idioma) | `t("clave")` con `es.json`, `en.json` y `va.json` | `textos.js` |
| `REPORT_LOCALE` | Idioma elegido; números y fechas con `Intl` | `crearFormato` en `formato.js` |
| JasperPrint (informe ya relleno) | Modelo JSON | `modelo.py` |
| JasperViewer (informe incrustado) | PDF dentro de la página | `index.html`, `vistaInforme.js` |
| Exportador (informe externo) | Descarga del PDF | `exportar` en `vistaInforme.js` |
| `JRXlsxExporter`, `JRCsvExporter`, `HtmlExporter`, `JsonExporter` | Un renderizador por formato sobre el mismo modelo; ninguno convierte el PDF | `static/js/renderers/` |

## Criterios de la UD5

| Criterio | Cómo se cumple |
|---|---|
| 1. Estructura | Cabecera, columnas, detalle y pie con fecha y página: `pdf.js` |
| 2. Fuente de datos | Base SQLite propia. No se ha usado ningún asistente ni diseñador de informes: la plantilla está escrita en código |
| 3. Filtros | Secciones, intervalo de fechas, marca, proceso, tamaño de línea y escaneos que se comparan. Se filtra en SQL: `filtros.py`, `consultas.py` |
| 4. Cálculos | Líneas numeradas, recuento de muestras y archivos, subtotales por hora, día, carpeta u objetivo y total general: `calculos.py` y los ficheros `secciones_*.py` |
| 5. Gráficos | Líneas, sectores y barras, con los mismos datos que las tablas: `graficos.js` |
| 6. Librería de informes | pdfmake |
| 7. Integración | Vista previa, *Refrescar*, *Imprimir* y *Exportar* desde la interfaz: `vistaInforme.js` |

| Mejora | Cómo se cumple |
|---|---|
| Varios informes y subinformes | Seis plantillas; el incidente lleva un subinforme por proceso |
| Agrupaciones | Por hora, día, carpeta, objetivo y «crecen, encogen, iguales» |
| Más formatos | Excel, CSV, HTML, JSON y Markdown, además del PDF |
| Varios idiomas | Español, inglés y valenciano, en ficheros de idioma |
| Mensaje sin datos | Por informe y por sección, con el intervalo que sí tiene datos |
| Interfaz y accesibilidad | Teclado, foco visible, avisos con `role="status"`, contraste AA. axe-core 4.14 no encuentra fallos WCAG 2.2 A/AA en ninguna pantalla, ni en el tema oscuro ni en el claro. El contraste de la cabecera (fondo degradado, que axe no puede medir) se calculó a mano en sus dos extremos, vino y petróleo: 7,8:1 en el peor caso |

## Decisiones de diseño

- **Cada línea resume un tramo.** A una muestra cada 2 s, un día son 43.200 filas. El tramo automático es de 10 segundos, de 1, 5 o 15 minutos, o de 1 hora, según el intervalo. El máximo son 1000 líneas.
- **Los grupos son horas**, o días cuando cada línea ya es de una hora.
- **La media se calcula con las muestras, no con las medias de cada tramo.** Si un tramo tiene 3 muestras y otro 30, no pueden pesar igual. Por eso SQL devuelve sumas y recuentos, y se divide al final.
- **Los porcentajes no se suman.** CPU y RAM llevan media, máximo y mínimo. Los totales son de bytes transferidos.
- **Intervalo semiabierto** (`>= desde AND < hasta`): dos informes seguidos no repiten ni pierden muestras.
- **Fechas en UTC** dentro de la base. Se convierten a `Europe/Madrid` al agrupar por día y al mostrarlas.
- **Los huecos se ven.** Si el equipo estuvo apagado, la línea del gráfico se corta.
- **Solo graba un recolector a la vez**, gracias a un bloqueo del sistema operativo. Dos a la vez duplicarían los totales.
- **Los totales de carpetas siempre cuadran.** Lo que no cabe en la tabla se suma en «otras», y el total coincide con el del escaneo.
- **Al comparar, cada archivo cuenta una vez.** Se comparan piezas que no se pisan. Si se compararan todos los niveles, un archivo nuevo saldría en su carpeta y en todas las que la contienen.
- **Solo se guardan los escaneos terminados.** Uno cancelado daría tamaños falsos al comparar.
- **100 % de CPU es todo el procesador.** `top` usa otra escala, en la que 100 % es un núcleo. Aquí todos los procesos suman el uso del equipo, y por eso se puede decir cuánto aporta cada uno.
- **La media de un proceso cuenta todas las tomas.** Si en una no estaba entre los que más gastan, cuenta como 0. Si no, un proceso que trabaja un minuto parecería trabajar toda la hora.
- **Superaciones seguidas son un solo evento** si entre ellas pasan 15 segundos o menos. Si no, una CPU que oscila alrededor del límite crearía un evento cada 2 segundos.
- **El total de eventos no suma sus duraciones**, porque dos límites superados a la vez contarían dos veces el mismo rato.
- **La GPU dormida no se toca.** En un portátil, leerla la despierta y gasta batería. Si está dormida se anota un 0; si está despierta pero sin trabajo, se lee cada 30 segundos.
- **Excel, CSV, HTML, JSON y Markdown no salen del PDF**, sino del modelo. Convertir el PDF perdería los números (serían texto) y los grupos.
- **Excel no lleva gráficos.** ExcelJS no los crea. Los datos de cada gráfico están en su tabla, y se puede insertar uno en Excel con dos clics.
- **El CSV es un solo fichero** con todas las tablas, una detrás de otra. Varios CSV obligarían a descargar un ZIP.
- **Una celda de CSV que empieza por `=`, `+`, `-` o `@` lleva un apóstrofo delante.** Si no, Excel la ejecutaría como fórmula, y un nombre de carpeta podría colar una.
- **Se anonimiza en el servidor**, sobre el modelo: un formato nuevo no puede olvidarse de hacerlo.
- **Flask** porque es síncrono, igual que SQLite, y basta para una aplicación local.

## Seguridad y privacidad

- El servidor solo escucha en `127.0.0.1` y rechaza peticiones dirigidas a otros dominios.
- Las consultas siempre llevan parámetros.
- El árbol de carpetas solo devuelve nombres de carpetas: no lee archivos, no sigue enlaces y se salta `/proc`, `/sys`, `/dev` y `/run`. Como el resto de la API, solo responde en `127.0.0.1`.
- `data/` está en `.gitignore`: los datos reales no se suben al repositorio.
- Un informe de datos reales **incluye el nombre del equipo, los de los programas que usas, los de tus marcas y, si hay escaneos, los de tus carpetas**. *Anonimizar* quita el nombre del equipo, tu nombre de usuario y tu carpeta personal. Los nombres de programas y de marcas se quedan, porque sin ellos el informe no sirve: revisa las marcas antes de compartirlo.
- Las librerías están en `static/vendor/`, no en un CDN, y la página no puede cargar nada de fuera (cabecera `Content-Security-Policy`). El HTML exportado tampoco: estilo y gráficos van dentro.

## Límites conocidos

- Las muestras y los eventos se borran a los 30 días (`DIAS_RETENCION`). Los procesos, a los 7, porque ocupan mucho más.
- De los procesos se guardan los 15 que más CPU usan, los 15 que más RAM usan y los que sigues. Los demás van en «Resto del sistema».
- La memoria de un proceso no incluye la que comparte con otros, para no contarla varias veces.
- Los objetivos solo cuentan desde que se crean y mientras se graba.
- El uso de la GPU puede tardar hasta 30 segundos en aparecer.
- El uso de cada núcleo solo se ve en vivo: no se guarda.
- La red y el disco solo cuentan dispositivos físicos, para no sumar dos veces una VPN o una partición.
- El primer y el último tramo pueden estar incompletos; la columna «Muestras» lo indica.
- En Windows no hay bloqueo entre recolectores.
- Los datos simulados (sistema, procesador) están escritos en español y no se traducen: son datos, no textos de la aplicación.
- El HTML exportado usa la fuente Ubuntu si está instalada; si no, la del sistema.

## Fases

1. ~~Informe de sesión completo~~
2. ~~Almacenamiento, selector de secciones y plantillas~~
3. ~~Marcas, objetivos, procesos e informe de incidente; GPU y temperaturas~~
4. ~~Excel, CSV, HTML, JSON y Markdown; anonimizado; inglés y valenciano~~

## Licencias de terceros

Chart.js 4.6.3, pdfmake 0.3.16 y ExcelJS 4.4.0 (MIT) y la fuente Ubuntu (Ubuntu Font Licence). Los textos están en `static/vendor/`.
