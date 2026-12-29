// SCRUM-2198ao · LA REVISIÓN QUE SE HIZO A DISTANCIA O EN PAPEL, EN LA PANTALLA.
//
// La vista de verdad en el banco, pulsando. Lo que importa: no se apunta dos veces aunque se pierda la respuesta; no se dice
// que no se apuntó si no se sabe; y lo apuntado a mano no se pinta como un parte firmado.
import test from 'node:test';
import assert from 'node:assert/strict';
import { montar as enElBanco, agenda, fila, plan as unPlan, instalacion, plano, respirar } from './_banco-mantenimientos.mjs';

const EQUIPO = [
  { id: null, name: 'Luisa', role: 'admin', status: 'active', isOwner: true },
  { id: 8, name: 'Israel', role: 'tecnico', status: 'active', isOwner: false },
  { id: 10, name: 'Jesús', role: 'tecnico', status: 'suspended', isOwner: false },
];
const RUTA = 'POST /admin/maintenance/planes/11/revisiones-de-fuera';
const A_MANO = { id: 9, planId: 11, origin: 'remote', doneOn: '2026-12-10', doneBy: { kind: 'member', id: 8, name: 'Israel' }, note: 'Con la central', signed: false, jobId: null, canUndo: true };
const FIRMADA = { id: 501, planId: 11, origin: 'visit', doneOn: '2025-12-09', doneBy: null, note: null, signed: true, jobId: 77, canUndo: false };
const elPlan = (extra = {}) => unPlan(11, 41, '2026-12-01', extra);
const nuevo = { ...elPlan({ lastDoneOn: '2026-12-10', nextDueOn: '2027-12-10' }) };
delete nuevo.openVisit;
const da = ([status, cuerpo]) => ({ status, cuerpo });

async function montar({ plan = elPlan(), apuntar = () => [201, { revision: A_MANO, plan: nuevo }], deshacer = () => [200, { plan: { ...nuevo, lastDoneOn: null, nextDueOn: '2026-12-01' } }], equipo = EQUIPO, historial = null, done = [A_MANO, FIRMADA], lastDoneOn = '2026-12-10', ancho } = {}) {
  const p = await enElBanco((cual) => {
    if (cual === 'GET /revisiones/buscar') return agenda([fila(plan, 'Nave norte')]);
    if (cual === 'GET /instalaciones/41') return { ...instalacion(41, 'Nave norte'), elements: [], plans: [plan] };
    if (cual === 'GET /instalaciones/41/cuota') return { fee: null };
    if (cual === 'GET /admin/team') return equipo;
    if (cual === 'POST /planes/11/revisiones-de-fuera') return da(apuntar());
    if (cual === 'DELETE /planes/11/revisiones-de-fuera/9') return da(deshacer());
    if (cual === 'GET /planes/11/historial') return historial ? da(historial()) : { planId: 11, lastDoneOn, done };
    return undefined;
  }, { ancho });
  // El mini-DOM no sabe si un nodo sigue puesto, y la pantalla lo pregunta: aquí, lo que se ve.
  const crear = p.ctx.document.createElement;
  p.ctx.document.createElement = (tag) => { const n = crear.call(p.ctx.document, tag); Object.defineProperty(n, 'isConnected', { get: () => p.nodos().includes(n), enumerable: false }); return n; };
  return { ...p,
    ficha: () => p.pulsar(p.los('abrir')[0]),
    abrirHechas: async () => { const d = p.nodos().find((n) => n.tagName === 'DETAILS' && /rfuera-hechas/.test(n.className)); d.open = true; d.disparar('toggle'); await respirar(); return d; },
    async rellenar({ how = 'remote', dia = '2026-12-10', quien = '8' } = {}) {
      p.nodos().find((n) => n.type === 'radio' && n.value === how).checked = true;
      await p.escribir(p.campo('doneOn'), dia);
      p.campo('quien').value = quien;
      p.campo('quien').disparar('change');
    } };
}

test('SCRUM-2198ao · 🔴 desde «Lo que vence»: se dice lo que falta, se manda lo escrito y la lista se vuelve a pedir', async () => {
  const p = await montar();
  await p.pulsar(p.los('ya-hecha')[0]);
  assert.match(p.texto(), /¿Cómo se hizo\? A distancia En papel Día en que se hizo Quién la hizo El propietario Israel Otra persona.*La próxima se contará desde ese día\. Queda apuntada a mano: sin firma, sin lista de comprobación y sin parte de YaQu\. Cancelar Apuntar revisión/);
  assert.doesNotMatch(p.texto(), /Jesús/, '🔴 se ofrece a quien está suspendido, y el servidor lo rechaza');
  assert.match(p.campo('doneOn').max, /^\d{4}-\d\d-\d\d$/, '🔴 deja elegir un día que no ha llegado');
  await p.enviar();
  assert.match(p.texto(), /Di cómo se hizo\./);
  p.nodos().find((n) => n.type === 'radio' && n.value === 'paper').checked = true;
  await p.enviar();
  assert.match(p.texto(), /Pon el día en que se hizo\./);
  await p.escribir(p.campo('doneOn'), '2026-12-10');
  assert.doesNotMatch(p.texto(), /Pon el día/, '🔴 ya está puesto y sigue diciendo que falta');
  assert.match(p.texto(), /La próxima tocará el 10\/12\/2027\./);
  await p.enviar();
  assert.match(p.texto(), /Di quién la hizo\./);
  p.campo('quien').value = 'otra';
  p.campo('quien').disparar('change');
  await p.enviar();
  assert.match(p.texto(), /Nombre.*Di quién la hizo\./);
  assert.deepEqual(p.mandado, []);
  p.campo('doneByName').value = '  Pedro ';
  p.campo('note').value = 'Todo bien';
  const antes = p.pedidas.length;
  await p.enviar();
  const { claveEnvio, ...resto } = p.mandado[0][1];
  assert.match(claveEnvio, /^[A-Za-z0-9_-]{8,64}$/);
  assert.deepEqual([p.mandado[0][0], resto], [RUTA, { doneOn: '2026-12-10', how: 'paper', doneByName: 'Pedro', note: 'Todo bien' }]);
  assert.deepEqual(p.avisos, ['Revisión apuntada.']);
  assert.match(p.pedidas.slice(antes).join(), /revisiones\/buscar/, '🔴 la lista sigue enseñando la fecha de antes');
  assert.equal(p.form(), undefined, '🔴 el formulario sigue abierto');
});

test('SCRUM-2198ao · 🔴 dos toques son una petición; y si se pierde la respuesta, el reintento lleva la misma clave', async () => {
  let veces = 0;
  const p = await montar({ apuntar: () => { veces += 1; if (veces === 1) throw new TypeError('Failed to fetch'); return [200, { revision: A_MANO, plan: nuevo }]; } });
  await p.pulsar(p.los('ya-hecha')[0]);
  await p.rellenar({ quien: 'propietario' });
  const f = p.form();
  f.disparar('submit');
  f.disparar('submit');
  await respirar();
  assert.equal(p.mandado.length, 1, `🔴 se han mandado ${p.mandado.length}`);
  assert.equal(p.mandado[0][1].doneById, null, '🔴 el propietario viaja como `null`');
  assert.match(p.texto(), /No sabemos si se ha apuntado\. Pulsa otra vez «Apuntar revisión»: no se apunta dos veces\./);
  assert.deepEqual([p.campo('doneOn').value, p.cual('apuntar').disabled], ['2026-12-10', false], '🔴 se pierde lo escrito, o no se puede repetir');
  assert.doesNotMatch(p.texto(), /No se ha apuntado/, '🔴 se afirma que no se apuntó, y pudo llegar');
  await p.enviar();
  assert.equal(p.mandado[1][1].claveEnvio, p.mandado[0][1].claveEnvio, '🔴 con otra clave se apuntaría dos veces');
  assert.deepEqual(p.avisos, ['Revisión apuntada.']);
});

test('SCRUM-2198ao · 🔴 sin cobertura no se manda nada, se dice, y lo escrito se queda', async () => {
  const p = await montar();
  await p.pulsar(p.los('ya-hecha')[0]);
  await p.rellenar();
  p.ctx.navigator.onLine = false;
  await p.enviar();
  assert.match(p.texto(), /No hay conexión\. No se ha apuntado\./);
  assert.deepEqual([p.mandado, p.campo('doneOn').value], [[], '2026-12-10']);
});

test('SCRUM-2198ao · 🔴 un 5xx tampoco se sabe; un 4xx sí; y con el formulario cerrado no se promete su botón', async () => {
  let ahora = [502, null];
  let alLlegar = () => {};
  const p = await montar({ apuntar: () => { alLlegar(); return ahora; } });
  await p.pulsar(p.los('ya-hecha')[0]);
  await p.rellenar();
  await p.enviar();
  assert.match(p.texto(), /No sabemos si se ha apuntado\. Pulsa otra vez/);
  ahora = [400, { error: 'validation_error' }];
  await p.enviar();
  assert.match(p.texto(), /No se ha podido completar la acción\. Vuelve a intentarlo\./);
  assert.doesNotMatch(p.texto(), /No sabemos/, '🔴 un no claro se lee como una duda');
  assert.equal(p.nodos().some((n) => /no-se-sabe/.test(n.className || '')), false, '🔴 el error se queda en ámbar');
  ahora = [502, null];
  alLlegar = () => p.form().remove();
  await p.enviar();
  assert.deepEqual(p.avisos, ['No sabemos si se ha apuntado.']);
});

const NO = [
  [[400, { error: 'validation_error', details: { motivo: 'fecha_en_el_futuro' } }], /Ese día aún no ha llegado\./],
  [[409, { error: 'later_revision_exists', details: { lastDoneOn: '2026-12-20' } }], /Ya consta una revisión del 20\/12\/2026\. Aquí solo se apuntan las posteriores\./],
  [[400, { error: 'invalid_assignee' }], /Esa persona ya no está en tu equipo\. Elige otra\./],
  [[404, { error: 'not_found' }], /Esta revisión o su instalación ya no están\./],
  [[409, { error: 'visit_already_open', details: { jobId: 77 } }], /Esta revisión tiene una visita puesta\. .*Ver la visita/],
];
test('SCRUM-2198ao · 🔴 cada «no» del servidor se lee como lo que es, y la visita puesta se puede abrir', async () => {
  let ahora;
  const p = await montar({ apuntar: () => ahora });
  await p.pulsar(p.los('ya-hecha')[0]);
  await p.rellenar();
  for (const [respuesta, dice] of NO) { ahora = respuesta; await p.enviar(); assert.match(p.texto(), dice); }
  await p.pulsar(p.los('ver-visita')[0]);
  assert.deepEqual(p.abiertas, [['jobs-detail', 77]]);
});

test('SCRUM-2198ao · 🔴 si ya no es lo que se veía, se dice y se vuelve a pedir la ficha', async () => {
  const p = await montar({ apuntar: () => [409, { error: 'key_reused' }] });
  await p.ficha();
  await p.pulsar(p.los('ya-hecha')[0]);
  await p.rellenar();
  await p.enviar();
  assert.deepEqual(p.avisos, ['Esto ha cambiado. Míralo antes de seguir.']);
  assert.equal(p.pedidas.filter((x) => x === 'GET /admin/maintenance/instalaciones/41').length, 2, '🔴 se sigue viendo lo viejo');
  assert.equal(p.form(), undefined, '🔴 el formulario viejo sigue abierto');
  assert.equal(p.pedidas.filter((x) => /\/cuota$/.test(x)).length, 1, '🔴 se vuelve a pintar la cuota, y se llevaría lo que se esté escribiendo en ella');
});

test('SCRUM-2198ao · 🔴 en la ficha: cambian las fechas, y lo apuntado a mano no se pinta como firmado', async () => {
  const p = await montar();
  await p.ficha();
  assert.equal(p.pedidas.some((x) => /historial/.test(x)), false, 'plegado no se pide');
  await p.pulsar(p.los('ya-hecha')[0]);
  await p.rellenar();
  await p.enviar();
  assert.match(p.texto(), /Vence el 10\/12\/2027.*Última: 10\/12\/2026.*Revisiones hechas 10\/12\/2026 A distancia · Israel Apuntada a mano, sin firma Con la central Deshacer 09\/12\/2025 Firmada en YaQu Ver el trabajo/);
  const filas = p.nodos().filter((n) => n.className === 'rfuera-hecha').map(plano);
  assert.doesNotMatch(filas[0], /Firmada/);
  assert.equal(p.foco.nodo.dataset.mant, 'ya-hecha', '🔴 el foco se pierde');
  await p.pulsar(p.los('ver-trabajo')[0]);
  assert.deepEqual(p.abiertas, [['jobs-detail', 77]]);
});

test('SCRUM-2198ao · 🔴 deshacer pregunta antes, y si no se puede dice por qué', async () => {
  let ahora = [409, { error: 'cannot_undo', details: { motivo: 'visita_abierta' } }];
  const p = await montar({ plan: { ...nuevo, openVisit: null }, deshacer: () => ahora });
  await p.ficha();
  await p.abrirHechas();
  await p.pulsar(p.los('deshacer')[0]);
  assert.match(p.texto(), /¿Deshacer esta revisión\? La última y la próxima fecha volverán a ser las de antes\. No, dejarla Sí, deshacer/);
  const borradas = () => p.pedidas.filter((x) => x.startsWith('DELETE')).length;
  assert.equal(borradas(), 0, '🔴 se deshace sin preguntar');
  await p.pulsar(p.los('si-deshacer')[0]);
  assert.match(p.texto(), /No se puede deshacer: ya hay una visita puesta para la siguiente\./);
  ahora = [200, { plan: { ...nuevo, lastDoneOn: null, nextDueOn: '2026-12-01' } }];
  await p.pulsar(p.los('si-deshacer')[0]);
  assert.equal(borradas(), 2);
  assert.match(p.texto(), /Venció el 01\/12\/2026|Vence el 01\/12\/2026/, '🔴 la fecha no vuelve');
});

test('SCRUM-2198ao · 🔴 las hechas: cinco y el resto al pedirlo; la de antes de YaQu, al final; y si falla no parece vacía', async () => {
  const muchas = Array.from({ length: 7 }, (_, i) => ({ ...FIRMADA, id: i + 1, doneOn: `2025-0${7 - i}-01` }));
  const p = await montar({ done: muchas, lastDoneOn: '2025-10-01' });
  await p.ficha();
  await p.abrirHechas();
  const cuantas = () => p.nodos().filter((n) => n.className === 'rfuera-hecha').length;
  assert.equal(cuantas(), 5);
  assert.doesNotMatch(p.texto(), /antes de usar YaQu/, 'aún no se han visto todas');
  await p.pulsar(p.los('ver-otras')[0]);
  assert.equal(cuantas(), 7);
  assert.match(p.texto(), /Última antes de usar YaQu: 01\/10\/2025/);
  assert.doesNotMatch(p.texto(), /Aún no hay ninguna/);
  const vacia = await montar({ done: [], lastDoneOn: null });
  await vacia.ficha();
  await vacia.abrirHechas();
  assert.match(vacia.texto(), /Aún no hay ninguna revisión hecha\./);
  const caida = await montar({ historial: () => [500, { error: 'internal_error' }] });
  await caida.ficha();
  await caida.abrirHechas();
  assert.match(caida.texto(), /No se han podido cargar las revisiones hechas\./);
  assert.doesNotMatch(caida.texto(), /Aún no hay ninguna revisión hecha/, '🔴 un fallo se lee como que no hay ninguna');
});

test('SCRUM-2198ao · 🔴 con visita puesta no se ofrece; en pausa, solo en la ficha; y sin equipo ya va el propietario', async () => {
  const con = await montar({ plan: elPlan({ openVisit: { jobId: 77, scheduledAt: null, dueOn: '2026-12-01' } }) });
  assert.equal(con.los('ya-hecha').length, 0);
  await con.ficha();
  assert.equal(con.los('ya-hecha').length, 0, '🔴 el servidor lo rechazaría');
  const enPausa = await montar({ plan: elPlan({ active: false }), equipo: [EQUIPO[0]] });
  assert.equal(enPausa.los('ya-hecha').length, 0);
  await enPausa.ficha();
  assert.deepEqual([enPausa.los('crear-visita').length, enPausa.los('ya-hecha').length], [0, 1]);
  await enPausa.pulsar(enPausa.los('ya-hecha')[0]);
  assert.equal(enPausa.campo('quien').value, 'propietario');
});

test('SCRUM-2198ao · 🔴 en el móvil sube en una hoja, y al cancelar el foco vuelve y se puede volver a abrir', async () => {
  const p = await montar({ ancho: 390 });
  const b = p.los('ya-hecha')[0];
  await p.pulsar(b);
  const hoja = p.nodos().find((n) => n.tagName === 'DIALOG');
  assert.match(plano(hoja), /Apuntar revisión Nave norte · Los Olivos.*¿Cómo se hizo\?/);
  await p.pulsar(p.cual('cancelar'));
  assert.equal(p.nodos().some((n) => n.tagName === 'DIALOG'), false, '🔴 la hoja se queda');
  assert.deepEqual([p.foco.nodo === b, b.disabled, p.mandado], [true, false, []]);
});

test('SCRUM-2198ao · 🔴 «atrás» con la hoja abierta la quita: cuelga del body y se quedaba encima de la otra pantalla', async () => {
  const p = await montar({ ancho: 390 });
  const alVolver = new Set();
  p.ctx.addEventListener = (que, f) => { if (que === 'popstate') alVolver.add(f); };
  p.ctx.removeEventListener = (que, f) => { if (que === 'popstate') alVolver.delete(f); };
  const hojas = () => p.nodos().filter((n) => n.tagName === 'DIALOG').length;
  for (const cual of ['ya-hecha', 'crear-visita']) {
    await p.pulsar(p.los(cual)[0]);
    assert.equal(hojas(), 1);
    [...alVolver].forEach((f) => f({ type: 'popstate' }));
    assert.equal(hojas(), 0, `🔴 la de «${cual}» se queda`);
    p.los('ya-hecha').concat(p.los('crear-visita')).forEach((b) => { b.disabled = false; });
  }
});

export const MUTACIONES_QUE_ME_TUMBAN = [
  { fichero: 'public/dashboard/js/revisionDeFuera.js', de: 'if (enviando) return;', a: '', cae: 'SCRUM-2198ao · 🔴 dos toques son una petición; y si se pierde la respuesta, el reintento lleva la misma clave' },
  { fichero: 'public/dashboard/js/revisionDeFuera.js', de: 'how: marcada.value, claveEnvio }', a: 'how: marcada.value, claveEnvio: claveNueva() }', cae: 'SCRUM-2198ao · 🔴 dos toques son una petición; y si se pierde la respuesta, el reintento lleva la misma clave' },
  { fichero: 'public/dashboard/js/revisionDeFuera.js', de: 'if (window.envioSinRespuestaClara(err)) {', a: 'if (false) {', cae: 'SCRUM-2198ao · 🔴 dos toques son una petición; y si se pierde la respuesta, el reintento lleva la misma clave' },
  { fichero: 'public/dashboard/js/revisionDeFuera.js', de: 'window.navigator.onLine === false', a: 'false', cae: 'SCRUM-2198ao · 🔴 sin cobertura no se manda nada, se dice, y lo escrito se queda' },
  { fichero: 'public/dashboard/js/revisionDeFuera.js', de: "m.status !== 'suspended'", a: 'true', cae: 'SCRUM-2198ao · 🔴 desde «Lo que vence»: se dice lo que falta, se manda lo escrito y la lista se vuelve a pedir' },
  { fichero: 'public/dashboard/js/revisionDeFuera.js', de: "form.addEventListener('input', callar);", a: '', cae: 'SCRUM-2198ao · 🔴 desde «Lo que vence»: se dice lo que falta, se manda lo escrito y la lista se vuelve a pedir' },
  { fichero: 'public/dashboard/js/revisionDeFuera.js', de: "aviso.append(' ', verVisita(detalles.jobId))", a: 'aviso.append()', cae: 'SCRUM-2198ao · 🔴 cada «no» del servidor se lee como lo que es, y la visita puesta se puede abrir' },
  { fichero: 'public/dashboard/js/revisionDeFuera.js', de: "codigo === 'later_revision_exists'", a: 'false', cae: 'SCRUM-2198ao · 🔴 cada «no» del servidor se lee como lo que es, y la visita puesta se puede abrir' },
  { fichero: 'public/dashboard/js/revisionDeFuera.js', de: "if (codigo === 'key_reused' || codigo === 'already_undone')", a: 'if (false)', cae: 'SCRUM-2198ao · 🔴 si ya no es lo que se veía, se dice y se vuelve a pedir la ficha' },
  { fichero: 'public/dashboard/js/revisionDeFuera.js', de: 'if (h.signed) {', a: 'if (true) {', cae: 'SCRUM-2198ao · 🔴 en la ficha: cambian las fechas, y lo apuntado a mano no se pinta como firmado' },
  { fichero: 'public/dashboard/js/revisionDeFuera.js', de: 'NO_SE_DESHACE[(details || {}).motivo]', a: 'null', cae: 'SCRUM-2198ao · 🔴 deshacer pregunta antes, y si no se puede dice por qué' },
  { fichero: 'public/dashboard/js/revisionDeFuera.js', de: 'const A_LA_VISTA = 5;', a: 'const A_LA_VISTA = 50;', cae: 'SCRUM-2198ao · 🔴 las hechas: cinco y el resto al pedirlo; la de antes de YaQu, al final; y si falla no parece vacía' },
  { fichero: 'public/dashboard/js/revisionDeFuera.js', de: "quien.value = equipo.length ? '' : 'propietario';", a: "quien.value = '';", cae: 'SCRUM-2198ao · 🔴 con visita puesta no se ofrece; en pausa, solo en la ficha; y sin equipo ya va el propietario' },
  { fichero: 'public/dashboard/js/mantenimientosView.js', de: 'if (!plan.active) { caja.append(hecha, hueco); return; }', a: 'if (!plan.active) return;', cae: 'SCRUM-2198ao · 🔴 con visita puesta no se ofrece; en pausa, solo en la ficha; y sin equipo ya va el propietario' },
  { fichero: 'public/dashboard/js/mantenimientosView.js', de: 'const quitarYRecargar = () => { quitarHueco(); recargar(fila); };', a: 'const quitarYRecargar = () => { quitarHueco(); };', cae: 'SCRUM-2198ao · 🔴 desde «Lo que vence»: se dice lo que falta, se manda lo escrito y la lista se vuelve a pedir' },
  { fichero: 'public/dashboard/js/mantenimientosView.js', de: 'botones.forEach((x) => { x.disabled = false; }); b.focus();', a: 'b.focus();', cae: 'SCRUM-2198ao · 🔴 en el móvil sube en una hoja, y al cancelar el foco vuelve y se puede volver a abrir' },
  { fichero: 'public/dashboard/js/mantenimientosView.js', de: "window.addEventListener('popstate', hoja.cerrar);", a: '', cae: 'SCRUM-2198ao · 🔴 «atrás» con la hoja abierta la quita: cuelga del body y se quedaba encima de la otra pantalla' },
  { fichero: 'public/dashboard/js/revisionDeFuera.js', de: "if (!form.isConnected) { window.showToast(TEXTOS.noSabemosYSeCerro, 'warn'); return; }", a: '', cae: 'SCRUM-2198ao · 🔴 un 5xx tampoco se sabe; un 4xx sí; y con el formulario cerrado no se promete su botón' },
  { fichero: 'public/dashboard/js/mantenimientosView.js', de: '.then((f) => { ficha.plans = f.plans; pintar(); },', a: '.then(() => pintarFicha(ficha.id),', cae: 'SCRUM-2198ao · 🔴 si ya no es lo que se veía, se dice y se vuelve a pedir la ficha' },
];
