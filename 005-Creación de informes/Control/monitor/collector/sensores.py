"""GPU y temperaturas. Todo es opcional: lo que no exista se queda en None."""

import time
from pathlib import Path

import psutil

from monitor import config

try:
    import pynvml
except ImportError:  # biblioteca no instalada: la aplicación funciona sin GPU
    pynvml = None

SIN_GPU = {"gpu_pct": None, "gpu_ram_pct": None, "temp_gpu": None}
GPU_DORMIDA = {"gpu_pct": 0.0, "gpu_ram_pct": 0.0, "temp_gpu": None}
USO_DE_REPOSO = 5  # por debajo de este % se considera que la GPU no trabaja
FABRICANTE_NVIDIA = "0x10de"
CLASE_GRAFICA = "0x03"


def _buscar_estado_de_energia():
    """Fichero de Linux que dice si la GPU NVIDIA está 'active' o 'suspended'."""
    for dispositivo in Path("/sys/bus/pci/devices").glob("*"):
        try:
            fabricante = (dispositivo / "vendor").read_text().strip()
            clase = (dispositivo / "class").read_text().strip()
        except OSError:
            continue
        if fabricante == FABRICANTE_NVIDIA and clase.startswith(CLASE_GRAFICA):
            return dispositivo / "power" / "runtime_status"
    return None


class LectorGpu:
    """Lee la GPU sin impedir que se duerma.

    En un portátil, la GPU se apaga sola cuando no se usa, y leerla la despierta:
    un monitor que preguntase cada 2 s la tendría siempre encendida. Por eso:
      - si está dormida, no se toca: su uso es 0;
      - si está despierta pero sin trabajo, se espera un rato antes de volver a
        leerla, para que pueda dormirse.
    A cambio, puede tardar hasta SEGUNDOS_REPOSO_GPU en notar que empieza a trabajar.
    """

    def __init__(self):
        self._estado = _buscar_estado_de_energia()
        self._dispositivo = None
        self._no_leer_hasta = 0
        self._ultima = SIN_GPU

    def leer(self):
        if pynvml is None:
            return SIN_GPU
        try:
            if self._estado and self._estado.read_text().strip() == "suspended":
                self._no_leer_hasta = 0
                return GPU_DORMIDA
            if time.monotonic() >= self._no_leer_hasta:
                self._ultima = self._preguntar()
                if self._ultima["gpu_pct"] < USO_DE_REPOSO:
                    self._no_leer_hasta = time.monotonic() + config.SEGUNDOS_REPOSO_GPU
            return self._ultima
        except (pynvml.NVMLError, OSError):
            # Sin GPU NVIDIA o sin controlador: no se vuelve a intentar en un rato.
            self._no_leer_hasta = time.monotonic() + 10 * config.SEGUNDOS_REPOSO_GPU
            self._ultima = SIN_GPU
            return SIN_GPU

    def _preguntar(self):
        if self._dispositivo is None:
            pynvml.nvmlInit()
            self._dispositivo = pynvml.nvmlDeviceGetHandleByIndex(0)
        memoria = pynvml.nvmlDeviceGetMemoryInfo(self._dispositivo)
        return {
            "gpu_pct": float(pynvml.nvmlDeviceGetUtilizationRates(self._dispositivo).gpu),
            "gpu_ram_pct": 100 * memoria.used / memoria.total,
            "temp_gpu": float(pynvml.nvmlDeviceGetTemperature(
                self._dispositivo, pynvml.NVML_TEMPERATURE_GPU)),
        }


def leer_temperatura_cpu():
    """Temperatura más alta del procesador, o None si no hay sensor."""
    try:
        sensores = psutil.sensors_temperatures()
    except (AttributeError, OSError):  # Windows y macOS no tienen esta función
        return None
    for nombre in ("coretemp", "k10temp", "zenpower", "cpu_thermal", "acpitz"):
        if sensores.get(nombre):
            return max(s.current for s in sensores[nombre])
    return None
