// tests/scrum2154b-hoja-de-cobro.test.mjs — SCRUM-2154 ④
//
// «Marcar como cobrada», en la ficha de FACTURA, abre una hoja con el importe, la fecha y el medio. Las rutas y
// los cuerpos son los de siempre: importe igual al total → PUT …/status; distinto → POST …/payment-anomaly.
//
// ① a ⑧ en el banco de vistas (qué se pinta y qué se manda). ⑨ en NAVEGADOR, con el panel real y un servidor de
// pega: el foco, Escape y el doble toque no existen en el banco (`focus()` no hace nada ahí).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import puppeteer from 'puppeteer-core';
import { cargarDashboard, pintarVista, todos } from './_banco-vistas.mjs';
import { resolverNavegador, lanzarNavegador } from '../scripts/_navegador.mjs';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const PUBLIC = path.join(RAIZ, 'public');

export const MUTACIONES_QUE_ME_TUMBAN = [
  {
    // Los campos no están en la hoja. Las mismas dos mutaciones tumban scrum1316l ⑨ (medio) y scrum1864 ① (fecha).
    fichero: 'public/dashboard/js/invoiceDetailView.js',
    de: 'window.pintarSelectorMetodo(cuerpo, {',
    a: "window.pintarSelectorMetodo(document.createElement('div'), {",
    cae: 'SCRUM-2154 ④ · ① la hoja se abre con el total puesto, la fecha vacía y los dos campos DENTRO de ella',
  },
  {
    fichero: 'public/dashboard/js/invoiceDetailView.js',
    de: 'window.pintarFechaDeCobro(cuerpo, {',
    a: "window.pintarFechaDeCobro(document.createElement('div'), {",
    cae: 'SCRUM-2154 ④ · ① la hoja se abre con el total puesto, la fecha vacía y los dos campos DENTRO de ella',
  },
  {
    fichero: 'public/dashboard/js/invoiceDetailView.js',
    de: '      if (enviando) return;\n      error',
    a: '      if (false) return;\n      error',
    cae: 'SCRUM-2154 ④ · ③ doble toque en «Marcar como cobrada»: UNA petición',
  },
  {
    fichero: 'public/dashboard/js/invoiceDetailView.js',
    de: '      if (Math.abs(recibido - total) > 0.009) {',
    a: '      if (false) {',
    cae: 'SCRUM-2154 ④ · ④ importe distinto: se anota y la factura NO se marca cobrada',
  },
  {
    fichero: 'public/dashboard/js/invoiceDetailView.js',
    de: "      ojo.hidden = isReceipt || distinto;",
    a: "      ojo.hidden = distinto;",
    cae: 'SCRUM-2154 ④ · ⑦ un justificante se llama justificante y no promete que no se deshace',
  },
];

const METODOS = [{ valor: 'bizum_manual', rotulo: 'Bizum' }, { valor: 'cash', rotulo: 'efectivo' }];
const FACTURA = {
  id: 7, number: 'F260001', status: 'pending', type: 'F1', total: 1350.9, currency: 'EUR', createdAt: '2026-12-10T10:00:00.000Z',
  customer: { id: 1, name: 'Cliente de Prueba' }, lines: [{ concept: 'Obra', qty: 1, price: 1116.45, tax: 0.21 }], rectifiedBy: [],
};

/** Monta la ficha y pulsa el botón. `responder` decide qué contesta el servidor a lo que se ESCRIBE. */
async function abrir(cambios = {}, responder = () => ({ ok: true, json: async () => ({ ok: true }) })) {
  const factura = { ...FACTURA, ...cambios };
  const banco = cargarDashboard(RAIZ);
  banco.ctx.appModoEmision = 'fiscal';
  banco.ctx.appMetodosDeclarables = METODOS;
  banco.ctx.prompt = () => { throw new Error('🔴 se ha abierto la ventanita del navegador (window.prompt)'); };
  const escritas = [];
  banco.ctx.fetch = async (u, o) => {
    if (o && o.method && o.method !== 'GET') {
      escritas.push({ metodo: o.method, ruta: String(u), cuerpo: o.body ? JSON.parse(o.body) : null });
      return responder(String(u));
    }
    return { ok: true, json: async () => (/\/admin\/invoices\/7$/.test(String(u)) ? factura : []) };
  };
  banco.ctx.apiRequest = async (u, o) => {
    if (!o || !o.method) return [];
    escritas.push({ metodo: o.method, ruta: String(u), cuerpo: JSON.parse(o.body) });
    const contestado = responder(String(u));
    return contestado.ok ? contestado.json() : Promise.reject(new Error('falla'));
  };
  const recargas = [];
  const r = await pintarVista(banco, 'renderInvoiceDetailView', 7);
  assert.equal(r.error, null, `🔴 la ficha revienta al abrirse: ${r.error && r.error.message}`);
  banco.ctx.renderAppView = (v, o) => recargas.push([v, o]);
  const enPagina = todos(r.contenedor);
  const boton = enPagina.find((n) => n.tagName === 'BUTTON' && n.textContent.trim() === 'Marcar como cobrada');
  assert.ok(boton, '🔴 CIEGO: no encuentro «Marcar como cobrada» en la ficha');
  await boton.disparar('click');
  const nodos = () => todos(banco.ctx.document.body);
  const hoja = () => nodos().find((n) => n._id === 'hoja-cobro');
  const de = (id) => nodos().find((n) => n._id === id);
  const escribir = (v) => { de('hoja-cobro-importe').value = v; de('hoja-cobro-importe').disparar('input'); };
  return { enPagina, hoja, de, escribir, escritas, recargas, contenedor: r.contenedor, guardar: async () => { await de('hoja-cobro-guardar').disparar('click'); await new Promise((ok) => setTimeout(ok, 5)); } };
}
const textoDe = (n) => todos(n).map((x) => (x.hidden ? '' : x.textContent || '')).join(' | ');

test('SCRUM-2154 ④ · ① la hoja se abre con el total puesto, la fecha vacía y los dos campos DENTRO de ella', async () => {
  const f = await abrir();
  const h = f.hoja();
  assert.ok(h, '🔴 «Marcar como cobrada» no abre la hoja');
  assert.equal(h.getAttribute('role'), 'dialog');
  assert.equal(f.de('hoja-cobro-importe').value, '1350,90', '🔴 el importe no viene con el total de la factura');
  assert.equal(f.de('fecha-cobro-factura').value || '', '', '🔴 la fecha viene rellena: se declararía un dato que nadie ha dado');
  const dentro = todos(h).map((n) => n._id);
  for (const id of ['metodo-cobro-factura', 'fecha-cobro-factura']) {
    assert.ok(dentro.includes(id), `🔴 «${id}» no está en la hoja`);
    assert.ok(!f.enPagina.some((n) => n._id === id), `🔴 «${id}» sigue suelto en la página`);
  }
  const t = textoDe(h);
  for (const lit of ['Factura F260001 · Cliente de Prueba', '¿Qué importe has recibido?', 'Es el total de la factura.',
    'Una factura cobrada no vuelve a pendiente. Repasa los datos antes de guardar.', 'Si lo dejas vacío, se guarda la fecha de hoy.', 'Cancelar']) {
    assert.ok(t.includes(lit), `🔴 falta «${lit}» en la hoja`);
  }
  assert.equal(f.escritas.length, 0, '🔴 abrir la hoja ya ha mandado algo');
});

test('SCRUM-2154 ④ · ② importe igual: el mismo PUT de siempre, con medio y fecha SOLO si se dan', async () => {
  const f = await abrir();
  await f.guardar();
  assert.deepEqual(f.escritas, [{ metodo: 'PUT', ruta: '/admin/invoices/7/status', cuerpo: { status: 'paid' } }]);
  assert.equal(f.hoja(), undefined, '🔴 la hoja sigue abierta después de guardar');
  assert.equal(f.recargas.length, 1, '🔴 la ficha no se recarga');

  const g = await abrir();
  g.de('metodo-cobro-factura').value = 'bizum_manual';
  g.de('fecha-cobro-factura').value = '2026-12-20';
  await g.guardar();
  assert.deepEqual(g.escritas.map((e) => e.cuerpo), [{ status: 'paid', paidVia: 'bizum_manual', paidAt: '2026-12-20' }]);
});

test('SCRUM-2154 ④ · ③ doble toque en «Marcar como cobrada»: UNA petición', async () => {
  const f = await abrir();
  const b = f.de('hoja-cobro-guardar');
  await Promise.all([b.disparar('click'), b.disparar('click')]);
  assert.equal(f.escritas.length, 1, `🔴 el doble toque manda ${f.escritas.length} peticiones`);
});

test('SCRUM-2154 ④ · ④ importe distinto: se anota y la factura NO se marca cobrada', async () => {
  const f = await abrir({}, () => ({ ok: true, json: async () => ({ ok: true, message: 'MENSAJE DEL SERVIDOR' }) }));
  f.escribir('1.000,50');
  assert.equal(f.de('hoja-cobro-guardar').textContent, 'Anotar importe');
  assert.match(f.de('hoja-cobro-importe-ayuda').textContent,
    /^No coincide con el total \(1\.350,90\s€\)\. La factura seguirá pendiente y quedará anotado lo que has recibido\.$/);
  assert.equal(f.de('hoja-cobro-ojo').hidden, true, '🔴 avisa de que no vuelve a pendiente, y no se va a cobrar');
  await f.guardar();
  assert.deepEqual(f.escritas, [{ metodo: 'POST', ruta: '/admin/invoices/7/payment-anomaly', cuerpo: { amount: 1000.5 } }]);
  assert.equal(f.hoja(), undefined);
  assert.ok(textoDe(f.contenedor).includes('MENSAJE DEL SERVIDOR'), '🔴 la ficha no enseña lo que contestó el servidor');
  f.recargas.length && assert.fail('🔴 se ha recargado como si estuviera cobrada');
});

test('SCRUM-2154 ④ · ⑤ importe no válido: lo dice y no manda nada', async () => {
  for (const malo of ['', '   ', 'abc', '-5', '1e3', '12,3,4']) {
    const f = await abrir();
    f.escribir(malo);
    assert.equal(f.de('hoja-cobro-importe-ayuda').textContent, 'Importe no válido.', `🔴 «${malo}» pasa por bueno`);
    assert.equal(f.de('hoja-cobro-importe').getAttribute('aria-invalid'), 'true');
    await f.guardar();
    assert.equal(f.escritas.length, 0, `🔴 con «${malo}» ha llamado al servidor`);
    assert.ok(f.hoja(), '🔴 la hoja se ha cerrado sin guardar');
  }
  for (const [bueno, vale] of [['1350.90', true], ['1.350,90', true], [' 1350,9 € ', true], ['1.350', false]]) {
    const f = await abrir();
    f.escribir(bueno);
    assert.equal(f.de('hoja-cobro-guardar').textContent, vale ? 'Marcar como cobrada' : 'Anotar importe', `🔴 «${bueno}» se lee mal`);
  }
});

test('SCRUM-2154 ④ · ⑥ si el servidor dice que no, el error sale en la hoja y no se pierde lo escrito', async () => {
  const f = await abrir({}, () => ({ ok: false, json: async () => ({ message: 'La fecha no puede ser futura.' }) }));
  f.de('fecha-cobro-factura').value = '2099-01-01';
  await f.guardar();
  assert.ok(f.hoja(), '🔴 la hoja se cierra con un error');
  assert.equal(f.de('hoja-cobro-error').textContent, 'Error actualizando estado: La fecha no puede ser futura.');
  assert.equal(f.de('fecha-cobro-factura').value, '2099-01-01');
  assert.equal(f.recargas.length, 0);
  await f.guardar();
  assert.equal(f.escritas.length, 2, '🔴 después de un error no se puede volver a intentar');
  const g = await abrir({}, () => ({ ok: false, json: async () => ({}) }));
  g.escribir('10');
  await g.guardar();
  assert.equal(g.de('hoja-cobro-error').textContent, 'No se pudo anotar el importe. Inténtalo de nuevo.');
});

test('SCRUM-2154 ④ · ⑦ un justificante se llama justificante y no promete que no se deshace', async () => {
  const f = await abrir({ type: 'JUST', number: 'J-0001' });
  const t = textoDe(f.hoja());
  assert.ok(t.includes('Justificante J-0001 · Cliente de Prueba') && t.includes('Es el total del justificante.'), `🔴 ${t}`);
  assert.equal(f.de('hoja-cobro-ojo').hidden, true, '🔴 un justificante SÍ vuelve a pendiente');
  f.escribir('10');
  assert.match(f.de('hoja-cobro-importe-ayuda').textContent, /El justificante seguirá pendiente y quedará anotado/);
  assert.ok(!/\bfactura\b/i.test(textoDe(f.hoja())), '🔴 la hoja de un justificante dice «factura»');
});

test('SCRUM-2154 ④ · ⑧ un justificante cobrado se deshace como siempre, sin hoja', async () => {
  const factura = { ...FACTURA, type: 'JUST', number: 'J-0001', status: 'paid', paidAt: '2026-12-20T09:00:00Z' };
  const banco = cargarDashboard(RAIZ);
  const escritas = [];
  banco.ctx.fetch = async (u, o) => {
    if (o && o.method === 'PUT') escritas.push(JSON.parse(o.body));
    return { ok: true, json: async () => (/\/admin\/invoices\/7$/.test(String(u)) ? factura : []) };
  };
  banco.ctx.apiRequest = async () => [];
  const r = await pintarVista(banco, 'renderInvoiceDetailView', 7);
  const mas = todos(r.contenedor).find((n) => n.tagName === 'BUTTON' && n.textContent === '⋯'); // la acción vive en el menú
  if (mas) await mas.click();
  const b = todos(banco.ctx.document.body).concat(todos(r.contenedor)).find((n) => n.tagName === 'BUTTON' && n.textContent.trim() === 'Marcar como pendiente');
  assert.ok(b, '🔴 CIEGO: no encuentro «Marcar como pendiente»');
  await b.disparar('click');
  assert.deepEqual(escritas, [{ status: 'pending' }]);
  assert.ok(!todos(banco.ctx.document.body).some((n) => n._id === 'hoja-cobro'), '🔴 abre la hoja de cobro para deshacer');
});

// ── ⑨ en navegador ──────────────────────────────────────────────────────────────────────────
const navegador = resolverNavegador();
const TIPOS = { '.css': 'text/css', '.js': 'application/javascript', '.svg': 'image/svg+xml', '.woff2': 'font/woff2' };

test('SCRUM-2154 ④ · ⑨ foco dentro al abrir y vuelta al botón al cerrar; Escape no guarda; campos y botones a 44 px', { skip: !navegador.ok && `sin navegador donde medir (resolverNavegador): ${navegador.motivo}` }, async () => {
  const escritas = [];
  const srv = http.createServer((req, res) => {
    const json = (o) => { res.writeHead(200, { 'content-type': 'application/json' }); res.end(JSON.stringify(o)); };
    const u = req.url.split('?')[0];
    if (req.method !== 'GET' && u.startsWith('/admin/invoices/')) escritas.push(`${req.method} ${u}`);
    if (u === '/admin/me') return json({ id: 1, email: 'demo@yaqu.app', name: 'Ejemplo', plan: 'pro', role: 'admin', onboardingCompleted: true, subscriptionStatus: 'active', modoEmision: 'fiscal', metodosDeclarables: METODOS });
    if (u === '/admin/merchant') return json({ id: 1, name: 'Ejemplo', defaultCurrency: 'EUR' });
    if (u === '/admin/invoices/7') return json({ ...FACTURA, quotes: [], tags: [], asignados: [] });
    if (u.startsWith('/admin/')) return json({ items: [], rows: [], data: [], members: [] });
    const f = path.join(PUBLIC, u.replace(/^\//, ''));
    if (!f.startsWith(PUBLIC) || !fs.existsSync(f) || !fs.statSync(f).isFile()) { res.writeHead(404); return res.end('no'); }
    res.writeHead(200, { 'content-type': TIPOS[path.extname(f)] || 'text/html; charset=utf-8' });
    return res.end(fs.readFileSync(f));
  });
  const puerto = await new Promise((ok) => srv.listen(0, '127.0.0.1', () => ok(srv.address().port)));
  const nav = await lanzarNavegador(puppeteer, {});
  try {
    for (const ancho of [390, 1280]) {
      const pag = await nav.newPage();
      await pag.setBypassServiceWorker(true);
      await pag.setViewport({ width: ancho, height: 844 });
      await pag.goto(`http://127.0.0.1:${puerto}/dashboard/index.html#invoice-detail/7`, { waitUntil: 'networkidle0' });
      const pulsar = () => pag.evaluate(() => {
        const b = [...document.querySelectorAll('.detail-next button')].find((x) => x.textContent.trim() === 'Marcar como cobrada');
        if (!b) return false;
        b.focus(); b.click(); return true;
      });
      const enfocado = () => pag.evaluate(() => { const a = document.activeElement; return { id: a.id, texto: a.textContent.trim().slice(0, 30), dentro: !!a.closest('#hoja-cobro'), abierta: !!document.getElementById('hoja-cobro') }; });
      assert.ok(await pulsar(), `🔴 CIEGO @${ancho}: no encuentro el botón`);
      assert.deepEqual(await enfocado(), { id: 'hoja-cobro-importe', texto: '', dentro: true, abierta: true }, `🔴 @${ancho}: el foco no entra en la hoja`);
      // La hoja entra con una animación de escala: medida a mitad, un campo de 44 px da 43. Se mide cuando acaba.
      await pag.evaluate(() => Promise.all(document.getElementById('hoja-cobro').getAnimations({ subtree: true }).map((x) => x.finished)));
      const medidas = await pag.evaluate(() => [...document.querySelectorAll('#hoja-cobro .modal-body :is(input, select), #hoja-cobro .pregunta-acciones button')]
        .map((e) => { const r = e.getBoundingClientRect(); return [e.id, Math.round(r.height), r.left >= 0 && r.right <= document.documentElement.clientWidth]; }));
      assert.equal(medidas.length, 5, `🔴 CIEGO @${ancho}: esperaba 3 campos y 2 botones: ${JSON.stringify(medidas)}`);
      for (const [id, alto, cabe] of medidas) assert.ok(alto >= 44 && cabe, `🔴 @${ancho}: «${id}» mide ${alto} px (mínimo 44) · cabe=${cabe}`);
      for (let i = 0; i < 9; i += 1) {
        await pag.keyboard.press('Tab');
        assert.ok((await enfocado()).dentro, `🔴 @${ancho}: con ${i + 1} tabuladores el foco se sale de la hoja`);
      }
      await pag.keyboard.press('Escape');
      const tras = await enfocado();
      assert.ok(!tras.abierta && tras.texto === 'Marcar como cobrada', `🔴 @${ancho}: tras Escape, ${JSON.stringify(tras)}`);
      assert.deepEqual(escritas, [], `🔴 @${ancho}: Escape ha guardado`);
      await pag.close();
    }
  } finally { await nav.close(); srv.close(); }
});
