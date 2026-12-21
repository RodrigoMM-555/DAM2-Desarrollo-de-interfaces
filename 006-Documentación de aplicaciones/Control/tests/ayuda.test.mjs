// Pruebas de la ayuda sensible al contexto: la aplicación y la ayuda tienen que
// cambiar juntas. Si un apartado de docs/ se mueve o se renombra, o un campo del HTML
// pide una ayuda que no existe, estas pruebas fallan antes de que lo vea el usuario.

import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { test } from "node:test";

import { ARTICULOS, direccionAyuda } from "../static/js/articulosAyuda.js";

const leer = (ruta) => readFileSync(new URL(`../${ruta}`, import.meta.url), "utf8");
const html = leer("static/index.html");
const es = JSON.parse(leer("static/i18n/es.json"));

/** "referencia/marcas.html#limite" → { fichero: "docs/referencia/marcas.md", ancla: "limite" } */
function fuenteDe(articulo) {
  const [pagina, ancla] = articulo.split("#");
  return { fichero: `docs/${pagina.replace(/\.html$/, ".md")}`, ancla };
}

test("cada apartado del mapa existe en docs/ y tiene su ancla", () => {
  for (const [clave, articulo] of Object.entries(ARTICULOS)) {
    const { fichero, ancla } = fuenteDe(articulo);
    assert.ok(existsSync(new URL(`../${fichero}`, import.meta.url)), `${clave}: falta ${fichero}`);
    if (ancla) assert.match(leer(fichero), new RegExp(`\\{#${ancla}\\}`), `${clave}: falta {#${ancla}} en ${fichero}`);
  }
});

test("cada data-ayuda del HTML tiene su apartado en el mapa", () => {
  const claves = [...html.matchAll(/data-ayuda="([^"]+)"/g)].map((m) => m[1]);
  assert.ok(claves.length > 10);
  for (const clave of claves) assert.ok(clave in ARTICULOS, `data-ayuda="${clave}" no está en articulosAyuda.js`);
});

test("las cuatro pantallas tienen botón de ayuda y apartado propio", () => {
  for (const pantalla of ["monitor", "marcas", "informe", "almacenamiento"]) {
    assert.match(html, new RegExp(`id="vista-${pantalla}"[^>]*data-ayuda="${pantalla}"`), pantalla);
    assert.ok(ARTICULOS[pantalla], pantalla);
  }
  assert.equal(html.match(/class="boton-ayuda"/g).length, 4);
});

test("cada pista «?» tiene su texto y el nombre de su campo", () => {
  // La pista toma su clave del data-ayuda más cercano: aquí, el de la línea anterior o la misma.
  const bloques = html.split(/(?=data-ayuda=")/).slice(1);
  let pistas = 0;
  for (const bloque of bloques) {
    const clave = bloque.match(/^data-ayuda="([^"]+)"/)[1];
    const pista = bloque.match(/class="pista" data-campo="([^"]+)"/);
    if (!pista) continue;
    pistas += 1;
    assert.ok(`pista.${clave}` in es, `falta pista.${clave} en es.json`);
    assert.ok(pista[1] in es, `falta ${pista[1]} en es.json`);
  }
  assert.equal(pistas, html.match(/class="pista"/g).length);
});

test("sin clave conocida se abre la portada de la ayuda", () => {
  assert.equal(direccionAyuda("no-existe"), "/ayuda/index.html");
  assert.equal(direccionAyuda("objetivos.limite"), "/ayuda/referencia/marcas.html#limite");
});
