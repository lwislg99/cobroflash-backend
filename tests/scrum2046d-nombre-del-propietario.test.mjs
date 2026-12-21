// tests/scrum2046d-nombre-del-propietario.test.mjs — SCRUM-2046 d (S1)
//
// El propietario salía con la razón social, que a 390 px ocupa dos o tres líneas. Firmado por delegación
// (SCRUM-2046 c.23867): el NOMBRE COMERCIAL y, si no lo hay, la razón social, en el Historial del trabajo
// Y en la actividad del equipo, para que la misma persona no salga con dos nombres.
//
// Los tres servicios reales de `dist/`, con la base doblada. El doble respeta el `select`: si un servicio
// deja de pedir uno de los dos nombres, aquí se ve.
import test from 'node:test';
import assert from 'node:assert/strict';
import { inyectarBase, moduloDeDist, MERCHANT } from './_envio-doblado.mjs';

/** Lo que este test tiene que tumbar (SCRUM-1387). */
export const MUTACIONES_QUE_ME_TUMBAN = [
  {
    fichero: 'src/modules/jobs/domain/historialDelTrabajo.ts',
    de: "const propietario = nombreQueFirma(merchant, '') || null;",
    a: 'const propietario = merchant?.legalName || merchant?.name || null;',
    cae: 'SCRUM-2046d · con los dos nombres guardados, los tres sitios dicen el comercial',
  },
  {
    fichero: 'src/modules/metrics/domain/metrics.service.ts',
    de: "nombrePropietario: nombreQueFirma(merchant, 'Tu (propietario)'),",
    a: "nombrePropietario: merchant?.legalName || merchant?.name || 'Tu (propietario)',",
    cae: 'SCRUM-2046d · con los dos nombres guardados, los tres sitios dicen el comercial',
  },
  {
    fichero: 'src/modules/metrics/domain/metrics.service.ts',
    de: "nombrePropietario: nombreQueFirma(merchant, ''),",
    a: "nombrePropietario: merchant?.legalName || merchant?.name || '',",
    cae: 'SCRUM-2046d · con los dos nombres guardados, los tres sitios dicen el comercial',
  },
  {
    fichero: 'src/modules/jobs/domain/historialDelTrabajo.ts',
    de: "const propietario = nombreQueFirma(merchant, '') || null;",
    a: 'const propietario = nombreQueFirma(merchant);',
    cae: 'SCRUM-2046d · sin ningún nombre no se inventa: cada sitio dice lo que ya decía',
  },
];

const COMERCIAL = 'Reformas Pérez';
const SOCIAL = 'Reformas Integrales Pérez y Asociados SL';

let negocio;
const vacia = () => [];
inyectarBase({
  'merchant.findUnique': ({ where, select }) => {
    assert.equal(where.id, MERCHANT);
    return Object.fromEntries(Object.keys(select).map((k) => [k, negocio[k] ?? null]));
  },
  'auditLog.findMany': () => [{ id: 1, teamMemberId: null, action: 'trabajo_creado', meta: null, createdAt: new Date('2026-12-05T09:00:00Z') }],
  'teamMember.findMany': vacia,
  'parteTrabajo.findMany': vacia,
  'parteTramo.findMany': vacia,
  'expense.findMany': vacia,
  'quote.findMany': vacia,
  'invoice.findMany': vacia,
});

/** Cómo llama cada sitio al propietario de `n`. */
async function nombres(n) {
  negocio = n;
  const { historialDelTrabajo } = moduloDeDist('../dist/modules/jobs/domain/historialDelTrabajo.js');
  const { getTeamMetrics, getActividadEquipo } = moduloDeDist('../dist/modules/metrics/domain/metrics.service.js');
  const propietario = (r) => r.members.find((m) => m.role === 'owner').name;
  const movimientos = await historialDelTrabajo(MERCHANT, { id: 7, quoteId: null });
  assert.equal(movimientos.length, 1, '🔴 CIEGO: el historial no trae la fila del propietario');
  return {
    historial: movimientos[0].quien.nombre,
    actividad: propietario(await getActividadEquipo(MERCHANT)),
    equipo: propietario(await getTeamMetrics(MERCHANT)),
  };
}

test('SCRUM-2046d · con los dos nombres guardados, los tres sitios dicen el comercial', async () => {
  assert.deepEqual(await nombres({ name: COMERCIAL, legalName: SOCIAL }),
    { historial: COMERCIAL, actividad: COMERCIAL, equipo: COMERCIAL });
});

test('SCRUM-2046d · sin nombre comercial (vacío o en blanco), los tres dicen la razón social', async () => {
  for (const name of ['', '   ']) {
    assert.deepEqual(await nombres({ name, legalName: SOCIAL }),
      { historial: SOCIAL, actividad: SOCIAL, equipo: SOCIAL }, `nombre comercial ${JSON.stringify(name)}`);
  }
});

test('SCRUM-2046d · sin ningún nombre no se inventa: cada sitio dice lo que ya decía', async () => {
  assert.deepEqual(await nombres({ name: '', legalName: null }),
    { historial: null, actividad: '', equipo: 'Tu (propietario)' });
});
