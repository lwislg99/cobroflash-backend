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
//   · NO lee ninguna variable de entorno: `CEREBRO_ADAPTADOR` y `CEREBRO_TAREAS` (decisión D3, SCRUM-1930
//     c.24740) las lee `delComercio.ts` y llegan aquí como config.
//   · NO trae adaptador de red. En producción nada llama a ningún modelo: el camino sin IA ES el
//     producto (SCRUM-1879 c.23091, decisión del fundador del 2-dic). El de desarrollo (`ollama-local`,
//     SCRUM-1930) vive en `ollamaLocal.ts`, solo habla con 127.0.0.1 y NUNCA se configura en Railway.
//
// ─────────────────────────────────────────────────────────────────────────────────────────
// LAS DOS REGLAS DEL CONTRATO QUE SÍ SE CUMPLEN AQUÍ
//   ① NUNCA LANZA: el fallo es un VALOR (`ok: false`). Quien llama sigue por su camino sin IA, y el
//      compilador le obliga a tratar los dos casos. Fail-closed por tipo, no por disciplina.
//   ② LO QUE DEVUELVE ES UNA SUGERENCIA: no es determinista ni con temperatura 0 y semilla (medido
//      en el banco híbrido). El dominio la comprueba con su propio código antes de enseñarla.
// Y SCRUM-1950 le añade la TERCERA: ③ EL BANCO MANDA. Una tarea solo se sirve si su última medida
// (escrita por el script de medida, sellada y atada a la versión y al prompt) llega a su umbral.

import { createHash } from 'node:crypto';
import { PROMPTS } from './prompts';
import { adaptadorOllamaLocal } from './ollamaLocal';
import { MEDIDAS } from './medidas.generado';

/**
 * Tareas CERRADAS: nadie pasa un prompt libre. Añadir una es un cambio revisado.
 * SCRUM-1987 ① · `gasto.leer_ticket` (decisión del fundador del 8-dic: el ticket se lee con NUESTRO
 * cerebro). Registrada SIN medida y SIN prompt: la válvula del banco no la deja servir a nadie.
 * SCRUM-1996 ① · `parte.ordenar_dictado` (idea del fundador del 9-dic: el parte se dicta «malamente» y
 * NUESTRA IA lo ordena en líneas). Mismo régimen: registrada, sin medida ni prompt, no servida.
 * SCRUM-1926 · `presupuesto.sugerir_lineas` («Sugerir con IA») y `albaran.sugerir_lineas` («Dictar el
 * parte» en el albarán), apagadas con Gemini en SCRUM-1919. Mismo régimen.
 */
export type TareaId =
  | 'importador.mapeo_columnas' | 'gasto.leer_ticket' | 'parte.ordenar_dictado'
  | 'presupuesto.sugerir_lineas' | 'albaran.sugerir_lineas';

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
// SCRUM-1950 · El registro ya no es decorativo (AUDITORIA-IA-4DIC §R2):
//   · `ultimaMedida` NO se escribe aquí: sale de `medidas.generado.ts`, que solo escribe
//     `scripts/cerebro/medir-tarea.mjs` a partir del fichero de resultados del banco (con su sha256 y
//     la huella de los ficheros del banco). Va SELLADA: una cifra tocada a mano rompe el sello y la
//     válvula (`veredictoDelBanco`) la rechaza; y el test de SCRUM-1950 la regenera desde su acta.
//   · El PROMPT vive en `prompts.ts` y su huella va dentro de la medida: un prompt que cambia deja
//     la medida sin valor para él, y el script se niega a medir la misma versión con otro prompt.
//   · `metrica` dice QUÉ mide el umbral. Comparar un umbral con una cifra de OTRA métrica es lo que
//     produjo la discrepancia 0,98 frente a D4 (resuelta en docs/master/SCRUM-1950.md).
// El ESQUEMA de salida todavía lo arma quien llama (`sugerenciasDelCerebro`, en el motor) y no es
// idéntico al que grabó las cintas del banco: la primera medida con un adaptador real que use el del
// motor será una versión nueva.

/**
 * Lo que mide el umbral. Cerrada: una métrica nueva es un cambio revisado del script y de aquí.
 * SCRUM-1987 · `tickets_leidos_sin_editar`: proporción de tickets del banco cuya lectura sale bien
 * ENTERA al primer intento, sin que la persona toque un campo. El script de medida todavía no la
 * sabe medir (no hay banco): hasta que la pieza ② lo construya, ninguna medida de esta métrica existe.
 * SCRUM-1996 · `dictados_ordenados_sin_editar`: proporción de dictados del banco cuyas líneas propuestas
 * (ya pasadas por el saneador `sanearDictadoDelParte`) salen bien ENTERAS al primer intento, sin que el
 * técnico toque una. Igual que la anterior: sin banco (pieza ②, carril J), ninguna medida existe.
 * SCRUM-1926 · `presupuestos_sugeridos_sin_editar`: proporción de descripciones del banco cuyas líneas
 * (ya pasadas por `mapearLineasSugeridas`) salen bien ENTERAS al primer intento. Sin banco todavía.
 * `albaranes_dictados_sin_editar`: lo mismo con dictados de obra y `sanearLineasAlbaran`. Sin banco todavía.
 */
export type MetricaDeBanco =
  | 'puntos_aceptando_sugerencias' | 'tickets_leidos_sin_editar' | 'dictados_ordenados_sin_editar'
  | 'presupuestos_sugeridos_sin_editar' | 'albaranes_dictados_sin_editar';

export interface MedidaDeBanco {
  /** Tarea y versión del registro que se midieron. */
  tarea: string;
  version: string;
  /** sha256 de la forma canónica del prompt con el que se midió (`huellaDelPrompt`). */
  huellaPrompt: string;
  metrica: string;
  /** Día de la medida (AAAA-MM-DD), del propio fichero de resultados. */
  fecha: string;
  /** Dónde se puede ir a leer: `SCRUM-<n> c.<comentario>`. */
  fuente: string;
  /** Proporción acertada (0-1) en el banco, al PRIMER intento, que es el de producción: `aciertos / de`. */
  acierto: number;
  aciertos: number;
  de: number;
  /** Filas que se perdieron sin motivo al primer intento. Con una sola, la tarea no se sirve. */
  perdidasEnSilencio: number;
  /** La misma cuenta con UNA edición en la vista previa (informativa: no gobierna). */
  conUnaEdicion: { aciertos: number; de: number };
  nota: string;
  /** La prueba con material real, si la hubo (declarada, informativa: no gobierna). */
  pruebaReal?: { fuente: string; aciertos: number; de: number; conUnaEdicion: number };
  /** El fichero de resultados del banco y su sha256. */
  resultados: { fichero: string; sha256: string; modelo: string };
  /** sha256 de la lista `sha256  ruta` de los ficheros del banco usados (detalle en el acta). */
  huellaBanco: string;
  /** Ruta del acta en el repo, de la que el test regenera esta medida. */
  acta: string;
  /** sha256 de la forma canónica de todo lo anterior (`selloDeMedida`). */
  sello: string;
}

export interface DefinicionTarea {
  /** Sube con cada cambio de prompt o esquema: el prompt ES el producto. */
  version: string;
  /** Qué banco la mide. */
  banco: string;
  /** Qué mide `umbral`. La medida tiene que ser de esta misma métrica. */
  metrica: MetricaDeBanco;
  /** Proporción (0-1) que el banco tiene que dar para que la tarea pueda encenderse. */
  umbral: number;
  /**
   * SCRUM-1987 · TOPE de tiempo de pared de la tarea (ms). La puerta usa el MENOR entre éste y el
   * `presupuesto.msMax` de la petición: quien llama puede pedir menos, nunca más. Un tope inválido no
   * deja llamar al adaptador (`presupuesto_agotado`), igual que un plazo inválido (SCRUM-1951).
   */
  msMax: number;
  /** La del script de medida, o `null` si la tarea no se ha medido nunca (y entonces no se sirve). */
  ultimaMedida: MedidaDeBanco | null;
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
    // SCRUM-1950 ④ · QUÉ MIDE EL UMBRAL: los puntos del import si la persona ACEPTA las sugerencias
    // del modelo (la cinta), H4 tal cual, primer intento. Se queda en 0,98; NO «sin umbral» (D4).
    // Con el motor real (SCRUM-1949) el modelo no puede mover los puntos con 0 ediciones (el plan es
    // el MISMO con y sin cerebro: 8/176 en los dos), así que un umbral sobre ellos no lo abriría
    // ningún modelo. Aceptar una sugerencia SÍ cambia lo que se importa: eso es lo que se mide.
    // La medida (y su `fuente`, `nota`, `pruebaReal`) la escribe scripts/cerebro/medir-tarea.mjs.
    metrica: 'puntos_aceptando_sugerencias',
    umbral: 0.98,
    // SCRUM-1987 · El mismo plazo que ya le pide el importador (motor.ts, `sugerenciasDelCerebro`):
    // ponerlo aquí como tope no cambia nada de lo que hace hoy.
    msMax: 10_000,
    ultimaMedida: MEDIDAS['importador.mapeo_columnas'] ?? null,
  },
  // SCRUM-1987 ① · Leer el ticket de un gasto con NUESTRO cerebro (decisión del fundador, 8-dic).
  // REGISTRADA, NO SERVIDA: no tiene banco, ni medida, ni prompt en `prompts.ts`, así que la válvula
  // (`veredictoDelBanco`) dice `sin_medida` con cualquier adaptador que obedezca el umbral, y
  // `GET /admin/ia/disponible` no la anuncia: el botón «Leer ticket» sigue oculto (SCRUM-1925 P5).
  // Su id es EXACTAMENTE el que la pantalla espera (`TAREAS_IA_DE_PANTALLA.leerTicketGasto`, api.js).
  // Lo que falta para que se pueda servir: ② el banco con tickets reales anonimizados (carril J,
  // SCRUM-1947), su prompt aquí al lado y su acta medida por scripts/cerebro/medir-tarea.mjs; ③ la
  // primera capa propia; y que el botón deje de llamar a la ruta de Gemini (apagada, SCRUM-1919).
  'gasto.leer_ticket': {
    version: '1',
    banco: 'SIN BANCO todavía: lo construye la pieza ② de SCRUM-1987 (tickets reales anonimizados, con el carril J de SCRUM-1947). Sin banco no hay medida, y sin medida la tarea no se sirve.',
    metrica: 'tickets_leidos_sin_editar',
    // El mismo listón que el mapeo (decisión D4 de SCRUM-1950: «se queda en 0,98, NO sin umbral»).
    // Bajarlo es un cambio revisado, con el banco delante.
    umbral: 0.98,
    // El plazo de la casa (el del importador) mientras el banco no mida cuánto tarda de verdad.
    msMax: 10_000,
    ultimaMedida: MEDIDAS['gasto.leer_ticket'] ?? null,
  },
  // SCRUM-1996 ① · Ordenar en líneas el dictado del parte con NUESTRO cerebro (idea del fundador, 9-dic).
  // REGISTRADA, NO SERVIDA, igual que `gasto.leer_ticket`: sin banco, ni medida, ni prompt, la válvula
  // dice `sin_medida` y `GET /admin/ia/disponible` no la anuncia: la tarjeta «Cuéntalo con tu voz» y su
  // «Ordenar en líneas» siguen ocultos (SCRUM-1925 P5). Su id es EXACTAMENTE el que la pantalla espera
  // (`TAREAS_IA_DE_PANTALLA.ordenarDictadoParte`, api.js; el ticket decía `parte.ordenar_lineas` y no
  // era: SCRUM-1996 c.23317). `POST /admin/partes/:id/dictado` ya la pide por la puerta del comercio.
  // Lo que falta para servirla: ② el banco de 15-20 dictados «malamente» con sus líneas esperadas (carril
  // J, SCRUM-1947), su prompt aquí al lado y su acta medida por scripts/cerebro/medir-tarea.mjs.
  'parte.ordenar_dictado': {
    version: '1',
    banco: 'SIN BANCO todavía: lo construye la pieza ② de SCRUM-1996 (15-20 dictados «malamente» reales con sus líneas esperadas, con el carril J de SCRUM-1947). Sin banco no hay medida, y sin medida la tarea no se sirve.',
    metrica: 'dictados_ordenados_sin_editar',
    // El listón de la casa (D4 de SCRUM-1950: «se queda en 0,98, NO sin umbral»). Bajarlo es un cambio
    // revisado, con el banco delante.
    umbral: 0.98,
    // El plazo de la casa mientras el banco no mida cuánto tarda de verdad.
    msMax: 10_000,
    ultimaMedida: MEDIDAS['parte.ordenar_dictado'] ?? null,
  },
  // SCRUM-1926 · «Sugerir con IA» del presupuesto. REGISTRADA, NO SERVIDA, igual que las dos de arriba:
  // sin banco, ni medida, ni prompt. Su id es EXACTAMENTE el que la pantalla espera
  // (`TAREAS_IA_DE_PANTALLA.sugerirLineasPresupuesto`, api.js). La pide `POST /admin/ai/suggest-quote`.
  'presupuesto.sugerir_lineas': {
    version: '1',
    banco: 'SIN BANCO todavía (SCRUM-1926): hacen falta descripciones reales de trabajos con su catálogo y sus líneas esperadas. Sin banco no hay medida, y sin medida la tarea no se sirve.',
    metrica: 'presupuestos_sugeridos_sin_editar',
    // El listón y el plazo de la casa, como las otras dos sin banco.
    umbral: 0.98,
    msMax: 10_000,
    ultimaMedida: MEDIDAS['presupuesto.sugerir_lineas'] ?? null,
  },
  // SCRUM-1926 · El dictado que rellena las líneas de un ALBARÁN. REGISTRADA, NO SERVIDA: sin banco, ni
  // medida, ni prompt. Su id es EXACTAMENTE el que la pantalla espera
  // (`TAREAS_IA_DE_PANTALLA.lineasDictadasAlbaran`, api.js; el ticket decía `albaran.lineas_dictado`).
  // La pide `POST /admin/ai/suggest-albaran-lines`, que además sigue tras `VOICE_ALBARAN_ENABLED`.
  'albaran.sugerir_lineas': {
    version: '1',
    banco: 'SIN BANCO todavía (SCRUM-1926): hacen falta dictados reales de obra con sus líneas de albarán esperadas, valorados y sin valorar. Sin banco no hay medida, y sin medida la tarea no se sirve.',
    metrica: 'albaranes_dictados_sin_editar',
    umbral: 0.98,
    msMax: 10_000,
    ultimaMedida: MEDIDAS['albaran.sugerir_lineas'] ?? null,
  },
});

/** La definición de una tarea REGISTRADA, o `null`. Nunca lee del prototipo (`toString`, `__proto__`…). */
export function definicionDeTarea(tarea: unknown): DefinicionTarea | null {
  if (typeof tarea !== 'string') return null;
  return Object.prototype.hasOwnProperty.call(REGISTRO_TAREAS, tarea) ? REGISTRO_TAREAS[tarea as TareaId] : null;
}

// ─────────────────────────────────────────────────────────────────────────────────────────
// SCRUM-1950 · LA VÁLVULA: EL BANCO DECIDE SI UNA TAREA SE SIRVE
//
// Falla CERRADA: sin medida, con el sello roto, de otra versión, de otro prompt, de otra métrica, con
// una fila perdida en silencio o por debajo del umbral → la tarea NO se sirve (`no_disponible`), y quien
// llama sigue por su camino sin IA (en el importador, origen 'codigo'). Nunca lanza.

/** JSON con las claves ordenadas a todos los niveles: la misma entrada da siempre el mismo texto. */
function canonico(v: unknown): string {
  if (Array.isArray(v)) return `[${v.map(canonico).join(',')}]`;
  if (v && typeof v === 'object') {
    const o = v as Record<string, unknown>;
    return `{${Object.keys(o).filter((k) => o[k] !== undefined).sort().map((k) => `${JSON.stringify(k)}:${canonico(o[k])}`).join(',')}}`;
  }
  return JSON.stringify(v) ?? 'null';
}

const sha256 = (texto: string): string => createHash('sha256').update(texto, 'utf8').digest('hex');

/** Huella (sha256) del prompt de una tarea, o `null` si la tarea no tiene prompt en `prompts.ts`. */
export function huellaDelPrompt(tarea: unknown): string | null {
  if (typeof tarea !== 'string' || !Object.prototype.hasOwnProperty.call(PROMPTS, tarea)) return null;
  return sha256(canonico(PROMPTS[tarea as TareaId]));
}

/** El sello de una medida: sha256 de todo lo que lleva MENOS el propio sello. Lo pone el script. */
export function selloDeMedida(medida: object): string {
  const { sello: _sello, ...resto } = medida as Record<string, unknown>;
  return sha256(canonico(resto));
}

export type MotivoDeNoServir =
  | 'sin_medida' | 'sello_roto' | 'otra_tarea' | 'otra_version' | 'otro_prompt' | 'otra_metrica'
  | 'cifras_incoherentes' | 'perdidas_en_silencio' | 'bajo_umbral';

export type VeredictoDelBanco = { sirve: true } | { sirve: false; motivo: MotivoDeNoServir };

/**
 * ¿Deja el banco servir esta tarea? Pura y sin efectos: recibe la definición y la huella del prompt
 * actual, para poder probar la válvula con medidas inventadas sin tocar el registro (que está congelado).
 */
export function veredictoDelBanco(tarea: unknown, definicion: unknown, huellaPromptActual: unknown): VeredictoDelBanco {
  const no = (motivo: MotivoDeNoServir): VeredictoDelBanco => ({ sirve: false, motivo });
  try {
    if (!esObjeto(definicion)) return no('sin_medida');
    const m = propia(definicion, 'ultimaMedida');
    if (!esObjeto(m)) return no('sin_medida');
    const sello = propia(m, 'sello');
    if (typeof sello !== 'string' || sello !== selloDeMedida(m)) return no('sello_roto');
    if (typeof tarea !== 'string' || propia(m, 'tarea') !== tarea) return no('otra_tarea');
    const version = propia(definicion, 'version');
    if (typeof version !== 'string' || propia(m, 'version') !== version) return no('otra_version');
    if (typeof huellaPromptActual !== 'string' || propia(m, 'huellaPrompt') !== huellaPromptActual) return no('otro_prompt');
    const metrica = propia(definicion, 'metrica');
    if (typeof metrica !== 'string' || propia(m, 'metrica') !== metrica) return no('otra_metrica');
    const acierto = propia(m, 'acierto');
    const aciertos = propia(m, 'aciertos');
    const de = propia(m, 'de');
    if (typeof acierto !== 'number' || typeof aciertos !== 'number' || typeof de !== 'number'
      || !Number.isInteger(aciertos) || !Number.isInteger(de) || de <= 0 || aciertos < 0 || aciertos > de
      || acierto !== aciertos / de) return no('cifras_incoherentes');
    if (propia(m, 'perdidasEnSilencio') !== 0) return no('perdidas_en_silencio');
    const umbral = propia(definicion, 'umbral');
    // Un umbral que no es una proporción válida no deja pasar nada (nunca «sin umbral»).
    if (typeof umbral !== 'number' || !(umbral > 0 && umbral <= 1) || !(acierto >= umbral)) return no('bajo_umbral');
    return { sirve: true };
  } catch {
    return no('sin_medida');
  }
}

/** La válvula aplicada al REGISTRO y a los PROMPTS del repo. */
function pasaSuBanco(tarea: TareaId): boolean {
  return veredictoDelBanco(tarea, definicionDeTarea(tarea), huellaDelPrompt(tarea)).sirve;
}

// ─────────────────────────────────────────────────────────────────────────────────────────
// LOS ADAPTADORES. Por dentro solo responden a una tarea YA registrada; el registro, la versión y el
// «nunca lanza» los pone `crearCerebro` alrededor, igual para todos.

export interface Adaptador {
  nombre: string;
  /**
   * SCRUM-1951 · `senal` se aborta cuando vence `msMax`: el adaptador que tenga algo en marcha (una
   * petición, un temporizador) lo suelta. Aunque no lo haga, `crearCerebro` ya contestó `tiempo_agotado`.
   * SCRUM-1930 · `peticion` es la petición entera, para el adaptador que necesite el esquema o el tope de
   * tokens. La trae siempre `completar`.
   */
  responder(tarea: TareaId, entrada: unknown, senal: AbortSignal, peticion?: Peticion<unknown>): Promise<Resultado<unknown>>;
  /** SCRUM-1925 · ¿Contestaría ahora a esta tarea (ya registrada)? Sin red y sin efectos. */
  ofrece(tarea: TareaId): boolean;
  /**
   * SCRUM-1950 · Solo el «falso» de los tests, que no llama a ningún modelo (contesta su guion), puede
   * saltarse la válvula del banco. Ausente = la obedece: un adaptador nuevo nace gobernado.
   */
  exentoDelUmbral?: true;
}

/**
 * SCRUM-1950 · Envuelve al adaptador en la válvula: una tarea que no pasa su banco no se anuncia
 * (`ofrece` → false) y no le llega (`no_disponible`, sin modelo). Los argumentos de `responder` pasan
 * tal cual, sean los que sean.
 */
function conUmbral(a: Adaptador): Adaptador {
  if (a.exentoDelUmbral === true) return a;
  return {
    nombre: a.nombre,
    ofrece: (tarea) => pasaSuBanco(tarea) && a.ofrece(tarea),
    responder: (...args: Parameters<Adaptador['responder']>) => (pasaSuBanco(args[0]) ? a.responder(...args) : Promise.resolve(fallo('no_disponible'))),
  };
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
 * variable de entorno (las lee `delComercio.ts`).
 */
export type ConfigCerebro =
  | { adaptador: 'ninguno' }
  /**
   * SCRUM-1950 · `comoModelo: true`: el «falso» se porta como un modelo de verdad y OBEDECE la
   * válvula del banco. Sin él, contesta su guion aunque la tarea no pase su umbral (es un doble de test).
   */
  | { adaptador: 'falso'; guion: GuionFalso; comoModelo?: boolean }
  /**
   * SCRUM-1930 · SOLO desarrollo y bancos, NUNCA en Railway. `direccion` es `http://127.0.0.1:<puerto>` y
   * nada más; `tareas` son las que pueden llamar al modelo. Lo que no vale no arranca: «ninguno».
   */
  | { adaptador: 'ollama-local'; direccion: string; modelo: string; tareas: readonly TareaId[] };

function elegir(config: unknown): Adaptador {
  if (!esObjeto(config)) return adaptadorNinguno();
  const adaptador = propia(config, 'adaptador');
  if (adaptador === 'falso') {
    const guion = propia(config, 'guion');
    if (esObjeto(guion)) {
      const falso = adaptadorFalso(guion);
      if (propia(config, 'comoModelo') !== true) falso.exentoDelUmbral = true;
      return falso;
    }
  }
  if (adaptador === 'ollama-local') {
    const local = adaptadorOllamaLocal({ direccion: propia(config, 'direccion'), modelo: propia(config, 'modelo'), tareas: propia(config, 'tareas') });
    if (local) return local;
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

/**
 * SCRUM-1987 · El plazo que se cumple: el MENOR entre el de la petición y el tope de la tarea en el
 * registro. Si cualquiera de los dos no es un plazo válido, `null` (y el adaptador ni se llama).
 */
function msMaxConTope(presupuesto: unknown, topeDeLaTarea: unknown): number | null {
  const pedido = msMaxDe(presupuesto);
  const tope = msMaxDe({ msMax: topeDeLaTarea });
  return pedido === null || tope === null ? null : Math.min(pedido, tope);
}

/** SCRUM-1930 · El mismo adaptador, que además recibe la petición entera (esquema y tope de tokens). */
function conPeticion(a: Adaptador, peticion: Peticion<unknown>): Adaptador {
  return { ...a, responder: (tarea, entrada, senal) => a.responder(tarea, entrada, senal, peticion) };
}

async function responderConPlazo(elegido: Adaptador, tarea: TareaId, entrada: unknown, presupuesto: unknown, topeDeLaTarea: unknown): Promise<Resultado<unknown>> {
  const msMax = msMaxConTope(presupuesto, topeDeLaTarea);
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
 *   · SCRUM-1951: el plazo `presupuesto.msMax` se CUMPLE (`responderConPlazo`), y desde SCRUM-1987
 *     nunca por encima del tope `msMax` que la tarea lleva en el registro.
 * Fuera de este fichero, solo la llama `cerebroDelComercio` (delComercio.ts): lo vigila un censo por
 * AST en tests/scrum1951-puerta-unica-msmax.test.mjs.
 */
export function crearCerebro(config?: ConfigCerebro | null): Cerebro {
  let elegido: Adaptador;
  try {
    elegido = conUmbral(elegir(config));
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
        const r = await responderConPlazo(conPeticion(elegido, p), tarea as TareaId, p.entrada, p.presupuesto, definicion.msMax);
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
