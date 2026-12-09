// @ts-check
/**
 * Mosaicos de baldosas: la decoración del juego, inspirada en las baldosas
 * hidráulicas. Son SVG de colores planos (sin degradados) que usan las
 * variables CSS de la paleta: al cambiarla, cambian solos.
 *
 * La misma semilla da siempre el mismo mosaico: cada canción y cada pantalla
 * tienen el suyo.
 */

/** Lado de la celda; la baldosa mide 1 menos, y ese hueco es la junta. */
const CELDA = 40;
const LADO = CELDA - 1;
const MITAD = LADO / 2;

/** Dibujos posibles, en una baldosa de LADO × LADO. `a` y `b` son clases de color. */
const DIBUJOS = /** @type {((a: string, b: string) => string)[]} */ ([
  // Dos cuartos de círculo en esquinas opuestas
  (a, b) => `<path class="${a}" d="M0 0H${MITAD}A${MITAD} ${MITAD} 0 0 1 0 ${MITAD}Z"/>
    <path class="${b}" d="M${LADO} ${LADO}H${MITAD}A${MITAD} ${MITAD} 0 0 1 ${LADO} ${MITAD}Z"/>`,
  // Arco: un cuarto de círculo grande con otro dentro
  (a, b) => `<path class="${a}" d="M0 0H${LADO}A${LADO} ${LADO} 0 0 1 0 ${LADO}Z"/>
    <path class="${b}" d="M0 0H${MITAD}A${MITAD} ${MITAD} 0 0 1 0 ${MITAD}Z"/>`,
  // Dos semicírculos
  (a, b) => `<path class="${a}" d="M0 0A${MITAD} ${MITAD} 0 0 0 ${LADO} 0Z"/>
    <path class="${b}" d="M0 ${MITAD}A${MITAD} ${MITAD} 0 0 0 ${LADO} ${MITAD}Z"/>`,
  // Rombo con un punto
  (a, b) => `<path class="${a}" d="M${MITAD} 0L${LADO} ${MITAD}L${MITAD} ${LADO}L0 ${MITAD}Z"/>
    <circle class="${b}" cx="${MITAD}" cy="${MITAD}" r="6"/>`,
  // Triángulo
  (a) => `<path class="${a}" d="M0 0H${LADO}L0 ${LADO}Z"/>`,
  // Parche de tambor: círculos concéntricos
  (a, b) => `<circle class="${a}" cx="${MITAD}" cy="${MITAD}" r="16"/><circle class="${b}" cx="${MITAD}" cy="${MITAD}" r="8"/>`,
]);

/** Colores de [fondo, dibujo, detalle]: unas oscuras y otras a todo color. */
const COLORES = /** @type {const} */ ([
  ['b-i-oscuro', 'b-i', 'b-d'],
  ['b-d-oscuro', 'b-d', 'b-i'],
  ['b-neutro', 'b-i', 'b-i-oscuro'],
  ['b-neutro', 'b-d', 'b-d-oscuro'],
  ['b-i', 'b-fondo', 'b-i'],
  ['b-d', 'b-fondo', 'b-d'],
]);

/** Números de 0 a 1 que dependen solo de la semilla (FNV-1a + mulberry32). @param {string} semilla */
function azar(semilla) {
  let h = 2166136261;
  for (const c of semilla) h = Math.imul(h ^ /** @type {number} */ (c.codePointAt(0)), 16777619);
  return () => {
    h = (h + 0x6d2b79f5) | 0;
    let t = Math.imul(h ^ (h >>> 15), 1 | h);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** La mano de la pista, en SVG y sin letra. @param {'i' | 'd'} mano @param {string} clase */
function manoSvg(mano, clase) {
  const dedos = [0.5, 0.62, 0.58, 0.46]
    .map((alto, k) => `<rect x="${-0.43 + k * 0.22}" y="${-0.1 - alto}" width="0.19" height="${alto + 0.2}" rx="0.095"/>`)
    .join('');
  return `<g class="${clase}" transform="translate(${MITAD} ${MITAD + 1}) scale(${mano === 'd' ? -23 : 23} 23)">
    <rect x="-0.45" y="-0.1" width="0.9" height="0.75" rx="0.22"/>${dedos}
    <rect x="-0.1" y="-0.48" width="0.2" height="0.52" rx="0.1" transform="translate(0.36 0.32) rotate(43)"/></g>`;
}

/**
 * @param {object} opciones
 * @param {number} opciones.columnas
 * @param {number} opciones.filas
 * @param {string} opciones.semilla
 * @param {[number, number, 'i' | 'd'][]} [opciones.manos] Baldosas con una mano: [columna, fila, mano].
 * @returns {string} SVG decorativo (oculto a los lectores de pantalla).
 */
export function mosaico({ columnas, filas, semilla, manos = [] }) {
  const siguiente = azar(semilla);
  const elegir = (/** @type {number} */ n) => Math.floor(siguiente() * n);
  let baldosas = '';
  let anterior = -1;
  for (let f = 0; f < filas; f++) {
    for (let c = 0; c < columnas; c++) {
      // Nunca dos dibujos iguales seguidos.
      let dibujo = elegir(DIBUJOS.length);
      if (dibujo === anterior) dibujo = (dibujo + 1) % DIBUJOS.length;
      anterior = dibujo;
      const [fondo, a, b] = COLORES[elegir(COLORES.length)];
      const giro = elegir(4) * 90;
      const mano = manos.find(([mc, mf]) => mc === c && mf === f)?.[2];
      const contenido = mano
        ? `<rect class="b-${mano}" width="${LADO}" height="${LADO}"/>${manoSvg(mano, 'b-fondo')}`
        : `<rect class="${fondo}" width="${LADO}" height="${LADO}"/>
           <g transform="rotate(${giro} ${MITAD} ${MITAD})">${DIBUJOS[dibujo](a, b)}</g>`;
      baldosas += `<g transform="translate(${c * CELDA + 0.5} ${f * CELDA + 0.5})">${contenido}</g>`;
    }
  }
  return `<svg class="mosaico" viewBox="0 0 ${columnas * CELDA} ${filas * CELDA}" preserveAspectRatio="xMidYMid slice"
    aria-hidden="true" focusable="false">${baldosas}</svg>`;
}
