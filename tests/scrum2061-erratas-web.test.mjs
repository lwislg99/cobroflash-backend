// tests/scrum2061-erratas-web.test.mjs — SCRUM-2061 (puntos 1 a 6 del auditor web del 14-dic-2026)
//
// El fundador (panel, 14-dic 16:04:33Z, tarjeta auditor-web): «corrgige las que tengan sentido». Aquí van las
// erratas e incoherencias de la web pública, y lo que impide que vuelvan:
//
//   ① el contador de plazas no puede enseñar su relleno («–» en la portada, «…» en /precios): nace OCULTO en el
//     marcado y el guion solo lo enseña DESPUÉS de escribir un número de verdad. Se ejecutan los dos guiones de
//     verdad (landing.js y precios.js) en un `vm` con el endpoint simulado: sin ventas, con ventas y caído.
//   ② la oferta se llama igual en todas partes («Oferta fundadores», como en /precios y el panel), con su coma.
//   ③ ningún «( IVA incluido )» con el paréntesis separado del texto.
//   ④ «esto ES WhatsApp» con mayúsculas de grito.
//   ⑤ los roles con el nombre que les da el panel (Admin / Operario, `teamRoleLabel` de teamView.js).
//   ⑥ el «Te ha invitado un amigo» del alta solo con `?ref=` en la URL.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const leer = (rel) => fs.readFileSync(path.join(RAIZ, rel), 'utf8');
const PUBLICAS = ['public/index.html', 'public/precios.html', 'public/register.html', 'public/login.html'];

// Las del meta-guard (`scripts/meta-guard-mutaciones.mjs`).
export const MUTACIONES_QUE_ME_TUMBAN = [
  {
    // El relleno vuelve a nacer visible.
    fichero: 'public/index.html',
    de: '<span id="ann-plazas" hidden>',
    a: '<span id="ann-plazas">',
    cae: 'SCRUM-2061 · ① el contador nace oculto y solo se enseña con un número escrito',
  },
  {
    // El guion enseña la escasez sin haber escrito el número.
    fichero: 'public/precios.js',
    de: '      plazas.hidden = !pintarPlazas;',
    a: '      plazas.hidden = false;',
    cae: 'SCRUM-2061 · ① el contador nace oculto y solo se enseña con un número escrito',
  },
  {
    // La oferta vuelve a tener dos nombres.
    fichero: 'public/index.html',
    de: '<span>Oferta fundadores: <b>',
    a: '<span>Oferta de lanzamiento: <b>',
    cae: 'SCRUM-2061 · ② la oferta se llama igual en todas partes, con su coma',
  },
];

// ── ① un DOM mínimo, lo justo para que los guiones corran ──────────────────────────────────────────────────────
function elemento(id, oculto) {
  return { id, hidden: oculto, textContent: '', style: {}, classList: { add() {}, remove() {}, toggle() {} },
    addEventListener() {}, querySelectorAll: () => [], setAttribute() {} };
}
async function ejecutar(fichero, ids, respuesta) {
  const els = Object.fromEntries(ids.map(([id, oculto]) => [id, elemento(id, oculto)]));
  const document = { getElementById: (id) => els[id] || null, querySelectorAll: () => [], querySelector: () => null,
    addEventListener() {} };
  const fetch = () => (respuesta === 'caido'
    ? Promise.reject(new Error('caído'))
    : Promise.resolve({ json: () => Promise.resolve(respuesta) }));
  const ctx = vm.createContext({ document, fetch, setTimeout, console, URLSearchParams, location: { search: '' } });
  ctx.window = ctx; ctx.window.fetch = fetch;
  vm.runInContext(leer(fichero), ctx, { filename: fichero });
  for (let i = 0; i < 5; i++) await new Promise((r) => setImmediate(r));
  return els;
}
const visible = (els, cadena) => cadena.every((id) => els[id] && !els[id].hidden);

const ATTR_OCULTO = (html, id) => new RegExp(`<[a-z]+\\b[^>]*\\bid="${id}"[^>]*\\bhidden\\b[^>]*>`).test(html);

test('SCRUM-2061 · ① el contador nace oculto y solo se enseña con un número escrito', async () => {
  const portada = leer('public/index.html');
  const precios = leer('public/precios.html');
  for (const id of ['ann-plazas', 'founding-plazas']) assert.ok(ATTR_OCULTO(portada, id), `🔴 #${id} ya no nace oculto en la portada`);
  assert.ok(ATTR_OCULTO(precios, 'founding-seats'), '🔴 #founding-seats ya no nace oculto en /precios');
  assert.doesNotMatch(precios, /id="founding-seats"[^>]*>[^<]+</, '🔴 #founding-seats vuelve a llevar un relleno en el marcado');

  const IDS_P = [['announce', true], ['ann-plazas', true], ['ann-left', false], ['founding-banner', true],
    ['founding-plazas', true], ['founding-left', false]];
  // sin ventas: la oferta sí, la escasez no
  let e = await ejecutar('public/landing.js', IDS_P, { price: 9.9, seatsTotal: 20, seatsLeft: 20, taken: 0 });
  assert.ok(visible(e, ['announce', 'founding-banner']), '🔴 CIEGO: con plazas libres la oferta no se enseña (¿el guion no corrió?)');
  assert.ok(e['ann-plazas'].hidden && e['founding-plazas'].hidden, '🔴 sin ventas, la portada enseña la escasez');
  // con ventas: el número de verdad, y entonces sí se enseña
  e = await ejecutar('public/landing.js', IDS_P, { price: 9.9, seatsTotal: 20, seatsLeft: 17, taken: 3 });
  for (const [cont, num] of [['ann-plazas', 'ann-left'], ['founding-plazas', 'founding-left']]) {
    assert.equal(String(e[num].textContent), '17', `🔴 con ventas, #${num} no lleva el número`);
    assert.equal(e[cont].hidden, false, `🔴 con ventas, #${cont} no se enseña`);
  }
  // caído: nada
  e = await ejecutar('public/landing.js', IDS_P, 'caido');
  assert.ok(e['ann-plazas'].hidden && e['announce'].hidden, '🔴 con el endpoint caído, la portada enseña algo');

  const IDS_R = [['founding-banner', false], ['founding-seats', true]];
  e = await ejecutar('public/precios.js', IDS_R, { price: 9.9, seatsTotal: 20, seatsLeft: 20, taken: 0 });
  assert.ok(e['founding-seats'].hidden, '🔴 sin ventas, /precios enseña la línea de plazas');
  e = await ejecutar('public/precios.js', IDS_R, { price: 9.9, seatsTotal: 20, seatsLeft: 17, taken: 3 });
  assert.equal(e['founding-seats'].hidden, false, '🔴 con ventas, /precios no enseña la línea de plazas');
  assert.match(e['founding-seats'].textContent, /\b17\b/, '🔴 con ventas, la línea de /precios no lleva el número');
  e = await ejecutar('public/precios.js', IDS_R, 'caido');
  assert.ok(e['founding-seats'].hidden, '🔴 con el endpoint caído, /precios enseña la línea de plazas');
});

test('SCRUM-2061 · ② la oferta se llama igual en todas partes, con su coma', () => {
  const portada = leer('public/index.html');
  // Las páginas públicas. (En el panel, el título del modal «Alcance de la oferta Founding» es del camino de pago y
  // queda fuera de este ticket: SCRUM-2060 espera la decisión del fundador sobre las frases de cobro.)
  const nombres = PUBLICAS
    .flatMap((f) => [...leer(f).matchAll(/Oferta (de lanzamiento|fundadores|de fundadores|founding)\b/gi)].map((m) => `${f}: ${m[0]}`));
  assert.ok(nombres.length >= 3, `🔴 CIEGO: sólo encuentro ${nombres.length} menciones de la oferta`);
  const distintos = nombres.filter((n) => !n.endsWith('Oferta fundadores'));
  assert.deepEqual(distintos, [], '🔴 la oferta tiene otro nombre en algún sitio: es «Oferta fundadores» (como /precios y el panel)');
  assert.match(portada, /mientras mantengas la suscripción activa<span\b[^>]*\bclass="hide-sm"[^>]*>, para los primeros profesionales<\/span\s*>/,
    '🔴 falta la coma antes de «para los primeros profesionales» (o se ha movido fuera del trozo que se esconde en móvil)');
});

test('SCRUM-2061 · ③ el paréntesis del IVA va pegado a su texto', () => {
  for (const f of PUBLICAS) {
    const s = leer(f);
    assert.doesNotMatch(s, /\(\s*<span\b[^>]*\bclass="iva"[^>]*>/, `🔴 ${f}: «(<span…» se lee «( IVA incluido )» al sacar el texto`);
    assert.doesNotMatch(s, /\(\s+IVA|IVA(&nbsp;|\s)incluido\s+\)/, `🔴 ${f}: un paréntesis con espacio dentro`);
  }
});

test('SCRUM-2061 · ④ sin mayúsculas de grito en «esto es WhatsApp»', () => {
  const s = leer('public/index.html');
  assert.match(s, /por eso esto es WhatsApp\./, '🔴 CIEGO: la frase ya no está');
  assert.doesNotMatch(s, /esto ES WhatsApp/);
});

test('SCRUM-2061 · ⑤ los roles se llaman como en el panel', () => {
  const team = leer('public/dashboard/js/teamView.js');
  assert.match(team, /return member\.role === 'admin' \? 'Admin' : 'Operario';/,
    '🔴 el panel ha cambiado el nombre de los roles: la web pública tiene que seguirlo');
  for (const f of PUBLICAS.concat('public/dashboard/js/plansView.js')) {
    const s = leer(f);
    assert.doesNotMatch(s, /jefe y técnicos|admin \/ técnico/i, `🔴 ${f}: roles con un nombre que el panel no usa`);
  }
  const portada = leer('public/index.html');
  assert.equal((portada.match(/\(admin y operarios\)/g) || []).length, 2, '🔴 CIEGO: la portada debe nombrar los roles dos veces');
  assert.match(leer('public/precios.html'), /Equipo con roles \(admin y operarios\)/);
  assert.match(leer('public/dashboard/js/plansView.js'), /'Equipo con roles \(admin y operarios\)'/);
});

test('SCRUM-2061 · ⑥ el «Te ha invitado un amigo» solo aparece con ?ref=', () => {
  const html = leer('public/register.html');
  assert.ok(ATTR_OCULTO(html, 'ref-badge'), '🔴 #ref-badge ya no nace oculto: se lo enseñaría a todo el mundo');
  // Nada en la hoja puede ganarle al atributo `hidden` con un `display` propio.
  const css = leer('public/auth.css');
  const reglas = [...css.matchAll(/([^{}]*)\{([^}]*)\}/g)].filter((m) => /\.trial-badge|#ref-badge/.test(m[1]) && /display\s*:/.test(m[2]));
  assert.deepEqual(reglas.map((m) => m[1].trim()), [], '🔴 una regla de auth.css le da `display` al aviso y anula su `hidden`');
  // Y el guion del alta solo lo enseña si la URL trae el código.
  const alta = leer('src/modules/auth/app/routes/altaNavegador.ts');
  assert.match(alta, /let refCode = \(new URLSearchParams\(location\.search\)\.get\('ref'\) \|\| ''\)\.trim\(\);/, '🔴 CIEGO: no encuentro de dónde sale el código');
  const usos = [...alta.matchAll(/getElementById\('ref-badge'\)[^\n]*/g)].map((m) => m[0]);
  assert.equal(usos.length, 1, `🔴 el aviso se toca en ${usos.length} sitios: tiene que ser UNO, el de abajo`);
  assert.match(alta, /if \(refCode\) document\.getElementById\('ref-badge'\)/, '🔴 el aviso se enseña sin mirar si hay ?ref=');
});
