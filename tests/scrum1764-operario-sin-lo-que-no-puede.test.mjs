// tests/scrum1764-operario-sin-lo-que-no-puede.test.mjs — SCRUM-1764 (S4, 23-dic-2026)
//
// EL OPERARIO NO VE EN «TRABAJOS» LO QUE SU ROL NO PUEDE HACER.
//   ① «Cerrar trabajo» sale en la lista y en la ficha de un trabajo terminado, y el servidor se lo
//      rechaza (403, `adminOnlyJobField`). Se le quita; el jefe la conserva.
//   ② El filtro «Técnico» sólo le ofrece a sus compañeros de cada trabajo suyo: no se pinta para él.
//   ③ Lo que el servidor SÍ le deja («Agendar», «Nuevo albarán», «Emitir albarán») no se toca.
import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { cargarDashboard, pintarVista, todos, verTodosLosTrabajos } from './_banco-vistas.mjs';
import { adminOnlyJobField } from '../dist/core/http/roleCapabilities.js';

export const MUTACIONES_QUE_ME_TUMBAN = [
  {
    fichero: 'public/dashboard/js/jobsCierreTrabajo.js',
    de: "job.status === 'terminado' && !esOperario();",
    a: "job.status === 'terminado';",
    cae: 'SCRUM-1764 ① · «Cerrar trabajo»: el jefe la tiene en la lista y en la ficha; el operario, en ninguna',
  },
  {
    fichero: 'public/dashboard/js/jobsView.js',
    de: "if (window.appUserRole === 'tecnico') return [];",
    a: '',
    cae: 'SCRUM-1764 ② · el filtro «Técnico» se pinta para el jefe y no para el operario',
  },
];

const RAIZ = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const EQUIPO = [{ id: 1, name: 'Ana Ruiz' }, { id: 2, name: 'Luis Sanz' }];

const trabajo = (extra) => ({
  id: 79, status: 'terminado', createdAt: '2026-12-10T10:00:00.000Z', titulo: 'Cambio de grifo', title: 'Cambio de grifo',
  scheduledAt: null, customer: { id: 5, name: 'Marta Gil', phone: '+34000111222' },
  asignados: EQUIPO, assignedUserId: 1, operario: null, tecnicos: [], albaranes: [], invoices: [], gastos: [], notes: '',
  quote: null, direccion: null, totalAceptado: null, totalCobrado: 0, remaining: null, total: null,
  ...extra,
});

const rotulo = (n) => todos(n).map((x) => x._texto || '').join(' ').replace(/\s+/g, ' ').trim() || String(n.textContent || '').trim();
const con = (lista, texto) => lista.filter((x) => rotulo(x).includes(texto));

async function pintar(vista, rol, job) {
  const banco = cargarDashboard(RAIZ);
  banco.ctx.apiRequest = async (u) => {
    const url = String(u);
    if (/\/admin\/jobs$/.test(url)) return [job];
    if (/\/admin\/team/.test(url)) return EQUIPO;
    if (/\/admin\/merchant/.test(url)) return { name: 'Negocio QA' };
    if (/\/admin\/partes/.test(url)) return { partes: [] };
    if (/gastos|companeros/.test(url)) return [];
    return job;
  };
  banco.ctx.appUserRole = rol;
  banco.ctx.appTeamMemberId = 1;
  // Las opciones del «⋯» no están en el DOM hasta que se abre: se recogen al construirlo.
  const menu = [];
  const vacios = [];
  const original = banco.ctx.overflowMenu;
  banco.ctx.overflowMenu = (els, o) => { menu.push(...els); if (!els.length) vacios.push(vista); return original(els, o); };
  const r = await pintarVista(banco, vista);
  assert.equal(r.error, null, `🔴 SUELO: ${vista} no monta para ${rol}: ${r.error && r.error.message}`);
  await new Promise((res) => setTimeout(res, 0));
  if (vista === 'renderJobsView') {
    verTodosLosTrabajos(r.contenedor);
    assert.ok(con(todos(r.contenedor), 'Marta Gil').length, `🔴 CIEGO: la fila del trabajo no se ha pintado para ${rol}`);
  } else {
    assert.ok(con(todos(r.contenedor), 'Cambio de grifo').length, `🔴 CIEGO: la ficha no se ha pintado para ${rol}`);
  }
  assert.deepEqual(vacios, [], `🔴 un «⋯» sin nada dentro para ${rol}`);
  return { n: todos(r.contenedor), menu };
}

test('SCRUM-1764 ① · «Cerrar trabajo»: el jefe la tiene en la lista y en la ficha; el operario, en ninguna', async () => {
  assert.equal(adminOnlyJobField({ status: 'cerrado' }), "status:'cerrado'", 'SUELO: el servidor ya no reserva el cierre al jefe; esta prueba sobra');
  for (const vista of ['renderJobsView', 'renderJobDetailView']) {
    const jefe = await pintar(vista, 'admin', trabajo());
    assert.ok(con(jefe.menu, 'Cerrar trabajo').length > 0, `🔴 ${vista}: el JEFE se ha quedado sin «Cerrar trabajo»`);
    const operario = await pintar(vista, 'tecnico', trabajo());
    assert.equal(con(operario.menu, 'Cerrar trabajo').length, 0, `🔴 ${vista}: ofrece al operario un cierre que el servidor le rechaza`);
  }
});

test('SCRUM-1764 ② · el filtro «Técnico» se pinta para el jefe y no para el operario', async () => {
  const filtro = (n) => n.filter((x) => String(x.className || '').split(' ').includes('jobs-filtro-tecnico'));
  const jefe = await pintar('renderJobsView', 'admin', trabajo());
  assert.equal(filtro(jefe.n).length, 1, '🔴 el JEFE se ha quedado sin su filtro');
  const operario = await pintar('renderJobsView', 'tecnico', trabajo());
  assert.equal(filtro(operario.n).length, 0, '🔴 el operario ve un filtro por técnico');
});

test('SCRUM-1764 ③ · lo que el servidor sí deja al operario sigue ahí: «Agendar»', async () => {
  assert.equal(adminOnlyJobField({ status: 'agendado', scheduledAt: '2026-12-28T09:00:00Z' }), null, 'SUELO: agendar ya no es del operario');
  const { n, menu } = await pintar('renderJobsView', 'tecnico', trabajo({ status: 'pendiente_agendar' }));
  assert.ok(con([...n.filter((x) => x.tagName === 'BUTTON'), ...menu], 'Agendar').length > 0, '🔴 se le ha quitado «Agendar», que sí puede hacer');
});
