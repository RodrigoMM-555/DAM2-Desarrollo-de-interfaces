// Pantalla «Monitor»: los últimos minutos en vivo o un intervalo del histórico.

import { leerHistorico, leerVivo } from "./api.js";
import { limpiarErrores, marcarError } from "./ayuda.js";
import { actualizarEnPantalla, dibujarEnPantalla, moverEjes } from "./graficos.js";
import { $, comun, crear, leerColoresPantalla, ponerIntervalo } from "./interfaz.js";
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
let ventana = null;       // { desde, hasta, llegada }: eje de la última lectura en vivo
let fotograma = null;     // petición de requestAnimationFrame en curso

const enVivo = () => formulario.modo.value === "vivo";
const deslizando = () => visible && enVivo() && !pausado;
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
    // Un error de fechas en el histórico se enseña junto a las fechas.
    if (!pedidoEnVivo && marcarError(formulario, error.codigo)) return avisar("");
    avisar(t(`error.${error.codigo ?? "error_interno"}`));
    if (!error.codigo) console.error(error);
  }
  if (deslizando()) {
    clearTimeout(temporizador);
    temporizador = setTimeout(actualizar, MS_ENTRE_LECTURAS);
  }
}

// ---------- Movimiento continuo en vivo ----------

/** Entre lectura y lectura, el eje avanza con el reloj: el gráfico se desplaza poco a
 *  poco en vez de dar un salto cada 2 s. Se para al pausar, al cambiar de modo o de
 *  pantalla, y el navegador lo detiene solo si la pestaña no se ve. */
function deslizarGraficos() {
  fotograma = null;
  if (!deslizando() || !ventana) return;
  // Si una lectura se retrasa, el eje no sigue avanzando más allá de dos lecturas.
  const avance = Math.min(performance.now() - ventana.llegada, 2 * MS_ENTRE_LECTURAS) / 1000;
  moverEjes([...dibujos.values()].map((d) => d.dibujo), ventana.desde + avance, ventana.hasta + avance, comun.formato);
  fotograma = requestAnimationFrame(deslizarGraficos);
}

function seguirDeslizando() {
  if (!fotograma) fotograma = requestAnimationFrame(deslizarGraficos);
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
  if (enVivo()) {
    ventana = { desde, hasta, llegada: performance.now() };
    seguirDeslizando();
  }
  pintarNucleos(datos.nucleos);
  procesos = datos.procesos;
  pintarProcesos();
}

// ---------- Gráficos ----------

const tituloDe = (grafico) =>
  grafico.proceso ? t("grafico.aporteDe", { proceso: grafico.proceso }) : t(`grafico.${grafico.clave}`);

async function pintarGraficos({ graficos, cabecera }) {
  const contexto = { cabecera, formato: comun.formato, colores: leerColoresPantalla() };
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
      actualizarEnPantalla(existente.dibujo, grafico, contexto, { suave: deslizando() });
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
    // En vivo no se anima la entrada: el movimiento continuo la cortaría.
    dibujos.set(claves[i], { figura, dibujo: await dibujarEnPantalla(lienzo, grafico, contexto, { animar: !enVivo() }) });
  }
}

/** Solo en vivo: el uso de cada núcleo no se guarda en la base. Los elementos se
 *  reutilizan entre lecturas para que la barra se deslice (transición en el CSS) en vez
 *  de rehacerse; el <meter> es lo que lee el lector de pantalla. */
function pintarNucleos(nucleos) {
  $("bloque-nucleos").hidden = !nucleos;
  const lista = $("nucleos");
  (nucleos ?? []).forEach((uso, i) => {
    const conUnidad = comun.formato.porcentaje_unidad(uso);
    const li = lista.children[i] ?? lista.appendChild(crear("li", {}, crear("span"),
      crear("meter", { min: 0, max: 100 }), crear("div", { className: "uso", ariaHidden: "true" })));
    const [texto, medidor, barra] = li.children;
    texto.textContent = `${i + 1}: ${conUnidad}`;
    medidor.value = uso;
    medidor.ariaLabel = t("monitor.nucleo", { n: i + 1, uso: conUnidad });
    barra.style.setProperty("--uso", uso);
  });
  while (lista.children.length > (nucleos?.length ?? 0)) lista.lastChild.remove();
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
  borrarGraficos();
  actualizar();
}

function borrarGraficos() {
  for (const { dibujo, figura } of dibujos.values()) { dibujo.destroy(); figura.remove(); }
  dibujos = new Map();
  ventana = null;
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
  formulario.addEventListener("submit", (evento) => { evento.preventDefault(); limpiarErrores(formulario); cambiarModo(); });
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
  // Con otro tema, los gráficos se rehacen con sus colores.
  document.addEventListener("cambiotema", () => { borrarGraficos(); actualizar(); });
}
