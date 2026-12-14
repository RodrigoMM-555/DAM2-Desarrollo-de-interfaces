"""Pruebas de marcas, objetivos, eventos, informe de incidente y seguimiento."""

import sqlite3

from demo.simulador import FuenteSimulada
from monitor import config
from monitor.api.servidor import crear_app
from monitor.collector.procesos import elegir_principales
from monitor.collector.vigilante import Vigilante, medidas_de_procesos, medidas_del_equipo
from monitor.db import consultas_objetivos as objetivos
from monitor.db.conexion import abrir
from monitor.reports import modelo
from monitor.reports.filtros import ErrorFiltro, validar
from tests.test_informe import muestra
from tests.test_procesos import INICIO, ConProcesos, proceso


class ConObjetivos(ConProcesos):
    def crear(self, metrica, limite=None, nombre=None):
        with abrir(self.ruta) as conexion:
            objetivos.crear_objetivo(conexion, metrica, nombre, limite, 0)

    def marcar(self, nombre, inicio, fin):
        with abrir(self.ruta) as conexion:
            objetivos.abrir_marca(conexion, nombre, inicio)
            if fin:
                objetivos.cerrar_marca(conexion, fin)
            return objetivos.leer_marcas(conexion)[0]["id"]

    def vigilar(self, vigilante, ts, **valores):
        with abrir(self.ruta) as conexion:
            vigilante.revisar(conexion, ts, 2, medidas_del_equipo(muestra(ts, **valores)))

    def eventos(self, desde=0, hasta=2**40):
        with abrir(self.ruta) as conexion:
            return [(e["inicio"], e["fin"], e["maximo"]) for e in objetivos.leer_eventos(conexion, desde, hasta)]

    def seccion(self, clave, **parametros):
        with abrir(self.ruta) as conexion:
            filtros = validar(conexion, {"secciones": clave, **parametros})
            informe = modelo.construir(conexion, filtros, ahora=INICIO + 3600)
        return informe["secciones"][0] if "secciones" in informe else informe["noData"]["motivo"]


class PruebasVigilante(ConObjetivos):
    def test_las_superaciones_seguidas_son_un_solo_evento(self):
        self.crear("cpu", 80)
        vigilante = Vigilante()
        for ts, cpu in ((100, 85), (102, 70), (104, 95), (106, 80), (200, 90)):
            self.vigilar(vigilante, ts, cpu=cpu)
        # 80 no supera 80, y el de los 200 s llega demasiado tarde para ser el mismo.
        self.assertEqual(self.eventos(), [(100, 106, 95), (200, 202, 90)])

    def test_sin_sensor_no_hay_evento(self):
        self.crear("temp_cpu", 10)
        self.vigilar(Vigilante(), 100)
        self.assertEqual(self.eventos(), [])

    def test_limite_de_un_proceso(self):
        self.crear("proceso", 30, "java")
        with abrir(self.ruta) as conexion:
            Vigilante().revisar(conexion, 100, 5, medidas_de_procesos([proceso("java", 40), proceso("code", 90)]))
        self.assertEqual(self.eventos(), [(100, 105, 40)])

    def test_un_proceso_seguido_se_graba_aunque_no_destaque(self):
        lista = [proceso("a", 50, 900), proceso("b", 1, 1)]
        self.assertEqual([p["nombre"] for p in elegir_principales(lista, 1, seguidos={"b"})], ["a", "b"])

    def test_los_eventos_se_recortan_al_intervalo(self):
        self.crear("cpu", 80)
        with abrir(self.ruta) as conexion:
            objetivos.crear_evento(conexion, 1, 100, 200, 90)
        self.assertEqual(self.eventos(150, 180), [(150, 180, 90)])
        self.assertEqual(self.eventos(200, 300), [])  # el fin no se incluye


class PruebasSecciones(ConObjetivos):
    def setUp(self):
        super().setUp()
        for minuto in range(4):
            self.guardar(muestra(INICIO + minuto * 60, cpu=40))
        self.marca = self.marcar("Compilar", INICIO + 60, INICIO + 180)

    def test_la_marca_acota_el_informe_con_segundos_exactos(self):
        seccion = self.seccion("detalle", marca=str(self.marca))
        self.assertEqual(seccion["tablas"][0]["summary"]["muestras"], 2)  # la del minuto 3 ya no entra

    def test_una_marca_abierta_llega_hasta_ahora(self):
        abierta = self.marcar("Otra", INICIO, None)
        with abrir(self.ruta) as conexion:
            filtros = validar(conexion, {"secciones": "detalle", "marca": str(abierta), "tramo": "3600"})
        self.assertGreater(filtros.hasta, INICIO)

    def test_marca_que_no_existe(self):
        with self.assertRaises(ErrorFiltro) as contexto:
            self.seccion("detalle", marca="99")
        self.assertEqual(contexto.exception.codigo, "marca_no_encontrada")

    def test_eventos_agrupados_por_objetivo(self):
        self.assertEqual(self.seccion("eventos", marca=str(self.marca)), "sin_eventos")
        self.crear("cpu", 30)
        self.crear("ram", 20)
        with abrir(self.ruta) as conexion:
            for objetivo, inicio, maximo in ((1, 60, 35), (2, 60, 50), (1, 120, 45)):
                objetivos.crear_evento(conexion, objetivo, INICIO + inicio, INICIO + inicio + 10, maximo)
        tabla = self.seccion("eventos", marca=str(self.marca))["tablas"][0]
        self.assertEqual([len(g["detail"]) for g in tabla["grupos"]], [2, 1])
        self.assertEqual(tabla["grupos"][0]["groupFooter"]["duracion"], 20)
        self.assertEqual(tabla["grupos"][0]["groupFooter"]["maximo"]["valor"], 45)
        self.assertEqual(tabla["summary"], {"lineas": 3})

    def test_objetivos_y_marcas(self):
        self.crear("cpu", 30)
        seccion = self.seccion("marcas_objetivos", desde="2026-12-14T10:00", hasta="2026-12-14T10:05")
        limites, marcas = seccion["tablas"]
        self.assertEqual(limites["grupos"][0]["detail"][0]["eventos"], 0)
        self.assertEqual(marcas["summary"], {"lineas": 1, "duracion": 120})
        self.assertEqual(marcas["grupos"][0]["detail"][0]["cpu_media"], 40)

    def test_seguimiento_y_subinformes_dan_las_mismas_cifras(self):
        self.guardar_procesos(INICIO + 60, proceso("java", 10), proceso("code", 2))
        self.guardar_procesos(INICIO + 120, proceso("java", 30))
        marca = {"marca": str(self.marca)}
        total = self.seccion("seguimiento", proceso="java", **marca)["tablas"][0]["summary"]
        self.assertEqual((total["cpu_media"], total["cpu_max"], total["aporte"]), (20, 30, 50))
        partes = self.seccion("subinformes", **marca)["subinformes"]
        self.assertEqual([p["titulo"]["datos"]["proceso"] for p in partes], ["java", "code"])
        self.assertEqual(partes[0]["datos"][0]["valor"], total["cpu_media"])
        self.assertEqual(self.seccion("seguimiento", proceso="nadie", **marca), "proceso_sin_datos")

    def test_los_procesos_nunca_suman_mas_que_el_equipo(self):
        self.guardar_procesos(INICIO + 60, proceso("java", 60))
        self.guardar_procesos(INICIO + 120, proceso("java", 60))
        total = self.seccion("procesos", marca=str(self.marca))["tablas"][0]["summary"]
        self.assertAlmostEqual(total["aporte"], 100)


class PruebasApiObjetivos(ConObjetivos):
    def setUp(self):
        super().setUp()
        self.cliente = crear_app(self.ruta, crear_fuente=FuenteSimulada).test_client()

    def enviar(self, ruta, cabeceras=None, **datos):
        return self.cliente.post(f"/api/{ruta}", data=datos, headers=cabeceras or {"X-Monitor": "1"})

    def assertRechaza(self, codigo, ruta, **datos):
        respuesta = self.enviar(ruta, **datos)
        self.assertEqual((respuesta.status_code, respuesta.get_json()), (400, {"error": codigo}))

    def test_abrir_cerrar_y_borrar_una_marca(self):
        self.assertRechaza("falta_nombre", "marcas/abrir", nombre="   ")
        self.assertIsNone(self.enviar("marcas/abrir", nombre=" Mi  marca ").get_json()["marcas"][0]["fin"])
        self.assertRechaza("marca_abierta", "marcas/abrir", nombre="Otra")
        marca = self.enviar("marcas/cerrar").get_json()["marcas"][0]
        self.assertEqual(marca["nombre"], "Mi marca")
        self.assertGreater(marca["fin"], marca["inicio"])
        self.assertEqual(self.enviar("marcas/borrar", id=marca["id"]).get_json()["marcas"], [])

    def test_objetivos_no_validos(self):
        self.assertRechaza("metrica_no_valida", "objetivos/crear", metrica="inventada", limite="5")
        self.assertRechaza("falta_proceso", "objetivos/crear", metrica="proceso")
        for limite in ("", "nan", "0", "100", "muchos"):
            self.assertRechaza("limite_no_valido", "objetivos/crear", metrica="cpu", limite=limite)
        self.enviar("objetivos/crear", metrica="cpu", limite="80")
        self.assertRechaza("objetivo_repetido", "objetivos/crear", metrica="cpu", limite="80")

    def test_borrar_un_objetivo_borra_sus_eventos(self):
        self.crear("cpu", 80)
        self.vigilar(Vigilante(), 100, cpu=90)
        self.enviar("objetivos/borrar", id=1)
        self.assertEqual(self.eventos(), [])

    def test_las_ordenes_exigen_la_cabecera_propia(self):
        self.assertEqual(self.enviar("marcas/abrir", {"X-Otra": "1"}, nombre="x").status_code, 403)

    def test_la_base_impide_dos_marcas_abiertas(self):
        self.marcar("Una", 100, None)
        with self.assertRaises(sqlite3.IntegrityError):
            self.marcar("Dos", 200, None)

    def test_limites_de_configuracion(self):
        for i in range(config.MAX_OBJETIVOS):
            self.crear("proceso", None, f"p{i}")
        self.assertRechaza("demasiados_objetivos", "objetivos/crear", metrica="ram", limite="80")
