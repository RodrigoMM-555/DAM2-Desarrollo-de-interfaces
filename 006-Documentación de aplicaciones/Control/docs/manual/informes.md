---
titulo: "Informes"
producto: Monitor del equipo
version: "1.0"
destinatario: usuarios
ultima_revision: 2026-12-18
---

# Generar y exportar un informe

Todo esto se hace en la pantalla **Informe**.

## Generar un informe {#generar}

**Antes de empezar:** que haya datos grabados en el intervalo que te interesa.

1. Pulsa la pestaña **Informe**.
2. Elige una **Plantilla**. Por ejemplo, *Resumen de sesión*.
3. Si hace falta, cambia las casillas de **Secciones**.
4. Elige el intervalo: un botón rápido (**1 h**, **6 h**, **24 h**, **Todo**), una **Marca** o las fechas **Desde** y **Hasta**.
5. Pulsa **Generar informe**.

**Resultado:** arriba aparecen las cifras principales y, debajo, la vista previa del PDF, que puedes recorrer página a página.

![Pantalla Informe: a la izquierda, la plantilla «Resumen de sesión» con sus secciones marcadas; a la derecha, seis cifras (CPU media, pico de CPU, RAM media, pico de RAM, descargado y escrito en disco) y la vista previa del PDF de 7 páginas, con tablas y gráficas de CPU, RAM y red.](../img/informe-vista-previa.png)

Si no se grabó nada en ese intervalo, no se genera el informe: un aviso dice entre qué fechas sí hay datos, y **Usar el intervalo con datos** las pone por ti.

Las plantillas que hay, y qué secciones lleva cada una, están en la [guía de referencia](../referencia/informe.md#plantilla).

## Imprimir o exportar el informe {#exportar}

**Antes de empezar:** un informe generado.

![Barra de la vista previa con los botones Refrescar, Imprimir, el selector de formato con PDF elegido y el botón Exportar.](../img/informe-botones.png)

- **Para imprimirlo:** pulsa **Imprimir**. Se abre el diálogo de impresión del navegador.
- **Para guardarlo en un fichero:**
    1. Elige el formato en el selector: **PDF**, **Excel**, **CSV**, **HTML**, **JSON** o **Markdown**.
    2. Pulsa **Exportar**.

**Resultado:** el navegador descarga el fichero, con un nombre como `informe-sesion-2026-12-18_2230.pdf`. El aviso de encima de las cifras dice el nombre.

¿Qué formato elegir? PDF para leer o entregar; Excel o CSV para hacer cuentas; Markdown para pegarlo en un chat; JSON para otro programa.

## Compartir un informe sin datos personales {#anonimizar}

1. Marca **Anonimizar**, encima de *Generar informe*.

**Resultado:** el informe se vuelve a generar sin el nombre del equipo, tu nombre de usuario ni tu carpeta personal. La cabecera del informe dice que está anonimizado.

!!! warning "Revísalo antes de enviarlo"
    Los nombres de los programas y de tus marcas se quedan, porque sin ellos el informe no sirve. Si una marca dice algo privado, cámbiale el nombre o genera el informe sin esa sección.

## Volver a generar con datos nuevos {#refrescar}

Mientras se graba, el informe de «las últimas 6 horas» se queda viejo enseguida.

1. Pulsa **Refrescar**.

**Resultado:** el informe se vuelve a generar con los mismos filtros e incluye lo grabado desde entonces.
