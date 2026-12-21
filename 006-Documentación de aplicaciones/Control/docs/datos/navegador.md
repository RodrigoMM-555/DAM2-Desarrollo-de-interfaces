---
titulo: "Datos del navegador"
producto: Monitor del equipo
version: "1.0"
destinatario: desarrolladores y administradores
ultima_revision: 2026-12-18
---

# Datos del navegador

Los datos del equipo están en la [base SQLite](index.md). El navegador solo recuerda dos preferencias de la interfaz y por dónde va el recorrido guiado, en `localStorage`. No hay cookies ni `sessionStorage`, y no se guarda ningún dato medido, ni los filtros del último informe.

## Claves de la aplicación {#claves}

| Clave | Valores | Por defecto (si no existe) | La escribe | La lee |
|---|---|---|---|---|
| `monitor.tema` | `"oscuro"` o `"claro"` | `"oscuro"` | El botón de la luna (`static/js/app.js`) | `static/js/temaInicial.js` |
| `monitor.idioma` | `"es"`, `"en"` o `"va"` | El idioma del navegador si es uno de los tres (`ca` → `va`); si no, `"es"` | El selector de idioma (`guardarIdioma` en `static/js/textos.js`) | `idiomaInicial` en `static/js/textos.js` |
| `monitor.recorrido` | El paso del recorrido guiado por el que va, contado desde `"0"` (el primero) hasta `"10"` (el último) | No existe: el recorrido empieza por el principio | `static/js/recorrido.js`, en cada paso. Se borra al pulsar *Terminar* | `pasoGuardado` en `static/js/recorrido.js` |

Los valores son texto plano, no JSON. Se usa el prefijo `monitor.` porque `localStorage` se comparte entre todas las páginas de la misma dirección (`http://127.0.0.1:8765`): así no chocan con las de otra aplicación que se sirviera en el mismo puerto.

**Un valor desconocido no rompe nada:** si la clave tiene otro valor (escrito a mano, por ejemplo), se usa el valor por defecto.

**Por qué el tema se lee en un script aparte.** `temaInicial.js` se carga en el `<head>`, antes que la hoja de estilos y que el resto del código. Así la página ya se pinta con el tema elegido, y no aparece un instante con el oscuro antes de cambiar al claro.

## Clave de la ayuda {#clave-ayuda}

La ayuda (MkDocs Material) se sirve en la misma dirección que la aplicación, así que comparte su `localStorage`. Solo guarda una clave, y solo si el lector cambia el tema **dentro** de la ayuda:

| Clave | Valor (JSON) |
|---|---|
| `/ayuda/.__palette` | `{"index": 0, "color": {"media": "(prefers-color-scheme: light)", "scheme": "default", "primary": "custom", "accent": "custom"}}`. `scheme` es `"default"` (claro) o `"slate"` (oscuro) |

El prefijo `/ayuda/` es la carpeta en la que está la ayuda. Abierta desde el disco o desde GitHub Pages, la clave cambia, porque la dirección es otra. Dentro del panel de la aplicación no cuenta: `docs/js/tema-app.js` pone siempre el tema de la aplicación.

## Cómo borrarlas {#borrar}

Para volver a los valores por defecto, en el navegador, con la aplicación abierta:

1. Abre las herramientas de desarrollo (++f12++).
2. Ve a *Aplicación* (Chrome) o *Almacenamiento* (Firefox) → *Almacenamiento local* → `http://127.0.0.1:8765`.
3. Borra las claves `monitor.tema`, `monitor.idioma` y, si están, `monitor.recorrido` y `/ayuda/.__palette`.

O, en la consola, `localStorage.clear()`. Borrarlas no afecta a la base de datos.
