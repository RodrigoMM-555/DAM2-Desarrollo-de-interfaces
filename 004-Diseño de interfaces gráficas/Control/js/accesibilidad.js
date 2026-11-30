/* =========================================================
   rocodrigo | Creador de identidades · panel de accesibilidad
   Muestra la puntuación, los fallos con su botón «Corregir»,
   las recomendaciones, la matriz y las pruebas a 320 px.
   ========================================================= */
"use strict";

const medidor = document.getElementById("medidor");
const textoMedidor = document.getElementById("texto-medidor");
const botonCorregirTodo = document.getElementById("corregir-todo");
const botonProbar = document.getElementById("probar-paginas");
const estadoPruebas = document.getElementById("estado-pruebas");

/* =========================================================
   1. Puntuación y comprobaciones
   ========================================================= */

/** Resumen: "153 de 153 comprobaciones WCAG 2.2 AA cumplen (100 %)". */
function textoPuntuacion(resultados) {
  const cumplidas = resultados.filter(({ cumple }) => cumple).length;
  return cumplidas + " de " + resultados.length + " comprobaciones WCAG 2.2 AA cumplen (" +
    porcentajeCumplido(cumplidas, resultados.length) + " %)";
}

/** Barra <meter> y su texto, para no depender solo de lo visual. */
function pintarMedidor(resultados) {
  // Rojo por debajo de la mitad, amarillo hasta el total, verde si cumple todo
  const total = resultados.length;
  medidor.max = total;
  medidor.low = total / 2;
  medidor.high = total;
  medidor.optimum = total;
  medidor.value = resultados.filter(({ cumple }) => cumple).length;

  // Solo se escribe si cambia: así el lector de pantalla no lo repite
  const texto = textoPuntuacion(resultados) + ".";
  if (textoMedidor.textContent !== texto) {
    textoMedidor.textContent = texto;
  }
}

/** Línea de una comprobación. Si falla, añade el botón «Corregir». */
function crearLinea(resultado) {
  const { criterio, nombre, valor, minimo, tipo, modo, cumple } = resultado;
  const textoModo = criterio === "2.5.8" ? "" : " (modo " + modo + ")";
  const textoMinimo = formatearNumero(minimo) + (tipo === "ratio" ? ":1" : " px");
  const linea = crearElemento("li", {}, crearEstado(cumple),
    " " + criterio + " · " + nombre + textoModo + ": " + formatearValor(valor, tipo) + " (mínimo " + textoMinimo + ") ");
  if (!cumple) {
    const boton = crearElemento("button", { type: "button", className: "boton-mini" }, "Corregir");
    boton.setAttribute("aria-label", "Corregir: " + nombre + textoModo);
    boton.addEventListener("click", () => corregirFallo(resultado));
    linea.append(boton);
  }
  return linea;
}

/** Aplica una corrección y explica qué ha cambiado. */
function corregirFallo(resultado) {
  const correccion = buscarCorreccion(estado.plantilla, resultado);
  if (correccion === null) {
    anunciar("No hay una corrección automática para «" + resultado.nombre +
      "» que no empeore otras comprobaciones. Cambia a mano sus dos colores.");
  } else {
    const variable = VARIABLES[correccion.nombre];
    const grupo = GRUPOS.find(({ variables }) => variables.includes(variable));
    cambiarPlantilla(correccion.plantilla, "Corregido: " + grupo.titulo + ", " + variable.etiqueta + " pasa de " +
      textoValor(variable, correccion.antes) + " a " + textoValor(variable, correccion.despues) + ".");
    actualizarPaneles();
  }
  // La lista se vuelve a crear: el foco va a su título para no perderse
  document.getElementById("titulo-fallos").focus();
}

/** Corrige todos los fallos posibles en un solo paso del historial. */
function corregirTodosLosFallos() {
  const { plantilla, cambios } = corregirTodo(estado.plantilla);
  const pendientes = comprobarPlantilla(plantilla).filter(({ cumple }) => !cumple).length;
  cambiarPlantilla(plantilla, "Cambios aplicados: " + cambios + ". " +
    (pendientes === 0 ? "Ya cumple todas las comprobaciones." : "Fallos que debes corregir a mano: " + pendientes + "."));
  actualizarPaneles();
  document.getElementById("titulo-fallos").focus();
}

/** Escribe una lista de textos. */
function pintarAvisos(avisos) {
  document.getElementById("lista-avisos").replaceChildren(...avisos.map((aviso) => crearElemento("li", {}, aviso)));
  document.getElementById("bloque-avisos").hidden = avisos.length === 0;
}

/* =========================================================
   2. Matriz de contraste
   ========================================================= */

/** Celda de la matriz: muestra, ratio y uso (texto, no solo color). */
function crearCeldaMatriz(color, fondo) {
  const ratio = ratioContraste(color, fondo);
  const muestra = crearElemento("span", { className: "muestra-matriz" }, "Aa");
  muestra.style.color = color;
  muestra.style.backgroundColor = fondo;
  muestra.setAttribute("aria-hidden", "true");
  return crearElemento("td", {}, muestra, formatearRatio(ratio), crearElemento("br"), usoContraste(ratio));
}

/** Tabla: colores de texto en filas y fondos en columnas. */
function pintarMatriz(plantilla, modo) {
  const r = resolverPlantilla(plantilla, modo);
  const cabecera = (nombre, scope) => crearElemento("th", { scope }, VARIABLES[nombre].etiqueta);
  document.getElementById("modo-matriz").textContent = modo;
  document.getElementById("cabecera-matriz").replaceChildren(
    crearElemento("th", { scope: "col" }, "Color"),
    ...FONDOS_MATRIZ.map((fondo) => cabecera(fondo, "col")));
  document.getElementById("cuerpo-matriz").replaceChildren(
    ...COLORES_MATRIZ.map((color) => crearElemento("tr", {},
      cabecera(color, "row"),
      ...FONDOS_MATRIZ.map((fondo) => crearCeldaMatriz(r[color], r[fondo])))));
}

/* =========================================================
   3. Pintar el panel completo
   ========================================================= */
let plantillaProbada = "";   // plantilla de la última prueba a 320 px

/** Actualiza todo el panel. */
function pintarAccesibilidad(plantilla, modo) {
  const resultados = comprobarPlantilla(plantilla);
  const fallos = resultados.filter(({ cumple }) => !cumple);
  const correctos = resultados.filter(({ cumple }) => cumple);

  pintarMedidor(resultados);
  document.getElementById("titulo-fallos").textContent = "Fallos (" + fallos.length + ")";
  document.getElementById("sin-fallos").hidden = fallos.length > 0;
  document.getElementById("lista-fallos").replaceChildren(...fallos.map(crearLinea));
  document.getElementById("resumen-correctos").textContent = "Comprobaciones que cumplen (" + correctos.length + ")";
  document.getElementById("lista-correctos").replaceChildren(...correctos.map(crearLinea));
  botonCorregirTodo.hidden = fallos.length === 0;
  pintarAvisos(avisosPlantilla(plantilla));
  pintarMatriz(plantilla, modo);

  if (plantillaProbada !== "" && plantillaProbada !== JSON.stringify(plantilla)) {
    estadoPruebas.textContent = "Has hecho cambios desde la última prueba: vuelve a probar las páginas.";
  }
}

/** Prueba todas las páginas a 320 px y con más espaciado. */
async function alProbarPaginas() {
  const plantilla = copiarPlantilla(estado.plantilla);
  botonProbar.disabled = true;
  estadoPruebas.textContent = "Probando las páginas…";
  const resultados = await probarPaginas(plantilla);

  document.getElementById("lista-pruebas-paginas").replaceChildren(...resultados.map(({ criterio, nombre, cumple }) =>
    crearElemento("li", {}, crearEstado(cumple), " " + criterio + " · " + nombre)));
  plantillaProbada = JSON.stringify(plantilla);
  estadoPruebas.textContent = plantillaProbada === JSON.stringify(estado.plantilla)
    ? resultados.filter(({ cumple }) => cumple).length + " de " + resultados.length + " pruebas superadas."
    : "Has hecho cambios durante la prueba: vuelve a probar las páginas.";
  botonProbar.disabled = false;
  botonProbar.focus();
}

/* =========================================================
   4. Arranque
   ========================================================= */
botonCorregirTodo.addEventListener("click", corregirTodosLosFallos);
botonProbar.addEventListener("click", alProbarPaginas);
