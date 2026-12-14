// Dibuja los gráficos del modelo con Chart.js y los devuelve como imágenes PNG.

import { t } from "./textos.js";

const ANCHO = 1000;
const ALTO = 520;
const PASOS = [300, 600, 900, 1800, 3600, 7200, 10800, 21600, 43200, 86400, 172800, 432000];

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

function configurar(grafico, cabecera, formato, colores) {
  const { desde, hasta, tramo } = cabecera;
  const variosDias = formato.variosDias(desde, hasta);
  const formatoY = formato[grafico.tipo];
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
        pointRadius: serie.puntos.length === 1 ? 5 : 0,
        backgroundColor: estilos[i].borderColor,
        ...estilos[i],
      })),
    },
    options: {
      animation: false,
      responsive: false,
      devicePixelRatio: 1,
      color: colores.texto,
      plugins: {
        legend: { align: "end", labels: { usePointStyle: true, pointStyle: "line", pointStyleWidth: 50, font: { size: 22 } } },
      },
      scales: {
        x: {
          type: "linear",
          min: desde,
          max: hasta,
          afterBuildTicks: (eje) => { eje.ticks = marcasDeTiempo(desde, hasta, formato.desfase(desde)); },
          grid: { display: false },
          ticks: {
            autoSkip: false,
            maxRotation: 0,
            color: colores.texto,
            font: { size: 20 },
            callback: (x) => (variosDias ? [formato.hora(x), formato.diaCorto(x)] : formato.hora(x)),
          },
        },
        y: {
          beginAtZero: true,
          max: grafico.tipo === "porcentaje" ? 100 : undefined,
          grid: { color: colores.linea },
          border: { display: false },
          ticks: { maxTicksLimit: 6, color: colores.texto, font: { size: 20 }, callback: (y) =>
            grafico.tipo === "porcentaje" ? formato.entero(y) : formatoY(y) },
        },
      },
    },
  };
}

/** Devuelve { uso: "data:image/png…", red: "data:image/png…" } */
export async function dibujarGraficos(modelo, formato, colores) {
  await document.fonts.load("22px Ubuntu"); // el canvas no espera a la fuente por sí solo
  Chart.defaults.font.family = "Ubuntu";
  const imagenes = {};
  for (const grafico of modelo.graficos) {
    const lienzo = document.createElement("canvas");
    lienzo.width = ANCHO;
    lienzo.height = ALTO;
    const dibujo = new Chart(lienzo, configurar(grafico, modelo.pageHeader, formato, colores));
    imagenes[grafico.clave] = lienzo.toDataURL("image/png");
    dibujo.destroy();
  }
  return imagenes;
}
