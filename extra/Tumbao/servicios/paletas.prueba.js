// @ts-check
import { describe, expect, it } from '../pruebas/ejecutor.js';
import { DIFERENCIA_MINIMA, TIPOS, diferencia, tiposDistinguibles } from './daltonismo.js';
import { MINIMO_TEXTO, contraste } from './contraste.js';
import { PALETAS, PALETA_POR_DEFECTO, aplicarPaleta, buscarPaleta } from './paletas.js';

/** Fondo y superficie de `estilo.css` (que coinciden se comprueba en accesibilidad.prueba.js). */
export const FONDOS = ['#17191e', '#20232a'];

describe('simulación de daltonismo', () => {
  it('un color consigo mismo no tiene diferencia, sea cual sea el tipo', () => {
    for (const tipo of [null, ...TIPOS]) expect(diferencia('#69a5d8', '#69a5d8', tipo)).toBeCloseTo(0);
  });

  it('blanco y negro se distinguen siempre', () => {
    expect(diferencia('#ffffff', '#000000')).toBeCloseTo(100, 0);
    expect(tiposDistinguibles('#ffffff', '#000000')).toEqual([...TIPOS]);
  });

  it('rojo y verde se distinguen mucho menos con deuteranopia', () => {
    expect(diferencia('#c04040', '#5f8a30', 'deuteranopia')).toBeLessThan(diferencia('#c04040', '#5f8a30') / 2);
  });

  it('sin ver colores, dos tonos igual de claros se confunden', () => {
    expect(tiposDistinguibles('#69a5d8', '#e59a5c')).toEqual(['protanopia', 'deuteranopia', 'tritanopia']);
  });

  it('rechaza colores no válidos', () => {
    expect(() => diferencia('azul', '#ffffff')).toThrow();
  });
});

describe('paletas', () => {
  it.each(PALETAS.map((p) => [p.id, p]))('%s: contraste de texto con los fondos y colores bien distintos', (_id, paleta) => {
    const { izquierda, derecha } = /** @type {import('./paletas.js').Paleta} */ (/** @type {unknown} */ (paleta));
    for (const fondo of FONDOS) {
      expect(contraste(izquierda, fondo)).toBeGreaterThanOrEqual(MINIMO_TEXTO);
      expect(contraste(derecha, fondo)).toBeGreaterThanOrEqual(MINIMO_TEXTO);
    }
    expect(diferencia(izquierda, derecha)).toBeGreaterThanOrEqual(DIFERENCIA_MINIMA);
  });

  it('verde y morado se distingue con los tres tipos en los que se ve algún color', () => {
    const p = buscarPaleta('verde-morado');
    expect(tiposDistinguibles(p.izquierda, p.derecha)).toEqual(['protanopia', 'deuteranopia', 'tritanopia']);
  });

  it('blanco y gris se distingue con todos los tipos', () => {
    const p = buscarPaleta('blanco-gris');
    expect(tiposDistinguibles(p.izquierda, p.derecha)).toEqual([...TIPOS]);
  });

  it('los ids no se repiten y uno desconocido da la paleta por defecto', () => {
    expect(new Set(PALETAS.map((p) => p.id)).size).toBe(PALETAS.length);
    expect(buscarPaleta('no-existe').id).toBe(PALETA_POR_DEFECTO);
  });

  it('aplicar una paleta cambia las dos variables CSS', () => {
    /** @type {Record<string, string | null>} */
    const puestas = {};
    aplicarPaleta('verde-morado', { style: { setProperty: (n, v) => void (puestas[n] = v) } });
    expect(puestas).toEqual({ '--color-izquierda': '#86d3a0', '--color-derecha': '#a582dc' });
  });
});
