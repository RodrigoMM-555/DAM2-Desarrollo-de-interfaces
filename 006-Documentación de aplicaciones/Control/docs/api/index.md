---
titulo: "API"
producto: Monitor del equipo
version: "1.0"
destinatario: desarrolladores
ultima_revision: 2026-12-18
---

# API

La interfaz no lee la base de datos directamente: todo lo pide a una API JSON local, que también se puede usar desde otro programa o un script.

<div class="grid cards" markdown>

- **[Explorador interactivo](explorador.html)**: cada ruta con sus parámetros, sus respuestas y ejemplos. Abierto desde la aplicación (`/ayuda/api/explorador.html`), **Try it out** hace peticiones de verdad.
- **Especificación OpenAPI 3.1**: [openapi.yaml](openapi.yaml). Sirve para generar un cliente o importarla en Postman o Insomnia.

</div>

!!! note "Cómo se mantiene al día"
    La especificación se escribe a mano en `docs/api/openapi.yaml`. Para que no se desfase del código, `tests/test_openapi.py` comprueba tres cosas:

    - que cada ruta de Flask está documentada, y que no se documenta ninguna que no exista;
    - que las respuestas reales, con los datos de la demostración, traen los campos y los tipos que dice;
    - que cada código de error tiene su mensaje en la interfaz.

## Lo básico {#basico}

| | |
|---|---|
| **Dirección** | `http://127.0.0.1:8765` (o el puerto de `--puerto`). Solo responde en el propio equipo |
| **Formato** | Las respuestas, en JSON. Los datos de las órdenes, como formulario (`application/x-www-form-urlencoded`) |
| **Usuarios** | No hay. Quien llega a la dirección puede usarla |
| **Órdenes (POST)** | Necesitan la cabecera `X-Monitor: 1`. Sin ella: `403 {"error": "no_permitido"}` |
| **Fechas en las respuestas** | Segundos desde 1970, en UTC (*epoch*) |
| **Fechas en los parámetros** | Hora local, `AAAA-MM-DDTHH:MM`, en la zona de `NOMBRE_ZONA` |
| **Errores** | `{"error": "<código>"}`, con el código de estado que corresponda (400, 403, 404, 409) |

**Por qué la cabecera `X-Monitor`.** Cualquier página web abierta en el navegador puede enviar un formulario a `127.0.0.1`. Lo que no puede es añadirle una cabecera propia sin permiso del servidor, y este no se lo da. Exigirla garantiza que las órdenes salen de la interfaz o de un programa tuyo. Además, el servidor solo acepta peticiones dirigidas a `127.0.0.1` o `localhost`, lo que impide que una web externa le haga llegar las suyas cambiando lo que apunta su dominio.

## Rutas {#rutas}

| Método | Ruta | Acciones | Para qué |
|---|---|---|---|
| GET | `/api/estado` | | Quién graba y qué hay grabado |
| POST | `/api/recolector/{accion}` | `iniciar`, `detener` | Iniciar o detener la grabación |
| GET | `/api/vivo` | | Últimos minutos, núcleos y procesos al momento |
| GET | `/api/historico` | | Un intervalo ya grabado |
| GET | `/api/objetivos` | | Marcas, objetivos y nombres de procesos |
| POST | `/api/marcas/{accion}` | `abrir`, `cerrar`, `borrar` | Empezar, terminar o borrar una marca |
| POST | `/api/objetivos/{accion}` | `crear`, `borrar` | Crear o borrar un objetivo |
| GET | `/api/plantillas` | | Secciones y plantillas de informe |
| GET | `/api/informes` | | El modelo de un informe (el fichero se genera en el navegador) |
| GET | `/api/escaneos` | | Escaneos guardados y progreso del actual |
| POST | `/api/escaneos/{accion}` | `iniciar`, `cancelar` | Empezar o cancelar un escaneo |
| GET | `/api/arbol` | | Subcarpetas de una carpeta, para elegir qué escanear |
| GET | `/api/carpetas` | | Una carpeta de un escaneo, con sus subcarpetas |

Los parámetros y las respuestas de cada una están en el [explorador](explorador.html).

## Ejemplos {#ejemplos}

Con la aplicación abierta (aquí, con `--demo`):

**Saber si se está grabando:**

```bash
curl -s http://127.0.0.1:8765/api/estado
```

```json
{"disponibles":{"muestras":32644,"primera":1797544882,"ultima":1797631774},"origen":"demo","recolector":"interfaz","zona":"Europe/Madrid"}
```

**Marcar una tarea desde un script.** Por ejemplo, para que un script de compilación quede marcado solo:

```bash
curl -s -X POST -H "X-Monitor: 1" -d "nombre=Compilar el proyecto" http://127.0.0.1:8765/api/marcas/abrir
make                                    # lo que se quiera medir
curl -s -X POST -H "X-Monitor: 1" http://127.0.0.1:8765/api/marcas/cerrar
```

La respuesta de cada orden es la lista actualizada; la marca nueva va la primera: `{"id": 19, "nombre": "Compilar el proyecto", "inicio": 1797631775, "fin": null}`.

**Sin la cabecera, la orden se rechaza:**

```bash
curl -s -X POST -d "nombre=x" http://127.0.0.1:8765/api/marcas/abrir
```

```json
{"error":"no_permitido"}
```

**Un dato que no vale:**

```bash
curl -s "http://127.0.0.1:8765/api/historico?desde=2026-12-18T21:00&hasta=2026-12-18T20:00"
```

```json
{"error":"intervalo_invertido"}
```

## Códigos de error {#errores}

El código es también la clave del mensaje que enseña la interfaz: `error.<código>` en `static/i18n/es.json`. Los mensajes, tal como salen en pantalla, están en [Problemas frecuentes](../admin/problemas.md).

| Código | Estado | Cuándo |
|---|---|---|
| `no_permitido` | 403 | Una orden sin `X-Monitor: 1` |
| `no_encontrado` | 404 | Ruta o acción que no existe |
| `otro_recolector` | 409 | Iniciar la grabación con el grabador independiente en marcha |
| `escaneo_en_demo` | 409 | Escanear en modo demostración |
| `carpeta_no_guardada` | 404 | Pedir una carpeta que no está en el escaneo |
| `fecha_no_valida`, `intervalo_invertido`, `tramo_no_valido`, `demasiadas_lineas` | 400 | El intervalo o el tramo |
| `marca_no_encontrada`, `marca_abierta`, `falta_nombre` | 400 | Marcas |
| `metrica_no_valida`, `limite_no_valido`, `falta_proceso`, `objetivo_repetido`, `demasiados_objetivos` | 400 | Objetivos |
| `seccion_no_valida`, `sin_secciones` | 400 | Las secciones del informe |
| `escaneo_no_encontrado`, `escaneos_distintos` | 400 | Elegir o comparar escaneos |
| `carpeta_no_existe`, `carpeta_del_sistema`, `carpeta_sin_permiso`, `escaneo_en_curso` | 400 | Empezar un escaneo |
| `error_interno` | 500 | Un fallo inesperado; el detalle sale en la terminal |
