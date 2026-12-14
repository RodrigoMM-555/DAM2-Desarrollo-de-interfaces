"""Arranque de la aplicación:

    python -m monitor          datos reales del equipo
    python -m monitor --demo   datos simulados
"""

import argparse

from monitor import config
from monitor.api.servidor import crear_app


def main():
    argumentos = argparse.ArgumentParser(description="Monitor del equipo con informes")
    argumentos.add_argument("--demo", action="store_true", help="usa los datos simulados")
    argumentos.add_argument("--puerto", type=int, default=config.PUERTO)
    opciones = argumentos.parse_args()

    if opciones.demo:
        # Se generan en cada arranque para que los datos terminen «ahora».
        from demo.generar_datos import generar
        generar(config.BD_DEMO)
        app = crear_app(config.BD_DEMO, origen="demo")
    else:
        app = crear_app(config.BD_REAL)

    print(f"Abre http://{config.HOST}:{opciones.puerto} en el navegador. Ctrl+C para cerrar.")
    app.run(host=config.HOST, port=opciones.puerto, threaded=True)


if __name__ == "__main__":
    main()
