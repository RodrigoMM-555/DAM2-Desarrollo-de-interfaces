// Se carga antes que la hoja de estilos se aplique: así la página no parpadea en el tema
// equivocado mientras arranca app.js. Por defecto, el oscuro.
document.documentElement.dataset.tema = localStorage.getItem("monitor.tema") === "claro" ? "claro" : "oscuro";
