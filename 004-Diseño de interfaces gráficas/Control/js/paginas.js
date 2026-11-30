/* =========================================================
   rocodrigo | Creador de identidades · páginas de ejemplo
   HTML de la vista previa y de la exportación. No usa el DOM.
   Los textos del usuario siempre pasan por escaparHtml().
   ========================================================= */
"use strict";

/* =========================================================
   1. Piezas comunes
   ========================================================= */

/** Evita que un texto del usuario se interprete como HTML. */
function escaparHtml(texto) {
  return String(texto)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

const ICONOS = {
  flecha: '<path d="M5 12h14M13 6l6 6-6 6"/>',
  estrella: '<path d="M12 3l2.8 5.7 6.2.9-4.5 4.4 1.1 6.2L12 17.3l-5.6 2.9 1.1-6.2L3 9.6l6.2-.9z"/>',
  correo: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 7l9 6 9-6"/>',
  mas: '<path d="M12 5v14M5 12h14"/>'
};

/** Icono SVG decorativo: el texto que lo acompaña da la información. */
function icono(nombre) {
  return `<svg class="icono" viewBox="0 0 24 24" aria-hidden="true">${ICONOS[nombre]}</svg>`;
}

/** Imagen de ejemplo con los colores de la marca (no se carga nada de internet). */
function imagenEjemplo(r, alternativo) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 600" preserveAspectRatio="xMidYMid slice">
    <rect width="800" height="600" fill="${r["marca-primario"]}"/>
    <circle cx="600" cy="180" r="110" fill="${r["marca-acento"]}"/>
    <path d="M0 600V430L250 220l200 190 110-90 240 200v80z" fill="${r["marca-secundario"]}"/></svg>`;
  return `<img class="imagen" src="data:image/svg+xml,${encodeURIComponent(svg)}" alt="${escaparHtml(alternativo)}">`;
}

/** Elige el logotipo que va con un fondo. Si solo hay uno, usa ese. */
function logoParaFondo(r, fondo) {
  const fondoOscuro = textoLegible(fondo) === "#FFFFFF";
  return fondoOscuro ? r["logo-oscuro"] || r["logo-claro"] : r["logo-claro"] || r["logo-oscuro"];
}

/** Logotipo de la cabecera en cada modo o, si no hay, el nombre de la marca. */
function logoCabecera(plantilla) {
  const claro = resolverPlantilla(plantilla, "claro");
  const nombre = escaparHtml(claro["marca-nombre"]);
  const logoClaro = logoParaFondo(claro, claro["cabecera-fondo"]);
  if (logoClaro === "") {
    return nombre;
  }
  const oscuro = resolverPlantilla(plantilla, "oscuro");
  const logoOscuro = logoParaFondo(oscuro, oscuro["cabecera-fondo"]);
  if (logoClaro === logoOscuro || !modosPlantilla(plantilla).includes("oscuro")) {
    return `<img src="${logoClaro}" alt="${nombre}">`;
  }
  return `<img class="solo-claro" src="${logoClaro}" alt="${nombre}">
        <img class="solo-oscuro" src="${logoOscuro}" alt="${nombre}">`;
}

/** Cabecera con logotipo y menú. */
function htmlCabecera(plantilla) {
  return `<a class="saltar" href="#contenido">Saltar al contenido</a>
  <header class="cabecera">
    <div class="contenedor">
      <a class="logo" href="#">${logoCabecera(plantilla)}</a>
      <button type="button" class="menu-boton" aria-expanded="false" aria-controls="menu">Menú</button>
      <nav class="menu" id="menu" aria-label="Principal">
        <ul>
          <li><a href="#" aria-current="page">Inicio</a></li>
          <li><a href="#">Servicios</a></li>
          <li><a href="#">Contacto</a></li>
        </ul>
      </nav>
    </div>
  </header>`;
}

/** Pie de página. */
function htmlPie(r) {
  return `<footer class="pie">
    <div class="contenedor">
      <p><strong>${escaparHtml(r["marca-nombre"])}</strong> · ${escaparHtml(r["marca-eslogan"])}</p>
      <p><a href="#">Aviso legal</a> · <a href="#">Contacto</a></p>
    </div>
  </footer>`;
}

/** Tabla de ejemplo. tabindex="0": con el teclado también se puede desplazar. */
function htmlTabla(titulo, cabeceras, filas) {
  return `<div class="tabla" tabindex="0" role="region" aria-label="${titulo}">
  <table>
    <caption>${titulo}</caption>
    <thead><tr>${cabeceras.map((texto) => `<th scope="col">${texto}</th>`).join("")}</tr></thead>
    <tbody>
      ${filas.map((fila) => `<tr>${fila.map((celda) => `<td>${celda}</td>`).join("")}</tr>`).join("\n      ")}
    </tbody>
  </table>
</div>`;
}

/** Formulario de contacto con un campo en estado de error. */
function htmlFormulario(r) {
  return `<form class="tarjeta" novalidate>
  <div class="campo"><label for="nombre">Nombre</label>
    <input type="text" id="nombre" autocomplete="name" placeholder="Ana García"></div>
  <div class="campo"><label for="correo">Correo</label>
    <input type="email" id="correo" autocomplete="email" value="ana@" aria-invalid="true" aria-describedby="error-correo">
    <p id="error-correo" class="mensaje-error">Error: ${escaparHtml(r["voz-error"])}</p></div>
  <div class="campo"><label for="tema">Tema</label>
    <select id="tema"><option>Información</option><option>Presupuesto</option></select></div>
  <div class="campo"><label for="mensaje">Mensaje</label>
    <textarea id="mensaje" rows="4"></textarea></div>
  <div class="campo"><label for="codigo">Código (deshabilitado)</label>
    <input type="text" id="codigo" value="No disponible" disabled></div>
  <fieldset><legend>Cómo prefieres que te contestemos</legend>
    <div class="opcion"><input type="radio" id="por-correo" name="respuesta" checked><label for="por-correo">Por correo</label></div>
    <div class="opcion"><input type="radio" id="por-telefono" name="respuesta"><label for="por-telefono">Por teléfono</label></div>
  </fieldset>
  <div class="opcion"><input type="checkbox" id="condiciones" checked><label for="condiciones">Acepto las condiciones</label></div>
  <div class="opcion"><input type="checkbox" role="switch" id="novedades" checked><label for="novedades">Recibir novedades</label></div>
  <div class="campo"><label for="urgencia">Urgencia</label><input type="range" id="urgencia"></div>
  <div class="campo"><label for="archivo">Adjuntar archivo</label><input type="file" id="archivo"></div>
  <button type="submit" class="boton">Enviar</button>
  <p class="mensaje-exito">${escaparHtml(r["voz-exito"])}</p>
</form>`;
}

/** Todas las variantes de botón, con su estado deshabilitado. */
function htmlBotones() {
  return `<div class="botonera">
  <button type="button" class="boton">Principal</button>
  <button type="button" class="boton boton-secundario">Secundario</button>
  <button type="button" class="boton boton-contorno">Contorno</button>
  <button type="button" class="boton boton-texto">Texto</button>
  <button type="button" class="boton boton-peligro">Eliminar</button>
  <button type="button" class="boton" disabled>Deshabilitado</button>
</div>
<div class="botonera">
  <button type="button" class="boton boton-pequeno">Pequeño</button>
  <button type="button" class="boton">${icono("mas")} Con icono</button>
  <button type="button" class="boton boton-grande">Grande</button>
</div>
<button type="button" class="boton boton-ancho">A todo el ancho</button>`;
}

/** Las cuatro alertas. */
function htmlAlertas() {
  return `<div class="alerta alerta-exito"><strong>Éxito.</strong> El pedido está confirmado.</div>
<div class="alerta alerta-error"><strong>Error.</strong> No hemos podido guardar los cambios.</div>
<div class="alerta alerta-aviso"><strong>Aviso.</strong> La sesión termina en 5 minutos.</div>
<div class="alerta alerta-info"><strong>Información.</strong> Hay una versión nueva.</div>`;
}

/* =========================================================
   2. Páginas: cada función devuelve el contenido de <main>
   ========================================================= */

function paginaCatalogo(r) {
  const boton = escaparHtml(r["voz-boton"]);
  return `<section class="seccion"><div class="contenedor">
  <h1>Catálogo de componentes</h1>
  <h2>Tipografía</h2>
  <h3>Título 3</h3><h4>Título 4</h4><h5>Título 5</h5><h6>Título 6</h6>
  <p>Texto de lectura con un <a href="#">enlace de ejemplo</a> y <code>código</code>.</p>
  <p class="secundario">Texto secundario.</p>
</div></section>

<section class="seccion seccion-alterna"><div class="contenedor">
  <h2>Botones</h2>
  ${htmlBotones()}
</div></section>

<section class="seccion"><div class="contenedor">
  <h2>Formulario</h2>
  ${htmlFormulario(r)}
</div></section>

<section class="seccion"><div class="contenedor">
  <h2>Contenido</h2>
  <div class="rejilla">
    <div><h3>Listas</h3><ul><li>Primer elemento</li><li>Segundo elemento</li></ul><ol><li>Primer paso</li><li>Segundo paso</li></ol></div>
    <div><h3>Cita y código</h3><blockquote><p>${escaparHtml(r["marca-eslogan"])}</p></blockquote><pre tabindex="0"><code>const marca = "nueva";</code></pre></div>
    <div><h3>Etiquetas, avatar e iconos</h3><p><span class="insignia">Nuevo</span></p>
      <p><span class="avatar" role="img" aria-label="Ana García">AG</span></p><p>${icono("estrella")} ${icono("correo")} ${icono("flecha")}</p></div>
  </div>
  <hr>
  <figure>${imagenEjemplo(r, "Montañas y sol con los colores de la marca")}<figcaption>Pie de foto de ejemplo.</figcaption></figure>
  ${htmlTabla("Planes", ["Plan", "Precio", "Usuarios"], [["Básico", "5 €", "1"], ["Equipo", "15 €", "5"], ["Empresa", "40 €", "20"]])}
</div></section>

<section class="seccion"><div class="contenedor">
  <h2>Navegación</h2>
  <nav aria-label="Migas de pan"><ol class="migas"><li><a href="#">Inicio</a></li><li><a href="#">Blog</a></li><li aria-current="page">Artículo</li></ol></nav>
  <div class="pestanas" role="tablist" aria-label="Pestañas de ejemplo">
    <button type="button" class="pestana" role="tab" id="pestana-1" aria-controls="panel-1" aria-selected="true">Descripción</button>
    <button type="button" class="pestana" role="tab" id="pestana-2" aria-controls="panel-2" aria-selected="false" tabindex="-1">Opiniones</button>
  </div>
  <div role="tabpanel" id="panel-1" aria-labelledby="pestana-1" tabindex="0"><p>Contenido de la descripción.</p></div>
  <div role="tabpanel" id="panel-2" aria-labelledby="pestana-2" tabindex="0" hidden><p>Contenido de las opiniones.</p></div>
  <details class="acordeon" open><summary>¿Cómo funciona?</summary><p>Se abre y se cierra con el ratón o con Intro.</p></details>
  <details class="acordeon"><summary>¿Tiene coste?</summary><p>Puedes empezar gratis.</p></details>
  <nav aria-label="Paginación"><ul class="paginacion">
    <li><a href="#" aria-label="Página 1">1</a></li><li><a href="#" aria-label="Página 2" aria-current="page">2</a></li><li><a href="#" aria-label="Página 3">3</a></li></ul></nav>
</div></section>

<section class="seccion"><div class="contenedor">
  <h2>Mensajes</h2>
  ${htmlAlertas()}
  <div class="botonera">
    <button type="button" class="boton" data-abrir="ventana">Abrir ventana modal</button>
    <span class="con-tooltip">
      <button type="button" class="boton boton-contorno" aria-describedby="ayuda-boton">Con tooltip</button>
      <span class="tooltip" role="tooltip" id="ayuda-boton">Texto de ayuda del botón</span>
    </span>
  </div>
  <label for="progreso">Progreso: 60 %</label><progress id="progreso" max="100" value="60">60 %</progress>
  <p role="status"><span class="carga" aria-hidden="true"></span> Cargando…</p>
  <div class="vacio"><h3>Todavía no hay nada</h3><p>Crea tu primer elemento para empezar.</p>
    <button type="button" class="boton">${boton}</button></div>
  <dialog id="ventana" aria-labelledby="titulo-ventana">
    <h2 id="titulo-ventana">¿Eliminar el elemento?</h2><p>No se puede deshacer.</p>
    <form method="dialog" class="botonera">
      <button class="boton boton-contorno" value="cancelar">Cancelar</button>
      <button class="boton boton-peligro" value="eliminar">Eliminar</button>
    </form>
  </dialog>
</div></section>`;
}

function paginaPortada(r) {
  const tarjeta = (nombreIcono, titulo, texto) =>
    `<div class="tarjeta">${icono(nombreIcono)}<h3>${titulo}</h3><p>${texto}</p><a href="#">Más sobre ${titulo.toLowerCase()}</a></div>`;
  return `<section class="hero"><div class="contenedor">
  <h1>${escaparHtml(r["marca-eslogan"])}</h1>
  <p>${escaparHtml(r["marca-nombre"])} te ayuda a convertir tus ideas en proyectos reales.</p>
  <div class="botonera"><a class="boton boton-grande" href="#">${escaparHtml(r["voz-boton"])} ${icono("flecha")}</a></div>
</div></section>

<section class="seccion"><div class="contenedor">
  <h2>Servicios</h2>
  <div class="rejilla">
    ${tarjeta("estrella", "Diseño", "Interfaces claras y con personalidad.")}
    ${tarjeta("mas", "Desarrollo", "Webs rápidas y fáciles de mantener.")}
    ${tarjeta("correo", "Soporte", "Te acompañamos después de publicar.")}
  </div>
</div></section>

<section class="seccion seccion-alterna"><div class="contenedor">
  <h2>Lo que dicen de nosotros</h2>
  <blockquote><p>Entendieron lo que necesitábamos desde el primer día.</p></blockquote>
  <div class="botonera"><a class="boton boton-secundario" href="#">Ver proyectos</a><a class="boton boton-contorno" href="#">Contactar</a></div>
</div></section>`;
}

function paginaBlog(r) {
  const lateral = `<aside class="lateral" aria-labelledby="titulo-lateral">
    <h2 id="titulo-lateral">Más artículos</h2>
    <ul><li><a href="#">Elegir una paleta</a></li><li><a href="#">Escribir botones claros</a></li></ul>
  </aside>`;
  const articulo = `<article class="articulo">
    <h1>Cómo crear una identidad visual</h1>
    <p class="secundario">Por Ana García · <time datetime="2026-11-20">20 de noviembre de 2026</time></p>
    <figure>${imagenEjemplo(r, "Paisaje con los colores de la marca")}<figcaption>Los colores también cuentan una historia.</figcaption></figure>
    <p>Una identidad es más que un logotipo: son las <a href="#">decisiones</a> que se repiten en cada pantalla.</p>
    <h2>Empieza por lo esencial</h2>
    <ul><li>Un color principal.</li><li>Una escala de espacios.</li><li>Una forma de hablar.</li></ul>
    <blockquote><p>La coherencia genera confianza.</p></blockquote>
    <p><span class="insignia">Diseño</span></p>
  </article>`;
  // En el HTML van en el mismo orden en que se ven: así coincide con el de tabulación
  const columnas = r["lateral-lado"] === "izquierda" ? lateral + articulo : articulo + lateral;
  return `<section class="seccion"><div class="contenedor con-lateral">${columnas}</div></section>`;
}

function paginaTienda(r) {
  const productos = [["Cuaderno", "12 €"], ["Taza", "9 €"], ["Mochila", "45 €"], ["Lámpara", "38 €"], ["Póster", "15 €"], ["Agenda", "18 €"]];
  return `<section class="seccion"><div class="contenedor">
  <h1>Tienda</h1>
  <div class="alerta alerta-info"><strong>Envío gratis</strong> a partir de 30 €.</div>
  <div class="rejilla">
    ${productos.map(([nombre, precio], i) => `<article class="tarjeta">
      <figure>${imagenEjemplo(r, nombre)}</figure>
      <h2>${nombre}</h2>
      <p>${precio} ${i === 0 ? '<span class="insignia">Nuevo</span>' : ""}</p>
      <button type="button" class="boton boton-ancho" aria-label="Añadir ${nombre.toLowerCase()} al carrito">Añadir</button>
    </article>`).join("\n    ")}
  </div>
</div></section>`;
}

function paginaFormulario(r) {
  return `<section class="seccion"><div class="contenedor">
  <h1>Contacto</h1>
  <p>Cuéntanos qué necesitas y te respondemos en un día.</p>
  ${htmlFormulario(r)}
</div></section>`;
}

function paginaPanel() {
  const dato = (titulo, valor, porcentaje) => `<div class="tarjeta"><h2>${titulo}</h2><p>${valor}</p>
      <progress max="100" value="${porcentaje}" aria-label="${titulo}: ${porcentaje} % del objetivo">${porcentaje} %</progress></div>`;
  return `<section class="seccion"><div class="contenedor">
  <h1>Panel</h1>
  <div class="alerta alerta-aviso"><strong>Aviso.</strong> Hay 2 pedidos pendientes.</div>
  <div class="rejilla">
    ${dato("Ventas", "1.240 €", 62)}
    ${dato("Visitas", "8.310", 83)}
    ${dato("Clientes", "126", 42)}
  </div>
  <hr>
  ${htmlTabla("Últimos pedidos", ["Pedido", "Cliente", "Estado", "Total"], [
    ["1042", "Ana", '<span class="insignia">Enviado</span>', "48 €"],
    ["1041", "Luis", '<span class="insignia">Pendiente</span>', "21 €"],
    ["1040", "Eva", '<span class="insignia">Enviado</span>', "90 €"]])}
  <div class="botonera"><button type="button" class="boton">Nuevo pedido</button><button type="button" class="boton boton-contorno">Exportar</button></div>
</div></section>`;
}

const PAGINAS = {
  catalogo: { etiqueta: "Catálogo de componentes", crear: paginaCatalogo },
  portada: { etiqueta: "Portada", crear: paginaPortada },
  blog: { etiqueta: "Blog", crear: paginaBlog },
  tienda: { etiqueta: "Tienda", crear: paginaTienda },
  formulario: { etiqueta: "Formulario", crear: paginaFormulario },
  panel: { etiqueta: "Panel", crear: paginaPanel }
};

/* =========================================================
   3. Comportamiento: menú, pestañas, ventana modal y tooltip
   Va dentro de cada página, también en la exportada.
   ========================================================= */
const COMPORTAMIENTO = `
document.addEventListener("click", (evento) => {
  const menu = evento.target.closest(".menu-boton");
  if (menu) {
    menu.setAttribute("aria-expanded", menu.getAttribute("aria-expanded") === "false");
  }
  const abrir = evento.target.closest("[data-abrir]");
  if (abrir) {
    document.getElementById(abrir.dataset.abrir).showModal();
  }
  const pestana = evento.target.closest('[role="tab"]');
  if (pestana) {
    activarPestana(pestana);
  }
});

function activarPestana(activa) {
  for (const pestana of activa.parentElement.children) {
    const esActiva = pestana === activa;
    pestana.setAttribute("aria-selected", esActiva);
    pestana.tabIndex = esActiva ? 0 : -1;
    document.getElementById(pestana.getAttribute("aria-controls")).hidden = !esActiva;
  }
  activa.focus();
}

document.addEventListener("keydown", (evento) => {
  // Las flechas cambian de pestaña
  if (evento.target.matches('[role="tab"]') && ["ArrowLeft", "ArrowRight"].includes(evento.key)) {
    const pestanas = [...evento.target.parentElement.children];
    const paso = evento.key === "ArrowRight" ? 1 : -1;
    activarPestana(pestanas[(pestanas.indexOf(evento.target) + paso + pestanas.length) % pestanas.length]);
  }
  // Escape cierra los tooltips (1.4.13)
  if (evento.key === "Escape") {
    document.querySelectorAll(".con-tooltip").forEach((zona) => zona.classList.add("cerrado"));
  }
});

// Al salir del elemento, su tooltip puede volver a abrirse
for (const tipo of ["mouseout", "focusout"]) {
  document.addEventListener(tipo, (evento) => {
    const zona = evento.target.closest && evento.target.closest(".con-tooltip");
    if (zona && !zona.contains(evento.relatedTarget)) {
      zona.classList.remove("cerrado");
    }
  });
}
`;

/** Documento HTML completo. tema: "claro", "oscuro" o "" (según el dispositivo). */
function generarPagina(plantilla, pagina, css, tema) {
  const r = resolverPlantilla(plantilla, tema === "oscuro" ? "oscuro" : "claro");
  const atributoTema = tema === "" ? "" : ` data-tema="${tema}"`;
  return `<!DOCTYPE html>
<html lang="es"${atributoTema}>
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${PAGINAS[pagina].etiqueta} · ${escaparHtml(r["marca-nombre"])}</title>
  <style id="estilo-plantilla">
${css}</style>
</head>
<body>
  ${htmlCabecera(plantilla)}
  <main id="contenido">
${PAGINAS[pagina].crear(r)}
  </main>
  ${htmlPie(r)}
  <script>${COMPORTAMIENTO}</script>
</body>
</html>
`;
}
