"""Genera datos simulados para probar y enseñar la aplicación.

    python -m demo.generar_datos

Crea data/demo.db con 24 horas que terminan ahora. La historia que cuentan:
  - uso normal con pequeñas variaciones;
  - el equipo apagado entre 16 y 10 horas antes del final (hueco sin datos);
  - una descarga grande hace unas 8 horas;
  - un «incidente» hace unas 3 horas: CPU y RAM altas y mucha escritura en disco.

La semilla es fija: con la misma hora final salen siempre los mismos datos.
"""

import argparse
import math
import random
import time
from pathlib import Path

from monitor import config
from monitor.db import consultas
from monitor.db.conexion import abrir, crear_esquema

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
        consultas.guardar_equipo(conexion, EQUIPO_DEMO)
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
