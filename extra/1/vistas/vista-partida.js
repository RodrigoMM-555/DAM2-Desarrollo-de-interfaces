// @ts-check
/**
 * La partida. Une todo:
 *
 *   EntradaTeclado ─┐
 *                   ├─cambiomanos─► combinar ─► Partida ──juzgada──► marcador, tb-pista, sonido
 *   EntradaCamara ──┘                              ▲
 *   MotorAudio (reloj) ─────────── Partida.fotograma() en cada requestAnimationFrame
 *
 * Si una mano tiene una tecla pulsada, manda el teclado; si no, la cámara.
 *
 * Estados: cargando → esperando (pulsa para empezar) → jugando ⇄ pausa → fin.
 */
import { Vista, escapar, numero, porcentaje, movimientoReducido, NOMBRES_DIFICULTAD } from './vista.js';
import { mosaico } from './baldosas.js';
import { Partida } from '../motor/partida.js';
import { nivelCombo } from '../motor/puntuacion.js';
import { segundosPorPulso } from '../motor/partitura.js';
import { EntradaTeclado, ETIQUETAS } from '../entrada/teclado.js';
import '../componentes/tb-pista.js';
import '../componentes/tb-camara.js';
import '../componentes/tb-cursor-mano.js';
import { aPantalla } from '../componentes/permanencia.js';
import { EntradaVoz, vozDisponible } from '../entrada/voz.js';

/** Segundos de cuenta atrás antes de que empiece la música. */
const RETARDO_INICIO = 2.5;
/**
 * Pausa automática: si se falla una nota y la cámara lleva este tiempo (ms)
 * sin ver ninguna mano, el jugador se ha ido o se ha salido de la imagen.
 */
const PAUSA_SIN_MANOS = 3000;
/** Desde este combo (el del ×2), perderlo se nota: sacudida, sonido y aviso. */
const COMBO_IMPORTANTE = 8;
/** Constante de tiempo (s) con la que el marcador «cuenta» hasta los puntos reales. */
const SUAVIZADO_PUNTOS = 0.09;

class VistaPartida extends Vista {
  /** @type {import('../motor/partitura.js').Cancion | null} */
  #cancion = null;
  /** @type {AudioBuffer | null} */
  #buffer = null;
  /** @type {Partida | null} */
  #partida = null;
  #teclado = new EntradaTeclado();
  #bucle = 0;
  /** @type {'cargando' | 'esperando' | 'jugando' | 'pausa' | 'fin'} */
  #estado = 'cargando';
  /** ¿Se juega con la cámara en esta partida? (según Ajustes y si arrancó bien) */
  #conCamara = false;
  /**
   * Posición real de las manos según la cámara (para el punto de la línea).
   * @type {import('../componentes/tb-pista.js').PuntosManos}
   */
  #puntos = { i: null, d: null };
  /** Última vez (performance.now) que la cámara vio alguna mano. */
  #ultimaManoVista = 0;
  /** @type {EntradaVoz | null} */
  #voz = null;
  /** Modo realidad aumentada: la pista se dibuja sobre la imagen de la cámara. */
  #modoAR = false;
  /** Puntos reales y los que se ven en el marcador mientras suben. */
  #puntosReales = 0;
  #puntosVistos = 0;
  #observadorAR = new ResizeObserver(() => this.#ajustarAR());

  /** @param {string} selector */
  #el(selector) {
    return /** @type {HTMLElement} */ (this.querySelector(selector));
  }

  pintar() {
    const { cancion, dificultad } = this.parametros;
    this.innerHTML = `
      <section class="partida">
        <header class="marcador">
          <div class="marcador-cancion">
            <h1 class="titulo-partida">…</h1>
            <span class="marcador-dificultad">${escapar(NOMBRES_DIFICULTAD[dificultad] ?? dificultad)}</span>
          </div>
          <dl class="marcador-datos">
            <div><dt>Puntos</dt><dd class="dato-puntos">0</dd></div>
            <div class="marcador-combo"><dt>Combo</dt><dd><span class="dato-combo">0</span> <span class="dato-multiplicador"></span></dd></div>
            <div><dt>Precisión</dt><dd class="dato-precision">100,0 %</dd></div>
          </dl>
          <p class="indicador-voz" hidden><span aria-hidden="true">🎤</span> <span class="texto-voz">Di «pausa»</span></p>
          <button class="boton boton-pausa" type="button" aria-label="Pausa (Esc)">❚❚</button>
        </header>
        <div class="area-juego">
          <!-- A los lados de la pista: se enciende según sube el multiplicador. -->
          <div class="mosaico-partida" data-nivel="1">${mosaico({ columnas: 16, filas: 8, semilla: cancion })}</div>
          <tb-pista class="pista"></tb-pista>
          <!-- Lo mismo que el marcador, en grande: los lectores de pantalla usan el marcador. -->
          <div class="panel-combo" aria-hidden="true">
            <span class="combo-etiqueta">Combo</span>
            <span class="combo-numero">0</span>
            <span class="combo-multiplicador">×1</span>
            <span class="combo-barra"><span class="combo-relleno"></span></span>
            <span class="combo-siguiente"></span>
            <span class="combo-aviso"></span>
          </div>
          <aside class="panel-camara" aria-label="Cámara" hidden>
            <tb-camara esqueleto></tb-camara>
            <p class="estado-camara" role="status"></p>
          </aside>
        </div>
        <footer class="teclas-partida" aria-hidden="true">
          <span class="texto-i">Izquierda ${ETIQUETAS.i.map((t) => `<kbd>${t}</kbd>`).join('')}</span>
          <span class="texto-d">Derecha ${ETIQUETAS.d.map((t) => `<kbd>${t}</kbd>`).join('')}</span>
        </footer>
        <div class="capa" role="dialog" aria-modal="true" aria-labelledby="titulo-capa">
          <div class="capa-caja">
            <h2 id="titulo-capa">Preparando la música…</h2>
            <p class="capa-texto"></p>
            <div class="capa-botones"></div>
            <p class="capa-ayuda-mano" hidden>✋ También puedes pulsar dejando la mano quieta sobre un botón.</p>
          </div>
          <tb-cursor-mano></tb-cursor-mano>
        </div>
      </section>`;

    const opciones = { signal: this.senal.signal };
    this.#teclado.addEventListener('cambiomanos', () => this.#combinarManos(), opciones);
    this.app.camara.addEventListener('cambiomanos', () => this.#combinarManos(), opciones);
    // Gesto de movimiento: las dos manos arriba → empezar (si espera) o pausar (si juega).
    this.app.camara.addEventListener('gesto', () => {
      if (this.#estado === 'esperando') this.#empezar();
      else if (this.#estado === 'jugando') this.#pausar('Has levantado las dos manos.');
    }, opciones);
    this.querySelector('tb-camara')?.addEventListener('lista', () => this.#ajustarAR(), opciones);
    this.app.camara.addEventListener('fotograma', (e) => {
      const detalle = /** @type {CustomEvent} */ (e).detail;
      const zona = this.app.camara.zona;
      /** @type {any} */ (this.querySelector('tb-camara')).dibujar(detalle, zona.zona);
      this.#puntos = { i: zona.posicionRelativa(detalle.posiciones.i), d: zona.posicionRelativa(detalle.posiciones.d) };
      if (detalle.detecciones.length) this.#ultimaManoVista = performance.now();
      // Con la capa a la vista (empezar, pausa…), la mano hace de cursor:
      // la derecha si se ve; si no, la izquierda.
      const cursor = /** @type {import('../componentes/tb-cursor-mano.js').TbCursorMano} */ (this.querySelector('tb-cursor-mano'));
      const mano = detalle.posiciones.d ?? detalle.posiciones.i;
      cursor.mover(!this.#el('.capa').hidden && mano ? aPantalla(mano, innerWidth, innerHeight) : null);
    }, opciones);
    /** @type {any} */ (this.querySelector('tb-cursor-mano')).raiz = this.#el('.capa-botones');
    window.addEventListener('keydown', (e) => this.#alPulsarTecla(e), opciones);
    document.addEventListener('visibilitychange', () => document.hidden && this.#pausar(), opciones);
    this.#el('.boton-pausa').addEventListener('click', () => this.#pausar(), opciones);
    this.#el('.capa-botones').addEventListener('click', (e) => {
      const accion = /** @type {HTMLElement} */ (e.target).closest('button')?.dataset.accion;
      if (accion === 'empezar' || accion === 'reiniciar') this.#empezar();
      else if (accion === 'continuar') this.#continuar();
      else if (accion === 'salir') this.app.ir('/canciones');
    }, opciones);

    this.#cargar(cancion, dificultad);
  }

  limpiar() {
    cancelAnimationFrame(this.#bucle);
    this.#voz?.detener();
    this.#observadorAR.disconnect();
    this.#teclado.desconectar();
    this.app.camara.detener();
    this.app.audio.detener();
    this.app.audio.reanudar(); // por si se sale estando en pausa
  }

  /** @param {string} id @param {string} dificultad */
  async #cargar(id, dificultad) {
    try {
      const cancion = await this.app.cancion(id);
      if (!cancion.dificultades[dificultad]) throw new Error(`La canción no tiene la dificultad "${dificultad}".`);
      this.#cancion = cancion;
      this.#el('.titulo-partida').textContent = cancion.titulo;
      // La música y la cámara se preparan a la vez.
      const [buffer, avisoCamara] = await Promise.all([
        this.app.audio.prepararCancion(cancion, this.app.carpetaCanciones),
        this.#encenderCamara(),
      ]);
      this.#buffer = buffer;
      if (!this.isConnected) return;
      this.#encenderVoz();
      const formas = [
        'pulsa Espacio o el botón',
        ...(this.#conCamara ? ['levanta las dos manos por encima de la zona'] : []),
        ...(this.#voz ? ['di «empezar»'] : []),
      ];
      const comoEmpezar = `Para empezar, ${formas.join(', ').replace(/, ([^,]*)$/, ' o $1')}.`;
      const texto = this.#conCamara
        ? `Pon las manos a la altura del pecho: en la imagen verás en qué carril estás. ${comoEmpezar}`
        : `${avisoCamara}${comoEmpezar}`;
      this.#mostrarCapa('Todo listo', texto, [
        ['empezar', 'Empezar'],
        ['salir', 'Elegir otra canción'],
      ]);
      this.#estado = 'esperando';
    } catch (error) {
      console.error(error);
      const mensaje = error instanceof Error ? error.message : String(error);
      // Errores de partitura: se muestran tal cual (dicen qué nota falla). El resto, en lenguaje llano.
      const texto = mensaje.startsWith('Partitura no válida') || mensaje.startsWith('La canción no tiene')
        ? mensaje
        : 'No se ha encontrado esta canción. Si la grabaste en el editor, recuerda que solo dura hasta recargar la página: descárgala y añádela a «canciones».';
      this.#mostrarCapa('No se pudo cargar la canción', texto, [
        ['salir', 'Volver a las canciones'],
      ]);
    }
  }

  /**
   * Enciende la cámara si está activada en Ajustes.
   * @returns {Promise<string>} Aviso para el jugador si no se ha podido (o '').
   */
  async #encenderCamara() {
    const ajustes = this.app.ajustes.datos;
    if (!ajustes.usarCamara) return '';
    const panel = this.#el('.panel-camara');
    panel.hidden = false;
    this.#el('.estado-camara').textContent = 'Encendiendo la cámara…';
    this.app.camara.configurar(ajustes);
    try {
      await this.app.camara.iniciar(/** @type {any} */ (this.querySelector('tb-camara')).video);
      if (!this.isConnected) {
        this.app.camara.detener();
        return '';
      }
      this.#conCamara = true;
      this.#el('.estado-camara').textContent = '';
      if (ajustes.vistaAR) this.#activarAR();
      return '';
    } catch {
      panel.hidden = true;
      return `No se pudo usar la cámara (${this.app.camara.error}); puedes jugar con el teclado. `;
    }
  }

  /**
   * Realidad aumentada: la imagen de la cámara ocupa el fondo y la pista se
   * coloca encima, con los carriles exactamente sobre la zona de juego. Así
   * las notas caen justo donde el jugador tiene que poner las manos.
   */
  #activarAR() {
    this.#modoAR = true;
    this.#el('.partida').classList.add('modo-ar');
    const pista = /** @type {import('../componentes/tb-pista.js').TbPista} */ (this.querySelector('tb-pista'));
    pista.transparente = true;
    /** @type {any} */ (this.querySelector('tb-camara')).sinRejilla = true;
    this.#observadorAR.observe(this.#el('.area-juego'));
    this.#ajustarAR();
  }

  /** Coloca la imagen (sin deformarla) y alinea la pista con la zona de juego. */
  #ajustarAR() {
    if (!this.#modoAR) return;
    const area = this.#el('.area-juego');
    const camara = /** @type {HTMLElement & { video: HTMLVideoElement }} */ (this.querySelector('tb-camara'));
    const proporcion = camara.video.videoWidth / camara.video.videoHeight || 4 / 3;
    const ancho = Math.min(area.clientWidth, area.clientHeight * proporcion);
    const alto = ancho / proporcion;
    const izquierda = (area.clientWidth - ancho) / 2;
    const arriba = (area.clientHeight - alto) / 2;
    Object.assign(camara.style, { width: `${ancho}px`, height: `${alto}px`, left: `${izquierda}px`, top: `${arriba}px` });
    const z = this.app.camara.zona.zona;
    /** @type {import('../componentes/tb-pista.js').TbPista} */ (this.querySelector('tb-pista')).geometria = {
      x0: izquierda + z.izquierda * ancho,
      ancho: (z.derecha - z.izquierda) * ancho,
      // La línea, a la altura a la que se suelen poner las manos dentro de la zona.
      yLinea: arriba + (z.arriba + (z.abajo - z.arriba) * 0.55) * alto,
    };
  }

  /** Órdenes de voz, si están activadas en Ajustes y el navegador las admite. */
  #encenderVoz() {
    if (!this.app.ajustes.datos.usarVoz || !vozDisponible() || this.#voz) return;
    const voz = new EntradaVoz();
    voz.permitidas = ['empezar', 'pausa', 'continuar', 'reiniciar', 'salir'];
    voz.addEventListener('orden', (e) => {
      const { orden, texto } = /** @type {CustomEvent} */ (e).detail;
      this.#el('.texto-voz').textContent = `«${texto.trim()}»`;
      if (orden === 'empezar' && this.#estado === 'esperando') this.#empezar();
      else if (orden === 'pausa' && this.#estado === 'jugando') this.#pausar('Pausa por voz.');
      else if (orden === 'continuar' && this.#estado === 'pausa') this.#continuar();
      else if (orden === 'reiniciar' && this.#estado === 'pausa') this.#empezar();
      else if (orden === 'salir' && this.#estado !== 'jugando') this.app.ir('/canciones');
    });
    voz.addEventListener('estado', (e) => {
      if (/** @type {CustomEvent} */ (e).detail === 'error') {
        this.#el('.texto-voz').textContent = 'Sin permiso para el micrófono';
      }
    });
    if (voz.iniciar()) {
      this.#voz = voz;
      this.#el('.indicador-voz').hidden = false;
    }
  }

  /** Teclado y cámara a la vez: por cada mano, manda la tecla si hay una pulsada. */
  #combinarManos() {
    const teclas = this.#teclado.estado;
    const camara = this.#conCamara ? this.app.camara.estado : { i: null, d: null };
    this.#partida?.ponerManos({ i: teclas.i ?? camara.i, d: teclas.d ?? camara.d });
  }

  async #empezar() {
    // Solo desde "esperando" o "pausa" (Reiniciar). Evita arrancar dos veces si
    // Espacio dispara a la vez el atajo y el clic del botón con el foco.
    if (!this.#cancion || !this.#buffer || (this.#estado !== 'esperando' && this.#estado !== 'pausa')) return;
    this.#estado = 'cargando';
    const audio = this.app.audio;
    await audio.desbloquear();
    cancelAnimationFrame(this.#bucle);

    const partida = new Partida({
      cancion: this.#cancion,
      dificultad: this.parametros.dificultad,
      reloj: audio,
      // La cámara ve la mano con algo de retraso: el juez lo compensa.
      latenciaEntrada: this.#conCamara ? this.app.ajustes.datos.latenciaCamara : 0,
    });
    partida.addEventListener('juzgada', (e) => this.#alJuzgar(/** @type {CustomEvent} */ (e).detail));
    partida.addEventListener('fin', (e) => this.#alTerminar(/** @type {CustomEvent} */ (e).detail.resumen));
    this.#partida = partida;

    const pista = /** @type {import('../componentes/tb-pista.js').TbPista} */ (this.querySelector('tb-pista'));
    pista.notas = partida.notas;
    pista.pulso = segundosPorPulso(this.#cancion.bpm);
    pista.setAttribute('antelacion', String(this.app.ajustes.datos.antelacion));
    pista.reiniciar();
    this.#puntosVistos = 0;
    this.#el('.dato-puntos').textContent = '0';
    this.#el('.combo-aviso').textContent = '';
    this.#actualizarMarcador(partida.puntuacion.resumen);

    this.#teclado.conectar();
    this.#combinarManos();
    audio.reproducir(this.#buffer, RETARDO_INICIO);
    this.#ocultarCapa();
    this.#estado = 'jugando';
    if (audio.contexto.state === 'suspended') await audio.reanudar(); // si se reinicia desde la pausa

    this.#ultimaManoVista = performance.now();
    let anterior = performance.now();
    const fotograma = () => {
      const ahora = performance.now();
      this.#subirPuntos((ahora - anterior) / 1000);
      anterior = ahora;
      const { t } = partida.fotograma();
      pista.dibujar(t, partida.manos, this.#conCamara ? this.#puntos : null);
      if (this.#estado === 'jugando' || this.#estado === 'pausa') this.#bucle = requestAnimationFrame(fotograma);
    };
    this.#bucle = requestAnimationFrame(fotograma);
  }

  /** @param {import('../motor/partida.js').DetalleJuzgada} detalle */
  #alJuzgar({ juicio, puntos, resumen, subeNivel, premio, comboRoto }) {
    const sacudir = comboRoto >= COMBO_IMPORTANTE;
    // Suena al acertar la cabeza (en el pulso de la nota); al terminar de mantener, otra vez.
    if (juicio.calificacion !== 'fallo') {
      const cuando = juicio.tipo === 'cola' ? juicio.nota.tiempo + juicio.nota.duracion : juicio.nota.tiempo;
      this.app.audio.tocarAcierto(juicio.nota.carril, cuando, juicio.calificacion === 'perfecto');
      if (subeNivel || premio) this.app.audio.tocarSubida(cuando);
    }
    if (sacudir) this.app.audio.tocarRotura();
    /** @type {import('../componentes/tb-pista.js').TbPista} */ (this.querySelector('tb-pista'))
      .marcar(juicio, { puntos, multiplicador: resumen.multiplicador, subeNivel, sacudir });
    this.#actualizarMarcador(resumen);
    this.#animarCombo({ acierto: juicio.calificacion !== 'fallo', subeNivel });
    if (premio) this.#avisar(`¡Racha de ${resumen.combo}! +${numero(premio)}`);
    else if (subeNivel) this.#avisar(`¡Puntos ×${resumen.multiplicador}!`);
    else if (sacudir) this.#avisar(`Combo de ${comboRoto} perdido`, true);
    // Pausa automática: se ha fallado una nota y hace rato que la cámara no ve manos.
    const teclas = this.#teclado.estado;
    if (
      juicio.calificacion === 'fallo' && this.#conCamara &&
      teclas.i === null && teclas.d === null &&
      performance.now() - this.#ultimaManoVista > PAUSA_SIN_MANOS
    ) {
      this.#pausar('No veo tus manos. Vuelve a ponerte delante de la cámara.');
    }
  }

  /** @param {import('../motor/puntuacion.js').Resumen} r */
  #actualizarMarcador(r) {
    this.#puntosReales = r.puntos; // se escriben en #subirPuntos
    this.#el('.dato-combo').textContent = String(r.combo);
    this.#el('.dato-multiplicador').textContent = r.multiplicador > 1 ? `×${r.multiplicador}` : '';
    this.#el('.dato-precision').textContent = porcentaje(r.precision);

    const nivel = nivelCombo(r.combo);
    this.#el('.mosaico-partida').dataset.nivel = String(nivel.multiplicador);
    this.#el('.combo-numero').textContent = String(r.combo);
    this.#el('.combo-multiplicador').textContent = `×${nivel.multiplicador}`;
    this.#el('.combo-relleno').style.transform = `scaleX(${nivel.progreso})`;
    this.#el('.combo-siguiente').textContent = nivel.siguiente === null
      ? '¡Nivel máximo!'
      : `${nivel.faltan} más para ×${nivel.siguiente}`;
    this.#el('.panel-combo').classList.toggle('con-multiplicador', nivel.multiplicador > 1);
  }

  /** El marcador sube contando hasta los puntos reales. @param {number} dt */
  #subirPuntos(dt) {
    if (this.#puntosVistos === this.#puntosReales) return;
    const falta = this.#puntosReales - this.#puntosVistos;
    this.#puntosVistos = movimientoReducido() || falta < 5
      ? this.#puntosReales
      : this.#puntosVistos + falta * (1 - Math.exp(-dt / SUAVIZADO_PUNTOS));
    this.#el('.dato-puntos').textContent = numero(Math.round(this.#puntosVistos));
  }

  /** Golpe de tamaño en el combo, y más grande en el multiplicador si sube. @param {{ acierto: boolean, subeNivel: boolean }} que */
  #animarCombo({ acierto, subeNivel }) {
    if (!acierto || movimientoReducido()) return;
    const golpe = (/** @type {string} */ selector, /** @type {number} */ escala, /** @type {number} */ duration) =>
      this.#el(selector).animate([{ transform: `scale(${escala})` }, { transform: 'scale(1)' }], { duration, easing: 'ease-out' });
    golpe('.combo-numero', 1.18, 140);
    if (subeNivel) {
      golpe('.combo-multiplicador', 1.6, 380);
      golpe('.dato-multiplicador', 1.6, 380);
    }
  }

  /** Aviso breve bajo el combo. @param {string} texto @param {boolean} [malo] */
  #avisar(texto, malo = false) {
    const aviso = this.#el('.combo-aviso');
    aviso.textContent = texto;
    aviso.classList.toggle('malo', malo);
    for (const animacion of aviso.getAnimations()) animacion.cancel();
    // Opacidad, no movimiento: también vale con movimiento reducido.
    aviso.animate([{ opacity: 1 }, { opacity: 1, offset: 0.8 }, { opacity: 0 }], { duration: 1600, fill: 'forwards' });
  }

  /** @param {import('../motor/puntuacion.js').Resumen} resumen */
  #alTerminar(resumen) {
    this.#estado = 'fin';
    cancelAnimationFrame(this.#bucle);
    const cancion = /** @type {import('../motor/partitura.js').Cancion} */ (this.#cancion);
    const { dificultad } = this.parametros;
    const nuevoRecord = this.app.records.guardar(cancion.id, dificultad, resumen);
    this.app.ultimoResultado = { cancion, dificultad, resumen, nuevoRecord };
    this.app.ir('/resultados');
  }

  /** @param {string} [motivo] Texto que explica por qué se ha pausado. */
  async #pausar(motivo = '') {
    if (this.#estado !== 'jugando') return;
    this.#estado = 'pausa';
    await this.app.audio.pausar();
    this.#mostrarCapa('Pausa', motivo, [
      ['continuar', 'Continuar'],
      ['reiniciar', 'Reiniciar'],
      ['salir', 'Salir'],
    ]);
  }

  async #continuar() {
    if (this.#estado !== 'pausa') return;
    this.#ocultarCapa();
    this.#estado = 'jugando';
    this.#ultimaManoVista = performance.now();
    await this.app.audio.reanudar();
  }

  /** @param {KeyboardEvent} e */
  #alPulsarTecla(e) {
    if (e.code === 'Escape') {
      e.preventDefault();
      if (this.#estado === 'jugando') this.#pausar();
      else if (this.#estado === 'pausa') this.#continuar();
    } else if (e.code === 'Space' && this.#estado === 'esperando' && !e.repeat) {
      e.preventDefault();
      this.#empezar();
    }
  }

  /** @param {string} titulo @param {string} texto @param {[string, string][]} botones */
  #mostrarCapa(titulo, texto, botones) {
    const capa = this.#el('.capa');
    this.#el('#titulo-capa').textContent = titulo;
    this.#el('.capa-texto').textContent = texto;
    this.#el('.capa-botones').innerHTML = botones
      .map(([accion, etiqueta], i) => `<button class="boton${i === 0 ? ' boton-principal' : ''}" type="button" data-accion="${accion}">${etiqueta}</button>`)
      .join('');
    capa.hidden = false;
    this.#fondoInerte(true);
    this.#el('.capa-ayuda-mano').hidden = !this.#conCamara;
    /** @type {HTMLElement | null} */ (capa.querySelector('button'))?.focus();
  }

  /**
   * Con la capa abierta (diálogo modal), lo de detrás no se puede enfocar ni
   * pulsar: el foco del teclado no se escapa del diálogo.
   * @param {boolean} inerte
   */
  #fondoInerte(inerte) {
    for (const selector of ['.marcador', '.area-juego', '.teclas-partida']) this.#el(selector).inert = inerte;
  }

  #ocultarCapa() {
    this.#el('.capa').hidden = true;
    this.#fondoInerte(false);
    /** @type {any} */ (this.querySelector('tb-cursor-mano')).mover(null);
    // El foco sale de la capa para que las teclas no activen botones ocultos.
    /** @type {HTMLElement} */ (document.activeElement)?.blur?.();
  }
}

customElements.define('tb-vista-partida', VistaPartida);
