"""Secciones que salen de las muestras grabadas: resumen, CPU, RAM, red, disco y detalle."""

from monitor import config
from monitor.reports.calculos import PORCENTAJES, acumular, agrupar

# Columna → tipo, que decide cómo se formatea.
TIPOS = {
    "numero": "entero",
    "inicio": "hora",
    "muestras": "entero",
    "cpu_media": "porcentaje",
    "cpu_max": "porcentaje",
    "cpu_min": "porcentaje",
    "ram_media": "porcentaje",
    "ram_max": "porcentaje",
    "ram_min": "porcentaje",
    "bajada_bytes": "megabytes",
    "subida_bytes": "megabytes",
    "lectura_bytes": "megabytes",
    "escritura_bytes": "megabytes",
}

# Todas las secciones con detalle son la misma tabla con distintas columnas.
COLUMNAS = {
    "cpu": ("cpu_media", "cpu_max", "cpu_min"),
    "ram": ("ram_media", "ram_max", "ram_min"),
    "red": ("bajada_bytes", "subida_bytes"),
    "disco": ("lectura_bytes", "escritura_bytes"),
    "detalle": ("cpu_media", "cpu_max", "ram_media", "ram_max",
                "bajada_bytes", "subida_bytes", "lectura_bytes", "escritura_bytes"),
}


def construir(clave, tramos, agrupacion, ocupacion):
    """Devuelve la sección pedida: {clave, datos, tablas, graficos}."""
    if clave == "resumen":
        return _resumen(tramos, ocupacion)
    graficos = {
        "cpu": lambda: [_lineas("cpu", "porcentaje", tramos, {"media": _media("cpu"), "maximo": _campo("cpu_max")})],
        "ram": lambda: [_lineas("ram", "porcentaje", tramos, {"media": _media("ram"), "maximo": _campo("ram_max")})],
        "red": lambda: [_grafico_red(tramos)],
        "disco": lambda: [_lineas("disco", "velocidad", tramos,
                                  {"lectura": _velocidad("lectura_bytes"), "escritura": _velocidad("escritura_bytes")})],
        "detalle": lambda: [],
    }
    return {
        "clave": clave,
        "datos": [],
        "tablas": [tabla_por_tramos(tramos, COLUMNAS[clave], agrupacion)],
        "graficos": graficos[clave](),
    }


def cifras(tramos):
    """Cifras principales para enseñar en pantalla encima del informe."""
    total = acumular(tramos).resultado()
    claves = {"cpu_media": "porcentaje_unidad", "cpu_max": "porcentaje_unidad",
              "ram_media": "porcentaje_unidad", "ram_max": "porcentaje_unidad",
              "bajada_bytes": "tamano", "escritura_bytes": "tamano"}
    return [{"clave": clave, "tipo": tipo, "valor": total[clave]} for clave, tipo in claves.items()]


# ---------- Tablas ----------

def tabla_por_tramos(tramos, columnas, agrupacion):
    """Bandas columnHeader, groupHeader, detail, groupFooter y summary."""
    claves = ("numero", "inicio", "muestras", *columnas)
    agregadas = ("lineas", "muestras", *columnas)
    grupos = []
    numero = 0  # REPORT_COUNT: no se reinicia al cambiar de grupo
    for filas in agrupar(tramos, agrupacion, config.ZONA):
        detalle = []
        for fila in filas:
            numero += 1
            valores = {**acumular([fila]).resultado(), "numero": numero, "inicio": fila["inicio"]}
            detalle.append(_elegir(valores, claves))
        grupos.append({
            "groupHeader": {"tipo": agrupacion, "valor": filas[0]["inicio"]},
            "detail": detalle,
            "groupFooter": _elegir(acumular(filas).resultado(), agregadas),
        })
    return {
        "clave": "tramos",
        "columnHeader": [{"clave": c, "tipo": TIPOS[c]} for c in claves],
        "grupos": grupos,
        "summary": _elegir(acumular(tramos).resultado(), agregadas),
    }


def _elegir(valores, claves):
    return {clave: valores[clave] for clave in claves}


def _resumen(tramos, ocupacion):
    """Picos, totales y ocupación final."""
    total = acumular(tramos)
    r = total.resultado()
    niveles = [
        {"metrica": {"clave": f"metrica.{m}"}, "media": r[f"{m}_media"], "max": r[f"{m}_max"],
         "min": r[f"{m}_min"], "pico": total.inicio_pico[m]}
        for m in PORCENTAJES
    ]
    volumen = [
        {"concepto": {"clave": f"volumen.{campo}"}, "total": suma, "velocidad": suma / total.segundos}
        for campo, suma in total.sumas.items()
    ]
    datos = [
        {"clave": "tiempo", "tipo": "duracion", "valor": total.segundos},
        {"clave": "disco", "tipo": "ocupacion",
         "valor": {"usado": ocupacion["disco_usado_bytes"], "total": ocupacion["disco_total_bytes"]}},
    ]
    if ocupacion["swap_total_bytes"]:
        datos.append({"clave": "swap", "tipo": "ocupacion", "valor": {
            "usado": ocupacion["swap_usada_bytes"], "total": ocupacion["swap_total_bytes"]}})
    return {
        "clave": "resumen",
        "datos": datos,
        "tablas": [
            tabla_simple("niveles", {"metrica": "texto", "media": "porcentaje", "max": "porcentaje",
                                     "min": "porcentaje", "pico": "momento"}, niveles),
            tabla_simple("volumen", {"concepto": "texto", "total": "megabytes", "velocidad": "velocidad"}, volumen),
        ],
        "graficos": [
            _lineas("uso", "porcentaje", tramos, {"cpu": _media("cpu"), "ram": _media("ram")}),
            _grafico_red(tramos),
        ],
    }


def tabla_simple(clave, columnas, filas):
    """Tabla sin agrupar: un único grupo sin cabecera ni subtotal."""
    return {
        "clave": clave,
        "columnHeader": [{"clave": c, "tipo": tipo} for c, tipo in columnas.items()],
        "grupos": [{"groupHeader": None, "detail": filas, "groupFooter": None}],
        "summary": None,
    }


# ---------- Gráficos: los mismos tramos que las tablas ----------

def _media(metrica):
    return lambda t: t[f"{metrica}_suma"] / t["muestras"]


def _campo(campo):
    return lambda t: t[campo]


def _velocidad(campo):
    return lambda t: t[campo] / t["segundos"]


def _lineas(clave, tipo, tramos, series):
    return {
        "clave": clave,
        "forma": "lineas",
        "tipo": tipo,
        "series": [
            {"clave": nombre, "puntos": [[t["inicio"], valor(t)] for t in tramos]}
            for nombre, valor in series.items()
        ],
    }


def _grafico_red(tramos):
    return _lineas("red", "velocidad", tramos,
                   {"bajada": _velocidad("bajada_bytes"), "subida": _velocidad("subida_bytes")})
