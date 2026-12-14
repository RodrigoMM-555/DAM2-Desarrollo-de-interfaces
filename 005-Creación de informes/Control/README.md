# Monitor del equipo con informes

Aplicación web **local** que registra el uso del ordenador (CPU, RAM, swap, disco y red) y genera, a partir de esos datos, un informe que se puede ver, imprimir y exportar a PDF. Es el control de la UD5, «Creación de informes», de Desarrollo de interfaces (2.º DAM).

**Estado: Fase 1 terminada.** Hay un informe completo, «Resumen de sesión». Lo pendiente está al final.

## Instalar y arrancar

Probado en Ubuntu con Python 3.14.

```bash
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt

python -m monitor --demo     # con datos simulados
python -m monitor            # con los datos reales del equipo
```

Después se abre <http://127.0.0.1:8765>. No hace falta internet: las librerías están en `static/vendor/`.

| Orden | Para qué sirve |
|---|---|
| `python -m monitor.collector` | Graba siempre, sin abrir la interfaz |
| `python -m demo.generar_datos` | Vuelve a crear los datos simulados, terminando en la hora actual |
| `python -m unittest` | Tests del modelo, la API y el recolector |
| `node --test tests/renderizador.test.mjs` | Tests del formato y del PDF (solo si tienes Node) |

## Cómo funciona

```
psutil → recolector → SQLite → consulta con filtro → modelo del informe (JSON) → pdfmake → PDF
         (Python)              (SQL)                  (Python)                    (JavaScript)
```

1. El **recolector** toma una muestra cada 2 segundos y la guarda.
2. El usuario elige el intervalo y el tamaño de línea en la interfaz.
3. La **API** valida el filtro y la base de datos devuelve solo ese intervalo, ya agrupado en tramos.
4. Python construye el **modelo del informe**: un JSON organizado por bandas, con todos los cálculos hechos.
5. JavaScript **da formato** al modelo: dibuja los gráficos con Chart.js y crea el PDF con pdfmake.

## Estructura

| Ruta | Contenido |
|---|---|
| `monitor/config.py` | Todos los ajustes: puerto, frecuencia, retención, zona horaria |
| `monitor/collector/` | Lectura con psutil, bucle de grabación y bloqueo |
| `monitor/db/` | Esquema, conexión y todas las consultas SQL |
| `monitor/reports/filtros.py` | Validación de los parámetros del usuario |
| `monitor/reports/calculos.py` | Acumuladores y grupos |
| `monitor/reports/modelo.py` | El informe por bandas |
| `monitor/api/servidor.py` | Rutas de Flask |
| `static/js/app.js` | Interfaz: botones, estados y mensajes |
| `static/js/graficos.js` | Gráficos |
| `static/js/renderers/pdf.js` | Modelo → PDF |
| `static/i18n/es.json` | Todos los textos |
| `static/css/marca.css` | Colores y fuente; también los usan los gráficos y el PDF |
| `demo/generar_datos.py` | Datos simulados |

## Equivalencias con JasperReports

| Jasper | Aquí | Dónde |
|---|---|---|
| `title` | Título, intervalo y datos del equipo | `bandaTitle` en `pdf.js` |
| `pageHeader` | Nombre del informe, equipo e intervalo en cada página | `bandaPageHeader` |
| `columnHeader` | Encabezado de columnas, repetido al cambiar de página | `tablasDetalle` (`headerRows`) |
| `groupHeader` | Fila con la hora o el día del grupo | `rotuloGrupo` |
| `detail` | Una línea numerada por tramo | `tablasDetalle` |
| `groupFooter` | Subtotal del grupo | `filaAgregada` |
| `pageFooter` | Fecha de generación y «Página X de Y» | `bandaPageFooter` |
| `summary` | Picos y totales. La tabla resumen va al principio y el total general, al final del detalle | `bandaSummary`, `tablasDetalle` |
| `noData` | Mensaje en pantalla; no se genera el PDF | `modelo.py`, `mostrarSinDatos` en `app.js` |
| `REPORT_COUNT` | Número de línea, que no se reinicia en cada grupo | `_construir_grupos` en `modelo.py` |
| Variables Sum, Count, Average, Highest, Lowest | Clase `Acumulador` | `calculos.py` |
| `resetType="Group"` / `"Report"` | Un acumulador nuevo por grupo / uno para todo el informe | `calculos.py` |
| Datos ordenados por la clave del grupo | `ORDER BY inicio`; `groupby` abre un grupo cada vez que cambia la clave | `consultas.py`, `calculos.py` |
| Parámetros `$P{}` | `:desde`, `:hasta` y `:tramo` | `consultas.py` |
| `$R{}` y ficheros de recursos | `t("clave")` y `es.json` | `textos.js` |
| JasperPrint (informe ya relleno) | Modelo JSON | `modelo.py` |
| JasperViewer (informe incrustado) | PDF dentro de la página | `index.html`, `app.js` |
| Exportador (informe externo) | Descarga del PDF | `exportar` en `app.js` |

## Criterios de la UD5

| Criterio | Cómo se cumple |
|---|---|
| 1. Estructura | Cabecera, columnas, detalle y pie con fecha y página: `pdf.js` |
| 2. Fuente de datos | Base SQLite propia. No se ha usado ningún asistente ni diseñador de informes: la plantilla está escrita en código |
| 3. Filtros | Intervalo de fechas y tamaño de línea. Se filtra en SQL: `filtros.py`, `consultas.py` |
| 4. Cálculos | Líneas numeradas, recuento de muestras, subtotales por hora o por día y total general: `calculos.py` |
| 5. Gráficos | CPU y RAM, y velocidad de red, con los mismos tramos que el detalle: `graficos.js` |
| 6. Librería de informes | pdfmake |
| 7. Integración | Vista previa, *Refrescar*, *Imprimir* y *Exportar PDF* desde la interfaz: `app.js` |

## Decisiones de diseño

- **Cada línea resume un tramo.** A una muestra cada 2 s, un día son 43.200 filas. El tramo automático es de 1, 5 o 15 minutos, o de 1 hora, según el intervalo. El máximo son 1000 líneas.
- **Los grupos son horas**, o días cuando cada línea ya es de una hora.
- **La media se calcula con las muestras, no con las medias de cada tramo.** Si un tramo tiene 3 muestras y otro 30, no pueden pesar igual. Por eso SQL devuelve sumas y recuentos, y se divide al final.
- **Los porcentajes no se suman.** CPU y RAM llevan media, máximo y mínimo. Los totales son de bytes transferidos.
- **Intervalo semiabierto** (`>= desde AND < hasta`): dos informes seguidos no repiten ni pierden muestras.
- **Fechas en UTC** dentro de la base. Se convierten a `Europe/Madrid` al agrupar por día y al mostrarlas.
- **Los huecos se ven.** Si el equipo estuvo apagado, la línea del gráfico se corta.
- **Solo graba un recolector a la vez**, gracias a un bloqueo del sistema operativo. Dos a la vez duplicarían los totales.
- **Flask** porque es síncrono, igual que SQLite, y basta para una aplicación local.

## Seguridad y privacidad

- El servidor solo escucha en `127.0.0.1` y rechaza peticiones dirigidas a otros dominios.
- Las consultas siempre llevan parámetros.
- `data/` está en `.gitignore`: los datos reales no se suben al repositorio.
- El PDF de datos reales **incluye el nombre del equipo**. La opción de anonimizar llega en la Fase 4.

## Límites conocidos

- Las muestras se borran a los 30 días (`DIAS_RETENCION`).
- La red y el disco solo cuentan dispositivos físicos, para no sumar dos veces una VPN o una partición.
- El primer y el último tramo pueden estar incompletos; la columna «Muestras» lo indica.
- En Windows no hay bloqueo entre recolectores.

## Próximas fases

1. ~~Informe de sesión completo~~
2. Almacenamiento, selector de secciones y plantillas
3. Marcas, objetivos, procesos e informe de incidente; GPU y temperaturas
4. Excel, CSV, HTML, JSON y Markdown; anonimizado; inglés y valenciano

## Licencias de terceros

Chart.js 4.6.3 y pdfmake 0.3.16 (MIT) y la fuente Ubuntu (Ubuntu Font Licence). Los textos están en `static/vendor/`.
