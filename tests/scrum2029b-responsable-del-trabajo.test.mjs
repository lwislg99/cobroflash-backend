// SCRUM-2029 a) · LA COLUMNA «RESPONSABLE» DEL TRABAJO DICE LOS ASIGNADOS.
//
// S6 vio tres respuestas para el mismo trabajo: la columna decía quién lo CREÓ y, a dos dedos, «Quién lo
// ejecuta» decía «Sin asignar». Decisión firmada (SCRUM-2029 c.24152): mandan los asignados; sin nadie,
// «Sin asignar». Quién lo creó deja de verse ahí; el dato (`operario`) sigue llegando.
//
// Se mide el DOM que pinta `renderJobDetailView` con el dashboard entero (banco de vistas).
import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { cargarDashboard, pintarVista, todos } from './_banco-vistas.mjs';

const RAIZ = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');

/** Las mutaciones que tumban este test (contrato de `scripts/meta-guard-mutaciones.mjs`). */
export const MUTACIONES_QUE_ME_TUMBAN = [
  {
    fichero: 'public/dashboard/js/jobDetailView.js',
    de: 'const responsableName = resumenDeQuien({ nombres: nombresDeAsignados(job.asignados) });',
    a: "const responsableName = job.operario?.name || 'Negocio QA';",
    cae: 'sin nadie asignado dice «Sin asignar», no quién lo creó',
  },
  {
    fichero: 'public/dashboard/js/jobDetailView.js',
    de: 'const antes = sel.casillas.map((c) => (c === casilla ? !c.checked : c.checked));',
    a: 'const antes = sel.casillas.map((c) => c.checked);',
    cae: 'si no se guarda, la casilla vuelve a lo que había',
  },
];

const texto = (n) => String(n.textContent || '').trim();
const tieneClase = (n, c) => String(n.className || '').split(/\s+/).includes(c);

async function ficha(extra, rol = 'admin') {
  const job = {
    id: 112, status: 'pendiente', createdAt: '2026-12-11T08:00:00.000Z', titulo: 'Cambio de grifo',
    customer: { id: 5, name: 'Ana' }, asignados: [], operario: { id: 9, name: 'Quien Lo Creó' },
    albaranes: [], gastos: [], notes: '', quote: null, direccion: null, totalAceptado: 0, totalCobrado: 0, ...extra,
  };
  const banco = cargarDashboard(RAIZ);
  const parches = [];
  banco.ctx.apiRequest = async (u, opts) => {
    const url = String(u);
    if (opts && opts.method === 'PATCH') { parches.push(JSON.parse(opts.body)); throw new Error('500'); }
    if (/\/admin\/team/.test(url)) return [{ id: null, name: 'Dueño' }, { id: 1, name: 'Israel', status: 'active' }];
    if (/\/admin\/merchant/.test(url)) return { name: 'Negocio QA' };
    if (/\/admin\/partes/.test(url)) return { partes: [] };
    if (/gastos/.test(url)) return [];
    return job;
  };
  banco.ctx.appUserRole = rol;
  const r = await pintarVista(banco, 'renderJobDetailView');
  assert.equal(r.error, null, `SUELO: la ficha no monta (${r.error && r.error.message})`);
  await new Promise((ok) => setTimeout(ok, 5));
  const bloque = todos(r.contenedor).filter((n) => tieneClase(n, 'detail-rail-bloque')).find((b) => b.dataset && b.dataset.bloque === 'responsable');
  assert.ok(bloque, 'SUELO: no está el bloque «Responsable» en la columna');
  // El banco no suma el texto de los hijos: se lee cada nodo de la línea.
  const lineas = todos(bloque).filter((n) => tieneClase(n, 'detail-rail-linea'))
    .map((l) => [...new Set(todos(l).map(texto).filter(Boolean))].join(' | '));
  return { lineas, parches, contenedor: r.contenedor };
}

test('SCRUM-2029 a) · 🔴 sin nadie asignado dice «Sin asignar», no quién lo creó', async () => {
  assert.deepEqual((await ficha()).lineas, ['Sin asignar']);
  assert.deepEqual((await ficha({ operario: null })).lineas, ['Sin asignar'], '🔴 dice el nombre del negocio');
});

test('SCRUM-2029 a) · 🔴 con asignados dice sus nombres, también al técnico', async () => {
  const asignados = [{ id: 1, name: 'Israel' }, { id: 2, name: 'Miguel' }];
  assert.deepEqual((await ficha({ asignados })).lineas, ['Israel y Miguel']);
  assert.deepEqual((await ficha({ asignados }, 'tecnico')).lineas, ['Israel y Miguel']);
});

test('SCRUM-2029 a) · 🔴 si no se guarda, la casilla vuelve a lo que había', async () => {
  const { contenedor, parches } = await ficha();
  const casilla = todos(contenedor).find((n) => tieneClase(n, 'job-asignados-casilla'));
  assert.ok(casilla, 'SUELO: no está el selector de «Quién lo ejecuta»');
  casilla.checked = true;
  casilla.disparar('change');
  await new Promise((ok) => setTimeout(ok, 5));
  assert.deepEqual(parches, [{ assignedUserIds: [1] }], 'SUELO: no se ha intentado guardar');
  assert.equal(casilla.checked, false, '🔴 se queda marcada: dice que se guardó, y no se guardó');
});