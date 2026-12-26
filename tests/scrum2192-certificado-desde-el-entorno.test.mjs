// tests/scrum2192-certificado-desde-el-entorno.test.mjs — SCRUM-2192 · S1-D · P1.
//
// El certificado llega por el entorno, se queda en memoria y, si falta o no se puede leer, se dice
// con un motivo que NO lleva dentro ni el certificado ni la contraseña.
import test from 'node:test';
import assert from 'node:assert/strict';
import { inspect } from 'node:util';
import { createRequire } from 'node:module';
import { certificadoDeMentira } from './_certificado-de-mentira.mjs';

// Mutaciones que lee `scripts/meta-guard-mutaciones.mjs` por AST. Cada campo, LITERAL.
export const MUTACIONES_QUE_ME_TUMBAN = [
  { fichero: 'src/modules/fiscal/verifactu/sif.certificado.ts', de: '\'passphrase\', { value: passphrase, enumerable: false }', a: '\'passphrase\', { value: passphrase, enumerable: true }', cae: 'imprimir lo leído no enseña el certificado ni la contraseña' },
];

const requiere = createRequire(import.meta.url);
const { leerCertificadoDelEntorno, VARIABLE_CERT_P12, VARIABLE_CERT_PASSWORD } =
  requiere('../dist/modules/fiscal/verifactu/sif.certificado.js');

const CERT = certificadoDeMentira();
const entorno = (p12, contrasena) => ({ [VARIABLE_CERT_P12]: p12, [VARIABLE_CERT_PASSWORD]: contrasena });

test('SCRUM-2192 P1 · con las dos variables bien, el certificado sale en memoria', () => {
  const r = leerCertificadoDelEntorno(entorno(CERT.p12Base64, CERT.contrasena));
  assert.equal(r.ok, true);
  assert.ok(Buffer.isBuffer(r.tls.pfx) && r.tls.pfx.toString('base64') === CERT.p12Base64);
  assert.equal(r.tls.passphrase, CERT.contrasena);
});

test('SCRUM-2192 P1 · el base64 pegado con saltos de línea vale: así lo imprime `base64`', () => {
  const partido = CERT.p12Base64.replace(/(.{76})/g, '$1\r\n');
  assert.equal(leerCertificadoDelEntorno(entorno(`${partido}\n`, CERT.contrasena)).ok, true);
});

test('SCRUM-2192 P1 · falta una variable → «sin certificado», y dice cuál', () => {
  for (const vacio of [undefined, '', '   ']) {
    assert.deepEqual(leerCertificadoDelEntorno(entorno(vacio, CERT.contrasena)),
      { ok: false, motivo: 'sin_certificado', falta: VARIABLE_CERT_P12 });
  }
  assert.deepEqual(leerCertificadoDelEntorno(entorno(CERT.p12Base64, undefined)),
    { ok: false, motivo: 'sin_certificado', falta: VARIABLE_CERT_PASSWORD });
});

test('SCRUM-2192 P1 · variable corrupta o contraseña mala → «ilegible», y el motivo no la repite', () => {
  const malos = {
    'no es base64': entorno('esto no es base64 ¡', CERT.contrasena),
    'base64 de otra cosa': entorno(Buffer.from('hola, no soy un p12').toString('base64'), CERT.contrasena),
    'cortado a la mitad': entorno(CERT.p12Base64.slice(0, 400), CERT.contrasena),
    'contraseña equivocada': entorno(CERT.p12Base64, 'otra-contrasena'),
  };
  for (const [caso, env] of Object.entries(malos)) {
    const r = leerCertificadoDelEntorno(env);
    assert.equal(r.ok, false, caso);
    assert.equal(r.motivo, 'certificado_ilegible', caso);
    const dicho = inspect(r, { depth: 9 }) + JSON.stringify(r);
    assert.ok(!dicho.includes(env[VARIABLE_CERT_P12]), `${caso}: el motivo lleva la variable dentro`);
    assert.ok(!dicho.includes(env[VARIABLE_CERT_PASSWORD]), `${caso}: el motivo lleva la contraseña dentro`);
  }
});

test('SCRUM-2192 P1 · imprimir lo leído no enseña el certificado ni la contraseña', () => {
  const r = leerCertificadoDelEntorno(entorno(CERT.p12Base64, CERT.contrasena));
  assert.equal(r.ok, true);
  const dicho = [inspect(r, { depth: 9 }), JSON.stringify(r), `${r.tls}`].join('\n');
  assert.ok(!dicho.includes(CERT.contrasena), 'la contraseña sale al imprimir');
  assert.ok(!dicho.includes(CERT.p12Base64.slice(0, 40)), 'el certificado sale en base64');
  assert.ok(!dicho.includes(r.tls.pfx.toString('hex').slice(0, 20).replace(/(..)(?!$)/g, '$1 ')), 'el certificado sale en hexadecimal');
  assert.ok(!/"data":\[\d+/.test(dicho), 'el certificado sale byte a byte');
});
