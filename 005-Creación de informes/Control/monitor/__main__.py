"""Arranque de la aplicación:

    python -m monitor          datos reales del equipo
    python -m monitor --demo   datos simulados
"""

import argparse

from monitor import config
from monitor.api.servidor import crear_app
from monitor.collector.recolector import Recolector


def main():
    argumentos = argparse.ArgumentParser(description="Monitor del equipo con informes")
    argumentos.add_argument("--demo", action="store_true", help="usa los datos simulados")
    argumentos.add_argument("--puerto", type=int, default=config.PUERTO)
    opciones = argumentos.parse_args()

    if opciones.demo:
        # Se generan en cada arranque para que los datos terminen «ahora».
        from demo.generar_datos import generar
        from demo.simulador import FuenteSimulada
        generar(config.BD_DEMO)
        recolector = Recolector(config.BD_DEMO, config.BLOQUEO_DEMO, FuenteSimulada)
        recolector.iniciar()  # la demostración sigue «grabando» datos simulados
        app = crear_app(config.BD_DEMO, "demo", recolector, crear_fuente=FuenteSimulada)
    else:
        app = crear_app(config.BD_REAL)

    print(f"Abre http://{config.HOST}:{opciones.puerto} en el navegador. Ctrl+C para cerrar.")
    app.run(host=config.HOST, port=opciones.puerto, threaded=True)


if __name__ == "__main__":
    main()
