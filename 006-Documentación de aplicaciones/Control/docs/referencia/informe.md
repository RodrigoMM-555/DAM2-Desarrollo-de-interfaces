---
titulo: "Referencia: Informe"
producto: Monitor del equipo
version: "1.0"
destinatario: usuarios
ultima_revision: 2026-12-18
---

# Informe

A la izquierda se elige qué contiene el informe. A la derecha aparece la vista previa en PDF, con los botones *Refrescar*, *Imprimir* y *Exportar*.

### Plantilla {#plantilla}

**Para qué:** marcar de una vez las secciones de un tipo de informe.

**Valores:**

| Plantilla | Secciones |
|---|---|
| Resumen de sesión | Equipo, resumen, procesos y detalle de todas las métricas |
| Incidente | Equipo, resumen, picos y eventos, procesos y un detalle de cada proceso implicado |
| Seguimiento de un proceso | Equipo y evolución de un proceso |
| Informe para IA | Equipo, resumen, eventos, procesos, objetivos y marcas. Se exporta en Markdown por defecto |
| Métricas por separado | Equipo, CPU, RAM, red, disco, y GPU y temperaturas |
| Almacenamiento y evolución | Equipo, reparto por carpetas y qué ha cambiado en el disco |

**Restricciones:** si se cambian las casillas, la plantilla pasa a **Informe personalizado**. Hay que marcar al menos una sección, además de *Datos del equipo*.

### Secciones {#secciones}

**Para qué:** elegir una a una las partes del informe.

**Restricciones:** solo se ven los filtros que necesitan las secciones marcadas. Por ejemplo, *Proceso* aparece solo con *Seguimiento de un proceso*.

### Intervalo {#intervalo}

**Para qué:** el periodo del informe.

**Valores:** los botones *1 h*, *6 h*, *24 h* y *Todo* cuentan desde la última muestra grabada. **Desde** está incluido y **Hasta** no, así que dos informes seguidos no repiten ni pierden muestras. Debajo se dice entre qué fechas hay datos.

**Restricciones:** *Desde* tiene que ser anterior a *Hasta*, y hay que escribir día y hora.

### Marca {#marca}

**Para qué:** usar el intervalo exacto de una marca.

**Valores:** *Ninguna (usar las fechas)* o una de las marcas guardadas.

**Restricciones:** con una marca elegida, las fechas se ven pero no se pueden cambiar.

**Véase también:** [Marcas](marcas.md#marcas).

### Una línea cada {#una-linea-cada}

**Para qué:** cuánto tiempo resume cada línea de las tablas de detalle.

**Valores:** *10 segundos*, *1 minuto*, *5 minutos*, *15 minutos*, *1 hora* o **Automático**. Automático elige según la duración del intervalo:

| Intervalo de hasta | Una línea cada |
|---|---|
| 10 minutos | 10 segundos |
| 2 horas | 1 minuto |
| 12 horas | 5 minutos |
| 48 horas | 15 minutos |
| más de 48 horas | 1 hora |

**Restricciones:** el informe no puede pasar de 1000 líneas. Si pasa, elige líneas más largas o un intervalo más corto.

### Proceso {#proceso}

**Para qué:** el programa del informe *Seguimiento de un proceso*.

**Valores:** el nombre tal como sale en la tabla de procesos de *Monitor*, por ejemplo `firefox`. La lista sugiere los que ya se han grabado.

**Restricciones:** solo se graban los 15 procesos que más CPU usan, los 15 que más RAM usan y los que sigues como objetivo, y se guardan 7 días.

**Véase también:** [Objetivo de un proceso](marcas.md#que-se-vigila).

### Escaneo y Comparar con {#comparar-con}

**Para qué:** en *Almacenamiento y evolución*, el escaneo del informe y uno más antiguo con el que compararlo.

**Valores:** *El anterior de esa carpeta* o un escaneo anterior de la **misma carpeta**.

**Restricciones:** para ver qué ha cambiado hacen falta dos escaneos de la misma carpeta.

**Véase también:** [Almacenamiento](almacenamiento.md).

### Anonimizar {#anonimizar}

**Para qué:** quitar del informe el nombre del equipo, tu nombre de usuario y tu carpeta personal (que pasa a ser `~`).

**Restricciones:** los nombres de los programas y de las marcas se quedan. Revísalos antes de compartir el informe.

### Refrescar, Imprimir y Exportar {#formato-exportacion}

**Para qué:** **Refrescar** vuelve a generar el informe con los mismos filtros. **Imprimir** abre el diálogo de impresión. **Exportar** descarga el informe en el formato elegido.

**Valores:**

| Formato | Para qué |
|---|---|
| PDF | Leer, imprimir o entregar |
| Excel | Hacer cuentas: los números y las fechas son de verdad, con una hoja por sección |
| CSV | Importar en otro programa: separador `;` y UTF-8 |
| HTML | Una sola página con los gráficos dentro |
| JSON | Usar los datos en otro programa |
| Markdown | Pegar en una nota o en un chat |

**Restricciones:** el fichero se llama con la plantilla, la fecha y la hora (`informe-sesion-2026-12-15_1508.xlsx`). Si el navegador bloquea la ventana de impresión, permite las ventanas emergentes o exporta el PDF.
