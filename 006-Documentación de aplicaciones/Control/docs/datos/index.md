---
titulo: "Modelo de datos"
producto: Monitor del equipo
version: "1.0"
destinatario: desarrolladores y administradores
ultima_revision: 2026-12-18
---

# Modelo de datos

Cómo y dónde guarda la aplicación lo que mide. Va dirigido a quien mantiene la aplicación o administra el equipo en el que corre. El detalle de cada campo está en el [diccionario de datos](diccionario.md), y lo que se guarda en el navegador, en [Datos del navegador](navegador.md).

## Dónde se guardan los datos {#ficheros}

Todo se guarda en una base de datos **SQLite**: un único fichero, sin servidor de base de datos. Está en la carpeta `data/` del proyecto, y la ruta se define en `monitor/config.py`:

| Fichero | Contenido |
|---|---|
| `data/monitor.db` | Datos reales del equipo (`python -m monitor`) |
| `data/demo.db` | Datos simulados (`python -m monitor --demo`). **Se borran y se vuelven a crear en cada arranque** |
| `data/*.db-wal`, `data/*.db-shm` | Ficheros de trabajo de SQLite en modo WAL. Forman parte de la base mientras la aplicación está abierta: no se borran a mano |
| `data/recolector.lock`, `data/demo.lock` | Bloqueos que impiden que graben dos recolectores a la vez. Están vacíos |

La base real y la de demostración son ficheros distintos, así que nunca se mezclan. `data/` está en `.gitignore`, porque el repositorio es público y los datos son del equipo de quien lo usa.

**La base se crea sola.** Al arrancar, `crear_esquema()` (en `monitor/db/conexion.py`) ejecuta `monitor/db/esquema.sql`, que solo usa `CREATE TABLE IF NOT EXISTS`. Si el fichero no existe, se crea vacío.

**Cada conexión** se abre con dos opciones:

- `PRAGMA journal_mode = WAL`, para que la interfaz pueda leer mientras el recolector escribe.
- `PRAGMA foreign_keys = ON`. SQLite no comprueba las claves foráneas si no se le pide en cada conexión, y sin esto los `ON DELETE CASCADE` no harían nada.

## Convenciones {#convenciones}

| Regla | Por qué |
|---|---|
| Las fechas son **epoch en UTC**, en segundos (`INTEGER`) | Se ordenan y se restan sin problemas, y el cambio de hora no duplica ni pierde horas. Se pasan a `Europe/Madrid` solo al agrupar por día y al mostrarlas |
| Las cantidades se guardan en **bytes** y **segundos**, nunca como velocidades | Los bytes se pueden sumar sin error. La velocidad se calcula al final (bytes ÷ segundos) |
| Los porcentajes (`*_pct`) van de 0 a 100 | El 100 % de CPU es **todo el procesador**, no un núcleo |
| `NULL` en un sensor significa «no hay sensor o no se pudo leer» | No es lo mismo que 0: un 0 bajaría la media |
| Los intervalos son **semiabiertos**, `[inicio, fin)` | Dos intervalos seguidos no comparten ningún segundo |
| Los nombres de las tablas están en inglés y los de los campos, en español | Es como quedó al crear el proyecto. Se mantiene así para no romper las bases ya existentes |

## Diagrama entidad-relación {#diagrama-er}

<script src="../assets/vendor/mermaid/mermaid.min.js"></script>

Las líneas **continuas** son claves foráneas que SQLite comprueba. Las **discontinuas** son relaciones que usa la aplicación, pero que la base no impone: van por tiempo o por nombre, no por clave.

### Muestras del equipo {#diagrama-muestras}

```mermaid
erDiagram
    accTitle: Diagrama entidad-relación de las muestras del equipo
    accDescr: samples_system, con clave ts, tiene una fila en samples_net_disk y otra en samples_sensors con la misma ts, unidas por clave foránea. samples_process guarda los procesos de cada toma, cada 5 segundos, y se relaciona con samples_system solo por tiempo, sin clave foránea. equipo es una tabla de una sola fila sin relaciones.
    samples_system ||--|| samples_net_disk : "misma ts"
    samples_system ||--|| samples_sensors : "misma ts"
    samples_system ||..o{ samples_process : "toma cada 5 s, sin FK"

    samples_system {
        INTEGER ts PK "epoch UTC"
        REAL cpu_pct
        INTEGER ram_usada_bytes
        INTEGER ram_total_bytes
        INTEGER swap_usada_bytes
        INTEGER swap_total_bytes
        INTEGER disco_usado_bytes
        INTEGER disco_total_bytes
    }
    samples_net_disk {
        INTEGER ts PK, FK
        REAL segundos
        INTEGER bajada_bytes
        INTEGER subida_bytes
        INTEGER lectura_bytes
        INTEGER escritura_bytes
    }
    samples_sensors {
        INTEGER ts PK, FK
        REAL gpu_pct "NULL sin sensor"
        REAL gpu_ram_pct
        REAL temp_gpu
        REAL temp_cpu
    }
    samples_process {
        INTEGER ts PK
        TEXT nombre PK
        INTEGER instancias
        REAL cpu_pct
        INTEGER ram_bytes
    }
    equipo {
        INTEGER id PK "siempre 1"
        TEXT nombre
        TEXT sistema
        TEXT procesador
        INTEGER nucleos
        INTEGER ram_bytes
    }
```

`equipo` no se relaciona con nada: tiene una sola fila, con los datos del equipo para la cabecera del informe.

### Marcas y objetivos {#diagrama-objetivos}

`samples_system` y `samples_process` son las tablas del diagrama anterior. Aquí solo se ve cómo se relacionan con las marcas y los objetivos.

```mermaid
erDiagram
    accTitle: Diagrama entidad-relación de las marcas y los objetivos
    accDescr: Un objetivo de goals tiene cero o más eventos en goal_events, unidos por objetivo_id con clave foránea. Un objetivo de proceso se relaciona por nombre, sin clave foránea, con samples_process. Una marca de marks abarca las muestras de samples_system cuyo ts está entre su inicio y su fin, sin clave foránea.
    direction LR
    goals ||--o{ goal_events : "objetivo_id"
    goals |o..o{ samples_process : "proceso = nombre"
    marks }o..o{ samples_system : "inicio <= ts < fin"

    marks {
        INTEGER id PK
        TEXT nombre
        INTEGER inicio
        INTEGER fin "NULL si abierta"
    }
    goals {
        INTEGER id PK
        TEXT metrica
        TEXT proceso "solo si metrica = proceso"
        REAL limite "NULL: solo seguir"
        INTEGER creado
    }
    goal_events {
        INTEGER id PK
        INTEGER objetivo_id FK
        INTEGER inicio
        INTEGER fin
        REAL maximo
    }
```

### Almacenamiento {#diagrama-almacenamiento}

```mermaid
erDiagram
    accTitle: Diagrama entidad-relación del almacenamiento
    accDescr: Un escaneo de storage_scans tiene una o más carpetas en storage_nodes, unidas por escaneo_id con clave foránea. Cada carpeta apunta a la que la contiene con el campo padre, que coincide con la ruta de otra carpeta del mismo escaneo, sin clave foránea.
    direction LR
    storage_scans ||--|{ storage_nodes : "escaneo_id"
    storage_nodes |o..o{ storage_nodes : "padre = ruta"

    storage_scans {
        INTEGER id PK
        TEXT raiz "ruta completa"
        INTEGER inicio
        INTEGER fin
        INTEGER bytes
        INTEGER archivos
        INTEGER sin_permiso
    }
    storage_nodes {
        INTEGER escaneo_id PK, FK
        TEXT ruta PK "relativa a raiz"
        TEXT padre "NULL en la raiz"
        INTEGER bytes
        INTEGER archivos
        INTEGER bytes_propios
        INTEGER archivos_propios
    }
```

## Relaciones e integridad {#relaciones}

| Relación | Tipo | Qué pasa al borrar |
|---|---|---|
| `samples_net_disk.ts` → `samples_system.ts` | 1 : 1, clave foránea | `ON DELETE CASCADE`: al borrar una muestra se borran sus bytes de red y disco |
| `samples_sensors.ts` → `samples_system.ts` | 1 : 1, clave foránea | `ON DELETE CASCADE` |
| `goal_events.objetivo_id` → `goals.id` | 1 : N, clave foránea | `ON DELETE CASCADE`: al borrar un objetivo se borran sus eventos |
| `storage_nodes.escaneo_id` → `storage_scans.id` | 1 : N, clave foránea | `ON DELETE CASCADE`: al borrar un escaneo se borran sus carpetas |
| `storage_nodes (escaneo_id, padre)` → `storage_nodes (escaneo_id, ruta)` | Árbol, **sin** clave foránea | Las carpetas de un escaneo se guardan y se borran todas juntas, así que no hace falta |
| `samples_process.ts` ↔ `samples_system.ts` | Por tiempo, **sin** clave foránea | Los procesos se toman cada 5 s y las muestras cada 2 s, así que no siempre coinciden. Además se borran antes (7 días frente a 30) |
| `goals.proceso` ↔ `samples_process.nombre` | Por nombre, **sin** clave foránea | Un objetivo puede vigilar un programa que todavía no se ha grabado nunca |
| `marks (inicio, fin)` ↔ cualquier `ts` | Por intervalo, **sin** clave foránea | Una marca es solo un filtro de tiempo: borrarla no borra ninguna muestra |

**Reglas que impone la propia base**, y no solo el código:

- **Solo puede haber una marca abierta.** Lo garantiza el índice único parcial `marks_una_abierta`. Un segundo `INSERT` con `fin` a `NULL` falla.
- **Coherencia de los objetivos** (`CHECK` en `goals`):
  - `metrica` solo admite `cpu`, `ram`, `gpu`, `temp_cpu` o `proceso`;
  - `proceso` se rellena si y solo si `metrica = 'proceso'`;
  - un objetivo sin `limite` solo puede ser de proceso.
- **Una sola fila en `equipo`**: `CHECK (id = 1)`. Cada arranque del recolector la reemplaza (`INSERT OR REPLACE`).
- **Una muestra por segundo**: `ts` es la clave primaria. El recolector usa `INSERT OR IGNORE`, así que una muestra repetida no da error ni se duplica.
- **`AUTOINCREMENT` en `marks`, `goals` y `goal_events`**: el número de una fila borrada no se vuelve a usar. Así, un informe antiguo que nombraba «el objetivo 3» no pasa a referirse a otro.

**Reglas que comprueba el código** antes de escribir (`monitor/api/rutas_objetivos.py`):

- los nombres de marca y de proceso no pueden estar vacíos: los espacios repetidos se juntan en uno y lo que pase de 60 caracteres se recorta;
- el límite es mayor que 0 y menor que 100, o que 110 en la temperatura;
- hay como mucho 20 objetivos;
- no se repite un objetivo igual.

## Índices {#indices}

| Índice | Columnas | Para qué consulta |
|---|---|---|
| Clave primaria de `samples_*` | `ts` | Todas las consultas por intervalo (`ts >= :desde AND ts < :hasta`) |
| `samples_process_nombre` | `nombre, ts` | Evolución de **un** proceso (informe de seguimiento, objetivos de proceso) |
| `storage_nodes_padre` | `escaneo_id, padre` | Subcarpetas de una carpeta, en el explorador y en el informe de almacenamiento |
| `goal_events_inicio` | `inicio` | Eventos que coinciden con un intervalo (sección «Picos y eventos» del informe) |
| `marks_una_abierta` | `(fin IS NULL)`, parcial | No es para consultar: impide dos marcas abiertas |

`samples_process` es `WITHOUT ROWID`: la tabla se guarda ordenada por su clave `(ts, nombre)` y no necesita un índice aparte para buscar por tiempo.

## Ciclo de vida de los datos {#ciclo-de-vida}

| Datos | Se crean | Se borran |
|---|---|---|
| `samples_system`, `samples_net_disk`, `samples_sensors` | Cada 2 s, mientras se graba | Automáticamente a los **30 días** (`DIAS_RETENCION`) |
| `samples_process` | Cada 5 s, mientras se graba: los 15 que más CPU usan, los 15 que más RAM usan y los que se siguen como objetivo | Automáticamente a los **7 días** (`DIAS_RETENCION_PROCESOS`) |
| `goal_events` | Cuando se supera un límite. Dos superaciones separadas por 15 s o menos alargan el mismo evento | Automáticamente a los **30 días**, y con su objetivo |
| `equipo` | Al empezar a grabar | Se reemplaza en cada arranque |
| `marks`, `goals` | Desde *Marcas y objetivos* | Solo cuando el usuario los borra |
| `storage_scans`, `storage_nodes` | Al terminar un escaneo. Los cancelados no se guardan | **Nunca de forma automática**, y la interfaz no permite borrarlos: es una tarea de administración |

El borrado automático lo hace el recolector una vez por hora (`limpiar()` en `monitor/collector/recolector.py`), mientras graba. Si no se graba, no se borra nada: los datos antiguos se quedan hasta que se vuelva a grabar. Los días de retención se cambian en `monitor/config.py`.

### Cuánto ocupa {#tamano}

Medido sobre la base de demostración (24 horas simuladas):

| Datos | Por fila | Por día grabando sin parar |
|---|---|---|
| Muestras (`samples_system` + `samples_net_disk` + `samples_sensors`) | unos 130 bytes | unos **5,5 MB** (43.200 muestras) |
| Procesos (`samples_process` + su índice) | unos 57 bytes | unos **20 MB** con 20–25 procesos por toma (17.280 tomas) |

Grabando las 24 horas, la base se estabiliza en unos **300 MB**: 30 días de muestras (~165 MB) y 7 de procesos (~140 MB). Grabando solo las horas de trabajo, ocupa bastante menos. SQLite no devuelve al disco el espacio de lo que borra, sino que lo reutiliza. Para recuperarlo hay que compactar la base.

## Datos personales y anonimizado {#datos-personales}

Los datos no salen del equipo: el servidor solo escucha en `127.0.0.1`, la página no carga nada de fuera y `data/` no se sube al repositorio. Aun así, la base guarda información que identifica a la persona o a su trabajo:

| Dato | Dónde | Qué revela |
|---|---|---|
| Nombre del equipo | `equipo.nombre` | Suele llevar el nombre de la persona |
| Carpetas escaneadas | `storage_scans.raiz`, `storage_nodes.ruta` | La carpeta personal (`/home/usuario`) y los nombres de sus carpetas |
| Programas usados | `samples_process.nombre`, `goals.proceso` | Qué programas usa y cuándo |
| Nombres de las marcas | `marks.nombre` | Texto libre: lo que la persona estaba haciendo |

**Anonimizar** (en *Informe*) cambia el nombre del equipo por «equipo», el usuario por «usuario» y la carpeta personal por `~`. Lo hace en el servidor, sobre el modelo del informe y antes de exportarlo (`monitor/reports/anonimizar.py`), así que se aplica a todos los formatos. **La base no cambia**: el anonimizado protege lo que se comparte, no lo que se guarda. Los nombres de programas y de marcas no se tocan, porque sin ellos el informe no sirve. Hay que revisarlos antes de compartir un informe.

Para borrar de verdad los datos, se borra el fichero de la base con la aplicación cerrada.

## Evolución del esquema {#evolucion}

La aplicación **no tiene migraciones versionadas**. `esquema.sql` solo crea lo que falta (`CREATE TABLE IF NOT EXISTS`), y `PRAGMA user_version` vale 0. Esto tiene tres consecuencias:

- Una **tabla o un índice nuevos** sí llegan a las bases que ya existen: se crean en el siguiente arranque.
- Una **columna nueva** o un cambio en una columna **no** llegan: la tabla ya existe y no se vuelve a crear. Con la base real habría que borrarla o modificarla a mano. La de demostración no tiene el problema, porque se rehace en cada arranque.
- Nada registra qué versión del esquema tiene cada base.

Si el esquema fuera a cambiar, lo indicado sería numerar las versiones con `PRAGMA user_version` y guardar cada cambio en su propio fichero (`migraciones/002_añadir_columna.sql`). Al arrancar, la aplicación aplicaría en orden los que falten, como hacen Flyway o Liquibase, y el cambio, la migración y este diccionario se revisarían en el mismo commit.
