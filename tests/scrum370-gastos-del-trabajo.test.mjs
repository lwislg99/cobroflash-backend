// SCRUM-370 · QUIEN PUEDE CREAR UN GASTO TIENE QUE PODER VOLVER A VERLO.
//
// ─────────────────────────────────────────────────────────────────────────────────────────
// LA PREMISA DEL TICKET ESTABA A MEDIAS, Y LA MITAD FALSA IMPORTA
//
// El ticket decía «guarda un gasto que luego no se ve en ninguna parte». Medido: **el gasto SÍ se
// guarda** (`Expense.quoteId`) y **sí se ve** en la vista de Gastos. No se pierde nada.
//
// El defecto real es más pequeño y más feo: «+ Añadir gasto» se construyó **para el técnico**
// (SCRUM-135, el alta rápida desde la furgoneta), y al técnico
//   · se le oculta el nav de Gastos (`app.js`), y
//   · `GET /admin/expenses` es `requireRole('admin')`.
// O sea que **su propia API se lo negaba**: tras el toast, el gasto que acababa de meter
// desaparecía para él para siempre.
//
// ─────────────────────────────────────────────────────────────────────────────────────────
// EL LÍMITE CON EL TICKET VECINO, DECLARADO
//
// Esto NO es rentabilidad por obra. **Sin totales, sin márgenes y sin comparar con el
// presupuesto**: eso vive en `GET /admin/expenses/margin/:quoteId`, sigue siendo admin-only y no
// se toca. Aquí solo se devuelve lo que el usuario metió.

import test from 'node:test';
import { ejecutableDe } from './_guard-texto.mjs';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { TECNICO_ALLOWED } from '../dist/core/http/adminRouteDeclarations.js';

const RAIZ = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const RUTAS = fs.readFileSync(path.join(RAIZ, 'src/modules/jobs/app/routes/jobs.routes.ts'), 'utf8');
const bloque = (() => {
  const i = RUTAS.indexOf("router.get('/:id/gastos'");
  assert.ok(i > 0, '🔴 no encuentro la ruta de gastos del Trabajo');
  return RUTAS.slice(i, i + 1400);
})();

test('SCRUM-370 · SUELO: la ruta existe y está declarada como del TÉCNICO', () => {
  // Si no estuviera declarada, la red fail-closed de SCRUM-55 la rechazaría — y si estuviera
  // declarada pero no existiera, este suelo lo diría en vez de pasar en verde.
  const decl = TECNICO_ALLOWED.find((r) => r.path === '/admin/jobs/:id/gastos' && r.method === 'GET');
  assert.ok(decl, '🔴 la ruta no está en TECNICO_ALLOWED: el técnico no podría verla');
  assert.match(decl.why, /SCRUM-370/, 'la declaración tiene que decir por qué se abre');
});

test('SCRUM-370 · 🔴 CONTROL NEGATIVO: el Trabajo AJENO da 404, no la lista', () => {
  // Es la razón de colgar esto del Trabajo en vez de abrir `GET /admin/expenses?quoteId=`: por el
  // listado global, un técnico podría enumerar cotizaciones y ver gastos de obras que no son
  // suyas. Aquí hereda el candado de SCRUM-147.
  assert.match(bloque, /seesOnlyOwnJobs\(req\.userRole\)\s*&&\s*job\.operarioId !== req\.teamMemberId/,
    '🔴 la ruta no aplica la regla de «solo SUS Trabajos»');
  assert.match(bloque, /findFirst\(\{ where: \{ id, merchantId: req\.merchantId \} \}\)/,
    '🔴 la ruta no filtra por merchant: es la tenencia (regla 2)');
  // El orden importa: la comprobación va ANTES de leer nada.
  assert.ok(bloque.indexOf('seesOnlyOwnJobs') < bloque.indexOf('listExpenses'),
    '🔴 se leen los gastos ANTES de comprobar de quién es el Trabajo');
});

test('SCRUM-370 · un Trabajo sin cotización responde LISTA, no error (SCRUM-1898: ya no `[]` por fuerza)', () => {
  // «No tiene gastos» es una respuesta, no un fallo — devolver 404 haría que la pantalla enseñara
  // un error donde no hay ninguno.
  // SCRUM-1898 (decisión del fundador c.23115) · hasta aquí este caso fijaba
  // `if (job.quoteId == null) return res.json({ gastos: [] })`: el gasto se ataba SOLO por el
  // presupuesto, y una avería sin presupuesto no podía tener gastos. Ahora el gasto es del TRABAJO:
  // la lista se pide SIEMPRE, por `jobId` y por sus presupuestos. Lo que se mantiene es lo de
  // arriba: nunca un 404 por estar vacía. El comportamiento lo mide
  // `tests/scrum1898-gastos-del-trabajo-servidor.test.mjs` (②) con la ruta de verdad.
  assert.ok(!/job\.quoteId == null\) return res\.json\(\{ gastos: \[\] \}\)/.test(bloque),
    '🔴 la avería sin presupuesto vuelve a dar `[]` por fuerza: el gasto con `jobId` no se vería');
  assert.match(bloque, /listExpenses\(req\.merchantId!, \{ delTrabajo: \{ jobId: job\.id, quoteIds \} \}\)/,
    '🔴 la lista del Trabajo no une los dos caminos (jobId + presupuestos)');
  assert.match(bloque, /return res\.json\(\{ gastos \}\)/, '🔴 la ruta no responde la lista');
});

test('SCRUM-370 · 🔴 EL LÍMITE: aquí no hay márgenes, ni totales, ni presupuesto', () => {
  // El ticket vecino (rentabilidad por obra) sigue siendo otro, y su endpoint sigue admin-only.
  for (const prohibido of ['margin', 'margen', 'total', 'rentabilidad', 'presupuestado']) {
    assert.ok(!bloque.toLowerCase().includes(prohibido),
      `🔴 la ruta de gastos del Trabajo menciona «${prohibido}»: eso invade el ticket de rentabilidad por obra`);
  }
  // Respaldo de la negación (SCRUM-237): el endpoint de margen EXISTE y sigue siendo admin-only.
  const expensesRoutes = fs.readFileSync(path.join(RAIZ, 'src/modules/expenses/app/routes/expenses.routes.ts'), 'utf8');
  assert.match(expensesRoutes, /router\.get\('\/margin\/:quoteId', requireRole\('admin'\)/,
    'suelo: el endpoint de margen tiene que seguir existiendo y siendo admin-only');
});

test('SCRUM-370 · el listado GLOBAL de gastos NO se ha abierto al técnico', () => {
  // La otra mitad del límite: se abrió una puerta pequeña, no la grande.
  const expensesRoutes = fs.readFileSync(path.join(RAIZ, 'src/modules/expenses/app/routes/expenses.routes.ts'), 'utf8');
  assert.match(expensesRoutes, /router\.get\('\/', requireRole\('admin'\)/,
    '🔴 `GET /admin/expenses` ha dejado de ser admin-only: eso deja enumerar cotizaciones ajenas');
});

// ── LA PANTALLA (SCRUM-370, segunda mitad) ──────────────────────────────────

test('SCRUM-370 · 🔴 la ficha del Trabajo PINTA los gastos: si no, su autor no los ve', () => {
  // Éste es EL defecto, no la estética: quien mete el gasto tiene que poder comprobarlo. Si la
  // lista desaparece, el técnico vuelve a quedarse con un toast y nada más.
  const job = fs.readFileSync(path.join(RAIZ, 'public/dashboard/js/jobDetailView.js'), 'utf8');
  assert.match(job, /apiRequest\(`\/admin\/jobs\/\$\{job\.id\}\/gastos`\)/,
    '🔴 la ficha del Trabajo NO pide los gastos: el gasto que mete el técnico sigue sin ser '
    + 'visible para quien lo creó, que es el defecto entero de SCRUM-370');
  assert.match(job, /Gastos de este trabajo/, '🔴 falta el rótulo aprobado de la sección');
  assert.match(job, /Todavía no hay gastos en este trabajo\./, '🔴 falta el estado vacío aprobado');
});

test('SCRUM-370 · el fallo de carga NO se confunde con «no hay gastos»', () => {
  // Una lista vacía por un 500 y un «no hay» se leen igual en pantalla, y uno de los dos manda al
  // profesional a meter otra vez algo que ya está guardado.
  const job = fs.readFileSync(path.join(RAIZ, 'public/dashboard/js/jobDetailView.js'), 'utf8');
  const i = job.indexOf('Gastos de este trabajo');
  const bloqueUI = job.slice(i, i + 2600);
  assert.match(bloqueUI, /\.catch\(/, '🔴 el fallo de carga se está tragando');
  assert.ok(
    bloqueUI.indexOf('Todavía no hay gastos') !== bloqueUI.indexOf('No se pudieron cargar'),
    '🔴 el vacío y el error dicen lo mismo: son estados distintos y el usuario tiene que poder distinguirlos',
  );
});

test('SCRUM-370 · la pantalla NO enseña totales ni califica el importe', () => {
  // El límite del ticket vecino, ahora también en la UI. Y `Expense` no dice si su importe es base
  // o con IVA (SCRUM-403): llamarlo de una de las dos formas sería afirmar lo que no consta.
  const job = fs.readFileSync(path.join(RAIZ, 'public/dashboard/js/jobDetailView.js'), 'utf8');
  // SUELO (SCRUM-719): el recorte se ancla en su propio rótulo. `indexOf` devuelve -1 cuando no
  // encuentra, y `slice(-1, …)` NO falla: se lleva el último carácter del fichero y las cinco
  // prohibiciones de abajo pasan sobre él. El ancla caza las dos cosas —recorte perdido y
  // fichero cambiado— con una sola comprobación.
  const i = job.indexOf('Gastos de este trabajo');
  const bloqueUI = ejecutableDe(job.slice(i, i + 2600),
    { ancla: 'Gastos de este trabajo', donde: 'jobDetailView.js § gastos' });
  for (const prohibido of ['Total', 'total', 'margen', 'Base imponible', 'con IVA']) {
    assert.ok(!bloqueUI.includes(prohibido),
      `🔴 la sección de gastos menciona «${prohibido}»: o invade rentabilidad por obra, o afirma algo que Expense no dice`);
  }
});
