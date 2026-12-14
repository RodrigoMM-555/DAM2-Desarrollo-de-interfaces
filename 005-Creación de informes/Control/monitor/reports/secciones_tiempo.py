"""Secciones que salen de las muestras grabadas: resumen, CPU, RAM, red, disco y detalle."""

from monitor import config
from monitor.reports.calculos import acumular, agrupar
from monitor.reports.piezas import lineas, tabla_simple

# Columna → tipo, que decide cómo se formatea.
TIPOS = {
    "numero": "entero",
    "muestras": "entero",
    "cpu_media": "porcentaje",
    "cpu_max": "porcentaje",
    "cpu_min": "porcentaje",
    "ram_media": "porcentaje",
    "ram_max": "porcentaje",
    "ram_min": "porcentaje",
    "gpu_media": "porcentaje",
    "gpu_max": "porcentaje",
    "gpu_ram_max": "porcentaje",
    "temp_gpu_max": "grados",
    "temp_cpu_media": "grados",
    "temp_cpu_max": "grados",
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
    "sensores": ("gpu_media", "gpu_max", "gpu_ram_max", "temp_gpu_max", "temp_cpu_media", "temp_cpu_max"),
    "detalle": ("cpu_media", "cpu_max", "ram_media", "ram_max",
                "bajada_bytes", "subida_bytes", "lectura_bytes", "escritura_bytes"),
}


def construir(clave, tramos, agrupacion, ocupacion):
    """Devuelve la sección pedida: {clave, datos, tablas, graficos}, o None sin datos."""
    if clave == "resumen":
        return _resumen(tramos, ocupacion)
    if clave == "sensores" and not any(hay_datos(tramos, m) for m in ("gpu", "temp_gpu", "temp_cpu")):
        return None
    return {
        "clave": clave,
        "datos": [],
        "tablas": [tabla_por_tramos(tramos, COLUMNAS[clave], agrupacion)],
        "graficos": _graficos_de(clave, tramos),
    }


def hay_datos(tramos, metrica):
    return any(t[f"{metrica}_n"] for t in tramos)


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
        "columnHeader": [{"clave": c, "tipo": tipo_hora(tramos) if c == "inicio" else TIPOS[c]} for c in claves],
        "grupos": grupos,
        "summary": _elegir(acumular(tramos).resultado(), agregadas),
    }


def tipo_hora(tramos):
    """Con tramos de menos de un minuto hay que escribir también los segundos."""
    return "horaSegundos" if any(t["inicio"] % 60 for t in tramos) else "hora"


def _elegir(valores, claves):
    return {clave: valores[clave] for clave in claves}


def _resumen(tramos, ocupacion):
    """Picos, totales y ocupación final."""
    total = acumular(tramos)
    r = total.resultado()
    niveles = [
        {"metrica": {"clave": f"metrica.{m}"}, "media": r[f"{m}_media"], "max": r[f"{m}_max"],
         "min": r[f"{m}_min"], "pico": total.inicio_pico[m]}
        for m in ("cpu", "ram", "gpu") if r[f"{m}_media"] is not None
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
            grafico_uso(tramos),
            grafico_red(tramos),
        ],
    }


# ---------- Gráficos: los mismos tramos que las tablas ----------

def _media(metrica):
    return lambda t: t[f"{metrica}_suma"] / t[f"{metrica}_n"] if t[f"{metrica}_n"] else None


def _campo(campo):
    return lambda t: t[campo]


def _velocidad(campo):
    return lambda t: t[campo] / t["segundos"]


def grafico_uso(tramos):
    return lineas("uso", "porcentaje", tramos, {"cpu": _media("cpu"), "ram": _media("ram")})


def grafico_red(tramos):
    return lineas("red", "velocidad", tramos,
                  {"bajada": _velocidad("bajada_bytes"), "subida": _velocidad("subida_bytes")})


def grafico_disco(tramos):
    return lineas("disco", "velocidad", tramos,
                  {"lectura": _velocidad("lectura_bytes"), "escritura": _velocidad("escritura_bytes")})


def graficos_sensores(tramos):
    """GPU y temperaturas, solo con los sensores que tenga el equipo."""
    graficos = []
    if hay_datos(tramos, "gpu"):
        graficos.append(lineas("gpu", "porcentaje", tramos, {"gpu": _media("gpu"), "gpu_ram": _media("gpu_ram")}))
    temperaturas = {m: _media(m) for m in ("temp_cpu", "temp_gpu") if hay_datos(tramos, m)}
    if temperaturas:
        graficos.append(lineas("temperaturas", "grados", tramos, temperaturas))
    return graficos


def _graficos_de(clave, tramos):
    if clave in ("cpu", "ram"):
        return [lineas(clave, "porcentaje", tramos, {"media": _media(clave), "maximo": _campo(f"{clave}_max")})]
    return {
        "red": lambda: [grafico_red(tramos)],
        "disco": lambda: [grafico_disco(tramos)],
        "sensores": lambda: graficos_sensores(tramos),
        "detalle": lambda: [],
    }[clave]()
