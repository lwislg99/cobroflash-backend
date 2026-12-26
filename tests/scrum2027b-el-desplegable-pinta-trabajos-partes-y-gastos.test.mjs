// tests/scrum2027b-el-desplegable-pinta-trabajos-partes-y-gastos.test.mjs — SCRUM-2027
//
// El servidor ya manda trabajos, partes y gastos; si el desplegable no los pinta, el profesional sigue
// leyendo «Sin resultados». Se mide en el DOM del banco con el fichero real: qué grupos salen, con qué
// rótulo (los firmados en SCRUM-2027 c.24004) y A DÓNDE lleva cada fila.
//
// 🔴 La ficha de un gasto es solo del jefe (`GET /admin/expenses/:id`): al operario la fila le abre el
// TRABAJO del que cuelga, no una pantalla que le contesta 403.
//
// QUÉ NO MIDE: el ancho ni el color (QA en yaqu.app).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import { cargarDashboard, todos } from './_banco-vistas.mjs';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const BUSCADOR = 'public/dashboard/js/globalSearch.js';

export const MUTACIONES_QUE_ME_TUMBAN = [
  {
    fichero: 'public/dashboard/js/globalSearch.js',
    de: "action: window.appUserRole === 'tecnico' ? { type: 'job', id: g.jobId } : { type: 'expense', id: g.id },",
    a: "action: { type: 'expense', id: g.id },",
    cae: 'SCRUM-2027 · al operario, el gasto le abre su trabajo; al jefe, la ficha del gasto',
  },
  {
    fichero: 'public/dashboard/js/globalSearch.js',
    de: ' + jobs.length + partes.length + expenses.length;',
    a: ';',
    cae: 'SCRUM-2027 · con solo trabajos, partes y gastos NO dice «Sin resultados»: pinta los tres grupos',
  },
];

const DATOS = {
  customers: [], quotes: [], invoices: [],
  jobs: [
    { id: 41, titulo: 'Reforma del aseo', status: 'en_curso', customer: { name: 'Ana Ruiz' } },
    { id: 42, titulo: 'Ana Ruiz', status: 'terminado', customer: { name: 'Ana Ruiz' } }, // sin nombre propio
  ],
  partes: [{ id: 51, numero: 'PT-2026-020', obra: 'Calle Falsa', customer: { name: 'Ana Ruiz' } }],
  expenses: [{ id: 61, concept: 'Plato de ducha', amount: '120.00', currency: 'EUR', date: '2026-12-11T08:00:00.000Z', jobId: 41 }],
};
const respuesta = (cuerpo) => ({ ok: true, status: 200, headers: { get: () => 'application/json' },
  json: async () => cuerpo, text: async () => JSON.stringify(cuerpo), blob: async () => ({}) });
const esFila = (n) => String(n.className || '').split(/\s+/).includes('gs-item');
const texto = (n) => todos(n).map((h) => h.textContent || '').join(' ').replace(/\s+/g, ' ').trim();

async function buscar(rol) {
  const fetch = async (url) => respuesta(/\/admin\/search\?/.test(String(url)) ? DATOS : []);
  const banco = cargarDashboard(RAIZ, { red: { fetch } });
  banco.ctx.appLocale = { quotePlural: 'Presupuestos', currency: 'EUR' };
  banco.ctx.appUserRole = rol;
  const visitas = [];
  banco.ctx.renderAppView = (vista, params) => { visitas.push([vista, { ...params }]); };
  const doc = banco.ctx.document;
  const entrada = banco.mk('input'); entrada.id = 'global-search-input';
  const lista = banco.mk('div'); lista.id = 'global-search-dropdown';
  doc.body.appendChild(entrada); doc.body.appendChild(lista);
  const alArrancar = [];
  doc.addEventListener = (tipo, fn) => { if (tipo === 'DOMContentLoaded') alArrancar.push(fn); };
  vm.runInContext(fs.readFileSync(path.join(RAIZ, BUSCADOR), 'utf8'), banco.ctx, { filename: 'js/globalSearch.js' });
  assert.equal(alArrancar.length, 1, 'CIEGO: `globalSearch.js` ya no se engancha en `DOMContentLoaded`');
  alArrancar[0]();
  const teclear = async () => {
    entrada.value = 'zz'; // no casa con ninguna fila: el resaltado no parte el texto
    entrada.disparar('input');
    await new Promise((r) => setTimeout(r, 300)); // la búsqueda espera 220 ms
    for (let i = 0; i < 40; i++) await new Promise((r) => setImmediate(r));
  };
  await teclear();
  return { lista, visitas, teclear };
}

test('SCRUM-2027 · con solo trabajos, partes y gastos NO dice «Sin resultados»: pinta los tres grupos', async () => {
  const { lista } = await buscar('admin');
  const todo = String(lista.innerHTML); // el banco no suma el texto de los hijos en `textContent`
  assert.ok(!todo.includes('Sin resultados'), '🔴 hay cuatro resultados y el buscador dice que no hay ninguno');
  for (const rotulo of ['Trabajos', 'Partes', 'Gastos']) assert.ok(todo.includes(`>${rotulo}</div>`), `🔴 falta el grupo «${rotulo}»`);
  const filas = todos(lista).filter(esFila).map(texto);
  assert.equal(filas.length, 4, 'población: dos trabajos, un parte y un gasto');
  assert.match(filas[0], /^Reforma del aseo Ana Ruiz En curso$/);
  assert.match(filas[1], /^Ana Ruiz Terminado$/, '🔴 un trabajo sin nombre propio repite el cliente');
  assert.match(filas[2], /^PT-2026-020 Ana Ruiz · Calle Falsa$/);
  assert.match(filas[3], /^Plato de ducha 120,00\s?€$/);
});

test('SCRUM-2027 · al operario, el gasto le abre su trabajo; al jefe, la ficha del gasto', async () => {
  const esperado = {
    admin: [['jobs-detail', { jobId: 41 }], ['parte-detail', { parteId: 51 }], ['expenses-detail', { expenseId: 61 }]],
    tecnico: [['jobs-detail', { jobId: 41 }], ['parte-detail', { parteId: 51 }], ['jobs-detail', { jobId: 41 }]],
  };
  for (const [rol, visitas] of Object.entries(esperado)) {
    const b = await buscar(rol);
    for (const i of [0, 2, 3]) {
      await b.teclear(); // abrir una fila cierra el desplegable
      todos(b.lista).filter(esFila)[i].disparar('click');
    }
    assert.deepEqual(b.visitas, visitas, `🔴 las filas no llevan al ${rol} a su sitio`);
  }
});
