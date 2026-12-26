// Imágenes hechas a mano para las pruebas de los PDF (SCRUM-2196). Ninguna es de nadie.
import zlib from 'node:zlib';

const trozo = (tipo, datos) => {
  const largo = Buffer.alloc(4); largo.writeUInt32BE(datos.length);
  const cuerpo = Buffer.concat([Buffer.from(tipo), datos]);
  const crc = Buffer.alloc(4); crc.writeUInt32BE(zlib.crc32(cuerpo));
  return Buffer.concat([largo, cuerpo, crc]);
};
const PASADAS = [[0, 0, 8, 8], [4, 0, 8, 8], [0, 4, 4, 8], [2, 0, 4, 4], [0, 2, 2, 4], [1, 0, 2, 2], [0, 1, 1, 2]];

export function png({ w = 40, h = 30, alfa = false, entrelazado = false, filtro = 0, idat = null } = {}) {
  const canales = alfa ? 4 : 3;
  const cab = Buffer.alloc(13); cab.writeUInt32BE(w, 0); cab.writeUInt32BE(h, 4); cab[8] = 8; cab[9] = alfa ? 6 : 2; cab[12] = entrelazado ? 1 : 0;
  const filas = [];
  for (const [x0, y0, dx, dy] of entrelazado ? PASADAS : [[0, 0, 1, 1]]) {
    for (let y = y0; y < h; y += dy) filas.push(Buffer.from([filtro]), Buffer.alloc(Math.ceil((w - x0) / dx) * canales, 120));
  }
  return Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 13, 10, 26, 10]), trozo('IHDR', cab), trozo('IDAT', idat ?? zlib.deflateSync(Buffer.concat(filas))), trozo('IEND', Buffer.alloc(0))]);
}

/** Lo que el PDF lee de un JPEG: su cabecera. */
export const jpeg = () => Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xc0, 0, 17, 8, 0, 30, 0, 40, 3, 1, 0x22, 0, 2, 0x11, 1, 3, 0x11, 1]), Buffer.alloc(100)]);

/** Una firma que se puede leer, distinta para cada quien. */
export const firmaDePrueba = (quien) => `data:image/png;base64,${Buffer.concat([png({ alfa: true }), Buffer.from(quien)]).toString('base64')}`;

export const imagenes = {
  sanas: { sana: png({ alfa: true }), 'sin alfa': png(), entrelazada: png({ alfa: true, entrelazado: true }), 'entrelazada sin alfa': png({ entrelazado: true }), jpeg: jpeg() },
  ilegibles: { 'ilegible 1': png({ alfa: true, idat: Buffer.from('nada') }), 'ilegible 2': png({ alfa: true, filtro: 9 }) },
};
