---
titulo: "Guía rápida"
producto: Monitor del equipo
version: "1.0"
destinatario: usuarios
ultima_revision: 2026-12-18
---

# Guía rápida

Lo esencial en una página. Cada tarea tiene su explicación completa, con capturas, en el [manual de usuario](manual/index.md).

## Arrancar

```bash
source .venv/bin/activate
python -m monitor            # tus datos
python -m monitor --demo     # datos simulados, para probar
```

Abre <http://127.0.0.1:8765>. Para cerrar: ++ctrl+c++ en la terminal.

## Las seis tareas

| Quiero… | Pantalla | Cómo |
|---|---|---|
| **Guardar datos** | Cabecera | **Iniciar**. Sin grabar no hay gráficas ni informes de ese rato. [Más](manual/primeros-pasos.md#grabar) |
| **Ver el uso ahora** | Monitor | **En vivo**. Pulsa el nombre de un programa para ver solo lo suyo. [Más](manual/uso-del-equipo.md#en-vivo) |
| **Ver un rato pasado** | Monitor | **Histórico** → 1 h, 6 h, 24 h, una marca o unas fechas → **Ver intervalo**. [Más](manual/uso-del-equipo.md#historico) |
| **Medir una tarea** | Marcas y objetivos | Escribe qué vas a hacer → **Empezar** → … → **Terminar** → **Crear informe**. [Más](manual/marcas-y-objetivos.md#marcar-un-rato) |
| **Vigilar un límite** | Marcas y objetivos | **Nuevo objetivo**: qué se vigila y el límite → **Crear objetivo**. [Más](manual/marcas-y-objetivos.md#vigilar-un-limite) |
| **Sacar un informe** | Informe | Plantilla → intervalo → **Generar informe** → formato → **Exportar**. [Más](manual/informes.md) |
| **Ver qué ocupa el disco** | Almacenamiento | Carpeta → **Escanear**. Repítelo otro día para ver qué ha crecido. [Más](manual/almacenamiento.md) |

## Teclas

| Tecla | Qué hace |
|---|---|
| ++f1++ | Abre la ayuda del campo o de la pantalla en la que estás |
| ++escape++ | Cierra la ayuda, oculta una pista «?» o pausa el recorrido guiado |
| ++tab++ / ++shift+tab++ | Pasa al control siguiente o al anterior. El que tiene el foco se ve con un borde |
| ++enter++ / ++space++ | Pulsa el botón que tiene el foco |

## Si algo falla

- **La página no carga:** la aplicación no está en marcha. Arráncala y deja la terminal abierta.
- **Las gráficas no se mueven:** no se está grabando. Pulsa **Iniciar**, arriba a la derecha.
- **«No hay datos en ese intervalo»:** pulsa **Usar el intervalo con datos**.
- Más casos en [Problemas frecuentes](admin/problemas.md) y en las [preguntas frecuentes](faq.md).
