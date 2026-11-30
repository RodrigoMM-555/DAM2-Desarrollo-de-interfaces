/* =========================================================
   rocodrigo | Creador de identidades · editor en vivo
   Guarda el estado de la aplicación. Cada cambio actualiza la
   vista previa, la accesibilidad y el código exportable.
   También se encarga de deshacer y rehacer.
   ========================================================= */
"use strict";

/* =========================================================
   1. Estado
   ========================================================= */
const estado = {
  plantilla: crearPlantilla(PLANTILLAS_PARTIDA.rocodrigo.valores),
  // Última plantilla cargada o importada: a ella vuelve «Restablecer bloque»
  inicial: crearPlantilla(PLANTILLAS_PARTIDA.rocodrigo.valores),
  modo: "claro"   // modo que se edita y se ve: "claro" u "oscuro"
};

const MAXIMO_HISTORIAL = 50;
const historial = [copiarPlantilla(estado.plantilla)];
let posicion = 0;   // versión del historial que se está viendo
let esperaPaneles;

const botonDeshacer = document.getElementById("deshacer");
const botonRehacer = document.getElementById("rehacer");
const opcionesModo = document.querySelectorAll('input[name="modo-edicion"]');

/* =========================================================
   2. Actualizar la pantalla
   ========================================================= */

/** Actualiza todo. Los paneles lentos esperan a que se deje de escribir. */
function actualizar() {
  const conOscuro = modosPlantilla(estado.plantilla).includes("oscuro");
  if (!conOscuro && estado.modo === "oscuro") {
    estado.modo = "claro";
    pintarFormulario(estado.plantilla, estado.modo);
  }
  opcionesModo.forEach((opcion) => {
    opcion.checked = opcion.value === estado.modo;
    opcion.disabled = opcion.value === "oscuro" && !conOscuro;
  });

  pintarAutomaticos(estado.plantilla, estado.modo);
  actualizarVista(estado.plantilla, estado.modo);
  clearTimeout(esperaPaneles);
  esperaPaneles = setTimeout(actualizarPaneles, 200);
}

/** Accesibilidad, matriz, paleta y exportación. */
function actualizarPaneles() {
  pintarAccesibilidad(estado.plantilla, estado.modo);
  pintarPaleta(estado.plantilla);
  pintarExportacion();
}

/* =========================================================
   3. Cambios e historial
   ========================================================= */

/** Guarda la versión actual en el historial, si ha cambiado. */
function registrarCambio() {
  if (JSON.stringify(historial[posicion]) !== JSON.stringify(estado.plantilla)) {
    historial.splice(posicion + 1);   // al cambiar algo, ya no se puede rehacer
    historial.push(copiarPlantilla(estado.plantilla));
    if (historial.length > MAXIMO_HISTORIAL) {
      historial.shift();
    }
    posicion = historial.length - 1;
  }
  actualizarBotonesHistorial();
}

/** Activa o desactiva los botones de deshacer y rehacer. */
function actualizarBotonesHistorial() {
  botonDeshacer.disabled = posicion === 0;
  botonRehacer.disabled = posicion === historial.length - 1;
}

/** Cambia toda la plantilla: al cargar, importar, corregir o aplicar un estilo. */
function cambiarPlantilla(nueva, mensaje) {
  estado.plantilla = copiarPlantilla(nueva);
  pintarFormulario(estado.plantilla, estado.modo);
  actualizar();
  registrarCambio();
  anunciar(mensaje);
}

/** Abre otra plantilla y la recuerda para «Restablecer bloque». */
function abrirPlantilla(nueva, mensaje) {
  estado.inicial = copiarPlantilla(nueva);
  cambiarPlantilla(nueva, mensaje);
}

/** Se mueve por el historial: -1 deshace y 1 rehace. */
function moverHistorial(paso) {
  const nueva = posicion + paso;
  if (nueva < 0 || nueva >= historial.length) {
    return;
  }
  posicion = nueva;
  estado.plantilla = copiarPlantilla(historial[posicion]);
  pintarFormulario(estado.plantilla, estado.modo);
  actualizar();
  actualizarBotonesHistorial();
  anunciar(paso < 0 ? "Cambio deshecho." : "Cambio rehecho.");
}

/** Guarda el valor de una variable. undefined = volver al automático. */
function guardarValor(nombre, valor) {
  const destino = destinoVariable(estado.plantilla, nombre, estado.modo);
  if (valor === undefined) {
    delete destino[nombre];
  } else {
    destino[nombre] = valor;
  }
}

/* =========================================================
   4. Eventos del formulario
   ========================================================= */

/** Con cada tecla o clic: si el valor es válido, se aplica al momento. */
function alEscribir(evento) {
  let control = evento.target;
  if (control.dataset.selector !== undefined) {
    // Selector de color: escribe el hex en su campo
    const campo = document.getElementById(control.dataset.selector);
    campo.value = control.value.toUpperCase();
    limpiarError(campo);
    control = campo;
  }
  const variable = VARIABLES[control.name];
  if (variable === undefined || variable.tipo === "imagen") {
    return;
  }
  const valor = leerControl(control, variable, estado.modo);
  if (valor === undefined || esValorValido(variable, valor)) {
    guardarValor(variable.nombre, valor);
    actualizar();
  }
}

/** Al terminar de editar: muestra el error, si lo hay, y guarda en el historial. */
function alCambiar(evento) {
  const variable = VARIABLES[evento.target.name];
  if (variable !== undefined && variable.tipo === "imagen") {
    leerImagen(evento.target, variable);
    return;
  }
  if (variable !== undefined) {
    validarControl(evento.target, estado.modo);
  }
  registrarCambio();
}

/** Lee un logotipo y lo guarda como texto (data URL) dentro de la plantilla. */
function leerImagen(control, variable) {
  const archivo = control.files[0];
  if (archivo === undefined) {
    return;
  }
  if (archivo.size > MAXIMO_IMAGEN) {
    mostrarError(control, "la imagen ocupa más de " + MAXIMO_IMAGEN / 1024 + " KB. Elige una más pequeña.");
    return;
  }
  const lector = new FileReader();
  lector.onload = () => {
    if (!esValorValido(variable, lector.result)) {
      mostrarError(control, "el archivo debe ser una imagen PNG, JPG, WebP o SVG.");
      return;
    }
    limpiarError(control);
    guardarValor(variable.nombre, lector.result);
    actualizar();
    registrarCambio();
    anunciar("Logotipo añadido.");
  };
  lector.onerror = () => mostrarError(control, "no se ha podido leer el archivo. Prueba con otro.");
  lector.readAsDataURL(archivo);
}

/** Botones del formulario: «Auto», «Quitar» y «Restablecer bloque». */
function alPulsar(evento) {
  const { auto, restablecer } = evento.target.dataset;
  if (auto !== undefined) {
    const control = document.getElementById(auto);
    guardarValor(auto, undefined);
    control.value = "";
    limpiarError(control);
    control.focus();   // el botón se oculta: el foco no se pierde
    actualizar();
    registrarCambio();
  }
  if (restablecer !== undefined) {
    restablecerBloque(GRUPOS.find(({ id }) => id === restablecer));
  }
}

/** Devuelve un grupo a como estaba en la plantilla cargada. En modo oscuro solo cambia sus colores oscuros. */
function restablecerBloque(grupo) {
  const nueva = copiarPlantilla(estado.plantilla);
  for (const { nombre, tipo } of grupo.variables) {
    if (estado.modo === "oscuro" && tipo !== "color") {
      continue;
    }
    const destino = destinoVariable(nueva, nombre, estado.modo);
    const inicial = destinoVariable(estado.inicial, nombre, estado.modo);
    if (Object.hasOwn(inicial, nombre)) {
      destino[nombre] = inicial[nombre];
    } else {
      delete destino[nombre];
    }
  }
  cambiarPlantilla(nueva, "Bloque «" + grupo.titulo + "» restablecido en modo " + estado.modo + ".");
}

/** Cambia el modo que se edita y se ve. */
function cambiarModo(modo) {
  estado.modo = modo;
  pintarFormulario(estado.plantilla, modo);
  actualizar();
}

/** Ctrl+Z y Ctrl+Y (o Ctrl+Mayús+Z). Al escribir, se deja el deshacer del navegador. */
function alPulsarTecla(evento) {
  const tecla = evento.key.toLowerCase();
  const escribiendo = evento.target.matches('input[type="text"], input[type="number"], input[type="search"], textarea');
  if (!(evento.ctrlKey || evento.metaKey) || escribiendo || !["z", "y"].includes(tecla)) {
    return;
  }
  evento.preventDefault();
  moverHistorial(tecla === "y" || evento.shiftKey ? 1 : -1);
}
