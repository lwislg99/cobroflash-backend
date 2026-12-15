// tests/scrum2048d-planes-en-las-tres-pantallas.test.mjs — SCRUM-2048 d
//
// Los planes se cuentan en TRES sitios: la portada (`index.html`, #precios), `precios.html` y la pantalla
// de Planes del panel (`plansView.js`). Hasta el 13-dic-2026 cada uno decía lo suyo: la portada, cuatro
// planes; los otros dos, «Un plan. Todo incluido.». Quien compara y ve dos precios no se fía de ninguno.
//
//   ① las filas de la tabla, los precios, la lista común, «A tu medida» y los correos de «Hablemos» son
//     los MISMOS en los tres. Se leen del HTML que se sirve y del que PINTA `buildPlansHtml`.
//   ② EL IVA: todo precio de la tabla lleva pegado el mismo texto, el de `PLANES_IVA`. Si el fundador
//     elige «IVA incluido», cambiarlo en un sitio y olvidar otro cae aquí.
//   ③ en el panel sólo se COMPRA lo que el servidor vende: el plan que manda él y la oferta.
//
// ⚠️ NO mide el aspecto (docs/master/evidencias/SCRUM-2048/capturar-planes.mjs) ni lo que cobra Stripe.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';

const RAIZ = path.resolve(import.meta.dirname, '..');
const leer = (rel) => fs.readFileSync(path.join(RAIZ, rel), 'utf8');

// Las del meta-guard (`scripts/meta-guard-mutaciones.mjs`).
export const MUTACIONES_QUE_ME_TUMBAN = [
  {
    // El panel se queda con otro precio para Equipo.
    fichero: 'public/dashboard/js/plansView.js',
    de: "{ nombre: 'Equipo', mes: '39', anual: '390' }",
    a: "{ nombre: 'Equipo', mes: '59', anual: '390' }",
    cae: 'SCRUM-2048d · ① los tres sitios cuentan los mismos planes',
  },
  {
    // Se cambia el IVA en el panel y se olvida en las páginas públicas. (SCRUM-2048 e: el texto vigente es
    // «IVA incluido»; la mutación vuelve al «+ IVA» de antes en una sola pantalla.)
    fichero: 'public/dashboard/js/plansView.js',
    de: "const PLANES_IVA = 'IVA&nbsp;incluido';",
    a: "const PLANES_IVA = '+&nbsp;IVA';",
    cae: 'SCRUM-2048d · ② todo precio lleva pegado el mismo texto de IVA',
  },
  {
    // «Hablemos» se convierte en una compra de algo que el servidor no vende.
    fichero: 'public/dashboard/js/plansView.js',
    de: '<a class="btn btn-secondary planes-cta"',
    a: '<a data-plan="equipo" class="btn btn-secondary planes-cta plan-btn"',
    cae: 'SCRUM-2048d · ③ en el panel sólo se compra lo que el servidor vende',
  },
  {
    // Vuelve la raya de «No incluido» en los informes, en las tres pantallas a la vez (si fuera en una, ya caería ①).
    fichero: 'public/dashboard/js/plansView.js',
    de: "['Informes y márgenes', true, true, true],",
    a: "['Informes y márgenes', 'No incluido', 'No incluido', true],",
    cae: 'SCRUM-2048e · ④ la tabla sólo dice lo que cada plan incluye',
  },
  {
    // La comisión de la portada pierde el «próximamente»: anunciaría como disponible un cobro que aún no existe.
    fichero: 'public/index.html',
    de: 'Cobro con tarjeta (próximamente): 0,9&nbsp;% por cobro',
    a: 'Cobro con tarjeta: 0,9&nbsp;% por cobro',
    cae: 'SCRUM-2048e · ⑤ la comisión de tarjeta sólo se anuncia como «próximamente»',
  },
];

function panel() {
  const ctx = { window: { CONTACTO_YAQU: 'hola@yaqu.app' }, console, fmtMoneyEs: (n) => `${n.toFixed(2).replace('.', ',')} €` };
  vm.createContext(ctx);
  vm.runInContext(leer('public/dashboard/js/plansView.js'), ctx);
  const pinta = (annual) => ctx.buildPlansHtml({
    currentPlan: 'trial', planExpiresAt: null, suscripcionViva: false,
    plans: [{ id: 'pro', label: 'Pro', price: 19.9, priceAnnual: 199, currency: 'EUR' }],
    founding: { price: 9.9, seatsTotal: 20, seatsLeft: 20, taken: 0 },
  }, annual);
  return { mes: pinta(false), anual: pinta(true), iva: limpio(vm.runInContext('PLANES_IVA', ctx)) };
}

/** Lo que LEE una persona: sin comentarios ni etiquetas, con los espacios en su sitio. */
function limpio(html) {
  return html.replace(/<!--[\s\S]*?-->/g, ' ').replace(/<[^>]*>/g, ' ').replace(/&nbsp;|\u00a0/g, ' ')
    .replace(/\s+/g, ' ').replace(/€ \//g, '€/').replace(/\( /g, '(').replace(/ \)/g, ')').trim();
}
const trozo = (html, re, que) => { const m = html.match(re); assert.ok(m, `🔴 CIEGO: no encuentro ${que}`); return m[1]; };

/** De un HTML, los planes: cabeceras, filas, lista común, «A tu medida» y los correos. */
function planesDe(html, donde) {
  const tabla = trozo(html, /<table class="planes"[^>]*>([\s\S]*?)<\/table>/, `la tabla de planes en ${donde}`);
  const cabeza = trozo(tabla, /<thead[^>]*>([\s\S]*?)<\/thead>/, `la cabecera en ${donde}`);
  const tras = html.slice(html.indexOf('</table>'));
  return {
    // el botón no se compara: en el panel se compra, en las públicas se empieza la prueba
    planes: [...cabeza.matchAll(/<th\b[^>]*>([\s\S]*?)<\/th>/g)].map((m) => limpio(m[1].replace(/<(a|button)\b[\s\S]*?<\/\1>/g, ' '))),
    filas: [...tabla.slice(tabla.indexOf('</thead>')).matchAll(/<tr\b[^>]*>([\s\S]*?)<\/tr>/g)]
      .map((f) => [...f[1].matchAll(/<(th|td)\b[^>]*>([\s\S]*?)<\/\1>/g)].map((c) => limpio(c[2]))),
    enTodos: [...trozo(tras, /En todos los planes<\/h\d>\s*<ul[^>]*>([\s\S]*?)<\/ul>/, `la lista común en ${donde}`)
      .matchAll(/<li\b[^>]*>([\s\S]*?)<\/li>/g)].map((m) => limpio(m[1])),
    aMedida: limpio(trozo(tras, /(A tu medida [\s\S]*?<\/p>)/, `«A tu medida» en ${donde}`)),
    correos: [...html.matchAll(/href="(mailto:[^"]*subject=[^"]*)"[^>]*>([\s\S]*?)<\/a>/g)].map((m) => [m[1], limpio(m[2])]),
  };
}

const portada = () => trozo(leer('public/index.html'), /<section id="precios"[^>]*>([\s\S]*?)<\/section>/, '#precios en la portada');
const SITIOS = () => {
  const p = panel();
  return { iva: p.iva, anual: p.anual, html: { 'la portada': portada(), 'precios.html': leer('public/precios.html'), 'el panel': p.mes } };
};

test('SCRUM-2048d · ① los tres sitios cuentan los mismos planes', () => {
  const { html } = SITIOS();
  const [patron, ...otros] = Object.entries(html).map(([donde, h]) => [donde, planesDe(h, donde)]);
  // SUELO: tres planes, seis filas que los distinguen, el rótulo de «Aparte» y sus dos filas, seis comunes, tres correos.
  const p = patron[1];
  assert.deepEqual([p.planes.length, p.filas.length, p.enTodos.length, p.correos.length], [3, 9, 6, 3],
    `🔴 CIEGO: de la portada he leído ${JSON.stringify(p)}`);
  for (const [donde, q] of otros) {
    for (const k of Object.keys(p)) assert.deepEqual(q[k], p[k], `🔴 ${donde} y la portada no dicen lo mismo en «${k}»`);
  }
});

test('SCRUM-2048d · ② todo precio lleva pegado el mismo texto de IVA', () => {
  const { html, iva, anual } = SITIOS();
  assert.ok(/IVA/.test(iva), `🔴 CIEGO: PLANES_IVA es «${iva}»`);
  for (const [donde, h] of Object.entries({ ...html, 'el panel (anual)': anual })) {
    // El precio tachado no se paga: no lleva IVA. El resto, todos.
    const texto = limpio(h.slice(0, h.indexOf('</body>') > 0 ? h.indexOf('</body>') : h.length).replace(/<head\b[^>]*>[\s\S]*?<\/head>/, '').replace(/<s>[\s\S]*?<\/s>/g, ' '));
    const precios = [...texto.matchAll(/\d+(?:,\d\d)? €(?:\/mes|\/año)?/g)];
    assert.ok(precios.length >= 11, `🔴 CIEGO: en ${donde} sólo veo ${precios.length} precios`);
    const sinIva = precios.filter((m) => !texto.slice(m.index + m[0].length).replace(/^ para siempre/, '').replace(/^ \(/, ' ').startsWith(` ${iva}`))
      .map((m) => texto.slice(m.index, m.index + 40));
    assert.deepEqual(sinIva, [], `🔴 en ${donde} hay precios sin «${iva}» pegado`);
  }
});

test('SCRUM-2048d · ③ en el panel sólo se compra lo que el servidor vende', () => {
  const { html } = SITIOS();
  const comprables = [...html['el panel'].matchAll(/data-plan="([^"]*)"/g)].map((m) => m[1]);
  assert.deepEqual(comprables.sort(), ['founding', 'pro'],
    '🔴 Equipo, Empresa y «A tu medida» no tienen checkout: su botón es un correo, no un `data-plan`.');
});

// ④ SCRUM-2048 e (14-dic-2026, decisión delegada, Jira SCRUM-2048 c.23497): mientras el reparto por planes no esté
// en el código, quien entra en Autónomo usa partes, historial e informes. La tabla no puede decir que no los tiene.
test('SCRUM-2048e · ④ la tabla sólo dice lo que cada plan incluye', () => {
  const { html } = SITIOS();
  for (const [donde, h] of Object.entries(html)) {
    const { filas } = planesDe(h, donde);
    const negativas = filas.flat().filter((c) => /no incluid|^[–—-]$/i.test(c));
    assert.deepEqual(negativas, [], `🔴 en ${donde} hay celdas que dicen que un plan NO tiene algo`);
    for (const rotulo of ['Partes de trabajo', 'Historial de cada trabajo', 'Informes y márgenes']) {
      const fila = filas.find((f) => f[0].startsWith(rotulo));
      assert.ok(fila, `🔴 CIEGO: en ${donde} no encuentro la fila «${rotulo}»`);
      assert.deepEqual(fila.slice(1), ['Incluido', 'Incluido', 'Incluido'], `🔴 en ${donde}, «${rotulo}» no sale en los tres planes`);
    }
  }
});

// ⑤ SCRUM-2048 e · la comisión de tarjeta, decidida por el fundador (tarjeta comision-tarjeta-portada, 2026-12-14T11:27:15Z,
// «proximamente»): «Cobro con tarjeta (próximamente): 0,9 % por cobro». Antes de SIF-1 no hay cobro por YaQu en España
// (regla 24), así que donde no se ve la comisión REAL (panel fuera de `receipt`) toda mención del 0,9 % lleva el «próximamente».
const COMISION_PROXIMAMENTE = 'Cobro con tarjeta (próximamente): 0,9 % por cobro';
test('SCRUM-2048e · ⑤ la comisión de tarjeta sólo se anuncia como «próximamente»', () => {
  const ctx = { window: { CONTACTO_YAQU: 'hola@yaqu.app', appModoEmision: 'receipt' }, console, fmtMoneyEs: (n) => `${n.toFixed(2).replace('.', ',')} €` };
  vm.createContext(ctx);
  vm.runInContext(leer('public/dashboard/js/plansView.js'), ctx);
  const enReceipt = ctx.buildPlansHtml({
    currentPlan: 'trial', planExpiresAt: null, suscripcionViva: false,
    plans: [{ id: 'pro', label: 'Pro', price: 19.9, priceAnnual: 199, currency: 'EUR' }],
    founding: { price: 9.9, seatsTotal: 20, seatsLeft: 20, taken: 0 },
  }, false);
  const sitios = { 'la portada': portada(), 'precios.html': leer('public/precios.html'), 'el panel en receipt': enReceipt };
  for (const [donde, h] of Object.entries(sitios)) {
    const texto = limpio(h.replace(/<head\b[^>]*>[\s\S]*?<\/head>/, ''));
    const menciones = [...texto.matchAll(/[^.·]{0,40}0,9 %[^.·]{0,20}/g)].map((m) => m[0].trim());
    assert.ok(menciones.length >= 1, `🔴 CIEGO: en ${donde} no encuentro la comisión de tarjeta`);
    assert.deepEqual(menciones.filter((m) => !m.includes(COMISION_PROXIMAMENTE)), [],
      `🔴 en ${donde} el 0,9 % sale sin «(próximamente)»: se leería como un cobro que ya se puede usar`);
  }
  // La comisión REAL, fuera de `receipt`, sigue como estaba (esa rama no la toca este tramo).
  assert.match(panel().mes, /\+ 0,9 % solo cuando cobras con tarjeta · Bizum y transferencia, gratis/);
});
