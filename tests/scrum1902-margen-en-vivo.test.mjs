// tests/scrum1902-margen-en-vivo.test.mjs — SCRUM-1902 · EL MARGEN EN VIVO del editor (solo el dueño).
//
// Plan aprobado (SCRUM-1656 c.23145, uso nº37) y singular (uso nº39):
//   · «Costes {X} · Documento {Y} · Margen {Z}%» y «faltan costes en {N} líneas» (N=1: «falta el coste en 1 línea»);
//   · Costes = Σ(costeUnitario × cantidad) · Documento = base SIN IVA con descuentos (`totalesConDescuento`);
//   · cifras del MISMO recorrido de `recalcTotals`, con las funciones puras de `quoteMargen.js`;
//   · semáforo ROJO <0 % · ÁMBAR 0–15 % · VERDE ≥15 %; con costes que faltan, SIN color (nº39: fail-closed);
//   · sin base del documento (>0), no hay panel;
//   · JAMÁS en el PDF, ni en la vista previa del cliente, ni en el payload, ni para el técnico.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { cargarDashboard, pintarVista, todos } from './_banco-vistas.mjs';
import { extraerTextoPdf, vecesEnPdf } from './_texto-del-pdf.mjs';

const RAIZ = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');

// Las corre el meta-guard (SCRUM-1387); a mano: docs/master/evidencias/SCRUM-1902/mutaciones.mjs.
// Cada campo, LITERAL: el lector no resuelve constantes.
export const MUTACIONES_QUE_ME_TUMBAN = [
  { // M1 · el panel deja de oír el coste: ya no es «en vivo».
    fichero: 'public/dashboard/js/quotesView.js',
    de: '    costeInput.addEventListener("input", onChange);\n',
    a: '\n',
    cae: 'SCRUM-1902 · 🔴 el dueño ve el margen EN VIVO: cifras, aviso del coste que falta y semáforo',
  },
  { // M2 · el panel cuelga de la vista previa del cliente.
    fichero: 'public/dashboard/js/quotesView.js',
    de: '    leftCard.appendChild(margenBox);\n  }',
    a: '    previewBox.appendChild(margenBox);\n  }',
    cae: 'SCRUM-1902 · 🔴 JAMÁS en la vista previa del cliente («Así lo verá el cliente»)',
  },
  { // M3 · el panel para cualquier rol.
    fichero: 'public/dashboard/js/quotesView.js',
    de: 'const veMargenEnVivo = !esDocumentoSuelto\n    && typeof window.puedeVerEconomia === \'function\' && window.puedeVerEconomia(window.appUserRole);',
    a: 'const veMargenEnVivo = !esDocumentoSuelto;',
    cae: 'SCRUM-1902 · 🔴 el TÉCNICO no lo ve: ni panel, ni las palabras',
  },
  { // M4 · una línea sin coste cuenta como cero.
    fichero: 'public/dashboard/js/quoteMargen.js',
    de: "if (crudo === '') return { coste: 0, conocido: false };",
    a: "if (crudo === '') return { coste: 0, conocido: true };",
    cae: 'SCRUM-1902 · 🔴 el coste de una línea: Σ coste × cantidad; vacío o ilegible NO es cero',
  },
  { // M5 · color con costes que faltan.
    fichero: 'public/dashboard/js/quoteMargen.js',
    de: 'tono: faltan > 0 ? null : tonoDelMargen(margenPct)',
    a: 'tono: tonoDelMargen(margenPct)',
    cae: 'SCRUM-1902 · 🔴 el margen: % sobre el documento; con costes que faltan, SIN color; sin base, NADA',
  },
];

const texto = (n) => String((n && n.textContent) || '').trim();
// En el banco, el `textContent` de un padre NO suma el de sus hijos: se lee el subárbol.
// `fmtMoneyEs` separa la cifra del «€» con un espacio DURO (Intl es-ES): se normaliza para comparar.
const textoDe = (n) => todos(n).map(texto).filter(Boolean).join(' ').replace(/[  ]/g, ' ');
const esperar = async (veces = 6) => { for (let i = 0; i < veces; i++) await new Promise((r) => setTimeout(r, 0)); };
const fmt = (n) => n.toFixed(2).replace('.', ',') + ' €';

// ═══ LAS FUNCIONES PURAS (quoteMargen.js) ════════════════════════════════════════════════════════
function puras() {
  const g = {};
  const src = fs.readFileSync(path.join(RAIZ, 'public/dashboard/js/quoteMargen.js'), 'utf8');
  // eslint-disable-next-line no-new-func
  new Function('window', 'globalThis', src)(g, g);
  return g;
}

test('SCRUM-1902 · 🔴 el coste de una línea: Σ coste × cantidad; vacío o ilegible NO es cero', () => {
  const p = puras();
  assert.equal(typeof p.costeDeLineaEnVivo, 'function', '🔴 falta `costeDeLineaEnVivo` en quoteMargen.js');
  assert.deepEqual(p.costeDeLineaEnVivo({ qtyRaw: '2', costeRaw: '30' }), { coste: 60, conocido: true });
  assert.deepEqual(p.costeDeLineaEnVivo({ qtyRaw: '1,5', costeRaw: '10,5' }), { coste: 15.75, conocido: true });
  assert.deepEqual(p.costeDeLineaEnVivo({ qtyRaw: '3', costeRaw: '0' }), { coste: 0, conocido: true }, 'un 0 escrito ES un coste');
  for (const crudo of ['', '  ', null, undefined, 'abc', '-4']) {
    assert.equal(p.costeDeLineaEnVivo({ qtyRaw: '2', costeRaw: crudo }).conocido, false, `🔴 «${crudo}» se toma por coste`);
  }
});

test('SCRUM-1902 · 🔴 el semáforo: ROJO <0 · ÁMBAR 0–15 · VERDE ≥15 (constante con nombre, nº37 c.23145)', () => {
  const p = puras();
  assert.ok(p.UMBRALES_MARGEN_EN_VIVO_N37_C23145, '🔴 los umbrales no viven en una constante con nombre que cite la firma');
  assert.deepEqual({ ...p.UMBRALES_MARGEN_EN_VIVO_N37_C23145 }, { rojoPorDebajoDe: 0, verdeDesde: 15 });
  const casos = [[-30, 'rojo'], [-1, 'rojo'], [0, 'ambar'], [7, 'ambar'], [14, 'ambar'], [15, 'verde'], [60, 'verde']];
  for (const [pct, tono] of casos) assert.equal(p.tonoDelMargen(pct), tono, `${pct} %`);
});

test('SCRUM-1902 · 🔴 el margen: % sobre el documento; con costes que faltan, SIN color; sin base, NADA', () => {
  const p = puras();
  const m = p.margenEnVivo({ costes: 60, documento: 100, faltan: 0 });
  assert.deepEqual({ ...m }, { costes: 60, documento: 100, faltan: 0, margenPct: 40, tono: 'verde' });
  assert.equal(p.margenEnVivo({ costes: 110, documento: 100, faltan: 0 }).tono, 'rojo');
  assert.equal(p.margenEnVivo({ costes: 90, documento: 100, faltan: 0 }).tono, 'ambar');
  // El color sale de la cifra QUE SE LEE: 14,6 % se lee «15%» y se pinta verde, no ámbar.
  const redondo = p.margenEnVivo({ costes: 85.4, documento: 100, faltan: 0 });
  assert.equal(redondo.margenPct, 15); assert.equal(redondo.tono, 'verde');
  assert.equal(p.margenEnVivo({ costes: 60, documento: 100, faltan: 1 }).tono, null, '🔴 se pinta color con un coste que falta (nº39)');
  assert.equal(p.margenEnVivo({ costes: 60, documento: 0, faltan: 0 }), null, '🔴 sin base hay panel');
  assert.equal(p.margenEnVivo({ costes: 0, documento: -5, faltan: 2 }), null);
});

test('SCRUM-1902 · 🔴 los literales firmados (nº37) y el singular (nº39)', () => {
  const p = puras();
  const t0 = p.textosMargenEnVivo(p.margenEnVivo({ costes: 60, documento: 100, faltan: 0 }), fmt);
  assert.equal(t0.resumen, 'Costes 60,00 € · Documento 100,00 € · Margen 40%');
  assert.equal(t0.aviso, null);
  const t1 = p.textosMargenEnVivo(p.margenEnVivo({ costes: 60, documento: 100, faltan: 1 }), fmt);
  assert.equal(t1.aviso, 'falta el coste en 1 línea', '🔴 el singular firmado nº39');
  const t3 = p.textosMargenEnVivo(p.margenEnVivo({ costes: 60, documento: 100, faltan: 3 }), fmt);
  assert.equal(t3.aviso, 'faltan costes en 3 líneas');
  const neg = p.textosMargenEnVivo(p.margenEnVivo({ costes: 125, documento: 100, faltan: 0 }), fmt);
  assert.equal(neg.resumen, 'Costes 125,00 € · Documento 100,00 € · Margen -25%');
});

// ═══ EL EDITOR (banco con la pantalla REAL) ═══════════════════════════════════════════════════════
async function editor({ rol = 'admin', lines = [{ concept: 'Mano de obra', qty: 2, price: 45 }] } = {}) {
  const posts = [];
  const red = {
    navigator: { userAgent: 'banco', language: 'es-ES', onLine: true, serviceWorker: { register: async () => ({}) } },
    fetch: async (url, opts) => {
      const u = String(url);
      const metodo = (opts && opts.method) || 'GET';
      let cuerpo = {};
      if (/\/admin\/customers/.test(u)) cuerpo = [{ id: 3, name: 'Sr. Ruiz', email: 'r@x.es', phone: '34000111222', mobile: null }];
      else if (/\/admin\/merchant$/.test(u)) cuerpo = { id: 1, name: 'Taller', defaultCurrency: 'EUR', clausulasPresupuesto: [] };
      else if (/\/quote\/create/.test(u) && metodo === 'POST') {
        posts.push(String(opts.body));
        cuerpo = { id: 99, number: 'P-2026-0003', status: 'draft' };
      } else if (/\/admin\/quotes\/\d+$/.test(u)) cuerpo = { id: 99, pdfUrl: '/pdf/99.pdf' };
      return { ok: true, status: 200, headers: { get: () => 'application/json' }, json: async () => cuerpo, text: async () => '' };
    },
  };
  const b = cargarDashboard(RAIZ, { red });
  b.ctx.appMerchantId = 1;
  b.ctx.appUserRole = rol;
  b.ctx.renderAppView = () => {};
  const r = await pintarVista(b, 'renderQuotesView', { name: 'x', currency: 'EUR', lines });
  assert.equal(r.error, null, `🔴 SUELO: el editor no monta: ${r.error && r.error.message}`);
  await esperar(12);
  return { b, r, posts };
}
const panelMargen = (r) => todos(r.contenedor).find((n) => n.dataset && n.dataset.panel === 'margen-en-vivo');
const filas = (r) => todos(r.contenedor).filter((n) => n.className === 'quote-line');
// La casilla «Coste» vive en la hoja de ajustes de la línea (`ajustesCampos`), no en la fila: se
// busca en todo el documento, una por línea, en el orden de las líneas.
const costes = (b) => todos(b.ctx.document.body).filter((n) => n.tagName === 'INPUT' && n.parentNode
  && /quote-line__coste/.test(String(n.parentNode.className || '')));

test('SCRUM-1902 · 🔴 el dueño ve el margen EN VIVO: cifras, aviso del coste que falta y semáforo', async () => {
  const { b, r } = await editor({
    lines: [
      { concept: 'Mano de obra', qty: 2, price: 45 },
      { concept: 'Codo PVC', qty: 4, price: 5, costeUnitario: 2 },
    ],
  });
  const panel = panelMargen(r);
  assert.ok(panel && !panel.hidden, '🔴 no hay panel del margen para el dueño');
  // Documento = 2×45 + 4×5 = 110 (sin IVA). Costes = 4×2 = 8. Margen = 102/110 = 92,7 → 93 %.
  const t = textoDe(panel);
  assert.ok(t.includes('Costes 8,00 € · Documento 110,00 € · Margen 93%'), `🔴 cifras (${t})`);
  assert.ok(t.includes('falta el coste en 1 línea'), `🔴 la línea sin coste se cuenta como coste cero (${t})`);
  assert.equal(panel.dataset.tono, 'sin-tono', '🔴 con un coste que falta se pinta color');
  // Se escribe el coste que faltaba: el panel se rehace en el MISMO recalcTotals, sin aviso y con color.
  // Se abre la hoja de ajustes de la PRIMERA línea, como lo haría el dueño, y ahí está su «Coste».
  const ajustes = todos(filas(r)[0]).find((n) => n.tagName === 'BUTTON' && /quote-line__ajustes/.test(String(n.className || '')));
  assert.ok(ajustes, 'SUELO: la primera línea no tiene botón de ajustes');
  ajustes.disparar('click');
  await esperar();
  const cs = costes(b);
  assert.equal(cs.length, 1, `SUELO: no encuentro la casilla «Coste» en la hoja abierta (${cs.length})`);
  assert.equal(String(cs[0].value), '', 'SUELO: la hoja abierta no es la de «Mano de obra» (sin coste)');
  const coste = cs[0];
  coste.value = '50'; coste.disparar('input');
  await esperar();
  const t2 = textoDe(panelMargen(r));
  // Costes = 2×50 + 8 = 108 → (110-108)/110 = 1,8 → 2 % → ámbar.
  assert.ok(t2.includes('Costes 108,00 € · Documento 110,00 € · Margen 2%'), `🔴 teclear el coste no rehace el margen (${t2})`);
  assert.ok(!t2.includes('falta'), '🔴 el aviso sigue con todos los costes puestos');
  assert.equal(panelMargen(r).dataset.tono, 'ambar');
  coste.value = '60'; coste.disparar('input'); await esperar();
  assert.equal(panelMargen(r).dataset.tono, 'rojo', '🔴 un margen negativo no sale en rojo');
});

test('SCRUM-1902 · el Documento es la base CON descuentos de la línea (la cuenta de `totalesConDescuento`)', async () => {
  const { r } = await editor({ lines: [{ concept: 'Termo', qty: 1, price: 200, dto: 10, costeUnitario: 150 }] });
  const t = textoDe(panelMargen(r));
  // 200 − 10 % = 180 de base. (180 − 150) / 180 = 16,7 → 17 % → verde.
  assert.ok(t.includes('Costes 150,00 € · Documento 180,00 € · Margen 17%'), `🔴 el documento no lleva el descuento (${t})`);
  assert.equal(panelMargen(r).dataset.tono, 'verde');
});

test('SCRUM-1902 · sin base del documento (todo en blanco) NO hay panel', async () => {
  const { r } = await editor({ lines: [{ concept: '', qty: 1, price: '' }] });
  const panel = panelMargen(r);
  assert.ok(!panel || panel.hidden, '🔴 hay panel sin base del documento');
});

test('SCRUM-1902 · 🔴 el TÉCNICO no lo ve: ni panel, ni las palabras', async () => {
  const { r } = await editor({ rol: 'tecnico', lines: [{ concept: 'Codo', qty: 4, price: 5, costeUnitario: 2 }] });
  assert.equal(panelMargen(r), undefined, '🔴 el técnico tiene panel del margen');
  const t = textoDe(r.contenedor);
  for (const p of ['Costes ', 'Margen ', 'falta el coste', 'faltan costes']) assert.ok(!t.includes(p), `🔴 el técnico lee «${p}»`);
  // Control positivo del mismo instrumento: el dueño, con las mismas líneas, SÍ lo lee.
  const dueno = await editor({ lines: [{ concept: 'Codo', qty: 4, price: 5, costeUnitario: 2 }] });
  assert.ok(textoDe(dueno.r.contenedor).includes('Margen '), 'SUELO: el instrumento no ve el margen ni en el dueño');
});

test('SCRUM-1902 · 🔴 JAMÁS en la vista previa del cliente («Así lo verá el cliente»)', async () => {
  const { r } = await editor({ lines: [{ concept: 'Codo', qty: 4, price: 5, costeUnitario: 2 }] });
  const vista = todos(r.contenedor).find((n) => /(^| )quote-preview( |$)/.test(String(n.className || '')));
  assert.ok(vista, 'SUELO: no encuentro la vista previa');
  const t = textoDe(vista);
  assert.ok(t.includes('Codo'), 'SUELO: la vista previa no pinta ni la línea (instrumento ciego)');
  for (const p of ['Costes ', 'Margen ', 'falta el coste', 'faltan costes']) assert.ok(!t.includes(p), `🔴 la vista previa del cliente dice «${p}»`);
  assert.equal(todos(vista).find((n) => n.dataset && n.dataset.panel === 'margen-en-vivo'), undefined, '🔴 el panel cuelga de la vista previa');
});

test('SCRUM-1902 · 🔴 JAMÁS en el payload: el POST lleva las líneas, no el margen', async () => {
  const { r, posts } = await editor({ lines: [{ concept: 'Codo', qty: 4, price: 5, costeUnitario: 2 }] });
  assert.ok(panelMargen(r), 'SUELO: sin panel, esta prueba no probaría nada');
  const n = todos(r.contenedor);
  const sel = n.find((x) => x.tagName === 'SELECT' && x.name === 'customer_id');
  if (sel && !sel.value) { sel.value = '3'; sel.disparar('change'); }
  const generar = n.find((x) => x.tagName === 'BUTTON' && /^Generar/.test(texto(x)));
  assert.ok(generar, 'SUELO: no hay «Generar»');
  generar.disparar('click');
  await esperar(20);
  assert.equal(posts.length, 1, 'SUELO: no llegó el POST /quote/create');
  const cuerpo = posts[0];
  assert.ok(cuerpo.includes('"costeUnitario":2'), 'SUELO: el coste de la línea viaja (lo que SÍ debe ir)');
  for (const p of ['margen', 'Margen', 'Costes', 'Documento ', 'falta el coste', 'faltan costes', 'tono']) {
    assert.ok(!cuerpo.includes(p), `🔴 el payload lleva «${p}»: ${cuerpo}`);
  }
});

test('SCRUM-1902 · 🔴 JAMÁS en el PDF del presupuesto (con líneas que SÍ llevan coste)', async () => {
  const { generateQuotePdf } = await import('../dist/lib/pdf.js');
  const { outPath } = await generateQuotePdf({
    quoteId: 19020,
    merchant: { name: 'QA Fontanería', legalName: 'QA SL', taxId: 'B00000000' },
    customer: { name: 'Cliente QA' },
    currency: 'EUR', total: '24.20',
    lines: [{ concept: 'Codo PVC', qty: 4, price: 5, tax: 0.21, costeUnitario: 2 }],
  });
  let buf;
  try { buf = fs.readFileSync(outPath); } finally { fs.rmSync(outPath, { force: true }); }
  const t = extraerTextoPdf(buf).texto;
  assert.ok(vecesEnPdf(t, 'Codo PVC') > 0, 'SUELO: el lector no ve ni el concepto');
  for (const p of ['Costes', 'Margen', 'falta el coste', 'faltan costes', '60%']) {
    assert.equal(vecesEnPdf(t, p), 0, `🔴 el PDF dice «${p}»`);
  }
});
