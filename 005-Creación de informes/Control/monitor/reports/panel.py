"""Datos de la pantalla «Monitor»: los mismos cálculos y gráficos que el informe."""

from monitor import config
from monitor.db import consultas, consultas_procesos
from monitor.reports import secciones_tiempo as tiempo
from monitor.reports.calculos import acumular
from monitor.reports.secciones_procesos import grafico_aporte, tramos_de_proceso

# Cada punto del gráfico en vivo resume unas dos lecturas de procesos (las menos
# frecuentes): con un tramo más corto, algunos quedarían vacíos y la línea se cortaría.
TRAMO_EN_VIVO = 2 * config.SEGUNDOS_ENTRE_PROCESOS


def construir(conexion, desde, hasta, tramo, proceso=None):
    """Gráficos del intervalo. `cabecera` tiene lo que necesita el eje de tiempo."""
    tramos = consultas.leer_tramos(conexion, desde, hasta, tramo)
    panel = {"cabecera": {"desde": desde, "hasta": hasta, "tramo": tramo}, "graficos": [], "cifras": []}
    if not tramos:
        return panel
    panel["graficos"] = [
        tiempo.grafico_uso(tramos), tiempo.grafico_red(tramos), tiempo.grafico_disco(tramos),
        *tiempo.graficos_sensores(tramos),
    ]
    if proceso:
        del_proceso = tramos_de_proceso(conexion, proceso, desde, hasta, tramo)
        panel["graficos"].insert(0, {**grafico_aporte(del_proceso, tramos), "proceso": proceso})
    panel["cifras"] = tiempo.cifras(tramos)
    return panel


def en_vivo(conexion, ahora, proceso=None):
    """Los últimos minutos. Las cifras son las del último tramo, no las del intervalo."""
    hasta = ahora + 1
    panel = construir(conexion, hasta - config.MINUTOS_EN_VIVO * 60, hasta, TRAMO_EN_VIVO, proceso)
    ultimos = consultas.leer_tramos(conexion, hasta - 2 * TRAMO_EN_VIVO, hasta, TRAMO_EN_VIVO)
    panel["cifras"] = _cifras_del_momento(ultimos[-1]) if ultimos else []
    return panel


def _cifras_del_momento(tramo):
    r = acumular([tramo]).resultado()
    cifras = [
        ("cpu", "porcentaje_unidad", r["cpu_media"]),
        ("ram", "porcentaje_unidad", r["ram_media"]),
        ("gpu", "porcentaje_unidad", r["gpu_media"]),
        ("temp_cpu", "grados_unidad", r["temp_cpu_media"]),
        ("bajada", "velocidad_unidad", tramo["bajada_bytes"] / tramo["segundos"]),
        ("subida", "velocidad_unidad", tramo["subida_bytes"] / tramo["segundos"]),
        ("escritura", "velocidad_unidad", tramo["escritura_bytes"] / tramo["segundos"]),
    ]
    return [{"clave": c, "tipo": t, "valor": v} for c, t, v in cifras if v is not None]


def procesos_del_intervalo(conexion, desde, hasta):
    """Media de cada proceso, con la misma forma que la lista en vivo."""
    return [
        {"nombre": p["nombre"], "instancias": p["instancias"],
         "cpu_pct": p["cpu_media"], "ram_bytes": p["ram_media_bytes"]}
        for p in consultas_procesos.leer_resumen(conexion, desde, hasta)
    ]
