"""Construye el modelo del informe: un diccionario (JSON) organizado por bandas.

    title, pageHeader, pageFooter   → una vez por informe
    secciones                       → las que ha marcado el usuario; cada una lleva
                                      datos, gráficos y tablas
    tabla                           → columnHeader, grupos (groupHeader, detail,
                                      groupFooter) y summary
    noData                          → en lugar de las secciones si no hay nada

Aquí se hacen TODOS los cálculos. Los renderizadores (PDF y, más adelante, Excel,
CSV…) solo dan formato a este modelo, así que todos muestran las mismas cifras.

El modelo no lleva textos ni números con formato, solo claves («cpu_media») y
valores en bruto. Los textos y los formatos dependen del idioma y se aplican al
pintarlo.
"""

import time

from monitor import config
from monitor.db import consultas
from monitor.reports import secciones_carpetas, secciones_objetivos, secciones_procesos, secciones_tiempo
from monitor.reports.anonimizar import anonimizar
from monitor.reports.catalogo import SECCIONES, plantilla_de


def construir(conexion, filtros, origen="real", ahora=None):
    """Modelo del informe con las secciones y los filtros elegidos."""
    ahora = int(ahora or time.time())
    tramos, ocupacion = [], None
    if filtros.desde is not None:
        tramos = consultas.leer_tramos(conexion, filtros.desde, filtros.hasta, filtros.tramo)
        ocupacion = consultas.leer_ocupacion(conexion, filtros.desde, filtros.hasta)
    agrupacion = "dia" if filtros.tramo == 3600 else "hora"

    desde, hasta = filtros.desde, filtros.hasta

    # Sección → (función que la construye, qué decir si devuelve None). Las que no
    # están aquí salen de las muestras del equipo (secciones_tiempo).
    propias = {
        "procesos": (lambda: secciones_procesos.procesos(
            conexion, desde, hasta, tramos, ocupacion["ram_total_bytes"]), "sin_procesos"),
        "subinformes": (lambda: secciones_procesos.subinformes(conexion, filtros, tramos), "sin_procesos"),
        "seguimiento": (lambda: secciones_procesos.seguimiento(
            conexion, filtros, tramos, agrupacion), "proceso_sin_datos"),
        "eventos": (lambda: secciones_objetivos.eventos(conexion, desde, hasta), "sin_eventos"),
        "marcas_objetivos": (lambda: secciones_objetivos.marcas_objetivos(
            conexion, desde, hasta, ahora), "sin_marcas"),
    }

    def construir_seccion(clave):
        necesita = SECCIONES[clave]
        if necesita in ("intervalo", "proceso"):
            if not tramos:
                return _sin_datos(clave, "sin_muestras")
            construir_propia, motivo = propias.get(clave, (
                lambda: secciones_tiempo.construir(clave, tramos, agrupacion, ocupacion), "sin_sensores"))
            return construir_propia() or _sin_datos(clave, motivo)
        if necesita is None:  # la portada solo usa pageHeader
            return {"clave": clave, "datos": [], "tablas": [], "graficos": []}
        if not filtros.escaneo:
            return _sin_datos(clave, "sin_escaneos")
        if clave == "almacenamiento":
            return secciones_carpetas.almacenamiento(conexion, filtros.escaneo)
        if not filtros.anterior:
            return _sin_datos(clave, "sin_comparacion")
        return secciones_carpetas.evolucion(conexion, filtros.escaneo, filtros.anterior)

    secciones = [construir_seccion(clave) for clave in filtros.secciones]
    modelo = {
        "title": {"plantilla": plantilla_de(filtros.secciones), "origen": origen},
        "pageHeader": {
            "equipo": consultas.leer_equipo(conexion),
            "desde": filtros.desde,
            "hasta": filtros.hasta,
            "tramo": filtros.tramo,
            "marca": filtros.marca and filtros.marca["nombre"],
            "escaneo": filtros.escaneo,
            "zona": config.NOMBRE_ZONA,
        },
        "pageFooter": {"generado": ahora},
    }

    motivos = [s.get("noData") for s in secciones if s["clave"] != "portada"]
    if all(motivos):
        # Banda noData: ninguna sección tiene datos, así que no hay informe.
        return {**modelo, "noData": {
            "motivo": motivos[0], "disponibles": consultas.leer_disponibles(conexion)}}

    cifras = secciones_tiempo.cifras(tramos) if tramos else []
    if filtros.escaneo:
        cifras += secciones_carpetas.cifras(filtros.escaneo, filtros.anterior)
    completo = {**modelo, "secciones": secciones, "cifras": cifras}
    return anonimizar(completo) if filtros.anonimo else completo


def _sin_datos(clave, motivo):
    """Sección marcada pero sin datos: el informe lo dice en su lugar."""
    return {"clave": clave, "noData": motivo, "datos": [], "tablas": [], "graficos": []}
