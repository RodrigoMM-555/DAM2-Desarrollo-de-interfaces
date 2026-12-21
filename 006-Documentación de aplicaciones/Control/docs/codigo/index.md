---
titulo: "Referencia del código"
producto: Monitor del equipo
version: "1.0"
destinatario: desarrolladores
ultima_revision: 2026-12-18
---

# Referencia del código

Estas páginas **no se escriben a mano**: [mkdocstrings](https://mkdocstrings.github.io/) lee los *docstrings* del código Python de `monitor/` y genera la referencia al construir la ayuda. Si una función cambia, su documentación cambia con ella en el mismo commit; es el equivalente en Python a Javadoc.

## Cómo se escribe un docstring

Se usa el **estilo Google**. Los rótulos de sección (`Args:`, `Returns:`, `Raises:`, `Attributes:`, `Examples:`) van en inglés porque es lo que reconoce el analizador; el texto, en español. En la página generada los rótulos salen traducidos.

```python
def acumular(tramos):
    """Crea un acumulador y le añade todos los tramos.

    Args:
        tramos (list[dict]): Filas de la consulta por tramos.

    Returns:
        Acumulador: Con todos los tramos ya sumados.
    """
```

Lo que empieza por `_` se considera interno y no aparece en la referencia.
