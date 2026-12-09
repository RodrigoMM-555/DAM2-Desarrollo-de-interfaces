// @ts-check
/**
 * Simulación de daltonismo: ¿se distinguen dos colores?
 *
 * 1. Se simula cómo se ve cada color. Para protanopia, deuteranopia y
 *    tritanopia, con las matrices de Machado, Oliveira y Fernandes (2009,
 *    severidad 1), sobre RGB lineal. Para la acromatopsia (no ver colores)
 *    solo queda la luminancia.
 * 2. Se mide la diferencia entre los dos con la distancia CIE76 (ΔE) en el
 *    espacio Lab, que se parece a cómo percibimos los colores.
 *
 * Es una estimación: cada persona ve distinto. Por eso las manos llevan
 * además letra y forma. Lógica pura.
 */

/** @typedef {'protanopia' | 'deuteranopia' | 'tritanopia' | 'acromatopsia'} TipoDaltonismo */
/** @typedef {[number, number, number]} Terna */

/** @type {readonly TipoDaltonismo[]} */
export const TIPOS = Object.freeze(/** @type {TipoDaltonismo[]} */ (['protanopia', 'deuteranopia', 'tritanopia', 'acromatopsia']));

/**
 * Diferencia mínima (ΔE) para dar dos colores por distinguibles. Es un
 * criterio del proyecto, no de una norma: dos tonos ya se notan distintos con
 * ΔE ≈ 2–3, pero aquí hay que reconocerlos al vuelo y con las notas en movimiento.
 */
export const DIFERENCIA_MINIMA = 40;

const MATRICES = {
  protanopia: [[0.152286, 1.052583, -0.204868], [0.114503, 0.786281, 0.099216], [-0.003882, -0.048116, 1.051998]],
  deuteranopia: [[0.367322, 0.860646, -0.227968], [0.280085, 0.672501, 0.047413], [-0.01182, 0.04294, 0.968881]],
  tritanopia: [[1.255528, -0.076749, -0.178779], [-0.078411, 0.930809, 0.147602], [0.004733, 0.691367, 0.3039]],
};

/** "#rrggbb" → RGB lineal (0 a 1). @param {string} hex @returns {Terna} */
function aLineal(hex) {
  if (!/^#[0-9a-f]{6}$/i.test(hex)) throw new Error(`Color no válido: ${hex}`);
  return /** @type {Terna} */ ([1, 3, 5].map((k) => {
    const v = parseInt(hex.slice(k, k + 2), 16) / 255;
    return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  }));
}

/** @param {Terna} c */
const luminanciaLineal = ([r, g, b]) => 0.2126 * r + 0.7152 * g + 0.0722 * b;

/** @param {Terna} c RGB lineal @param {TipoDaltonismo | null} tipo `null` = visión normal @returns {Terna} */
function simular(c, tipo) {
  if (!tipo) return c;
  if (tipo === 'acromatopsia') {
    const y = luminanciaLineal(c);
    return [y, y, y];
  }
  return /** @type {Terna} */ (MATRICES[tipo].map((f) =>
    Math.min(1, Math.max(0, f[0] * c[0] + f[1] * c[1] + f[2] * c[2]))));
}

/** RGB lineal → Lab (blanco D65). @param {Terna} c @returns {Terna} */
function aLab(c) {
  const f = (/** @type {number} */ t) => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116);
  const [r, g, b] = c;
  const x = f((0.4124 * r + 0.3576 * g + 0.1805 * b) / 0.95047);
  const y = f(luminanciaLineal(c));
  const z = f((0.0193 * r + 0.1192 * g + 0.9505 * b) / 1.08883);
  return [116 * y - 16, 500 * (x - y), 200 * (y - z)];
}

/**
 * Diferencia (ΔE) entre dos colores tal como los ve una persona.
 * @param {string} a @param {string} b "#rrggbb"
 * @param {TipoDaltonismo | null} [tipo] `null` = visión normal.
 */
export function diferencia(a, b, tipo = null) {
  const [l1, l2] = [a, b].map((hex) => aLab(simular(aLineal(hex), tipo)));
  return Math.hypot(l1[0] - l2[0], l1[1] - l2[1], l1[2] - l2[2]);
}

/** Tipos de daltonismo con los que se distinguen los dos colores. @param {string} a @param {string} b */
export function tiposDistinguibles(a, b) {
  return TIPOS.filter((tipo) => diferencia(a, b, tipo) >= DIFERENCIA_MINIMA);
}
