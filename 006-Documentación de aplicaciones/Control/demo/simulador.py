"""Fuente simulada: mismos métodos que FuenteReal, pero con valores inventados.

La historia que cuentan las 24 horas anteriores a `fin`:
  - uso normal con pequeñas variaciones;
  - el equipo apagado entre 16 y 10 horas antes (hueco sin datos);
  - una descarga grande hace unas 8 horas;
  - un «incidente» hace unas 3 horas: CPU, RAM y GPU altas y mucha escritura en disco.
Después de `fin`, la simulación sigue con uso normal para la vista en vivo.
"""

import math
import random
import time

from monitor import config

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

# Nombre → (instancias, parte de la CPU, % de la RAM total) con uso normal.
PROCESOS = {
    "firefox": (14, 0.34, 11.0),
    "code": (11, 0.20, 7.5),
    "gnome-shell": (1, 0.12, 2.6),
    "java": (1, 0.07, 5.2),
    "spotify": (6, 0.05, 2.4),
    "python3": (3, 0.04, 0.8),
    "pipewire": (2, 0.03, 0.3),
    "Xwayland": (1, 0.02, 0.7),
    "nautilus": (1, 0.01, 0.6),
    "systemd": (4, 0.01, 0.2),
}


def _limitar(valor, minimo=0.5, maximo=100.0):
    return max(minimo, min(maximo, valor))


def apagado(horas_antes):
    return 10 <= horas_antes < 16


def descargando(horas_antes):
    return 7.5 <= horas_antes < 8.2


def en_incidente(horas_antes):
    return 2.5 <= horas_antes < 3.2


def simular_muestra(ts, fin, intervalo, azar):
    horas_antes = (fin - ts) / HORA
    onda = math.sin(ts / 900) * 6  # sube y baja cada hora y media, más o menos
    cpu = 14 + onda + azar.gauss(0, 4)
    ram = 42 + onda / 2 + azar.gauss(0, 0.6)
    gpu = 4 + azar.gauss(0, 1.5)
    bajada = azar.expovariate(1 / (0.15 * MB))
    subida = azar.expovariate(1 / (0.03 * MB))
    lectura = azar.expovariate(1 / (0.3 * MB))
    escritura = azar.expovariate(1 / (0.5 * MB))

    if descargando(horas_antes):
        bajada += azar.uniform(9, 14) * MB
        escritura += azar.uniform(9, 14) * MB
        cpu += 8
    if en_incidente(horas_antes):
        avance = (3.2 - horas_antes) / 0.7  # de 0 a 1 durante el incidente
        cpu += 70
        ram += 48 * avance
        gpu += 55 + 20 * avance
        escritura += azar.uniform(40, 90) * MB
        lectura += azar.uniform(5, 25) * MB

    cpu, gpu = _limitar(cpu), _limitar(gpu, 0)
    return {
        "ts": ts,
        "cpu_pct": round(cpu, 1),
        "ram_usada_bytes": int(EQUIPO_DEMO["ram_bytes"] * _limitar(ram, maximo=97) / 100),
        "ram_total_bytes": EQUIPO_DEMO["ram_bytes"],
        "swap_usada_bytes": int(1.2 * GB) if horas_antes < 3 else 0,
        "swap_total_bytes": 4 * GB,
        "disco_usado_bytes": 310 * GB + int((24 - horas_antes) * 0.9 * GB),
        "disco_total_bytes": 512 * GB,
        "segundos": intervalo,
        "bajada_bytes": int(bajada * intervalo),
        "subida_bytes": int(subida * intervalo),
        "lectura_bytes": int(lectura * intervalo),
        "escritura_bytes": int(escritura * intervalo),
        "gpu_pct": round(gpu, 1),
        "gpu_ram_pct": round(8 + gpu * 0.6, 1),
        "temp_gpu": round(41 + gpu * 0.4, 1),
        "temp_cpu": round(44 + cpu * 0.45 + azar.gauss(0, 0.8), 1),
    }


def simular_procesos(muestra, fin, azar):
    """Reparte la CPU de la muestra entre los procesos, para que las cuentas cuadren."""
    horas_antes = (fin - muestra["ts"]) / HORA
    ram_total = muestra["ram_total_bytes"]
    cpu_normal = muestra["cpu_pct"]
    extra = []
    if descargando(horas_antes):
        extra.append(("qbittorrent", 1, 8.0, 2.0))
    if en_incidente(horas_antes):
        ram_usada = 100 * muestra["ram_usada_bytes"] / ram_total
        extra.append(("gradle", 4, cpu_normal * 0.62, max(2.0, (ram_usada - 42) * 0.75)))
        extra.append(("qemu-system-x86", 1, cpu_normal * 0.2, max(1.5, (ram_usada - 42) * 0.2)))
    cpu_normal = max(0.5, cpu_normal - sum(e[2] for e in extra))

    lista = [(n, i, cpu_normal * parte, ram) for n, (i, parte, ram) in PROCESOS.items()] + extra
    return [
        {"nombre": nombre, "instancias": instancias,
         "cpu_pct": round(cpu * azar.uniform(0.8, 1.1), 2),
         "ram_bytes": int(ram_total * ram / 100 * azar.uniform(0.97, 1.03))}
        for nombre, instancias, cpu, ram in lista
    ]


class FuenteSimulada:
    """Sigue la simulación en tiempo real, para la vista en vivo de la demostración."""

    def __init__(self):
        self._fin = int(time.time())
        self._azar = random.Random()
        self._ultima = self._muestra()

    def _muestra(self):
        return simular_muestra(int(time.time()), self._fin, config.SEGUNDOS_ENTRE_MUESTRAS, self._azar)

    def leer(self):
        self._ultima = self._muestra()
        return self._ultima

    def leer_procesos(self):
        # Con la misma muestra que el total, para que las cuentas cuadren.
        return simular_procesos(self._ultima, self._fin, self._azar)

    def leer_nucleos(self):
        cpu = self._muestra()["cpu_pct"]
        return [round(_limitar(self._azar.gauss(cpu, 7), 0), 1) for _ in range(EQUIPO_DEMO["nucleos"])]

    def leer_equipo(self):
        return EQUIPO_DEMO
