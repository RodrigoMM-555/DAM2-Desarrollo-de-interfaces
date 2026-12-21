"""Genera datos simulados para probar y enseñar la aplicación.

    python -m demo.generar_datos

Crea data/demo.db con 24 horas que terminan ahora. Lo que pasa en esas horas está
explicado en simulador.py.

También crea dos escaneos de carpetas, con 14 días de diferencia, para comparar:
crecen las máquinas virtuales y los vídeos, se vacía la papelera y hay un
proyecto nuevo.

La semilla es fija: con la misma hora final salen siempre los mismos datos.
"""

import argparse
import random
import time
from pathlib import Path

from demo.simulador import EQUIPO_DEMO, HORA, MB, apagado, simular_muestra, simular_procesos
from monitor import config
from monitor.collector.recolector import guardar_procesos
from monitor.collector.vigilante import Vigilante, medidas_del_equipo
from monitor.db import consultas, consultas_disco, consultas_objetivos, consultas_procesos
from monitor.db.conexion import abrir, crear_esquema
from monitor.storage_scan.medidor import Carpeta

# Carpeta → (MB hace 14 días, MB ahora). Solo se escriben las que tienen archivos.
CARPETAS_DEMO = {
    "Documentos": (340, 355),
    "Documentos/Apuntes": (1850, 2100),
    "Documentos/Facturas": (120, 124),
    "Proyectos": (15, 15),
    "Proyectos/tienda-web": (2400, 2950),
    "Proyectos/app-movil": (6800, 9200),
    "Proyectos/monitor": (0, 640),
    "Proyectos/practicas-java": (780, 780),
    "Vídeos": (2200, 2200),
    "Vídeos/Grabaciones": (18500, 31200),
    "Vídeos/Tutoriales": (9400, 9400),
    "Máquinas virtuales": (4, 4),
    "Máquinas virtuales/Windows": (42000, 48500),
    "Máquinas virtuales/Debian": (12300, 12300),
    "Descargas": (7600, 5100),
    "Descargas/Instaladores": (5200, 3900),
    "Imágenes": (900, 930),
    "Imágenes/Cámara": (14200, 14900),
    "Imágenes/Capturas": (640, 710),
    "Música": (8100, 8100),
    ".cache": (350, 410),
    ".cache/navegador": (1900, 2600),
    ".cache/pip": (820, 1150),
    ".local": (90, 95),
    ".local/Papelera": (11800, 300),
    ".local/Steam": (27500, 27500),
    ".config": (410, 425),
    "Escritorio": (260, 310),
    "Plantillas": (2, 2),
    "": (35, 38),
}


def simular_escaneo(conexion, indice, fin):
    """Construye el árbol de carpetas a partir de CARPETAS_DEMO y lo guarda."""
    carpetas = {"": Carpeta("", None, 0)}
    for ruta in sorted(CARPETAS_DEMO):
        if ruta and CARPETAS_DEMO[ruta][indice]:
            padre = carpetas[ruta.rpartition("/")[0]]
            carpetas[ruta] = Carpeta(ruta, padre, padre.nivel + 1)
    for ruta, carpeta in reversed(carpetas.items()):
        carpeta.bytes_propios = CARPETAS_DEMO[ruta][indice] * MB
        carpeta.archivos_propios = 1 + CARPETAS_DEMO[ruta][indice] // 3
        carpeta.bytes += carpeta.bytes_propios
        carpeta.archivos += carpeta.archivos_propios
        if carpeta.padre:
            carpeta.padre.bytes += carpeta.bytes
            carpeta.padre.archivos += carpeta.archivos
    escaneo = {"raiz": "/home/demo", "inicio": fin - 12, "fin": fin, "sin_permiso": 0}
    consultas_disco.guardar_escaneo(conexion, escaneo, list(carpetas.values()))


# Métrica, proceso y límite. El último solo se sigue, sin límite.
OBJETIVOS_DEMO = (
    ("ram", None, 85), ("cpu", None, 90), ("temp_cpu", None, 80),
    ("proceso", "gradle", 45), ("proceso", "firefox", None),
)
# Nombre y horas antes del final en que empieza y acaba cada marca.
MARCAS_DEMO = (
    ("Descargar los vídeos", 8.25, 7.45),
    ("Compilar la aplicación", 3.3, 2.4),
    ("Probar una página", 0.5, 0.4),
)


def simular_objetivos(conexion, fin, horas):
    for anterior in consultas_objetivos.leer_objetivos(conexion):
        consultas_objetivos.borrar_objetivo(conexion, anterior["id"])
    for anterior in consultas_objetivos.leer_marcas(conexion):
        consultas_objetivos.borrar_marca(conexion, anterior["id"])
    for objetivo in OBJETIVOS_DEMO:
        consultas_objetivos.crear_objetivo(conexion, *objetivo, fin - horas * HORA)
    for nombre, empieza, acaba in MARCAS_DEMO:
        consultas_objetivos.abrir_marca(conexion, nombre, fin - int(empieza * HORA))
        consultas_objetivos.cerrar_marca(conexion, fin - int(acaba * HORA))


def generar(ruta, horas=24, fin=None, semilla=5):
    """Vacía la base de demostración y la vuelve a llenar. Devuelve las muestras creadas."""
    ruta = Path(ruta)
    fin = int(fin or time.time())
    azar = random.Random(semilla)
    intervalo = config.SEGUNDOS_ENTRE_MUESTRAS

    crear_esquema(ruta)
    creadas = 0
    with abrir(ruta) as conexion:
        consultas.borrar_anteriores_a(conexion, 2**62)
        consultas_procesos.borrar_anteriores_a(conexion, 2**62)
        consultas_disco.borrar_escaneos(conexion)
        consultas.guardar_equipo(conexion, EQUIPO_DEMO)
        simular_escaneo(conexion, 0, fin - 14 * 24 * HORA)
        simular_escaneo(conexion, 1, fin)
        simular_objetivos(conexion, fin, horas)
        vigilante = Vigilante()
        for ts in range(fin - horas * HORA, fin, intervalo):
            if apagado((fin - ts) / HORA):
                continue
            muestra = simular_muestra(ts, fin, intervalo, azar)
            consultas.guardar_muestra(conexion, muestra)
            vigilante.revisar(conexion, ts, intervalo, medidas_del_equipo(muestra))
            creadas += 1
            if creadas % 3 == 0:  # cada 6 segundos
                guardar_procesos(conexion, ts, simular_procesos(muestra, fin, azar), vigilante)
    return creadas


if __name__ == "__main__":
    argumentos = argparse.ArgumentParser(description="Genera datos simulados")
    argumentos.add_argument("--horas", type=int, default=24)
    argumentos.add_argument("--semilla", type=int, default=5)
    opciones = argumentos.parse_args()
    total = generar(config.BD_DEMO, opciones.horas, semilla=opciones.semilla)
    print(f"{total} muestras simuladas en {config.BD_DEMO}")
