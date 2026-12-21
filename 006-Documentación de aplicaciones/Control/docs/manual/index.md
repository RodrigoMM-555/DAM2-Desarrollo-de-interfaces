---
titulo: "Manual de usuario"
producto: Monitor del equipo
version: "1.0"
destinatario: usuarios
ultima_revision: 2026-12-18
---

# Manual de usuario

Este manual explica cómo hacer las tareas principales con el **Monitor del equipo**, paso a paso. Cada tarea dice qué necesitas antes de empezar, qué hacer y qué deberías ver al terminar.

Si buscas qué hace un botón o un campo concreto, la [guía de referencia](../referencia/index.md) lo dice de forma más breve. Para instalar la aplicación, el sitio es la [guía de instalación](../admin/instalacion.md).

## Qué puedes hacer

| Quiero… | Tarea |
|---|---|
| Abrir la aplicación y empezar a guardar datos | [Primeros pasos](primeros-pasos.md) |
| Ver cuánto se está usando el equipo ahora | [Ver el uso del equipo en vivo](uso-del-equipo.md#en-vivo) |
| Ver qué pasó en un rato concreto | [Consultar un intervalo pasado](uso-del-equipo.md#historico) |
| Saber cuánto gasta un programa | [Ver cuánto gasta un programa](uso-del-equipo.md#un-programa) |
| Guardar con nombre lo que estoy haciendo | [Marcar un rato de trabajo](marcas-y-objetivos.md#marcar-un-rato) |
| Saber cuántas veces se pasa de un límite | [Vigilar un límite](marcas-y-objetivos.md#vigilar-un-limite) |
| Sacar un PDF o un Excel de lo grabado | [Generar y exportar un informe](informes.md) |
| Ver qué carpetas ocupan más | [Medir el espacio de una carpeta](almacenamiento.md) |
| Pedir ayuda sobre lo que estoy viendo | [Usar la ayuda](ayuda.md) |

## Antes de nada: dos ideas {#ideas}

**La aplicación solo sabe lo que ha grabado.** Las gráficas y los informes salen de las muestras que se guardan cada 2 segundos *mientras se graba*. Si no se graba, no hay datos de ese rato. La única excepción es la tabla de procesos, que se lee al momento.

**Todo se queda en tu equipo.** La aplicación se abre en el navegador, pero no está en internet: solo responde en tu propio ordenador (`127.0.0.1`) y no envía nada fuera.
