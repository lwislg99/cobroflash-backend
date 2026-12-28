// tests/scrum2198af-servidor.test.mjs — SCRUM-2198af
//
// La visita de una revisión, desde su trabajo (la ruta REAL, con tablas de mentira con estado), y el PDF del parte.
// Dos personas a la vez lo decide el motor: `scrum2198af-postgres.test.mjs`. Lo que se ve: `scrum2198af-panel.test.mjs`.
import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import zlib from 'node:zlib';
import { createRequire } from 'node:module';
import { inyectarBase, moduloDeDist } from './_envio-doblado.mjs';
import { reqDeSesion } from './_arnes-de-router.mjs';
import { bien, foto, listaDe, parteBase } from './_parte-con-lista.mjs';

const requiere = createRequire(import.meta.url);
delete process.env.MAINTENANCE_ENABLED; // lo decide el negocio del banco

const RUTA = 'src/modules/jobs/app/routes/jobs.routes.ts';
const VISITA = 'src/modules/maintenance/domain/visitaDelTrabajo.ts';
const AGENDA = 'src/modules/maintenance/domain/agendaRevisiones.ts';
const PDF = 'src/modules/jobs/infra/partePdf.service.ts';
const LISTA = 'src/modules/jobs/infra/partePdfLista.ts';
export const MUTACIONES_QUE_ME_TUMBAN = [
  { fichero: 'src/modules/jobs/app/routes/jobs.routes.ts', de: "if (falta) return res.status(409).json({ error: 'revision_incompleta', ...falta });", a: '', cae: '2198af A1' },
  { fichero: 'src/modules/jobs/app/routes/jobs.routes.ts', de: "if (to === 'terminado' && req.body?.aunqueFalten !== true) {", a: "if (to === 'terminado') {", cae: '2198af A1' },
  { fichero: 'src/modules/maintenance/domain/visitaDelTrabajo.ts', de: 'listas.flatMap((l) => l.respuestas)', a: 'listas[0].respuestas', cae: '2198af A2' },
  { fichero: 'src/modules/maintenance/domain/visitaDelTrabajo.ts', de: 'if (listas.length === 0) {', a: 'if (listas.length === 0) return null;\n  if (false) {', cae: '2198af A2' },
  { fichero: 'src/modules/maintenance/domain/visitaDelTrabajo.ts', de: 'where: { merchantId: job.merchantId, jobId: job.id }', a: 'where: { jobId: job.id }', cae: '2198af A2' },
  { fichero: 'src/modules/maintenance/domain/visitaDelTrabajo.ts', de: 'if (job.maintenancePlanId == null || job.maintenanceCompletedOn != null) return null;\n  if (!(await mantenimientosEncendidos(job.merchantId))) return null;', a: 'if (job.maintenancePlanId == null || job.maintenanceCompletedOn != null) return null;', cae: '2198af A3' },
  { fichero: 'src/modules/maintenance/domain/visitaDelTrabajo.ts', de: 'if (job.maintenancePlanId == null || job.maintenanceCompletedOn != null) return null;\n  if (!(await', a: 'if (job.maintenancePlanId == null) return null;\n  if (!(await', cae: '2198af A3' },
  { fichero: 'src/modules/maintenance/domain/agendaRevisiones.ts', de: "t.status !== 'terminado' && t.status !== 'cerrado'", a: "t.status !== 'cerrado'", cae: '2198af A4 ·' },
  { fichero: 'src/modules/maintenance/domain/agendaRevisiones.ts', de: 'cerradas.filter((t) => ultima.get(t.maintenancePlanId) === t.id)', a: 'cerradas', cae: '2198af A4b' },
  { fichero: 'src/modules/maintenance/domain/agendaRevisiones.ts', de: 'return [...cerradas.filter((t) => ultima.get(t.maintenancePlanId) === t.id), ...sinTerminar];', a: 'return [...sinTerminar, ...cerradas.filter((t) => ultima.get(t.maintenancePlanId) === t.id)];', cae: '2198af A4b' },
  { fichero: 'src/modules/maintenance/domain/agendaRevisiones.ts', de: 'where: { merchantId, maintenancePlanId: { in: cerradas.map(', a: 'where: { maintenancePlanId: { in: cerradas.map(', cae: '2198af A4b' },
  { fichero: 'src/modules/maintenance/domain/filtrosDeMantenimiento.ts', de: '(await lasQueSiguenAbiertas(prisma, merchantId, trabajos)).map(', a: 'trabajos.map(', cae: '2198af A4b' },
  { fichero: 'src/modules/jobs/app/routes/jobs.routes.ts', de: "const vuelve = data.status === 'en_curso' && job.status === 'terminado' && job.maintenancePlanId != null;", a: 'const vuelve = false;', cae: '2198af A5' },
  { fichero: 'src/modules/jobs/app/routes/jobs.routes.ts', de: '        if (vuelve && (await hayOtraVisitaAbierta(tx, job))) return null;\n', a: '', cae: '2198af A5' },
  { fichero: 'src/modules/maintenance/domain/visitaDelTrabajo.ts', de: 'return !!abierta && abierta.jobId !== job.id;', a: 'return !abierta;', cae: '2198af A5' },
  { fichero: 'src/modules/maintenance/domain/visitaDelTrabajo.ts', de: 'if (job.equipmentId == null || !(await mantenimientosEncendidos(job.merchantId))) return null;', a: 'if (job.equipmentId == null) return null;', cae: '2198af B' },
  { fichero: 'src/modules/maintenance/domain/visitaDelTrabajo.ts', de: 'merchantId: job.merchantId, id: job.equipmentId', a: 'merchantId: job.merchantId', cae: '2198af B' },
  { fichero: 'src/modules/jobs/infra/partePdfLista.ts', de: 'z.tituloDeSeccion(R.piezas, l.piezas.length ? CABECERA + altoDePieza(l.piezas[0]) : 0);', a: 'z.tituloDeSeccion(R.piezas);', cae: '2198af D1' },
  { fichero: 'src/modules/jobs/infra/partePdf.service.ts', de: 'tituloDeSeccion(R.fotos, p.lista ? lado + 3 + altoDePies(0) : 0);', a: 'tituloDeSeccion(R.fotos);', cae: '2198af D1' },
  { fichero: 'src/modules/jobs/infra/partePdf.service.ts', de: 'tituloDeSeccion(rotulo, p.lista && suyas.length ? 20 + altoDeLinea(', a: 'tituloDeSeccion(rotulo, false ? 20 + altoDeLinea(', cae: '2198af D1' },
  { fichero: 'src/modules/jobs/infra/partePdf.service.ts', de: '(p.lista ? 3 + altoDePies(i) : 30)', a: '30', cae: '2198af D1' },
  { fichero: 'src/modules/jobs/infra/partePdfLista.ts', de: '[punto.texto, equipo?.nombre, equipo?.ubicacion]', a: '[punto.texto]', cae: '2198af D2' },
  { fichero: 'src/modules/jobs/infra/partePdfLista.ts', de: 'de.set(f.id, [...(de.get(f.id) ?? []), dice])', a: 'de.set(f.id, [dice])', cae: '2198af D2' },
];
assert.ok([RUTA, VISITA, AGENDA, PDF, LISTA].every((f) => MUTACIONES_QUE_ME_TUMBAN.some((m) => m.fichero === f)));

// ═══ EL BANCO ══════════════════════════════════════════════════════════════════════════════════
const A = 7, B = 8, APAGADA = 9, PLAN = 41, INST = 31;
let T;
const cumple = (v, c) => {
  if (c === null || typeof c !== 'object' || c instanceof Date) return v === c;
  return Object.entries(c).every(([op, x]) => ({ in: () => x.includes(v), not: () => v !== x }[op] ?? (() => true))());
};
const casa = (f, where = {}) => Object.entries(where).every(([k, c]) => (k === 'OR' ? c.some((o) => casa(f, o)) : c === undefined || cumple(f[k], c)));
const doble = { 'merchant.findUnique': ({ where }) => ({ id: where.id, country: 'ES', timezone: null, flags: where.id === APAGADA ? {} : { MAINTENANCE_ENABLED: true } }) };
for (const tabla of ['job', 'parteTrabajo', 'maintenancePlan', 'maintenanceChecklist', 'equipment', 'customerSite', 'teamMember']) {
  const suyas = (where) => T[tabla].filter((f) => casa(f, where));
  doble[`${tabla}.findFirst`] = ({ where }) => structuredClone(suyas(where)[0] ?? null);
  doble[`${tabla}.findFirstOrThrow`] = ({ where }) => { assert.ok(suyas(where)[0], 'no está'); return structuredClone(suyas(where)[0]); };
  doble[`${tabla}.findMany`] = ({ where }) => structuredClone(suyas(where));
}
doble['job.update'] = ({ where, data }) => Object.assign(T.job.find((j) => j.id === where.id), data);
inyectarBase(doble);
const trabajos = moduloDeDist('../dist/modules/jobs/app/routes/jobs.routes.js').default;
const { visitasAbiertas } = moduloDeDist('../dist/modules/maintenance/domain/agendaRevisiones.js');
const { buscarRevisiones } = moduloDeDist('../dist/modules/maintenance/domain/filtrosDeMantenimiento.js');
const { prisma } = moduloDeDist('../dist/core/db/prisma.js');
const { generatePartePdf } = moduloDeDist('../dist/modules/jobs/infra/partePdf.service.js');
const express = requiere('express');

async function pedir(metodo, id, cuerpo, { de = A, rol = 'admin' } = {}) {
  const app = express();
  app.use(express.json());
  app.use((req, _res, next) => { Object.assign(req, reqDeSesion({ rol, merchantId: de })); next(); });
  app.use('/admin/jobs', trabajos);
  const srv = await new Promise((ok) => { const s = app.listen(0, '127.0.0.1', () => ok(s)); });
  try {
    return await new Promise((ok, ko) => {
      const pet = http.request({ host: '127.0.0.1', port: srv.address().port, path: `/admin/jobs/${id}`, method: metodo, agent: false, headers: { 'content-type': 'application/json' } }, (res) => {
        const trozos = [];
        res.on('data', (c) => trozos.push(c));
        res.on('end', () => ok({ status: res.statusCode, cuerpo: JSON.parse(Buffer.concat(trozos).toString('utf8')) }));
      });
      pet.on('error', ko);
      pet.end(cuerpo && JSON.stringify(cuerpo));
    });
  } finally { await new Promise((ok) => srv.close(ok)); }
}
const LA_LISTA = listaDe('alarma_trimestral', 2, () => null);
const TOTAL = LA_LISTA.casillas.length;
/** Un parte con los puntos `de` a `hasta` contestados. */
const parte = (id, de, hasta, mas = {}) => ({ id, merchantId: A, jobId: 5, firmadoTecnicoAt: null, checklist: listaDe('alarma_trimestral', 2, (_c, i) => (i >= de && i < hasta ? bien() : null)), ...mas });
const trabajo = (id, mas = {}) => ({ id, merchantId: A, customerId: 1, equipmentId: INST, maintenancePlanId: PLAN, maintenanceDueOn: null, maintenanceCompletedOn: null, archivedAt: null, status: 'en_curso', scheduledAt: null, assignedUserId: null, assignees: [], operarioId: null, ...mas });
const terminar = (mas = {}, quien) => pedir('PATCH', 5, { status: 'terminado', ...mas }, quien);
const falta = async (quien) => { const r = await terminar({}, quien); return r.status === 200 ? null : [r.status, r.cuerpo.error, r.cuerpo.faltan, r.cuerpo.total]; };

test.beforeEach(() => {
  const inst = (id, merchantId, name, location, customerSiteId = null) => ({ id, merchantId, customerId: 1, customerSiteId, parentId: null, name, location, externalRef: null, installedOn: null, warrantyUntil: null, customer: { name: 'Bar Sol' } });
  T = {
    job: [trabajo(5)], parteTrabajo: [], teamMember: [],
    maintenancePlan: [{ id: PLAN, merchantId: A, checklistId: 21, equipmentId: INST }],
    maintenanceChecklist: [{ id: 21, merchantId: A, name: 'Lista', version: 1, norma: null, fechaNorma: null, items: LA_LISTA.lista.items }],
    equipment: [inst(INST, A, 'Alarma de la tienda', 'Trastienda', 11), { ...inst(101, A, 'Detector 1', 'Entrada'), parentId: INST }, { ...inst(102, A, 'Detector 2', 'Pasillo'), parentId: INST }, inst(32, A, 'Alarma del almacén', null)],
    customerSite: [{ id: 11, merchantId: A, name: null, address: 'Calle Mayor 1', city: 'Madrid' }],
  };
});

// ═══ A · TERMINAR A MEDIAS ═════════════════════════════════════════════════════════════════════

test('2198af A1 · terminar una revisión a medias dice cuántos puntos faltan y no toca nada; sabiéndolo, se termina', async () => {
  T.parteTrabajo.push(parte(71, 0, 4, { firmadoTecnicoAt: new Date() }));
  assert.deepEqual(await falta(), [409, 'revision_incompleta', TOTAL - 4, TOTAL]);
  assert.equal(T.job[0].status, 'en_curso', '🔴 ha avisado y además lo ha terminado');
  for (const v of ['true', 1, false]) assert.equal((await terminar({ aunqueFalten: v })).status, 409, `${v} no es un sí`);
  assert.equal((await terminar({ aunqueFalten: true })).status, 200, '🔴 está prohibido, y tenía que ser solo un aviso');
  assert.deepEqual([T.job[0].status, T.job[0].maintenanceCompletedOn, 'aunqueFalten' in T.job[0]], ['terminado', null, false], '🔴 terminar a medias ha completado la revisión');
});

test('2198af A2 · se cuenta lo contestado en todos sus partes, sin parte faltan todos, y con todo contestado falta la firma', async () => {
  assert.deepEqual(await falta(), [409, 'revision_incompleta', TOTAL, TOTAL], 'nadie ha abierto el parte');
  T.parteTrabajo.push(parte(71, 0, 2), parte(72, 2, 5), { ...parte(73, 5, TOTAL), merchantId: B }, { ...parte(74, 5, TOTAL), jobId: 6 });
  assert.deepEqual(await falta(), [409, 'revision_incompleta', TOTAL - 5, TOTAL], '🔴 cuenta un parte de otra empresa u otro trabajo, o no cuenta el segundo');
  T.parteTrabajo.push(parte(75, 5, TOTAL));
  assert.deepEqual(await falta(), [409, 'revision_incompleta', 0, TOTAL], 'contestado entero y sin firmar: la revisión no está hecha');
});

test('2198af A3 · no pregunta si la revisión ya está hecha, si el trabajo no es de una revisión o con los mantenimientos apagados', async () => {
  for (const mas of [{ maintenanceCompletedOn: new Date() }, { maintenancePlanId: null }, { merchantId: APAGADA }]) {
    T.job = [trabajo(5, mas)];
    T.parteTrabajo = [{ ...parte(71, 0, 1), merchantId: T.job[0].merchantId }];
    assert.equal(await falta({ de: T.job[0].merchantId }), null, JSON.stringify(mas));
    assert.equal(T.job[0].status, 'terminado');
  }
});

test('2198af A4 · un trabajo terminado ya no es la visita abierta de su revisión; los demás sí', async () => {
  const abierta = async (status) => { T.job[0].status = status; return (await visitasAbiertas(prisma, A, [PLAN])).get(PLAN)?.jobId ?? null; };
  // Uno cerrado sigue contando, como antes: `scrum2198h` H4 lo exige.
  for (const s of ['pendiente_agendar', 'agendado', 'en_curso', 'cerrado']) assert.equal(await abierta(s), 5, s);
  assert.equal(await abierta('terminado'), null, '🔴 no deja crear otra visita');
});

test('2198af A4b · la vieja cerrada no tapa a la nueva ni vuelve a estorbar cuando la nueva se termina', async () => {
  // Lo que dicen la agenda y la ficha (`visitasAbiertas`), y quién va según el buscador.
  const visto = async () => [
    (await visitasAbiertas(prisma, A, [PLAN])).get(PLAN)?.jobId ?? null,
    (await buscarRevisiones(A, new Date('2026-12-28T10:00:00Z'), { orden: 'vence', pagina: 1 })).revisiones.map((r) => r.technicians.map((t) => t.name).join())[0],
  ];
  Object.assign(T.maintenancePlan[0], { customerId: 1, proposeQuote: false, title: 'Revisión', intervalMonths: 12, maxIntervalMonths: 14, active: true, lastDoneOn: null, nextDueAt: new Date('2027-01-10T11:00:00Z') });
  T.teamMember = [{ id: 51, merchantId: A, name: 'Vieja' }, { id: 52, merchantId: A, name: 'Nueva' }];
  T.job = [trabajo(5, { status: 'cerrado', assignedUserId: 51 }), trabajo(9, { merchantId: B, maintenancePlanId: PLAN })];
  assert.deepEqual(await visto(), [5, 'Vieja'], 'sola, la cerrada cuenta; la de otra empresa no la quita');
  T.job.push(trabajo(6, { status: 'agendado', assignedUserId: 52 }));
  assert.deepEqual(await visto(), [6, 'Nueva'], '🔴 enseña la vieja');
  for (const mas of [{ status: 'terminado' }, { status: 'terminado', archivedAt: new Date() }, { status: 'terminado', maintenanceCompletedOn: new Date() }]) {
    Object.assign(T.job[2], { archivedAt: null, maintenanceCompletedOn: null }, mas);
    assert.deepEqual(await visto(), [null, ''], `🔴 la vieja cerrada vuelve a estorbar: ${JSON.stringify(mas)}`);
  }
  // Se reabrió la vieja y se cerró la nueva: a la que hay que ir es la vieja.
  Object.assign(T.job[0], { status: 'en_curso' }); Object.assign(T.job[2], { status: 'cerrado', maintenanceCompletedOn: null });
  assert.deepEqual(await visto(), [5, 'Vieja']);
});

test('2198af A5 · una visita terminada vuelve a en curso, salvo que ya se haya creado otra', async () => {
  const volver = (mas = {}) => pedir('PATCH', 5, { status: 'en_curso', ...mas });
  T.job[0].status = 'terminado';
  assert.equal((await volver()).status, 200, '🔴 no se puede deshacer un «terminado» sin querer');
  for (const mas of [{}, { assignedUserIds: [] }]) {
    T.job = [trabajo(5, { status: 'terminado' }), trabajo(6, { status: 'agendado' })];
    const r = await volver(mas);
    assert.deepEqual([r.status, r.cuerpo.error, r.cuerpo.message], [409, 'visit_already_open', 'esta revisión ya tiene otra visita creada.'], JSON.stringify(mas));
    assert.equal(T.job[0].status, 'terminado', '🔴 dos visitas abiertas de la misma revisión');
  }
  T.job[1].maintenancePlanId = 99; // la otra es de otra revisión
  assert.equal((await volver()).status, 200);
});

// ═══ B · DE QUÉ INSTALACIÓN ES ═════════════════════════════════════════════════════════════════

test('2198af B · el trabajo dice de qué instalación es, solo con los mantenimientos encendidos', async () => {
  T.job.push(trabajo(6, { equipmentId: 32, maintenancePlanId: null }), trabajo(7, { equipmentId: null }), trabajo(8, { merchantId: APAGADA }), trabajo(9, { equipmentId: 33 }));
  T.equipment.push({ ...T.equipment[0], merchantId: APAGADA }, { ...T.equipment[0], id: 33, merchantId: B });
  const ver = async (id, quien) => { const r = await pedir('GET', id, null, quien); assert.equal(r.status, 200, JSON.stringify(r.cuerpo)); assert.equal(r.cuerpo.id, id, 'CIEGO'); return r.cuerpo.instalacion; };
  assert.deepEqual(await ver(5), { id: INST, nombre: 'Alarma de la tienda', sitio: 'Calle Mayor 1', ubicacion: 'Trastienda' });
  assert.deepEqual(await ver(6), { id: 32, nombre: 'Alarma del almacén', sitio: null, ubicacion: null }, '🔴 con dos alarmas del mismo cliente no se sabe cuál es');
  assert.equal(await ver(7), undefined);
  assert.equal(await ver(8, { de: APAGADA }), undefined, '🔴 sale con los mantenimientos apagados');
  assert.equal(await ver(9), undefined, '🔴 la instalación de otra empresa');
});

// ═══ D · EL PDF ════════════════════════════════════════════════════════════════════════════════

/** Los renglones de cada hoja, de arriba abajo, con su altura (la `y` crece hacia arriba). */
async function hojas(extra) {
  const buf = await generatePartePdf(parteBase(extra));
  const crudo = buf.toString('latin1'), salen = [];
  for (let i = 0; (i = crudo.indexOf('stream\n', i)) !== -1;) {
    const fin = crudo.indexOf('\nendstream', i);
    let c = '';
    try { c = zlib.inflateSync(buf.subarray(i + 7, fin)).toString('latin1'); } catch { /* una imagen */ }
    i = fin + 10;
    if (!/TJ/.test(c)) continue;
    salen.push([...c.matchAll(/1 0 0 -?1 ([\d.]+) ([\d.]+) Tm[\s\S]*?\[([^\]]*)\]\s*TJ/g)].map((m) => ({
      x: Number(m[1]), y: Number(m[2]), t: new TextDecoder('windows-1252').decode(Buffer.from([...m[3].matchAll(/<([0-9a-fA-F]*)>/g)].map((h) => h[1]).join(''), 'hex')).trim(),
    })));
  }
  assert.ok(salen.length > 0, 'CIEGO: no leo el PDF');
  return salen;
}
const TITULOS = ['Piezas cambiadas', 'Mano de obra', 'Materiales', 'Fotos'];

test('2198af D1 · ningún título se queda solo al pie ni pierde su primera fila, y los pies de foto no se salen de la hoja', async () => {
  const alPie = new Set();
  for (let n = 0; n <= 45; n += 1) {
    const lista = listaDe('alarma_anual', n, (c, i) => ({ resultado: 'bien', fotos: i < 13 ? [{ id: 1 + i }] : [] }), { piezas: [{ elementoId: null, descripcion: 'Batería '.repeat(1 + (n % 40)).trim(), cantidad: 1 }] });
    const hs = await hojas({ lista, fotos: Array.from({ length: 13 }, (_, i) => foto(1 + i, i % 3 ? null : 'Así estaba al llegar, antes de tocar nada')), lineas: ['mano_obra', 'materiales'].map((bloque) => ({ bloque, unds: 1, descripcion: 'Cambio de batería '.repeat(1 + ((n * 7) % 30)).trim() })) });
    // El pie de cada foto, entero y en su hoja: pdfkit pasa a la siguiente lo que no cabe.
    const pies = lista.casillas.slice(0, 13).map((c, i) => {
      const e = lista.elementos.find((x) => x.id === c.elementoId);
      const hoja = hs.find((h) => h.some((x) => x.t.startsWith(`Foto ${i + 1} ·`)));
      const suyo = hoja.findIndex((x) => x.t.startsWith(`Foto ${i + 1} ·`));
      const debajo = hoja.slice(suyo + 1).filter((x) => x.x === hoja[suyo].x).map((x) => x.t).join(' ');
      const dice = `Punto: ${[lista.lista.items.find((x) => x.id === c.puntoId).texto, e?.nombre, e?.ubicacion].filter(Boolean).join(' · ')}`;
      return debajo.includes(dice) ? null : `Foto ${i + 1}: «${debajo.slice(0, 80)}» y no «${dice}»`;
    });
    assert.deepEqual(pies.filter(Boolean), [], `🔴 con ${n} detectores el pie de una foto se parte entre dos hojas`);
    let vistos = 0;
    hs.forEach((h, k) => {
      const cuerpo = h.filter((e) => !/^(Página \d|Parte PT)/.test(e.t));
      const suelo = Math.min(...cuerpo.map((e) => e.y));
      assert.ok(suelo > 50, `🔴 con ${n} detectores, hoja ${k + 1}: hay texto en el margen de abajo (${suelo})`);
      for (const titulo of TITULOS) {
        const i = cuerpo.findIndex((e) => e.t === titulo);
        if (i === -1) continue;
        vistos += 1;
        // Debajo de él, en su misma hoja, tiene que haber algo suyo: ni nada, ni solo la cabecera de la tabla.
        const debajo = cuerpo.slice(i + 1).filter((e) => !['Cant.', 'Unds.', 'Descripción'].includes(e.t));
        assert.ok(debajo.length, `🔴 con ${n} detectores, «${titulo}» se queda solo al pie de la hoja ${k + 1}`);
        if (k + 1 < hs.length && i > cuerpo.length - 8) alPie.add(titulo);
      }
    });
    assert.equal(vistos, TITULOS.length, `CIEGO: con ${n} detectores no veo los cuatro títulos`);
  }
  assert.ok(alPie.size > 0, 'CIEGO: en el barrido ningún título cae cerca del pie');
});

test('2198af D2 · cada foto dice de qué punto y de qué detector es; la que no es de ninguno, no', async () => {
  const lista = listaDe('alarma_trimestral', 2, (c) => ({ resultado: 'bien', fotos: c.puntoId === 'bateria' ? [{ id: 7 }, { id: 9 }] : c.elementoId === 102 ? [{ id: 8 }, { id: 9 }] : [] }));
  const columna = async (mas) => {
    const todo = (await hojas({ fotos: [foto(7), foto(8), foto(9), foto(10)], ...mas })).flat();
    const desde = todo.slice(todo.findIndex((e) => e.t === 'Fotos') + 1, todo.findIndex((e) => e.t === 'Firmas'));
    const xs = [...new Set(desde.map((e) => e.x))].sort((a, b) => a - b);
    return xs.map((x) => desde.filter((e) => e.x === x).map((e) => e.t).join(' '));
  };
  const [una, dos, tres, cuatro] = await columna({ lista });
  assert.equal(una, 'Foto 1 · 14/01/2027 Punto: La batería funciona');
  assert.match(dos, /^Foto 2 · 14\/01\/2027 Punto: .+ · Detector 2 · Pasillo$/);
  assert.match(tres, /Punto: La batería funciona Punto: .+ Detector 2 · Pasillo$/, '🔴 una foto de dos puntos solo dice uno');
  assert.equal(cuatro, 'Foto 4 · 14/01/2027');
  assert.doesNotMatch((await columna({ lista: null })).join(' '), /Punto/, 'sin lista, el pie de siempre');
});
