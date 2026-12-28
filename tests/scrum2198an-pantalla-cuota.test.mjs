// tests/scrum2198an-pantalla-cuota.test.mjs — SCRUM-2198an
//
// El formulario de la cuota cuando ya hay algo facturado: que diga desde qué día puede empezar lo nuevo, y no que la ha cambiado otra
// persona; y que deje poner una baja anterior al primer día, que entonces vale. Lo demás del formulario, en `scrum2198ak-pantalla`.
import test from 'node:test';
import assert from 'node:assert/strict';
import { montar, instalacion, plano, respirar } from './_banco-mantenimientos.mjs';

export const MUTACIONES_QUE_ME_TUMBAN = [
  { fichero: 'public/dashboard/js/mantenimientosView.js', de: "err.code === 'fee_start_before_billed' && err.data", a: 'false && err.data', cae: 'SCRUM-2198an V1' },
  { fichero: 'public/dashboard/js/mantenimientosView.js', de: "if (err && err.code === 'version_conflict') { conflicto.hidden", a: 'if (err && err.status === 409) { conflicto.hidden', cae: 'SCRUM-2198an V1' },
  { fichero: 'public/dashboard/js/mantenimientosView.js', de: 'setTimeout(() => enfocar(desde), 0);', a: '', cae: 'SCRUM-2198an V1' },
  { fichero: 'public/dashboard/js/mantenimientosView.js', de: 'if (!cuota && desde.value && fin.value', a: 'if (desde.value && fin.value', cae: 'SCRUM-2198an V2' },
];

const CUOTA = { lines: [{ concept: 'Cuota', qty: 1, price: 220, tax: 0.21 }], intervalMonths: 12, firstPeriodStart: '2027-01-01', billWhen: 'al_empezar', batteryIncluded: null, endsOn: null, updatedAt: '2026-12-28T09:00:00.000Z' };
/** El formulario abierto. `poner(cuerpo)` es lo que contesta el servidor al guardar. */
async function editar(poner) {
  const p = await montar((cual, _consulta, cuerpo) => {
    if (cual === 'GET /instalaciones/41') return { ...instalacion(41, 'Nave norte'), elements: [], plans: [] };
    if (cual === 'GET /instalaciones/41/cuota') return { fee: CUOTA };
    if (cual === 'PUT /instalaciones/41/cuota') return poner(cuerpo);
    return undefined;
  });
  p.ctx.history.state = { instalacion: 41 };
  await p.ctx.renderMantenimientosView(p.banco.ctx.document.body);
  await respirar();
  await p.pulsar(p.cual('cambiar-cuota'));
  const fechas = () => p.form().querySelectorAll('input').filter((n) => n.type === 'date');
  const pon = async (i, v) => { const n = fechas()[i]; n.value = v; n.disparar('input'); n.disparar('change'); await respirar(); };
  const visibles = (clase) => p.nodos().filter((n) => n.isConnected !== false && !n.hidden && (n.className || '').split(' ').includes(clase)).map(plano);
  return { ...p, desde: () => fechas()[0], pon, error: () => visibles('sitios-cliente__error').join(), conflicto: () => visibles('mant-conflicto').join(), puestos: () => p.mandado.filter(([c]) => c.startsWith('PUT')).map(([, c]) => c) };
}
const no = (status, error, details) => ({ status, cuerpo: { error, details } });

test('SCRUM-2198an V1 · si el primer día pisa lo facturado se dice desde cuándo puede ser, en su campo; y otro 409 no se achaca a otra persona', async () => {
  const p = await editar(() => no(409, 'fee_start_before_billed', { from: '2028-01-01' }));
  let conFoco = null;
  p.desde().focus = () => { conFoco = !p.desde().disabled; }; // apagado, el navegador no se lo da
  await p.pon(0, '2027-06-01'); await p.enviar();
  await new Promise((r) => setTimeout(r, 5));
  assert.equal(p.error(), 'Esa fecha pisa periodos que ya hay. Lo nuevo puede empezar desde el 01/01/2028.');
  assert.equal(p.conflicto(), '', 'nadie más la ha cambiado');
  assert.ok(p.desde().classList.contains('input-error'));
  assert.equal(conFoco, true, 'el foco, en la fecha que hay que cambiar');
  assert.equal(p.desde().value, '2027-06-01', 'lo escrito sigue ahí');

  const otro = await editar(() => no(409, 'otra_cosa'));
  await otro.pon(0, '2027-06-01'); await otro.enviar();
  assert.equal(otro.conflicto(), '');
  assert.notEqual(otro.error(), '', 'pero se dice que no se ha guardado');
  const deOtro = await editar(() => no(409, 'version_conflict', { fee: { ...CUOTA, intervalMonths: 1 } }));
  await deOtro.pon(0, '2027-06-01'); await deOtro.enviar();
  assert.match(deOtro.conflicto(), /Alguien ha cambiado esta cuota/, 'SUELO: cuando sí ha sido otra persona, se dice');
});

test('SCRUM-2198an V2 · con la cuota ya puesta, si la baja puede ir antes del primer día lo decide el servidor', async () => {
  let contesta = (c) => ({ fee: { ...c, updatedAt: '2026-12-28T10:00:00.000Z' } });
  const p = await editar((c) => contesta(c));
  await p.pon(1, '2026-09-30'); await p.enviar();
  assert.deepEqual(p.puestos().map((c) => [c.firstPeriodStart, c.endsOn]), [['2027-01-01', '2026-09-30']]);

  contesta = () => no(400, 'validation_error', { motivo: 'hasta_antes', campo: 'endsOn' });
  const otra = await editar((c) => contesta(c));
  await otra.pon(1, '2026-09-30'); await otra.enviar();
  assert.match(otra.error(), /«hasta cuándo» no puede ser anterior/, 'y si dice que no, se lee por qué');
});
