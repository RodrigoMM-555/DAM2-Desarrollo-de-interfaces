// Regenera las capturas del manual (docs/img/*.png) a partir de la aplicación real.
//
// Si cambia la interfaz, las capturas se rehacen con una orden en vez de a mano, y
// así el manual enseña siempre la versión actual. Hace falta:
//   - la aplicación en marcha con datos simulados:  python -m monitor --demo
//   - Chrome o Chromium (lo maneja navegador.mjs, sin librerías).
//
//   node herramientas/capturas.mjs             todas
//   node herramientas/capturas.mjs tutorial    solo las del tutorial (tarda un par de minutos)
//   CHROME=/ruta/a/chrome APP=http://127.0.0.1:8765 node herramientas/capturas.mjs
//
// Arranca la demo justo antes: cada arranque rehace sus datos, y las escenas cuentan
// con encontrarla recién creada.

import { mkdirSync, writeFileSync } from "node:fs";

import { abrirNavegador, esperar } from "./navegador.mjs";

const APP = process.env.APP ?? "http://127.0.0.1:8765";
const DESTINO = new URL("../docs/img/", import.meta.url);
const ANCHO = 1366;   // portátil habitual: todo cabe en la cabecera
const ALTO = 768;

/** Añade al navegador la orden de capturar la pantalla, o solo un elemento con un margen. */
function conCapturas(navegador) {
  navegador.capturar = async (nombre, selector = null, margen = 12) => {
    let clip;
    // Siempre desde arriba: la cabecera de la aplicación es fija y, con la página
    // desplazada, taparía lo de debajo. Lo que no cabe en la ventana se captura igual.
    await navegador.js("scrollTo(0, 0)");
    if (selector) {
      const caja = await navegador.js(`(() => {
        const e = document.querySelector(${JSON.stringify(selector)});
        const r = e.getBoundingClientRect();
        return { x: r.x + scrollX, y: r.y + scrollY, width: r.width, height: r.height };
      })()`);
      clip = {
        x: Math.max(0, caja.x - margen), y: Math.max(0, caja.y - margen),
        width: caja.width + 2 * margen, height: caja.height + 2 * margen, scale: 1,
      };
    }
    const { result } = await navegador.enviar("Page.captureScreenshot", { format: "png", ...(clip && { clip, captureBeyondViewport: true }) });
    writeFileSync(new URL(`${nombre}.png`, DESTINO), Buffer.from(result.data, "base64"));
    console.log(`  docs/img/${nombre}.png`);
  };
  return navegador;
}

// ---------- Escenas: una por captura del manual ----------

const pulsar = (selector) => `document.querySelector(${JSON.stringify(selector)}).click()`;

async function preparar(n) {
  // Siempre en español y con el tema por defecto (oscuro), para que salgan iguales.
  await n.ir(`${APP}/`, 1000);
  await n.js(`localStorage.setItem("monitor.idioma", "es"); localStorage.setItem("monitor.tema", "oscuro")`);
}

async function escenas(n) {
  await n.ir(`${APP}/#/monitor`, 6000);
  await n.capturar("monitor-en-vivo");
  await n.capturar("cabecera", ".cabecera", 0);

  await n.js(pulsar("#monitor [value=historico]"));
  await n.js(pulsar('#monitor [data-horas="24"]'));
  await esperar(3000);
  await n.capturar("monitor-historico");

  await n.js(pulsar("#monitor [value=vivo]"));
  await esperar(3000);
  await n.js(pulsar("#filas-procesos button.enlace"));
  await esperar(5000);
  await n.capturar("monitor-proceso");

  await n.ir(`${APP}/#/marcas`, 2500);
  await n.js(`document.getElementById("nombre-marca").value = "Preparar la presentación"`);
  await n.js(`document.getElementById("abrir-marca").requestSubmit()`);
  await esperar(1500);
  await n.capturar("marcas-en-curso");

  await n.js(`(() => { const f = document.getElementById("nuevo-objetivo");
    f.metrica.value = "temp_cpu"; f.metrica.dispatchEvent(new Event("change")); f.limite.value = "75"; })()`);
  await n.capturar("objetivo-nuevo", "#nuevo-objetivo");
  await n.js(`(() => { const f = document.getElementById("nuevo-objetivo"); f.limite.value = "500"; f.requestSubmit(); })()`);
  await esperar(1000);
  await n.capturar("campo-con-error", "#nuevo-objetivo");
  await n.js(`(() => { const f = document.getElementById("nuevo-objetivo"); f.limite.value = "75"; f.requestSubmit(); })()`);
  await esperar(1000);
  await n.js(pulsar("#cerrar-marca"));
  await esperar(1000);

  await n.ir(`${APP}/#/informe`, 2500);
  await n.js(`document.getElementById("filtros").requestSubmit()`);
  await esperar(7000);
  await n.capturar("informe-vista-previa");
  await n.capturar("informe-botones", "#informe .barra", 8);

  await n.js(`document.querySelector("[data-ayuda='informe.tramo'] .pista").focus()`);
  await esperar(300);
  await n.capturar("pista", "[data-ayuda='informe.tramo']", 70);
  await n.js(`document.querySelector("[name=tramo]").focus()`);
  await n.tecla("F1", "F1", 112);
  await esperar(2500);
  await n.capturar("ayuda-panel");
  await n.tecla("Escape", "Escape", 27);

  await n.ir(`${APP}/#/almacenamiento`, 3500);
  await n.capturar("almacenamiento");
}

// El tutorial «Mide una tarea y entrega su informe», paso a paso.
async function tutorial(n) {
  await n.ir(`${APP}/#/marcas`, 2500);
  await n.js(`(() => { const f = document.getElementById("nuevo-objetivo");
    f.metrica.value = "cpu"; f.metrica.dispatchEvent(new Event("change")); f.limite.value = "15"; })()`);
  await n.capturar("tutorial-objetivo", "#nuevo-objetivo");
  await n.js(`document.getElementById("nuevo-objetivo").requestSubmit()`);
  await esperar(1000);

  await n.js(`document.getElementById("nombre-marca").value = "Compilar el proyecto"`);
  await n.capturar("tutorial-marca-nombre", "#abrir-marca");
  await n.js(`document.getElementById("abrir-marca").requestSubmit()`);
  await esperar(1500);
  await n.capturar("tutorial-marca-en-curso");

  console.log("  (un minuto de «trabajo»…)");
  await esperar(60_000);
  await n.js(pulsar("#cerrar-marca"));
  await esperar(2500);
  await n.capturar("tutorial-marca-terminada", "#vista-marcas .panel", 0);

  await n.js(pulsar("#filas-marcas tr:first-child button"));
  await esperar(7000);
  await n.capturar("tutorial-informe");

  await n.js(`(() => { const c = document.querySelector("[name=anonimo]"); c.checked = true; c.dispatchEvent(new Event("change")); })()`);
  await esperar(7000);
  await n.capturar("tutorial-anonimizado");
  await n.js(`document.getElementById("formato-exportar").value = "pdf"`);
  await n.capturar("tutorial-exportar", "#informe .barra", 8);
}

const queHacer = process.argv[2] ?? "todas";
mkdirSync(DESTINO, { recursive: true });
const navegador = conCapturas(await abrirNavegador({ ancho: ANCHO, alto: ALTO }));
try {
  console.log(`Capturas de ${APP}:`);
  await preparar(navegador);
  if (queHacer !== "tutorial") await escenas(navegador);
  if (queHacer !== "manual") await tutorial(navegador);
} finally {
  await navegador.cerrar();
}
