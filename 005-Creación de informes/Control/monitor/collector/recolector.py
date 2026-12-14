"""Bucle de grabación. Es el mismo código en los dos modos de uso:

- dentro del servidor, en un hilo que se inicia y se para desde la interfaz;
- como proceso independiente: python -m monitor.collector
"""

import logging
import threading
import time

from monitor import config
from monitor.collector.bloqueo import Bloqueo, hay_otro_grabando
from monitor.collector.lectura import FuenteReal
from monitor.collector.procesos import elegir_principales
from monitor.collector.vigilante import Vigilante, medidas_de_procesos, medidas_del_equipo
from monitor.db import consultas, consultas_objetivos, consultas_procesos
from monitor.db.conexion import abrir, crear_esquema

registro = logging.getLogger(__name__)
SEGUNDOS_ENTRE_LIMPIEZAS = 3600


def grabar(ruta_bd, parar, crear_fuente=FuenteReal, intervalo=config.SEGUNDOS_ENTRE_MUESTRAS):
    """Toma una muestra cada `intervalo` segundos hasta que se active `parar`.

    `parar` es un threading.Event: su wait() espera y, además, se entera al
    momento de que hay que terminar (con time.sleep habría que esperar).
    """
    crear_esquema(ruta_bd)
    fuente = crear_fuente()
    vigilante = Vigilante()
    with abrir(ruta_bd) as conexion:
        consultas.guardar_equipo(conexion, fuente.leer_equipo())

    proxima_limpieza = proximos_procesos = 0
    while not parar.wait(intervalo):
        try:
            muestra = fuente.leer()
            with abrir(ruta_bd) as conexion:
                consultas.guardar_muestra(conexion, muestra)
                vigilante.revisar(conexion, muestra["ts"], intervalo, medidas_del_equipo(muestra))
                if muestra["ts"] >= proximos_procesos:
                    guardar_procesos(conexion, muestra["ts"], fuente.leer_procesos(), vigilante)
                    proximos_procesos = muestra["ts"] + config.SEGUNDOS_ENTRE_PROCESOS
                if muestra["ts"] >= proxima_limpieza:
                    limpiar(conexion, muestra["ts"])
                    proxima_limpieza = muestra["ts"] + SEGUNDOS_ENTRE_LIMPIEZAS
        except Exception:
            # Un fallo puntual (disco lleno, sensor ocupado) no detiene el registro.
            registro.exception("No se ha podido guardar una muestra")


def guardar_procesos(conexion, ts, procesos, vigilante):
    """Guarda los principales y los que se siguen, aunque estos apenas gasten."""
    seguidos = {o["proceso"] for o in consultas_objetivos.leer_objetivos(conexion)}
    consultas_procesos.guardar(conexion, ts, elegir_principales(procesos, seguidos=seguidos))
    vigilante.revisar(conexion, ts, config.SEGUNDOS_ENTRE_PROCESOS, medidas_de_procesos(procesos))


def limpiar(conexion, ahora):
    """Borra lo que supera los días de retención."""
    consultas.borrar_anteriores_a(conexion, ahora - config.DIAS_RETENCION * 86400)
    consultas_objetivos.borrar_eventos_anteriores_a(conexion, ahora - config.DIAS_RETENCION * 86400)
    consultas_procesos.borrar_anteriores_a(conexion, ahora - config.DIAS_RETENCION_PROCESOS * 86400)


class Recolector:
    """Controla el hilo de grabación que vive dentro del servidor."""

    def __init__(self, ruta_bd, ruta_bloqueo=config.FICHERO_BLOQUEO, crear_fuente=FuenteReal):
        self._ruta_bd = ruta_bd
        self._ruta_bloqueo = ruta_bloqueo
        self._crear_fuente = crear_fuente
        self._bloqueo = Bloqueo(ruta_bloqueo)
        self._cerrojo = threading.Lock()  # evita dos «iniciar» simultáneos
        self._parar = threading.Event()
        self._hilo = None

    def _grabando(self):
        return self._hilo is not None and self._hilo.is_alive()

    def iniciar(self):
        """Devuelve False si ya hay otro recolector grabando."""
        with self._cerrojo:
            if self._grabando():
                return True
            self._bloqueo.soltar()  # por si un hilo anterior terminó con un error
            if not self._bloqueo.tomar():
                return False
            self._parar.clear()
            self._hilo = threading.Thread(
                target=grabar, args=(self._ruta_bd, self._parar, self._crear_fuente), daemon=True
            )
            self._hilo.start()
            return True

    def detener(self):
        with self._cerrojo:
            if self._hilo:
                self._parar.set()
                self._hilo.join()
                self._hilo = None
                self._bloqueo.soltar()

    def estado(self):
        """'interfaz', 'independiente' o 'parado'."""
        with self._cerrojo:
            if self._grabando():
                return "interfaz"
            return "independiente" if hay_otro_grabando(self._ruta_bloqueo) else "parado"
