/* =========================================================
   rocodrigo | Creador de identidades · generador de CSS
   Convierte una plantilla en código CSS. No usa el DOM.
   La vista previa y el archivo exportado usan el mismo CSS.
   ========================================================= */
"use strict";

/* =========================================================
   1. Valores y variables CSS
   ========================================================= */

/** Quita decimales sobrantes: 0.333333 -> 0.3333. */
function recortar(numero) {
  return Number(numero.toFixed(4));
}

/** px -> rem (16 px = 1 rem), para respetar el tamaño de letra del usuario (1.4.4). */
function enRem(px) {
  return recortar(px / 16) + "rem";
}

/** Valor CSS de una variable: 16 px -> "1rem", casilla -> su texto CSS, "#FFF000" -> igual. */
function valorCss(variable, valor) {
  if (variable.tipo === "casilla") {
    return valor ? variable.si : variable.no;
  }
  if (variable.tipo === "numero") {
    return variable.unidad === "px" ? enRem(valor) : valor + variable.unidad;
  }
  return String(valor);
}

/**
 * Tamaño fluido con clamp(): crece de móvil (320 px) al ancho de escritorio.
 * porcentaje = tamaño en móvil respecto al de escritorio.
 * La parte en rem hace que también crezca con el zoom.
 */
function tamanoFluido(px, porcentaje, anchoEscritorio) {
  const minimo = px * porcentaje / 100;
  if (minimo === px) {
    return enRem(px);
  }
  const pendiente = (px - minimo) / (anchoEscritorio - 320);
  return "clamp(" + enRem(minimo) + ", " + enRem(minimo - pendiente * 320) + " + " +
    recortar(pendiente * 100) + "vw, " + enRem(px) + ")";
}

/** Valor de una variable en el CSS. Si hereda, escribe var(--otra) en vez de repetir el valor. */
function declaracion(plantilla, variable, modo, resueltos) {
  const { nombre, hereda } = variable;
  const cambiada = Object.hasOwn(destinoVariable(plantilla, nombre, modo), nombre);
  const propiaDeOscuro = modo === "oscuro" && variable.calculaOscuro !== undefined;
  if (hereda !== undefined && !cambiada && !propiaDeOscuro) {
    return "var(--" + hereda + ")";
  }
  return valorCss(variable, resueltos[nombre]);
}

/** Las tres sombras. Las duras no se difuminan y se desplazan en diagonal. */
function sombrasCss(r) {
  const { r: rojo, g, b } = hexARgb(r["sombra-color"]);
  const color = "rgb(" + rojo + " " + g + " " + b + " / " + r["sombra-opacidad"] + "%)";
  const dura = r["sombra-estilo"] === "dura";
  return {
    "sombra-s": (dura ? "2px 2px 0 " : "0 1px 3px ") + color,
    "sombra-m": (dura ? "4px 4px 0 " : "0 4px 12px ") + color,
    "sombra-l": (dura ? "8px 8px 0 " : "0 12px 32px ") + color
  };
}

/** Todas las variables CSS de un modo: { nombre: valor }. */
function variablesModo(plantilla, modo) {
  const resueltos = resolverPlantilla(plantilla, modo);
  const variables = {};
  for (const variable of Object.values(VARIABLES)) {
    if (variable.css !== false) {
      variables[variable.nombre] = declaracion(plantilla, variable, modo, resueltos);
    }
  }
  for (const marca of ["primario", "secundario", "acento"]) {
    for (const { nivel, hex } of generarTonos(resueltos["marca-" + marca])) {
      variables[marca + "-" + nivel] = hex;
    }
  }
  for (const nivel of ["h1", "h2", "h3"]) {
    variables["tamano-" + nivel] = tamanoFluido(resueltos["tamano-" + nivel], resueltos["titulos-movil"], resueltos["corte-escritorio"]);
  }
  for (const nombre of ["seccion-relleno", "hero-relleno"]) {
    variables[nombre] = tamanoFluido(resueltos[nombre], resueltos["secciones-movil"], resueltos["corte-escritorio"]);
  }
  Object.assign(variables, sombrasCss(resueltos));
  // Para mostrar una imagen solo en un modo, como los logotipos
  variables["ver-en-claro"] = modo === "claro" ? "inline-block" : "none";
  variables["ver-en-oscuro"] = modo === "oscuro" ? "inline-block" : "none";
  return variables;
}

/** Líneas "--nombre: valor;" con la sangría indicada. */
function lineasVariables(variables, sangria) {
  return Object.keys(variables)
    .map((nombre) => sangria + "--" + nombre + ": " + variables[nombre] + ";")
    .join("\n");
}

/** Solo las variables: :root y, si hay modo oscuro, lo que cambia en él. */
function generarVariablesCss(plantilla) {
  const claro = variablesModo(plantilla, "claro");
  let css = `:root {
  color-scheme: light;
${lineasVariables(claro, "  ")}
}
`;
  if (!modosPlantilla(plantilla).includes("oscuro")) {
    return css;
  }

  const oscuro = variablesModo(plantilla, "oscuro");
  const cambios = Object.fromEntries(
    Object.entries(oscuro).filter(([nombre, valor]) => valor !== claro[nombre])
  );
  css += `
/* Modo oscuro: <html data-tema="oscuro"> */
:root[data-tema="oscuro"] {
  color-scheme: dark;
${lineasVariables(cambios, "  ")}
}
`;
  if (resolverPlantilla(plantilla, "claro")["modo-oscuro"] === "sistema") {
    css += `
/* Modo oscuro del dispositivo. Con <html data-tema="claro"> no se aplica */
@media (prefers-color-scheme: dark) {
  :root:not([data-tema="claro"]) {
    color-scheme: dark;
${lineasVariables(cambios, "    ")}
  }
}
`;
  }
  return css;
}

/* =========================================================
   2. Partes del CSS que se repiten
   ========================================================= */

/** border-radius con las cuatro esquinas de un elemento. */
function esquinasCss(prefijo) {
  return ["si", "sd", "id", "ii"].map((esquina) => "var(--" + prefijo + "-radio-" + esquina + ")").join(" ");
}

/** Colores de una variante de botón en sus tres estados. */
function botonCss({ id, transparente }) {
  const selector = id === "primario" ? ".boton, button:not([class])" : ".boton-" + id;
  const conEstado = (estado) => selector.split(", ").map((parte) => parte + estado).join(", ");
  const n = "--boton-" + id + "-";
  const borde = id === "texto" ? "transparent" : `var(${n}borde)`;
  // Las variantes con fondo usan su color de borde solo en estado normal
  return `${selector} {
  color: var(${n}texto);
  background: ${transparente ? "transparent" : `var(${n}fondo)`};
  border-color: ${borde};
}

${conEstado(":hover")} {
  color: var(${n}hover-texto);
  background: var(${n}hover-fondo);
  border-color: var(${n}hover-fondo);
}

${conEstado(":active")} {
  color: var(${n}activo-texto);
  background: var(${n}activo-fondo);
  border-color: var(${n}activo-fondo);
}`;
}

/** Colores de una alerta. */
function alertaCss(estado) {
  return `.alerta-${estado} {
  background: var(--color-${estado}-fondo);
  border-color: var(--color-${estado});
}

.alerta-${estado} strong { color: var(--color-${estado}); }`;
}

/* =========================================================
   3. Estilos, por partes
   ========================================================= */

function cssBase() {
  return `/* ---------- Base ---------- */
*, *::before, *::after { box-sizing: border-box; }

body {
  margin: 0;
  font-family: var(--fuente-texto);
  font-size: var(--tamano-base);
  line-height: var(--interlineado);
  letter-spacing: var(--espaciado-letras);
  color: var(--color-texto);
  background: var(--color-fondo);
  overflow-wrap: break-word;
}

h1, h2, h3, h4, h5, h6 {
  margin: 0 0 var(--espacio-s);
  font-family: var(--fuente-titulos);
  font-weight: var(--peso-titulos);
  line-height: var(--interlineado-titulos);
  letter-spacing: var(--espaciado-titulos);
  text-transform: var(--titulos-mayusculas);
  color: var(--color-titulos);
}

h1 { font-size: var(--tamano-h1); }
h2 { font-size: var(--tamano-h2); }
h3 { font-size: var(--tamano-h3); }
h4 { font-size: var(--tamano-h4); }
h5 { font-size: var(--tamano-h5); }
h6 { font-size: var(--tamano-h6); }

p {
  max-width: var(--ancho-linea);
  margin: 0 0 var(--espacio-m);
}

.secundario {
  font-size: var(--tamano-pequeno);
  color: var(--color-secundario);
}

a {
  color: var(--color-enlace);
  text-decoration: var(--enlace-subrayado);
}

a:hover {
  color: var(--color-enlace-hover);
  text-decoration: underline;
}

:focus-visible {
  outline: var(--foco-grosor) solid var(--foco-color);
  outline-offset: var(--foco-separacion);
}

/* Enlace para saltar al contenido: se ve al llegar con Tab (2.4.1) */
.saltar {
  position: absolute;
  left: -100rem;
  z-index: 20;
  padding: var(--espacio-s) var(--espacio-m);
  background: var(--color-superficie);
}

.saltar:focus { left: var(--espacio-s); top: var(--espacio-s); }

.solo-claro { display: var(--ver-en-claro); }
.solo-oscuro { display: var(--ver-en-oscuro); }

/* ---------- Iconos e imágenes ---------- */
.icono {
  flex-shrink: 0;
  width: var(--icono-tamano);
  height: var(--icono-tamano);
  fill: none;
  stroke: currentColor;
  stroke-width: var(--icono-grosor);
  stroke-linecap: round;
  stroke-linejoin: round;
}

.imagen {
  display: block;
  width: 100%;
  aspect-ratio: var(--imagen-proporcion);
  object-fit: cover;
  filter: var(--imagen-filtro);
  border-radius: var(--imagen-radio);
}

figure { margin: 0 0 var(--espacio-m); }

figcaption {
  margin-top: var(--espacio-xs);
  font-size: var(--tamano-pequeno);
  text-align: var(--pie-foto-alineacion);
  color: var(--color-secundario);
}`;
}

function cssBotones() {
  return `/* ---------- Botones ---------- */
.boton, button:not([class]) {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: var(--espacio-s);
  padding: var(--boton-relleno-v) var(--boton-relleno-h);
  font: inherit;
  font-weight: var(--boton-peso);
  text-align: center;
  text-decoration: none;
  text-transform: var(--boton-mayusculas);
  border: var(--boton-borde-grosor) var(--borde-estilo);
  border-radius: ${esquinasCss("boton")};
  box-shadow: var(--boton-sombra);
  cursor: pointer;
  transition: var(--duracion) var(--curva);
  transition-property: color, background-color, border-color, box-shadow, transform;
}

.boton:hover, button:not([class]):hover {
  text-decoration: none;
  box-shadow: var(--boton-hover-sombra);
  transform: translateY(calc(-1 * var(--boton-hover-elevacion))) scale(var(--boton-hover-escala));
}

.boton:focus-visible, button:not([class]):focus-visible {
  box-shadow: var(--boton-foco-sombra);
}

.boton:active, button:not([class]):active {
  box-shadow: var(--boton-activo-sombra);
  transform: translateY(calc(-1 * var(--boton-activo-elevacion))) scale(var(--boton-activo-escala));
}

${VARIANTES_BOTON.map(botonCss).join("\n\n")}

.boton:disabled, .boton:disabled:hover,
button:not([class]):disabled, button:not([class]):disabled:hover {
  color: var(--boton-deshabilitado-texto);
  background: var(--boton-deshabilitado-fondo);
  border-color: var(--boton-deshabilitado-fondo);
  box-shadow: none;
  transform: none;
  cursor: not-allowed;
}

/* Sin fondo, la sombra se vería suelta */
.boton-texto, .boton-texto:hover, .boton-texto:active, .boton-texto:focus-visible { box-shadow: none; }

.boton-pequeno {
  padding: var(--boton-pequeno-relleno-v) var(--boton-pequeno-relleno-h);
  font-size: var(--boton-pequeno-texto);
}

.boton-grande {
  padding: var(--boton-grande-relleno-v) var(--boton-grande-relleno-h);
  font-size: var(--boton-grande-texto);
}

.boton-ancho { width: 100%; }

.botonera {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: var(--espacio-s);
  margin-bottom: var(--espacio-m);
}`;
}

function cssFormularios() {
  const campos = ":is(input:not([type=\"checkbox\"], [type=\"radio\"], [type=\"range\"], [type=\"file\"]), select, textarea)";
  return `/* ---------- Formularios ---------- */
.campo { margin-bottom: var(--campo-separacion); }

label, legend {
  display: block;
  margin-bottom: var(--espacio-xs);
  font-weight: var(--campo-etiqueta-peso);
}

fieldset {
  min-width: 0;
  margin: 0 0 var(--campo-separacion);
  padding: 0;
  border: 0;
}

${campos} {
  width: 100%;
  padding: var(--campo-relleno-v) var(--campo-relleno-h);
  font: inherit;
  letter-spacing: inherit;
  color: var(--campo-texto);
  background: var(--campo-fondo);
  border: var(--campo-borde-grosor) var(--borde-estilo) var(--campo-borde);
  border-radius: ${esquinasCss("campo")};
  transition: border-color var(--duracion) var(--curva);
}

${campos}:hover { border-color: var(--campo-borde-hover); }
${campos}[aria-invalid="true"] { border-color: var(--color-error); }

${campos}:disabled {
  color: var(--boton-deshabilitado-texto);
  background: var(--boton-deshabilitado-fondo);
  border-color: var(--boton-deshabilitado-fondo);
  cursor: not-allowed;
}

::placeholder { color: var(--color-secundario); opacity: 1; }

/* Casilla, radio o interruptor con su etiqueta al lado */
.opcion {
  display: flex;
  align-items: center;
  gap: var(--espacio-s);
  margin-bottom: var(--espacio-s);
}

.opcion label { margin: 0; font-weight: inherit; }

input[type="checkbox"], input[type="radio"] {
  flex-shrink: 0;
  width: var(--control-tamano);
  height: var(--control-tamano);
  margin: 0;
  accent-color: var(--control-color);
}

input[type="range"] {
  width: 100%;
  min-height: 1.5rem;
  margin: 0;
  accent-color: var(--control-color);
}

input[type="file"] { max-width: 100%; font: inherit; }

/* Interruptor: <input type="checkbox" role="switch"> */
input[role="switch"] {
  appearance: none;
  position: relative;
  width: calc(var(--control-tamano) * 2);
  background: var(--color-superficie);
  border: 2px solid var(--control-color);
  border-radius: 999px;
  cursor: pointer;
}

input[role="switch"]::before {
  content: "";
  position: absolute;
  inset: 3px auto 3px 3px;
  aspect-ratio: 1;
  background: var(--control-color);
  border-radius: 50%;
  transition: transform var(--duracion) var(--curva);
}

input[role="switch"]:checked { background: var(--control-color); }

input[role="switch"]:checked::before {
  background: var(--color-superficie);
  transform: translateX(var(--control-tamano));
}

.mensaje-error, .mensaje-exito {
  margin: var(--espacio-xs) 0 0;
  font-size: var(--tamano-pequeno);
  font-weight: 700;
}

.mensaje-error { color: var(--color-error); }
.mensaje-exito { color: var(--color-exito); }`;
}

function cssContenido() {
  return `/* ---------- Tarjetas y artículos ---------- */
.tarjeta {
  padding: var(--tarjeta-relleno);
  background: var(--tarjeta-fondo);
  border: var(--tarjeta-borde-grosor) var(--borde-estilo) var(--tarjeta-borde);
  border-radius: ${esquinasCss("tarjeta")};
  box-shadow: var(--tarjeta-sombra);
  transition: var(--duracion) var(--curva);
  transition-property: background-color, box-shadow, transform;
}

.tarjeta:hover {
  background: var(--tarjeta-hover-fondo);
  box-shadow: var(--tarjeta-hover-sombra);
  transform: translateY(calc(-1 * var(--tarjeta-hover-elevacion)));
}

.articulo {
  padding: var(--articulo-relleno);
  background: var(--articulo-fondo);
  border: var(--articulo-borde-grosor) var(--borde-estilo) var(--articulo-borde);
  border-radius: var(--articulo-radio);
}

.articulo p { margin-bottom: var(--articulo-parrafos); }

/* ---------- Listas, citas, código y etiquetas ---------- */
main ul:not([class]), main ol:not([class]) {
  margin: 0 0 var(--espacio-m);
  padding-left: var(--lista-sangria);
}

main ul:not([class]) li + li, main ol:not([class]) li + li { margin-top: var(--lista-separacion); }

blockquote {
  margin: 0 0 var(--espacio-m);
  padding: var(--espacio-s) var(--espacio-m);
  font-family: var(--fuente-titulos);
  font-size: var(--tamano-h4);
  border-left: var(--cita-grosor) solid var(--cita-borde);
}

blockquote p:last-child { margin-bottom: 0; }

code {
  padding: 0.1em 0.3em;
  font-family: var(--fuente-codigo);
  color: var(--codigo-texto);
  background: var(--codigo-fondo);
  border-radius: var(--radio-s);
}

pre {
  margin: 0 0 var(--espacio-m);
  padding: var(--espacio-m);
  overflow-x: auto;
  background: var(--codigo-fondo);
  border-radius: var(--radio-s);
}

pre code { padding: 0; }

.insignia {
  display: inline-block;
  padding: 0.1em 0.7em;
  font-size: var(--tamano-pequeno);
  font-weight: 700;
  color: var(--insignia-texto);
  background: var(--insignia-fondo);
  border-radius: var(--insignia-radio);
}

.avatar {
  display: inline-flex;
  flex-shrink: 0;
  align-items: center;
  justify-content: center;
  width: var(--avatar-tamano);
  height: var(--avatar-tamano);
  font-weight: 700;
  color: var(--avatar-texto);
  background: var(--avatar-fondo);
  border-radius: var(--avatar-radio);
}

hr {
  margin: var(--espacio-l) 0;
  border: 0;
  border-top: var(--separador-grosor) var(--borde-estilo) var(--separador-color);
}

/* ---------- Tablas: en pantallas pequeñas se desplazan dentro de .tabla ---------- */
.tabla {
  margin-bottom: var(--espacio-m);
  overflow-x: auto;
}

table {
  width: 100%;
  border-collapse: collapse;
  background: var(--tabla-fondo);
}

caption {
  margin-bottom: var(--espacio-s);
  font-weight: 700;
  text-align: left;
}

th, td {
  padding: var(--tabla-relleno);
  text-align: left;
  border-bottom: 1px solid var(--tabla-linea);
}

tbody tr:nth-child(even) { background: var(--tabla-fila-alterna); }
tbody tr:hover { background: var(--tabla-fila-hover); }

thead th {
  color: var(--tabla-cabecera-texto);
  background: var(--tabla-cabecera-fondo);
}`;
}

function cssNavegacion() {
  return `/* ---------- Migas, paginación, pestañas y acordeón ---------- */
.migas, .paginacion {
  display: flex;
  flex-wrap: wrap;
  gap: var(--espacio-xs);
  margin: 0 0 var(--espacio-m);
  padding: 0;
  list-style: none;
}

.migas li + li::before {
  content: "/";
  content: "/" / "";   /* el lector de pantalla no lee la barra */
  margin-right: var(--espacio-xs);
}

.paginacion a {
  display: flex;
  align-items: center;
  justify-content: center;
  min-width: 2.75rem;
  min-height: 2.75rem;
  border-radius: var(--radio-s);
}

.paginacion a[aria-current] {
  font-weight: 700;
  color: var(--paginacion-actual-texto);
  background: var(--paginacion-actual-fondo);
}

.pestanas {
  display: flex;
  flex-wrap: wrap;
  margin-bottom: var(--espacio-m);
  border-bottom: 1px solid var(--color-linea);
}

.pestana {
  padding: var(--espacio-s) var(--espacio-m);
  font: inherit;
  color: var(--color-texto);
  background: none;
  border: 0;
  border-bottom: var(--pestana-grosor) solid transparent;
  cursor: pointer;
}

.pestana:hover { text-decoration: underline; }

.pestana[aria-selected="true"] {
  font-weight: 700;
  color: var(--pestana-activa);
  border-bottom-color: var(--pestana-activa);
}

.acordeon {
  margin-bottom: var(--espacio-s);
  background: var(--acordeon-fondo);
  border-radius: var(--acordeon-radio);
}

.acordeon summary {
  padding: var(--acordeon-relleno);
  font-weight: 700;
  border-radius: inherit;
  cursor: pointer;
}

.acordeon > :not(summary) {
  margin: 0;
  padding: 0 var(--acordeon-relleno) var(--acordeon-relleno);
}`;
}

function cssMensajes() {
  return `/* ---------- Alertas, ventana modal, tooltip y progreso ---------- */
.alerta {
  margin-bottom: var(--espacio-s);
  padding: var(--alerta-relleno);
  border-left: var(--alerta-grosor) solid;
  border-radius: var(--alerta-radio);
}

${["exito", "error", "aviso", "info"].map(alertaCss).join("\n\n")}

dialog {
  width: min(var(--modal-ancho), calc(100% - 2rem));
  padding: var(--modal-relleno);
  color: var(--color-texto);
  background: var(--modal-fondo);
  border: 0;
  border-radius: var(--modal-radio);
  box-shadow: var(--modal-sombra);
}

dialog::backdrop { background: rgb(0 0 0 / var(--modal-velo)); }

/* Tooltip: se ve con el ratón y con el teclado, y se cierra con Escape (1.4.13) */
.con-tooltip { position: relative; display: inline-block; }

.tooltip {
  position: absolute;
  bottom: 100%;
  left: 0;
  z-index: 5;
  width: max-content;
  max-width: 14rem;
  padding: var(--espacio-s);
  font-size: var(--tamano-pequeno);
  color: var(--tooltip-texto);
  background: var(--tooltip-fondo);
  border-radius: var(--radio-s);
  visibility: hidden;
}

.con-tooltip:hover .tooltip,
.con-tooltip:focus-within .tooltip { visibility: visible; }
.con-tooltip.cerrado .tooltip { visibility: hidden; }

progress {
  display: block;
  width: 100%;
  height: var(--progreso-alto);
  overflow: hidden;
  appearance: none;
  background: var(--progreso-fondo);
  border: 0;
  border-radius: 999px;
}

progress::-webkit-progress-bar { background: var(--progreso-fondo); }
progress::-webkit-progress-value { background: var(--progreso-color); }
progress::-moz-progress-bar { background: var(--progreso-color); }

.carga {
  display: inline-block;
  width: var(--icono-tamano);
  height: var(--icono-tamano);
  border: 3px solid var(--progreso-color);
  border-right-color: transparent;
  border-radius: 50%;
  animation: girar 1s linear infinite;
}

@keyframes girar { to { transform: rotate(1turn); } }

.vacio {
  padding: var(--vacio-relleno);
  text-align: center;
  border: 2px dashed var(--color-linea);
  border-radius: var(--radio-m);
}

.vacio p { margin-inline: auto; }`;
}

function cssEstructura() {
  return `/* ---------- Estructura ---------- */
.contenedor {
  max-width: var(--ancho-maximo);
  margin-inline: auto;
  padding-inline: var(--espacio-m);
}

/* En estas zonas, el foco usa el color de su texto para verse sobre su fondo */
.cabecera { --foco-color: var(--cabecera-texto); }
.hero { --foco-color: var(--hero-texto); }
.pie { --foco-color: var(--pie-texto); }

.cabecera {
  position: var(--cabecera-fija);
  top: 0;
  z-index: 10;
  padding-block: var(--cabecera-relleno);
  color: var(--cabecera-texto);
  background: var(--cabecera-fondo);
}

.cabecera .contenedor {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: var(--espacio-s) var(--espacio-l);
}

.logo {
  font-family: var(--fuente-titulos);
  font-size: var(--tamano-h4);
  font-weight: var(--peso-titulos);
  color: inherit;
  text-decoration: none;
}

.logo:hover { color: inherit; }

.logo img {
  width: auto;
  min-width: var(--logo-minimo);
  max-width: 100%;
  height: var(--logo-alto);
  object-fit: contain;
  vertical-align: middle;
}

.menu ul {
  display: flex;
  flex-wrap: wrap;
  gap: var(--menu-hueco);
  margin: 0;
  padding: 0;
  list-style: none;
}

.menu a {
  display: block;
  padding: var(--espacio-s);
  color: var(--cabecera-texto);
  text-decoration: none;
  border-radius: var(--radio-s);
}

.menu a[aria-current] { font-weight: 700; text-decoration: underline; }

.menu a:hover {
  color: var(--menu-hover-texto);
  background: var(--menu-hover-fondo);
}

.menu-boton {
  display: none;
  padding: var(--espacio-s) var(--espacio-m);
  font: inherit;
  color: inherit;
  background: none;
  border: 2px solid currentColor;
  border-radius: var(--radio-s);
  cursor: pointer;
}

.hero {
  padding-block: var(--hero-relleno);
  text-align: var(--hero-alineacion);
  color: var(--hero-texto);
  background: var(--hero-fondo);
}

.hero h1 { color: inherit; }
.hero p { display: inline-block; }
.hero .botonera { justify-content: var(--hero-alineacion); }

.seccion { padding-block: var(--seccion-relleno); }
.seccion + .seccion { border-top: var(--seccion-linea) var(--borde-estilo) var(--color-linea); }
.seccion-alterna { background: var(--seccion-alterna-fondo); }

.rejilla, .con-lateral {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: var(--rejilla-hueco);
}

.lateral {
  align-self: start;
  padding: var(--lateral-relleno);
  background: var(--lateral-fondo);
  border-radius: var(--lateral-radio);
}

.pie {
  padding-block: var(--pie-relleno);
  color: var(--pie-texto);
  background: var(--pie-fondo);
}

.pie a, .pie a:hover { color: inherit; text-decoration: underline; }
.pie p:last-child { margin-bottom: 0; }`;
}

/** Media queries. No admiten var(), por eso los anchos se escriben como números (en em). */
function cssResponsive(r) {
  const enEm = (px) => recortar(px / 16) + "em";
  const tablet = r["corte-tablet"];
  const columnas = r["lateral-lado"] === "izquierda"
    ? "var(--lateral-ancho) minmax(0, 1fr)"
    : "minmax(0, 1fr) var(--lateral-ancho)";

  const menuMovil = r["menu-movil"] ? `
/* Menú desplegable: lo abre y lo cierra el botón */
@media (max-width: ${enEm(tablet - 0.02)}) {
  .menu-boton { display: block; }
  .menu { width: 100%; }
  .menu ul { flex-direction: column; }
  .menu-boton[aria-expanded="false"] + .menu { display: none; }
}
` : "";

  // Con la cabecera fija, evita que tape el elemento al que se llega (2.4.11)
  const margenCabecera = r["cabecera-fija"] ? `
html { scroll-padding-top: 8rem; }
` : "";

  return `/* ---------- Responsive ---------- */${menuMovil}${margenCabecera}
@media (min-width: ${enEm(tablet)}) {
  .rejilla { grid-template-columns: repeat(var(--columnas-tablet), minmax(0, 1fr)); }
}

@media (min-width: ${enEm(r["corte-escritorio"])}) {
  .rejilla { grid-template-columns: repeat(var(--columnas-escritorio), minmax(0, 1fr)); }
  .con-lateral { grid-template-columns: ${columnas}; }
}

/* Sin movimiento para quien lo pide en su dispositivo */
@media (prefers-reduced-motion: reduce) {
  *, *::before, *::after {
    animation: none !important;
    transition: none !important;
  }

  .boton:hover, .boton:active, .tarjeta:hover,
  button:not([class]):hover, button:not([class]):active { transform: none; }
}`;
}

/** CSS completo: variables + estilos de todos los componentes. */
function generarCss(plantilla) {
  return [
    generarVariablesCss(plantilla),
    cssBase(),
    cssBotones(),
    cssFormularios(),
    cssContenido(),
    cssNavegacion(),
    cssMensajes(),
    cssEstructura(),
    cssResponsive(resolverPlantilla(plantilla, "claro"))
  ].join("\n\n") + "\n";
}
