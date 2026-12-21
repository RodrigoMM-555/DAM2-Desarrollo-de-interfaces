"""Validación de los parámetros que elige el usuario."""

import time
from dataclasses import dataclass
from datetime import datetime

from monitor import config
from monitor.db import consultas_disco, consultas_objetivos
from monitor.reports.catalogo import SECCIONES, necesita

TRAMOS_PERMITIDOS = (10, 60, 300, 900, 3600)  # todos caben un número exacto de veces en 1 h

# (duración máxima del intervalo, tramo) para el modo automático
TRAMO_AUTOMATICO = ((600, 10), (2 * 3600, 60), (12 * 3600, 300), (48 * 3600, 900))


class ErrorFiltro(ValueError):
    """Filtro no válido. `codigo` es la clave del texto que verá el usuario."""

    def __init__(self, codigo):
        super().__init__(codigo)
        self.codigo = codigo


@dataclass
class Filtros:
    """Parámetros del informe, ya comprobados."""

    secciones: list
    desde: int | None = None
    hasta: int | None = None
    tramo: int | None = None
    marca: dict | None = None     # marca de la que sale el intervalo, si se filtra por una
    proceso: str | None = None    # proceso del informe de seguimiento
    anonimo: bool = False         # quitar nombre del equipo, de usuario y carpetas personales
    escaneo: dict | None = None   # escaneo que se muestra
    anterior: dict | None = None  # escaneo con el que se compara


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


def validar_intervalo(desde_texto, hasta_texto, tramo_texto="auto"):
    desde, hasta = a_epoch(desde_texto), a_epoch(hasta_texto)
    if desde >= hasta:
        raise ErrorFiltro("intervalo_invertido")
    return desde, hasta, elegir_tramo(desde, hasta, tramo_texto)


def leer_intervalo(conexion, parametros, ahora=None):
    """Devuelve (marca, desde, hasta, tramo).

    Al filtrar por una marca se usan sus segundos exactos: los campos de fecha del
    formulario solo llegan al minuto. Si sigue abierta, llega hasta ahora.
    """
    if not parametros.get("marca"):
        return None, *validar_intervalo(
            parametros.get("desde"), parametros.get("hasta"), parametros.get("tramo"))
    marca = consultas_objetivos.leer_marca(conexion, parametros.get("marca"))
    if not marca:
        raise ErrorFiltro("marca_no_encontrada")
    desde, hasta = marca["inicio"], marca["fin"] or int(ahora or time.time()) + 1
    return marca, desde, hasta, elegir_tramo(desde, hasta, parametros.get("tramo"))


def validar_secciones(texto):
    """'cpu,portada' → ['portada', 'cpu'], siempre en el orden del catálogo."""
    pedidas = {s for s in (texto or "").split(",") if s}
    if pedidas - set(SECCIONES):
        raise ErrorFiltro("seccion_no_valida")
    if not pedidas - {"portada"}:
        raise ErrorFiltro("sin_secciones")
    return [s for s in SECCIONES if s in pedidas]


def elegir_escaneos(escaneos, pedido=None, comparar=None):
    """Devuelve (escaneo, anterior). Sin indicar nada, los dos más recientes.

    `escaneos` llega ordenado del más nuevo al más antiguo. Solo se comparan
    escaneos de la misma carpeta, y siempre del antiguo al nuevo.
    """
    escaneo = _buscar(escaneos, pedido) if pedido else next(iter(escaneos), None)
    if not escaneo:
        return None, None
    if comparar:
        otro = _buscar(escaneos, comparar)
        if otro["raiz"] != escaneo["raiz"] or otro["id"] == escaneo["id"]:
            raise ErrorFiltro("escaneos_distintos")
        nuevo, antiguo = sorted((escaneo, otro), key=escaneos.index)
        return nuevo, antiguo
    anteriores = escaneos[escaneos.index(escaneo) + 1:]
    return escaneo, next((e for e in anteriores if e["raiz"] == escaneo["raiz"]), None)


def _buscar(escaneos, identificador):
    for escaneo in escaneos:
        if str(escaneo["id"]) == str(identificador):
            return escaneo
    raise ErrorFiltro("escaneo_no_encontrado")


def validar(conexion, parametros):
    """Convierte los parámetros de la URL en Filtros. Solo mira los que se van a usar."""
    filtros = Filtros(validar_secciones(parametros.get("secciones")), anonimo=parametros.get("anonimo") == "1")
    seguir = necesita(filtros.secciones, "proceso")
    if seguir or necesita(filtros.secciones, "intervalo"):
        filtros.marca, filtros.desde, filtros.hasta, filtros.tramo = leer_intervalo(conexion, parametros)
    if seguir:
        filtros.proceso = (parametros.get("proceso") or "").strip()
        if not filtros.proceso:
            raise ErrorFiltro("falta_proceso")
    comparar = necesita(filtros.secciones, "comparacion")
    if comparar or necesita(filtros.secciones, "escaneo"):
        filtros.escaneo, filtros.anterior = elegir_escaneos(
            consultas_disco.leer_escaneos(conexion),
            parametros.get("escaneo"),
            parametros.get("comparar") if comparar else None,
        )
    return filtros
