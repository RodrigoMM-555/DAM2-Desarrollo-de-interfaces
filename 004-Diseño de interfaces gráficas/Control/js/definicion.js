/* =========================================================
   rocodrigo | Creador de identidades · definición
   Lista de todo lo que se puede editar. De aquí salen el
   formulario, las variables CSS y la validación: para añadir
   una opción nueva se empieza por este archivo.

   De dónde sale el valor de una variable:
     valor          valor fijo de partida
     hereda         si no se cambia, usa el de otra variable
     calcula        si no se cambia, se calcula con otras
     calculaOscuro  igual, pero solo para el modo oscuro
   Niveles: marca -> fundamentos -> componentes y estructura.
   ========================================================= */
"use strict";

/* =========================================================
   1. Ayudas para escribir cada variable en una línea
   basico: true  -> se ve en el modo básico del editor
   css: false    -> no se exporta como variable CSS
   ========================================================= */
const defColor = (nombre, etiqueta, extra) => ({ nombre, etiqueta, tipo: "color", ...extra });
const defNumero = (nombre, etiqueta, min, max, extra) =>
  ({ nombre, etiqueta, tipo: "numero", min, max, paso: 1, unidad: "px", ...extra });
const defOpcion = (nombre, etiqueta, opciones, extra) => ({ nombre, etiqueta, tipo: "opcion", opciones, ...extra });
const defCasilla = (nombre, etiqueta, valor, si, no, extra) =>
  ({ nombre, etiqueta, tipo: "casilla", valor, si, no, ...extra });
const defTexto = (nombre, etiqueta, valor, extra) =>
  ({ nombre, etiqueta, tipo: "texto", valor, maximo: 120, css: false, ...extra });
const defImagen = (nombre, etiqueta) => ({ nombre, etiqueta, tipo: "imagen", valor: "", css: false, basico: true });

/* Opciones que se repiten: [valor CSS, texto que se ve] */
const FUENTES = [
  ['Ubuntu, "Segoe UI", Arial, sans-serif', "Ubuntu (rocodrigo)"],
  ["system-ui, sans-serif", "Fuente del sistema"],
  ["Arial, Helvetica, sans-serif", "Arial"],
  ["Verdana, Geneva, sans-serif", "Verdana"],
  ['"Trebuchet MS", Verdana, sans-serif', "Trebuchet"],
  ['Georgia, "Times New Roman", serif', "Georgia (con serifa)"],
  ['"Courier New", monospace', "Courier New (monoespaciada)"]
];
const PESOS = [["400", "Normal (400)"], ["500", "Medio (500)"], ["600", "Seminegrita (600)"], ["700", "Negrita (700)"]];
const SOMBRAS = [["none", "Ninguna"], ["var(--sombra-s)", "Pequeña"], ["var(--sombra-m)", "Media"], ["var(--sombra-l)", "Grande"]];
const MAYUSCULAS = [["none", "Como se escriban"], ["uppercase", "Todo en mayúsculas"]];
const ESTILOS_BORDE = [["solid", "Continuo"], ["dashed", "Rayas"], ["dotted", "Puntos"], ["double", "Doble"]];

/** Las cuatro esquinas de un elemento: todas heredan de su radio general. */
function defEsquinas(prefijo) {
  return [["si", "superior izquierda"], ["sd", "superior derecha"], ["id", "inferior derecha"], ["ii", "inferior izquierda"]]
    .map(([esquina, texto]) =>
      defNumero(prefijo + "-radio-" + esquina, "Esquina " + texto + " (px)", 0, 999, { hereda: prefijo + "-radio" }));
}

/* Variantes de botón. transparente: no tiene fondo hasta pasar el ratón,
   así que su texto se comprueba sobre los fondos de la página. */
const VARIANTES_BOTON = [
  { id: "primario", titulo: "Botón principal", transparente: false },
  { id: "secundario", titulo: "Botón secundario", transparente: false },
  { id: "peligro", titulo: "Botón de peligro", transparente: false },
  { id: "contorno", titulo: "Botón de contorno", transparente: true },
  { id: "texto", titulo: "Botón de texto", transparente: true }
];

/** Grupo de una variante con fondo. "color" es la variable de la que sale su fondo. */
function grupoBotonRelleno(id, titulo, color) {
  const n = "boton-" + id + "-";
  const principal = id === "primario";
  return {
    id: "boton-" + id, titulo, variables: [
      defColor(n + "fondo", "Fondo", { hereda: color, basico: true }),
      defColor(n + "texto", "Texto", { calcula: (v) => textoLegible(v(n + "fondo")), basico: true }),
      defColor(n + "borde", "Borde", { hereda: n + "fondo" }),
      defColor(n + "hover-fondo", "Fondo en hover", principal
        ? { hereda: "color-accion-hover", basico: true }
        : { calcula: (v) => alejarDe(v(n + "texto"), v(n + "fondo"), 0.2), basico: true }),
      defColor(n + "hover-texto", "Texto en hover", { calcula: (v) => textoLegible(v(n + "hover-fondo")) }),
      defColor(n + "activo-fondo", "Fondo al pulsar", principal
        ? { hereda: "color-accion-activa" }
        : { calcula: (v) => alejarDe(v(n + "texto"), v(n + "fondo"), 0.35) }),
      defColor(n + "activo-texto", "Texto al pulsar", { calcula: (v) => textoLegible(v(n + "activo-fondo")) })
    ]
  };
}

/** Grupo de una variante sin fondo (contorno y texto). */
function grupoBotonTransparente(id, titulo, fondoHover) {
  const n = "boton-" + id + "-";
  const borde = id === "contorno" ? [defColor(n + "borde", "Borde", { hereda: n + "texto" })] : [];
  return {
    id: "boton-" + id, titulo, variables: [
      defColor(n + "texto", "Texto", { hereda: "color-enlace", basico: true }),
      ...borde,
      defColor(n + "hover-fondo", "Fondo en hover", { hereda: fondoHover, basico: true }),
      defColor(n + "hover-texto", "Texto en hover", { calcula: (v) => textoLegible(v(n + "hover-fondo")) }),
      defColor(n + "activo-fondo", "Fondo al pulsar", {
        calcula: (v) => alejarDe(v(n + "hover-texto"), v(n + "hover-fondo"), 0.15)
      }),
      defColor(n + "activo-texto", "Texto al pulsar", { calcula: (v) => textoLegible(v(n + "activo-fondo")) })
    ]
  };
}

/**
 * Color de estado (éxito, error...) y su fondo suave.
 * "color" es el de partida: solo cambia si le falta contraste.
 * En oscuro parte del color claro, si se ha cambiado.
 */
function defEstado(nombre, etiqueta, color) {
  return [
    defColor(nombre, etiqueta, {
      calcula: (v) => ajustarContraste(color,
        [v("color-superficie"), v("color-fondo"), mezclar(color, v("color-superficie"), 0.06)], 4.6),
      calculaOscuro: (v, claro = color) => ajustarContraste(claro, [v("color-superficie"), v("color-fondo")], 6),
      basico: true
    }),
    defColor(nombre + "-fondo", etiqueta + ": fondo suave", {
      calcula: (v) => mezclar(v(nombre), v("color-superficie"), 0.06)
    })
  ];
}

/* =========================================================
   2. Todo lo que se puede editar: bloques -> grupos -> variables
   En calcula, v("nombre") devuelve el valor de otra variable.
   En calculaOscuro, además, "claro" es el valor fijado en modo
   claro (undefined si es automático).
   ========================================================= */
const BLOQUES = [
  {
    titulo: "Marca",
    grupos: [
      {
        id: "marca", titulo: "Nombre y logotipo", variables: [
          defTexto("marca-nombre", "Nombre de la marca", "rocodrigo", { basico: true }),
          defTexto("marca-eslogan", "Eslogan", "Diseñar. Conectar. Construir.", { basico: true }),
          defImagen("logo-claro", "Logotipo para fondos claros"),
          defImagen("logo-oscuro", "Logotipo para fondos oscuros"),
          defNumero("logo-alto", "Alto del logotipo en la cabecera (px)", 16, 160, { valor: 40 }),
          defNumero("logo-minimo", "Ancho mínimo del logotipo (px)", 16, 400, { valor: 96 }),
          defNumero("logo-margen", "Margen de seguridad del logotipo (px)", 0, 100, { valor: 16 })
        ]
      },
      {
        id: "colores-marca", titulo: "Colores de marca", variables: [
          defColor("marca-primario", "Principal", { valor: "#31817B", basico: true }),
          defColor("marca-secundario", "Secundario", { valor: "#702B3D", basico: true }),
          defColor("marca-acento", "Acento", { valor: "#F8CF69", basico: true })
        ]
      },
      {
        id: "voz", titulo: "Tono de voz", variables: [
          defTexto("voz-tono", "Cómo habla la marca", "Cercana, clara y directa. Tutea y va al grano.", { maximo: 400, basico: true }),
          defTexto("voz-hacer", "Qué decir", "Frases cortas, verbos de acción y soluciones concretas.", { maximo: 400 }),
          defTexto("voz-evitar", "Qué evitar", "Tecnicismos, culpar a quien usa la web y mensajes vagos como «Error».", { maximo: 400 }),
          defTexto("voz-boton", "Ejemplo de botón", "Empezar ahora", { basico: true }),
          defTexto("voz-error", "Ejemplo de error", "Escribe un correo completo, por ejemplo ana@ejemplo.com."),
          defTexto("voz-exito", "Ejemplo de éxito", "Cambios guardados correctamente.")
        ]
      }
    ]
  },
  {
    titulo: "Fundamentos",
    grupos: [
      {
        id: "colores", titulo: "Colores de la interfaz", variables: [
          defColor("color-fondo", "Fondo de la página", {
            calcula: (v) => mezclar(v("marca-primario"), "#FFFFFF", 0.09), basico: true,
            calculaOscuro: (v) => mezclar(v("marca-primario"), "#0E1116", 0.08)
          }),
          defColor("color-superficie", "Superficie", {
            valor: "#FFFFFF", basico: true, calculaOscuro: (v) => mezclar(v("marca-primario"), "#1A1F27", 0.08)
          }),
          defColor("color-alterna", "Fondo alternativo", { calcula: (v) => mezclar(v("marca-primario"), v("color-fondo"), 0.08) }),
          defColor("color-texto", "Texto", { valor: "#172033", basico: true, calculaOscuro: () => "#F1F4F6" }),
          defColor("color-titulos", "Títulos", { hereda: "color-texto", basico: true }),
          defColor("color-secundario", "Texto secundario", {
            calcula: (v) => ajustarContraste("#5B6678", [v("color-superficie"), v("color-fondo"), v("color-alterna")], 4.5),
            calculaOscuro: () => "#B4BDC8", basico: true
          }),
          defColor("color-enlace", "Enlaces", {
            calcula: (v) => ajustarContraste(mezclar("#000000", v("marca-primario"), 0.35),
              [v("color-fondo"), v("color-superficie"), v("color-alterna")], 5),
            calculaOscuro: (v) => ajustarContraste(v("marca-primario"),
              [v("color-fondo"), v("color-superficie"), v("color-alterna")], 5),
            basico: true
          }),
          defColor("color-enlace-hover", "Enlaces en hover", { hereda: "color-texto" }),
          defColor("color-linea", "Líneas decorativas", { calcula: (v) => mezclar(v("color-texto"), v("color-superficie"), 0.18) }),
          defColor("color-accion", "Acción principal", {
            hereda: "marca-primario",
            calculaOscuro: (v) => ajustarContraste(v("marca-primario"), [v("color-fondo"), v("color-superficie")], 4.5)
          }),
          defColor("color-accion-hover", "Acción en hover", {
            calcula: (v) => alejarDe(textoLegible(v("color-accion")), v("color-accion"), 0.35)
          }),
          defColor("color-accion-activa", "Acción al pulsar", { hereda: "marca-secundario" })
        ]
      },
      {
        id: "estados", titulo: "Colores de estado", variables: [
          ...defEstado("color-exito", "Éxito", "#28744D"),
          ...defEstado("color-error", "Error", "#B34B43"),
          ...defEstado("color-aviso", "Aviso", "#80560A"),
          ...defEstado("color-info", "Información", "#1F5F8B")
        ]
      },
      {
        id: "tipografia", titulo: "Tipografía", variables: [
          defOpcion("fuente-texto", "Fuente del texto", FUENTES, { valor: FUENTES[0][0], basico: true }),
          defOpcion("fuente-titulos", "Fuente de los títulos", FUENTES, { hereda: "fuente-texto", basico: true }),
          defOpcion("fuente-codigo", "Fuente del código", FUENTES, { valor: FUENTES[6][0] }),
          defNumero("tamano-base", "Texto base (px)", 10, 40, { valor: 16, basico: true }),
          defNumero("tamano-pequeno", "Texto pequeño (px)", 8, 32, { valor: 14, basico: true }),
          defNumero("tamano-h1", "Título 1 (px)", 16, 96, { valor: 36, basico: true }),
          defNumero("tamano-h2", "Título 2 (px)", 14, 72, { valor: 24, basico: true }),
          defNumero("tamano-h3", "Título 3 (px)", 12, 60, { valor: 20 }),
          defNumero("tamano-h4", "Título 4 (px)", 12, 48, { valor: 18 }),
          defNumero("tamano-h5", "Título 5 (px)", 10, 40, { valor: 16 }),
          defNumero("tamano-h6", "Título 6 (px)", 10, 40, { valor: 14 }),
          defNumero("interlineado", "Interlineado del texto", 1, 3, { valor: 1.5, paso: 0.1, unidad: "", basico: true }),
          defNumero("interlineado-titulos", "Interlineado de los títulos", 1, 2, { valor: 1.2, paso: 0.1, unidad: "" }),
          defOpcion("peso-titulos", "Peso de los títulos", PESOS, { valor: "700", basico: true }),
          defOpcion("titulos-mayusculas", "Mayúsculas en los títulos", MAYUSCULAS, { valor: "none" }),
          defNumero("espaciado-letras", "Espacio entre letras del texto (em)", -0.05, 0.3, { valor: 0, paso: 0.01, unidad: "em" }),
          defNumero("espaciado-titulos", "Espacio entre letras de los títulos (em)", -0.1, 0.3, { valor: 0, paso: 0.01, unidad: "em" }),
          defNumero("ancho-linea", "Ancho máximo de línea (caracteres)", 30, 120, { valor: 70, unidad: "ch" }),
          defCasilla("enlace-subrayado", "Subrayar los enlaces", true, "underline", "none", { basico: true })
        ]
      },
      {
        id: "espaciado", titulo: "Escala de espaciado", variables: [
          defNumero("espacio-xs", "XS (px)", 0, 40, { valor: 4 }),
          defNumero("espacio-s", "S (px)", 0, 60, { valor: 8, basico: true }),
          defNumero("espacio-m", "M (px)", 0, 80, { valor: 16, basico: true }),
          defNumero("espacio-l", "L (px)", 0, 100, { valor: 24, basico: true }),
          defNumero("espacio-xl", "XL (px)", 0, 140, { valor: 40 }),
          defNumero("espacio-xxl", "XXL (px)", 0, 200, { valor: 64 })
        ]
      },
      {
        id: "formas", titulo: "Formas, bordes y sombras", variables: [
          defNumero("radio-s", "Radio pequeño (px)", 0, 999, { valor: 6 }),
          defNumero("radio-m", "Radio medio (px)", 0, 999, { valor: 10, basico: true, ayuda: "Con 999 queda en forma de píldora." }),
          defNumero("radio-l", "Radio grande (px)", 0, 999, { valor: 16, basico: true }),
          defNumero("borde-grosor", "Grosor de los bordes (px)", 1, 8, { valor: 2, basico: true }),
          defOpcion("borde-estilo", "Estilo de los bordes", ESTILOS_BORDE, { valor: "solid" }),
          defOpcion("sombra-estilo", "Tipo de sombra", [["difusa", "Difusa"], ["dura", "Dura, sin difuminar"]],
            { valor: "difusa", css: false, basico: true }),
          defColor("sombra-color", "Color de la sombra", { valor: "#172033", css: false, calculaOscuro: () => "#000000" }),
          defNumero("sombra-opacidad", "Opacidad de la sombra (%)", 0, 100, { valor: 18, unidad: "%", css: false })
        ]
      },
      {
        id: "foco", titulo: "Foco", variables: [
          defColor("foco-color", "Color del foco", { hereda: "color-enlace", basico: true }),
          defNumero("foco-grosor", "Grosor (px)", 1, 10, { valor: 3, basico: true }),
          defNumero("foco-separacion", "Separación (px)", 0, 10, { valor: 3 })
        ]
      },
      {
        id: "movimiento", titulo: "Movimiento", variables: [
          defNumero("duracion", "Duración de los cambios (ms)", 0, 1000, { valor: 150, paso: 10, unidad: "ms", basico: true }),
          defOpcion("curva", "Ritmo",
            [["ease", "Suave"], ["linear", "Constante"], ["ease-out", "Frena al final"], ["ease-in-out", "Suave al empezar y al acabar"]],
            { valor: "ease" })
        ]
      },
      {
        id: "imagenes", titulo: "Iconos e imágenes", variables: [
          defNumero("icono-tamano", "Tamaño de los iconos (px)", 12, 64, { valor: 24, basico: true }),
          defNumero("icono-grosor", "Grosor del trazo de los iconos", 1, 4, { valor: 2, paso: 0.5, unidad: "" }),
          defOpcion("imagen-proporcion", "Proporción de las imágenes",
            [["16 / 9", "16:9"], ["4 / 3", "4:3"], ["1 / 1", "Cuadrada"], ["3 / 4", "Vertical 3:4"]], { valor: "16 / 9", basico: true }),
          defOpcion("imagen-filtro", "Filtro de las imágenes",
            [["none", "Ninguno"], ["grayscale(1)", "Blanco y negro"], ["sepia(0.6)", "Sepia"], ["saturate(1.4)", "Colores vivos"]], { valor: "none" }),
          defNumero("imagen-radio", "Radio de las imágenes (px)", 0, 999, { hereda: "radio-m" }),
          defOpcion("pie-foto-alineacion", "Alineación del pie de foto", [["left", "Izquierda"], ["center", "Centro"]], { valor: "left" })
        ]
      }
    ]
  },
  {
    titulo: "Componentes",
    grupos: [
      {
        id: "botones", titulo: "Botones: forma, tamaños y efectos", variables: [
          defNumero("boton-relleno-v", "Relleno vertical (px)", 0, 40, { valor: 10, basico: true }),
          defNumero("boton-relleno-h", "Relleno horizontal (px)", 0, 60, { valor: 18, basico: true }),
          defNumero("boton-radio", "Radio (px)", 0, 999, { hereda: "radio-m", basico: true, ayuda: "Con 999 queda en forma de píldora." }),
          ...defEsquinas("boton"),
          defNumero("boton-borde-grosor", "Grosor del borde (px)", 0, 8, { hereda: "borde-grosor" }),
          defOpcion("boton-peso", "Peso del texto", PESOS, { valor: "700" }),
          defOpcion("boton-mayusculas", "Mayúsculas", MAYUSCULAS, { valor: "none" }),
          defNumero("boton-pequeno-texto", "Pequeño: texto (px)", 8, 32, { hereda: "tamano-pequeno" }),
          defNumero("boton-pequeno-relleno-v", "Pequeño: relleno vertical (px)", 0, 40, { valor: 5 }),
          defNumero("boton-pequeno-relleno-h", "Pequeño: relleno horizontal (px)", 0, 60, { valor: 12 }),
          defNumero("boton-grande-texto", "Grande: texto (px)", 10, 40, { valor: 18 }),
          defNumero("boton-grande-relleno-v", "Grande: relleno vertical (px)", 0, 60, { valor: 14 }),
          defNumero("boton-grande-relleno-h", "Grande: relleno horizontal (px)", 0, 80, { valor: 26 }),
          defOpcion("boton-sombra", "Sombra", SOMBRAS, { valor: "none" }),
          defOpcion("boton-hover-sombra", "Sombra en hover", SOMBRAS, { hereda: "boton-sombra" }),
          defNumero("boton-hover-elevacion", "Elevación en hover (px)", 0, 12, { valor: 0 }),
          defNumero("boton-hover-escala", "Escala en hover", 0.9, 1.2, { valor: 1, paso: 0.01, unidad: "" }),
          defOpcion("boton-activo-sombra", "Sombra al pulsar", SOMBRAS, { valor: "none" }),
          defNumero("boton-activo-elevacion", "Elevación al pulsar (px)", 0, 12, { valor: 0 }),
          defNumero("boton-activo-escala", "Escala al pulsar", 0.8, 1.1, { valor: 1, paso: 0.01, unidad: "" }),
          defOpcion("boton-foco-sombra", "Sombra con el foco", SOMBRAS, { hereda: "boton-sombra" }),
          defColor("boton-deshabilitado-fondo", "Deshabilitado: fondo", {
            valor: "#E3E8E8", calculaOscuro: (v) => mezclar(v("color-texto"), v("color-superficie"), 0.12)
          }),
          defColor("boton-deshabilitado-texto", "Deshabilitado: texto", { hereda: "color-secundario" })
        ]
      },
      grupoBotonRelleno("primario", "Botón principal", "color-accion"),
      grupoBotonRelleno("secundario", "Botón secundario", "marca-secundario"),
      grupoBotonRelleno("peligro", "Botón de peligro", "color-error"),
      grupoBotonTransparente("contorno", "Botón de contorno", "color-enlace"),
      grupoBotonTransparente("texto", "Botón de texto", "color-alterna"),
      {
        id: "formularios", titulo: "Formularios", variables: [
          defColor("campo-fondo", "Fondo de los campos", { hereda: "color-superficie", basico: true }),
          defColor("campo-texto", "Texto de los campos", { calcula: (v) => ajustarContraste(v("color-texto"), [v("campo-fondo")], 4.5) }),
          defColor("campo-borde", "Borde de los campos", {
            calcula: (v) => ajustarContraste(v("color-accion"), [v("color-superficie"), v("color-fondo"), v("color-alterna")], 3),
            basico: true
          }),
          defColor("campo-borde-hover", "Borde en hover", { hereda: "color-enlace" }),
          defNumero("campo-borde-grosor", "Grosor del borde (px)", 1, 8, { hereda: "borde-grosor" }),
          defNumero("campo-relleno-v", "Relleno vertical (px)", 0, 40, { hereda: "boton-relleno-v", basico: true }),
          defNumero("campo-relleno-h", "Relleno horizontal (px)", 0, 60, { valor: 12 }),
          defNumero("campo-radio", "Radio (px)", 0, 999, { hereda: "radio-m", basico: true }),
          ...defEsquinas("campo"),
          defOpcion("campo-etiqueta-peso", "Peso de las etiquetas", PESOS, { valor: "700" }),
          defNumero("campo-separacion", "Espacio entre campos (px)", 0, 80, { hereda: "espacio-m" }),
          defColor("control-color", "Casillas, interruptores y rangos", {
            calcula: (v) => ajustarContraste(v("color-accion"), [v("color-superficie"), v("color-fondo")], 3)
          }),
          defNumero("control-tamano", "Tamaño de las casillas (px)", 12, 48, { valor: 24 })
        ]
      },
      {
        id: "tarjetas", titulo: "Tarjetas", variables: [
          defColor("tarjeta-fondo", "Fondo", { hereda: "color-superficie", basico: true }),
          defColor("tarjeta-borde", "Color del borde", { hereda: "color-linea" }),
          defNumero("tarjeta-borde-grosor", "Grosor del borde (px)", 0, 8, { valor: 0 }),
          defNumero("tarjeta-relleno", "Relleno (px)", 0, 100, { hereda: "espacio-l", basico: true }),
          defNumero("tarjeta-radio", "Radio (px)", 0, 999, { hereda: "radio-l", basico: true }),
          ...defEsquinas("tarjeta"),
          defOpcion("tarjeta-sombra", "Sombra", SOMBRAS, { valor: "var(--sombra-s)", basico: true }),
          defColor("tarjeta-hover-fondo", "Fondo en hover", { hereda: "tarjeta-fondo" }),
          defOpcion("tarjeta-hover-sombra", "Sombra en hover", SOMBRAS, { valor: "var(--sombra-m)" }),
          defNumero("tarjeta-hover-elevacion", "Elevación en hover (px)", 0, 20, { valor: 2 })
        ]
      },
      {
        id: "articulos", titulo: "Artículos", variables: [
          defColor("articulo-fondo", "Fondo", { hereda: "color-superficie", basico: true }),
          defColor("articulo-borde", "Color del borde", { hereda: "color-linea" }),
          defNumero("articulo-borde-grosor", "Grosor del borde (px)", 0, 8, { valor: 0 }),
          defNumero("articulo-relleno", "Relleno (px)", 0, 100, { hereda: "espacio-l", basico: true }),
          defNumero("articulo-radio", "Radio (px)", 0, 999, { hereda: "radio-l" }),
          defNumero("articulo-parrafos", "Espacio entre párrafos (px)", 0, 80, { hereda: "espacio-m" })
        ]
      },
      {
        id: "contenido", titulo: "Listas, citas, código y etiquetas", variables: [
          defNumero("lista-sangria", "Sangría de las listas (px)", 16, 80, { valor: 24 }),
          defNumero("lista-separacion", "Espacio entre elementos (px)", 0, 40, { hereda: "espacio-xs" }),
          defColor("cita-borde", "Línea de las citas", { hereda: "marca-acento" }),
          defNumero("cita-grosor", "Grosor de la línea de las citas (px)", 0, 16, { valor: 4 }),
          defColor("codigo-fondo", "Fondo del código", { hereda: "color-alterna" }),
          defColor("codigo-texto", "Texto del código", { calcula: (v) => textoLegible(v("codigo-fondo")) }),
          defColor("insignia-fondo", "Fondo de las etiquetas", { hereda: "marca-acento", basico: true }),
          defColor("insignia-texto", "Texto de las etiquetas", { calcula: (v) => textoLegible(v("insignia-fondo")) }),
          defNumero("insignia-radio", "Radio de las etiquetas (px)", 0, 999, { valor: 999 }),
          defColor("avatar-fondo", "Fondo de los avatares", { hereda: "marca-secundario" }),
          defColor("avatar-texto", "Texto de los avatares", { calcula: (v) => textoLegible(v("avatar-fondo")) }),
          defNumero("avatar-tamano", "Tamaño de los avatares (px)", 24, 120, { valor: 48 }),
          defNumero("avatar-radio", "Radio de los avatares (px)", 0, 999, { valor: 999 }),
          defColor("separador-color", "Color de los separadores", { hereda: "color-linea" }),
          defNumero("separador-grosor", "Grosor de los separadores (px)", 1, 12, { valor: 1 })
        ]
      },
      {
        id: "tablas", titulo: "Tablas", variables: [
          defColor("tabla-fondo", "Fondo", { hereda: "color-superficie" }),
          defColor("tabla-cabecera-fondo", "Fondo de la cabecera", { hereda: "color-alterna", basico: true }),
          defColor("tabla-cabecera-texto", "Texto de la cabecera", { calcula: (v) => textoLegible(v("tabla-cabecera-fondo")) }),
          defColor("tabla-fila-alterna", "Fondo de las filas pares", { hereda: "tabla-fondo" }),
          defColor("tabla-fila-hover", "Fondo de la fila en hover", { hereda: "color-alterna" }),
          defColor("tabla-linea", "Líneas", { hereda: "color-linea" }),
          defNumero("tabla-relleno", "Relleno de las celdas (px)", 0, 40, { valor: 12, basico: true })
        ]
      },
      {
        id: "navegacion", titulo: "Migas, paginación, pestañas y acordeón", variables: [
          defColor("paginacion-actual-fondo", "Página actual: fondo", { hereda: "color-accion" }),
          defColor("paginacion-actual-texto", "Página actual: texto", { calcula: (v) => textoLegible(v("paginacion-actual-fondo")) }),
          defColor("pestana-activa", "Pestaña activa", { hereda: "color-enlace" }),
          defNumero("pestana-grosor", "Línea de la pestaña activa (px)", 1, 8, { valor: 3 }),
          defColor("acordeon-fondo", "Fondo del acordeón", { hereda: "color-superficie" }),
          defNumero("acordeon-relleno", "Relleno del acordeón (px)", 4, 60, { hereda: "espacio-m" }),
          defNumero("acordeon-radio", "Radio del acordeón (px)", 0, 999, { hereda: "radio-m" })
        ]
      },
      {
        id: "mensajes", titulo: "Alertas, ventanas y progreso", variables: [
          defNumero("alerta-relleno", "Relleno de las alertas (px)", 0, 60, { hereda: "espacio-m" }),
          defNumero("alerta-radio", "Radio de las alertas (px)", 0, 999, { hereda: "radio-s" }),
          defNumero("alerta-grosor", "Línea lateral de las alertas (px)", 0, 16, { valor: 5 }),
          defColor("modal-fondo", "Fondo de la ventana modal", { hereda: "color-superficie" }),
          defNumero("modal-ancho", "Ancho de la ventana modal (px)", 240, 1000, { valor: 480 }),
          defNumero("modal-relleno", "Relleno de la ventana modal (px)", 0, 100, { hereda: "espacio-l" }),
          defNumero("modal-radio", "Radio de la ventana modal (px)", 0, 80, { valor: 16 }),
          defOpcion("modal-sombra", "Sombra de la ventana modal", SOMBRAS, { valor: "var(--sombra-l)" }),
          defNumero("modal-velo", "Oscurecer la página detrás (%)", 0, 100, { valor: 60, unidad: "%" }),
          defColor("tooltip-fondo", "Fondo del tooltip", { hereda: "color-texto" }),
          defColor("tooltip-texto", "Texto del tooltip", { calcula: (v) => textoLegible(v("tooltip-fondo")) }),
          defColor("progreso-fondo", "Fondo del progreso", { hereda: "color-alterna" }),
          defColor("progreso-color", "Color del progreso y la carga", {
            calcula: (v) => ajustarContraste(v("color-accion"), [v("progreso-fondo"), v("color-superficie")], 3)
          }),
          defNumero("progreso-alto", "Alto de la barra de progreso (px)", 4, 40, { valor: 12 }),
          defNumero("vacio-relleno", "Relleno del estado vacío (px)", 0, 140, { hereda: "espacio-xl" })
        ]
      }
    ]
  },
  {
    titulo: "Estructura y responsive",
    grupos: [
      {
        id: "cabecera", titulo: "Cabecera y menú", variables: [
          defColor("cabecera-fondo", "Fondo de la cabecera", { calcula: (v) => mezclar("#000000", v("marca-primario"), 0.35), basico: true }),
          defColor("cabecera-texto", "Texto de la cabecera", { calcula: (v) => textoLegible(v("cabecera-fondo")), basico: true }),
          defNumero("cabecera-relleno", "Relleno vertical (px)", 0, 80, { hereda: "espacio-m" }),
          defCasilla("cabecera-fija", "Fijar arriba al desplazarse", false, "sticky", "static"),
          defColor("menu-hover-fondo", "Menú en hover: fondo", { calcula: (v) => alejarDe(v("cabecera-texto"), v("cabecera-fondo"), 0.25) }),
          defColor("menu-hover-texto", "Menú en hover: texto", { calcula: (v) => textoLegible(v("menu-hover-fondo")) }),
          defNumero("menu-hueco", "Espacio entre enlaces del menú (px)", 0, 60, { hereda: "espacio-s" })
        ]
      },
      {
        id: "hero", titulo: "Portada (hero)", variables: [
          defColor("hero-fondo", "Fondo", { hereda: "color-alterna", basico: true }),
          defColor("hero-texto", "Texto", { calcula: (v) => textoLegible(v("hero-fondo")), basico: true }),
          defNumero("hero-relleno", "Relleno vertical (px)", 0, 240, { valor: 96 }),
          defOpcion("hero-alineacion", "Alineación", [["left", "Izquierda"], ["center", "Centro"]], { valor: "left", basico: true })
        ]
      },
      {
        id: "secciones", titulo: "Secciones", variables: [
          defNumero("seccion-relleno", "Relleno vertical (px)", 0, 200, { hereda: "espacio-xxl", basico: true }),
          defColor("seccion-alterna-fondo", "Fondo de las secciones alternas", { hereda: "color-alterna", basico: true }),
          defNumero("seccion-linea", "Línea entre secciones (px)", 0, 8, { valor: 0 })
        ]
      },
      {
        id: "lateral", titulo: "Columna lateral (aside)", variables: [
          defColor("lateral-fondo", "Fondo", { hereda: "color-superficie" }),
          defNumero("lateral-ancho", "Ancho en escritorio (px)", 160, 480, { valor: 280 }),
          defNumero("lateral-relleno", "Relleno (px)", 0, 100, { hereda: "espacio-l" }),
          defNumero("lateral-radio", "Radio (px)", 0, 999, { hereda: "radio-l" }),
          defOpcion("lateral-lado", "Posición", [["derecha", "Derecha"], ["izquierda", "Izquierda"]], { valor: "derecha", css: false })
        ]
      },
      {
        id: "pie", titulo: "Pie de página", variables: [
          defColor("pie-fondo", "Fondo", { hereda: "cabecera-fondo", basico: true }),
          defColor("pie-texto", "Texto", { calcula: (v) => textoLegible(v("pie-fondo")), basico: true }),
          defNumero("pie-relleno", "Relleno vertical (px)", 0, 140, { hereda: "espacio-xl" })
        ]
      },
      {
        id: "responsive", titulo: "Responsive y modo oscuro", variables: [
          defNumero("ancho-maximo", "Ancho máximo del contenido (px)", 600, 1920, { valor: 1200, basico: true }),
          defNumero("corte-tablet", "Tablet desde (px)", 400, 1000, { valor: 640, css: false }),
          defNumero("corte-escritorio", "Escritorio desde (px)", 700, 1800, { valor: 1024, css: false }),
          defNumero("columnas-tablet", "Columnas en tablet", 1, 4, { valor: 2, unidad: "" }),
          defNumero("columnas-escritorio", "Columnas en escritorio", 1, 6, { valor: 3, unidad: "", basico: true }),
          defNumero("rejilla-hueco", "Espacio entre columnas (px)", 0, 100, { hereda: "espacio-l" }),
          defNumero("titulos-movil", "Títulos en móvil (% del tamaño)", 50, 100, { valor: 75, unidad: "%", css: false }),
          defNumero("secciones-movil", "Relleno de las secciones en móvil (%)", 20, 100, { valor: 60, unidad: "%", css: false }),
          defCasilla("menu-movil", "Menú desplegable en móvil", true, "", "", { css: false, basico: true }),
          defOpcion("modo-oscuro", "Modo oscuro",
            [["sistema", "Según el dispositivo"], ["manual", "Solo con data-tema=\"oscuro\""], ["no", "Sin modo oscuro"]],
            { valor: "sistema", css: false, basico: true })
        ]
      }
    ]
  }
];

/* =========================================================
   3. Acceso rápido
   ========================================================= */
const GRUPOS = BLOQUES.flatMap((bloque) => bloque.grupos);

// { "color-fondo": { nombre, etiqueta, tipo... }, ... }
const VARIABLES = Object.fromEntries(
  GRUPOS.flatMap((grupo) => grupo.variables).map((variable) => [variable.nombre, variable])
);

/** Indica si una variable puede quedarse vacía (valor automático) en un modo. */
function admiteAutomatico(variable, modo) {
  return variable.hereda !== undefined || variable.calcula !== undefined ||
    (modo === "oscuro" && variable.tipo === "color");
}
