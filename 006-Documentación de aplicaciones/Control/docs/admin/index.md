---
titulo: "Instalación y administración"
producto: Monitor del equipo
version: "1.0"
destinatario: administradores
ultima_revision: 2026-12-18
---

# Instalación y administración

Esta parte es para quien instala la aplicación y la mantiene: dejarla funcionando, ajustarla y cuidar sus datos. Para usarla, consulta el [manual de usuario](../manual/index.md).

| Página | Qué contiene |
|---|---|
| [Instalación](instalacion.md) | Requisitos, dependencias, pasos y cómo comprobar que funciona |
| [Configuración](configuracion.md) | Opciones de arranque, ajustes de `config.py` y preferencias del navegador |
| [Administración](administracion.md) | Copias de seguridad, restauración, espacio en disco, grabación sin interfaz, actualizar y desinstalar |
| [Problemas frecuentes](problemas.md) | Qué hacer cuando algo no funciona |

## Lo que conviene saber antes

- **Es una aplicación local.** Solo atiende en `127.0.0.1`: nadie puede abrirla desde otro equipo. No tiene cuentas ni contraseñas; la usa quien tenga sesión en el equipo.
- **Todo está en una carpeta.** El programa, la base de datos (`data/`) y la ayuda generada (`site/`). No escribe en ningún otro sitio del sistema, salvo las preferencias del navegador.
- **No hace falta ser administrador del sistema.** Se instala y se ejecuta con un usuario normal, sin `sudo`.
- **Los datos son personales.** La base guarda qué programas usas y cuándo, y los nombres de tus carpetas. Trátala y trata sus copias con el mismo cuidado que tus documentos. Lo que guarda cada tabla está en el [diccionario de datos](../datos/diccionario.md).
