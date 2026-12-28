// tests/scrum2202f-solo-el-plazo-que-se-ve.test.mjs — SCRUM-2202 (f)
//
// SE FACTURA EL PLAZO QUE SE ESTÁ VIENDO, O NINGUNO. La pantalla manda cuál enseña y el servidor lo compara con el
// que toca, ya con el cerrojo tomado y antes de pedir número. Si no es el mismo: 409, y la pantalla se vuelve a leer.
//
// Por los routers REALES (`dist/`), sobre la base en memoria de `_banco-volver-a-facturar.mjs`, y con las tres
// pantallas de verdad hablando con ellos. 🔴 LO QUE NO PRUEBA: dos peticiones a la vez; eso va contra Postgres, en
// `scrum2202f-solo-el-plazo-que-se-ve-postgres.test.mjs`.
import test from 'node:test';
import assert from 'node:assert/strict';
import net from 'node:net';
import { fileURLToPath } from 'node:url';
import { base, empezar, pedir, trabajo, L, NEGOCIO, CLIENTE } from './_banco-volver-a-facturar.mjs';
import { requiere, rutaDe } from './_banco-emision-con-estado.mjs';
import { cargarDashboard, pintarVista, todos, verTodosLosTrabajos } from './_banco-vistas.mjs';

const RAIZ = fileURLToPath(new URL('..', import.meta.url));
// Nada sale de esta máquina, y el cobro se pide a un puerto donde no escucha nadie.
process.env.PUBLIC_BASE_URL = 'http://127.0.0.1:1';
const conectar = net.Socket.prototype.connect;
net.Socket.prototype.connect = function soloAqui(...a) {
  const o = Array.isArray(a[0]) ? a[0][0] : a[0];
  const host = o && typeof o === 'object' ? o.host : a[1];
  assert.ok(!host || ['127.0.0.1', 'localhost', '::1'].includes(host), `🔴 SALE A LA RED: ${host}`);
  return conectar.apply(this, a);
};

export const MUTACIONES_QUE_ME_TUMBAN = [
  { fichero: 'src/modules/jobs/app/routes/jobs.routes.ts', de: 'exigirPlazoVisto(visto, quote, plan, emitidasAhora);', a: '', cae: 'SCRUM-2202f · ① el plazo ya es otro → 409, sin factura y sin número' },
  { fichero: 'src/modules/system/app/routes/quotesAdmin.routes.ts', de: 'exigirPlazoVisto(visto, quote, plan, emitidas);', a: '', cae: 'SCRUM-2202f · ① el plazo ya es otro → 409, sin factura y sin número' },
  { fichero: 'src/modules/jobs/app/routes/jobs.routes.ts', de: 'exigirPlazoVisto(visto, quote, plan, emitidasAhora);', a: 'exigirPlazoVisto(visto, quote, plan, emitted);', cae: 'SCRUM-2202f · ② el plazo cambia mientras se espera el turno → 409, sin factura y sin número' },
  { fichero: 'src/modules/system/app/routes/quotesAdmin.routes.ts', de: 'exigirPlazoVisto(visto, quote, plan, emitidas);', a: 'exigirPlazoVisto(visto, quote, plan, tramoPrevio.stage.index);', cae: 'SCRUM-2202f · ② el plazo cambia mientras se espera el turno → 409, sin factura y sin número' },
  { fichero: 'src/modules/quotes/domain/plazosVigentes.repo.ts', de: 'if (visto.tramo !== tramo) throw new PlazosCambiadosError();', a: '', cae: 'SCRUM-2202f · ① el plazo ya es otro → 409, sin factura y sin número' },
  { fichero: 'src/modules/quotes/domain/plazosVigentes.repo.ts', de: 'if (visto.importe !== undefined && centimos', a: 'if (false && centimos', cae: 'SCRUM-2202f · ③ el mismo plazo con otro importe → 409, sin factura y sin número' },
  { fichero: 'src/modules/quotes/domain/plazosVigentes.repo.ts', de: 'if (visto.quoteId !== undefined && visto.quoteId !== quote.id) throw new PlazosCambiadosError();', a: '', cae: 'SCRUM-2202f · ④ desde el trabajo, el plazo de otro presupuesto → 409' },
  { fichero: 'src/modules/jobs/app/routes/jobs.routes.ts', de: "if (visto === undefined) return res.status(400).json({ error: 'invalid_tramo' });", a: '', cae: 'SCRUM-2202f · ⑥ mal formado → 400, sin factura' },
  { fichero: 'src/modules/system/app/routes/quotesAdmin.routes.ts', de: "if (visto === undefined) return res.status(400).json({ error: 'invalid_tramo' });", a: '', cae: 'SCRUM-2202f · ⑥ mal formado → 400, sin factura' },
  { fichero: 'src/modules/quotes/domain/plazosVigentes.repo.ts', de: "if (typeof tramo !== 'number' || !Number.isInteger(tramo) || tramo < 0) return undefined;", a: '', cae: 'SCRUM-2202f · ⑥ mal formado → 400, sin factura' },
  { fichero: 'src/modules/quotes/domain/plazosVigentes.repo.ts', de: "if (importe !== undefined && (typeof importe !== 'number' || !Number.isFinite(importe))) return undefined;", a: '', cae: 'SCRUM-2202f · ⑥ mal formado → 400, sin factura' },
  { fichero: 'src/modules/quotes/domain/plazosVigentes.repo.ts', de: "if (typeof quoteId !== 'number' || !cabeEnColumnaInt(quoteId)) return undefined;", a: '', cae: 'SCRUM-2202f · ⑥ mal formado → 400, sin factura' },
  { fichero: 'src/modules/jobs/domain/trabajoParaElRol.ts', de: "if ('siguienteCobro' in trabajo) out.siguienteCobro = null;", a: '', cae: 'SCRUM-2202f · ⑦ el trabajo dice qué plazo se cobraría, también el de un adicional; al operario, no' },
  { fichero: 'src/modules/jobs/app/routes/jobs.routes.ts', de: 'const porCobrar = primeroConTramoPendiente(dinero.aceptados, job.quoteId, resolveBillingPlan, rectificadasEnteras);', a: 'const porCobrar = dinero.quoteDelPlan;', cae: 'SCRUM-2202f · ⑦ el trabajo dice qué plazo se cobraría, también el de un adicional; al operario, no' },
  { fichero: 'public/dashboard/js/jobDetailView.js', de: 'body: job.siguienteCobro ? JSON.stringify({ quoteId: job.siguienteCobro.quoteId, tramo: job.siguienteCobro.tramo, importe: job.siguienteCobro.importe }) : undefined', a: '', cae: 'SCRUM-2202f · ⑧ las tres pantallas mandan el plazo que enseñan, y tras el 409 enseñan el que toca' },
  { fichero: 'public/dashboard/js/jobsView.js', de: 'body: j.siguienteCobro ? JSON.stringify({ quoteId: j.siguienteCobro.quoteId, tramo: j.siguienteCobro.tramo, importe: j.siguienteCobro.importe }) : undefined', a: '', cae: 'SCRUM-2202f · ⑧ las tres pantallas mandan el plazo que enseñan, y tras el 409 enseñan el que toca' },
  { fichero: 'public/dashboard/js/quotesDetailView.js', de: 'body: elPlazoQueSeVe,', a: '', cae: 'SCRUM-2202f · ⑧ las tres pantallas mandan el plazo que enseñan, y tras el 409 enseñan el que toca' },
];

const JOBS = 'jobs/app/routes/jobs';
const QUOTES = 'system/app/routes/quotesAdmin';
const Q = 600;
const JOB = 80;
const plan = (a, b = 1 - a) => [{ label: 'Anticipo', percentage: a }, { label: 'Final', percentage: b }];
const facturas = () => base.tablas.invoice.map((f) => [f.quoteId, Number(f.total)]);
const numero = () => base.tablas.merchant.find((m) => m.id === NEGOCIO).nextInvoiceNumber;
const presupuesto = () => base.tablas.quote.find((q) => q.id === Q);
const yaFacturado = (quoteId, total, stageLabel) => base.tablas.invoice.push({
  id: ++base.siguiente, merchantId: NEGOCIO, customerId: CLIENTE, quoteId, number: `F-${base.siguiente}`, type: 'F1', status: 'pending', total: String(total),
  currency: 'EUR', stageLabel, rectifiesId: null, chargeId: null, paidAt: null, createdAt: new Date(), vfEstado: 'sellada',
});
/** Un trabajo terminado con 1.210 € aceptados a medias, 605 + 605. */
function obra(customBillingPlan = plan(0.5)) {
  empezar();
  trabajo({ id: JOB, quoteId: Q, customBillingPlan });
  base.tablas.job[0].status = 'terminado';
}
/** Los dos caminos que facturan un plazo desde el panel. */
const CAMINOS = [
  { nombre: 'presupuesto', codigo: 'version_superada', exito: 201, visto: (v) => v, pulsar: (body) => pedir(QUOTES, 'post', '/:id/invoice', { params: { id: String(Q) }, body }) },
  { nombre: 'trabajo', codigo: 'trabajo_cambiado', exito: 200, visto: (v) => ({ quoteId: Q, ...v }), pulsar: (body) => pedir(JOBS, 'post', '/:id/collect-rest', { params: { id: String(JOB) }, body }) },
];
/** 409 con su código de siempre y sin frase, sin haber facturado nada ni llegado a pedir número. */
async function noFactura(c, body, que) {
  const antes = [facturas().length, numero()];
  const r = await c.pulsar(body);
  assert.deepEqual(r, { estado: 409, cuerpo: { error: c.codigo } }, `🔴 ${c.nombre} · ${que}: ${JSON.stringify(r)}`);
  assert.deepEqual([facturas().length, numero()], antes, `🔴 ${c.nombre} · ${que}: ha facturado o ha gastado número`);
}

test('SCRUM-2202f · ① el plazo ya es otro → 409, sin factura y sin número', async () => {
  for (const c of CAMINOS) {
    obra();
    yaFacturado(Q, 605, 'Anticipo');
    await noFactura(c, c.visto({ tramo: 0, importe: 605 }), 'se veía el primero y toca el segundo');
    await noFactura(c, c.visto({ tramo: 0 }), 'lo mismo, sin importe');
    const r = await c.pulsar(c.visto({ tramo: 1, importe: 605 }));
    assert.equal(r.estado, c.exito, JSON.stringify(r));
    assert.deepEqual(facturas(), [[Q, 605], [Q, 605]]);
  }
});

test('SCRUM-2202f · ② el plazo cambia mientras se espera el turno → 409, sin factura y sin número', async () => {
  for (const c of CAMINOS) {
    obra();
    const pasos = [];
    base.fallar = (op) => {
      pasos.push(op);
      // Justo antes del recuento de dentro entra la factura de otra petición.
      if (op === 'invoice.count') { yaFacturado(Q, 605, 'Anticipo'); }
      return false;
    };
    await noFactura(c, c.visto({ tramo: 0, importe: 605 }), 'otra petición ha facturado el primero');
    const contado = pasos.indexOf('invoice.count');
    assert.ok(contado > 0, '🔴 CIEGO: no se ha recontado');
    assert.ok(!pasos.slice(contado).some((p) => /^merchant\.update|^invoice\.create/.test(p)), `🔴 ${c.nombre}: ha llegado a pedir número: ${pasos.slice(contado)}`);
  }
});

test('SCRUM-2202f · ③ el mismo plazo con otro importe → 409, sin factura y sin número', async () => {
  for (const c of CAMINOS) {
    obra();
    presupuesto().customBillingPlan = plan(0.3);
    await noFactura(c, c.visto({ tramo: 0, importe: 605 }), 'el primero ya no es de 605');
    const r = await c.pulsar(c.visto({ tramo: 0, importe: 363 }));
    assert.equal(r.estado, c.exito, JSON.stringify(r));
    assert.deepEqual(facturas(), [[Q, 363]]);
  }
});

test('SCRUM-2202f · ④ desde el trabajo, el plazo de otro presupuesto → 409', async () => {
  const [, c] = CAMINOS;
  obra([{ label: 'Todo', percentage: 1 }]);
  base.tablas.quote.push({ ...presupuesto(), id: 601, quoteNumber: 19 });
  yaFacturado(Q, 1210, 'Todo');
  await noFactura(c, { quoteId: Q, tramo: 0, importe: 1210 }, 'se veía el primer presupuesto y toca el adicional');
  const r = await c.pulsar({ quoteId: 601, tramo: 0, importe: 1210 });
  assert.equal(r.estado, 200, JSON.stringify(r));
  assert.deepEqual(facturas(), [[Q, 1210], [601, 1210]]);
});

test('SCRUM-2202f · ⑤ sin decir el plazo se factura el que toca, como siempre', async () => {
  for (const c of CAMINOS) for (const body of [{}, undefined]) {
    obra();
    yaFacturado(Q, 605, 'Anticipo');
    const r = await c.pulsar(body);
    assert.equal(r.estado, c.exito, JSON.stringify(r));
    assert.deepEqual(facturas(), [[Q, 605], [Q, 605]]);
  }
});

test('SCRUM-2202f · ⑥ mal formado → 400, sin factura', async () => {
  const MALOS = [{ tramo: '0' }, { tramo: null }, { tramo: -1 }, { tramo: 0.5 }, { tramo: true }, { importe: 605 }, { tramo: 0, importe: '605' }, { tramo: 0, importe: null }];
  for (const c of CAMINOS) {
    const suyos = c.nombre === 'trabajo' ? [{ quoteId: Q }, { tramo: 0, quoteId: undefined }, { tramo: 0, quoteId: String(Q) }, { tramo: 0, quoteId: 2 ** 40 }] : [];
    for (const malo of [...MALOS.map(c.visto), ...suyos]) {
      obra();
      const r = await c.pulsar(malo);
      assert.deepEqual(r, { estado: 400, cuerpo: { error: 'invalid_tramo' } }, `🔴 ${c.nombre} · ${JSON.stringify(malo)}`);
      assert.deepEqual(facturas(), []);
    }
  }
});

test('SCRUM-2202f · ⑦ el trabajo dice qué plazo se cobraría, también el de un adicional; al operario, no', async () => {
  const leer = async () => {
    const ficha = (await pedir(JOBS, 'get', '/:id', { params: { id: String(JOB) } })).cuerpo;
    const [fila] = (await pedir(JOBS, 'get', '/')).cuerpo;
    assert.deepEqual(fila.siguienteCobro, ficha.siguienteCobro, '🔴 la lista y la ficha dicen plazos distintos');
    return ficha;
  };
  obra(plan(0.3));
  base.tablas.quote.push({ ...presupuesto(), id: 601, quoteNumber: 19, customBillingPlan: [{ label: 'Todo', percentage: 1 }], status: 'sent' });
  assert.deepEqual((await leer()).siguienteCobro, { quoteId: Q, tramo: 0, importe: 363 });
  yaFacturado(Q, 363, 'Anticipo');
  const enMedio = await leer();
  assert.deepEqual(enMedio.siguienteCobro, { quoteId: Q, tramo: 1, importe: 847 });
  assert.equal(enMedio.nextStage.amount, 847, '🔴 el importe que se enseña y el que se manda no son el mismo');
  yaFacturado(Q, 847, 'Final');
  assert.equal((await leer()).siguienteCobro, null, '🔴 el adicional no está aceptado: no hay nada que cobrar');
  base.tablas.quote[1].status = 'accepted';
  assert.deepEqual((await leer()).siguienteCobro, { quoteId: 601, tramo: 0, importe: 1210 });

  const { trabajoParaElRol } = requiere(rutaDe('dist/modules/jobs/domain/trabajoParaElRol.js'));
  const suya = trabajoParaElRol(await leer(), 'tecnico');
  assert.ok('siguienteCobro' in suya);
  assert.equal(suya.siguienteCobro, null, '🔴 al operario le llega el plazo');
});

// ── Las pantallas de verdad, contra las rutas de verdad ───────────────────────────────────────────────
const respiro = () => new Promise((ok) => setTimeout(ok, 20));
let enCurso = 0;
/** Hasta que la pantalla lleva un rato sin pedir nada: un plazo fijo se quedaría corto en una máquina lenta. */
async function espera() {
  for (let quieta = 0, i = 0; quieta < 4; i += 1) { assert.ok(i < 500, '🔴 CIEGO: la pantalla no para de pedir'); await respiro(); quieta = enCurso ? 0 : quieta + 1; }
}
const texto = (n) => String((n && n.textContent) || '');
const respuesta = ({ estado, cuerpo }) => ({ ok: estado < 300, status: estado, headers: { get: () => 'application/json' }, json: async () => cuerpo, text: async () => JSON.stringify(cuerpo) });
const PANTALLAS = {
  presupuesto: { vista: 'renderQuoteDetailView', id: Q, boton: (n) => n.id === 'btn-generate-invoice', manda: (t, i) => ({ tramo: t, importe: i }) },
  ficha: { vista: 'renderJobDetailView', id: JOB, boton: (n) => n.dataset && n.dataset.accion === 'cta', manda: (t, i) => ({ quoteId: Q, tramo: t, importe: i }) },
  lista: { vista: 'renderJobsView', boton: (n) => n.tagName === 'BUTTON' && /Cobrar el resto/.test(texto(n)), manda: (t, i) => ({ quoteId: Q, tramo: t, importe: i }) },
};
async function abrir(cual) {
  const p = PANTALLAS[cual];
  const v = { mandado: [], contestado: [] };
  const contesta = async (url, o = {}) => {
    const u = String(url).replace(/^.*\/admin/, '/admin').replace(/\?.*$/, '');
    if (o.method && o.method !== 'GET') {
      const body = o.body === undefined ? {} : JSON.parse(o.body);
      v.mandado.push(body);
      const r = /\/collect-rest$/.test(u) ? await pedir(JOBS, 'post', '/:id/collect-rest', { params: { id: String(JOB) }, body })
        : await pedir(QUOTES, 'post', '/:id/invoice', { params: { id: String(Q) }, body });
      v.contestado.push([r.estado, r.cuerpo.error ?? null]);
      return respuesta(r);
    }
    if (u === `/admin/jobs/${JOB}`) return respuesta(await pedir(JOBS, 'get', '/:id', { params: { id: String(JOB) } }));
    if (u === '/admin/jobs') return respuesta(await pedir(JOBS, 'get', '/'));
    if (u === `/admin/quotes/${Q}`) return respuesta(await pedir(QUOTES, 'get', '/:id', { params: { id: String(Q) } }));
    return respuesta({ estado: 200, cuerpo: /\/admin\/partes/.test(u) ? { partes: [] } : /\/admin\/merchant/.test(u) ? { name: 'Taller' } : [] });
  };
  const fetch = async (...a) => { enCurso += 1; try { return await contesta(...a); } finally { enCurso -= 1; } };
  const b = cargarDashboard(RAIZ, { red: { fetch, navigator: { userAgent: 'banco', language: 'es-ES', onLine: true, serviceWorker: { register: async () => ({}) } } } });
  Object.assign(b.ctx, { appUserRole: 'admin', appModoEmision: 'fiscal', renderAppView() {}, showToast() {}, preguntarAntesDeFacturar: async () => true });
  const r = await pintarVista(b, p.vista, p.id);
  assert.equal(r.error, null, `🔴 CIEGO: ${cual} no monta: ${r.error && r.error.message}`);
  await espera();
  v.boton = () => {
    if (cual === 'lista') verTodosLosTrabajos(r.contenedor);
    const n = todos(r.contenedor).find(p.boton);
    assert.ok(n, `🔴 CIEGO: ${cual}: no está el botón`);
    return n;
  };
  const pulsar = async (n) => { for (const f of n._oyentes.click || []) f.call(n, { type: 'click', target: n, currentTarget: n, preventDefault() {}, stopPropagation() {} }); await espera(); };
  v.cobrar = async () => {
    await pulsar(v.boton());
    if (cual === 'presupuesto') return;
    const si = todos(b.ctx.document.body).find((x) => x.getAttribute && x.getAttribute('data-confirmar-envio-enviar') !== null);
    assert.ok(si, `🔴 CIEGO: ${cual} no ha preguntado`);
    await pulsar(si);
  };
  return v;
}

test('SCRUM-2202f · ⑧ las tres pantallas mandan el plazo que enseñan, y tras el 409 enseñan el que toca', async () => {
  for (const [cual, p] of Object.entries(PANTALLAS)) {
    obra(plan(0.6));
    const v = await abrir(cual);
    // Con la pantalla abierta, otra persona cambia los plazos.
    presupuesto().customBillingPlan = [{ label: 'Señal', percentage: 0.3 }, { label: 'Final', percentage: 0.7 }];
    await v.cobrar();
    assert.deepEqual([v.mandado, v.contestado.map((x) => x[0]), facturas()], [[p.manda(0, 726)], [409], []], `🔴 ${cual}`);
    // Y otra petición factura el primero, con la pantalla ya leída de nuevo.
    yaFacturado(Q, 363, 'Señal');
    await v.cobrar();
    assert.deepEqual([v.mandado[1], v.contestado[1][0], facturas()], [p.manda(0, 363), 409, [[Q, 363]]], `🔴 ${cual}`);
    assert.match(texto(v.boton()), /847/, `🔴 ${cual}: tras el 409 no enseña el plazo que toca`);
    assert.equal(v.boton().disabled, false);
    await v.cobrar();
    assert.deepEqual([v.mandado[2], v.contestado[2][1], facturas()], [p.manda(1, 847), null, [[Q, 363], [Q, 847]]], `🔴 ${cual}`);
  }
});
