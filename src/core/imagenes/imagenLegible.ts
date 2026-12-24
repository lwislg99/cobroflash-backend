// src/core/imagenes/imagenLegible.ts — SCRUM-2196 · LOS PDF AGUANTAN UNA IMAGEN QUE NO SE PUEDE LEER.
//
// Se mira la imagen ANTES de dársela a pdfkit: si no se puede leer, el papel sale sin ella. Se leen sus
// trozos aquí, sin abrir un documento, con las mismas cuentas que hace el lector que la va a pintar.
import zlib from 'node:zlib';

/** Tope de lo que se descomprime para mirar. Una foto del panel (1600 px de lado) no llega a 11 MB. */
const TOPE_DESCOMPRIMIDO = 100_000_000;
const HOLGURA = 65_536;

const CANALES: Record<number, number> = { 0: 1, 2: 3, 3: 1, 4: 2, 6: 4 };
const PROFUNDIDADES: Record<number, number[]> = { 0: [1, 2, 4, 8, 16], 2: [8, 16], 3: [1, 2, 4, 8], 4: [8, 16], 6: [8, 16] };
/** Las siete pasadas de un PNG entrelazado: x0, y0, dx, dy. */
const PASADAS = [[0, 0, 8, 8], [4, 0, 8, 8], [0, 4, 4, 8], [2, 0, 4, 4], [0, 2, 2, 4], [1, 0, 2, 2], [0, 1, 1, 2]];

const esPng = (b: Buffer): boolean => b[0] === 0x89 && b.toString('latin1', 1, 4) === 'PNG';

/** Los trozos de un PNG hasta su cierre, o `null` si está cortado. */
function trozosDelPng(b: Buffer): Array<{ tipo: string; datos: Buffer }> | null {
  const trozos: Array<{ tipo: string; datos: Buffer }> = [];
  for (let p = 8; p + 12 <= b.length;) {
    const largo = b.readUInt32BE(p);
    if (p + 12 + largo > b.length) return null;
    const tipo = b.toString('latin1', p + 4, p + 8);
    if (tipo === 'IEND') return trozos;
    trozos.push({ tipo, datos: b.subarray(p + 8, p + 8 + largo) });
    p += 12 + largo;
  }
  return null;
}

function pngLegible(b: Buffer): boolean {
  const trozos = trozosDelPng(b);
  if (!trozos) return false;
  let ancho = 0, alto = 0, bits = 0, color = -1, entrelazado = -1;
  const idat: Buffer[] = [];
  for (const { tipo, datos } of trozos) {
    if (tipo === 'IHDR') {
      if (datos.length !== 13) return false;
      ancho = datos.readUInt32BE(0);
      alto = datos.readUInt32BE(4);
      [bits, color, , , entrelazado] = datos.subarray(8);
    } else if (tipo === 'IDAT') idat.push(datos);
  }
  if (ancho < 1 || alto < 1 || idat.length === 0 || !PROFUNDIDADES[color]?.includes(bits)) return false;
  if (entrelazado !== 0 && entrelazado !== 1) return false;

  const bytesPorPixel = (bits * CANALES[color]) / 8;
  const tramos = (entrelazado === 1 ? PASADAS : [[0, 0, 1, 1]]).map(([x0, y0, dx, dy]) => ({
    filas: Math.max(0, Math.ceil((alto - y0) / dy)),
    bytes: 1 + Math.ceil(Math.max(0, Math.ceil((ancho - x0) / dx)) * bytesPorPixel),
  }));
  const esperado = tramos.reduce((s, t) => s + t.filas * t.bytes, 0);
  if (esperado > TOPE_DESCOMPRIMIDO) return false;

  const crudo = zlib.inflateSync(Buffer.concat(idat), { maxOutputLength: esperado + HOLGURA });
  if (entrelazado === 0 && crudo.length < esperado) return false;
  let pos = 0;
  for (const { filas, bytes } of tramos) {
    for (let f = 0; f < filas && pos < crudo.length; f++, pos += bytes) if (crudo[pos] > 4) return false;
  }
  return true;
}

function jpegLegible(b: Buffer): boolean {
  for (let p = 2; p < b.length;) {
    const marca = b.readUInt16BE(p);
    if (marca >= 0xffc0 && marca <= 0xffcf && marca !== 0xffc4) return b.readUInt16BE(p + 5) > 0 && b.readUInt16BE(p + 7) > 0;
    p += 2 + b.readUInt16BE(p + 2);
  }
  return false;
}

/** ¿Es un JPEG o un PNG que se puede leer entero? Decide por los bytes, no por el tipo declarado. */
export function imagenLegible(datos: Uint8Array | null | undefined): boolean {
  if (!datos || datos.length < 4) return false;
  const b = Buffer.from(datos.buffer, datos.byteOffset, datos.byteLength);
  try {
    if (b[0] === 0xff && b[1] === 0xd8) return jpegLegible(b);
    if (esPng(b)) return pngLegible(b);
  } catch { /* bytes rotos */ }
  return false;
}

/** Para poner delante de `doc.image`, DENTRO de su `try`: lo ilegible sigue el mismo camino que ya tenía. */
export function exigirImagenLegible(datos: Uint8Array | null | undefined): void {
  if (!imagenLegible(datos)) throw new Error('imagen_ilegible');
}

const bytesDe = (dataUri: string): Buffer => Buffer.from(dataUri.slice(dataUri.indexOf(',') + 1), 'base64');

/** Una firma que llega como data-URI. */
export function firmaLegible(dataUri: string): boolean {
  return imagenLegible(bytesDe(dataUri));
}

/**
 * Lo que entra como firma en el parte y en el albarán: todo menos un PNG completo que no se puede leer. Lo que
 * ni siquiera es una imagen sigue entrando como hasta hoy, y el papel sale sin trazo.
 */
export function firmaAdmisible(dataUri: string): boolean {
  const b = bytesDe(dataUri);
  return imagenLegible(b) || !esPng(b) || trozosDelPng(b) === null;
}

/** El logo al subirlo. WebP se admite como hasta hoy: las páginas lo pintan y el PDF sale sin él. */
export function logoLegible(dataUri: string): boolean {
  const b = bytesDe(dataUri);
  return imagenLegible(b) || (b.toString('latin1', 0, 4) === 'RIFF' && b.toString('latin1', 8, 12) === 'WEBP');
}
