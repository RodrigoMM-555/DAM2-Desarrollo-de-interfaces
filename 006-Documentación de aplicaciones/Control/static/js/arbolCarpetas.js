// Árbol de carpetas para elegir qué escanear sin escribir la ruta.
//
// Sigue el patrón «tree» de ARIA: todo el árbol es una sola parada del tabulador
// y dentro se usa el teclado como en el explorador de archivos:
//   ↑ ↓          carpeta anterior / siguiente de las que se ven
//   →            despliega; si ya lo está, entra en la primera subcarpeta
//   ←            pliega; si ya lo está, sube a la carpeta madre
//   Inicio, Fin  primera / última
//   Intro, espacio  elige la carpeta
// Las subcarpetas se piden al servidor la primera vez que se despliega cada una.

import { leerArbol } from "./api.js";
import { crear } from "./interfaz.js";

const NODO = '[role="treeitem"]';

/** `lista` es el <ul role="tree">. alElegir recibe la ruta; alFallar, el error. */
export function crearArbol(lista, { alElegir, alFallar }) {
  let raices = [];
  let ocultas = false;

  function crearNodo({ nombre, ruta, hijas }) {
    const nodo = crear("li", { role: "treeitem", tabIndex: -1, ariaSelected: "false" },
      crear("span", { className: "fila", title: ruta }, nombre));
    nodo.dataset.ruta = ruta;
    if (hijas) nodo.ariaExpanded = "false"; // sin aria-expanded es una hoja: no se despliega
    return nodo;
  }

  async function desplegar(nodo) {
    if (!nodo.querySelector(":scope > ul")) {
      nodo.ariaBusy = "true";
      try {
        const { carpetas } = await leerArbol({ ruta: nodo.dataset.ruta, ocultas: ocultas ? "1" : "" });
        nodo.append(crear("ul", { role: "group" }, ...carpetas.map(crearNodo)));
        if (!carpetas.length) return nodo.removeAttribute("aria-expanded");
      } catch (error) {
        return alFallar(error);
      } finally {
        nodo.removeAttribute("aria-busy");
      }
    }
    nodo.ariaExpanded = "true";
  }

  const plegar = (nodo) => { nodo.ariaExpanded = "false"; };

  /** Las carpetas que se ven: las que no están dentro de una plegada. */
  const visibles = () => [...lista.querySelectorAll(NODO)]
    .filter((nodo) => !nodo.parentElement.closest('[aria-expanded="false"]'));

  /** Solo el nodo activo tiene tabindex 0: así el tabulador vuelve a él. */
  function enfocar(nodo) {
    if (!nodo) return;
    for (const otro of lista.querySelectorAll('[tabindex="0"]')) otro.tabIndex = -1;
    nodo.tabIndex = 0;
    nodo.focus();
  }

  function marcar(ruta) {
    for (const nodo of lista.querySelectorAll(NODO)) nodo.ariaSelected = String(nodo.dataset.ruta === ruta);
  }

  function elegir(nodo) {
    marcar(nodo.dataset.ruta);
    alElegir(nodo.dataset.ruta);
  }

  lista.addEventListener("keydown", (evento) => {
    const nodo = evento.target.closest(NODO);
    if (!nodo) return;
    const todos = visibles();
    const i = todos.indexOf(nodo);
    const abierto = nodo.ariaExpanded === "true";
    const teclas = {
      ArrowDown: () => enfocar(todos[i + 1]),
      ArrowUp: () => enfocar(todos[i - 1]),
      Home: () => enfocar(todos[0]),
      End: () => enfocar(todos.at(-1)),
      ArrowRight: () => (abierto ? enfocar(nodo.querySelector(NODO)) : nodo.ariaExpanded && desplegar(nodo)),
      ArrowLeft: () => (abierto ? plegar(nodo) : enfocar(nodo.parentElement.closest(NODO))),
      Enter: () => elegir(nodo),
      " ": () => elegir(nodo),
    };
    if (!teclas[evento.key]) return;
    evento.preventDefault(); // que las flechas no muevan la página ni Intro envíe el formulario
    teclas[evento.key]();
  });

  // Con el ratón, un clic elige la carpeta y la despliega o la pliega.
  lista.addEventListener("click", (evento) => {
    const nodo = evento.target.closest(NODO);
    if (!nodo) return;
    enfocar(nodo);
    elegir(nodo);
    if (nodo.ariaExpanded === "true") plegar(nodo);
    else if (nodo.ariaExpanded === "false") desplegar(nodo);
  });

  /** Empieza de nuevo con estas raíces y despliega la primera. */
  async function cargar(nuevas = raices, elegida = "") {
    raices = nuevas;
    lista.replaceChildren(...raices.map((ruta) => crearNodo({ nombre: ruta, ruta, hijas: true })));
    if (!lista.firstChild) return;
    lista.firstChild.tabIndex = 0;
    marcar(elegida);
    await desplegar(lista.firstChild);
  }

  return {
    cargar,
    marcar, // si se escribe la ruta a mano, el árbol deja de marcar la anterior
    verOcultas(valor) {
      ocultas = valor;
      return cargar();
    },
  };
}
