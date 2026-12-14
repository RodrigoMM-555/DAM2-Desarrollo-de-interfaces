// Pruebas del formato y del renderizador PDF. Ejecutar: node --test tests/renderizador.test.mjs
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

import { aCampoFecha, crearFormato, nombreFichero } from "../static/js/formato.js";
import { cortarHuecos } from "../static/js/graficos.js";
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
  const fila = {
    lineas: 1, muestras: 30, cpu_media: 12.34, cpu_max: 50, cpu_min: 1, ram_media: 40, ram_max: 41, ram_min: 39,
    bajada_bytes: 2e6, subida_bytes: 1e6, lectura_bytes: 0, escritura_bytes: 3e6,
  };
  const grupo = (numero, inicio) => ({
    groupHeader: { inicio }, detail: [{ numero, inicio, ...fila }], groupFooter: fila,
  });
  const columnas = [
    ["numero", "entero"], ["inicio", "hora"], ["muestras", "entero"], ["cpu_media", "porcentaje"],
    ["cpu_max", "porcentaje"], ["ram_media", "porcentaje"], ["ram_max", "porcentaje"], ["bajada_bytes", "megabytes"],
    ["subida_bytes", "megabytes"], ["lectura_bytes", "megabytes"], ["escritura_bytes", "megabytes"],
  ];
  return {
    title: { origen: "real" },
    pageHeader: { equipo: null, desde: DIEZ, hasta: DIEZ + 7200, tramo: 60, agrupacion: "hora", zona: "Europe/Madrid" },
    pageFooter: { generado: DIEZ },
    columnHeader: columnas.map(([clave, tipo]) => ({ clave, tipo })),
    grupos: [grupo(1, DIEZ), grupo(2, DIEZ + 3600)],
    graficos: [],
    summary: {
      total: { ...fila, lineas: 2 }, segundos: 120,
      niveles: [{ clave: "cpu", media: 1, max: 2, min: 0, inicio_pico: DIEZ }],
      ocupacion: { disco_usado_bytes: 1, disco_total_bytes: 2, swap_usada_bytes: 0, swap_total_bytes: 0 },
    },
  };
}

test("el PDF tiene pie con fecha y página, grupos, subtotales y total", () => {
  const definicion = crearDefinicion(modeloDePrueba(), { formato, imagenes: {}, colores: {} });

  const pie = definicion.footer(2, 5).columns.map((c) => c.text);
  assert.deepEqual(pie, ["Generado el 14/12/2026, 10:00", "Página 2 de 5"]);

  const tablas = definicion.content.filter((bloque) => bloque.table);
  assert.equal(tablas.length, 3); // dos grupos y el total general
  assert.equal(tablas[0].table.headerRows, 2);
  assert.equal(tablas[0].table.body[1][0].text, "lunes, 14 de diciembre de 2026, 10:00–11:00");
  assert.equal(tablas[0].table.body.at(-1)[0].text, "Subtotal (líneas: 1)");
  assert.equal(tablas[2].table.body[1][0].text, "Total general (líneas: 2)");
  // pdfmake exige que todas las filas tengan las mismas celdas.
  for (const { table } of tablas) for (const fila of table.body) assert.equal(fila.length, 11);
});

test("no falta ningún texto en el fichero de idioma", () => {
  const codigo = ["app.js", "graficos.js", "renderers/pdf.js"]
    .map((f) => readFileSync(new URL(`../static/js/${f}`, import.meta.url), "utf8")).join();
  const html = readFileSync(new URL("../static/index.html", import.meta.url), "utf8");
  const claves = [...codigo.matchAll(/\bt\("([\w.]+)"/g), ...html.matchAll(/data-t="([\w.]+)"/g)].map((m) => m[1]);
  assert.ok(claves.length > 30);
  assert.deepEqual(claves.filter((clave) => !(clave in textos)), []);
});
