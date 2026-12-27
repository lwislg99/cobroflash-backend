// SCRUM-2198l · «CREAR VISITA» EN LA PANTALLA DE MANTENIMIENTOS.
//
// La vista de verdad en el banco, pulsando. Lo que importa: una revisión con visita ofrece abrirla y no crear otra; dos
// toques seguidos mandan una petición; y si el servidor dice que ya había una, se abre ésa.
import test from 'node:test';
import assert from 'node:assert/strict';
import { montar as enElBanco, agenda, fila, plan as unPlan, instalacion, plano, respirar } from './_banco-mantenimientos.mjs';

const CUANDO = new Date(2099, 0, 15, 10, 30);
const VISITA = { jobId: 77, scheduledAt: CUANDO.toISOString(), dueOn: '2026-12-01' };
const plan = (id, extra = {}) => unPlan(id, 41, '2026-12-01', extra);
const INSTALACION = instalacion(41, 'Nave norte');
const EQUIPO = [
  { id: null, name: 'Luisa', role: 'admin', status: 'active', isOwner: true },
  { id: 8, name: 'Israel', role: 'tecnico', status: 'active', isOwner: false },
  { id: 9, name: 'Miguel', role: 'tecnico', status: 'active', isOwner: false },
  { id: 10, name: 'Jesús', role: 'tecnico', status: 'suspended', isOwner: false },
];
const RUTA = 'POST /admin/maintenance/planes/11/visitas';

async function montar({ planes = [plan(11)], visita = () => [201, VISITA], equipo = () => [200, EQUIPO], ancho } = {}) {
  const da = ([status, cuerpo]) => ({ status, cuerpo });
  const p = await enElBanco((cual, _consulta, cuerpo) => {
    if (cual === 'GET /revisiones/buscar') return agenda(planes.map((x) => fila(x, 'Nave norte')));
    if (cual === 'GET /instalaciones/41') return { ...INSTALACION, elements: [], plans: planes };
    if (cual === 'GET /admin/team') return da(equipo());
    if (/^POST .*\/visitas$/.test(cual)) return da(visita());
    if (cual === 'PUT /planes/11') { const { openVisit, ...resto } = planes[0]; return { ...resto, ...cuerpo }; }
    return undefined;
  }, { ancho });
  return { ...p,
    marcar: (id) => { p.nodos().find((n) => n.type === 'checkbox' && n.value === String(id)).checked = true; },
    cuando: () => p.campo('cuando') };
}

test('SCRUM-2198l · 🔴 desde «Lo que vence»: fecha, hora y quién va; al crearla se ofrece abrir el trabajo', async () => {
  const p = await montar();
  assert.equal(p.pedidas.includes('GET /admin/team'), false, '🔴 pide el equipo sin que nadie lo necesite');
  await p.pulsar(p.los('crear-visita')[0]);
  assert.match(p.texto(), /Fecha y hora.*Quién va.*Israel.*Miguel.*Si no marcas a nadie, va el propietario de la cuenta\..*No se avisa a nadie: ni al cliente ni a quien va\./);
  assert.doesNotMatch(p.texto(), /Jesús/, '🔴 se ofrece a quien está suspendido, y el servidor lo rechaza');
  p.cuando().value = '2099-01-15T10:30';
  p.marcar(9);
  p.form().disparar('submit');
  await respirar();
  assert.deepEqual(p.mandado, [[RUTA, { scheduledAt: CUANDO.toISOString(), assignedUserIds: [9] }]]);
  assert.match(p.texto(), /Hace 26 días 01\/12\/2026.*15\/01, 10:30 Visita Miguel Ver la visita/, '🔴 no se ve que ya está puesta, ni quién va');
  assert.equal(p.form(), undefined, '🔴 el formulario sigue abierto');
  assert.equal(p.los('crear-visita').length, 0, '🔴 se ofrece crear otra');
  assert.deepEqual(p.avisos, ['Visita creada.']);
  await p.pulsar(p.los('ver-visita')[0]);
  assert.deepEqual(p.abiertas, [['jobs-detail', 77]]);
});

test('SCRUM-2198l · 🔴 en el móvil el alta sube en una hoja; al cancelar se va, el foco vuelve y se puede volver a abrir', async () => {
  const p = await montar({ ancho: 390 });
  const crear = p.los('crear-visita')[0];
  await p.pulsar(crear);
  const hoja = p.nodos().find((n) => n.tagName === 'DIALOG');
  assert.ok(hoja && hoja.open, '🔴 en el móvil no se abre la hoja');
  assert.match(plano(hoja), /Crear visita Nave norte · Los Olivos.*Fecha y hora.*Quién va/);
  await p.pulsar(p.cual('cancelar'));
  assert.equal(p.nodos().some((n) => n.tagName === 'DIALOG'), false, '🔴 la hoja se queda');
  assert.deepEqual([p.foco.nodo === crear, crear.disabled, p.mandado], [true, false, []]);
});

test('SCRUM-2198l · 🔴 sin marcar a nadie va el propietario: la lista viaja vacía; y sin fecha no se manda', async () => {
  const p = await montar({ equipo: () => [200, [EQUIPO[0]]] });
  await p.pulsar(p.los('crear-visita')[0]);
  assert.match(p.texto(), /Vas tú: no hay nadie más en tu equipo\./);
  p.cuando().value = '';
  p.form().disparar('submit');
  await respirar();
  assert.match(p.texto(), /Elige fecha y hora primero\./);
  assert.deepEqual(p.mandado, []);
  p.cuando().value = '2099-01-15T10:30';
  p.form().disparar('submit');
  await respirar();
  assert.deepEqual(p.mandado[0][1].assignedUserIds, []);
});

test('SCRUM-2198l · 🔴 dos toques seguidos mandan una sola petición', async () => {
  const p = await montar();
  await p.pulsar(p.los('crear-visita')[0]);
  const f = p.form();
  f.disparar('submit');
  f.disparar('submit');
  await respirar();
  assert.equal(p.mandado.length, 1, `🔴 se han mandado ${p.mandado.length}`);
});

test('SCRUM-2198l · 🔴 si ya había una (409), no se crea otra: se dice y se ofrece abrir ésa', async () => {
  const p = await montar({ visita: () => [409, { error: 'visit_already_open', details: { ...VISITA, jobId: 78 } }] });
  await p.pulsar(p.los('crear-visita')[0]);
  p.form().disparar('submit');
  await respirar();
  assert.deepEqual(p.avisos, ['Esta revisión ya tenía una visita. No se ha creado otra.']);
  await p.pulsar(p.los('ver-visita')[0]);
  assert.deepEqual(p.abiertas, [['jobs-detail', 78]]);
});

test('SCRUM-2198l · 🔴 cada negativa se explica, el formulario sigue abierto y el equipo se vuelve a leer si hace falta', async () => {
  const casos = [
    [409, 'plan_paused', /Esta revisión está en pausa\. Reanúdala para crear la visita\./],
    [400, 'invalid_assignee', /ya no puede ir\. Elige otra vez quién va\./],
    [404, 'not_found', /Esta revisión o su instalación ya no están\./],
    [404, 'installation_not_found', /Esta revisión o su instalación ya no están\./],
  ];
  for (const [estado, error, frase] of casos) {
    let veces = 0;
    const p = await montar({ visita: () => [estado, { error }], equipo: () => [200, (veces += 1) > 1 ? EQUIPO.slice(0, 2) : EQUIPO] });
    await p.pulsar(p.los('crear-visita')[0]);
    p.cuando().value = '2099-01-15T10:30';
    p.form().disparar('submit');
    await respirar();
    assert.match(p.texto(), frase, `🔴 ${error} no se explica`);
    assert.equal(p.cuando().value, '2099-01-15T10:30', `🔴 con ${error} se pierde la fecha`);
    assert.equal(/Miguel/.test(p.texto()), error !== 'invalid_assignee', `🔴 ${error}: la lista de quién va no es la de ahora`);
  }
});

test('SCRUM-2198l · 🔴 si el equipo no se puede leer, no se ofrece crear la visita a ciegas', async () => {
  const p = await montar({ equipo: () => [500, { error: 'internal_error' }] });
  await p.pulsar(p.los('crear-visita')[0]);
  assert.match(p.texto(), /No se ha podido cargar tu equipo\./);
  assert.equal(p.form(), undefined);
});

test('SCRUM-2198l · 🔴 en la ficha: la que tiene visita la enseña, la pausada no ofrece crearla, y cambiar la fecha no la olvida', async () => {
  const p = await montar({ planes: [plan(11, { openVisit: { ...VISITA, scheduledAt: null } }), plan(12, { active: false }), plan(13)] });
  await p.pulsar(p.los('abrir')[0]);
  assert.match(p.texto(), /Visita puesta Sin fecha/);
  assert.deepEqual([p.los('ver-visita').length, p.los('crear-visita').length], [1, 1]);
  await p.pulsar(p.los('pausar')[0]);
  assert.deepEqual([p.los('ver-visita').length, p.los('crear-visita').length], [1, 1], '🔴 tras guardar el plan se ofrece crear otra visita');
});

export const MUTACIONES_QUE_ME_TUMBAN = [
  { fichero: 'public/dashboard/js/mantenimientosView.js', de: 'const cancelar = () => { quitarHueco();', a: 'const cancelar = () => {', cae: 'SCRUM-2198l · 🔴 en el móvil el alta sube en una hoja; al cancelar se va, el foco vuelve y se puede volver a abrir' },
  { fichero: 'public/dashboard/js/mantenimientosView.js', de: '...window.cuerpoDeAsignacion(selector.idsMarcados())', a: 'assignedUserIds: []', cae: 'SCRUM-2198l · 🔴 desde «Lo que vence»: fecha, hora y quién va; al crearla se ofrece abrir el trabajo' },
  { fichero: 'public/dashboard/js/mantenimientosView.js', de: 'hayAQuien ? VISITA.siNadie : VISITA.soloTu', a: 'VISITA.siNadie', cae: 'SCRUM-2198l · 🔴 sin marcar a nadie va el propietario: la lista viaja vacía; y sin fecha no se manda' },
  { fichero: 'public/dashboard/js/mantenimientosView.js', de: "m.status !== 'suspended'", a: 'true', cae: 'SCRUM-2198l · 🔴 desde «Lo que vence»: fecha, hora y quién va; al crearla se ofrece abrir el trabajo' },
  { fichero: 'public/dashboard/js/mantenimientosView.js', de: 'if (enviando) return;', a: '', cae: 'SCRUM-2198l · 🔴 dos toques seguidos mandan una sola petición' },
  { fichero: 'public/dashboard/js/mantenimientosView.js', de: "if (codigo === 'visit_already_open' && err.data.details)", a: 'if (false)', cae: 'SCRUM-2198l · 🔴 si ya había una (409), no se crea otra: se dice y se ofrece abrir ésa' },
  { fichero: 'public/dashboard/js/mantenimientosView.js', de: "if (codigo === 'invalid_assignee') return", a: 'if (false) return', cae: 'SCRUM-2198l · 🔴 cada negativa se explica, el formulario sigue abierto y el equipo se vuelve a leer si hace falta' },
  { fichero: 'public/dashboard/js/mantenimientosView.js', de: "const pedirEquipo = () => apiRequest('/admin/team').then(", a: "const pedirEquipo = () => apiRequest('/admin/team').catch(() => [{ id: null, name: 'x', isOwner: true }]).then(", cae: 'SCRUM-2198l · 🔴 si el equipo no se puede leer, no se ofrece crear la visita a ciegas' },
  { fichero: 'public/dashboard/js/mantenimientosView.js', de: '{ ...x, ...nuevo }', a: 'nuevo', cae: 'SCRUM-2198l · 🔴 en la ficha: la que tiene visita la enseña, la pausada no ofrece crearla, y cambiar la fecha no la olvida' },
];
