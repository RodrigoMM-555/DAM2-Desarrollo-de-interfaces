---
titulo: "Preguntas frecuentes"
producto: Monitor del equipo
version: "1.0"
destinatario: usuarios
ultima_revision: 2026-12-18
---

# Preguntas frecuentes

Pulsa una pregunta para ver la respuesta. Si buscas un mensaje de error concreto, mira [Problemas frecuentes](admin/problemas.md).

## Sobre mis datos {#datos}

??? question "¿Mis datos salen de mi equipo?"
    No. La aplicación solo responde en tu propio ordenador (`127.0.0.1`), no se conecta a internet y no envía nada a ningún sitio. Los datos están en el fichero `data/monitor.db` de la carpeta del proyecto. Un informe solo sale de tu equipo si tú lo exportas y lo envías.

??? question "¿Qué guarda exactamente?"
    Cada 2 segundos, el uso de CPU, RAM, GPU, red, disco y la temperatura. Cada 5 segundos, los 15 programas que más CPU usan y los 15 que más RAM, con su nombre. Además, tus marcas, tus objetivos y los escaneos de carpetas (con los nombres de las carpetas). No guarda el contenido de ningún fichero ni lo que escribes. El detalle, campo a campo, está en el [diccionario de datos](datos/diccionario.md).

??? question "¿Puedo enviar un informe sin que se vea quién soy?"
    Sí: marca **Anonimizar** antes de exportarlo. Quita el nombre del equipo, tu nombre de usuario y tus carpetas personales. Los nombres de los programas y de tus marcas se quedan, así que revísalo antes. Ver [Compartir un informe sin datos personales](manual/informes.md#anonimizar).

??? question "¿Cuánto tiempo se guardan los datos?"
    Las medidas, 30 días; la lista de programas, 7 días. Lo más antiguo se borra solo. Las marcas, los objetivos y los escaneos se quedan hasta que los borres.

??? question "¿Cuánto ocupa en el disco?"
    Grabando todo el día, la base crece unos 25 MB diarios y se queda en unos 300 MB, porque lo antiguo se va borrando. Ver [Ciclo de vida de los datos](datos/index.md#ciclo-de-vida).

??? question "¿Cómo borro todo?"
    Cierra la aplicación y borra el fichero `data/monitor.db` (y, si están, `monitor.db-wal` y `monitor.db-shm`). La próxima vez empezará vacía. Ver [Empezar de cero](admin/administracion.md#empezar-de-cero).

## Sobre la grabación {#grabacion}

??? question "¿Por qué no veo nada de ayer?"
    Porque la aplicación solo sabe lo que ha grabado, y graba mientras está abierta con **Grabando** en la cabecera. Si quieres que grabe siempre, aunque no la tengas abierta, se puede dejar un [grabador independiente](admin/administracion.md#grabar-sin-interfaz).

??? question "¿Sigue grabando si cierro el navegador?"
    Sí, mientras la terminal donde la arrancaste siga abierta. Lo que para la grabación es cerrar la aplicación (++ctrl+c++ en la terminal) o pulsar **Detener** en la cabecera.

??? question "¿La propia aplicación hace que el equipo vaya más lento?"
    Apenas: lee unos pocos datos del sistema cada 2 segundos y los guarda. En los portátiles, además, no despierta la tarjeta gráfica si está dormida, para no gastar batería.

??? question "¿Por qué la GPU o la temperatura salen con «–»?"
    Porque tu equipo no da ese dato: la GPU solo se lee en tarjetas NVIDIA con su controlador, y la temperatura solo en Linux. El resto funciona igual. Ver [GPU y temperaturas](admin/configuracion.md#gpu).

??? question "¿Qué significa «Datos simulados»?"
    Que la aplicación se arrancó con `--demo`: lo que ves son 24 horas inventadas para probarla, no tu equipo. Esos datos se rehacen en cada arranque y no se mezclan con los tuyos.

## Sobre los informes {#informes}

??? question "¿Qué formato elijo?"
    **PDF** para leerlo o entregarlo; **Excel** o **CSV** para hacer cuentas; **HTML** para abrirlo en el navegador; **Markdown** para pegarlo en un chat o en un documento; **JSON** para otro programa.

??? question "¿Qué diferencia hay entre las plantillas?"
    Cada una marca unas secciones: *Resumen de sesión* da una visión general; *Incidente*, qué pasó en un pico; *Seguimiento de un proceso*, lo que gastó un programa; *Almacenamiento y evolución*, cómo ha cambiado el disco; *Informe para IA*, lo justo para pegarlo en un chat. Después puedes cambiar las casillas. Ver [Plantilla](referencia/informe.md#plantilla).

??? question "¿Por qué el informe dice que no hay datos?"
    No se grabó nada en esas fechas. El aviso dice entre qué fechas sí hay datos, y **Usar el intervalo con datos** las pone por ti.

??? question "¿Se puede sacar el informe de un rato concreto?"
    Sí: es para lo que sirven las **marcas**. Pon una al empezar lo que quieras medir, termínala y pulsa **Crear informe** en su fila. Lo explica paso a paso el [tutorial](tutorial.md).

## Sobre la aplicación {#aplicacion}

??? question "¿Funciona en Windows o en Mac?"
    Sí, con Python 3.10 o posterior, pero sin temperaturas. En Windows tampoco impide que graben dos programas a la vez. Está probada en Linux. Ver [Requisitos](admin/instalacion.md#requisitos).

??? question "¿Necesita internet?"
    Solo para instalarla. Después funciona sin conexión: todas sus librerías, y esta ayuda, vienen dentro de la carpeta.

??? question "¿Puedo verla desde el móvil u otro ordenador?"
    No, a propósito: no tiene contraseña, así que solo responde en el propio equipo. Ver [Red](admin/configuracion.md#config-red).

??? question "¿Cómo cambio el idioma o el tema?"
    Con el selector de idioma y el botón de la luna de la cabecera. Se recuerdan para la próxima vez. Ver [Cambiar el idioma o el tema](manual/primeros-pasos.md#preferencias).

??? question "¿Por dónde empiezo?"
    Por el **recorrido guiado** (botón en la pantalla *Monitor*, 2 minutos) o por el [tutorial](tutorial.md), que en 10 minutos te lleva de cero a un informe en PDF.
