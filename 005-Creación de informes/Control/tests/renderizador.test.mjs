// Pruebas del formato y del renderizador PDF. Ejecutar: node --test tests/renderizador.test.mjs
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

import { aCampoFecha, crearFormato, nombreFichero } from "../static/js/formato.js";
import { acortar, cortarHuecos } from "../static/js/graficos.js";
import { crearDefinicion } from "../static/js/renderers/pdf.js";
import { usarTextos } from "../static/js/textos.js";

const textos = JSON.parse(readFileSync(new URL("../static/i18n/es.json", import.meta.url)));
usarTextos(textos);
const formato = crearFormato("es-ES", "Europe/Madrid");
const DIEZ = Date.parse("2026-12-14T10:00:00+01:00") / 1000;

test("números con formato español", () => {
  assert.equal(formato.megabytes(1234567890), "1.234,6");
  assert.equal(formato.entero(1800), "1.800");
  assert.equal(formato.tamano(5e6), "5,0 MB");
  assert.equal(formato.tamano(5e9), "5,0 GB");
});

test("las fechas salen en la hora de Madrid, en invierno y en verano", () => {
  assert.equal(aCampoFecha(Date.parse("2026-12-14T23:30:00Z") / 1000, "Europe/Madrid"), "2026-12-15T00:30");
  assert.equal(formato.hora(Date.parse("2026-07-01T10:00:00Z") / 1000), "12:00");
  assert.equal(nombreFichero("informe-sesion", DIEZ, "Europe/Madrid", "pdf"), "informe-sesion-2026-12-14_1000.pdf");
});

test("el gráfico corta la línea cuando faltan tramos", () => {
  const puntos = cortarHuecos([[0, 5], [60, 6], [300, 7]], 60);
  assert.deepEqual(puntos.map((p) => p.y), [5, 6, null, 7]);
});

function modeloDePrueba() {
  const fila = { lineas: 1, muestras: 30, cpu_media: 12.34 };
  const grupo = (numero, inicio) => ({
    groupHeader: { tipo: "hora", valor: inicio },
    detail: [{ numero, inicio, muestras: 30, cpu_media: 12.34 }],
    groupFooter: fila,
  });
  return {
    title: { plantilla: "personalizada", origen: "real" },
    pageHeader: { equipo: null, desde: DIEZ, hasta: DIEZ + 7200, tramo: 60, escaneo: null, zona: "Europe/Madrid" },
    pageFooter: { generado: DIEZ },
    secciones: [
      {
        clave: "cpu", datos: [], graficos: [],
        tablas: [{
          clave: "tramos",
          columnHeader: [["numero", "entero"], ["inicio", "hora"], ["muestras", "entero"], ["cpu_media", "porcentaje"]]
            .map(([clave, tipo]) => ({ clave, tipo })),
          grupos: [grupo(1, DIEZ), grupo(2, DIEZ + 3600)],
          summary: { ...fila, lineas: 2 },
        }],
      },
      { clave: "almacenamiento", noData: "sin_escaneos", datos: [], tablas: [], graficos: [] },
    ],
  };
}

test("el PDF tiene pie con fecha y página, grupos, subtotales y total", () => {
  const definicion = crearDefinicion(modeloDePrueba(), { formato, imagenes: new Map(), colores: {} });

  const pie = definicion.footer(2, 5).columns.map((c) => c.text);
  assert.deepEqual(pie, ["Generado el 14/12/2026, 10:00", "Página 2 de 5"]);

  const tablas = definicion.content.filter((bloque) => bloque.table);
  assert.equal(tablas.length, 3); // dos grupos y el total general
  assert.equal(tablas[0].table.headerRows, 2);
  assert.equal(tablas[0].table.body[1][0].text, "lunes, 14 de diciembre de 2026, 10:00–11:00");
  assert.equal(tablas[0].table.body.at(-1)[0].text, "Subtotal (líneas: 1)");
  assert.equal(tablas[2].table.body[1][0].text, "Total general (líneas: 2)");
  // pdfmake exige que todas las filas tengan las mismas celdas.
  for (const { table } of tablas) for (const fila of table.body) assert.equal(fila.length, 4);
});

test("una sección sin datos lo explica en el informe", () => {
  const definicion = crearDefinicion(modeloDePrueba(), { formato, imagenes: new Map(), colores: {} });
  assert.equal(definicion.content.at(-1).text, "Todavía no se ha escaneado ninguna carpeta.");
});

test("nombres, diferencias y cambios", () => {
  assert.equal(formato.texto("Vídeos"), "Vídeos");
  assert.equal(formato.texto({ clave: "carpeta.otras", datos: { n: 3 } }), "(otras: 3)");
  assert.equal(formato.diferencia(2e6), "+2,0");
  assert.equal(formato.cambio(-12.5), "-12,5");
  assert.equal(formato.cambio(null), "nueva");
  assert.equal(acortar("a/".repeat(30) + "final").length, 30);
});

test("no falta ningún texto en el fichero de idioma", async () => {
  const leer = (ruta) => readFileSync(new URL(`../${ruta}`, import.meta.url), "utf8");
  const ficheros = ["app", "formato", "graficos", "interfaz", "vistaMonitor", "vistaMarcas", "vistaInforme", "vistaAlmacenamiento", "renderers/pdf"];
  const codigo = ficheros.map((f) => leer(`static/js/${f}.js`)).join();
  const claves = [
    ...[...codigo.matchAll(/\bt\("([\w.]+)"/g)].map((m) => m[1]),
    ...[...leer("static/index.html").matchAll(/data-t="([\w.]+)"/g)].map((m) => m[1]),
    // Claves que escribe Python: errores, nombres de carpeta y grupos.
    ...["reports/filtros", "reports/secciones_carpetas", "api/rutas_objetivos"].flatMap((f) => {
      const python = leer(`monitor/${f}.py`);
      return [
        ...[...python.matchAll(/ErrorFiltro\("(\w+)"\)/g)].map((m) => `error.${m[1]}`),
        ...[...python.matchAll(/_texto\("\w+", "(\w+)"\)/g)].map((m) => `error.${m[1]}`),
        ...[...python.matchAll(/"clave": "(carpeta\.\w+)"/g)].map((m) => m[1]),
      ];
    }),
    ...[...leer("monitor/storage_scan/escaner.py").matchAll(/ErrorEscaneo\("(\w+)"\)/g)].map((m) => `error.${m[1]}`),
  ];
  assert.ok(claves.length > 80);
  assert.deepEqual(claves.filter((clave) => !(clave in textos)), []);
});

test("los subinformes se pintan dentro de su sección", () => {
  const modelo = modeloDePrueba();
  const parte = (proceso) => ({
    clave: "subinforme", titulo: { clave: "subinforme.titulo", datos: { proceso } },
    datos: [{ clave: "cpu_media", tipo: "porcentaje_unidad", valor: 12.5 }], tablas: [], graficos: [],
  });
  modelo.secciones = [{
    clave: "subinformes", datos: [], tablas: [], graficos: [], subinformes: [parte("gradle"), parte("code")],
  }];
  const { content } = crearDefinicion(modelo, { formato, imagenes: new Map(), colores: {} });
  const titulos = content.filter((bloque) => bloque.style === "seccion").map((bloque) => bloque.text);
  assert.deepEqual(titulos, ["Detalle por proceso", "Proceso: gradle", "Proceso: code"]);
});

test("un total que solo cuenta líneas ocupa toda la fila", () => {
  const modelo = modeloDePrueba();
  modelo.secciones[0].tablas[0].summary = { lineas: 7 };
  const { content } = crearDefinicion(modelo, { formato, imagenes: new Map(), colores: {} });
  const fila = content.filter((bloque) => bloque.table).at(-1).table.body.at(-1);
  assert.equal(fila.length, 4);
  assert.deepEqual([fila[0].text, fila[0].colSpan], ["Total general (líneas: 7)", 4]);
});

test("límites, duraciones y medidas con unidad", () => {
  assert.equal(formato.texto({ clave: "objetivo.ram", datos: { limite: 85.5, proceso: null } }), "RAM > 85,5 %");
  assert.equal(formato.medida({ tipo: "grados_unidad", valor: 88 }), "88,0 °C");
  assert.deepEqual([14, 60, 100, 600, 5400].map(formato.duracion), ["14 s", "1 min", "1 min 40 s", "10 min", "1 h 30 min"]);
});
