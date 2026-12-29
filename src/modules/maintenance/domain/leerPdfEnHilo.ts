// src/modules/maintenance/domain/leerPdfEnHilo.ts — SCRUM-2198aw
//
// Lo que corre en el HILO APARTE: saca de un PDF cada trozo de texto con su sitio en la hoja. Lo coloca `colocarPdf.ts`. Lo arranca
// `abrirPdf.ts`, que es quien pone los topes y lo corta. `pdfjs-dist` se carga aquí y en ningún otro sitio: el servidor
// arranca sin él.
//
// Del archivo no se ejecuta nada ni se pide nada fuera: sin evaluar código (esta versión ya ni lo trae), sin formularios XFA, sin tipos de letra del
// sistema y sin direcciones de donde traer piezas. Solo se le pide el texto; nunca se dibuja.
import { createRequire } from 'node:module';
import { parentPort, workerData } from 'node:worker_threads';
import { colocarPdf, type Colocado, type LetraDePdf, type PaginaDePdf } from './colocarPdf';

export type EncargoAlHilo = { bytes: Uint8Array; paginasMax: number; trozosMax: number; letrasMax: number };
export type RespuestaDelHilo = Colocado | { error: string; max?: number };

/** Con menos letras no hay ni un punto y su bloque. */
const LETRAS_MIN = 12;

async function leer({ bytes, paginasMax, trozosMax, letrasMax }: EncargoAlHilo): Promise<RespuestaDelHilo> {
  // `pdfjs-dist` busca al cargarse un programa nativo para DIBUJAR. Aquí no se dibuja: se le da uno vacío y no se carga.
  const pedir = createRequire(__filename);
  try {
    const donde = pedir.resolve('@napi-rs/canvas');
    pedir.cache[donde] = { id: donde, filename: donde, loaded: true, exports: {} } as NodeJS.Module;
  } catch { /* no está instalado: mejor */ }
  const lector = await import('pdfjs-dist/legacy/build/pdf.mjs').catch(() => null);
  if (!lector) return { error: 'lector_no_disponible' };
  const { AnnotationType, getDocument, Util, VerbosityLevel } = lector;

  const entero = Buffer.from(bytes.subarray(-2048)).includes('%%EOF'); // antes de leer: el lector se queda los bytes
  const tarea = getDocument({
    data: bytes, verbosity: VerbosityLevel.ERRORS, stopAtErrors: true, isEvalSupported: false, enableXfa: false, useSystemFonts: false, disableFontFace: true,
    useWasm: false, useWorkerFetch: false, isOffscreenCanvasSupported: false, isImageDecoderSupported: false, maxImageSize: 1,
    disableAutoFetch: true, disableRange: true, disableStream: true,
  } as Parameters<typeof getDocument>[0]);
  try {
    const pdf = await tarea.promise;
    if (pdf.numPages > paginasMax) return { error: 'demasiadas_paginas', max: paginasMax };
    const paginas: PaginaDePdf[] = [];
    let trozos = 0, cuantas = 0;
    const cabe = (texto: string) => ++trozos <= trozosMax && (cuantas += texto.length) <= letrasMax;
    for (let n = 1; n <= pdf.numPages; n++) {
      const pagina = await pdf.getPage(n);
      const vista = pagina.getViewport({ scale: 1 });
      const letras: LetraDePdf[] = [];
      const partes = pagina.streamTextContent().getReader();
      for (let parte = await partes.read(); !parte.done; parte = await partes.read()) {
        for (const i of parte.value.items) {
          if (!('str' in i) || i.str.trim() === '') continue;
          if (!cabe(i.str)) return trozos > trozosMax ? { error: 'pdf_demasiado_grande' } : { error: 'demasiado_texto', max: letrasMax };
          const [a, b, c, d, x, y] = Util.transform(vista.transform, i.transform) as number[];
          letras.push({ t: i.str, x, y, w: i.width, h: Math.hypot(c, d), f: i.fontName, giro: Math.abs(a) >= Math.abs(b) ? (a < 0 ? 2 : 0) : b > 0 ? 1 : 3 });
        }
      }
      // Lo escrito en las casillas de un formulario y las notas pegadas encima no están en el texto de la hoja.
      const notas: string[] = [];
      for (const a of await pagina.getAnnotations()) {
        const texto = a.annotationType === AnnotationType.WIDGET ? a.fieldValue : a.contentsObj?.str;
        if (typeof texto !== 'string' || texto.trim() === '' || texto === 'Off') continue;
        if (!cabe(texto)) return { error: 'pdf_demasiado_grande' };
        notas.push(texto);
      }
      paginas.push({ ancho: vista.width, alto: vista.height, letras, notas });
      pagina.cleanup();
    }
    // Un papel escaneado no trae letras, o solo el sello del programa que lo escaneó.
    const escrito = paginas.flatMap((p) => [...p.letras.map((l) => l.t), ...p.notas]).join('');
    if ((escrito.match(/\p{L}/gu)?.length ?? 0) < LETRAS_MIN) return { error: 'pdf_sin_texto' };
    const colocado = colocarPdf(paginas);
    // Un PDF termina con su marca. Sin ella suele ser una descarga a medias: se lee lo que hay, y se dice.
    if (!entero) colocado.dudas.push({ motivo: 'pdf_incompleto', lineas: [], impide: false });
    return colocado;
  } catch (err) {
    return { error: (err as Error)?.name === 'PasswordException' ? 'archivo_con_contrasena' : 'pdf_no_se_lee' };
  }
}

/** El propio archivo: `abrirPdf.ts` lo importa para saber cuál arrancar. Importado, no hace nada. */
export const ARCHIVO_DEL_HILO = __filename;
if (parentPort && (workerData as EncargoAlHilo | null)?.paginasMax) void leer(workerData as EncargoAlHilo).then((r) => parentPort?.postMessage(r));
