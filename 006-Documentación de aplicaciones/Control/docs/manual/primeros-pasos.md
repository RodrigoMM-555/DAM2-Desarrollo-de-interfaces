---
titulo: "Primeros pasos"
producto: Monitor del equipo
version: "1.0"
destinatario: usuarios
ultima_revision: 2026-12-18
---

# Primeros pasos

## Abrir la aplicación {#abrir}

**Antes de empezar:** la aplicación tiene que estar instalada. Si no lo está, consulta la [guía de instalación](../admin/instalacion.md).

1. Abre una terminal en la carpeta del proyecto.
2. Activa el entorno virtual: `source .venv/bin/activate`.
3. Arranca la aplicación: `python -m monitor`. Para probarla con datos inventados, usa `python -m monitor --demo`.
4. Abre en el navegador la dirección que aparece en la terminal: <http://127.0.0.1:8765>.

**Resultado:** se abre la pantalla *Monitor*. Arriba está la cabecera, con las pestañas de las cuatro pantallas, el idioma, el tema y el estado de la grabación.

![Cabecera de la aplicación: pestañas Monitor, Marcas y objetivos, Informe y Almacenamiento; a la derecha, la etiqueta «Datos simulados», el selector de idioma, el botón del tema, el estado «Grabando» con su botón de ayuda y el botón «Detener».](../img/cabecera.png)

La terminal tiene que seguir abierta mientras uses la aplicación. Para cerrarla, pulsa ++ctrl+c++ en la terminal.

!!! note "Con `--demo`"
    Aparece la etiqueta **Datos simulados**. Los datos (24 horas, con algún pico y dos escaneos) son inventados y se vuelven a crear cada vez que arrancas. Lo que hagas en este modo no se guarda entre un arranque y otro.

## Empezar a grabar {#grabar}

**Antes de empezar:** la aplicación abierta. En el modo demo ya está grabando.

1. Pulsa **Iniciar**, arriba a la derecha.

**Resultado:** el estado cambia a **Grabando**, con un punto amarillo. Al cabo de unos segundos, las gráficas de *Monitor* empiezan a moverse. Para parar, pulsa **Detener**: lo ya grabado se conserva.

Si el estado dice **Grabando (proceso independiente)**, es que ya está grabando otro programa (`python -m monitor.collector`) y no hace falta hacer nada. Solo puede grabar uno a la vez.

## Cambiar el idioma o el tema {#preferencias}

1. Elige **Español**, **English** o **Valencià** en el selector de idioma. La página se recarga en ese idioma.
2. Pulsa el botón de la luna para pasar del tema oscuro al claro, o al revés.

**Resultado:** la aplicación recuerda las dos cosas la próxima vez que la abras en ese navegador. El tema solo cambia la pantalla: los informes salen siempre con los colores de la marca.
