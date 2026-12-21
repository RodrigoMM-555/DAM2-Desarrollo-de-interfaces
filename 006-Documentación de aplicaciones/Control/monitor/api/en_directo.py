"""Lectura al momento de los procesos y los núcleos, sin pasar por la base."""

import threading
import time

PAUSA_INICIAL = 0.4
VALIDEZ = 1.0  # segundos durante los que se reutiliza la última lectura


class EnDirecto:
    """Comparte una única fuente entre todas las pestañas abiertas.

    El uso de CPU se calcula respecto a la lectura anterior. Si dos pestañas
    preguntasen casi a la vez, la segunda compararía con hace un instante y daría
    valores sin sentido: por eso se reutiliza la última lectura durante un segundo.
    """

    def __init__(self, crear_fuente):
        self._crear_fuente = crear_fuente
        self._fuente = None  # se crea la primera vez que alguien mira la pantalla
        self._cerrojo = threading.Lock()
        self._ultima = None
        self._instante = 0

    def leer(self):
        with self._cerrojo:
            if self._fuente is None:
                self._fuente = self._crear_fuente()
                self._fuente.leer_procesos()  # la primera lectura no tiene con qué comparar
                time.sleep(PAUSA_INICIAL)
            if time.monotonic() - self._instante >= VALIDEZ:
                self._ultima = {
                    "procesos": self._fuente.leer_procesos(),
                    "nucleos": self._fuente.leer_nucleos(),
                }
                self._instante = time.monotonic()
            return self._ultima
