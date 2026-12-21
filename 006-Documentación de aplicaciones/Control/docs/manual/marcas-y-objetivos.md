---
titulo: "Marcas y objetivos"
producto: Monitor del equipo
version: "1.0"
destinatario: usuarios
ultima_revision: 2026-12-18
---

# Marcas y objetivos

Todo esto se hace en la pantalla **Marcas y objetivos**.

## Marcar un rato de trabajo {#marcar-un-rato}

Una marca pone nombre a un rato, por ejemplo «Compilar el proyecto». Después puedes ver solo ese rato en *Monitor* y sacar su informe.

**Antes de empezar:** que se esté grabando, o la marca no tendrá datos.

1. Pulsa la pestaña **Marcas y objetivos**.
2. Escribe lo que vas a hacer en **Empiezo a…**.
3. Pulsa **Empezar**.
4. Haz lo que querías medir.
5. Pulsa **Terminar**.

**Resultado:** al empezar, la cabecera muestra el nombre de la marca con un punto que late y la marca aparece la primera de la tabla, con el fin «En curso». Al terminar, la tabla muestra su duración.

![Pantalla Marcas y objetivos con la marca «Preparar la presentación» en curso: aparece en la cabecera y la primera de la tabla de marcas, y el panel izquierdo tiene el botón Terminar.](../img/marcas-en-curso.png)

Solo puede haber una marca en curso. Para sacar el informe de una marca, pulsa **Crear informe** en su fila: se abre un informe de tipo *Incidente* con el intervalo exacto de la marca.

## Vigilar un límite {#vigilar-un-limite}

Un objetivo avisa de cuántas veces, y cuándo, se ha pasado de un límite, por ejemplo «RAM por encima del 85 %».

**Antes de empezar:** que se esté grabando. El objetivo solo cuenta desde que lo creas.

1. En **Qué se vigila**, elige la medida: CPU, RAM, GPU o temperatura de la CPU.
2. En **Límite**, escribe el valor. Por ejemplo, `85`.
3. Pulsa **Crear objetivo**.

![Formulario «Nuevo objetivo» con «Temperatura de la CPU (°C)» elegida y el límite 75 escrito, encima del botón Crear objetivo.](../img/objetivo-nuevo.png)

**Resultado:** el objetivo aparece en la tabla **Objetivos**. Cada vez que se supera el límite, sube la columna **Veces superado** y **Última vez** dice cuándo. Para ver los detalles (cuánto duró cada vez y hasta dónde llegó), genera un informe *Incidente*.

Si el valor no es válido, el campo se marca en rojo y el motivo aparece debajo. Por ejemplo: el límite tiene que ser menor que 100, o que 110 en la temperatura.

![El campo Límite marcado en rojo con 500 escrito y, debajo, el mensaje «El límite tiene que ser un número mayor que 0 y menor que 100 (110 para la temperatura)».](../img/campo-con-error.png)

## Seguir un programa {#seguir-un-programa}

La aplicación solo graba los programas que más gastan. Si quieres el historial de uno aunque gaste poco, síguelo.

1. En **Qué se vigila**, elige **CPU de un proceso (%)**.
2. En **Proceso**, escribe su nombre tal como sale en la tabla de procesos de *Monitor*, por ejemplo `firefox`.
3. Deja **Límite** vacío, o escribe uno si además quieres saber cuándo se pasa.
4. Pulsa **Crear objetivo**.

**Resultado:** aparece «Seguir a *programa*» en la tabla. A partir de ahora se graba siempre, y **Crear informe** saca su informe *Seguimiento de un proceso*.
