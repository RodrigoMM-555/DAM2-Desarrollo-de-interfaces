---
titulo: "Referencia: Marcas y objetivos"
producto: Monitor del equipo
version: "1.0"
destinatario: usuarios
ultima_revision: 2026-12-18
---

# Marcas y objetivos

Una **marca** es un rato con nombre. Un **objetivo** es un límite que se vigila o un proceso que se quiere seguir.

## Marcas {#marcas}

### Nombre de la marca {#nombre-marca}

**Para qué:** dar nombre a lo que vas a hacer, por ejemplo «Compilar el proyecto». **Empezar** abre la marca y **Terminar** la cierra.

**Valores:** texto de hasta 60 caracteres. Los espacios repetidos se juntan en uno.

**Restricciones:** el nombre es obligatorio, y solo puede haber una marca abierta.

**Véase también:** [Marca como filtro del informe](informe.md#marca).

### Tabla de marcas {#tabla-marcas}

**Para qué:** lista de marcas, de la más nueva a la más antigua, con inicio, fin y duración.

**Valores:** **Crear informe** abre un informe de tipo *Incidente* con el intervalo de la marca. **Borrar** pide confirmación y no se puede deshacer.

## Objetivos {#objetivos}

### Qué se vigila {#que-se-vigila}

**Para qué:** elegir la medida del objetivo.

**Valores:**

| Opción | Unidad | Límite máximo |
|---|---|---|
| CPU del equipo | % | menos de 100 |
| RAM | % | menos de 100 |
| GPU | % | menos de 100 |
| Temperatura de la CPU | °C | menos de 110 |
| CPU de un proceso | % | menos de 100 |

Con **CPU de un proceso** aparece el campo *Proceso*: el nombre del programa tal como sale en la tabla de procesos. La lista sugiere los que ya se han grabado.

**Restricciones:** como mucho 20 objetivos, y no se puede repetir uno igual.

### Límite {#limite}

**Para qué:** el valor que, si se supera, anota un **evento** con su inicio, su fin y su máximo.

**Valores:** un número mayor que 0 y menor que el máximo de la tabla anterior. Ejemplo: `85`.

**Restricciones:**

- Solo cuenta desde que se crea el objetivo y mientras se graba.
- Dos superaciones separadas por 15 segundos o menos son el mismo evento.
- En un objetivo de proceso, el límite es **opcional**. Sin él, el proceso se graba siempre, aunque no esté entre los que más gastan, para poder seguirlo.

**Véase también:** [Plantilla Incidente](informe.md#plantilla).

### Tabla de objetivos {#tabla-objetivos}

**Para qué:** cuántas veces se ha superado cada límite y cuándo fue la última.

**Valores:** en los objetivos de proceso, **Crear informe** abre el informe *Seguimiento de un proceso*.
