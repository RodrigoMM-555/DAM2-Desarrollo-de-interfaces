/* =========================================================
   rocodrigo | Creador de identidades · arranque
   Se carga el último: conecta el editor y pinta todo por
   primera vez, cuando los demás archivos ya están listos.
   ========================================================= */
"use strict";

// "input" salta con cada tecla o clic: la vista previa cambia al momento.
// Los errores se muestran en "change" para no interrumpir mientras se escribe.
formularioEditor.addEventListener("input", alEscribir);
formularioEditor.addEventListener("change", alCambiar);
formularioEditor.addEventListener("click", alPulsar);
formularioEditor.addEventListener("submit", (evento) => evento.preventDefault());

botonDeshacer.addEventListener("click", () => moverHistorial(-1));
botonRehacer.addEventListener("click", () => moverHistorial(1));
document.addEventListener("keydown", alPulsarTecla);
opcionesModo.forEach((opcion) => opcion.addEventListener("change", () => cambiarModo(opcion.value)));
listaPaginas.addEventListener("change", actualizar);

pintarLista();
pintarFormulario(estado.plantilla, estado.modo);
ajustarDispositivo();
actualizar();
actualizarBotonesHistorial();
