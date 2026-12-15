"""Subcarpetas de una carpeta, para el árbol con el que se elige qué escanear.

Solo se leen nombres de carpetas: nunca se abre un archivo ni se mide nada.
"""

import os

from monitor.db import consultas_disco
from monitor.storage_scan.escaner import ErrorEscaneo
from monitor.storage_scan.medidor import es_pseudo_sistema

MAXIMO = 500  # una carpeta con miles de subcarpetas no bloquea la interfaz


def _es_visible(nombre, ocultas):
    return ocultas or not nombre.startswith(".")


def _carpetas(ruta, ocultas):
    """Subcarpetas de verdad: sin enlaces (podrían dar vueltas) ni /proc, /sys…"""
    visibles = []
    with os.scandir(ruta) as entradas:
        for entrada in entradas:
            try:
                if (entrada.is_dir(follow_symlinks=False) and _es_visible(entrada.name, ocultas)
                        and not es_pseudo_sistema(entrada.path)):
                    visibles.append(entrada)
            except OSError:
                continue
    return visibles


def _tiene_hijas(ruta, ocultas):
    """Para saber si se puede desplegar. Para en la primera subcarpeta que encuentra."""
    try:
        return bool(_carpetas(ruta, ocultas))
    except OSError:
        return False  # sin permiso: no se puede desplegar


def subcarpetas(texto, ocultas=False):
    """[{nombre, ruta, hijas}] de la carpeta, por orden alfabético."""
    ruta = os.path.realpath(os.path.expanduser((texto or "").strip()))
    if not (texto or "").strip() or not os.path.isdir(ruta):
        raise ErrorEscaneo("carpeta_no_existe")
    try:
        hijas = _carpetas(ruta, ocultas)
    except PermissionError:
        raise ErrorEscaneo("carpeta_sin_permiso") from None
    except OSError:
        raise ErrorEscaneo("carpeta_no_existe") from None
    hijas.sort(key=lambda e: e.name.casefold())
    return [
        {"nombre": e.name, "ruta": e.path, "hijas": _tiene_hijas(e.path, ocultas)}
        for e in hijas[:MAXIMO]
    ]


def subcarpetas_guardadas(conexion, texto, ocultas=False):
    """Lo mismo en la demostración, donde no se enseñan las carpetas reales del
    usuario: el árbol sale del último escaneo simulado."""
    escaneos = consultas_disco.leer_escaneos(conexion)
    raiz = escaneos[0]["raiz"] if escaneos else None
    if not raiz or (texto != raiz and not texto.startswith(raiz + "/")):
        raise ErrorEscaneo("carpeta_no_existe")
    relativa = texto[len(raiz) + 1:]  # en la base, la raíz es "" y lo demás va sin ella

    def visibles(ruta):
        return [h for h in consultas_disco.leer_hijas(conexion, escaneos[0]["id"], ruta)
                if _es_visible(_nombre(h["ruta"]), ocultas)]

    hijas = sorted(visibles(relativa), key=lambda h: _nombre(h["ruta"]).casefold())
    return [
        {"nombre": _nombre(h["ruta"]), "ruta": f"{raiz}/{h['ruta']}", "hijas": bool(visibles(h["ruta"]))}
        for h in hijas[:MAXIMO]
    ]


def _nombre(ruta):
    return ruta.rsplit("/", 1)[-1]


def raices(origen, conexion):
    """Por dónde empieza el árbol: la carpeta personal y todo el equipo."""
    if origen == "demo":
        escaneos = consultas_disco.leer_escaneos(conexion)
        return [escaneos[0]["raiz"]] if escaneos else []
    personal = os.path.expanduser("~")
    sistema = os.path.abspath(os.sep)
    return [personal] if personal == sistema else [personal, sistema]
