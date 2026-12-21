// Pruebas del recorrido guiado: si un paso señala algo que ya no está en el HTML, o le
// falta el texto en algún idioma, el recorrido se rompería sin que nadie lo viera.

import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

import { PASOS } from "../static/js/recorrido.js";

const leer = (ruta) => readFileSync(new URL(`../${ruta}`, import.meta.url), "utf8");
const html = leer("static/index.html");
const idiomas = Object.fromEntries(["es", "en", "va"].map((i) => [i, JSON.parse(leer(`static/i18n/${i}.json`))]));

test("cada paso señala un elemento que está en su pantalla", () => {
  for (const { pantalla, objetivo } of PASOS) {
    const id = objetivo.match(/^#([\w-]+)/)?.[1];
    const ayuda = objetivo.match(/\[data-ayuda="([^"]+)"\]/)?.[1];
    assert.ok(id || ayuda, `${objetivo}: solo se admiten id o data-ayuda`);
    const marca = id ? `id="${id}"` : `data-ayuda="${ayuda}"`;
    assert.ok(html.includes(marca), `${objetivo} no está en index.html`);
    // Está dentro de la vista de su pantalla (o en la cabecera, que se ve en todas).
    const inicio = html.indexOf(`id="vista-${pantalla}"`);
    const fin = html.indexOf('id="vista-', inicio + 1);
    const posicion = html.indexOf(marca);
    const enCabecera = posicion < html.indexOf('id="principal"');
    const enSuVista = posicion >= inicio && (fin === -1 || posicion < fin);
    assert.ok(enCabecera || enSuVista, `${objetivo} no está en la pantalla ${pantalla}`);
  }
});

test("cada paso y cada botón tienen texto en los tres idiomas", () => {
  const claves = ["empezar", "continuar", "cuenta", "anterior", "siguiente", "terminar", "pausar"]
    .map((c) => `recorrido.${c}`)
    .concat(PASOS.flatMap(({ clave }) => [`recorrido.${clave}.titulo`, `recorrido.${clave}.texto`]));
  for (const [idioma, textos] of Object.entries(idiomas)) {
    for (const clave of claves) assert.ok(textos[clave]?.trim(), `falta ${clave} en ${idioma}.json`);
  }
});

test("el recorrido pasa por las cuatro pantallas y en orden", () => {
  const orden = [...new Set(PASOS.map((p) => p.pantalla))];
  assert.deepEqual(orden, ["monitor", "marcas", "informe", "almacenamiento"]);
});
