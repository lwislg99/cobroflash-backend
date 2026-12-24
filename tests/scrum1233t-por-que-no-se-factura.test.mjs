// tests/scrum1233t-por-que-no-se-factura.test.mjs — SCRUM-1233t (S2)
//
// En «¿Qué entra en la factura?» del trabajo, un presupuesto que el servidor no deja facturar DESAPARECÍA
// sin decir nada: el total salía sin él y nadie sabía por qué. Ahora se ve, sin casilla y con su motivo, y ni
// el total ni lo que se manda al servidor cambian. Un código que no conocemos no se enseña nunca.
//
// La ficha REAL en el banco (`_banco-vistas`), sin red: no se emite nada. El arnés es el de scrum2014f.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { cargarDashboard, pintarVista, todos } from './_banco-vistas.mjs';

const RAIZ = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');

/** Lo que este test tiene que tumbar (SCRUM-1387). */
export const MUTACIONES_QUE_ME_TUMBAN = [
  { fichero: 'public/dashboard/js/presupuestoDelTrabajo.js', de: 'if (fac && datos.presupuesto && !pres) {', a: 'if (false) {',
    cae: 'SCRUM-1233t · 🔴 el presupuesto que no se puede facturar se ve, sin casilla y con su motivo' },
  { fichero: 'public/dashboard/js/presupuestoDelTrabajo.js', de: 'if (fac && datos.presupuesto && !pres) {', a: 'if (datos.presupuesto) {',
    cae: 'SCRUM-1233t · CONTROL: si se puede facturar, o es la pantalla del presupuesto, la fila no sale' },
  { fichero: 'public/dashboard/js/presupuestoDelTrabajo.js', de: ': TF.presupuestoFueraSinMotivo;', a: ': String(p.motivo);',
    cae: 'SCRUM-1233t · 🔴 un motivo vacío o desconocido dice la frase general, nunca el código' },
  { fichero: 'public/dashboard/js/presupuestoDelTrabajo.js',
    de: 'const pres = fac && datos.presupuesto && datos.presupuesto.seleccionable === true && Array.isArray(datos.presupuesto.lineas)',
    a: 'const pres = fac && datos.presupuesto && Array.isArray(datos.presupuesto.lineas)',
    cae: 'SCRUM-1233t · 🔴 la fila no cambia ni el total ni lo que se manda al servidor' },
  { fichero: 'public/dashboard/js/presupuestoDelTrabajo.js',
    de: "motivo = enlace(rotulo, () => irA('invoice-detail', { invoiceId: doc.id }), ['data-abre-factura', String(doc.id)]);\n    } else {\n      motivo = document.createElement('span');\n      motivo.className = 'presupuesto-trabajo__motivo';\n      motivo.textContent = rotulo;",
    a: "motivo = document.createElement('span'); motivo.textContent = rotulo;\n    } else {\n      motivo = document.createElement('span');\n      motivo.className = 'presupuesto-trabajo__motivo';\n      motivo.textContent = rotulo;",
    cae: 'SCRUM-1233t · «Facturado en F-…» lleva a esa factura' },
  { fichero: 'public/dashboard/js/presupuestoDelTrabajo.js', de: 'T.facturado(numero, p.documento.anulada)', a: 'T.facturado(numero)',
    cae: 'SCRUM-1233t · 🔴 con la factura anulada lo dice, y sigue llevando a ella' },
  { fichero: 'public/dashboard/js/presupuestoDelTrabajo.js', de: '(anulada === true ? ', a: '(anulada !== false ? ',
    cae: 'SCRUM-1233t · «Facturado en F-…» lleva a esa factura' },
  { fichero: 'public/dashboard/js/presupuestoDelTrabajo.js', de: "hacer(doc ? doc.numero : '', doc && doc.anulada)", a: "hacer(doc ? doc.numero : '')",
    cae: 'SCRUM-1233t · 🔴 el parte facturado en una anulada dice lo mismo, en las dos pantallas' },
];
const texto = (n) => String((n && n.textContent) || '').trim();
const esperar = async (veces = 20) => { for (let i = 0; i < veces; i++) await new Promise((r) => setTimeout(r, 0)); };
const respirar = () => new Promise((r) => setTimeout(r, 60));
const attr = (n, a) => (n && typeof n.getAttribute === 'function' ? n.getAttribute(a) : null);
const porDataset = (raiz, k, v) => todos(raiz).filter((n) => n.dataset && n.dataset[k] !== undefined && (v === undefined || n.dataset[k] === v));
const botones = (raiz, t) => todos(raiz).filter((n) => n.tagName && /^button$/i.test(n.tagName) && texto(n) === t);
const casillaDe = (fila) => todos(fila).find((n) => n.tagName && /^input$/i.test(n.tagName) && n.type === 'checkbox');
const clase = (n) => String((n && n.className) || '').split(/\s+/);

const L = (concept, qty, price, tax) => ({ concept, qty, price, tax });
const PRESUPUESTO = (extra = {}) => ({
  id: 600, numero: '#18', seleccionable: true, gastoIds: [41],
  lineas: [L('Cambio de bañera por plato de ducha', 1, 900, 0.21), L('Mampara', 1, 200, 0.21), L('Tubería cobre 22 mm', 1, 60, 0.21)],
  base: 1160, total: 1403.6, ivaPorTipo: [{ tipo: 21, base: 1160, cuota: 243.6 }], ...extra,
});
const FACTURABLE = (presupuesto) => ({
  partes: [
    { id: 1, numero: 'PT-2026-012', fecha: '2026-12-03T08:00:00Z', nLineas: 1, seleccionable: true,
      lineas: [L('Extra: sellado', 1, 40, 0.21)], base: 40, total: 48.4, ivaPorTipo: [{ tipo: 21, base: 40, cuota: 8.4 }] },
  ],
  gastos: [
    { id: 41, concept: 'Tubería cobre 22 mm', fecha: '2026-12-03', coste: 46, deTicket: false,
      valoradoEn: { quoteId: 600, numeroVisible: '#18', importe: 60 }, facturadoEn: null },
    { id: 42, concept: 'Desplazamiento', fecha: '2026-12-03', coste: 15, deTicket: true, valoradoEn: null, facturadoEn: null },
  ],
  yaFacturadoDelTrabajo: { importe: 0, n: 0 },
  ...(presupuesto ? { presupuesto } : {}),
});

async function montar(presupuesto, { modo = 'factura', soloEso = false, partes = null } = {}) {
  const red = {
    navigator: { userAgent: 'banco', language: 'es-ES', onLine: true, serviceWorker: { register: async () => ({}) } },
    fetch: async (url) => {
      const u = String(url);
      let cuerpo = {};
      if (/\/admin\/customers/.test(u)) cuerpo = [{ id: 3, name: 'Sr. Ruiz' }];
      else if (/\/admin\/merchant/.test(u)) cuerpo = { id: 1, name: 'Taller', defaultCurrency: 'EUR' };
      return { ok: true, status: 200, headers: { get: () => 'application/json' }, json: async () => cuerpo, text: async () => '' };
    },
  };
  const banco = cargarDashboard(RAIZ, { red });
  const job = {
    id: 7, status: 'en_curso', createdAt: '2026-12-01T09:00:00Z', titulo: 'Reforma baño',
    customer: { id: 3, name: 'Sr. Ruiz' }, asignados: [], operario: null, quoteId: 600, quote: null,
    albaranes: [], partes: [], notes: '', direccion: null, invoices: [],
  };
  const llamadas = [];
  banco.ctx.apiRequest = async (u, opts = {}) => {
    llamadas.push({ u, metodo: opts.method || 'GET', cuerpo: opts.body ? JSON.parse(opts.body) : null });
    if (/\/admin\/jobs\/7\/facturable$/.test(u)) return structuredClone({ ...FACTURABLE(presupuesto), ...(soloEso ? { partes: [], gastos: [] } : {}), ...(partes ? { partes } : {}) });
    if (/\/admin\/jobs\/7\/facturar$/.test(u)) return { ok: true, factura: { id: 900, number: 'F-2026-0900', total: '1452.00', currency: 'EUR' } };
    if (/\/admin\/customers/.test(u)) return [{ id: 3, name: 'Sr. Ruiz' }];
    if (/\/admin\/team/.test(u)) return [];
    if (/\/admin\/merchant/.test(u)) return { id: 1, name: 'Taller', timezone: 'UTC', defaultCurrency: 'EUR' };
    if (/\/admin\/partes/.test(u)) return { partes: [] };
    if (/\/admin\/providers/.test(u)) return [];
    if (/\/admin\/jobs\/7\/gastos$/.test(u)) return { gastos: [] };
    if (/^\/admin\/jobs\/7$/.test(u)) return job;
    return {};
  };
  banco.ctx.appUserRole = 'admin';
  banco.ctx.appDocumentoSuelto = 'factura';
  banco.ctx.appMerchantId = 1;
  banco.ctx.appState = banco.ctx.appState || {};
  banco.ctx.showToast = () => {};
  const enElMenu = []; // «Presupuesto del trabajo» vive en el «⋯»
  const menu = banco.ctx.overflowMenu;
  banco.ctx.overflowMenu = (els, o) => { enElMenu.push(...els); return menu(els, o); };
  const r = await pintarVista(banco, 'renderJobDetailView', 7);
  assert.equal(r.error, null, `🔴 SUELO: la ficha no monta (${r.error && r.error.message})`);
  await esperar();
  const visitas = [];
  banco.ctx.renderAppView = (vista, params) => { visitas.push([vista, params]); };
  const boton = modo === 'factura'
    ? todos(r.contenedor).find((n) => attr(n, 'data-emision-de-todo-el-trabajo') === '1')
    : enElMenu.find((n) => attr(n, 'data-presupuesto-de-todo-el-trabajo') === '1');
  assert.ok(boton, `SUELO: el admin tiene el botón de ${modo} del trabajo`);
  boton.click();
  await esperar();
  const seleccion = porDataset(r.contenedor, modo === 'factura' ? 'facturaDelTrabajo' : 'presupuestoDelTrabajo', '7')[0];
  assert.ok(seleccion, 'SUELO: la selección se pinta');
  return { banco, r, llamadas, seleccion, visitas };
}

const pieDe = (p) => texto(todos(p).find((n) => clase(n).includes('presupuesto-trabajo__total')));
const abrirDe = (p) => botones(p, 'Abrir factura')[0];
const emitirDelEditor = (ed) => todos(ed).find((n) => n.tagName === 'BUTTON' && /^Emitir/.test(texto(n)));
const postsAFacturar = (ll) => ll.filter((l) => l.metodo === 'POST' && /\/facturar$/.test(l.u));

async function abrirYEmitir(m, { marcarParte = false } = {}) {
  if (marcarParte) { const c = casillaDe(porDataset(m.seleccion, 'parteElegible', '1')[0]); c.checked = true; c.disparar('change'); }
  abrirDe(m.seleccion).click();
  await esperar();
  await respirar();
  const ed = porDataset(m.r.contenedor, 'editorFacturaDelTrabajo', '7')[0];
  assert.ok(ed, '🔴 «Abrir factura» no monta el editor');
  return ed;
}

const FRASES = {
  otro_cliente: 'Otro cliente',
  por_tramos: 'Se cobra por tramos: factúralo desde el presupuesto.',
  descuento_global_varios_iva: 'No se puede facturar: este presupuesto tiene un descuento global y varios tipos de IVA. Duplícalo, pon el descuento en cada línea y envíaselo al cliente para que lo firme.',
  sin_precio: 'Sin precios',
  con_suplidos: 'Lleva suplidos y no puede ir en la factura del trabajo.',
  con_causa: 'Tiene una línea sin IVA que no puede ir en la factura del trabajo.',
  gasto_facturado: 'Incluye un gasto que ya está facturado.',
  gasto_ajeno: 'Incluye un gasto de otro trabajo.',
};
const GENERAL = 'No se puede añadir a esta factura.';
const FACTURA = { tipo: 'factura', id: 5, numero: 'F-2026-0007' };
const fuera = (motivo, extra = {}) => PRESUPUESTO({ seleccionable: false, motivo, ...extra });
const filaDe = (m) => porDataset(m.seleccion, 'presupuestoFuera')[0];
const leer = (nodo) => todos(nodo).map(texto).filter(Boolean);

test('SCRUM-1233t · 🔴 el presupuesto que no se puede facturar se ve, sin casilla y con su motivo', async () => {
  for (const [motivo, frase] of Object.entries(FRASES)) {
    const fila = filaDe(await montar(fuera(motivo)));
    assert.ok(fila, `🔴 ${motivo}: el presupuesto desaparece sin decir nada`);
    assert.deepEqual(leer(fila), ['Presupuesto #18', frase], motivo);
    assert.equal(casillaDe(fila), undefined, `🔴 ${motivo}: la fila lleva casilla`);
  }
  // También cuando el trabajo no tiene nada más que elegir.
  assert.deepEqual(leer(filaDe(await montar(fuera('por_tramos'), { soloEso: true }))), ['Presupuesto #18', FRASES.por_tramos]);
  assert.deepEqual(leer(filaDe(await montar(fuera('sin_precio', { numero: null })))), ['Presupuesto', 'Sin precios'], 'sin número');
});

test('SCRUM-1233t · los motivos de la prueba son TODOS los que manda el servidor', () => {
  const ts = fs.readFileSync(path.join(RAIZ, 'src/modules/jobs/domain/facturableDelTrabajo.ts'), 'utf8');
  const lista = /MOTIVOS_PRESUPUESTO_NO_SELECCIONABLE = \[([^\]]+)\]/.exec(ts);
  assert.ok(lista, '🔴 CIEGO: no encuentro la lista de motivos del servidor');
  const delServidor = [...lista[1].matchAll(/'([a-z_]+)'/g)].map((x) => x[1]).sort();
  assert.deepEqual(delServidor, [...Object.keys(FRASES), 'facturado'].sort());
  // La frase del descuento es la del servidor (L2), palabra por palabra.
  const l2 = fs.readFileSync(path.join(RAIZ, 'src/modules/quotes/domain/descuentoGlobalConVariosIva.ts'), 'utf8');
  const resto = /REMEDIO_DESCUENTO_GLOBAL_VARIOS_IVA =\s*'([^']+)'/.exec(l2);
  assert.ok(resto, '🔴 CIEGO: no encuentro la frase del servidor');
  assert.equal(FRASES.descuento_global_varios_iva, `No se puede facturar: ${resto[1]}`);
});

test('SCRUM-1233t · «Facturado en F-…» lleva a esa factura', async () => {
  const m = await montar(fuera('facturado', { documento: FACTURA }));
  assert.deepEqual(leer(filaDe(m)), ['Presupuesto #18', 'Facturado en F-2026-0007']);
  const [enlace] = botones(filaDe(m), 'Facturado en F-2026-0007');
  assert.ok(enlace, '🔴 no es un enlace');
  enlace.click();
  assert.deepEqual(structuredClone(m.visitas), [['invoice-detail', { invoiceId: 5 }]]);
});

test('SCRUM-1233t · 🔴 con la factura anulada lo dice, y sigue llevando a ella', async () => {
  const m = await montar(fuera('facturado', { documento: { ...FACTURA, anulada: true } }));
  assert.deepEqual(leer(filaDe(m)), ['Presupuesto #18', 'Facturado en F-2026-0007 (anulada)']);
  assert.equal(casillaDe(filaDe(m)), undefined, '🔴 la fila lleva casilla');
  const [enlace] = botones(filaDe(m), 'Facturado en F-2026-0007 (anulada)');
  assert.ok(enlace, '🔴 no es un enlace');
  enlace.click();
  assert.deepEqual(structuredClone(m.visitas), [['invoice-detail', { invoiceId: 5 }]]);
});

test('SCRUM-1233t · 🔴 el parte facturado en una anulada dice lo mismo, en las dos pantallas', async () => {
  const parte = (documento) => [{ id: 9, numero: 'PT-2026-019', fecha: '2026-12-03T08:00:00Z', nLineas: 1, seleccionable: false, motivo: 'facturado', documento,
    lineas: [L('Sellado', 1, 40, 0.21)], base: 40, total: 48.4, ivaPorTipo: [{ tipo: 21, base: 40, cuota: 8.4 }] }];
  for (const modo of ['factura', 'presupuesto']) {
    for (const [documento, frase] of [[{ ...FACTURA, anulada: true }, 'Facturado en F-2026-0007 (anulada)'], [FACTURA, 'Facturado en F-2026-0007']]) {
      const m = await montar(null, { modo, partes: parte(documento) });
      const enlaces = todos(m.seleccion).filter((n) => n.tagName === 'BUTTON' && texto(n).startsWith('Facturado en'));
      assert.deepEqual(enlaces.map(texto), [frase], modo);
      enlaces[0].click();
      assert.deepEqual(structuredClone(m.visitas), [['invoice-detail', { invoiceId: 5 }]], modo);
    }
  }
});

test('SCRUM-1233t · 🔴 un motivo vacío o desconocido dice la frase general, nunca el código', async () => {
  for (const motivo of [undefined, null, '', 'motivo_que_no_existe', 'constructor', 'sin_firmar', 'facturado']) {
    assert.deepEqual(leer(filaDe(await montar(fuera(motivo)))), ['Presupuesto #18', GENERAL], String(motivo));
  }
});

test('SCRUM-1233t · 🔴 la fila no cambia ni el total ni lo que se manda al servidor', async () => {
  const emision = async (presupuesto) => {
    const m = await montar(presupuesto);
    const antes = [pieDe(m.seleccion), abrirDe(m.seleccion).disabled];
    const ed = await abrirYEmitir(m, { marcarParte: true });
    emitirDelEditor(ed).disparar('click');
    await esperar();
    await respirar();
    const posts = postsAFacturar(m.llamadas);
    assert.equal(posts.length, 1, '🔴 CIEGO: no se llegó a emitir una vez');
    return { antes, pie: pieDe(m.seleccion), url: posts[0].u, cuerpo: posts[0].cuerpo };
  };
  const sin = await emision(null);
  assert.deepEqual(sin.cuerpo.parteIds, [1], '🔴 CIEGO: el control no manda el parte');
  for (const p of [fuera('por_tramos'), fuera('facturado', { documento: FACTURA }), fuera('facturado', { documento: { ...FACTURA, anulada: true } }), fuera('raro')]) {
    assert.deepEqual(await emision(p), sin, p.motivo);
  }
});

test('SCRUM-1233t · CONTROL: si se puede facturar, o es la pantalla del presupuesto, la fila no sale', async () => {
  assert.equal(filaDe(await montar(PRESUPUESTO())), undefined, '🔴 se puede facturar y dice que no');
  assert.equal(filaDe(await montar(null)), undefined, 'sin presupuesto no hay fila');
  assert.equal(filaDe(await montar(fuera('por_tramos'), { modo: 'presupuesto' })), undefined, '🔴 sale al hacer un presupuesto');
});
