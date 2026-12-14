"""Genera datos simulados para probar y enseñar la aplicación.

    python -m demo.generar_datos

Crea data/demo.db con 24 horas que terminan ahora. La historia que cuentan:
  - uso normal con pequeñas variaciones;
  - el equipo apagado entre 16 y 10 horas antes del final (hueco sin datos);
  - una descarga grande hace unas 8 horas;
  - un «incidente» hace unas 3 horas: CPU y RAM altas y mucha escritura en disco.

También crea dos escaneos de carpetas, con 14 días de diferencia, para comparar:
crecen las máquinas virtuales y los vídeos, se vacía la papelera y hay un
proyecto nuevo.

La semilla es fija: con la misma hora final salen siempre los mismos datos.
"""

import argparse
import math
import random
import time
from pathlib import Path

from monitor import config
from monitor.db import consultas, consultas_disco
from monitor.db.conexion import abrir, crear_esquema
from monitor.storage_scan.medidor import Carpeta

HORA = 3600
GB = 10**9
MB = 10**6

EQUIPO_DEMO = {
    "nombre": "equipo-demo",
    "sistema": "Ubuntu (datos simulados)",
    "procesador": "Procesador simulado",
    "nucleos": 8,
    "ram_bytes": 16 * GB,
}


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


def _limitar(valor, minimo=0.5, maximo=100.0):
    return max(minimo, min(maximo, valor))


def simular_muestra(ts, fin, intervalo, azar):
    """Devuelve una muestra simulada, o None si el equipo estaba «apagado»."""
    horas_antes = (fin - ts) / HORA
    if 10 <= horas_antes < 16:
        return None

    descargando = 7.5 <= horas_antes < 8.2
    incidente = 2.5 <= horas_antes < 3.2

    onda = math.sin(ts / 900) * 6  # sube y baja cada hora y media, más o menos
    cpu = 14 + onda + azar.gauss(0, 4)
    ram = 42 + onda / 2 + azar.gauss(0, 0.6)
    bajada = azar.expovariate(1 / (0.15 * MB))
    subida = azar.expovariate(1 / (0.03 * MB))
    lectura = azar.expovariate(1 / (0.3 * MB))
    escritura = azar.expovariate(1 / (0.5 * MB))

    if descargando:
        bajada += azar.uniform(9, 14) * MB
        escritura += azar.uniform(9, 14) * MB
        cpu += 8
    if incidente:
        avance = (3.2 - horas_antes) / 0.7  # de 0 a 1 durante el incidente
        cpu += 70
        ram += 48 * avance
        escritura += azar.uniform(40, 90) * MB
        lectura += azar.uniform(5, 25) * MB

    disco_usado = 310 * GB + int((24 - horas_antes) * 0.9 * GB)
    return {
        "ts": ts,
        "cpu_pct": round(_limitar(cpu), 1),
        "ram_usada_bytes": int(EQUIPO_DEMO["ram_bytes"] * _limitar(ram, maximo=97) / 100),
        "ram_total_bytes": EQUIPO_DEMO["ram_bytes"],
        "swap_usada_bytes": int(1.2 * GB) if horas_antes < 3 else 0,
        "swap_total_bytes": 4 * GB,
        "disco_usado_bytes": disco_usado,
        "disco_total_bytes": 512 * GB,
        "segundos": intervalo,
        "bajada_bytes": int(bajada * intervalo),
        "subida_bytes": int(subida * intervalo),
        "lectura_bytes": int(lectura * intervalo),
        "escritura_bytes": int(escritura * intervalo),
    }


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
        consultas_disco.borrar_escaneos(conexion)
        consultas.guardar_equipo(conexion, EQUIPO_DEMO)
        simular_escaneo(conexion, 0, fin - 14 * 24 * HORA)
        simular_escaneo(conexion, 1, fin)
        for ts in range(fin - horas * HORA, fin, intervalo):
            muestra = simular_muestra(ts, fin, intervalo, azar)
            if muestra:
                consultas.guardar_muestra(conexion, muestra)
                creadas += 1
    return creadas


if __name__ == "__main__":
    argumentos = argparse.ArgumentParser(description="Genera datos simulados")
    argumentos.add_argument("--horas", type=int, default=24)
    argumentos.add_argument("--semilla", type=int, default=5)
    opciones = argumentos.parse_args()
    total = generar(config.BD_DEMO, opciones.horas, semilla=opciones.semilla)
    print(f"{total} muestras simuladas en {config.BD_DEMO}")
