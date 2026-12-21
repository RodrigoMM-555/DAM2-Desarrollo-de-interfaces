---
titulo: "Ver el uso del equipo"
producto: Monitor del equipo
version: "1.0"
destinatario: usuarios
ultima_revision: 2026-12-18
---

# Ver el uso del equipo

Todo esto se hace en la pantalla **Monitor**.

## Ver el uso del equipo en vivo {#en-vivo}

**Antes de empezar:** que se esté [grabando](primeros-pasos.md#grabar). Sin grabar solo funciona la tabla de procesos.

1. Pulsa la pestaña **Monitor**.
2. Comprueba que en **Datos** está marcado **En vivo**.

**Resultado:** arriba aparecen las cifras del momento (CPU, RAM, GPU, temperatura, red y disco). Debajo, las gráficas de los últimos 5 minutos, que avanzan solas; el uso de cada núcleo, y la tabla de procesos.

![Pantalla Monitor en vivo: a la izquierda, los botones «Ayuda de esta pantalla» y «Recorrido guiado» y el panel «Qué se muestra» con «En vivo» marcado y el botón Pausar; a la derecha, siete cifras (CPU, RAM, GPU, temperatura, bajada, subida y escritura) y las gráficas de CPU y RAM, red y disco de los últimos minutos.](../img/monitor-en-vivo.png)

Para congelar la pantalla un momento, pulsa **Pausar**, y otra vez para seguir. La grabación no se para.

## Consultar un intervalo pasado {#historico}

**Antes de empezar:** que se haya grabado en ese intervalo.

1. En **Datos**, marca **Histórico**.
2. Pulsa uno de los botones rápidos: **1 h**, **6 h**, **24 h** o **Todo**. Si prefieres un rato concreto, elige una marca o escribe las fechas **Desde** y **Hasta**, y pulsa **Ver intervalo**.

**Resultado:** el título dice el intervalo («Del 17/12/2026, 22:30 al 18/12/2026, 22:30») y las gráficas lo enseñan entero. Si el equipo estuvo apagado o no se grabó, la línea se corta en ese hueco.

![Pantalla Monitor en modo histórico con el intervalo de 24 horas: las gráficas de CPU y RAM muestran un pico de CPU por la tarde y el panel izquierdo tiene los botones 1 h, 6 h, 24 h y Todo.](../img/monitor-historico.png)

Si sale *No hay datos en ese intervalo*, prueba con **Todo**: usa todo lo que hay grabado.

## Ver cuánto gasta un programa {#un-programa}

**Antes de empezar:** nada; la tabla de procesos funciona aunque no se grabe.

1. Baja hasta la tabla **Procesos**.
2. Si no ves el programa, escribe parte de su nombre en **Filtrar por nombre** (por ejemplo, `fire` para *firefox*).
3. Pulsa el nombre del programa.

**Resultado:** arriba aparece una gráfica nueva, «CPU de *programa* frente a la del equipo», con dos líneas: el uso de todo el equipo y la parte de ese programa. Para quitarla, pulsa **Quitar esta gráfica**.

![Pantalla Monitor con la gráfica «CPU de firefox frente a la del equipo»: dos líneas, la del equipo (continua) y, por debajo, la de firefox (discontinua), con el enlace «Quitar esta gráfica» bajo el título.](../img/monitor-proceso.png)

El 100 % es **todo el procesador**, no un núcleo. Por eso las cifras son más bajas que en `top`, y todos los programas juntos suman el uso del equipo.

Para que un programa se grabe siempre, aunque gaste poco, [síguelo como objetivo](marcas-y-objetivos.md#seguir-un-programa).
