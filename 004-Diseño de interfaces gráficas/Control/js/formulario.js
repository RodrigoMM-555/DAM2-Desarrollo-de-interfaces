/* =========================================================
   rocodrigo | Creador de identidades · formulario
   Crea los controles del editor a partir de definicion.js,
   los rellena y lee su valor.

   Cada control tiene id y name = nombre de la variable.
   Si está vacío y la variable lo admite, usa su valor
   automático, que se muestra como texto de ejemplo.
   ========================================================= */
"use strict";

const formularioEditor = document.getElementById("formulario-editor");

/* =========================================================
   1. Crear los controles
   ========================================================= */

/** Crea el control principal de una variable según su tipo. */
function crearControl(variable) {
  const { nombre, tipo } = variable;
  const comunes = { id: nombre, name: nombre };
  switch (tipo) {
    case "color":
      return crearElemento("input", { ...comunes, type: "text", autocomplete: "off", spellcheck: false });
    case "numero":
      return crearElemento("input", { ...comunes, type: "number", min: variable.min, max: variable.max, step: variable.paso });
    case "casilla":
      return crearElemento("input", { ...comunes, type: "checkbox" });
    case "imagen":
      return crearElemento("input", { ...comunes, type: "file", accept: "image/png,image/jpeg,image/webp,image/svg+xml" });
    case "texto":
      return variable.maximo > 120
        ? crearElemento("textarea", { ...comunes, maxLength: variable.maximo, rows: 3 })
        : crearElemento("input", { ...comunes, type: "text", maxLength: variable.maximo, autocomplete: "off" });
    default: {
      const desplegable = crearElemento("select", comunes);
      if (variable.hereda !== undefined) {
        desplegable.append(new Option("Automático", ""));   // su texto se completa al pintar
      }
      desplegable.append(...variable.opciones.map(([valor, texto]) => new Option(texto, valor)));
      return desplegable;
    }
  }
}

/** Crea un campo completo: etiqueta, control, botones, ayuda y error. */
function crearCampo(variable, grupo) {
  const { nombre, etiqueta, tipo } = variable;
  const control = crearControl(variable);
  const rotulo = crearElemento("label", { htmlFor: nombre }, etiqueta);
  const fila = crearElemento("div", { className: "fila-color" }, control);
  const descripciones = ["error-" + nombre];

  if (tipo === "color") {
    const selector = crearElemento("input", { type: "color", id: "selector-" + nombre });
    selector.setAttribute("aria-label", "Elegir color: " + grupo.titulo + ", " + etiqueta);
    selector.dataset.selector = nombre;
    fila.append(selector);
  }
  if (tipo === "imagen" || tipo === "color" || variable.hereda !== undefined) {
    const texto = tipo === "imagen" ? "Quitar" : "Auto";
    const boton = crearElemento("button", { type: "button", className: "boton-auto", hidden: true }, texto);
    boton.setAttribute("aria-label", tipo === "imagen"
      ? "Quitar imagen: " + etiqueta
      : "Auto: volver al valor automático de " + etiqueta);
    boton.dataset.auto = nombre;
    fila.append(boton);
  }

  const campo = crearElemento("div", { className: tipo === "casilla" ? "campo campo-casilla" : "campo" });
  campo.dataset.variable = nombre;
  campo.append(...(tipo === "casilla" ? [fila, rotulo] : [rotulo, fila]));

  const ayuda = tipo === "imagen"
    ? "PNG, JPG, WebP o SVG de hasta " + MAXIMO_IMAGEN / 1024 + " KB."
    : variable.ayuda;
  if (ayuda !== undefined) {
    campo.append(crearElemento("p", { id: "ayuda-" + nombre, className: "ayuda" }, ayuda));
    descripciones.unshift("ayuda-" + nombre);
  }
  const error = crearElemento("p", { id: "error-" + nombre, className: "error" });
  error.setAttribute("role", "alert");
  campo.append(error);
  control.setAttribute("aria-describedby", descripciones.join(" "));
  return campo;
}

/** Crea un grupo desplegable con sus campos. */
function crearGrupo(grupo) {
  const restablecer = crearElemento("button", { type: "button", className: "boton-contorno boton-mini" }, "Restablecer bloque");
  restablecer.setAttribute("aria-label", "Restablecer bloque: " + grupo.titulo);
  restablecer.dataset.restablecer = grupo.id;

  return crearElemento("details", { id: "grupo-" + grupo.id, className: "grupo" },
    crearElemento("summary", {}, grupo.titulo),
    crearElemento("div", { className: "rejilla-campos" },
      ...grupo.variables.map((variable) => crearCampo(variable, grupo))),
    restablecer);
}

/** Crea todo el editor. */
function crearFormulario() {
  for (const bloque of BLOQUES) {
    formularioEditor.append(crearElemento("div", { className: "bloque" },
      crearElemento("h3", {}, bloque.titulo),
      ...bloque.grupos.map(crearGrupo)));
  }
}

/* =========================================================
   2. Escribir la plantilla en los controles
   ========================================================= */

/** Actualiza lo que depende de otras variables: valores automáticos y botones «Auto». */
function pintarAutomaticos(plantilla, modo) {
  const resueltos = resolverPlantilla(plantilla, modo);
  for (const variable of Object.values(VARIABLES)) {
    const { nombre, tipo } = variable;
    const control = document.getElementById(nombre);
    const automatico = admiteAutomatico(variable, modo);
    const cambiada = Object.hasOwn(destinoVariable(plantilla, nombre, modo), nombre);

    if (tipo === "color" || tipo === "numero") {
      control.placeholder = automatico ? "Auto: " + textoValor(variable, resueltos[nombre]) : "";
    }
    if (tipo === "opcion" && automatico) {
      control.options[0].textContent = "Automático" + (cambiada ? "" : ": " + textoValor(variable, resueltos[nombre]));
    }
    if (tipo === "color") {
      document.getElementById("selector-" + nombre).value = resueltos[nombre].toLowerCase();
    }
    const boton = formularioEditor.querySelector('[data-auto="' + nombre + '"]');
    if (boton !== null) {
      boton.hidden = tipo === "imagen" ? resueltos[nombre] === "" : !(automatico && cambiada);
    }
  }
}

/** Escribe toda la plantilla en el formulario y quita los errores. */
function pintarFormulario(plantilla, modo) {
  const resueltos = resolverPlantilla(plantilla, modo);
  for (const variable of Object.values(VARIABLES)) {
    const { nombre, tipo } = variable;
    const control = document.getElementById(nombre);
    const propios = destinoVariable(plantilla, nombre, modo);
    if (tipo === "casilla") {
      control.checked = resueltos[nombre];
    } else if (tipo === "imagen") {
      control.value = "";   // el navegador solo permite vaciar este campo
    } else if (admiteAutomatico(variable, modo) && !Object.hasOwn(propios, nombre)) {
      control.value = "";
    } else {
      control.value = String(resueltos[nombre]);
    }
    limpiarError(control);
  }
  pintarAutomaticos(plantilla, modo);
}

/* =========================================================
   3. Leer y validar un control
   ========================================================= */

/** Valor de un control. undefined = automático. */
function leerControl(control, variable, modo) {
  if (variable.tipo === "casilla") {
    return control.checked;
  }
  if (variable.tipo === "texto") {
    return control.value;
  }
  const texto = control.value.trim();
  // Un número mal escrito también llega vacío: badInput lo distingue
  if (texto === "" && !control.validity.badInput && admiteAutomatico(variable, modo)) {
    return undefined;
  }
  if (variable.tipo === "numero") {
    return texto === "" ? NaN : Number(texto);
  }
  return variable.tipo === "color" ? texto.toUpperCase() : control.value;
}

/** Mensaje que dice qué falla y cómo corregirlo. */
function mensajeDeError(variable, modo) {
  const opcional = admiteAutomatico(variable, modo) ? " Déjalo vacío para usar el valor automático." : "";
  if (variable.tipo === "numero") {
    return "«" + variable.etiqueta + "» debe ser un número entre " + formatearNumero(variable.min) +
      " y " + formatearNumero(variable.max) + "." + opcional;
  }
  return "«" + variable.etiqueta + "» debe ser # seguido de 6 caracteres del 0 al 9 o de la A a la F, por ejemplo #1565C0." + opcional;
}

/** Valida un control y muestra u oculta su error. */
function validarControl(control, modo) {
  const variable = VARIABLES[control.name];
  if (variable.tipo === "imagen") {
    return true;   // se valida al elegir el archivo
  }
  const valor = leerControl(control, variable, modo);
  if (valor !== undefined && !esValorValido(variable, valor)) {
    mostrarError(control, mensajeDeError(variable, modo));
    return false;
  }
  if (variable.tipo === "color" && valor !== undefined) {
    control.value = valor;   // en mayúsculas y sin espacios
  }
  limpiarError(control);
  return true;
}

/** Abre el grupo de un control, lo deja visible y le pone el foco. */
function irAControl(control) {
  const campo = control.closest(".campo");
  if (campo.hidden) {
    // Estaba oculto por el buscador o por el modo básico
    document.getElementById("buscador").value = "";
    document.getElementById("nivel-editor").value = "avanzado";
    filtrarEditor();
  }
  control.closest("details").open = true;
  control.focus();
  control.scrollIntoView({ block: "center" });
}

/** Valida todo el editor y lleva el foco al primer error. */
function validarFormulario(modo) {
  const controles = [...formularioEditor.elements].filter((control) => control.name !== "");
  const erroneos = controles.filter((control) => !validarControl(control, modo));
  if (erroneos.length > 0) {
    irAControl(erroneos[0]);
  }
  return erroneos.length === 0;
}

/* =========================================================
   4. Buscador y modo básico o avanzado
   ========================================================= */

/** Texto sin mayúsculas ni tildes, para buscar. */
function normalizarTexto(texto) {
  return texto.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");
}

/** Muestra solo los campos que coinciden con la búsqueda y con el nivel elegido. */
function filtrarEditor() {
  const busqueda = normalizarTexto(document.getElementById("buscador").value.trim());
  const soloBasico = document.getElementById("nivel-editor").value === "basico";
  let encontrados = 0;

  for (const grupo of GRUPOS) {
    let visibles = 0;
    for (const variable of grupo.variables) {
      const texto = normalizarTexto(grupo.titulo + " " + variable.etiqueta + " " + variable.nombre);
      // Al buscar se miran también las opciones avanzadas
      const visible = busqueda === "" ? !soloBasico || variable.basico === true : texto.includes(busqueda);
      document.getElementById(variable.nombre).closest(".campo").hidden = !visible;
      visibles += visible ? 1 : 0;
    }
    const detalles = document.getElementById("grupo-" + grupo.id);
    detalles.hidden = visibles === 0;
    if (busqueda !== "") {
      detalles.open = visibles > 0;
    }
    encontrados += visibles;
  }
  for (const bloque of formularioEditor.querySelectorAll(".bloque")) {
    bloque.hidden = bloque.querySelector("details:not([hidden])") === null;
  }
  document.getElementById("resultado-busqueda").textContent =
    encontrados === 0 ? "No hay opciones con ese nombre." : encontrados + " opciones.";
}

/* =========================================================
   5. Arranque
   ========================================================= */
crearFormulario();
filtrarEditor();
document.getElementById("buscador").addEventListener("input", filtrarEditor);
document.getElementById("nivel-editor").addEventListener("change", filtrarEditor);
