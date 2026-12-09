// @ts-check
/**
 * <tb-pista>: la pista de 4 carriles, dibujada en un <canvas>.
 *
 * Es un componente "tonto": no lleva el tiempo ni juzga nada. Quien lo usa
 * le pasa las notas (`notas`) y en cada fotograma llama a
 * `dibujar(t, manos, puntos)`. Para los efectos de acierto/fallo, `marcar(juicio)`.
 *
 * Posición de una nota (docs/DISEÑO.md §5.7):
 *     y = yLinea − (tNota − t) / antelacion × yLinea
 * Con `antelacion` = segundos que tarda una nota en bajar desde arriba.
 *
 * Accesibilidad: las manos se distinguen por color **y** por forma (la mano
 * izquierda tiene el pulgar a la derecha, como cuando miras el dorso de tu
 * mano izquierda) **y** por la letra I / D.
 *
 * Atributos (y propiedades equivalentes), con su valor por defecto:
 * - `antelacion` (número, `2`): segundos que tarda una nota en bajar.
 * - `transparente` (booleano, `false`): carriles sin relleno, solo con bordes,
 *   para dibujar la pista encima de la imagen de la cámara (realidad aumentada).
 *
 * Propiedades: `notas` (`[]`), `pulso` (`0` = sin líneas de pulso) y
 * `geometria` (`null` = pista centrada; o { x0, ancho, yLinea } en píxeles para
 * alinear los carriles con la zona de juego de la cámara).
 *
 * Métodos: `dibujar(t, manos, puntos)`, `marcar(juicio, extra)`, `reiniciar()`.
 *
 * Efectos: solo colores planos (sin brillos ni degradados). Con movimiento
 * reducido quedan los textos y desaparecen fichas, rebotes y sacudida.
 * Evento: `marcada` → { juicio } cada vez que se muestra una calificación.
 * Variables CSS: --color-izquierda, --color-derecha, --color-texto, --color-fondo,
 * --color-carril, --color-carril-2, --color-acento, --color-acierto,
 * --color-texto-suave, --color-error.
 */

/** @typedef {import('../motor/partitura.js').Nota} Nota */
/** @typedef {import('../motor/juez.js').Juicio} Juicio */
/** @typedef {import('../motor/juez.js').EstadoManos} EstadoManos */
/**
 * Posición real de cada mano en la pista: `u` de 0 (borde izquierdo de la
 * zona de juego) a 1 (borde derecho); `dentro` = está a una altura que cuenta.
 * @typedef {{ i: { u: number, dentro: boolean } | null, d: { u: number, dentro: boolean } | null }} PuntosManos
 */

/**
 * Datos opcionales de `marcar()` para los efectos.
 * @typedef {object} ExtraMarca
 * @property {number} [puntos] Puntos ganados: se muestran como «+600».
 * @property {number} [multiplicador] Cuanto mayor, más fichas saltan.
 * @property {boolean} [subeNivel] Acaba de subir el multiplicador: salta toda la línea.
 * @property {boolean} [sacudir] Se ha roto un combo importante: la pista tiembla.
 */

/**
 * Ficha que salta al acertar (posición y velocidad en píxeles, tiempo en segundos).
 * @typedef {{ x: number, y: number, vx: number, vy: number, giro: number, vGiro: number, lado: number, color: string, vida: number, total: number }} Particula
 */

const CARRILES = 4;
/** Altura de la línea de juicio (proporción del alto). */
const LINEA = 0.84;
/** Duración de los textos de calificación (ms). */
const DURACION_EFECTO = 650;
/** Duración del rebote del hueco al acertar (ms). */
const DURACION_REBOTE = 200;
/** Duración del aviso de la línea al subir de multiplicador (ms). */
const DURACION_SUBIDA = 500;
/** Sacudida al romper un combo: duración (ms) y amplitud (px). */
const DURACION_SACUDIDA = 260;
const AMPLITUD_SACUDIDA = 7;
/** Fichas según la calificación (se suman las del multiplicador). */
const FICHAS = { perfecto: 10, bien: 6, justo: 3, fallo: 0 };
/** Tope de fichas a la vez, para que no baje el rendimiento. */
const MAXIMO_PARTICULAS = 160;
const GRAVEDAD = 1300;
/**
 * Constante de tiempo (s) con la que la mano de la línea se desliza hasta su
 * carril nuevo. Pequeña: se ve fluido pero sin ir "por detrás" de la mano.
 */
const DESLIZAMIENTO = 0.07;
/** Constante de tiempo (s) del punto de posición real (solo suaviza los saltos de 30 fps). */
const SUAVIZADO_PUNTO = 0.03;

const TEXTOS = /** @type {const} */ ({ perfecto: '¡Perfecto!', bien: 'Bien', justo: 'Justo', fallo: 'Fallo' });

export class TbPista extends HTMLElement {
  /** @type {Nota[]} */
  notas = [];
  /**
   * Posición de la pista en píxeles; `null` = centrada automáticamente.
   * @type {{ x0: number, ancho: number, yLinea: number } | null}
   */
  geometria = null;
  /** Segundos de un pulso (para las líneas de compás). 0 = sin líneas. */
  pulso = 0;
  /** Ids de notas acertadas (dejan de dibujarse). @type {Set<number>} */
  #acertadas = new Set();
  /** Notas de mantener cuya cabeza se acertó y que aún no han terminado. @type {Set<number>} */
  #manteniendo = new Set();
  /** @type {{ carril: number, calificacion: keyof TEXTOS, mano: 'i' | 'd', inicio: number, extra: ExtraMarca, lanzado: boolean }[]} */
  #efectos = [];
  /** @type {Particula[]} */
  #particulas = [];
  /** Inicio (performance.now) de la última subida de nivel y de la última sacudida. */
  #inicioSubida = -Infinity;
  #inicioSacudida = -Infinity;
  #lienzo = document.createElement('canvas');
  #ctx = /** @type {CanvasRenderingContext2D} */ (this.#lienzo.getContext('2d'));
  #ancho = 0;
  #alto = 0;
  #colores = {
    i: '#69a5d8', d: '#e59a5c', texto: '#f2eee6', fondo: '#17191e',
    carril: '#20232a', carril2: '#272b33', acento: '#e6c36a',
  };
  /** Color del texto de cada calificación. */
  #coloresCalificacion = { perfecto: '#e6c36a', bien: '#8fc7a3', justo: '#c0c5ce', fallo: '#ee8c8c' };
  #movimientoReducido = matchMedia('(prefers-reduced-motion: reduce)');
  /** Lo que se está mostrando de cada mano en la línea: posición en carriles (fraccionaria) y opacidad. */
  #mostradas = {
    i: { x: 0, desplazamiento: 0, alfa: 0 },
    d: { x: 0, desplazamiento: 0, alfa: 0 },
  };
  /** Punto de posición real mostrado (0–1 en la anchura de la pista). */
  #puntosMostrados = { i: /** @type {number | null} */ (null), d: /** @type {number | null} */ (null) };
  #ultimoInstante = 0;
  #observador = new ResizeObserver(() => this.#ajustarTamano());

  constructor() {
    super();
    const sombra = this.attachShadow({ mode: 'open' });
    const estilo = document.createElement('style');
    estilo.textContent = ':host{display:block;position:relative;min-height:240px}canvas{position:absolute;inset:0;width:100%;height:100%}';
    this.#lienzo.setAttribute('role', 'img');
    this.#lienzo.setAttribute('aria-label', 'Pista de notas');
    sombra.append(estilo, this.#lienzo);
  }

  get antelacion() {
    const valor = Number(this.getAttribute('antelacion'));
    return valor > 0 ? valor : 2;
  }

  set antelacion(valor) {
    this.setAttribute('antelacion', String(valor));
  }

  get transparente() {
    return this.hasAttribute('transparente');
  }

  set transparente(valor) {
    this.toggleAttribute('transparente', Boolean(valor));
  }

  connectedCallback() {
    const css = getComputedStyle(this);
    const leer = (/** @type {string} */ nombre, /** @type {string} */ porDefecto) =>
      css.getPropertyValue(nombre).trim() || porDefecto;
    this.#colores = {
      i: leer('--color-izquierda', this.#colores.i),
      d: leer('--color-derecha', this.#colores.d),
      texto: leer('--color-texto', this.#colores.texto),
      fondo: leer('--color-fondo', this.#colores.fondo),
      carril: leer('--color-carril', this.#colores.carril),
      carril2: leer('--color-carril-2', this.#colores.carril2),
      acento: leer('--color-acento', this.#colores.acento),
    };
    this.#coloresCalificacion = {
      perfecto: this.#colores.acento,
      bien: leer('--color-acierto', this.#coloresCalificacion.bien),
      justo: leer('--color-texto-suave', this.#coloresCalificacion.justo),
      fallo: leer('--color-error', this.#coloresCalificacion.fallo),
    };
    this.#observador.observe(this);
    this.#ajustarTamano();
  }

  disconnectedCallback() {
    this.#observador.disconnect();
  }

  /** Vuelve a empezar (al repetir la canción). */
  reiniciar() {
    this.#acertadas.clear();
    this.#manteniendo.clear();
    this.#efectos = [];
    this.#particulas = [];
    this.#inicioSubida = -Infinity;
    this.#inicioSacudida = -Infinity;
  }

  /**
   * Muestra el resultado de una nota.
   * @param {Juicio} juicio
   * @param {ExtraMarca} [extra] Puntos y efectos del combo.
   */
  marcar(juicio, extra = {}) {
    const { nota } = juicio;
    if (juicio.tipo === 'cola') {
      this.#manteniendo.delete(nota.id);
      this.#acertadas.add(nota.id);
    } else if (juicio.calificacion !== 'fallo') {
      // Una nota de mantener acertada sigue en pantalla: se ve su cola consumiéndose.
      (nota.duracion > 0 ? this.#manteniendo : this.#acertadas).add(nota.id);
    }
    const ahora = performance.now();
    if (extra.subeNivel) this.#inicioSubida = ahora;
    if (extra.sacudir) this.#inicioSacudida = ahora;
    this.#efectos.push({
      carril: juicio.nota.carril,
      calificacion: juicio.calificacion,
      mano: juicio.nota.mano,
      inicio: ahora,
      extra,
      lanzado: false,
    });
    this.dispatchEvent(new CustomEvent('marcada', { detail: { juicio } }));
  }

  /**
   * Lanza fichas hacia arriba desde un punto.
   * @param {number} x @param {number} y @param {number} cantidad
   * @param {string[]} colores @param {number} fuerza Velocidad máxima (px/s).
   */
  #lanzarFichas(x, y, cantidad, colores, fuerza) {
    const libres = MAXIMO_PARTICULAS - this.#particulas.length;
    for (let k = 0; k < Math.min(cantidad, libres); k++) {
      const angulo = -Math.PI / 2 + (Math.random() - 0.5) * 2.2;
      const velocidad = fuerza * (0.45 + Math.random() * 0.55);
      const total = 0.4 + Math.random() * 0.25;
      this.#particulas.push({
        x, y, total,
        vx: Math.cos(angulo) * velocidad,
        vy: Math.sin(angulo) * velocidad,
        giro: Math.random() * Math.PI,
        vGiro: (Math.random() - 0.5) * 16,
        lado: 5 + Math.random() * 6,
        color: colores[k % colores.length],
        vida: total,
      });
    }
  }

  /** Mueve y dibuja las fichas; encogen hasta desaparecer. @param {number} dt */
  #dibujarFichas(dt) {
    const ctx = this.#ctx;
    for (const p of this.#particulas) {
      p.vida -= dt;
      p.vy += GRAVEDAD * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.giro += p.vGiro * dt;
      if (p.vida <= 0) continue;
      const lado = p.lado * Math.min(1, (p.vida / p.total) * 2);
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.giro);
      ctx.fillStyle = p.color;
      ctx.fillRect(-lado / 2, -lado / 2, lado, lado);
      ctx.restore();
    }
    this.#particulas = this.#particulas.filter((p) => p.vida > 0);
  }

  /** Lienzo a la resolución real de la pantalla (nítido en pantallas HiDPI). */
  #ajustarTamano() {
    const escala = window.devicePixelRatio || 1;
    this.#ancho = this.clientWidth;
    this.#alto = this.clientHeight;
    this.#lienzo.width = Math.round(this.#ancho * escala);
    this.#lienzo.height = Math.round(this.#alto * escala);
    this.#ctx.setTransform(escala, 0, 0, escala, 0, 0);
  }

  /**
   * Dibuja la pista en el instante `t` de la canción.
   * @param {number} t
   * @param {EstadoManos} manos Carril registrado de cada mano.
   * @param {PuntosManos | null} [puntos] Posición real de cada mano (solo con cámara).
   */
  dibujar(t, manos, puntos = null) {
    const ctx = this.#ctx;
    const ancho = this.#ancho;
    const alto = this.#alto;
    if (!ancho || !alto) return;
    ctx.clearRect(0, 0, ancho, alto);

    // Tiempo real entre dibujos, para las transiciones (independiente de la canción).
    const ahora = performance.now();
    const dt = this.#ultimoInstante ? Math.min(0.1, (ahora - this.#ultimoInstante) / 1000) : 0;
    this.#ultimoInstante = ahora;
    const reducido =
      this.#movimientoReducido.matches || document.documentElement.classList.contains('reducir-movimiento');
    /** Fracción del camino que se recorre en este fotograma (suavizado exponencial). */
    const avanzar = (/** @type {number} */ tau) => (reducido ? 1 : 1 - Math.exp(-dt / tau));

    // Pista centrada, como mucho 0,8 veces el alto de ancho.
    const g = this.geometria;
    const anchoPista = g ? g.ancho : Math.min(ancho - 16, alto * 0.8);
    const x0 = g ? g.x0 : (ancho - anchoPista) / 2;
    const anchoCarril = anchoPista / CARRILES;
    const yLinea = g ? g.yLinea : alto * LINEA;
    const velocidad = yLinea / this.antelacion; // píxeles por segundo
    const centro = (/** @type {number} */ c) => x0 + anchoCarril * (c + 0.5);
    const tam = Math.min(anchoCarril * 0.62, 64);

    // Lo nuevo desde el último dibujo: aquí ya se sabe dónde está cada carril.
    for (const efecto of this.#efectos) {
      if (efecto.lanzado) continue;
      efecto.lanzado = true;
      if (reducido || efecto.calificacion === 'fallo') continue;
      const color = this.#colores[efecto.mano];
      const extras = ((efecto.extra.multiplicador ?? 1) - 1) * 2;
      const colores = efecto.calificacion === 'perfecto' ? [color, this.#colores.acento] : [color];
      this.#lanzarFichas(centro(efecto.carril), yLinea, FICHAS[efecto.calificacion] + extras, colores, tam * 8);
      if (efecto.extra.subeNivel) {
        const todos = [this.#colores.i, this.#colores.d, this.#colores.acento];
        for (let c = 0; c < CARRILES; c++) this.#lanzarFichas(centro(c), yLinea, 10, todos, tam * 11);
      }
    }
    if (reducido) this.#particulas = [];

    // Sacudida: solo horizontal, corta y amortiguada. En realidad aumentada no,
    // porque los carriles tienen que seguir encima de la zona de la cámara.
    const avanceSacudida = (ahora - this.#inicioSacudida) / DURACION_SACUDIDA;
    const sacudida = !reducido && !this.transparente && avanceSacudida < 1
      ? Math.sin(avanceSacudida * Math.PI * 5) * AMPLITUD_SACUDIDA * (1 - avanceSacudida)
      : 0;
    ctx.save();
    ctx.translate(sacudida, 0);

    // Carriles: con relleno, o solo bordes si la pista va sobre la cámara.
    if (this.transparente) {
      ctx.strokeStyle = 'rgba(255,255,255,0.55)';
      ctx.lineWidth = 2;
      for (let c = 0; c <= CARRILES; c++) {
        ctx.beginPath();
        ctx.moveTo(x0 + c * anchoCarril, 0);
        ctx.lineTo(x0 + c * anchoCarril, alto);
        ctx.stroke();
      }
    } else {
      for (let c = 0; c < CARRILES; c++) {
        ctx.fillStyle = c % 2 ? this.#colores.carril : this.#colores.carril2;
        ctx.fillRect(x0 + c * anchoCarril, 0, anchoCarril, alto);
      }
    }

    // Líneas de pulso: ayudan a leer el ritmo. Cada 4 pulsos, más marcada.
    if (this.pulso > 0) {
      const primero = Math.ceil((t - 0.5) / this.pulso);
      for (let k = primero; k * this.pulso <= t + this.antelacion; k++) {
        const y = yLinea - (k * this.pulso - t) * velocidad;
        ctx.fillStyle = k % 4 === 0 ? 'rgba(255,255,255,0.16)' : 'rgba(255,255,255,0.06)';
        ctx.fillRect(x0, y - 1, anchoPista, k % 4 === 0 ? 2 : 1);
      }
    }

    // Línea de juicio y huecos
    // La línea se pone amarilla y gruesa un momento al subir de multiplicador.
    const avanceSubida = (ahora - this.#inicioSubida) / DURACION_SUBIDA;
    const subiendo = avanceSubida < 1;
    const grosor = subiendo && !reducido ? 3 + 9 * (1 - avanceSubida) : 3;
    ctx.fillStyle = subiendo ? this.#colores.acento : 'rgba(255,255,255,0.5)';
    ctx.fillRect(x0, yLinea - grosor / 2, anchoPista, grosor);
    for (let c = 0; c < CARRILES; c++) {
      // El hueco crece y vuelve a su sitio cuando se acierta en él.
      const acierto = this.#efectos.findLast((e) => e.carril === c && e.calificacion !== 'fallo');
      const avance = acierto ? (ahora - acierto.inicio) / DURACION_REBOTE : 1;
      const rebote = reducido || avance >= 1 ? 0 : 1 - avance;
      ctx.beginPath();
      ctx.arc(centro(c), yLinea, tam * (0.72 + 0.22 * rebote), 0, Math.PI * 2);
      ctx.strokeStyle = rebote && acierto ? this.#colores[acierto.mano] : 'rgba(255,255,255,0.28)';
      ctx.lineWidth = 2 + 5 * rebote;
      ctx.stroke();
    }

    // Carril registrado de cada mano: la mano y su franja se **deslizan** hasta
    // el carril nuevo en vez de saltar, y aparecen/desaparecen con un fundido.
    for (const mano of /** @type {const} */ (['i', 'd'])) {
      const m = this.#mostradas[mano];
      const carril = manos[mano];
      const ambas = manos.i !== null && manos.i === manos.d;
      const desplazamiento = ambas ? (mano === 'i' ? -0.18 : 0.18) : 0;
      if (carril !== null) {
        if (m.alfa < 0.02) {
          // Estaba oculta: aparece directamente en su carril, sin cruzar la pista.
          m.x = carril;
          m.desplazamiento = desplazamiento;
        }
        m.x += (carril - m.x) * avanzar(DESLIZAMIENTO);
        m.desplazamiento += (desplazamiento - m.desplazamiento) * avanzar(DESLIZAMIENTO);
        m.alfa += (1 - m.alfa) * avanzar(0.06);
      } else {
        m.alfa -= m.alfa * avanzar(0.08);
      }
      if (m.alfa < 0.02) continue;
      ctx.globalAlpha = 0.28 * m.alfa;
      ctx.fillStyle = this.#colores[mano];
      ctx.fillRect(x0 + m.x * anchoCarril, yLinea, anchoCarril, alto - yLinea);
      ctx.globalAlpha = 0.9 * m.alfa;
      const x = x0 + anchoCarril * (m.x + 0.5 + m.desplazamiento);
      dibujarMano(ctx, x, yLinea, tam * 0.85, mano, this.#colores[mano], this.#colores.fondo);
      ctx.globalAlpha = 1;
    }

    // Notas: de la más lejana a la más cercana, para que la cercana quede encima.
    for (let k = this.notas.length - 1; k >= 0; k--) {
      const nota = this.notas[k];
      if (this.#acertadas.has(nota.id)) continue;
      const y = yLinea - (nota.tiempo - t) * velocidad;
      const yFinal = y - nota.duracion * velocidad;
      if (yFinal > alto + tam || y < -tam) continue;
      if (this.#manteniendo.has(nota.id)) {
        // Cola de una nota que se está manteniendo: de la línea hacia arriba,
        // brillante si la mano sigue en el carril y apagada si se ha ido.
        const sigue = manos[nota.mano] === nota.carril;
        ctx.globalAlpha = sigue ? 0.9 : 0.3;
        ctx.fillStyle = this.#colores[nota.mano];
        const arriba = Math.min(yFinal, yLinea);
        ctx.fillRect(centro(nota.carril) - tam * 0.22, arriba, tam * 0.44, Math.max(0, yLinea - arriba));
        ctx.globalAlpha = 1;
        continue;
      }
      const pasada = nota.tiempo < t - 0.1;
      ctx.globalAlpha = pasada ? Math.max(0, 0.45 - (t - nota.tiempo)) : 1;
      if (nota.duracion > 0) {
        ctx.fillStyle = this.#colores[nota.mano];
        ctx.globalAlpha *= 0.45;
        ctx.fillRect(centro(nota.carril) - tam * 0.18, yFinal, tam * 0.36, y - yFinal);
        ctx.globalAlpha = pasada ? Math.max(0, 0.45 - (t - nota.tiempo)) : 1;
      }
      dibujarMano(ctx, centro(nota.carril), y, tam, nota.mano, this.#colores[nota.mano], this.#colores.fondo);
      ctx.globalAlpha = 1;
    }

    // Punto en la línea: dónde ve la cámara la mano **ahora mismo**, aunque
    // todavía no haya cambiado de carril. Relleno = cuenta; hueco = fuera de la
    // zona (demasiado alta o baja).
    const radio = Math.max(6, tam * 0.13);
    for (const mano of /** @type {const} */ (['i', 'd'])) {
      const p = puntos?.[mano] ?? null;
      if (!p) {
        this.#puntosMostrados[mano] = null;
        continue;
      }
      const anterior = this.#puntosMostrados[mano];
      const u = anterior === null ? p.u : anterior + (p.u - anterior) * avanzar(SUAVIZADO_PUNTO);
      this.#puntosMostrados[mano] = u;
      const margen = anchoCarril * 0.35;
      const x = Math.min(x0 + anchoPista + margen, Math.max(x0 - margen, x0 + u * anchoPista));
      ctx.beginPath();
      ctx.arc(x, yLinea, radio, 0, Math.PI * 2);
      // Borde claro / fondo oscuro: se ve aunque esté encima de la mano del mismo color.
      ctx.fillStyle = p.dentro ? this.#colores[mano] : this.#colores.fondo;
      ctx.fill();
      ctx.lineWidth = p.dentro ? 2.5 : 3;
      ctx.strokeStyle = p.dentro ? this.#colores.texto : this.#colores[mano];
      ctx.stroke();
    }

    this.#dibujarFichas(dt);

    // Calificación y puntos ganados
    this.#efectos = this.#efectos.filter((e) => ahora - e.inicio < DURACION_EFECTO);
    for (const efecto of this.#efectos) {
      const avance = (ahora - efecto.inicio) / DURACION_EFECTO;
      const x = centro(efecto.carril);
      ctx.globalAlpha = Math.min(1, 2 * (1 - avance));
      // El texto aparece un poco más grande y se ajusta enseguida.
      const entrada = reducido ? 1 : Math.min(1, avance / 0.18);
      const letra = Math.round(Math.max(14, anchoCarril * 0.17));
      const y = yLinea - tam * 1.4 - (reducido ? 0 : avance * 24);
      ctx.save();
      ctx.translate(x, y);
      ctx.scale(1.35 - 0.35 * entrada, 1.35 - 0.35 * entrada);
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      // Contorno oscuro: se lee aunque pase una nota por detrás.
      ctx.lineJoin = 'round';
      ctx.lineWidth = 5;
      ctx.strokeStyle = this.#colores.fondo;
      /** @param {string} texto @param {number} dy @param {string} color @param {number} px */
      const escribir = (texto, dy, color, px) => {
        ctx.font = `800 ${px}px system-ui, sans-serif`;
        ctx.strokeText(texto, 0, dy);
        ctx.fillStyle = color;
        ctx.fillText(texto, 0, dy);
      };
      escribir(TEXTOS[efecto.calificacion], 0, this.#coloresCalificacion[efecto.calificacion], letra);
      if (efecto.extra.puntos) {
        escribir(`+${efecto.extra.puntos.toLocaleString('es-ES', { useGrouping: /** @type {any} */ ('always') })}`, letra * 1.15, this.#colores.texto, Math.round(letra * 0.9));
      }
      ctx.restore();
      ctx.globalAlpha = 1;
    }
    ctx.restore(); // fin de la sacudida
  }
}

/**
 * Dibuja una mano esquemática (dorso): palma, cuatro dedos y pulgar.
 * La izquierda lleva el pulgar a la derecha; la derecha, a la izquierda.
 *
 * @param {CanvasRenderingContext2D} ctx
 * @param {number} x Centro.
 * @param {number} y Centro.
 * @param {number} tam Alto aproximado.
 * @param {'i' | 'd'} mano
 * @param {string} color
 * @param {string} colorLetra
 */
export function dibujarMano(ctx, x, y, tam, mano, color, colorLetra) {
  const s = tam / 1.5;
  ctx.save();
  ctx.translate(x, y + s * 0.05);
  if (mano === 'd') ctx.scale(-1, 1);
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.roundRect(-0.45 * s, -0.1 * s, 0.9 * s, 0.75 * s, 0.22 * s); // palma
  const alturas = [0.5, 0.62, 0.58, 0.46]; // meñique → índice
  for (let k = 0; k < 4; k++) {
    ctx.roundRect(-0.43 * s + k * 0.22 * s, -0.1 * s - alturas[k] * s, 0.19 * s, alturas[k] * s + 0.2 * s, 0.095 * s);
  }
  ctx.fill();
  // Pulgar, inclinado hacia fuera
  ctx.save();
  ctx.translate(0.36 * s, 0.32 * s);
  ctx.rotate(0.75); // hacia fuera: con el signo contrario queda tapado por la palma
  ctx.beginPath();
  ctx.roundRect(-0.1 * s, -0.48 * s, 0.2 * s, 0.52 * s, 0.1 * s);
  ctx.fill();
  ctx.restore();
  // Letra (sin el espejo, para que se lea bien)
  if (mano === 'd') ctx.scale(-1, 1);
  ctx.fillStyle = colorLetra;
  ctx.font = `900 ${Math.round(s * 0.5)}px system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(mano === 'i' ? 'I' : 'D', 0, 0.28 * s);
  ctx.restore();
}

customElements.define('tb-pista', TbPista);
