/* =========================================================
   rocodrigo | Creador de identidades · manual de identidad
   Crea un HTML con las normas de la marca, listo para
   imprimir o guardar como PDF. No usa el DOM.
   ========================================================= */
"use strict";

/** Muestra de un color con sus códigos. */
function muestraManual(nombre, hex) {
  const { r, g, b } = hexARgb(hex);
  const { h, s, l } = hexAHsl(hex);
  return `<li><span class="m-color" style="background:${hex}"></span>
      <strong>${escaparHtml(nombre)}</strong><br>${hex}<br>RGB ${r}, ${g}, ${b}<br>
      HSL ${Math.round(h)}°, ${Math.round(s)} %, ${Math.round(l)} %</li>`;
}

/** Muestras de varias variables en un modo. */
function paletaManual(plantilla, nombres, modo) {
  const r = resolverPlantilla(plantilla, modo);
  return `<ul class="m-muestras">${nombres.map((n) => muestraManual(VARIABLES[n].etiqueta, r[n])).join("")}</ul>`;
}

/** Los diez tonos de un color de marca. */
function tonosManual(hex) {
  return `<ul class="m-tonos">${generarTonos(hex).map((tono) =>
    `<li style="background:${tono.hex};color:${textoLegible(tono.hex)}">${tono.nivel}<br>${tono.hex}</li>`).join("")}</ul>`;
}

/** Logotipo, o el nombre si no hay imagen, sobre un fondo. */
function logoManual(r, fondo) {
  const logo = logoParaFondo(r, fondo);
  const contenido = logo === ""
    ? `<span class="logo">${escaparHtml(r["marca-nombre"])}</span>`
    : `<span class="logo"><img src="${logo}" alt="${escaparHtml(r["marca-nombre"])}"></span>`;
  return `<div class="m-logo" style="background:${fondo};color:${textoLegible(fondo)}"><div class="m-margen">${contenido}</div></div>`;
}

/** Tabla de contraste de un modo, para saber qué combinaciones se pueden usar. */
function matrizManual(plantilla, modo) {
  const r = resolverPlantilla(plantilla, modo);
  const celda = (color, fondo) => {
    const ratio = ratioContraste(r[color], r[fondo]);
    return ratio.toFixed(2).replace(".", ",") + ":1<br>" + usoContraste(ratio);
  };
  return htmlTabla("Color del texto (filas) sobre cada fondo (columnas), modo " + modo,
    ["Color", ...FONDOS_MATRIZ.map((fondo) => VARIABLES[fondo].etiqueta)],
    COLORES_MATRIZ.map((color) => [VARIABLES[color].etiqueta, ...FONDOS_MATRIZ.map((fondo) => celda(color, fondo))]));
}

/** Manual de identidad completo. */
function generarManual(plantilla) {
  const r = resolverPlantilla(plantilla, "claro");
  const modos = modosPlantilla(plantilla);
  const resultados = comprobarPlantilla(plantilla);
  const cumplen = resultados.filter(({ cumple }) => cumple).length;
  const nombre = escaparHtml(r["marca-nombre"]);
  const interfaz = ["color-fondo", "color-superficie", "color-alterna", "color-texto", "color-secundario", "color-enlace", "color-accion"];
  const estados = ["color-exito", "color-error", "color-aviso", "color-info"];
  const espacios = ["xs", "s", "m", "l", "xl", "xxl"];
  const titulos = ["h1", "h2", "h3", "h4", "h5", "h6"];
  const nombreFuente = (variable) => escaparHtml(VARIABLES[variable].opciones.find(([valor]) => valor === r[variable])[1]);

  const paletas = modos.map((modo) => `<h3>Interfaz en modo ${modo}</h3>
    ${paletaManual(plantilla, interfaz, modo)}${paletaManual(plantilla, estados, modo)}`).join("");

  return `<!DOCTYPE html>
<html lang="es" data-tema="claro">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Manual de identidad · ${nombre}</title>
  <style>
${generarCss(plantilla)}
/* ---------- Estilos propios del manual ---------- */
body { print-color-adjust: exact; -webkit-print-color-adjust: exact; }
main h3 { margin-top: 1.5rem; }
.m-muestras, .m-tonos { display: grid; gap: 1rem; margin: 0 0 2rem; padding: 0; list-style: none; }
.m-muestras { grid-template-columns: repeat(auto-fill, minmax(10rem, 1fr)); }
.m-tonos { grid-template-columns: repeat(5, 1fr); gap: 0; font-size: 0.75rem; }
.m-tonos li { padding: 1rem 0.5rem; }
.m-color { display: block; height: 5rem; border: 1px solid var(--color-secundario); border-radius: var(--radio-m); }
.m-logo { padding: 2rem; border: 1px solid var(--color-linea); }
.m-margen { display: inline-block; max-width: 100%; padding: ${enRem(r["logo-margen"])}; border: 1px dashed currentColor; }
.m-espacio { display: block; height: 1rem; background: var(--color-accion); }
.m-forma { height: 6rem; background: var(--color-superficie); border: var(--borde-grosor) var(--borde-estilo) var(--color-accion); }
@media print {
  .m-imprimir { display: none; }
  .seccion { padding-block: 1rem; }
  .tabla { overflow: visible; }
  .tabla table { font-size: 0.65rem; }
  .tabla :is(th, td) { padding: 0.25rem; }
  h2, h3 { break-after: avoid; }
  li, tr, p, .campo, .alerta, .m-logo, .m-forma { break-inside: avoid; }
}
  </style>
</head>
<body>
<header class="hero"><div class="contenedor">
  <h1>${nombre}</h1>
  <p>Manual de identidad · ${escaparHtml(r["marca-eslogan"])}</p>
  <div class="botonera m-imprimir"><button type="button" class="boton" onclick="print()">Imprimir o guardar como PDF</button></div>
</div></header>
<main>

<section class="seccion"><div class="contenedor">
  <h2>1. Logotipo</h2>
  <p>La línea discontinua marca el margen de seguridad: ${r["logo-margen"]} px sin otros elementos alrededor.
    Ancho mínimo: ${r["logo-minimo"]} px.</p>
  <div class="rejilla">${["#FFFFFF", "#101418", r["marca-primario"]].map((fondo) => logoManual(r, fondo)).join("")}</div>
  <h3>Normas de uso</h3>
  <ul><li>Usa la versión que corresponda a fondos claros u oscuros.</li>
    <li>No deformes, gires ni cambies los colores del logotipo.</li>
    <li>No lo coloques sobre imágenes que dificulten su lectura.</li></ul>
</div></section>

<section class="seccion"><div class="contenedor">
  <h2>2. Color</h2>
  <h3>Colores de marca</h3>
  ${paletaManual(plantilla, ["marca-primario", "marca-secundario", "marca-acento"], "claro")}
  <h3>Tonos</h3>
  ${["marca-primario", "marca-secundario", "marca-acento"].map((marca) => tonosManual(r[marca])).join("")}
  ${paletas}
</div></section>

<section class="seccion"><div class="contenedor">
  <h2>3. Tipografía</h2>
  <p>Títulos: ${nombreFuente("fuente-titulos")}. Texto: ${nombreFuente("fuente-texto")}. Código: ${nombreFuente("fuente-codigo")}.</p>
  ${titulos.map((nivel) => `<p style="font:var(--peso-titulos) var(--tamano-${nivel})/var(--interlineado-titulos) var(--fuente-titulos)">Título ${nivel[1]} · ${r["tamano-" + nivel]} px</p>`).join("")}
  <p>Texto base · ${r["tamano-base"]} px, interlineado ${String(r["interlineado"]).replace(".", ",")}</p>
  <p class="secundario">Texto pequeño · ${r["tamano-pequeno"]} px</p>
  <p>En móvil, los títulos 1, 2 y 3 se reducen hasta el ${r["titulos-movil"]} %.</p>
</div></section>

<section class="seccion"><div class="contenedor">
  <h2>4. Espaciado y formas</h2>
  ${espacios.map((espacio) => `<p>${espacio.toUpperCase()} · ${r["espacio-" + espacio]} px
    <span class="m-espacio" style="width:var(--espacio-${espacio})"></span></p>`).join("")}
  <div class="rejilla">${["s", "m", "l"].map((talla) => `<div><p>Radio ${r["radio-" + talla]} px y sombra ${talla.toUpperCase()}</p>
    <div class="m-forma" style="border-radius:var(--radio-${talla});box-shadow:var(--sombra-${talla})"></div></div>`).join("")}</div>
</div></section>

<section class="seccion"><div class="contenedor">
  <h2>5. Componentes</h2>
  <h3>Botones</h3>
  ${htmlBotones()}
  <h3>Mensajes</h3>
  ${htmlAlertas()}
  <h3>Formulario</h3>
  ${htmlFormulario(r)}
  <h3>Tarjeta, iconos e imágenes</h3>
  <div class="tarjeta"><h4>Título de la tarjeta</h4><p>${icono("estrella")} ${icono("correo")} ${icono("flecha")} <span class="insignia">Etiqueta</span></p>
    <figure>${imagenEjemplo(r, "Imagen de ejemplo con los colores de la marca")}<figcaption>Proporción ${escaparHtml(r["imagen-proporcion"])}.</figcaption></figure></div>
</div></section>

<section class="seccion"><div class="contenedor">
  <h2>6. Diseño responsive</h2>
  <p>Ancho máximo: ${r["ancho-maximo"]} px.</p>
  ${htmlTabla("Columnas según el ancho de pantalla", ["Dispositivo", "Desde", "Columnas"], [
    ["Móvil", "0 px", "1"], ["Tablet", r["corte-tablet"] + " px", r["columnas-tablet"]],
    ["Escritorio", r["corte-escritorio"] + " px", r["columnas-escritorio"]]])}
</div></section>

<section class="seccion"><div class="contenedor">
  <h2>7. Voz y tono</h2>
  <p>${escaparHtml(r["voz-tono"])}</p>
  <h3>Qué decir</h3><p>${escaparHtml(r["voz-hacer"])}</p>
  <h3>Qué evitar</h3><p>${escaparHtml(r["voz-evitar"])}</p>
  <h3>Ejemplos</h3>
  <ul><li>Botón: «${escaparHtml(r["voz-boton"])}»</li><li>Error: «${escaparHtml(r["voz-error"])}»</li>
    <li>Éxito: «${escaparHtml(r["voz-exito"])}»</li></ul>
</div></section>

<section class="seccion"><div class="contenedor">
  <h2>8. Accesibilidad</h2>
  <p>Cumple ${cumplen} de ${resultados.length} comprobaciones automáticas de WCAG 2.2 AA
    (${porcentajeCumplido(cumplen, resultados.length)} %). No sustituyen a una revisión manual con teclado y lector de pantalla.</p>
  <ul><li>No uses solo el color para dar información.</li><li>Mantén siempre visible el foco.</li>
    <li>Usa solo las combinaciones de color válidas de estas tablas.</li></ul>
  ${modos.map((modo) => matrizManual(plantilla, modo)).join("")}
</div></section>

</main>
<footer class="pie"><div class="contenedor"><p>${nombre} · Manual de identidad</p></div></footer>
</body>
</html>
`;
}
