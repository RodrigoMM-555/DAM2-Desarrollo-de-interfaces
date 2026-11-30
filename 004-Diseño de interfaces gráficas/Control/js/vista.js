/* =========================================================
   rocodrigo | Creador de identidades · vista previa
   Muestra las páginas dentro de un <iframe>: así las media
   queries usan el ancho del dispositivo elegido y los estilos
   no se mezclan con los de esta aplicación.
   ========================================================= */
"use strict";

const marcoVista = document.getElementById("vista");
const zonaVista = document.getElementById("zona-vista");
const listaPaginas = document.getElementById("pagina-vista");
const listaDispositivos = document.getElementById("dispositivo-vista");
const listaVision = document.getElementById("vision-vista");
const casillaEditar = document.getElementById("clic-editar");

let ultimaPagina = "";    // último HTML cargado, sin el CSS

/* =========================================================
   1. Cargar y actualizar
   ========================================================= */

/** Escribe el CSS en un documento de vista previa. */
function ponerCss(documento, css) {
  const estilo = documento.getElementById("estilo-plantilla");
  if (estilo !== null) {
    estilo.textContent = css;
  }
}

/** Actualiza la vista. Si solo cambia el CSS, no recarga la página. */
function actualizarVista(plantilla, modo) {
  const css = generarCss(plantilla);
  const pagina = generarPagina(plantilla, listaPaginas.value, "", modo);
  if (pagina === ultimaPagina) {
    ponerCss(marcoVista.contentDocument, css);
    return;
  }
  ultimaPagina = pagina;
  const desplazamiento = marcoVista.contentWindow.scrollY;
  marcoVista.onload = () => {
    // Se vuelve a generar: la plantilla puede haber cambiado mientras cargaba
    ponerCss(marcoVista.contentDocument, generarCss(estado.plantilla));
    prepararDocumento(marcoVista.contentDocument);
    marcoVista.contentWindow.scrollTo(0, desplazamiento);
  };
  marcoVista.srcdoc = generarPagina(plantilla, listaPaginas.value, css, modo);
}

/** Da al marco el ancho del dispositivo y lo reduce si no cabe. */
function ajustarDispositivo() {
  const disponible = zonaVista.clientWidth;
  const ancho = Number(listaDispositivos.value) || disponible;
  const escala = Math.min(1, disponible / ancho);
  // Deja sitio a los controles de arriba, sin ser demasiado baja ni alta
  const alto = Math.min(800, Math.max(400, window.innerHeight - 440));
  marcoVista.style.width = ancho + "px";
  marcoVista.style.height = alto / escala + "px";
  marcoVista.style.transform = "scale(" + escala + ")";
  zonaVista.style.height = alto + "px";
  document.getElementById("medida-vista").textContent =
    Math.round(ancho) + " px de ancho" + (escala < 1 ? ", reducido al " + Math.round(escala * 100) + " %." : ".");
}

/** Simula un tipo de visión con un filtro SVG. */
function aplicarVision() {
  marcoVista.style.filter = listaVision.value === "" ? "" : "url(#" + listaVision.value + ")";
}

/* =========================================================
   2. Clic para editar
   ========================================================= */

// [selector, grupo del editor]. Se usa el elemento más cercano al clic
// y, para cada elemento, la primera línea que coincide.
const ELEMENTOS_EDITABLES = [
  [".logo", "marca"],
  [".boton:disabled", "botones"],
  [".boton-secundario", "boton-secundario"],
  [".boton-contorno", "boton-contorno"],
  [".boton-texto", "boton-texto"],
  [".boton-peligro", "boton-peligro"],
  [".boton-pequeno, .boton-grande, .boton-ancho", "botones"],
  [".boton", "boton-primario"],
  ["input, select, textarea, label, legend", "formularios"],
  [".mensaje-error, .mensaje-exito", "estados"],
  [".alerta, dialog, .tooltip, progress, .carga, .vacio", "mensajes"],
  [".migas, .paginacion, .pestanas, .acordeon", "navegacion"],
  [".tabla", "tablas"],
  [".icono, .imagen, figcaption", "imagenes"],
  ["blockquote, pre, code, hr, .insignia, .avatar, main li", "contenido"],
  ["h1, h2, h3, h4, h5, h6, p", "tipografia"],
  ["main a", "colores"],
  [".articulo", "articulos"],
  [".tarjeta", "tarjetas"],
  [".lateral", "lateral"],
  [".cabecera", "cabecera"],
  [".pie", "pie"],
  [".hero", "hero"],
  [".rejilla", "responsive"],
  [".seccion", "secciones"],
  ["body", "colores"]
];

/** Grupo del editor y elemento que corresponden a un elemento de la vista. */
function buscarEditable(elemento) {
  for (let actual = elemento; actual !== null; actual = actual.parentElement) {
    const encontrado = ELEMENTOS_EDITABLES.find(([selector]) => actual.matches(selector));
    if (encontrado !== undefined) {
      return { elemento: actual, grupo: encontrado[1] };
    }
  }
  return null;
}

/** Abre un grupo del editor y lleva el foco a su primer campo visible. */
function abrirGrupo(idGrupo) {
  const grupo = GRUPOS.find(({ id }) => id === idGrupo);
  const controles = grupo.variables.map(({ nombre }) => document.getElementById(nombre));
  irAControl(controles.find((control) => !control.closest(".campo").hidden) || controles[0]);
  anunciar("Editando: " + grupo.titulo + ".");
}

/** Añade los eventos a la página que se acaba de cargar. */
function prepararDocumento(documento) {
  const marcar = (elemento) => {
    documento.querySelectorAll("[data-marcado]").forEach((marcado) => {
      marcado.style.removeProperty("outline");
      marcado.removeAttribute("data-marcado");
    });
    if (elemento !== undefined) {
      elemento.style.setProperty("outline", "3px dashed #D6006C", "important");
      elemento.setAttribute("data-marcado", "");
    }
  };

  documento.addEventListener("mouseover", (evento) => {
    const editable = casillaEditar.checked ? buscarEditable(evento.target) : null;
    marcar(editable === null ? undefined : editable.elemento);
  });
  documento.documentElement.addEventListener("mouseleave", () => marcar());

  // En fase de captura (true): se ejecuta antes que el código de la página
  documento.addEventListener("click", (evento) => {
    if (casillaEditar.checked) {
      evento.preventDefault();
      evento.stopPropagation();
      const editable = buscarEditable(evento.target);
      if (editable !== null) {
        abrirGrupo(editable.grupo);
      }
      return;
    }
    // Los enlaces son de ejemplo. El de saltar al contenido se simula
    const enlace = evento.target.closest("a");
    if (enlace !== null) {
      evento.preventDefault();
      if (enlace.classList.contains("saltar")) {
        documento.getElementById("contenido").scrollIntoView();
      }
    }
  }, true);

  // Los formularios no se envían, salvo los que cierran una ventana modal
  documento.addEventListener("submit", (evento) => {
    if (evento.target.getAttribute("method") !== "dialog") {
      evento.preventDefault();
    }
  });
}

/* =========================================================
   3. Pruebas en la página real: 1.4.10 y 1.4.12
   Cargan cada página en un marco oculto de 320 px.
   ========================================================= */

// Valores de 1.4.12 Espaciado del texto
const CSS_ESPACIADO = `
* { line-height: 1.5 !important; letter-spacing: 0.12em !important; word-spacing: 0.16em !important; }
p { margin-bottom: 2em !important; }`;

/** Carga una página en un marco y espera a que esté lista. */
function cargarEnMarco(marco, html) {
  return new Promise((resolver) => {
    marco.onload = () => resolver(marco.contentDocument);
    marco.srcdoc = html;
  });
}

/** Indica si la página obliga a desplazarse en horizontal. */
function seDesborda(documento) {
  return documento.documentElement.scrollWidth > documento.documentElement.clientWidth;
}

/** Elementos que recortan su texto. No cuentan los que tienen su propio desplazamiento. */
function hayTextoCortado(documento) {
  return [...documento.querySelectorAll("body *")].some((elemento) => {
    const { overflowX, overflowY } = documento.defaultView.getComputedStyle(elemento);
    const recortaAncho = ["hidden", "clip"].includes(overflowX) && elemento.scrollWidth > elemento.clientWidth + 1;
    const recortaAlto = ["hidden", "clip"].includes(overflowY) && elemento.scrollHeight > elemento.clientHeight + 1;
    return elemento.textContent.trim() !== "" && elemento.tagName !== "PROGRESS" && (recortaAncho || recortaAlto);
  });
}

/** Prueba todas las páginas. Devuelve [{ criterio, nombre, cumple }]. */
async function probarPaginas(plantilla) {
  const marco = crearElemento("iframe", { className: "marco-pruebas", title: "Pruebas", tabIndex: -1, inert: true });
  marco.setAttribute("aria-hidden", "true");
  document.body.append(marco);
  const css = generarCss(plantilla);
  const resultados = [];

  for (const pagina of Object.keys(PAGINAS)) {
    const { etiqueta } = PAGINAS[pagina];
    const documento = await cargarEnMarco(marco, generarPagina(plantilla, pagina, css, "claro"));
    // Con el menú abierto, para que también se compruebe
    documento.querySelector(".menu-boton").setAttribute("aria-expanded", "true");
    resultados.push({ criterio: "1.4.10", nombre: etiqueta + ": cabe en 320 px", cumple: !seDesborda(documento) });
    ponerCss(documento, css + CSS_ESPACIADO);
    resultados.push({
      criterio: "1.4.12", nombre: etiqueta + ": admite más espaciado de texto",
      cumple: !seDesborda(documento) && !hayTextoCortado(documento)
    });
  }
  marco.remove();
  return resultados;
}

/* =========================================================
   4. Arranque
   ========================================================= */
rellenarDesplegable(listaPaginas, PAGINAS);
listaDispositivos.addEventListener("change", ajustarDispositivo);
listaVision.addEventListener("change", aplicarVision);
window.addEventListener("resize", ajustarDispositivo);
new ResizeObserver(ajustarDispositivo).observe(zonaVista);
