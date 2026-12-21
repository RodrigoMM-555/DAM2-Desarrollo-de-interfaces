---
titulo: "Referencia: Almacenamiento"
producto: Monitor del equipo
version: "1.0"
destinatario: usuarios
ultima_revision: 2026-12-18
---

# Almacenamiento

Mide cuánto ocupa cada carpeta, guarda el resultado y permite compararlo con escaneos anteriores.

### Carpeta {#carpeta}

**Para qué:** la carpeta que se va a medir.

**Valores:** la ruta completa, por ejemplo `/home/usuario`. Se puede escribir o **elegir en el árbol**.

**Restricciones:**

- `/proc`, `/sys`, `/dev` y `/run` no se pueden escanear: las crea el sistema y no ocupan disco.
- Hace falta permiso de lectura.
- No se abre ni se modifica ningún archivo: solo se mide su tamaño en el disco, como el comando `du`.
- Se guardan 4 niveles de carpetas. Lo que está más abajo se suma en el último nivel.

### Árbol de carpetas {#arbol}

**Para qué:** elegir la carpeta sin escribir la ruta.

**Valores:** un clic elige la carpeta y la despliega. Con el teclado:

| Tecla | Acción |
|---|---|
| ++arrow-up++ ++arrow-down++ | Moverse entre carpetas |
| ++arrow-right++ | Desplegar, o bajar a la primera subcarpeta |
| ++arrow-left++ | Plegar, o subir a la carpeta madre |
| ++home++ ++end++ | Ir a la primera o a la última carpeta |
| ++enter++ o ++space++ | Elegir la carpeta |

**Mostrar carpetas ocultas** enseña también las que empiezan por punto.

**Restricciones:** en el modo de demostración, el árbol sale del escaneo simulado y no enseña tus carpetas.

### Escanear y Cancelar escaneo {#escanear}

**Para qué:** empezar la medición y, si tarda, pararla. Mientras dura se ven los archivos contados y la carpeta por la que va.

**Restricciones:** solo puede haber un escaneo a la vez. Uno cancelado no se guarda, porque daría tamaños falsos al compararlo. En el modo de demostración no se escanea.

### Escaneo y Comparar con {#comparar}

**Para qué:** elegir qué escaneo guardado se explora y, si se quiere, con cuál se compara.

**Valores:** por defecto se compara con el anterior de la misma carpeta. *No comparar* quita la columna de diferencia.

**Restricciones:** solo se comparan escaneos de la misma carpeta.

### Explorador {#explorador}

**Para qué:** la ruta (migas de pan), el tamaño total y la tabla de subcarpetas con su porcentaje y, si se compara, la diferencia. Pulsar una subcarpeta entra en ella.

**Valores:** **Crear informe** abre el informe *Almacenamiento y evolución* con estos escaneos.

**Véase también:** [Informe: Escaneo y Comparar con](informe.md#comparar-con).
