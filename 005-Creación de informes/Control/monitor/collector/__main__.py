"""Recolector independiente: python -m monitor.collector (Ctrl+C para parar)."""

import signal
import sys
import threading

from monitor import config
from monitor.collector.bloqueo import Bloqueo
from monitor.collector.recolector import grabar


def main():
    bloqueo = Bloqueo(config.FICHERO_BLOQUEO)
    if not bloqueo.tomar():
        sys.exit("Ya hay un recolector grabando (¿el de la interfaz?). No se inicia otro.")

    parar = threading.Event()
    for senal in (signal.SIGINT, signal.SIGTERM):
        signal.signal(senal, lambda *_: parar.set())

    print(f"Grabando cada {config.SEGUNDOS_ENTRE_MUESTRAS} s en {config.BD_REAL}. Ctrl+C para parar.")
    grabar(config.BD_REAL, parar)
    bloqueo.soltar()
    print("Recolector detenido.")


if __name__ == "__main__":
    main()
