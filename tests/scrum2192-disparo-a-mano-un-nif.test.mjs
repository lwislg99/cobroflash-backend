// tests/scrum2192-disparo-a-mano-un-nif.test.mjs — SCRUM-2192 · S1-D · P4.
//
// Una persona dispara UN NIF. Manda el interruptor de SU comercio, no el global; y si algo falta, la
// cola se queda EXACTAMENTE como estaba. Dos NIF en la misma cola, para ver que el otro no se mueve.
import test, { after, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { certificadoDeMentira } from './_certificado-de-mentira.mjs';
import { aeatDeMentira, colaEnMemoria, respuestaDe } from './_aeat-de-mentira.mjs';

// Mutaciones que lee `scripts/meta-guard-mutaciones.mjs` por AST. Cada campo, LITERAL.
export const MUTACIONES_QUE_ME_TUMBAN = [
  { fichero: 'src/modules/fiscal/verifactu/sif.disparo.ts', de: '    merchantIds: ids,\n', a: '    merchantIds: [...ids, 73],\n', cae: 'tras mirar los interruptores no sale' },
  { fichero: 'src/modules/fiscal/verifactu/sif.disparo.ts', de: '  if (!todosEncendidos) return { hecho: \'pausada\' };\n', a: '', cae: 'con SU interruptor en OFF → pausada, 0 filas tocadas' },
];

const requiere = createRequire(import.meta.url);
const { dispararUnNif } = requiere('../dist/modules/fiscal/verifactu/sif.disparo.js');

const CERT = certificadoDeMentira();
const T0 = new Date('2026-12-24T10:00:00Z');
const ENCENDIDO = { flags: { SIF_ENABLED: true } };
const servicio = await aeatDeMentira((cuerpo, res) => res.end(respuestaDe(cuerpo)), CERT);
after(() => servicio.cerrar());
beforeEach(() => { servicio.recibidos.length = 0; });

const entorno = (extra = {}) => ({
  VERIFACTU_AEAT_ENDPOINT: servicio.url,
  VERIFACTU_CERT_P12_BASE64: CERT.p12Base64,
  VERIFACTU_CERT_P12_PASSWORD: CERT.contrasena,
  ...extra,
});
const dosNif = (comercios) => colaEnMemoria([
  { nif: 'A1', numero: 'A-1', merchantId: 71 }, { nif: 'A1', numero: 'A-2', merchantId: 71 },
  { nif: 'B2', numero: 'B-1', merchantId: 72 },
], comercios);
const callada = () => {};
const disparar = (nif, b, extra = {}) =>
  dispararUnNif(nif, { prisma: b.prisma, env: entorno(), ahora: T0, traza: callada, ...extra });

/** La cola, intacta: ni una escritura ni un byte a la red. */
const intacta = (b) => {
  assert.equal(b.escrituras(), 0, 'se ha escrito en la cola');
  assert.equal(servicio.recibidos.length, 0, 'ha salido un envío');
};

test('SCRUM-2192 P4 · con SU interruptor en ON se manda ese NIF, y las filas del otro no cambian', async () => {
  const b = dosNif({ 71: ENCENDIDO, 72: ENCENDIDO });
  const antes = structuredClone(b.cola[2]);
  const r = await disparar('A1', b);
  assert.equal(r.hecho, 'enviado');
  assert.equal(r.registros, 2);
  assert.deepEqual(b.cola.map((f) => f.status), ['accepted', 'accepted', 'pending']);
  assert.deepEqual(b.cola[2], antes);
  assert.equal(servicio.recibidos.length, 1);
  assert.doesNotMatch(servicio.recibidos[0].cuerpo, /B-1/);
});

test('SCRUM-2192 P4 · con SU interruptor en OFF → pausada, 0 filas tocadas (aunque el del otro esté en ON)', async () => {
  const b = dosNif({ 72: ENCENDIDO });
  assert.deepEqual(await disparar('A1', b), { hecho: 'pausada' });
  intacta(b);
});

test('SCRUM-2192 P4 · dos comercios con el MISMO NIF: con uno en OFF no se manda nada de ese NIF', async () => {
  const b = colaEnMemoria([
    { nif: 'A1', numero: 'A-1', merchantId: 71 }, { nif: 'A1', numero: 'A-2', merchantId: 73 },
  ], { 71: ENCENDIDO });
  assert.deepEqual(await disparar('A1', b), { hecho: 'pausada' });
  intacta(b);
});

test('SCRUM-2192 P4 · 🔴 lo que otro comercio encola con el mismo NIF tras mirar los interruptores no sale', async () => {
  const b = colaEnMemoria([{ nif: 'A1', numero: 'A-1', merchantId: 71 }], { 71: ENCENDIDO });
  const comercios = b.prisma.merchant.findMany;
  b.prisma.merchant.findMany = async (q) => {
    const r = await comercios(q);
    b.cola.push({ ...b.cola[0], id: 99, merchantId: 73 }); // el 73 nunca encendió el suyo
    return r;
  };
  const r = await disparar('A1', b);
  assert.deepEqual([r.hecho, r.registros], ['enviado', 1]);
  assert.deepEqual(b.cola.map((x) => x.status), ['accepted', 'pending']);
});

test('SCRUM-2192 P4 · el comercio en OFF con una fila EN VUELO también cuenta: volvería a mandarse', async () => {
  const b = colaEnMemoria([
    { nif: 'A1', numero: 'A-1', merchantId: 71 },
    { nif: 'A1', numero: 'A-2', merchantId: 73, estado: { status: 'sent', lastSentAt: new Date(0) } },
  ], { 71: ENCENDIDO });
  assert.deepEqual(await disparar('A1', b), { hecho: 'pausada' });
  intacta(b);
});

test('SCRUM-2192 P4 · sin certificado, ilegible o dirección fuera de pruebas → no se envía y la cola no se toca', async () => {
  for (const [extra, motivo] of [
    [{ VERIFACTU_CERT_P12_BASE64: undefined }, 'sin_certificado'],
    [{ VERIFACTU_CERT_P12_BASE64: 'AAAA' }, 'certificado_ilegible'],
    [{ VERIFACTU_AEAT_ENDPOINT: 'https://servidor-real.example/x' }, 'endpoint_fuera_de_pruebas'],
    [{ VERIFACTU_AEAT_ENDPOINT: undefined }, 'endpoint_no_configurado'],
  ]) {
    const b = dosNif({ 71: ENCENDIDO });
    const r = await disparar('A1', b, { env: entorno(extra) });
    assert.equal(r.hecho, 'sin_envio');
    assert.equal(r.motivo, motivo);
    intacta(b);
  }
});

test('SCRUM-2192 P4 · solo mirar: dice cuántos hay y no toca nada', async () => {
  const b = dosNif({ 71: ENCENDIDO });
  assert.deepEqual(await disparar('A1', b, { soloMirar: true }), { hecho: 'listo_para_enviar', registros: 2 });
  intacta(b);
});

test('SCRUM-2192 P4 · un NIF sin nada en la cola → nada_pendiente', async () => {
  const b = dosNif({ 71: ENCENDIDO });
  assert.deepEqual(await disparar('Z9', b), { hecho: 'nada_pendiente' });
  intacta(b);
});
