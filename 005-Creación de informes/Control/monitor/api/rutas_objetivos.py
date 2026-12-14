"""Rutas de marcas y objetivos."""

import time

from flask import Blueprint, jsonify, request

from monitor import config
from monitor.db import consultas_objetivos, consultas_procesos
from monitor.db.conexion import abrir
from monitor.reports.filtros import ErrorFiltro

LIMITE_MAXIMO = {"cpu": 100, "ram": 100, "gpu": 100, "proceso": 100, "temp_cpu": 110}


def crear_rutas(ruta_bd):
    rutas = Blueprint("objetivos", __name__)

    def todo(conexion):
        return jsonify(
            marcas=consultas_objetivos.leer_marcas(conexion),
            objetivos=consultas_objetivos.leer_resumen_objetivos(conexion),
            procesos=consultas_procesos.leer_nombres(conexion),
        )

    @rutas.get("/api/objetivos")
    def listar():
        with abrir(ruta_bd) as conexion:
            return todo(conexion)

    @rutas.post("/api/marcas/<accion>")
    def controlar_marca(accion):
        ahora = int(time.time())
        with abrir(ruta_bd) as conexion:
            if accion == "abrir":
                nombre = _texto("nombre", "falta_nombre")
                if any(m["fin"] is None for m in consultas_objetivos.leer_marcas(conexion)):
                    raise ErrorFiltro("marca_abierta")
                consultas_objetivos.abrir_marca(conexion, nombre, ahora)
            elif accion == "cerrar":
                consultas_objetivos.cerrar_marca(conexion, ahora)
            elif accion == "borrar":
                consultas_objetivos.borrar_marca(conexion, request.form.get("id"))
            else:
                return jsonify(error="no_encontrado"), 404
            return todo(conexion)

    @rutas.post("/api/objetivos/<accion>")
    def controlar_objetivo(accion):
        with abrir(ruta_bd) as conexion:
            if accion == "crear":
                nuevo = _leer_objetivo()
                actuales = consultas_objetivos.leer_objetivos(conexion)
                if len(actuales) >= config.MAX_OBJETIVOS:
                    raise ErrorFiltro("demasiados_objetivos")
                if any((o["metrica"], o["proceso"], o["limite"]) == nuevo for o in actuales):
                    raise ErrorFiltro("objetivo_repetido")
                consultas_objetivos.crear_objetivo(conexion, *nuevo, int(time.time()))
            elif accion == "borrar":
                consultas_objetivos.borrar_objetivo(conexion, request.form.get("id"))
            else:
                return jsonify(error="no_encontrado"), 404
            return todo(conexion)

    return rutas


def _texto(campo, codigo_si_falta):
    texto = " ".join(request.form.get(campo, "").split())[:config.MAX_LARGO_NOMBRE]
    if not texto:
        raise ErrorFiltro(codigo_si_falta)
    return texto


def _leer_objetivo():
    """Devuelve (métrica, proceso, límite), ya comprobados."""
    metrica = request.form.get("metrica")
    if metrica not in LIMITE_MAXIMO:
        raise ErrorFiltro("metrica_no_valida")
    proceso = _texto("proceso", "falta_proceso") if metrica == "proceso" else None
    texto = request.form.get("limite", "").strip()
    if not texto and metrica == "proceso":
        return metrica, proceso, None  # solo se sigue, sin límite
    try:
        limite = float(texto)
    except ValueError:
        raise ErrorFiltro("limite_no_valido") from None
    if not 0 < limite < LIMITE_MAXIMO[metrica]:  # también descarta «nan»
        raise ErrorFiltro("limite_no_valido")
    return metrica, proceso, limite
