"""Validación de los parámetros que elige el usuario."""

from datetime import datetime

from monitor import config

TRAMOS_PERMITIDOS = (60, 300, 900, 3600)  # todos caben un número exacto de veces en 1 h

# (duración máxima del intervalo, tramo) para el modo automático
TRAMO_AUTOMATICO = ((2 * 3600, 60), (12 * 3600, 300), (48 * 3600, 900))


class ErrorFiltro(ValueError):
    """Filtro no válido. `codigo` es la clave del texto que verá el usuario."""

    def __init__(self, codigo):
        super().__init__(codigo)
        self.codigo = codigo


def a_epoch(texto, zona=config.ZONA):
    """Convierte la hora local del formulario ('2026-12-14T10:00') a epoch UTC."""
    try:
        fecha = datetime.fromisoformat(texto or "")
    except ValueError:
        raise ErrorFiltro("fecha_no_valida") from None
    if fecha.tzinfo is None:
        fecha = fecha.replace(tzinfo=zona)
    try:
        return int(fecha.timestamp())
    except (OverflowError, ValueError):
        raise ErrorFiltro("fecha_no_valida") from None


def elegir_tramo(desde, hasta, pedido="auto"):
    """Devuelve los segundos de cada línea del detalle."""
    duracion = hasta - desde
    if pedido in (None, "", "auto"):
        tramo = next((t for limite, t in TRAMO_AUTOMATICO if duracion <= limite), 3600)
    else:
        try:
            tramo = int(pedido)
        except ValueError:
            raise ErrorFiltro("tramo_no_valido") from None
        if tramo not in TRAMOS_PERMITIDOS:
            raise ErrorFiltro("tramo_no_valido")
    if duracion / tramo > config.MAX_LINEAS_DETALLE:
        raise ErrorFiltro("demasiadas_lineas")
    return tramo


def validar(desde_texto, hasta_texto, tramo_texto="auto"):
    desde, hasta = a_epoch(desde_texto), a_epoch(hasta_texto)
    if desde >= hasta:
        raise ErrorFiltro("intervalo_invertido")
    return desde, hasta, elegir_tramo(desde, hasta, tramo_texto)
