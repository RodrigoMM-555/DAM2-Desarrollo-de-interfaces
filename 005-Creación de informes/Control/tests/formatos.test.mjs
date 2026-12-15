// Pruebas de las exportaciones (CSV, Markdown, JSON, HTML) y de los ficheros de idioma.
// Ejecutar: node --test tests/*.mjs
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

import { crearFormato } from "../static/js/formato.js";
import { aplanar } from "../static/js/renderers/aplanar.js";
import { celdaCsv, crearCsv } from "../static/js/renderers/csv.js";
import { crearHtml } from "../static/js/renderers/html.js";
import { crearJson } from "../static/js/renderers/json.js";
import { crearMarkdown } from "../static/js/renderers/markdown.js";
import { usarTextos } from "../static/js/textos.js";

const leerIdioma = (idioma) => JSON.parse(readFileSync(new URL(`../static/i18n/${idioma}.json`, import.meta.url)));
usarTextos(leerIdioma("es"));
const formato = crearFormato("es-ES", "Europe/Madrid");
const DIEZ = Date.parse("2026-12-14T10:00:00+01:00") / 1000;

/** Una tabla de carpetas con dos grupos, sus subtotales y el total general. */
function modelo() {
  const carpeta = (numero, nombre, bytes) => ({ numero, nombre, bytes });
  return {
    title: { plantilla: "almacenamiento", origen: "real" },
    pageHeader: { equipo: null, desde: DIEZ, hasta: DIEZ + 3600, tramo: 60, escaneo: null, zona: "Europe/Madrid" },
    pageFooter: { generado: DIEZ },
    secciones: [{
      clave: "almacenamiento", datos: [], graficos: [],
      tablas: [{
        clave: "carpetas",
        columnHeader: [
          { clave: "numero", tipo: "entero" }, { clave: "nombre", tipo: "texto" }, { clave: "bytes", tipo: "tamano" },
        ],
        grupos: [
          { groupHeader: { tipo: "texto", valor: "Fotos" },
            detail: [carpeta(1, "=HYPERLINK(\"x\")", 1_500_000), carpeta(2, "viaje; 2026", 2_000_000)],
            groupFooter: { lineas: 2, bytes: 3_500_000 } },
          { groupHeader: { tipo: "texto", valor: "Música" },
            detail: [carpeta(3, "jazz | blues", 250_000)],
            groupFooter: { lineas: 1, bytes: 250_000 } },
        ],
        summary: { lineas: 3, bytes: 3_750_000 },
      }],
    }, { clave: "evolucion", noData: "sin_comparacion", datos: [], tablas: [], graficos: [] }],
  };
}

const plano = () => aplanar(modelo(), { formato });

test("los tres idiomas tienen las mismas claves y los mismos huecos", () => {
  const es = leerIdioma("es");
  const huecos = (texto) => [...texto.matchAll(/\{\w+\}/g)].map((m) => m[0]).sort();
  for (const idioma of ["en", "va"]) {
    const otro = leerIdioma(idioma);
    assert.deepEqual(Object.keys(otro).sort(), Object.keys(es).sort(), idioma);
    for (const [clave, texto] of Object.entries(es)) assert.deepEqual(huecos(otro[clave]), huecos(texto), `${idioma}: ${clave}`);
  }
});

test("al aplanar, cada celda lleva el texto para leer y el valor para calcular", () => {
  const [seccion, vacia] = plano().secciones;
  const tabla = seccion.tablas[0];
  assert.deepEqual(tabla.columnas.map((c) => c.encabezado), ["N.º", "Carpeta", "Tamaño (MB)"]);
  assert.deepEqual(tabla.filas.map((f) => f.clase), ["detalle", "detalle", "subtotal", "detalle", "subtotal", "total"]);
  assert.deepEqual(tabla.filas[0].celdas[2], { texto: "1,5 MB", valor: 1.5 });
  assert.equal(tabla.filas[0].grupo, "Fotos");
  assert.equal(vacia.vacia, "No hay otro escaneo de la misma carpeta con el que comparar.");
});

test("CSV: BOM, punto y coma, CRLF, coma decimal y sin fórmulas", () => {
  const csv = crearCsv(plano(), "es-ES");
  assert.ok(csv.startsWith("﻿"));
  assert.ok(csv.includes("\r\n") && !csv.replaceAll("\r\n", "").includes("\n"));
  assert.ok(csv.includes("Grupo;Fila;N.º;Carpeta;Tamaño (MB)\r\n"));
  assert.ok(csv.includes(`Fotos;Detalle;1;"'=HYPERLINK(""x"")";1,5\r\n`));
  assert.ok(csv.includes(`"viaje; 2026"`));
  assert.ok(csv.includes(";Total general (líneas: 3);;;3,8\r\n"));
  // En inglés, punto decimal; el separador sigue siendo «;».
  assert.ok(crearCsv(plano(), "en-GB").includes(";3.8\r\n"));
});

test("CSV: una celda que empieza como fórmula se queda en texto", () => {
  for (const peligrosa of ["=1+1", "+1", "-1", "@SUM(A1)"]) assert.equal(celdaCsv(peligrosa)[0], "'");
  assert.equal(celdaCsv("normal"), "normal");
  assert.equal(celdaCsv('dice "hola"'), '"dice ""hola"""');
});

test("Markdown: tablas que no se rompen y totales en negrita", () => {
  const md = crearMarkdown(plano());
  assert.ok(md.startsWith("# Almacenamiento y evolución\n"));
  assert.ok(md.includes("| Grupo | N.º | Carpeta | Tamaño (MB) |\n| --- | ---: | --- | ---: |"));
  assert.ok(md.includes("jazz \\| blues"));
  assert.ok(md.includes("| **Total general (líneas: 3)** |  |  | **3,8 MB** |"));
  // El nombre del grupo solo aparece en su primera línea.
  assert.equal(md.match(/\| Fotos \|/g).length, 1);
});

test("JSON: números de verdad, redondeados, y la sección vacía explicada", () => {
  const json = JSON.parse(crearJson(plano()));
  const filas = json.secciones[0].tablas[0].filas;
  assert.deepEqual(filas[0], { Grupo: "Fotos", "N.º": 1, Carpeta: '=HYPERLINK("x")', "Tamaño (MB)": 1.5 });
  assert.deepEqual(filas.at(-1), { Fila: "Total general (líneas: 3)", "Tamaño (MB)": 3.8 });
  assert.ok(json.secciones[1].sinDatos);
});

test("HTML: autocontenido, escapado y preparado para imprimir", () => {
  const informe = plano();
  informe.secciones[0].tablas[0].filas[0].celdas[1].texto = "<script>alert(1)</script>";
  const html = crearHtml(informe, { colores: {} });
  assert.ok(html.startsWith("<!DOCTYPE html>"));
  assert.ok(!html.includes("<script>alert"));
  assert.ok(html.includes("&lt;script&gt;"));
  assert.ok(html.includes("@media print") && html.includes("@page"));
  assert.ok(!/<(link|script)\b/.test(html), "no carga nada de fuera");
});
