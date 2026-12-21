---
titulo: "Diccionario de datos"
producto: Monitor del equipo
version: "1.0"
destinatario: desarrolladores y administradores
ultima_revision: 2026-12-18
---

# Diccionario de datos

Una tabla por cada tabla de la base. Los tipos son los de SQLite: `INTEGER` (entero de hasta 8 bytes), `REAL` (decimal), `TEXT` (UTF-8). Las fechas son siempre **epoch UTC en segundos** y los tamaños, **bytes**. La fuente de verdad es `monitor/db/esquema.sql`. Un test (`tests/test_documentacion.py`) comprueba que este diccionario recoge todas sus tablas y columnas.

Las relaciones, los índices y el ciclo de vida están en el [modelo de datos](index.md).

## samples_system {#samples_system}

Una muestra del equipo cada 2 segundos. Valores en un instante: no se suman. De ellos se calculan la media, el máximo y el mínimo.

| Campo | Tipo | Restricción | Descripción |
|---|---|---|---|
| `ts` | INTEGER | PK, no nulo | Momento de la muestra. Sirve también de índice por fecha |
| `cpu_pct` | REAL | no nulo | Uso de CPU de todo el equipo, 0–100 |
| `ram_usada_bytes` | INTEGER | no nulo | Memoria en uso |
| `ram_total_bytes` | INTEGER | no nulo | Memoria instalada. Con ella se calcula el % de RAM |
| `swap_usada_bytes` | INTEGER | no nulo | Memoria de intercambio en uso |
| `swap_total_bytes` | INTEGER | no nulo | Memoria de intercambio total; 0 si no hay |
| `disco_usado_bytes` | INTEGER | no nulo | Espacio ocupado en la partición del sistema (`/`, o `C:\` en Windows) |
| `disco_total_bytes` | INTEGER | no nulo | Tamaño de esa partición |

## samples_net_disk {#samples_net_disk}

Lo que se ha movido por la red y el disco desde la muestra anterior. Estos valores sí se suman.

| Campo | Tipo | Restricción | Descripción |
|---|---|---|---|
| `ts` | INTEGER | PK, FK → `samples_system.ts`, `ON DELETE CASCADE` | La misma muestra |
| `segundos` | REAL | no nulo | Tiempo real desde la muestra anterior. La velocidad es bytes ÷ segundos |
| `bajada_bytes` | INTEGER | no nulo | Recibido por las interfaces de red físicas |
| `subida_bytes` | INTEGER | no nulo | Enviado por las interfaces de red físicas |
| `lectura_bytes` | INTEGER | no nulo | Leído de los discos físicos |
| `escritura_bytes` | INTEGER | no nulo | Escrito en los discos físicos |

Solo se cuentan los dispositivos físicos: una VPN o una partición sumarían dos veces lo mismo. Si un contador del sistema baja (por ejemplo, porque se ha desconectado una tarjeta de red), se guarda 0 en lugar de un valor negativo.

## samples_sensors {#samples_sensors}

GPU y temperaturas de cada muestra. `NULL` significa que no hay sensor o que no se pudo leer.

| Campo | Tipo | Restricción | Descripción |
|---|---|---|---|
| `ts` | INTEGER | PK, FK → `samples_system.ts`, `ON DELETE CASCADE` | La misma muestra |
| `gpu_pct` | REAL | nulo si no hay dato | Uso de la GPU NVIDIA, 0–100. Con la GPU dormida se guarda 0 sin despertarla, y `temp_gpu` queda nula |
| `gpu_ram_pct` | REAL | nulo si no hay dato | Memoria de la GPU en uso, 0–100 |
| `temp_gpu` | REAL | nulo si no hay dato | Temperatura de la GPU, °C |
| `temp_cpu` | REAL | nulo si no hay dato | Temperatura de la CPU, °C |

## samples_process {#samples_process}

Los procesos con más uso en cada toma (cada 5 segundos), sumados por nombre: un navegador son decenas de procesos con el mismo nombre. Tabla `WITHOUT ROWID`.

| Campo | Tipo | Restricción | Descripción |
|---|---|---|---|
| `ts` | INTEGER | PK (con `nombre`), no nulo | Momento de la toma. No es FK: no coincide con las muestras de 2 s |
| `nombre` | TEXT | PK (con `ts`), no nulo | Nombre del programa, como en la tabla de *Monitor* |
| `instancias` | INTEGER | no nulo | Cuántos procesos tenían ese nombre |
| `cpu_pct` | REAL | no nulo | Su parte de la CPU del equipo, 0–100. Todos los procesos juntos suman el `cpu_pct` del equipo |
| `ram_bytes` | INTEGER | no nulo | Memoria propia, sin la compartida con otros procesos |

Índice: `samples_process_nombre (nombre, ts)`. Se guardan los 15 que más CPU usan, los 15 que más RAM usan y los que se siguen como objetivo. Los demás no se guardan: en los informes aparecen como «Resto del sistema».

## equipo {#equipo}

Una sola fila con los datos del equipo, para la cabecera de los informes.

| Campo | Tipo | Restricción | Descripción |
|---|---|---|---|
| `id` | INTEGER | PK, `CHECK (id = 1)` | Siempre 1 |
| `nombre` | TEXT | no nulo | Nombre del equipo en la red. **Dato personal**: el anonimizado lo cambia por «equipo» |
| `sistema` | TEXT | no nulo | Sistema operativo y versión |
| `procesador` | TEXT | no nulo | Modelo del procesador |
| `nucleos` | INTEGER | no nulo | Hilos del procesador |
| `ram_bytes` | INTEGER | no nulo | Memoria instalada |

## storage_scans {#storage_scans}

Un escaneo de carpetas terminado. Los cancelados o fallidos no se guardan.

| Campo | Tipo | Restricción | Descripción |
|---|---|---|---|
| `id` | INTEGER | PK | Número del escaneo |
| `raiz` | TEXT | no nulo | Carpeta escaneada, ruta completa y sin enlaces. **Dato personal** si es la carpeta del usuario |
| `inicio` | INTEGER | no nulo | Cuándo empezó |
| `fin` | INTEGER | no nulo | Cuándo terminó |
| `bytes` | INTEGER | no nulo | Espacio en disco de toda la carpeta (como `du`) |
| `archivos` | INTEGER | no nulo | Archivos contados. Uno con varios nombres cuenta una vez |
| `sin_permiso` | INTEGER | no nulo | Carpetas que no se pudieron leer y se saltaron |

## storage_nodes {#storage_nodes}

Las carpetas de cada escaneo, hasta 4 niveles (`PROFUNDIDAD_ESCANEO`). Lo que está más abajo se suma en el último nivel. Siempre se cumple: `bytes = bytes_propios + suma de los bytes de sus hijas`.

| Campo | Tipo | Restricción | Descripción |
|---|---|---|---|
| `escaneo_id` | INTEGER | PK (con `ruta`), FK → `storage_scans.id`, `ON DELETE CASCADE` | Escaneo al que pertenece |
| `ruta` | TEXT | PK (con `escaneo_id`), no nulo | Ruta relativa a la raíz, con `/`. `''` es la propia raíz |
| `padre` | TEXT | nulo solo en la raíz | `ruta` de la carpeta que la contiene. Relación con la misma tabla, sin FK |
| `bytes` | INTEGER | no nulo | Tamaño con todo lo que hay dentro |
| `archivos` | INTEGER | no nulo | Archivos con todo lo que hay dentro |
| `bytes_propios` | INTEGER | no nulo | Solo los archivos sueltos de esta carpeta |
| `archivos_propios` | INTEGER | no nulo | Solo los archivos sueltos de esta carpeta |

Índice: `storage_nodes_padre (escaneo_id, padre)`.

## marks {#marks}

Una marca: un rato con nombre para filtrar después por él.

| Campo | Tipo | Restricción | Descripción |
|---|---|---|---|
| `id` | INTEGER | PK, `AUTOINCREMENT` | Número de la marca. No se reutiliza |
| `nombre` | TEXT | no nulo | Lo que se estaba haciendo («Compilar el proyecto»). Texto libre de hasta 60 caracteres |
| `inicio` | INTEGER | no nulo | Cuándo se abrió |
| `fin` | INTEGER | nulo mientras está abierta | Cuándo se cerró. Al cerrar, dura al menos 1 segundo |

Índice único parcial `marks_una_abierta`: solo puede haber una fila con `fin` a `NULL`.

## goals {#goals}

Un objetivo: un límite que se vigila o un proceso que se sigue.

| Campo | Tipo | Restricción | Descripción |
|---|---|---|---|
| `id` | INTEGER | PK, `AUTOINCREMENT` | Número del objetivo. No se reutiliza |
| `metrica` | TEXT | no nulo, `CHECK` en (`cpu`, `ram`, `gpu`, `temp_cpu`, `proceso`) | Qué se vigila |
| `proceso` | TEXT | `CHECK`: no nulo si y solo si `metrica = 'proceso'` | Nombre del programa, como en `samples_process.nombre` |
| `limite` | REAL | `CHECK`: solo puede ser nulo si `metrica = 'proceso'` | Valor que, si se supera, anota un evento: % o °C. Nulo: el proceso se sigue sin límite |
| `creado` | INTEGER | no nulo | Cuándo se creó. Los eventos solo cuentan desde aquí |

## goal_events {#goal_events}

Cada vez que se supera un límite. Intervalo semiabierto `[inicio, fin)`.

| Campo | Tipo | Restricción | Descripción |
|---|---|---|---|
| `id` | INTEGER | PK, `AUTOINCREMENT` | Número del evento |
| `objetivo_id` | INTEGER | no nulo, FK → `goals.id`, `ON DELETE CASCADE` | Objetivo superado |
| `inicio` | INTEGER | no nulo | Primera muestra por encima del límite |
| `fin` | INTEGER | no nulo | Fin de la última muestra por encima. Si se vuelve a superar en 15 s o menos, se alarga |
| `maximo` | REAL | no nulo | Valor más alto durante el evento |

Índice: `goal_events_inicio (inicio)`.

## Valores calculados que no se guardan {#calculados}

Para no guardar dos veces lo mismo, estos valores se calculan al consultar:

| Valor | Cálculo |
|---|---|
| % de RAM | `ram_usada_bytes / ram_total_bytes × 100` |
| Velocidad de red o disco | `bytes / segundos`. En un tramo: suma de bytes ÷ suma de segundos |
| Media de un tramo | Suma de los valores ÷ número de muestras, no la media de las medias |
| Media de un proceso | Su suma ÷ **todas** las tomas del intervalo. Si no estaba entre los que más gastan, cuenta como 0 |
| Duración de una marca o de un evento | `fin - inicio` |
