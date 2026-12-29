// tests/scrum1986m-la-pantalla-se-recarga.test.mjs — SCRUM-1986 (m)
//
// SI AL FACTURAR LOS PLAZOS YA SON OTROS, LA PANTALLA SE RECARGA. El servidor no emite (409), y sin recargar el botón
// seguiría enseñando el importe de antes: al repetir se confirmaría una cifra y saldría otra. El aviso de siempre se
// queda a la vista. Con cualquier otra respuesta, todo como estaba.
//
// Por el camino real: las tres pantallas de verdad y el `apiRequest` de verdad. La red es falsa.
import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { cargarDashboard, pintarVista, todos, verTodosLosTrabajos } from './_banco-vistas.mjs';

const RAIZ = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');

export const MUTACIONES_QUE_ME_TUMBAN = [
  { fichero: 'public/dashboard/js/quotesDetailView.js', de: "if (res.status === 409 && ['version_superada', 'has_billing_plan'].includes(data.error)) {", a: 'if (false) {',
    cae: 'SCRUM-1986m · presupuesto: los plazos ya son otros → se recarga con su importe, y el aviso se queda' },
  { fichero: 'public/dashboard/js/quotesDetailView.js', de: "if (res.status === 409 && ['version_superada', 'has_billing_plan'].includes(data.error)) {", a: 'if (true) {',
    cae: 'SCRUM-1986m · control: con cualquier otra respuesta, ninguna de las tres pantallas se recarga' },
  { fichero: 'public/dashboard/js/quotesDetailView.js', de: "if (avisoAlVolver) avisarALaVista('error', avisoAlVolver);", a: '',
    cae: 'SCRUM-1986m · presupuesto: los plazos ya son otros → se recarga con su importe, y el aviso se queda' },
  { fichero: 'public/dashboard/js/jobDetailView.js', de: "if (nextAct.kind === 'cobrar' && err && err.status === 409 && err.code === 'trabajo_cambiado') {", a: 'if (false) {',
    cae: 'SCRUM-1986m · ficha del trabajo: los plazos ya son otros → se recarga con su importe, y el aviso se queda' },
  { fichero: 'public/dashboard/js/jobDetailView.js', de: "if (avisoAlVolver) setStatus('error', avisoAlVolver);", a: '',
    cae: 'SCRUM-1986m · ficha del trabajo: los plazos ya son otros → se recarga con su importe, y el aviso se queda' },
  { fichero: 'public/dashboard/js/jobsView.js', de: "if (err && err.status === 409 && err.code === 'trabajo_cambiado' && b.isConnected !== false) { refresh(); return; }", a: '',
    cae: 'SCRUM-1986m · lista de trabajos: los plazos ya son otros → se recarga con su importe, y avisa una vez' },
];

const respirar = (ms = 60) => new Promise((r) => setTimeout(r, ms));
const texto = (n) => String((n && n.textContent) || '');
const respuesta = (status, cuerpo) => ({
  ok: status < 300, status, statusText: String(status), headers: { get: () => 'application/json' },
  json: async () => cuerpo, text: async () => JSON.stringify(cuerpo),
});
const pulsar = async (n) => {
  for (const f of (n._oyentes && n._oyentes.click) || []) f.call(n, { type: 'click', target: n, currentTarget: n, preventDefault() {}, stopPropagation() {} });
  await respirar();
};
const NO_SALIO = 'No se ha podido generar la factura. Antes de repetir, mira en Facturas si ha salido.';
const eur = (amount) => ({ amount, currency: 'EUR' });

const PRESUPUESTO = {
  id: 1, number: 1, quoteNumber: 1, revision: 0, numeroConRevision: 'P1', revisiones: [], vigenteId: 1, status: 'accepted',
  total: '1210.00', currency: 'EUR', payToken: 'tok', createdAt: '2026-12-20T10:00:00.000Z', updatedAt: '2026-12-20T10:00:00.000Z',
  lines: [{ concept: 'Obra', qty: 1, price: 1000, tax: 0.21 }], paymentTerms: null, tiers: null, invoices: [], clausulasExcluidas: [],
  customer: { id: 3, name: 'Cliente de Prueba', phone: '34000000002', email: null, notes: null, tieneNumeroDeContacto: true },
};
const conTramos = (primero) => ({ ...PRESUPUESTO, hasCustomPlan: true,
  customBillingPlan: [{ label: 'Anticipo', percentage: primero / 1210 }, { label: 'Final', percentage: 1 - primero / 1210 }],
  nextStage: { label: 'Anticipo', ...eur(primero) }, importeProximaFactura: primero });
const TRABAJO = (resto) => ({
  id: 42, status: 'terminado', createdAt: '2026-09-01T09:00:00Z', titulo: 'Reparación caldera', scheduledAt: null,
  customer: { id: 5, name: 'Ana Ruiz', phone: '+34000111222' }, asignados: [], tecnicos: [], operario: null, albaranes: [], partes: [],
  gastos: [], notes: null, quote: { currency: 'EUR', total: 1210 }, direccion: null, invoices: [], totalAceptado: 1210, totalCobrado: 0,
  remaining: eur(resto), pendingStagesCount: 1, nextStage: { label: 'Final', ...eur(resto) }, hasCustomPlan: true,
});

/** Las tres pantallas. `ahora()` dice qué sirve el servidor; `contesta()`, qué responde al facturar. */
const PANTALLAS = {
  presupuesto: { vista: 'renderQuoteDetailView', ruta: /\/admin\/quotes\/1$/, id: 1, boton: (n) => n.id === 'btn-generate-invoice' },
  ficha: { vista: 'renderJobDetailView', ruta: /\/admin\/jobs\/42$/, id: 42, boton: (n) => n.dataset && n.dataset.accion === 'cta' },
  lista: { vista: 'renderJobsView', ruta: /\/admin\/jobs$/, boton: (n) => n.tagName === 'BUTTON' && /Cobrar el resto/.test(texto(n)) },
};
async function abrir(cual, ahora, contesta) {
  const p = PANTALLAS[cual];
  const posts = [];
  let lecturas = 0;
  const b = cargarDashboard(RAIZ, { red: {
    navigator: { userAgent: 'banco', language: 'es-ES', onLine: true, serviceWorker: { register: async () => ({}) } },
    fetch: async (url, o = {}) => {
      const u = String(url);
      if (String(o.method || 'GET').toUpperCase() !== 'GET') { posts.push(u); return contesta(); }
      if (p.ruta.test(u)) { lecturas += 1; const d = structuredClone(ahora()); return respuesta(200, cual === 'lista' ? [d] : d); }
      return respuesta(200, /\/admin\/partes/.test(u) ? { partes: [] } : /\/admin\/merchant/.test(u) ? { name: 'Taller' } : []);
    },
  } });
  Object.assign(b.ctx, { appUserRole: 'admin', appModoEmision: 'fiscal', renderAppView() {}, preguntarAntesDeFacturar: async (d) => { preguntas.push(d.importe); return true; } });
  const preguntas = [];
  const toasts = [];
  b.ctx.showToast = (m) => { toasts.push(String(m)); };
  const r = await pintarVista(b, p.vista, p.id);
  assert.equal(r.error, null, `🔴 SUELO: ${cual} no monta: ${r.error && r.error.message}`);
  await respirar();
  const boton = () => {
    if (cual === 'lista') verTodosLosTrabajos(r.contenedor);
    const n = todos(r.contenedor).find(p.boton);
    assert.ok(n, `🔴 CIEGO: ${cual}: no encuentro el botón`);
    return n;
  };
  return {
    boton, posts, preguntas, toasts,
    lecturas: () => lecturas,
    // SCRUM-2202k · también los ámbar. Fundador, 29-dic-2026 16:55:21.435Z, uuid 1e225d4a-1390-4f60-8066-252a70501f6e: «sí, que esa prueba del cobro
    // cuente también los avisos en ámbar, y sube el aviso del cobro».
    avisos: () => todos(r.contenedor).filter((x) => /^alert (error|warning)$/.test(String(x.className || ''))).map(texto),
    async cobrar() {
      await pulsar(boton());
      if (cual === 'presupuesto') return;
      const enviar = todos(b.ctx.document.body).find((x) => x.getAttribute && x.getAttribute('data-confirmar-envio-enviar') !== null);
      assert.ok(enviar, `🔴 CIEGO: ${cual} no ha preguntado`);
      await pulsar(enviar);
    },
  };
}

test('SCRUM-1986m · presupuesto: los plazos ya son otros → se recarga con su importe, y el aviso se queda', async () => {
  let dato = conTramos(726);
  const v = await abrir('presupuesto', () => dato, () => { dato = conTramos(363); return respuesta(409, { error: 'version_superada' }); });
  assert.match(texto(v.boton()), /726/, '🔴 SUELO: el botón no enseña el importe');
  await v.cobrar();
  assert.deepEqual([v.posts.length, v.lecturas(), v.avisos()], [1, 2, [NO_SALIO]]);
  assert.match(texto(v.boton()), /363/, '🔴 el botón sigue con el importe de antes');
  assert.equal(v.boton().disabled, false);
  await v.cobrar();
  assert.equal(v.preguntas.length, 2);
  assert.match(v.preguntas[1], /363/, '🔴 se vuelve a preguntar con el importe de antes');
});

test('SCRUM-1986m · presupuesto sin plazos: si ya los tiene, se recarga y se queda la frase del servidor', async () => {
  const FRASE = 'Este presupuesto tiene plan de tramos: su factura se emite por tramos, no a mano.';
  let dato = { ...PRESUPUESTO, paymentTerms: 'MANUAL', hasCustomPlan: false, customBillingPlan: null, nextStage: null };
  const v = await abrir('presupuesto', () => dato, () => { dato = conTramos(363); return respuesta(409, { error: 'has_billing_plan', message: FRASE }); });
  await v.cobrar();
  assert.deepEqual([v.posts, v.lecturas(), v.avisos()], [['/admin/quotes/1/invoice-manual'], 2, [FRASE]]);
  assert.match(texto(v.boton()), /363/);
});

test('SCRUM-1986m · ficha del trabajo: los plazos ya son otros → se recarga con su importe, y el aviso se queda', async () => {
  let dato = TRABAJO(484);
  const v = await abrir('ficha', () => dato, () => { dato = TRABAJO(847); return respuesta(409, { error: 'trabajo_cambiado' }); });
  assert.match(texto(v.boton()), /484/, '🔴 SUELO: el botón no enseña el importe');
  await v.cobrar();
  assert.deepEqual([v.posts.length, v.lecturas(), v.avisos()], [1, 2, ['No se pudo completar la acción']]);
  assert.match(texto(v.boton()), /847/, '🔴 el botón sigue con el importe de antes');
  assert.equal(v.boton().disabled, false);
});

test('SCRUM-1986m · lista de trabajos: los plazos ya son otros → se recarga con su importe, y avisa una vez', async () => {
  let dato = TRABAJO(484);
  const v = await abrir('lista', () => dato, () => { dato = TRABAJO(847); return respuesta(409, { error: 'trabajo_cambiado' }); });
  assert.match(texto(v.boton()), /484/, '🔴 SUELO: el botón no enseña el importe');
  await v.cobrar();
  assert.deepEqual([v.posts.length, v.lecturas(), v.toasts], [1, 2, ['No se pudo generar el cobro']]);
  assert.match(texto(v.boton()), /847/, '🔴 el botón sigue con el importe de antes');
});

test('SCRUM-1986m · control: con cualquier otra respuesta, ninguna de las tres pantallas se recarga', async () => {
  const OTRAS = [
    () => respuesta(500, { error: 'internal_error' }),
    () => respuesta(503, { error: 'serie_ocupada', message: 'x' }),
    () => respuesta(409, { error: 'no_more_invoices_for_payment_terms' }),
    () => { throw new TypeError('Failed to fetch'); },
  ];
  for (const [cual, dato] of [['presupuesto', conTramos(726)], ['ficha', TRABAJO(484)], ['lista', TRABAJO(484)]]) {
    for (const otra of OTRAS) {
      const v = await abrir(cual, () => dato, otra);
      const antes = texto(v.boton());
      await v.cobrar();
      assert.deepEqual([v.posts.length, v.lecturas(), v.boton().disabled, texto(v.boton())], [1, 1, false, antes], `🔴 ${cual} · ${otra}`);
      assert.equal(v.avisos().length + v.toasts.length, 1, `🔴 ${cual} · ${otra}: el fallo tiene que avisar una vez`);
    }
  }
});
