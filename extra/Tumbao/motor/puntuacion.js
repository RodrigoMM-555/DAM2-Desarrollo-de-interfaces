// @ts-check
/**
 * Puntos, combo, precisión y nota final.
 * Lógica pura.
 */

/** @typedef {import('./juez.js').Calificacion} Calificacion */

/** Puntos base de cada calificación. */
export const PUNTOS = Object.freeze({ perfecto: 300, bien: 200, justo: 100, fallo: 0 });

/**
 * Niveles del combo: a partir de `desde` aciertos seguidos, los puntos se
 * multiplican. Están pensados para las canciones del juego: en Fácil (48
 * notas) una partida sin fallos llega a ×6; en Normal y Difícil, a ×8.
 */
export const NIVELES_COMBO = Object.freeze([
  { desde: 0, multiplicador: 1 },
  { desde: 8, multiplicador: 2 },
  { desde: 16, multiplicador: 3 },
  { desde: 28, multiplicador: 4 },
  { desde: 44, multiplicador: 6 },
  { desde: 70, multiplicador: 8 },
]);

/** Cada cuántos aciertos seguidos hay premio de racha. */
export const PASO_RACHA = 25;
/** Puntos del primer premio; el segundo vale el doble, el tercero el triple… */
export const PUNTOS_RACHA = 1000;

/** @param {number} combo */
export function multiplicador(combo) {
  return nivelCombo(combo).multiplicador;
}

/**
 * Nivel del combo y cuánto falta para el siguiente (para la barra de la partida).
 * @param {number} combo
 * @returns {{ multiplicador: number, progreso: number, faltan: number, siguiente: number | null }}
 *   `progreso` de 0 a 1 dentro del nivel; en el nivel máximo, 1 y `siguiente` = null.
 */
export function nivelCombo(combo) {
  const k = NIVELES_COMBO.findLastIndex((n) => combo >= n.desde);
  const actual = NIVELES_COMBO[k];
  const proximo = NIVELES_COMBO[k + 1];
  if (!proximo) return { multiplicador: actual.multiplicador, progreso: 1, faltan: 0, siguiente: null };
  return {
    multiplicador: actual.multiplicador,
    progreso: (combo - actual.desde) / (proximo.desde - actual.desde),
    faltan: proximo.desde - combo,
    siguiente: proximo.multiplicador,
  };
}

/**
 * Premio de racha: 1.000 puntos a los 25 aciertos seguidos, 2.000 a los 50,
 * 3.000 a los 75… No se multiplica por el combo.
 * @param {number} combo Aciertos seguidos contando el último.
 */
export function premioRacha(combo) {
  return combo > 0 && combo % PASO_RACHA === 0 ? (combo / PASO_RACHA) * PUNTOS_RACHA : 0;
}

/**
 * Nota final según la precisión (0 a 1).
 * @param {number} precision
 * @returns {'S' | 'A' | 'B' | 'C' | 'D'}
 */
export function notaFinal(precision) {
  if (precision >= 0.95) return 'S';
  if (precision >= 0.9) return 'A';
  if (precision >= 0.8) return 'B';
  if (precision >= 0.7) return 'C';
  return 'D';
}

/**
 * @typedef {object} Resumen
 * @property {number} puntos
 * @property {number} combo
 * @property {number} comboMaximo
 * @property {number} multiplicador
 * @property {number} precision 0 a 1 sobre las notas juzgadas.
 * @property {'S' | 'A' | 'B' | 'C' | 'D'} nota
 * @property {Record<Calificacion, number>} cuenta
 * @property {number} juzgadas
 */

export class Puntuacion {
  #puntos = 0;
  #combo = 0;
  #comboMaximo = 0;
  #base = 0; // puntos sin multiplicador ni premios, para la precisión
  #cuenta = { perfecto: 0, bien: 0, justo: 0, fallo: 0 };

  /**
   * Suma una nota juzgada.
   * @param {Calificacion} calificacion
   * @returns {number} Puntos ganados con esta nota (con multiplicador y premio de racha).
   */
  registrar(calificacion) {
    if (!(calificacion in PUNTOS)) throw new RangeError(`Calificación desconocida: ${calificacion}`);
    this.#cuenta[calificacion]++;
    if (calificacion === 'fallo') {
      this.#combo = 0;
      return 0;
    }
    this.#combo++;
    this.#comboMaximo = Math.max(this.#comboMaximo, this.#combo);
    this.#base += PUNTOS[calificacion];
    const ganados = PUNTOS[calificacion] * multiplicador(this.#combo) + premioRacha(this.#combo);
    this.#puntos += ganados;
    return ganados;
  }

  /** @returns {Resumen} */
  get resumen() {
    const juzgadas = Object.values(this.#cuenta).reduce((a, b) => a + b, 0);
    const precision = juzgadas ? this.#base / (juzgadas * PUNTOS.perfecto) : 1;
    return {
      puntos: this.#puntos,
      combo: this.#combo,
      comboMaximo: this.#comboMaximo,
      multiplicador: multiplicador(this.#combo),
      precision,
      nota: notaFinal(precision),
      cuenta: { ...this.#cuenta },
      juzgadas,
    };
  }
}
