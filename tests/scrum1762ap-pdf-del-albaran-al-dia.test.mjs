// tests/scrum1762ap-pdf-del-albaran-al-dia.test.mjs — SCRUM-1762ap, el PDF del albarán sin firmar dice lo que hay HOY.
//
// Bajar, cambiar una línea y volver a bajar daba el papel de antes: el fichero se guardaba y se volvía a servir.
// Rutas y servicio REALES de `dist/` sobre una base doblada CON estado; se lee el TEXTO del PDF que llega por HTTP.
// QUÉ NO MIDE: la maquetación, ni la subida a Meta (va doblada: se guardan los bytes que se le entregan).
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import express from 'express';
import { inyectarBase, moduloDeDist, MERCHANT, CLIENTE } from './_envio-doblado.mjs';
import { reqDeSesion } from './_arnes-de-router.mjs';
import { textoDePdf, contiene } from './_pdf-texto.mjs';

export const MUTACIONES_QUE_ME_TUMBAN = [
  { fichero: 'src/modules/jobs/domain/albaran.service.ts', de: "const deUnSoloUso = sinPrecios || albaran.estado !== 'firmado';", a: 'const deUnSoloUso = sinPrecios;', cae: 'SCRUM-1762ap · 🔴 sin firmar: bajar, cambiar una línea y volver a bajar da la línea nueva' },
  { fichero: 'src/modules/jobs/domain/albaran.service.ts', de: "const deUnSoloUso = sinPrecios || albaran.estado !== 'firmado';", a: 'const deUnSoloUso = sinPrecios;', cae: 'SCRUM-1762ap · 🔴 sin firmar: el logo y la dirección de la empresa también salen al día' },
  { fichero: 'src/modules/jobs/domain/albaran.service.ts', de: "const deUnSoloUso = sinPrecios || albaran.estado !== 'firmado';", a: 'const deUnSoloUso = sinPrecios;', cae: 'SCRUM-1762ap · 🔴 si al firmar falla el papel, por WhatsApp no sale el de antes de firmar' },
  { fichero: 'src/modules/jobs/domain/albaran.service.ts', de: "const deUnSoloUso = sinPrecios || albaran.estado !== 'firmado';", a: "const deUnSoloUso = albaran.estado !== 'firmado';", cae: 'SCRUM-1762ap · 🔴 el papel sin firmar y el del operario no se quedan en el disco' },
  { fichero: 'src/modules/jobs/domain/albaran.service.ts', de: '-${crypto.randomUUID()}.pdf`', a: '-nuevo.pdf`', cae: 'SCRUM-1762ap · 🔴 veinte descargas a la vez, y otra que cambia en medio: todas enteras y ninguna se cruza' },
  { fichero: 'src/modules/jobs/domain/albaran.service.ts', de: 'const guardado = !deUnSoloUso && await', a: 'const guardado = deUnSoloUso && await', cae: 'SCRUM-1762ap · el firmado se sigue sirviendo del mismo fichero, sin rehacerlo' },
  { fichero: 'src/modules/jobs/domain/albaran.service.ts', de: 'nombreDeArchivo: nuevo,', a: 'nombreDeArchivo: deUnSoloUso ? nuevo : `${albaran.merchantId}-${albaran.numero}.pdf`,', cae: 'SCRUM-1762ap · 🔴 el firmado que se perdió en un despliegue, pedido por varios a la vez: todos lo reciben entero' },
  { fichero: 'src/modules/jobs/app/routes/albaranes.routes.ts', de: 'if (deUnSoloUso) finished(res,', a: 'if (false) finished(res,', cae: 'SCRUM-1762ap · 🔴 el papel sin firmar y el del operario no se quedan en el disco' },
];

const SERVICIO = '../dist/modules/jobs/domain/albaran.service.js';
const ENVIO = '../dist/modules/jobs/domain/albaranWhatsApp.service.js';
const RUTAS = '../dist/modules/jobs/app/routes/albaranes.routes.js';
const DIA = new Date('2026-12-01T10:00:00Z');
const NUMERO = `AL-1762AP-${process.pid}`;
const PUNTO = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==';
const linea = (concepto) => ({ concepto, cantidad: 1, unidad: 'ud' });
const BASE = {
  id: 801, numero: NUMERO, merchantId: MERCHANT, jobId: 77, version: 1, estado: 'emitido', modoValoracion: 'SIN_VALORAR',
  ocultarPreciosEnDocumento: false, signatureUrl: null, firmadoAt: null, evidenciaFirma: null, firmadoPorNombre: null, firmadoPorCalidad: null,
  contentHash: null, notas: null, docHeaderText: null, fechaEntrega: null, lugarEntrega: null, pdfUrl: null, invoiceId: null,
  customerName: 'Ana', customerLegalName: null, customerTaxId: null, customerEmail: null, customerPhone: null,
  lineas: [linea('Grifo viejo')], fecha: DIA, createdAt: DIA, updatedAt: DIA,
};
const EMPRESA = { id: MERCHANT, name: 'Taller', legalName: null, taxId: null, address: 'Calle Antigua', logoUrl: null, logoTamano: 100,
  logoTamanoHistorial: null, whatsappPhone: null, timezone: 'Europe/Madrid', country: 'ES', flags: null };
const TRABAJO = { id: 77, merchantId: MERCHANT, customerId: CLIENTE, titulo: 'Baño', direccion: null, quoteId: null };
const FICHA = { id: CLIENTE, merchantId: MERCHANT, name: 'Ana', legalName: null, taxId: null, phone: '34000001762', mobile: null, waOptOut: false };

let fila; let empresa; let alLeerEmpresa = null;
const actualiza = ({ data }) => {
  const { version, ...resto } = data;
  fila = { ...fila, ...resto, version: version?.increment ? fila.version + version.increment : version ?? fila.version };
  return { ...fila };
};
inyectarBase({
  'albaran.findUnique': () => ({ ...fila }), 'albaran.findFirst': () => ({ ...fila }), 'albaran.update': actualiza,
  'job.findUnique': () => ({ ...TRABAJO }), 'job.findFirst': () => ({ ...TRABAJO }),
  'customer.findUnique': () => ({ ...FICHA }), 'customer.findFirst': () => ({ ...FICHA }),
  'merchant.findUnique': async () => { const e = { ...empresa }; await alLeerEmpresa?.(); return e; },
}, [SERVICIO, ENVIO, RUTAS]);
const servicio = moduloDeDist(SERVICIO);
const { albaranesDir } = moduloDeDist('../dist/core/storage/dirs.js');
const DEFINITIVO = `${albaranesDir}/${MERCHANT}-${NUMERO}.pdf`;
const enDisco = () => fs.readdirSync(albaranesDir).filter((f) => f.includes(NUMERO));

const app = express();
app.use(express.json());
app.use((req, _res, next) => { Object.assign(req, reqDeSesion({ rol: 'admin', merchantId: MERCHANT, teamMemberId: null })); next(); });
app.use('/admin/albaranes', moduloDeDist(RUTAS).default);
const server = app.listen(0, '127.0.0.1');
await new Promise((r) => server.once('listening', r));
const limpia = () => { for (const f of enDisco()) fs.rmSync(`${albaranesDir}/${f}`, { force: true }); };
after(() => { server.close(); limpia(); });

const pedir = (method, ruta, cuerpo) => new Promise((ok, mal) => {
  const req = http.request({ host: '127.0.0.1', port: server.address().port, path: `/admin/albaranes/801${ruta}`, method, agent: false, headers: { 'content-type': 'application/json' } }, (r) => {
    const t = [];
    r.on('data', (x) => t.push(x));
    r.on('error', mal);
    r.on('end', () => ok({ status: r.statusCode, largo: Number(r.headers['content-length']), cuerpo: Buffer.concat(t) }));
  });
  req.on('error', mal);
  req.end(cuerpo && JSON.stringify(cuerpo));
});
/** Baja el PDF y devuelve su texto. SUELO: entero, legible y de este albarán. */
async function bajar() {
  const r = await pedir('GET', '/pdf');
  assert.equal(r.status, 200, `la descarga contesta ${r.status}: ${r.cuerpo.toString('utf8').slice(0, 120)}`);
  assert.equal(r.cuerpo.length, r.largo, '🔴 llegan menos bytes de los anunciados');
  assert.ok(r.cuerpo.subarray(0, 5).equals(Buffer.from('%PDF-')) && r.cuerpo.subarray(-8).includes('%%EOF'), '🔴 el PDF llega a medio escribir');
  const texto = textoDePdf(r.cuerpo);
  assert.ok(contiene(texto, NUMERO), 'CIEGO: no encuentro el número del albarán en el PDF');
  return { texto, bytes: r.cuerpo };
}
function empezar(cambios = {}) { limpia(); fila = { ...BASE, ...cambios }; empresa = { ...EMPRESA }; alLeerEmpresa = null; }
const FIRMADO = { estado: 'firmado', firmadoAt: DIA, signatureUrl: PUNTO, firmadoPorNombre: 'Ana Firmante' };
/** Espera a que se cumpla: el borrado llega justo después de que el cliente tenga el PDF. */
async function hasta(cond) { for (let i = 0; i < 100 && !cond(); i += 1) await new Promise((r) => setTimeout(r, 20)); return cond(); }

test('SCRUM-1762ap · 🔴 sin firmar: bajar, cambiar una línea y volver a bajar da la línea nueva', async () => {
  empezar();
  assert.ok(contiene((await bajar()).texto, 'Grifo viejo'), 'CIEGO: la primera descarga no trae la línea');
  const r = await pedir('PATCH', '', { version: 1, lineas: [linea('Caldera nueva')] });
  assert.equal(r.status, 200, `CIEGO: la edición no entró: ${r.cuerpo}`);
  const { texto } = await bajar();
  assert.ok(contiene(texto, 'Caldera nueva'), '🔴 el PDF no trae la línea nueva: se ha servido el de antes');
  assert.ok(!contiene(texto, 'Grifo viejo'), '🔴 el PDF sigue diciendo la línea que ya no está');
});

test('SCRUM-1762ap · 🔴 sin firmar: el logo y la dirección de la empresa también salen al día', async () => {
  empezar();
  const antes = await bajar();
  assert.ok(contiene(antes.texto, 'Calle Antigua') && !antes.bytes.includes('/Subtype /Image'), 'CIEGO: el punto de partida no es el que digo');
  empresa = { ...empresa, address: 'Avenida Moderna', logoUrl: PUNTO };
  const { texto, bytes } = await bajar();
  assert.ok(contiene(texto, 'Avenida Moderna'), '🔴 sale la dirección de antes');
  assert.ok(bytes.includes('/Subtype /Image'), '🔴 el logo nuevo no sale');
});

test('SCRUM-1762ap · 🔴 veinte descargas a la vez, y otra que cambia en medio: todas enteras y ninguna se cruza', async () => {
  empezar();
  // La lenta lee el albarán y se queda parada; mientras, se edita y se baja otra vez. Al soltarla, cada una con lo suyo.
  let suelta; let dentro;
  const parada = new Promise((r) => { suelta = r; });
  const llego = new Promise((r) => { dentro = r; });
  alLeerEmpresa = () => { alLeerEmpresa = null; dentro(); return parada; };
  const lenta = bajar();
  await llego;
  fila = { ...fila, lineas: [linea('Caldera nueva')] };
  const rapidas = Array.from({ length: 20 }, () => bajar());
  suelta();
  assert.ok(contiene((await lenta).texto, 'Grifo viejo'), '🔴 la primera descarga trae el papel de otra');
  for (const { texto } of await Promise.all(rapidas)) assert.ok(contiene(texto, 'Caldera nueva'), '🔴 una descarga trae el papel de otra');
});

test('SCRUM-1762ap · 🔴 el papel sin firmar y el del operario no se quedan en el disco', async () => {
  empezar({ modoValoracion: 'VALORADO', lineas: [{ ...linea('Grifo viejo'), precioUnitario: 987.65, tipoIva: 21 }] });
  assert.ok(contiene((await bajar()).texto, '987,65'), 'CIEGO: el papel del administrador no trae el precio');
  assert.ok(await hasta(() => enDisco().length === 0), `🔴 se queda en el disco: ${enDisco()}`);
  empezar({ ...fila, ...FIRMADO });
  const papeles = moduloDeDist('../dist/modules/jobs/infra/albaranPdf.service.js');
  const deVerdad = papeles.generateAlbaranPdf;
  const nombres = [];
  papeles.generateAlbaranPdf = (p) => { nombres.push(p.nombreDeArchivo); return deVerdad(p); };
  try {
    for (let i = 0; i < 2; i += 1) {
      const { diskPath, deUnSoloUso } = await servicio.ensureAlbaranPdf(801, false, { sinPrecios: true });
      assert.ok(!contiene(textoDePdf(diskPath), '987,65'), '🔴 el papel del operario lleva el precio');
      assert.equal(deUnSoloUso, true, '🔴 el papel del operario se quedaría en el disco');
      fs.rmSync(diskPath);
    }
  } finally { papeles.generateAlbaranPdf = deVerdad; }
  assert.equal(new Set(nombres).size, 2, '🔴 dos descargas del operario escriben en el mismo fichero');
  assert.ok(!fs.existsSync(DEFINITIVO), '🔴 el papel del operario ha ocupado el sitio del firmado');
});

test('SCRUM-1762ap · el firmado se sigue sirviendo del mismo fichero, sin rehacerlo', async () => {
  empezar(FIRMADO);
  const primera = await bajar();
  assert.ok(contiene(primera.texto, 'Ana Firmante'), 'CIEGO: el firmado no trae a quien firmó');
  assert.deepEqual(enDisco(), [`${MERCHANT}-${NUMERO}.pdf`], '🔴 el firmado no queda guardado con su nombre de siempre');
  empresa = { ...empresa, address: 'Avenida Moderna' };
  assert.ok((await bajar()).bytes.equals(primera.bytes), '🔴 el firmado se ha rehecho');
});

test('SCRUM-1762ap · 🔴 el firmado que se perdió en un despliegue, pedido por varios a la vez: todos lo reciben entero', async () => {
  empezar({ ...FIRMADO, pdfUrl: '/admin/albaranes/801/pdf', lineas: Array.from({ length: 400 }, (_, i) => linea(`Pieza ${i}`)) });
  // Se pide otra vez en cuanto aparece el fichero definitivo: ahí es donde se servía a medias.
  const primera = bajar();
  assert.ok(await hasta2(() => fs.existsSync(DEFINITIVO)), 'CIEGO: el fichero definitivo no llega a aparecer');
  const enCuantoAparece = fs.readFileSync(DEFINITIVO);
  assert.ok(enCuantoAparece.subarray(-8).includes('%%EOF'), '🔴 el fichero que se sirve aparece a medio escribir');
  await Promise.all([primera, ...Array.from({ length: 8 }, () => bajar())]);
  assert.equal(enDisco().length, 1, `🔴 quedan restos: ${enDisco()}`);
});
/** Como `hasta`, pero mirando en cada vuelta del bucle de eventos. */
async function hasta2(cond) { for (let i = 0; i < 200000 && !cond(); i += 1) await new Promise((r) => setImmediate(r)); return cond(); }

test('SCRUM-1762ap · 🔴 si al firmar falla el papel, por WhatsApp no sale el de antes de firmar', async () => {
  empezar();
  await bajar(); // el papel sin firma ya se bajó una vez
  fila = { ...fila, ...FIRMADO };
  const papeles = moduloDeDist('../dist/modules/jobs/infra/albaranPdf.service.js');
  const deVerdad = papeles.generateAlbaranPdf;
  papeles.generateAlbaranPdf = async () => { throw new Error('disco lleno'); };
  await assert.rejects(servicio.ensureAlbaranPdf(801, true), /disco lleno/);
  papeles.generateAlbaranPdf = deVerdad;
  const wa = moduloDeDist('../dist/integrations/whatsapp.js');
  let adjunto = null;
  const subir = wa.uploadWhatsAppMedia;
  wa.uploadWhatsAppMedia = async ({ buffer }) => { adjunto = buffer; return null; };
  try { await moduloDeDist(ENVIO).sendAlbaranFirmadoWhatsApp(801); } finally { wa.uploadWhatsAppMedia = subir; }
  assert.ok(adjunto, 'CIEGO: el envío no llegó a adjuntar nada');
  assert.ok(contiene(textoDePdf(adjunto), 'Ana Firmante'), '🔴 al cliente le llega como firmado el papel de antes de firmar');
});
