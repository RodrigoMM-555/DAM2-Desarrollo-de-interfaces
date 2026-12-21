"""Ajustes de la aplicación, todos en un único sitio."""

from pathlib import Path
from zoneinfo import ZoneInfo

RAIZ = Path(__file__).resolve().parent.parent
CARPETA_DATOS = RAIZ / "data"

# La base real y la de demostración son ficheros distintos: nunca se mezclan.
BD_REAL = CARPETA_DATOS / "monitor.db"
BD_DEMO = CARPETA_DATOS / "demo.db"
FICHERO_BLOQUEO = CARPETA_DATOS / "recolector.lock"
BLOQUEO_DEMO = CARPETA_DATOS / "demo.lock"

# Ayuda generada con «mkdocs build» a partir de docs/. Se sirve en /ayuda/.
CARPETA_AYUDA = RAIZ / "site"

# El servidor solo escucha en la propia máquina.
HOST = "127.0.0.1"
PUERTO = 8765

# Recolector
SEGUNDOS_ENTRE_MUESTRAS = 2
SEGUNDOS_ENTRE_PROCESOS = 5
MAX_PROCESOS = 15           # se guardan los 15 que más CPU usan y los 15 que más RAM
DIAS_RETENCION = 30         # las muestras más antiguas se borran
DIAS_RETENCION_PROCESOS = 7  # los procesos ocupan mucho más: se guardan menos días
SEGUNDOS_REPOSO_GPU = 30    # pausa entre lecturas cuando la GPU no trabaja

# Objetivos y marcas
SEGUNDOS_FIN_EVENTO = 15    # si se vuelve a superar antes, sigue siendo el mismo evento
MAX_OBJETIVOS = 20
MAX_LARGO_NOMBRE = 60

# Vista en vivo
MINUTOS_EN_VIVO = 5

# Las fechas se guardan en UTC y solo se convierten a esta zona al agrupar
# por día y al mostrarlas.
NOMBRE_ZONA = "Europe/Madrid"
ZONA = ZoneInfo(NOMBRE_ZONA)

# Informe
MAX_LINEAS_DETALLE = 1000

# Almacenamiento
PROFUNDIDAD_ESCANEO = 4  # niveles de carpetas que se guardan (mínimo 2)
MAX_GRUPOS_CARPETAS = 8  # carpetas con apartado propio; el resto va a «Otras»
MAX_FILAS_CARPETAS = 8   # líneas por grupo; el resto se suma en una línea
MAX_CAMBIOS = 15         # carpetas que más han crecido o encogido
