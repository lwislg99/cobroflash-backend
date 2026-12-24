// src/core/cerebro/ollamaLocal.ts — SCRUM-1930 (1.2·P2) · EL ADAPTADOR `ollama-local`.
//
// 🔴 SOLO PARA DESARROLLO Y BANCOS. NUNCA SE CONFIGURA EN RAILWAY (decisión D3, SCRUM-1930 c.24740).
// Habla con un Ollama que corre en ESTA máquina, y nada de lo que se le manda sale de ella. Ante cualquier
// duda NO ARRANCA (`null`), y la puerta (`crearCerebro`) se queda en «ninguno». No arranca si:
//   · el entorno es producción o tiene cualquier variable `RAILWAY_*` (staging y `railway run` incluidos);
//   · el proceso manda sus `fetch` por un proxy (los datos saldrían de la máquina aunque la dirección no);
//   · la dirección no es, LETRA POR LETRA, `http://127.0.0.1:<puerto>`;
//   · el modelo no tiene un nombre válido, o es de la nube de Ollama (su inferencia corre fuera:
//     https://docs.ollama.com/cloud).
//
// Aquí solo se llega por `crearCerebro`, que es quien pone la válvula del banco, el plazo `msMax` y el
// «nunca lanza»: este fichero no los repite ni se los salta (no lleva `exentoDelUmbral`). Ni un log: la
// entrada lleva datos personales.
//
// La petición y la respuesta son las de https://docs.ollama.com/api/chat, y los errores los de
// https://docs.ollama.com/api/errors (leídas el 24-dic-2026).
import type { Adaptador, Peticion, Resultado, MotivoFallo, TareaId } from './cerebro';
import { PROMPTS, type PromptDeTarea } from './prompts';

/** `localhost` y `::1` NO valen: el primero lo resuelve el sistema (fichero hosts, DNS) y la decisión dice «solo 127.0.0.1». */
const LOCAL = 'http://127.0.0.1:';

/**
 * El origen al que se llama, o `null`. Se mira el TEXTO, no `new URL(...)`: `URL` convierte `127.1`, `0x7f.1`
 * o `2130706433` en 127.0.0.1 y se traga usuario, contraseña y ruta.
 */
export function origenLocal(direccion: unknown): string | null {
  if (typeof direccion !== 'string' || !direccion.startsWith(LOCAL)) return null;
  const puerto = direccion.slice(LOCAL.length);
  return /^[1-9]\d{0,4}$/.test(puerto) && Number(puerto) <= 65_535 ? LOCAL + puerto : null;
}

/** ¿Es este proceso un ordenador de desarrollo que habla directo, sin proxy? */
export function entornoDeDesarrollo(env: NodeJS.ProcessEnv = process.env, argumentos: readonly string[] = process.execArgv): boolean {
  if (String(env.NODE_ENV ?? '').trim().toLowerCase() === 'production') return false;
  if (Object.keys(env).some((k) => k.toUpperCase().startsWith('RAILWAY_'))) return false;
  return !env.NODE_USE_ENV_PROXY && !`${env.NODE_OPTIONS ?? ''} ${argumentos.join(' ')}`.includes('--use-env-proxy');
}

/** Un nombre de modelo de Ollama que NO es de su nube (`…:cloud`, `…-cloud`). */
function modeloLocal(modelo: unknown): string | null {
  if (typeof modelo !== 'string' || modelo === '' || modelo !== modelo.trim()) return null;
  return modelo.toLowerCase().endsWith('cloud') ? null : modelo;
}

/**
 * Los huecos de la `plantillaUsuario` de cada tarea, o `null` si la entrada no vale. Una tarea sin entrada
 * aquí (o sin prompt en prompts.ts) no se ofrece: su relleno nace con su prompt y su banco.
 */
const HUECOS: Partial<Record<TareaId, (entrada: unknown, p: Readonly<PromptDeTarea>) => Record<string, string> | null>> = {
  // El formato de `{filas}` es el que grabó las cintas del banco (banco-cerebro/hibrido/v4.mjs, `usuarioMapeo`).
  'importador.mapeo_columnas': (entrada, p) => {
    const { ncol, filas } = (entrada ?? {}) as { ncol?: unknown; filas?: unknown };
    if (!Number.isInteger(ncol) || (ncol as number) < 1 || !Array.isArray(filas)) return null;
    return {
      ncol: String(ncol),
      ultima: String((ncol as number) - 1),
      filas: filas.slice(0, p.filasMax).map((f, i) => `fila ${i}: ${JSON.stringify(f)}`).join('\n'),
    };
  },
};

function mensajes(tarea: TareaId, entrada: unknown): { role: string; content: string }[] | null {
  const prompt = PROMPTS[tarea];
  const huecos = prompt && HUECOS[tarea]?.(entrada, prompt);
  if (!prompt || !huecos) return null;
  // De UNA pasada y con función: un `{ncol}` o un `$&` escrito en una celda del fichero se queda como está.
  const usuario = prompt.plantillaUsuario.replace(/\{([^}]+)\}/g, (todo, k: string) => (Object.hasOwn(huecos, k) ? huecos[k] : todo));
  return [{ role: 'system', content: prompt.sistema }, { role: 'user', content: usuario }];
}

const contador = (v: unknown): number | null => (Number.isInteger(v) ? (v as number) : null);

/** El adaptador, o `null` si no puede arrancar. Solo lo llama `elegir` (cerebro.ts). */
export function adaptadorOllamaLocal(config: { direccion: unknown; modelo: unknown; tareas: unknown }): Adaptador | null {
  const origen = origenLocal(config.direccion);
  const modelo = modeloLocal(config.modelo);
  if (origen === null || modelo === null || !entornoDeDesarrollo()) return null;
  // `CEREBRO_TAREAS`: la segunda llave. Sin lista, ninguna tarea.
  const tareas = new Set<unknown>(Array.isArray(config.tareas) ? config.tareas : []);
  const ofrece = (tarea: TareaId): boolean => tareas.has(tarea) && PROMPTS[tarea] !== undefined && HUECOS[tarea] !== undefined;

  // `redirect: 'error'`: un 307 reenviaría el cuerpo, con sus datos, a donde diga la respuesta.
  const pedir = (ruta: string, cuerpo: object, senal: AbortSignal): Promise<Response> => fetch(origen + ruta, {
    method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(cuerpo), redirect: 'error', signal: senal,
  });

  return {
    nombre: 'ollama-local',
    ofrece,
    async responder(tarea, entrada, senal, peticion?: Peticion<unknown>): Promise<Resultado<unknown>> {
      const inicio = Date.now();
      let tokens: { tokensEntrada: number | null; tokensSalida: number | null } = { tokensEntrada: null, tokensSalida: null };
      const coste = () => ({ msPared: Date.now() - inicio, ...tokens, euros: 0 });
      const no = (motivo: MotivoFallo): Resultado<unknown> => ({ ok: false, motivo, modelo, coste: coste() });

      if (!ofrece(tarea)) return no('no_disponible');
      // Para Ollama un `num_predict` negativo es «sin límite»: un tope que no es un entero positivo no llama.
      const tope = peticion?.presupuesto.tokensSalidaMax;
      if (!Number.isSafeInteger(tope) || (tope as number) < 1) return no('presupuesto_agotado');
      const messages = mensajes(tarea, entrada);
      const format = peticion?.esquemaSalida;
      if (!messages || !format || typeof format !== 'object') return no('error');

      let r: Response;
      try {
        // Antes de mandar un solo dato: un modelo con nombre local puede ser un alias de la nube, y
        // /api/show lo dice (`remote_host`, `remote_model`: ShowResponse, api/types.go de Ollama).
        const ficha = await pedir('/api/show', { model: modelo }, senal);
        if (!ficha.ok) return no('no_disponible');
        const f: unknown = await ficha.json();
        if (!f || typeof f !== 'object' || 'remote_host' in f || 'remote_model' in f) return no('no_disponible');
        r = await pedir('/api/chat', {
          model: modelo, messages, format, stream: false, keep_alive: '10m',
          // Los mismos valores con los que se grabaron las cintas del banco.
          options: { temperature: 0, seed: 42, num_ctx: 4096, num_predict: tope },
        }, senal);
      } catch {
        return no('no_disponible'); // Ollama apagado, una redirección, o el plazo (que ya contestó la puerta).
      }
      if (r.status === 404) return no('no_disponible'); // el modelo no está
      if (!r.ok) return no('error');
      const j = (await r.json()) as Record<string, unknown> | null;
      tokens = { tokensEntrada: contador(j?.prompt_eval_count), tokensSalida: contador(j?.eval_count) };
      const contenido = (j?.message as { content?: unknown } | undefined)?.content;
      if (j?.done !== true || typeof contenido !== 'string') return no('error');
      if (j.done_reason === 'length') return no('presupuesto_agotado'); // cortada: un JSON a medias no es una respuesta
      let salida: unknown;
      try { salida = JSON.parse(contenido); } catch { return no('esquema_invalido'); }
      // El esquema lo impone Ollama (`format`) y lo vuelve a comprobar quien llama, que es quien lo escribió.
      return { ok: true, salida, modelo, tareaVersion: '', coste: coste() };
    },
  };
}
