// tests/scrum1451d-dos-centimos-de-menos.test.mjs — SCRUM-1451d
//
// CON TODO FACTURADO Y PAGADO, EL TRABAJO SEGUÍA «PARCIAL» POR UN CÉNTIMO. Las facturas de un presupuesto
// partido pueden sumar 1 o 2 céntimos menos que lo aceptado (SCRUM-141) y no hay cobro que registrar.
// Decisión en SCRUM-1451 c.24805: hasta 0,02 € de menos cuenta como cobrado, si se ha cobrado algo.
// NO dice nada de la pantalla (`faltaPorCobrarDe`, `pendiente`): es de la S2.
import test from 'node:test';
import assert from 'node:assert/strict';
import { estadoCobroFor } from '../dist/modules/jobs/domain/job.service.js';

/** Lo que el meta-guard muta. `cae`, literal. */
export const MUTACIONES_QUE_ME_TUMBAN = [
  {
    fichero: 'src/modules/jobs/domain/job.service.ts',
    de: 'const MARGEN_DE_COBRO_CENTIMOS = 2;',
    a: 'const MARGEN_DE_COBRO_CENTIMOS = 1;',
    cae: 'SCRUM-1451d · 3,39 y 3,38 de 3,40 es Pagado',
  },
  {
    fichero: 'src/modules/jobs/domain/job.service.ts',
    de: 'const MARGEN_DE_COBRO_CENTIMOS = 2;',
    a: 'const MARGEN_DE_COBRO_CENTIMOS = 3;',
    cae: 'SCRUM-1451d · 3,37 y 1,70 de 3,40 sigue Parcial',
  },
  {
    fichero: 'src/modules/jobs/domain/job.service.ts',
    de: 'if (c > 0 && faltanCentimos <= MARGEN_DE_COBRO_CENTIMOS)',
    a: 'if (faltanCentimos <= MARGEN_DE_COBRO_CENTIMOS)',
    cae: 'SCRUM-1451d · sin nada cobrado, un total de 0,02 € o menos sigue Pendiente',
  },
  {
    fichero: 'src/modules/jobs/domain/job.service.ts',
    de: 'const faltanCentimos = Math.round(referencia * 100) - Math.round(c * 100);',
    a: 'const faltanCentimos = (referencia - c) * 100;',
    cae: 'SCRUM-1451d · el margen se cuenta en céntimos enteros, con cualquier importe',
  },
];

test('SCRUM-1451d · 3,39 y 3,38 de 3,40 es Pagado', () => {
  assert.equal(estadoCobroFor(3.39, 3.4), 'Pagado');
  assert.equal(estadoCobroFor(3.38, 3.4), 'Pagado');
});

test('SCRUM-1451d · 3,37 y 1,70 de 3,40 sigue Parcial', () => {
  assert.equal(estadoCobroFor(3.37, 3.4), 'Parcial');
  assert.equal(estadoCobroFor(1.7, 3.4), 'Parcial');
});

test('SCRUM-1451d · sin nada cobrado, un total de 0,02 € o menos sigue Pendiente', () => {
  assert.equal(estadoCobroFor(0, 0.02), 'Pendiente');
  assert.equal(estadoCobroFor(0, 0.01), 'Pendiente');
});

test('SCRUM-1451d · el margen se cuenta en céntimos enteros, con cualquier importe', () => {
  // De 0,04 € a 3.000 €: restando decimales sueltos, 3,40 − 3,38 pasa de 0,02.
  const mal = [];
  for (let total = 4; total <= 300000; total += 1) {
    if (estadoCobroFor((total - 2) / 100, total / 100) !== 'Pagado') mal.push(`${total} con 2 de menos`);
    if (estadoCobroFor((total - 3) / 100, total / 100) !== 'Parcial') mal.push(`${total} con 3 de menos`);
  }
  assert.deepEqual(mal.slice(0, 5), [], `🔴 ${mal.length} importes mal (total en céntimos)`);
});

test('SCRUM-1451d · el margen se mide contra lo facturado cuando es mayor que lo aceptado', () => {
  assert.equal(estadoCobroFor(72.58, 1.21, 72.6), 'Pagado');
  assert.equal(estadoCobroFor(72.57, 1.21, 72.6), 'Parcial');
});
