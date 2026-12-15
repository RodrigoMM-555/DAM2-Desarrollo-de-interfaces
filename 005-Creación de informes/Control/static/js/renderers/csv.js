// Renderizador CSV: todas las tablas del informe en un único fichero, una detrás
// de otra, con su título encima y una línea en blanco entre ellas.
//   - Separador «;» y números con el decimal del idioma (coma en español y valenciano):
//     es lo que espera Excel configurado en esos idiomas.
//   - UTF-8 con BOM: sin él, Excel no reconoce las tildes.
//   - Fin de línea CRLF, como pide la norma del CSV (RFC 4180).

import { etiquetaDeFila } from "./aplanar.js";
import { t } from "../textos.js";

const SEPARADOR = ";";
const BOM = "﻿";
// Una celda que empieza así, Excel la ejecuta como fórmula. Un nombre de carpeta
// como «=HIPERVINCULO(…)» podría colar una; con un apóstrofo delante, es texto.
const EMPIEZA_COMO_FORMULA = /^[=+\-@\t\r]/;

/** Escribe una celda: entre comillas si lleva separador, comillas o saltos de línea. */
export function celdaCsv(texto) {
  let valor = String(texto ?? "");
  if (EMPIEZA_COMO_FORMULA.test(valor)) valor = `'${valor}`;
  return /[;"\r\n]/.test(valor) ? `"${valor.replaceAll('"', '""')}"` : valor;
}

export function crearCsv(informe, idioma) {
  const numeros = new Map();
  const escribirNumero = (valor, decimales) => {
    if (!numeros.has(decimales)) {
      numeros.set(decimales, new Intl.NumberFormat(idioma, {
        useGrouping: false, minimumFractionDigits: decimales, maximumFractionDigits: decimales,
      }));
    }
    return numeros.get(decimales).format(valor);
  };
  const valorDe = ({ valor }, columna) => {
    if (valor === null) return "";
    if (columna.tipo === "numero") return escribirNumero(valor, columna.decimales);
    if (columna.tipo === "duracion") return escribirNumero(valor, 0);
    if (columna.tipo === "fecha") return valor.replace("T", " ");
    return valor;
  };

  const lineas = [[informe.titulo], [informe.alcance], ...informe.notas.map((n) => [n]), [informe.generado]];
  for (const seccion of informe.secciones) {
    lineas.push([], [seccion.titulo]);
    for (const { etiqueta, texto } of seccion.datos) lineas.push([etiqueta, texto]);
    if (seccion.vacia) lineas.push([seccion.vacia]);
    for (const tabla of seccion.tablas) {
      if (tabla.titulo !== seccion.titulo) lineas.push([], [tabla.titulo]);
      lineas.push([
        ...(tabla.agrupada ? [t("exportar.grupo")] : []),
        ...(tabla.conTotales ? [t("exportar.fila")] : []),
        ...tabla.columnas.map((c) => c.encabezado),
      ]);
      for (const fila of tabla.filas) {
        lineas.push([
          ...(tabla.agrupada ? [fila.grupo ?? ""] : []),
          ...(tabla.conTotales ? [etiquetaDeFila(fila)] : []),
          ...fila.celdas.map((celda, i) => valorDe(celda, tabla.columnas[i])),
        ]);
      }
    }
  }
  return BOM + lineas.map((celdas) => celdas.map(celdaCsv).join(SEPARADOR)).join("\r\n") + "\r\n";
}
