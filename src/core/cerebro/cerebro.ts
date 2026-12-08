// src/core/cerebro/cerebro.ts — SCRUM-1905 · EL CONTRATO DEL «CEREBRO ENCHUFABLE», Y NADA MÁS.
//
// ─────────────────────────────────────────────────────────────────────────────────────────
// QUÉ ES ESTO
//
// La interfaz por la que un llamador (hoy, solo el importador de clientes) puede pedir una
// SUGERENCIA a un modelo, y el único adaptador que existe en producción: «ninguno».
// SCRUM-1924 (1.2·P1) le añade, al final del fichero: `crearCerebro(config)` como ÚNICA puerta para
// elegir adaptador, el adaptador «falso» para tests y el REGISTRO cerrado de tareas.
// El contrato es el que S5 dejó medido fuera del repo (CEREBRO-ENCHUFABLE.md y su cerebro.d.ts,
// 3-dic-2026; SCRUM-1879 c.23118), reescrito aquí con lo mínimo que usa el importador.
//
// 🔴 LO QUE ESTE FICHERO NO HACE, A PROPÓSITO
//   · NO lee ninguna variable de entorno. Los interruptores (`CEREBRO_ADAPTADOR`, `CEREBRO_TAREAS`…)
//     son una PROPUESTA (§2.5bis del contrato) y un interruptor nuevo es un cambio de máster
//     (reglas 27 y 30). Hasta que alguien lo firme, no existen.
//   · NO trae adaptador de red. En producción nada llama a ningún modelo: el camino sin IA ES el
//     producto (SCRUM-1879 c.23091, decisión del fundador del 2-dic). Un adaptador local (Ollama)
//     lo podrá inyectar un banco en sus tests; aquí no vive.
//
// ─────────────────────────────────────────────────────────────────────────────────────────
// LAS DOS REGLAS DEL CONTRATO QUE SÍ SE CUMPLEN AQUÍ
//   ① NUNCA LANZA: el fallo es un VALOR (`ok: false`). Quien llama sigue por su camino sin IA, y el
//      compilador le obliga a tratar los dos casos. Fail-closed por tipo, no por disciplina.
//   ② LO QUE DEVUELVE ES UNA SUGERENCIA: no es determinista ni con temperatura 0 y semilla (medido
//      en el banco híbrido). El dominio la comprueba con su propio código antes de enseñarla.

/** Tareas CERRADAS: nadie pasa un prompt libre. Añadir una es un cambio revisado. */
export type TareaId = 'importador.mapeo_columnas';

/** JSON Schema (el subconjunto que la gramática de un modelo local sabe imponer). */
export type EsquemaJson = Record<string, unknown>;

export interface PresupuestoDeLlamada {
  /** Tiempo de pared máximo. Medido en el banco: el mapeo tarda 1-8 s. */
  msMax: number;
  /** Tope de tokens de salida. */
  tokensSalidaMax: number;
}

export interface Peticion<E> {
  tarea: TareaId;
  /** Datos MÍNIMOS (en el importador, ≤ 15 filas; nunca el fichero entero). No van a los logs. */
  entrada: E;
  esquemaSalida: EsquemaJson;
  presupuesto: PresupuestoDeLlamada;
}

export interface Coste {
  msPared: number;
  tokensEntrada: number | null;
  tokensSalida: number | null;
  euros: number;
}

export type MotivoFallo = 'no_disponible' | 'esquema_invalido' | 'tiempo_agotado' | 'presupuesto_agotado' | 'error';

export type Resultado<S> =
  | { ok: true; salida: S; modelo: string; tareaVersion: string; coste: Coste }
  | { ok: false; motivo: MotivoFallo; modelo: string | null; coste: Coste };

/** SCRUM-1925 · Una tarea que este cerebro SIRVE ahora, con la versión del registro. */
export interface TareaDisponible {
  tarea: TareaId;
  tareaVersion: string;
}

export interface Cerebro {
  /** 'ninguno' en producción; un banco puede inyectar otro. */
  readonly adaptador: string;
  completar<E, S>(p: Peticion<E>): Promise<Resultado<S>>;
  /**
   * SCRUM-1925 · Las tareas del REGISTRO que el adaptador sabe contestar. Con «ninguno», vacío: es
   * la respuesta honesta de producción. Nunca lanza: ante cualquier duda, vacío (fail-closed).
   */
  disponibles(): TareaDisponible[];
}

const SIN_COSTE: Coste = { msPared: 0, tokensEntrada: null, tokensSalida: null, euros: 0 };

const MOTIVOS: readonly MotivoFallo[] = ['no_disponible', 'esquema_invalido', 'tiempo_agotado', 'presupuesto_agotado', 'error'];

function fallo<S>(motivo: MotivoFallo, modelo: string | null = null): Resultado<S> {
  return { ok: false, motivo, modelo, coste: { ...SIN_COSTE } };
}

function propia(o: object, clave: string): unknown {
  return Object.prototype.hasOwnProperty.call(o, clave) ? (o as Record<string, unknown>)[clave] : undefined;
}

function esObjeto(v: unknown): v is object {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

// ─────────────────────────────────────────────────────────────────────────────────────────
// SCRUM-1924 · ③ EL REGISTRO DE TAREAS: CERRADO Y VERSIONADO
//
// Cada `TareaId` lleva la versión de su tarea y el banco que la mide, con el umbral que tiene que dar
// y lo último que dio. Una tarea que no está aquí recibe `no_disponible` y el adaptador ni se entera:
// así el registro es también el censo de dónde se usa la IA (contrato §2.1).
//
// Lo que este registro NO guarda todavía: el prompt y el esquema. Hoy los arma quien llama (el motor
// del importador, `sugerenciasDelCerebro`) y el único adaptador con red que los necesitaría
// (`ollama-local`) no existe en el repo. Cuando exista, entran aquí y un cambio de prompt sube la
// versión, porque obliga a volver a medir.

export interface MedidaDeBanco {
  /** Día de la medida (AAAA-MM-DD). */
  fecha: string;
  /** Dónde se puede ir a leer: `SCRUM-<n> c.<comentario>`. */
  fuente: string;
  /** Proporción acertada (0-1) en el banco, al PRIMER intento, que es el de producción. */
  acierto: number;
  nota: string;
  /** La prueba con material real, si la hubo. */
  pruebaReal?: { fuente: string; aciertos: number; de: number; conUnaEdicion: number };
}

export interface DefinicionTarea {
  /** Sube con cada cambio de prompt o esquema: el prompt ES el producto. */
  version: string;
  /** Qué banco la mide. */
  banco: string;
  /** Proporción (0-1) que el banco tiene que dar para que la tarea pueda encenderse. */
  umbral: number;
  ultimaMedida: MedidaDeBanco;
}

function congelarHondo<T>(o: T): T {
  if (o && typeof o === 'object') {
    for (const v of Object.values(o)) congelarHondo(v);
    Object.freeze(o);
  }
  return o;
}

export const REGISTRO_TAREAS: Readonly<Record<TareaId, DefinicionTarea>> = congelarHondo({
  'importador.mapeo_columnas': {
    version: '1',
    banco: 'tests/scrum1949-banco-ia-importador.test.mjs: holdouts sintéticos H a H4 contra el motor.ts REAL, más las cintas de Qwen con el adaptador «falso» (SCRUM-1949)',
    // El 98 % es lo que el banco buscaba y no dio (SCRUM-1879 c.23118 y c.23120).
    umbral: 0.98,
    // SCRUM-1949: hasta el 4-dic esta cifra era 0.5, medida sobre una COPIA (v4.mjs, fuera del repo;
    // SCRUM-1879 c.23167). La de abajo la mide el banco de la suite sobre el motor de main, y el test
    // exige que coincidan: ya no se copia a mano.
    ultimaMedida: {
      fecha: '2026-12-04',
      fuente: 'SCRUM-1949 c.23196',
      acierto: 0.045,
      nota: 'H4 (H4a+H4b) tal cual, motor.ts real, primer intento: 8/176. Los NIF de relleno de los holdouts tienen la letra mal y el motor rechaza la fila (nif_no_valido); con el control recalculado, 88/176 = 0,5. H4b da 0 en las dos: la columna del nombre queda en «ignorar» y la arregla UNA edición. No pasa el umbral: el modelo solo sugiere.',
      pruebaReal: { fuente: 'SCRUM-1879 c.23151', aciertos: 0, de: 192, conUnaEdicion: 192 },
    },
  },
});

/** La definición de una tarea REGISTRADA, o `null`. Nunca lee del prototipo (`toString`, `__proto__`…). */
export function definicionDeTarea(tarea: unknown): DefinicionTarea | null {
  if (typeof tarea !== 'string') return null;
  return Object.prototype.hasOwnProperty.call(REGISTRO_TAREAS, tarea) ? REGISTRO_TAREAS[tarea as TareaId] : null;
}

// ─────────────────────────────────────────────────────────────────────────────────────────
// LOS ADAPTADORES. Por dentro solo responden a una tarea YA registrada; el registro, la versión y el
// «nunca lanza» los pone `crearCerebro` alrededor, igual para todos.

interface Adaptador {
  nombre: string;
  /**
   * SCRUM-1951 · `senal` se aborta cuando vence `msMax`: el adaptador que tenga algo en marcha (una
   * petición, un temporizador) lo suelta. Aunque no lo haga, `crearCerebro` ya contestó `tiempo_agotado`.
   */
  responder(tarea: TareaId, entrada: unknown, senal: AbortSignal): Promise<Resultado<unknown>>;
  /** SCRUM-1925 · ¿Contestaría ahora a esta tarea (ya registrada)? Sin red y sin efectos. */
  ofrece(tarea: TareaId): boolean;
}

/**
 * «ninguno», el adaptador de PRODUCCIÓN. No toca la red: contesta en el acto que no hay modelo, y el
 * llamador sigue por su camino determinista.
 */
function adaptadorNinguno(): Adaptador {
  return { nombre: 'ninguno', async responder() { return fallo('no_disponible'); }, ofrece: () => false };
}

/**
 * Una línea de guion: lo que el modelo «diría», o el fallo que daría. SCRUM-1951 · `ms` (opcional):
 * cuánto TARDA en decirlo, para probar el plazo (`msMax`) sin red. Un `ms` mal escrito es un `error`.
 */
export type LineaDeGuion = ({ salida: unknown } | { fallo: MotivoFallo }) & { ms?: number };

/** Espera `ms` o hasta que `senal` se aborte, lo que llegue antes; nunca deja el temporizador vivo. */
function esperar(ms: number, senal: AbortSignal): Promise<void> {
  return new Promise((resolver) => {
    if (senal.aborted) return resolver();
    const alAbortar = () => { clearTimeout(temporizador); resolver(); };
    const temporizador = setTimeout(() => { senal.removeEventListener('abort', alAbortar); resolver(); }, ms);
    senal.addEventListener('abort', alAbortar, { once: true });
  });
}
/** Por tarea, UNA línea (se repite siempre) o una LISTA (se contesta en orden; agotada → `no_disponible`). */
export type GuionFalso = Partial<Record<TareaId, LineaDeGuion | readonly LineaDeGuion[]>>;

/**
 * «falso», para TESTS: contesta su guion sin red, siempre igual. Sirve para probar los dos caminos
 * (IA sí / IA no) de cada llamador en CI.
 */
function adaptadorFalso(guion: object): Adaptador {
  // Cada cerebro lleva su PROPIA cola: dos cerebros con el mismo guion no se la comen el uno al otro,
  // y el guion de quien llama no se toca.
  const colas = new Map<string, { repite: unknown } | { lista: unknown[] }>();
  for (const tarea of Object.keys(guion)) {
    const v = propia(guion, tarea);
    colas.set(tarea, Array.isArray(v) ? { lista: [...v] } : { repite: v });
  }
  return {
    nombre: 'falso',
    // Ofrece lo que su guion contestaría AHORA: una lista agotada ya solo da `no_disponible`.
    ofrece(tarea) {
      const cola = colas.get(tarea);
      if (!cola) return false;
      return 'lista' in cola ? cola.lista.length > 0 : true;
    },
    async responder(tarea, _entrada, senal) {
      const cola = colas.get(tarea);
      if (!cola) return fallo('no_disponible');
      let linea: unknown;
      if ('lista' in cola) {
        if (cola.lista.length === 0) return fallo('no_disponible');
        linea = cola.lista.shift();
      } else {
        linea = cola.repite;
      }
      if (!esObjeto(linea)) return fallo('error', 'falso');
      if (Object.prototype.hasOwnProperty.call(linea, 'ms')) {
        const ms = propia(linea, 'ms');
        if (typeof ms !== 'number' || !Number.isFinite(ms) || ms < 0) return fallo('error', 'falso');
        // Abortado, suelta su temporizador y contesta su línea TARDE, como un modelo que llega fuera de
        // plazo: el `tiempo_agotado` lo decide la puerta (`responderConPlazo`), nunca el adaptador.
        await esperar(ms, senal);
      }
      const tieneSalida = Object.prototype.hasOwnProperty.call(linea, 'salida');
      const motivo = propia(linea, 'fallo');
      if (tieneSalida && motivo === undefined) {
        // Una COPIA: quien la toca no cambia la siguiente respuesta. Lo que no se puede copiar es `error`.
        return { ok: true, salida: structuredClone(propia(linea, 'salida')), modelo: 'falso', tareaVersion: '', coste: { ...SIN_COSTE } };
      }
      if (!tieneSalida && MOTIVOS.includes(motivo as MotivoFallo)) return fallo(motivo as MotivoFallo, 'falso');
      return fallo('error', 'falso');
    },
  };
}

// ─────────────────────────────────────────────────────────────────────────────────────────
// SCRUM-1924 · ① LA ÚNICA PUERTA

/**
 * La configuración que entiende `crearCerebro`. La recibe como PARÁMETRO: este módulo no lee ninguna
 * variable de entorno (de dónde sale la config en producción es una decisión pendiente, D3).
 * `ollama-local` no está en la lista: no existe en el repo, y pedirlo cae a «ninguno».
 */
export type ConfigCerebro =
  | { adaptador: 'ninguno' }
  | { adaptador: 'falso'; guion: GuionFalso };

function elegir(config: unknown): Adaptador {
  if (!esObjeto(config)) return adaptadorNinguno();
  const adaptador = propia(config, 'adaptador');
  if (adaptador === 'falso') {
    const guion = propia(config, 'guion');
    if (esObjeto(guion)) return adaptadorFalso(guion);
  }
  return adaptadorNinguno();
}

// ─────────────────────────────────────────────────────────────────────────────────────────
// SCRUM-1951 · EL PLAZO (`presupuesto.msMax`) LO IMPONE LA PUERTA, NO EL BUEN HACER DE CADA ADAPTADOR
//
// Carrera entre el adaptador y un temporizador: si vence el plazo, se aborta la señal que el adaptador
// recibió y se contesta `tiempo_agotado` (quien llama sigue por su camino sin IA). Un plazo que no es
// un número válido NO significa «sin límite»: el adaptador ni se llama (`presupuesto_agotado`).

/** El mayor retraso que `setTimeout` respeta (2^31 − 1 ms); por encima, Node lo dispara en el acto. */
const MS_MAX_TEMPORIZADOR = 2 ** 31 - 1;

function msMaxDe(presupuesto: unknown): number | null {
  if (!esObjeto(presupuesto)) return null;
  const ms = propia(presupuesto, 'msMax');
  return typeof ms === 'number' && Number.isFinite(ms) && ms > 0 && ms <= MS_MAX_TEMPORIZADOR ? ms : null;
}

async function responderConPlazo(elegido: Adaptador, tarea: TareaId, entrada: unknown, presupuesto: unknown): Promise<Resultado<unknown>> {
  const msMax = msMaxDe(presupuesto);
  if (msMax === null) return fallo('presupuesto_agotado');
  const control = new AbortController();
  const inicio = Date.now();
  let temporizador: ReturnType<typeof setTimeout> | undefined;
  const plazo = new Promise<Resultado<unknown>>((resolver) => {
    temporizador = setTimeout(() => {
      control.abort();
      resolver({ ok: false, motivo: 'tiempo_agotado', modelo: elegido.nombre, coste: { ...SIN_COSTE, msPared: Date.now() - inicio } });
    }, msMax);
  });
  try {
    return await Promise.race([elegido.responder(tarea, entrada, control.signal), plazo]);
  } finally {
    clearTimeout(temporizador);
  }
}

/**
 * El ÚNICO punto que elige adaptador. Lo ausente, vacío, desconocido o mal formado cae a «ninguno»;
 * nunca al revés. Envuelve al adaptador en las tres reglas que valen para todos:
 *   · una tarea que no está en el REGISTRO recibe `no_disponible` sin llegar al adaptador;
 *   · la `tareaVersion` de una respuesta la pone el registro, no el adaptador;
 *   · `completar` NUNCA lanza: cualquier excepción es `error`;
 *   · SCRUM-1951: el plazo `presupuesto.msMax` se CUMPLE (`responderConPlazo`).
 * Fuera de este fichero, solo la llama `cerebroDelComercio` (delComercio.ts): lo vigila un censo por
 * AST en tests/scrum1951-puerta-unica-msmax.test.mjs.
 */
export function crearCerebro(config?: ConfigCerebro | null): Cerebro {
  let elegido: Adaptador;
  try {
    elegido = elegir(config);
  } catch {
    elegido = adaptadorNinguno();
  }
  return {
    adaptador: elegido.nombre,
    async completar<E, S>(p: Peticion<E>): Promise<Resultado<S>> {
      try {
        const tarea: unknown = esObjeto(p) ? p.tarea : undefined;
        const definicion = definicionDeTarea(tarea);
        if (!definicion) return fallo('no_disponible');
        const r = await responderConPlazo(elegido, tarea as TareaId, p.entrada, p.presupuesto);
        if (r.ok) return { ...r, salida: r.salida as S, tareaVersion: definicion.version };
        return r;
      } catch {
        return fallo('error');
      }
    },
    disponibles(): TareaDisponible[] {
      // SCRUM-1925 · Sale del REGISTRO, no del adaptador: una tarea que no está registrada no se
      // anuncia aunque el adaptador diga que sí. Y su versión la pone el registro.
      try {
        const lista: TareaDisponible[] = [];
        for (const tarea of Object.keys(REGISTRO_TAREAS) as TareaId[]) {
          // `registrada`, no `definicion`: así no se duplica el ancla de una mutación de SCRUM-1924.
          const registrada = definicionDeTarea(tarea);
          if (registrada && elegido.ofrece(tarea) === true) lista.push({ tarea, tareaVersion: registrada.version });
        }
        return lista;
      } catch {
        return [];
      }
    },
  };
}

/**
 * Llama al cerebro SIN poder lanzar, aunque el adaptador inyectado lo incumpla. El contrato dice
 * «nunca lanza», pero quien lo garantiza es el que llama: un adaptador de banco que revienta no
 * puede tumbar una importación.
 */
export async function completarSinLanzar<E, S>(cerebro: Cerebro, p: Peticion<E>): Promise<Resultado<S>> {
  try {
    return await cerebro.completar<E, S>(p);
  } catch {
    return { ok: false, motivo: 'error', modelo: null, coste: { ...SIN_COSTE } };
  }
}
