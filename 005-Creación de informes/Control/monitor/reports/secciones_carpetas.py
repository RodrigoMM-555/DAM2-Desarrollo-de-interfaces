"""Secciones que salen de los escaneos: almacenamiento y evolución.

Las dos trabajan con un reparto en dos niveles: las carpetas de dentro de la raíz
y las que hay dentro de cada una. Lo que no cabe en la tabla se suma en una línea
«Otras», así que los subtotales y el total siempre cuadran con el escaneo.

Los nombres que pone la aplicación («Archivos sueltos») no son texto sino una
clave: {"clave": "carpeta.sueltos"}. Se traducen al pintarlos.
"""

from monitor import config
from monitor.db import consultas_disco as bd

PORCIONES = 6  # sectores del gráfico circular, contando «Otras»
BARRAS = 10


# ---------- Piezas comunes ----------

def _linea(nombre, carpeta):
    return {"nombre": nombre, "bytes": carpeta["bytes"], "archivos": carpeta["archivos"]}


def _sueltos(carpeta):
    """Línea con los archivos que están directamente en la carpeta."""
    if not carpeta["archivos_propios"]:
        return []
    return [{"nombre": {"clave": "carpeta.sueltos"}, "bytes": carpeta["bytes_propios"],
             "archivos": carpeta["archivos_propios"]}]


def ultimo_nombre(ruta):
    return ruta.rsplit("/", 1)[-1]


def sumar(filas, campos):
    """Subtotal o total: número de líneas y suma de cada campo."""
    return {"lineas": len(filas), **{campo: sum(f[campo] for f in filas) for campo in campos}}


def recortar(filas, maximo, campos):
    """Deja las primeras y junta el resto en una sola línea «Otras (n)»."""
    if len(filas) <= maximo:
        return filas
    resto = filas[maximo - 1:]
    otras = {**sumar(resto, campos), "nombre": {"clave": "carpeta.otras", "datos": {"n": len(resto)}}}
    return [*filas[:maximo - 1], otras]


def _por_tamano(filas):
    return sorted(filas, key=lambda f: f["bytes"], reverse=True)


# ---------- Almacenamiento ----------

def almacenamiento(conexion, escaneo):
    """Grupo = carpeta de primer nivel; línea = lo que hay dentro de ella."""
    identificador = escaneo["id"]
    raiz = bd.leer_carpeta(conexion, identificador, "")
    hijas = bd.leer_hijas(conexion, identificador, "")
    nietas = bd.leer_nietas(conexion, identificador, "")

    grupos = []
    for hija in hijas[:config.MAX_GRUPOS_CARPETAS]:
        dentro = [_linea(ultimo_nombre(n["ruta"]), n) for n in nietas if n["padre"] == hija["ruta"]]
        grupos.append((hija["ruta"], _por_tamano(dentro + _sueltos(hija))))

    resto = [_linea(h["ruta"], h) for h in hijas[config.MAX_GRUPOS_CARPETAS:]] + _sueltos(raiz)
    if resto:
        grupos.append(({"clave": "carpeta.resto"}, _por_tamano(resto)))

    return {
        "clave": "almacenamiento",
        "datos": [
            {"clave": "ocupado", "tipo": "tamano", "valor": raiz["bytes"]},
            {"clave": "archivos", "tipo": "entero", "valor": raiz["archivos"]},
            {"clave": "sin_permiso", "tipo": "entero", "valor": escaneo["sin_permiso"]},
        ],
        "tablas": [_tabla_carpetas(grupos, raiz["bytes"])],
        "graficos": graficos_de_reparto(raiz, hijas, nietas),
    }


def _tabla_carpetas(grupos, total):
    campos = ("archivos", "bytes")

    def con_porcentaje(fila):
        return {**fila, "pct": 100 * fila["bytes"] / total if total else 0}

    salida, numero, todas = [], 0, []
    for nombre, filas in grupos:
        filas = recortar(filas, config.MAX_FILAS_CARPETAS, campos)
        detalle = []
        for fila in filas:
            numero += 1
            detalle.append({"numero": numero, **con_porcentaje(fila)})
        todas += filas
        salida.append({
            "groupHeader": {"tipo": "texto", "valor": nombre},
            "detail": detalle,
            "groupFooter": con_porcentaje(sumar(filas, campos)),
        })
    return {
        "clave": "carpetas",
        "columnHeader": [
            {"clave": "numero", "tipo": "entero"}, {"clave": "nombre", "tipo": "texto"},
            {"clave": "archivos", "tipo": "entero"}, {"clave": "bytes", "tipo": "megabytes"},
            {"clave": "pct", "tipo": "porcentaje"},
        ],
        "grupos": salida,
        "summary": con_porcentaje(sumar(todas, campos)),
    }


def graficos_de_reparto(carpeta, hijas, nietas):
    """Sectores: en qué se reparte la carpeta. Barras: las más grandes de dentro."""
    partes = _por_tamano([_linea(ultimo_nombre(h["ruta"]), h) for h in hijas] + _sueltos(carpeta))
    graficos = []
    if carpeta["bytes"]:
        graficos.append(_elementos("reparto", "sectores", recortar(partes, PORCIONES, ("bytes",))))
    if nietas:
        prefijo = len(carpeta["ruta"]) + 1 if carpeta["ruta"] else 0
        mayores = [{"nombre": n["ruta"][prefijo:], "bytes": n["bytes"]} for n in nietas[:BARRAS]]
        graficos.append(_elementos("mayores", "barras", mayores))
    return graficos


def _elementos(clave, forma, filas, campo="bytes"):
    return {
        "clave": clave, "forma": forma, "tipo": "tamano",
        "elementos": [{"nombre": f["nombre"], "valor": f[campo]} for f in filas],
    }


# ---------- Evolución ----------

def _piezas(conexion, escaneo):
    """Trocea el escaneo en piezas que no se pisan: {clave: bytes}. Su suma es el total.

    Si se compararan todos los niveles, un archivo nuevo saldría varias veces: en
    su carpeta, en la que la contiene y así hasta la raíz.
    """
    piezas = {(n["ruta"], False): n["bytes"] for n in bd.leer_nietas(conexion, escaneo["id"], "")}
    for carpeta in [bd.leer_carpeta(conexion, escaneo["id"], ""), *bd.leer_hijas(conexion, escaneo["id"], "")]:
        if carpeta["bytes_propios"]:
            piezas[(carpeta["ruta"], True)] = carpeta["bytes_propios"]
    return piezas


def _nombre_pieza(ruta, sueltos):
    if not sueltos:
        return ruta
    return {"clave": "carpeta.sueltos_en", "datos": {"ruta": ruta}} if ruta else {"clave": "carpeta.sueltos"}


def comparar_piezas(antes, despues):
    """Devuelve (han crecido, han encogido, sin cambios)."""
    crecen, encogen, iguales = [], [], []
    for clave in sorted(antes.keys() | despues.keys()):
        a, d = antes.get(clave, 0), despues.get(clave, 0)
        fila = {"nombre": _nombre_pieza(*clave), "antes": a, "despues": d, "diferencia": d - a}
        (crecen if d > a else encogen if d < a else iguales).append(fila)
    crecen.sort(key=lambda f: f["diferencia"], reverse=True)
    encogen.sort(key=lambda f: f["diferencia"])
    return crecen, encogen, iguales


def evolucion(conexion, escaneo, anterior):
    """Qué ha crecido y qué ha encogido entre dos escaneos de la misma carpeta."""
    campos = ("antes", "despues", "diferencia")
    crecen, encogen, iguales = comparar_piezas(_piezas(conexion, anterior), _piezas(conexion, escaneo))

    grupos, numero, todas = [], 0, []
    for nombre, filas, maximo in (("crecen", crecen, config.MAX_CAMBIOS),
                                  ("encogen", encogen, config.MAX_CAMBIOS),
                                  ("iguales", iguales, 1)):
        if not filas:
            continue
        todas += filas
        detalle = []
        for fila in recortar(filas, maximo, campos):
            numero += 1
            detalle.append({"numero": numero, **_con_cambio(fila)})
        grupos.append({
            "groupHeader": {"tipo": "texto", "valor": {"clave": f"evolucion.{nombre}"}},
            "detail": detalle,
            "groupFooter": {**_con_cambio(sumar(filas, campos)), "lineas": len(detalle)},
        })

    cambios = sorted(crecen + encogen, key=lambda f: abs(f["diferencia"]), reverse=True)[:BARRAS]
    cambios.sort(key=lambda f: f["diferencia"], reverse=True)
    return {
        "clave": "evolucion",
        "datos": [
            {"clave": "antes", "tipo": "escaneo", "valor": {"fecha": anterior["fin"], "bytes": anterior["bytes"]}},
            {"clave": "despues", "tipo": "escaneo", "valor": {"fecha": escaneo["fin"], "bytes": escaneo["bytes"]}},
        ],
        "tablas": [{
            "clave": "cambios",
            "columnHeader": [
                {"clave": "numero", "tipo": "entero"}, {"clave": "nombre", "tipo": "texto"},
                {"clave": "antes", "tipo": "megabytes"}, {"clave": "despues", "tipo": "megabytes"},
                {"clave": "diferencia", "tipo": "diferencia"}, {"clave": "cambio_pct", "tipo": "cambio"},
            ],
            "grupos": grupos,
            "summary": {**_con_cambio(sumar(todas, campos)), "lineas": numero},
        }],
        "graficos": [_elementos("cambios", "barras", cambios, "diferencia")] if cambios else [],
    }


def _con_cambio(fila):
    """Añade el cambio en %. Es None si antes no había nada: no se puede dividir entre 0."""
    return {**fila, "cambio_pct": 100 * fila["diferencia"] / fila["antes"] if fila["antes"] else None}


def cifras(escaneo, anterior):
    """Cifras principales para enseñar en pantalla encima del informe."""
    lista = [
        {"clave": "escaneado", "tipo": "tamano", "valor": escaneo["bytes"]},
        {"clave": "archivos", "tipo": "entero", "valor": escaneo["archivos"]},
    ]
    if anterior:
        lista.append({"clave": "cambio", "tipo": "tamanoConSigno", "valor": escaneo["bytes"] - anterior["bytes"]})
    return lista


# ---------- Explorador de la pantalla de almacenamiento ----------

def explorar(conexion, escaneo, anterior, ruta):
    """Contenido de una carpeta. Devuelve None si no está guardada."""
    carpeta = bd.leer_carpeta(conexion, escaneo["id"], ruta)
    if not carpeta:
        return None
    hijas = bd.leer_hijas(conexion, escaneo["id"], ruta)
    antes = None
    if anterior:
        antes = {h["ruta"]: h["bytes"] for h in bd.leer_hijas(conexion, anterior["id"], ruta)}
    filas = [
        {**_linea(ultimo_nombre(h["ruta"]), h), "ruta": h["ruta"],
         "diferencia": None if antes is None else h["bytes"] - antes.get(h["ruta"], 0)}
        for h in hijas
    ]
    filas += [{**f, "ruta": None, "diferencia": None} for f in _sueltos(carpeta)]
    return {
        "escaneo": escaneo,
        "anterior": anterior,
        "ruta": ruta,
        "bytes": carpeta["bytes"],
        "archivos": carpeta["archivos"],
        "filas": _por_tamano(filas),
        "graficos": graficos_de_reparto(carpeta, hijas, bd.leer_nietas(conexion, escaneo["id"], ruta)),
    }
