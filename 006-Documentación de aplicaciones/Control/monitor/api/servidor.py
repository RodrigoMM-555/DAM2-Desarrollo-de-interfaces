"""Servidor local: sirve la interfaz y la API JSON."""

import os
import time

from flask import Flask, jsonify, request, send_from_directory
from werkzeug.exceptions import HTTPException

from monitor import config
from monitor.api.en_directo import EnDirecto
from monitor.api.rutas_objetivos import crear_rutas
from monitor.collector.lectura import FuenteReal
from monitor.collector.recolector import Recolector
from monitor.db import consultas, consultas_disco
from monitor.db.conexion import abrir, crear_esquema
from monitor.reports import modelo, panel, secciones_carpetas
from monitor.reports.catalogo import PLANTILLAS, SECCIONES
from monitor.reports.filtros import ErrorFiltro, elegir_escaneos, leer_intervalo, validar
from monitor.storage_scan import arbol
from monitor.storage_scan.escaner import ErrorEscaneo, Escaner


# La ayuda la genera MkDocs y lleva algún <script> y estilo dentro de la página
# (tema, buscador): se permiten, pero sigue sin poder cargar nada de fuera, y solo
# se puede mostrar dentro de esta misma aplicación (el panel de ayuda).
CSP_AYUDA = (
    "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; "
    "img-src 'self' data:; worker-src 'self' blob:; frame-ancestors 'self'"
)

AYUDA_NO_GENERADA = """<!DOCTYPE html>
<html lang="es"><head><meta charset="utf-8"><title>Ayuda no generada</title></head>
<body style="font-family: sans-serif; max-width: 40rem; margin: 2rem auto; line-height: 1.5">
<h1>La ayuda todavía no está generada</h1>
<p>Se crea a partir de la carpeta <code>docs/</code>. En la carpeta del proyecto, con el
entorno virtual activado, ejecuta:</p>
<pre>pip install -r requirements-docs.txt
mkdocs build</pre>
<p>Después vuelve a pulsar F1 o el botón de ayuda. No hace falta reiniciar la aplicación.</p>
</body></html>"""


def crear_app(ruta_bd=config.BD_REAL, origen="real", recolector=None, escaner=None,
              crear_fuente=FuenteReal):
    """Crea la aplicación. Los tests le pasan su propia base de datos."""
    app = Flask(__name__, static_folder=str(config.RAIZ / "static"), static_url_path="")
    # Solo se responde si la dirección es la local. Evita que una web externa
    # llegue a esta API haciendo que su dominio apunte a 127.0.0.1.
    app.config["TRUSTED_HOSTS"] = ["127.0.0.1", "localhost"]
    crear_esquema(ruta_bd)
    recolector = recolector or Recolector(ruta_bd)
    escaner = escaner or Escaner(ruta_bd)
    # La tabla en vivo usa su propia fuente: así funciona aunque no se esté grabando.
    en_directo = EnDirecto(crear_fuente)

    app.register_blueprint(crear_rutas(ruta_bd))

    @app.before_request
    def exigir_cabecera_propia():
        # Otra web puede enviar formularios a esta dirección, pero no puede añadir
        # una cabecera propia: exigirla garantiza que la orden sale de la interfaz.
        if request.method == "POST" and request.headers.get("X-Monitor") != "1":
            return jsonify(error="no_permitido"), 403

    @app.get("/")
    def inicio():
        return app.send_static_file("index.html")

    # ---------- Ayuda (MkDocs) ----------

    @app.get("/ayuda/")
    @app.get("/ayuda/<path:ruta>")
    def ayuda(ruta="index.html"):
        """Sirve la ayuda generada con «mkdocs build» (carpeta site/).

        Que falte es previsible (no se ha generado todavía): se explica cómo
        generarla en vez de devolver un error sin más.
        """
        if not (config.CARPETA_AYUDA / "index.html").is_file():
            return AYUDA_NO_GENERADA, 503, {"Content-Type": "text/html; charset=utf-8"}
        return send_from_directory(config.CARPETA_AYUDA, ruta)

    @app.get("/api/estado")
    def estado():
        with abrir(ruta_bd) as conexion:
            disponibles = consultas.leer_disponibles(conexion)
        return jsonify(
            origen=origen,
            recolector=recolector.estado(),
            disponibles=disponibles,
            zona=config.NOMBRE_ZONA,
        )

    @app.post("/api/recolector/<accion>")
    def controlar_recolector(accion):
        if accion == "iniciar":
            if not recolector.iniciar():
                return jsonify(error="otro_recolector"), 409
        elif accion == "detener":
            recolector.detener()
        else:
            return jsonify(error="no_encontrado"), 404
        return jsonify(recolector=recolector.estado())

    # ---------- Monitor: en vivo e histórico ----------

    @app.get("/api/vivo")
    def vivo():
        with abrir(ruta_bd) as conexion:
            datos = panel.en_vivo(conexion, int(time.time()), request.args.get("proceso"))
        return jsonify(**datos, **en_directo.leer())

    @app.get("/api/historico")
    def historico():
        with abrir(ruta_bd) as conexion:
            _, desde, hasta, tramo = leer_intervalo(conexion, request.args)
            datos = panel.construir(conexion, desde, hasta, tramo, request.args.get("proceso"))
            procesos = panel.procesos_del_intervalo(conexion, desde, hasta)
        return jsonify(**datos, procesos=procesos)

    # ---------- Almacenamiento ----------

    @app.get("/api/escaneos")
    def listar_escaneos():
        with abrir(ruta_bd) as conexion:
            escaneos = consultas_disco.leer_escaneos(conexion)
            raices = arbol.raices(origen, conexion)
        # En la demostración no se enseña la carpeta real del usuario.
        sugerida = "/home/demo" if origen == "demo" else os.path.expanduser("~")
        return jsonify(escaneos=escaneos, progreso=escaner.estado(), sugerida=sugerida, raices=raices)

    @app.get("/api/arbol")
    def arbol_de_carpetas():
        """Subcarpetas de una carpeta, para elegir qué escanear sin escribir la ruta."""
        ruta = request.args.get("ruta", "")
        ocultas = request.args.get("ocultas") == "1"
        if origen == "demo":
            with abrir(ruta_bd) as conexion:
                return jsonify(carpetas=arbol.subcarpetas_guardadas(conexion, ruta, ocultas))
        return jsonify(carpetas=arbol.subcarpetas(ruta, ocultas))

    @app.post("/api/escaneos/<accion>")
    def controlar_escaneo(accion):
        if origen == "demo":
            return jsonify(error="escaneo_en_demo"), 409
        if accion == "iniciar":
            escaner.iniciar(request.form.get("carpeta"))
        elif accion == "cancelar":
            escaner.cancelar()
        else:
            return jsonify(error="no_encontrado"), 404
        return jsonify(progreso=escaner.estado())

    @app.get("/api/carpetas")
    def explorar_carpeta():
        with abrir(ruta_bd) as conexion:
            escaneo, anterior = elegir_escaneos(
                consultas_disco.leer_escaneos(conexion),
                request.args.get("escaneo"), request.args.get("comparar"),
            )
            contenido = escaneo and secciones_carpetas.explorar(
                conexion, escaneo, anterior if request.args.get("comparar") else None,
                request.args.get("ruta", ""),
            )
        if not contenido:
            return jsonify(error="carpeta_no_guardada"), 404
        return jsonify(contenido)

    # ---------- Informes ----------

    @app.get("/api/plantillas")
    def plantillas():
        # En listas y no en diccionarios: jsonify ordena las claves y el orden importa.
        return jsonify(
            secciones=[{"clave": c, "necesita": n} for c, n in SECCIONES.items()],
            plantillas=[{"clave": c, "secciones": s} for c, s in PLANTILLAS.items()],
        )

    @app.get("/api/informes")
    def informe():
        with abrir(ruta_bd) as conexion:
            filtros = validar(conexion, request.args)
            return jsonify(modelo.construir(conexion, filtros, origen))

    @app.errorhandler(ErrorFiltro)
    @app.errorhandler(ErrorEscaneo)
    def filtro_no_valido(error):
        return jsonify(error=error.codigo), 400

    @app.errorhandler(HTTPException)
    def error_http(error):
        codigo = "no_encontrado" if error.code == 404 else "error_interno"
        return jsonify(error=codigo), error.code

    @app.after_request
    def cabeceras(respuesta):
        if request.path.startswith("/ayuda/"):
            respuesta.headers["Content-Security-Policy"] = CSP_AYUDA
        else:
            # La página solo puede cargar recursos propios (blob: es la vista previa
            # del PDF; 'self' en frame-src, el panel de ayuda).
            respuesta.headers["Content-Security-Policy"] = (
                "default-src 'self'; img-src 'self' data: blob:; frame-src 'self' blob:; "
                "object-src blob:; connect-src 'self' data: blob:; frame-ancestors 'none'"
            )
        respuesta.headers["X-Content-Type-Options"] = "nosniff"
        # Los ficheros se revisan siempre: así un cambio en el código se ve al recargar.
        respuesta.headers["Cache-Control"] = "no-cache"
        return respuesta

    return app
