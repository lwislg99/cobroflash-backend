// tests/scrum1999g-detalles-de-la-ficha.test.mjs — SCRUM-1999g · tres detalles de la ficha del presupuesto en el móvil
//
// LA VÍCTIMA: el profesional que está tocando las fotos cuando su cliente acepta. El 409 no trae frase: al subir se leía
// «No se pudo subir la foto.», al quitar NADA, y al marcar la casilla que volviera a intentarlo, que no sirve.
//
// Y tres medidas del móvil: «Margen» fuera de la pantalla, el campo de etiquetas a 34 px y «Reintentar» a 32.
// QUÉ NO MIDE: los píxeles, que son del navegador (medidos a 320, 360, 390 y 1280; docs/master/SCRUM-1999.md). Aquí se
// vigila que las reglas estén, solo en el móvil, y que la ficha pinte lo que nombran.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { cargarDashboard, pintarVista, todos } from './_banco-vistas.mjs';
import { parsearReglas } from './_censo-anillo-foco.mjs';

const RAIZ = path.resolve(import.meta.dirname, '..');
const HOJA = 'public/dashboard/css/styles.css';
const FOTOS = 'public/dashboard/js/parteFotos.js';

export const MUTACIONES_QUE_ME_TUMBAN = [
  { // Al subir, vuelve a no decirse.
    fichero: 'public/dashboard/js/parteFotos.js',
    de: 'decir(subida ? fraseDelError(e) : fraseDeNoSubida(e));\n            if (seAcepto(e)) await releer();',
    a: 'decir(subida ? fraseDelError(e) : fraseDeNoSubida(e));',
    cae: 'SCRUM-1999g · ① 🔴 el cliente acepta con la ficha abierta: marcar, subir y quitar dicen lo mismo y dejan de ofrecerse',
  },
  { // Al quitar, vuelve a no decirse nada.
    fichero: 'public/dashboard/js/parteFotos.js',
    de: 'decir(fraseDelError(e));\n                if (seAcepto(e)) await releer();',
    a: 'decir(fraseDelError(e));',
    cae: 'SCRUM-1999g · ① 🔴 el cliente acepta con la ficha abierta: marcar, subir y quitar dicen lo mismo y dejan de ofrecerse',
  },
  { // Se congela la pantalla y no se dice por qué.
    fichero: 'public/dashboard/js/parteFotos.js',
    de: 'decir(TEXTOS_FOTOS_EN_EL_PDF.aceptado);',
    a: 'void 0;',
    cae: 'SCRUM-1999g · ① 🔴 el cliente acepta con la ficha abierta: marcar, subir y quitar dicen lo mismo y dejan de ofrecerse',
  },
  { // Se afirma que ha aceptado por cualquier fallo.
    fichero: 'public/dashboard/js/parteFotos.js',
    de: "e.data.error === 'presupuesto_congelado');",
    a: 'e.data.error);',
    cae: 'SCRUM-1999g · ② otro fallo sigue diciendo lo suyo y no vuelve a preguntar',
  },
  { // Las tres tarjetas vuelven a ir en fila en el móvil.
    fichero: 'public/dashboard/css/styles.css',
    de: '  .margin-grid { grid-template-columns: minmax(0, 1fr); }\n',
    a: '',
    cae: 'SCRUM-1999g · ③ 🔴 en el móvil las tarjetas de margen van una por renglón; en escritorio siguen las tres en fila',
  },
  { // El campo de etiquetas, también en escritorio.
    fichero: 'public/dashboard/css/styles.css',
    de: '@media (max-width: 768px) { .presupuesto-ficha .detail-section > .input { min-height: 44px; } }',
    a: '.presupuesto-ficha .detail-section > .input { min-height: 44px; }',
    cae: 'SCRUM-1999g · ④ 🔴 en el móvil, 44 px para el campo de etiquetas y para «Reintentar»; el escritorio no cambia',
  },
  { // «Reintentar» vuelve a 32.
    fichero: 'public/dashboard/css/styles.css',
    de: '@media (max-width: 768px) { .state-error .state-error-retry { min-height: 44px; } }',
    a: '',
    cae: 'SCRUM-1999g · ④ 🔴 en el móvil, 44 px para el campo de etiquetas y para «Reintentar»; el escritorio no cambia',
  },
];

const FRASE = 'Tu cliente ya ha aceptado este presupuesto: las fotos ya no se pueden cambiar.';
const URL = '/admin/quotes/11/fotos';
const attr = (n, a) => (n && n.getAttribute ? n.getAttribute(a) : null);
const conAttr = (raiz, a, v = '1') => todos(raiz).filter((x) => attr(x, a) === v);
const clases = (n) => String(n.className || '').split(/\s+/);
const textoDe = (n) => todos(n).map((x) => x._texto || '').join('').replace(/\s+/g, ' ').trim();
const esperar = async () => { for (let i = 0; i < 15; i++) await new Promise((r) => setTimeout(r, 0)); };

/** La ficha del presupuesto 11 con una foto. Todo lo que no sea leer las fotos contesta `error`; con `acepta`, además queda aceptado. */
async function ficha(error, acepta) {
  const b = cargarDashboard(RAIZ);
  const estado = { editable: true, enElPdf: false, valenParaElPdf: true, fotos: [{ id: 501, url: '/admin/attachments/501', mime: 'image/jpeg', texto: null, createdAt: '2026-12-03T09:00:00.000Z' }] };
  const pedidas = [];
  const quote = {
    id: 11, number: 11, quoteNumber: 11, revision: 0, numeroConRevision: '11', revisiones: [], vigenteId: 11, status: 'sent',
    total: '121.00', currency: 'EUR', lines: [{ concept: 'ZZ', qty: 1, price: 100, tax: 0.21 }], createdAt: '2026-12-08T10:00:00Z', updatedAt: '2026-12-08T10:00:00Z',
    customer: { id: 1, name: 'ZZCLIENTE', phone: '34000000001' }, merchant: { id: 1, name: 'ZZ', defaultCurrency: 'EUR' }, charge: null, invoices: [], billingPlan: [],
    nextStage: null, asignados: [], albaranOrigen: { elegible: false }, decision: { acceptedAt: null, rejectedAt: null, paymentTerms: 'MANUAL' },
  };
  const contestar = async (u, o = {}) => {
    const metodo = String((o && o.method) || 'GET').toUpperCase();
    if (u.startsWith(URL)) {
      pedidas.push(`${metodo} ${u.slice(URL.length)}`);
      if (metodo === 'GET') return { ...estado, fotos: [...estado.fotos] };
      if (acepta) estado.editable = false;
      throw error;
    }
    return u === '/admin/quotes/11' ? quote : [];
  };
  b.ctx.apiRequest = contestar;
  b.ctx.fetch = async (u, o) => ({ ok: true, status: 200, json: async () => contestar(String(u), o) });
  b.ctx.confirm = () => true;
  b.ctx.fotoParaGuardar = async () => 'data:image/jpeg;base64,AAAA';
  const r = await pintarVista(b, 'renderQuoteDetailView', 11);
  assert.equal(r.error, null, `🔴 CIEGO: la ficha revienta: ${r.error && r.error.message}`);
  await esperar();
  const uno = (a, v) => conAttr(r.contenedor, a, v)[0];
  return { nodos: todos(r.contenedor), uno, pedidas, aviso: () => { const a = uno('data-documento-fotos-aviso'); return a.hidden ? '' : textoDe(a); } };
}
const rechazo = (status, data) => Object.assign(new Error(`HTTP ${status}`), { status, data });
const HACER = {
  marcar: (f) => { const c = f.uno('data-documento-fotos-pdf'); c.checked = true; c.disparar('change'); },
  subir: (f) => { const i = f.uno('data-documento-foto-fichero'); i.files = [{ type: 'image/jpeg', name: 'x.jpg' }]; i.disparar('change'); },
  quitar: (f) => f.uno('data-parte-foto-quitar', '501').disparar('click'),
};

test('SCRUM-1999g · ① 🔴 el cliente acepta con la ficha abierta: marcar, subir y quitar dicen lo mismo y dejan de ofrecerse', async () => {
  for (const [que, hacer] of Object.entries(HACER)) {
    const f = await ficha(rechazo(409, { error: 'presupuesto_congelado' }), true);
    assert.ok(f.uno('data-parte-foto-quitar', '501'), '🔴 CIEGO: no había «Quitar» que perder');
    hacer(f);
    await esperar();
    assert.equal(f.pedidas.filter((p) => !p.startsWith('GET')).length, 1, `🔴 CIEGO: ${que} no llegó al servidor`);
    assert.equal(f.aviso(), FRASE, que);
    assert.ok(f.uno('data-parte-foto', '501'), `🔴 ${que}: la foto desaparece de la ficha`);
    assert.deepEqual([f.uno('data-documento-foto-hacer').hidden, f.uno('data-documento-fotos-pdf-caja').hidden, f.uno('data-parte-foto-quitar', '501')],
      [true, true, undefined], `🔴 ${que}: se sigue ofreciendo lo que el servidor rechaza`);
  }
});

test('SCRUM-1999g · ② otro fallo sigue diciendo lo suyo y no vuelve a preguntar', async () => {
  const TOPE = 'ZZ el servidor dice por qué';
  for (const que of ['subir', 'quitar']) {
    const f = await ficha(rechazo(409, { error: 'max_fotos', message: TOPE }), false);
    HACER[que](f);
    await esperar();
    assert.equal(f.aviso(), TOPE, que);
    assert.equal(f.pedidas.filter((p) => p.startsWith('GET')).length, 1, `🔴 ${que}: pregunta otra vez sin motivo`);
    assert.equal(f.uno('data-documento-foto-hacer').hidden, false);
  }
});

test('SCRUM-1999g · ②b el texto es el firmado, con su firma en la línea', () => {
  const linea = fs.readFileSync(path.join(RAIZ, FOTOS), 'utf8').split('\n').find((l) => l.includes(`'${FRASE}'`));
  assert.ok(linea && /APROBADO .*SCRUM-1656 comentario 24930/.test(linea), '🔴 sin su firma en la línea');
});

const REGLAS = parsearReglas(fs.readFileSync(path.join(RAIZ, HOJA), 'utf8'));
/** Lo que declara ese selector exacto a ese ancho; gana la última que aplica. */
const declara = (selector, prop, ancho) => REGLAS
  .filter((r) => r.selectores.some((s) => s.trim() === selector) && r.decls.has(prop))
  .filter((r) => r.medias.every((m) => { const x = /max-width:\s*(\d+)px/.exec(m); assert.ok(x, `🔴 CIEGO: no sé leer «${m}»`); return ancho <= Number(x[1]); }))
  .map((r) => r.decls.get(prop)).at(-1);

test('SCRUM-1999g · ③ 🔴 en el móvil las tarjetas de margen van una por renglón; en escritorio siguen las tres en fila', () => {
  for (const ancho of [320, 390, 640]) assert.equal(declara('.margin-grid', 'grid-template-columns', ancho), 'minmax(0, 1fr)', `a ${ancho}`);
  assert.equal(declara('.margin-tile', 'display', 390), 'flex');
  for (const ancho of [641, 1280]) assert.equal(declara('.margin-grid', 'grid-template-columns', ancho), 'repeat(3, 1fr)', `a ${ancho}`);
});

test('SCRUM-1999g · ④ 🔴 en el móvil, 44 px para el campo de etiquetas y para «Reintentar»; el escritorio no cambia', async () => {
  for (const s of ['.presupuesto-ficha .detail-section > .input', '.state-error .state-error-retry']) {
    assert.equal(declara(s, 'min-height', 390), '44px', s);
    assert.equal(declara(s, 'min-height', 1280), undefined, `🔴 ${s}: el escritorio ha cambiado`);
  }
  // Y la ficha pinta el campo donde la regla lo nombra: hijo directo de su sección, dentro de `.presupuesto-ficha`.
  const { nodos } = await ficha(null, false);
  const pagina = nodos.find((n) => clases(n).includes('presupuesto-ficha'));
  const secciones = todos(pagina).filter((n) => clases(n).includes('detail-section'));
  assert.ok(secciones.some((s) => [...s.children].some((n) => n.tagName === 'INPUT' && clases(n).includes('input'))),
    '🔴 el campo de etiquetas ya no está donde la regla lo busca: vuelve a 34 px');
});
