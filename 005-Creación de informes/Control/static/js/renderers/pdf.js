// Renderizador PDF: convierte el modelo del informe en un documento de pdfmake.
// Aquí no se calcula nada: solo se da formato. Como todas las secciones tienen la
// misma forma (datos, gráficos y tablas), el mismo código sirve para todas.

import { t } from "../textos.js";

const ANCHO_A4 = 842; // en horizontal, en puntos
const MARGEN = 36;
const SEPARACION = 24;
const FILAS_JUNTAS = 6;

/** Definición del documento. Es una función pura, así que se puede probar sin navegador. */
export function crearDefinicion(modelo, { formato, imagenes, colores }) {
  const contexto = { modelo, formato, imagenes, colores };
  return {
    pageSize: "A4",
    pageOrientation: "landscape",
    pageMargins: [MARGEN, 58, MARGEN, 44],
    info: { title: titulo(modelo), creator: t("app.titulo") },
    defaultStyle: { font: "Ubuntu", fontSize: 9, color: colores.texto },
    styles: {
      titulo: { fontSize: 22, bold: true, color: colores.oscuro },
      seccion: { fontSize: 15, bold: true, color: colores.oscuro, margin: [0, 12, 0, 2] },
      apartado: { fontSize: 11, bold: true, color: colores.oscuro, margin: [0, 10, 0, 5] },
      encabezado: { bold: true, color: colores.blanco, fillColor: colores.oscuro },
      grupo: { bold: true, color: colores.oscuro, fillColor: colores.claro },
      subtotal: { bold: true, color: colores.secundario },
      total: { bold: true, color: colores.blanco, fillColor: colores.secundario },
    },
    header: bandaPageHeader(contexto),
    footer: bandaPageFooter(contexto),
    content: [bandaTitle(contexto), ...secciones(contexto)],
  };
}

const titulo = (modelo) => t(`plantilla.${modelo.title.plantilla}`);

/** De qué datos habla el informe: el intervalo, el escaneo o los dos. */
function alcance({ modelo, formato }) {
  const { desde, hasta, tramo, marca, escaneo } = modelo.pageHeader;
  const partes = [];
  if (desde !== null) {
    const escribir = tramo < 60 ? formato.fechaHoraSegundos : formato.fechaHora;
    if (marca) partes.push(t("informe.marca", { nombre: marca }));
    partes.push(t("informe.intervalo", { desde: escribir(desde), hasta: escribir(hasta) }));
  }
  if (escaneo) partes.push(t("informe.escaneo", { raiz: escaneo.raiz, fecha: formato.fechaHora(escaneo.fin) }));
  return partes.join(" · ");
}

// ---------- pageHeader, pageFooter y title ----------

// pageHeader: se repite en todas las páginas.
function bandaPageHeader(contexto) {
  const { modelo, colores } = contexto;
  return () => ({
    margin: [MARGEN, 22, MARGEN, 0],
    fontSize: 8,
    color: colores.suave,
    columns: [
      { width: "auto", text: `${titulo(modelo)} · ${modelo.pageHeader.equipo?.nombre ?? ""}` },
      { width: "*", text: alcance(contexto), alignment: "right" },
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
  const { tramo, zona, escaneo } = modelo.pageHeader;
  const notas = [];
  if (tramo) notas.push(t("informe.zona", { zona, tramo: formato.duracion(tramo) }));
  if (escaneo) notas.push(t("informe.tamanos"));
  return [
    { text: titulo(modelo), style: "titulo" },
    { text: alcance(contexto), fontSize: 11, margin: [0, 2, 0, 4] },
    ...(modelo.title.origen === "demo" ? [{ text: t("informe.demo"), bold: true, color: colores.secundario }] : []),
    { text: notas.join("\n"), fontSize: 8, color: colores.suave, margin: [0, 4, 0, 0] },
  ];
}

// ---------- Secciones ----------

function secciones(contexto) {
  const { modelo } = contexto;
  let hayContenido = false; // ¿ya hay alguna sección antes, sin contar la portada?
  return modelo.secciones.flatMap((seccion) => {
    if (seccion.clave === "portada") return portada(contexto);
    // Una sección con tabla larga empieza en página nueva, salvo la primera.
    const larga = seccion.tablas.some((tabla) => tabla.summary) || seccion.subinformes;
    const salto = hayContenido && larga ? { pageBreak: "before", margin: [0, 0, 0, 2] } : {};
    hayContenido = true;
    return pintarSeccion(seccion, salto, contexto);
  });
}

function portada({ modelo, formato }) {
  const { equipo } = modelo.pageHeader;
  if (!equipo) return [];
  const dato = (clave, valor) => ({ text: [{ text: `${t(clave)}: `, bold: true }, valor] });
  return [{
    margin: [0, 8, 0, 0],
    columnGap: SEPARACION,
    columns: [
      [dato("informe.equipo", equipo.nombre), dato("informe.sistema", equipo.sistema)],
      [
        dato("informe.procesador", t("informe.procesador.valor", equipo)),
        dato("informe.memoria", formato.gigabytes(equipo.ram_bytes)),
      ],
    ],
  }];
}

function pintarSeccion(seccion, salto, contexto) {
  const nombre = seccion.titulo ? contexto.formato.texto(seccion.titulo) : t(`seccion.${seccion.clave}`);
  const encabezado = { text: nombre, style: "seccion", ...salto };
  if (seccion.noData) return [encabezado, { text: t(`seccionVacia.${seccion.noData}`), margin: [0, 4, 0, 0] }];

  const cortas = seccion.tablas.filter((tabla) => !tabla.summary);
  const largas = seccion.tablas.filter((tabla) => tabla.summary);
  return [
    encabezado,
    ...(seccion.datos.length ? [datos(seccion.datos, contexto)] : []),
    ...(cortas.length ? [enColumnas(cortas.map((tabla) => tablaCorta(tabla, contexto)))] : []),
    ...(seccion.graficos.length ? [graficos(seccion, contexto)] : []),
    ...largas.flatMap((tabla) => tablaPorGrupos(tabla, contexto)),
    // Subinformes: secciones dentro de una sección, pintadas con esta misma función.
    ...(seccion.subinformes ?? []).flatMap((parte, i) =>
      pintarSeccion(parte, i ? { pageBreak: "before" } : {}, contexto)),
  ];
}

const enColumnas = (pilas) => ({
  unbreakable: true, // un título no se separa de su tabla o su gráfico
  columnGap: SEPARACION,
  columns: pilas.map((stack) => ({ width: "*", stack })),
});

const datos = (lista, { formato }) => ({
  columnGap: SEPARACION,
  margin: [0, 4, 0, 0],
  columns: lista.map(({ clave, tipo, valor }) => ({
    width: "auto",
    text: [{ text: `${t(`dato.${clave}`)}: `, bold: true }, formato[tipo](valor)],
  })),
});

function graficos(seccion, { imagenes }) {
  const cuantos = seccion.graficos.length;
  const width = (ANCHO_A4 - 2 * MARGEN - SEPARACION * (cuantos - 1)) / cuantos;
  return enColumnas(seccion.graficos.map((grafico) => [
    { text: t(`grafico.${grafico.clave}`), style: "apartado" },
    { image: imagenes.get(grafico), width },
  ]));
}

// ---------- Tablas ----------

const alineacion = ({ tipo }) => (tipo === "texto" ? "left" : "right");

const celda = (fila, columna, { formato }) => ({
  text: formato.celda(columna.tipo, fila[columna.clave]),
  alignment: alineacion(columna),
});

// columnHeader
const cabeceraColumnas = (columnas) =>
  columnas.map((columna) => ({
    text: t(`columna.${columna.titulo ?? columna.clave}`), style: "encabezado", alignment: alineacion(columna), noWrap: true,
  }));

function tablaCorta(tabla, contexto) {
  const columnas = tabla.columnHeader;
  return [
    { text: t(`tabla.${tabla.clave}`), style: "apartado" },
    {
      table: {
        headerRows: 1,
        widths: columnas.map(({ tipo }) => (tipo === "texto" ? "*" : "auto")),
        body: [
          cabeceraColumnas(columnas),
          ...tabla.grupos[0].detail.map((fila) => columnas.map((columna) => celda(fila, columna, contexto))),
        ],
      },
      layout: lineasFinas(contexto.colores),
    },
  ];
}

function anchos(columnas) {
  const conNombre = columnas.some(({ tipo }) => tipo === "texto");
  const fijos = { numero: 28, inicio: 40, muestras: 48 };
  return columnas.map(({ clave, tipo }) => fijos[clave] ?? (conNombre && tipo !== "texto" ? 75 : "*"));
}

// Una tabla por grupo (columnHeader, groupHeader, detail y groupFooter) y otra con
// el total general (summary). Las dos primeras filas son de cabecera: si el grupo se
// parte entre dos páginas, pdfmake repite las columnas y el nombre del grupo.
function tablaPorGrupos(tabla, contexto) {
  const { formato, colores } = contexto;
  const columnas = tabla.columnHeader;

  // El rótulo del subtotal ocupa las primeras columnas, que no se agregan (N.º, Hora).
  const filaAgregada = (clave, fila, style) => {
    const primera = columnas.findIndex((columna) => columna.clave in fila);
    const rotulo = primera < 0 ? columnas.length : primera; // hay totales que solo cuentan líneas
    return [
      { text: t(clave, { lineas: formato.entero(fila.lineas) }), colSpan: rotulo, style, noWrap: true },
      ...Array(rotulo - 1).fill({}),
      ...columnas.slice(rotulo).map((columna) => ({ ...celda(fila, columna, contexto), style })),
    ];
  };

  const cabeceraGrupo = ({ groupHeader }) => [
    { text: rotuloGrupo(groupHeader, formato), colSpan: columnas.length, style: "grupo" },
    ...Array(columnas.length - 1).fill({}),
  ];

  const construir = (headerRows, body) => ({
    unbreakable: body.length <= FILAS_JUNTAS, // un grupo corto no se parte entre dos páginas
    fontSize: 8,
    margin: [0, 8, 0, 0],
    table: {
      headerRows,
      keepWithHeaderRows: 1, // la cabecera nunca se queda sola al final de una página
      dontBreakRows: true,
      widths: anchos(columnas),
      body,
    },
    layout: lineasFinas(colores),
  });

  return [
    ...tabla.grupos.map((grupo) =>
      construir(2, [
        cabeceraColumnas(columnas),
        cabeceraGrupo(grupo),
        ...grupo.detail.map((fila) => columnas.map((columna) => celda(fila, columna, contexto))),
        filaAgregada("informe.subtotal", grupo.groupFooter, "subtotal"),
      ]),
    ),
    construir(1, [cabeceraColumnas(columnas), filaAgregada("informe.total", tabla.summary, "total")]),
  ];
}

// groupHeader: una hora, un día o un nombre.
function rotuloGrupo({ tipo, valor }, formato) {
  if (tipo !== "hora") return formato[tipo](valor);
  const hora = valor - (valor % 3600);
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
