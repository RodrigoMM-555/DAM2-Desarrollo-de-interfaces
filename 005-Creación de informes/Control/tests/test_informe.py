"""Pruebas del modelo del informe. Ejecutar: python -m unittest"""

import tempfile
import unittest
from datetime import datetime
from pathlib import Path

from monitor import config
from monitor.db import consultas
from monitor.db.conexion import abrir, crear_esquema
from monitor.reports import modelo
from monitor.reports.filtros import ErrorFiltro, a_epoch, elegir_tramo, validar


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

    def informe(self, desde, hasta, tramo=60):
        with abrir(self.ruta) as conexion:
            return modelo.construir(conexion, instante(desde), instante(hasta), tramo)


class PruebasModelo(ConBaseTemporal):
    def test_agrupa_por_hora_con_subtotales_y_total(self):
        self.guardar(
            muestra(instante("2026-12-14T10:00"), cpu=10, bajada=100),
            muestra(instante("2026-12-14T10:30"), cpu=30, bajada=200),
            muestra(instante("2026-12-14T11:00"), cpu=80, bajada=400),
        )
        informe = self.informe("2026-12-14T10:00", "2026-12-14T12:00")
        pies = [g["groupFooter"] for g in informe["grupos"]]
        self.assertEqual([p["bajada_bytes"] for p in pies], [300, 400])
        self.assertEqual([p["cpu_media"] for p in pies], [20, 80])
        self.assertEqual([p["lineas"] for p in pies], [2, 1])
        total = informe["summary"]["total"]
        self.assertEqual((total["bajada_bytes"], total["muestras"], total["cpu_media"]), (700, 3, 40))
        self.assertEqual((total["cpu_max"], total["cpu_min"]), (80, 10))

    def test_la_numeracion_no_se_reinicia_en_cada_grupo(self):
        self.guardar(*[muestra(instante(f"2026-12-14T{h}:{m}"))
                       for h in (10, 11) for m in ("00", "20", "40")])
        informe = self.informe("2026-12-14T10:00", "2026-12-14T12:00")
        numeros = [f["numero"] for g in informe["grupos"] for f in g["detail"]]
        self.assertEqual(numeros, [1, 2, 3, 4, 5, 6])

    def test_la_media_es_de_las_muestras_y_no_de_los_tramos(self):
        base = instante("2026-12-14T10:00")
        # Primer minuto: tres muestras a 10. Segundo minuto: una a 90.
        self.guardar(muestra(base, 10), muestra(base + 2, 10), muestra(base + 4, 10), muestra(base + 60, 90))
        total = self.informe("2026-12-14T10:00", "2026-12-14T11:00")["summary"]["total"]
        self.assertEqual(total["cpu_media"], 30)  # la media de medias daría 50

    def test_intervalo_semiabierto(self):
        self.guardar(muestra(instante("2026-12-14T10:00")), muestra(instante("2026-12-14T11:00")))
        primero = self.informe("2026-12-14T10:00", "2026-12-14T11:00")
        segundo = self.informe("2026-12-14T11:00", "2026-12-14T12:00")
        # Cada muestra sale en un solo informe: entra el inicio y no entra el fin.
        self.assertEqual(primero["summary"]["total"]["muestras"], 1)
        self.assertEqual(segundo["summary"]["total"]["muestras"], 1)

    def test_agrupa_por_dia_local_y_no_por_dia_utc(self):
        # Las 00:30 del día 15 en Madrid son las 23:30 del día 14 en UTC.
        self.guardar(muestra(instante("2026-12-14T23:30")), muestra(instante("2026-12-15T00:30")))
        informe = self.informe("2026-12-14T00:00", "2026-12-16T00:00", tramo=3600)
        self.assertEqual(len(informe["grupos"]), 2)

    def test_pico_senala_su_tramo(self):
        self.guardar(muestra(instante("2026-12-14T10:05"), 20), muestra(instante("2026-12-14T10:07"), 95))
        cpu = self.informe("2026-12-14T10:00", "2026-12-14T11:00")["summary"]["niveles"][0]
        self.assertEqual((cpu["max"], cpu["inicio_pico"]), (95, instante("2026-12-14T10:07")))

    def test_sin_datos(self):
        self.guardar(muestra(instante("2026-12-14T10:00")))
        informe = self.informe("2026-01-01T00:00", "2026-01-01T01:00")
        self.assertEqual(informe["noData"]["disponibles"]["muestras"], 1)
        self.assertNotIn("grupos", informe)
        self.assertNotIn("summary", informe)


class PruebasFiltros(unittest.TestCase):
    def assertCodigo(self, codigo, funcion, *argumentos):
        with self.assertRaises(ErrorFiltro) as contexto:
            funcion(*argumentos)
        self.assertEqual(contexto.exception.codigo, codigo)

    def test_convierte_hora_de_madrid_a_utc(self):
        self.assertEqual(a_epoch("2026-01-01T01:00"), a_epoch("2026-01-01T00:00+00:00"))  # invierno
        self.assertEqual(a_epoch("2026-07-01T02:00"), a_epoch("2026-07-01T00:00+00:00"))  # verano

    def test_rechaza_filtros_no_validos(self):
        self.assertCodigo("fecha_no_valida", validar, "ayer", "2026-12-14T10:00")
        self.assertCodigo("fecha_no_valida", validar, None, None)
        self.assertCodigo("intervalo_invertido", validar, "2026-12-14T10:00", "2026-12-14T10:00")
        self.assertCodigo("tramo_no_valido", validar, "2026-12-14T10:00", "2026-12-14T11:00", "7")
        self.assertCodigo("demasiadas_lineas", validar, "2026-12-01T00:00", "2026-12-14T00:00", "60")

    def test_tramo_automatico(self):
        self.assertEqual([elegir_tramo(0, h * 3600) for h in (1, 12, 24, 72)], [60, 300, 900, 3600])


if __name__ == "__main__":
    unittest.main()
