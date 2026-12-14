"""Compara cada medida con los objetivos y anota un evento cuando se supera un límite."""

from monitor import config
from monitor.db import consultas_objetivos


def medidas_del_equipo(muestra):
    return {
        ("cpu", None): muestra["cpu_pct"],
        ("ram", None): 100 * muestra["ram_usada_bytes"] / muestra["ram_total_bytes"],
        ("gpu", None): muestra.get("gpu_pct"),
        ("temp_cpu", None): muestra.get("temp_cpu"),
    }


def medidas_de_procesos(procesos):
    return {("proceso", p["nombre"]): p["cpu_pct"] for p in procesos}


class Vigilante:
    """Convierte muestras sueltas en eventos con principio y fin.

    Si la CPU sube y baja alrededor del límite, no interesa un evento cada 2 s: las
    superaciones separadas por menos de SEGUNDOS_FIN_EVENTO forman un único evento.
    """

    def __init__(self):
        self._ultimos = {}  # objetivo → (evento, fin)

    def revisar(self, conexion, ts, duracion, medidas):
        """`duracion`: segundos hasta la medida siguiente, que es lo que vale esta."""
        # Se leen cada vez: así un objetivo nuevo se vigila desde el momento en que se crea.
        for objetivo in consultas_objetivos.leer_objetivos(conexion):
            valor = medidas.get((objetivo["metrica"], objetivo["proceso"]))
            if valor is None or objetivo["limite"] is None or valor <= objetivo["limite"]:
                continue
            self._anotar(conexion, objetivo["id"], ts, ts + duracion, valor)

    def _anotar(self, conexion, objetivo, inicio, fin, valor):
        evento, fin_anterior = self._ultimos.get(objetivo, (None, 0))
        if evento and inicio - fin_anterior <= config.SEGUNDOS_FIN_EVENTO:
            consultas_objetivos.alargar_evento(conexion, evento, fin, valor)
        else:
            evento = consultas_objetivos.crear_evento(conexion, objetivo, inicio, fin, valor)
        self._ultimos[objetivo] = (evento, fin)
