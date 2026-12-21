"""Tareas de administración de la base de datos, desde la terminal.

    python -m monitor.admin copia            copia de seguridad (se puede con la aplicación abierta)
    python -m monitor.admin comprobar        integridad, claves foráneas y qué hay guardado
    python -m monitor.admin escaneos         lista los escaneos guardados
    python -m monitor.admin borrar-escaneo 3 borra un escaneo y sus carpetas
    python -m monitor.admin compactar        devuelve al disco el espacio de lo borrado
    python -m monitor.admin restaurar COPIA  sustituye la base por una copia

Todas actúan sobre data/monitor.db; con --base se elige otra (por ejemplo, data/demo.db).
Lo que cambia la base entera (compactar y restaurar) no se hace mientras se graba.
"""

import argparse
import shutil
import sqlite3
import sys
from datetime import datetime
from pathlib import Path

from monitor import config
from monitor.collector.bloqueo import hay_otro_grabando


class ErrorAdmin(Exception):
    """Un problema previsible, con un mensaje para quien administra."""


def conectar(ruta):
    """Abre la base con las claves foráneas activas (sin ellas no hay borrado en cascada).

    Raises:
        ErrorAdmin: Si el fichero no existe. No se crea uno vacío por error.
    """
    if not Path(ruta).is_file():
        raise ErrorAdmin(f"No existe la base {ruta}.")
    conexion = sqlite3.connect(ruta, timeout=10)
    conexion.execute("PRAGMA foreign_keys = ON")
    return conexion


def comprobar_integridad(ruta):
    """Devuelve una lista de problemas; vacía si la base está bien.

    Args:
        ruta (Path): Fichero de la base.

    Returns:
        list[str]: Lo que dicen ``PRAGMA integrity_check`` y ``PRAGMA foreign_key_check``.
    """
    with conectar(ruta) as conexion:
        problemas = [fila[0] for fila in conexion.execute("PRAGMA integrity_check") if fila[0] != "ok"]
        problemas += [f"clave foránea rota en {tabla}, fila {fila}"
                      for tabla, fila, *_ in conexion.execute("PRAGMA foreign_key_check")]
    return problemas


def copiar(ruta, destino=None):
    """Hace una copia de seguridad coherente, aunque la aplicación esté grabando.

    Usa la API de copia de SQLite, que copia la base tal como está en un instante,
    incluido lo que aún esté en el fichero -wal. Copiar el .db con ``cp`` mientras se
    graba podría dejar la copia a medias.

    Args:
        ruta (Path): Base que se copia.
        destino (Path | None): Fichero de la copia. Por defecto,
            ``data/copias/<base>-AAAA-MM-DD_HHMM.db``.

    Returns:
        Path: El fichero de la copia, ya comprobado.

    Raises:
        ErrorAdmin: Si el destino ya existe o la copia no pasa la comprobación.
    """
    if destino is None:
        marca = datetime.now().strftime("%Y-%m-%d_%H%M")
        destino = config.CARPETA_DATOS / "copias" / f"{Path(ruta).stem}-{marca}.db"
    destino = Path(destino)
    if destino.exists():
        raise ErrorAdmin(f"Ya existe {destino}. Elige otro nombre.")
    destino.parent.mkdir(parents=True, exist_ok=True)
    origen = conectar(ruta)
    copia = sqlite3.connect(destino)
    try:
        origen.backup(copia)
    finally:
        copia.close()
        origen.close()
    if problemas := comprobar_integridad(destino):
        raise ErrorAdmin(f"La copia {destino} no está bien: {problemas[0]}")
    return destino


def resumen(ruta):
    """Filas de cada tabla y fechas de la primera y la última muestra.

    Returns:
        dict: ``{"tablas": {nombre: filas}, "primera": epoch | None, "ultima": epoch | None}``.
    """
    with conectar(ruta) as conexion:
        tablas = [f[0] for f in conexion.execute(
            "SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%' ORDER BY name")]
        filas = {t: conexion.execute(f'SELECT COUNT(*) FROM "{t}"').fetchone()[0] for t in tablas}
        primera, ultima = conexion.execute("SELECT MIN(ts), MAX(ts) FROM samples_system").fetchone()
    return {"tablas": filas, "primera": primera, "ultima": ultima}


def leer_escaneos(ruta):
    """Escaneos guardados, del más antiguo al más nuevo.

    Returns:
        list[tuple]: ``(id, raiz, fin, bytes)`` de cada escaneo.
    """
    with conectar(ruta) as conexion:
        return conexion.execute("SELECT id, raiz, fin, bytes FROM storage_scans ORDER BY id").fetchall()


def borrar_escaneo(ruta, identificador):
    """Borra un escaneo; sus carpetas se borran en cascada.

    Raises:
        ErrorAdmin: Si no hay ningún escaneo con ese número.
    """
    with conectar(ruta) as conexion:
        if not conexion.execute("DELETE FROM storage_scans WHERE id = ?", (identificador,)).rowcount:
            raise ErrorAdmin(f"No hay ningún escaneo con el número {identificador}.")


def _exigir_sin_grabar(ruta):
    """La demostración tiene su propio bloqueo; cualquier otra base, el del recolector real."""
    bloqueo = config.BLOQUEO_DEMO if Path(ruta).resolve() == config.BD_DEMO.resolve() else config.FICHERO_BLOQUEO
    if hay_otro_grabando(bloqueo):
        raise ErrorAdmin("Se está grabando. Detén la grabación y cierra la aplicación antes.")


def compactar(ruta):
    """Reescribe la base sin el hueco que dejan los datos borrados (``VACUUM``).

    Returns:
        tuple[int, int]: Bytes antes y después.
    """
    _exigir_sin_grabar(ruta)
    antes = Path(ruta).stat().st_size
    conexion = conectar(ruta)
    try:
        conexion.execute("VACUUM")
    finally:
        conexion.close()
    return antes, Path(ruta).stat().st_size


def restaurar(ruta, copia):
    """Sustituye la base por una copia. La base actual se guarda antes con otro nombre.

    Returns:
        Path | None: Dónde ha quedado la base anterior (``None`` si no había).

    Raises:
        ErrorAdmin: Si se está grabando o la copia no está bien.
    """
    _exigir_sin_grabar(ruta)
    ruta, copia = Path(ruta), Path(copia)
    if problemas := comprobar_integridad(copia):
        raise ErrorAdmin(f"La copia {copia} no está bien: {problemas[0]}")
    anterior = None
    if ruta.exists():
        # Primero se vuelca el -wal en el .db, para que la copia de seguridad de la
        # base anterior quede completa en un solo fichero.
        conexion = conectar(ruta)
        conexion.execute("PRAGMA wal_checkpoint(TRUNCATE)")
        conexion.close()
        anterior = ruta.with_name(f"{ruta.stem}.antes-de-restaurar-{datetime.now():%Y-%m-%d_%H%M%S}.db")
        ruta.rename(anterior)
    for sobrante in (ruta.with_name(ruta.name + "-wal"), ruta.with_name(ruta.name + "-shm")):
        sobrante.unlink(missing_ok=True)  # de la base anterior: no valen para la copia
    shutil.copyfile(copia, ruta)
    return anterior


def _fecha(epoch):
    return datetime.fromtimestamp(epoch, config.ZONA).strftime("%d/%m/%Y %H:%M") if epoch else "–"


def main(argumentos=None):
    """Lee la orden de la terminal y la ejecuta.

    Args:
        argumentos (list[str] | None): Para las pruebas; por defecto, los de la terminal.

    Returns:
        int: 0 si ha ido bien y 1 si no (o si ``comprobar`` encuentra problemas).
    """
    lector = argparse.ArgumentParser(prog="python -m monitor.admin", description=__doc__.splitlines()[0])
    lector.add_argument("--base", type=Path, default=config.BD_REAL, help="base de datos (por defecto, data/monitor.db)")
    ordenes = lector.add_subparsers(dest="orden", required=True)
    ordenes.add_parser("copia", help="copia de seguridad").add_argument("destino", nargs="?", type=Path)
    ordenes.add_parser("comprobar", help="integridad y contenido")
    ordenes.add_parser("escaneos", help="lista los escaneos")
    ordenes.add_parser("borrar-escaneo", help="borra un escaneo").add_argument("id", type=int)
    ordenes.add_parser("compactar", help="recupera el espacio de lo borrado")
    ordenes.add_parser("restaurar", help="sustituye la base por una copia").add_argument("copia", type=Path)
    opciones = lector.parse_args(argumentos)

    try:
        if opciones.orden == "copia":
            destino = copiar(opciones.base, opciones.destino)
            print(f"Copia hecha y comprobada: {destino} ({destino.stat().st_size / 1e6:.1f} MB)")
        elif opciones.orden == "comprobar":
            problemas = comprobar_integridad(opciones.base)
            datos = resumen(opciones.base)
            print("Integridad: " + ("correcta" if not problemas else f"{len(problemas)} problemas"))
            for problema in problemas[:10]:
                print("  " + problema)
            print(f"Muestras del {_fecha(datos['primera'])} al {_fecha(datos['ultima'])}")
            for tabla, filas in datos["tablas"].items():
                print(f"  {tabla:18} {filas:>9} filas")
            return 1 if problemas else 0
        elif opciones.orden == "escaneos":
            escaneos = leer_escaneos(opciones.base)
            for numero, raiz, fin, tamano in escaneos:
                print(f"{numero:>4}  {_fecha(fin)}  {tamano / 1e9:8.1f} GB  {raiz}")
            if not escaneos:
                print("No hay escaneos guardados.")
        elif opciones.orden == "borrar-escaneo":
            borrar_escaneo(opciones.base, opciones.id)
            print(f"Escaneo {opciones.id} borrado, con sus carpetas.")
        elif opciones.orden == "compactar":
            antes, despues = compactar(opciones.base)
            print(f"Compactada: de {antes / 1e6:.1f} MB a {despues / 1e6:.1f} MB")
        elif opciones.orden == "restaurar":
            anterior = restaurar(opciones.base, opciones.copia)
            print(f"Restaurada desde {opciones.copia}.")
            if anterior:
                print(f"La base anterior está en {anterior}.")
    except ErrorAdmin as error:
        print(f"Error: {error}", file=sys.stderr)
        return 1
    return 0


if __name__ == "__main__":
    sys.exit(main())
