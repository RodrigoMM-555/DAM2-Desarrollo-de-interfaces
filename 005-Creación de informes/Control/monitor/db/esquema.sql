-- Esquema de la base de datos. Todas las marcas de tiempo son epoch en UTC (segundos).
-- Se guardan bytes y segundos, no velocidades: los bytes se pueden sumar sin error
-- y la velocidad se calcula después (bytes / segundos).

-- Porcentajes y cantidades en un instante. No se suman: media, máximo y mínimo.
CREATE TABLE IF NOT EXISTS samples_system (
    ts                INTEGER PRIMARY KEY,   -- la clave ya sirve de índice por fecha
    cpu_pct           REAL    NOT NULL,
    ram_usada_bytes   INTEGER NOT NULL,
    ram_total_bytes   INTEGER NOT NULL,
    swap_usada_bytes  INTEGER NOT NULL,
    swap_total_bytes  INTEGER NOT NULL,
    disco_usado_bytes INTEGER NOT NULL,
    disco_total_bytes INTEGER NOT NULL
);

-- Bytes movidos desde la muestra anterior. Estos sí se suman.
CREATE TABLE IF NOT EXISTS samples_net_disk (
    ts              INTEGER PRIMARY KEY REFERENCES samples_system(ts) ON DELETE CASCADE,
    segundos        REAL    NOT NULL,        -- tiempo real desde la muestra anterior
    bajada_bytes    INTEGER NOT NULL,
    subida_bytes    INTEGER NOT NULL,
    lectura_bytes   INTEGER NOT NULL,
    escritura_bytes INTEGER NOT NULL
);

-- GPU y temperaturas. NULL significa «no hay sensor o no se ha podido leer».
CREATE TABLE IF NOT EXISTS samples_sensors (
    ts          INTEGER PRIMARY KEY REFERENCES samples_system(ts) ON DELETE CASCADE,
    gpu_pct     REAL,
    gpu_ram_pct REAL,
    temp_gpu    REAL,                        -- grados Celsius
    temp_cpu    REAL
);

-- Procesos con más uso en cada toma, sumados por nombre (un navegador son decenas).
CREATE TABLE IF NOT EXISTS samples_process (
    ts         INTEGER NOT NULL,
    nombre     TEXT    NOT NULL,
    instancias INTEGER NOT NULL,             -- procesos con ese nombre
    cpu_pct    REAL    NOT NULL,             -- sobre el total del equipo: 100 = todos los núcleos
    ram_bytes  INTEGER NOT NULL,             -- memoria propia, sin la compartida
    PRIMARY KEY (ts, nombre)
) WITHOUT ROWID;
CREATE INDEX IF NOT EXISTS samples_process_nombre ON samples_process (nombre, ts);

-- Una sola fila con los datos del equipo, para la cabecera del informe.
CREATE TABLE IF NOT EXISTS equipo (
    id           INTEGER PRIMARY KEY CHECK (id = 1),
    nombre       TEXT    NOT NULL,
    sistema      TEXT    NOT NULL,
    procesador   TEXT    NOT NULL,
    nucleos      INTEGER NOT NULL,
    ram_bytes    INTEGER NOT NULL
);

-- Un escaneo terminado. Los que se cancelan o fallan no se guardan.
CREATE TABLE IF NOT EXISTS storage_scans (
    id           INTEGER PRIMARY KEY,
    raiz         TEXT    NOT NULL,           -- carpeta escaneada, ruta completa
    inicio       INTEGER NOT NULL,
    fin          INTEGER NOT NULL,
    bytes        INTEGER NOT NULL,
    archivos     INTEGER NOT NULL,
    sin_permiso  INTEGER NOT NULL            -- carpetas que no se han podido leer
);

-- Carpetas de cada escaneo, hasta la profundidad configurada.
-- Siempre se cumple: bytes = bytes_propios + suma de los bytes de sus hijas.
CREATE TABLE IF NOT EXISTS storage_nodes (
    escaneo_id       INTEGER NOT NULL REFERENCES storage_scans(id) ON DELETE CASCADE,
    ruta             TEXT    NOT NULL,       -- relativa a la raíz; '' es la propia raíz
    padre            TEXT,                   -- ruta de la carpeta que la contiene
    bytes            INTEGER NOT NULL,       -- con todo lo que hay dentro
    archivos         INTEGER NOT NULL,
    bytes_propios    INTEGER NOT NULL,       -- solo los archivos sueltos de la carpeta
    archivos_propios INTEGER NOT NULL,
    PRIMARY KEY (escaneo_id, ruta)
);
CREATE INDEX IF NOT EXISTS storage_nodes_padre ON storage_nodes (escaneo_id, padre);

-- Marca: un rato con nombre («Compilar el proyecto») para filtrar después por él.
CREATE TABLE IF NOT EXISTS marks (
    id      INTEGER PRIMARY KEY AUTOINCREMENT,
    nombre  TEXT    NOT NULL,
    inicio  INTEGER NOT NULL,
    fin     INTEGER                          -- NULL mientras está abierta
);
-- La propia base impide que haya dos marcas abiertas a la vez.
CREATE UNIQUE INDEX IF NOT EXISTS marks_una_abierta ON marks ((fin IS NULL)) WHERE fin IS NULL;

-- Objetivo: un límite que se vigila («RAM > 85 %») o un proceso que se sigue.
-- AUTOINCREMENT: el número de un objetivo borrado no se vuelve a usar.
CREATE TABLE IF NOT EXISTS goals (
    id      INTEGER PRIMARY KEY AUTOINCREMENT,
    metrica TEXT    NOT NULL CHECK (metrica IN ('cpu', 'ram', 'gpu', 'temp_cpu', 'proceso')),
    proceso TEXT,                            -- solo si metrica = 'proceso'
    limite  REAL,                            -- NULL: se sigue el proceso sin límite
    creado  INTEGER NOT NULL,
    CHECK ((metrica = 'proceso') = (proceso IS NOT NULL)),
    CHECK (limite IS NOT NULL OR metrica = 'proceso')
);

-- Cada vez que se supera un límite. Intervalo semiabierto: [inicio, fin).
CREATE TABLE IF NOT EXISTS goal_events (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    objetivo_id INTEGER NOT NULL REFERENCES goals(id) ON DELETE CASCADE,
    inicio      INTEGER NOT NULL,
    fin         INTEGER NOT NULL,
    maximo      REAL    NOT NULL
);
CREATE INDEX IF NOT EXISTS goal_events_inicio ON goal_events (inicio);
