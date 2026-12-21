"""La especificación de la API (docs/api/openapi.yaml) tiene que decir la verdad.

Se escribe a mano, así que estas pruebas comprueban que no se desfasa del código:
  - cada ruta /api/ de Flask está documentada, con su método, y no sobra ninguna;
  - todas las referencias ($ref) llevan a algo que existe;
  - las respuestas reales, con los datos de la demostración, traen los campos que la
    especificación marca como obligatorios, y del tipo que dice.
"""

import re
import tempfile
import unittest
from pathlib import Path

from demo.generar_datos import generar
from monitor import config
from monitor.api.servidor import crear_app
from monitor.collector.recolector import Recolector

try:
    import yaml
except ImportError:  # viene con las dependencias de la ayuda (requirements-docs.txt)
    yaml = None

ESPECIFICACION = config.RAIZ / "docs" / "api" / "openapi.yaml"
TIPOS = {"object": dict, "array": list, "string": str, "integer": int, "number": (int, float),
         "boolean": bool, "null": type(None)}


@unittest.skipIf(yaml is None, "falta PyYAML: pip install -r requirements-docs.txt")
class PruebasOpenApi(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.spec = yaml.safe_load(ESPECIFICACION.read_text(encoding="utf-8"))
        cls._carpeta = tempfile.TemporaryDirectory()
        ruta = Path(cls._carpeta.name) / "demo.db"
        generar(ruta, horas=2)
        recolector = Recolector(ruta, Path(cls._carpeta.name) / "prueba.lock")
        cls.app = crear_app(ruta, "demo", recolector)
        cls.cliente = cls.app.test_client()

    @classmethod
    def tearDownClass(cls):
        cls._carpeta.cleanup()

    def resolver(self, esquema):
        while "$ref" in esquema:
            esquema = self.buscar(esquema["$ref"])
        return esquema

    def buscar(self, referencia):
        nodo = self.spec
        for parte in referencia.removeprefix("#/").split("/"):
            nodo = nodo[parte]
        return nodo

    def comprobar(self, valor, esquema, donde):
        """Comprueba tipos y campos obligatorios, hasta el primer elemento de cada lista."""
        esquema = self.resolver(esquema)
        for parte in esquema.get("allOf", []):
            self.comprobar(valor, parte, donde)
        if "oneOf" in esquema:
            for opcion in esquema["oneOf"]:
                try:
                    return self.comprobar(valor, opcion, donde)
                except AssertionError:
                    pass
            self.fail(f"{donde}: {valor!r} no encaja en ninguna opción")
        tipos = esquema.get("type")
        if tipos:
            tipos = [tipos] if isinstance(tipos, str) else tipos
            aceptados = tuple(t for nombre in tipos for t in (TIPOS[nombre] if isinstance(TIPOS[nombre], tuple) else (TIPOS[nombre],)))
            es_bool_como_numero = isinstance(valor, bool) and "boolean" not in tipos
            self.assertTrue(isinstance(valor, aceptados) and not es_bool_como_numero,
                            f"{donde}: {valor!r} no es {tipos}")
        if "enum" in esquema:
            self.assertIn(valor, esquema["enum"], donde)
        if isinstance(valor, dict):
            for campo in esquema.get("required", []):
                self.assertIn(campo, valor, f"{donde}: falta «{campo}»")
            for campo, sub in esquema.get("properties", {}).items():
                if campo in valor:
                    self.comprobar(valor[campo], sub, f"{donde}.{campo}")
        if isinstance(valor, list) and valor and "items" in esquema:
            self.comprobar(valor[0], esquema["items"], f"{donde}[0]")

    def esquema_de(self, ruta, metodo="get", codigo="200"):
        respuesta = self.resolver(self.spec["paths"][ruta][metodo]["responses"][codigo])
        return respuesta["content"]["application/json"]["schema"]

    def test_estan_todas_las_rutas_y_no_sobra_ninguna(self):
        en_flask = {
            (metodo.lower(), re.sub(r"<(?:\w+:)?(\w+)>", r"{\1}", regla.rule))
            for regla in self.app.url_map.iter_rules() if regla.rule.startswith("/api/")
            for metodo in regla.methods - {"HEAD", "OPTIONS"}
        }
        documentadas = {(metodo, ruta) for ruta, operaciones in self.spec["paths"].items() for metodo in operaciones}
        self.assertEqual(en_flask - documentadas, set(), "rutas sin documentar")
        self.assertEqual(documentadas - en_flask, set(), "rutas documentadas que no existen")

    def test_las_referencias_existen(self):
        texto = ESPECIFICACION.read_text(encoding="utf-8")
        referencias = set(re.findall(r'\$ref: "([^"]+)"', texto))
        self.assertGreater(len(referencias), 20)
        for referencia in referencias:
            self.buscar(referencia)  # KeyError si no existe

    def test_las_ordenes_piden_la_cabecera(self):
        for ruta, operaciones in self.spec["paths"].items():
            if "post" in operaciones:
                nombres = [self.resolver(p)["name"] for p in operaciones["post"]["parameters"]]
                self.assertIn("X-Monitor", nombres, ruta)
                self.assertIn("403", operaciones["post"]["responses"], ruta)

    def test_las_respuestas_reales_cumplen_la_especificacion(self):
        estado = self.cliente.get("/api/estado").get_json()
        self.comprobar(estado, self.esquema_de("/api/estado"), "estado")
        # La última hora grabada, en hora local, como la pide el formulario.
        from datetime import datetime
        ultima = estado["disponibles"]["ultima"]
        intervalo = {
            "desde": datetime.fromtimestamp(ultima - 3600, config.ZONA).strftime("%Y-%m-%dT%H:%M"),
            "hasta": datetime.fromtimestamp(ultima, config.ZONA).strftime("%Y-%m-%dT%H:%M"),
        }
        consultas = {
            "/api/vivo": {},
            "/api/historico": intervalo,
            "/api/objetivos": {},
            "/api/plantillas": {},
            "/api/informes": {"secciones": "portada,resumen,eventos,procesos", **intervalo},
            "/api/escaneos": {},
            "/api/arbol": {"ruta": "/home/demo"},
            "/api/carpetas": {},
        }
        for ruta, parametros in consultas.items():
            with self.subTest(ruta=ruta):
                respuesta = self.cliente.get(ruta, query_string=parametros)
                self.assertEqual(respuesta.status_code, 200, respuesta.get_json())
                self.comprobar(respuesta.get_json(), self.esquema_de(ruta), ruta)

        # Sin datos en el intervalo, el informe cambia de forma: también tiene que cumplirla.
        sin_datos = self.cliente.get("/api/informes", query_string={
            "secciones": "portada,resumen", "desde": "2020-01-01T10:00", "hasta": "2020-01-01T11:00"}).get_json()
        self.assertIn("noData", sin_datos)
        self.comprobar(sin_datos, self.esquema_de("/api/informes"), "informe sin datos")
        # Con una marca, el intervalo sale de ella.
        with self.app.test_client() as cliente:
            marcas = cliente.post("/api/marcas/abrir", data={"nombre": "Prueba"}, headers={"X-Monitor": "1"}).get_json()
            self.comprobar(marcas, self.esquema_de("/api/marcas/{accion}", "post"), "marcas/abrir")
            marca = marcas["marcas"][0]["id"]
            cliente.post("/api/marcas/cerrar", headers={"X-Monitor": "1"})
            informe = cliente.get("/api/informes", query_string={"secciones": "portada,resumen", "marca": marca}).get_json()
            self.comprobar(informe, self.esquema_de("/api/informes"), "informe de una marca")

    def test_los_errores_cumplen_la_especificacion(self):
        error = self.resolver(self.spec["components"]["schemas"]["Error"])
        casos = [
            (self.cliente.post("/api/marcas/abrir", data={"nombre": "x"}), 403),
            (self.cliente.post("/api/marcas/volar", headers={"X-Monitor": "1"}), 404),
            (self.cliente.get("/api/informes", query_string={"secciones": "nada"}), 400),
            (self.cliente.post("/api/escaneos/iniciar", headers={"X-Monitor": "1"}), 409),
        ]
        for respuesta, codigo in casos:
            self.assertEqual(respuesta.status_code, codigo)
            self.comprobar(respuesta.get_json(), error, f"error {codigo}")

    def test_cada_codigo_de_error_tiene_su_mensaje(self):
        import json
        textos = json.loads((config.RAIZ / "static" / "i18n" / "es.json").read_text(encoding="utf-8"))
        for codigo in self.spec["components"]["schemas"]["Error"]["properties"]["error"]["enum"]:
            self.assertIn(f"error.{codigo}", textos, codigo)


if __name__ == "__main__":
    unittest.main()
