"""Lectura de los procesos, sumados por nombre."""

import time

import psutil

from monitor import config


class LectorProcesos:
    """Calcula el uso de CPU comparando cada lectura con la anterior.

    El sistema solo dice cuántos segundos de CPU ha gastado cada proceso desde que
    nació. El uso es lo gastado entre dos lecturas, dividido entre el tiempo que ha
    pasado y el número de núcleos: 100 % es todo el procesador.
    """

    def __init__(self):
        self._nucleos = psutil.cpu_count() or 1
        self._gastado = {}
        self._instante = None

    def leer(self):
        """Lista de {nombre, instancias, cpu_pct, ram_bytes}. La primera vez, CPU = 0."""
        ahora = time.monotonic()
        transcurrido = ahora - self._instante if self._instante else None
        gastado = {}
        grupos = {}
        for proceso in psutil.process_iter(["pid", "name", "create_time", "cpu_times", "memory_info"]):
            datos = proceso.info
            if not datos["cpu_times"] or not datos["memory_info"] or not datos["name"]:
                continue  # sin permiso para leerlo, o ha terminado
            # Linux reutiliza los números de proceso: la hora de inicio los distingue.
            clave = (datos["pid"], datos["create_time"])
            gastado[clave] = datos["cpu_times"].user + datos["cpu_times"].system

            grupo = grupos.setdefault(datos["name"], {
                "nombre": datos["name"], "instancias": 0, "cpu_pct": 0.0, "ram_bytes": 0})
            grupo["instancias"] += 1
            memoria = datos["memory_info"]
            # La memoria compartida se resta: si no, se contaría una vez por proceso.
            grupo["ram_bytes"] += max(0, memoria.rss - getattr(memoria, "shared", 0))
            if transcurrido and clave in self._gastado:
                segundos = max(0.0, gastado[clave] - self._gastado[clave])
                grupo["cpu_pct"] += 100 * segundos / transcurrido / self._nucleos

        self._gastado = gastado
        self._instante = ahora
        return list(grupos.values())


def elegir_principales(procesos, maximo=config.MAX_PROCESOS, seguidos=()):
    """Los que más CPU usan, los que más RAM y los que el usuario sigue, sin repetir."""
    por_cpu = sorted((p for p in procesos if p["cpu_pct"] > 0), key=lambda p: -p["cpu_pct"])[:maximo]
    por_ram = sorted(procesos, key=lambda p: -p["ram_bytes"])[:maximo]
    fijos = [p for p in procesos if p["nombre"] in seguidos]
    return list({p["nombre"]: p for p in por_cpu + por_ram + fijos}.values())
