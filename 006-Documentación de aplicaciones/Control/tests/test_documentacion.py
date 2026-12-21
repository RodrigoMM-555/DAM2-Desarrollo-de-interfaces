"""Pruebas de la documentación de docs/: metadatos de cada página y diccionario de datos.

Si alguien añade una columna a esquema.sql y no la documenta, estas pruebas fallan.
"""

import sqlite3
import unittest
from pathlib import Path

try:
    import yaml  # viene con MkDocs (requirements-docs.txt); la aplicación no lo necesita
except ImportError:
    yaml = None

DOCS = Path(__file__).resolve().parent.parent / "docs"
CAMPOS = {"titulo", "producto", "version", "destinatario", "ultima_revision"}


@unittest.skipIf(yaml is None, "hace falta: pip install -r requirements-docs.txt")
class PruebasDocumentacion(unittest.TestCase):
    def test_cada_pagina_tiene_sus_metadatos(self):
        paginas = sorted(DOCS.rglob("*.md"))
        self.assertGreater(len(paginas), 5)
        for pagina in paginas:
            with self.subTest(pagina=pagina.relative_to(DOCS)):
                texto = pagina.read_text(encoding="utf-8")
                self.assertTrue(texto.startswith("---\n"), "falta la cabecera")
                cabecera = yaml.safe_load(texto.split("---\n")[1])  # falla si el YAML no es válido
                self.assertIsInstance(cabecera, dict)
                self.assertEqual(CAMPOS - set(cabecera), set(), "faltan campos")


class PruebasDiccionario(unittest.TestCase):
    """El diccionario de datos tiene que recoger el esquema real, tabla a tabla."""

    @classmethod
    def setUpClass(cls):
        esquema = (DOCS.parent / "monitor" / "db" / "esquema.sql").read_text(encoding="utf-8")
        cls.base = sqlite3.connect(":memory:")
        cls.base.executescript(esquema)
        cls.diccionario = (DOCS / "datos" / "diccionario.md").read_text(encoding="utf-8")
        cls.modelo = (DOCS / "datos" / "index.md").read_text(encoding="utf-8")

    @classmethod
    def tearDownClass(cls):
        cls.base.close()

    def objetos(self, tipo):
        consulta = "SELECT name FROM sqlite_master WHERE type = ? AND name NOT LIKE 'sqlite_%'"
        return [fila[0] for fila in self.base.execute(consulta, (tipo,))]

    def seccion(self, tabla):
        """Texto del diccionario desde «## tabla {#tabla}» hasta la siguiente tabla."""
        cabecera = f"## {tabla} {{#{tabla}}}"
        self.assertIn(cabecera, self.diccionario, f"falta la sección de {tabla}")
        return self.diccionario.split(cabecera, 1)[1].split("\n## ", 1)[0]

    def test_cada_tabla_y_cada_columna_estan_documentadas(self):
        tablas = self.objetos("table")
        self.assertEqual(len(tablas), 10)
        for tabla in tablas:
            seccion = self.seccion(tabla)
            for columna in self.base.execute(f"PRAGMA table_info({tabla})"):
                with self.subTest(tabla=tabla, columna=columna[1]):
                    self.assertIn(f"| `{columna[1]}` |", seccion)

    def test_no_documenta_columnas_que_no_existen(self):
        for tabla in self.objetos("table"):
            reales = {c[1] for c in self.base.execute(f"PRAGMA table_info({tabla})")}
            documentadas = {linea.split("`")[1] for linea in self.seccion(tabla).splitlines()
                            if linea.startswith("| `")}
            self.assertEqual(documentadas - reales, set(), tabla)

    def test_cada_indice_esta_en_el_modelo(self):
        for indice in self.objetos("index"):
            self.assertIn(f"`{indice}`", self.modelo, indice)


if __name__ == "__main__":
    unittest.main()
