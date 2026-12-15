// Renderizador JSON: los mismos datos que las hojas de cálculo, con los nombres de
// las columnas como claves. Se entiende sin la aplicación, por ejemplo en un chat de IA.

import { etiquetaDeFila } from "./aplanar.js";
import { t } from "../textos.js";

/** Redondea a los decimales de la columna: más precisión no aporta y alarga el texto. */
function valorJson({ valor }, columna) {
  if (columna.tipo !== "numero" || valor === null) return valor;
  return Number(valor.toFixed(columna.decimales));
}

function tablaJson(tabla) {
  return {
    titulo: tabla.titulo,
    filas: tabla.filas.map((fila) => ({
      ...(tabla.agrupada && fila.grupo ? { [t("exportar.grupo")]: fila.grupo } : {}),
      ...(fila.clase !== "detalle" ? { [t("exportar.fila")]: etiquetaDeFila(fila) } : {}),
      ...Object.fromEntries(fila.celdas
        .map((celda, i) => [tabla.columnas[i].encabezado, valorJson(celda, tabla.columnas[i])])
        .filter(([, valor]) => valor !== null)),
    })),
  };
}

export function crearJson(informe) {
  return `${JSON.stringify({
    informe: informe.titulo,
    alcance: informe.alcance,
    notas: informe.notas,
    generado: informe.generado,
    secciones: informe.secciones.map((seccion) => ({
      titulo: seccion.titulo,
      ...(seccion.vacia && { sinDatos: seccion.vacia }),
      ...(seccion.datos.length && { datos: Object.fromEntries(seccion.datos.map((d) => [d.etiqueta, d.texto])) }),
      ...(seccion.tablas.length && { tablas: seccion.tablas.map(tablaJson) }),
    })),
  }, null, 2)}\n`;
}
