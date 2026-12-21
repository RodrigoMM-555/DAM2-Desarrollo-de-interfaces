// Explorador de la API con Swagger UI (copiado en assets/vendor, sin descargar nada).
//
// Servido por la aplicación (/ayuda/api/explorador.html), «Try it out» llama a la
// aplicación de verdad: el primer servidor de la especificación, «/», es la propia
// dirección, y la cabecera X-Monitor que exigen las órdenes ya viene puesta.
// Abierto desde el disco o desde GitHub Pages solo se puede leer: no hay aplicación detrás.

const desdeLaAplicacion = location.protocol.startsWith("http") && location.pathname.startsWith("/ayuda/");
const aviso = document.getElementById("aviso");

aviso.textContent = desdeLaAplicacion
  ? "Conectado a esta aplicación: «Try it out» hace peticiones de verdad. Las órdenes (POST) cambian tus datos."
  : "Solo lectura: para probar las peticiones, abre este explorador desde la aplicación (/ayuda/api/explorador.html).";

SwaggerUIBundle({
  url: "openapi.yaml",
  dom_id: "#explorador",
  deepLinking: true,
  defaultModelsExpandDepth: 0,
  supportedSubmitMethods: desdeLaAplicacion ? ["get", "post"] : [],
  // El selector de servidor no tiene nombre accesible: se le da uno.
  onComplete: () => document.getElementById("servers")?.setAttribute("aria-label", "Servidor"),
  onFailure: () => {
    aviso.textContent = "No se puede leer openapi.yaml. Abierto desde el disco, el navegador no lo permite: ábrelo desde la aplicación, en /ayuda/api/explorador.html.";
  },
});
