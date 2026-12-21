"""Consultas SQL de los procesos. Mismas reglas que consultas.py."""

INSERTAR = """
    INSERT OR IGNORE INTO samples_process (ts, nombre, instancias, cpu_pct, ram_bytes)
    VALUES (:ts, :nombre, :instancias, :cpu_pct, :ram_bytes)
"""

# Veces que se han mirado los procesos en el intervalo.
TOMAS = """
    SELECT COUNT(DISTINCT ts) AS tomas
    FROM samples_process
    WHERE ts >= :desde AND ts < :hasta
"""

# La media se divide entre TODAS las tomas, no solo entre las que incluyen al proceso:
# si en una toma no estaba entre los primeros, su uso era casi 0 y cuenta como 0.
RESUMEN = """
    SELECT nombre,
           MAX(instancias)                AS instancias,
           SUM(cpu_pct) / :tomas          AS cpu_media,
           MAX(cpu_pct)                   AS cpu_max,
           1.0 * SUM(ram_bytes) / :tomas  AS ram_media_bytes,
           MAX(ram_bytes)                 AS ram_max_bytes
    FROM samples_process
    WHERE ts >= :desde AND ts < :hasta
    GROUP BY nombre
    ORDER BY cpu_media DESC, nombre
"""

# Evolución de un proceso, por tramos. La subconsulta cuenta las tomas de cada tramo.
TRAMOS = """
    SELECT tomas.inicio                              AS inicio,
           tomas.tomas                               AS tomas,
           COALESCE(SUM(p.cpu_pct), 0)               AS cpu_suma,
           COALESCE(MAX(p.cpu_pct), 0)               AS cpu_max,
           COALESCE(SUM(p.ram_bytes), 0)             AS ram_suma,
           COALESCE(MAX(p.ram_bytes), 0)             AS ram_max,
           COALESCE(MAX(p.instancias), 0)            AS instancias
    FROM (
        SELECT ts - ts % :tramo AS inicio, COUNT(DISTINCT ts) AS tomas
        FROM samples_process
        WHERE ts >= :desde AND ts < :hasta
        GROUP BY inicio
    ) AS tomas
    LEFT JOIN samples_process AS p
      ON p.nombre = :nombre AND p.ts >= :desde AND p.ts < :hasta
     AND p.ts - p.ts % :tramo = tomas.inicio
    GROUP BY tomas.inicio
    ORDER BY tomas.inicio
"""

NOMBRES = "SELECT DISTINCT nombre FROM samples_process ORDER BY nombre"

BORRAR_ANTIGUOS = "DELETE FROM samples_process WHERE ts < :limite"


def guardar(conexion, ts, procesos):
    conexion.executemany(INSERTAR, ({"ts": ts, **p} for p in procesos))


def leer_resumen(conexion, desde, hasta):
    """Uso medio y máximo de cada proceso, del que más CPU usa al que menos."""
    parametros = {"desde": desde, "hasta": hasta}
    tomas = conexion.execute(TOMAS, parametros).fetchone()["tomas"]
    if not tomas:
        return []
    return [dict(f) for f in conexion.execute(RESUMEN, {**parametros, "tomas": tomas})]


def leer_tramos(conexion, nombre, desde, hasta, tramo):
    parametros = {"nombre": nombre, "desde": desde, "hasta": hasta, "tramo": tramo}
    return [dict(f) for f in conexion.execute(TRAMOS, parametros)]


def leer_nombres(conexion):
    return [f["nombre"] for f in conexion.execute(NOMBRES)]


def borrar_anteriores_a(conexion, limite):
    conexion.execute(BORRAR_ANTIGUOS, {"limite": limite})
