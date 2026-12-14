"""Bloqueo para que solo haya un recolector grabando a la vez.

Si grabaran dos (el de la interfaz y el independiente), las muestras y los bytes
se contarían dos veces. El sistema operativo libera el bloqueo aunque el programa
se cierre de golpe, así que nunca queda «atascado».
"""

try:
    import fcntl
except ImportError:  # Windows: no hay fcntl y se trabaja sin bloqueo
    fcntl = None


class Bloqueo:
    def __init__(self, ruta):
        self._ruta = ruta
        self._fichero = None

    def tomar(self):
        """Devuelve True si se consigue el bloqueo y False si ya lo tiene otro."""
        self._ruta.parent.mkdir(parents=True, exist_ok=True)
        fichero = open(self._ruta, "w")
        if fcntl:
            try:
                fcntl.flock(fichero, fcntl.LOCK_EX | fcntl.LOCK_NB)
            except BlockingIOError:
                fichero.close()
                return False
        self._fichero = fichero
        return True

    def soltar(self):
        if self._fichero:
            self._fichero.close()  # al cerrar el fichero se libera el bloqueo
            self._fichero = None


def hay_otro_grabando(ruta):
    """Comprueba el bloqueo intentando tomarlo un instante."""
    prueba = Bloqueo(ruta)
    if not prueba.tomar():
        return True
    prueba.soltar()
    return False
