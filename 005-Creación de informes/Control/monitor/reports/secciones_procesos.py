"""Sección de procesos: quién usa el procesador y la memoria."""

from monitor.db import consultas_procesos
from monitor.reports.calculos import acumular
from monitor.reports.piezas import elementos, sumar

MAX_FILAS = 15
BARRAS = 10
SUMABLES = ("cpu_media", "aporte", "ram_media_bytes")


def procesos(conexion, desde, hasta, tramos, ram_total):
    """Los procesos con más uso y, aparte, el resto del sistema.

    El segundo grupo es la diferencia entre el uso total del equipo y lo que suman
    los procesos de la tabla. Así el total general es el uso real del equipo y se
    ve cuánto aporta cada uno.
    """
    filas = consultas_procesos.leer_resumen(conexion, desde, hasta)
    if not filas:
        return None
    sistema = acumular(tramos).resultado()
    cpu_total = sistema["cpu_media"]
    ram_usada = sistema["ram_media"] * ram_total / 100

    for fila in filas:
        fila["aporte"] = _aporte(fila["cpu_media"], cpu_total)
    principales = [{"numero": i, **fila} for i, fila in enumerate(filas[:MAX_FILAS], start=1)]
    visibles = sumar(principales, SUMABLES)

    # Las dos medidas no se toman a la vez: con poco uso, la resta podría dar < 0.
    cpu_resto = max(0.0, cpu_total - visibles["cpu_media"])
    resto = {
        "numero": len(principales) + 1,
        "nombre": {"clave": "proceso.resto"},
        "instancias": None, "cpu_max": None, "ram_max_bytes": None,
        "cpu_media": cpu_resto,
        "aporte": _aporte(cpu_resto, cpu_total),
        "ram_media_bytes": max(0.0, ram_usada - visibles["ram_media_bytes"]),
    }
    por_ram = sorted(filas, key=lambda f: f["ram_media_bytes"], reverse=True)
    return {
        "clave": "procesos",
        "datos": [],
        "tablas": [{
            "clave": "procesos",
            "columnHeader": [
                {"clave": "numero", "tipo": "entero"},
                {"clave": "nombre", "tipo": "texto", "titulo": "proceso"},
                {"clave": "instancias", "tipo": "entero"},
                {"clave": "cpu_media", "tipo": "porcentaje"},
                {"clave": "cpu_max", "tipo": "porcentaje"},
                {"clave": "aporte", "tipo": "porcentaje"},
                {"clave": "ram_media_bytes", "tipo": "megabytes"},
                {"clave": "ram_max_bytes", "tipo": "megabytes"},
            ],
            "grupos": [
                _grupo("proceso.principales", principales),
                _grupo("proceso.resto", [resto]),
            ],
            "summary": sumar([*principales, resto], SUMABLES),
        }],
        "graficos": [
            elementos("procesos_cpu", "barras", filas[:BARRAS], "cpu_media", "porcentaje_unidad"),
            elementos("procesos_ram", "barras", por_ram[:BARRAS], "ram_media_bytes", "tamano"),
        ],
    }


def _aporte(parte, total):
    return 100 * parte / total if total else 0


def _grupo(nombre, filas):
    return {
        "groupHeader": {"tipo": "texto", "valor": {"clave": nombre}},
        "detail": filas,
        "groupFooter": sumar(filas, SUMABLES),
    }


# ---------- Evolución de un proceso ----------

def tramos_de_proceso(conexion, nombre, desde, hasta, tramo):
    """Uso de un proceso en cada tramo, con su media ya dividida entre las tomas."""
    return [
        {**t, "cpu_media": t["cpu_suma"] / t["tomas"], "ram_media_bytes": t["ram_suma"] / t["tomas"]}
        for t in consultas_procesos.leer_tramos(conexion, nombre, desde, hasta, tramo)
    ]


def grafico_aporte(tramos_proceso, tramos):
    """CPU del proceso junto a la del equipo entero: cuánto aporta al total."""
    return {
        "clave": "aporte",
        "forma": "lineas",
        "tipo": "porcentaje",
        "series": [
            {"clave": "equipo", "puntos": [[t["inicio"], t["cpu_suma"] / t["cpu_n"]] for t in tramos]},
            {"clave": "proceso", "puntos": [[t["inicio"], t["cpu_media"]] for t in tramos_proceso]},
        ],
    }
