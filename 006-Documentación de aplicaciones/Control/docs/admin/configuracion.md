---
titulo: "Configuración"
producto: Monitor del equipo
version: "1.0"
destinatario: administradores
ultima_revision: 2026-12-18
---

# Configuración

La aplicación funciona sin configurar nada. Lo que se puede cambiar está en tres sitios: las opciones al arrancar, el fichero `monitor/config.py` y las preferencias que guarda el navegador.

!!! note "No hay variables de entorno, `.env` ni contraseñas"
    No se conecta a ningún servicio externo ni tiene cuentas, así que no hay secretos que guardar. Todo lo ajustable está en `config.py`, a la vista y con un comentario.

## Opciones al arrancar {#opciones}

```bash
python -m monitor [--demo] [--puerto NÚMERO]
```

| Opción | Por defecto | Qué hace |
|---|---|---|
| `--demo` | apagada | Usa `data/demo.db` con 24 horas de datos inventados, que se rehacen en cada arranque. Empieza grabando datos simulados y no deja escanear carpetas. Tus datos reales no se tocan |
| `--puerto NÚMERO` | `8765` | El puerto donde atiende. Cámbialo si el 8765 está ocupado. La dirección pasa a ser `http://127.0.0.1:NÚMERO` |
| `--help` | | Muestra las opciones |

Ejemplo: `python -m monitor --demo --puerto 8790`.

En modo real, la aplicación arranca **sin grabar**: se empieza con el botón **Iniciar** de la cabecera o con el [grabador independiente](administracion.md#grabar-sin-interfaz).

## Ajustes de `config.py` {#config}

Se cambian editando `monitor/config.py` con la aplicación cerrada. Al volver a arrancarla se aplican.

### Dónde se guarda {#config-rutas}

| Ajuste | Valor | Qué es |
|---|---|---|
| `CARPETA_DATOS` | `data/` | Carpeta de la base y los bloqueos |
| `BD_REAL` | `data/monitor.db` | La base con tus datos |
| `BD_DEMO` | `data/demo.db` | La base de la demostración |
| `FICHERO_BLOQUEO`, `BLOQUEO_DEMO` | `data/recolector.lock`, `data/demo.lock` | Impiden que graben dos programas a la vez |
| `CARPETA_AYUDA` | `site/` | La ayuda generada que se sirve en `/ayuda/` |

### Red {#config-red}

| Ajuste | Valor | Qué es |
|---|---|---|
| `HOST` | `127.0.0.1` | Solo atiende en el propio equipo. **No lo cambies**: la aplicación no tiene contraseña, y con otra dirección cualquiera de la red podría ver tus datos y dar órdenes |
| `PUERTO` | `8765` | Puerto por defecto. Para un cambio puntual es mejor `--puerto` |

### Grabación y conservación {#config-grabacion}

| Ajuste | Valor | Qué es |
|---|---|---|
| `SEGUNDOS_ENTRE_MUESTRAS` | `2` | Cada cuánto se guarda CPU, RAM, GPU, red, disco y temperaturas |
| `SEGUNDOS_ENTRE_PROCESOS` | `5` | Cada cuánto se guarda la lista de procesos |
| `MAX_PROCESOS` | `15` | Se guardan los 15 que más CPU usan y los 15 que más RAM |
| `DIAS_RETENCION` | `30` | Las muestras y los avisos de los objetivos más antiguos se borran |
| `DIAS_RETENCION_PROCESOS` | `7` | Igual para los procesos, que ocupan mucho más |
| `SEGUNDOS_REPOSO_GPU` | `30` | Pausa entre lecturas cuando la GPU no trabaja, para que pueda dormirse |
| `SEGUNDOS_FIN_EVENTO` | `15` | Si se vuelve a superar un límite antes, sigue siendo el mismo aviso |

El tamaño de la base depende sobre todo de estos valores. Con muestras cada 1 s en lugar de 2, las muestras ocupan el doble; con 60 días en lugar de 30, también. El borrado de lo antiguo se hace una vez por hora mientras se graba.

### Pantallas e informes {#config-pantallas}

| Ajuste | Valor | Qué es |
|---|---|---|
| `MINUTOS_EN_VIVO` | `5` | Minutos que muestran las gráficas en vivo |
| `MAX_OBJETIVOS` | `20` | Objetivos que se pueden tener a la vez |
| `MAX_LARGO_NOMBRE` | `60` | Caracteres de los nombres de marcas y objetivos; lo que pase se corta |
| `NOMBRE_ZONA` | `Europe/Madrid` | Zona horaria de los informes. Usa un nombre de la base IANA, como `America/Mexico_City` |
| `MAX_LINEAS_DETALLE` | `1000` | Líneas como máximo de la tabla de detalle. Si el periodo y el tramo dan más, el informe pide un tramo mayor |

### Almacenamiento {#config-almacenamiento}

| Ajuste | Valor | Qué es |
|---|---|---|
| `PROFUNDIDAD_ESCANEO` | `4` | Niveles de carpetas que se guardan en cada escaneo (mínimo 2) |
| `MAX_GRUPOS_CARPETAS` | `8` | Carpetas con apartado propio en el informe; el resto va a «Otras» |
| `MAX_FILAS_CARPETAS` | `8` | Líneas por apartado; el resto se suma en una línea |
| `MAX_CAMBIOS` | `15` | Carpetas que más han crecido o encogido en la comparación |

## GPU y temperaturas {#gpu}

No se configuran: se detectan solas al arrancar.

- **GPU:** solo NVIDIA, con su controlador instalado (el que trae `nvidia-smi`). Si no hay, las cifras de la GPU aparecen como «–». En portátiles, la aplicación no despierta la GPU si está dormida.
- **Temperatura de la CPU:** solo en Linux, de los sensores `coretemp` (Intel), `k10temp` o `zenpower` (AMD), `cpu_thermal` (Raspberry Pi) o `acpitz`. Si no hay ninguno, aparece «–».

## Preferencias del navegador {#navegador}

El idioma y el tema se eligen en la cabecera y los guarda el navegador, no la base. Cada navegador y cada usuario tiene los suyos. Están descritos en [Datos del navegador](../datos/navegador.md).
