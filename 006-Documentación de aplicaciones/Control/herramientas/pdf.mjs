// Genera la ayuda en PDF a partir de la misma fuente Markdown que la web.
//
// mkdocs build ya deja en site/print_page.html todas las páginas juntas, con portada e
// índice (plugin print-site). Este script la abre en Chrome, espera a que se dibujen los
// diagramas, abre los desplegables de las preguntas frecuentes y la imprime en PDF:
//
//   mkdocs build && node herramientas/pdf.mjs      →  site/pdf/ayuda-monitor.pdf
//
// El PDF sale etiquetado (estructura de títulos, párrafos y tablas para los lectores de
// pantalla) y con marcadores, que hacen de índice en el visor.

import { existsSync, mkdirSync, statSync, writeFileSync } from "node:fs";
import { fileURLToPath, pathToFileURL } from "node:url";

import { abrirNavegador, esperar } from "./navegador.mjs";

const SITIO = new URL("../site/", import.meta.url);
const ORIGEN = new URL("print_page.html", SITIO);
const DESTINO = new URL("pdf/ayuda-monitor.pdf", SITIO);

if (!existsSync(ORIGEN)) {
  console.error("Falta site/print_page.html. Genera antes la ayuda: mkdocs build");
  process.exit(1);
}

const navegador = await abrirNavegador({ ancho: 1200, alto: 900, puerto: 9335 });
try {
  await navegador.enviar("Emulation.setEmulatedMedia", { media: "print" });
  await navegador.ir(pathToFileURL(fileURLToPath(ORIGEN)).href, 1500);

  // Tema claro: en papel, el oscuro gasta tinta y se lee peor.
  await navegador.js(`document.body.setAttribute("data-md-color-scheme", "default")`);
  // Los diagramas (Mermaid) se dibujan después de cargar: Material cambia cada
  // <pre class="mermaid"> por un <div class="mermaid"> cuando está listo.
  for (let intento = 0; intento < 40; intento++) {
    if (await navegador.js(`document.querySelectorAll("pre.mermaid").length === 0`)) break;
    await esperar(250);
  }
  // En papel no se puede pulsar: los desplegables (preguntas frecuentes) van abiertos.
  const abiertos = await navegador.js(`(() => {
    const todos = document.querySelectorAll("details");
    todos.forEach((d) => { d.open = true; });
    return todos.length;
  })()`);
  await esperar(500);

  const { result } = await navegador.enviar("Page.printToPDF", {
    printBackground: true,
    preferCSSPageSize: true,   // A4, márgenes y pie de página: los pone docs/css/ayuda.css (@page)
    generateTaggedPDF: true,
    generateDocumentOutline: true,
  });
  if (!result?.data) throw new Error(`Chrome no ha generado el PDF: ${JSON.stringify(result)}`);
  mkdirSync(new URL(".", DESTINO), { recursive: true });
  writeFileSync(DESTINO, Buffer.from(result.data, "base64"));
  const megas = (statSync(DESTINO).size / 1e6).toFixed(1);
  console.log(`site/pdf/ayuda-monitor.pdf (${megas} MB, ${abiertos} desplegables abiertos)`);
} finally {
  await navegador.cerrar();
}
