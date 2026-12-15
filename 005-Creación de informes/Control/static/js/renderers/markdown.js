// Renderizador Markdown: texto sencillo, pensado para pegarlo en un chat de IA o en
// una nota. Una tabla por cada tabla del informe; los gráficos no se incluyen.

import { etiquetaDeFila } from "./aplanar.js";
import { t } from "../textos.js";

/** Una barra vertical dentro de una celda rompería la tabla. */
const celda = (texto) => String(texto ?? "").replaceAll("|", "\\|").replace(/\s*\n\s*/g, " ");
const filaMd = (celdas) => `| ${celdas.map(celda).join(" | ")} |`;

function tablaMd(tabla) {
  const columnas = [
    ...(tabla.agrupada || tabla.conTotales ? [{ titulo: t("exportar.grupo"), tipo: "texto" }] : []),
    ...tabla.columnas,
  ];
  const lineas = [filaMd(columnas.map((c) => c.titulo)), filaMd(columnas.map((c) => (c.tipo === "texto" ? "---" : "---:")))];
  let grupo;
  for (const fila of tabla.filas) {
    // El nombre del grupo solo en su primera línea: repetido, alarga mucho el texto.
    let primera = "";
    if (fila.clase !== "detalle") primera = `**${etiquetaDeFila(fila)}**`;
    else if (fila.grupo !== grupo) primera = fila.grupo ?? "";
    grupo = fila.grupo;
    const valores = fila.celdas.map((c) => (fila.clase === "detalle" || !c.texto ? c.texto : `**${c.texto}**`));
    lineas.push(filaMd(columnas.length > tabla.columnas.length ? [primera, ...valores] : valores));
  }
  return lineas.join("\n");
}

export function crearMarkdown(informe) {
  const partes = [`# ${informe.titulo}`, informe.alcance, ...informe.notas.map((n) => `> ${n}`)];
  for (const seccion of informe.secciones) {
    partes.push(`${seccion.subinforme ? "###" : "##"} ${seccion.titulo}`);
    if (seccion.vacia) partes.push(`_${seccion.vacia}_`);
    if (seccion.datos.length) partes.push(seccion.datos.map((d) => `- **${d.etiqueta}:** ${d.texto}`).join("\n"));
    for (const tabla of seccion.tablas) {
      if (tabla.titulo !== seccion.titulo) partes.push(`**${tabla.titulo}**`);
      partes.push(tablaMd(tabla));
    }
  }
  partes.push(`_${informe.generado}_`);
  return `${partes.join("\n\n")}\n`;
}
