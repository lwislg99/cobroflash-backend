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
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { cargarDashboard, pintarVista, todos } from './_banco-vistas.mjs';

const RAIZ = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
// El esquema REAL del servidor (dist), para seguir el `gastoId` de (c) más allá del POST.
const { CreateQuoteSchema } = createRequire(import.meta.url)(path.join(RAIZ, 'dist/core/validation/schemas.js'));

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
// Nombres LITERALES, uno por rol (SCRUM-1415: la tanda no puede perder un test de nombre construido).
async function sinPresupuestoTieneGasto(rol) {
  const { cuerpo } = await montar({ rol });
  // SCRUM-1979 (c.23268): dos, cabecera y pestaña «Gastos»; el reparto lo fija el test de abajo.
  assert.equal(botonPorTexto(cuerpo, '+ Gasto').length, 2,
    '🔴 la avería sin presupuesto no tiene botón de gasto (jobDetailView lo ataba a job.quote)');
}
test('SCRUM-1898b (a) · 🔴 un trabajo SIN presupuesto tiene «+ Gasto» (tecnico)', () => sinPresupuestoTieneGasto('tecnico'));
test('SCRUM-1898b (a) · 🔴 un trabajo SIN presupuesto tiene «+ Gasto» (admin)', () => sinPresupuestoTieneGasto('admin'));

// SCRUM-1979 · desde la pestaña «Gastos» son DOS «+ Gasto», cada uno en su sitio nombrado: el de la
// cabecera (SCRUM-316 G1, secundaria: un toque desde cualquier pestaña) y el de [data-seccion=gastos]
// (pedido del fundador 8-dic, SCRUM-1979). Firmado por el orquestador por delegación, SCRUM-1656
// c.23268 (opción A). Sigue cazando un TERCERO o uno fuera de su sitio; que los dos abran por la
// misma puerta (`abrirAltaDeGasto`) lo mide `tests/scrum1979-gastos-pestana-y-parte.test.mjs`.
test('SCRUM-1898b (a) · con presupuesto también hay «+ Gasto»: EXACTAMENTE dos, cabecera y pestaña «Gastos» (SCRUM-1979, c.23268)', async () => {
  const { cuerpo } = await montar({ rol: 'admin', conPresupuesto: true });
  const botones = botonPorTexto(cuerpo, '+ Gasto');
  assert.equal(botones.length, 2, `🔴 se esperaban dos «+ Gasto» (cabecera y pestaña); hay ${botones.length}`);
  const enLaPestana = (n) => { for (let p = n; p; p = p.parentNode) if (p.dataset && p.dataset.seccion === 'gastos') return true; return false; };
  assert.equal(botones.filter(enLaPestana).length, 1, '🔴 uno, y solo uno, va dentro de [data-seccion=gastos]');
  const enCabecera = (n) => { for (let p = n; p; p = p.parentNode) if (String(p.className || '').split(/\s+/).includes('detail-head-acciones')) return true; return false; };
  assert.equal(botones.filter(enCabecera).length, 1, '🔴 el otro va en la cabecera (SCRUM-316 G1)');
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
  // SCRUM-2045 (petición del PILOTO-1, 11-dic-2026): sin `capture`, el móvil deja hacer la foto O
  // elegirla de la galería. Hasta entonces este test fijaba lo contrario (abrir la cámara trasera).
  assert.equal(camara.getAttribute('capture'), null, '🔴 lleva capture: en el móvil no deja elegir de la galería');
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
// SCRUM-2017 · `invoiceId: null`: la fila de `GET /admin/jobs/:id/gastos` lo trae desde SCRUM-1980 F2
// (`CAMPOS_DE_LA_LISTA`), y el panel del editor no ofrece una fila sin él (fail-closed).
const G = (extra) => Object.assign({ currency: 'EUR', date: '2026-12-02T10:00:00Z', tieneFoto: false,
  jobId: 7, quoteId: null, teamMemberId: null, invoiceId: null }, extra);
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
  // Hermano POSITIVO del token que los casos FAIL-CLOSED niegan (SCRUM-237): con el dato, «Valorado» SÍ sale.
  assert.ok(textoDe(m.r.contenedor).includes('Valorado'), '🔴 el instrumento no ve «Valorado» ni cuando está');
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
  const todo = textoDe(m.r.contenedor);
  assert.ok(todo.includes('✓ en el presupuesto P-0042'), 'SUELO: el ✓ sí se pinta (el instrumento ve la sección)');
  assert.ok(!todo.includes('Valorado'), '🔴 el pie suma un valorado cuyo precio no llegó');
});

// ═══ (c) EL PANEL «+ GASTOS DE ESTE TRABAJO ({N})» EN EL EDITOR ═════════════════════════════════
//   · solo cuando el editor NACE DE UN TRABAJO (`template.deTrabajo`) y solo para quien ve la economía;
//   · ofrece los gastos con `valoradoEn === null` (los ya valorados se enseñan con su ✓ y NO se
//     ofrecen; los que no traen el dato no se ofrecen: fail-closed);
//   · «Precio al cliente» nace VACÍO y es OBLIGATORIO («pon un precio»): valorar ≠ copiar el coste;
//   · el coste viaja a `costeUnitario` (la base si la hay; si no, el importe del ticket, rotulado
//     «(ticket)») y el `gastoId` en el JSON de la línea (contrato de S1).
const GASTOS_EDITOR = () => [
  G({ id: 1, concept: 'codo PVC 32', amount: 12.1, baseAmount: 10, tieneFoto: true, valoradoEn: null }),
  G({ id: 2, concept: 'gasoil', amount: 40, baseAmount: null, valoradoEn: null }),
  G({ id: 3, concept: 'termo 50 L', amount: 189, baseAmount: 156.2, valoradoEn: { quoteId: 40, numeroVisible: 'P-0042', importe: 245 } }),
  G({ id: 4, concept: 'sin dato', amount: 5, baseAmount: null }),
];

async function editor({ rol = 'admin', deTrabajo = { jobId: 7, customerId: 3 }, gastos = GASTOS_EDITOR() } = {}) {
  const posts = [];
  const pedidas = [];
  const red = {
    navigator: { userAgent: 'banco', language: 'es-ES', onLine: true, serviceWorker: { register: async () => ({}) } },
    fetch: async (url, opts) => {
      const u = String(url);
      const metodo = (opts && opts.method) || 'GET';
      pedidas.push(u);
      let cuerpo = {};
      if (/\/admin\/customers/.test(u)) cuerpo = [{ id: 3, name: 'Sr. Ruiz', email: 'r@x.es', phone: '34000111222', mobile: null }];
      else if (/\/admin\/merchant$/.test(u)) cuerpo = { id: 1, name: 'Taller', defaultCurrency: 'EUR', clausulasPresupuesto: [] };
      else if (/\/admin\/jobs\/7\/gastos$/.test(u)) cuerpo = { gastos };
      else if (/\/quote\/create/.test(u) && metodo === 'POST') {
        posts.push(JSON.parse(String(opts.body)));
        cuerpo = { id: 99, number: 'P-2026-0003', status: 'draft' };
      } else if (/\/admin\/quotes\/\d+$/.test(u)) cuerpo = { id: 99, pdfUrl: '/pdf/99.pdf' };
      return { ok: true, status: 200, headers: { get: () => 'application/json' }, json: async () => cuerpo, text: async () => '' };
    },
  };
  const b = cargarDashboard(RAIZ, { red });
  b.ctx.appMerchantId = 1;
  b.ctx.appUserRole = rol;
  b.ctx.renderAppView = () => {};
  const LINEAS = { name: 'x', currency: 'EUR', lines: [{ concept: 'Mano de obra', qty: 2, price: 45 }] };
  const r = await pintarVista(b, 'renderQuotesView', deTrabajo ? { ...LINEAS, deTrabajo } : LINEAS);
  assert.equal(r.error, null, `🔴 SUELO: el editor no monta: ${r.error && r.error.message}`);
  await esperar(12);
  return { b, r, posts, pedidas };
}
const botonPanel = (r) => todos(r.contenedor).filter((n) => n.tagName === 'BUTTON' && /^\+ Gastos de este trabajo \(/.test(texto(n)));
const panelDe = (r) => todos(r.contenedor).find((n) => n.dataset && n.dataset.panel === 'gastos-del-trabajo');
const filaPanel = (panel, id) => todos(panel).find((n) => n.dataset && n.dataset.gastoPanel === String(id));

test('SCRUM-1898b (c) · 🔴 el editor que nace de un trabajo ofrece «+ Gastos de este trabajo (2)» (los sin valorar)', async () => {
  const { r } = await editor();
  const bs = botonPanel(r);
  assert.equal(bs.length, 1, '🔴 el editor no ofrece los gastos del trabajo');
  assert.equal(texto(bs[0]), '+ Gastos de este trabajo (2)', '🔴 N cuenta mal: solo los `valoradoEn === null`');
});

test('SCRUM-1898b (c) · sin trabajo de origen, o para el técnico, NO hay panel (ni se piden los gastos)', async () => {
  const sinTrabajo = await editor({ deTrabajo: null });
  assert.equal(botonPanel(sinTrabajo.r).length, 0);
  const tecnico = await editor({ rol: 'tecnico' });
  assert.equal(botonPanel(tecnico.r).length, 0, '🔴 al técnico se le ofrecen costes');
  assert.ok(!tecnico.pedidas.some((u) => /\/gastos$/.test(u)), '🔴 se piden los costes para quien no los ve');
});

test('SCRUM-1898b (c) · 🔴 el panel: precio VACÍO, «(ticket)» donde el coste es el bruto, el ✓ no se re-ofrece', async () => {
  const { r } = await editor();
  botonPanel(r)[0].click();
  await esperar();
  const panel = panelDe(r);
  assert.ok(panel, '🔴 no se abre el panel');
  const t = textoDe(panel);
  assert.ok(t.includes('El coste no pasa al cliente: solo el precio que pongas.'), '🔴 falta el aviso firmado');
  const f1 = filaPanel(panel, 1), f2 = filaPanel(panel, 2), f3 = filaPanel(panel, 3);
  assert.ok(f1 && f2, '🔴 faltan las filas de los gastos sin valorar');
  for (const f of [f1, f2]) {
    const precio = todos(f).find((n) => n.tagName === 'INPUT' && n.dataset && n.dataset.precio != null);
    assert.ok(precio, '🔴 la fila no tiene «Precio al cliente»');
    assert.equal(String(precio.value || ''), '', '🔴 el precio NO nace vacío (se estaría copiando el coste)');
    assert.ok(textoDe(f).includes('Precio al cliente'));
  }
  assert.ok(textoDe(f2).includes('(ticket)'), '🔴 el coste del ticket (sin base) no va rotulado «(ticket)»');
  assert.ok(!textoDe(f1).includes('(ticket)'), 'con base, no es «(ticket)»');
  assert.ok(f3 && textoDe(f3).includes('✓ en el presupuesto P-0042'), '🔴 el ya valorado no se enseña con su ✓');
  assert.ok(!todos(f3).some((n) => n.tagName === 'INPUT'), '🔴 el ya valorado se vuelve a ofrecer');
  assert.equal(filaPanel(panel, 4), undefined, '🔴 se ofrece un gasto cuyo estado no llegó (fail-closed)');
});

function marcarYPrecio(panel, id, precio) {
  const f = filaPanel(panel, id);
  const casilla = todos(f).find((n) => n.tagName === 'INPUT' && n.type === 'checkbox');
  casilla.checked = true; casilla.disparar('change');
  if (precio != null) {
    const p = todos(f).find((n) => n.tagName === 'INPUT' && n.dataset && n.dataset.precio != null);
    p.value = precio; p.disparar('input');
  }
}
const botonAnadir = (panel) => todos(panel).find((n) => n.tagName === 'BUTTON' && /^Añadir \d+ líneas?$/.test(texto(n)));

test('SCRUM-1898b (c) · 🔴 sin precio NO se añade: «pon un precio»', async () => {
  const { r } = await editor();
  botonPanel(r)[0].click(); await esperar();
  const panel = panelDe(r);
  marcarYPrecio(panel, 2, null);
  const anadir = botonAnadir(panel);
  assert.ok(anadir && texto(anadir) === 'Añadir 1 línea', `🔴 el botón no cuenta las marcadas, o no dice el singular firmado nº37 (${anadir && texto(anadir)})`);
  // nº37 (SCRUM-1656 c.23145): singular con N=1; con N≥2, la letra del nº35. Se comprueban los dos.
  marcarYPrecio(panel, 1, null);
  assert.equal(texto(botonAnadir(panel)), 'Añadir 2 líneas', '🔴 el plural del nº35 ya no sale con N=2');
  todos(filaPanel(panel, 1)).find((n) => n.tagName === 'INPUT' && n.type === 'checkbox').checked = false;
  todos(filaPanel(panel, 1)).find((n) => n.tagName === 'INPUT' && n.type === 'checkbox').disparar('change');
  const antes = todos(r.contenedor).filter((n) => n.className === 'quote-line').length;
  anadir.click(); await esperar();
  assert.ok(textoDe(filaPanel(panel, 2)).includes('pon un precio'), '🔴 no se dice «pon un precio»');
  assert.equal(todos(r.contenedor).filter((n) => n.className === 'quote-line').length, antes, '🔴 se añadió una línea sin precio');
});

test('SCRUM-1898b (c) · 🔴 al añadir, la línea lleva el PRECIO puesto, el coste en `costeUnitario` y el `gastoId`', async () => {
  const { r, posts } = await editor();
  botonPanel(r)[0].click(); await esperar();
  const panel = panelDe(r);
  marcarYPrecio(panel, 1, '15');
  marcarYPrecio(panel, 2, '30');
  botonAnadir(panel).click(); await esperar();
  assert.equal(panelDe(r) && !panelDe(r).hidden ? 'abierto' : 'cerrado', 'cerrado', 'el panel se cierra al añadir');
  const n = todos(r.contenedor);
  const sel = n.find((x) => x.tagName === 'SELECT' && x.name === 'customer_id');
  if (sel && !sel.value) { sel.value = '3'; sel.disparar('change'); }
  const generar = n.find((x) => x.tagName === 'BUTTON' && /^Generar/.test(texto(x)));
  assert.ok(generar, 'SUELO: no hay «Generar»');
  generar.disparar('click');
  await esperar(20);
  assert.equal(posts.length, 1, 'SUELO: no llegó el POST /quote/create');
  const lineas = posts[0].lines;
  const codo = lineas.find((l) => /codo PVC 32/.test(l.concept));
  const gasoil = lineas.find((l) => /gasoil/.test(l.concept));
  assert.ok(codo && gasoil, `🔴 las líneas de los gastos no llegan al presupuesto (${JSON.stringify(lineas)})`);
  assert.equal(codo.price, 15); assert.equal(codo.qty, 1);
  assert.equal(codo.costeUnitario, 10, '🔴 el coste congelado no es la BASE');
  assert.equal(codo.gastoId, 1, '🔴 la línea no lleva su `gastoId` (contrato de S1)');
  assert.equal(gasoil.price, 30);
  assert.equal(gasoil.costeUnitario, 40, '🔴 sin base, el coste es el importe del ticket');
  assert.equal(gasoil.gastoId, 2);
  const mano = lineas.find((l) => /Mano de obra/.test(l.concept));
  assert.ok(mano && !('gastoId' in mano), 'una línea que no viene de un gasto no lleva `gastoId`');
  // Y el SERVIDOR lo conserva: el mismo cuerpo, por el esquema real (S1 declaró `gastoId`, 51c66b94d).
  // Antes de eso, `z.object` lo borraba y ningún gasto llegaba a salir «valorado» (medido, SCRUM-1898).
  const leido = CreateQuoteSchema.parse(posts[0]);
  assert.deepEqual(leido.lines.map((l) => l.gastoId ?? null).filter((x) => x !== null), [1, 2],
    '🔴 el esquema del servidor borra el `gastoId` de las líneas de (c)');
});

test('SCRUM-1898b (c) · lo ya añadido al documento deja de ofrecerse (el contador baja)', async () => {
  const { r } = await editor();
  botonPanel(r)[0].click(); await esperar();
  marcarYPrecio(panelDe(r), 1, '15');
  botonAnadir(panelDe(r)).click(); await esperar();
  const bs = botonPanel(r);
  assert.ok(bs.length === 1 && texto(bs[0]) === '+ Gastos de este trabajo (1)', `🔴 sigue ofreciendo el que ya está (${bs.map(texto)})`);
});

test('SCRUM-1898b (c) · FACTURA SUELTA: la línea lleva solo el precio, SIN coste y SIN `gastoId` (no se marca valorado)', async () => {
  const { b } = await editor();
  const linea = b.ctx.lineaDesdeGasto(GASTOS_EDITOR()[0], 15, { documentoSuelto: true });
  assert.deepEqual(JSON.parse(JSON.stringify(linea)), { concept: 'codo PVC 32', qty: 1, price: 15 });
  const enPresupuesto = b.ctx.lineaDesdeGasto(GASTOS_EDITOR()[0], 15, { documentoSuelto: false });
  assert.deepEqual(JSON.parse(JSON.stringify(enPresupuesto)), { concept: 'codo PVC 32', qty: 1, price: 15, costeUnitario: 10, gastoId: 1 });
});