// Arranque de la interfaz: textos, navegación entre pantallas y estado del recolector.

import { leerEstado, ordenarRecolector } from "./api.js";
import { prepararAyuda } from "./ayuda.js";
import { prepararRecorrido } from "./recorrido.js";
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

let pantallaActual = null;

function mostrarPantalla() {
  if (location.hash && !location.hash.startsWith("#/")) return; // enlace interno de la página
  const pedida = location.hash.slice(2);
  const actual = PANTALLAS.includes(pedida) ? pedida : PANTALLAS[0];
  const cambiar = () => {
    for (const nombre of PANTALLAS) {
      $(`vista-${nombre}`).hidden = nombre !== actual;
      $(`nav-${nombre}`).ariaCurrent = nombre === actual ? "page" : null;
    }
  };
  deslizar(pantallaActual, actual, cambiar);
  pantallaActual = actual;
  if (actual === "marcas") refrescarMarcas().catch(console.error);
  mostrarMonitor(actual === "monitor"); // solo pide datos mientras se ve
  document.title = `${t(`nav.${actual}`)} · ${t("app.titulo")}`;
}

/** La pantalla nueva entra por el lado de su pestaña: si está a la derecha de la
 *  anterior, entra por la derecha. Lo anima el navegador (View Transitions); el CSS
 *  elige el sentido con data-direccion. Sin soporte, o con movimiento reducido, cambia sin más. */
function deslizar(anterior, nueva, cambiar) {
  const sinMovimiento = matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (!anterior || anterior === nueva || !document.startViewTransition || sinMovimiento) return cambiar();
  const adelante = PANTALLAS.indexOf(nueva) > PANTALLAS.indexOf(anterior);
  document.documentElement.dataset.direccion = adelante ? "adelante" : "atras";
  // Si se pulsa otra pestaña antes de acabar, el navegador salta a la nueva: no es un error.
  document.startViewTransition(cambiar).ready.catch(() => {});
}

// ---------- Tema ----------

/** temaInicial.js ya lo puso al cargar; aquí solo se cambia y se guarda.
 *  Los gráficos de pantalla escuchan «cambiotema» para repintarse con los colores nuevos. */
function prepararTema() {
  const boton = $("boton-tema");
  const pintarBoton = () => { boton.ariaPressed = document.documentElement.dataset.tema === "oscuro"; };
  pintarBoton();
  boton.addEventListener("click", () => {
    const tema = document.documentElement.dataset.tema === "oscuro" ? "claro" : "oscuro";
    const aplicar = () => {
      document.documentElement.dataset.tema = tema;
      pintarBoton();
      document.dispatchEvent(new Event("cambiotema"));
    };
    localStorage.setItem("monitor.tema", tema);
    document.documentElement.dataset.direccion = "";
    if (document.startViewTransition) document.startViewTransition(aplicar).ready.catch(() => {});
    else aplicar();
  });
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
  // Se ve «Detener» junto a «Grabando»; el nombre accesible empieza igual y dice qué se detiene.
  boton.textContent = t(`recolector.${boton.dataset.accion}Corto`);
  boton.title = boton.ariaLabel = t(`recolector.${boton.dataset.accion}`);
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
  prepararTema();
  traducirPagina();
  prepararAyuda(); // después de traducir: las pistas usan los textos del idioma
  prepararRecorrido();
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
