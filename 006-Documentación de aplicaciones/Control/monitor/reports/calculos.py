"""Cálculos del informe: acumuladores y reparto en grupos.

Un Acumulador hace el papel de las variables de agregación de JasperReports
(Sum, Count, Average, Highest, Lowest). El `resetType` de Jasper es aquí
simplemente crear un acumulador nuevo: uno por grupo (resetType=Group) y otro
para todo el informe (resetType=Report).
"""

from datetime import datetime
from itertools import groupby

CAMPOS_SUMABLES = ("bajada_bytes", "subida_bytes", "lectura_bytes", "escritura_bytes")
# Métricas que no se suman: de ellas se da la media, el máximo y el mínimo.
METRICAS = ("cpu", "ram", "gpu", "gpu_ram", "temp_gpu", "temp_cpu")


class Acumulador:
    """Acumula tramos y devuelve recuentos, sumas, medias, máximos y mínimos.

    Attributes:
        lineas (int): Tramos añadidos (líneas de detalle que resume).
        muestras (int): Muestras de 2 s que hay dentro de esos tramos.
        segundos (float): Tiempo total que cubren los tramos.
        sumas (dict): Bytes de red y de disco sumados, por campo.
        maximo (dict): Valor más alto de cada métrica, o ``None`` si no hay datos.
        minimo (dict): Valor más bajo de cada métrica, o ``None`` si no hay datos.
        inicio_pico (dict): Inicio (epoch) del tramo en el que se dio cada máximo.

    Examples:
        >>> total = Acumulador()
        >>> for tramo in tramos:
        ...     total.anadir(tramo)
        >>> total.resultado()["cpu_media"]
        23.4
    """

    def __init__(self):
        self.lineas = 0
        self.muestras = 0
        self.segundos = 0.0
        self.sumas = dict.fromkeys(CAMPOS_SUMABLES, 0)
        self.recuento = dict.fromkeys(METRICAS, 0)  # muestras que sí tienen ese dato
        self.suma = dict.fromkeys(METRICAS, 0.0)
        self.maximo = dict.fromkeys(METRICAS)
        self.minimo = dict.fromkeys(METRICAS)
        self.inicio_pico = dict.fromkeys(METRICAS)

    def anadir(self, tramo):
        """Suma un tramo a los totales.

        Las métricas sin dato en el tramo (sensor ausente o no leído) se saltan,
        así no bajan la media.

        Args:
            tramo (dict): Fila de la consulta por tramos, con ``muestras``,
                ``segundos``, los campos sumables y, por métrica, ``<m>_n``,
                ``<m>_suma``, ``<m>_max`` y ``<m>_min``.
        """
        self.lineas += 1
        self.muestras += tramo["muestras"]
        self.segundos += tramo["segundos"]
        for campo in CAMPOS_SUMABLES:
            self.sumas[campo] += tramo[campo]
        for m in METRICAS:
            if not tramo[f"{m}_n"]:
                continue  # no hay sensor, o no se pudo leer en este tramo
            self.recuento[m] += tramo[f"{m}_n"]
            self.suma[m] += tramo[f"{m}_suma"]
            if self.maximo[m] is None or tramo[f"{m}_max"] > self.maximo[m]:
                self.maximo[m] = tramo[f"{m}_max"]
                self.inicio_pico[m] = tramo["inicio"]
            if self.minimo[m] is None or tramo[f"{m}_min"] < self.minimo[m]:
                self.minimo[m] = tramo[f"{m}_min"]

    def resultado(self):
        """Valores listos para una fila de subtotal, de total o de detalle.

        La media es suma / recuento de MUESTRAS. No se hace la media de las
        medias de cada tramo: un tramo con 3 muestras pesaría igual que uno con 30.

        Returns:
            dict: ``lineas``, ``muestras``, los bytes sumados y, por métrica,
                ``<m>_media``, ``<m>_max`` y ``<m>_min`` (``None`` si no hubo datos).
        """
        fila = {"lineas": self.lineas, "muestras": self.muestras, **self.sumas}
        for m in METRICAS:
            fila[f"{m}_media"] = self.suma[m] / self.recuento[m] if self.recuento[m] else None
            fila[f"{m}_max"] = self.maximo[m]
            fila[f"{m}_min"] = self.minimo[m]
        return fila


def acumular(tramos):
    """Crea un acumulador y le añade todos los tramos.

    Args:
        tramos (list[dict]): Filas de la consulta por tramos.

    Returns:
        Acumulador: Con todos los tramos ya sumados.
    """
    acumulador = Acumulador()
    for tramo in tramos:
        acumulador.anadir(tramo)
    return acumulador


def clave_de_grupo(inicio, agrupacion, zona):
    """Clave por la que se agrupa un tramo.

    Por hora basta el epoch redondeado (así, en el cambio de hora de octubre, las
    dos «02:00» son grupos distintos). Por día hace falta la fecha LOCAL: un tramo
    de las 00:30 en Madrid todavía es del día anterior en UTC.

    Args:
        inicio (int): Inicio del tramo, en segundos desde 1970 (UTC).
        agrupacion (str): ``"hora"`` o ``"dia"``.
        zona (zoneinfo.ZoneInfo): Zona horaria con la que se decide el día.

    Returns:
        int | str: El epoch de la hora en punto, o la fecha local ``AAAA-MM-DD``.
    """
    if agrupacion == "hora":
        return inicio - inicio % 3600
    return datetime.fromtimestamp(inicio, zona).date().isoformat()


def agrupar(tramos, agrupacion, zona):
    """Reparte los tramos en grupos consecutivos.

    Igual que en Jasper, los datos tienen que llegar ORDENADOS por la clave del
    grupo: groupby abre un grupo nuevo cada vez que cambia la clave. El orden lo
    garantiza el ORDER BY de la consulta.

    Args:
        tramos (list[dict]): Filas ordenadas por ``inicio``.
        agrupacion (str): ``"hora"`` o ``"dia"``.
        zona (zoneinfo.ZoneInfo): Zona horaria para agrupar por día.

    Returns:
        list[list[dict]]: Una lista de tramos por grupo, en el mismo orden.
    """
    return [
        list(filas)
        for _, filas in groupby(tramos, key=lambda t: clave_de_grupo(t["inicio"], agrupacion, zona))
    ]
