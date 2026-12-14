// Comunicación con el servidor local.

/** Error con una clave que se traduce a un mensaje para el usuario. */
export class ErrorApi extends Error {
  constructor(codigo) {
    super(codigo);
    this.codigo = codigo;
  }
}

async function pedir(ruta, opciones) {
  let respuesta;
  try {
    respuesta = await fetch(ruta, opciones);
  } catch {
    throw new ErrorApi("sin_conexion");
  }
  const datos = await respuesta.json().catch(() => ({}));
  if (!respuesta.ok) throw new ErrorApi(datos.error ?? "error_interno");
  return datos;
}

export const leerEstado = () => pedir("api/estado");

export const pedirInforme = (filtros) =>
  pedir(`api/informes/sesion?${new URLSearchParams(filtros)}`);

export const ordenarRecolector = (accion) =>
  pedir(`api/recolector/${accion}`, { method: "POST", headers: { "X-Monitor": "1" } });
