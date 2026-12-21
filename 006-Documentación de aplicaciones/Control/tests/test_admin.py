"""Pruebas de las tareas de administración (python -m monitor.admin)."""

import io
import sqlite3
from contextlib import redirect_stderr, redirect_stdout
from unittest import mock

from monitor import admin
from monitor.collector.bloqueo import Bloqueo
from tests.test_informe import ConBaseTemporal


class PruebasAdmin(ConBaseTemporal):
    def setUp(self):
        super().setUp()
        with sqlite3.connect(self.ruta) as conexion:
            for numero in (1, 2):
                conexion.execute("INSERT INTO storage_scans VALUES (?, '/home/x', 0, 0, 100, 1, 0)", (numero,))
                conexion.execute("INSERT INTO storage_nodes VALUES (?, '', NULL, 100, 1, 100, 1)", (numero,))
        conexion.close()
        # Que el bloqueo que se comprueba sea uno propio de la prueba, no el de data/.
        self.bloqueo = self.ruta.with_name("prueba.lock")
        parche = mock.patch.object(admin.config, "FICHERO_BLOQUEO", self.bloqueo)
        parche.start()
        self.addCleanup(parche.stop)

    def contar(self, tabla, ruta=None):
        with sqlite3.connect(ruta or self.ruta) as conexion:
            filas = conexion.execute(f"SELECT COUNT(*) FROM {tabla}").fetchone()[0]
        conexion.close()
        return filas

    def ejecutar(self, *argumentos):
        salida, errores = io.StringIO(), io.StringIO()
        with redirect_stdout(salida), redirect_stderr(errores):
            codigo = admin.main(["--base", str(self.ruta), *argumentos])
        return codigo, salida.getvalue() + errores.getvalue()

    def test_la_copia_tiene_todo_y_no_pisa_otra(self):
        destino = self.ruta.with_name("copia.db")
        self.assertEqual(admin.copiar(self.ruta, destino), destino)
        self.assertEqual(self.contar("storage_nodes", destino), 2)
        with self.assertRaises(admin.ErrorAdmin):
            admin.copiar(self.ruta, destino)

    def test_borrar_un_escaneo_borra_sus_carpetas(self):
        admin.borrar_escaneo(self.ruta, 1)
        self.assertEqual([e[0] for e in admin.leer_escaneos(self.ruta)], [2])
        self.assertEqual(self.contar("storage_nodes"), 1)
        with self.assertRaises(admin.ErrorAdmin):
            admin.borrar_escaneo(self.ruta, 1)

    def test_restaurar_guarda_la_base_anterior(self):
        copia = admin.copiar(self.ruta, self.ruta.with_name("copia.db"))
        admin.borrar_escaneo(self.ruta, 1)
        anterior = admin.restaurar(self.ruta, copia)
        self.assertEqual(self.contar("storage_scans"), 2)
        self.assertEqual(self.contar("storage_scans", anterior), 1)

    def test_no_compacta_ni_restaura_mientras_se_graba(self):
        bloqueo = Bloqueo(self.bloqueo)
        self.assertTrue(bloqueo.tomar())
        self.addCleanup(bloqueo.soltar)
        with self.assertRaises(admin.ErrorAdmin):
            admin.compactar(self.ruta)
        with self.assertRaises(admin.ErrorAdmin):
            admin.restaurar(self.ruta, self.ruta)

    def test_una_base_que_no_existe_no_se_crea(self):
        with self.assertRaises(admin.ErrorAdmin):
            admin.comprobar_integridad(self.ruta.with_name("no-existe.db"))
        self.assertFalse(self.ruta.with_name("no-existe.db").exists())

    def test_ordenes_desde_la_terminal(self):
        codigo, texto = self.ejecutar("comprobar")
        self.assertEqual(codigo, 0)
        self.assertIn("Integridad: correcta", texto)
        codigo, texto = self.ejecutar("borrar-escaneo", "7")
        self.assertEqual(codigo, 1)
        self.assertIn("No hay ningún escaneo con el número 7", texto)
        codigo, texto = self.ejecutar("compactar")
        self.assertEqual(codigo, 0)
        self.assertIn("Compactada", texto)
