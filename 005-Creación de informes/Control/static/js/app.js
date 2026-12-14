// Interfaz: conecta los filtros, la API y el renderizador del informe.

import { leerEstado, ordenarRecolector, pedirInforme } from "./api.js";
import { aCampoFecha, crearFormato, nombreFichero } from "./formato.js";
import { dibujarGraficos } from "./graficos.js";
import { crearPdf } from "./renderers/pdf.js";
import { cargarTextos, t, traducirPagina } from "./textos.js";

const SEGUNDOS_ENTRE_ESTADOS = 5;
const $ = (id) => document.getElementById(id);
const formulario = $("filtros");

let estado = null;   // última respuesta de /api/estado
let formato = null;  // formato de números y fechas
let filtros = null;  // filtros del último informe pedido: los reutiliza «Refrescar»
let informe = null;  // { modelo, opciones, url, fichero } del informe en pantalla

// ---------- Paneles y avisos ----------

function mostrarPanel(nombre) {
  for (const panel of document.querySelectorAll("[data-panel]")) {
    panel.hidden = panel.dataset.panel !== nombre;
  }
  const cargando = nombre === "cargando";
  $("informe").setAttribute("aria-busy", cargando);
  $("generar").disabled = cargando;
  $("refrescar").disabled = cargando || !filtros;
  $("imprimir").disabled = $("exportar").disabled = nombre !== "listo";
}

const avisar = (texto) => { $("aviso").textContent = texto; };

function mostrarError(error) {
  console.error(error);
  $("error-texto").textContent = t(`error.${error.codigo ?? "pdf"}`);
  avisar("");
  mostrarPanel("error");
}

// ---------- Recolector ----------

async function actualizarEstado() {
  estado = await leerEstado();
  const { recolector, disponibles } = estado;
  const grabando = recolector === "interfaz" || recolector === "independiente";

  // Solo se escribe si cambia: si no, el lector de pantalla lo repetiría cada vez.
  const texto = t(`recolector.${recolector}`);
  if ($("estado-recolector").textContent !== texto) $("estado-recolector").textContent = texto;
  $("estado-recolector").dataset.activo = grabando;
  $("etiqueta-demo").hidden = estado.origen !== "demo";

  // El proceso independiente se para en su terminal, no desde aquí.
  const boton = $("boton-recolector");
  boton.hidden = recolector === "demo" || recolector === "independiente";
  boton.dataset.accion = grabando ? "detener" : "iniciar";
  boton.textContent = t(`recolector.${boton.dataset.accion}`);

  $("disponibles").textContent = disponibles.muestras
    ? t("filtros.disponibles", {
        muestras: formato.entero(disponibles.muestras),
        primera: formato.fechaHora(disponibles.primera),
        ultima: formato.fechaHora(disponibles.ultima),
      })
    : t("filtros.vacio");
}

async function vigilarEstado() {
  try {
    await actualizarEstado();
  } catch (error) {
    $("estado-recolector").textContent = t(`error.${error.codigo}`);
    $("estado-recolector").dataset.activo = false;
  }
  setTimeout(vigilarEstado, SEGUNDOS_ENTRE_ESTADOS * 1000);
}

// ---------- Filtros ----------

/** Rellena las fechas contando hacia atrás desde la última muestra. */
function ponerIntervalo(horas) {
  const { muestras, primera, ultima } = estado.disponibles;
  const ahora = Math.floor(Date.now() / 1000);
  // El fin no se incluye, así que se redondea al minuto siguiente a la última muestra.
  const hasta = Math.floor((muestras ? ultima : ahora) / 60) * 60 + 60;
  const desde = horas === "todo" ? (muestras ? primera : hasta - 3600) : hasta - horas * 3600;
  formulario.desde.value = aCampoFecha(desde, estado.zona);
  formulario.hasta.value = aCampoFecha(hasta, estado.zona);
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
  }
}

async function mostrarInforme(modelo) {
  const colores = leerColores();
  const imagenes = await dibujarGraficos(modelo, formato, colores);
  const opciones = { formato, imagenes, colores };
  const blob = await crearPdf(modelo, opciones).getBlob();

  if (informe) URL.revokeObjectURL(informe.url); // libera la memoria del PDF anterior
  informe = {
    modelo,
    opciones,
    url: URL.createObjectURL(blob),
    fichero: nombreFichero(t("informe.fichero"), modelo.pageFooter.generado, estado.zona, "pdf"),
  };

  mostrarCifras(modelo.summary.total);
  $("vista").src = informe.url;
  mostrarPanel("listo");
  const { lineas, muestras } = modelo.summary.total;
  avisar(
    navigator.pdfViewerEnabled === false
      ? t("vista.sinVisor")
      : t("vista.listo", { lineas: formato.entero(lineas), muestras: formato.entero(muestras) }),
  );
}

/** Las cifras principales en HTML: accesibles sin depender del visor de PDF. */
function mostrarCifras(total) {
  const cifras = {
    cpu: `${formato.porcentaje(total.cpu_media)} %`,
    cpu_max: `${formato.porcentaje(total.cpu_max)} %`,
    ram: `${formato.porcentaje(total.ram_media)} %`,
    ram_max: `${formato.porcentaje(total.ram_max)} %`,
    bajada: formato.tamano(total.bajada_bytes),
    escritura: formato.tamano(total.escritura_bytes),
  };
  $("cifras").replaceChildren(
    ...Object.entries(cifras).map(([clave, valor]) => {
      const grupo = document.createElement("div");
      const nombre = document.createElement("dt");
      const cifra = document.createElement("dd");
      nombre.textContent = t(`cifra.${clave}`);
      cifra.textContent = valor;
      grupo.append(nombre, cifra);
      return grupo;
    }),
  );
}

function mostrarSinDatos({ pageHeader, noData }) {
  const { muestras, primera, ultima } = noData.disponibles;
  $("sin-datos-texto").textContent = t("sinDatos.texto", {
    desde: formato.fechaHora(pageHeader.desde),
    hasta: formato.fechaHora(pageHeader.hasta),
  });
  $("sin-datos-disponibles").textContent = muestras
    ? t("sinDatos.disponibles", { primera: formato.fechaHora(primera), ultima: formato.fechaHora(ultima) })
    : t("sinDatos.ninguno");
  $("usar-disponibles").hidden = !muestras;
  mostrarPanel("sinDatos");
  avisar(t("sinDatos.titulo"));
}

/** Los colores salen de css/marca.css para no repetirlos aquí. */
function leerColores() {
  const estilo = getComputedStyle(document.documentElement);
  const color = (nombre) => estilo.getPropertyValue(`--${nombre}`).trim();
  return {
    oscuro: color("petroleo-900"),
    principal: color("petroleo-700"),
    secundario: color("vino-700"),
    claro: color("menta-100"),
    texto: color("tinta"),
    suave: color("suave"),
    linea: color("linea"),
    blanco: color("blanco"),
  };
}

async function imprimir() {
  // La ventana se abre antes de esperar a nada: si no, el navegador la bloquea.
  const ventana = window.open("", "_blank");
  if (!ventana) return mostrarErrorSuave("ventana_bloqueada");
  try {
    // print() crea el mismo PDF con la orden de imprimirse al abrirse.
    await crearPdf(informe.modelo, informe.opciones).print(ventana);
  } catch (error) {
    ventana.close();
    mostrarError(error);
  }
}

/** Error que no impide seguir viendo el informe. */
const mostrarErrorSuave = (codigo) => avisar(t(`error.${codigo}`));

function exportar() {
  const enlace = document.createElement("a");
  enlace.href = informe.url;
  enlace.download = informe.fichero;
  enlace.click();
  avisar(t("vista.exportado", { fichero: informe.fichero }));
}

// ---------- Arranque ----------

function conectarEventos() {
  formulario.addEventListener("submit", (evento) => {
    evento.preventDefault();
    filtros = Object.fromEntries(new FormData(formulario));
    generar();
  });
  for (const boton of document.querySelectorAll("[data-horas]")) {
    boton.addEventListener("click", async () => {
      await actualizarEstado().catch(() => {}); // por si hay muestras nuevas
      ponerIntervalo(boton.dataset.horas);
    });
  }
  $("usar-disponibles").addEventListener("click", () => {
    ponerIntervalo("todo");
    formulario.tramo.value = "auto";
    formulario.requestSubmit();
  });
  $("refrescar").addEventListener("click", generar);
  $("imprimir").addEventListener("click", imprimir);
  $("exportar").addEventListener("click", exportar);
  $("boton-recolector").addEventListener("click", async (evento) => {
    try {
      await ordenarRecolector(evento.target.dataset.accion);
      await actualizarEstado();
    } catch (error) {
      mostrarErrorSuave(error.codigo);
    }
  });
}

async function arrancar() {
  await cargarTextos("es");
  traducirPagina();
  $("vista").title = t("vista.marco");
  formato = crearFormato();
  try {
    await actualizarEstado();
  } catch (error) {
    return mostrarError(error);
  }
  formato = crearFormato("es-ES", estado.zona);
  ponerIntervalo(6);
  conectarEventos();
  setTimeout(vigilarEstado, SEGUNDOS_ENTRE_ESTADOS * 1000);
}

arrancar();
