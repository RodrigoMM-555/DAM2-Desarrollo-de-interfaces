/* =========================================================
   rocodrigo | Creador de identidades · guardar y exportar
   Plantillas del navegador (localStorage), importación de
   JSON y exportación en varios formatos.
   ========================================================= */
"use strict";

/* =========================================================
   1. Elementos de la página
   ========================================================= */
// Es la misma clave de la versión 1: las plantillas antiguas siguen apareciendo
const CLAVE_ALMACEN = "rocodrigo-plantillas";

const campoNombre = document.getElementById("nombre-plantilla");
const listaPlantillas = document.getElementById("lista-plantillas");
const grupoGuardadas = document.getElementById("grupo-guardadas");
const botonBorrar = document.getElementById("borrar-plantilla");
const campoImportar = document.getElementById("importar-json");
const listaFormatos = document.getElementById("formato-exportar");
const codigoExportar = document.getElementById("codigo-exportar");

/* =========================================================
   2. localStorage: { "nombre": plantilla, ... } en formato JSON
   ========================================================= */

/** Lee las plantillas guardadas. Si no hay o están dañadas, devuelve {}. */
function leerGuardadas() {
  try {
    const guardadas = JSON.parse(localStorage.getItem(CLAVE_ALMACEN));
    return esObjeto(guardadas) ? guardadas : {};
  } catch {
    return {};
  }
}

/** Guarda todas las plantillas. Devuelve false si no hay espacio o no está permitido. */
function escribirGuardadas(guardadas) {
  try {
    localStorage.setItem(CLAVE_ALMACEN, JSON.stringify(guardadas));
    return true;
  } catch {
    return false;
  }
}

/** Nombre de una plantilla guardada a partir del valor de su opción. */
function nombreGuardada(valor) {
  return valor.replace("guardada:", "");
}

/**
 * Plantilla de una opción: "partida:<id>" o "guardada:<nombre>".
 * Convierte las de la versión 1. Devuelve null si está dañada.
 */
function obtenerPlantilla(valor) {
  if (valor.startsWith("partida:")) {
    return crearPlantilla(PLANTILLAS_PARTIDA[valor.replace("partida:", "")].valores);
  }
  const resultado = normalizarPlantilla(leerGuardadas()[nombreGuardada(valor)]);
  return resultado === null ? null : resultado.plantilla;
}

/* =========================================================
   3. Lista de plantillas
   ========================================================= */

/** "Borrar" solo se puede usar con plantillas guardadas, no con las de partida. */
function actualizarBotonBorrar() {
  botonBorrar.disabled = !listaPlantillas.value.startsWith("guardada:");
}

/** Vuelve a pintar las plantillas guardadas en todos los desplegables. */
function pintarLista(valorSeleccionado) {
  const nombres = Object.keys(leerGuardadas());
  if (nombres.length === 0) {
    // Estado vacío dentro del propio desplegable
    const vacia = new Option("(todavía no has guardado ninguna)", "");
    vacia.disabled = true;
    grupoGuardadas.replaceChildren(vacia);
  } else {
    grupoGuardadas.replaceChildren(...nombres.map((nombre) => new Option(nombre, "guardada:" + nombre)));
  }
  if (valorSeleccionado !== undefined) {
    listaPlantillas.value = valorSeleccionado;
  }
  actualizarBotonBorrar();
  pintarListasComparar();
}

/* =========================================================
   4. Guardar, cargar, borrar e importar
   ========================================================= */

/** Al pulsar "Guardar plantilla". */
function guardarPlantilla(evento) {
  evento.preventDefault();
  const nombre = campoNombre.value.trim();

  if (nombre === "") {
    mostrarError(campoNombre, "escribe un nombre para la plantilla, por ejemplo «Mi web».");
    campoNombre.focus();
    return;
  }
  limpiarError(campoNombre);

  if (!validarFormulario(estado.modo)) {
    anunciar("No se ha guardado: corrige primero los errores del editor.");
    return;
  }

  const guardadas = leerGuardadas();
  if (Object.hasOwn(guardadas, nombre) && !confirm("Ya existe una plantilla llamada «" + nombre + "». ¿Quieres sustituirla?")) {
    return;
  }
  guardadas[nombre] = estado.plantilla;

  if (!escribirGuardadas(guardadas)) {
    anunciar("No se ha podido guardar: no queda espacio o el navegador no lo permite. " +
      "Usa logotipos más pequeños o exporta la plantilla en JSON.");
    return;
  }
  pintarLista("guardada:" + nombre);
  anunciar("Plantilla «" + nombre + "» guardada.");
}

/** Al pulsar "Cargar". */
function cargarPlantilla() {
  const valor = listaPlantillas.value;
  const titulo = listaPlantillas.selectedOptions[0].textContent;
  const plantilla = obtenerPlantilla(valor);
  if (plantilla === null) {
    anunciar("No se ha podido cargar «" + titulo + "»: sus datos están dañados.");
    return;
  }
  // Con una guardada se rellena su nombre, para volver a guardarla con cambios
  campoNombre.value = valor.startsWith("guardada:") ? nombreGuardada(valor) : "";
  abrirPlantilla(plantilla, "Plantilla «" + titulo + "» cargada.");
}

/** Al pulsar "Borrar": pide confirmación antes. */
function borrarPlantilla() {
  const nombre = nombreGuardada(listaPlantillas.value);
  if (!confirm("¿Seguro que quieres borrar la plantilla «" + nombre + "»? No se puede deshacer.")) {
    return;
  }
  const guardadas = leerGuardadas();
  delete guardadas[nombre];
  if (!escribirGuardadas(guardadas)) {
    anunciar("No se ha podido borrar: el navegador no lo permite.");
    return;
  }
  pintarLista("partida:rocodrigo");
  anunciar("Plantilla «" + nombre + "» borrada.");
  listaPlantillas.focus();   // el botón Borrar queda deshabilitado: el foco no se pierde
}

/** Carga en el editor una plantilla de un archivo JSON. */
function importarJson() {
  const archivo = campoImportar.files[0];
  if (archivo === undefined) {
    return;
  }
  const lector = new FileReader();
  lector.onload = () => {
    let datos = null;
    try {
      datos = JSON.parse(lector.result);
    } catch {
      // Si no es JSON, datos sigue siendo null y se muestra el error de abajo
    }
    const resultado = normalizarPlantilla(datos);
    campoImportar.value = "";   // permite volver a elegir el mismo archivo
    if (resultado === null) {
      mostrarError(campoImportar, "el archivo no es una plantilla válida. Elige un JSON exportado desde aquí.");
      return;
    }
    limpiarError(campoImportar);
    campoNombre.value = typeof datos.nombre === "string" ? datos.nombre : "";
    const { length } = resultado.ignorados;
    abrirPlantilla(resultado.plantilla, "Plantilla importada. Para conservarla, guárdala." +
      (length > 0 ? " Valores no válidos que se han ignorado: " + length + "." : ""));
  };
  lector.onerror = () => mostrarError(campoImportar, "no se ha podido leer el archivo. Prueba con otro.");
  lector.readAsText(archivo);
}

/* =========================================================
   5. Exportar
   ========================================================= */

/** Comentario inicial del CSS exportado. */
function cabeceraCss() {
  return "/* Creado con el Creador de identidades rocodrigo\n   Accesibilidad: " +
    textoPuntuacion(comprobarPlantilla(estado.plantilla)) + " */\n\n";
}

// "final" es lo que se añade al nombre del archivo
const FORMATOS = {
  css: {
    etiqueta: "CSS completo", final: ".css", tipo: "text/css",
    crear: () => cabeceraCss() + generarCss(estado.plantilla)
  },
  variables: {
    etiqueta: "Solo variables CSS", final: "-variables.css", tipo: "text/css",
    crear: () => cabeceraCss() + generarVariablesCss(estado.plantilla)
  },
  html: {
    etiqueta: "HTML de la página de ejemplo", final: "-ejemplo.html", tipo: "text/html",
    crear: () => generarPagina(estado.plantilla, listaPaginas.value, generarCss(estado.plantilla), "")
  },
  json: {
    etiqueta: "JSON (para volver a importarlo)", final: ".json", tipo: "application/json",
    crear: () => JSON.stringify({ nombre: campoNombre.value.trim(), ...estado.plantilla }, null, 2)
  },
  manual: {
    etiqueta: "Manual de identidad (HTML)", final: "-manual.html", tipo: "text/html",
    crear: () => generarManual(estado.plantilla)
  }
};

/** Escribe el código del formato elegido. */
function pintarExportacion() {
  codigoExportar.value = FORMATOS[listaFormatos.value].crear();
}

/** Descarga el formato elegido. */
function descargarExportacion() {
  const { final, tipo, crear } = FORMATOS[listaFormatos.value];
  const nombre = campoNombre.value.trim() || resolverPlantilla(estado.plantilla, "claro")["marca-nombre"];
  const archivo = nombreArchivo(nombre) + final;
  descargarArchivo(archivo, crear(), tipo);
  anunciar("Descargando " + archivo + ".");
}

/** Copia el código. Si no se puede, lo deja seleccionado para Ctrl+C. */
function copiarExportacion() {
  pintarExportacion();   // por si había un cambio pendiente de pintar
  const seleccionarParaCopiar = () => {
    codigoExportar.focus();
    codigoExportar.select();
    anunciar("No se ha podido copiar automáticamente: el código está seleccionado, pulsa Ctrl+C.");
  };
  if (navigator.clipboard === undefined) {
    seleccionarParaCopiar();
    return;
  }
  navigator.clipboard.writeText(codigoExportar.value)
    .then(() => anunciar("Código copiado al portapapeles."))
    .catch(seleccionarParaCopiar);
}

/** Abre el manual en otra pestaña, desde donde se puede imprimir o guardar como PDF. */
function verManual() {
  const direccion = URL.createObjectURL(new Blob([generarManual(estado.plantilla)], { type: "text/html" }));
  if (window.open(direccion) === null) {
    anunciar("El navegador ha bloqueado la pestaña. Permite las ventanas emergentes o descarga el manual.");
  }
  setTimeout(() => URL.revokeObjectURL(direccion), 60000);
}

/* =========================================================
   6. Arranque
   ========================================================= */
rellenarDesplegable(listaFormatos, FORMATOS);
document.getElementById("grupo-partida").append(
  ...Object.entries(PLANTILLAS_PARTIDA).map(([id, { etiqueta }]) => new Option(etiqueta, "partida:" + id)));

document.getElementById("formulario-guardar").addEventListener("submit", guardarPlantilla);
document.getElementById("cargar-plantilla").addEventListener("click", cargarPlantilla);
botonBorrar.addEventListener("click", borrarPlantilla);
listaPlantillas.addEventListener("change", actualizarBotonBorrar);
campoImportar.addEventListener("change", importarJson);
listaFormatos.addEventListener("change", pintarExportacion);
document.getElementById("descargar-exportacion").addEventListener("click", descargarExportacion);
document.getElementById("copiar-exportacion").addEventListener("click", copiarExportacion);
document.getElementById("ver-manual").addEventListener("click", verManual);
