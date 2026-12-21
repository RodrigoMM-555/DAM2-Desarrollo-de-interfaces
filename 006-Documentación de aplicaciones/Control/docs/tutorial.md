---
titulo: "Tutorial: mide una tarea y entrega su informe"
producto: Monitor del equipo
version: "1.0"
destinatario: usuarios
ultima_revision: 2026-12-18
---

# Tutorial: mide una tarea y entrega su informe

En este tutorial vas a medir cuánto exige al equipo una tarea tuya y a sacar un PDF que se pueda enviar a otra persona. Usarás las tres ideas principales de la aplicación: **objetivos**, **marcas** e **informes**.

| | |
|---|---|
| **Tiempo** | 10 minutos, de los que 1 es esperar |
| **Necesitas** | La aplicación instalada ([guía de instalación](admin/instalacion.md)) |
| **Al terminar tendrás** | Un PDF anonimizado con lo que usó el equipo durante la tarea y cuántas veces pasó de un límite |

Se hace con los **datos simulados**, así que no hace falta que tengas nada grabado ni importa lo que hagas: al cerrar, todo se borra.

!!! tip "¿Prefieres que te lo enseñe la aplicación?"
    El **recorrido guiado** de la pantalla *Monitor* señala cada parte de la interfaz, paso a paso. Lo explica [Recorrido guiado](manual/ayuda.md#recorrido).

## 1. Arranca la aplicación con datos simulados {#paso-1}

1. Abre una terminal en la carpeta del proyecto y activa el entorno: `source .venv/bin/activate`.
2. Ejecuta `python -m monitor --demo`.
3. Abre <http://127.0.0.1:8765> en el navegador.

**Resultado:** se ve la pantalla *Monitor*. En la cabecera pone **Datos simulados** y **Grabando**, con un punto amarillo: la demostración ya está grabando.

![Cabecera de la aplicación con la etiqueta «Datos simulados» y el estado «Grabando» con un punto amarillo, junto al botón «Detener».](img/cabecera.png)

Si no pone *Grabando*, pulsa **Iniciar**.

## 2. Pon un límite para vigilar {#paso-2}

Antes de empezar la tarea, le pides a la aplicación que cuente cuántas veces la CPU pasa del 15 %.

1. Pulsa la pestaña **Marcas y objetivos**.
2. En **Nuevo objetivo**, en **Qué se vigila**, elige **CPU del equipo (%)**.
3. En **Límite**, escribe `15`.

    ![Formulario «Nuevo objetivo» con «CPU del equipo (%)» elegida y el límite 15 escrito, encima del botón «Crear objetivo».](img/tutorial-objetivo.png)

4. Pulsa **Crear objetivo**.

**Resultado:** aparece el aviso **Objetivo creado.** y, en la tabla *Objetivos*, una fila **CPU > 15 %** con **Veces superado** a 0.

!!! note "¿Por qué el 15 %?"
    Con los datos simulados, la CPU suele estar entre el 10 y el 25 %, así que en ese minuto pasará del 15 % seguro. Con tu equipo de verdad pondrías algo como un 90 %.

    Ojo: mientras la CPU sigue por encima, cuenta como **una sola vez**. Solo cuenta otra si baja del límite más de 15 segundos y vuelve a subir.

## 3. Empieza la tarea {#paso-3}

Una marca pone nombre al rato que quieres medir.

1. En **Empiezo a…**, escribe `Compilar el proyecto`.

    ![Formulario «Marca» con «Compilar el proyecto» escrito en el campo «Empiezo a…» y el botón «Empezar».](img/tutorial-marca-nombre.png)

2. Pulsa **Empezar**.

**Resultado:** la cabecera muestra **Compilar el proyecto** con un punto que late, y la marca sale la primera de la tabla, con el fin **En curso**. El panel de la izquierda muestra el botón **Terminar**.

![Pantalla Marcas y objetivos con la marca «Compilar el proyecto» en curso: aparece en la cabecera y la primera de la tabla de marcas, y el panel de la izquierda tiene el botón Terminar.](img/tutorial-marca-en-curso.png)

## 4. Haz la tarea y termínala {#paso-4}

1. Espera un minuto. Con tu equipo, aquí harías la tarea de verdad: compilar, exportar un vídeo, jugar una partida…
2. Pulsa **Terminar**.

**Resultado:** el aviso dice **La marca ha terminado.** En la tabla *Marcas*, **Compilar el proyecto** tiene ya su fin y su duración (alrededor de 1 min). En *Objetivos*, **CPU > 15 %** tiene al menos 1 en **Veces superado**, y la hora en **Última vez**.

![Tablas de marcas y de objetivos: la primera marca es «Compilar el proyecto», de 1 minuto, con los enlaces «Crear informe» y «Borrar»; el último objetivo, «CPU > 15 %», ya se ha superado, con la hora en «Última vez».](img/tutorial-marca-terminada.png)

Puedes empezar y terminar tantas marcas como quieras; cada una queda guardada con su nombre.

## 5. Saca el informe de la tarea {#paso-5}

1. En la fila de **Compilar el proyecto**, pulsa **Crear informe**.

**Resultado:** se abre la pantalla *Informe* con la plantilla **Incidente** y el intervalo exacto de la marca, y el informe se genera solo. Arriba salen las cifras principales (CPU media, pico de CPU, RAM…) y, debajo, la vista previa del PDF.

![Pantalla Informe con la plantilla «Incidente»: seis cifras (CPU media, pico de CPU, RAM media, pico de RAM, descargado y escrito en disco) y la vista previa del PDF, cuyo título es «Incidente» con «Compilar el proyecto» y sus horas.](img/tutorial-informe.png)

Recorre la vista previa: el **Resumen** dice la media y el máximo de cada medida, y **Picos y eventos**, cuándo se pasó del 15 %.

## 6. Quita los datos personales {#paso-6}

Vas a enviar el informe a otra persona, así que mejor que no lleve el nombre de tu equipo ni tu usuario.

1. En el panel de la izquierda, baja hasta **Anonimizar** y márcalo.

**Resultado:** el informe se genera de nuevo. En la vista previa, debajo del título, pone **Datos anonimizados: sin nombre del equipo, de usuario ni carpetas personales**, y el equipo se llama simplemente *equipo*.

![Vista previa del informe anonimizado: bajo el título pone «Datos anonimizados: sin nombre del equipo, de usuario ni carpetas personales» y el equipo aparece como «equipo».](img/tutorial-anonimizado.png)

## 7. Guárdalo en PDF {#paso-7}

1. En el selector de formato, encima de la vista previa, deja **PDF**.
2. Pulsa **Exportar**.

    ![Barra de la vista previa con los botones Refrescar e Imprimir, el selector de formato con PDF elegido y el botón Exportar.](img/tutorial-exportar.png)

**Resultado:** el navegador descarga un fichero con un nombre como `informe-incidente-2026-12-18_2257.pdf`, y el aviso de encima de las cifras lo confirma. Ábrelo: es el mismo informe que la vista previa.

## Lo que has hecho {#resumen}

- Has creado un **objetivo**, que cuenta las veces que se pasa de un límite mientras se graba.
- Has puesto una **marca** con nombre al rato de la tarea.
- Has sacado el **informe** de esa marca, lo has **anonimizado** y lo has **exportado** en PDF.

Para cerrar la aplicación, pulsa ++ctrl+c++ en la terminal. Como era la demostración, la marca y el objetivo se borran.

## Y ahora {#siguiente}

- Hazlo con tus datos: arranca con `python -m monitor` (sin `--demo`) y pulsa **Iniciar**.
- Prueba otros formatos: **Excel** para hacer cuentas o **Markdown** para pegarlo en un chat. Ver [Imprimir o exportar el informe](manual/informes.md#exportar).
- Mira qué carpetas ocupan más en tu disco: [Medir el espacio de una carpeta](manual/almacenamiento.md).
- ¿Algo no ha salido como aquí? Consulta los [problemas frecuentes](admin/problemas.md).
