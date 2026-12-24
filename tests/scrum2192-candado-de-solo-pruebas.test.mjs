// tests/scrum2192-candado-de-solo-pruebas.test.mjs — SCRUM-2192 · S1-D · P2.
//
// Con el envío construido, lo único que separa «pruebas» de «presentar una factura de verdad» es la
// dirección. La lista es CERRADA: lo que no está en ella no se usa, y se dice por qué.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

// Mutaciones que lee `scripts/meta-guard-mutaciones.mjs` por AST. Cada campo, LITERAL.
export const MUTACIONES_QUE_ME_TUMBAN = [
  { fichero: 'src/modules/fiscal/verifactu/sif.candado.ts', de: '  return { ok: false, motivo: \'endpoint_fuera_de_pruebas\' };\n', a: '  return leido;\n', cae: 'cualquier otra dirección NO se usa, y lo dice' },
];

const requiere = createRequire(import.meta.url);
const { leerEndpointDePruebas, DIRECCIONES_DE_PRUEBAS } =
  requiere('../dist/modules/fiscal/verifactu/sif.candado.js');
const { VARIABLE_ENDPOINT } = requiere('../dist/modules/fiscal/verifactu/sif.client.js');

const leer = (url) => leerEndpointDePruebas({ [VARIABLE_ENDPOINT]: url });

test('SCRUM-2192 P2 · las dos direcciones de pruebas pasan, y todas las de la lista son de pruebas', () => {
  assert.equal(DIRECCIONES_DE_PRUEBAS.length, 2);
  for (const d of DIRECCIONES_DE_PRUEBAS) {
    assert.match(new URL(d).hostname, /^prewww\d+\.aeat\.es$/, `${d} no es un servidor de pruebas`);
    assert.equal(leer(d).ok, true, d);
  }
});

test('SCRUM-2192 P2 · el servidor falso de los tests (loopback) pasa', () => {
  assert.equal(leer('http://127.0.0.1:4567/wlpl/falso').ok, true);
  assert.equal(leer('https://localhost:4567/x').ok, true);
});

test('SCRUM-2192 P2 · cualquier otra dirección NO se usa, y lo dice', () => {
  const [buena] = DIRECCIONES_DE_PRUEBAS;
  const host = new URL(buena).hostname;
  const fuera = [
    'https://servidor-real.example/wlpl/TIKE-CONT/ws/SistemaFacturacion/VerifactuSOAP',
    buena.replace(host, `${host}.example`),
    buena.replace(host, `x${host}`),
    buena.replace('https://', 'https://127.0.0.1.'),
    buena.replace(host, `${host}:8443`),
    `${buena}/otra`,
    new URL('/', buena).href,
  ];
  for (const url of fuera) {
    assert.deepEqual(leer(url), { ok: false, motivo: 'endpoint_fuera_de_pruebas' }, url);
  }
});

test('SCRUM-2192 P2 · lo que ya rechazaba el cliente sigue rechazado con SU motivo', () => {
  assert.deepEqual(leer(undefined), { ok: false, motivo: 'endpoint_no_configurado' });
  assert.deepEqual(leer('no es una url'), { ok: false, motivo: 'endpoint_no_es_url' });
  assert.deepEqual(leer(DIRECCIONES_DE_PRUEBAS[0].replace('https', 'http')),
    { ok: false, motivo: 'endpoint_protocolo_no_permitido' });
});
