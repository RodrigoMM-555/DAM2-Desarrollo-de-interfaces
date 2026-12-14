"""Lectura de las métricas del equipo con psutil."""

import os
import platform
import socket
import time
from pathlib import Path

import psutil


def _es_fisico(carpeta, nombre):
    """En Linux, los dispositivos reales tienen una entrada 'device' en /sys.

    Sirve para no contar dos veces el mismo dato: el tráfico de una VPN también
    pasa por la tarjeta de red, y una partición también cuenta en su disco.
    """
    return Path("/sys", carpeta, nombre, "device").exists()


def _solo_fisicos(contadores, carpeta):
    fisicos = [c for nombre, c in contadores.items() if _es_fisico(carpeta, nombre)]
    if fisicos:
        return fisicos
    # Fuera de Linux (o en una máquina virtual sin /sys) se descarta lo evidente.
    return [c for nombre, c in contadores.items() if not nombre.startswith(("lo", "Loopback"))]


def leer_contadores():
    """Bytes acumulados desde que arrancó el equipo."""
    red = _solo_fisicos(psutil.net_io_counters(pernic=True), "class/net")
    discos = _solo_fisicos(psutil.disk_io_counters(perdisk=True) or {}, "block")
    return {
        "bajada_bytes": sum(c.bytes_recv for c in red),
        "subida_bytes": sum(c.bytes_sent for c in red),
        "lectura_bytes": sum(c.read_bytes for c in discos),
        "escritura_bytes": sum(c.write_bytes for c in discos),
    }


def diferencia(antes, ahora):
    """Bytes movidos entre dos lecturas.

    Si un contador baja (se ha desconectado una tarjeta, por ejemplo), se anota 0
    en lugar de un número negativo.
    """
    return {clave: max(0, ahora[clave] - antes[clave]) for clave in ahora}


class Lector:
    """Recuerda la lectura anterior para poder calcular diferencias."""

    def __init__(self):
        psutil.cpu_percent()  # la primera llamada siempre devuelve 0: se descarta
        self._contadores = leer_contadores()
        self._instante = time.time()

    def leer(self):
        """Devuelve una muestra completa lista para guardar."""
        ahora = time.time()
        contadores = leer_contadores()
        ram = psutil.virtual_memory()
        swap = psutil.swap_memory()
        disco = psutil.disk_usage(os.path.abspath(os.sep))

        muestra = {
            "ts": int(ahora),
            "cpu_pct": psutil.cpu_percent(),
            # "Usada" = lo que no está disponible, sin contar la caché liberable.
            "ram_usada_bytes": ram.total - ram.available,
            "ram_total_bytes": ram.total,
            "swap_usada_bytes": swap.used,
            "swap_total_bytes": swap.total,
            "disco_usado_bytes": disco.used,
            "disco_total_bytes": disco.total,
            "segundos": max(0.001, ahora - self._instante),
            **diferencia(self._contadores, contadores),
        }
        self._contadores = contadores
        self._instante = ahora
        return muestra


def _nombre_procesador():
    try:
        for linea in Path("/proc/cpuinfo").read_text(encoding="utf-8").splitlines():
            if linea.startswith("model name"):
                return linea.split(":", 1)[1].strip()
    except OSError:
        pass
    return platform.processor() or platform.machine()


def _nombre_sistema():
    try:
        return platform.freedesktop_os_release()["PRETTY_NAME"]
    except (OSError, KeyError):
        return f"{platform.system()} {platform.release()}"


def leer_equipo():
    return {
        "nombre": socket.gethostname(),
        "sistema": _nombre_sistema(),
        "procesador": _nombre_procesador(),
        "nucleos": psutil.cpu_count() or 1,
        "ram_bytes": psutil.virtual_memory().total,
    }
