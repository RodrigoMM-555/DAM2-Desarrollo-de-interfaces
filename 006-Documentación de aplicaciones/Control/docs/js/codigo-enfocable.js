// Un bloque de código más ancho que la página se desplaza en horizontal. Para que se
// pueda desplazar con el teclado (WCAG 2.1.1), tiene que poder recibir el foco.
// Material solo lo comprueba cuando cambia el tamaño del bloque, y al cargar la página
// el ancho del texto aún puede cambiar (estilos y fuentes). Por eso se comprueba también
// cuando la página ha terminado de cargar.
function marcar(codigo) {
  if (codigo.scrollWidth > codigo.clientWidth) codigo.setAttribute("tabindex", "0");
  else codigo.removeAttribute("tabindex");
}
const bloques = () => document.querySelectorAll(".md-typeset pre > code");
const observador = new ResizeObserver((cambios) => cambios.forEach(({ target }) => marcar(target)));
bloques().forEach((codigo) => observador.observe(codigo));
const marcarTodos = () => bloques().forEach(marcar);
addEventListener("load", () => document.fonts.ready.then(() => requestAnimationFrame(marcarTodos)));
