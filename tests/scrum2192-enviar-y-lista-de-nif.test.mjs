// tests/scrum2192-enviar-y-lista-de-nif.test.mjs — SCRUM-2192 · S1-D · P3.
//
// Las piezas juntas: certificado + candado + cliente + procesador, contra un servicio FALSO en
// loopback que exige certificado de cliente. Prueba la forma y el manejo; que la AEAT acepte algo
// solo lo demuestra un CSV devuelto por ella (P6).
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { certificadoDeMentira } from './_certificado-de-mentira.mjs';
import { aeatDeMentira, colaEnMemoria, respuestaDe } from './_aeat-de-mentira.mjs';

// Mutaciones que lee `scripts/meta-guard-mutaciones.mjs` por AST. Cada campo, LITERAL.
export const MUTACIONES_QUE_ME_TUMBAN = [
  { fichero: 'src/modules/fiscal/verifactu/sif.envio.ts', de: '      tls: { pfx, passphrase },\n', a: '      tls: certificado.tls,\n', cae: 'el certificado del entorno llega al servidor' },
];

const requiere = createRequire(import.meta.url);
const { prepararEnvioDePruebas, nifsConRemisionPendiente } =
  requiere('../dist/modules/fiscal/verifactu/sif.envio.js');
const { procesarObligado, SENT_INTERRUMPIDO_TRAS_MS } =
  requiere('../dist/modules/fiscal/verifactu/sif.procesador.js');

const CERT = certificadoDeMentira();
const NIF = 'B12345678';
const T0 = new Date('2026-12-24T10:00:00Z');
const abiertos = [];
after(() => Promise.all(abiertos.map((s) => s.cerrar())));

const servicio = async (contestar, cert = CERT) => {
  const s = await aeatDeMentira(contestar, cert);
  abiertos.push(s);
  return s;
};
const entorno = (url, extra = {}) => ({
  VERIFACTU_AEAT_ENDPOINT: url,
  VERIFACTU_CERT_P12_BASE64: CERT.p12Base64,
  VERIFACTU_CERT_P12_PASSWORD: CERT.contrasena,
  ...extra,
});

/** Procesa una fila contra `url` y devuelve todo lo que se vio. */
async function mandar(url, timeouts) {
  const eventos = [];
  const envio = prepararEnvioDePruebas({ env: entorno(url), traza: (e) => eventos.push(e), timeouts });
  assert.equal(envio.ok, true);
  const b = colaEnMemoria([{ nif: NIF, numero: 'F-1' }]);
  const r = await procesarObligado(NIF, envio.enviar, { merchantIds: [77], prisma: b.prisma, ahora: T0, sifEnabled: true });
  return { r, fila: b.cola[0], eventos };
}

test('SCRUM-2192 P3 · «Correcto» → accepted con su CSV, y el certificado del entorno llega al servidor', async () => {
  const s = await servicio((cuerpo, res) => res.end(respuestaDe(cuerpo, { csv: 'A-FALSO1' })));
  const { r, fila } = await mandar(s.url);
  assert.equal(r.hecho, 'enviado');
  assert.equal(fila.status, 'accepted');
  assert.equal(fila.csv, 'A-FALSO1');
  assert.equal(s.recibidos.length, 1);
  assert.equal(s.recibidos[0].cliente, 'cli-de-mentira');
  assert.match(s.recibidos[0].cuerpo, /F-1/);
});

test('SCRUM-2192 P3 · un 302 «sin permiso» → manual_review al PRIMER intento', async () => {
  const s = await servicio((_c, res) => { res.writeHead(302, { Location: '/x' }); res.end(); });
  const { fila } = await mandar(s.url);
  assert.equal(fila.status, 'manual_review');
  assert.equal(fila.attempts, 1);
});

test('SCRUM-2192 P3 · sin respuesta → pending, con su espera antes de repetir', async () => {
  const s = await servicio(() => { /* se queda callado */ });
  const { fila } = await mandar(s.url, { esperarRespuestaMs: 200 });
  assert.equal(fila.status, 'pending');
  assert.equal(fila.attempts, 1);
  assert.ok(fila.nextAttemptAt > T0, 'sin backoff se repetiría en bucle');
});

test('SCRUM-2192 P3 · la traza de un envío no lleva ni el certificado ni la contraseña', async () => {
  const s = await servicio((cuerpo, res) => res.end(respuestaDe(cuerpo)));
  const { eventos } = await mandar(s.url);
  const dicho = JSON.stringify(eventos);
  assert.match(dicho, /"evento":"fin"/, 'control: la traza se ha escrito');
  for (const [que, secreto] of [['la contraseña', CERT.contrasena], ['el certificado', CERT.p12Base64.slice(0, 60)],
    ['la clave', CERT.clavePem.split('\n')[1]]]) {
    assert.ok(!dicho.includes(secreto), `${que} sale en la traza`);
  }
});

test('SCRUM-2192 P3 · sin certificado, ilegible o fuera de pruebas: no hay envío que usar, y se dice', async () => {
  const s = await servicio((cuerpo, res) => res.end(respuestaDe(cuerpo)));
  const motivo = (extra) => prepararEnvioDePruebas({ env: entorno(s.url, extra) });
  assert.deepEqual(motivo({ VERIFACTU_CERT_P12_BASE64: '' }),
    { ok: false, motivo: 'sin_certificado', falta: 'VERIFACTU_CERT_P12_BASE64' });
  assert.deepEqual(motivo({ VERIFACTU_CERT_P12_PASSWORD: 'otra' }), { ok: false, motivo: 'certificado_ilegible' });
  assert.deepEqual(motivo({ VERIFACTU_AEAT_ENDPOINT: 'https://servidor-real.example/x' }),
    { ok: false, motivo: 'endpoint_fuera_de_pruebas' });
  assert.equal(s.recibidos.length, 0);
});

test('SCRUM-2192 P3 · la lista de NIF: cada uno una vez, con lo vencido y lo que se quedó a medias', async () => {
  const hace = (ms) => new Date(T0.getTime() - ms);
  const { prisma } = colaEnMemoria([
    { nif: 'A1', numero: '1' }, { nif: 'A1', numero: '2' },
    { nif: 'B-vencido', numero: '3', estado: { nextAttemptAt: hace(1) } },
    { nif: 'C-espera', numero: '4', estado: { nextAttemptAt: new Date(T0.getTime() + 60_000) } },
    { nif: 'D-colgado', numero: '5', estado: { status: 'sent', lastSentAt: hace(SENT_INTERRUMPIDO_TRAS_MS + 1) } },
    { nif: 'E-en-vuelo', numero: '6', estado: { status: 'sent', lastSentAt: hace(1000) } },
    { nif: 'F-aceptado', numero: '7', estado: { status: 'accepted' } },
    { nif: 'G-persona', numero: '8', estado: { status: 'manual_review' } },
    { nif: 'H-de-otro', numero: '9', merchantId: 78 },
  ]);
  assert.deepEqual((await nifsConRemisionPendiente([77], { prisma, ahora: T0 })).sort(), ['A1', 'B-vencido', 'D-colgado']);
});
