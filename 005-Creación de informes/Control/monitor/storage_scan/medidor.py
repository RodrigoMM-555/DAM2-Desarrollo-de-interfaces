"""Mide cuánto ocupa cada carpeta."""

import os
import stat

# Sistemas de ficheros que crea el núcleo: no ocupan disco.
PSEUDO_SISTEMAS = ("/proc", "/sys", "/dev", "/run")


class EscaneoCancelado(Exception):
    pass


class Carpeta:
    """Una carpeta visitada. __slots__ ahorra memoria: puede haber cientos de miles."""

    __slots__ = ("ruta", "padre", "nivel", "bytes", "archivos", "bytes_propios", "archivos_propios")

    def __init__(self, ruta, padre, nivel):
        self.ruta = ruta
        self.padre = padre
        self.nivel = nivel
        self.bytes = self.archivos = 0
        self.bytes_propios = self.archivos_propios = 0


class Progreso:
    """Lo que la interfaz enseña mientras dura el escaneo."""

    def __init__(self):
        self.carpeta = ""
        self.bytes = 0
        self.archivos = 0
        self.sin_permiso = 0


def es_pseudo_sistema(ruta):
    return any(ruta == p or ruta.startswith(p + "/") for p in PSEUDO_SISTEMAS)


def tamano_en_disco(info):
    """Espacio que ocupa de verdad, como el comando `du`.

    st_blocks cuenta bloques de 512 bytes. Windows no lo tiene: allí se usa el
    tamaño del archivo.
    """
    return info.st_blocks * 512 if hasattr(info, "st_blocks") else info.st_size


def _texto_seguro(nombre):
    """Linux admite nombres que no son UTF-8 válido y SQLite no: se escapan."""
    return nombre.encode("utf-8", "backslashreplace").decode("utf-8")


def medir(raiz, progreso, parar):
    """Recorre `raiz` y devuelve la lista de carpetas con sus totales.

    Dos pasadas:
      1. Se visitan las carpetas, de arriba abajo, anotando solo sus archivos sueltos.
      2. Se recorre la lista al revés, sumando cada carpeta a la que la contiene.
         Como las hijas siempre están después de su madre, al revés van antes.
    """
    dispositivo = os.stat(raiz).st_dev
    enlaces_vistos = set()
    principal = Carpeta("", None, 0)
    carpetas = []
    pendientes = [(raiz, principal)]

    while pendientes:
        if parar.is_set():
            raise EscaneoCancelado
        ruta_real, carpeta = pendientes.pop()
        carpetas.append(carpeta)
        progreso.carpeta = _texto_seguro(ruta_real)
        for subruta, nombre in _leer_carpeta(ruta_real, carpeta, dispositivo, enlaces_vistos, progreso):
            ruta = f"{carpeta.ruta}/{nombre}" if carpeta.ruta else nombre
            pendientes.append((subruta, Carpeta(ruta, carpeta, carpeta.nivel + 1)))

    for carpeta in reversed(carpetas):
        carpeta.bytes += carpeta.bytes_propios
        carpeta.archivos += carpeta.archivos_propios
        if carpeta.padre:
            carpeta.padre.bytes += carpeta.bytes
            carpeta.padre.archivos += carpeta.archivos
    return carpetas


def _leer_carpeta(ruta_real, carpeta, dispositivo, enlaces_vistos, progreso):
    """Anota los archivos sueltos de una carpeta y devuelve sus subcarpetas."""
    subcarpetas = []
    try:
        with os.scandir(ruta_real) as entradas:
            for entrada in entradas:
                try:
                    info = entrada.stat(follow_symlinks=False)  # un enlace no es su destino
                except OSError:
                    continue  # se ha borrado mientras se escaneaba
                if stat.S_ISDIR(info.st_mode):
                    # Otro dispositivo = otro disco montado ahí dentro: no se cruza.
                    if info.st_dev == dispositivo and not es_pseudo_sistema(entrada.path):
                        subcarpetas.append((entrada.path, _texto_seguro(entrada.name)))
                    continue
                if info.st_nlink > 1:
                    # Un archivo con varios nombres (enlaces duros) solo ocupa una vez.
                    if info.st_ino in enlaces_vistos:
                        continue
                    enlaces_vistos.add(info.st_ino)
                tamano = tamano_en_disco(info)
                carpeta.bytes_propios += tamano
                carpeta.archivos_propios += 1
                progreso.bytes += tamano
                progreso.archivos += 1
    except OSError:
        progreso.sin_permiso += 1
    return subcarpetas
