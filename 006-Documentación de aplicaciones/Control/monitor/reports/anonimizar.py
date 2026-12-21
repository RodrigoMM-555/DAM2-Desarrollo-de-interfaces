"""Quita del modelo lo que identifica a la persona o al equipo.

Se hace sobre el modelo, antes de pintarlo: así todos los formatos (PDF, Excel,
CSV…) salen anonimizados por igual y no hay que repetirlo en cada renderizador.

Se sustituyen el nombre del equipo, la carpeta personal (/home/rodrigo → ~) y el
nombre de usuario. Los nombres de los programas se dejan, porque sin ellos el
informe no sirve para diagnosticar nada.
"""

import getpass
import re

EQUIPO_ANONIMO = "equipo"
USUARIO_ANONIMO = "usuario"
# /home/rodrigo, /Users/rodrigo o C:\Users\rodrigo: la carpeta personal de alguien.
CARPETA_PERSONAL = re.compile(r"(?:/home/|/Users/|[A-Za-z]:\\Users\\)[^/\\]+")
# Valores que son claves internas del modelo, no texto: nunca se tocan.
CLAVES_INTERNAS = {"clave", "tipo", "forma", "plantilla", "origen", "zona", "titulo"}


def _usuario_actual():
    try:
        return getpass.getuser()
    except (KeyError, OSError):  # sin usuario en el sistema (por ejemplo, en un contenedor)
        return None


def anonimizar(modelo, usuario=None):
    """Devuelve una copia del modelo sin datos personales."""
    usuario = usuario or _usuario_actual()
    equipo = (modelo["pageHeader"].get("equipo") or {}).get("nombre")
    sustituciones = []
    if equipo:
        sustituciones.append((re.compile(re.escape(equipo)), EQUIPO_ANONIMO))
    if usuario and len(usuario) >= 3:  # con un nombre muy corto se cambiarían palabras normales
        sustituciones.append((re.compile(rf"\b{re.escape(usuario)}\b"), USUARIO_ANONIMO))

    def limpiar(texto):
        texto = CARPETA_PERSONAL.sub("~", texto)
        for patron, sustituto in sustituciones:
            texto = patron.sub(sustituto, texto)
        return texto

    def recorrer(valor, clave=None):
        if isinstance(valor, dict):
            return {k: recorrer(v, k) for k, v in valor.items()}
        if isinstance(valor, list):
            return [recorrer(v) for v in valor]
        if isinstance(valor, str) and clave not in CLAVES_INTERNAS:
            return limpiar(valor)
        return valor

    anonimo = recorrer(modelo)
    anonimo["title"]["anonimo"] = True
    return anonimo
