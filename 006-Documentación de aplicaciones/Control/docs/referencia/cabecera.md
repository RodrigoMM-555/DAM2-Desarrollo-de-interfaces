---
titulo: "Referencia: cabecera"
producto: Monitor del equipo
version: "1.0"
destinatario: usuarios
ultima_revision: 2026-12-18
---

# Cabecera

La barra superior se ve en todas las pantallas.

### Pestañas {#pestanas}

**Para qué:** cambiar de pantalla: *Monitor*, *Marcas y objetivos*, *Informe* y *Almacenamiento*.

**Valores:** la pestaña activa aparece resaltada. Cada pantalla tiene su propia dirección (`#/monitor`, `#/informe`…), así que se puede guardar en favoritos y los botones Atrás y Adelante del navegador funcionan.

**Véase también:** [Monitor](monitor.md), [Informe](informe.md).

### Datos simulados {#datos-simulados}

**Para qué:** avisa de que la aplicación se arrancó con `--demo`. Los datos son inventados y no se escanean carpetas reales.

**Restricciones:** en este modo el botón *Escanear* está desactivado.

### Marca en curso {#marca-en-curso}

**Para qué:** si hay una marca abierta, enseña su nombre junto a un punto que late. Al pulsarla se va a *Marcas y objetivos*, donde se termina.

**Valores:** si el nombre no cabe, se corta con «…». El nombre entero sale al dejar el ratón encima, y el lector de pantalla lo lee completo, con «En curso:» delante.

**Véase también:** [Marcas](marcas.md#marcas).

### Idioma {#idioma}

**Para qué:** cambiar la interfaz a español, inglés o valenciano.

**Valores:** al cambiarlo se recarga la página. La elección se recuerda en el navegador. La primera vez se usa el idioma del navegador.

**Restricciones:** esta ayuda solo está en español. Los informes salen en el idioma elegido.

### Tema {#tema}

**Para qué:** cambiar entre el tema oscuro (el de por defecto) y el claro. El botón de la luna está pulsado mientras el tema es oscuro.

**Restricciones:** solo afecta a la pantalla. El PDF y las exportaciones usan siempre los colores de la marca.

### Grabación {#grabacion}

**Para qué:** dice si se está guardando el uso del equipo y permite empezar o parar.

**Valores:**

| Texto | Significado |
|---|---|
| Grabando | La aplicación guarda una muestra cada 2 segundos y los procesos cada 5 |
| Grabando (proceso independiente) | Graba otro programa, arrancado con `python -m monitor.collector`. Se para desde su terminal, por eso no hay botón |
| Grabación parada | No se guarda nada. Las gráficas no avanzan, pero la tabla de procesos de *Monitor* sí funciona |

El botón de al lado dice **Iniciar** o **Detener**. Para el lector de pantalla, su nombre es completo: «Iniciar grabación» o «Detener grabación».

**Restricciones:** solo puede grabar uno a la vez. Las muestras se guardan 30 días y los procesos, 7.

**Véase también:** [Monitor](monitor.md).
