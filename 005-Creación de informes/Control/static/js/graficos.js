// Dibuja los gráficos del modelo con Chart.js, en pantalla o como imagen para el PDF.

import { t } from "./textos.js";

const ANCHO = { media: 1000, completa: 2040 }; // media página o página completa
const ALTO = 520;
const LETRA_IMAGEN = 21;
const LETRA_PANTALLA = 14;
const ANCHO_ESTRECHO = 420; // en un móvil, la leyenda va debajo
const LARGO_NOMBRE = 30;
const LARGO_NOMBRE_ESTRECHO = 16;
const MS_TRANSICION = 600; // lo que tarda un valor en vivo en llegar a su cifra nueva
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
        ...(colores.pantalla ? estiloPantalla(estilos[i].borderColor) : {}),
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

/** Solo en pantalla: curva suave y un degradado debajo de la línea. En el PDF la línea
 *  va recta y sin relleno, que se imprime mejor. «monotone» no se pasa de los datos:
 *  la curva nunca sube por encima de un pico real ni baja de cero. */
function estiloPantalla(color) {
  return {
    borderWidth: 2.5,
    tension: 0.35,
    cubicInterpolationMode: "monotone",
    fill: "origin",
    backgroundColor: ({ chart }) => {
      if (!chart.chartArea || !/^#[0-9a-f]{6}$/i.test(color)) return "transparent";
      const { top, bottom } = chart.chartArea;
      const degradado = chart.ctx.createLinearGradient(0, top, 0, bottom);
      degradado.addColorStop(0, `${color}55`); // el sufijo es la opacidad en hexadecimal
      degradado.addColorStop(1, `${color}00`);
      return degradado;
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
      datasets: [{ data: valores, backgroundColor: colores.sectores, borderColor: colores.blanco, borderWidth: 3, hoverOffset: colores.pantalla ? 10 : 0 }],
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
        borderRadius: colores.pantalla ? 6 : 4,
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
  if (contexto.colores.pantalla) Object.assign(configuracion.options.plugins, { tooltip: { ...configuracion.options.plugins.tooltip, ...ESTILO_AVISO } });
  return new Chart(lienzo, configuracion);
}

/** Recuadro que aparece al pasar el ratón por el gráfico, a juego con la interfaz. */
const ESTILO_AVISO = {
  backgroundColor: "rgb(20 10 15 / .92)",
  borderColor: "rgb(232 132 159 / .5)",
  borderWidth: 1,
  padding: 10,
  cornerRadius: 8,
  boxPadding: 4,
};

// ---------- Salidas ----------

/** Gráfico interactivo. Devuelve el objeto Chart, que hay que destruir al cambiarlo.
 *  Al aparecer se anima (los sectores giran, las barras crecen). */
export function dibujarEnPantalla(lienzo, grafico, contexto, { animar = true } = {}) {
  return crearGrafico(lienzo, grafico, { ...contexto, letra: LETRA_PANTALLA, estrecho: lienzo.parentElement.clientWidth < ANCHO_ESTRECHO },
    { responsive: true, maintainAspectRatio: false, animation: animar ? { duration: 700, easing: "easeOutQuart" } : false });
}

/** Cambia los datos sin crear el gráfico de nuevo. Con `suave`, cada punto empieza
 *  donde estaba y avanza hacia su valor nuevo en cada llamada a moverEjes. */
export function actualizarEnPantalla(dibujo, grafico, contexto, { suave = false } = {}) {
  const { data, options } = CONFIGURADORES[grafico.forma](grafico, { ...contexto, letra: LETRA_PANTALLA });
  dibujo.data.datasets.forEach((serie, i) => {
    const destino = data.datasets[i].data;
    if (!suave) {
      serie.data = destino;
      delete serie.destino;
      return;
    }
    const antes = new Map(serie.data.map((p) => [p.x, p.y]));
    serie.origen = destino.map((p) => antes.get(p.x) ?? p.y); // un punto nuevo no viene de ningún sitio
    serie.destino = destino;
    serie.data = destino.map((p, j) => ({ x: p.x, y: serie.origen[j] }));
  });
  dibujo.cambio = performance.now();
  Object.assign(dibujo.options.scales.x, options.scales.x);
  dibujo.update("none");
}

/** Vista en vivo: se llama en cada fotograma. Corre el eje de tiempo hasta el momento
 *  actual (los datos llegan cada 2 s, pero el gráfico avanza de forma continua) y
 *  acerca cada punto a su valor nuevo, frenando al final (curva cúbica). */
export function moverEjes(dibujos, desde, hasta, formato) {
  const marcas = marcasDeTiempo(desde, hasta, formato.desfase(desde));
  const ahora = performance.now();
  for (const dibujo of dibujos) {
    const avance = Math.min(1, (ahora - (dibujo.cambio ?? 0)) / MS_TRANSICION);
    const frenado = 1 - (1 - avance) ** 3;
    for (const serie of dibujo.data.datasets) {
      if (!serie.destino) continue;
      serie.data = serie.destino.map((p, i) => ({
        x: p.x,
        y: p.y === null ? null : serie.origen[i] + (p.y - serie.origen[i]) * frenado,
      }));
      if (avance === 1) delete serie.destino;
    }
    Object.assign(dibujo.options.scales.x, { min: desde, max: hasta, afterBuildTicks: (eje) => { eje.ticks = marcas; } });
    dibujo.update("none");
  }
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
