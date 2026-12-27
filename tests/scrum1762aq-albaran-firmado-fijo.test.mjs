// tests/scrum1762aq-albaran-firmado-fijo.test.mjs — SCRUM-1762aq, el PDF del albarán firmado se conserva como se firmó.
//
// Vivía en el disco del servidor, que se vacía en cada despliegue, y se rehacía con los datos de la empresa de ese día.
// Rutas y servicio REALES de `dist/` sobre una base doblada con estado, con un «volumen» que es una carpeta temporal.
// QUÉ NO MIDE: el volumen de Railway de verdad, ni la subida a Meta (va doblada: se guardan los bytes que se le entregan).
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import express from 'express';
import { reqDeSesion } from './_arnes-de-router.mjs';
import { inyectarBase, moduloDeDist, MERCHANT, CLIENTE } from './_envio-doblado.mjs';
import { textoDePdf, contiene } from './_pdf-texto.mjs';

export const MUTACIONES_QUE_ME_TUMBAN = [
  { fichero: 'src/core/storage/dirs.ts', de: "? path.join(process.env.RAILWAY_VOLUME_MOUNT_PATH, 'albaranes')", a: '? albaranesDir', cae: 'SCRUM-1762aq · 🔴 tras un despliegue y con la empresa cambiada, el papel firmado es el mismo, byte a byte' },
  { fichero: 'src/modules/jobs/infra/albaranFirmadoGuardado.ts', de: 'await fs.promises.copyFile(p.temporal, copia);', a: 'await fs.promises.copyFile(p.temporal, p.definitivo); await fs.promises.copyFile(p.temporal, copia);', cae: 'SCRUM-1762aq · 🔴 disco lleno: se firma, se descarga y se manda igual, y no queda nada a medias' },
  { fichero: 'src/modules/jobs/infra/albaranFirmadoGuardado.ts', de: '    await fs.promises.rm(copia, { force: true }).catch(() => {});\n    return false;', a: '    return false;', cae: 'SCRUM-1762aq · 🔴 disco lleno: se firma, se descarga y se manda igual, y no queda nada a medias' },
  { fichero: 'src/modules/jobs/infra/albaranFirmadoGuardado.ts', de: '    return false;', a: '    throw e;', cae: 'SCRUM-1762aq · 🔴 carpeta en la que no se puede escribir: se firma, se descarga y se manda igual' },
  { fichero: 'src/modules/jobs/infra/albaranFirmadoGuardado.ts', de: "(${e?.code || 'sin código'})", a: '(${e?.message})', cae: 'SCRUM-1762aq · 🔴 carpeta en la que no se puede escribir: se firma, se descarga y se manda igual' },
  { fichero: 'src/modules/jobs/infra/albaranFirmadoGuardado.ts', de: 'if (p.pisar || !guardadoDeEste(p.definitivo, p)) {', a: 'if (true) {', cae: 'SCRUM-1762aq · 🔴 el perdido, pedido por dos a la vez con la empresa cambiando en medio: queda el primero' },
  { fichero: 'src/modules/jobs/infra/albaranFirmadoGuardado.ts', de: 'if (p.pisar || !guardadoDeEste(p.definitivo, p)) {', a: 'if (!guardadoDeEste(p.definitivo, p)) {', cae: 'SCRUM-1762aq · `force` rehace el que ya estaba guardado' },
  { fichero: 'src/modules/jobs/infra/albaranFirmadoGuardado.ts', de: '> REHECHO_DESDE_MS', a: '> Infinity', cae: 'SCRUM-1762aq · 🔴 el perdido se rehace una vez, se queda fijo y el log lo dice sólo con ids' },
  { fichero: 'src/modules/jobs/infra/albaranFirmadoGuardado.ts', de: 'a.firmadoAt?.getTime() ?? 0', a: '0', cae: 'SCRUM-1762aq · 🔴 al firmar no se puede guardar y ya había un papel con ese número: no se sirve el de otro' },
  { fichero: 'src/modules/jobs/infra/albaranFirmadoGuardado.ts', de: 'Math.max(a.createdAt.getTime(), ', a: 'Math.max(0, ', cae: 'SCRUM-1762aq · 🔴 al firmar no se puede guardar y ya había un papel con ese número: no se sirve el de otro' },
  { fichero: 'src/modules/jobs/infra/albaranFirmadoGuardado.ts', de: 'if (p.pisar || !guardadoDeEste(p.definitivo, p)) {', a: 'if (p.pisar || !fs.existsSync(p.definitivo)) {', cae: 'SCRUM-1762aq · 🔴 al firmar no se puede guardar y ya había un papel con ese número: no se sirve el de otro' },
  { fichero: 'src/modules/jobs/domain/albaran.service.ts', de: 'const guardado = !deUnSoloUso && await', a: 'const guardado = await', cae: 'SCRUM-1762aq · 🔴 ni el de sin firmar ni el del operario pasan por el volumen' },
  { fichero: 'src/modules/jobs/domain/albaran.service.ts', de: 'pisar: force || albaran.pdfUrl !== pdfUrl,', a: 'pisar: force,', cae: 'SCRUM-1762aq · 🔴 otro albarán con el mismo número (la demo los repite) no recibe el papel del anterior' },
  { fichero: 'src/modules/jobs/domain/albaran.service.ts', de: 'if (!deUnSoloUso && !force &&', a: 'if (!deUnSoloUso && force &&', cae: 'SCRUM-1762aq · el guardado se sirve sin volver a hacerlo' },
  { fichero: 'src/modules/jobs/app/routes/albaranes.routes.ts', de: 'await soltarPdfDeUnSoloUso(pdf);', a: '', cae: 'SCRUM-1762aq · 🔴 disco lleno: se firma, se descarga y se manda igual, y no queda nada a medias' },
  { fichero: 'src/modules/jobs/app/routes/albaranPublic.routes.ts', de: 'await soltarPdfDeUnSoloUso(pdf);', a: '', cae: 'SCRUM-1762aq · 🔴 disco lleno al firmar desde el enlace: el cliente firma igual y no queda nada suelto' },
  { fichero: 'src/modules/jobs/domain/albaranWhatsApp.service.ts', de: 'await soltarPdfDeUnSoloUso(pdf);', a: '', cae: 'SCRUM-1762aq · 🔴 disco lleno: se firma, se descarga y se manda igual, y no queda nada a medias' },
];

// ANTES de cargar `dist/`: `dirs.js` lee el volumen al cargarse. Fuera del árbol (SCRUM-824).
const VOLUMEN = fs.mkdtempSync(path.join(os.tmpdir(), 'scrum1762aq-'));
process.env.RAILWAY_VOLUME_MOUNT_PATH = VOLUMEN;
const SERVICIO = '../dist/modules/jobs/domain/albaran.service.js';
const ENVIO = '../dist/modules/jobs/domain/albaranWhatsApp.service.js';
const RUTAS = '../dist/modules/jobs/app/routes/albaranes.routes.js';
const PUBLICA = '../dist/modules/jobs/app/routes/albaranPublic.routes.js';
const DIA = new Date('2026-12-01T10:00:00Z');
const NUMERO = `AL-1762AQ-${process.pid}`;
const TOKEN = 'a'.repeat(32);
const PUNTO = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==';
const BASE = {
  id: 802, numero: NUMERO, merchantId: MERCHANT, jobId: 77, version: 1, estado: 'emitido', modoValoracion: 'SIN_VALORAR',
  ocultarPreciosEnDocumento: false, signatureUrl: null, firmadoAt: null, evidenciaFirma: null, firmadoPorNombre: null, firmadoPorCalidad: null,
  contentHash: null, notas: null, docHeaderText: null, fechaEntrega: null, lugarEntrega: null, pdfUrl: null, invoiceId: null, firmaToken: TOKEN,
  customerName: 'Ana Clienta', customerLegalName: null, customerTaxId: null, customerEmail: null, customerPhone: null,
  lineas: [{ concepto: 'Grifo', cantidad: 1, unidad: 'ud' }], fecha: DIA, createdAt: DIA, updatedAt: DIA,
};
const FIRMADO = { estado: 'firmado', firmadoAt: DIA, signatureUrl: PUNTO, firmadoPorNombre: 'Ana Firmante' };
const EMPRESA = { id: MERCHANT, name: 'Taller Antiguo', legalName: null, taxId: 'B00000001', address: 'Calle Antigua', logoUrl: null, logoTamano: 100,
  logoTamanoHistorial: null, whatsappPhone: null, timezone: 'Europe/Madrid', country: 'ES', flags: null };
const TRABAJO = { id: 77, merchantId: MERCHANT, customerId: CLIENTE, titulo: 'Baño', direccion: null, quoteId: null };
const FICHA = { id: CLIENTE, merchantId: MERCHANT, name: 'Ana Clienta', legalName: null, taxId: null, phone: '34000001762', mobile: null, waOptOut: false };

let fila; let empresa; let alLeerEmpresa = null;
const actualiza = ({ data }) => { fila = { ...fila, ...data }; return { ...fila }; };
inyectarBase({
  'albaran.findUnique': () => ({ ...fila }), 'albaran.findFirst': () => ({ ...fila }), 'albaran.update': actualiza,
  'job.findUnique': () => ({ ...TRABAJO }), 'job.findFirst': () => ({ ...TRABAJO }),
  'customer.findUnique': () => ({ ...FICHA }), 'customer.findFirst': () => ({ ...FICHA }),
  'merchant.findUnique': async () => { const e = { ...empresa }; await alLeerEmpresa?.(); return e; },
}, [SERVICIO, ENVIO, RUTAS, PUBLICA]);
const servicio = moduloDeDist(SERVICIO);
const { albaranesDir, albaranesFirmadosDir } = moduloDeDist('../dist/core/storage/dirs.js');
const wa = moduloDeDist('../dist/integrations/whatsapp.js');
const FIJO = path.join(VOLUMEN, 'albaranes', `${MERCHANT}-${NUMERO}.pdf`);
const sueltos = () => fs.readdirSync(albaranesDir).filter((f) => f.includes(NUMERO));
const enVolumen = () => { try { return fs.readdirSync(path.join(VOLUMEN, 'albaranes')); } catch { return []; } };
/** Un despliegue: el disco del servidor se vacía y el volumen se queda. */
const despliegue = () => { for (const f of sueltos()) fs.rmSync(path.join(albaranesDir, f), { force: true }); };

const app = express();
app.use(express.json());
app.use('/admin/albaranes', (req, _res, next) => { Object.assign(req, reqDeSesion({ rol: 'admin', merchantId: MERCHANT, teamMemberId: null, merchant: { ...EMPRESA, subscriptionStatus: 'active' } })); next(); });
app.use('/admin/albaranes', moduloDeDist(RUTAS).default);
app.use('/albaran', moduloDeDist(PUBLICA).default);
const server = app.listen(0, '127.0.0.1');
await new Promise((r) => server.once('listening', r));
after(() => { server.close(); despliegue(); fs.rmSync(VOLUMEN, { recursive: true, force: true }); });

const pedir = (method, ruta, cuerpo) => new Promise((ok, mal) => {
  const req = http.request({ host: '127.0.0.1', port: server.address().port, path: ruta, method, agent: false, headers: { 'content-type': 'application/json' } }, (r) => {
    const t = [];
    r.on('data', (x) => t.push(x));
    r.on('error', mal);
    r.on('end', () => ok({ status: r.statusCode, cuerpo: Buffer.concat(t) }));
  });
  req.on('error', mal);
  req.end(cuerpo && JSON.stringify(cuerpo));
});
/** Baja el PDF. SUELO: entero, legible y de este albarán. */
async function bajar() {
  const r = await pedir('GET', '/admin/albaranes/802/pdf');
  assert.equal(r.status, 200, `la descarga contesta ${r.status}: ${r.cuerpo.toString('utf8').slice(0, 120)}`);
  assert.ok(r.cuerpo.subarray(-8).includes('%%EOF'), '🔴 el PDF llega a medio escribir');
  const texto = textoDePdf(r.cuerpo);
  assert.ok(contiene(texto, NUMERO), 'CIEGO: no encuentro el número del albarán en el PDF');
  return { texto, bytes: r.cuerpo };
}
const firmarEnObra = () => pedir('POST', '/admin/albaranes/802/firmar', { signatureData: PUNTO, firmadoPorNombre: 'Ana Firmante' });
/** Lo que se le entrega a Meta como adjunto. */
async function mandarPorWhatsApp() {
  const deVerdad = wa.uploadWhatsAppMedia;
  let adjunto = null;
  wa.uploadWhatsAppMedia = async ({ buffer }) => { adjunto = buffer; return null; };
  try { await moduloDeDist(ENVIO).sendAlbaranFirmadoWhatsApp(802); } finally { wa.uploadWhatsAppMedia = deVerdad; }
  assert.ok(adjunto, 'CIEGO: el envío no llegó a adjuntar nada');
  return adjunto;
}
async function hasta(cond) { for (let i = 0; i < 100 && !cond(); i += 1) await new Promise((r) => setTimeout(r, 20)); return cond(); }
/** Corre `fn` apuntando lo que sale por el log con la marca del guardado. */
async function conLog(fn) {
  const log = []; const { warn, error } = console;
  console.warn = (...a) => { log.push(a.join(' ')); }; console.error = (...a) => { log.push(a.join(' ')); };
  try { await fn(); } finally { console.warn = warn; console.error = error; }
  const mios = log.filter((l) => l.includes('[albaran-firmado]'));
  for (const l of mios) for (const dato of ['Ana', NUMERO, 'Taller', VOLUMEN]) assert.ok(!l.includes(dato), `🔴 el log lleva algo más que ids: ${l}`);
  return mios;
}
function empezar(cambios = {}) {
  despliegue();
  fs.rmSync(path.join(VOLUMEN, 'albaranes'), { recursive: true, force: true });
  fila = { ...BASE, ...cambios }; empresa = { ...EMPRESA }; alLeerEmpresa = null;
}
const EMPRESA_CAMBIADA = { name: 'Taller Moderno', taxId: 'B99999999', address: 'Avenida Moderna', logoUrl: PUNTO, timezone: 'America/Mexico_City' };

/** Con el guardado roto: firmar, descargar y mandar funcionan, y no se queda nada por el camino. */
async function todoFuncionaSinGuardar(codigo) {
  const log = await conLog(async () => {
    const r = await firmarEnObra();
    assert.equal(r.status, 200, `🔴 no se puede firmar: ${r.cuerpo}`);
    assert.equal(fila.estado, 'firmado', '🔴 la firma no se ha guardado');
    assert.deepEqual(sueltos(), [], '🔴 al firmar se queda un papel suelto en el disco');
    assert.ok(contiene((await bajar()).texto, 'Ana Firmante'), '🔴 la descarga no trae la firma');
    assert.ok(await hasta(() => sueltos().length === 0), `🔴 tras descargar queda suelto: ${sueltos()}`);
    assert.ok(contiene(textoDePdf(await mandarPorWhatsApp()), 'Ana Firmante'), '🔴 el WhatsApp no lleva el firmado');
    assert.deepEqual(sueltos(), [], '🔴 tras mandarlo queda un papel suelto en el disco');
  });
  assert.equal(log.length, 3, `🔴 el fallo no queda en el log cada vez: ${log.join(' | ')}`);
  for (const l of log) assert.ok(l.includes(codigo) && l.includes('albaran=802') && l.includes(`merchant=${MERCHANT}`), `🔴 el log no dice qué pasó ni a quién: ${l}`);
}
async function conDiscoLleno(fn) {
  const deVerdad = fs.promises.copyFile;
  // Como un disco lleno de verdad: escribe un trozo y falla.
  fs.promises.copyFile = async (de, a) => {
    fs.writeFileSync(path.join(VOLUMEN, 'albaranes', path.basename(a)), fs.readFileSync(de).subarray(0, 300));
    if (a.endsWith('.tmp')) throw Object.assign(new Error(`ENOSPC: no space left on device, copyfile '${de}'`), { code: 'ENOSPC' });
  };
  try { await fn(); } finally { fs.promises.copyFile = deVerdad; }
}

test('SCRUM-1762aq · 🔴 tras un despliegue y con la empresa cambiada, el papel firmado es el mismo, byte a byte', async () => {
  empezar();
  assert.equal((await firmarEnObra()).status, 200, 'CIEGO: no se ha firmado');
  assert.equal(albaranesFirmadosDir, path.join(VOLUMEN, 'albaranes'), '🔴 los firmados no van al volumen');
  assert.deepEqual(enVolumen(), [path.basename(FIJO)], '🔴 en el volumen no está el firmado, o hay algo más');
  assert.deepEqual(sueltos(), [], '🔴 queda copia en el disco del servidor');
  const antes = await bajar();
  assert.ok(contiene(antes.texto, 'Calle Antigua') && contiene(antes.texto, 'Ana Firmante'), 'CIEGO: el papel no es el que digo');
  despliegue();
  empresa = { ...empresa, ...EMPRESA_CAMBIADA };
  assert.ok((await bajar()).bytes.equals(antes.bytes), '🔴 el papel firmado ha cambiado');
  assert.ok((await mandarPorWhatsApp()).equals(antes.bytes), '🔴 al cliente le llega otro papel');
});

test('SCRUM-1762aq · 🔴 el perdido se rehace una vez, se queda fijo y el log lo dice sólo con ids', async () => {
  empezar({ ...FIRMADO, pdfUrl: '/admin/albaranes/802/pdf' });
  let primero;
  const log = await conLog(async () => { primero = await bajar(); });
  assert.equal(log.length, 1, '🔴 no queda constancia de que el papel se ha rehecho');
  assert.ok(log[0].includes('rehecho') && log[0].includes('albaran=802'), log[0]);
  despliegue();
  empresa = { ...empresa, ...EMPRESA_CAMBIADA };
  assert.deepEqual(await conLog(async () => { assert.ok((await bajar()).bytes.equals(primero.bytes), '🔴 se ha vuelto a rehacer'); }), []);
  // Control: recién firmado no es un rehecho.
  empezar();
  assert.deepEqual(await conLog(firmarEnObra), [], '🔴 al firmar dice que se ha rehecho');
});

test('SCRUM-1762aq · 🔴 disco lleno: se firma, se descarga y se manda igual, y no queda nada a medias', async () => {
  empezar();
  await conDiscoLleno(() => todoFuncionaSinGuardar('ENOSPC'));
  assert.deepEqual(enVolumen(), [], '🔴 queda un resto en el volumen lleno');
  // Y cuando vuelve a haber sitio, se guarda.
  await bajar();
  assert.deepEqual(enVolumen(), [path.basename(FIJO)], '🔴 con sitio de nuevo, no se guarda');
});

test('SCRUM-1762aq · 🔴 disco lleno al firmar desde el enlace: el cliente firma igual y no queda nada suelto', async () => {
  empezar();
  // El envío automático va por su lado y también deja y quita su papel: aquí se para antes de hacerlo.
  FICHA.phone = null;
  try {
    await conDiscoLleno(async () => {
      const log = await conLog(async () => {
        const r = await pedir('POST', `/albaran/${TOKEN}/firmar`, { signatureData: PUNTO, firmadoPorNombre: 'Ana Firmante', version: 1 });
        assert.equal(r.status, 200, `🔴 el cliente no puede firmar: ${r.cuerpo}`);
      });
      assert.equal(log.length, 1, 'CIEGO: no se intentó guardar');
    });
  } finally { FICHA.phone = '34000001762'; }
  assert.equal(fila.estado, 'firmado', '🔴 la firma no se ha guardado');
  assert.deepEqual(sueltos(), [], '🔴 queda un papel suelto en el disco');
});

test('SCRUM-1762aq · 🔴 carpeta en la que no se puede escribir: se firma, se descarga y se manda igual', async () => {
  empezar();
  fs.writeFileSync(path.join(VOLUMEN, 'albaranes'), 'no soy una carpeta');
  await todoFuncionaSinGuardar('E');
  // Y el servidor arranca: las carpetas se preparan al cargar `dirs.js`.
  const dirs = pathToFileURL(path.resolve(import.meta.dirname, '../dist/core/storage/dirs.js')).href;
  const r = spawnSync(process.execPath, ['--input-type=module', '-e', `await import(${JSON.stringify(dirs)}); console.log('arranca')`],
    { encoding: 'utf8', cwd: path.resolve(import.meta.dirname, '..'), env: { ...process.env, NODE_ENV: 'production' } });
  assert.match(r.stdout, /arranca/, `🔴 sin la carpeta de albaranes el servidor no arranca: ${r.stderr.slice(0, 300)}`);
});

test('SCRUM-1762aq · 🔴 el perdido, pedido por dos a la vez con la empresa cambiando en medio: queda el primero', async () => {
  empezar({ ...FIRMADO, pdfUrl: '/admin/albaranes/802/pdf' });
  // La lenta lee la empresa de antes y se para; mientras, la empresa cambia y otra lo baja y lo deja guardado.
  let suelta; let dentro;
  const parada = new Promise((r) => { suelta = r; });
  const llego = new Promise((r) => { dentro = r; });
  alLeerEmpresa = () => { alLeerEmpresa = null; dentro(); return parada; };
  const lenta = bajar();
  await llego;
  empresa = { ...empresa, ...EMPRESA_CAMBIADA };
  const rapida = await bajar();
  suelta();
  assert.ok((await lenta).bytes.equals(rapida.bytes), '🔴 cada uno se lleva un papel firmado distinto');
  assert.ok(fs.readFileSync(FIJO).equals(rapida.bytes), '🔴 el segundo ha pisado al que ya estaba guardado');
  const muchas = await Promise.all(Array.from({ length: 10 }, () => bajar()));
  assert.ok(muchas.every((m) => m.bytes.equals(rapida.bytes)), '🔴 diez a la vez no reciben el mismo');
  assert.deepEqual([enVolumen().length, sueltos().length], [1, 0], `🔴 quedan restos: ${enVolumen()} ${sueltos()}`);
});

test('SCRUM-1762aq · el guardado se sirve sin volver a hacerlo', async () => {
  empezar(FIRMADO);
  await bajar();
  const papeles = moduloDeDist('../dist/modules/jobs/infra/albaranPdf.service.js');
  const deVerdad = papeles.generateAlbaranPdf;
  let hechos = 0;
  papeles.generateAlbaranPdf = (p) => { hechos += 1; return deVerdad(p); };
  try { await bajar(); assert.equal(hechos, 0, '🔴 se hace otro papel para nada'); await servicio.ensureAlbaranPdf(802, true); } finally { papeles.generateAlbaranPdf = deVerdad; }
  assert.equal(hechos, 1, 'CIEGO: el contador no ve los papeles que se hacen');
});

test('SCRUM-1762aq · `force` rehace el que ya estaba guardado', async () => {
  empezar(FIRMADO);
  await bajar();
  empresa = { ...empresa, ...EMPRESA_CAMBIADA };
  const { diskPath, deUnSoloUso } = await servicio.ensureAlbaranPdf(802, true);
  assert.deepEqual([diskPath, deUnSoloUso], [FIJO, false]);
  assert.ok(contiene(textoDePdf(FIJO), 'Avenida Moderna'), '🔴 `force` ya no rehace');
});

test('SCRUM-1762aq · 🔴 otro albarán con el mismo número (la demo los repite) no recibe el papel del anterior', async () => {
  empezar({ ...FIRMADO, firmadoPorNombre: 'Pedro Anterior' });
  assert.ok(contiene((await bajar()).texto, 'Pedro Anterior'), 'CIEGO: el anterior no se ha guardado');
  fila = { ...BASE, ...FIRMADO };
  assert.ok(contiene((await bajar()).texto, 'Ana Firmante'), '🔴 le llega el papel de otra persona');
});

test('SCRUM-1762aq · 🔴 al firmar no se puede guardar y ya había un papel con ese número: no se sirve el de otro', async () => {
  empezar();
  fs.mkdirSync(path.dirname(FIJO), { recursive: true });
  const ajeno = Buffer.from('%PDF-1.4 el papel de Pedro Anterior %%EOF');
  fs.writeFileSync(path.join(VOLUMEN, 'albaranes', path.basename(FIJO)), ajeno);
  fs.utimesSync(FIJO, new Date(Date.now() - 86_400_000), new Date(Date.now() - 86_400_000));
  await bajar(); // el sin firmar ya se había bajado, así que la fila tiene su `pdfUrl`
  await conDiscoLleno(async () => {
    assert.equal((await firmarEnObra()).status, 200, 'CIEGO: no se ha firmado');
    assert.ok(fs.readFileSync(FIJO).equals(ajeno), 'CIEGO: el papel del otro ya no está');
    assert.ok(contiene((await bajar()).texto, 'Ana Firmante'), '🔴 se descarga el papel de otro');
    assert.ok(contiene(textoDePdf(await mandarPorWhatsApp()), 'Ana Firmante'), '🔴 al cliente le llega el papel de otro');
  });
  await bajar();
  assert.ok(contiene(textoDePdf(FIJO), 'Ana Firmante'), '🔴 con sitio de nuevo, sigue guardado el del otro');
  // Y sembrado ya firmado con fecha de hace meses (como la demo): manda cuándo se creó la fila.
  empezar({ ...FIRMADO, pdfUrl: '/admin/albaranes/802/pdf', createdAt: new Date() });
  fs.mkdirSync(path.dirname(FIJO), { recursive: true });
  fs.writeFileSync(path.join(VOLUMEN, 'albaranes', path.basename(FIJO)), ajeno);
  fs.utimesSync(FIJO, new Date(Date.now() - 86_400_000), new Date(Date.now() - 86_400_000));
  assert.ok(contiene((await bajar()).texto, 'Ana Firmante'), '🔴 al sembrado se le sirve el papel de otro');
});

test('SCRUM-1762aq · 🔴 ni el de sin firmar ni el del operario pasan por el volumen', async () => {
  empezar();
  await bajar();
  assert.deepEqual(enVolumen(), [], '🔴 el papel sin firmar acaba en el volumen');
  fila = { ...fila, ...FIRMADO };
  const { diskPath, deUnSoloUso } = await servicio.ensureAlbaranPdf(802, false, { sinPrecios: true });
  assert.deepEqual([path.dirname(diskPath), deUnSoloUso], [albaranesDir, true], '🔴 el del operario no es de un solo uso');
  assert.deepEqual(enVolumen(), [], '🔴 el papel del operario acaba en el volumen');
});
