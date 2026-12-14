# Monitor del equipo con informes

Aplicación web **local** que registra el uso del ordenador (CPU, RAM, swap, disco y red), mide en qué carpetas se gasta el espacio y genera, a partir de esos datos, informes que se pueden ver, imprimir y exportar a PDF. Es el control de la UD5, «Creación de informes», de Desarrollo de interfaces (2.º DAM).

**Estado: Fase 2 terminada.** Hay tres plantillas de informe y un selector de secciones. Lo pendiente está al final.

## Instalar y arrancar

Probado en Ubuntu con Python 3.14.

```bash
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt

python -m monitor --demo     # con datos simulados
python -m monitor            # con los datos reales del equipo
```

Después se abre <http://127.0.0.1:8765>. No hace falta internet: las librerías están en `static/vendor/`. Con `--demo`, los datos simulados se crean de nuevo en cada arranque.

| Orden | Para qué sirve |
|---|---|
| `python -m monitor.collector` | Graba siempre, sin abrir la interfaz |
| `python -m unittest` | Tests del modelo, la API, el recolector y el escaneo |
| `node --test tests/renderizador.test.mjs` | Tests del formato y del PDF (solo si tienes Node) |

## Cómo funciona

```
psutil → recolector → SQLite → consulta con filtro → modelo del informe (JSON) → pdfmake → PDF
         (Python)              (SQL)                  (Python)                    (JavaScript)
```

1. El **recolector** toma una muestra cada 2 segundos y la guarda.
2. El **escáner** mide las carpetas cuando el usuario lo pide y guarda el resultado.
3. El usuario elige una plantilla o marca las secciones, y después los filtros que esas secciones necesitan.
4. La **API** valida los filtros y la base de datos devuelve solo lo pedido.
5. Python construye el **modelo del informe**: un JSON organizado por bandas, con todos los cálculos hechos.
6. JavaScript **da formato** al modelo: dibuja los gráficos con Chart.js y crea el PDF con pdfmake.

### Secciones y plantillas

Todas las secciones tienen la misma forma: `datos` (valores sueltos), `graficos` y `tablas`. Por eso el PDF se pinta con el mismo código para todas, y añadir una sección no obliga a tocarlo.

Una plantilla es solo una lista de secciones ya marcadas (`catalogo.py`):

| Plantilla | Secciones |
|---|---|
| Resumen de sesión | Equipo, resumen y detalle de todas las métricas |
| Métricas por separado | Equipo, CPU, RAM, red y disco, cada una con su gráfico y su tabla |
| Almacenamiento y evolución | Equipo, reparto por carpetas y cambios entre dos escaneos |

### Escaneo de carpetas

- Mide el espacio que ocupa cada archivo en el disco, como el comando `du`, y no abre ninguno.
- No sigue enlaces, no entra en otros discos y cuenta una sola vez los archivos con varios nombres.
- Si no puede leer una carpeta, sigue con las demás y anota cuántas ha saltado.
- Se guardan 4 niveles de carpetas (`PROFUNDIDAD_ESCANEO`). Lo más profundo se suma en el último nivel.

## Estructura

| Ruta | Contenido |
|---|---|
| `monitor/config.py` | Todos los ajustes: puerto, frecuencia, retención, zona horaria |
| `monitor/collector/` | Lectura con psutil, bucle de grabación y bloqueo |
| `monitor/storage_scan/` | Medición de carpetas y control del escaneo |
| `monitor/db/` | Esquema, conexión y todas las consultas SQL |
| `monitor/reports/catalogo.py` | Qué secciones y plantillas hay |
| `monitor/reports/filtros.py` | Validación de los parámetros del usuario |
| `monitor/reports/calculos.py` | Acumuladores y grupos |
| `monitor/reports/modelo.py` | Reúne las secciones en el modelo del informe |
| `monitor/reports/secciones_tiempo.py` | Resumen, CPU, RAM, red, disco y detalle |
| `monitor/reports/secciones_carpetas.py` | Almacenamiento y evolución |
| `monitor/api/servidor.py` | Rutas de Flask |
| `static/js/app.js` | Arranque, navegación y estado del recolector |
| `static/js/vistaInforme.js` | Pantalla de informes: filtros, vista previa, imprimir y exportar |
| `static/js/vistaAlmacenamiento.js` | Pantalla de escaneos y explorador de carpetas |
| `static/js/interfaz.js` | Utilidades comunes de las pantallas |
| `static/js/graficos.js` | Gráficos |
| `static/js/renderers/pdf.js` | Modelo → PDF |
| `static/i18n/es.json` | Todos los textos |
| `static/css/marca.css` | Colores y fuente; también los usan los gráficos y el PDF |
| `demo/generar_datos.py` | Datos simulados |

## Equivalencias con JasperReports

| Jasper | Aquí | Dónde |
|---|---|---|
| `title` | Título, alcance (intervalo o escaneo) y datos del equipo | `bandaTitle` y `portada` en `pdf.js` |
| `pageHeader` | Nombre del informe, equipo y alcance en cada página | `bandaPageHeader` |
| `columnHeader` | Encabezado de columnas, repetido al cambiar de página | `cabeceraColumnas` |
| `groupHeader` | Fila con la hora, el día, la carpeta o «Han crecido» | `rotuloGrupo` |
| `detail` | Líneas numeradas | `tablaPorGrupos` |
| `groupFooter` | Subtotal del grupo | `filaAgregada` |
| `pageFooter` | Fecha de generación y «Página X de Y» | `bandaPageFooter` |
| `summary` | Total general de cada tabla. La sección «Resumen» va al principio | `tablaPorGrupos`, `_resumen` en `secciones_tiempo.py` |
| `noData` | Mensaje en pantalla; no se genera el PDF. Si solo falta una sección, el informe lo dice en su sitio | `modelo.py`, `mostrarSinDatos` en `vistaInforme.js` |
| `printWhenExpression` | Casillas: una sección sin marcar no entra en el modelo | `catalogo.py`, `modelo.py` |
| `REPORT_COUNT` | Número de línea, que no se reinicia en cada grupo | `tabla_por_tramos` en `secciones_tiempo.py` |
| Variables Sum, Count, Average, Highest, Lowest | Clase `Acumulador`; en las carpetas, `sumar` | `calculos.py`, `secciones_carpetas.py` |
| `resetType="Group"` / `"Report"` | Un acumulador nuevo por grupo / uno para todo el informe | `calculos.py` |
| Datos ordenados por la clave del grupo | `ORDER BY inicio`; `groupby` abre un grupo cada vez que cambia la clave | `consultas.py`, `calculos.py` |
| Parámetros `$P{}` | `:desde`, `:hasta`, `:tramo` y `:escaneo` | `consultas.py`, `consultas_disco.py` |
| `$R{}` y ficheros de recursos | `t("clave")` y `es.json` | `textos.js` |
| JasperPrint (informe ya relleno) | Modelo JSON | `modelo.py` |
| JasperViewer (informe incrustado) | PDF dentro de la página | `index.html`, `vistaInforme.js` |
| Exportador (informe externo) | Descarga del PDF | `exportar` en `vistaInforme.js` |

## Criterios de la UD5

| Criterio | Cómo se cumple |
|---|---|
| 1. Estructura | Cabecera, columnas, detalle y pie con fecha y página: `pdf.js` |
| 2. Fuente de datos | Base SQLite propia. No se ha usado ningún asistente ni diseñador de informes: la plantilla está escrita en código |
| 3. Filtros | Secciones, intervalo de fechas, tamaño de línea y escaneos que se comparan. Se filtra en SQL: `filtros.py`, `consultas.py` |
| 4. Cálculos | Líneas numeradas, recuento de muestras y archivos, subtotales por hora, día o carpeta y total general: `calculos.py`, `secciones_carpetas.py` |
| 5. Gráficos | Líneas, sectores y barras, con los mismos datos que las tablas: `graficos.js` |
| 6. Librería de informes | pdfmake |
| 7. Integración | Vista previa, *Refrescar*, *Imprimir* y *Exportar PDF* desde la interfaz: `vistaInforme.js` |

## Decisiones de diseño

- **Cada línea resume un tramo.** A una muestra cada 2 s, un día son 43.200 filas. El tramo automático es de 1, 5 o 15 minutos, o de 1 hora, según el intervalo. El máximo son 1000 líneas.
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
- **Flask** porque es síncrono, igual que SQLite, y basta para una aplicación local.

## Seguridad y privacidad

- El servidor solo escucha en `127.0.0.1` y rechaza peticiones dirigidas a otros dominios.
- Las consultas siempre llevan parámetros.
- `data/` está en `.gitignore`: los datos reales no se suben al repositorio.
- El PDF de datos reales **incluye el nombre del equipo y, si hay escaneos, los nombres de tus carpetas**. La opción de anonimizar llega en la Fase 4.

## Límites conocidos

- Las muestras se borran a los 30 días (`DIAS_RETENCION`).
- La red y el disco solo cuentan dispositivos físicos, para no sumar dos veces una VPN o una partición.
- El primer y el último tramo pueden estar incompletos; la columna «Muestras» lo indica.
- En Windows no hay bloqueo entre recolectores.

## Próximas fases

1. ~~Informe de sesión completo~~
2. ~~Almacenamiento, selector de secciones y plantillas~~
3. Marcas, objetivos, procesos e informe de incidente; GPU y temperaturas
4. Excel, CSV, HTML, JSON y Markdown; anonimizado; inglés y valenciano

## Licencias de terceros

Chart.js 4.6.3 y pdfmake 0.3.16 (MIT) y la fuente Ubuntu (Ubuntu Font Licence). Los textos están en `static/vendor/`.
