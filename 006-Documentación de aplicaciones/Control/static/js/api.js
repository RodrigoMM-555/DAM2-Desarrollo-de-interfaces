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

const ordenar = (ruta, datos = {}) =>
  pedir(ruta, { method: "POST", headers: { "X-Monitor": "1" }, body: new URLSearchParams(datos) });

export const leerEstado = () => pedir("api/estado");
export const ordenarRecolector = (accion) => ordenar(`api/recolector/${accion}`);

export const leerVivo = (filtros) => pedir(`api/vivo?${new URLSearchParams(filtros)}`);
export const leerHistorico = (filtros) => pedir(`api/historico?${new URLSearchParams(filtros)}`);

export const leerObjetivos = () => pedir("api/objetivos");
export const ordenarMarca = (accion, datos) => ordenar(`api/marcas/${accion}`, datos);
export const ordenarObjetivo = (accion, datos) => ordenar(`api/objetivos/${accion}`, datos);

export const leerPlantillas = () => pedir("api/plantillas");
export const pedirInforme = (filtros) => pedir(`api/informes?${new URLSearchParams(filtros)}`);

export const leerEscaneos = () => pedir("api/escaneos");
export const iniciarEscaneo = (carpeta) => ordenar("api/escaneos/iniciar", { carpeta });
export const cancelarEscaneo = () => ordenar("api/escaneos/cancelar");
export const leerArbol = (filtros) => pedir(`api/arbol?${new URLSearchParams(filtros)}`);
export const leerCarpeta = (filtros) => pedir(`api/carpetas?${new URLSearchParams(filtros)}`);
