// SCRUM-1762s · Informes: las cifras son las del año y el trimestre elegidos, llegue cuando llegue lo de antes.
//
// Se monta la pantalla de verdad y el servidor contesta cuando y como dice la prueba.
import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { cargarDashboard, todos } from './_banco-vistas.mjs';

const RAIZ = path.resolve(import.meta.dirname, '..');

export const MUTACIONES_QUE_ME_TUMBAN = [
  { fichero: 'public/dashboard/js/reportsView.js', de: '    if (caducada()) return;\n\n    const { months', a: '\n    const { months', cae: 'SCRUM-1762s ①' },
  { fichero: 'public/dashboard/js/reportsView.js', de: '    if (caducada()) return;\n\n    // SCRUM-739 · AL SITIO ÚNICO', a: '\n    // SCRUM-739 · AL SITIO ÚNICO', cae: 'SCRUM-1762s ①' },
  { fichero: 'public/dashboard/js/reportsView.js', de: "    if (caducada()) return;\n\n    const fmt = (n) => fmtMoneyEs(n, pl", a: "\n    const fmt = (n) => fmtMoneyEs(n, pl", cae: 'SCRUM-1762s ①' },
  { fichero: 'public/dashboard/js/reportsView.js', de: '  if (turno !== turnoDeX2) return;\n', a: '', cae: 'SCRUM-1762s ①' },
  { fichero: 'public/dashboard/js/reportsView.js', de: '      if (caducada()) return;\n      chartCard', a: '      chartCard', cae: 'SCRUM-1762s ②' },
  { fichero: 'public/dashboard/js/reportsView.js', de: '      if (caducada()) return;\n      vatCard', a: '      vatCard', cae: 'SCRUM-1762s ②' },
  { fichero: 'public/dashboard/js/reportsView.js', de: '      if (caducada()) return;\n      resumenCard', a: '      resumenCard', cae: 'SCRUM-1762s ②' },
  { fichero: 'public/dashboard/js/reportsView.js', de: ' || card.isConnected === false;\n  };', a: ';\n  };', cae: 'SCRUM-1762s ③' },
  { fichero: 'public/dashboard/js/reportsView.js', de: '      ponTrimestresIva();\n      return;', a: '      return;', cae: 'SCRUM-1762s ④' },
  { fichero: 'public/dashboard/js/reportsView.js', de: '      ponTrimestresResumen();\n      return;', a: '      return;', cae: 'SCRUM-1762s ④' },
  { fichero: 'public/dashboard/js/reportsView.js', de: ' loadX2(x2Card, yearSelect.value); reintentarAnalytics(); });', a: ' loadX2(x2Card, yearSelect.value); });', cae: 'SCRUM-1762s ⑤' },
  { fichero: 'public/dashboard/js/reportsView.js', de: 'elegir(q); reintentarAnalytics(); });', a: 'elegir(q); });', cae: 'SCRUM-1762s ⑤' },
  { fichero: 'public/dashboard/js/reportsView.js', de: '(bien) => bien || loadAnalytics', a: '() => loadAnalytics', cae: 'SCRUM-1762s ⑤' },
  { fichero: 'public/dashboard/js/reportsView.js', de: "funnelCard.innerHTML = '<p class=\"inf-error\">Error al cargar los datos.</p>';", a: "funnelCard.innerHTML = '';", cae: 'SCRUM-1762s ⑤' },
  { fichero: 'public/dashboard/js/reportsView.js', de: "  if (!d) { card.style.display = 'none'; return; }", a: '  if (!d) return;', cae: 'SCRUM-1762s ⑥' },
  { fichero: 'public/dashboard/js/reportsView.js', de: '    btnQuot.href = `/admin/exports/quotes.csv?from=${year}-01-01&to=${year}-12-31`;\n', a: '', cae: 'SCRUM-1762s ⑥' },
];

const espera = (ms = 20) => new Promise((r) => setTimeout(r, ms));
const texto = (n) => todos(n).map((x) => `${x._html || ''} ${x.textContent || ''}`).join(' ');
const AHORA = String(new Date().getFullYear());
const ANTES = String(Number(AHORA) - 1);
const PL = '/admin/reports/pl';
const IVA = '/admin/reports/vat';
const RESUMEN = '/admin/reports/resumen-trimestre';
const X2 = '/admin/reports/x2';
const EMBUDO = '/admin/metrics/funnel';

// Cada año tiene su cifra: 1111 € el de antes, 2222 € el de ahora.
const cifra = (year) => (year === ANTES ? 1111 : 2222);
const dato = {
  [PL]: (p) => {
    const n = cifra(p.get('year'));
    return {
      months: Array.from({ length: 12 }, (_, i) => ({ label: `M${i}`, revenue: n, expenses: n, profit: 0 })),
      totals: { revenue: n, expenses: n, profit: 0, maintenance: 0 }, prevYear: { revenue: 0, expenses: 0, profit: 0 }, currency: 'EUR', byEmployee: [],
    };
  },
  [IVA]: (p) => ({ from: `${p.get('year')}-T${p.get('quarter')}`, to: 'fin', rates: [], excluded: { count: 0 } }),
  [RESUMEN]: (p) => {
    const n = cifra(p.get('year')) + Number(p.get('quarter'));
    return { invoiceCount: 1, ivaRepercutido: { totalCuota: n }, ivaSoportado: { totalCuotaDeducible: 0 }, diferencia: n, facturasSinDesglose: { count: 0, importe: 0 } };
  },
  [X2]: (p) => ({ byMethod: [{ method: 'cash', eur: cifra(p.get('year')), count: 1 }], pendingTotal: 0, reminderEur: 0, year: p.get('year'), aging: [] }),
  [EMBUDO]: () => ({ current: { sent: 7 }, previous: {} }),
  '/admin/libros/recibidas.json': () => ({ filas: [], avisos: [], miradas: 1 }),
  '/admin/metrics/services': () => ({ services: [] }),
  '/admin/retenciones': () => ({ hayRetencionAnotadaEnElAño: false }),
};

/** Informes montado. Lo que esté en `retenidas` espera a la prueba; lo demás contesta al momento. */
async function informes(retenidas = [], caidas = new Set()) {
  const b = cargarDashboard(RAIZ);
  const pet = [];
  const pedidas = [];
  b.ctx.apiRequest = (r) => {
    const u = new URL(r, 'http://x');
    pedidas.push(u.pathname);
    const contesta = () => dato[u.pathname](u.searchParams);
    if (!dato[u.pathname] || caidas.has(u.pathname)) return Promise.reject(new Error('sin red'));
    if (!retenidas.includes(u.pathname)) return Promise.resolve(contesta());
    return new Promise((bien, mal) => pet.push({ ruta: u.pathname, p: u.searchParams, llega: () => bien(contesta()), falla: () => mal(new Error('sin red')) }));
  };
  const c = b.mk('div');
  b.ctx.document.body.appendChild(c);
  b.ctx.renderReportsView(c);
  await espera();
  const uno = (f) => todos(c).find(f);
  const anio = uno((n) => n.tagName === 'SELECT');
  return {
    c, pet, pedidas, caidas, uno,
    ve: () => texto(c),
    elige: async (y) => { anio.value = y; anio.disparar('change'); await espera(); },
    trimestres: (id) => { const f = uno((n) => n.id === id); return f ? todos(f).filter((n) => n.tagName === 'BUTTON') : []; },
    de: (ruta, y) => pet.filter((x) => x.ruta === ruta && x.p.get('year') === y),
  };
}

// Lo que se ve de cada bloque con el año de antes y con el de ahora.
const BLOQUES = [
  { ruta: PL, nombre: 'gráfica y tabla', viejo: /1\.111,00/, nuevo: /2\.222,00/, error: /Error al cargar los datos/ },
  { ruta: IVA, nombre: 'IVA del 303', viejo: new RegExp(`${ANTES}-T`), nuevo: new RegExp(`${AHORA}-T`), error: /Error al cargar el resumen de IVA/ },
  { ruta: RESUMEN, nombre: 'resumen del trimestre', viejo: /1\.11[2-5],00/, nuevo: /2\.22[3-6],00/, error: /Error al cargar el resumen del trimestre/ },
  { ruta: X2, nombre: 'cómo te pagan', viejo: new RegExp(`· ${ANTES}`), nuevo: new RegExp(`· ${AHORA}`), error: null },
];

/** El año de antes y enseguida el de ahora: contesta el de ahora, y el de antes queda por llegar. */
async function dosAnios(ruta, nuevo) {
  const v = await informes([ruta]);
  await v.elige(ANTES);
  await v.elige(AHORA);
  const [vieja] = v.de(ruta, ANTES);
  const nuevas = v.de(ruta, AHORA);
  assert.ok(vieja && nuevas.length >= 2, `SUELO: ${ruta} se pide una vez por año elegido`);
  return { v, vieja: v.de(ruta, ANTES), nuevas, llegaLaBuena: async () => {
    nuevas.forEach((x) => x.llega());
    await espera();
    assert.match(v.ve(), nuevo, `SUELO: ${ruta} sí pinta el año elegido`);
  } };
}

test('SCRUM-1762s ① · dos años seguidos: se ve el elegido aunque el otro llegue el último', async () => {
  for (const { ruta, nombre, viejo, nuevo } of BLOQUES) {
    const { v, vieja, llegaLaBuena } = await dosAnios(ruta, nuevo);
    await llegaLaBuena();
    vieja.forEach((x) => x.llega());
    await espera();
    assert.doesNotMatch(v.ve(), viejo, `🔴 ${nombre}: el selector dice ${AHORA} y enseña lo de ${ANTES}`);
    assert.match(v.ve(), nuevo, `🔴 ${nombre}: se ha perdido lo del año elegido`);
  }
});

test('SCRUM-1762s ② · un error que llega tarde no borra las cifras buenas; el de la última sí se dice', async () => {
  for (const { ruta, nombre, nuevo, error } of BLOQUES) {
    const { v, vieja, llegaLaBuena } = await dosAnios(ruta, nuevo);
    await llegaLaBuena();
    vieja.forEach((x) => x.falla());
    await espera();
    assert.match(v.ve(), nuevo, `🔴 ${nombre}: el fallo del año de antes ha borrado las cifras`);
    if (!error) continue;
    assert.doesNotMatch(v.ve(), error, `🔴 ${nombre}: enseña un error que no es de lo que se ve`);
    const otra = await dosAnios(ruta, nuevo);
    otra.nuevas.forEach((x) => x.falla());
    await espera();
    assert.match(otra.v.ve(), error, `🔴 CONTROL · ${nombre}: el error de la última petición tiene que verse`);
  }
});

test('SCRUM-1762s ③ · si ya se ha salido de Informes, no pinta', async () => {
  const v = await informes([IVA]);
  const tarjeta = v.uno((n) => /Cargando IVA/.test(n._html || '') && /customers-card/.test(n.className));
  assert.ok(tarjeta, 'SUELO: la tarjeta del IVA está esperando');
  Object.defineProperty(tarjeta, 'isConnected', { value: false, configurable: true });
  v.pet.forEach((x) => x.llega());
  await espera();
  assert.doesNotMatch(v.ve(), /modelo 303/, '🔴 sigue pintando una tarjeta que ya no está');
});

test('SCRUM-1762s ④ · si falla el IVA o el resumen, siguen los cuatro trimestres y sirven para reintentar', async () => {
  for (const [ruta, id, error] of [[IVA, 'vat-quarter-row', BLOQUES[1].error], [RESUMEN, 'resumen-quarter-row', BLOQUES[2].error]]) {
    const v = await informes([], new Set([ruta]));
    assert.match(v.ve(), error, 'SUELO: el fallo se dice');
    assert.deepEqual(v.trimestres(id).map((n) => n.textContent), ['1T', '2T', '3T', '4T'], `🔴 ${id}: sin botones no se puede reintentar`);
    v.caidas.clear();
    v.trimestres(id)[1].disparar('click');
    await espera();
    assert.doesNotMatch(v.ve(), error, `🔴 ${id}: ha cargado y el error sigue puesto`);
    assert.deepEqual(v.trimestres(id).map((n) => /btn-primary/.test(n.className)), [false, true, false, false], `🔴 ${id}: no está marcado el trimestre pulsado`);
  }
});

test('SCRUM-1762s ⑤ · «Error al cargar los datos.» se va al recuperarse, y lo que cargó bien no se pide otra vez', async () => {
  for (const mueve of [(v) => v.elige(ANTES), async (v) => { v.trimestres('vat-quarter-row')[0].disparar('click'); await espera(); }]) {
    const v = await informes([], new Set([EMBUDO]));
    assert.match(v.ve(), /Error al cargar los datos/, 'SUELO: el fallo se dice');
    v.caidas.clear();
    await mueve(v);
    assert.doesNotMatch(v.ve(), /Error al cargar los datos/, '🔴 ya hay conexión y el error sigue a la vista');
    assert.match(v.ve(), /Aceptadas/, '🔴 el embudo no se ha pintado al recuperarse');
    const veces = v.pedidas.filter((r) => r === EMBUDO).length;
    await v.elige(AHORA);
    assert.equal(v.pedidas.filter((r) => r === EMBUDO).length, veces, '🔴 vuelve a pedir un embudo que ya estaba bien: no depende del año');
  }
});

test('SCRUM-1762s ⑥ · si el año elegido falla, no se quedan ni los cobros ni las descargas del de antes', async () => {
  const v = await informes();
  const cobros = () => v.uno((n) => /Cómo te pagan/.test(n._html || '') && /customers-card/.test(n.className));
  assert.equal(cobros().style.display, 'block', 'SUELO: «Cómo te pagan» se ve');
  v.caidas.add(PL).add(X2);
  await v.elige(ANTES);
  assert.equal(cobros().style.display, 'none', `🔴 el selector dice ${ANTES} y los cobros son los de ${AHORA}`);
  const enlaces = todos(v.c).filter((n) => n.tagName === 'A' && /from=/.test(n.href || '')).map((n) => n.href);
  assert.equal(enlaces.length, 4, 'SUELO: las cuatro descargas por año');
  for (const h of enlaces) assert.match(h, new RegExp(`from=${ANTES}-01-01&to=${ANTES}-12-31`), '🔴 la descarga es de otro año');
});
