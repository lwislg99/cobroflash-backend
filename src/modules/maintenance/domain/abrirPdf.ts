// src/modules/maintenance/domain/abrirPdf.ts — SCRUM-2198aw
//
// Abre un PDF en un hilo aparte y devuelve su texto con el sitio de cada trozo. El servidor no se para mientras tanto: si el
// archivo tarda o pide demasiada memoria, se corta el hilo y se dice.
import { tmpdir } from 'node:os';
import { Worker } from 'node:worker_threads';
import type { Colocado } from './colocarPdf';
import { ARCHIVO_DEL_HILO, type EncargoAlHilo, type RespuestaDelHilo } from './leerPdfEnHilo';

const PAGINAS_MAX = 20;
const TROZOS_MAX = 20_000;
const TIEMPO_MAX_MS = 10_000;
/** Lo que puede crecer la memoria del proceso mientras se lee. La del propio hilo se limita aparte. */
const MEMORIA_MAX = 300 * 1024 * 1024;
const MEMORIA_DEL_HILO_MB = 192;
const CADA_MS = 25;
/** Cuántos a la vez, entre todas las empresas. */
const A_LA_VEZ = 2;
let leyendo = 0;

/** Lanza `no(codigo, max)` si no se puede. Los bytes se copian: quien llama conserva los suyos. */
export async function abrirPdf(
  bytes: Buffer, letrasMax: number, no: (codigo: string, max?: number) => Error, tiempoMax = TIEMPO_MAX_MS,
): Promise<Colocado> {
  if (leyendo >= A_LA_VEZ) throw no('lector_ocupado');
  leyendo++;
  const encargo: EncargoAlHilo = { bytes: new Uint8Array(bytes), paginasMax: PAGINAS_MAX, trozosMax: TROZOS_MAX, letrasMax };
  const deDesarrollo = __filename.endsWith('.ts');
  let hilo: Worker | null = null, reloj: NodeJS.Timeout | undefined;
  try {
    hilo = new Worker(ARCHIVO_DEL_HILO, {
      workerData: encargo, transferList: [encargo.bytes.buffer as ArrayBuffer],
      env: { TEMP: tmpdir(), TMPDIR: tmpdir() }, // las claves del servidor no entran en el hilo
      execArgv: deDesarrollo ? ['-r', 'ts-node/register/transpile-only'] : [],
      resourceLimits: { maxOldGenerationSizeMb: MEMORIA_DEL_HILO_MB, maxYoungGenerationSizeMb: 32 },
      stdout: true, stderr: true, // lo que imprima el lector no va al registro: puede llevar texto del archivo
    });
    const suyo = hilo;
    const desde = Date.now(), base = process.memoryUsage.rss();
    const r = await new Promise<RespuestaDelHilo>((ok) => {
      suyo.once('message', ok);
      suyo.once('error', (err) => ok({ error: (err as NodeJS.ErrnoException).code === 'ERR_WORKER_OUT_OF_MEMORY' ? 'pdf_demasiado_grande' : 'pdf_no_se_lee' }));
      suyo.once('exit', () => ok({ error: 'pdf_no_se_lee' }));
      reloj = setInterval(() => {
        if (Date.now() - desde > tiempoMax || process.memoryUsage.rss() - base > MEMORIA_MAX) ok({ error: 'pdf_demasiado_grande' });
      }, CADA_MS);
    });
    if ('error' in r) throw no(r.error, r.max);
    return r;
  } finally {
    clearInterval(reloj);
    await hilo?.terminate();
    leyendo--;
  }
}
