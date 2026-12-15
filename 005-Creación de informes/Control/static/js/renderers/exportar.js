// Los formatos de exportación. Todos parten del mismo modelo: el PDF lo pinta
// directamente y los demás pasan antes por aplanar.js.

import { aplanar } from "./aplanar.js";
import { crearCsv } from "./csv.js";
import { crearExcel } from "./excel.js";
import { crearHtml } from "./html.js";
import { crearJson } from "./json.js";
import { crearMarkdown } from "./markdown.js";
import { crearPdf } from "./pdf.js";

const texto = (tipo) => (contenido) => new Blob([contenido], { type: `${tipo};charset=utf-8` });

/** ExcelJS pesa casi 1 MB: se carga la primera vez que se exporta a Excel, no al abrir la página. */
let excelCargado = null;
function cargarExcelJs() {
  excelCargado ??= new Promise((resolver, rechazar) => {
    const script = Object.assign(document.createElement("script"), { src: "vendor/exceljs.min.js" });
    script.onload = resolver;
    script.onerror = () => { excelCargado = null; rechazar(new Error("exceljs")); };
    document.head.append(script);
  });
  return excelCargado;
}

// Formato → extensión y función que devuelve el fichero (un Blob).
export const FORMATOS = {
  pdf: { extension: "pdf", crear: (modelo, opciones) => crearPdf(modelo, opciones).getBlob() },
  xlsx: {
    extension: "xlsx",
    crear: async (modelo, opciones) => {
      await cargarExcelJs();
      return crearExcel(aplanar(modelo, opciones), opciones);
    },
  },
  csv: { extension: "csv", crear: async (modelo, opciones) => texto("text/csv")(crearCsv(aplanar(modelo, opciones), opciones.idioma)) },
  html: { extension: "html", crear: async (modelo, opciones) => texto("text/html")(crearHtml(aplanar(modelo, opciones), opciones)) },
  json: { extension: "json", crear: async (modelo, opciones) => texto("application/json")(crearJson(aplanar(modelo, opciones))) },
  md: { extension: "md", crear: async (modelo, opciones) => texto("text/markdown")(crearMarkdown(aplanar(modelo, opciones))) },
};
