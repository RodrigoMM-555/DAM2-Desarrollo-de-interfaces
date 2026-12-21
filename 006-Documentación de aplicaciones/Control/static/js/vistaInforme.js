// Pantalla «Informe»: filtros, vista previa, impresión y exportación.

import { leerPlantillas, pedirInforme } from "./api.js";
import { limpiarErrores, marcarError } from "./ayuda.js";
import { nombreFichero } from "./formato.js";
import { dibujarImagenes } from "./graficos.js";
import {
  $, comparables, comun, crear, leerColores, opcionesEscaneo, ponerIntervalo, rellenarSelect,
} from "./interfaz.js";
import { FORMATOS } from "./renderers/exportar.js";
import { crearPdf } from "./renderers/pdf.js";
import { IDIOMAS, t } from "./textos.js";

const PERSONALIZADA = "personalizada";
const formulario = $("filtros");

let catalogo = null; // secciones y plantillas que ofrece el servidor
let filtros = null;  // filtros del último informe pedido: los reutiliza «Refrescar»
let informe = null;  // { modelo, opciones, url, fichero } del informe en pantalla

// ---------- Paneles y avisos ----------

function mostrarPanel(nombre) {
  for (const panel of document.querySelectorAll("#vista-informe [data-panel]")) {
    panel.hidden = panel.dataset.panel !== nombre;
  }
  const cargando = nombre === "cargando";
  $("informe").setAttribute("aria-busy", cargando);
  $("generar").disabled = cargando;
  $("refrescar").disabled = cargando || !filtros;
  $("imprimir").disabled = $("exportar").disabled = $("formato-exportar").disabled = nombre !== "listo";
}

const avisar = (texto) => { $("aviso").textContent = texto; };

export function mostrarError(error) {
  console.error(error);
  $("error-texto").textContent = t(`error.${error.codigo ?? "pdf"}`);
  avisar("");
  mostrarPanel("error");
}

// ---------- Plantillas y secciones ----------

const casillas = () => [...formulario.querySelectorAll("[name=seccion]")];
const marcadas = () => casillas().filter((c) => c.checked).map((c) => c.value);

function crearCasillas() {
  $("secciones").replaceChildren(
    ...catalogo.secciones.map(({ clave }) =>
      crear("label", { className: "casilla" },
        crear("input", { type: "checkbox", name: "seccion", value: clave }), t(`seccion.${clave}`))),
  );
  rellenarSelect(formulario.plantilla,
    [...catalogo.plantillas.map((p) => p.clave), PERSONALIZADA].map((clave) => [clave, t(`plantilla.${clave}`)]));
}

/** Una plantilla solo marca sus casillas; después se pueden cambiar. */
export function aplicarPlantilla(clave) {
  const plantilla = catalogo.plantillas.find((p) => p.clave === clave);
  formulario.plantilla.value = clave;
  if (clave === "ia") $("formato-exportar").value = "md"; // la plantilla está pensada para pegarla en un chat
  if (plantilla) for (const casilla of casillas()) casilla.checked = plantilla.secciones.includes(casilla.value);
  mostrarFiltrosNecesarios();
}

/** Otras pantallas abren un informe ya preparado: filtros = { marca: "3" }, por ejemplo. */
export function abrirInforme(plantilla, filtrosPuestos) {
  aplicarPlantilla(plantilla);
  ponerIntervalo(formulario, 24); // si los filtros traen una marca, manda la marca
  for (const [nombre, valor] of Object.entries(filtrosPuestos)) {
    formulario[nombre].value = valor;
    formulario[nombre].dispatchEvent(new Event("change")); // actualiza lo que depende de él
  }
  location.hash = "#/informe";
  formulario.requestSubmit();
}

/** Al tocar una casilla, el desplegable pasa a la plantilla que coincida, si la hay. */
function reconocerPlantilla() {
  const actuales = marcadas().join();
  const igual = catalogo.plantillas.find((p) => p.secciones.join() === actuales);
  formulario.plantilla.value = igual?.clave ?? PERSONALIZADA;
  mostrarFiltrosNecesarios();
}

/** Solo se ven los filtros que usan las secciones marcadas. */
function mostrarFiltrosNecesarios() {
  const elegidas = marcadas();
  const necesarios = new Set(
    catalogo.secciones.filter((s) => elegidas.includes(s.clave)).map((s) => s.necesita));
  $("filtro-intervalo").hidden = !necesarios.has("intervalo") && !necesarios.has("proceso");
  $("filtro-proceso").hidden = !necesarios.has("proceso");
  $("filtro-escaneo").hidden = !necesarios.has("escaneo") && !necesarios.has("comparacion");
  $("campo-comparar").hidden = !necesarios.has("comparacion");
}

// ---------- Filtros ----------

/** Vuelve a llenar los desplegables cuando hay escaneos nuevos. */
export function actualizarEscaneos() {
  const opciones = opcionesEscaneo(comun.escaneos);
  rellenarSelect(formulario.escaneo, opciones.length ? opciones : [["", t("filtros.sinEscaneos")]]);
  actualizarComparables();
}

function actualizarComparables() {
  rellenarSelect(formulario.comparar, [
    ["", t("filtros.comparar.auto")], ...opcionesEscaneo(comparables(formulario.escaneo.value)),
  ]);
}

export function mostrarDisponibles() {
  const { muestras, primera, ultima } = comun.estado.disponibles;
  const { formato } = comun;
  $("disponibles").textContent = muestras
    ? t("filtros.disponibles", {
        muestras: formato.entero(muestras), primera: formato.fechaHora(primera), ultima: formato.fechaHora(ultima),
      })
    : t("filtros.vacio");
}

function leerFiltros() {
  const { desde, hasta, tramo, marca, proceso, escaneo, comparar } = formulario;
  return {
    secciones: marcadas().join(),
    desde: desde.value, hasta: hasta.value, tramo: tramo.value,
    marca: marca.value, proceso: proceso.value, anonimo: formulario.anonimo.checked ? "1" : "",
    escaneo: escaneo.value, comparar: comparar.value,
  };
}

// ---------- Informe ----------

async function generar() {
  mostrarPanel("cargando");
  avisar("");
  try {
    const modelo = await pedirInforme(filtros);
    if (modelo.noData) return mostrarSinDatos(modelo);
    await mostrarInforme(modelo);
  } catch (error) {
    mostrarError(error);
    marcarError(formulario, error.codigo); // si es de un filtro, también junto a él
  }
}

async function mostrarInforme(modelo) {
  const { formato, estado } = comun;
  const colores = leerColores();
  const imagenes = await dibujarImagenes(modelo, formato, colores);
  const opciones = { formato, imagenes, colores, idioma: IDIOMAS[comun.idioma] };
  const blob = await crearPdf(modelo, opciones).getBlob();

  if (informe) URL.revokeObjectURL(informe.url); // libera la memoria del PDF anterior
  informe = {
    modelo,
    opciones,
    url: URL.createObjectURL(blob),
    fichero: nombreFichero(t(`fichero.${modelo.title.plantilla}`), modelo.pageFooter.generado, estado.zona, "pdf"),
  };

  // Las cifras principales en HTML: accesibles sin depender del visor de PDF.
  $("cifras").replaceChildren(...modelo.cifras.map(({ clave, tipo, valor }) =>
    crear("div", {}, crear("dt", {}, t(`cifra.${clave}`)), crear("dd", {}, formato[tipo](valor)))));
  $("vista").src = informe.url;
  mostrarPanel("listo");

  const contenido = modelo.secciones.filter((s) => s.clave !== "portada");
  avisar(
    navigator.pdfViewerEnabled === false
      ? t("vista.sinVisor")
      : t("vista.listo", { con: contenido.filter((s) => !s.noData).length, total: contenido.length }),
  );
}

/** Banda noData: se explica qué falta y se ofrece la forma de arreglarlo. */
function mostrarSinDatos({ pageHeader, noData }) {
  const { formato } = comun;
  const { muestras, primera, ultima } = noData.disponibles;
  const faltanMuestras = noData.motivo === "sin_muestras";
  $("sin-datos-titulo").textContent = t(`sinDatos.${noData.motivo}.titulo`);
  $("sin-datos-texto").textContent = faltanMuestras
    ? t("sinDatos.texto", { desde: formato.fechaHora(pageHeader.desde), hasta: formato.fechaHora(pageHeader.hasta) })
    : t(`sinDatos.${noData.motivo}.texto`);
  $("sin-datos-disponibles").hidden = !faltanMuestras;
  $("sin-datos-disponibles").textContent = muestras
    ? t("sinDatos.disponibles", { primera: formato.fechaHora(primera), ultima: formato.fechaHora(ultima) })
    : t("sinDatos.ninguno");
  $("usar-disponibles").hidden = !faltanMuestras || !muestras;
  $("ir-almacenamiento").hidden = !noData.motivo.includes("escaneo") && noData.motivo !== "sin_comparacion";
  mostrarPanel("sinDatos");
  avisar($("sin-datos-titulo").textContent);
}

async function imprimir() {
  // La ventana se abre antes de esperar a nada: si no, el navegador la bloquea.
  const ventana = window.open("", "_blank");
  if (!ventana) return avisar(t("error.ventana_bloqueada"));
  try {
    // print() crea el mismo PDF con la orden de imprimirse al abrirse.
    await crearPdf(informe.modelo, informe.opciones).print(ventana);
  } catch (error) {
    ventana.close();
    mostrarError(error);
  }
}

/** El PDF ya está hecho (es la vista previa); los demás formatos se crean al pedirlos. */
async function exportar() {
  const clave = $("formato-exportar").value;
  const { extension, crear: crearFichero } = FORMATOS[clave];
  const fichero = informe.fichero.replace(/pdf$/, extension);
  $("exportar").disabled = true;
  try {
    const url = clave === "pdf" ? informe.url : URL.createObjectURL(await crearFichero(informe.modelo, informe.opciones));
    crear("a", { href: url, download: fichero }).click();
    if (clave !== "pdf") setTimeout(() => URL.revokeObjectURL(url), 60_000); // da tiempo a que empiece la descarga
    avisar(t("vista.exportado", { fichero }));
  } catch (error) {
    console.error(error);
    avisar(t("error.exportar", { formato: t(`formato.${clave}`) }));
  } finally {
    $("exportar").disabled = false;
  }
}

// ---------- Arranque ----------

export async function prepararInforme(actualizarEstado) {
  catalogo = await leerPlantillas();
  $("vista").title = t("vista.marco");
  crearCasillas();
  aplicarPlantilla(catalogo.plantillas[0].clave);
  actualizarEscaneos();
  ponerIntervalo(formulario, 6);

  formulario.addEventListener("submit", (evento) => {
    evento.preventDefault();
    limpiarErrores(formulario);
    filtros = leerFiltros();
    generar();
  });
  formulario.plantilla.addEventListener("change", () => aplicarPlantilla(formulario.plantilla.value));
  $("secciones").addEventListener("change", reconocerPlantilla);
  formulario.escaneo.addEventListener("change", actualizarComparables);
  for (const boton of formulario.querySelectorAll("[data-horas]")) {
    boton.addEventListener("click", async () => {
      await actualizarEstado().catch(() => {}); // por si hay muestras nuevas
      ponerIntervalo(formulario, boton.dataset.horas);
    });
  }
  $("usar-disponibles").addEventListener("click", () => {
    ponerIntervalo(formulario, "todo");
    formulario.tramo.value = "auto";
    formulario.requestSubmit();
  });
  $("refrescar").addEventListener("click", generar);
  // Anonimizar cambia el modelo: el informe en pantalla se vuelve a generar al momento.
  formulario.anonimo.addEventListener("change", () => {
    if (!filtros) return;
    filtros.anonimo = formulario.anonimo.checked ? "1" : "";
    generar();
  });
  rellenarSelect($("formato-exportar"), Object.keys(FORMATOS).map((clave) => [clave, t(`formato.${clave}`)]));
  $("imprimir").addEventListener("click", imprimir);
  $("exportar").addEventListener("click", exportar);
}
