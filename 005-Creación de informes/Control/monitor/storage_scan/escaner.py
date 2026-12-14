"""Lanza el escaneo en un hilo aparte para no bloquear la interfaz."""

import logging
import os
import threading
import time

from monitor import config
from monitor.db import consultas_disco
from monitor.db.conexion import abrir
from monitor.storage_scan.medidor import EscaneoCancelado, Progreso, es_pseudo_sistema, medir

registro = logging.getLogger(__name__)


class ErrorEscaneo(ValueError):
    """`codigo` es la clave del texto que verá el usuario."""

    def __init__(self, codigo):
        super().__init__(codigo)
        self.codigo = codigo


def validar_carpeta(texto):
    """Devuelve la ruta completa y sin enlaces, o un error que se pueda explicar."""
    try:
        ruta = os.path.realpath(os.path.expanduser((texto or "").strip()))
        if not (texto or "").strip() or not os.path.isdir(ruta):
            raise ErrorEscaneo("carpeta_no_existe")
    except ErrorEscaneo:
        raise
    except (ValueError, OSError):
        raise ErrorEscaneo("carpeta_no_existe") from None
    if es_pseudo_sistema(ruta):
        raise ErrorEscaneo("carpeta_del_sistema")
    if not os.access(ruta, os.R_OK | os.X_OK):
        raise ErrorEscaneo("carpeta_sin_permiso")
    return ruta


class Escaner:
    """Un único escaneo a la vez, con progreso y cancelación."""

    def __init__(self, ruta_bd):
        self._ruta_bd = ruta_bd
        self._cerrojo = threading.Lock()
        self._parar = threading.Event()
        self._hilo = None
        self._progreso = Progreso()
        self._resultado = None  # 'terminado', 'cancelado' o 'fallido'

    def iniciar(self, texto):
        raiz = validar_carpeta(texto)
        with self._cerrojo:
            if self._hilo and self._hilo.is_alive():
                raise ErrorEscaneo("escaneo_en_curso")
            self._parar.clear()
            self._progreso = Progreso()
            self._resultado = None
            self._hilo = threading.Thread(target=self._escanear, args=(raiz,), daemon=True)
            self._hilo.start()

    def cancelar(self):
        self._parar.set()

    def esperar(self):
        if self._hilo:
            self._hilo.join()

    def estado(self):
        p = self._progreso
        return {
            "activo": bool(self._hilo and self._hilo.is_alive()),
            "resultado": self._resultado,
            "carpeta": p.carpeta,
            "bytes": p.bytes,
            "archivos": p.archivos,
        }

    def _escanear(self, raiz):
        inicio = int(time.time())
        try:
            carpetas = medir(raiz, self._progreso, self._parar)
            with abrir(self._ruta_bd) as conexion:
                consultas_disco.guardar_escaneo(
                    conexion,
                    {
                        "raiz": raiz.encode("utf-8", "backslashreplace").decode("utf-8"),
                        "inicio": inicio,
                        "fin": int(time.time()),
                        "sin_permiso": self._progreso.sin_permiso,
                    },
                    [c for c in carpetas if c.nivel <= config.PROFUNDIDAD_ESCANEO],
                )
            self._resultado = "terminado"
        except EscaneoCancelado:
            self._resultado = "cancelado"
        except Exception:
            registro.exception("El escaneo ha fallado")
            self._resultado = "fallido"
