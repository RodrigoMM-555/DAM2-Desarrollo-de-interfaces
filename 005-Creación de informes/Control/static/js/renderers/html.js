// Renderizador HTML: una página autocontenida (estilos y gráficos dentro del propio
// fichero) que se puede abrir sin la aplicación y está preparada para imprimirse.

import { etiquetaDeFila } from "./aplanar.js";

/** Todo el texto pasa por aquí: un nombre de carpeta con «<script>» se ve, no se ejecuta. */
export const escapar = (texto) =>
  String(texto ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

function estilos(colores) {
  return `
  :root { color-scheme: light; }
  body { margin: 2rem auto; max-width: 75rem; padding: 0 1.5rem; font: 15px/1.45 Ubuntu, "Segoe UI", system-ui, sans-serif; color: ${colores.texto}; }
  h1, h2, h3, caption { color: ${colores.oscuro}; }
  h1 { margin-bottom: .25rem; }
  .alcance { font-size: 1.1rem; margin-top: 0; }
  .nota { color: ${colores.secundario}; font-weight: 700; margin: .25rem 0; }
  .nota.suave { color: ${colores.suave}; font-weight: 400; font-size: .875rem; }
  section { margin-top: 2.5rem; }
  dl { display: flex; flex-wrap: wrap; gap: .25rem 2rem; }
  dl > div { display: flex; gap: .4rem; }
  dt { font-weight: 700; } dt::after { content: ":"; } dd { margin: 0; }
  /* Dos columnas: un gráfico solo no se estira a todo el ancho. */
  .graficos { display: grid; grid-template-columns: repeat(auto-fill, minmax(min(100%, 30rem), 1fr)); gap: 1.5rem; }
  figure { margin: 0; } figcaption { font-weight: 700; margin-bottom: .5rem; }
  img { width: 100%; height: auto; }
  table { width: 100%; border-collapse: collapse; margin: 1rem 0; font-size: .875rem; font-variant-numeric: tabular-nums; }
  caption { text-align: left; font-weight: 700; padding-bottom: .4rem; }
  th, td { padding: .3rem .5rem; border-bottom: 1px solid ${colores.linea}; text-align: left; }
  thead th { background: ${colores.oscuro}; color: ${colores.blanco}; }
  .num { text-align: right; white-space: nowrap; }
  .grupo th { background: ${colores.claro}; color: ${colores.oscuro}; }
  .subtotal { font-weight: 700; color: ${colores.secundario}; }
  .total { font-weight: 700; background: ${colores.secundario}; color: ${colores.blanco}; }
  footer { margin-top: 3rem; color: ${colores.suave}; font-size: .875rem; }
  @page { size: A4 landscape; margin: 14mm; @bottom-right { content: counter(page) " / " counter(pages); font-size: 9pt; } }
  @media print {
    body { margin: 0; max-width: none; padding: 0; font-size: 10pt; }
    section { break-before: page; } section:first-of-type { break-before: auto; }
    h2, h3, caption { break-after: avoid; }
    thead { display: table-header-group; } /* las columnas se repiten en cada página */
    tr, figure, dl > div { break-inside: avoid; }
    /* Una tabla corta no se parte: así su cabecera nunca se queda sola al pie de una página. */
    table.corta { break-inside: avoid; }
    * { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
  }`;
}

const FILAS_TABLA_CORTA = 12;
const alineado = (columna) => (columna.tipo === "texto" ? "" : ' class="num"');

function filaHtml(fila, columnas) {
  if (fila.clase === "detalle") {
    return `<tr>${fila.celdas.map((c, i) => `<td${alineado(columnas[i])}>${escapar(c.texto)}</td>`).join("")}</tr>`;
  }
  // Subtotal y total: el rótulo ocupa las primeras columnas, que no se agregan.
  const vacias = Math.max(1, fila.celdas.findIndex((c) => c.texto !== ""));
  const ancho = fila.celdas.every((c) => c.texto === "") ? fila.celdas.length : vacias;
  const resto = fila.celdas.slice(ancho).map((c, i) => `<td${alineado(columnas[ancho + i])}>${escapar(c.texto)}</td>`);
  return `<tr class="${fila.clase}"><td colspan="${ancho}">${escapar(etiquetaDeFila(fila))}</td>${resto.join("")}</tr>`;
}

function tablaHtml(tabla, seccion) {
  const filas = [];
  let grupo;
  for (const fila of tabla.filas) {
    if (tabla.agrupada && fila.grupo && fila.grupo !== grupo) {
      grupo = fila.grupo;
      filas.push(`<tr class="grupo"><th colspan="${tabla.columnas.length}" scope="colgroup">${escapar(grupo)}</th></tr>`);
    }
    filas.push(filaHtml(fila, tabla.columnas));
  }
  const titulo = tabla.titulo !== seccion.titulo ? `<caption>${escapar(tabla.titulo)}</caption>` : "";
  const corta = tabla.filas.length <= FILAS_TABLA_CORTA ? ' class="corta"' : "";
  return `<table${corta}>${titulo}<thead><tr>${tabla.columnas.map((c) => `<th scope="col"${alineado(c)}>${escapar(c.titulo)}</th>`).join("")}</tr></thead><tbody>${filas.join("\n")}</tbody></table>`;
}

function seccionHtml(seccion) {
  const Etiqueta = seccion.subinforme ? "h3" : "h2";
  const partes = [`<${Etiqueta}>${escapar(seccion.titulo)}</${Etiqueta}>`];
  if (seccion.vacia) partes.push(`<p>${escapar(seccion.vacia)}</p>`);
  if (seccion.datos.length) {
    partes.push(`<dl>${seccion.datos.map((d) => `<div><dt>${escapar(d.etiqueta)}</dt> <dd>${escapar(d.texto)}</dd></div>`).join("")}</dl>`);
  }
  const conImagen = seccion.graficos.filter((g) => g.imagen);
  if (conImagen.length) {
    partes.push(`<div class="graficos">${conImagen.map((g) =>
      `<figure><figcaption>${escapar(g.titulo)}</figcaption><img src="${g.imagen}" alt="${escapar(g.titulo)}"></figure>`).join("")}</div>`);
  }
  partes.push(...seccion.tablas.map((tabla) => tablaHtml(tabla, seccion)));
  return `<section>${partes.join("\n")}</section>`;
}

export function crearHtml(informe, { colores }) {
  const [destacadas, suaves] = [informe.notas.slice(0, informe.notasDestacadas), informe.notas.slice(informe.notasDestacadas)];
  return `<!DOCTYPE html>
<html lang="${escapar(informe.idioma)}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escapar(informe.titulo)}</title>
<style>${estilos(colores)}</style>
</head>
<body>
<header>
<h1>${escapar(informe.titulo)}</h1>
<p class="alcance">${escapar(informe.alcance)}</p>
${destacadas.map((n) => `<p class="nota">${escapar(n)}</p>`).join("\n")}
${suaves.map((n) => `<p class="nota suave">${escapar(n)}</p>`).join("\n")}
</header>
<main>
${informe.secciones.map(seccionHtml).join("\n")}
</main>
<footer>${escapar(informe.generado)}</footer>
</body>
</html>
`;
}
