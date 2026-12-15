// Renderizador Excel con ExcelJS: una hoja por sección y otra al principio con los
// datos del informe. Filas y columnas limpias, sin celdas combinadas, para poder
// filtrar, ordenar y calcular. Los números son números y las fechas, fechas.

import { etiquetaDeFila } from "./aplanar.js";
import { t } from "../textos.js";

const LARGO_NOMBRE_HOJA = 31;           // límite de Excel
const PROHIBIDOS_EN_HOJA = /[[\]:*?/\\]/g; // caracteres que Excel no admite en el nombre
const ANCHO_MAXIMO = 60;
const SEGUNDOS_POR_DIA = 86400;

const color = (hex) => ({ argb: `FF${hex.replace("#", "").toUpperCase()}` });

/** Nombre de hoja válido y que no se repita. */
function nombreDeHoja(titulo, usados) {
  const base = titulo.replace(PROHIBIDOS_EN_HOJA, " ").replace(/\s+/g, " ").trim().slice(0, LARGO_NOMBRE_HOJA) || "Hoja";
  let nombre = base;
  for (let n = 2; usados.has(nombre.toLowerCase()); n++) {
    const sufijo = ` (${n})`;
    nombre = base.slice(0, LARGO_NOMBRE_HOJA - sufijo.length) + sufijo;
  }
  usados.add(nombre.toLowerCase());
  return nombre;
}

/** «2026-12-14T16:50:05» (hora local) → fecha de Excel, que no tiene zona horaria. */
function fechaExcel(iso) {
  const [dia, hora] = iso.split("T");
  const [a, m, d] = dia.split("-").map(Number);
  const [h, min, s = 0] = hora.split(":").map(Number);
  return new Date(Date.UTC(a, m - 1, d, h, min, s));
}

/** Valor y formato de número de una celda. */
function celdaExcel({ valor }, columna) {
  if (valor === null) return { valor: null };
  if (columna.tipo === "numero") {
    return { valor, formato: columna.decimales ? `0.${"0".repeat(columna.decimales)}` : "0" };
  }
  if (columna.tipo === "fecha") return { valor: fechaExcel(valor), formato: "dd/mm/yyyy hh:mm:ss" };
  if (columna.tipo === "duracion") return { valor: valor / SEGUNDOS_POR_DIA, formato: "[h]:mm:ss" };
  return { valor };
}

function escribirTabla(hoja, tabla, estilos) {
  const encabezado = [
    ...(tabla.agrupada ? [{ encabezado: t("exportar.grupo"), tipo: "texto" }] : []),
    ...(tabla.conTotales ? [{ encabezado: t("exportar.fila"), tipo: "texto" }] : []),
    ...tabla.columnas,
  ];
  // Una duración va con formato de tiempo (h:mm:ss), no en segundos: su título no lleva «(s)».
  const filaEncabezado = hoja.addRow(encabezado.map((c) => (c.tipo === "duracion" ? c.titulo : c.encabezado)));
  filaEncabezado.eachCell((celda) => Object.assign(celda, estilos.encabezado));
  const desplazamiento = encabezado.length - tabla.columnas.length;

  for (const fila of tabla.filas) {
    const fijas = [
      ...(tabla.agrupada ? [fila.grupo ?? ""] : []),
      ...(tabla.conTotales ? [etiquetaDeFila(fila)] : []),
    ];
    const celdas = fila.celdas.map((celda, i) => celdaExcel(celda, tabla.columnas[i]));
    const filaHoja = hoja.addRow([...fijas, ...celdas.map((c) => c.valor)]);
    celdas.forEach(({ formato }, i) => {
      if (formato) filaHoja.getCell(desplazamiento + i + 1).numFmt = formato;
    });
    if (fila.clase !== "detalle") filaHoja.eachCell({ includeEmpty: true }, (celda) => Object.assign(celda, estilos[fila.clase]));
  }
  return { primera: filaEncabezado.number, ultima: hoja.lastRow.number, columnas: encabezado.length };
}

/** Ancho de cada columna según su texto más largo. */
function ajustarAnchos(hoja) {
  hoja.columns.forEach((columna) => {
    let ancho = 8;
    columna.eachCell({ includeEmpty: false }, (celda) => {
      const texto = celda.value instanceof Date ? "00/00/0000 00:00:00" : String(celda.value ?? "");
      ancho = Math.max(ancho, Math.min(ANCHO_MAXIMO, texto.length + 2));
    });
    columna.width = ancho;
  });
}

export async function crearExcel(informe, { colores }) {
  const libro = new ExcelJS.Workbook();
  libro.creator = t("app.titulo");
  libro.title = informe.titulo;
  const estilos = {
    titulo: { font: { bold: true, size: 14, color: color(colores.oscuro) } },
    encabezado: { font: { bold: true, color: color(colores.blanco) }, fill: { type: "pattern", pattern: "solid", fgColor: color(colores.oscuro) } },
    subtotal: { font: { bold: true, color: color(colores.secundario) } },
    total: { font: { bold: true, color: color(colores.blanco) }, fill: { type: "pattern", pattern: "solid", fgColor: color(colores.secundario) } },
  };
  const usados = new Set();

  // Hoja de presentación: lo que en el PDF es la banda title.
  const portada = libro.addWorksheet(nombreDeHoja(t("exportar.hojaInforme"), usados));
  Object.assign(portada.addRow([informe.titulo]).getCell(1), estilos.titulo);
  for (const texto of [informe.alcance, ...informe.notas, informe.generado]) portada.addRow([texto]);
  portada.getColumn(1).width = ANCHO_MAXIMO;

  for (const seccion of informe.secciones) {
    const hoja = libro.addWorksheet(nombreDeHoja(seccion.titulo, usados));
    Object.assign(hoja.addRow([seccion.titulo]).getCell(1), estilos.titulo);
    for (const { etiqueta, texto } of seccion.datos) hoja.addRow([etiqueta, texto]);
    if (seccion.vacia) hoja.addRow([seccion.vacia]);

    let principal = null; // la tabla más larga lleva el filtro automático
    for (const tabla of seccion.tablas) {
      hoja.addRow([]);
      if (tabla.titulo !== seccion.titulo) hoja.addRow([tabla.titulo]).font = { bold: true };
      const rango = escribirTabla(hoja, tabla, estilos);
      if (!principal || rango.ultima - rango.primera > principal.ultima - principal.primera) principal = rango;
    }
    if (principal) {
      hoja.autoFilter = { from: { row: principal.primera, column: 1 }, to: { row: principal.ultima, column: principal.columnas } };
      if (seccion.tablas.length === 1) hoja.views = [{ state: "frozen", ySplit: principal.primera }];
    }
    ajustarAnchos(hoja);
  }
  const contenido = await libro.xlsx.writeBuffer();
  return new Blob([contenido], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });
}
