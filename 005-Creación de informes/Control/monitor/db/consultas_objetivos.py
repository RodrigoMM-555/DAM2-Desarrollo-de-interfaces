"""Consultas SQL de marcas, objetivos y eventos. Mismas reglas que consultas.py."""

ABRIR_MARCA = "INSERT INTO marks (nombre, inicio) VALUES (:nombre, :inicio)"

# Dura al menos un segundo: un intervalo vacío no se podría usar como filtro.
CERRAR_MARCA = "UPDATE marks SET fin = MAX(:fin, inicio + 1) WHERE fin IS NULL"

MARCAS = "SELECT id, nombre, inicio, fin FROM marks ORDER BY inicio DESC, id DESC"

MARCA = "SELECT id, nombre, inicio, fin FROM marks WHERE id = :id"

# Marcas que coinciden en algún momento con el intervalo, aunque empiecen antes.
MARCAS_DEL_INTERVALO = """
    SELECT id, nombre, inicio, fin
    FROM marks
    WHERE inicio < :hasta AND (fin IS NULL OR fin > :desde)
    ORDER BY inicio, id
"""

BORRAR_MARCA = "DELETE FROM marks WHERE id = :id"

INSERTAR_OBJETIVO = """
    INSERT INTO goals (metrica, proceso, limite, creado)
    VALUES (:metrica, :proceso, :limite, :creado)
"""

OBJETIVOS = "SELECT id, metrica, proceso, limite, creado FROM goals ORDER BY id"

RESUMEN_OBJETIVOS = """
    SELECT g.id, g.metrica, g.proceso, g.limite, g.creado,
           COUNT(e.id) AS eventos, MAX(e.inicio) AS ultimo
    FROM goals AS g
    LEFT JOIN goal_events AS e ON e.objetivo_id = g.id
    GROUP BY g.id
    ORDER BY g.id
"""

BORRAR_OBJETIVO = "DELETE FROM goals WHERE id = :id"  # sus eventos se borran en cascada

INSERTAR_EVENTO = """
    INSERT INTO goal_events (objetivo_id, inicio, fin, maximo)
    VALUES (:objetivo, :inicio, :fin, :maximo)
"""

ALARGAR_EVENTO = "UPDATE goal_events SET fin = :fin, maximo = MAX(maximo, :valor) WHERE id = :id"

# Un evento que empieza antes o termina después se recorta al intervalo pedido: así
# el tiempo total por encima del límite nunca es mayor que el propio intervalo.
EVENTOS = """
    SELECT e.objetivo_id, g.metrica, g.proceso, g.limite,
           MAX(e.inicio, :desde) AS inicio, MIN(e.fin, :hasta) AS fin, e.maximo
    FROM goal_events AS e
    JOIN goals AS g ON g.id = e.objetivo_id
    WHERE e.inicio < :hasta AND e.fin > :desde
    ORDER BY g.id, e.inicio
"""

BORRAR_EVENTOS_ANTIGUOS = "DELETE FROM goal_events WHERE fin < :limite"


# ---------- Marcas ----------

def abrir_marca(conexion, nombre, inicio):
    conexion.execute(ABRIR_MARCA, {"nombre": nombre, "inicio": inicio})


def cerrar_marca(conexion, fin):
    conexion.execute(CERRAR_MARCA, {"fin": fin})


def leer_marcas(conexion):
    return [dict(f) for f in conexion.execute(MARCAS)]


def leer_marca(conexion, identificador):
    fila = conexion.execute(MARCA, {"id": identificador}).fetchone()
    return dict(fila) if fila else None


def leer_marcas_del_intervalo(conexion, desde, hasta):
    return [dict(f) for f in conexion.execute(MARCAS_DEL_INTERVALO, {"desde": desde, "hasta": hasta})]


def borrar_marca(conexion, identificador):
    conexion.execute(BORRAR_MARCA, {"id": identificador})


# ---------- Objetivos ----------

def crear_objetivo(conexion, metrica, proceso, limite, creado):
    conexion.execute(INSERTAR_OBJETIVO, {
        "metrica": metrica, "proceso": proceso, "limite": limite, "creado": creado})


def leer_objetivos(conexion):
    return [dict(f) for f in conexion.execute(OBJETIVOS)]


def leer_resumen_objetivos(conexion):
    """Objetivos con el número de veces que se han superado y la última."""
    return [dict(f) for f in conexion.execute(RESUMEN_OBJETIVOS)]


def borrar_objetivo(conexion, identificador):
    conexion.execute(BORRAR_OBJETIVO, {"id": identificador})


# ---------- Eventos ----------

def crear_evento(conexion, objetivo, inicio, fin, maximo):
    cursor = conexion.execute(INSERTAR_EVENTO, {
        "objetivo": objetivo, "inicio": inicio, "fin": fin, "maximo": maximo})
    return cursor.lastrowid


def alargar_evento(conexion, identificador, fin, valor):
    conexion.execute(ALARGAR_EVENTO, {"id": identificador, "fin": fin, "valor": valor})


def leer_eventos(conexion, desde, hasta):
    """Ordenados por objetivo: es lo que necesita el informe para agruparlos."""
    return [dict(f) for f in conexion.execute(EVENTOS, {"desde": desde, "hasta": hasta})]


def borrar_eventos_anteriores_a(conexion, limite):
    conexion.execute(BORRAR_EVENTOS_ANTIGUOS, {"limite": limite})
