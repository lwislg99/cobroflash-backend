// tests/scrum1832-fecha-de-cobro-trabajo-y-presupuesto.test.mjs — SCRUM-1832 (S2, hijo de SCRUM-1618)
//
// LOS DOS CAMINOS DE «PAGADA» QUE QUEDABAN SIN FECHA: la ficha del TRABAJO y la del PRESUPUESTO.
//
// La ficha de factura y el lote ya dejan decir cuándo se cobró (SCRUM-1618). Estos dos botones
// seguían mandando `{ status: 'paid' }`, así que un cobro del 31 de marzo marcado el 2 de abril desde
// el trabajo quedaba en abril.
//
// Se mide lo que HACE la pantalla (la vista real en el banco, pulsada), no cómo está escrita:
//   · el campo existe, con el texto firmado, y nace VACÍO;
//   · con fecha, el PUT lleva `paidAt`; sin fecha, el cuerpo es el de siempre, byte a byte;
//   · en el trabajo, encima del «¿Cómo lo has cobrado?» del 10 % (SCRUM-1804): viajan los dos;
//   · en el presupuesto, usar los campos NO abre la factura (la tarjeta entera es pulsable);
//   · en los dos, la fecha que el servidor rechaza se dice con SU frase, no con un código.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { cargarDashboard, pintarVista, todos } from './_banco-vistas.mjs';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

/** Las mutaciones que tienen que tumbarme (SCRUM-745). */
export const MUTACIONES_QUE_ME_TUMBAN = [
  {
    fichero: 'public/dashboard/js/jobDetailView.js',
    de: 'cuerpoPagada = window.cuerpoConFechaDeCobro(cuerpoPagada, inpFechaCobro);',
    a: 'cuerpoPagada = cuerpoPagada;',
    cae: 'SCRUM-1832 · trabajo · 🔴 con fecha',
  },
  {
    fichero: 'public/dashboard/js/quotesDetailView.js',
    de: 'cuerpoPagada = window.cuerpoConFechaDeCobro(cuerpoPagada, inpFechaCobro);',
    a: 'cuerpoPagada = cuerpoPagada;',
    cae: 'SCRUM-1832 · presupuesto · 🔴 con fecha',
  },
  {
    fichero: 'public/dashboard/js/quotesDetailView.js',
    de: "zonaCobro.addEventListener('click', (ev) => ev.stopPropagation());",
    a: '',
    cae: 'SCRUM-1832 · presupuesto · 🔴 tocar los campos',
  },
  {
    fichero: 'public/dashboard/js/quotesDetailView.js',
    de: "pagada: ' + mensajeParaPersona({ data }, 'inténtalo de nuevo')",
    a: "pagada: ' + (data.error || 'desconocido')",
    cae: 'SCRUM-1832 · presupuesto · 🔴 la fecha rechazada',
  },
];

const ROTULO = '¿Cuándo lo has cobrado?';
const AYUDA = 'Si lo dejas vacío, se guarda la fecha de hoy.';
const FUTURA = 'Esa fecha no puede ser posterior a hoy.';
const METODOS = [{ valor: 'transfer', rotulo: 'Transferencia' }, { valor: 'cash', rotulo: 'Efectivo' }];
const CREADA = '2026-03-21T10:00:00.000Z';

const TRABAJO = (factura) => ({
  id: 1832, status: 'en_curso', createdAt: '2026-03-20T09:00:00Z', titulo: 'ZZ reforma',
  customer: { id: 5, name: 'ZZCLIENTE Ejemplo', phone: null, mobile: null },
  asignados: [], operario: null, gastos: [], notes: '', albaranes: [], partes: [],
  quote: null, direccion: null, totalAceptado: 121, totalCobrado: 0, estadoCobro: 'Pendiente',
  tipoOperacion: 'OPERACIONES_SUELTAS',
  invoices: [{
    id: 91, number: 'F-2026-0091', status: 'pending', type: 'F1', total: 121, currency: 'EUR',
    createdAt: CREADA, paidAt: null, chargeId: null, payToken: null, stageLabel: null, rectifiesId: null,
    envioDocumento: null, ...factura,
  }],
});

const PRESUPUESTO = (factura) => ({
  id: 1, number: 1, quoteNumber: 1, revision: 0, numeroConRevision: 'P1', revisiones: [], vigenteId: 1,
  status: 'accepted', total: '121.00', currency: 'EUR', payToken: 'tok1',
  lines: [{ concept: 'Punto de luz', qty: 1, price: 100, tax: 0.21 }],
  createdAt: CREADA, updatedAt: CREADA,
  customer: { id: 3, name: 'ZZCLIENTE Ejemplo', phone: null, email: null, notes: null },
  merchant: { id: 7, name: 'QA 1832', legalName: null, taxId: null, address: null, whatsappPhone: null, defaultCurrency: 'EUR', logoUrl: null },
  charge: null, invoices: [{ id: 91, number: 'F-2026-0091', total: '121.00', currency: 'EUR', status: 'pending', createdAt: CREADA, ...factura }],
  decision: { acceptedAt: CREADA, rejectedAt: null, decisionChannel: 'backoffice', decisionComment: null, rejectionReason: null, paymentTerms: 'FULL_UPFRONT', evidence: null },
  billingPlan: [], nextStage: null, hasCustomPlan: false,
  asignados: [], waDelivery: null, tags: null, internalNotes: null, signatureUrl: null, firmaConTrazo: false,
  albaranOrigen: { elegible: false, jobId: null, motivo: 'sin_trabajo' },
});

/** Monta una de las dos fichas y apunta lo que pide, venga por `apiRequest` o por `fetch`. */
async function montar(camino, { factura = {}, rol = 'admin', rechazo = null } = {}) {
  const deTrabajo = camino === 'trabajo';
  const banco = cargarDashboard(RAIZ, { datos: (u) => (/\/admin\/quotes\/1$/.test(String(u)) ? PRESUPUESTO(factura) : []) });
  const puts = [];
  const navegaciones = [];
  const esPut = (u, o) => {
    if (!o || o.method !== 'PUT' || !/\/admin\/invoices\/91\/status$/.test(String(u))) return false;
    puts.push(o.body);
    return true;
  };
  if (deTrabajo) {
    banco.ctx.apiRequest = async (u, o) => {
      if (!esPut(u, o)) return TRABAJO(factura);
      if (rechazo) throw Object.assign(new Error(rechazo.message), { status: 400, data: rechazo });
      return { ok: true };
    };
  } else {
    const deSiempre = banco.ctx.fetch;
    banco.ctx.fetch = async (u, o) => {
      if (!esPut(u, o)) return deSiempre(u, o);
      return { ok: !rechazo, status: rechazo ? 400 : 200, json: async () => rechazo || { ok: true } };
    };
  }
  banco.ctx.appUserRole = rol;
  banco.ctx.appModoEmision = 'fiscal';
  banco.ctx.appMetodosDeclarables = METODOS;
  banco.ctx.confirm = () => true;
  banco.ctx.prompt = () => '121.00';
  banco.ctx.renderAppView = (vista, params) => { navegaciones.push({ vista, params }); };
  const r = await pintarVista(banco, deTrabajo ? 'renderJobDetailView' : 'renderQuoteDetailView', deTrabajo ? 1832 : 1);
  assert.equal(r.error, null, `🔴 SUELO: la ficha del ${camino} no monta (${r.error && r.error.message})`);
  const nodos = () => todos(banco.ctx.document.body).concat(todos(r.contenedor));
  const porId = (id) => nodos().find((n) => n._id === id || n.id === id) || null;
  const rotuloBoton = deTrabajo ? 'Marcar como PAGADA' : 'Marcar como pagada';
  return {
    nodos, porId, puts, navegaciones,
    fecha: porId('fecha-cobro-inv-91'),
    metodo: porId('metodo-cobro-inv-91'),
    boton: nodos().find((n) => n.tagName === 'BUTTON' && String(n.textContent || '').trim() === rotuloBoton) || null,
  };
}

/** Un clic que SUBE por el árbol, como en el navegador, hasta que alguien lo para. */
async function clic(nodo) {
  let parado = false;
  const esperas = [];
  let oyentes = 0;
  for (let n = nodo; n && !parado; n = n._padre) {
    for (const fn of ((n._oyentes && n._oyentes.click) || []).slice()) {
      oyentes++;
      esperas.push(fn.call(n, { type: 'click', target: nodo, currentTarget: n, preventDefault() {}, stopPropagation() { parado = true; } }));
    }
  }
  await Promise.all(esperas);
  return oyentes;
}

async function marcar(f) {
  assert.ok(f.boton, '🔴 CIEGO: no encuentro el botón de marcar pagada');
  assert.ok(await clic(f.boton) > 0, '🔴 CIEGO: el botón no tiene oyente');
}

// Los seis casos comunes; cada `test` de abajo lleva su nombre ESCRITO (SCRUM-1415).
async function campoVacioYFirmado(camino) {
  const f = await montar(camino);
  assert.ok(f.fecha, `🔴 la ficha del ${camino} no deja decir cuándo se cobró`);
  assert.equal(f.fecha.type, 'date');
  assert.equal(f.fecha.value || '', '', '🔴 el campo nace relleno: mandaría una fecha que nadie ha dicho');
  const rotulo = f.nodos().find((n) => n.tagName === 'LABEL' && n.htmlFor === 'fecha-cobro-inv-91');
  assert.equal(rotulo && rotulo.textContent, ROTULO, '🔴 el rótulo no es el firmado (SCRUM-1618 c.21183)');
  const ayuda = f.porId(f.fecha.getAttribute('aria-describedby'));
  assert.equal(ayuda && ayuda.textContent, AYUDA, '🔴 la ayuda no es la firmada (SCRUM-1618 c.21183)');
}

async function conFechaViaja(camino) {
  const f = await montar(camino);
  assert.ok(f.fecha, '🔴 no hay campo de fecha');
  f.fecha.value = '2026-03-31';
  await marcar(f);
  assert.deepEqual(f.puts, ['{"status":"paid","paidAt":"2026-03-31"}']);
}

async function metodoYFecha(camino) {
  const f = await montar(camino, { factura: { conIvaAlDiez: true, metodosConAvisoIvaAlDiez: ['cash'] } });
  assert.ok(f.metodo, '🔴 ha desaparecido «¿Cómo lo has cobrado?»');
  assert.ok(f.fecha, '🔴 no hay campo de fecha');
  f.metodo.value = 'transfer';
  f.fecha.value = '2026-03-31';
  await marcar(f);
  assert.deepEqual(f.puts, ['{"status":"paid","paidVia":"transfer","paidAt":"2026-03-31"}']);
}

async function sinFechaIgual(camino) {
  const f = await montar(camino);
  await marcar(f);
  assert.deepEqual(f.puts, ['{"status":"paid"}']);
}

async function pagadaNoPregunta(camino) {
  const f = await montar(camino, { factura: { status: 'paid', paidAt: '2026-03-31T00:00:00.000Z' } });
  assert.equal(f.boton, null, '🔴 CIEGO: la factura no está pintada como pagada');
  assert.equal(f.fecha, null, '🔴 se pregunta cuándo se cobró algo que ya consta cobrado');
}

async function rechazoConFrase(camino) {
  const f = await montar(camino, { rechazo: { error: 'fecha_futura', message: FUTURA } });
  if (f.fecha) f.fecha.value = '2099-01-01';
  await marcar(f);
  const textos = f.nodos().map((n) => String(n.textContent || ''));
  assert.ok(textos.some((t) => t.includes(FUTURA)), '🔴 no se dice por qué no se ha guardado');
  assert.ok(!textos.some((t) => t.includes('fecha_futura')), '🔴 se enseña el código interno');
}

test('SCRUM-1832 · trabajo · 🔴 el campo sale en la factura pendiente, vacío y con el texto firmado', () => campoVacioYFirmado('trabajo'));
test('SCRUM-1832 · trabajo · 🔴 con fecha, el PUT lleva ese `paidAt`', () => conFechaViaja('trabajo'));
test('SCRUM-1832 · trabajo · con método y fecha viajan los dos', () => metodoYFecha('trabajo'));
test('SCRUM-1832 · trabajo · 🔵 control: sin fecha, el cuerpo es el de siempre, byte a byte', () => sinFechaIgual('trabajo'));
test('SCRUM-1832 · trabajo · 🔵 control: en una factura ya pagada no se pregunta', () => pagadaNoPregunta('trabajo'));
test('SCRUM-1832 · trabajo · 🔴 la fecha rechazada se dice con la frase del servidor, no con su código', () => rechazoConFrase('trabajo'));
test('SCRUM-1832 · presupuesto · 🔴 el campo sale en la factura pendiente, vacío y con el texto firmado', () => campoVacioYFirmado('presupuesto'));
test('SCRUM-1832 · presupuesto · 🔴 con fecha, el PUT lleva ese `paidAt`', () => conFechaViaja('presupuesto'));
test('SCRUM-1832 · presupuesto · con método y fecha viajan los dos', () => metodoYFecha('presupuesto'));
test('SCRUM-1832 · presupuesto · 🔵 control: sin fecha, el cuerpo es el de siempre, byte a byte', () => sinFechaIgual('presupuesto'));
test('SCRUM-1832 · presupuesto · 🔵 control: en una factura ya pagada no se pregunta', () => pagadaNoPregunta('presupuesto'));
test('SCRUM-1832 · presupuesto · 🔴 la fecha rechazada se dice con la frase del servidor, no con su código', () => rechazoConFrase('presupuesto'));

test('SCRUM-1832 · trabajo · al técnico, que no puede marcarla, no se le pregunta', async () => {
  const f = await montar('trabajo', { rol: 'tecnico' });
  assert.ok(f.boton, '🔴 CIEGO: el técnico ya no ve el botón bloqueado');
  assert.equal(f.fecha, null, '🔴 el técnico ve un campo que no puede usar');
});

test('SCRUM-1832 · presupuesto · 🔴 tocar los campos NO abre la factura', async () => {
  const f = await montar('presupuesto');
  assert.ok(f.metodo && f.fecha, '🔴 faltan los campos');
  for (const campo of [f.metodo, f.fecha]) {
    await clic(campo);
    assert.deepEqual(f.navegaciones, [], `🔴 al tocar ${campo._id || campo.id} la pantalla se va a la factura`);
  }
  // Control: el clic simulado SÍ sube; fuera de los campos la tarjeta abre como siempre.
  const tarjeta = f.nodos().find((n) => String(n.className || '') === 'invoice-item');
  await clic(tarjeta.hijos.find((h) => h && h.tagName === 'P'));
  assert.equal(f.navegaciones.length, 1, '🔴 CIEGO: el clic simulado no llega a la tarjeta');
});

test('SCRUM-1832 · CERO copias del texto: las dos pantallas lo piden a la pieza', () => {
  for (const rel of ['jobDetailView.js', 'quotesDetailView.js']) {
    const fuente = fs.readFileSync(path.join(RAIZ, 'public', 'dashboard', 'js', rel), 'utf8');
    for (const t of [ROTULO, AYUDA]) assert.ok(!fuente.includes(t), `🔴 SEGUNDA COPIA: ${rel} escribe «${t}»`);
  }
});
