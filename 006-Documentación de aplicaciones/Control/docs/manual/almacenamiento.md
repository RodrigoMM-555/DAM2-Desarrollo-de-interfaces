---
titulo: "Almacenamiento"
producto: Monitor del equipo
version: "1.0"
destinatario: usuarios
ultima_revision: 2026-12-18
---

# Medir el espacio de una carpeta

Todo esto se hace en la pantalla **Almacenamiento**.

## Escanear una carpeta {#escanear}

**Antes de empezar:** la aplicación arrancada sin `--demo`. En el modo demostración no se escanea nada: se usan dos escaneos inventados.

1. Pulsa la pestaña **Almacenamiento**.
2. Elige la carpeta en el árbol **O elígela aquí**, o escribe su ruta completa en **Carpeta** (por ejemplo, `/home/usuario`).
3. Pulsa **Escanear**.
4. Espera a que termine. Si tarda demasiado, pulsa **Cancelar escaneo**.

**Resultado:** el aviso dice «Escaneo terminado y guardado» y a la derecha aparece la carpeta con su tamaño total, un gráfico de en qué se reparte el espacio, las subcarpetas más grandes y una tabla con cada subcarpeta.

![Pantalla Almacenamiento: a la izquierda, el campo Carpeta con /home/demo y el árbol de carpetas; a la derecha, /home/demo con 186,2 GB en 62.099 archivos, un gráfico circular del reparto (Máquinas virtuales 32,6 %, Vídeos 23 %…) y la tabla de subcarpetas.](../img/almacenamiento.png)

El escaneo no abre ni cambia ningún archivo: solo mide cuánto ocupan. Una carpeta de usuario con muchos archivos puede tardar unos minutos.

## Explorar el resultado {#explorar}

1. Pulsa el nombre de una subcarpeta de la tabla para entrar en ella.
2. Para volver, pulsa una carpeta de la ruta que hay encima del título.

**Resultado:** cada carpeta enseña su propio reparto. Se guardan 4 niveles: más abajo, todo se suma en el último.

## Ver qué ha cambiado desde el último escaneo {#comparar}

**Antes de empezar:** dos escaneos de la **misma carpeta**, hechos en días distintos.

1. En **Escaneo**, elige el más reciente.
2. En **Comparar con**, elige el anterior. Por defecto ya está elegido.

**Resultado:** la tabla añade la columna **Diferencia**: en color y con `+`, lo que ha crecido; con `-`, lo que ha encogido. Para sacarlo en PDF, pulsa **Crear informe**.
