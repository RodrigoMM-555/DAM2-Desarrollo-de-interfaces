"""Sección de procesos: quién usa el procesador y la memoria."""

from monitor import config
from monitor.db import consultas_procesos
from monitor.reports.calculos import acumular, agrupar
from monitor.reports.piezas import elementos, lineas, sumar, tabla_simple
from monitor.reports.secciones_tiempo import tipo_hora

MAX_FILAS = 15
BARRAS = 10
SUBINFORMES = 3   # procesos con subinforme propio
MAYORES = 5       # tramos con más uso que enseña cada subinforme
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
    # Procesos y total no se miden en el mismo instante: en intervalos muy cortos, los
    # procesos podrían sumar más que el equipo. Se toma el mayor, y así el reparto da 100 %.
    cpu_total = max(sistema["cpu_media"], sum(f["cpu_media"] for f in filas[:MAX_FILAS]))
    ram_usada = sistema["ram_media"] * ram_total / 100

    for fila in filas:
        fila["aporte"] = _aporte(fila["cpu_media"], cpu_total)
    principales = [{"numero": i, **fila} for i, fila in enumerate(filas[:MAX_FILAS], start=1)]
    visibles = sumar(principales, SUMABLES)

    cpu_resto = cpu_total - visibles["cpu_media"]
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


# ---------- Seguimiento de un proceso ----------

def tramos_de_proceso(conexion, nombre, desde, hasta, tramo):
    """Uso de un proceso en cada tramo, con su media ya dividida entre las tomas."""
    return [
        {**t, "cpu_media": t["cpu_suma"] / t["tomas"], "ram_media_bytes": t["ram_suma"] / t["tomas"]}
        for t in consultas_procesos.leer_tramos(conexion, nombre, desde, hasta, tramo)
    ]


def seguimiento(conexion, filtros, tramos, agrupacion):
    """Evolución de un proceso, con subtotales por hora o por día."""
    datos = _leer_proceso(conexion, filtros.proceso, filtros, tramos)
    if not datos:
        return None
    filas, sistema = datos
    grupos, numero = [], 0
    for del_grupo in agrupar(filas, agrupacion, config.ZONA):
        detalle = []
        for fila in del_grupo:
            numero += 1
            detalle.append({**_agregar([fila], sistema), "numero": numero, "inicio": fila["inicio"],
                            "instancias": fila["instancias"]})
        grupos.append({
            "groupHeader": {"tipo": agrupacion, "valor": del_grupo[0]["inicio"]},
            "detail": detalle,
            "groupFooter": _agregar(del_grupo, sistema),
        })
    return {
        "clave": "seguimiento",
        "datos": [{"clave": "proceso", "tipo": "texto", "valor": filtros.proceso}],
        "tablas": [{
            "clave": "seguimiento",
            "columnHeader": [
                {"clave": "numero", "tipo": "entero"},
                {"clave": "inicio", "tipo": tipo_hora(filas)},
                {"clave": "instancias", "tipo": "entero"},
                {"clave": "cpu_media", "tipo": "porcentaje"},
                {"clave": "cpu_max", "tipo": "porcentaje"},
                {"clave": "aporte", "tipo": "porcentaje"},
                {"clave": "ram_media_bytes", "tipo": "megabytes"},
                {"clave": "ram_max_bytes", "tipo": "megabytes"},
            ],
            "grupos": grupos,
            "summary": _agregar(filas, sistema),
        }],
        "graficos": _graficos_de_proceso(filas, tramos),
    }


def _leer_proceso(conexion, nombre, filtros, tramos):
    """(tramos del proceso, tramos del equipo por su inicio), o None si no aparece."""
    sistema = {t["inicio"]: t for t in tramos}
    filas = [t for t in tramos_de_proceso(conexion, nombre, filtros.desde, filtros.hasta, filtros.tramo)
             if t["inicio"] in sistema]
    return (filas, sistema) if any(f["instancias"] for f in filas) else None


def _agregar(filas, sistema):
    """Media, máximo y aporte de varios tramos de un proceso.

    Como en el resto del informe, la media sale de las tomas y no de las medias de
    cada tramo. El aporte compara con el uso del equipo en esos mismos tramos.
    """
    tomas = sum(f["tomas"] for f in filas)
    cpu_media = sum(f["cpu_suma"] for f in filas) / tomas
    cpu_equipo = acumular([sistema[f["inicio"]] for f in filas]).resultado()["cpu_media"]
    return {
        "lineas": len(filas),
        "cpu_media": cpu_media,
        "cpu_max": max(f["cpu_max"] for f in filas),
        # Las dos medidas no se toman a la vez: con poco uso, podría pasar de 100.
        "aporte": min(100.0, _aporte(cpu_media, cpu_equipo)),
        "ram_media_bytes": sum(f["ram_suma"] for f in filas) / tomas,
        "ram_max_bytes": max(f["ram_max"] for f in filas),
    }


def _graficos_de_proceso(filas, tramos):
    return [
        grafico_aporte(filas, tramos),
        lineas("memoria", "tamano", filas, {"proceso": lambda f: f["ram_media_bytes"]}),
    ]


def grafico_aporte(tramos_proceso, tramos):
    """CPU del proceso junto a la del equipo entero: cuánto aporta al total."""
    equipo = lineas("aporte", "porcentaje", tramos, {"equipo": lambda t: t["cpu_suma"] / t["cpu_n"]})
    proceso = lineas("aporte", "porcentaje", tramos_proceso, {"proceso": lambda t: t["cpu_media"]})
    return {**equipo, "series": equipo["series"] + proceso["series"]}


# ---------- Subinformes ----------

def subinformes(conexion, filtros, tramos):
    """Un subinforme por cada proceso implicado: los que más CPU han usado.

    Es el subreport de Jasper: un informe dentro de otro, al que se le pasa un
    parámetro (el proceso) y que tiene sus propios datos, tablas y gráficos. Como
    tiene la misma forma que una sección, el renderizador lo pinta con el mismo código.
    """
    principales = consultas_procesos.leer_resumen(conexion, filtros.desde, filtros.hasta)[:SUBINFORMES]
    partes = [_subinforme(conexion, p["nombre"], filtros, tramos) for p in principales]
    partes = [p for p in partes if p]
    if not partes:
        return None
    return {"clave": "subinformes", "datos": [], "tablas": [], "graficos": [], "subinformes": partes}


def _subinforme(conexion, nombre, filtros, tramos):
    datos = _leer_proceso(conexion, nombre, filtros, tramos)
    if not datos:
        return None
    filas, sistema = datos
    total = _agregar(filas, sistema)
    mayores = sorted(filas, key=lambda f: f["cpu_media"], reverse=True)[:MAYORES]
    return {
        "clave": "subinforme",
        "titulo": {"clave": "subinforme.titulo", "datos": {"proceso": nombre}},
        "datos": [
            {"clave": "cpu_media", "tipo": "porcentaje_unidad", "valor": total["cpu_media"]},
            {"clave": "cpu_max", "tipo": "porcentaje_unidad", "valor": total["cpu_max"]},
            {"clave": "aporte", "tipo": "porcentaje_unidad", "valor": total["aporte"]},
            {"clave": "ram_max_bytes", "tipo": "tamano", "valor": total["ram_max_bytes"]},
        ],
        "tablas": [tabla_simple("mayores", {
            "comienzo": "momentoSegundos", "cpu_media": "porcentaje", "aporte": "porcentaje",
            "ram_media_bytes": "megabytes"},
            [{**_agregar([f], sistema), "comienzo": f["inicio"]} for f in mayores])],
        "graficos": _graficos_de_proceso(filas, tramos),
    }
