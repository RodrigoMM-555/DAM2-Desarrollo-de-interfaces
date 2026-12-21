---
titulo: "Guía de referencia"
producto: Monitor del equipo
version: "1.0"
destinatario: usuarios
ultima_revision: 2026-12-18
---

# Guía de referencia

Una página por pantalla, con una entrada por cada control: **para qué sirve**, **qué valores admite**, sus **restricciones** y dónde seguir leyendo. Las entradas son cortas y se pueden leer por separado. Para aprender a hacer una tarea de principio a fin, el sitio es el manual de usuario.

| Pantalla | Para qué sirve |
|---|---|
| [Cabecera](cabecera.md) | Cambiar de pantalla, idioma y tema, y ver si se está grabando |
| [Monitor](monitor.md) | Ver el uso del equipo en vivo o en un intervalo pasado |
| [Marcas y objetivos](marcas.md) | Poner nombre a un rato de trabajo y vigilar límites |
| [Informe](informe.md) | Generar, imprimir y exportar informes |
| [Almacenamiento](almacenamiento.md) | Medir qué carpetas ocupan más y compararlas en el tiempo |

## Cómo se llega aquí desde la aplicación {#desde-la-aplicacion}

La ayuda está conectada con la aplicación. No hace falta buscar el apartado a mano:

| Desde la aplicación | Qué se abre |
|---|---|
| Tecla ++f1++ | La entrada del campo en el que está el cursor. Si ese campo no tiene entrada propia, la página de la pantalla |
| Botón **? Ayuda de esta pantalla** | La página de la pantalla que se está viendo |
| Botón **?** junto a un campo | Al pasar el ratón o llegar con el tabulador, una frase de ayuda. Al pulsarlo, la entrada de ese campo |
| Texto gris bajo un campo | Siempre visible: el formato o la consecuencia del dato |
| Botón **Recorrido guiado** (pantalla *Monitor*) | Un recorrido de 11 pasos por las cuatro pantallas, dentro de la propia aplicación. Ver [Recorrido guiado](#recorrido) |

La ayuda se abre en un **panel a la derecha**, sin salir de la pantalla. ++escape++ o **Cerrar la ayuda** lo cierran, y el cursor vuelve a donde estaba. **Abrir en una pestaña nueva** deja la ayuda abierta junto a la aplicación.

La frase de ayuda que aparece junto a un **?** se queda mientras el ratón esté encima de ella o del **?**. ++escape++ la oculta sin mover el cursor.

Cuando la aplicación rechaza un dato, el campo se marca en rojo y el motivo aparece debajo de él.

### Recorrido guiado {#recorrido}

**Para qué:** conocer la aplicación sin leer el manual. Señala con un borde discontinuo una parte de la interfaz, la explica en un recuadro y pasa a la siguiente, cambiando de pantalla cuando hace falta.

**Valores:** **Anterior**, **Siguiente** (en el último paso, **Terminar**) y **Pausar**. ++escape++ también pausa.

**Restricciones:** el botón solo está en la pantalla *Monitor*. Al pausar se recuerda el paso, y el botón pasa a *Continuar el recorrido (paso N de 11)*. Al terminar, se olvida. Los pasos y sus textos están en `static/js/recorrido.js` y en los ficheros de idioma.

**Véase también:** [Conocer la aplicación con el recorrido guiado](../manual/ayuda.md#recorrido), [clave `monitor.recorrido`](../datos/navegador.md#claves).
