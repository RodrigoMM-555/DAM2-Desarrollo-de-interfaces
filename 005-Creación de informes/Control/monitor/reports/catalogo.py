"""Qué secciones existen y qué plantillas las combinan.

Una plantilla no es más que una lista de secciones ya marcadas: la interfaz
marca esas casillas y el usuario puede cambiarlas.
"""

# Sección → datos que necesita. La interfaz solo enseña los filtros que hacen falta.
SECCIONES = {
    "portada": None,
    "resumen": "intervalo",
    "cpu": "intervalo",
    "ram": "intervalo",
    "red": "intervalo",
    "disco": "intervalo",
    "sensores": "intervalo",
    "procesos": "intervalo",
    "detalle": "intervalo",
    "almacenamiento": "escaneo",
    "evolucion": "comparacion",
}

PLANTILLAS = {
    "sesion": ("portada", "resumen", "procesos", "detalle"),
    "metricas": ("portada", "cpu", "ram", "red", "disco", "sensores"),
    "almacenamiento": ("portada", "almacenamiento", "evolucion"),
}

PERSONALIZADA = "personalizada"


def necesita(secciones, dato):
    return any(SECCIONES[s] == dato for s in secciones)


def plantilla_de(secciones):
    """Nombre de la plantilla que coincide con esas secciones, o 'personalizada'."""
    for nombre, incluidas in PLANTILLAS.items():
        if set(incluidas) == set(secciones):
            return nombre
    return PERSONALIZADA
