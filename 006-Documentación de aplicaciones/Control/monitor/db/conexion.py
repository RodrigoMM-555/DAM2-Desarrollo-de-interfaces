"""Apertura de la base de datos SQLite."""

import sqlite3
from contextlib import contextmanager
from pathlib import Path

ESQUEMA = Path(__file__).with_name("esquema.sql")


@contextmanager
def abrir(ruta):
    """Abre la base, confirma los cambios si todo va bien y la cierra siempre.

    Cada hilo y cada petición abren su propia conexión: SQLite no permite
    compartir una misma conexión entre hilos.
    """
    Path(ruta).parent.mkdir(parents=True, exist_ok=True)
    conexion = sqlite3.connect(ruta, timeout=10)
    conexion.row_factory = sqlite3.Row
    # WAL permite leer (API) mientras otro proceso escribe (recolector).
    conexion.execute("PRAGMA journal_mode = WAL")
    conexion.execute("PRAGMA foreign_keys = ON")
    try:
        with conexion:  # commit al terminar, rollback si hay una excepción
            yield conexion
    finally:
        conexion.close()


def crear_esquema(ruta):
    """Crea las tablas que falten. Se puede llamar todas las veces que haga falta."""
    with abrir(ruta) as conexion:
        conexion.executescript(ESQUEMA.read_text(encoding="utf-8"))
