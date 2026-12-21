---
titulo: "Referencia: Monitor"
producto: Monitor del equipo
version: "1.0"
destinatario: usuarios
ultima_revision: 2026-12-18
---

# Monitor

Enseña el uso del equipo: cifras principales, gráficas, uso de cada núcleo y la tabla de procesos.

### Datos {#datos}

**Para qué:** elegir qué se enseña.

**Valores:**

- **En vivo:** los últimos 5 minutos, que se actualizan cada 2 segundos. **Pausar** congela la pantalla sin dejar de grabar; se vuelve a pulsar para seguir.
- **Histórico:** un intervalo ya grabado. Se elige con los botones rápidos (*1 h*, *6 h*, *24 h*, *Todo*), con una marca o con las fechas *Desde* y *Hasta*, y se pulsa **Ver intervalo**.

**Restricciones:** las gráficas necesitan que se esté grabando o que se haya grabado. Si el equipo estuvo apagado, la línea se corta.

**Véase también:** [Grabación](cabecera.md#grabacion), [Intervalo del informe](informe.md#intervalo).

### Cifras y gráficas {#cifras}

**Para qué:** CPU y RAM medias y máximas, red, disco y, si el equipo los tiene, GPU y temperaturas.

**Restricciones:** la GPU solo se lee en tarjetas NVIDIA y puede tardar hasta 30 segundos en aparecer. Si falta un sensor, su gráfica no se dibuja.

### Uso de cada núcleo {#nucleos}

**Para qué:** el porcentaje de uso de cada hilo del procesador, en el momento.

**Restricciones:** no se guarda: solo se ve en vivo.

### Procesos {#procesos}

**Para qué:** los programas que más gastan, leídos en el momento aunque no se esté grabando.

**Valores:**

- **Filtrar por nombre:** basta con parte del nombre y no distingue mayúsculas («fire» encuentra *firefox*).
- **Títulos de columna:** ordenan la tabla. Una segunda pulsación invierte el orden.
- **Nombre del proceso:** añade una gráfica con la parte de la CPU que usa ese proceso frente a la del equipo. **Quitar esta gráfica** la cierra.

**Restricciones:** se enseñan como mucho 30 filas. El 100 % es todo el procesador, no un núcleo, al revés que en `top`.

**Véase también:** [Objetivo de un proceso](marcas.md#que-se-vigila).
