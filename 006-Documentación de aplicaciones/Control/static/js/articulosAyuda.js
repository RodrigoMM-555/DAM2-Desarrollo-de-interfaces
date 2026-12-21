// Mapa de la ayuda: qué apartado de la ayuda corresponde a cada pantalla y a cada campo.
//
// Es el ÚNICO sitio donde se escriben direcciones de la ayuda. El botón «Ayuda de esta
// pantalla», la tecla F1 y las pistas «?» buscan aquí la clave de su contexto
// (atributo data-ayuda del HTML). Si se mueve un apartado de la ayuda, solo se cambia
// este fichero; el test tests/ayuda.test.mjs comprueba que cada página existe en docs/
// y que tiene el ancla (#…) que se pide aquí.

/** Dónde sirve la aplicación la ayuda generada con MkDocs (carpeta site/). */
export const RAIZ_AYUDA = "/ayuda/";

export const ARTICULOS = {
  // Pantallas: F1 abre esto si el foco no está en un campo con ayuda propia.
  monitor: "referencia/monitor.html",
  marcas: "referencia/marcas.html",
  informe: "referencia/informe.html",
  almacenamiento: "referencia/almacenamiento.html",

  // Campos y controles: pantalla.campo
  "cabecera.grabacion": "referencia/cabecera.html#grabacion",
  "monitor.datos": "referencia/monitor.html#datos",
  "monitor.filtrar": "referencia/monitor.html#procesos",
  "marcas.nombre": "referencia/marcas.html#nombre-marca",
  "objetivos.metrica": "referencia/marcas.html#que-se-vigila",
  "objetivos.limite": "referencia/marcas.html#limite",
  "informe.plantilla": "referencia/informe.html#plantilla",
  "informe.marca": "referencia/informe.html#marca",
  "informe.tramo": "referencia/informe.html#una-linea-cada",
  "informe.proceso": "referencia/informe.html#proceso",
  "informe.comparar": "referencia/informe.html#comparar-con",
  "informe.formato": "referencia/informe.html#formato-exportacion",
  "almacenamiento.carpeta": "referencia/almacenamiento.html#carpeta",
  "almacenamiento.comparar": "referencia/almacenamiento.html#comparar",
};

/** Dirección completa del apartado; sin clave conocida, la portada de la ayuda. */
export const direccionAyuda = (clave) => RAIZ_AYUDA + (ARTICULOS[clave] ?? "index.html");
