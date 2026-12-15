"""Pruebas del escaneo de carpetas y de las secciones de almacenamiento."""

import os
import threading

from monitor.api.servidor import crear_app
from monitor.db import consultas_disco
from monitor.db.conexion import abrir
from monitor.reports import secciones_carpetas
from monitor.reports.filtros import ErrorFiltro, elegir_escaneos
from monitor.storage_scan import arbol
from monitor.storage_scan.escaner import ErrorEscaneo, Escaner, validar_carpeta
from monitor.storage_scan.medidor import EscaneoCancelado, Progreso, medir
from tests.test_informe import ConBaseTemporal


class ConCarpetas(ConBaseTemporal):
    """Crea un árbol de carpetas real en un directorio temporal."""

    def setUp(self):
        super().setUp()
        self.raiz = self.ruta.parent.resolve() / "arbol"
        self.escribir("suelto.bin", 8)
        self.escribir("a/uno.bin", 40)
        self.escribir("a/dentro/dos.bin", 100)
        self.escribir("b/tres.bin", 20)

    def escribir(self, ruta, kib):
        archivo = self.raiz / ruta
        archivo.parent.mkdir(parents=True, exist_ok=True)
        archivo.write_bytes(os.urandom(kib * 1024))

    def medir(self):
        return {c.ruta: c for c in medir(str(self.raiz), Progreso(), threading.Event())}

    def escanear(self):
        escaner = Escaner(self.ruta)
        escaner.iniciar(str(self.raiz))
        escaner.esperar()
        self.assertEqual(escaner.estado()["resultado"], "terminado")
        with abrir(self.ruta) as conexion:
            return consultas_disco.leer_escaneos(conexion)


class PruebasMedidor(ConCarpetas):
    def test_cada_carpeta_suma_lo_que_contiene(self):
        c = self.medir()
        self.assertEqual(c["a"].bytes, c["a"].bytes_propios + c["a/dentro"].bytes)
        self.assertEqual(c[""].bytes, c[""].bytes_propios + c["a"].bytes + c["b"].bytes)
        self.assertEqual((c[""].archivos, c["a"].archivos, c["a"].archivos_propios), (4, 2, 1))
        self.assertGreaterEqual(c["a/dentro"].bytes, 100 * 1024)

    def test_no_sigue_enlaces_ni_cuenta_dos_veces(self):
        antes = self.medir()[""].bytes
        (self.raiz / "b" / "vuelta").symlink_to(self.raiz)        # sería un bucle infinito
        os.link(self.raiz / "a/uno.bin", self.raiz / "b/uno.bin")  # mismo archivo, otro nombre
        despues = self.medir()
        self.assertLess(despues[""].bytes - antes, 40 * 1024)

    def test_una_carpeta_sin_permiso_no_detiene_el_escaneo(self):
        if os.geteuid() == 0:
            self.skipTest("root puede leerlo todo")
        (self.raiz / "b").chmod(0)
        self.addCleanup((self.raiz / "b").chmod, 0o755)
        progreso = Progreso()
        carpetas = medir(str(self.raiz), progreso, threading.Event())
        self.assertEqual((progreso.sin_permiso, carpetas[0].archivos), (1, 3))

    def test_nombres_que_no_son_utf8(self):
        os.mkdir(os.fsencode(self.raiz) + b"/ma\xf1ana")
        self.assertEqual(len(self.escanear()), 1)  # se guarda sin fallar

    def test_se_puede_cancelar(self):
        parar = threading.Event()
        parar.set()
        with self.assertRaises(EscaneoCancelado):
            medir(str(self.raiz), Progreso(), parar)

    def test_rechaza_carpetas_no_validas(self):
        for texto, codigo in (("", "carpeta_no_existe"), ("/no/existe", "carpeta_no_existe"),
                              ("/tmp\0", "carpeta_no_existe"), ("/proc", "carpeta_del_sistema"),
                              (str(self.raiz / "suelto.bin"), "carpeta_no_existe")):
            with self.assertRaises(ErrorEscaneo) as contexto:
                validar_carpeta(texto)
            self.assertEqual(contexto.exception.codigo, codigo)


class PruebasSecciones(ConCarpetas):
    def test_subtotales_y_total_cuadran_con_el_escaneo(self):
        for i in range(15):  # más carpetas de las que caben: obliga a usar «Otras»
            self.escribir(f"c{i}/x.bin", 4 * (i + 1))
            self.escribir(f"a/s{i}/x.bin", 4)
        escaneo = self.escanear()[0]
        with abrir(self.ruta) as conexion:
            tabla = secciones_carpetas.almacenamiento(conexion, escaneo)["tablas"][0]
        for grupo in tabla["grupos"]:
            self.assertEqual(grupo["groupFooter"]["bytes"], sum(f["bytes"] for f in grupo["detail"]))
            self.assertLessEqual(len(grupo["detail"]), 8)
        self.assertEqual(tabla["summary"]["bytes"], escaneo["bytes"])
        self.assertEqual(tabla["summary"]["archivos"], escaneo["archivos"])
        self.assertAlmostEqual(tabla["summary"]["pct"], 100)

    def test_evolucion(self):
        self.escanear()
        self.escribir("a/nueva/x.bin", 200)
        (self.raiz / "b/tres.bin").unlink()
        nuevo, antiguo = self.escanear()
        with abrir(self.ruta) as conexion:
            tabla = secciones_carpetas.evolucion(conexion, nuevo, antiguo)["tablas"][0]
        crecen, encogen, _ = tabla["grupos"]
        self.assertEqual(crecen["detail"][0]["nombre"], "a/nueva")
        self.assertIsNone(crecen["detail"][0]["cambio_pct"])  # antes no existía
        self.assertEqual(encogen["detail"][0]["despues"], 0)
        total = tabla["summary"]
        self.assertEqual((total["antes"], total["despues"]), (antiguo["bytes"], nuevo["bytes"]))
        self.assertEqual(total["diferencia"], nuevo["bytes"] - antiguo["bytes"])

    def test_solo_se_comparan_escaneos_de_la_misma_carpeta(self):
        e = [{"id": 3, "raiz": "/a"}, {"id": 2, "raiz": "/b"}, {"id": 1, "raiz": "/a"}]
        self.assertEqual(elegir_escaneos(e), (e[0], e[2]))
        self.assertEqual(elegir_escaneos(e, 1, 3), (e[0], e[2]))  # siempre del antiguo al nuevo
        self.assertEqual(elegir_escaneos(e, 2), (e[1], None))
        self.assertEqual(elegir_escaneos([]), (None, None))
        for pedido, comparar in ((3, 2), (3, 3), (9, None)):
            with self.assertRaises(ErrorFiltro):
                elegir_escaneos(e, pedido, comparar)


class PruebasApiAlmacenamiento(ConCarpetas):
    def test_escanear_explorar_e_informar(self):
        escaner = Escaner(self.ruta)
        cliente = crear_app(self.ruta, escaner=escaner).test_client()
        sin = cliente.get("/api/informes?secciones=almacenamiento").get_json()
        self.assertEqual(sin["noData"]["motivo"], "sin_escaneos")

        datos, cabecera = {"carpeta": str(self.raiz)}, {"X-Monitor": "1"}
        self.assertEqual(cliente.post("/api/escaneos/iniciar", data=datos).status_code, 403)
        self.assertEqual(cliente.post("/api/escaneos/iniciar", data=datos, headers=cabecera).status_code, 200)
        escaner.esperar()

        carpeta = cliente.get("/api/carpetas?ruta=a").get_json()
        self.assertEqual(carpeta["filas"][0]["ruta"], "a/dentro")
        self.assertEqual(cliente.get("/api/carpetas?ruta=../..").status_code, 404)
        informe = cliente.get("/api/informes?secciones=almacenamiento,evolucion").get_json()
        self.assertEqual(informe["title"]["plantilla"], "personalizada")
        self.assertEqual(informe["secciones"][1]["noData"], "sin_comparacion")


class PruebasArbol(ConCarpetas):
    def test_lista_las_subcarpetas_y_si_se_pueden_desplegar(self):
        (self.raiz / ".oculta").mkdir()
        (self.raiz / "enlace").symlink_to(self.raiz / "a")
        carpetas = arbol.subcarpetas(str(self.raiz))
        self.assertEqual([(c["nombre"], c["hijas"]) for c in carpetas], [("a", True), ("b", False)])
        self.assertEqual(carpetas[0]["ruta"], str(self.raiz / "a"))
        con_ocultas = arbol.subcarpetas(str(self.raiz), ocultas=True)
        self.assertEqual([c["nombre"] for c in con_ocultas], [".oculta", "a", "b"])

    def test_rechaza_lo_que_no_es_una_carpeta(self):
        for texto in ("", str(self.raiz / "suelto.bin"), str(self.raiz / "no-existe")):
            with self.assertRaises(ErrorEscaneo):
                arbol.subcarpetas(texto)

    def test_en_la_demo_sale_del_escaneo_guardado(self):
        self.escanear()
        with abrir(self.ruta) as conexion:
            raiz = arbol.raices("demo", conexion)[0]
            carpetas = arbol.subcarpetas_guardadas(conexion, raiz)
            self.assertEqual([(c["nombre"], c["hijas"]) for c in carpetas], [("a", True), ("b", False)])
            self.assertEqual(arbol.subcarpetas_guardadas(conexion, f"{raiz}/a")[0]["nombre"], "dentro")
            with self.assertRaises(ErrorEscaneo):
                arbol.subcarpetas_guardadas(conexion, "/etc")

    def test_api(self):
        cliente = crear_app(self.ruta).test_client()
        self.assertIn("raices", cliente.get("/api/escaneos").get_json())
        respuesta = cliente.get("/api/arbol", query_string={"ruta": str(self.raiz)})
        self.assertEqual([c["nombre"] for c in respuesta.get_json()["carpetas"]], ["a", "b"])
        self.assertEqual(cliente.get("/api/arbol?ruta=/no/existe").status_code, 400)
