// Arranque de la interfaz: textos, navegación entre pantallas y estado del recolector.

import { leerEstado, ordenarRecolector } from "./api.js";
import { crearFormato } from "./formato.js";
import { $, comun } from "./interfaz.js";
import { IDIOMAS, cargarTextos, guardarIdioma, idiomaInicial, t, traducirPagina } from "./textos.js";
import { prepararAlmacenamiento } from "./vistaAlmacenamiento.js";
import { prepararMarcas, refrescarMarcas } from "./vistaMarcas.js";
import { mostrarMonitor, prepararMonitor } from "./vistaMonitor.js";
import {
  abrirInforme, actualizarEscaneos, mostrarDisponibles, mostrarError, prepararInforme,
} from "./vistaInforme.js";

const SEGUNDOS_ENTRE_ESTADOS = 5;
const PANTALLAS = ["monitor", "marcas", "informe", "almacenamiento"];

// ---------- Navegación: la pantalla va en la dirección (#/almacenamiento) ----------

function mostrarPantalla() {
  if (location.hash && !location.hash.startsWith("#/")) return; // enlace interno de la página
  const pedida = location.hash.slice(2);
  const actual = PANTALLAS.includes(pedida) ? pedida : PANTALLAS[0];
  for (const nombre of PANTALLAS) {
    $(`vista-${nombre}`).hidden = nombre !== actual;
    $(`nav-${nombre}`).ariaCurrent = nombre === actual ? "page" : null;
  }
  if (actual === "marcas") refrescarMarcas().catch(console.error);
  mostrarMonitor(actual === "monitor"); // solo pide datos mientras se ve
  document.title = `${t(`nav.${actual}`)} · ${t("app.titulo")}`;
}

// ---------- Recolector ----------

async function actualizarEstado() {
  comun.estado = await leerEstado();
  const { recolector, origen } = comun.estado;
  const grabando = recolector === "interfaz" || recolector === "independiente";

  // Solo se escribe si cambia: si no, el lector de pantalla lo repetiría cada vez.
  const texto = t(`recolector.${recolector}`);
  if ($("estado-recolector").textContent !== texto) $("estado-recolector").textContent = texto;
  $("estado-recolector").dataset.activo = grabando;
  $("etiqueta-demo").hidden = origen !== "demo";

  // El proceso independiente se para en su terminal, no desde aquí.
  const boton = $("boton-recolector");
  boton.hidden = recolector === "independiente";
  boton.dataset.accion = grabando ? "detener" : "iniciar";
  boton.textContent = t(`recolector.${boton.dataset.accion}`);
  mostrarDisponibles();
}

async function vigilarEstado() {
  try {
    await actualizarEstado();
  } catch (error) {
    avisarRecolector(error);
  }
  setTimeout(vigilarEstado, SEGUNDOS_ENTRE_ESTADOS * 1000);
}

function avisarRecolector(error) {
  $("estado-recolector").textContent = t(`error.${error.codigo}`);
  $("estado-recolector").dataset.activo = false;
}

async function cambiarRecolector(evento) {
  try {
    await ordenarRecolector(evento.target.dataset.accion);
    await actualizarEstado();
  } catch (error) {
    avisarRecolector(error);
  }
}

/** Al cambiar de idioma se recarga la página: así todo, también lo ya pintado, sale en el nuevo. */
function prepararIdioma() {
  $("idioma").value = comun.idioma;
  $("idioma").addEventListener("change", () => {
    guardarIdioma($("idioma").value);
    location.reload();
  });
}

async function arrancar() {
  comun.idioma = idiomaInicial();
  await cargarTextos(comun.idioma);
  prepararIdioma();
  traducirPagina();
  try {
    await actualizarEstado();
    comun.formato = crearFormato(IDIOMAS[comun.idioma], comun.estado.zona);
    prepararMonitor(actualizarEstado);
    await prepararInforme(actualizarEstado);
    await prepararMarcas(abrirInforme);
    await prepararAlmacenamiento({
      alCambiar: actualizarEscaneos,
      crearInforme: (escaneo, comparar) => abrirInforme("almacenamiento", { escaneo, comparar }),
    });
  } catch (error) {
    location.hash = "#/informe";
    mostrarPantalla();
    return mostrarError(error);
  }
  mostrarPantalla();
  window.addEventListener("hashchange", mostrarPantalla);
  $("boton-recolector").addEventListener("click", cambiarRecolector);
  setTimeout(vigilarEstado, SEGUNDOS_ENTRE_ESTADOS * 1000);
}

arrancar();
