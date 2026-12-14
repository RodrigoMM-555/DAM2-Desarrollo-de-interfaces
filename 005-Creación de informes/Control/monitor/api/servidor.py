"""Servidor local: sirve la interfaz y la API JSON."""

from flask import Flask, jsonify, request
from werkzeug.exceptions import HTTPException

from monitor import config
from monitor.collector.recolector import Recolector
from monitor.db import consultas
from monitor.db.conexion import abrir, crear_esquema
from monitor.reports import modelo
from monitor.reports.filtros import ErrorFiltro, validar


def crear_app(ruta_bd=config.BD_REAL, origen="real", recolector=None):
    """Crea la aplicación. Los tests le pasan su propia base de datos."""
    app = Flask(__name__, static_folder=str(config.RAIZ / "static"), static_url_path="")
    # Solo se responde si la dirección es la local. Evita que una web externa
    # llegue a esta API haciendo que su dominio apunte a 127.0.0.1.
    app.config["TRUSTED_HOSTS"] = ["127.0.0.1", "localhost"]
    crear_esquema(ruta_bd)
    recolector = recolector or Recolector(ruta_bd)

    @app.get("/")
    def inicio():
        return app.send_static_file("index.html")

    @app.get("/api/estado")
    def estado():
        with abrir(ruta_bd) as conexion:
            disponibles = consultas.leer_disponibles(conexion)
        return jsonify(
            origen=origen,
            recolector="demo" if origen == "demo" else recolector.estado(),
            disponibles=disponibles,
            zona=config.NOMBRE_ZONA,
        )

    @app.post("/api/recolector/<accion>")
    def controlar_recolector(accion):
        # Otra web puede enviar formularios a esta dirección, pero no puede añadir
        # una cabecera propia: exigirla garantiza que la orden sale de la interfaz.
        if request.headers.get("X-Monitor") != "1":
            return jsonify(error="no_permitido"), 403
        if origen == "demo":
            return jsonify(error="recolector_en_demo"), 409
        if accion == "iniciar":
            if not recolector.iniciar():
                return jsonify(error="otro_recolector"), 409
        elif accion == "detener":
            recolector.detener()
        else:
            return jsonify(error="no_encontrado"), 404
        return jsonify(recolector=recolector.estado())

    @app.get("/api/informes/sesion")
    def informe_sesion():
        desde, hasta, tramo = validar(
            request.args.get("desde"), request.args.get("hasta"), request.args.get("tramo")
        )
        with abrir(ruta_bd) as conexion:
            return jsonify(modelo.construir(conexion, desde, hasta, tramo, origen))

    @app.errorhandler(ErrorFiltro)
    def filtro_no_valido(error):
        return jsonify(error=error.codigo), 400

    @app.errorhandler(HTTPException)
    def error_http(error):
        codigo = "no_encontrado" if error.code == 404 else "error_interno"
        return jsonify(error=codigo), error.code

    @app.after_request
    def cabeceras(respuesta):
        # La página solo puede cargar recursos propios (blob: es la vista previa).
        respuesta.headers["Content-Security-Policy"] = (
            "default-src 'self'; img-src 'self' data: blob:; frame-src blob:; "
            "object-src blob:; connect-src 'self' data: blob:; frame-ancestors 'none'"
        )
        respuesta.headers["X-Content-Type-Options"] = "nosniff"
        # Los ficheros se revisan siempre: así un cambio en el código se ve al recargar.
        respuesta.headers["Cache-Control"] = "no-cache"
        return respuesta

    return app
