/* =========================================================
   rocodrigo | Creador de identidades · plantillas
   Una plantilla solo guarda lo que se ha cambiado:
     { version: 2, valores: {...}, oscuro: {...} }
   El resto sale de definicion.js. No usa el DOM.
   ========================================================= */
"use strict";

const VERSION_PLANTILLA = 2;
const MAXIMO_IMAGEN = 200 * 1024;   // bytes: localStorage suele admitir unos 5 MB en total

/* =========================================================
   1. Crear y resolver
   ========================================================= */

/** Crea una plantilla. Copia los objetos para no modificar los originales. */
function crearPlantilla(valores = {}, oscuro = {}) {
  return { version: VERSION_PLANTILLA, valores: { ...valores }, oscuro: { ...oscuro } };
}

/** Copia independiente de una plantilla. */
function copiarPlantilla(plantilla) {
  return crearPlantilla(plantilla.valores, plantilla.oscuro);
}

/** Parte de la plantilla donde se guarda una variable: solo los colores cambian en oscuro. */
function destinoVariable(plantilla, nombre, modo) {
  return modo === "oscuro" && VARIABLES[nombre].tipo === "color" ? plantilla.oscuro : plantilla.valores;
}

/** Valor final de una variable. "obtener" da el valor final de las demás. */
function calcularValor(plantilla, variable, modo, obtener) {
  const { nombre } = variable;
  const propios = destinoVariable(plantilla, nombre, modo);
  if (Object.hasOwn(propios, nombre)) {
    return propios[nombre];
  }
  const claro = Object.hasOwn(plantilla.valores, nombre) ? plantilla.valores[nombre] : variable.valor;
  if (modo === "oscuro" && variable.calculaOscuro !== undefined) {
    return variable.calculaOscuro(obtener, claro);
  }
  if (variable.hereda !== undefined) {
    return obtener(variable.hereda);
  }
  if (variable.calcula !== undefined) {
    return variable.calcula(obtener);
  }
  return claro;
}

/** Todos los valores finales de la plantilla en un modo ("claro" u "oscuro"). */
function resolverPlantilla(plantilla, modo) {
  const resueltos = {};
  const obtener = (nombre) => {
    if (!Object.hasOwn(resueltos, nombre)) {
      resueltos[nombre] = calcularValor(plantilla, VARIABLES[nombre], modo, obtener);
    }
    return resueltos[nombre];
  };
  Object.keys(VARIABLES).forEach(obtener);
  return resueltos;
}

/** Modos que tiene la plantilla: ["claro"] o ["claro", "oscuro"]. */
function modosPlantilla(plantilla) {
  return resolverPlantilla(plantilla, "claro")["modo-oscuro"] === "no" ? ["claro"] : ["claro", "oscuro"];
}

/* =========================================================
   2. Validar y migrar (plantillas guardadas o importadas)
   ========================================================= */

/** Comprueba que un valor sirve para una variable. */
function esValorValido(variable, valor) {
  switch (variable.tipo) {
    case "color":
      return typeof valor === "string" && esHexValido(valor);
    case "numero":
      return typeof valor === "number" && valor >= variable.min && valor <= variable.max;
    case "opcion":
      return variable.opciones.some(([opcion]) => opcion === valor);
    case "casilla":
      return typeof valor === "boolean";
    case "texto":
      return typeof valor === "string" && valor.length <= variable.maximo;
    case "imagen":
      // En base64 el archivo ocupa 4/3; se deja un margen para la cabecera
      return valor === "" || (typeof valor === "string" && valor.length <= MAXIMO_IMAGEN * 4 / 3 + 100 &&
        /^data:image\/(png|jpeg|webp|svg\+xml);base64,[A-Za-z0-9+/]+=*$/.test(valor));
    default:
      return false;
  }
}

/** Indica si un dato es un objeto { } (ni null ni una lista). */
function esObjeto(dato) {
  return typeof dato === "object" && dato !== null && !Array.isArray(dato);
}

/** Se queda solo con los valores conocidos y válidos. Anota los demás en "ignorados". */
function filtrarValores(valores, soloColores, ignorados) {
  const validos = {};
  for (const nombre of Object.keys(valores)) {
    const variable = Object.hasOwn(VARIABLES, nombre) ? VARIABLES[nombre] : undefined;
    if (variable !== undefined && esValorValido(variable, valores[nombre]) &&
        (!soloColores || variable.tipo === "color")) {
      validos[nombre] = valores[nombre];
    } else {
      ignorados.push(nombre);
    }
  }
  return validos;
}

// Variables de la versión 1 que ahora tienen otro nombre o se reparten entre varias
const CAMBIOS_VERSION_1 = {
  "fuente": ["fuente-texto"],
  "radio": ["radio-s", "radio-m", "radio-l"],
  "boton-fondo": ["marca-primario", "boton-primario-fondo"],
  "boton-texto": ["boton-primario-texto", "boton-primario-hover-texto", "boton-primario-activo-texto"],
  "boton-hover": ["boton-primario-hover-fondo"],
  "boton-active": ["boton-primario-activo-fondo"]
};

/** Convierte los valores de una plantilla de la versión 1. */
function migrarVersion1(antiguos) {
  const valores = {};
  for (const nombre of Object.keys(antiguos)) {
    const nuevos = Object.hasOwn(CAMBIOS_VERSION_1, nombre) ? CAMBIOS_VERSION_1[nombre] : [nombre];
    nuevos.forEach((nuevo) => { valores[nuevo] = antiguos[nombre]; });
  }
  return valores;
}

/**
 * Convierte datos guardados o importados en una plantilla segura.
 * Devuelve { plantilla, ignorados } o null si no es una plantilla.
 */
function normalizarPlantilla(datos) {
  if (!esObjeto(datos)) {
    return null;
  }
  const ignorados = [];
  if (datos.version === VERSION_PLANTILLA && esObjeto(datos.valores)) {
    const oscuro = esObjeto(datos.oscuro) ? datos.oscuro : {};
    return {
      plantilla: crearPlantilla(filtrarValores(datos.valores, false, ignorados), filtrarValores(oscuro, true, ignorados)),
      ignorados
    };
  }
  // La versión 1 no tenía número de versión: los valores iban sueltos
  if (datos.version === undefined && typeof datos["color-fondo"] === "string") {
    return { plantilla: crearPlantilla(filtrarValores(migrarVersion1(datos), false, ignorados)), ignorados };
  }
  return null;
}

/* =========================================================
   3. Plantillas de partida
   ========================================================= */
const PLANTILLAS_PARTIDA = {
  rocodrigo: {
    etiqueta: "rocodrigo",
    valores: {}   // sus valores son los de definicion.js
  },
  neutra: {
    etiqueta: "Neutra",
    valores: {
      "marca-nombre": "Mi marca", "marca-eslogan": "Tu eslogan aquí",
      "marca-primario": "#0B57D0", "marca-secundario": "#4A5563", "marca-acento": "#FFD666",
      "color-fondo": "#FFFFFF", "color-superficie": "#F3F4F6", "color-texto": "#1F2328",
      "color-secundario": "#57606A",
      "color-error": "#B3261E", "color-exito": "#1A6B32",
      "boton-deshabilitado-fondo": "#E5E7EB",
      "campo-fondo": "#FFFFFF", "campo-borde": "#6E7781", "campo-borde-hover": "#1F2328",
      "sombra-color": "#1F2328", "foco-grosor": 2, "foco-separacion": 2,
      "fuente-texto": "system-ui, sans-serif", "tamano-h1": 32,
      "radio-s": 2, "radio-m": 4, "radio-l": 8, "borde-grosor": 1,
      "boton-relleno-v": 8, "boton-relleno-h": 16
    }
  }
};

/* =========================================================
   4. Estilos rápidos: cambian formas, sombras, espacios y
   letra, pero nunca los colores. Todos cambian las mismas
   variables, para que al pasar de uno a otro no queden restos.
   ========================================================= */
const VARIABLES_ESTILO = [
  "radio-s", "radio-m", "radio-l", "borde-grosor", "sombra-estilo", "sombra-opacidad",
  "tarjeta-sombra", "tarjeta-borde-grosor", "boton-radio", "boton-sombra", "boton-hover-elevacion",
  "titulos-mayusculas", "peso-titulos", "fuente-titulos", "espaciado-titulos", "seccion-relleno"
];

/** Crea un estilo con los valores en el mismo orden que VARIABLES_ESTILO. */
function definirEstilo(etiqueta, ...valores) {
  return { etiqueta, valores: Object.fromEntries(VARIABLES_ESTILO.map((nombre, i) => [nombre, valores[i]])) };
}

const ESTILOS_RAPIDOS = {
  minimalista: definirEstilo("Minimalista",
    2, 4, 6, 1, "difusa", 10, "none", 1, 4, "none", 0, "none", "500", "system-ui, sans-serif", -0.02, 96),
  redondeado: definirEstilo("Redondeado",
    10, 18, 28, 2, "difusa", 18, "var(--sombra-m)", 0, 999, "var(--sombra-s)", 2, "none", "700", '"Trebuchet MS", Verdana, sans-serif', 0, 64),
  editorial: definirEstilo("Editorial",
    0, 0, 0, 1, "difusa", 0, "none", 0, 0, "none", 0, "none", "400", 'Georgia, "Times New Roman", serif', -0.02, 80),
  brutalista: definirEstilo("Brutalista",
    0, 0, 0, 3, "dura", 100, "var(--sombra-m)", 3, 0, "var(--sombra-s)", 2, "uppercase", "700", "Arial, Helvetica, sans-serif", 0, 56)
};

/** Devuelve una copia de la plantilla con un estilo rápido aplicado. */
function aplicarEstiloRapido(plantilla, estilo) {
  return crearPlantilla({ ...plantilla.valores, ...ESTILOS_RAPIDOS[estilo].valores }, plantilla.oscuro);
}

/* =========================================================
   5. Comparar
   ========================================================= */

/** Variables con un valor final distinto: [{ etiqueta, modo, a, b }]. */
function compararPlantillas(plantillaA, plantillaB) {
  const diferencias = [];
  for (const modo of ["claro", "oscuro"]) {
    const a = resolverPlantilla(plantillaA, modo);
    const b = resolverPlantilla(plantillaB, modo);
    for (const grupo of GRUPOS) {
      for (const variable of grupo.variables) {
        const seCompara = modo === "claro" || variable.tipo === "color";
        if (seCompara && a[variable.nombre] !== b[variable.nombre]) {
          diferencias.push({
            etiqueta: grupo.titulo + " · " + variable.etiqueta, variable, modo,
            a: a[variable.nombre], b: b[variable.nombre]
          });
        }
      }
    }
  }
  return diferencias;
}
