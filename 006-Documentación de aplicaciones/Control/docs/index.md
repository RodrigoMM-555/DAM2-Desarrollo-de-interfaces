---
titulo: "Inicio"
producto: Monitor del equipo
version: "1.0"
destinatario: todos
ultima_revision: 2026-12-18
---

# Ayuda del Monitor del equipo

El **Monitor del equipo** es una aplicación web local que registra el uso del ordenador (CPU, RAM, GPU, temperaturas, disco, red y procesos), mide qué carpetas ocupan más espacio y genera informes en PDF, Excel, CSV, HTML, JSON y Markdown.

Esta ayuda se abre desde la propia aplicación: el botón **?** de cada pantalla o la tecla ++f1++ llevan directamente al apartado de la pantalla en la que estás. El buscador de arriba encuentra cualquier palabra, también los mensajes de error tal como salen.

## Si es la primera vez

- **[Tutorial](tutorial.md)**: en 10 minutos, de cero a un informe en PDF de una tarea tuya.
- **[Guía rápida](guia-rapida.md)**: lo esencial en una página.
- **Recorrido guiado**: en la propia aplicación, botón *Recorrido guiado* de la pantalla *Monitor*. Señala cada parte de la interfaz en 2 minutos.

## Qué documento necesitas

| Si eres… | y quieres… | lee |
|---|---|---|
| Usuario | Aprender a hacer una tarea, paso a paso y con capturas | [Manual de usuario](manual/index.md) |
| Usuario | Saber qué hace un botón, un campo o una opción | [Guía de referencia](referencia/index.md) |
| Usuario | Una respuesta rápida a una duda | [Preguntas frecuentes](faq.md) |
| Usuario | Saber cómo se abre esta ayuda desde la aplicación | [Ayuda en la aplicación](referencia/index.md#desde-la-aplicacion) |
| Administrador | Instalar, configurar, hacer copias de seguridad o resolver un problema | [Instalación y administración](admin/index.md) y [problemas frecuentes](admin/problemas.md) |
| Desarrollador o administrador | Saber cómo se guardan los datos: tablas, campos, relaciones y cuánto duran | [Modelo de datos](datos/index.md) y [diccionario](datos/diccionario.md) |
| Desarrollador | Usar los datos desde otro programa | [API](api/index.md) |
| Desarrollador | Saber qué hace una función de Python | [Referencia del código](codigo/index.md) |
| Todos | Saber si se puede usar con teclado, lector de pantalla o zoom | [Accesibilidad](accesibilidad.md) |

## Otros formatos {#formatos}

Todo sale de los mismos ficheros Markdown, así que dicen lo mismo:

- <a href="pdf/ayuda-monitor.pdf">**La ayuda completa en PDF**</a>, para imprimirla o leerla sin conexión, con portada, índice y marcadores. Se genera con `node herramientas/pdf.mjs`; si el enlace no funciona, es que todavía no se ha generado.
- <a href="print_page.html">**Todas las páginas en una**</a>, para imprimir desde el navegador.
- [**La especificación de la API**](api/openapi.yaml), en OpenAPI 3.1.
