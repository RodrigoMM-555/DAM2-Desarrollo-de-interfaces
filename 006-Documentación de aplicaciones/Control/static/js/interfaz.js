// Utilidades que comparten las pantallas.

import { aCampoFecha, crearFormato } from "./formato.js";
import { t } from "./textos.js";

export const $ = (id) => document.getElementById(id);

/** Estado que comparten las pantallas. */
export const comun = {
  idioma: "es",            // clave de IDIOMAS en textos.js
  estado: null,            // última respuesta de /api/estado
  formato: crearFormato(), // números y fechas
  marcas: [],              // marcas guardadas, de la más nueva a la más antigua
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

/** Rellena «desde» y «hasta» contando hacia atrás desde la última muestra. */
export function ponerIntervalo(formulario, horas) {
  const { disponibles: { muestras, primera, ultima }, zona } = comun.estado;
  const ahora = Math.floor(Date.now() / 1000);
  // El fin no se incluye, así que se redondea al minuto siguiente a la última muestra.
  const hasta = Math.floor((muestras ? ultima : ahora) / 60) * 60 + 60;
  const desde = horas === "todo" ? (muestras ? primera : hasta - 3600) : hasta - horas * 3600;
  formulario.marca.value = "";
  aplicarMarca(formulario);
  formulario.desde.value = aCampoFecha(desde, zona);
  formulario.hasta.value = aCampoFecha(hasta, zona);
}

/** Con una marca elegida, el intervalo es el suyo: las fechas se enseñan, pero no se tocan.
 *  Al servidor se le envía la marca, que tiene los segundos exactos. */
export function aplicarMarca(formulario) {
  const marca = comun.marcas.find((m) => String(m.id) === formulario.marca.value);
  formulario.desde.disabled = formulario.hasta.disabled = Boolean(marca);
  if (!marca) return;
  formulario.desde.value = aCampoFecha(marca.inicio, comun.estado.zona);
  formulario.hasta.value = aCampoFecha((marca.fin ?? Date.now() / 1000) + 59, comun.estado.zona);
}

const leerVariable = (nombre) => getComputedStyle(document.documentElement).getPropertyValue(`--${nombre}`).trim();

/** Los colores de marca salen de css/marca.css para no repetirlos aquí. Son los del
 *  informe (PDF, HTML, Excel): no cambian con el tema de la pantalla. */
export function leerColores() {
  const color = leerVariable;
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

/** Colores de los gráficos en pantalla: dependen del tema (css/estilo.css). */
export function leerColoresPantalla() {
  const color = leerVariable;
  return {
    ...leerColores(),
    principal: color("graf-principal"),
    secundario: color("graf-secundario"),
    texto: color("graf-texto"),
    linea: color("graf-linea"),
    blanco: color("superficie-2"), // borde entre sectores: el fondo de la tarjeta
    sectores: color("graf-sectores").split(",").map((c) => c.trim()),
    pantalla: true,
  };
}
