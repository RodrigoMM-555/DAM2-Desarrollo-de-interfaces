// Renderizador PDF: convierte el modelo del informe en un documento de pdfmake.
// Cada función corresponde a una banda. Aquí no se calcula nada: solo se da formato.

import { t } from "../textos.js";

const ANCHO_A4 = 842; // en horizontal, en puntos
const MARGEN = 36;
const ANCHOS = [28, 40, 48, "*", "*", "*", "*", "*", "*", "*", "*"];

/** Definición del documento. Es una función pura, así que se puede probar sin navegador. */
export function crearDefinicion(modelo, { formato, imagenes, colores }) {
  const contexto = { modelo, formato, imagenes, colores };
  return {
    pageSize: "A4",
    pageOrientation: "landscape",
    pageMargins: [MARGEN, 58, MARGEN, 44],
    info: { title: t("informe.titulo"), creator: t("app.titulo") },
    defaultStyle: { font: "Ubuntu", fontSize: 9, color: colores.texto },
    styles: {
      titulo: { fontSize: 22, bold: true, color: colores.oscuro },
      apartado: { fontSize: 13, bold: true, color: colores.oscuro, margin: [0, 14, 0, 6] },
      encabezado: { bold: true, color: colores.blanco, fillColor: colores.oscuro },
      grupo: { bold: true, color: colores.oscuro, fillColor: colores.claro },
      subtotal: { bold: true, color: colores.secundario },
      total: { bold: true, color: colores.blanco, fillColor: colores.secundario },
    },
    header: bandaPageHeader(contexto),
    footer: bandaPageFooter(contexto),
    content: [
      bandaTitle(contexto),
      bandaSummary(contexto),
      bandaGraficos(contexto),
      { text: t("informe.detalle"), style: "apartado", pageBreak: "before", margin: [0, 0, 0, 6] },
      ...tablasDetalle(contexto),
    ],
  };
}

const intervalo = ({ modelo, formato }) =>
  t("informe.intervalo", {
    desde: formato.fechaHora(modelo.pageHeader.desde),
    hasta: formato.fechaHora(modelo.pageHeader.hasta),
  });

// pageHeader: se repite en todas las páginas.
function bandaPageHeader(contexto) {
  const { modelo, colores } = contexto;
  return () => ({
    margin: [MARGEN, 22, MARGEN, 0],
    fontSize: 8,
    color: colores.suave,
    columns: [
      { text: `${t("informe.titulo")} · ${modelo.pageHeader.equipo?.nombre ?? ""}` },
      { text: intervalo(contexto), alignment: "right" },
    ],
  });
}

// pageFooter: fecha de generación y «Página X de Y».
function bandaPageFooter({ modelo, formato, colores }) {
  return (pagina, total) => ({
    margin: [MARGEN, 14, MARGEN, 0],
    fontSize: 8,
    color: colores.suave,
    columns: [
      { text: t("informe.generado", { fecha: formato.fechaHora(modelo.pageFooter.generado) }) },
      { text: t("informe.pagina", { pagina, total }), alignment: "right" },
    ],
  });
}

// title: solo al principio del informe.
function bandaTitle(contexto) {
  const { modelo, formato, colores } = contexto;
  const { equipo, tramo, zona } = modelo.pageHeader;
  const dato = (clave, valor) => ({ text: [{ text: `${t(clave)}: `, bold: true }, valor] });
  return [
    { text: t("informe.titulo"), style: "titulo" },
    { text: intervalo(contexto), fontSize: 11, margin: [0, 2, 0, 6] },
    ...(modelo.title.origen === "demo"
      ? [{ text: t("informe.demo"), bold: true, color: colores.secundario, margin: [0, 0, 0, 6] }]
      : []),
    ...(equipo
      ? [{
          columnGap: 16,
          columns: [
            [dato("informe.equipo", equipo.nombre), dato("informe.sistema", equipo.sistema)],
            [
              dato("informe.procesador", t("informe.procesador.valor", equipo)),
              dato("informe.memoria", formato.gigabytes(equipo.ram_bytes)),
            ],
          ],
        }]
      : []),
    {
      text: t("informe.zona", { zona, tramo: formato.duracion(tramo) }),
      fontSize: 8, color: colores.suave, margin: [0, 6, 0, 0],
    },
  ];
}

// summary: picos, totales y ocupación. Va al principio para leer antes la conclusión.
function bandaSummary(contexto) {
  return {
    columnGap: 24,
    columns: [
      { width: "*", stack: [tablaNiveles(contexto), ...ocupacion(contexto)] },
      { width: "*", stack: [tablaVolumen(contexto)] },
    ],
  };
}

function tablaNiveles({ modelo, formato, colores }) {
  const claves = ["metrica", "media", "max", "min", "pico"];
  const variosDias = formato.variosDias(modelo.pageHeader.desde, modelo.pageHeader.hasta);
  const pico = (epoch) => (variosDias ? `${formato.diaCorto(epoch)} ` : "") + formato.hora(epoch);
  return tablaPequena("niveles", claves, colores, modelo.summary.niveles.map((nivel) => [
    t(`metrica.${nivel.clave}`),
    formato.porcentaje(nivel.media),
    formato.porcentaje(nivel.max),
    formato.porcentaje(nivel.min),
    pico(nivel.inicio_pico),
  ]));
}

function tablaVolumen({ modelo, formato, colores }) {
  const { total, segundos } = modelo.summary;
  const conceptos = ["bajada_bytes", "subida_bytes", "lectura_bytes", "escritura_bytes"];
  return tablaPequena("volumen", ["concepto", "total", "velocidad"], colores, conceptos.map((clave) => [
    t(`volumen.${clave}`),
    formato.megabytes(total[clave]),
    formato.velocidad(total[clave] / segundos),
  ]));
}

function tablaPequena(nombre, columnas, colores, filas) {
  const alinear = (texto, i) => ({ text: texto, noWrap: true, alignment: i === 0 ? "left" : "right" });
  return [
    { text: t(`${nombre}.titulo`), style: "apartado" },
    {
      table: {
        headerRows: 1,
        widths: columnas.map((_, i) => (i === 0 ? "*" : "auto")),
        body: [
          columnas.map((c, i) => ({ ...alinear(t(`${nombre}.${c}`), i), style: "encabezado" })),
          ...filas.map((fila) => fila.map(alinear)),
        ],
      },
      layout: lineasFinas(colores),
    },
  ];
}

function ocupacion({ modelo, formato }) {
  const { ocupacion: o, segundos } = modelo.summary;
  const parte = (clave, usado, total) => ({
    text: [
      { text: `${t(clave)}: `, bold: true },
      t("informe.deTotal", {
        usado: formato.gigabytes(usado),
        total: formato.gigabytes(total),
        pct: formato.porcentaje((100 * usado) / total),
      }),
    ],
    margin: [0, 2, 0, 0],
  });
  return [
    { text: [{ text: `${t("informe.tiempo")}: `, bold: true }, formato.duracion(segundos)], margin: [0, 8, 0, 0] },
    parte("informe.disco", o.disco_usado_bytes, o.disco_total_bytes),
    ...(o.swap_total_bytes ? [parte("informe.swap", o.swap_usada_bytes, o.swap_total_bytes)] : []),
  ];
}

function bandaGraficos({ modelo, imagenes }) {
  const separacion = 24;
  return {
    unbreakable: true, // el título no se separa de su gráfico
    columnGap: separacion,
    columns: modelo.graficos.map((grafico) => ({
      stack: [
        { text: t(`grafico.${grafico.clave}`), style: "apartado" },
        { image: imagenes[grafico.clave], width: (ANCHO_A4 - 2 * MARGEN - separacion) / 2 },
      ],
    })),
  };
}

// Una tabla por grupo (columnHeader, groupHeader, detail y groupFooter) y otra con
// el total general. Las dos primeras filas son de cabecera: si el grupo se parte
// entre dos páginas, pdfmake repite las columnas y el nombre del grupo.
function tablasDetalle(contexto) {
  const { modelo, formato, colores } = contexto;
  const columnas = modelo.columnHeader;

  const celda = (fila, { clave, tipo }) => ({ text: formato[tipo](fila[clave]), alignment: "right" });

  // Subtotal y total: el rótulo ocupa las columnas N.º y Hora, que no se agregan.
  const filaAgregada = (clave, fila, style) => [
    { text: t(clave, { lineas: formato.entero(fila.lineas) }), colSpan: 2, style, noWrap: true },
    {},
    ...columnas.slice(2).map((columna) => ({ ...celda(fila, columna), style })),
  ];

  const cabeceraGrupo = (grupo) => [
    { text: rotuloGrupo(grupo, contexto), colSpan: columnas.length, style: "grupo" },
    ...Array(columnas.length - 1).fill({}),
  ];

  const cabeceraColumnas = () =>
    columnas.map(({ clave }) => ({ text: t(`columna.${clave}`), style: "encabezado", alignment: "right" }));

  const tabla = (headerRows, body) => ({
    fontSize: 8,
    margin: [0, 0, 0, 8],
    table: {
      headerRows,
      keepWithHeaderRows: 1, // la cabecera nunca se queda sola al final de una página
      dontBreakRows: true,
      widths: ANCHOS,
      body,
    },
    layout: lineasFinas(colores),
  });

  return [
    ...modelo.grupos.map((grupo) =>
      tabla(2, [
        cabeceraColumnas(),
        cabeceraGrupo(grupo),
        ...grupo.detail.map((fila) => columnas.map((columna) => celda(fila, columna))),
        filaAgregada("informe.subtotal", grupo.groupFooter, "subtotal"),
      ]),
    ),
    tabla(1, [cabeceraColumnas(), filaAgregada("informe.total", modelo.summary.total, "total")]),
  ];
}

function rotuloGrupo(grupo, { modelo, formato }) {
  const { inicio } = grupo.groupHeader;
  if (modelo.pageHeader.agrupacion === "dia") return formato.dia(inicio);
  const hora = inicio - (inicio % 3600);
  return `${formato.dia(hora)}, ${formato.hora(hora)}–${formato.hora(hora + 3600)}`;
}

const lineasFinas = (colores) => ({
  hLineWidth: () => 0.5,
  vLineWidth: () => 0,
  hLineColor: () => colores.linea,
  paddingTop: () => 2.5,
  paddingBottom: () => 2.5,
});

/** Crea el documento PDF. Devuelve el objeto de pdfmake (getBlob, print…). */
export function crearPdf(modelo, opciones) {
  const fuente = (estilo) => new URL(`vendor/ubuntu/Ubuntu-${estilo}.ttf`, document.baseURI).href;
  pdfMake.fonts = {
    Ubuntu: {
      normal: fuente("Regular"),
      bold: fuente("Bold"),
      italics: fuente("Italic"),
      bolditalics: fuente("BoldItalic"),
    },
  };
  return pdfMake.createPdf(crearDefinicion(modelo, opciones));
}
