// Paso intermedio de los formatos de texto y de hoja de cálculo (Excel, CSV, HTML,
// JSON y Markdown). Convierte el modelo en secciones con tablas planas: cada fila
// sabe si es detalle, subtotal o total, y cada celda trae dos versiones:
//   - texto: con formato del idioma («1.234,5 %»), para leerla (HTML, Markdown);
//   - valor: el número o la fecha tal cual, para calcular con ella (Excel, CSV, JSON).
// Así cada renderizador solo se ocupa de escribir su formato.

import { tieneTexto, t } from "../textos.js";

// ---------- Textos comunes a todos los formatos, también al PDF ----------

/** Texto de la columna «Fila» en las hojas de cálculo: «Detalle», «Subtotal (líneas: 12)»… */
export const etiquetaDeFila = (fila) => fila.etiqueta ?? t("exportar.detalle");

export const tituloDe = (modelo) => t(`plantilla.${modelo.title.plantilla}`);

/** De qué datos habla el informe: el intervalo, la marca, el escaneo… */
export function alcanceDe(modelo, formato) {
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

/** Avisos que acompañan al título: datos simulados, anonimizados, zona horaria… */
export function notasDe(modelo, formato) {
  return [...notasDestacadas(modelo), ...notasSuaves(modelo, formato)];
}

/** Las que cambian cómo hay que leer los datos: van resaltadas. */
export function notasDestacadas(modelo) {
  const notas = [];
  if (modelo.title.origen === "demo") notas.push(t("informe.demo"));
  if (modelo.title.anonimo) notas.push(t("informe.anonimo"));
  return notas;
}

function notasSuaves(modelo, formato) {
  const { tramo, zona, escaneo } = modelo.pageHeader;
  const notas = [];
  if (tramo) notas.push(t("informe.zona", { zona, tramo: formato.duracion(tramo) }));
  if (escaneo) notas.push(t("informe.tamanos"));
  return notas;
}

/** Datos del equipo que lleva la portada. */
export function datosDelEquipo({ pageHeader: { equipo } }, formato) {
  if (!equipo) return [];
  return [
    { etiqueta: t("informe.equipo"), texto: equipo.nombre },
    { etiqueta: t("informe.sistema"), texto: equipo.sistema },
    { etiqueta: t("informe.procesador"), texto: t("informe.procesador.valor", equipo) },
    { etiqueta: t("informe.memoria"), texto: formato.gigabytes(equipo.ram_bytes) },
  ];
}

export const tituloDeSeccion = (seccion, formato) =>
  (seccion.titulo ? formato.texto(seccion.titulo) : t(`seccion.${seccion.clave}`));

/** groupHeader: una hora, un día o un nombre. */
export function rotuloGrupo({ tipo, valor }, formato) {
  if (tipo !== "hora") return formato[tipo](valor);
  const hora = valor - (valor % 3600);
  return `${formato.dia(hora)}, ${formato.hora(hora)}–${formato.hora(hora + 3600)}`;
}

// ---------- Valores para calcular ----------

const MB = 1e6;

/** Cómo se guarda cada tipo en una hoja de cálculo. `unidad` va en el encabezado
 *  cuando el título de la columna no la dice ya. */
const PLANOS = {
  entero: { decimales: 0 },
  porcentaje: { decimales: 1 },
  porcentaje_unidad: { decimales: 1, unidad: "%" },
  grados: { decimales: 1 },
  grados_unidad: { decimales: 1, unidad: "°C" },
  megabytes: { decimales: 1, convertir: (bytes) => bytes / MB },
  tamano: { decimales: 1, unidad: "MB", convertir: (bytes) => bytes / MB },
  diferencia: { decimales: 1, convertir: (bytes) => bytes / MB },
  velocidad: { decimales: 2, convertir: (bytes) => bytes / MB },
  velocidad_unidad: { decimales: 2, unidad: "MB/s", convertir: (bytes) => bytes / MB },
  cambio: { decimales: 1 },
  minutos_unidad: { decimales: 1, unidad: "min" },
  duracion: { duracion: true, unidad: "s" },
  medida: { decimales: 1, convertir: (medida) => medida.valor },
  hora: { fecha: true },
  horaSegundos: { fecha: true },
  momento: { fecha: true },
  momentoSegundos: { fecha: true },
  dia: { fecha: true },
};

/** Valor de una celda para calcular: número, fecha local ISO o texto. */
function plano(tipo, valor, formato) {
  if (valor === undefined || valor === null) return null;
  const regla = PLANOS[tipo];
  if (!regla) return formato.celda(tipo, valor); // texto
  if (regla.fecha) return formato.iso(valor);
  return regla.convertir ? regla.convertir(valor) : valor;
}

// ---------- Aplanar ----------

function columnasDe(columnas) {
  return columnas.map(({ clave, tipo, titulo }) => {
    const regla = PLANOS[tipo] ?? {};
    const nombre = t(`columna.${titulo ?? clave}`);
    return {
      titulo: nombre,
      // Para las hojas de cálculo: si el título no dice la unidad, se añade.
      encabezado: regla.unidad && !nombre.includes(`(${regla.unidad})`) ? `${nombre} (${regla.unidad})` : nombre,
      tipo: regla.fecha ? "fecha" : regla.duracion ? "duracion" : "decimales" in regla ? "numero" : "texto",
      decimales: regla.decimales ?? 0,
      unidad: regla.unidad ?? null,
    };
  });
}

function filaDe(clase, valores, columnas, formato, extra = {}) {
  return {
    clase,
    ...extra,
    celdas: columnas.map(({ clave, tipo }) => ({
      texto: formato.celda(tipo, valores[clave]),
      valor: plano(tipo, valores[clave], formato),
    })),
  };
}

/** Una tabla del modelo → { titulo, columnas, filas, agrupada }. */
function aplanarTabla(tabla, seccion, formato) {
  const { columnHeader } = tabla;
  const filas = [];
  for (const grupo of tabla.grupos) {
    const nombre = grupo.groupHeader ? rotuloGrupo(grupo.groupHeader, formato) : null;
    for (const fila of grupo.detail) filas.push(filaDe("detalle", fila, columnHeader, formato, { grupo: nombre }));
    if (grupo.groupFooter) {
      const etiqueta = t("informe.subtotal", { lineas: formato.entero(grupo.groupFooter.lineas) });
      filas.push(filaDe("subtotal", grupo.groupFooter, columnHeader, formato, { grupo: nombre, etiqueta }));
    }
  }
  if (tabla.summary) {
    const etiqueta = t("informe.total", { lineas: formato.entero(tabla.summary.lineas) });
    filas.push(filaDe("total", tabla.summary, columnHeader, formato, { etiqueta }));
  }
  return {
    titulo: tieneTexto(`tabla.${tabla.clave}`) ? t(`tabla.${tabla.clave}`) : tituloDeSeccion(seccion, formato),
    columnas: columnasDe(columnHeader),
    filas,
    agrupada: tabla.grupos.some((g) => g.groupHeader),
    conTotales: Boolean(tabla.summary) || tabla.grupos.some((g) => g.groupFooter),
  };
}

function aplanarSeccion(seccion, modelo, formato, imagenes) {
  const base = { titulo: tituloDeSeccion(seccion, formato), datos: [], tablas: [], graficos: [], vacia: null };
  if (seccion.clave === "portada") return { ...base, datos: datosDelEquipo(modelo, formato) };
  if (seccion.noData) return { ...base, vacia: t(`seccionVacia.${seccion.noData}`) };
  return {
    ...base,
    datos: seccion.datos.map(({ clave, tipo, valor }) => ({ etiqueta: t(`dato.${clave}`), texto: formato[tipo](valor) })),
    tablas: seccion.tablas.map((tabla) => aplanarTabla(tabla, seccion, formato)),
    graficos: seccion.graficos.map((grafico) => ({
      titulo: t(`grafico.${grafico.clave}`), imagen: imagenes?.get(grafico) ?? null,
    })),
  };
}

/** El modelo entero, listo para los formatos de texto y de hoja de cálculo.
 *  Los subinformes pasan a ser secciones seguidas de la suya. */
export function aplanar(modelo, { formato, imagenes = null }) {
  const secciones = modelo.secciones.flatMap((seccion) => [
    aplanarSeccion(seccion, modelo, formato, imagenes),
    ...(seccion.subinformes ?? []).map((parte) => ({ ...aplanarSeccion(parte, modelo, formato, imagenes), subinforme: true })),
  ]);
  return {
    titulo: tituloDe(modelo),
    alcance: alcanceDe(modelo, formato),
    notas: notasDe(modelo, formato),
    notasDestacadas: notasDestacadas(modelo).length,
    generado: t("informe.generado", { fecha: formato.fechaHora(modelo.pageFooter.generado) }),
    idioma: globalThis.document?.documentElement.lang ?? "es",
    secciones,
  };
}
