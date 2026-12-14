// Dibuja los gráficos del modelo con Chart.js, en pantalla o como imagen para el PDF.

import { t } from "./textos.js";

const ANCHO = { media: 1000, completa: 2040 }; // media página o página completa
const ALTO = 520;
const LETRA_IMAGEN = 21;
const LETRA_PANTALLA = 14;
const ANCHO_ESTRECHO = 420; // en un móvil, la leyenda va debajo
const LARGO_NOMBRE = 30;
const LARGO_NOMBRE_ESTRECHO = 16;
const PASOS = [5, 10, 30, 60, 120, 300, 600, 900, 1800, 3600, 7200, 10800, 21600, 43200, 86400, 172800, 432000];

// ---------- Líneas ----------

/** Si entre dos tramos falta alguno, mete un punto vacío para cortar la línea:
 *  con el equipo apagado no hay datos, y unir los extremos sería inventarlos. */
export function cortarHuecos(puntos, tramo) {
  const salida = [];
  puntos.forEach(([inicio, valor], i) => {
    const anterior = puntos[i - 1];
    if (anterior && inicio - anterior[0] > tramo) salida.push({ x: anterior[0] + tramo, y: null });
    salida.push({ x: inicio, y: valor });
  });
  return salida;
}

/** Marcas del eje en horas locales redondas (18:00, 00:00, 06:00…). */
function marcasDeTiempo(desde, hasta, desfase) {
  const paso = PASOS.find((p) => (hasta - desde) / p <= 6) ?? PASOS.at(-1);
  const marcas = [];
  for (let x = Math.ceil((desde + desfase) / paso) * paso - desfase; x <= hasta; x += paso) marcas.push({ value: x });
  return marcas;
}

function configurarLineas(grafico, { cabecera, formato, colores, letra }) {
  const { desde, hasta, tramo } = cabecera;
  const variosDias = formato.variosDias(desde, hasta);
  const marcas = marcasDeTiempo(desde, hasta, formato.desfase(desde));
  const escribirHora = marcas.some(({ value }) => value % 60) ? formato.horaSegundos : formato.hora;
  const escribirValor = { velocidad: formato.velocidad, tamano: formato.tamano }[grafico.tipo] ?? formato.entero;
  const conUnidad = formato[`${grafico.tipo}_unidad`] ?? formato[grafico.tipo];
  // El segundo trazo es discontinuo: se distingue también sin color.
  const estilos = [
    { borderColor: colores.principal, borderDash: [] },
    { borderColor: colores.secundario, borderDash: [10, 6] },
  ];
  return {
    type: "line",
    data: {
      datasets: grafico.series.map((serie, i) => ({
        label: t(`metrica.${serie.clave}`),
        data: cortarHuecos(serie.puntos, tramo),
        borderWidth: 3,
        pointHoverRadius: 5,
        pointRadius: serie.puntos.length === 1 ? 5 : 0,
        ...estilos[i],
      })),
    },
    options: {
      interaction: { mode: "index", intersect: false }, // basta con pasar cerca de la línea
      plugins: {
        tooltip: {
          callbacks: {
            title: ([punto]) => `${formato.diaCorto(punto.parsed.x)} ${formato.horaSegundos(punto.parsed.x)}`,
            label: (punto) => ` ${punto.dataset.label}: ${conUnidad(punto.parsed.y)}`,
          },
        },
        legend: {
          align: "end",
          labels: { usePointStyle: true, pointStyle: "line", pointStyleWidth: 50, font: { size: letra }, color: colores.texto },
        },
      },
      scales: {
        x: {
          type: "linear",
          min: desde - (desde % tramo), // el primer tramo puede empezar antes que el intervalo
          max: hasta,
          afterBuildTicks: (eje) => { eje.ticks = marcas; },
          grid: { display: false },
          ticks: {
            autoSkip: false, maxRotation: 0, color: colores.texto, font: { size: letra },
            callback: (x) => (variosDias ? [escribirHora(x), formato.diaCorto(x)] : escribirHora(x)),
          },
        },
        y: {
          beginAtZero: true,
          max: grafico.tipo === "porcentaje" ? 100 : undefined,
          grid: { color: colores.linea },
          border: { display: false },
          ticks: {
            maxTicksLimit: 6, color: colores.texto, font: { size: letra },
            callback: (y) => escribirValor(y),
          },
        },
      },
    },
  };
}

// ---------- Sectores y barras ----------

/** Recorta por el principio: en una ruta, lo que la distingue está al final. */
export function acortar(nombre, largo = LARGO_NOMBRE) {
  return nombre.length > largo ? `…${nombre.slice(1 - largo)}` : nombre;
}

function configurarSectores(grafico, { formato, colores, letra, estrecho }) {
  const valores = grafico.elementos.map((e) => e.valor);
  const total = valores.reduce((a, b) => a + b, 0);
  return {
    type: "pie",
    data: {
      // El porcentaje va en la leyenda: se puede leer sin distinguir los colores.
      labels: grafico.elementos.map(
        (e) => `${acortar(formato.texto(e.nombre))}: ${formato.porcentaje((100 * e.valor) / total)} %`,
      ),
      datasets: [{ data: valores, backgroundColor: colores.sectores, borderColor: colores.blanco, borderWidth: 3 }],
    },
    options: {
      plugins: {
        legend: { position: estrecho ? "bottom" : "right", labels: { font: { size: letra }, color: colores.texto, boxWidth: letra, padding: letra * 0.7 } },
        tooltip: { callbacks: { label: (punto) => ` ${formato.tamano(punto.raw)}` } },
      },
    },
  };
}

function configurarBarras(grafico, { formato, colores, letra, estrecho }) {
  const largo = estrecho ? LARGO_NOMBRE_ESTRECHO : LARGO_NOMBRE;
  const hayNegativos = grafico.elementos.some((e) => e.valor < 0);
  const escribir = hayNegativos ? formato.tamanoConSigno : formato[grafico.tipo];
  return {
    type: "bar",
    data: {
      labels: grafico.elementos.map((e) => acortar(formato.texto(e.nombre), largo)),
      datasets: [{
        data: grafico.elementos.map((e) => e.valor),
        // Con diferencias, el color refuerza el signo: crecer es vino; encoger, petróleo.
        backgroundColor: grafico.elementos.map((e) =>
          grafico.clave === "cambios" && e.valor > 0 ? colores.secundario : colores.principal),
        borderRadius: 4,
        maxBarThickness: letra * 1.6,
      }],
    },
    options: {
      indexAxis: "y",
      plugins: {
        legend: { display: false },
        tooltip: { callbacks: { label: (punto) => ` ${escribir(punto.raw)}` } },
      },
      scales: {
        x: {
          grid: { color: colores.linea },
          border: { display: false },
          ticks: { maxTicksLimit: estrecho ? 3 : 5, maxRotation: 0, color: colores.texto, font: { size: letra }, callback: (x) => escribir(x) },
        },
        y: { grid: { display: false }, ticks: { autoSkip: false, color: colores.texto, font: { size: letra } } },
      },
    },
  };
}

const CONFIGURADORES = { lineas: configurarLineas, sectores: configurarSectores, barras: configurarBarras };

async function crearGrafico(lienzo, grafico, contexto, opciones) {
  await document.fonts.load("20px Ubuntu"); // el canvas no espera a la fuente por sí solo
  Chart.defaults.font.family = "Ubuntu";
  const configuracion = CONFIGURADORES[grafico.forma](grafico, contexto);
  Object.assign(configuracion.options, { animation: false, ...opciones });
  return new Chart(lienzo, configuracion);
}

// ---------- Salidas ----------

/** Gráfico interactivo. Devuelve el objeto Chart, que hay que destruir al cambiarlo. */
export function dibujarEnPantalla(lienzo, grafico, contexto) {
  return crearGrafico(lienzo, grafico, { ...contexto, letra: LETRA_PANTALLA, estrecho: lienzo.parentElement.clientWidth < ANCHO_ESTRECHO },
    { responsive: true, maintainAspectRatio: false });
}

/** Cambia los datos sin crear el gráfico de nuevo, para la vista en vivo. */
export function actualizarEnPantalla(dibujo, grafico, contexto) {
  const { data, options } = CONFIGURADORES[grafico.forma](grafico, { ...contexto, letra: LETRA_PANTALLA });
  dibujo.data.datasets.forEach((serie, i) => { serie.data = data.datasets[i].data; });
  Object.assign(dibujo.options.scales.x, options.scales.x);
  dibujo.update("none");
}

/** Imágenes para el informe: un Map de cada gráfico del modelo a su PNG. */
export async function dibujarImagenes(modelo, formato, colores) {
  const imagenes = new Map();
  const contexto = { cabecera: modelo.pageHeader, formato, colores, letra: LETRA_IMAGEN };
  const dibujarSeccion = async ({ graficos, subinformes = [] }) => {
    for (const grafico of graficos) {
      const lienzo = document.createElement("canvas");
      lienzo.width = graficos.length === 1 ? ANCHO.completa : ANCHO.media;
      lienzo.height = ALTO;
      const dibujo = await crearGrafico(lienzo, grafico, contexto, { responsive: false, devicePixelRatio: 1 });
      imagenes.set(grafico, lienzo.toDataURL("image/png"));
      dibujo.destroy();
    }
    for (const subinforme of subinformes) await dibujarSeccion(subinforme);
  };
  for (const seccion of modelo.secciones) await dibujarSeccion(seccion);
  return imagenes;
}
