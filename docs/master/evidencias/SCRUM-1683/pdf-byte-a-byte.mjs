// SCRUM-1683 · El PDF de un parte firmado, byte a byte, antes y después del cambio de cabecera.
// Uso, desde la raíz:  node docs/master/evidencias/SCRUM-1683/pdf-byte-a-byte.mjs   (necesita `npm run build`)
// Congela el reloj (pdfkit escribe la fecha de creación y deriva de ella el ID) e imprime el sha256.
// Se corrió sobre el `dist/` de origin/main ANTES de tocar y sobre el de la rama DESPUÉS: SCRUM-1683.md.
import crypto from 'node:crypto';
import path from 'node:path';
import { mock } from 'node:test';
import { pathToFileURL } from 'node:url';

mock.timers.enable({ apis: ['Date'], now: new Date('2026-12-23T10:00:00.000Z') });
const D = pathToFileURL(path.join(process.cwd(), 'dist', 'modules', 'jobs')).href + '/';
const { generatePartePdf } = await import(D + 'infra/partePdf.service.js');
const { firmasParaVer } = await import(D + 'domain/firmasDelParte.js');

const params = (cliente, tecnico) => ({
  numero: 'PT-2026-013', fecha: new Date('2026-12-04T08:00:00.000Z'), zona: 'Europe/Madrid',
  emisor: { nombre: 'Emisor de prueba', nif: 'B00000000', direccion: 'C/ Mayor 1', telefono: '600000000', logoUrl: null },
  cliente: { nombre: 'Cliente de prueba', nif: null },
  obra: 'C/ Obra 7', referencia: 'REF-9', tipo: 'mantenimiento', tecnicos: ['Persona Uno'], entrada: '09:00', salida: '11:30',
  desplazamientos: 1, kilometros: 12.5,
  lineas: [
    { bloque: 'mano_obra', unds: 2.5, descripcion: 'Horas de trabajo' },
    { bloque: 'mano_obra', unds: 1, descripcion: 'Desplazamiento' },
    { bloque: 'materiales', unds: 1, descripcion: 'Latiguillo' },
  ],
  notas: 'Queda probado', tiempo: null, fotos: [],
  firmas: firmasParaVer({ firmadoAt: cliente, firmadoPorNombre: 'A', firmadoPorCalidad: 'el_propio_cliente', firmadoTecnicoAt: tecnico, firmadoTecnicoNombre: 'B' }, 'Europe/Madrid'),
  contenidoHash: 'a'.repeat(64),
});
const ANTES = new Date('2026-12-04T09:32:00.000Z');
const HOY = new Date('2026-12-23T04:00:00.000Z');
const DESPUES = new Date('2027-01-15T09:00:00.000Z');
for (const [caso, c, t] of [
  ['firmado el 4-dic por los dos', ANTES, ANTES],
  ['firmado el 23-dic, sólo el técnico', null, HOY],
  ['técnico el 4-dic, cliente el 15-ene', DESPUES, ANTES],
  ['firmado el 15-ene por los dos', DESPUES, DESPUES],
]) {
  const a = await generatePartePdf(params(c, t));
  const b = await generatePartePdf(params(c, t));
  if (!a.equals(b)) { console.error('CIEGO: dos generaciones iguales dan bytes distintos'); process.exit(2); }
  console.log(crypto.createHash('sha256').update(a).digest('hex'), String(a.length).padStart(6), 'B ·', caso);
}
