// Pantalla «Monitor»: los últimos minutos en vivo o un intervalo del histórico.

import { leerHistorico, leerVivo } from "./api.js";
import { actualizarEnPantalla, dibujarEnPantalla } from "./graficos.js";
import { $, comun, crear, leerColores, ponerIntervalo } from "./interfaz.js";
import { t } from "./textos.js";

const MS_ENTRE_LECTURAS = 2000;
const MAX_FILAS = 30;
const COLUMNAS = { nombre: "texto", instancias: "entero", cpu_pct: "porcentaje_unidad", ram_bytes: "tamano" };
const formulario = $("monitor");

let visible = false;      // ¿se está viendo esta pantalla?
let pausado = false;
let temporizador = null;
let intervalo = null;     // { desde, hasta, marca } del histórico que se está viendo
let proceso = "";         // proceso del que se enseña el aporte
let procesos = [];        // última lista recibida
let orden = { columna: "cpu_pct", sentido: -1 };
let dibujos = new Map();  // clave del gráfico → { dibujo, figura }

const enVivo = () => formulario.modo.value === "vivo";
const avisar = (texto) => {
  if ($("aviso-monitor").textContent !== texto) $("aviso-monitor").textContent = texto;
};

// ---------- Lectura de datos ----------

/** Pide los datos y, en vivo, programa la siguiente lectura cuando termina esta. */
async function actualizar() {
  clearTimeout(temporizador);
  if (!visible) return;
  const pedidoEnVivo = enVivo();
  try {
    const filtros = proceso ? { proceso } : {};
    const datos = pedidoEnVivo ? await leerVivo(filtros) : await leerHistorico({ ...intervalo, tramo: "auto", ...filtros });
    if (pedidoEnVivo !== enVivo()) return; // se cambió de modo mientras llegaba
    await pintar(datos);
  } catch (error) {
    avisar(t(`error.${error.codigo ?? "error_interno"}`));
    if (!error.codigo) console.error(error);
  }
  if (visible && enVivo() && !pausado) {
    clearTimeout(temporizador);
    temporizador = setTimeout(actualizar, MS_ENTRE_LECTURAS);
  }
}

async function pintar(datos) {
  const { formato } = comun;
  const { desde, hasta } = datos.cabecera;
  $("titulo-monitor").textContent = enVivo()
    ? t("monitor.enVivo")
    : t("monitor.intervalo", { desde: formato.fechaHora(desde), hasta: formato.fechaHora(hasta) });
  avisar(datos.graficos.length ? "" : t(enVivo() ? "monitor.sinGrabar" : "monitor.sinDatos"));

  $("cifras-monitor").replaceChildren(...datos.cifras.map(({ clave, tipo, valor }) =>
    crear("div", {}, crear("dt", {}, t(`cifra.${clave}`)), crear("dd", {}, formato[tipo](valor)))));
  await pintarGraficos(datos);
  pintarNucleos(datos.nucleos);
  procesos = datos.procesos;
  pintarProcesos();
}

// ---------- Gráficos ----------

const tituloDe = (grafico) =>
  grafico.proceso ? t("grafico.aporteDe", { proceso: grafico.proceso }) : t(`grafico.${grafico.clave}`);

async function pintarGraficos({ graficos, cabecera }) {
  const contexto = { cabecera, formato: comun.formato, colores: leerColores() };
  const claves = graficos.map((g) => g.clave + (g.proceso ?? ""));

  // Se quitan los que ya no están y se actualizan o crean los demás.
  for (const [clave, { dibujo, figura }] of dibujos) {
    if (claves.includes(clave)) continue;
    dibujo.destroy();
    figura.remove();
    dibujos.delete(clave);
  }
  for (const [i, grafico] of graficos.entries()) {
    const existente = dibujos.get(claves[i]);
    if (existente) {
      actualizarEnPantalla(existente.dibujo, grafico, contexto);
      continue;
    }
    const titulo = tituloDe(grafico);
    const lienzo = crear("canvas", { role: "img", ariaLabel: titulo });
    const figura = crear("figure", {}, crear("figcaption", {}, titulo), crear("div", { className: "lienzo bajo" }, lienzo));
    if (grafico.proceso) {
      figura.firstChild.append(" ", crear("button",
        { type: "button", className: "enlace", onclick: () => elegirProceso("") }, t("monitor.dejarDeSeguir")));
    }
    $("graficos-monitor").insertBefore(figura, $("graficos-monitor").children[i] ?? null);
    dibujos.set(claves[i], { figura, dibujo: await dibujarEnPantalla(lienzo, grafico, contexto) });
  }
}

/** Solo en vivo: el uso de cada núcleo no se guarda en la base. */
function pintarNucleos(nucleos) {
  $("bloque-nucleos").hidden = !nucleos;
  $("nucleos").replaceChildren(...(nucleos ?? []).map((uso, i) => {
    const texto = t("monitor.nucleo", { n: i + 1, uso: comun.formato.porcentaje_unidad(uso) });
    return crear("li", {}, `${i + 1}: ${comun.formato.porcentaje_unidad(uso)}`,
      crear("meter", { min: 0, max: 100, value: uso, ariaLabel: texto }));
  }));
}

// ---------- Tabla de procesos ----------

function pintarCabecera() {
  $("cabecera-procesos").replaceChildren(...Object.keys(COLUMNAS).map((columna) => {
    const activa = orden.columna === columna;
    const boton = crear("button", { type: "button", className: "ordenar", onclick: () => ordenarPor(columna) },
      t(`monitor.col.${columna}`));
    return crear("th", {
      scope: "col", className: columna === "nombre" ? "" : "num",
      ariaSort: activa ? (orden.sentido < 0 ? "descending" : "ascending") : "none",
    }, boton);
  }));
}

function ordenarPor(columna) {
  const sentido = orden.columna === columna ? -orden.sentido : columna === "nombre" ? 1 : -1;
  orden = { columna, sentido };
  pintarCabecera();
  $("cabecera-procesos").children[Object.keys(COLUMNAS).indexOf(columna)].firstChild.focus();
  pintarProcesos();
}

function comparar(a, b) {
  const [x, y] = [a[orden.columna], b[orden.columna]];
  return orden.sentido * (typeof x === "string" ? x.localeCompare(y) : x - y) || a.nombre.localeCompare(b.nombre);
}

function pintarProcesos() {
  const buscado = $("filtrar-procesos").value.trim().toLowerCase();
  const elegidos = procesos.filter((p) => p.nombre.toLowerCase().includes(buscado)).sort(comparar);
  const visibles = elegidos.slice(0, MAX_FILAS);

  // La tabla se rehace cada 2 s: se recuerda qué nombre tenía el foco para devolvérselo.
  const enfocado = $("filas-procesos").contains(document.activeElement) ? document.activeElement.textContent : null;
  $("filas-procesos").replaceChildren(...visibles.map((p) => crear("tr", {},
    ...Object.entries(COLUMNAS).map(([columna, tipo]) => (columna === "nombre"
      ? crear("th", { scope: "row" }, crear("button",
          { type: "button", className: "enlace", onclick: () => elegirProceso(p.nombre) }, p.nombre))
      : crear("td", { className: "num" }, comun.formato[tipo](p[columna])))))));
  if (enfocado) {
    [...$("filas-procesos").querySelectorAll("button")].find((b) => b.textContent === enfocado)?.focus();
  }
  $("cuantos-procesos").textContent = t("monitor.cuantos", {
    visibles: comun.formato.entero(visibles.length), total: comun.formato.entero(procesos.length),
  });
}

function elegirProceso(nombre) {
  proceso = nombre;
  actualizar();
}

// ---------- Modos y arranque ----------

function cambiarModo() {
  $("controles-vivo").hidden = !enVivo();
  $("controles-historico").hidden = enVivo();
  intervalo = { desde: formulario.desde.value, hasta: formulario.hasta.value, marca: formulario.marca.value };
  // Los dos modos tienen ejes distintos: se empieza con gráficos nuevos.
  for (const { dibujo, figura } of dibujos.values()) { dibujo.destroy(); figura.remove(); }
  dibujos = new Map();
  actualizar();
}

/** La llama la navegación: fuera de esta pantalla no se piden datos. */
export function mostrarMonitor(seVe) {
  if (seVe === visible) return;
  visible = seVe;
  actualizar();
}

export function prepararMonitor(actualizarEstado) {
  ponerIntervalo(formulario, 6);
  pintarCabecera();
  for (const radio of formulario.modo) radio.addEventListener("change", cambiarModo);
  formulario.addEventListener("submit", (evento) => { evento.preventDefault(); cambiarModo(); });
  for (const boton of formulario.querySelectorAll("[data-horas]")) {
    boton.addEventListener("click", async () => {
      await actualizarEstado().catch(() => {});
      ponerIntervalo(formulario, boton.dataset.horas);
      cambiarModo();
    });
  }
  $("pausar").addEventListener("click", () => {
    pausado = !pausado;
    $("pausar").ariaPressed = pausado;
    actualizar();
  });
  $("filtrar-procesos").addEventListener("input", pintarProcesos);
}
