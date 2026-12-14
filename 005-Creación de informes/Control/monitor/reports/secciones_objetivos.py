"""Secciones de picos y eventos, y de objetivos y marcas."""

from itertools import groupby

from monitor import config
from monitor.db import consultas, consultas_objetivos, consultas_procesos
from monitor.reports.calculos import acumular, agrupar
from monitor.reports.piezas import elementos, sumar, tabla_simple

BARRAS = 10


def nombre_de(objetivo):
    """Nombre de un objetivo: una clave de texto y los datos que la completan."""
    if objetivo["limite"] is None:
        return {"clave": "objetivo.seguir", "datos": {"proceso": objetivo["proceso"]}}
    return {"clave": f"objetivo.{objetivo['metrica']}",
            "datos": {"limite": objetivo["limite"], "proceso": objetivo["proceso"]}}


def _medida(metrica, valor):
    """Valor con su unidad: en una misma columna hay porcentajes y grados."""
    return {"tipo": "grados_unidad" if metrica == "temp_cpu" else "porcentaje_unidad", "valor": valor}


# ---------- Picos y eventos ----------

def eventos(conexion, desde, hasta):
    """Cada vez que se ha superado un límite, agrupado por objetivo."""
    filas = consultas_objetivos.leer_eventos(conexion, desde, hasta)
    if not filas:
        return None
    grupos, resumen, todas = [], [], []
    for _, del_objetivo in groupby(filas, key=lambda f: f["objetivo_id"]):
        del_objetivo = list(del_objetivo)
        primero = del_objetivo[0]
        detalle = [{
            "numero": len(todas) + i,
            "comienzo": f["inicio"], "final": f["fin"], "duracion": f["fin"] - f["inicio"],
            "maximo": _medida(f["metrica"], f["maximo"]),
        } for i, f in enumerate(del_objetivo, start=1)]
        todas += detalle
        subtotal = sumar(detalle, ["duracion"])
        grupos.append({
            "groupHeader": {"tipo": "texto", "valor": nombre_de(primero)},
            "detail": detalle,
            "groupFooter": {**subtotal, "maximo": _medida(
                primero["metrica"], max(f["maximo"] for f in del_objetivo))},
        })
        resumen.append({"nombre": nombre_de(primero), "minutos": subtotal["duracion"] / 60})
    return {
        "clave": "eventos",
        "datos": [],
        "tablas": [{
            "clave": "eventos",
            "columnHeader": [
                {"clave": "numero", "tipo": "entero"},
                {"clave": "comienzo", "tipo": "momentoSegundos"},
                {"clave": "final", "tipo": "momentoSegundos"},
                {"clave": "duracion", "tipo": "duracion"},
                {"clave": "maximo", "tipo": "medida"},
            ],
            "grupos": grupos,
            # El total solo cuenta eventos. No suma las duraciones, porque dos límites
            # superados a la vez contarían dos veces el mismo rato, ni da un máximo,
            # que mezclaría porcentajes con grados.
            "summary": sumar(todas, []),
        }],
        "graficos": [elementos("eventos", "barras", resumen, "minutos", "minutos_unidad")],
    }


# ---------- Objetivos y marcas ----------

def marcas_objetivos(conexion, desde, hasta, ahora):
    objetivos = consultas_objetivos.leer_objetivos(conexion)
    marcas = [_fila_de_marca(conexion, m, ahora)
              for m in consultas_objetivos.leer_marcas_del_intervalo(conexion, desde, hasta)]
    if not objetivos and not marcas:
        return None
    tablas = [
        *_tabla_de_limites(conexion, [o for o in objetivos if o["limite"] is not None], desde, hasta),
        *_tabla_de_seguidos(conexion, {o["proceso"] for o in objetivos if o["proceso"]}, desde, hasta),
    ]
    graficos = []
    if marcas:
        tablas.append(_tabla_de_marcas(marcas))
        graficos.append(elementos("marcas", "barras", marcas[:BARRAS], "minutos", "minutos_unidad"))
    return {"clave": "marcas_objetivos", "datos": [], "tablas": tablas, "graficos": graficos}


def _fila_de_marca(conexion, marca, ahora):
    """La marca entera, aunque parte de ella quede fuera del intervalo del informe."""
    fin = marca["fin"] or ahora
    uso = acumular(consultas.leer_tramos(conexion, marca["inicio"], fin, 3600)).resultado()
    return {
        "nombre": marca["nombre"], "inicio": marca["inicio"], "comienzo": marca["inicio"],
        "final": marca["fin"], "duracion": fin - marca["inicio"], "minutos": (fin - marca["inicio"]) / 60,
        "cpu_media": uso["cpu_media"], "cpu_max": uso["cpu_max"], "ram_max": uso["ram_max"],
    }


def _tabla_de_marcas(marcas):
    for numero, marca in enumerate(marcas, start=1):
        marca["numero"] = numero
    return {
        "clave": "marcas",
        "columnHeader": [
            {"clave": "numero", "tipo": "entero"},
            {"clave": "nombre", "tipo": "texto", "titulo": "marca"},
            {"clave": "comienzo", "tipo": "momento"},
            {"clave": "final", "tipo": "momento"},
            {"clave": "duracion", "tipo": "duracion"},
            {"clave": "cpu_media", "tipo": "porcentaje"},
            {"clave": "cpu_max", "tipo": "porcentaje"},
            {"clave": "ram_max", "tipo": "porcentaje"},
        ],
        "grupos": [
            {"groupHeader": {"tipo": "dia", "valor": filas[0]["inicio"]},
             "detail": filas, "groupFooter": sumar(filas, ["duracion"])}
            for filas in agrupar(marcas, "dia", config.ZONA)
        ],
        "summary": sumar(marcas, ["duracion"]),
    }


def _tabla_de_limites(conexion, objetivos, desde, hasta):
    if not objetivos:
        return []
    todos = consultas_objetivos.leer_eventos(conexion, desde, hasta)
    filas = []
    for objetivo in objetivos:
        suyos = [e for e in todos if e["objetivo_id"] == objetivo["id"]]
        filas.append({
            "objetivo": nombre_de(objetivo),
            "eventos": len(suyos),
            "duracion": sum(e["fin"] - e["inicio"] for e in suyos),
            "maximo": _medida(objetivo["metrica"], max(e["maximo"] for e in suyos)) if suyos else None,
        })
    return [tabla_simple("limites", {
        "objetivo": "texto", "eventos": "entero", "duracion": "duracion", "maximo": "medida"}, filas)]


def _tabla_de_seguidos(conexion, nombres, desde, hasta):
    filas = [p for p in consultas_procesos.leer_resumen(conexion, desde, hasta) if p["nombre"] in nombres]
    if not filas:
        return []
    tabla = tabla_simple("seguidos", {
        "nombre": "texto", "cpu_media": "porcentaje", "cpu_max": "porcentaje",
        "ram_media_bytes": "megabytes"}, filas)
    tabla["columnHeader"][0]["titulo"] = "proceso"
    return [tabla]
