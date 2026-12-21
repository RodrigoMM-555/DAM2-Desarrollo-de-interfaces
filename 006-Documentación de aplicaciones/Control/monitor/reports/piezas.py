"""Piezas que comparten las secciones del informe."""


def sumar(filas, campos):
    """Subtotal o total: número de líneas y suma de cada campo."""
    return {"lineas": len(filas), **{campo: sum(f[campo] for f in filas) for campo in campos}}


def tabla_simple(clave, columnas, filas):
    """Tabla sin agrupar: un único grupo sin cabecera ni subtotal."""
    return {
        "clave": clave,
        "columnHeader": [{"clave": c, "tipo": tipo} for c, tipo in columnas.items()],
        "grupos": [{"groupHeader": None, "detail": filas, "groupFooter": None}],
        "summary": None,
    }


def elementos(clave, forma, filas, campo="bytes", tipo="tamano"):
    """Gráfico de sectores o de barras: un elemento por fila."""
    return {
        "clave": clave, "forma": forma, "tipo": tipo,
        "elementos": [{"nombre": f["nombre"], "valor": f[campo]} for f in filas],
    }


def lineas(clave, tipo, tramos, series):
    """Gráfico de líneas. `series` es {nombre: función que saca el valor de un tramo}."""
    return {
        "clave": clave,
        "forma": "lineas",
        "tipo": tipo,
        "series": [
            {"clave": nombre, "puntos": [[t["inicio"], valor(t)] for t in tramos]}
            for nombre, valor in series.items()
        ],
    }
