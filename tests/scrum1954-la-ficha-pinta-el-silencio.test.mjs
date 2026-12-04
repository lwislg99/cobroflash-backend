// tests/scrum1954-la-ficha-pinta-el-silencio.test.mjs — SCRUM-1954 (hijo de SCRUM-1948 ⑤)
//
// La ficha del cliente pinta el SILENCIO que construyó S1 en SCRUM-1915 ②:
//   GET    /admin/customers/:id/silencio → 200 { silenciado, desde } · 503 silencio_no_comprobable
//   POST   …/silencio (solo admin) → silencia · DELETE …/silencio (solo admin) → lo quita
//
// Lo que se mide, sobre la ficha REAL (`renderCustomer360View`) montada en el banco de vistas:
//   · silenciado → insignia «Silenciado: no se le envía nada» + botón «Quitar silencio»
//   · no silenciado → sin insignia + botón «Silenciar envíos»
//   · no comprobable (503, o un 200 sin `silenciado`) → ni insignia ni botón, y un aviso en consola
//   · técnico → la insignia sí, el botón no
//   · clic → la ruta y el método correctos, y se repinta con lo que devuelve el GET de DESPUÉS
//
// Los literales son los firmados en SCRUM-1656 c.23150 (uso nº38), copiados de Jira byte a byte.
import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { cargarDashboard, pintarVista } from './_banco-vistas.mjs';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

const INSIGNIA = 'Silenciado: no se le envía nada';
const SILENCIAR = 'Silenciar envíos';
const QUITAR = 'Quitar silencio';
const GENERICO = 'No se ha podido completar la acción. Vuelve a intentarlo.';

// Cada mutación TIENE que tumbar el caso cuyo nombre contiene `cae` (catálogo de la casa).
export const MUTACIONES_QUE_ME_TUMBAN = [
  { fichero: 'public/dashboard/js/customerDetailView.js', de: "      nombre.insertAdjacentElement('afterend', insignia);\n", a: '',
    cae: 'SILENCIADO: insignia' },
  { fichero: 'public/dashboard/js/customerDetailView.js', de: "  const esJefe = window.appUserRole === 'admin';\n\n  function quitar() {", a: '  const esJefe = true;\n\n  function quitar() {',
    cae: 'TÉCNICO: la insignia sí, el botón no' },
  { fichero: 'public/dashboard/js/customerDetailView.js', de: '    if (silenciado === null) {', a: '    if (false) {',
    cae: 'un 200 sin `silenciado`' },
  { fichero: 'public/dashboard/js/customerDetailView.js', de: '    await leer();\n', a: "    pintar(metodo === 'POST');\n",
    cae: 'repinta con lo que dice el GET' },
];

const CLIENTE = {
  id: 7001, name: 'Cliente QA 1954', phone: null, mobile: null, email: null, notes: null, portalToken: null,
  createdAt: '2026-01-10T00:00:00.000Z', waOptOut: false, taxId: null, legalName: null, companyId: null,
  contactKind: null, tipoDestinatario: null, billingPeriodicity: 'NINGUNA', tags: null, internalRef: null,
  billingAddress: null, billingCity: null, billingPostalCode: null, billingProvince: null, billingCountry: null,
};
const STATS_VACIAS = { totalQuotes: 0, acceptedQuotes: 0, totalBilled: 0, totalPaid: 0, totalExpenses: 0, profit: 0 };
const RUTA = `/admin/customers/${CLIENTE.id}/silencio`;

function errorHttp(status, code) {
  const e = new Error(code);
  e.status = status;
  e.code = code;
  e.data = { error: code };
  return e;
}

/**
 * Monta la ficha con un `silencio` que contesta lo que diga `respuestas`: una función
 * `(metodo) => valor | Error`. Devuelve las llamadas a la ruta del silencio, en orden, y los avisos.
 */
async function montarFicha({ rol = 'admin', silencio }) {
  const llamadas = [];
  const banco = cargarDashboard(RAIZ, {
    rol,
    datos: (url, opts) => {
      const u = String(url || '');
      if (u === RUTA) {
        const metodo = String((opts && opts.method) || 'GET').toUpperCase();
        llamadas.push(metodo);
        const r = silencio(metodo);
        if (r instanceof Error) throw r;
        return r;
      }
      if (/\/admin\/customers\/\d+\/detail$/.test(u)) return { customer: CLIENTE, quotes: [], invoices: [], events: [], stats: STATS_VACIAS };
      if (/\/admin\/customers\/\d+\/historial$/.test(u)) return { trabajos: [], partesSueltos: [] };
      return {};
    },
  });
  assert.deepEqual(banco.fallos, [], 'un script del panel no cargó: nada de lo de abajo mediría');
  const avisos = [];
  banco.ctx.console.warn = (...a) => avisos.push(a.map(String).join(' '));
  const r = await pintarVista(banco, 'renderCustomer360View', CLIENTE.id);
  assert.equal(r.error, null, `la ficha 360 no montó: ${r.error && r.error.message}`);
  // SUELO: la cabecera está, con su nombre y su «✎ Editar». Sin ella, un «no hay insignia» sería ciego.
  assert.ok(r.contenedor.querySelector('.c360-nombre'), '🔴 CIEGO: no encuentro .c360-nombre en la cabecera.');
  assert.ok(r.contenedor.querySelector('#btn-edit-360'), '🔴 CIEGO: no encuentro #btn-edit-360 en la cabecera.');
  return { banco, r, llamadas, avisos };
}

const insigniaDe = (r) => r.contenedor.querySelector('#c360-silencio');
const botonDe = (r) => r.contenedor.querySelector('#btn-silencio-360');

async function soltar() {
  for (let i = 0; i < 10; i++) await new Promise((res) => setImmediate(res));
}

test('SCRUM-1954 · SILENCIADO: insignia firmada junto al nombre y botón «Quitar silencio»', async () => {
  const { r, llamadas } = await montarFicha({ silencio: () => ({ silenciado: true, desde: '2026-12-04T10:00:00.000Z' }) });
  assert.deepEqual(llamadas, ['GET'], '🔴 la ficha no leyó el silencio al cargar.');
  const insignia = insigniaDe(r);
  assert.ok(insignia, '🔴 cliente silenciado y la ficha no pinta la insignia.');
  assert.equal(insignia.textContent, INSIGNIA, '🔴 la insignia no lleva el literal firmado (c.23150).');
  assert.match(insignia.className, /\bbadge\b/, '🔴 la insignia no usa la clase `badge` del inventario.');
  assert.match(insignia.className, /\bbadge-amber\b/, '🔴 la insignia no usa `badge-amber`, que ya existe.');
  const boton = botonDe(r);
  assert.ok(boton, '🔴 al jefe no se le ofrece el botón.');
  assert.equal(boton.textContent, QUITAR, '🔴 con el cliente silenciado, el botón tiene que ser «Quitar silencio».');
  assert.match(boton.className, /\bbtn-secondary\b/);
  assert.match(boton.className, /\bbtn-sm\b/);
});

test('SCRUM-1954 · NO SILENCIADO: sin insignia y botón «Silenciar envíos»', async () => {
  const { r } = await montarFicha({ silencio: () => ({ silenciado: false, desde: null }) });
  assert.equal(insigniaDe(r), null, '🔴 pinta la insignia de silenciado sobre un cliente que no lo está.');
  const boton = botonDe(r);
  assert.ok(boton, '🔴 al jefe no se le ofrece el botón.');
  assert.equal(boton.textContent, SILENCIAR, '🔴 sin silencio, el botón tiene que ser «Silenciar envíos».');
});

test('SCRUM-1954 · NO COMPROBABLE (503): ni insignia ni botón, y se dice en consola', async () => {
  const { r, avisos } = await montarFicha({ silencio: () => errorHttp(503, 'silencio_no_comprobable') });
  assert.equal(insigniaDe(r), null, '🔴 sin poder leer el silencio pinta la insignia.');
  assert.equal(botonDe(r), null, '🔴 sin poder leer el silencio ofrece un botón: el estado que no se sabe no se adivina.');
  assert.equal(avisos.filter((a) => a.includes('SCRUM-1954')).length, 1, '🔴 el fallo cerrado no deja constancia en consola.');
});

test('SCRUM-1954 · NO COMPROBABLE: un 200 sin `silenciado` tampoco pinta nada', async () => {
  const { r, avisos } = await montarFicha({ silencio: () => ({ desde: null }) });
  assert.equal(insigniaDe(r), null, '🔴 pinta la insignia con una respuesta ilegible.');
  assert.equal(botonDe(r), null, '🔴 ofrece el botón con una respuesta ilegible: el fallo tiene que ser cerrado.');
  assert.equal(avisos.filter((a) => a.includes('SCRUM-1954')).length, 1, '🔴 el fallo cerrado no deja constancia en consola.');
});

test('SCRUM-1954 · TÉCNICO: la insignia sí, el botón no (POST y DELETE son solo del jefe)', async () => {
  const { r } = await montarFicha({ rol: 'tecnico', silencio: () => ({ silenciado: true, desde: null }) });
  assert.ok(insigniaDe(r), '🔴 al técnico también hay que decirle que a este cliente no se le envía nada.');
  assert.equal(botonDe(r), null, '🔴 al técnico se le ofrece un botón que la ruta le niega (requireRole admin).');
});

test('SCRUM-1954 · clic en «Silenciar envíos» → POST a la ruta y repinta desde el GET', async () => {
  let estado = false;
  const { r, llamadas } = await montarFicha({
    silencio: (m) => { if (m === 'POST') estado = true; return { silenciado: estado, desde: null }; },
  });
  botonDe(r).click();
  await soltar();
  assert.deepEqual(llamadas, ['GET', 'POST', 'GET'], '🔴 el clic no llamó a POST, o no volvió a leer el GET después.');
  assert.equal(insigniaDe(r) && insigniaDe(r).textContent, INSIGNIA, '🔴 tras silenciar no aparece la insignia.');
  assert.equal(botonDe(r).textContent, QUITAR, '🔴 tras silenciar el botón no pasa a «Quitar silencio».');
  assert.equal(r.contenedor.querySelectorAll('#btn-silencio-360').length, 1, '🔴 repintar dejó dos botones.');
});

test('SCRUM-1954 · clic en «Quitar silencio» → DELETE a la ruta y repinta desde el GET', async () => {
  let estado = true;
  const { r, llamadas } = await montarFicha({
    silencio: (m) => { if (m === 'DELETE') estado = false; return { silenciado: estado, desde: null }; },
  });
  botonDe(r).click();
  await soltar();
  assert.deepEqual(llamadas, ['GET', 'DELETE', 'GET'], '🔴 el clic no llamó a DELETE, o no volvió a leer el GET después.');
  assert.equal(insigniaDe(r), null, '🔴 tras quitar el silencio la insignia sigue.');
  assert.equal(botonDe(r).textContent, SILENCIAR, '🔴 tras quitar el silencio el botón no pasa a «Silenciar envíos».');
});

test('SCRUM-1954 · repinta con lo que dice el GET, no con lo que se pidió', async () => {
  // El POST «va bien» pero el GET de después dice que NO está silenciado: manda el GET.
  const { r, llamadas } = await montarFicha({ silencio: () => ({ silenciado: false, desde: null }) });
  botonDe(r).click();
  await soltar();
  assert.deepEqual(llamadas, ['GET', 'POST', 'GET']);
  assert.equal(insigniaDe(r), null, '🔴 la ficha dio por hecho el silencio sin leerlo: pinta la insignia que el GET niega.');
  assert.equal(botonDe(r).textContent, SILENCIAR);
});

test('SCRUM-1954 · un POST que falla: el genérico de la ficha, sin texto nuevo, y se repinta desde el GET', async () => {
  const { r, llamadas } = await montarFicha({
    silencio: (m) => (m === 'POST' ? errorHttp(500, 'internal') : { silenciado: false, desde: null }),
  });
  botonDe(r).click();
  await soltar();
  assert.deepEqual(llamadas, ['GET', 'POST', 'GET']);
  const alerta = r.contenedor.querySelector('.alert.error');
  assert.ok(alerta, '🔴 el fallo del POST no se le dice a nadie.');
  assert.equal(alerta.textContent, GENERICO, '🔴 el error no es el genérico que ya usaba la ficha.');
  assert.equal(botonDe(r).textContent, SILENCIAR, '🔴 tras el fallo, el botón no vuelve al estado que da el GET.');
});
