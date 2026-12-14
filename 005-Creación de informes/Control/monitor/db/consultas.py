"""Todas las consultas SQL de la aplicación.

Reglas: siempre con parámetros (:nombre), nunca concatenando texto, sin SELECT *
y con intervalos semiabiertos (ts >= inicio AND ts < fin).
"""

INSERTAR_SISTEMA = """
    INSERT OR IGNORE INTO samples_system
        (ts, cpu_pct, ram_usada_bytes, ram_total_bytes, swap_usada_bytes,
         swap_total_bytes, disco_usado_bytes, disco_total_bytes)
    VALUES
        (:ts, :cpu_pct, :ram_usada_bytes, :ram_total_bytes, :swap_usada_bytes,
         :swap_total_bytes, :disco_usado_bytes, :disco_total_bytes)
"""

INSERTAR_RED_DISCO = """
    INSERT OR IGNORE INTO samples_net_disk
        (ts, segundos, bajada_bytes, subida_bytes, lectura_bytes, escritura_bytes)
    VALUES
        (:ts, :segundos, :bajada_bytes, :subida_bytes, :lectura_bytes, :escritura_bytes)
"""

GUARDAR_EQUIPO = """
    INSERT OR REPLACE INTO equipo (id, nombre, sistema, procesador, nucleos, ram_bytes)
    VALUES (1, :nombre, :sistema, :procesador, :nucleos, :ram_bytes)
"""

# Agrupa las muestras en tramos de :tramo segundos. Devuelve SUMAS y RECUENTOS,
# no medias: así los subtotales y el total se calculan sumando sumas y dividiendo
# al final, que da lo mismo que calcularlos con las muestras originales.
# (s.ts - s.ts % :tramo) es el comienzo del tramo al que pertenece la muestra.
TRAMOS = """
    SELECT
        s.ts - s.ts % :tramo AS inicio,
        COUNT(s.ts)          AS muestras,

        SUM(s.cpu_pct)       AS cpu_suma,
        MAX(s.cpu_pct)       AS cpu_max,
        MIN(s.cpu_pct)       AS cpu_min,

        SUM(100.0 * s.ram_usada_bytes / s.ram_total_bytes) AS ram_suma,
        MAX(100.0 * s.ram_usada_bytes / s.ram_total_bytes) AS ram_max,
        MIN(100.0 * s.ram_usada_bytes / s.ram_total_bytes) AS ram_min,

        SUM(n.segundos)        AS segundos,
        SUM(n.bajada_bytes)    AS bajada_bytes,
        SUM(n.subida_bytes)    AS subida_bytes,
        SUM(n.lectura_bytes)   AS lectura_bytes,
        SUM(n.escritura_bytes) AS escritura_bytes
    FROM samples_system AS s
    JOIN samples_net_disk AS n ON n.ts = s.ts
    WHERE s.ts >= :desde AND s.ts < :hasta
    GROUP BY inicio
    ORDER BY inicio
"""

# Ocupación del disco y swap al final del intervalo.
ULTIMA_OCUPACION = """
    SELECT disco_usado_bytes, disco_total_bytes, swap_usada_bytes, swap_total_bytes
    FROM samples_system
    WHERE ts >= :desde AND ts < :hasta
    ORDER BY ts DESC
    LIMIT 1
"""

DATOS_DISPONIBLES = """
    SELECT COUNT(ts) AS muestras, MIN(ts) AS primera, MAX(ts) AS ultima
    FROM samples_system
"""

EQUIPO = "SELECT nombre, sistema, procesador, nucleos, ram_bytes FROM equipo WHERE id = 1"

# samples_net_disk se limpia sola gracias a ON DELETE CASCADE.
BORRAR_ANTIGUAS = "DELETE FROM samples_system WHERE ts < :limite"


def guardar_muestra(conexion, muestra):
    """Guarda las dos mitades de una muestra en la misma transacción."""
    conexion.execute(INSERTAR_SISTEMA, muestra)
    conexion.execute(INSERTAR_RED_DISCO, muestra)


def guardar_equipo(conexion, equipo):
    conexion.execute(GUARDAR_EQUIPO, equipo)


def leer_tramos(conexion, desde, hasta, tramo):
    parametros = {"desde": desde, "hasta": hasta, "tramo": tramo}
    return [dict(fila) for fila in conexion.execute(TRAMOS, parametros)]


def leer_ocupacion(conexion, desde, hasta):
    fila = conexion.execute(ULTIMA_OCUPACION, {"desde": desde, "hasta": hasta}).fetchone()
    return dict(fila) if fila else None


def leer_disponibles(conexion):
    return dict(conexion.execute(DATOS_DISPONIBLES).fetchone())


def leer_equipo(conexion):
    fila = conexion.execute(EQUIPO).fetchone()
    return dict(fila) if fila else None


def borrar_anteriores_a(conexion, limite):
    return conexion.execute(BORRAR_ANTIGUAS, {"limite": limite}).rowcount
