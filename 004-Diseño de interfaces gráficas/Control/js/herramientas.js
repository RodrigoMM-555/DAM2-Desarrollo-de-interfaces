/* =========================================================
   rocodrigo | Creador de identidades · herramientas
   Estilos rápidos, generador de paletas y comparador.
   ========================================================= */
"use strict";

const listaEstilos = document.getElementById("estilo-rapido");
const listaCombinaciones = document.getElementById("combinacion");
const listaCompararA = document.getElementById("comparar-a");
const listaCompararB = document.getElementById("comparar-b");

/* =========================================================
   1. Estilos rápidos y paletas
   ========================================================= */

/** Aplica el estilo elegido. No cambia los colores. */
function aplicarEstiloElegido() {
  const { etiqueta } = ESTILOS_RAPIDOS[listaEstilos.value];
  cambiarPlantilla(aplicarEstiloRapido(estado.plantilla, listaEstilos.value),
    "Estilo «" + etiqueta + "» aplicado. Los colores no han cambiado.");
}

/** Paleta que sale del color principal en modo claro. */
function paletaElegida(plantilla) {
  return generarPaleta(resolverPlantilla(plantilla, "claro")["marca-primario"], listaCombinaciones.value);
}

/** Muestra la paleta propuesta con sus diez tonos. */
function pintarPaleta(plantilla) {
  const filas = Object.entries(paletaElegida(plantilla)).map(([nombre, hex]) => {
    const tonos = generarTonos(hex).map((tono) => {
      const muestra = crearElemento("li", {}, tono.nivel + " ", tono.hex);
      muestra.style.backgroundColor = tono.hex;
      muestra.style.color = textoLegible(tono.hex);
      return muestra;
    });
    return crearElemento("div", {},
      crearElemento("h4", {}, VARIABLES["marca-" + nombre].etiqueta + ": " + hex),
      crearElemento("ul", { className: "tonos" }, ...tonos));
  });
  document.getElementById("paleta-propuesta").replaceChildren(...filas);
}

/** Usa el secundario y el acento propuestos. */
function aplicarPaleta() {
  const { secundario, acento } = paletaElegida(estado.plantilla);
  const nueva = copiarPlantilla(estado.plantilla);
  nueva.valores["marca-secundario"] = secundario;
  nueva.valores["marca-acento"] = acento;
  cambiarPlantilla(nueva, "Paleta aplicada: secundario " + secundario + " y acento " + acento + ".");
}

/* =========================================================
   2. Comparador
   ========================================================= */

/** Rellena las dos listas con la plantilla actual y todas las demás. */
function pintarListasComparar() {
  for (const lista of [listaCompararA, listaCompararB]) {
    const anterior = lista.value;
    lista.replaceChildren(
      new Option("Lo que estoy editando", "actual"),
      ...[...listaPlantillas.options].filter(({ value }) => value !== "")
        .map(({ textContent, value }) => new Option(textContent, value)));
    const sigueEstando = [...lista.options].some(({ value }) => value === anterior);
    lista.value = sigueEstando ? anterior : "actual";
  }
}

/** Muestra de una plantilla: puntuación y página en miniatura. */
function crearComparada(titulo, plantilla) {
  const marco = crearElemento("iframe", { title: "Vista previa de " + titulo, className: "marco-comparar" });
  marco.srcdoc = generarPagina(plantilla, listaPaginas.value, generarCss(plantilla), "claro");
  marco.onload = () => marco.contentDocument.addEventListener("click", (evento) => {
    if (evento.target.closest("a") !== null) {
      evento.preventDefault();   // los enlaces son de ejemplo
    }
  }, true);
  return crearElemento("div", {},
    crearElemento("h3", {}, titulo),
    crearElemento("p", {}, textoPuntuacion(comprobarPlantilla(plantilla)) + "."),
    marco);
}

/** Compara las dos plantillas elegidas. */
function comparar() {
  const plantillas = [listaCompararA, listaCompararB].map((lista) => ({
    titulo: lista.selectedOptions[0].textContent,
    plantilla: lista.value === "actual" ? estado.plantilla : obtenerPlantilla(lista.value)
  }));
  if (plantillas.some(({ plantilla }) => plantilla === null)) {
    anunciar("No se puede comparar: una de las plantillas está dañada.");
    return;
  }
  const [a, b] = plantillas;
  const diferencias = compararPlantillas(a.plantilla, b.plantilla);

  document.getElementById("vistas-comparar").replaceChildren(
    crearComparada(a.titulo, a.plantilla), crearComparada(b.titulo, b.plantilla));
  document.getElementById("resumen-diferencias").textContent = "Ver diferencias (" + diferencias.length + ")";
  document.getElementById("cabecera-a").textContent = a.titulo;
  document.getElementById("cabecera-b").textContent = b.titulo;
  document.getElementById("cuerpo-diferencias").replaceChildren(...diferencias.map((diferencia) =>
    crearElemento("tr", {},
      crearElemento("th", { scope: "row" }, diferencia.etiqueta + (diferencia.modo === "oscuro" ? " (modo oscuro)" : "")),
      crearElemento("td", {}, textoValor(diferencia.variable, diferencia.a)),
      crearElemento("td", {}, textoValor(diferencia.variable, diferencia.b)))));
  document.getElementById("resultado-comparar").hidden = false;
  anunciar("Comparación lista: " + diferencias.length + " diferencias.");
}

/* =========================================================
   3. Arranque
   ========================================================= */
rellenarDesplegable(listaEstilos, ESTILOS_RAPIDOS);
rellenarDesplegable(listaCombinaciones, COMBINACIONES);
document.getElementById("aplicar-estilo").addEventListener("click", aplicarEstiloElegido);
document.getElementById("aplicar-paleta").addEventListener("click", aplicarPaleta);
document.getElementById("comparar").addEventListener("click", comparar);
listaCombinaciones.addEventListener("change", () => pintarPaleta(estado.plantilla));
