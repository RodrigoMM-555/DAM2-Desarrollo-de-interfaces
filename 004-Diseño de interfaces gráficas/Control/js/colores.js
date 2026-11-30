/* =========================================================
   rocodrigo | Creador de identidades · cálculos de color
   Mezclas, tonos, combinaciones y ajuste de contraste.
   No usa el DOM. Necesita contraste.js.
   ========================================================= */
"use strict";

/* =========================================================
   1. Conversiones
   ========================================================= */

/** Convierte { r, g, b } en "#RRGGBB". */
function rgbAHex({ r, g, b }) {
  return "#" + [r, g, b]
    .map((canal) => Math.round(canal).toString(16).padStart(2, "0"))
    .join("")
    .toUpperCase();
}

/** "#RRGGBB" -> { h: 0-360, s: 0-100, l: 0-100 } (tono, saturación y luminosidad). */
function hexAHsl(hex) {
  const { r, g, b } = hexARgb(hex);
  const [rojo, verde, azul] = [r / 255, g / 255, b / 255];
  const maximo = Math.max(rojo, verde, azul);
  const minimo = Math.min(rojo, verde, azul);
  const diferencia = maximo - minimo;
  const l = (maximo + minimo) / 2;

  if (diferencia === 0) {
    return { h: 0, s: 0, l: l * 100 };   // gris: no tiene tono
  }
  const s = diferencia / (1 - Math.abs(2 * l - 1));
  let h;
  if (maximo === rojo) {
    h = ((verde - azul) / diferencia + 6) % 6;
  } else if (maximo === verde) {
    h = (azul - rojo) / diferencia + 2;
  } else {
    h = (rojo - verde) / diferencia + 4;
  }
  return { h: h * 60, s: s * 100, l: l * 100 };
}

/** { h, s, l } -> "#RRGGBB". */
function hslAHex({ h, s, l }) {
  const saturacion = s / 100;
  const luz = l / 100;
  const amplitud = saturacion * Math.min(luz, 1 - luz);
  const canal = (n) => {
    const k = (n + h / 30) % 12;
    return 255 * (luz - amplitud * Math.max(-1, Math.min(k - 3, 9 - k, 1)));
  };
  return rgbAHex({ r: canal(0), g: canal(8), b: canal(4) });
}

/* =========================================================
   2. Mezclas y tonos
   ========================================================= */

/** Mezcla dos colores. peso = parte del primero: de 0 a 1. */
function mezclar(hex1, hex2, peso) {
  const a = hexARgb(hex1);
  const b = hexARgb(hex2);
  const canal = (nombre) => a[nombre] * peso + b[nombre] * (1 - peso);
  return rgbAHex({ r: canal("r"), g: canal("g"), b: canal("b") });
}

// Cada tono es el color mezclado con blanco (claros) o con negro (oscuros).
// El 500 es el color original.
const TONOS = [
  { nivel: 50, con: "#FFFFFF", cantidad: 0.92 },
  { nivel: 100, con: "#FFFFFF", cantidad: 0.84 },
  { nivel: 200, con: "#FFFFFF", cantidad: 0.68 },
  { nivel: 300, con: "#FFFFFF", cantidad: 0.48 },
  { nivel: 400, con: "#FFFFFF", cantidad: 0.24 },
  { nivel: 500, con: "#FFFFFF", cantidad: 0 },
  { nivel: 600, con: "#000000", cantidad: 0.18 },
  { nivel: 700, con: "#000000", cantidad: 0.36 },
  { nivel: 800, con: "#000000", cantidad: 0.52 },
  { nivel: 900, con: "#000000", cantidad: 0.66 }
];

/** Los 10 tonos de un color: [{ nivel: 50, hex: "#..." }, ...]. */
function generarTonos(hex) {
  return TONOS.map(({ nivel, con, cantidad }) => ({ nivel, hex: mezclar(con, hex, cantidad) }));
}

/** Gira el tono de un color en la rueda cromática. */
function girarTono(hex, grados) {
  const { h, s, l } = hexAHsl(hex);
  return hslAHex({ h: (h + grados + 360) % 360, s, l });
}

// Grados que se gira el color principal para obtener el secundario y el acento
const COMBINACIONES = {
  complementaria: { etiqueta: "Complementaria", secundario: 180, acento: 210 },
  analoga: { etiqueta: "Análoga", secundario: 30, acento: -30 },
  triadica: { etiqueta: "Triádica", secundario: 120, acento: 240 }
};

/** Paleta de marca a partir de un color: { primario, secundario, acento }. */
function generarPaleta(hex, combinacion) {
  const { secundario, acento } = COMBINACIONES[combinacion];
  return {
    primario: hex,
    secundario: girarTono(hex, secundario),
    acento: girarTono(hex, acento)
  };
}

/* =========================================================
   3. Colores legibles
   ========================================================= */

/** Color de texto que cumple 4,5:1 sobre un fondo. Siempre existe: blanco o negro. */
function textoLegible(fondo) {
  return ["#FFFFFF", "#101418"].find((texto) => cumpleTextoNormal(ratioContraste(texto, fondo))) || "#000000";
}

/** Cambia un color alejándolo de su texto (para hover y pulsado): no pierde contraste. */
function alejarDe(texto, color, cantidad) {
  const extremo = luminanciaRelativa(texto) > luminanciaRelativa(color) ? "#000000" : "#FFFFFF";
  return mezclar(extremo, color, cantidad);
}

/** El mismo color con otras luminosidades, de la más parecida a la menos parecida. */
function variantesDeLuz(hex) {
  const { h, s, l } = hexAHsl(hex);
  const variantes = [];
  for (let luz = 0; luz <= 100; luz += 0.5) {
    variantes.push({ hex: hslAHex({ h, s, l: luz }), distancia: Math.abs(luz - l) });
  }
  return variantes.sort((a, b) => a.distancia - b.distancia).map((variante) => variante.hex);
}

/**
 * Color más parecido que llega al contraste mínimo con TODOS los fondos.
 * Si ninguno llega, devuelve el que más se acerca.
 */
function ajustarContraste(hex, fondos, minimo) {
  const peorRatio = (color) => Math.min(...fondos.map((fondo) => ratioContraste(color, fondo)));
  if (peorRatio(hex) >= minimo) {
    return hex;
  }
  const variantes = variantesDeLuz(hex);
  return variantes.find((variante) => peorRatio(variante) >= minimo) ||
    variantes.reduce((mejor, variante) => (peorRatio(variante) > peorRatio(mejor) ? variante : mejor));
}
