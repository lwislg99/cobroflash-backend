// tests/scrum1897b-pantalla-eliminar-presupuesto.test.mjs — SCRUM-1897b · LA PANTALLA DE ELIMINAR
//
// HOTFIX-PILOTO 4/14 · «Poder eliminar un presupuesto». El servidor es de S1 (SCRUM-1897,
// `DELETE /admin/quotes/:id` → 204 / 404 `quote_not_found` / 409 `presupuesto_facturado` |
// `presupuesto_aceptado` | `presupuesto_con_cobro`). Esto es la ficha que lo llama.
//
// Textos T1–T9 firmados por el orquestador por delegación: SCRUM-1656 c.23106 (uso nº28). Forma
// firmada en el mismo comentario: botón en la cabecera junto a «Archivar», sólo admin, sólo en los
// estados borrables y sin factura ni cobro; confirmación EN LA PÁGINA; tras un 409, NO se ofrece
// archivar (eso es SCRUM-1917).
//
// ROJO-PRIMERO, medido sobre c2097bc69 antes de la pieza: la ficha no pinta ningún `btnEliminar`
// (los casos ②–⑤ caen por «no hay botón»), la tabla no tiene la fila (①), y el guard de
// dependencia (⓪) cae mientras la ruta de S1 no esté en el árbol.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { cargarDashboard, pintarVista, todos } from './_banco-vistas.mjs';
import { casosEscritos } from './_casos-escritos.mjs';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const require = createRequire(import.meta.url);
const { QUOTE_ACTION_REGISTRY, QUOTE_STATES, QUOTE_ACTION_ROTULOS } = require(path.join(RAIZ, 'public/dashboard/js/quoteActionsRegistry.js'));

// Literales de SCRUM-1656 c.23106, copiados letra a letra: si la pantalla cambia una, cae aquí.
const T = {
  boton: 'Eliminar presupuesto', // T1 (= T3, el de confirmar)
  confirmar: 'Se borra este presupuesto y no se puede deshacer. Si se lo enviaste a tu cliente, su enlace dejará de funcionar. Sus gastos y mantenimientos se quedan, sin presupuesto.', // T2
  cancelar: 'Cancelar', // T3
  eliminado: 'Presupuesto eliminado.', // T4
  facturado: 'No se puede eliminar: tiene una factura.', // T5
  aceptado: 'No se puede eliminar: tu cliente ya lo aceptó.', // T6
  conCobro: 'No se puede eliminar: tiene un cobro en marcha.', // T7
  error: 'No se pudo eliminar el presupuesto. Inténtalo de nuevo.', // T8
  noExiste: 'Este presupuesto ya no existe.', // T9
};
const BORRABLES = ['draft', 'pending_approval', 'sent', 'rejected', 'expired'];

/** Cada una se aplicó sobre la pieza y tumbó el caso que nombra (medido el 3-dic, registro SCRUM-1897.md). */
export const MUTACIONES_QUE_ME_TUMBAN = [
  { // Se ofrece borrar un presupuesto con un cobro en marcha.
    fichero: 'public/dashboard/js/quotesDetailView.js', de: '&& quote.charge === null && !decisionAceptada', a: '&& !decisionAceptada', cae: 'SCRUM-1897b · ② SUELO + matriz: admin en un estado borrable sin factura ni cobro → UN botón; el resto → ninguno' },
  { // Se ofrece borrar un presupuesto facturado.
    fichero: 'public/dashboard/js/quotesDetailView.js', de: '&& quote.invoices.length === 0', a: '', cae: 'SCRUM-1897b · ② SUELO + matriz: admin en un estado borrable sin factura ni cobro → UN botón; el resto → ninguno' },
  { // Se le ofrece a un técnico, cuyo 403 diría «Inténtalo de nuevo».
    fichero: 'public/dashboard/js/quotesDetailView.js', de: "window.appUserRole === 'admin'\n    && !!destinoEliminar", a: '!!destinoEliminar', cae: 'SCRUM-1897b · ② SUELO + matriz: admin en un estado borrable sin factura ni cobro → UN botón; el resto → ninguno' },
  { // Un doble toque manda dos DELETE.
    fichero: 'public/dashboard/js/quotesDetailView.js', de: 'if (eliminando) return;', a: '', cae: 'SCRUM-1897b · ③ 🔴 sin confirmar NO se borra; «Cancelar» tampoco; confirmar → UN DELETE, T4 y a la lista' },
  { // El primer clic borra, sin preguntar.
    fichero: 'public/dashboard/js/quotesDetailView.js', de: 'eliminarBtn.disabled = true;\n      confirmar.hidden = false;', a: 'eliminarBtn.disabled = true;\n      confirmar.hidden = false; siEliminar.click();', cae: 'SCRUM-1897b · ③ 🔴 sin confirmar NO se borra; «Cancelar» tampoco; confirmar → UN DELETE, T4 y a la lista' },
  { // Se ofrece borrar lo que el cliente ya aceptó.
    fichero: 'public/dashboard/js/quotesDetailView.js', de: '&& !decisionAceptada;', a: ';', cae: 'SCRUM-1897b · ② SUELO + matriz: admin en un estado borrable sin factura ni cobro → UN botón; el resto → ninguno' },
  { // Tras un 409 se sigue ofreciendo borrar lo que ya no es borrable.
    // SCRUM-1922 · en `sent` (overflow) el ítem vive en el «⋯»: lo que hay que quitar es la llamada.
    fichero: 'public/dashboard/js/quotesDetailView.js', de: 'quitarEliminar();', a: '', cae: 'SCRUM-1897b · ④ 409 facturado → su texto, sin navegar, sin T4 y sin ofrecer archivar' },
  { // SCRUM-1922 · la ficha vuelve a pintar «Eliminar» visible aunque la tabla diga `overflow`.
    fichero: 'public/dashboard/js/quotesDetailView.js', de: "if (destinoEliminar === 'overflow') {", a: 'if (false) {', cae: 'SCRUM-1922 · TABLA = PANTALLA: en cada estado borrable, «Eliminar» está donde la tabla dice, y hay UN solo «⋯»' },
  { // SCRUM-1922 · «Eliminar» se va a un «⋯» propio: dos menús en la misma cabecera.
    fichero: 'public/dashboard/js/quotesDetailView.js', de: 'enMasAcciones.eliminar = eliminarBtn;\n      pintarMasAcciones();', a: "headRight.insertBefore(window.overflowMenu([eliminarBtn]), backBtn);", cae: 'SCRUM-1922 · ② donde la tabla dice `overflow`, «Eliminar» va en el MISMO «⋯» que «Archivar»' },
];

/** La ficha que devuelve el detalle. Rango de teléfono IMPOSIBLE: ningún envío llega a nadie. */
const ficha = (q) => ({
  id: q.id, number: q.id, quoteNumber: q.id, revision: 0, numeroConRevision: `P${q.id}`, revisiones: [], vigenteId: q.id,
  status: q.status, archivedAt: q.archivedAt ?? null, total: '100.00', currency: 'EUR', payToken: `tok${q.id}`,
  lines: [{ concept: 'Punto de luz', qty: 2, price: 50, tax: 0.21 }],
  createdAt: '2026-12-01T10:00:00.000Z', updatedAt: '2026-12-01T10:00:00.000Z',
  customer: { id: 3, name: 'Ana Ruiz', phone: '34000000001', email: null, notes: null },
  merchant: { id: 7, name: 'QA 1897b', legalName: null, taxId: null, address: null, whatsappPhone: null, defaultCurrency: 'EUR', logoUrl: null },
  ...('charge' in q ? { charge: q.charge } : { charge: null }),
  ...('invoices' in q ? { invoices: q.invoices } : { invoices: [] }),
  decision: { acceptedAt: q.acceptedAt ?? null, rejectedAt: null, decisionChannel: null, decisionComment: null, rejectionReason: null, paymentTerms: 'FULL_UPFRONT', evidence: null },
  billingPlan: [], nextStage: null, hasCustomPlan: false,
  asignados: [], waDelivery: null, tags: null, internalNotes: null, signatureUrl: null, firmaConTrazo: false,
  albaranOrigen: { elegible: false, jobId: null, motivo: 'sin_trabajo' },
});

/** El doble del servidor. `fallo` fuerza la respuesta del próximo DELETE. */
function servidor(presupuestos) {
  const s = { quotes: presupuestos.map((q) => ({ ...q })), llamadas: [], fallo: null };
  const responde = (status, cuerpo) => ({
    ok: status >= 200 && status < 300, status, statusText: String(status),
    headers: { get: () => 'application/json' },
    json: async () => cuerpo, text: async () => JSON.stringify(cuerpo), blob: async () => ({}),
  });
  s.fetch = async (url, opts = {}) => {
    const u = new URL(String(url), 'https://yaqu.app');
    const metodo = String(opts.method || 'GET').toUpperCase();
    s.llamadas.push(`${metodo} ${u.pathname}`);
    const m = u.pathname.match(/^\/admin\/quotes\/(\d+)$/);
    if (m) {
      const q = s.quotes.find((x) => x.id === Number(m[1]));
      if (metodo === 'DELETE') {
        if (s.fallo) { const f = s.fallo; s.fallo = null; return responde(f.status, f.cuerpo); }
        if (!q) return responde(404, { error: 'quote_not_found' });
        s.quotes = s.quotes.filter((x) => x !== q);
        return { ok: true, status: 204, statusText: '204', headers: { get: () => null }, json: async () => { throw new Error('sin cuerpo'); }, text: async () => '' };
      }
      if (!q) return responde(404, { error: 'not_found' });
      if (metodo === 'GET') return responde(200, ficha(q));
    }
    return responde(200, []);
  };
  return s;
}

const espera = () => new Promise((r) => setTimeout(r, 15));

function montarBanco(srv, rol = 'admin') {
  const banco = cargarDashboard(RAIZ, { red: { fetch: srv.fetch }, rol });
  assert.deepEqual(banco.fallos, [], '🔴 el dashboard no carga entero en el banco');
  banco.vistas = [];
  banco.toasts = [];
  banco.ctx.renderAppView = (v) => { banco.vistas.push(v); };
  banco.ctx.showToast = (msg, tipo) => { banco.toasts.push([msg, tipo || null]); };
  return banco;
}

async function fichaDe(banco, id) {
  const r = await pintarVista(banco, 'renderQuoteDetailView', id);
  assert.equal(r.error, null, `🔴 la ficha revienta: ${r.error && r.error.message}`);
  await espera();
  const nodos = () => todos(r.contenedor);
  const por = (attr, v) => nodos().filter((n) => n.getAttribute && n.getAttribute(attr) === v);
  const disparadores = () => nodos().filter((n) => /\boverflow-trigger\b/.test(String(n.className)));
  // SCRUM-1917b · «Archivar» está en el «⋯» de la cabecera (tabla: `overflow`); se cuenta ABRIÉNDOLO.
  // SCRUM-1922 · «Eliminar presupuesto» también, donde la tabla diga `overflow`: la misma cuenta.
  // Sin «⋯» en esta ficha no hay menú que contar (uno colgado de `body` sería de otra ficha).
  const enMenu = (id) => {
    const ts = disparadores();
    if (!ts.length) return [];
    for (const t of ts) if (t.getAttribute('aria-expanded') !== 'true') t.click();
    return todos(banco.ctx.document.body).filter((n) => n.getAttribute
      && n.getAttribute('data-accion') === id && n.getAttribute('role') === 'menuitem');
  };
  const visibles = (id) => por('data-accion', id).filter((n) => n.getAttribute('role') !== 'menuitem');
  return {
    r, nodos, disparadores,
    eliminar: () => [...visibles('btnEliminar'), ...enMenu('btnEliminar')],
    eliminarVisible: () => visibles('btnEliminar'),
    eliminarEnMenu: () => enMenu('btnEliminar'),
    archivar: () => [...visibles('btnArchivar'), ...enMenu('btnArchivar')],
    menuArchivar: () => disparadores()[0],
    confirmar: () => por('data-eliminar', 'confirmar')[0],
    si: () => por('data-eliminar', 'si')[0],
    cancelar: () => por('data-eliminar', 'cancelar')[0],
    alerta: () => nodos().find((n) => /\balert\b/.test(String(n.className)) && !/\binfo\b/.test(String(n.className)) && n.style.display === 'block'),
  };
}

const deletes = (srv) => srv.llamadas.filter((c) => c.startsWith('DELETE '));

// ═════════════════════════════════════════════════════════════════════════════════════════════
// ⓪ GUARD DE DEPENDENCIA — la pantalla llama a una ruta que es de S1 (SCRUM-1897, PR #3544)
// ═════════════════════════════════════════════════════════════════════════════════════════════

test('SCRUM-1897b · ⓪ la ruta que llama la pantalla EXISTE: `router.delete(\'/:id\'` en quotesAdmin.routes.ts', () => {
  // Forma firmada en SCRUM-1656 c.23106: este PR no puede entrar antes que el del servidor. Sin la
  // ruta, el botón daría siempre T8 («Inténtalo de nuevo») a un fontanero que reintentaría en vano.
  const rutas = fs.readFileSync(path.join(RAIZ, 'src/modules/system/app/routes/quotesAdmin.routes.ts'), 'utf8');
  assert.ok(/router\.delete\(\s*'\/:id'\s*,\s*requireRole\('admin'\)/.test(rutas),
    '🔴 no hay `router.delete(\'/:id\', requireRole(\'admin\'), …)` en quotesAdmin.routes.ts: '
    + 'el servidor de SCRUM-1897 (S1) no está en este árbol. Este PR va DETRÁS del suyo.');
  // Y los códigos que la pantalla traduce son los que la ruta contesta.
  const dominio = fs.readFileSync(path.join(RAIZ, 'src/modules/quotes/domain/borradoPresupuesto.ts'), 'utf8');
  for (const c of ['presupuesto_facturado', 'presupuesto_aceptado', 'presupuesto_con_cobro']) {
    assert.ok(dominio.includes(`'${c}'`), `🔴 el servidor ya no contesta \`${c}\`: la pantalla traduce un código que no llega`);
  }
});

// ═════════════════════════════════════════════════════════════════════════════════════════════
// ① LA TABLA
// ═════════════════════════════════════════════════════════════════════════════════════════════

// SCRUM-1922 · DÓNDE, por estado. La firma nº28 (SCRUM-1656 c.23106) dice «botón en la cabecera junto a
// «Archivar»»; la ley (`patronDetalleAcciones.js`) deja UNA primaria y DOS secundarias. Donde quedaba un
// hueco de secundaria (`rejected`: sólo «Descargar PDF») va de botón; donde no, al «⋯» de la cabecera,
// junto a «Archivar» (que está ahí desde SCRUM-1917b). Regla de decisión del orquestador, en SCRUM-1922.
const DESTINO_ELIMINAR = { draft: 'overflow', pending_approval: 'overflow', sent: 'overflow', accepted: 'oculta', rejected: 'secundaria', expired: 'overflow' };

test('SCRUM-1897b · ① la tabla ofrece «Eliminar presupuesto» en todos los estados MENOS `accepted`', () => {
  const fila = QUOTE_ACTION_REGISTRY.find((a) => a.id === 'btnEliminar');
  assert.ok(fila, '🔴 no hay fila `btnEliminar`');
  assert.equal(QUOTE_ACTION_ROTULOS.btnEliminar, T.boton, '🔴 el rótulo no es T1');
  assert.deepEqual(Object.keys(DESTINO_ELIMINAR).sort(), [...QUOTE_STATES].sort(), '🔴 CIEGO: la lista esperada no cubre los seis estados');
  for (const e of QUOTE_STATES) {
    assert.equal(fila.destinos[e] !== 'oculta', BORRABLES.includes(e), `🔴 «Eliminar» en «${e}» no es lo firmado`);
    assert.equal(fila.destinos[e], DESTINO_ELIMINAR[e], `🔴 SCRUM-1922: «Eliminar» en «${e}» debía ser «${DESTINO_ELIMINAR[e]}»`);
  }
});

test('SCRUM-1922 · TABLA = PANTALLA: en cada estado borrable, «Eliminar» está donde la tabla dice, y hay UN solo «⋯»', async () => {
  const mal = [];
  for (const [i, status] of BORRABLES.entries()) {
    const srv = servidor([{ id: 40 + i, status }]);
    const f = await fichaDe(montarBanco(srv), 40 + i);
    assert.ok(f.nodos().length > 60, `🔴 CIEGO (${status}): la ficha montó ${f.nodos().length} nodos`);
    const destino = QUOTE_ACTION_REGISTRY.find((a) => a.id === 'btnEliminar').destinos[status];
    const vis = f.eliminarVisible().length;
    const men = f.eliminarEnMenu().length;
    if (destino === 'overflow' && !(vis === 0 && men === 1)) mal.push(`${status}: tabla overflow; pantalla ${vis} visible(s), ${men} en el «⋯»`);
    if (destino === 'secundaria' && !(vis === 1 && men === 0)) mal.push(`${status}: tabla secundaria; pantalla ${vis} visible(s), ${men} en el «⋯»`);
    // «Archivar» (overflow en los seis, SCRUM-1917b) y «Eliminar» comparten el «⋯»: dos «⋯» en la misma
    // cabecera serían dos menús para lo mismo.
    if (f.disparadores().length !== 1) mal.push(`${status}: ${f.disparadores().length} «⋯» en la cabecera`);
  }
  assert.deepEqual(mal, [], '🔴\n    ' + mal.join('\n    '));
});

// ═════════════════════════════════════════════════════════════════════════════════════════════
// ② CUÁNDO SE OFRECE
// ═════════════════════════════════════════════════════════════════════════════════════════════

test('SCRUM-1897b · ② SUELO + matriz: admin en un estado borrable sin factura ni cobro → UN botón; el resto → ninguno', async () => {
  const casos = [
    ...BORRABLES.map((status, i) => ({ q: { id: 10 + i, status }, rol: 'admin', esperado: 1, nombre: `${status} limpio` })),
    { q: { id: 20, status: 'accepted', acceptedAt: '2026-12-01T11:00:00.000Z' }, rol: 'admin', esperado: 0, nombre: 'aceptado' },
    { q: { id: 21, status: 'sent', invoices: [{ id: 9, number: 'F1', status: 'pending', total: '100.00' }] }, rol: 'admin', esperado: 0, nombre: 'con factura' },
    { q: { id: 22, status: 'sent', charge: { id: 4, status: 'pending', method: 'bizum', amount: '100.00', currency: 'EUR' } }, rol: 'admin', esperado: 0, nombre: 'con cobro' },
    { q: { id: 23, status: 'draft' }, rol: 'tecnico', esperado: 0, nombre: 'técnico' },
    { q: { id: 24, status: 'expired', acceptedAt: '2026-12-01T11:00:00.000Z' }, rol: 'admin', esperado: 0, nombre: 'con aceptación en la decisión' },
    { q: { id: 25, status: 'draft', charge: undefined }, rol: 'admin', esperado: 0, nombre: 'servidor viejo sin `charge` (fail-closed)' },
    { q: { id: 26, status: 'draft', invoices: undefined }, rol: 'admin', esperado: 0, nombre: 'servidor viejo sin `invoices` (fail-closed)' },
  ];
  const mal = [];
  for (const c of casos) {
    const srv = servidor([c.q]);
    const banco = montarBanco(srv, c.rol);
    const f = await fichaDe(banco, c.q.id);
    // CONTROL: la ficha montó entera (si no, «0 botones» no dice nada).
    assert.ok(f.nodos().length > 60, `🔴 CIEGO (${c.nombre}): la ficha montó ${f.nodos().length} nodos`);
    const b = f.eliminar();
    if (b.length !== c.esperado) mal.push(`${c.nombre}: ${b.length} botón(es), se esperaba ${c.esperado}`);
    if (b.length === 1 && b[0].textContent !== T.boton) mal.push(`${c.nombre}: rótulo «${b[0].textContent}»`);
  }
  assert.deepEqual(mal, [], '🔴\n    ' + mal.join('\n    '));
});

test('SCRUM-1897b · ② va en la cabecera, junto a «Archivar» y antes de «← Volver»', async () => {
  // SCRUM-1922 · `rejected` (tabla: secundaria) → botón en la fila, al lado del «⋯» que lleva «Archivar».
  const srv = servidor([{ id: 1, status: 'rejected' }]);
  const f = await fichaDe(montarBanco(srv), 1);
  const [b] = f.eliminarVisible();
  // SCRUM-1917b · lo que está en la fila es el «⋯» que lleva «Archivar», no el ítem (vive en el menú).
  const a = f.menuArchivar();
  assert.ok(b && a && f.archivar().length === 1, '🔴 CIEGO: en un rechazado limpio deben estar «Archivar» (en su «⋯») y «Eliminar presupuesto»');
  assert.equal(b.parentNode, a.parentNode, '🔴 «Eliminar presupuesto» no está en la misma fila que el «⋯» de «Archivar»');
  const hermanos = b.parentNode.hijos.map((h) => h.textContent);
  assert.equal(hermanos[hermanos.length - 1], '← Volver', '🔴 «← Volver» dejó de ser el último');
});

test('SCRUM-1922 · ② donde la tabla dice `overflow`, «Eliminar» va en el MISMO «⋯» que «Archivar»', async () => {
  const srv = servidor([{ id: 1, status: 'draft' }]);
  const f = await fichaDe(montarBanco(srv), 1);
  const ts = f.disparadores();
  assert.equal(ts.length, 1, `🔴 la cabecera de un borrador pinta ${ts.length} «⋯»`);
  assert.equal(f.eliminarVisible().length, 0, '🔴 «Eliminar» se pinta visible y la tabla dice `overflow`');
  const [e] = f.eliminarEnMenu();
  const [a] = f.archivar();
  assert.ok(e && a, '🔴 CIEGO: al abrir el «⋯» de un borrador deben estar «Archivar» y «Eliminar presupuesto»');
  assert.equal(e.parentNode, a.parentNode, '🔴 «Eliminar presupuesto» y «Archivar» no están en el mismo menú');
  const hermanos = ts[0].parentNode.hijos.map((h) => h.textContent);
  assert.equal(hermanos[hermanos.length - 1], '← Volver', '🔴 «← Volver» dejó de ser el último');
});

// ═════════════════════════════════════════════════════════════════════════════════════════════
// ③ EL VIAJE
// ═════════════════════════════════════════════════════════════════════════════════════════════

test('SCRUM-1897b · ③ 🔴 sin confirmar NO se borra; «Cancelar» tampoco; confirmar → UN DELETE, T4 y a la lista', async () => {
  const srv = servidor([{ id: 1, status: 'sent' }]);
  const banco = montarBanco(srv);
  const f = await fichaDe(banco, 1);
  const [b] = f.eliminar();
  assert.ok(b, '🔴 no hay botón «Eliminar presupuesto» en un enviado limpio');
  assert.equal(f.confirmar().hidden, true, '🔴 la confirmación se ve antes de pulsar');

  b.click();
  await espera();
  assert.deepEqual(deletes(srv), [], '🔴 el primer clic BORRÓ: tiene que preguntar antes');
  assert.equal(f.confirmar().hidden, false, '🔴 pulsar no enseña la confirmación');
  assert.equal(f.confirmar().hijos[0].textContent, T.confirmar, '🔴 la pregunta no es T2');
  assert.equal(/\balert\b/.test(f.confirmar().className) && /\binfo\b/.test(f.confirmar().className), true, '🔴 la confirmación no es `.alert.info`');
  assert.equal(f.si().textContent, T.boton, '🔴 el botón de confirmar no es T3');
  assert.ok(/\bbtn-danger\b/.test(f.si().className), '🔴 confirmar no va en `btn-danger`');
  assert.equal(f.cancelar().textContent, T.cancelar, '🔴 «Cancelar» no es T3');

  f.cancelar().click();
  await espera();
  assert.deepEqual(deletes(srv), [], '🔴 «Cancelar» BORRÓ');
  assert.equal(f.confirmar().hidden, true, '🔴 «Cancelar» no cierra la confirmación');

  b.click();
  await espera();
  f.si().click();
  f.si().click(); // doble toque: la bandera de vuelo lo frena (un `click()` atraviesa `disabled`)
  await espera();
  assert.deepEqual(deletes(srv), ['DELETE /admin/quotes/1'], '🔴 no salió EXACTAMENTE un DELETE a su id');
  assert.equal(srv.quotes.length, 0, '🔴 el doble no quedó borrado');
  assert.deepEqual(banco.toasts, [[T.eliminado, null]], '🔴 no se dice T4');
  assert.deepEqual(banco.vistas, ['quotes-list'], '🔴 tras borrar no se vuelve a la lista');
});

// ═════════════════════════════════════════════════════════════════════════════════════════════
// ④ LA CARRERA: 409 / 404 / 500
// ═════════════════════════════════════════════════════════════════════════════════════════════

const RESPUESTAS = [
  { nombre: '409 facturado', fallo: { status: 409, cuerpo: { error: 'presupuesto_facturado' } }, texto: T.facturado, quitaBoton: true },
  { nombre: '409 aceptado', fallo: { status: 409, cuerpo: { error: 'presupuesto_aceptado' } }, texto: T.aceptado, quitaBoton: true },
  { nombre: '409 con cobro', fallo: { status: 409, cuerpo: { error: 'presupuesto_con_cobro' } }, texto: T.conCobro, quitaBoton: true },
  { nombre: '404', fallo: { status: 404, cuerpo: { error: 'quote_not_found' } }, texto: T.noExiste, quitaBoton: true },
  { nombre: '500', fallo: { status: 500, cuerpo: { error: 'internal_error' } }, texto: T.error, quitaBoton: false },
  { nombre: '409 con código desconocido', fallo: { status: 409, cuerpo: { error: 'otra_cosa' } }, texto: T.error, quitaBoton: false },
];

const respuesta = casosEscritos(
  RESPUESTAS,
  (c) => `SCRUM-1897b · ④ ${c.nombre} → su texto, sin navegar, sin T4 y sin ofrecer archivar`,
  async (c) => {
    const srv = servidor([{ id: 1, status: 'sent' }]);
    srv.fallo = c.fallo;
    const banco = montarBanco(srv);
    const f = await fichaDe(banco, 1);
    const archivarAntes = f.archivar().length;
    f.eliminar()[0].click();
    await espera();
    f.si().click();
    await espera();
    assert.equal(deletes(srv).length, 1, '🔴 CIEGO: el DELETE no salió');
    assert.equal(f.alerta() && f.alerta().textContent, c.texto, `🔴 el ${c.nombre} no dice su texto`);
    assert.deepEqual(banco.vistas, [], '🔴 navegó a la lista sin haber borrado');
    assert.deepEqual(banco.toasts, [], '🔴 dijo «Presupuesto eliminado.» sin borrar');
    assert.equal(f.confirmar().hidden, true, '🔴 la confirmación sigue abierta tras la respuesta');
    assert.equal(f.eliminar().length, c.quitaBoton ? 0 : 1,
      c.quitaBoton ? '🔴 tras un rechazo definitivo se sigue ofreciendo «Eliminar»' : '🔴 tras un fallo pasajero no se puede reintentar');
    // El fallo del borrado no OFRECE nada nuevo: «Archivar» lo ofrece la tabla por estado (en `sent`,
    // desde SCRUM-1917b, sí), y tras la respuesta sigue igual que antes de pulsar.
    assert.equal(f.archivar().length, archivarAntes, '🔴 el fallo del borrado cambió la oferta de «Archivar»');
    if (!c.quitaBoton) {
      f.eliminar()[0].click();
      await espera();
      f.si().click();
      await espera();
      assert.equal(deletes(srv).length, 2, '🔴 el reintento no vuelve a pedir el borrado');
      assert.deepEqual(banco.toasts, [[T.eliminado, null]], '🔴 el reintento que sí borra no dice T4');
    }
  },
);
test('SCRUM-1897b · ④ 409 facturado → su texto, sin navegar, sin T4 y sin ofrecer archivar', respuesta(0));
test('SCRUM-1897b · ④ 409 aceptado → su texto, sin navegar, sin T4 y sin ofrecer archivar', respuesta(1));
test('SCRUM-1897b · ④ 409 con cobro → su texto, sin navegar, sin T4 y sin ofrecer archivar', respuesta(2));
test('SCRUM-1897b · ④ 404 → su texto, sin navegar, sin T4 y sin ofrecer archivar', respuesta(3));
test('SCRUM-1897b · ④ 500 → su texto, sin navegar, sin T4 y sin ofrecer archivar', respuesta(4));
test('SCRUM-1897b · ④ 409 con código desconocido → su texto, sin navegar, sin T4 y sin ofrecer archivar', respuesta(5));
respuesta.todos();
