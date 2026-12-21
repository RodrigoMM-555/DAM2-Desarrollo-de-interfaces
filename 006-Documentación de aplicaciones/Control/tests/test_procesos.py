"""Pruebas de los procesos, los sensores y la pantalla «Monitor»."""

import unittest
from pathlib import Path
from unittest import mock

from demo.simulador import FuenteSimulada
from monitor import config
from monitor.api.servidor import crear_app
from monitor.collector import sensores
from monitor.collector.procesos import LectorProcesos, elegir_principales
from monitor.db import consultas_procesos
from monitor.db.conexion import abrir
from tests.test_informe import ConBaseTemporal, instante, muestra

INICIO = instante("2026-12-14T10:00")


def proceso(nombre, cpu, ram=1_000_000):
    return {"nombre": nombre, "instancias": 1, "cpu_pct": cpu, "ram_bytes": ram}


class ConProcesos(ConBaseTemporal):
    def guardar_procesos(self, ts, *procesos):
        with abrir(self.ruta) as conexion:
            consultas_procesos.guardar(conexion, ts, procesos)


class PruebasSeccionProcesos(ConProcesos):
    def seccion(self):
        modelo = self.informe("2026-12-14T10:00", "2026-12-14T11:00", secciones=("procesos",))
        return modelo["secciones"][0] if "secciones" in modelo else modelo

    def test_los_procesos_y_el_resto_suman_el_uso_del_equipo(self):
        self.guardar(muestra(INICIO, cpu=40), muestra(INICIO + 10, cpu=20))
        self.guardar_procesos(INICIO, proceso("java", 20), proceso("firefox", 4))
        self.guardar_procesos(INICIO + 10, proceso("firefox", 4))
        tabla = self.seccion()["tablas"][0]
        principales, resto = tabla["grupos"]
        # java no estaba en la segunda toma: cuenta como 0, así que su media es 10 y no 20.
        self.assertEqual([(f["nombre"], f["cpu_media"]) for f in principales["detail"]],
                         [("java", 10), ("firefox", 4)])
        self.assertAlmostEqual(principales["groupFooter"]["cpu_media"], 14)
        self.assertAlmostEqual(resto["detail"][0]["cpu_media"], 16)
        self.assertAlmostEqual(tabla["summary"]["cpu_media"], 30)
        self.assertAlmostEqual(tabla["summary"]["aporte"], 100)

    def test_los_maximos_no_se_suman(self):
        self.guardar(muestra(INICIO))
        self.guardar_procesos(INICIO, proceso("java", 5))
        self.assertNotIn("cpu_max", self.seccion()["tablas"][0]["summary"])

    def test_sin_procesos_grabados(self):
        self.guardar(muestra(INICIO))
        self.assertEqual(self.seccion()["noData"]["motivo"], "sin_procesos")

    def test_un_equipo_sin_sensores_no_rompe_el_informe(self):
        self.guardar(muestra(INICIO))
        modelo = self.informe("2026-12-14T10:00", "2026-12-14T11:00", secciones=("cpu", "sensores"))
        self.assertEqual(modelo["secciones"][1]["noData"], "sin_sensores")


class PruebasLectura(unittest.TestCase):
    def test_lee_los_procesos_reales(self):
        lector = LectorProcesos()
        self.assertTrue(all(p["cpu_pct"] == 0 for p in lector.leer()))
        segunda = lector.leer()
        self.assertEqual(len(segunda), len({p["nombre"] for p in segunda}))
        self.assertTrue(all(p["cpu_pct"] >= 0 and p["ram_bytes"] >= 0 for p in segunda))

    def test_elige_por_procesador_y_por_memoria_sin_repetir(self):
        lista = [proceso("a", 50, 1), proceso("b", 0, 900), proceso("c", 1, 500), proceso("d", 0, 2)]
        self.assertEqual({p["nombre"] for p in elegir_principales(lista, maximo=1)}, {"a", "b"})

    def test_la_gpu_dormida_no_se_despierta(self):
        lector = sensores.LectorGpu()
        lector._estado = mock.Mock(spec=Path, **{"read_text.return_value": "suspended\n"})
        with mock.patch.object(sensores, "pynvml", mock.Mock(NVMLError=OSError)) as nvml:
            self.assertEqual(lector.leer(), sensores.GPU_DORMIDA)
            nvml.nvmlInit.assert_not_called()

    def test_la_gpu_en_reposo_se_deja_tranquila_un_rato(self):
        lector = sensores.LectorGpu()
        lector._estado = None
        reposo = {"gpu_pct": 1.0, "gpu_ram_pct": 2.0, "temp_gpu": 40.0}
        with mock.patch.object(sensores, "pynvml", mock.Mock(NVMLError=OSError)), \
                mock.patch.object(lector, "_preguntar", return_value=reposo) as preguntar:
            lector.leer()
            lector.leer()
            preguntar.assert_called_once()

    def test_sin_biblioteca_de_gpu(self):
        with mock.patch.object(sensores, "pynvml", None):
            self.assertEqual(sensores.LectorGpu().leer(), sensores.SIN_GPU)


class PruebasMonitor(ConProcesos):
    def setUp(self):
        super().setUp()
        self.cliente = crear_app(self.ruta, crear_fuente=FuenteSimulada).test_client()

    def test_en_vivo_sin_grabar_hay_procesos_pero_no_graficos(self):
        datos = self.cliente.get("/api/vivo").get_json()
        self.assertEqual((datos["graficos"], datos["cifras"]), ([], []))
        self.assertTrue(datos["procesos"] and datos["nucleos"])

    def test_historico_con_el_aporte_de_un_proceso(self):
        self.guardar(muestra(INICIO, cpu=40))
        self.guardar_procesos(INICIO, proceso("java", 10))
        datos = self.cliente.get("/api/historico", query_string={
            "desde": "2026-12-14T10:00", "hasta": "2026-12-14T11:00", "proceso": "java"}).get_json()
        aporte = datos["graficos"][0]
        self.assertEqual((aporte["clave"], aporte["proceso"]), ("aporte", "java"))
        self.assertEqual([s["puntos"][0][1] for s in aporte["series"]], [40, 10])

    def test_los_procesos_se_borran_antes_que_las_metricas(self):
        self.assertLess(config.DIAS_RETENCION_PROCESOS, config.DIAS_RETENCION)
        self.guardar_procesos(100, proceso("java", 1))
        with abrir(self.ruta) as conexion:
            consultas_procesos.borrar_anteriores_a(conexion, 101)
            self.assertEqual(consultas_procesos.leer_nombres(conexion), [])
