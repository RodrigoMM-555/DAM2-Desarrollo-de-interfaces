// Chrome o Chromium sin ventana, manejado por su protocolo de depuración (CDP) con el
// WebSocket que trae Node 22. No usa ninguna librería. Lo usan capturas.mjs y pdf.mjs.

import { spawn } from "node:child_process";
import { existsSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const CANDIDATOS = [
  process.env.CHROME,
  "/usr/bin/google-chrome", "/usr/bin/google-chrome-stable", "/usr/bin/chromium", "/usr/bin/chromium-browser",
  "/snap/bin/chromium",
].filter(Boolean);

const SEGUNDOS_ARRANQUE = 45;

export const esperar = (ms) => new Promise((seguir) => setTimeout(seguir, ms));

/** Abre el navegador y devuelve una página para manejarla. */
export async function abrirNavegador({ ancho = 1366, alto = 768, puerto = 9334 } = {}) {
  const ejecutable = CANDIDATOS.find((ruta) => existsSync(ruta));
  if (!ejecutable) throw new Error("No encuentro Chrome. Indica su ruta con CHROME=/ruta/a/chrome");
  const perfil = mkdtempSync(join(tmpdir(), "monitor-chrome-"));
  const proceso = spawn(ejecutable, [
    "--headless=new", "--no-sandbox", "--disable-gpu", "--hide-scrollbars", "--mute-audio",
    `--remote-debugging-port=${puerto}`, `--user-data-dir=${perfil}`, `--window-size=${ancho},${alto}`,
    "about:blank",
  ], { stdio: "ignore" });

  // El primer arranque en una máquina recién creada (GitHub Actions) puede pasar de 5 segundos.
  const limite = Date.now() + SEGUNDOS_ARRANQUE * 1000;
  let pagina;
  while (!pagina && proceso.exitCode === null && Date.now() < limite) {
    try {
      const abiertas = await (await fetch(`http://127.0.0.1:${puerto}/json/list`)).json();
      pagina = abiertas.find((p) => p.type === "page");
    } catch { /* Todavía no escucha */ }
    if (!pagina) await esperar(100);
  }
  if (!pagina) {
    const motivo = proceso.exitCode === null
      ? `no responde en el puerto ${puerto} tras ${SEGUNDOS_ARRANQUE} s`
      : `se ha cerrado al arrancar (código ${proceso.exitCode})`;
    proceso.kill();
    throw new Error(`Chrome ${motivo}: ${ejecutable}`);
  }
  const ws = new WebSocket(pagina.webSocketDebuggerUrl);
  await new Promise((listo) => ws.addEventListener("open", listo));

  let ultimo = 0;
  const pendientes = new Map();
  ws.addEventListener("message", (evento) => {
    const mensaje = JSON.parse(evento.data);
    pendientes.get(mensaje.id)?.(mensaje);
    pendientes.delete(mensaje.id);
  });
  /** Envía una orden de CDP y devuelve su respuesta. */
  const enviar = (method, params = {}) => new Promise((responder) => {
    const id = ++ultimo;
    pendientes.set(id, responder);
    ws.send(JSON.stringify({ id, method, params }));
  });

  await enviar("Page.enable");
  // Sin esto, la ventana headless no tiene el foco y focus() no avisa a la página.
  await enviar("Emulation.setFocusEmulationEnabled", { enabled: true });
  await enviar("Emulation.setDeviceMetricsOverride", { width: ancho, height: alto, deviceScaleFactor: 1, mobile: false });

  return {
    enviar,
    /** Ejecuta código en la página y devuelve el resultado. */
    async js(codigo) {
      const { result } = await enviar("Runtime.evaluate", { expression: codigo, awaitPromise: true, returnByValue: true });
      if (result.exceptionDetails) throw new Error(`${codigo}\n${result.exceptionDetails.exception?.description}`);
      return result.result.value;
    },
    async ir(direccion, ms = 2500) { await enviar("Page.navigate", { url: direccion }); await esperar(ms); },
    async tecla(key, code, windowsVirtualKeyCode) {
      for (const type of ["keyDown", "keyUp"]) await enviar("Input.dispatchKeyEvent", { type, key, code, windowsVirtualKeyCode });
    },
    /** Cierra el navegador y, cuando ha terminado, borra su perfil temporal. */
    async cerrar() {
      ws.close();
      const terminado = new Promise((listo) => proceso.once("exit", listo));
      proceso.kill();
      await terminado;
      // Los procesos hijos de Chrome tardan un poco más en soltar el perfil.
      for (let intento = 0; intento < 20; intento++) {
        try { return rmSync(perfil, { recursive: true, force: true }); } catch { await esperar(150); }
      }
    },
  };
}
