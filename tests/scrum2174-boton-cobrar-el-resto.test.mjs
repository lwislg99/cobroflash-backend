// tests/scrum2174-boton-cobrar-el-resto.test.mjs — SCRUM-2174 (S4)
//
// EN LA LISTA DE TRABAJOS, SI FALLABA «COBRAR EL RESTO», EL BOTÓN SE QUEDABA DICIENDO «ENVIANDO…». Volvía a
// encenderse, pero con ese rótulo parecía que aún estaba cobrando, y ya no se leía el importe.
//
// Por el camino real: la lista de verdad, la pregunta de verdad (SCRUM-2169) y el `apiRequest` de verdad.
import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { cargarDashboard, pintarVista, todos, verTodosLosTrabajos } from './_banco-vistas.mjs';

const RAIZ = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');

// Catálogo del meta-guard (SCRUM-1387).
export const MUTACIONES_QUE_ME_TUMBAN = [
  { fichero: 'public/dashboard/js/jobsView.js', de: 'b.disabled = false; b.textContent = rotulo;', a: 'b.disabled = false;',
    cae: 'SCRUM-2174 · 🔴 tras un fallo, el botón vuelve a decir «Cobrar el resto» con su importe y se puede repetir' },
];

const respirar = (ms = 60) => new Promise((r) => setTimeout(r, ms));
const texto = (n) => String((n && n.textContent) || '');
const respuesta = (status, cuerpo) => ({
  ok: status < 300, status, statusText: String(status), headers: { get: () => 'application/json' },
  json: async () => cuerpo, text: async () => JSON.stringify(cuerpo),
});
const TRABAJO = {
  id: 41, title: 'Cambio de calentador', status: 'terminado', scheduledAt: null,
  customer: { id: 3, name: 'Marta Gil', phone: '+34000111222' },
  remaining: { amount: 250, currency: 'EUR' }, total: { amount: 500, currency: 'EUR' },
  invoices: [], albaranes: [], tecnicos: [],
};

/** Monta la lista; `cobro` contesta al POST de `collect-rest`. */
async function lista(cobro) {
  const posts = [];
  const b = cargarDashboard(RAIZ, { red: {
    navigator: { userAgent: 'banco', language: 'es-ES', onLine: true, serviceWorker: { register: async () => ({}) } },
    fetch: async (url, o = {}) => {
      const u = String(url);
      if (o.method === 'POST' && /\/collect-rest$/.test(u)) { posts.push(u); return cobro(); }
      return respuesta(200, /\/admin\/jobs$/.test(u) ? [JSON.parse(JSON.stringify(TRABAJO))] : /\/admin\/team/.test(u) ? [] : {});
    },
  } });
  b.ctx.appUserRole = 'admin';
  b.ctx.appModoEmision = 'fiscal';
  const avisos = [];
  b.ctx.showToast = (msg, tipo) => { avisos.push([String(msg), tipo]); };
  const r = await pintarVista(b, 'renderJobsView');
  assert.equal(r.error, null, `🔴 SUELO: la lista no monta: ${r.error && r.error.message}`);
  await respirar();
  verTodosLosTrabajos(r.contenedor);
  const boton = todos(r.contenedor).find((x) => x.tagName === 'BUTTON' && /Cobrar el resto/.test(texto(x)));
  assert.ok(boton, '🔴 CIEGO: la fila no ofrece «Cobrar el resto»');
  const pulsar = (n) => { for (const f of (n._oyentes && n._oyentes.click) || []) f.call(n, { type: 'click', target: n, currentTarget: n, preventDefault() {}, stopPropagation() {} }); };
  const cobrar = async () => {
    pulsar(boton);
    await respirar();
    const enviar = todos(b.ctx.document.body).find((x) => x.getAttribute && x.getAttribute('data-confirmar-envio-enviar') !== null);
    assert.ok(enviar, '🔴 CIEGO: «Cobrar el resto» no ha preguntado');
    pulsar(enviar);
    await respirar();
  };
  return { boton, cobrar, posts, avisos };
}

test('SCRUM-2174 · 🔴 tras un fallo, el botón vuelve a decir «Cobrar el resto» con su importe y se puede repetir', async () => {
  for (const [caso, cobro] of [
    ['500', async () => respuesta(500, { error: 'internal_error' })],
    ['409 con motivo', async () => respuesta(409, { error: 'sin_saldo', message: 'Este trabajo ya está cobrado.' })],
    ['409 facturación no disponible', async () => respuesta(409, { error: 'facturacion_no_disponible', message: 'x' })],
    ['sin red', async () => { throw new TypeError('Failed to fetch'); }],
  ]) {
    const { boton, cobrar, posts, avisos } = await lista(cobro);
    const antes = texto(boton);
    assert.match(antes, /250/, '🔴 SUELO: el rótulo de partida no lleva el importe');
    await cobrar();
    assert.equal(posts.length, 1, `🔴 CIEGO: ${caso}: no llegó a collect-rest`);
    assert.equal(avisos.length, 1, `🔴 ${caso}: el fallo tiene que avisar una vez`);
    assert.equal(texto(boton), antes, `🔴 ${caso}: el botón se queda en «${texto(boton)}»`);
    assert.equal(boton.disabled, false, `🔴 ${caso}: el botón se queda muerto`);
    await cobrar();
    assert.equal(posts.length, 2, `🔴 ${caso}: no se puede volver a intentar`);
  }
});

test('SCRUM-2174 · CONTROL: mientras se envía, el botón sigue apagado y en «Enviando…»', async () => {
  let soltar;
  const { boton, cobrar } = await lista(() => new Promise((r) => { soltar = () => r(respuesta(500, { error: 'internal_error' })); }));
  await cobrar();
  assert.equal(texto(boton), 'Enviando…');
  assert.equal(boton.disabled, true, '🔴 se podría pulsar dos veces mientras cobra');
  soltar();
  await respirar();
  assert.equal(boton.disabled, false);
});
