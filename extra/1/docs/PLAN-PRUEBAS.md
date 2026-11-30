# Plan de pruebas · Tumbao

Tres niveles: pruebas automáticas de la lógica, pruebas en navegador
(automatizadas con un "bot" que pulsa las teclas a tiempo) y pruebas manuales
con la cámara real.

## 1. Pruebas automáticas (`pruebas.html`)

Se abren con Live Server. Cada archivo se ejecuta aislado en su `<iframe>` con
el ejecutor propio (`pruebas/ejecutor.js`, API tipo Vitest).

| Archivo | Qué prueba | Pruebas |
|---|---|---|
| `motor/motor.prueba.js` | Partitura (validación, jugabilidad), juez (ventanas, calificaciones, quedarse en el carril, notas de mantener, cruces), puntuación (niveles de combo, premio de racha), partida | 43 |
| `motor/grabador.prueba.js` | Editor: cuantización, notas de mantener, roces, notas injugables, salida válida | 6 |
| `audio/secuenciador.prueba.js` | Patrones, bajo, acordes, frecuencias; las 3 canciones son válidas | 12 |
| `entrada/teclado.prueba.js` | Teclas por mano, varias teclas, repetición, pérdida de foco | 8 |
| `entrada/manos.prueba.js` | Zona de juego, seguidor de manos (etiquetas erróneas, orden cambiado, cruces, pérdidas), filtro One Euro | 21 |
| `entrada/camara.prueba.js` | Centro de la palma, etiqueta → mano, comprobación izquierda/derecha, retraso | 12 |
| `entrada/voz-gestos.prueba.js` | Órdenes de voz (sinónimos, tildes, palabras enteras, permitidas) y gesto de levantar las manos | 17 |
| `componentes/tb-componentes.prueba.js` | **Componentes montados en el DOM**: registro, valores por defecto, atributos ↔ propiedades, dibujo (píxeles, pulgar visible), eventos | 16 |
| `componentes/permanencia.prueba.js` | Pulsar dejando la mano quieta, mano → pantalla | 6 |
| `servicios/records.prueba.js` | Récords: mejora, persistencia, borrado, datos corruptos | 6 |
| `servicios/ajustes.prueba.js` | Ajustes: valores por defecto, validación campo a campo, paleta | 8 |
| `servicios/paletas.prueba.js` | Simulación de daltonismo; contraste y diferencia de color de cada paleta | 14 |
| `servicios/accesibilidad.prueba.js` | **Accesibilidad**: contraste de 13 pares leídos de `estilo.css`; paletas sobre los fondos reales; estructura de las 7 pantallas reales | 32 |
| `nucleo/enrutador.prueba.js` | Rutas y parámetros | 4 |
| **Total** | | **205** |

Resultado (30/11/2026): **205/205 correctas** en Firefox (`pruebas.html`).
Las de componentes y la parte estructural de accesibilidad necesitan navegador;
el resto también se ejecuta en Node.

Las pruebas no necesitan cámara: la lógica de las manos recibe datos
inventados que reproducen los problemas reales de MediaPipe.

## 2. Pruebas en navegador (Firefox, automatizadas)

Firefox sin ventana (`--headless`) con su **cámara de prueba** (imagen
sintética, sin manos) y una página que juega sola pulsando las teclas en el
momento justo.

| Caso | Resultado esperado | Obtenido |
|---|---|---|
| Menú, canciones, ajustes, calibración, editor se pintan | Sin errores en consola | ✅ |
| Partida completa en Fácil con juego perfecto | S, 100 %, récord guardado | ✅ |
| Partida en Normal fallando 1 de cada 3 | Combo se rompe, precisión ≈ 69 % | ✅ |
| Partida completa en Difícil (mantener y cruces) | 108 notas + 6 colas, todas *Perfecto* | ✅ |
| Elegir «Verde y morado» y recargar | Cambia al momento y se conserva | ✅ |
| Combo: ×3 a los 16 aciertos; fallar con un combo de 40 | Aviso, panel y multiplicador correctos; vuelve a ×1 | ✅ |
| Cámara activada: MediaPipe carga desde `lib/` | Análisis a ~30 fps | ✅ |
| Cámara sin manos y sin teclado | Pausa "No veo tus manos" tras el primer fallo, no antes | ✅ |
| Editor: grabar con teclas y parar | Partitura válida, "Probarla" y "Descargar JSON" disponibles | ✅ |
| Modo realidad aumentada | Cámara de fondo, carriles alineados con la zona de juego | ✅ |
| `componentes/demo.html` | Los tres componentes funcionan por separado | ✅ |

## 3. Pruebas manuales (cámara real)

Pendientes de hacer por el jugador; marcar al probar.

| # | Prueba | Cómo | Resultado |
|---|---|---|---|
| M1 | Izquierda/derecha correctas | Calibrar → la I azul sigue a la mano izquierda | ☐ |
| M2 | Comprobación automática | "Comprobar manos" dice ✓ (o corrige) | ☐ |
| M3 | Zona alcanzable sentado | Llegar a los carriles 1 y 4 sin estirarse | ☐ |
| M4 | Reposo | Manos bajadas → ningún carril | ☐ |
| M5 | Cambio de carril fluido | La mano de la línea se desliza; el punto sigue a la mano | ☐ |
| M6 | Retraso | "Medir con metrónomo" da entre 40 y 200 ms | ☐ |
| M7 | Cruces | En Difícil, al cruzar los brazos no se intercambian las manos | ☐ |
| M8 | Notas de mantener | La cola brilla mientras la mano sigue en el carril | ☐ |
| M9 | Pulsar con la mano | En pausa, dejar la mano 1 s sobre "Continuar" | ☐ |
| M10 | Pausa automática | Salir de la imagen durante la canción → pausa | ☐ |
| M11 | Luz | Repetir M1 y M3 con poca luz; anotar fps | ☐ |
| M12 | Otra persona | Repetir M1–M3 con otra persona (manga larga/corta) | ☐ |
| M13 | Órdenes de voz (Chrome/Edge) | Activar en Ajustes; decir «pausa» y «continuar» jugando | ☐ |
| M14 | Gesto | Levantar las dos manos: empieza la partida; jugando, la pausa | ☐ |
| M15 | Realidad aumentada | Las notas caen sobre tus manos; esqueleto virtual sobre cada mano | ☐ |
| M16 | Leer resultados | Activar en Ajustes; al terminar se oye la nota | ☐ |
| M17 | Prueba con usuarios | Protocolo de `USABILIDAD.md` §8 (5 personas, SUS) | ☐ |

## 4. Accesibilidad

| Comprobación | Resultado |
|---|---|
| Contraste de texto (WCAG 1.4.3) | ≥ 4,5:1 en las cinco paletas (ver `docs/EVALUACION.md`) |
| Contraste de controles y foco (1.4.11) | Bordes de botón 4:1 o más; foco 10,4:1 |
| No solo color (1.4.1) | Manos: color + forma (pulgar) + letra I/D; calificaciones: texto |
| Teclado (2.1.1) | Todo el juego se juega y navega con teclado |
| Foco visible (2.4.7) y foco en diálogos | Contorno amarillo; capa de partida modal con el fondo `inert` |
| Movimiento (2.3.3) | `prefers-reduced-motion` y opción en Ajustes |
| Tamaño de objetivos (2.5.8) | Botones de 40–48 px de alto |
| Pausa (2.2.2) | <kbd>Esc</kbd>, botón y pausa automática al perder el foco |
| Estructura de las 7 pantallas (h1, títulos, nombres, etiquetas, tabindex) | ✅ automático (`servicios/accesibilidad.prueba.js`) |
| Mensajes claros | Revisados (`USABILIDAD.md` §6) |
| Lighthouse / axe | ☐ Pendiente de pasar en Chrome |
