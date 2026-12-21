// Comprueba la accesibilidad (WCAG 2.2 A y AA) con axe-core en Chrome:
//   - todas las páginas de la ayuda generada (site/), con el tema claro y el oscuro;
//   - si se da APP, también las cuatro pantallas de la aplicación, en los dos temas.
//
//   npm install --no-save axe-core@4.14.1        (una vez; o AXE=/ruta/axe.min.js)
//   node herramientas/accesibilidad.mjs
//   APP=http://127.0.0.1:8765 node herramientas/accesibilidad.mjs
//
// Termina con código 1 si encuentra algún fallo: así sirve en la integración continua.
// axe detecta automáticamente en torno a la mitad de los problemas de accesibilidad;
// lo demás (orden de lectura, textos alternativos que digan algo, uso con teclado) se
// revisa a mano: ver docs/accesibilidad.md.

import { existsSync, readFileSync, readdirSync } from "node:fs";
import { createRequire } from "node:module";
import { join, relative } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

import { abrirNavegador, esperar } from "./navegador.mjs";

const SITIO = fileURLToPath(new URL("../site/", import.meta.url));
const APP = process.env.APP;
const NORMAS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"];
// Páginas que no son de la ayuda: la de impresión repite todas las demás, y el explorador
// de la API es Swagger UI, de otro proyecto (sus límites, en docs/accesibilidad.md).
const FUERA = new Set(["print_page.html", "404.html", "api/explorador.html"]);

function rutaDeAxe() {
  if (process.env.AXE) return process.env.AXE;
  try {
    return createRequire(import.meta.url).resolve("axe-core/axe.min.js");
  } catch {
    console.error("Falta axe-core: npm install --no-save axe-core@4.14.1 (o AXE=/ruta/axe.min.js)");
    process.exit(2);
  }
}

function paginasDeLaAyuda(carpeta = SITIO) {
  return readdirSync(carpeta, { withFileTypes: true }).flatMap((entrada) => {
    const ruta = join(carpeta, entrada.name);
    if (entrada.isDirectory()) return entrada.name === "assets" ? [] : paginasDeLaAyuda(ruta);
    const relativa = relative(SITIO, ruta);
    return entrada.name.endsWith(".html") && !FUERA.has(relativa) ? [relativa] : [];
  });
}

const AXE = readFileSync(rutaDeAxe(), "utf8");
if (!existsSync(join(SITIO, "index.html"))) {
  console.error("Falta site/. Genera antes la ayuda: mkdocs build");
  process.exit(2);
}

const navegador = await abrirNavegador({ ancho: 1366, alto: 900, puerto: 9336 });
// La aplicación no deja ejecutar scripts que no sean suyos (CSP): para la prueba, sí.
await navegador.enviar("Page.setBypassCSP", { enabled: true });
let fallos = 0;
let revisadas = 0;

async function revisar(nombre) {
  await navegador.js(`${AXE};1`);
  const infracciones = await navegador.js(`axe.run(document, { runOnly: ${JSON.stringify(NORMAS)} })
    .then((r) => r.violations.map((v) => ({ id: v.id, ayuda: v.help, nodos: v.nodes.map((n) => n.target.join(" ")) })))`);
  revisadas += 1;
  if (!infracciones.length) return;
  fallos += infracciones.length;
  console.log(`✗ ${nombre}`);
  for (const { id, ayuda, nodos } of infracciones) console.log(`    ${id}: ${ayuda}\n      ${nodos.slice(0, 3).join("\n      ")}`);
}

try {
  const paginas = paginasDeLaAyuda();
  for (const pagina of paginas) {
    await navegador.ir(pathToFileURL(join(SITIO, pagina)).href, 900);
    for (const esquema of ["default", "slate"]) {
      await navegador.js(`document.body.setAttribute("data-md-color-scheme", "${esquema}")`);
      await esperar(400);  // el cambio de colores tiene una transición corta
      await revisar(`ayuda/${pagina} (${esquema === "slate" ? "oscuro" : "claro"})`);
    }
  }
  if (APP) {
    for (const tema of ["oscuro", "claro"]) {
      await navegador.ir(`${APP}/`, 1000);
      await navegador.js(`localStorage.setItem("monitor.tema", "${tema}"); localStorage.setItem("monitor.idioma", "es")`);
      for (const pantalla of ["monitor", "marcas", "informe", "almacenamiento"]) {
        await navegador.ir(`${APP}/#/${pantalla}`, 2500);
        await revisar(`aplicación: ${pantalla} (${tema})`);
      }
    }
  }
} finally {
  await navegador.cerrar();
}

console.log(fallos
  ? `\n${fallos} fallos en ${revisadas} comprobaciones.`
  : `\nSin fallos WCAG 2.2 A/AA en ${revisadas} comprobaciones.`);
process.exit(fallos ? 1 : 0);
