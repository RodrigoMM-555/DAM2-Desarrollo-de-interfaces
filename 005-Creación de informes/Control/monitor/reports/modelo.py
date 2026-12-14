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
from monitor.reports import secciones_carpetas, secciones_procesos, secciones_tiempo
from monitor.reports.catalogo import SECCIONES, plantilla_de


def construir(conexion, filtros, origen="real", ahora=None):
    """Modelo del informe con las secciones y los filtros elegidos."""
    tramos, ocupacion = [], None
    if filtros.desde is not None:
        tramos = consultas.leer_tramos(conexion, filtros.desde, filtros.hasta, filtros.tramo)
        ocupacion = consultas.leer_ocupacion(conexion, filtros.desde, filtros.hasta)
    agrupacion = "dia" if filtros.tramo == 3600 else "hora"

    def construir_seccion(clave):
        necesita = SECCIONES[clave]
        if necesita == "intervalo":
            if not tramos:
                return _sin_datos(clave, "sin_muestras")
            if clave == "procesos":
                seccion = secciones_procesos.procesos(
                    conexion, filtros.desde, filtros.hasta, tramos, ocupacion["ram_total_bytes"])
                return seccion or _sin_datos(clave, "sin_procesos")
            seccion = secciones_tiempo.construir(clave, tramos, agrupacion, ocupacion)
            return seccion or _sin_datos(clave, "sin_sensores")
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
            "escaneo": filtros.escaneo,
            "zona": config.NOMBRE_ZONA,
        },
        "pageFooter": {"generado": int(ahora or time.time())},
    }

    motivos = [s.get("noData") for s in secciones if s["clave"] != "portada"]
    if all(motivos):
        # Banda noData: ninguna sección tiene datos, así que no hay informe.
        return {**modelo, "noData": {
            "motivo": motivos[0], "disponibles": consultas.leer_disponibles(conexion)}}

    cifras = secciones_tiempo.cifras(tramos) if tramos else []
    if filtros.escaneo:
        cifras += secciones_carpetas.cifras(filtros.escaneo, filtros.anterior)
    return {**modelo, "secciones": secciones, "cifras": cifras}


def _sin_datos(clave, motivo):
    """Sección marcada pero sin datos: el informe lo dice en su lugar."""
    return {"clave": clave, "noData": motivo, "datos": [], "tablas": [], "graficos": []}
