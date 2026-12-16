// tests/scrum2025-formas-de-pago-solo-las-configuradas.test.mjs — SCRUM-2025
//
// Sin gate: pieza pura y banco de vistas. Ni BD, ni red, ni navegador.
//
// ═════════════════════════════════════════════════════════════════════════════════════════
// «FORMAS DE PAGO QUE VERÁ EL CLIENTE» SÓLO ENSEÑA LAS QUE EL NEGOCIO PUEDE COBRAR
//
// LA VÍCTIMA: el profesional sin Stripe Connect que abre «Nuevo presupuesto» y ve ☑ Tarjeta, con
// la nota del 0,9 % debajo y la frase «Solo se muestran las que tengas configuradas» encima. Le
// promete al cliente un medio de pago que no tiene (reglas 8, 18 y 23). Medido por la S6 en
// yaqu.app, merchant 46, el 11-dic-2026: `viasDeCobro: { tarjeta: false, bizum: true,
// transferencia: false }` y las casillas salían ☑ Tarjeta ☑ Bizum ☐ Transferencia.
//
// El criterio de qué vías tiene el negocio NO se reescribe en la pantalla: lo da el servidor en
// `GET /admin/merchant → viasDeCobro` (SCRUM-519). La pieza pura sólo lo TRADUCE a casillas.
//
// Decisiones del orquestador (16-dic-2026, firma delegada, respuesta a SCRUM-2025 c.23622):
//   · Tarjeta con `viasDeCobro.tarjeta` false → la casilla se QUITA, sin texto nuevo (A10).
//   · Sin Tarjeta, se oculta también la nota del 0,9 %.
//   · Bizum se rige por `viasDeCobro.bizum`: si el servidor dice true, sale marcada.
//   · Transferencia, por `viasDeCobro.transferencia`.
//   · Sin `viasDeCobro` (perfil reducido del técnico), como hoy.
// ═════════════════════════════════════════════════════════════════════════════════════════

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { cargarDashboard, pintarVista, todos, datosDeMuestra } from './_banco-vistas.mjs';
import { scriptsDeLaPagina, rutaDelDashboard, cegueraDelExtractor } from './_scripts-de-la-pagina.mjs';

const RAIZ = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const require_ = createRequire(import.meta.url);
const PIEZA = path.join(RAIZ, 'public/dashboard/js/formasDePagoDisponibles.js');
const QUOTES_VIEW = path.join(RAIZ, 'public/dashboard/js/quotesView.js');

/** Carga la pieza. Si no existe, el test cae ROJO con el motivo, no con un ENOENT suelto. */
function pieza() {
  assert.ok(fs.existsSync(PIEZA),
    '🔴 no existe `public/dashboard/js/formasDePagoDisponibles.js`: la regla de qué casillas salen '
    + 'no tiene dónde vivir fuera del navegador.');
  return require_(PIEZA);
}

const LAS_TRES = ['card', 'bizum', 'transfer'];

/** El merchant 46 tal como lo midió la S6 (sólo los campos que deciden). */
const DEL_TICKET = {
  id: 46, name: 'QA', iban: '', clabe: null, connectStatus: 'none', bizumPhone: '',
  viasDeCobro: { tarjeta: false, bizum: true, transferencia: false, cobroManual: true },
};
const TODO_CONFIGURADO = {
  id: 46, name: 'QA', iban: 'ES7620770024003102575766', connectStatus: 'active', bizumPhone: '600000000',
  viasDeCobro: { tarjeta: true, bizum: true, transferencia: true, cobroManual: true },
};

// ═══ ① EL CASO DEL TICKET ════════════════════════════════════════════════════════════════

test('SCRUM-2025 · 🔴 sin Connect NO sale la Tarjeta, ni su nota del 0,9 %; Bizum, sí', () => {
  const P = pieza();
  const c = P.casillasPara(DEL_TICKET);
  assert.equal(c.card, 'quitada',
    '🔴 sin Stripe Connect (`viasDeCobro.tarjeta: false`) la casilla de Tarjeta sigue en pantalla.');
  assert.equal(c.notaComision, false,
    '🔴 sin Tarjeta se sigue enseñando la comisión del 0,9 % de un medio que no se ofrece.');
  assert.equal(c.bizum, 'marcada',
    '🔴 el servidor dice `bizum: true` (SCRUM-519 cuenta el `whatsappPhone`) y la pantalla lo '
    + 'reescribe.');
  assert.equal(c.transfer, 'desactivada',
    '🔴 `viasDeCobro.transferencia: false` y la transferencia se puede marcar.');

  // `selectedPayMethods()` nunca devuelve una vía no disponible — tampoco si la casilla quitada
  // siguiera `.checked`, que es lo que pasa hoy: nace marcada.
  assert.deepEqual(P.paraElEnvio(LAS_TRES, c), ['bizum'],
    '🔴 una vía no disponible viaja en el payload.');
  assert.deepEqual(P.paraElEnvio(['bizum'], c), ['bizum']);
  // «Están todas las que se pueden» NO es «sin límite» cuando falta alguna: `undefined` en el
  // payload significa «todas las que el negocio tenga activas», y esa lista la decide otro.
  assert.notEqual(P.paraElEnvio(['bizum'], c), undefined,
    '🔴 con la tarjeta quitada, «todas las marcables» se convierte en «sin límite».');
});

// ═══ ② TODO CONFIGURADO: NADA CAMBIA ═════════════════════════════════════════════════════

test('SCRUM-2025 · ✅ con las tres vías configuradas, las tres salen marcadas y con su nota', () => {
  const P = pieza();
  const c = P.casillasPara(TODO_CONFIGURADO);
  assert.deepEqual([c.card, c.bizum, c.transfer], ['marcada', 'marcada', 'marcada']);
  assert.equal(c.notaComision, true);
  // Las tres marcadas = `undefined`, «sin límite», que es lo que el payload decía hasta hoy.
  assert.equal(P.paraElEnvio(LAS_TRES, c), undefined);
  assert.deepEqual(P.paraElEnvio(['card', 'transfer'], c), ['card', 'transfer']);
});

// ═══ ③ SIN `viasDeCobro`: COMO HOY ═══════════════════════════════════════════════════════

test('SCRUM-2025 · ✅ sin `viasDeCobro` el editor se comporta EXACTAMENTE como antes', () => {
  const P = pieza();
  for (const m of [null, undefined, {}, { id: 3, name: 'Perfil del técnico' }]) {
    const c = P.casillasPara(m);
    assert.deepEqual([c.card, c.bizum, c.transfer], ['marcada', 'marcada', 'marcada'],
      `🔴 con merchant ${JSON.stringify(m)} se están quitando casillas sin que el servidor lo diga.`);
    assert.equal(c.notaComision, true);
    assert.equal(P.paraElEnvio(LAS_TRES, c), undefined);
  }
  // Y el criterio de antes para la transferencia (bloque «métodos HONESTOS»): sólo si el campo
  // `iban` VIENE y está vacío, sin CLABE. El perfil reducido no lo trae y no se desactiva.
  assert.equal(P.casillasPara({ id: 1, iban: '' }).transfer, 'desactivada');
  assert.equal(P.casillasPara({ id: 1, iban: '', clabe: '012345678901234567' }).transfer, 'marcada');
});

// ═══ ④ BIZUM QUE NO SE PUEDE CONFIRMAR: SE QUITA, NO SE PROMETE ══════════════════════════

test('SCRUM-2025 · 🔴 Bizum `false` o ilegible (`null`) no sale: no hay texto firmado que lo explique', () => {
  const P = pieza();
  for (const bizum of [false, null]) {
    const c = P.casillasPara({ ...TODO_CONFIGURADO, viasDeCobro: { ...TODO_CONFIGURADO.viasDeCobro, bizum } });
    assert.equal(c.bizum, 'quitada', `🔴 con \`bizum: ${bizum}\` la casilla de Bizum se ofrece.`);
    assert.deepEqual(P.paraElEnvio(LAS_TRES, c), ['card', 'transfer']);
  }
});

// ═══ ⑤ LA PANTALLA: EL EDITOR MONTADO CON EL MERCHANT DEL TICKET ═════════════════════════

function banco(merchant) {
  return cargarDashboard(RAIZ, {
    datos: (url) => {
      const u = String(url || '');
      if (/\/admin\/merchant/.test(u)) return merchant;
      if (/\/admin\/customers/.test(u)) return [];
      return datosDeMuestra(u);
    },
  });
}
const clases = (n) => String((n && n.className) || '').split(/\s+/).filter(Boolean);
/**
 * La fila de formas de pago es la ÚLTIMA `.pay-methods-row` ANTES de la tira de SCRUM-586: la clase
 * la reutiliza también el bloque «Datos del cliente en el documento» (medido en SCRUM-586).
 */
function filaDePagos(r) {
  const nodos = todos(r.contenedor);
  const iTira = nodos.findIndex((n) => clases(n).includes('quote-propuesta-pago'));
  if (iTira < 0) return null;
  const previas = nodos.filter((n, i) => i < iTira && clases(n).includes('pay-methods-row'));
  return previas[previas.length - 1] || null;
}
const casillas = (fila) => todos(fila).filter((n) => n.tagName === 'INPUT' && n.type === 'checkbox');

test('SCRUM-2025 · 🔴 el editor montado con el merchant del ticket: sin Tarjeta, sin 0,9 %, sin estilos en línea', async () => {
  // CONTROL POSITIVO: con todo configurado, la fila tiene TRES casillas y la nota se ve. Sin
  // esto, «hay dos» podría ser un banco que no encuentra la fila.
  const ok = await pintarVista(banco(TODO_CONFIGURADO), 'renderQuotesView');
  assert.equal(ok.error, null, `🔴 el editor ha dejado de montarse: ${ok.error && ok.error.message}`);
  const filaOk = filaDePagos(ok);
  assert.ok(filaOk, '🔴 BANCO CIEGO: no encuentro la fila de formas de pago.');
  assert.equal(casillas(filaOk).length, 3, '🔴 SUELO: con todo configurado deberían salir las tres.');
  const notasOk = filaOk.parentNode.children.filter((n) => clases(n).includes('pay-methods-note'));
  assert.equal(notasOk.length, 2, '🔴 BANCO CIEGO: no encuentro las dos notas bajo las casillas.');
  assert.equal(notasOk[1].hidden, false, '🔴 SUELO: con tarjeta, la nota del 0,9 % se ve.');

  const r = await pintarVista(banco(DEL_TICKET), 'renderQuotesView');
  assert.equal(r.error, null, `🔴 el editor ha dejado de montarse: ${r.error && r.error.message}`);
  const fila = filaDePagos(r);
  const cajas = casillas(fila);
  assert.equal(cajas.length, 2,
    `🔴 sin Connect la fila tiene ${cajas.length} casillas: la de Tarjeta sigue en pantalla.`);
  const [bizum, transfer] = cajas;
  assert.equal(bizum.checked, true, '🔴 Bizum (`viasDeCobro.bizum: true`) no sale marcado.');
  assert.equal(bizum.disabled, false);
  assert.equal(transfer.checked, false, '🔴 la transferencia sin IBAN sale marcada.');
  assert.equal(transfer.disabled, true, '🔴 la transferencia sin IBAN se puede marcar.');

  const notas = fila.parentNode.children.filter((n) => clases(n).includes('pay-methods-note'));
  assert.equal(notas.length, 2);
  assert.equal(notas[1].hidden, true, '🔴 sin Tarjeta se sigue enseñando la nota del 0,9 %.');

  // El bloque «métodos HONESTOS» ya no pone estilos en línea: la etiqueta lleva una clase.
  const lbl = transfer.parentNode;
  assert.equal(lbl.tagName, 'LABEL');
  assert.ok(!lbl.style.opacity, `🔴 la etiqueta de transferencia sigue con \`style.opacity = ${lbl.style.opacity}\` en línea.`);
  assert.ok(clases(lbl).includes('pay-methods-off'),
    '🔴 la transferencia desactivada no lleva la clase que la atenúa.');
});

// ═══ ⑥ EL EDITOR USA LA PIEZA, Y LA PIEZA LLEGA A LA PÁGINA ANTES QUE ÉL ═══════════════════

test('SCRUM-2025 · 🔴 la pieza se carga en la página ANTES del editor y está en el service worker', () => {
  const html = fs.readFileSync(path.join(RAIZ, 'public/dashboard/index.html'), 'utf8');
  const res = scriptsDeLaPagina(html);
  assert.equal(cegueraDelExtractor(res, 20, 'el índice del dashboard'), null);
  const orden = res.clasicos.map((s) => rutaDelDashboard(s).replace(/^js\//, ''));
  const i = (n) => orden.indexOf(n);
  assert.ok(i('formasDePagoDisponibles.js') >= 0, '🔴 la pieza no se carga en la página.');
  assert.ok(i('formasDePagoDisponibles.js') < i('quotesView.js'), '🔴 la pieza se carga DESPUÉS del editor.');
  const sw = fs.readFileSync(path.join(RAIZ, 'public/sw.js'), 'utf8');
  assert.match(sw, /\/dashboard\/js\/formasDePagoDisponibles\.js/, '🔴 la pieza no está en el SHELL del service worker.');
  // Y el payload pasa por ella: si `selectedPayMethods` volviera a leer sólo `.checked`, una
  // casilla quitada pero marcada viajaría.
  const vista = fs.readFileSync(QUOTES_VIEW, 'utf8');
  assert.match(vista, /function selectedPayMethods\(\)\s*\{[^}]*paraElEnvio\(/,
    '🔴 `selectedPayMethods` no pasa por `paraElEnvio`.');
});
