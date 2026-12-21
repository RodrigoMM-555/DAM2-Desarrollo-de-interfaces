---
titulo: "Accesibilidad"
producto: Monitor del equipo
version: "1.0"
destinatario: todos
ultima_revision: 2026-12-18
---

# Accesibilidad

La aplicación y esta ayuda buscan cumplir las **WCAG 2.2 en el nivel AA**. Esta página dice qué se ha hecho, cómo se comprueba y qué límites se conocen.

## Qué se puede hacer {#que-se-puede}

- **Todo con el teclado.** ++tab++ recorre los controles en el orden en que se leen, y el que tiene el foco se ve con un borde de 3 px. ++f1++ abre la ayuda del campo con el foco, y ++escape++ cierra la ayuda, las pistas y el recorrido guiado.
- **Con lector de pantalla.**
    - Cada campo tiene nombre y su texto de ayuda va unido a él (`aria-describedby`).
    - Los errores marcan el campo (`aria-invalid`) y el motivo se lee junto a él.
    - Los avisos («Informe generado», «La marca ha terminado») se anuncian solos (`role="status"`).
    - El recorrido guiado lleva el foco a cada paso.
- **Ayuda en cuatro niveles**, de lo más breve a lo más completo:
    - la pista «?» junto al campo, que aparece también con el teclado, no se va mientras el ratón esté encima y se oculta con ++escape++ (WCAG 1.4.13);
    - el texto bajo el campo;
    - el mensaje de error;
    - el artículo completo de la ayuda.
- **Colores medidos.** Todos los textos tienen al menos 4,5:1 de contraste en los dos temas, y la información nunca va solo en el color:
    - los enlaces de la ayuda van subrayados;
    - los errores llevan un mensaje y un símbolo;
    - el recorrido señala con un borde discontinuo.
- **Se adapta al tamaño.** A 320 px de ancho (un 400 % de zoom en un portátil) no hay que desplazarse en horizontal, ni en la aplicación ni en la ayuda. Las tablas anchas se desplazan dentro de su caja.
- **Sin animaciones** si el sistema pide reducir el movimiento (`prefers-reduced-motion`).
- **En tres idiomas**, con el idioma de la página declarado (`lang`), para que el lector de pantalla pronuncie bien.
- **Cifras también en texto.** Las gráficas son imágenes con su título. Las cifras principales salen además como texto, y todos los datos se pueden exportar como tabla (Excel, CSV, HTML).
- **El PDF de la ayuda es un PDF etiquetado**, con estructura de títulos, párrafos y tablas, y con marcadores para navegar.

## Cómo se comprueba {#como-se-comprueba}

**Automático, con axe-core 4.14.1.** `herramientas/accesibilidad.mjs` revisa todas las páginas de esta ayuda y las cuatro pantallas de la aplicación, en el tema claro y en el oscuro, contra WCAG 2.2 A y AA. Si encuentra un fallo, termina con error, así que se ejecuta también en la [publicación automática](admin/administracion.md#publicar).

```bash
npm install --no-save axe-core@4.14.1
APP=http://127.0.0.1:8765 node herramientas/accesibilidad.mjs
```

Resultado actual: **sin fallos en 68 comprobaciones** (30 páginas de la ayuda y 4 pantallas de la aplicación, cada una con los dos temas).

**A mano**, porque axe solo detecta en torno a la mitad de los problemas:

- uso completo con el teclado, incluidos ++f1++, ++escape++ y el recorrido guiado de principio a fin, también pausado y retomado;
- el foco: a dónde va al abrir y cerrar la ayuda, las pistas y el recorrido;
- el texto alternativo de cada captura, que describe lo que se ve y no solo «captura»;
- el reajuste a 320 px de ancho;
- el contraste de los colores añadidos, calculado con la fórmula de WCAG.

## Límites conocidos {#limites}

| Dónde | Qué pasa | Alternativa |
|---|---|---|
| [Explorador de la API](api/explorador.html) | Es Swagger UI, de otro proyecto. Se han corregido sus contrastes, el tamaño de sus enlaces y el nombre de su selector, pero cada operación es un botón con otros controles dentro (`nested-interactive`), y eso solo se arregla cambiando Swagger UI. Además, está en inglés | La [página de la API](api/index.md) tiene lo mismo, en español y accesible |
| PDF de los informes de la aplicación | Lo genera pdfmake en el navegador y no lleva etiquetas de estructura | Las cifras principales salen también en HTML en la pantalla, y el informe se puede exportar en HTML, que sí es accesible |
| Gráficas | Un lector de pantalla oye el título de la gráfica, no sus puntos | Las cifras de la pantalla y la exportación a Excel, CSV o HTML |
| Lectores de pantalla | No se ha probado con NVDA, Orca ni VoiceOver: solo con las comprobaciones automáticas y con el teclado | — |

¿Has encontrado un problema? Anota la pantalla, lo que hacías y lo que esperabas, y consulta [Si nada de esto lo resuelve](admin/problemas.md#mas-ayuda).
