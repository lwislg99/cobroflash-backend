// tests/scrum1999f-la-casilla-de-las-fotos-en-el-pdf.test.mjs — SCRUM-1999, mitad de pantalla (S2)
//
// LA VÍCTIMA: el profesional que cree que su cliente verá las fotos en el PDF y no las ve, o al revés. La casilla
// dice SIEMPRE lo que hay guardado en el servidor: si éste dice que no, vuelve a su sitio y se lee por qué.
//
// Y la foto de obra que el PDF no sabe pintar: si el navegador la abre, sale como JPEG; si no, se dice y no se sube.
//
// La vista REAL en el banco, con la red doblada. QUÉ NO MIDE: el servidor ni el PDF (scrum1999-…), el peso con
// fotos de un móvil de verdad, ni que el lienzo de un navegador codifique: aquí es de mentira.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { cargarDashboard, pintarVista, todos } from './_banco-vistas.mjs';

const RAIZ = path.resolve(import.meta.dirname, '..');

export const MUTACIONES_QUE_ME_TUMBAN = [
  { // El fallo deja la casilla como la dejó el dedo, no como está guardada.
    fichero: 'public/dashboard/js/parteFotos.js',
    de: 'casilla.checked = marcada;',
    a: 'void marcada;',
    cae: 'SCRUM-1999f · ③ 🔴 si el servidor dice que no, se lee su frase y la casilla vuelve a su sitio',
  },
  { // Sin fotos se ve.
    fichero: 'public/dashboard/js/parteFotos.js',
    de: 'cajaPdf.hidden = !editable || (!actuales.length && !marcada);',
    a: 'cajaPdf.hidden = !editable;',
    cae: 'SCRUM-1999f · ② 🔴 sin fotos la casilla no se ve; al subir la primera, sí',
  },
  { // Puesta y sin fotos ya no se puede quitar.
    fichero: 'public/dashboard/js/parteFotos.js',
    de: 'cajaPdf.hidden = !editable || (!actuales.length && !marcada);',
    a: 'cajaPdf.hidden = !editable || !actuales.length;',
    cae: 'SCRUM-1999f · ②b puesta y sin fotos se puede quitar, y quitada ya no se ve',
  },
  { // Congelado se ve.
    fichero: 'public/dashboard/js/parteFotos.js',
    de: 'cajaPdf.hidden = !editable || (!actuales.length && !marcada);',
    a: 'cajaPdf.hidden = !actuales.length && !marcada;',
    cae: 'SCRUM-1999f · ④ 🔴 aceptado: la casilla no se ve, esté como esté',
  },
  { // Tras un fallo no se pregunta cómo está: se afirma que no se ha guardado.
    fichero: 'public/dashboard/js/parteFotos.js',
    de: 'try { ahora = await pedir(url); } catch (_)',
    a: 'try { ahora = null; } catch (_)',
    cae: 'SCRUM-1999f · ③c 🔴 si falla, manda lo que diga el servidor: guardada sin respuesta, o aceptado entretanto',
  },
  { // Se pinta apagada aunque esté puesta.
    fichero: 'public/dashboard/js/parteFotos.js',
    de: 'marcada = res.enElPdf;',
    a: 'marcada = false;',
    cae: 'SCRUM-1999f · ①b 🔴 la que ya está puesta sale puesta',
  },
  { // Manda lo contrario de lo marcado.
    fichero: 'public/dashboard/js/quotesDetailView.js',
    de: 'body: JSON.stringify({ fotos })',
    a: 'body: JSON.stringify({ fotos: !fotos })',
    cae: 'SCRUM-1999f · ① 🔴 la casilla sale apagada, y marcarla y quitarla lo guarda en SU presupuesto',
  },
  { // La WebP pequeña vuelve a subir tal cual.
    fichero: 'public/dashboard/js/expensesView.js',
    de: "const hayQueConvertir = uso === 'obra' && !esJpegOPngPorSuCabecera(original);",
    a: 'const hayQueConvertir = false;',
    cae: 'SCRUM-1999f · ⑥ 🔴 una WebP o una HEIC pequeña de obra que se abre sube como JPEG, aunque pese más',
  },
  { // Se pasa de frenada: también recomprime el justificante del gasto.
    fichero: 'public/dashboard/js/expensesView.js',
    de: "const hayQueConvertir = uso === 'obra' && !esJpegOPngPorSuCabecera(original);",
    a: 'const hayQueConvertir = !esJpegOPngPorSuCabecera(original);',
    cae: 'SCRUM-1999f · ⑦ el JPEG y el PNG pequeños y el justificante del gasto siguen subiendo tal cual',
  },
  { // Una foto de obra vuelve a no tener techo.
    fichero: 'public/dashboard/js/expensesView.js',
    de: "return uso !== 'obra' || bytesDelFichero(dataUri) <= FOTO_TECHO_DE_OBRA;",
    a: "return true;",
    cae: 'SCRUM-1999f · ⑧ 🔴 una foto de obra no pasa de 450 KB de fichero: baja la calidad y después el lado',
  },
  { // El techo de obra alcanza también al justificante del gasto.
    fichero: 'public/dashboard/js/expensesView.js',
    de: "return uso !== 'obra' || bytesDelFichero(dataUri) <= FOTO_TECHO_DE_OBRA;",
    a: "return bytesDelFichero(dataUri) <= FOTO_TECHO_DE_OBRA;",
    cae: 'SCRUM-1999f · ⑫ 🔴 el justificante del gasto no tiene ese techo: sube igual que antes',
  },
  { // Se mide el data-URI, un tercio más pesado, en vez del fichero.
    fichero: 'public/dashboard/js/expensesView.js',
    de: "return uso !== 'obra' || bytesDelFichero(dataUri) <= FOTO_TECHO_DE_OBRA;",
    a: "return uso !== 'obra' || dataUri.length <= FOTO_TECHO_DE_OBRA;",
    cae: 'SCRUM-1999f · ⑧b el techo son bytes de fichero, justos: 460.800 vale a la primera y uno más no',
  },
  { // Atajo 1: la pequeña en píxeles se manda sin mirar el techo.
    fichero: 'public/dashboard/js/expensesView.js',
    de: "if (cabe && !hayQueConvertir && Math.max(ancho, alto) <= ladoDelUso) return original;",
    a: "if (original.length <= FOTO_TECHO_DATAURI && !hayQueConvertir && Math.max(ancho, alto) <= ladoDelUso) return original;",
    cae: 'SCRUM-1999f · ⑨ 🔴 la pequeña en píxeles que pesa más del techo también se reduce; la que cabe no se toca',
  },
  { // Atajo 2: la original gana a la reducida sin mirar el techo.
    fichero: 'public/dashboard/js/expensesView.js',
    de: "if (cabeEnSuUso(uri, uso)) return (cabe && !hayQueConvertir",
    a: "if (uri.length <= FOTO_TECHO_DATAURI) return (original.length <= FOTO_TECHO_DATAURI && !hayQueConvertir",
    cae: 'SCRUM-1999f · ⑩ 🔴 si la reducida pesa más que la original, va la original solo si cabe en el techo',
  },
  { // La HEIC de obra que no se abre vuelve a subir.
    fichero: 'public/dashboard/js/expensesView.js',
    de: "if (uso === 'ticket' && cabe && esHeifPorSuCabecera(original)) return original;",
    a: "if (cabe && esHeifPorSuCabecera(original)) return original;",
    cae: 'SCRUM-1999f · ⑭ 🔴 la HEIC de obra que no se abre no se sube, se llame como se llame, y se dice con el aviso firmado',
  },
  { // La HEIC del gasto deja de subir.
    fichero: 'public/dashboard/js/expensesView.js',
    de: "if (uso === 'ticket' && cabe && esHeifPorSuCabecera(original)) return original;",
    a: "void cabe;",
    cae: 'SCRUM-1999f · ⑭b la HEIC del gasto que no se abre sigue subiendo tal cual',
  },
];

const FRASE = 'No se han podido añadir las fotos al PDF: alguna tiene un formato que no vale o pesan demasiado entre todas. Quítalas y súbelas otra vez.';
const URL = '/admin/quotes/11/fotos';
const PUT = `${URL}/en-el-pdf`;
const attr = (n, a) => (n && n.getAttribute ? n.getAttribute(a) : null);
const conAttr = (raiz, a, v = '1') => todos(raiz).filter((x) => attr(x, a) === v);
const textoDe = (n) => todos(n).map((x) => x._texto || '').join('').replace(/\s+/g, ' ').trim();
const esperar = async () => { for (let i = 0; i < 15; i++) await new Promise((r) => setTimeout(r, 0)); };
const foto = (id) => ({ id, url: `/admin/attachments/${id}`, mime: 'image/jpeg', texto: null, createdAt: '2026-12-03T09:00:00.000Z' });

/** La ficha entera del presupuesto 11. `estado` es lo que guarda el servidor; `alPoner`, lo que contesta el PUT; `caida.si`, sin red. */
async function ficha(estado, alPoner = null, caida = {}) {
  const b = cargarDashboard(RAIZ);
  const puestas = [];
  const quote = {
    id: 11, number: 11, quoteNumber: 11, revision: 0, numeroConRevision: '11', revisiones: [], vigenteId: 11, status: estado.editable ? 'sent' : 'accepted',
    total: '121.00', currency: 'EUR', lines: [{ concept: 'ZZ', qty: 1, price: 100, tax: 0.21 }], createdAt: '2026-12-08T10:00:00Z', updatedAt: '2026-12-08T10:00:00Z',
    customer: { id: 1, name: 'ZZCLIENTE', phone: '34000000001' }, merchant: { id: 1, name: 'ZZ', defaultCurrency: 'EUR' }, charge: null, invoices: [], billingPlan: [],
    nextStage: null, asignados: [], albaranOrigen: { elegible: false }, decision: { acceptedAt: null, rejectedAt: null, paymentTerms: 'MANUAL' },
  };
  const contestar = async (u, o = {}) => {
    const metodo = String((o && o.method) || 'GET').toUpperCase();
    if (metodo === 'PUT' && u === PUT) {
      const { fotos } = JSON.parse(o.body);
      puestas.push(fotos);
      if (alPoner) return alPoner(fotos);
      estado.enElPdf = fotos;
      return { ok: true, enElPdf: fotos };
    }
    if (metodo === 'POST' && u === URL) { estado.fotos = [...estado.fotos, foto(700)]; return { ok: true }; }
    if (metodo === 'DELETE' && u.startsWith(`${URL}/`)) { estado.fotos = []; return { ...estado }; }
    if (u === URL && caida.si) throw new TypeError('Failed to fetch');
    if (u === URL) return { ...estado, fotos: [...estado.fotos] };
    return u === '/admin/quotes/11' ? quote : [];
  };
  b.ctx.apiRequest = contestar;
  b.ctx.fetch = async (u, o) => ({ ok: true, status: 200, json: async () => contestar(String(u), o) });
  b.ctx.confirm = () => true;
  b.ctx.fotoParaGuardar = async () => 'data:image/jpeg;base64,AAAA';
  const r = await pintarVista(b, 'renderQuoteDetailView', 11);
  assert.equal(r.error, null, `🔴 CIEGO: la ficha revienta: ${r.error && r.error.message}`);
  await esperar();
  const uno = (a) => conAttr(r.contenedor, a)[0];
  assert.ok(uno('data-documento-fotos'), '🔴 CIEGO: la ficha no pinta la sección de fotos');
  const casilla = uno('data-documento-fotos-pdf');
  return {
    puestas, casilla, seVe: () => uno('data-documento-fotos-pdf-caja').hidden === false, contenedor: r.contenedor, uno,
    aviso: () => { const a = uno('data-documento-fotos-aviso'); return a.hidden ? '' : textoDe(a); },
    tocar: async (v) => { casilla.checked = v; casilla.disparar('change'); await esperar(); },
  };
}
const estadoDe = (o = {}) => ({ editable: true, enElPdf: false, valenParaElPdf: true, fotos: [foto(501)], ...o });
const rechazo = (status, data) => Object.assign(new Error(`HTTP ${status}`), { status, data });

test('SCRUM-1999f · ① 🔴 la casilla sale apagada, y marcarla y quitarla lo guarda en SU presupuesto', async () => {
  const f = await ficha(estadoDe());
  assert.ok(f.casilla, '🔴 no hay casilla');
  assert.deepEqual([f.seVe(), f.casilla.checked, f.casilla.disabled], [true, false, false]);
  await f.tocar(true);
  await f.tocar(false);
  assert.deepEqual(f.puestas, [true, false]);
  assert.deepEqual([f.casilla.checked, f.casilla.disabled, f.aviso()], [false, false, '']);
});

test('SCRUM-1999f · ①b 🔴 la que ya está puesta sale puesta', async () => {
  const f = await ficha(estadoDe({ enElPdf: true }));
  assert.deepEqual([f.seVe(), f.casilla.checked, f.casilla.disabled], [true, true, false]);
});

test('SCRUM-1999f · ② 🔴 sin fotos la casilla no se ve; al subir la primera, sí', async () => {
  const f = await ficha(estadoDe({ fotos: [] }));
  assert.equal(f.seVe(), false);
  const fichero = f.uno('data-documento-foto-fichero');
  fichero.files = [{ type: 'image/jpeg', name: 'x.jpg' }];
  fichero.disparar('change');
  await esperar();
  assert.equal(conAttr(f.contenedor, 'data-parte-foto', '700').length, 1, '🔴 CIEGO: la foto no ha subido');
  assert.deepEqual([f.seVe(), f.casilla.checked], [true, false]);
});

test('SCRUM-1999f · ②b puesta y sin fotos se puede quitar, y quitada ya no se ve', async () => {
  const f = await ficha(estadoDe({ enElPdf: true }));
  conAttr(f.contenedor, 'data-parte-foto-quitar', '501')[0].disparar('click');
  await esperar();
  assert.equal(conAttr(f.contenedor, 'data-parte-foto', '501').length, 0, '🔴 CIEGO: la foto no se ha quitado');
  assert.deepEqual([f.seVe(), f.casilla.checked, f.casilla.disabled], [true, true, false]);
  await f.tocar(false);
  assert.deepEqual([f.seVe(), f.casilla.checked], [false, false]);
});

test('SCRUM-1999f · ③ 🔴 si el servidor dice que no, se lee su frase y la casilla vuelve a su sitio', async () => {
  const f = await ficha(estadoDe({ valenParaElPdf: false }), () => { throw rechazo(409, { error: 'fotos_no_valen_para_pdf', message: FRASE }); });
  await f.tocar(true);
  assert.deepEqual(f.puestas, [true], '🔴 CIEGO: no llegó a preguntar');
  assert.deepEqual([f.casilla.checked, f.casilla.disabled, f.aviso()], [false, false, FRASE]);
});

test('SCRUM-1999f · ③b sin red o sin frase del servidor, también se dice que no se ha guardado', async () => {
  for (const e of [new TypeError('Failed to fetch'), rechazo(409, { error: 'presupuesto_congelado' })]) {
    const caida = {};
    const f = await ficha(estadoDe({ enElPdf: true }), () => { throw e; }, caida);
    caida.si = e instanceof TypeError; // sin red tampoco se puede volver a preguntar
    await f.tocar(false);
    assert.equal(f.casilla.checked, true);
    assert.equal(f.aviso(), 'No se ha podido completar la acción. Vuelve a intentarlo.', `🔴 la casilla vuelve sola y no se dice bien (${e.message})`);
  }
});

test('SCRUM-1999f · ③c 🔴 si falla, manda lo que diga el servidor: guardada sin respuesta, o aceptado entretanto', async () => {
  const guardada = estadoDe();
  const f = await ficha(guardada, (v) => { guardada.enElPdf = v; throw new TypeError('Failed to fetch'); });
  await f.tocar(true);
  assert.deepEqual([f.casilla.checked, f.casilla.disabled, f.aviso()], [true, false, ''], '🔴 se guardó y se dice que no');

  const aceptado = estadoDe();
  const g = await ficha(aceptado, () => { aceptado.editable = false; throw rechazo(409, { error: 'presupuesto_congelado' }); });
  assert.equal(conAttr(g.contenedor, 'data-parte-foto-quitar', '501').length, 1, '🔴 CIEGO: no había «Quitar» que perder');
  await g.tocar(true);
  assert.deepEqual([g.seVe(), g.casilla.checked, g.uno('data-documento-foto-hacer').hidden], [false, false, true]);
  assert.equal(conAttr(g.contenedor, 'data-parte-foto-quitar', '501').length, 0);
  assert.notEqual(g.aviso(), '');
});

test('SCRUM-1999f · ④ 🔴 aceptado: la casilla no se ve, esté como esté', async () => {
  for (const enElPdf of [true, false]) {
    const f = await ficha(estadoDe({ editable: false, enElPdf }));
    assert.equal(conAttr(f.contenedor, 'data-parte-foto', '501').length, 1, '🔴 CIEGO: no pinta la foto');
    assert.equal(f.seVe(), false);
  }
});

test('SCRUM-1999f · ④b con un servidor que no dice `enElPdf` no se ofrece la casilla', async () => {
  const f = await ficha({ editable: true, fotos: [foto(501)] });
  assert.equal(f.casilla, undefined);
});

test('SCRUM-1999f · ⑤ los dos textos son los firmados, la casilla se llama así y la ayuda va atada', async () => {
  const f = await ficha(estadoDe());
  const etiqueta = todos(f.contenedor).find((n) => n.tagName === 'LABEL' && todos(n).includes(f.casilla));
  assert.equal(textoDe(etiqueta), 'Añadir las fotos al PDF');
  const ayuda = todos(f.contenedor).find((n) => attr(n, 'id') === attr(f.casilla, 'aria-describedby'));
  assert.equal(textoDe(ayuda), 'Tu cliente las verá en una hoja aparte, al final del presupuesto.');
  const lineas = fs.readFileSync(path.join(RAIZ, 'public/dashboard/js/parteFotos.js'), 'utf8').split('\n');
  for (const t of ['Añadir las fotos al PDF', 'Tu cliente las verá en una hoja aparte, al final del presupuesto.']) {
    assert.ok(lineas.some((l) => l.includes(`'${t}'`) && /APROBADO .*SCRUM-1999 comentario 24850/.test(l)), `🔴 sin firma en la línea: ${t}`);
  }
});

// ── La foto que se sube ───────────────────────────────────────────────────────────────────────
const CABECERA = {
  webp: Buffer.concat([Buffer.from('RIFF'), Buffer.from([20, 0, 0, 0]), Buffer.from('WEBPVP8 ')]),
  jpeg: Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0, 16, 74, 70, 73, 70, 0, 1]),
  png: Buffer.from([0x89, 80, 78, 71, 13, 10, 26, 10, 0, 0, 0, 13]),
  heic: Buffer.concat([Buffer.from([0, 0, 0, 24]), Buffer.from('ftypheic')]),
};
/** Sube una foto pequeña de esos bytes, diciendo ser `tipo`. Devuelve si salió la original y cuántas veces se pintó. */
async function subir(bytes, tipo, uso) {
  const { ctx } = cargarDashboard(RAIZ);
  ctx.atob = atob;
  ctx.FileReader = class { readAsDataURL(f) { this.result = f._uri; Promise.resolve().then(() => this.onload()); } };
  ctx.createImageBitmap = async () => ({ width: 800, height: 600, close() {} });
  let pintadas = 0;
  const crear = ctx.document.createElement.bind(ctx.document);
  ctx.document.createElement = (t) => (String(t).toLowerCase() !== 'canvas' ? crear(t) : {
    getContext: () => ({ fillRect() {}, drawImage() {} }),
    toDataURL: (m) => { pintadas++; return `data:${m};base64,${'B'.repeat(4000)}`; }, // pesa MÁS que la original
  });
  const uri = `data:${tipo};base64,${Buffer.concat([bytes, Buffer.alloc(300)]).toString('base64')}`;
  const sale = await ctx.fotoParaGuardar({ name: 'x', type: tipo, _uri: uri }, uso);
  return { tipo: sale.slice(5, sale.indexOf(';')), original: sale === uri, pintadas };
}

test('SCRUM-1999f · ⑥ 🔴 una WebP o una HEIC pequeña de obra que se abre sube como JPEG, aunque pese más', async () => {
  // Alguna dice ser JPEG y no lo es: manda la cabecera, que es lo que mira el PDF. La HEIC la abre Safari.
  for (const [que, dice] of [['webp', 'image/webp'], ['webp', 'image/jpeg'], ['heic', 'image/heic'], ['heic', 'image/jpeg']]) {
    assert.deepEqual(await subir(CABECERA[que], dice, 'obra'), { tipo: 'image/jpeg', original: false, pintadas: 1 }, `${que} que dice ${dice}`);
  }
});

test('SCRUM-1999f · ⑦ el JPEG y el PNG pequeños y el justificante del gasto siguen subiendo tal cual', async () => {
  assert.deepEqual(await subir(CABECERA.jpeg, 'image/jpeg', 'obra'), { tipo: 'image/jpeg', original: true, pintadas: 0 });
  assert.deepEqual(await subir(CABECERA.png, 'image/png', 'obra'), { tipo: 'image/png', original: true, pintadas: 0 });
  assert.deepEqual(await subir(CABECERA.webp, 'image/webp', 'ticket'), { tipo: 'image/webp', original: true, pintadas: 0 });
});

// ── El techo de 450 KB: diez fotos de obra caben siempre en los 5 MB del PDF ──────────────────
const TECHO = 450 * 1024; // bytes de FICHERO, no de data-URI
/**
 * Sube una foto de `w`×`h` que pesa `bytes`. `lienzo(calidad, ancho)` dice cuántos bytes pesa cada reducción; con
 * `abre: false` el navegador no la sabe abrir. Devuelve los bytes de fichero que viajan y cada intento.
 */
async function subirDe({ w = 4000, h = 3000, bytes, uso = 'obra', cabecera = CABECERA.jpeg, tipo = 'image/jpeg', abre = true, lienzo }) {
  const { ctx } = cargarDashboard(RAIZ);
  ctx.atob = atob;
  ctx.FileReader = class { readAsDataURL(f) { this.result = f._uri; Promise.resolve().then(() => this.onload()); } };
  const noAbre = async () => { throw new Error('no la sé abrir'); };
  ctx.createImageBitmap = abre ? async () => ({ width: w, height: h, close() {} }) : noAbre;
  ctx.URL = { createObjectURL: () => 'blob:x', revokeObjectURL() {} };
  ctx.Image = class { decode() { return noAbre(); } };
  const intentos = [];
  const crear = ctx.document.createElement.bind(ctx.document);
  ctx.document.createElement = (t) => {
    if (String(t).toLowerCase() !== 'canvas') return crear(t);
    const l = { width: 0, height: 0, getContext: () => ({ fillRect() {}, drawImage() {} }),
      toDataURL(m, q) { intentos.push([l.width, Number(q.toFixed(2))]); return `data:${m};base64,${Buffer.alloc(lienzo(q, l.width), 7).toString('base64')}`; } };
    return l;
  };
  const uri = `data:${tipo};base64,${Buffer.concat([cabecera, Buffer.alloc(bytes - cabecera.length)]).toString('base64')}`;
  const datos = { intentos };
  try {
    const sale = await ctx.fotoParaGuardar({ name: 'x', type: tipo, _uri: uri }, uso);
    return { ...datos, original: sale === uri, tipo: sale.slice(5, sale.indexOf(';')), pesa: Buffer.from(sale.split(',')[1], 'base64').length };
  } catch (e) { return { ...datos, aviso: e.textoAprobado }; }
}

test('SCRUM-1999f · ⑧ 🔴 una foto de obra no pasa de 450 KB de fichero: baja la calidad y después el lado', async () => {
  const porCalidad = await subirDe({ bytes: 900000, lienzo: (q) => Math.round(q * 672000) }); // 537 600 → 470 400 → 403 200
  assert.deepEqual([porCalidad.pesa, porCalidad.intentos], [403200, [[1600, 0.8], [1600, 0.7], [1600, 0.6]]]);
  const porLado = await subirDe({ bytes: 3000000, lienzo: (q, ancho) => (ancho > 1280 ? 700000 : 455000) });
  assert.deepEqual([porLado.pesa, porLado.intentos.at(-1)], [455000, [1280, 0.6]]);
});

test('SCRUM-1999f · ⑧b el techo son bytes de fichero, justos: 460.800 vale a la primera y uno más no', async () => {
  const justa = await subirDe({ bytes: 3000000, lienzo: () => TECHO });
  assert.deepEqual([justa.pesa, justa.intentos], [TECHO, [[1600, 0.8]]]);
  const pasada = await subirDe({ bytes: 3000000, lienzo: (q) => (q > 0.75 ? TECHO + 1 : 300000) });
  assert.deepEqual([pasada.pesa, pasada.intentos.length], [300000, 2]);
});

test('SCRUM-1999f · ⑨ 🔴 la pequeña en píxeles que pesa más del techo también se reduce; la que cabe no se toca', async () => {
  const chica = { w: 800, h: 600, lienzo: () => 200000 };
  const pesada = await subirDe({ ...chica, bytes: TECHO + 1 });
  assert.deepEqual([pesada.original, pesada.pesa, pesada.intentos], [false, 200000, [[800, 0.8]]]);
  const cabe = await subirDe({ ...chica, bytes: TECHO });
  assert.deepEqual([cabe.original, cabe.intentos], [true, []]);
});

test('SCRUM-1999f · ⑩ 🔴 si la reducida pesa más que la original, va la original solo si cabe en el techo', async () => {
  const pasada = await subirDe({ w: 1700, h: 1000, bytes: 500000, lienzo: (q) => (q > 0.75 ? 520000 : q > 0.65 ? 480000 : 440000) });
  assert.deepEqual([pasada.original, pasada.pesa, pasada.intentos.length], [false, 440000, 3]);
  const cabe = await subirDe({ w: 1700, h: 1000, bytes: 400000, lienzo: () => 430000 });
  assert.deepEqual([cabe.original, cabe.pesa], [true, 400000]);
});

test('SCRUM-1999f · ⑪ una WebP pesada de obra sale como JPEG y dentro del techo', async () => {
  const r = await subirDe({ w: 800, h: 600, bytes: 600000, cabecera: CABECERA.webp, tipo: 'image/webp', lienzo: (q) => (q > 0.75 ? 500000 : 410000) });
  assert.deepEqual([r.tipo, r.pesa, r.intentos.length], ['image/jpeg', 410000, 2]);
});

test('SCRUM-1999f · ⑫ 🔴 el justificante del gasto no tiene ese techo: sube igual que antes', async () => {
  const uso = 'ticket';
  const grande = await subirDe({ uso, bytes: 3000000, lienzo: () => 1000000 });
  assert.deepEqual([grande.pesa, grande.intentos], [1000000, [[2000, 0.8]]]);
  const pequena = await subirDe({ uso, w: 800, h: 600, bytes: 1000000, lienzo: () => 200000 });
  assert.deepEqual([pequena.original, pequena.intentos], [true, []]);
  const pesaMas = await subirDe({ uso, bytes: 1000000, lienzo: () => 1100000 });
  assert.deepEqual([pesaMas.original, pesaMas.intentos.length], [true, 1]);
});

test('SCRUM-1999f · ⑬ la que ni reducida llega al techo se dice con el aviso de siempre, no se sube', async () => {
  const AVISO = 'No hemos podido abrir esta foto. Prueba con otra o haz una captura de pantalla de la foto.';
  const imposible = await subirDe({ bytes: 3000000, lienzo: () => TECHO + 1 });
  assert.deepEqual([imposible.aviso, imposible.intentos.length], [AVISO, 8]);
});

test('SCRUM-1999f · ⑭ 🔴 la HEIC de obra que no se abre no se sube, se llame como se llame, y se dice con el aviso firmado', async () => {
  const AVISO = 'No hemos podido abrir esta foto. Prueba con otra o haz una captura de pantalla de la foto.';
  for (const tipo of ['image/heic', 'image/jpeg']) { // la segunda es un .jpg que por dentro es HEIC: el servidor la dejaba pasar
    const r = await subirDe({ abre: false, cabecera: CABECERA.heic, tipo, bytes: 300000 });
    assert.deepEqual([r.aviso, r.pesa, r.intentos], [AVISO, undefined, []], tipo);
  }
});

test('SCRUM-1999f · ⑭b la HEIC del gasto que no se abre sigue subiendo tal cual', async () => {
  const heic = { uso: 'ticket', abre: false, cabecera: CABECERA.heic, tipo: 'image/heic' };
  // 1.179.630 bytes son los últimos que caben en 1,5 MB de data-URI con esta cabecera.
  for (const bytes of [300000, TECHO + 1, 1179630]) {
    const r = await subirDe({ ...heic, bytes });
    assert.deepEqual([r.original, r.pesa, r.intentos], [true, bytes, []], `${bytes} bytes`);
  }
  assert.equal((await subirDe({ ...heic, bytes: 1179631 })).aviso, 'No hemos podido abrir esta foto. Prueba con otra o haz una captura de pantalla del ticket.');
});
