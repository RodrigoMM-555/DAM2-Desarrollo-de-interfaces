// Formato de números y fechas según el idioma y la zona horaria del informe.
// Los datos llegan en bruto (bytes, epoch UTC); aquí es donde se «visten».
// Cada función lleva el nombre de un «tipo» del modelo: formato[tipo](valor).

import { t } from "./textos.js";

const MB = 1e6;
const GB = 1e9;

export function crearFormato(idioma = "es-ES", zona = "Europe/Madrid") {
  const numero = (decimales, signo = "auto") =>
    new Intl.NumberFormat(idioma, {
      signDisplay: signo,
      minimumFractionDigits: decimales,
      maximumFractionDigits: decimales,
      useGrouping: "always",
    });
  const fecha = (opciones) => {
    const formato = new Intl.DateTimeFormat(idioma, { timeZone: zona, ...opciones });
    return (epoch) => formato.format(new Date(epoch * 1000));
  };

  const cero = numero(0);
  const uno = numero(1);
  const dos = numero(2);
  const hastaUno = new Intl.NumberFormat(idioma, { maximumFractionDigits: 1 });
  const conSigno = numero(1, "exceptZero");
  const tamano = (bytes, n = uno) =>
    Math.abs(bytes) < GB ? `${n.format(bytes / MB)} MB` : `${n.format(bytes / GB)} GB`;

  /** En «RAM por encima del {limite} %», el número también va con el formato del idioma. */
  const conNumeros = (datos = {}) => Object.fromEntries(
    Object.entries(datos).map(([clave, v]) => [clave, typeof v === "number" ? hastaUno.format(v) : v]));

  const formato = {
    entero: (n) => cero.format(n),
    porcentaje: (n) => uno.format(n),
    megabytes: (bytes) => uno.format(bytes / MB),
    velocidad: (bytesPorSegundo) => dos.format(bytesPorSegundo / MB),
    tamano: (bytes) => tamano(bytes),
    tamanoConSigno: (bytes) => tamano(bytes, conSigno),
    /** Un nombre propio llega como texto; uno de la aplicación, como { clave, datos }. */
    texto: (valor) => (typeof valor === "string" ? valor : t(valor.clave, conNumeros(valor.datos))),
    porcentaje_unidad: (n) => `${uno.format(n)} %`,
    diferencia: (bytes) => conSigno.format(bytes / MB),
    grados: (n) => uno.format(n),
    grados_unidad: (n) => `${uno.format(n)} °C`,
    velocidad_unidad: (n) => `${dos.format(n / MB)} MB/s`,
    cambio: (n) => (n === null ? t("carpeta.nueva") : conSigno.format(n)),
    momento: (epoch) => `${formato.diaCorto(epoch)} ${formato.hora(epoch)}`,
    momentoSegundos: (epoch) => `${formato.diaCorto(epoch)} ${formato.horaSegundos(epoch)}`,
    /** Valor que lleva su propio tipo: en la misma columna hay porcentajes y grados. */
    medida: ({ tipo, valor }) => formato[tipo](valor),
    minutos_unidad: (minutos) => `${(minutos < 1 ? dos : uno).format(minutos)} min`,
    ocupacion: ({ usado, total }) =>
      t("informe.deTotal", {
        usado: formato.gigabytes(usado),
        total: formato.gigabytes(total),
        pct: uno.format((100 * usado) / total),
      }),
    escaneo: ({ fecha: epoch, bytes }) =>
      t("dato.escaneo.valor", { fecha: formato.fechaHora(epoch), bytes: tamano(bytes) }),
    gigabytes: (bytes) => `${uno.format(bytes / GB)} GB`,
    hora: fecha({ hour: "2-digit", minute: "2-digit", hourCycle: "h23" }),
    horaSegundos: fecha({ hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23" }),
    diaCorto: fecha({ day: "numeric", month: "short" }),
    dia: fecha({ weekday: "long", day: "numeric", month: "long", year: "numeric" }),
    fechaHora: fecha({
      day: "2-digit", month: "2-digit", year: "numeric",
      hour: "2-digit", minute: "2-digit", hourCycle: "h23",
    }),
    fechaHoraSegundos: fecha({
      day: "2-digit", month: "2-digit", year: "numeric",
      hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23",
    }),
    duracion(segundos) {
      if (segundos < 60) return `${Math.round(segundos)} s`;
      if (segundos < 600 && Math.round(segundos) % 60) {
        return `${Math.floor(segundos / 60)} min ${Math.round(segundos) % 60} s`;
      }
      const minutos = Math.round(segundos / 60);
      const horas = Math.floor(minutos / 60);
      return horas ? `${horas} h ${minutos % 60} min` : `${minutos} min`;
    },
  };
  /** Da formato a una celda. Sin la clave, la celda va vacía; con null, no hay dato. */
  formato.celda = (tipo, valor) => {
    if (valor === undefined) return "";
    return valor === null && tipo !== "cambio" ? "–" : formato[tipo](valor);
  };
  /** Fecha y hora locales en ISO («2026-12-14T16:50:05»), para las hojas de cálculo. */
  formato.iso = (epoch) => aCampoFecha(epoch, zona, true);
  /** ¿El intervalo [desde, hasta) toca más de un día? Entonces hay que escribir el día. */
  formato.variosDias = (desde, hasta) => formato.diaCorto(desde) !== formato.diaCorto(hasta - 1);
  /** Segundos que hay que sumar a UTC para tener la hora local. */
  formato.desfase = (epoch) => {
    const minuto = Math.floor(epoch / 60) * 60;
    return Date.parse(`${aCampoFecha(minuto, zona)}Z`) / 1000 - minuto;
  };
  return formato;
}

/** Epoch → "2026-12-14T10:05" en la zona indicada, para <input type="datetime-local">. */
export function aCampoFecha(epoch, zona, conSegundos = false) {
  const partes = new Intl.DateTimeFormat("sv-SE", {
    timeZone: zona, year: "numeric", month: "2-digit", day: "2-digit",
    hour: "2-digit", minute: "2-digit", ...(conSegundos && { second: "2-digit" }),
  }).format(new Date(epoch * 1000)); // el formato sueco es "2026-12-14 10:05"
  return partes.replace(" ", "T");
}

/** Nombre único con fecha y hora: informe-sesion-2026-12-14_1620.pdf */
export function nombreFichero(base, epoch, zona, extension) {
  const [dia, hora] = aCampoFecha(epoch, zona).split("T");
  return `${base}-${dia}_${hora.replace(":", "")}.${extension}`;
}
