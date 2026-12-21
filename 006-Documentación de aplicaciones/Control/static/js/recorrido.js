// Recorrido guiado: enseña las partes de la interfaz paso a paso, en la aplicación real.
//
// - No es modal: con el recorrido abierto se puede seguir usando la aplicación y
//   probar lo que se está explicando.
// - Se puede pausar (botón «Pausar» o Escape) y continuar después desde el mismo paso,
//   aunque se haya cerrado la página: el paso se guarda en localStorage.
// - Cada paso mueve el foco al recuadro, así que el lector de pantalla lee su título
//   y su texto. El elemento del que se habla se resalta con un borde, no solo con color.

import { $, crear } from "./interfaz.js";
import { t } from "./textos.js";

const GUARDADO = "monitor.recorrido";

/** Cada paso: la pantalla donde está, el elemento que se señala y la clave de su texto
 *  (recorrido.<clave>.titulo y recorrido.<clave>.texto). Solo selectores por id o
 *  data-ayuda, para que las pruebas puedan comprobar que existen en el HTML. */
export const PASOS = [
  { pantalla: "monitor", objetivo: "#navegacion", clave: "pantallas" },
  { pantalla: "monitor", objetivo: '[data-ayuda="cabecera.grabacion"]', clave: "grabacion" },
  { pantalla: "monitor", objetivo: '[data-ayuda="monitor.datos"]', clave: "modo" },
  { pantalla: "monitor", objetivo: "#cifras-monitor", clave: "cifras" },
  { pantalla: "monitor", objetivo: '[data-ayuda="monitor.filtrar"]', clave: "procesos" },
  { pantalla: "marcas", objetivo: "#abrir-marca", clave: "marcas" },
  { pantalla: "marcas", objetivo: "#nuevo-objetivo", clave: "objetivos" },
  { pantalla: "informe", objetivo: '[data-ayuda="informe.plantilla"]', clave: "plantilla" },
  { pantalla: "informe", objetivo: '[data-ayuda="informe.formato"]', clave: "exportar" },
  { pantalla: "almacenamiento", objetivo: "#nuevo-escaneo", clave: "escanear" },
  { pantalla: "almacenamiento", objetivo: "#vista-almacenamiento .boton-ayuda", clave: "ayuda" },
];

let caja = null;       // el recuadro del recorrido
let actual = -1;       // índice del paso que se ve; -1 si está cerrado
let resaltado = null;  // elemento señalado

const pasoGuardado = () => {
  const paso = Number(localStorage.getItem(GUARDADO));
  return Number.isInteger(paso) && paso > 0 && paso < PASOS.length ? paso : 0;
};

/** El botón de la pantalla Monitor dice si hay un recorrido a medias. */
function rotularBoton() {
  const paso = pasoGuardado();
  $("boton-recorrido").textContent = paso
    ? t("recorrido.continuar", { paso: paso + 1, total: PASOS.length })
    : t("recorrido.empezar");
}

function crearCaja() {
  caja = crear("div", { id: "recorrido", className: "recorrido", hidden: true });
  caja.setAttribute("role", "dialog");
  caja.setAttribute("aria-labelledby", "recorrido-titulo");
  caja.setAttribute("aria-describedby", "recorrido-texto");
  caja.append(
    crear("p", { id: "recorrido-cuenta", className: "recorrido-cuenta" }),
    crear("h2", { id: "recorrido-titulo", tabIndex: -1 }),
    crear("p", { id: "recorrido-texto" }),
    crear("div", { className: "recorrido-botones" },
      crear("button", { id: "recorrido-pausar", type: "button", textContent: t("recorrido.pausar") }),
      crear("button", { id: "recorrido-anterior", type: "button", textContent: t("recorrido.anterior") }),
      crear("button", { id: "recorrido-siguiente", type: "button", className: "principal" })),
  );
  document.body.append(caja);
  $("recorrido-pausar").addEventListener("click", () => cerrar(true));
  $("recorrido-anterior").addEventListener("click", () => ir(actual - 1));
  $("recorrido-siguiente").addEventListener("click", () => (actual === PASOS.length - 1 ? cerrar(false) : ir(actual + 1)));
  caja.addEventListener("keydown", (evento) => {
    if (evento.key === "Escape") { evento.stopPropagation(); cerrar(true); }
  });
}

/** Coloca el recuadro junto al elemento sin taparlo: debajo, encima, a la derecha o a
 *  la izquierda, lo primero que quepa en la ventana. Si no cabe en ningún lado (un
 *  elemento muy grande en una ventana pequeña), abajo a la derecha.
 *  Devuelve si ha cabido al lado. */
function colocar() {
  if (!resaltado || caja.hidden) return true;
  const margen = 12;
  const o = resaltado.getBoundingClientRect();
  const { width, height } = caja.getBoundingClientRect();
  const enX = (x) => Math.min(Math.max(margen, x), innerWidth - width - margen);
  const enY = (y) => Math.min(Math.max(margen, y), innerHeight - height - margen);
  const opciones = [
    { cabe: o.bottom + margen + height <= innerHeight, top: o.bottom + margen, left: enX(o.left) },
    { cabe: o.top - margen - height >= 0, top: o.top - margen - height, left: enX(o.left) },
    { cabe: o.right + margen + width <= innerWidth, top: enY(o.top), left: o.right + margen },
    { cabe: o.left - margen - width >= 0, top: enY(o.top), left: o.left - margen - width },
  ];
  const elegida = opciones.find((opcion) => opcion.cabe)
    ?? { top: innerHeight - height - margen, left: innerWidth - width - margen };
  caja.style.top = `${Math.round(Math.max(margen, elegida.top))}px`;
  caja.style.left = `${Math.round(Math.max(margen, elegida.left))}px`;
  return Boolean(elegida.cabe);
}

function ir(indice) {
  const paso = PASOS[indice];
  if (!paso) return;
  actual = indice;
  localStorage.setItem(GUARDADO, String(indice));
  if (location.hash !== `#/${paso.pantalla}`) location.hash = `#/${paso.pantalla}`;

  // La pantalla cambia en el siguiente fotograma (y quizá con animación): se espera un poco.
  setTimeout(() => {
    resaltado?.classList.remove("resaltado-recorrido");
    resaltado = document.querySelector(paso.objetivo);
    resaltado?.classList.add("resaltado-recorrido");
    const suave = !matchMedia("(prefers-reduced-motion: reduce)").matches;
    resaltado?.scrollIntoView({ block: "center", behavior: suave ? "smooth" : "auto" });

    $("recorrido-cuenta").textContent = t("recorrido.cuenta", { paso: indice + 1, total: PASOS.length });
    $("recorrido-titulo").textContent = t(`recorrido.${paso.clave}.titulo`);
    $("recorrido-texto").textContent = t(`recorrido.${paso.clave}.texto`);
    $("recorrido-anterior").disabled = indice === 0;
    $("recorrido-siguiente").textContent = t(indice === PASOS.length - 1 ? "recorrido.terminar" : "recorrido.siguiente");
    caja.hidden = false;
    $("recorrido-titulo").focus({ preventScroll: true });
    setTimeout(() => {  // después del desplazamiento suave
      // Si no cabe al lado, el recuadro va abajo: se sube el elemento para que se vea su principio.
      if (!colocar()) { resaltado?.scrollIntoView({ block: "start" }); colocar(); }
    }, suave ? 400 : 0);
  }, 350);
}

/** Pausar guarda el paso para continuar después; terminar lo olvida. */
function cerrar(pausar) {
  if (!pausar) localStorage.removeItem(GUARDADO);
  resaltado?.classList.remove("resaltado-recorrido");
  resaltado = null;
  caja.hidden = true;
  actual = -1;
  rotularBoton();
  // El foco vuelve al botón del recorrido si se ve; si no (otra pantalla), al contenido.
  ($("boton-recorrido").checkVisibility() ? $("boton-recorrido") : $("principal")).focus();
}

export function empezarRecorrido() {
  ir(pasoGuardado());
}

export function prepararRecorrido() {
  crearCaja();
  rotularBoton();
  $("boton-recorrido").addEventListener("click", empezarRecorrido);
  addEventListener("resize", colocar);
  addEventListener("scroll", colocar, { passive: true, capture: true });
}
