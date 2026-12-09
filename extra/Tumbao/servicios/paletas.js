// @ts-check
/**
 * Paletas: los dos colores principales del juego (mano izquierda y derecha).
 *
 * Toda la interfaz usa `--color-izquierda` y `--color-derecha`, así que
 * cambiar de paleta es cambiar esas dos variables CSS en <html>.
 *
 * Para añadir una, basta con ponerla en la lista: las pruebas comprueban su
 * contraste y Ajustes calcula con qué tipos de daltonismo se distingue.
 */

/**
 * @typedef {object} Paleta
 * @property {string} id
 * @property {string} nombre
 * @property {string} izquierda "#rrggbb"
 * @property {string} derecha "#rrggbb"
 */

/** La primera es la de por defecto y coincide con `estilo.css`. @type {readonly Paleta[]} */
export const PALETAS = Object.freeze([
  { id: 'azul-naranja', nombre: 'Azul y naranja', izquierda: '#69a5d8', derecha: '#e59a5c' },
  { id: 'verde-morado', nombre: 'Verde y morado', izquierda: '#86d3a0', derecha: '#a582dc' },
  { id: 'turquesa-coral', nombre: 'Turquesa y coral', izquierda: '#62cfc6', derecha: '#e5736f' },
  { id: 'lima-violeta', nombre: 'Lima y violeta', izquierda: '#b5d66b', derecha: '#a084e0' },
  { id: 'blanco-gris', nombre: 'Blanco y gris', izquierda: '#ffffff', derecha: '#868b95' },
]);

export const PALETA_POR_DEFECTO = PALETAS[0].id;

/** @param {unknown} id */
export const existePaleta = (id) => PALETAS.some((p) => p.id === id);

/** La paleta con ese id; si no existe, la de por defecto. @param {string} id @returns {Paleta} */
export const buscarPaleta = (id) => PALETAS.find((p) => p.id === id) ?? PALETAS[0];

/**
 * Pone los colores de la paleta en un elemento (normalmente <html>).
 * @param {string} id
 * @param {{ style: Pick<CSSStyleDeclaration, 'setProperty'> }} raiz
 */
export function aplicarPaleta(id, raiz) {
  const { izquierda, derecha } = buscarPaleta(id);
  raiz.style.setProperty('--color-izquierda', izquierda);
  raiz.style.setProperty('--color-derecha', derecha);
}
