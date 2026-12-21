"""Pruebas de lo que comparten todos los formatos: anonimizar y la plantilla para IA."""

import unittest

from monitor.db.conexion import abrir
from monitor.reports import modelo
from monitor.reports.anonimizar import anonimizar
from monitor.reports.catalogo import PLANTILLAS, plantilla_de
from monitor.reports.filtros import validar
from tests.test_informe import muestra
from tests.test_objetivos import ConObjetivos
from tests.test_procesos import INICIO, proceso


def modelo_con(*textos, equipo="portatil-de-ana"):
    return {
        "title": {"plantilla": "almacenamiento", "origen": "real"},
        "pageHeader": {"equipo": {"nombre": equipo, "sistema": "Ubuntu"},
                       "escaneo": {"raiz": "/home/ana/Vídeos"}},
        "secciones": [{"clave": "almacenamiento", "tablas": [{"grupos": [
            {"groupHeader": {"tipo": "texto", "valor": t}} for t in textos]}]}],
    }


def cabeceras(modelo):
    return [g["groupHeader"]["valor"] for g in modelo["secciones"][0]["tablas"][0]["grupos"]]


class PruebasAnonimizar(unittest.TestCase):
    def test_quita_equipo_usuario_y_carpetas_personales(self):
        original = modelo_con("/home/ana/Proyectos", "C:\\Users\\ana\\Desktop", "copia de ana", "ana-lisis")
        limpio = anonimizar(original, usuario="ana")
        self.assertEqual(limpio["pageHeader"]["equipo"]["nombre"], "equipo")
        self.assertEqual(limpio["pageHeader"]["escaneo"]["raiz"], "~/Vídeos")
        # «ana-lisis» se queda: solo cambia la palabra completa.
        self.assertEqual(cabeceras(limpio), ["~/Proyectos", "~\\Desktop", "copia de usuario", "usuario-lisis"])
        self.assertTrue(limpio["title"]["anonimo"])

    def test_no_toca_las_claves_internas_ni_el_original(self):
        original = modelo_con({"clave": "carpeta.otras", "datos": {"n": 3}}, equipo="cpu")
        limpio = anonimizar(original, usuario="ana")
        self.assertEqual(cabeceras(limpio)[0]["clave"], "carpeta.otras")
        self.assertEqual(original["pageHeader"]["equipo"]["nombre"], "cpu")
        self.assertNotIn("anonimo", original["title"])

    def test_un_usuario_muy_corto_no_cambia_palabras(self):
        self.assertEqual(cabeceras(anonimizar(modelo_con("al día"), usuario="al")), ["al día"])


class PruebasInformeParaIA(ConObjetivos):
    def test_la_plantilla_existe_y_se_reconoce(self):
        self.assertEqual(plantilla_de(PLANTILLAS["ia"]), "ia")

    def test_el_modelo_se_anonimiza_por_parametro(self):
        self.guardar(muestra(INICIO))
        self.guardar_procesos(INICIO, proceso("java", 5))
        parametros = {"secciones": "procesos", "desde": "2026-12-14T10:00", "hasta": "2026-12-14T11:00"}
        with abrir(self.ruta) as conexion:
            normal = modelo.construir(conexion, validar(conexion, parametros))
            anonimo = modelo.construir(conexion, validar(conexion, {**parametros, "anonimo": "1"}))
        self.assertNotIn("anonimo", normal["title"])
        self.assertTrue(anonimo["title"]["anonimo"])
