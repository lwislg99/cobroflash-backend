// SCRUM-1881 · la cláusula de la copia de seguridad del aviso interno dice lo que hay hoy.
//
// Decía «la COPIA no existe», y desde SCRUM-1525 hay una tarea diaria que la manda cifrada por correo.
// Es un texto FIRMADO que sólo recibe el fundador: aquí va el literal entero, y se mira en el mensaje que
// sale, no sólo en la lista. Sin red y sin base.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { CLAUSULAS_DEPENDIENTES } = require('../dist/modules/system/domain/avisoPuerta.service.js');
const { mensajeParaElFundador } = require('../dist/modules/system/domain/puertaClienteReal.js');

// Catálogo del meta-guard (SCRUM-1387 / A3, SCRUM-1731).
export const MUTACIONES_QUE_ME_TUMBAN = [
  {
    fichero: 'src/modules/system/domain/avisoPuerta.service.ts',
    de: 'falta probarlo con una copia real)',
    a: 'la COPIA no existe)',
    cae: 'la cláusula de la copia es el literal firmado',
  },
];

const FIRMADO = 'SCRUM-242 — hay copia de seguridad diaria de la base, cifrada y por correo '
  + '(restaurar está probado con datos de prueba; falta probarlo con una copia real)';

test('SCRUM-1881 · la cláusula de la copia es el literal firmado, y es la única de SCRUM-242', () => {
  assert.deepEqual(CLAUSULAS_DEPENDIENTES.filter((c) => c.includes('SCRUM-242')), [FIRMADO]);
});

test('SCRUM-1881 · y llega entera al mensaje, en la apertura y en el recordatorio', () => {
  const v = { abierta: true, motivos: ['paga'], clausulas: [...CLAUSULAS_DEPENDIENTES] };
  for (const diasDesdeApertura of [0, 14]) {
    const texto = mensajeParaElFundador(v, { diasDesdeApertura });
    assert.ok(texto.includes(FIRMADO), `a los ${diasDesdeApertura} días el aviso no lleva la cláusula entera:\n${texto}`);
    assert.ok(!texto.includes('la COPIA no existe'), 'ha vuelto la frase caducada');
  }
});
