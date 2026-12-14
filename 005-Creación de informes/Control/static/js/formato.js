// Formato de números y fechas según el idioma y la zona horaria del informe.
// Los datos llegan en bruto (bytes, epoch UTC); aquí es donde se «visten».

const MB = 1e6;
const GB = 1e9;

export function crearFormato(idioma = "es-ES", zona = "Europe/Madrid") {
  const numero = (decimales) =>
    new Intl.NumberFormat(idioma, {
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

  const formato = {
    entero: (n) => cero.format(n),
    porcentaje: (n) => uno.format(n),
    megabytes: (bytes) => uno.format(bytes / MB),
    velocidad: (bytesPorSegundo) => dos.format(bytesPorSegundo / MB),
    tamano: (bytes) => (bytes < GB ? `${uno.format(bytes / MB)} MB` : `${uno.format(bytes / GB)} GB`),
    gigabytes: (bytes) => `${uno.format(bytes / GB)} GB`,
    hora: fecha({ hour: "2-digit", minute: "2-digit", hourCycle: "h23" }),
    diaCorto: fecha({ day: "numeric", month: "short" }),
    dia: fecha({ weekday: "long", day: "numeric", month: "long", year: "numeric" }),
    fechaHora: fecha({
      day: "2-digit", month: "2-digit", year: "numeric",
      hour: "2-digit", minute: "2-digit", hourCycle: "h23",
    }),
    duracion(segundos) {
      const minutos = Math.round(segundos / 60);
      const horas = Math.floor(minutos / 60);
      return horas ? `${horas} h ${minutos % 60} min` : `${minutos} min`;
    },
  };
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
export function aCampoFecha(epoch, zona) {
  const partes = new Intl.DateTimeFormat("sv-SE", {
    timeZone: zona, year: "numeric", month: "2-digit", day: "2-digit",
    hour: "2-digit", minute: "2-digit",
  }).format(new Date(epoch * 1000)); // el formato sueco es "2026-12-14 10:05"
  return partes.replace(" ", "T");
}

/** Nombre único con fecha y hora: informe-sesion-2026-12-14_1620.pdf */
export function nombreFichero(base, epoch, zona, extension) {
  const [dia, hora] = aCampoFecha(epoch, zona).split("T");
  return `${base}-${dia}_${hora.replace(":", "")}.${extension}`;
}
