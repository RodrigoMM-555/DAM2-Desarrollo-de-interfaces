// Pantalla «Almacenamiento»: escanear carpetas, explorarlas y comparar escaneos.

import { cancelarEscaneo, iniciarEscaneo, leerCarpeta, leerEscaneos } from "./api.js";
import { crearArbol } from "./arbolCarpetas.js";
import { limpiarErrores, marcarError } from "./ayuda.js";
import { dibujarEnPantalla } from "./graficos.js";
import { $, comparables, comun, crear, leerColoresPantalla, opcionesEscaneo, rellenarSelect } from "./interfaz.js";
import { t } from "./textos.js";

const MS_ENTRE_PROGRESOS = 700;

let dibujos = [];            // gráficos en pantalla: hay que destruirlos antes de repetirlos
let alCambiarEscaneos = null; // avisa a la pantalla de informes
let ultimoContenido = null;  // última carpeta abierta, para repintarla si cambia el tema

const avisar = (texto) => { $("aviso-escaneo").textContent = texto; };
const avisarError = (error) => avisar(t(`error.${error.codigo ?? "error_interno"}`));

// ---------- Escaneo ----------

async function escanear(evento) {
  evento.preventDefault();
  avisar("");
  limpiarErrores(evento.target);
  try {
    await iniciarEscaneo($("carpeta").value);
    await seguirProgreso();
  } catch (error) {
    mostrarProgreso(false);
    if (!marcarError(evento.target, error.codigo)) avisarError(error);
  }
}

// En la demostración no se escanea: el botón se queda desactivado desde el principio.
const enDemo = () => comun.estado?.origen === "demo";

function mostrarProgreso(activo) {
  $("progreso").hidden = !activo;
  $("escanear").disabled = activo || enDemo();
}

/** Pregunta al servidor hasta que el escaneo termina. */
async function seguirProgreso() {
  let { progreso } = await leerEscaneos();
  while (progreso.activo) {
    mostrarProgreso(true);
    $("progreso-texto").textContent = t("escaneo.progreso", {
      archivos: comun.formato.entero(progreso.archivos), bytes: comun.formato.tamano(progreso.bytes),
    });
    $("progreso-carpeta").textContent = progreso.carpeta;
    await new Promise((seguir) => setTimeout(seguir, MS_ENTRE_PROGRESOS));
    ({ progreso } = await leerEscaneos());
  }
  mostrarProgreso(false);
  avisar(t(`escaneo.${progreso.resultado}`));
  if (progreso.resultado === "terminado") await cargarEscaneos({ elegirNuevo: true });
}

async function cargarEscaneos({ elegirNuevo = false } = {}) {
  const { escaneos, sugerida, progreso, raices } = await leerEscaneos();
  comun.escaneos = escaneos;
  if (!$("carpeta").value) $("carpeta").value = sugerida;
  rellenarSelect($("elegir-escaneo"), opcionesEscaneo(escaneos));
  if (elegirNuevo && escaneos.length) $("elegir-escaneo").value = String(escaneos[0].id);
  alCambiarEscaneos();
  await cambiarEscaneo();
  return { progreso, raices };
}

// ---------- Explorador ----------

/** Al elegir un escaneo se compara, por defecto, con el anterior de la misma carpeta. */
async function cambiarEscaneo() {
  const hay = comun.escaneos.length > 0;
  $("sin-escaneos").hidden = hay;
  $("explorador").hidden = $("elegir").hidden = !hay;
  if (!hay) return;
  const anteriores = opcionesEscaneo(comparables($("elegir-escaneo").value));
  rellenarSelect($("elegir-comparar"), [["", t("explorar.noComparar")], ...anteriores]);
  $("elegir-comparar").value = anteriores[0]?.[0] ?? "";
  await abrirCarpeta("");
}

async function abrirCarpeta(ruta, { enfocar = false } = {}) {
  try {
    const contenido = await leerCarpeta({
      escaneo: $("elegir-escaneo").value, comparar: $("elegir-comparar").value, ruta,
    });
    pintarRuta(contenido);
    pintarTabla(contenido);
    await pintarGraficos(contenido);
    // El botón pulsado desaparece al cambiar de carpeta: el foco pasa al título.
    if (enfocar) $("titulo-carpeta").focus();
  } catch (error) {
    avisarError(error);
  }
}

/** Migas de pan: /home/demo › Vídeos › Grabaciones */
function pintarRuta({ escaneo, ruta, bytes, archivos }) {
  const partes = ruta ? ruta.split("/") : [];
  const niveles = [[escaneo.raiz, ""], ...partes.map((nombre, i) => [nombre, partes.slice(0, i + 1).join("/")])];
  $("migas").replaceChildren(...niveles.map(([nombre, destino], i) => {
    const ultimo = i === niveles.length - 1;
    const boton = ultimo
      ? crear("span", { ariaCurrent: "page" }, nombre)
      : crear("button", { type: "button", className: "enlace", onclick: () => abrirCarpeta(destino, { enfocar: true }) }, nombre);
    return crear("li", {}, boton);
  }));
  $("titulo-carpeta").textContent = partes.at(-1) ?? escaneo.raiz;
  $("resumen-carpeta").textContent = t("explorar.resumen", {
    bytes: comun.formato.tamano(bytes), archivos: comun.formato.entero(archivos),
  });
}

function pintarTabla({ filas, bytes, anterior }) {
  const { formato } = comun;
  const columnas = ["nombre", "tamano", "pct", "archivos", ...(anterior ? ["diferencia"] : [])];
  $("cabecera-carpeta").replaceChildren(
    ...columnas.map((c) => crear("th", { scope: "col", className: c === "nombre" ? "" : "num" }, t(`explorar.${c}`))));

  $("filas-carpeta").replaceChildren(...filas.map((fila) => {
    const nombre = formato.texto(fila.nombre);
    const celdas = [
      crear("th", { scope: "row" }, fila.ruta === null ? nombre
        : crear("button", { type: "button", className: "enlace", onclick: () => abrirCarpeta(fila.ruta, { enfocar: true }) }, nombre)),
      crear("td", { className: "num" }, formato.tamano(fila.bytes)),
      crear("td", { className: "num" }, formato.porcentaje_unidad(bytes ? (100 * fila.bytes) / bytes : 0)),
      crear("td", { className: "num" }, formato.entero(fila.archivos)),
    ];
    if (anterior) {
      celdas.push(crear("td", { className: `num ${fila.diferencia > 0 ? "crece" : ""}` },
        fila.diferencia === null ? "" : formato.tamanoConSigno(fila.diferencia)));
    }
    return crear("tr", {}, ...celdas);
  }));
  $("sin-subcarpetas").hidden = filas.some((f) => f.ruta !== null);
}

async function pintarGraficos(contenido) {
  const { graficos } = contenido;
  ultimoContenido = contenido;
  for (const dibujo of dibujos) dibujo.destroy();
  dibujos = [];
  const contexto = { formato: comun.formato, colores: leerColoresPantalla() };
  const figuras = graficos.map((grafico) => {
    const lienzo = crear("canvas", { role: "img", ariaLabel: t(`grafico.${grafico.clave}`) });
    const figura = crear("figure", {}, crear("figcaption", {}, t(`grafico.${grafico.clave}`)),
      crear("div", { className: "lienzo" }, lienzo));
    return { figura, lienzo, grafico };
  });
  $("graficos-carpeta").replaceChildren(...figuras.map((f) => f.figura));
  for (const { lienzo, grafico } of figuras) dibujos.push(await dibujarEnPantalla(lienzo, grafico, contexto));
}

// ---------- Arranque ----------

export async function prepararAlmacenamiento({ alCambiar, crearInforme }) {
  alCambiarEscaneos = alCambiar;
  $("barra-progreso").ariaLabel = t("escaneo.barra");
  $("nuevo-escaneo").addEventListener("submit", escanear);
  $("cancelar-escaneo").addEventListener("click", () => cancelarEscaneo().catch(avisarError));
  $("elegir-escaneo").addEventListener("change", cambiarEscaneo);
  $("elegir-comparar").addEventListener("change", () => abrirCarpeta(""));
  document.addEventListener("cambiotema", () => { if (ultimoContenido) pintarGraficos(ultimoContenido); });
  $("crear-informe").addEventListener("click", () =>
    crearInforme($("elegir-escaneo").value, $("elegir-comparar").value));

  // Árbol para elegir la carpeta: rellena el campo de texto, que sigue siendo editable.
  const arbol = crearArbol($("arbol"), {
    alElegir: (ruta) => { $("carpeta").value = ruta; },
    alFallar: avisarError,
  });
  $("carpeta").addEventListener("input", () => arbol.marcar($("carpeta").value));
  $("ver-ocultas").addEventListener("change", () => arbol.verOcultas($("ver-ocultas").checked));

  if (enDemo()) {
    mostrarProgreso(false);
    avisar(t("error.escaneo_en_demo"));
  }
  const { progreso, raices } = await cargarEscaneos();
  arbol.cargar(raices, $("carpeta").value);
  if (progreso.activo) seguirProgreso().catch(avisarError); // se recargó la página a medias
}
