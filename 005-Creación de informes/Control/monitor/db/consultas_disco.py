"""Consultas SQL del almacenamiento. Mismas reglas que consultas.py."""

INSERTAR_ESCANEO = """
    INSERT INTO storage_scans (raiz, inicio, fin, bytes, archivos, sin_permiso)
    VALUES (:raiz, :inicio, :fin, :bytes, :archivos, :sin_permiso)
"""

INSERTAR_CARPETA = """
    INSERT INTO storage_nodes
        (escaneo_id, ruta, padre, bytes, archivos, bytes_propios, archivos_propios)
    VALUES (?, ?, ?, ?, ?, ?, ?)
"""

ESCANEOS = """
    SELECT id, raiz, inicio, fin, bytes, archivos, sin_permiso
    FROM storage_scans
    ORDER BY fin DESC, id DESC
"""

CARPETA = """
    SELECT ruta, padre, bytes, archivos, bytes_propios, archivos_propios
    FROM storage_nodes
    WHERE escaneo_id = :escaneo AND ruta = :ruta
"""

HIJAS = """
    SELECT ruta, padre, bytes, archivos, bytes_propios, archivos_propios
    FROM storage_nodes
    WHERE escaneo_id = :escaneo AND padre = :ruta
    ORDER BY bytes DESC, ruta
"""

# Carpetas que están dos niveles por debajo de :ruta.
NIETAS = """
    SELECT nieta.ruta, nieta.padre, nieta.bytes, nieta.archivos
    FROM storage_nodes AS nieta
    JOIN storage_nodes AS hija
      ON hija.escaneo_id = nieta.escaneo_id AND hija.ruta = nieta.padre
    WHERE nieta.escaneo_id = :escaneo AND hija.padre = :ruta
    ORDER BY nieta.bytes DESC, nieta.ruta
"""

BORRAR_ESCANEOS = "DELETE FROM storage_scans"


def guardar_escaneo(conexion, escaneo, carpetas):
    """Guarda el escaneo y sus carpetas. La primera carpeta es la raíz."""
    raiz = carpetas[0]
    cursor = conexion.execute(
        INSERTAR_ESCANEO, {**escaneo, "bytes": raiz.bytes, "archivos": raiz.archivos}
    )
    conexion.executemany(INSERTAR_CARPETA, (
        (cursor.lastrowid, c.ruta, c.padre.ruta if c.padre else None,
         c.bytes, c.archivos, c.bytes_propios, c.archivos_propios)
        for c in carpetas
    ))
    return cursor.lastrowid


def leer_escaneos(conexion):
    return [dict(fila) for fila in conexion.execute(ESCANEOS)]


def leer_carpeta(conexion, escaneo, ruta):
    fila = conexion.execute(CARPETA, {"escaneo": escaneo, "ruta": ruta}).fetchone()
    return dict(fila) if fila else None


def leer_hijas(conexion, escaneo, ruta):
    return [dict(f) for f in conexion.execute(HIJAS, {"escaneo": escaneo, "ruta": ruta})]


def leer_nietas(conexion, escaneo, ruta):
    return [dict(f) for f in conexion.execute(NIETAS, {"escaneo": escaneo, "ruta": ruta})]


def borrar_escaneos(conexion):
    conexion.execute(BORRAR_ESCANEOS)
