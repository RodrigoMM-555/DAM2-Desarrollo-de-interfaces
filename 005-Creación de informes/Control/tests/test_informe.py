"""Pruebas del modelo del informe. Ejecutar: python -m unittest"""

import tempfile
import unittest
from datetime import datetime
from pathlib import Path

from monitor import config
from monitor.db import consultas
from monitor.db.conexion import abrir, crear_esquema
from monitor.reports import modelo
from monitor.reports.catalogo import PLANTILLAS, plantilla_de
from monitor.reports.filtros import (
    ErrorFiltro, Filtros, a_epoch, elegir_tramo, validar_intervalo, validar_secciones,
)


def instante(texto):
    return int(datetime.fromisoformat(texto).replace(tzinfo=config.ZONA).timestamp())


def muestra(ts, cpu=10.0, ram_pct=50, bajada=0):
    return {
        "ts": ts, "cpu_pct": cpu,
        "ram_usada_bytes": ram_pct * 10, "ram_total_bytes": 1000,
        "swap_usada_bytes": 0, "swap_total_bytes": 0,
        "disco_usado_bytes": 1, "disco_total_bytes": 2,
        "segundos": 2.0, "bajada_bytes": bajada, "subida_bytes": 1,
        "lectura_bytes": 2, "escritura_bytes": 3,
    }


class ConBaseTemporal(unittest.TestCase):
    def setUp(self):
        self._carpeta = tempfile.TemporaryDirectory()
        self.addCleanup(self._carpeta.cleanup)
        self.ruta = Path(self._carpeta.name) / "prueba.db"
        crear_esquema(self.ruta)

    def guardar(self, *muestras):
        with abrir(self.ruta) as conexion:
            for m in muestras:
                consultas.guardar_muestra(conexion, m)

    def informe(self, desde, hasta, tramo=60, secciones=("detalle",)):
        filtros = Filtros(list(secciones), instante(desde), instante(hasta), tramo)
        with abrir(self.ruta) as conexion:
            return modelo.construir(conexion, filtros)

    def detalle(self, *argumentos, **opciones):
        """La tabla de la sección «detalle»."""
        return self.informe(*argumentos, **opciones)["secciones"][0]["tablas"][0]


class PruebasModelo(ConBaseTemporal):
    def test_agrupa_por_hora_con_subtotales_y_total(self):
        self.guardar(
            muestra(instante("2026-12-14T10:00"), cpu=10, bajada=100),
            muestra(instante("2026-12-14T10:30"), cpu=30, bajada=200),
            muestra(instante("2026-12-14T11:00"), cpu=80, bajada=400),
        )
        tabla = self.detalle("2026-12-14T10:00", "2026-12-14T12:00")
        pies = [g["groupFooter"] for g in tabla["grupos"]]
        self.assertEqual([p["bajada_bytes"] for p in pies], [300, 400])
        self.assertEqual([p["cpu_media"] for p in pies], [20, 80])
        self.assertEqual([p["lineas"] for p in pies], [2, 1])
        total = tabla["summary"]
        self.assertEqual((total["bajada_bytes"], total["muestras"], total["cpu_media"]), (700, 3, 40))
        self.assertEqual(total["cpu_max"], 80)

    def test_la_numeracion_no_se_reinicia_en_cada_grupo(self):
        self.guardar(*[muestra(instante(f"2026-12-14T{h}:{m}"))
                       for h in (10, 11) for m in ("00", "20", "40")])
        tabla = self.detalle("2026-12-14T10:00", "2026-12-14T12:00")
        numeros = [f["numero"] for g in tabla["grupos"] for f in g["detail"]]
        self.assertEqual(numeros, [1, 2, 3, 4, 5, 6])

    def test_la_media_es_de_las_muestras_y_no_de_los_tramos(self):
        base = instante("2026-12-14T10:00")
        # Primer minuto: tres muestras a 10. Segundo minuto: una a 90.
        self.guardar(muestra(base, 10), muestra(base + 2, 10), muestra(base + 4, 10), muestra(base + 60, 90))
        total = self.detalle("2026-12-14T10:00", "2026-12-14T11:00")["summary"]
        self.assertEqual(total["cpu_media"], 30)  # la media de medias daría 50

    def test_intervalo_semiabierto(self):
        self.guardar(muestra(instante("2026-12-14T10:00")), muestra(instante("2026-12-14T11:00")))
        primero = self.detalle("2026-12-14T10:00", "2026-12-14T11:00")
        segundo = self.detalle("2026-12-14T11:00", "2026-12-14T12:00")
        # Cada muestra sale en un solo informe: entra el inicio y no entra el fin.
        self.assertEqual(primero["summary"]["muestras"], 1)
        self.assertEqual(segundo["summary"]["muestras"], 1)

    def test_agrupa_por_dia_local_y_no_por_dia_utc(self):
        # Las 00:30 del día 15 en Madrid son las 23:30 del día 14 en UTC.
        self.guardar(muestra(instante("2026-12-14T23:30")), muestra(instante("2026-12-15T00:30")))
        tabla = self.detalle("2026-12-14T00:00", "2026-12-16T00:00", tramo=3600)
        self.assertEqual(len(tabla["grupos"]), 2)

    def test_pico_senala_su_tramo(self):
        self.guardar(muestra(instante("2026-12-14T10:05"), 20), muestra(instante("2026-12-14T10:07"), 95))
        informe = self.informe("2026-12-14T10:00", "2026-12-14T11:00", secciones=["resumen"])
        cpu = informe["secciones"][0]["tablas"][0]["grupos"][0]["detail"][0]
        self.assertEqual((cpu["max"], cpu["pico"]), (95, instante("2026-12-14T10:07")))

    def test_sin_datos(self):
        self.guardar(muestra(instante("2026-12-14T10:00")))
        informe = self.informe("2026-01-01T00:00", "2026-01-01T01:00")
        self.assertEqual(informe["noData"]["disponibles"]["muestras"], 1)
        self.assertEqual(informe["noData"]["motivo"], "sin_muestras")
        self.assertNotIn("secciones", informe)

    def test_si_solo_falta_una_seccion_el_informe_se_genera(self):
        self.guardar(muestra(instante("2026-12-14T10:00")))
        informe = self.informe("2026-12-14T10:00", "2026-12-14T11:00", secciones=["cpu", "almacenamiento"])
        cpu, disco = informe["secciones"]
        self.assertTrue(cpu["tablas"])
        self.assertEqual(disco["noData"], "sin_escaneos")

    def test_cada_seccion_solo_lleva_sus_columnas(self):
        self.guardar(muestra(instante("2026-12-14T10:00")))
        informe = self.informe("2026-12-14T10:00", "2026-12-14T11:00", secciones=["red"])
        columnas = [c["clave"] for c in informe["secciones"][0]["tablas"][0]["columnHeader"]]
        self.assertEqual(columnas, ["numero", "inicio", "muestras", "bajada_bytes", "subida_bytes"])


class PruebasFiltros(unittest.TestCase):
    def assertCodigo(self, codigo, funcion, *argumentos):
        with self.assertRaises(ErrorFiltro) as contexto:
            funcion(*argumentos)
        self.assertEqual(contexto.exception.codigo, codigo)

    def test_convierte_hora_de_madrid_a_utc(self):
        self.assertEqual(a_epoch("2026-01-01T01:00"), a_epoch("2026-01-01T00:00+00:00"))  # invierno
        self.assertEqual(a_epoch("2026-07-01T02:00"), a_epoch("2026-07-01T00:00+00:00"))  # verano

    def test_rechaza_filtros_no_validos(self):
        self.assertCodigo("fecha_no_valida", validar_intervalo, "ayer", "2026-12-14T10:00")
        self.assertCodigo("fecha_no_valida", validar_intervalo, None, None)
        self.assertCodigo("intervalo_invertido", validar_intervalo, "2026-12-14T10:00", "2026-12-14T10:00")
        self.assertCodigo("tramo_no_valido", validar_intervalo, "2026-12-14T10:00", "2026-12-14T11:00", "7")
        self.assertCodigo("demasiadas_lineas", validar_intervalo, "2026-12-01T00:00", "2026-12-14T00:00", "60")

    def test_secciones(self):
        self.assertEqual(validar_secciones("ram,portada,cpu"), ["portada", "cpu", "ram"])
        self.assertCodigo("sin_secciones", validar_secciones, "portada")
        self.assertCodigo("sin_secciones", validar_secciones, None)
        self.assertCodigo("seccion_no_valida", validar_secciones, "cpu,inventada")

    def test_reconoce_la_plantilla(self):
        self.assertEqual(plantilla_de(reversed(PLANTILLAS["sesion"])), "sesion")
        self.assertEqual(plantilla_de(["cpu"]), "personalizada")

    def test_tramo_automatico(self):
        self.assertEqual([elegir_tramo(0, h * 3600) for h in (1 / 6, 1, 12, 24, 72)], [10, 60, 300, 900, 3600])


if __name__ == "__main__":
    unittest.main()
