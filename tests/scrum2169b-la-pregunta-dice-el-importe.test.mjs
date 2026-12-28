// SCRUM-2169b · ANTES DE COBRAR SE DICE POR CUÁNTO SALE LA FACTURA. El botón puede decir «Cobrar el resto (1.210 €)» y la factura ser de un plazo
// de 605 €: la pregunta dice 605. La cifra es la que manda el servidor, y aquí se comprueba contra la factura que esa ruta crea DE VERDAD, sobre
// la base en memoria, con IVA, descuentos, redondeos, plazos desiguales y un presupuesto adicional.
import test from 'node:test';
import assert from 'node:assert/strict';
import net from 'node:net';
import { fileURLToPath } from 'node:url';
import { base, empezar, pedir, trabajo, L, NEGOCIO, CLIENTE } from './_banco-volver-a-facturar.mjs';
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
  { fichero: 'public/dashboard/js/confirmarEnvio.js', de: 'fmtMoneyEs(cobro.importe, tramo.currency)', a: 'fmtMoneyEs(job.remaining.amount, tramo.currency)', cae: 'SCRUM-2169b · ① la pregunta dice el importe de la factura que sale, al céntimo' },
  { fichero: 'public/dashboard/js/confirmarEnvio.js', de: 'fmtMoneyEs(cobro.importe, tramo.currency)', a: 'fmtMoneyEs(job.nextStage ? job.nextStage.amount : cobro.importe, tramo.currency)', cae: 'SCRUM-2169b · ② sin importe seguro, la frase de siempre, sin cifra' },
  { fichero: 'public/dashboard/js/confirmarEnvio.js', de: 'const tramo = cobro ? { amount: cobro.importe, currency: monedaDelCobro(job) } : job && job.nextStage;', a: 'const tramo = job && job.nextStage;', cae: 'SCRUM-2169b · ① la pregunta dice el importe de la factura que sale, al céntimo' },
  { fichero: 'public/dashboard/js/confirmarEnvio.js', de: '  if (cobro && tramo.currency && centimos(tramo) > 0) {', a: '  if (cobro) {', cae: 'SCRUM-2169b · ② sin importe seguro, la frase de siempre, sin cifra' },
  { fichero: 'public/dashboard/js/confirmarEnvio.js', de: 'vistas.every((m) => m && m === vistas[0])', a: 'true', cae: 'SCRUM-2169b · ② sin importe seguro, la frase de siempre, sin cifra' },
  { fichero: 'public/dashboard/js/confirmarEnvio.js', de: 'esTodoLoPendiente ? COBRO_TEXTOS.restoConImporte : COBRO_TEXTOS.siguienteConImporte', a: 'COBRO_TEXTOS.restoConImporte', cae: 'SCRUM-2169b · ① la pregunta dice el importe de la factura que sale, al céntimo' },
  { fichero: 'public/dashboard/js/jobsView.js', de: 'antes: window.antesDeCobrar(j),', a: "antes: '',", cae: 'SCRUM-2169b · ③ en la lista y en la ficha, el botón dice 1.210 y la pregunta 605; al operario, nada' },
  { fichero: 'public/dashboard/js/jobDetailView.js', de: "antes: nextAct.kind === 'cobrar' ? window.antesDeCobrar(job) : '',", a: "antes: '',", cae: 'SCRUM-2169b · ③ en la lista y en la ficha, el botón dice 1.210 y la pregunta 605; al operario, nada' },
];

const JOBS = 'jobs/app/routes/jobs';
const Q = 600;
const JOB = 80;
const llano = (s) => String(s).replace(/[\u00a0\u202f]/g, ' ');
const FIN = ' Una factura generada no se puede editar ni borrar.';
const siguiente = (x) => `Esto genera la factura del siguiente cobro, de ${x}.${FIN}`;
const resto = (x) => `Esto genera la factura de lo que queda por cobrar, ${x}.${FIN}`;
const RESTO = `Esto genera la factura de lo que queda por cobrar.${FIN}`;
const SIGUIENTE = `Esto genera la factura del siguiente cobro.${FIN}`;
const respirar = async (n = 40) => { for (let i = 0; i < n; i += 1) await new Promise((r) => setImmediate(r)); };
const panel = () => cargarDashboard(RAIZ).ctx;
const plan = (...partes) => partes.map((percentage, i) => ({ label: `Plazo ${i + 1}`, percentage }));
const leer = async () => (await pedir(JOBS, 'get', '/:id', { params: { id: String(JOB) } })).cuerpo;
const cobrar = (job) => pedir(JOBS, 'post', '/:id/collect-rest', { params: { id: String(JOB) }, body: job.siguienteCobro });
/** Un trabajo terminado; `cambia` retoca el presupuesto que se cobra. */
function obra({ cambia = () => {}, ...o } = {}) {
  empezar();
  trabajo({ id: JOB, quoteId: Q, customBillingPlan: plan(0.5, 0.5), ...o });
  base.tablas.job[0].status = 'terminado';
  cambia(base.tablas.quote[0]);
}

test('SCRUM-2169b · ① la pregunta dice el importe de la factura que sale, al céntimo', async () => {
  const { antesDeCobrar, fmtMoneyEs } = panel();
  const casos = {
    'a medias': { obra: {}, frases: [siguiente('605,00 €'), resto('605,00 €')] },
    'plazos de 30 y 70': { obra: { customBillingPlan: plan(0.3, 0.7) }, frases: [siguiente('363,00 €'), resto('847,00 €')] },
    'condiciones de siempre, sin plan propio': { obra: { customBillingPlan: null, paymentTerms: 'FIFTY_FIFTY' } },
    'todo de una vez': { obra: { customBillingPlan: null }, frases: [resto('1.210,00 €')] },
    'tres plazos que no salen exactos': { obra: { lineas: [L('Obra', 33.33, { qty: 3 }), L('Pieza', 0.07)], customBillingPlan: plan(0.3333, 0.3333, 0.3334) } },
    'dos tipos de IVA': { obra: { lineas: [L('Obra', 415.55), L('Material', 77.77, { tax: 0.1 })], customBillingPlan: plan(0.4, 0.6), cambia: (q) => { q.total = (415.55 * 1.21 + 77.77 * 1.1).toFixed(2); } } },
    'descuento en una línea': { obra: { lineas: [L('Obra', 1000, { dto: 15 })], cambia: (q) => { q.total = '1028.50'; } } },
    'descuento en todo el presupuesto': { obra: { cambia: (q) => { q.discountGlobalAmount = '121.00'; q.total = '1089.00'; } } },
  };
  let facturadas = 0;
  for (const [caso, c] of Object.entries(casos)) {
    obra(c.obra);
    const frases = [];
    for (let vez = 0; vez < 5; vez += 1) {
      const job = await leer();
      if (!job.siguienteCobro) break;
      const frase = llano(antesDeCobrar(job));
      frases.push(frase);
      const r = await cobrar(job);
      assert.equal(r.estado, 200, `🔴 CIEGO: ${caso}: no se ha facturado: ${JSON.stringify(r.cuerpo)}`);
      facturadas += 1;
      const total = llano(fmtMoneyEs(Number(base.tablas.invoice.at(-1).total), 'EUR'));
      assert.ok(frase === siguiente(total) || frase === resto(total), `🔴 ${caso}: la factura sale por ${total} y la pregunta dice «${frase}»`);
    }
    assert.ok(frases.length > 0, `🔴 CIEGO: ${caso}: no había nada que cobrar`);
    if (c.frases) assert.deepEqual(frases, c.frases, `🔴 ${caso}`);
  }
  assert.ok(facturadas >= 14, `🔴 CIEGO: solo ${facturadas} facturas comparadas`);

  // El original ya facturado y un adicional pendiente: es la del adicional.
  obra({ customBillingPlan: null });
  base.tablas.quote.push({ ...base.tablas.quote[0], id: 601, quoteNumber: 19, total: '242.00', lines: [L('Extra', 200)], customBillingPlan: plan(0.5, 0.5) });
  assert.equal(llano(antesDeCobrar(await leer())), siguiente('1.210,00 €'));
  await cobrar(await leer());
  assert.equal(llano(antesDeCobrar(await leer())), siguiente('121,00 €'), '🔴 el importe no es el del presupuesto adicional');
  await cobrar(await leer());
  assert.equal(Number(base.tablas.invoice.at(-1).total), 121);
  assert.equal(llano(antesDeCobrar(await leer())), resto('121,00 €'));
});

test('SCRUM-2169b · ② sin importe seguro, la frase de siempre, sin cifra', () => {
  const { antesDeCobrar } = panel();
  const eur = (amount, currency = 'EUR') => ({ amount, currency });
  const job = (mas) => ({ remaining: eur(1210), nextStage: eur(605), quote: { id: Q, currency: 'EUR' }, siguienteCobro: { quoteId: Q, tramo: 0, importe: 605 }, ...mas });
  assert.equal(llano(antesDeCobrar(job())), siguiente('605,00 €'), '🔴 CIEGO: con todo en su sitio no dice el importe');
  assert.equal(llano(antesDeCobrar(job({ nextStage: eur(300) }))), siguiente('605,00 €'), '🔴 dice el plazo de otra factura, no el que se manda');
  for (const [caso, mas] of Object.entries({
    'el servidor no lo manda': { siguienteCobro: null },
    'sin importe': { siguienteCobro: { quoteId: Q, tramo: 0 } },
    'importe que no es un número': { siguienteCobro: { quoteId: Q, tramo: 0, importe: 'x' } },
    'importe cero': { siguienteCobro: { quoteId: Q, tramo: 0, importe: 0 } },
    'no se sabe la moneda': { remaining: null },
    'dos monedas': { quote: { id: Q, currency: 'USD' } },
  })) assert.equal(antesDeCobrar(job(mas)), SIGUIENTE, `🔴 ${caso}`);
  assert.equal(antesDeCobrar(job({ nextStage: eur(1210), siguienteCobro: null })), RESTO);
});

/** Pinta la lista o la ficha con lo que contesta la ruta de verdad, para ese rol. */
async function abrir(cual, rol, job) {
  const b = cargarDashboard(RAIZ);
  b.ctx.apiRequest = async (u, o = {}) => {
    assert.ok(!o.method || o.method === 'GET', '🔴 se ha mandado algo sin contestar a la pregunta');
    if (/\/admin\/jobs$/.test(u)) return [structuredClone(job)];
    if (/\/admin\/jobs\/\d+$/.test(u)) return structuredClone(job);
    return /\/admin\/partes/.test(u) ? { partes: [] } : /\/admin\/merchant/.test(u) ? { name: 'Taller' } : [];
  };
  Object.assign(b.ctx, { appUserRole: rol, appModoEmision: 'fiscal', showToast() {} });
  const r = await pintarVista(b, cual === 'lista' ? 'renderJobsView' : 'renderJobDetailView', JOB);
  assert.equal(r.error, null, `🔴 CIEGO: ${cual} no monta: ${r.error && r.error.message}`);
  await respirar();
  if (cual === 'lista') verTodosLosTrabajos(r.contenedor);
  const boton = todos(r.contenedor).find((n) => n.tagName === 'BUTTON' && /Cobrar el resto|Cobrar siguiente/.test(String(n.textContent)));
  return { b, r, boton };
}

test('SCRUM-2169b · ③ en la lista y en la ficha, el botón dice 1.210 y la pregunta 605; al operario, nada', async () => {
  obra({ customBillingPlan: null, paymentTerms: 'FIFTY_FIFTY' });
  const job = await leer();
  const { trabajoParaElRol } = (await import('./_banco-emision-con-estado.mjs')).requiere(fileURLToPath(new URL('../dist/modules/jobs/domain/trabajoParaElRol.js', import.meta.url)));
  for (const cual of ['lista', 'ficha']) {
    const { b, r, boton } = await abrir(cual, 'admin', job);
    assert.ok(boton, `🔴 CIEGO: ${cual}: no está el botón de cobrar`);
    assert.match(llano(boton.textContent), /Cobrar el resto \(1\.210,00 €\)/, 'el rótulo del botón no se toca aquí');
    for (const f of boton._oyentes.click) f.call(boton, { type: 'click', target: boton, currentTarget: boton, preventDefault() {}, stopPropagation() {} });
    await respirar();
    const caja = todos(b.ctx.document.body).find((x) => x.getAttribute && x.getAttribute('data-confirmar-envio') !== null);
    assert.ok(caja, `🔴 CIEGO: ${cual}: no hay pregunta`);
    assert.equal(llano(todos(caja).find((n) => n.tagName === 'P').textContent), siguiente('605,00 €'), `🔴 ${cual}`);

    const suya = await abrir(cual, 'tecnico', trabajoParaElRol(structuredClone(job), 'tecnico'));
    assert.equal(suya.boton, undefined, `🔴 ${cual}: el operario ve el botón de cobrar`);
    const loQueSeLee = (x) => llano(todos(x.b.ctx.document.body).concat(todos(x.r.contenedor)).map((n) => n.textContent).join(' '));
    assert.match(loQueSeLee({ b, r }), /605|Esto genera la factura/, '🔴 CIEGO: al administrador tampoco se le lee');
    assert.doesNotMatch(loQueSeLee(suya), /605|Esto genera la factura/,  `🔴 ${cual}: el operario ve el importe de la factura`);
  }
});
