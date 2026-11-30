/* =========================================================
   rocodrigo | Creador de identidades · ayudas comunes
   Formato de números, CUMPLE / NO CUMPLE, mensajes de error
   y descarga de archivos.
   ========================================================= */
"use strict";

/* =========================================================
   1. Crear elementos
   ========================================================= */

/** Crea un elemento con sus propiedades y su contenido. */
function crearElemento(etiqueta, propiedades = {}, ...contenido) {
  const elemento = Object.assign(document.createElement(etiqueta), propiedades);
  elemento.append(...contenido);
  return elemento;
}

/** Rellena un desplegable a partir de { valor: { etiqueta } }. */
function rellenarDesplegable(desplegable, opciones) {
  desplegable.append(...Object.entries(opciones).map(([valor, { etiqueta }]) => new Option(etiqueta, valor)));
}

/** Crea la etiqueta "✔ CUMPLE" o "✖ NO CUMPLE" (texto + icono + color). */
function crearEstado(cumple) {
  // El icono es decorativo: el lector de pantalla ya lee el texto
  const icono = crearElemento("span", {}, cumple ? "✔ " : "✖ ");
  icono.setAttribute("aria-hidden", "true");
  return crearElemento("span", { className: cumple ? "estado cumple" : "estado no-cumple" },
    icono, cumple ? "CUMPLE" : "NO CUMPLE");
}

/* =========================================================
   2. Formato de números y mensajes
   ========================================================= */

/** Número con coma decimal: 18.66 -> "18,66". */
function formatearNumero(numero) {
  return String(numero).replace(".", ",");
}

/** Ratio con dos decimales: 5.746 -> "5,75:1". */
function formatearRatio(ratio) {
  return ratio.toFixed(2).replace(".", ",") + ":1";
}

/** "5,75:1" o "48 px". */
function formatearValor(valor, tipo) {
  return tipo === "ratio" ? formatearRatio(valor) : formatearNumero(Math.round(valor * 10) / 10) + " px";
}

/** Valor de una variable como se enseña en pantalla. */
function textoValor(variable, valor) {
  switch (variable.tipo) {
    case "opcion":
      return variable.opciones.find(([opcion]) => opcion === valor)[1];
    case "casilla":
      return valor ? "Sí" : "No";
    case "imagen":
      return valor === "" ? "Sin imagen" : "Con imagen";
    case "numero":
      return formatearNumero(valor);
    default:
      return valor;
  }
}

/** Mensaje de confirmación visible y anunciado (role="status"). */
function anunciar(mensaje) {
  document.getElementById("estado-general").textContent = mensaje;
}

/* =========================================================
   3. Errores de los campos (3.3.1 y 3.3.3)
   Cada campo tiene su zona de error con id "error-" + id del campo.
   ========================================================= */

/** Marca el campo como erróneo y escribe el mensaje en su zona de error. */
function mostrarError(campo, mensaje) {
  campo.setAttribute("aria-invalid", "true");
  document.getElementById("error-" + campo.id).textContent = "Error: " + mensaje;
}

/** Quita la marca de error y vacía su mensaje. */
function limpiarError(campo) {
  campo.removeAttribute("aria-invalid");
  document.getElementById("error-" + campo.id).textContent = "";
}

/* =========================================================
   4. Archivos
   ========================================================= */

/** Nombre de archivo seguro: "Mi diseño 2" -> "mi-diseno-2". */
function nombreArchivo(nombre) {
  const sinTildes = nombre.normalize("NFD").replace(/[̀-ͯ]/g, "");
  return sinTildes.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "identidad";
}

/** Descarga un texto como archivo (sin servidor: Blob + enlace con download). */
function descargarArchivo(nombre, contenido, tipo) {
  const enlace = crearElemento("a", {
    href: URL.createObjectURL(new Blob([contenido], { type: tipo })),
    download: nombre
  });
  enlace.click();
  setTimeout(() => URL.revokeObjectURL(enlace.href), 1000);   // libera la memoria
}
