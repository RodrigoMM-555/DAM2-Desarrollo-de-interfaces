// Textos de la aplicación. Viven en i18n/*.json, nunca en el código.

let diccionario = {};

export async function cargarTextos(idioma) {
  const respuesta = await fetch(`i18n/${idioma}.json`);
  diccionario = await respuesta.json();
  document.documentElement.lang = idioma;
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

/** Rellena los elementos del HTML marcados con data-t="clave". */
export function traducirPagina() {
  for (const elemento of document.querySelectorAll("[data-t]")) {
    elemento.textContent = t(elemento.dataset.t);
  }
}
