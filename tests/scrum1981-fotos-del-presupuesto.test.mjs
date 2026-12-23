// SCRUM-1981 (a) · FOTOS EN EL PRESUPUESTO — añadirlas y quitarlas mientras no está aceptado.
//
// Literal del fundador (8-dic): «otra cosa que no tenemos es poder añadir fotos a una factura o a un
// presupuesto». Sin ALTER: `attachments` es polimórfico (`entityType: 'quote'`).
//
//   ① DOMINIO: aceptado = congelado; el tope (10) es el de su frase firmada (c.23308).
//   ② RUTAS (lectura del fuente, como SCRUM-203: sin instrumentar): fichero propio, sin la emisión; las tres
//      pasan por la puerta de la ficha y quedan atadas a merchant + 'quote' + ESTE presupuesto; el aceptado,
//      409 antes de escribir o borrar; montadas con `mountAdmin`.
//   ③ PANTALLA (banco de vistas): editable → «Hacer foto» + vacío; «Quitar» pregunta con la frase firmada y va
//      a la ruta del presupuesto; congelado sin fotos → nada; congelado con fotos → galería sin «Quitar».
//
// Lo que NO mide: las rutas contra un Postgres (gemelas de las del trabajo, que sí lo tienen en SCRUM-1974).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { cargarDashboard, todos } from './_banco-vistas.mjs';
import { soloCodigo } from './_solo-codigo.mjs';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DIST = pathToFileURL(path.join(RAIZ, 'dist')).href + '/';
const leer = (rel) => fs.readFileSync(path.join(RAIZ, rel), 'utf8');
const RUTAS = 'src/modules/quotes/app/routes/fotosDelPresupuesto.routes.ts';

export const MUTACIONES_QUE_ME_TUMBAN = [
  {
    fichero: 'src/modules/quotes/domain/fotosDelPresupuesto.ts',
    de: "  return status !== 'accepted';",
    a: '  return true;',
    cae: 'DOMINIO · aceptado = congelado; todo lo demás admite fotos',
  },
  {
    fichero: 'src/modules/quotes/app/routes/fotosDelPresupuesto.routes.ts',
    de: "      where: { id: fotoId, merchantId: req.merchantId, entityType: 'quote', entityId: quote.id },",
    a: '      where: { id: fotoId, merchantId: req.merchantId, entityId: quote.id },',
    cae: 'RUTAS · las tres quedan atadas a merchant + «quote» + ESTE presupuesto, tras la puerta de la ficha',
  },
  {
    fichero: 'public/dashboard/js/parteFotos.js',
    de: "          ? pintarGaleria(l, editable, false)",
    a: "          ? pintarGaleria(l, true, false)",
    cae: 'PANTALLA · congelado: sin fotos no se pinta nada; con fotos, la galería sin «Quitar» ni «Hacer foto»',
  },
];

// ═══ ① DOMINIO ════════════════════════════════════════════════════════════════════════════════
test('DOMINIO · aceptado = congelado; todo lo demás admite fotos', async () => {
  const d = await import(DIST + 'modules/quotes/domain/fotosDelPresupuesto.js');
  assert.equal(d.presupuestoAdmiteFotos('accepted'), false, '🔴 un presupuesto aceptado admite fotos');
  for (const s of ['draft', 'pending_approval', 'sent', 'rejected', null, undefined]) {
    assert.equal(d.presupuestoAdmiteFotos(s), true, `control: «${s}» admite fotos`);
  }
});

test('DOMINIO · el tope es el de su frase firmada (c.23308), letra a letra', async () => {
  const d = await import(DIST + 'modules/quotes/domain/fotosDelPresupuesto.js');
  assert.equal(d.MENSAJES_FOTOS_DEL_PRESUPUESTO.tope, 'Máximo 10 fotos por presupuesto.');
  assert.ok(d.MENSAJES_FOTOS_DEL_PRESUPUESTO.tope.includes(String(d.FOTOS_MAX_POR_PRESUPUESTO) + ' '), '🔴 el número de la frase no es el tope');
  const linea = leer('src/modules/quotes/domain/fotosDelPresupuesto.ts').split('\n').find((l) => l.includes("'Máximo 10 fotos por presupuesto.'"));
  assert.ok(linea && /APROBADO .*SCRUM-1656 comentario 23308/.test(linea), '🔴 la frase del tope sin su firma en la línea');
});

// ═══ ② RUTAS ══════════════════════════════════════════════════════════════════════════════════
test('RUTAS · fichero propio, sin la emisión de facturas, montado con mountAdmin en /admin/quotes', () => {
  const src = soloCodigo(leer(RUTAS));
  assert.ok(!/invoicing/.test(src), '🔴 las rutas de fotos del presupuesto importan algo de la facturación');
  const app = soloCodigo(leer('src/app.ts'));
  assert.ok(/mountAdmin\(app,\s*'\/admin\/quotes',\s*fotosDelPresupuestoRouter\)/.test(app), '🔴 sin montar (o sin mountAdmin)');
});

test('RUTAS · las tres quedan atadas a merchant + «quote» + ESTE presupuesto, tras la puerta de la ficha', () => {
  const src = soloCodigo(leer(RUTAS));
  assert.ok(/puedeVerElPresupuesto\(quienPideDe\(req\), id\)/.test(src), '🔴 sin la puerta de la ficha (SCRUM-1403)');
  const handlers = src.split(/router\.(?:get|post|delete)\(/).slice(1);
  assert.equal(handlers.length, 3, 'SUELO: GET, POST y DELETE');
  for (const h of handlers) assert.ok(/findPresupuesto\(req\)/.test(h), '🔴 una ruta no pasa por findPresupuesto');
  const wheres = src.match(/where: \{[^}]*\}/g) || [];
  const deAdjuntos = wheres.filter((w) => /entityType/.test(w));
  assert.ok(deAdjuntos.length >= 3, 'SUELO: lectura, recuento y borrado de adjuntos');
  for (const w of deAdjuntos) {
    assert.match(w, /merchantId/, `🔴 sin merchant: ${w}`);
    assert.match(w, /entityType: 'quote'/, `🔴 sin el tipo: ${w}`);
    assert.match(w, /entityId: quote\.id/, `🔴 sin ESTE presupuesto: ${w}`);
  }
});

test('RUTAS · con el presupuesto aceptado, 409 ANTES de escribir o borrar', () => {
  const src = soloCodigo(leer(RUTAS));
  for (const [ruta, escritura] of [["router.post('/:id/fotos'", 'attachment.create'], ["router.delete('/:id/fotos/:fotoId'", 'attachment.deleteMany']]) {
    const cuerpo = src.slice(src.indexOf(ruta));
    const candado = cuerpo.indexOf("presupuesto_congelado");
    assert.ok(candado > 0 && candado < cuerpo.indexOf(escritura), `🔴 ${ruta}: el candado no va antes de ${escritura}`);
  }
});

// ═══ ③ PANTALLA ═══════════════════════════════════════════════════════════════════════════════
const attr = (n, a) => (n && n.getAttribute ? n.getAttribute(a) : null);
const conAttr = (raiz, a, v) => todos(raiz).filter((x) => attr(x, a) !== null && (v === undefined || attr(x, a) === v));
const textoDe = (n) => todos(n).map((x) => x._texto || '').join('').replace(/\s+/g, ' ').trim();
const esperar = async (veces = 12) => { for (let i = 0; i < veces; i++) await new Promise((r) => setTimeout(r, 0)); };
const foto = (id) => ({ id, url: `/admin/attachments/${id}`, mime: 'image/jpeg', texto: null, createdAt: '2026-12-03T09:00:00.000Z' });
const URL = '/admin/quotes/11/fotos';

async function seccion(estado, rutas = {}) {
  const b = cargarDashboard(RAIZ);
  const pedidas = [];
  const pedir = async (u, o = {}) => {
    const metodo = (o.method || 'GET').toUpperCase();
    pedidas.push(`${metodo} ${u}`);
    const f = rutas[`${metodo} ${u}`];
    if (f) return f(o);
    if (metodo === 'GET' && u === URL) return estado();
    return {};
  };
  const hueco = b.ctx.document.createElement('div');
  b.ctx.document.body.appendChild(hueco);
  assert.equal(typeof b.ctx.documentoPintarFotos, 'function', 'SUELO: parteFotos.js no publica documentoPintarFotos');
  await b.ctx.documentoPintarFotos(hueco, { url: URL, rutaQuitar: (id) => `/admin/quotes/11/fotos/${id}`, apiRequest: pedir, confirmarQuitar: b.ctx.TEXTOS_FOTOS_DEL_DOCUMENTO.confirmarQuitarPresupuesto });
  await esperar();
  return { b, hueco, pedidas };
}

test('PANTALLA · la pregunta de «Quitar» es la firmada (c.23308), letra a letra y con su firma en la línea', () => {
  const b = cargarDashboard(RAIZ);
  assert.deepEqual({ ...b.ctx.TEXTOS_FOTOS_DEL_DOCUMENTO }, { confirmarQuitarPresupuesto: '¿Quitar esta foto del presupuesto?' });
  const linea = leer('public/dashboard/js/parteFotos.js').split('\n').find((l) => l.includes("'¿Quitar esta foto del presupuesto?'"));
  assert.ok(linea && /APROBADO .*SCRUM-1656 comentario 23308/.test(linea), '🔴 sin su firma en la línea');
  const vista = soloCodigo(leer('public/dashboard/js/quotesDetailView.js'));
  assert.ok(/documentoPintarFotos\(fotosHueco/.test(vista) && /\/admin\/quotes\/\$\{encodeURIComponent\(quote\.id\)\}\/fotos/.test(vista),
    '🔴 la ficha del presupuesto no pinta sus fotos');
});

test('PANTALLA · editable: «Hacer foto» y el vacío; subir manda el cuerpo de siempre y repinta', async () => {
  let estado = { editable: true, fotos: [] };
  const cuerpos = [];
  const { b, hueco, pedidas } = await seccion(() => estado, {
    [`POST ${URL}`]: (o) => { cuerpos.push(JSON.parse(o.body)); estado = { editable: true, fotos: [foto(501)] }; return { ok: true }; },
  });
  const hacer = conAttr(hueco, 'data-documento-foto-hacer', '1')[0];
  assert.ok(hacer, '🔴 un presupuesto no aceptado no ofrece «Hacer foto»');
  assert.equal(textoDe(hacer), '📷 Hacer o elegir foto', 'reutiliza el rótulo firmado del parte');
  assert.ok(textoDe(hueco).startsWith('Fotos'), 'reutiliza el título «Fotos»');
  assert.equal(conAttr(hueco, 'data-documento-fotos-vacio', '1').length, 1, 'el vacío de siempre');
  b.ctx.fotoParaGuardar = async () => 'data:image/jpeg;base64,AAAA';
  const fichero = conAttr(hueco, 'data-documento-foto-fichero', '1')[0];
  fichero.files = [{ type: 'image/jpeg', name: 'x.jpg' }];
  fichero.disparar('change');
  await esperar();
  assert.ok(pedidas.includes(`POST ${URL}`), `🔴 no subió (${pedidas.join(' · ')})`);
  assert.deepEqual(cuerpos, [{ data: 'data:image/jpeg;base64,AAAA', mime: 'image/jpeg' }]);
  assert.deepEqual(conAttr(hueco, 'data-parte-foto').map((n) => attr(n, 'data-parte-foto')), ['501'], '🔴 la foto subida no aparece');
});

test('PANTALLA · «Quitar» pregunta con la frase firmada y va a la ruta del presupuesto', async () => {
  let estado = { editable: true, fotos: [foto(501), foto(502)] };
  const { b, hueco, pedidas } = await seccion(() => estado, {
    [`DELETE ${URL}/501`]: () => { estado = { editable: true, fotos: [foto(502)] }; return estado; },
  });
  const preguntas = [];
  b.ctx.confirm = (p) => { preguntas.push(p); return true; };
  const quitar = conAttr(hueco, 'data-parte-foto-quitar', '501')[0];
  assert.ok(quitar, '🔴 sin «Quitar» en un presupuesto no aceptado');
  for (const fn of (quitar._oyentes.click || []).slice()) await fn({ target: quitar });
  await esperar();
  assert.deepEqual(preguntas, ['¿Quitar esta foto del presupuesto?']);
  assert.ok(pedidas.includes(`DELETE ${URL}/501`), `🔴 no fue a la ruta del presupuesto (${pedidas.join(' · ')})`);
  assert.deepEqual(conAttr(hueco, 'data-parte-foto').map((n) => attr(n, 'data-parte-foto')), ['502']);
});

test('PANTALLA · congelado: sin fotos no se pinta nada; con fotos, la galería sin «Quitar» ni «Hacer foto»', async () => {
  const vacio = await seccion(() => ({ editable: false, fotos: [] }));
  assert.equal(conAttr(vacio.hueco, 'data-documento-fotos').length, 0, '🔴 un aceptado sin fotos pinta la sección');
  const con = await seccion(() => ({ editable: false, fotos: [foto(601)] }));
  assert.equal(conAttr(con.hueco, 'data-parte-foto').length, 1, 'SUELO: la foto se ve');
  assert.equal(conAttr(con.hueco, 'data-parte-foto-quitar').length, 0, '🔴 un aceptado ofrece «Quitar»');
  assert.equal(conAttr(con.hueco, 'data-documento-foto-hacer').length, 0, '🔴 un aceptado ofrece «Hacer foto»');
  const fallo = await seccion(() => { throw new Error('sin red'); });
  assert.equal(conAttr(fallo.hueco, 'data-documento-fotos').length, 0, 'si la carga falla no se dice «no hay»');
});
