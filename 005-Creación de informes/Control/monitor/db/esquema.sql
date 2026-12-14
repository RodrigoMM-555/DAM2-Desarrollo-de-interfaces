-- Esquema de la Fase 1. Todas las marcas de tiempo son epoch en UTC (segundos).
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

-- Una sola fila con los datos del equipo, para la cabecera del informe.
CREATE TABLE IF NOT EXISTS equipo (
    id           INTEGER PRIMARY KEY CHECK (id = 1),
    nombre       TEXT    NOT NULL,
    sistema      TEXT    NOT NULL,
    procesador   TEXT    NOT NULL,
    nucleos      INTEGER NOT NULL,
    ram_bytes    INTEGER NOT NULL
);
