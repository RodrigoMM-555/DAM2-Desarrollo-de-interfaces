/* =========================================================
   rocodrigo | Creador de identidades · comprobaciones
   Dice qué criterios WCAG 2.2 AA cumple una plantilla en modo
   claro y oscuro, y busca cómo corregir los que fallan.
   No usa el DOM, así se puede probar desde tests.html.
   ========================================================= */
"use strict";

const MINIMO_OBJETIVO = 24;           // px · 2.5.8 Tamaño del objetivo (mínimo)
const INTERLINEADO_RECOMENDADO = 1.5; // recomendación, no obligatorio
const FOCO_RECOMENDADO = 2;           // px · recomendación (2.4.13 es nivel AAA)
const LINEA_RECOMENDADA = 80;         // caracteres · recomendación (1.4.8 es nivel AAA)

/* =========================================================
   1. Datos que usan las comprobaciones
   ========================================================= */

/** Altura de un control: línea de texto + relleno y borde de arriba y abajo. */
function alturaControl(r, texto, relleno, borde) {
  return texto * r["interlineado"] + 2 * relleno + 2 * borde;
}

/** Altura del botón más bajo, de los tres tamaños. */
function alturaBoton(r) {
  const borde = r["boton-borde-grosor"];
  return Math.min(
    alturaControl(r, r["tamano-base"], r["boton-relleno-v"], borde),
    alturaControl(r, r["boton-pequeno-texto"], r["boton-pequeno-relleno-v"], borde),
    alturaControl(r, r["boton-grande-texto"], r["boton-grande-relleno-v"], borde)
  );
}

/** Tamaño del título más pequeño, en móvil (el caso más exigente). */
function tituloMasPequeno(r) {
  const fluidos = ["tamano-h1", "tamano-h2", "tamano-h3"].map((nombre) => r[nombre] * r["titulos-movil"] / 100);
  return Math.min(...fluidos, r["tamano-h4"], r["tamano-h5"], r["tamano-h6"]);
}

/** Fondos donde puede haber texto. Los que tienen el mismo color solo se comprueban una vez. */
function fondosDeLectura(r) {
  const fondos = [
    ["color-fondo", "el fondo"],
    ["color-superficie", "la superficie"],
    ["color-alterna", "el fondo alternativo"],
    ["seccion-alterna-fondo", "las secciones alternas"],
    ["tarjeta-fondo", "las tarjetas"],
    ["tarjeta-hover-fondo", "las tarjetas en hover"],
    ["articulo-fondo", "los artículos"],
    ["lateral-fondo", "la columna lateral"],
    ["acordeon-fondo", "los acordeones"],
    ["modal-fondo", "la ventana modal"]
  ];
  const vistos = new Set();
  return fondos.filter(([nombre]) => {
    const repetido = vistos.has(r[nombre]);
    vistos.add(r[nombre]);
    return !repetido;
  });
}

/* =========================================================
   2. Comprobaciones de un modo
   Cada resultado:
   { id, modo, criterio, nombre, valor, minimo, tipo: "ratio" | "px",
     cumple, variables }
   variables = las que se pueden cambiar para corregirlo, por orden.
   ========================================================= */

/** Todas las comprobaciones de color de un modo. r = plantilla resuelta. */
function comprobarColores(r, modo) {
  const resultados = [];
  const base = r["tamano-base"];
  const pequeno = r["tamano-pequeno"];

  const anadir = (criterio, nombre, color, fondo, minimo, variables) => {
    const valor = ratioContraste(r[color], r[fondo]);
    resultados.push({
      id: [modo, criterio, color, fondo].join("|"),
      modo, criterio, nombre, valor, minimo, tipo: "ratio", cumple: valor >= minimo, variables
    });
  };
  // 1.4.3: texto. El mínimo depende de su tamaño
  const texto = (nombre, color, fondo, tamano = base, negrita = false) =>
    anadir("1.4.3", nombre, color, fondo, contrasteExigido(tamano, negrita), [color, fondo]);
  // Texto de un componente con fondo propio: se corrige antes el fondo
  const componente = (nombre, color, fondo, tamano = base, negrita = false) =>
    anadir("1.4.3", nombre, color, fondo, contrasteExigido(tamano, negrita), [fondo, color]);
  // 1.4.11: bordes, controles y foco
  const noTextual = (nombre, color, fondo) =>
    anadir("1.4.11", nombre, color, fondo, MINIMO_NO_TEXTUAL, [color, fondo]);

  // Texto, enlaces, foco y botones sin fondo: pueden ir sobre cualquier fondo
  const tituloNegrita = Number(r["peso-titulos"]) >= 700;
  const botonNegrita = Number(r["boton-peso"]) >= 700;
  const textoBoton = Math.min(base, r["boton-pequeno-texto"], r["boton-grande-texto"]);
  for (const [fondo, lugar] of fondosDeLectura(r)) {
    texto("Texto sobre " + lugar, "color-texto", fondo, Math.min(base, pequeno));
    texto("Títulos sobre " + lugar, "color-titulos", fondo, tituloMasPequeno(r), tituloNegrita);
    texto("Texto secundario sobre " + lugar, "color-secundario", fondo, pequeno);
    texto("Enlaces sobre " + lugar, "color-enlace", fondo);
    texto("Enlaces en hover sobre " + lugar, "color-enlace-hover", fondo);
    texto("Pestaña activa sobre " + lugar, "pestana-activa", fondo, base, true);
    noTextual("Foco sobre " + lugar, "foco-color", fondo);
    for (const variante of VARIANTES_BOTON.filter(({ transparente }) => transparente)) {
      texto(variante.titulo + " sobre " + lugar, "boton-" + variante.id + "-texto", fondo, textoBoton, botonNegrita);
    }
  }

  // Botones con fondo: normal, hover y pulsado
  for (const { id, titulo, transparente } of VARIANTES_BOTON) {
    const n = "boton-" + id + "-";
    if (!transparente) {
      componente(titulo, n + "texto", n + "fondo", textoBoton, botonNegrita);
    }
    componente(titulo + " en hover", n + "hover-texto", n + "hover-fondo", textoBoton, botonNegrita);
    componente(titulo + " al pulsar", n + "activo-texto", n + "activo-fondo", textoBoton, botonNegrita);
  }

  // Formularios: pueden ir sobre el fondo, la superficie, una tarjeta o una ventana
  texto("Texto escrito en los campos", "campo-texto", "campo-fondo");
  texto("Texto de ejemplo (placeholder) en los campos", "color-secundario", "campo-fondo");
  const fondosFormulario = fondosDeLectura(r).filter(([nombre]) =>
    ["color-fondo", "color-superficie", "tarjeta-fondo", "modal-fondo"].includes(nombre));
  for (const [fondo, lugar] of fondosFormulario) {
    noTextual("Borde de los campos sobre " + lugar, "campo-borde", fondo);
    noTextual("Borde de los campos en hover sobre " + lugar, "campo-borde-hover", fondo);
    noTextual("Casillas e interruptores sobre " + lugar, "control-color", fondo);
    texto("Mensajes de error sobre " + lugar, "color-error", fondo, pequeno, true);
    texto("Mensajes de éxito sobre " + lugar, "color-exito", fondo, pequeno, true);
  }
  noTextual("Interruptor activado", "control-color", "color-superficie");

  // Contenido, navegación y mensajes
  componente("Código", "codigo-texto", "codigo-fondo");
  componente("Etiquetas", "insignia-texto", "insignia-fondo", pequeno, true);
  componente("Avatares", "avatar-texto", "avatar-fondo", base, true);
  componente("Cabecera de las tablas", "tabla-cabecera-texto", "tabla-cabecera-fondo", base, true);
  texto("Texto de las tablas", "color-texto", "tabla-fondo");
  texto("Filas pares de las tablas", "color-texto", "tabla-fila-alterna");
  texto("Filas de las tablas en hover", "color-texto", "tabla-fila-hover");
  componente("Página actual de la paginación", "paginacion-actual-texto", "paginacion-actual-fondo", base, true);
  componente("Tooltip", "tooltip-texto", "tooltip-fondo", pequeno);
  noTextual("Barra de progreso", "progreso-color", "progreso-fondo");
  noTextual("Indicador de carga", "progreso-color", "color-superficie");
  for (const [estado, titulo] of [["exito", "éxito"], ["error", "error"], ["aviso", "aviso"], ["info", "información"]]) {
    texto("Alerta de " + titulo + ": texto", "color-texto", "color-" + estado + "-fondo");
    texto("Alerta de " + titulo + ": título", "color-" + estado, "color-" + estado + "-fondo", base, true);
  }

  // Estructura. El foco de estas zonas usa el color de su texto
  componente("Cabecera", "cabecera-texto", "cabecera-fondo");
  componente("Menú en hover", "menu-hover-texto", "menu-hover-fondo");
  componente("Portada", "hero-texto", "hero-fondo");
  componente("Pie de página", "pie-texto", "pie-fondo", Math.min(base, pequeno));

  // Los enlaces subrayados ya se distinguen sin depender del color
  if (!r["enlace-subrayado"]) {
    anadir("1.4.1", "Enlaces sin subrayar frente al texto", "color-enlace", "color-texto", 3, ["enlace-subrayado"]);
  }

  // Varias comprobaciones pueden coincidir en los mismos colores: se cuentan una vez
  const vistos = new Set();
  return resultados.filter(({ id }) => !vistos.has(id) && vistos.add(id));
}

/** 2.5.8: botones, campos y casillas de al menos 24 px. No depende del modo. */
function comprobarObjetivos(r) {
  const objetivo = (nombre, valor, variables) => ({
    id: "2.5.8|" + nombre, modo: "claro", criterio: "2.5.8", nombre, valor,
    minimo: MINIMO_OBJETIVO, tipo: "px", cumple: valor >= MINIMO_OBJETIVO, variables
  });
  const alturaCampo = alturaControl(r, r["tamano-base"], r["campo-relleno-v"], r["campo-borde-grosor"]);
  return [
    objetivo("Altura del botón más pequeño", alturaBoton(r),
      ["boton-pequeno-relleno-v", "boton-relleno-v", "boton-grande-relleno-v"]),
    objetivo("Altura de los campos", alturaCampo, ["campo-relleno-v"]),
    objetivo("Tamaño de las casillas", r["control-tamano"], ["control-tamano"])
  ];
}

/** Todas las comprobaciones WCAG 2.2 AA de la plantilla, en sus modos. */
function comprobarPlantilla(plantilla) {
  return [
    ...modosPlantilla(plantilla).flatMap((modo) => comprobarColores(resolverPlantilla(plantilla, modo), modo)),
    ...comprobarObjetivos(resolverPlantilla(plantilla, "claro"))
  ];
}

/** Recomendaciones que NO son requisitos WCAG AA: no cuentan en la barra. */
function avisosPlantilla(plantilla) {
  const r = resolverPlantilla(plantilla, "claro");
  const avisos = [];
  if (!esTamanoRecomendado(r["tamano-base"])) {
    avisos.push("El texto base mide menos de 16 px: se recomiendan 16 px o más para leer con comodidad.");
  }
  if (r["interlineado"] < INTERLINEADO_RECOMENDADO) {
    avisos.push("El interlineado es menor de 1,5: se recomienda 1,5 para que el texto se lea mejor.");
  }
  if (r["ancho-linea"] > LINEA_RECOMENDADA) {
    avisos.push("Las líneas pueden pasar de 80 caracteres: cuesta más seguirlas (1.4.8, nivel AAA).");
  }
  if (r["foco-grosor"] < FOCO_RECOMENDADO) {
    avisos.push("El foco mide menos de 2 px: se recomiendan 2 px o más para que se vea bien (2.4.13, nivel AAA).");
  }
  if (r["corte-tablet"] >= r["corte-escritorio"]) {
    avisos.push("El corte de tablet debería ser menor que el de escritorio: ahora el diseño de tablet no se llega a ver.");
  }
  if (r["cabecera-fija"]) {
    avisos.push("Con la cabecera fija, comprueba con Tab que no tape el elemento que tiene el foco (2.4.11).");
  }
  for (const modo of modosPlantilla(plantilla)) {
    const colores = resolverPlantilla(plantilla, modo);
    if (!cumpleTextoNormal(ratioContraste(colores["boton-deshabilitado-texto"], colores["boton-deshabilitado-fondo"]))) {
      avisos.push("El botón deshabilitado tiene poco contraste en modo " + modo + ". WCAG no lo exige, pero conviene que se pueda leer.");
    }
  }
  return avisos;
}

/* =========================================================
   3. Corregir
   Prueba valores, del más parecido al menos parecido, y se
   queda con el primero que arregla el fallo sin crear otros.
   ========================================================= */

/** Copia de la plantilla con una variable cambiada. */
function cambiarVariable(plantilla, nombre, valor, modo) {
  const copia = copiarPlantilla(plantilla);
  destinoVariable(copia, nombre, modo)[nombre] = valor;
  return copia;
}

/** Valores que se pueden probar para una variable, del más parecido al menos parecido. */
function candidatos(variable, valor) {
  if (variable.tipo === "color") {
    return variantesDeLuz(valor);
  }
  if (variable.tipo === "casilla") {
    return [!valor];
  }
  const numeros = [];
  for (let numero = valor + variable.paso; numero <= variable.max; numero += variable.paso) {
    numeros.push(numero);
  }
  return numeros;
}

/** Ids de las comprobaciones que fallan. */
function idsFallos(plantilla) {
  return comprobarPlantilla(plantilla).filter(({ cumple }) => !cumple).map(({ id }) => id);
}

/**
 * Busca cómo corregir un fallo. Primero, un cambio que no cree fallos nuevos.
 * Si no existe, el que deje menos fallos, siempre que sean menos que antes.
 * Devuelve { plantilla, nombre, antes, despues } o null si no lo encuentra.
 */
function buscarCorreccion(plantilla, resultado) {
  const { id, modo, variables, tipo, minimo } = resultado;
  const r = resolverPlantilla(plantilla, modo);
  const fallosAntes = new Set(idsFallos(plantilla));
  let menosFallos = fallosAntes.size;
  let mejor = null;

  for (const nombre of variables) {
    const variable = VARIABLES[nombre];
    const otra = variables.find((otroNombre) => otroNombre !== nombre);
    for (const valor of candidatos(variable, r[nombre])) {
      const nueva = cambiarVariable(plantilla, nombre, valor, modo);
      // Filtro rápido: no revisa toda la plantilla si este par de colores sigue fallando
      if (tipo === "ratio" && variable.tipo === "color" &&
          ratioContraste(valor, resolverPlantilla(nueva, modo)[otra]) < minimo) {
        continue;
      }
      const fallos = idsFallos(nueva);
      if (fallos.includes(id)) {
        continue;
      }
      const correccion = { plantilla: nueva, nombre, antes: r[nombre], despues: valor };
      if (fallos.every((fallo) => fallosAntes.has(fallo))) {
        return correccion;
      }
      if (fallos.length < menosFallos) {
        menosFallos = fallos.length;
        mejor = correccion;
      }
    }
  }
  return mejor;
}

/** Corrige todos los fallos que puede. Devuelve { plantilla, cambios }. */
function corregirTodo(plantilla) {
  let actual = plantilla;
  let cambios = 0;
  const sinArreglo = new Set();
  for (;;) {
    const fallo = comprobarPlantilla(actual).find(({ id, cumple }) => !cumple && !sinArreglo.has(id));
    if (fallo === undefined) {
      return { plantilla: actual, cambios };
    }
    const correccion = buscarCorreccion(actual, fallo);
    if (correccion === null) {
      sinArreglo.add(fallo.id);
    } else {
      actual = correccion.plantilla;
      cambios++;
    }
  }
}

/* =========================================================
   4. Matriz de contraste
   ========================================================= */
const COLORES_MATRIZ = [
  "color-texto", "color-secundario", "color-enlace", "marca-primario", "marca-secundario", "marca-acento",
  "color-exito", "color-error", "color-aviso", "color-info"
];
const FONDOS_MATRIZ = ["color-fondo", "color-superficie", "color-alterna", "marca-primario", "marca-secundario", "marca-acento"];

/** Para qué sirve una combinación según su contraste. */
function usoContraste(ratio) {
  if (cumpleTextoNormal(ratio)) {
    return "Todo el texto";
  }
  return cumpleTextoGrande(ratio) ? "Texto grande y bordes" : "No usar";
}
