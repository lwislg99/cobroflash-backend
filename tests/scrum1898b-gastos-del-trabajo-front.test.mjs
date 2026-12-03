// SCRUM-1898b · GASTOS DEL OPERARIO, tramo FRONT (S2) · Hotfix del piloto (SCRUM-1893).
//
// Espec: MAQUETA-GASTOS-OPERARIO.md §② (S4) + decisiones del fundador (SCRUM-1898 c.23115, SCRUM-1902
// c.23116) + textos firmados nº35 (SCRUM-1656 c.23140) y nº36 (c.23144). Servidor: S1, rama
// `scrum-1898-gastos-servidor` (#3556): POST /admin/expenses acepta `jobId`; GET /admin/jobs/:id/gastos
// une `jobId` + presupuestos; GET /admin/expenses/:id/foto abierta al técnico en SUS trabajos.
//
// Todo se mide en el banco de vistas: la ficha del trabajo REAL de `public/`, montada con los scripts
// de `index.html` en su orden, y la API doblada en la frontera (`apiRequest`).
//
//   (a) «+ Gasto» SIEMPRE (con o sin presupuesto). El operario abre un modal CORTO (foto, concepto,
//       importe) y el jefe conserva el suyo completo; los dos mandan `jobId`. Al guardar, la lista
//       de la ficha se vuelve a pedir y el gasto se VE (no solo un toast).
import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { cargarDashboard, pintarVista, todos } from './_banco-vistas.mjs';

const RAIZ = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');

const texto = (n) => String((n && n.textContent) || '').trim();
// En el banco, el `textContent` de un padre NO suma el de sus hijos (medido: un div con un span «hola»
// da «»). El texto de un bloque se lee recorriendo su subárbol.
const textoDe = (n) => todos(n).map(texto).filter(Boolean).join(' ');
const esperar = async (veces = 6) => { for (let i = 0; i < veces; i++) await new Promise((r) => setTimeout(r, 0)); };

/**
 * Monta la ficha del trabajo 7 («Avería calentador», SIN presupuesto: la avería típica del piloto).
 * `gastos` es la lista que devuelve la ruta; un POST de alta la ALARGA, como hace el servidor.
 */
async function montar({ rol = 'tecnico', gastos = [], conPresupuesto = false, equipo = [] } = {}) {
  const banco = cargarDashboard(RAIZ);
  const job = {
    id: 7, status: 'en_curso', createdAt: '2026-12-01T09:00:00Z', titulo: 'Avería calentador',
    customer: { id: 3, name: 'Sr. Ruiz' }, asignados: [], operario: null,
    quoteId: conPresupuesto ? 40 : null,
    quote: conPresupuesto ? { id: 40, number: 42, numeroVisible: 'P-0042', currency: 'EUR' } : null,
    albaranes: [], partes: [], notes: '', direccion: null, invoices: [],
  };
  const llamadas = [];
  banco.ctx.apiRequest = async (u, opts = {}) => {
    llamadas.push({ u, metodo: opts.method || 'GET', cuerpo: opts.body ? JSON.parse(opts.body) : null });
    if (/\/admin\/team/.test(u)) return equipo;
    if (/\/admin\/merchant/.test(u)) return { name: 'Taller', timezone: 'UTC' };
    if (/\/admin\/partes/.test(u)) return { partes: [] };
    if (/\/admin\/providers/.test(u)) return [];
    if (/\/admin\/jobs\/7\/gastos$/.test(u)) return { gastos: gastos.slice() };
    if (u === '/admin/expenses' && opts.method === 'POST') {
      const b = JSON.parse(opts.body);
      const nuevo = { id: 900 + gastos.length, concept: b.concept, amount: b.amount, currency: 'EUR',
        date: '2026-12-03T10:00:00Z', tieneFoto: false, jobId: b.jobId ?? null, teamMemberId: 5 };
      gastos.push(nuevo);
      return nuevo;
    }
    if (/^\/admin\/jobs\/7$/.test(u)) return job;
    return {};
  };
  banco.ctx.appUserRole = rol;
  const r = await pintarVista(banco, 'renderJobDetailView', 7);
  assert.equal(r.error, null, `🔴 SUELO: la ficha no monta (${r.error && r.error.message})`);
  await esperar();
  return { banco, r, llamadas, cuerpo: banco.ctx.document.body };
}

const botonPorTexto = (raiz, t) => todos(raiz).filter((n) => n.tagName && /^button$/i.test(n.tagName) && texto(n) === t);
const posts = (llamadas) => llamadas.filter((l) => l.metodo === 'POST' && l.u === '/admin/expenses');
const pedidasDeLaLista = (llamadas) => llamadas.filter((l) => /\/admin\/jobs\/7\/gastos$/.test(l.u)).length;

// ═══ (a) «+ Gasto» SIEMPRE ══════════════════════════════════════════════════════════════════════
for (const rol of ['tecnico', 'admin']) {
  test(`SCRUM-1898b (a) · 🔴 un trabajo SIN presupuesto tiene «+ Gasto» (${rol})`, async () => {
    const { cuerpo } = await montar({ rol });
    assert.equal(botonPorTexto(cuerpo, '+ Gasto').length, 1,
      '🔴 la avería sin presupuesto no tiene botón de gasto (jobDetailView lo ataba a job.quote)');
  });
}

test('SCRUM-1898b (a) · con presupuesto también hay UN «+ Gasto» (ni cero ni dos)', async () => {
  const { cuerpo } = await montar({ rol: 'admin', conPresupuesto: true });
  assert.equal(botonPorTexto(cuerpo, '+ Gasto').length, 1);
});

// ═══ (a) EL MODAL CORTO DEL OPERARIO ════════════════════════════════════════════════════════════
async function abrirComoOperario(opciones) {
  const m = await montar({ rol: 'tecnico', ...opciones });
  botonPorTexto(m.cuerpo, '+ Gasto')[0].click();
  await esperar();
  return m;
}

test('SCRUM-1898b (a) · 🔴 el operario ve el modal CORTO: título, foto con cámara, concepto, importe y «Guardar gasto»', async () => {
  const { cuerpo, banco } = await abrirComoOperario();
  const doc = banco.ctx.document;
  const modal = doc.getElementById('gasto-corto');
  assert.ok(modal, '🔴 no se abre el modal corto del operario (#gasto-corto)');
  const textos = todos(modal).map(texto);
  assert.ok(textos.includes('Gasto de este trabajo'), '🔴 falta el título firmado «Gasto de este trabajo»');
  assert.equal(botonPorTexto(modal, '📷 Hacer foto del ticket').length, 1, '🔴 falta «📷 Hacer foto del ticket»');
  assert.equal(botonPorTexto(modal, 'Guardar gasto').length, 1, '🔴 falta «Guardar gasto»');
  const camara = doc.getElementById('gasto-corto-foto');
  assert.ok(camara, '🔴 falta el input de la foto');
  assert.equal(camara.getAttribute('capture'), 'environment', '🔴 la foto no abre la cámara trasera (capture)');
  assert.ok(doc.getElementById('gasto-corto-concepto') && doc.getElementById('gasto-corto-importe'),
    '🔴 faltan concepto o importe');
  assert.ok(textoDe(modal).includes('Avería calentador'), 'el modal dice de qué trabajo es');
  void cuerpo;
});

test('SCRUM-1898b (a) · 🔴 al operario NO se le enseña el desglose fiscal (ni el modal del jefe)', async () => {
  const { banco } = await abrirComoOperario();
  const doc = banco.ctx.document;
  assert.equal(doc.getElementById('exp-modal'), null, '🔴 al operario se le abre el modal COMPLETO del jefe');
  for (const id of ['exp-base', 'exp-vatrate', 'exp-vatamount', 'exp-provinvnum', 'exp-provider-nif', 'exp-category']) {
    assert.equal(doc.getElementById(id), null, `🔴 el operario ve el campo del jefe #${id}`);
  }
  const modal = doc.getElementById('gasto-corto');
  const campos = todos(modal).filter((n) => n.tagName && /^(input|select|textarea)$/i.test(n.tagName));
  assert.equal(campos.length, 3, `🔴 el modal corto lleva ${campos.length} campos; son tres: foto, concepto e importe`);
});

test('SCRUM-1898b (a) · 🔴 guardar manda `jobId`, y la lista de la ficha se REFRESCA con el gasto nuevo', async () => {
  const { banco, llamadas, r } = await abrirComoOperario();
  const doc = banco.ctx.document;
  const antes = pedidasDeLaLista(llamadas);
  doc.getElementById('gasto-corto-concepto').value = 'codo PVC 32';
  doc.getElementById('gasto-corto-importe').value = '12,10';
  botonPorTexto(doc.getElementById('gasto-corto'), 'Guardar gasto')[0].click();
  await esperar(12);
  const alta = posts(llamadas);
  assert.equal(alta.length, 1, '🔴 no se hizo el POST de alta');
  assert.equal(alta[0].cuerpo.jobId, 7, '🔴 el alta no lleva el trabajo (`jobId`)');
  assert.equal(alta[0].cuerpo.concept, 'codo PVC 32');
  assert.equal(alta[0].cuerpo.amount, 12.1, '🔴 la coma decimal no se lee como decimal');
  assert.ok(!('quoteId' in alta[0].cuerpo) || alta[0].cuerpo.quoteId == null, 'sin presupuesto, no se inventa uno');
  assert.equal(doc.getElementById('gasto-corto'), null, 'el modal se cierra al guardar');
  assert.ok(pedidasDeLaLista(llamadas) > antes, '🔴 tras guardar NO se vuelve a pedir la lista (solo un toast)');
  const filas = todos(r.contenedor).filter((n) => n.dataset && n.dataset.gasto);
  assert.ok(filas.some((f) => textoDe(f).includes('codo PVC 32')), '🔴 el gasto nuevo no aparece en la ficha');
});

test('SCRUM-1898b (a) · sin concepto o sin importe NO se guarda, y se dice con el texto que ya existe', async () => {
  const { banco, llamadas } = await abrirComoOperario();
  const doc = banco.ctx.document;
  doc.getElementById('gasto-corto-importe').value = '5';
  botonPorTexto(doc.getElementById('gasto-corto'), 'Guardar gasto')[0].click();
  await esperar();
  assert.equal(posts(llamadas).length, 0, '🔴 se guardó un gasto sin concepto');
  assert.ok(textoDe(doc.getElementById('gasto-corto')).includes('El concepto es obligatorio.'));
  doc.getElementById('gasto-corto-concepto').value = 'gasoil';
  doc.getElementById('gasto-corto-importe').value = '';
  botonPorTexto(doc.getElementById('gasto-corto'), 'Guardar gasto')[0].click();
  await esperar();
  assert.equal(posts(llamadas).length, 0, '🔴 se guardó un gasto sin importe');
  assert.ok(textoDe(doc.getElementById('gasto-corto')).includes('El importe debe ser mayor que 0.'));
});

// ═══ (a) EL JEFE CONSERVA SU MODAL COMPLETO, y también manda `jobId` ════════════════════════════
test('SCRUM-1898b (a) · 🔴 el jefe abre su modal COMPLETO y el alta lleva `jobId` (también sin presupuesto)', async () => {
  const m = await montar({ rol: 'admin' });
  botonPorTexto(m.cuerpo, '+ Gasto')[0].click();
  await esperar();
  const doc = m.banco.ctx.document;
  assert.ok(doc.getElementById('exp-modal'), '🔴 el jefe ya no tiene su modal completo');
  assert.ok(doc.getElementById('exp-base'), 'el modal del jefe conserva el desglose');
  assert.equal(doc.getElementById('gasto-corto'), null, 'al jefe no se le abre el corto');
  doc.getElementById('exp-concept').value = 'termo 50 L';
  doc.getElementById('exp-amount').value = '189';
  doc.getElementById('exp-save').click();
  await esperar(12);
  const alta = posts(m.llamadas);
  assert.equal(alta.length, 1, '🔴 el modal del jefe no guardó');
  assert.equal(alta[0].cuerpo.jobId, 7, '🔴 el alta del jefe desde la ficha no lleva `jobId`');
  const filas = todos(m.r.contenedor).filter((n) => n.dataset && n.dataset.gasto);
  assert.ok(filas.some((f) => textoDe(f).includes('termo 50 L')), '🔴 tras el alta del jefe la lista no se refresca');
});

// ═══ (b) LA LISTA «GASTOS DE ESTE TRABAJO» ══════════════════════════════════════════════════════
//   · 📷 abre la foto TAMBIÉN al operario (la ruta /foto ya se la abre S1 en sus trabajos).
//   · SOLO EL JEFE ve: quién lo apuntó, «○ sin valorar / ✓ en el presupuesto {N}» y el pie firmado
//     «Coste {X} · Valorado {Y}» (nº36). El estado sale de `valoradoEn` (servidor, #3556), y se lee
//     FAIL-CLOSED: si la fila no lo trae, ni ○ ni ✓ ni pie (no se afirma lo que no se ha mirado).
const G = (extra) => Object.assign({ currency: 'EUR', date: '2026-12-02T10:00:00Z', tieneFoto: false,
  jobId: 7, quoteId: null, teamMemberId: null }, extra);
const filasDe = (r) => todos(r.contenedor).filter((n) => n.dataset && n.dataset.gasto);
const filaDel = (r, id) => filasDe(r).find((f) => f.dataset.gasto === String(id));
const valorados = () => [
  G({ id: 1, concept: 'codo PVC 32', amount: 12.1, tieneFoto: true, teamMemberId: 5, valoradoEn: null }),
  G({ id: 2, concept: 'gasoil', amount: 40, teamMemberId: 5, valoradoEn: null }),
  G({ id: 3, concept: 'termo 50 L', amount: 189, tieneFoto: true, teamMemberId: 6,
    valoradoEn: { quoteId: 40, numeroVisible: 'P-0042', importe: 245 } }),
];
const EQUIPO = [{ id: 5, name: 'Luis' }, { id: 6, name: 'Ana' }];

test('SCRUM-1898b (b) · 🔴 el operario abre la foto con 📷 (y solo en el gasto que la tiene)', async () => {
  const m = await montar({ rol: 'tecnico', gastos: valorados() });
  const abiertas = [];
  m.banco.ctx.open = (u) => { abiertas.push(u); return null; };
  m.banco.ctx.window.open = m.banco.ctx.open;
  const camaras = (f) => botonPorTexto(f, '📷');
  assert.equal(camaras(filaDel(m.r, 1)).length, 1, '🔴 el gasto con foto no tiene 📷');
  assert.equal(camaras(filaDel(m.r, 2)).length, 0, 'el gasto sin foto no tiene 📷');
  camaras(filaDel(m.r, 1))[0].click();
  assert.deepEqual(abiertas, ['/admin/expenses/1/foto'], '🔴 📷 no abre la foto de SU gasto');
});

test('SCRUM-1898b (b) · 🔴 el operario NO ve autor, valoración ni la suma (aunque la fila los trajera)', async () => {
  const m = await montar({ rol: 'tecnico', gastos: valorados(), equipo: EQUIPO });
  const t = textoDe(m.r.contenedor);
  for (const prohibido of ['○ sin valorar', '✓ en el presupuesto', 'Coste ', 'Valorado', 'Luis', 'Ana']) {
    assert.ok(!t.includes(prohibido), `🔴 el operario ve «${prohibido}»`);
  }
  assert.ok(t.includes('codo PVC 32') && t.includes('termo 50 L'), 'SUELO: las filas sí se pintan');
});

test('SCRUM-1898b (b) · 🔴 el jefe ve quién lo apuntó, «○ sin valorar» y «✓ en el presupuesto P-0042»', async () => {
  const m = await montar({ rol: 'admin', gastos: valorados(), equipo: EQUIPO });
  assert.ok(textoDe(filaDel(m.r, 1)).includes('○ sin valorar'), '🔴 falta «○ sin valorar»');
  assert.ok(textoDe(filaDel(m.r, 1)).includes('Luis'), '🔴 falta el autor');
  assert.ok(textoDe(filaDel(m.r, 3)).includes('✓ en el presupuesto P-0042'), '🔴 falta «✓ en el presupuesto P-0042»');
  assert.ok(textoDe(filaDel(m.r, 3)).includes('Ana'));
  assert.ok(!textoDe(filaDel(m.r, 3)).includes('○ sin valorar'));
});

test('SCRUM-1898b (b) · 🔴 el jefe ve el pie firmado «Coste {X} · Valorado {Y}» con las dos sumas', async () => {
  const m = await montar({ rol: 'admin', gastos: valorados(), equipo: EQUIPO });
  const f = m.banco.ctx.fmtMoneyEs;
  const esperado = `Coste ${f(241.1, 'EUR')} · Valorado ${f(245, 'EUR')}`;
  assert.ok(todos(m.r.contenedor).some((n) => texto(n) === esperado), `🔴 falta el pie «${esperado}»`);
});

test('SCRUM-1898b (b) · FAIL-CLOSED: sin `valoradoEn` en la fila, ni ○ ni ✓ ni pie (el jefe tampoco)', async () => {
  const sinDato = valorados().map((g) => { const c = { ...g }; delete c.valoradoEn; return c; });
  const m = await montar({ rol: 'admin', gastos: sinDato, equipo: EQUIPO });
  const t = textoDe(m.r.contenedor);
  assert.ok(!t.includes('○ sin valorar') && !t.includes('✓ en el presupuesto'), '🔴 se afirma un estado que no llegó');
  assert.ok(!t.includes('Valorado'), '🔴 se pinta la suma sin saber qué está valorado');
  assert.ok(t.includes('Luis'), 'SUELO: el autor sí se pinta');
});

test('SCRUM-1898b (b) · FAIL-CLOSED: un valorado sin `importe` deja el pie SIN pintar (el ✓ sí)', async () => {
  const gastos = valorados();
  delete gastos[2].valoradoEn.importe;
  const m = await montar({ rol: 'admin', gastos, equipo: EQUIPO });
  assert.ok(textoDe(filaDel(m.r, 3)).includes('✓ en el presupuesto P-0042'));
  assert.ok(!textoDe(m.r.contenedor).includes('Valorado'), '🔴 el pie suma un valorado cuyo precio no llegó');
});
