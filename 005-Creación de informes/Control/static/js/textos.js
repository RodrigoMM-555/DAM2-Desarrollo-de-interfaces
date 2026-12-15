// Textos de la aplicación. Viven en i18n/*.json, nunca en el código.

let diccionario = {};

/** Idiomas de la aplicación y su configuración regional para números y fechas. */
export const IDIOMAS = { es: "es-ES", en: "en-GB", va: "ca-ES-valencia" };
const GUARDADO = "monitor.idioma";

/** El que eligió el usuario la última vez; si no, el del navegador; si no, español. */
export function idiomaInicial() {
  const guardado = localStorage.getItem(GUARDADO);
  if (guardado in IDIOMAS) return guardado;
  const delNavegador = navigator.language.slice(0, 2);
  if (delNavegador === "ca") return "va";
  return delNavegador in IDIOMAS ? delNavegador : "es";
}

export const guardarIdioma = (idioma) => localStorage.setItem(GUARDADO, idioma);

export async function cargarTextos(idioma) {
  const respuesta = await fetch(`i18n/${idioma}.json`);
  diccionario = await respuesta.json();
  // El atributo lang hace que el lector de pantalla pronuncie bien el texto.
  document.documentElement.lang = idioma === "va" ? "ca-ES-valencia" : idioma;
}

/** Los tests cargan el diccionario sin navegador. */
export function usarTextos(textos) {
  diccionario = textos;
}

/** Devuelve el texto de una clave y sustituye los huecos: {nombre} → datos.nombre */
export function t(clave, datos = {}) {
  const texto = diccionario[clave] ?? clave;
  return texto.replace(/\{(\w+)\}/g, (hueco, nombre) => datos[nombre] ?? hueco);
}

/** ¿Hay texto para esta clave? Para lo que es opcional, como el título de una tabla. */
export const tieneTexto = (clave) => clave in diccionario;

/** Rellena los elementos del HTML marcados con data-t="clave". */
export function traducirPagina() {
  for (const elemento of document.querySelectorAll("[data-t]")) {
    elemento.textContent = t(elemento.dataset.t);
  }
}
