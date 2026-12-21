// Pantalla «Marcas y objetivos».

import { leerObjetivos, ordenarMarca, ordenarObjetivo } from "./api.js";
import { limpiarErrores, marcarError } from "./ayuda.js";
import { $, aplicarMarca, comun, crear, rellenarSelect } from "./interfaz.js";
import { t } from "./textos.js";

const METRICAS = ["cpu", "ram", "gpu", "temp_cpu", "proceso"];
const formulario = $("nuevo-objetivo");
let crearInforme = null; // abre la pantalla de informes con unos filtros ya puestos

const avisar = (texto) => { $("aviso-marcas").textContent = texto; };

/** Envía una orden, pinta la respuesta y, si todo va bien, dice qué ha pasado.
 *  Si el error es de un campo del formulario, se enseña junto al campo. */
async function enviar(orden, aviso, formularioDeLaOrden = null) {
  if (formularioDeLaOrden) limpiarErrores(formularioDeLaOrden);
  try {
    pintar(await orden);
    avisar(aviso);
    return true;
  } catch (error) {
    if (formularioDeLaOrden && marcarError(formularioDeLaOrden, error.codigo)) {
      avisar("");
      return false;
    }
    avisar(t(`error.${error.codigo ?? "error_interno"}`));
    if (!error.codigo) console.error(error);
    return false;
  }
}

// ---------- Pintar ----------

function pintar({ marcas, objetivos, procesos }) {
  comun.marcas = marcas;
  pintarMarcaAbierta(marcas.find((m) => m.fin === null));
  pintarMarcas(marcas);
  pintarObjetivos(objetivos);

  // Filtro por marca de las otras pantallas y nombres de proceso para autocompletar.
  const { formato } = comun;
  for (const select of document.querySelectorAll("[name=marca]")) {
    rellenarSelect(select, [["", t("filtros.marca.ninguna")], ...marcas.map((m) => [
      String(m.id), `${m.nombre} · ${formato.momento(m.inicio)}`])]);
    aplicarMarca(select.form);
  }
  $("procesos-conocidos").replaceChildren(...procesos.map((value) => crear("option", { value })));
}

function pintarMarcaAbierta(marca) {
  $("abrir-marca").hidden = Boolean(marca);
  $("marca-en-curso").hidden = $("marca-cabecera").hidden = !marca;
  if (!marca) return;
  $("marca-en-curso-texto").textContent = t("marcas.enCurso", { nombre: marca.nombre, hora: comun.formato.hora(marca.inicio) });
  // A la vista, un punto y el nombre; el lector de pantalla oye también «En curso:».
  const enCabecera = $("marca-cabecera");
  const prefijo = document.createElement("span");
  prefijo.className = "visualmente-oculto";
  prefijo.textContent = t("marcas.cabecera", { nombre: "" });
  enCabecera.replaceChildren(prefijo, marca.nombre);
  enCabecera.title = t("marcas.cabecera", { nombre: marca.nombre });
}

const boton = (clave, nombre, onclick) =>
  crear("button", { type: "button", className: "enlace", ariaLabel: `${t(clave)}: ${nombre}`, onclick }, t(clave));

const celda = (texto) => crear("td", { className: "num" }, texto);

function pintarMarcas(marcas) {
  const { formato } = comun;
  $("sin-marcas").hidden = marcas.length > 0;
  $("tabla-marcas").hidden = !marcas.length;
  $("filas-marcas").replaceChildren(...marcas.map((marca) => crear("tr", {},
    crear("th", { scope: "row" }, marca.nombre),
    celda(formato.momento(marca.inicio)),
    celda(marca.fin === null ? t("marcas.abierta") : formato.momento(marca.fin)),
    celda(marca.fin === null ? "–" : formato.duracion(marca.fin - marca.inicio)),
    crear("td", { className: "acciones" },
      boton("marcas.informe", marca.nombre, () => crearInforme("incidente", { marca: String(marca.id) })),
      boton("marcas.borrar", marca.nombre, () => borrar(ordenarMarca, marca.id, marca.nombre))),
  )));
}

function nombreDe({ metrica, proceso, limite }) {
  return comun.formato.texto({ clave: `objetivo.${limite === null ? "seguir" : metrica}`, datos: { proceso, limite } });
}

function pintarObjetivos(objetivos) {
  const { formato } = comun;
  $("sin-objetivos").hidden = objetivos.length > 0;
  $("tabla-objetivos").hidden = !objetivos.length;
  $("filas-objetivos").replaceChildren(...objetivos.map((objetivo) => {
    const nombre = nombreDe(objetivo);
    return crear("tr", {},
      crear("th", { scope: "row" }, nombre),
      celda(objetivo.limite === null ? "–" : formato.entero(objetivo.eventos)),
      celda(objetivo.ultimo === null ? "–" : formato.momento(objetivo.ultimo)),
      crear("td", { className: "acciones" },
        ...(objetivo.proceso
          ? [boton("marcas.informe", nombre, () => crearInforme("proceso", { proceso: objetivo.proceso }))] : []),
        boton("marcas.borrar", nombre, () => borrar(ordenarObjetivo, objetivo.id, nombre))),
    );
  }));
}

// ---------- Órdenes ----------

async function borrar(ordenar, id, nombre) {
  if (!window.confirm(t("marcas.confirmar", { nombre }))) return;
  await enviar(ordenar("borrar", { id }), t("marcas.borrado", { nombre }));
  $("titulo-marcas").focus(); // el botón pulsado ya no existe
}

async function abrirMarca(evento) {
  evento.preventDefault();
  const nombre = $("nombre-marca").value.trim();
  if (await enviar(ordenarMarca("abrir", { nombre }), t("marcas.empezada", { nombre }), $("abrir-marca"))) {
    $("nombre-marca").value = "";
    $("cerrar-marca").focus();
  }
}

async function cerrarMarca() {
  if (await enviar(ordenarMarca("cerrar"), t("marcas.terminada"))) $("nombre-marca").focus();
}

function mostrarCampoProceso() {
  const esProceso = formulario.metrica.value === "proceso";
  $("campo-proceso-objetivo").hidden = !esProceso;
  $("ayuda-limite").textContent = t(esProceso ? "objetivos.limite.proceso" : "objetivos.limite.ayuda");
}

async function crearObjetivo(evento) {
  evento.preventDefault();
  const { metrica, proceso, limite } = formulario;
  const datos = { metrica: metrica.value, proceso: proceso.value, limite: limite.value };
  if (await enviar(ordenarObjetivo("crear", datos), t("objetivos.creado"), formulario)) proceso.value = limite.value = "";
}

/** La llama la navegación al entrar: los eventos cambian mientras se graba. */
export async function refrescarMarcas() {
  pintar(await leerObjetivos());
}

export async function prepararMarcas(abrirInforme) {
  crearInforme = abrirInforme;
  rellenarSelect(formulario.metrica, METRICAS.map((m) => [m, t(`objetivos.metrica.${m}`)]));
  mostrarCampoProceso();
  formulario.metrica.addEventListener("change", mostrarCampoProceso);
  formulario.addEventListener("submit", crearObjetivo);
  $("abrir-marca").addEventListener("submit", abrirMarca);
  $("cerrar-marca").addEventListener("click", cerrarMarca);
  for (const select of document.querySelectorAll("[name=marca]")) {
    select.addEventListener("change", () => aplicarMarca(select.form));
  }
  await refrescarMarcas();
}
