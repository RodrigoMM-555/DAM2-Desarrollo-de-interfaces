// Ayuda sensible al contexto, en cuatro niveles (de lo más breve a lo más completo):
//
//   1. Pista: el botón «?» junto a un campo enseña una frase al pasar el ratón o
//      llegar con el tabulador (role="tooltip", WCAG 1.4.13).
//   2. Texto de ayuda fijo bajo el campo (<p class="ayuda">, unido con aria-describedby).
//      Está en el HTML; aquí no hace falta código.
//   3. Error en el campo: si el servidor rechaza un dato, el campo se marca con
//      aria-invalid y el mensaje aparece debajo de él.
//   4. Artículo completo: F1, el botón «Ayuda de esta pantalla» o un clic en «?» abren
//      el apartado de la ayuda (MkDocs) en un panel lateral, sin salir de la pantalla.
//
// Las direcciones de la ayuda no están aquí, sino en articulosAyuda.js.

import { direccionAyuda } from "./articulosAyuda.js";
import { $, crear } from "./interfaz.js";
import { t } from "./textos.js";

// ---------- 4. Panel con el artículo ----------

/** Abre el apartado de la ayuda de una clave de contexto (data-ayuda). */
export function abrirAyuda(clave) {
  const direccion = direccionAyuda(clave);
  $("marco-ayuda").src = direccion;
  $("ayuda-pestana").href = direccion;
  if (!$("panel-ayuda").open) $("panel-ayuda").showModal();
}

/** Clave del contexto: el campo con foco, si tiene ayuda propia; si no, la pantalla que se ve. */
function contextoActual() {
  const conFoco = document.activeElement?.closest("[data-ayuda]");
  return (conFoco ?? document.querySelector(".contenido:not([hidden])"))?.dataset.ayuda;
}

function prepararPanel() {
  const panel = $("panel-ayuda");
  $("marco-ayuda").title = t("ayuda.marco");
  $("cerrar-ayuda").addEventListener("click", () => panel.close());
  // Un clic en el fondo oscuro (fuera del panel) también lo cierra.
  panel.addEventListener("click", (evento) => { if (evento.target === panel) panel.close(); });
  // Con el foco dentro de la ayuda, las teclas no llegan a esta página: Escape se
  // escucha también en el marco (es de la misma dirección, así que se puede).
  $("marco-ayuda").addEventListener("load", () => {
    $("marco-ayuda").contentWindow?.addEventListener("keydown", (evento) => {
      const escribiendo = evento.target.matches?.("input");  // el buscador usa Escape
      if (evento.key === "Escape" && !escribiendo) panel.close();
    });
  });

  for (const boton of document.querySelectorAll(".boton-ayuda")) {
    boton.addEventListener("click", () => abrirAyuda(boton.closest("[data-ayuda]")?.dataset.ayuda));
  }

  // F1: la ayuda de donde esté el usuario. El navegador abriría la suya: se evita.
  document.addEventListener("keydown", (evento) => {
    if (evento.key !== "F1") return;
    evento.preventDefault();
    abrirAyuda(contextoActual());
  });
}

// ---------- 1. Pistas «?» ----------

let pistaVisible = null;

function mostrarPista(globo) {
  if (pistaVisible && pistaVisible !== globo) pistaVisible.hidden = true;
  globo.hidden = false;
  pistaVisible = globo;
}

function ocultarPista(globo) {
  globo.hidden = true;
  if (pistaVisible === globo) pistaVisible = null;
}

/** Convierte cada <button class="pista" data-campo="clave del nombre del campo"> en
 *  un botón «?» con su globo. El texto del globo es pista.<clave de contexto>. */
function prepararPistas() {
  document.querySelectorAll(".pista").forEach((boton, n) => {
    const clave = boton.closest("[data-ayuda]").dataset.ayuda;
    const globo = crear("span", { id: `pista-${n}`, className: "globo", hidden: true }, t(`pista.${clave}`));
    globo.setAttribute("role", "tooltip");

    // El ratón puede pasar del «?» al globo sin que desaparezca: los dos van juntos.
    const envoltorio = crear("span", { className: "con-pista" });
    boton.replaceWith(envoltorio);
    envoltorio.append(boton, globo);

    boton.ariaLabel = t("ayuda.sobre", { campo: t(boton.dataset.campo) });
    boton.setAttribute("aria-describedby", globo.id);
    boton.append(crear("span", { ariaHidden: "true" }, "?"));

    let encima = false;
    const quizaOcultar = () => { if (!encima && document.activeElement !== boton) ocultarPista(globo); };
    envoltorio.addEventListener("pointerenter", () => { encima = true; mostrarPista(globo); });
    envoltorio.addEventListener("pointerleave", () => { encima = false; quizaOcultar(); });
    boton.addEventListener("focus", () => mostrarPista(globo));
    boton.addEventListener("blur", quizaOcultar);
    boton.addEventListener("click", () => { ocultarPista(globo); abrirAyuda(clave); });
  });

  // Escape cierra el globo sin mover el foco ni el ratón (WCAG 1.4.13).
  document.addEventListener("keydown", (evento) => {
    if (evento.key === "Escape" && pistaVisible) ocultarPista(pistaVisible);
  });
}

// ---------- 3. Errores en el propio campo ----------

// Qué campos (por su atributo name) provocan cada error que devuelve el servidor.
const CAMPOS_DEL_ERROR = {
  falta_nombre: ["nombre"],
  falta_proceso: ["proceso"],
  limite_no_valido: ["limite"],
  fecha_no_valida: ["desde", "hasta"],
  intervalo_invertido: ["desde", "hasta"],
  tramo_no_valido: ["tramo"],
  demasiadas_lineas: ["tramo"],
  carpeta_no_existe: ["carpeta"],
  carpeta_del_sistema: ["carpeta"],
  carpeta_sin_permiso: ["carpeta"],
};

/** Marca los campos culpables de un error y pone el mensaje debajo. Devuelve false si
 *  el error no es de ningún campo visible del formulario: entonces avisa la pantalla. */
export function marcarError(formulario, codigo) {
  limpiarErrores(formulario);
  const campos = (CAMPOS_DEL_ERROR[codigo] ?? [])
    .map((nombre) => formulario.elements[nombre])
    .filter((campo) => campo && !campo.disabled && !campo.closest("[hidden]"));
  if (!campos.length) return false;

  const mensaje = crear("p", { id: `error-${formulario.id}`, className: "error-campo" }, t(`error.${codigo}`));
  const ultimo = campos.at(-1);
  (ultimo.closest(".campo") ?? ultimo.closest("label") ?? ultimo).after(mensaje);
  for (const campo of campos) {
    campo.setAttribute("aria-invalid", "true");
    // El error se lee antes que el texto de ayuda que ya tuviera el campo.
    const descripcion = [mensaje.id, campo.getAttribute("aria-describedby")].filter(Boolean).join(" ");
    campo.setAttribute("aria-describedby", descripcion);
    campo.addEventListener("input", () => limpiarErrores(formulario), { once: true });
  }
  campos[0].focus();
  return true;
}

export function limpiarErrores(formulario) {
  const mensaje = document.getElementById(`error-${formulario.id}`);
  if (!mensaje) return;
  for (const campo of formulario.querySelectorAll("[aria-invalid]")) {
    campo.removeAttribute("aria-invalid");
    const resto = campo.getAttribute("aria-describedby").split(" ").filter((id) => id !== mensaje.id);
    if (resto.length) campo.setAttribute("aria-describedby", resto.join(" "));
    else campo.removeAttribute("aria-describedby");
  }
  mensaje.remove();
}

// ---------- Arranque ----------

export function prepararAyuda() {
  prepararPanel();
  prepararPistas();
}
