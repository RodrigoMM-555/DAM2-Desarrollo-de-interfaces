// Utilidades que comparten las pantallas.

import { crearFormato } from "./formato.js";
import { t } from "./textos.js";

export const $ = (id) => document.getElementById(id);

/** Estado que comparten las pantallas. */
export const comun = {
  estado: null,            // última respuesta de /api/estado
  formato: crearFormato(), // números y fechas
  escaneos: [],            // escaneos guardados, del más nuevo al más antiguo
};

/** Crea un elemento: crear("td", { className: "num" }, "12"). El texto nunca se
 *  interpreta como HTML, así que un nombre de carpeta raro no puede colar código. */
export function crear(etiqueta, propiedades = {}, ...hijos) {
  const elemento = Object.assign(document.createElement(etiqueta), propiedades);
  elemento.append(...hijos);
  return elemento;
}

export function rellenarSelect(select, opciones) {
  const anterior = select.value;
  select.replaceChildren(...opciones.map(([value, texto]) => crear("option", { value }, texto)));
  if (opciones.some(([value]) => value === anterior)) select.value = anterior;
}

/** Opciones de un <select> de escaneos: [["3", "14/12/2026 · /home · 90 GB"], …] */
export const opcionesEscaneo = (escaneos) =>
  escaneos.map((e) => [
    String(e.id),
    t("opcion.escaneo", {
      fecha: comun.formato.fechaHora(e.fin), raiz: e.raiz, bytes: comun.formato.tamano(e.bytes),
    }),
  ]);

/** Escaneos más antiguos de la misma carpeta: los únicos con los que tiene sentido comparar. */
export function comparables(id) {
  const posicion = comun.escaneos.findIndex((e) => String(e.id) === String(id));
  if (posicion < 0) return [];
  return comun.escaneos.slice(posicion + 1).filter((e) => e.raiz === comun.escaneos[posicion].raiz);
}

/** Los colores salen de css/marca.css para no repetirlos aquí. */
export function leerColores() {
  const estilo = getComputedStyle(document.documentElement);
  const color = (nombre) => estilo.getPropertyValue(`--${nombre}`).trim();
  return {
    oscuro: color("petroleo-900"),
    principal: color("petroleo-700"),
    secundario: color("vino-700"),
    claro: color("menta-100"),
    texto: color("tinta"),
    suave: color("suave"),
    linea: color("linea"),
    blanco: color("blanco"),
    sectores: color("sectores").split(",").map((c) => c.trim()),
  };
}
