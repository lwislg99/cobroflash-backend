// src/core/cerebro/delComercio.ts — SCRUM-1925 (1.2·P4) · EL CEREBRO QUE LE TOCA A UN COMERCIO.
//
// Una sola función, para que quien pregunta «¿qué IA tiene este comercio?» (`GET /admin/ia/disponible`
// y, desde SCRUM-1951, `POST /admin/customers/import/analizar`) no elija adaptador por su cuenta: la
// única puerta sigue siendo `crearCerebro` (SCRUM-1924), y fuera de cerebro.ts solo se la llama desde
// AQUÍ (censo por AST en tests/scrum1951-puerta-unica-msmax.test.mjs).
//
// En producción devuelve «ninguno» para TODOS los comercios. SCRUM-1930 (decisión D3, c.24740): dos variables
// de ENTORNO, que no son interruptores de la Parte P (eligen con qué programa se prueba en el ordenador; no
// encienden nada a ningún cliente). 🔴 NUNCA se ponen en Railway, y si alguien las pusiera, `ollama-local`
// no arranca allí (`ollamaLocal.ts`):
//   · `CEREBRO_ADAPTADOR=ollama-local` — cualquier otro valor, o ninguno, es «ninguno»;
//   · `CEREBRO_TAREAS` — las tareas, separadas por comas, que pueden llamar al modelo. Vacía, ninguna.
// La dirección y el modelo van fijos: la decisión no nombra variables para ellos.
//
// La disponibilidad es de TAREAS, no de pantallas: ningún flag del comercio la enciende ni la apaga.
import { crearCerebro, type Cerebro, type TareaId } from './cerebro';

/** El puerto de fábrica de Ollama y el modelo con el que se grabaron las cintas del banco. */
const OLLAMA_LOCAL = { adaptador: 'ollama-local', direccion: 'http://127.0.0.1:11434', modelo: 'qwen2.5:7b-instruct' } as const;

export function cerebroDelComercio(_merchantId: number): Cerebro {
  if (process.env.CEREBRO_ADAPTADOR !== 'ollama-local') return crearCerebro();
  // Sin comprobar aquí los nombres: una tarea que no está en el registro no la sirve la puerta.
  const tareas = (process.env.CEREBRO_TAREAS ?? '').split(',').map((t) => t.trim()) as TareaId[];
  return crearCerebro({ ...OLLAMA_LOCAL, tareas });
}
