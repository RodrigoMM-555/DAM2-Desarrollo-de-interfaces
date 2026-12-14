"""Ajustes de la aplicación, todos en un único sitio."""

from pathlib import Path
from zoneinfo import ZoneInfo

RAIZ = Path(__file__).resolve().parent.parent
CARPETA_DATOS = RAIZ / "data"

# La base real y la de demostración son ficheros distintos: nunca se mezclan.
BD_REAL = CARPETA_DATOS / "monitor.db"
BD_DEMO = CARPETA_DATOS / "demo.db"
FICHERO_BLOQUEO = CARPETA_DATOS / "recolector.lock"

# El servidor solo escucha en la propia máquina.
HOST = "127.0.0.1"
PUERTO = 8765

# Recolector
SEGUNDOS_ENTRE_MUESTRAS = 2
DIAS_RETENCION = 30  # las muestras más antiguas se borran

# Las fechas se guardan en UTC y solo se convierten a esta zona al agrupar
# por día y al mostrarlas.
NOMBRE_ZONA = "Europe/Madrid"
ZONA = ZoneInfo(NOMBRE_ZONA)

# Informe
MAX_LINEAS_DETALLE = 1000
