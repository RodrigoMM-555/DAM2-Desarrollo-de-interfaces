"""Construye el modelo del informe: un diccionario (JSON) organizado por bandas.

Aquí se hacen TODOS los cálculos. Los renderizadores (PDF y, más adelante, Excel,
CSV…) solo dan formato a este modelo, así que todos muestran las mismas cifras.

El modelo no lleva textos ni números con formato, solo claves («cpu_media») y
valores en bruto. Los textos y los formatos dependen del idioma y se aplican al
pintarlo.
"""

import time

from monitor import config
from monitor.db import consultas
from monitor.reports.calculos import PORCENTAJES, acumular, agrupar

# Columnas del detalle: clave del dato y tipo, que decide cómo se formatea.
COLUMNAS = (
    ("numero", "entero"),
    ("inicio", "hora"),
    ("muestras", "entero"),
    ("cpu_media", "porcentaje"),
    ("cpu_max", "porcentaje"),
    ("ram_media", "porcentaje"),
    ("ram_max", "porcentaje"),
    ("bajada_bytes", "megabytes"),
    ("subida_bytes", "megabytes"),
    ("lectura_bytes", "megabytes"),
    ("escritura_bytes", "megabytes"),
)


def construir(conexion, desde, hasta, tramo, origen="real", ahora=None):
    """Modelo del informe «Resumen de sesión» para el intervalo [desde, hasta)."""
    agrupacion = "dia" if tramo == 3600 else "hora"
    modelo = {
        "tipo": "sesion",
        "title": {"origen": origen},
        "pageHeader": {
            "equipo": consultas.leer_equipo(conexion),
            "desde": desde,
            "hasta": hasta,
            "tramo": tramo,
            "agrupacion": agrupacion,
            "zona": config.NOMBRE_ZONA,
        },
        "pageFooter": {"generado": int(ahora or time.time())},
    }

    tramos = consultas.leer_tramos(conexion, desde, hasta, tramo)
    if not tramos:
        # Banda noData: no hay detalle ni totales, solo qué datos sí existen.
        return {**modelo, "noData": {"disponibles": consultas.leer_disponibles(conexion)}}

    return {
        **modelo,
        "columnHeader": [{"clave": clave, "tipo": tipo} for clave, tipo in COLUMNAS],
        "grupos": _construir_grupos(tramos, agrupacion),
        "graficos": _construir_graficos(tramos),
        "summary": _construir_resumen(tramos, consultas.leer_ocupacion(conexion, desde, hasta)),
    }


def _construir_grupos(tramos, agrupacion):
    """Bandas groupHeader, detail y groupFooter de cada grupo."""
    grupos = []
    numero = 0  # REPORT_COUNT: no se reinicia al cambiar de grupo
    for filas in agrupar(tramos, agrupacion, config.ZONA):
        detalle = []
        for fila in filas:
            numero += 1
            detalle.append({"numero": numero, "inicio": fila["inicio"], **acumular([fila]).resultado()})
        grupos.append({
            "groupHeader": {"inicio": filas[0]["inicio"]},
            "detail": detalle,
            "groupFooter": acumular(filas).resultado(),
        })
    return grupos


def _construir_resumen(tramos, ocupacion):
    """Banda summary: total general, picos y ocupación final del disco."""
    total = acumular(tramos)
    resultado = total.resultado()
    return {
        "total": resultado,
        "niveles": [
            {
                "clave": m,
                "media": resultado[f"{m}_media"],
                "max": resultado[f"{m}_max"],
                "min": resultado[f"{m}_min"],
                "inicio_pico": total.inicio_pico[m],
            }
            for m in PORCENTAJES
        ],
        "segundos": total.segundos,
        "ocupacion": ocupacion,
    }


def _construir_graficos(tramos):
    """Series de los gráficos, sacadas de los mismos tramos que el detalle."""
    def serie(clave, valor):
        return {"clave": clave, "puntos": [[t["inicio"], valor(t)] for t in tramos]}

    return [
        {
            "clave": "uso",
            "tipo": "porcentaje",
            "series": [
                serie("cpu", lambda t: t["cpu_suma"] / t["muestras"]),
                serie("ram", lambda t: t["ram_suma"] / t["muestras"]),
            ],
        },
        {
            "clave": "red",
            "tipo": "velocidad",
            "series": [
                serie("bajada", lambda t: t["bajada_bytes"] / t["segundos"]),
                serie("subida", lambda t: t["subida_bytes"] / t["segundos"]),
            ],
        },
    ]
