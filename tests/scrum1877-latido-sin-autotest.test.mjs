// tests/scrum1877-latido-sin-autotest.test.mjs — SCRUM-1877 · S5
//
// «Última tanda gateada con recibo» NO cuenta los recibos de MODO AUTOTEST. Un autotest del runner
// (preflight omitido, 7 tests) es diagnóstico, no una tanda: el validador del recibo ya lo rechaza por eso
// (`scripts/_evidencia-tanda.mjs`, motivo `autotest`). El latido, en cambio, tomaba su `terminadaEn` como la
// última tanda y decía «hace 32 días» (26-oct) cuando la última REAL era del 2-sep (≥ 87 días).
//
// Sólo lo PURO (`fusionarRecibos`, `seccionTandaGateada`): el disco no se prueba aquí.
import test from 'node:test';
import assert from 'node:assert/strict';
import { fusionarRecibos, seccionTandaGateada } from '../scripts/equipo/latido.mjs';

// ⚠️ MUTACIONES DECLARADAS (SCRUM-745): las ejecuta `npm run meta:mutaciones` en CI.
export const MUTACIONES_QUE_ME_TUMBAN = [
  { fichero: 'scripts/equipo/latido.mjs',
    de: "    if (r.autotest === true) autotest++;",
    a: "    if (false) autotest++;",
    cae: 'SCRUM-1877 · 🔴 un recibo AUTOTEST más nuevo no adelanta «la última tanda gateada»' },
];

const AHORA = Date.parse('2026-11-28T15:00:00Z');
const e = (veredicto, veredictoEn, ultimoVerdeEn = null) => ({ veredicto, veredictoEn, ultimoVerdeEn });
const PF = { 'qa.test.mjs': e('rojo', '2026-09-02T14:54:00Z', '2026-08-02T13:05:00Z') };

// La forma de HOY en esta máquina (SCRUM-1877): la tanda REAL del 2-sep, y un autotest del 26-oct que copió el
// historial sin tocarlo (SCRUM-1599g: «en AUTOTEST el historial se copia sin tocar»).
const REAL = { arbol: 'cobroflash-b3', texto: JSON.stringify({ terminadaEn: '2026-09-02T14:54:00Z', autotest: false, total: 4461, fail: 5, porFichero: PF }) };
const AUTOTEST = { arbol: 'wt-autotest', texto: JSON.stringify({ terminadaEn: '2026-10-26T09:00:00Z', autotest: true, total: 7, fail: 0, porFichero: PF }) };

test('SCRUM-1877 · 🔴 un recibo AUTOTEST más nuevo no adelanta «la última tanda gateada»', () => {
  for (const orden of [[REAL, AUTOTEST], [AUTOTEST, REAL]]) {
    const f = fusionarRecibos(orden);
    assert.equal(f.ultimaTanda, '2026-09-02T14:54:00Z', 'la última tanda es la REAL del 2-sep, no el autotest del 26-oct');
    assert.equal(f.autotest, 1);
    assert.equal(f.leidos, 2, 'el autotest se LEE (y se cuenta), no se esconde');
  }
  const s = seccionTandaGateada({ recibos: [REAL, AUTOTEST], arboles: 270, ahora: AHORA });
  assert.match(s.poblacion, /^2 recibo\(s\) en 270 árboles, 2 con desglose por fichero, 1 autotest \(no cuenta como tanda: es diagnóstico\) · última tanda gateada con recibo: 2026-09-02T14:54Z, hace 87 días · /);
  assert.doesNotMatch(s.poblacion, /hace 32 días/);
});

test('SCRUM-1877 · sólo autotest: ninguna tanda dice cuándo terminó (no se inventa una fecha)', () => {
  const f = fusionarRecibos([AUTOTEST]);
  assert.equal(f.ultimaTanda, null);
  const s = seccionTandaGateada({ recibos: [AUTOTEST], arboles: 270, ahora: AHORA });
  assert.match(s.poblacion, /1 autotest \(no cuenta como tanda: es diagnóstico\) · ningún recibo dice cuándo terminó · /);
});

test('SCRUM-1877 · control: un recibo sin `autotest`, o con `autotest: false`, SÍ fecha la tanda (y no se anuncia autotest)', () => {
  const sinCampo = { arbol: 'viejo', texto: JSON.stringify({ terminadaEn: '2026-10-26T09:00:00Z', fail: 0, porFichero: PF }) };
  const f = fusionarRecibos([REAL, sinCampo]);
  assert.equal(f.ultimaTanda, '2026-10-26T09:00:00Z');
  assert.equal(f.autotest, 0);
  const s = seccionTandaGateada({ recibos: [REAL], arboles: 270, ahora: AHORA });
  assert.doesNotMatch(s.poblacion, /autotest/, 'con cero autotest, la población se escribe como siempre');
});
