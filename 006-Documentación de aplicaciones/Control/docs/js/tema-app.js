// Si la ayuda se abre dentro del panel de la aplicación, usa el mismo tema que la
// aplicación (oscuro o claro). Abierta sola (pestaña, carpeta o GitHub Pages) no
// hace nada: manda la elección del lector o la de su sistema.
(() => {
  if (window.parent === window) return;
  let tema;
  try {
    tema = window.parent.document.documentElement.dataset.tema;  // misma dirección: se puede leer
  } catch {
    return;  // otra dirección: el navegador no deja leerlo
  }
  const esquema = tema === "claro" ? "default" : "slate";
  document.body.setAttribute("data-md-color-scheme", esquema);
  // El interruptor de Material tiene que reflejarlo también: se marca su opción.
  const opcion = document.querySelector(`[data-md-color-scheme="${esquema}"][name="__palette"]`);
  if (opcion) opcion.checked = true;
})();
