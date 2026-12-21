"""Pruebas de la API, del recolector y de los datos simulados."""

import sqlite3
import tempfile
import threading
import time
from pathlib import Path
from unittest import mock

from demo.generar_datos import generar
from monitor import config
from monitor.api.servidor import crear_app
from monitor.collector.bloqueo import Bloqueo
from monitor.collector.lectura import diferencia
from monitor.collector.recolector import Recolector, grabar
from monitor.db import consultas
from monitor.db.conexion import abrir
from tests.test_informe import ConBaseTemporal, instante, muestra

INTERVALO = {"secciones": "detalle", "desde": "2026-12-14T10:00", "hasta": "2026-12-14T11:00"}


class PruebasApi(ConBaseTemporal):
    def setUp(self):
        super().setUp()
        self.bloqueo = self.ruta.with_name("prueba.lock")
        self.recolector = Recolector(self.ruta, self.bloqueo)
        self.addCleanup(self.recolector.detener)
        self.cliente = crear_app(self.ruta, recolector=self.recolector).test_client()

    def ordenar(self, accion, cabeceras=None):
        return self.cliente.post(f"/api/recolector/{accion}", headers=cabeceras or {"X-Monitor": "1"})

    def test_informe_con_y_sin_datos(self):
        self.guardar(muestra(instante("2026-12-14T10:00")))
        con = self.cliente.get("/api/informes", query_string=INTERVALO).get_json()
        self.assertEqual(con["secciones"][0]["tablas"][0]["summary"]["muestras"], 1)
        sin = self.cliente.get("/api/informes", query_string={
            "secciones": "detalle", "desde": "2020-01-01T10:00", "hasta": "2020-01-01T11:00"}).get_json()
        self.assertIn("noData", sin)

    def test_filtro_malicioso_se_rechaza(self):
        respuesta = self.cliente.get("/api/informes", query_string={
            **INTERVALO, "desde": "'; DROP TABLE samples_system; --"})
        self.assertEqual((respuesta.status_code, respuesta.get_json()), (400, {"error": "fecha_no_valida"}))

    def test_rechaza_otros_dominios(self):
        respuesta = self.cliente.get("/api/estado", headers={"Host": "malicioso.example"})
        self.assertEqual(respuesta.status_code, 400)

    def test_las_ordenes_exigen_la_cabecera_propia(self):
        self.assertEqual(self.ordenar("iniciar", {"X-Otra": "1"}).status_code, 403)

    def test_ayuda_servida_con_su_propia_politica(self):
        with tempfile.TemporaryDirectory() as carpeta:
            sitio = Path(carpeta)
            (sitio / "referencia").mkdir()
            (sitio / "index.html").write_text("<h1>Portada</h1>", encoding="utf-8")
            (sitio / "referencia" / "marcas.html").write_text("<h1>Marcas</h1>", encoding="utf-8")
            with mock.patch.object(config, "CARPETA_AYUDA", sitio):
                portada = self.cliente.get("/ayuda/")
                pagina = self.cliente.get("/ayuda/referencia/marcas.html")
                fuera = self.cliente.get("/ayuda/../monitor/config.py")
        self.assertEqual((portada.status_code, pagina.status_code), (200, 200))
        self.assertIn(b"Marcas", pagina.data)
        self.assertEqual(fuera.status_code, 404)
        # La ayuda se puede mostrar en el panel de la aplicación; la aplicación, en ningún marco.
        self.assertIn("frame-ancestors 'self'", pagina.headers["Content-Security-Policy"])
        self.assertIn("frame-ancestors 'none'", self.cliente.get("/").headers["Content-Security-Policy"])

    def test_sin_ayuda_generada_explica_como_generarla(self):
        with mock.patch.object(config, "CARPETA_AYUDA", Path("/no/existe")):
            respuesta = self.cliente.get("/ayuda/referencia/marcas.html")
        self.assertEqual(respuesta.status_code, 503)
        self.assertIn(b"mkdocs build", respuesta.data)

    def test_iniciar_y_detener(self):
        self.assertEqual(self.ordenar("iniciar").get_json(), {"recolector": "interfaz"})
        self.assertEqual(self.ordenar("detener").get_json(), {"recolector": "parado"})

    def test_no_graban_dos_a_la_vez(self):
        otro = Bloqueo(self.bloqueo)
        self.assertTrue(otro.tomar())
        self.addCleanup(otro.soltar)
        self.assertEqual(self.cliente.get("/api/estado").get_json()["recolector"], "independiente")
        self.assertEqual(self.ordenar("iniciar").status_code, 409)


class PruebasRecolector(ConBaseTemporal):
    def test_graba_muestras_reales(self):
        parar = threading.Event()
        hilo = threading.Thread(target=grabar, args=(self.ruta, parar), kwargs={"intervalo": 1.05})
        hilo.start()
        time.sleep(2.6)
        parar.set()
        hilo.join()
        with abrir(self.ruta) as conexion:
            self.assertEqual(consultas.leer_disponibles(conexion)["muestras"], 2)
            self.assertTrue(consultas.leer_equipo(conexion)["nombre"])

    def test_un_contador_que_baja_no_da_negativos(self):
        self.assertEqual(diferencia({"a": 100}, {"a": 40}), {"a": 0})

    def test_retencion_borra_las_dos_tablas(self):
        self.guardar(muestra(100), muestra(200))
        with abrir(self.ruta) as conexion:
            consultas.borrar_anteriores_a(conexion, 200)
        with sqlite3.connect(self.ruta) as conexion:
            self.assertEqual(conexion.execute("SELECT ts FROM samples_net_disk").fetchall(), [(200,)])
        conexion.close()

    def test_los_datos_simulados_son_repetibles_y_tienen_un_hueco(self):
        fin = instante("2026-12-14T12:00")
        cantidad = generar(self.ruta, fin=fin)
        self.assertEqual(cantidad, 18 * 1800)  # 24 h menos 6 h apagado, a 2 s
        self.assertEqual(generar(self.ruta, fin=fin), cantidad)
