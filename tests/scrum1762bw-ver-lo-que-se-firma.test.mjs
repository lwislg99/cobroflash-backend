// tests/scrum1762bw-ver-lo-que-se-firma.test.mjs — SCRUM-1762bw
//
// AL ABRIR LA HOJA DE FIRMA SE VE QUÉ SE FIRMA, SIN BAJAR. Iba detrás del nombre y de las seis calidades: a 390×844 la hoja
// se abría sin una sola línea a la vista. Ahora es lo primero, y si es largo enseña el principio y cuántas filas faltan.
//
// El orden se mira en el banco de vistas. Lo que se VE, en un navegador de verdad con la ficha real del albarán y la del
// parte (`scripts/_banco-lista.mjs`), datos inventados y todo lo que no sea este equipo cortado. Sin navegador, esos casos
// se saltan y lo dicen. Las capturas y el antes/después: `docs/master/evidencias/SCRUM-1762/capturas-firma-a-la-vista.mjs`.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import puppeteer from 'puppeteer-core';
import { cargarDashboard, todos } from './_banco-vistas.mjs';
import { resolverNavegador } from '../scripts/_navegador.mjs';
import { servirListas, abrirNavegador } from '../scripts/_banco-lista.mjs';
import { ALBARAN_ROTULOS, ALBARAN_AYUDAS, PARTE_AYUDAS, firmanteCalidadOpciones } from '../dist/modules/jobs/domain/albaranFirmante.js';

const RAIZ = path.resolve(import.meta.dirname, '..');

export const MUTACIONES_QUE_ME_TUMBAN = [
  { fichero: 'public/dashboard/js/signaturePad.js', de: '      cuerpo.appendChild(resumen);\n    }', a: '      setTimeout(() => cuerpo.appendChild(resumen));\n    }', cae: 'SCRUM-1762bw · lo primero de la hoja es lo que se firma, y la pista va la última' },
  { fichero: 'public/dashboard/js/signaturePad.js', de: '    if (resumen) acortarResumen({ cuerpo, resumen, rotuloNombre, nombreEl });', a: '', cae: 'SCRUM-1762bw · albarán de 30 líneas: las primeras, cuántas faltan, y se abren todas' },
  { fichero: 'public/dashboard/js/signaturePad.js', de: "TEXTO_VER_TODO.replace('{n}', tapadas.length)", a: "TEXTO_VER_TODO.replace('{n}', tapadas.length + 1)", cae: 'SCRUM-1762bw · albarán de 30 líneas: las primeras, cuántas faltan, y se abren todas' },
  { fichero: 'public/dashboard/js/signaturePad.js', de: '      tapadas.forEach((fila) => poner(fila, false));\n      boton.remove();', a: '      boton.remove();', cae: 'SCRUM-1762bw · albarán de 30 líneas: las primeras, cuántas faltan, y se abren todas' },
  { fichero: 'public/dashboard/js/signaturePad.js', de: '    if (tapadas.length < 2) {', a: '    if (tapadas.length < 1) {', cae: 'SCRUM-1762bw · por una sola fila no se pone botón' },
  { fichero: 'public/dashboard/js/signaturePad.js', de: 'grupo.hidden = tabla.hidden;', a: 'grupo.hidden = false;', cae: 'SCRUM-1762bw · el parte: se ven sus líneas, sin rótulos de bloque sueltos, y al abrirlo está entero' },
  { fichero: 'public/dashboard/js/signaturePad.js', de: 'recoger(datos.slice(minimoDatos), casilla);', a: 'recoger(datos.slice(minimoDatos), rotulo);', cae: 'SCRUM-1762bw · el parte: se ven sus líneas, sin rótulos de bloque sueltos, y al abrirlo está entero' },
  { fichero: 'public/dashboard/js/signaturePad.js', de: '      if (alb) cuerpo.scrollTop = 0;', a: '', cae: 'SCRUM-1762bw · al empezar el trazo vuelve a estar delante' },
  { fichero: 'public/dashboard/js/signaturePad.js', de: 'grid-template-columns:1fr 1fr;', a: '', cae: 'SCRUM-1762bw · las seis calidades, de dos en dos y a 44 px' },
  { fichero: 'public/dashboard/js/signaturePad.js', de: 'min-width:0;min-height:44px;', a: 'min-width:0;', cae: 'SCRUM-1762bw · las seis calidades, de dos en dos y a 44 px' },
];

test('SCRUM-1762bw · lo primero de la hoja es lo que se firma, y la pista va la última', () => {
  const { ctx } = cargarDashboard(RAIZ);
  const w = ctx.window;
  Object.assign(w, { appAlbaranRotulos: ALBARAN_ROTULOS, appAlbaranAyudas: ALBARAN_AYUDAS, appAlbaranFirmanteOpciones: firmanteCalidadOpciones() });
  const crear = ctx.document.createElement;
  ctx.document.createElement = function (tag) {
    const n = crear.call(this, tag);
    if (tag === 'canvas') n.getContext = () => new Proxy({}, { get: () => () => {}, set: () => true });
    return n;
  };
  w.openSignaturePad({ hint: 'LA PISTA', firmante: { sugerencia: 'Ana' }, albaran: { cliente: 'Ana', fecha: '5/12/2026', lugar: 'Aquí', lineas: [{ concepto: 'Codo', cantidad: 1 }] }, onConfirm() {} });
  const cuerpo = todos(ctx.document.body).find((n) => n.className === 'firma-pad__cuerpo');
  const orden = (cuerpo.children || cuerpo.childNodes).map((n) => (/LA PISTA/.test(n.innerHTML || '') ? 'pista' : n.className || (n.getAttribute && n.getAttribute('role')) || n.tagName));
  assert.equal(orden[0], 'firma-albaran', `🔴 lo primero es «${orden[0]}»: ${orden.join(' › ')}`);
  assert.equal(orden.at(-1), 'pista', orden.join(' › '));
  assert.ok(orden.indexOf('radiogroup') > 0, orden.join(' › '));
});

// ── EN EL NAVEGADOR ──────────────────────────────────────────────────────────────────────────
const navegador = resolverNavegador();
const salto = navegador.ok ? {} : { skip: `sin navegador donde mirar (resolverNavegador): ${navegador.motivo}` };
const lineas = (n) => Array.from({ length: n }, (_, i) => ({ concepto: `Latiguillo de 40 cm, ${i + 1}`, cantidad: 2, unidad: 'ud' }));
const albaran = (n) => ({
  id: 19, numero: 'AB260019', estado: 'emitido', fecha: '2026-12-09T08:00:00.000Z', lugarEntrega: 'Calle de la Prueba 14, Getafe', lineas: lineas(n),
  customer: { id: 3, name: 'Marta Prieto (QA)' }, job: { id: 42, titulo: 'Prueba' }, estadoFacturacion: 'sin_facturar', modoValoracion: 'SIN_VALORAR', pendientes: [], enviadoParaFirma: false,
});
const parte = (n) => ({
  id: 22, numero: 'PT-0022', jobId: 42, clienteNombre: 'Marta Prieto (QA)', fecha: '2026-12-05T08:00:00.000Z', obra: 'Calle de la Prueba 14, Getafe', referencia: 'OT-118',
  tecnicos: ['Operario QA'], entrada: '09:00', salida: '12:30', desplazamientos: '1', kilometros: '14', notas: 'Revisar la llave de paso.', estado: 'borrador',
  firmoElCliente: false, firmoElTecnico: false, puedeEditarContenido: { ok: true, motivo: null }, puedeEditarPrecios: { ok: true, motivo: null },
  lineas: lineas(n).map((l, i) => ({ id: i + 1, bloque: i < n / 2 ? 'mano_obra' : 'materiales', unds: l.cantidad, descripcion: l.concepto })),
});
const ruta = (que, n) => ({
  ruta: `/${que}-${n}`, fnVista: que === 'parte' ? 'renderParteDetailView' : 'renderAlbaranDetailView', modoEmision: 'fiscal', args: que === 'parte' ? '[22]' : '[19]',
  datos: `(function () { return function (r) { return /fotos|gastos|team|lineas-sugeridas/.test(r) ? [] : /merchant/.test(r) ? { id: 1, country: 'ES' } : ${JSON.stringify(que === 'parte' ? parte(n) : albaran(n))}; }; })()`,
});
const RUTAS = [ruta('albaran', 2), ruta('albaran', 4), ruta('albaran', 30), ruta('parte', 2), ruta('parte', 30)];
let banco = null;
before(async () => {
  if (!navegador.ok) return;
  const { srv, puerto } = await servirListas(path.join(RAIZ, 'public'), RUTAS);
  banco = { srv, puerto, ...(await abrirNavegador(puppeteer)) };
});
after(async () => { if (banco) { await banco.browser.close(); banco.srv.close(); } });

/** Abre la ficha, pulsa su botón de firmar y deja en la página `loQueSeVe()`: lo que está dentro del hueco que se desplaza. */
async function abrir(que, n, [width, height]) {
  const page = await banco.browser.newPage();
  const fuera = [];
  await page.setRequestInterception(true);
  page.on('request', (r) => { if (/^(http:\/\/127\.0\.0\.1:|data:|blob:)/.test(r.url())) return r.continue(); fuera.push(r.url()); return r.abort(); });
  await page.setViewport({ width, height, isMobile: width < 600, hasTouch: width < 600 });
  await page.goto(`http://127.0.0.1:${banco.puerto}/${que}-${n}`, { waitUntil: 'load' });
  await page.waitForFunction('window.__listo === true', { timeout: 20000 });
  assert.equal(await page.evaluate(() => fetch('https://fuera.invalid/').then(() => 'sale', () => 'cortada')), 'cortada');
  assert.deepEqual(fuera, ['https://fuera.invalid/'], '🔴 la red de fuera no está cortada, o algo más quería salir');
  await page.evaluate((mc) => Object.assign(window, mc), { appAlbaranRotulos: ALBARAN_ROTULOS, appAlbaranAyudas: ALBARAN_AYUDAS, appParteAyudas: PARTE_AYUDAS, appAlbaranFirmanteOpciones: firmanteCalidadOpciones() });
  await page.evaluate((s) => document.querySelector(s).click(), que === 'parte' ? '[data-parte-firmar]' : '[data-accion="btnFirmarAqui"]');
  await page.waitForSelector('.firma-pad canvas', { timeout: 5000 });
  return page;
}
const ver = (page) => page.evaluate(() => {
  const pad = document.querySelector('.firma-pad'), hueco = pad.querySelector('.firma-pad__cuerpo').getBoundingClientRect();
  const resumen = pad.querySelector('[data-firma-albaran]'), marco = resumen.getBoundingClientRect();
  const seVe = (el) => { const r = el.getBoundingClientRect(); return r.height > 0 && r.top >= Math.max(hueco.top, marco.top) - 1 && r.bottom <= Math.min(hueco.bottom, marco.bottom, innerHeight) + 1; };
  const r = pad.querySelector('#sp-nombre').getBoundingClientRect();
  const pintado = (el) => el.getBoundingClientRect().height > 0;
  return {
    quien: seVe(resumen.firstElementChild) ? resumen.firstElementChild.textContent : '',
    lineas: [...resumen.querySelectorAll('tr')].filter(seVe).length,
    pintadas: [...resumen.querySelectorAll('tr')].filter(pintado).length,
    datos: [...resumen.querySelectorAll('dt')].filter(pintado).length,
    sueltos: [...resumen.querySelectorAll('[data-firma-grupo]')].filter((g) => pintado(g) && !pintado(g.nextElementSibling)).length,
    boton: (pad.querySelector('[data-firma-ver-todo]') || {}).textContent || null,
    nombre: r.top >= hueco.top && r.bottom <= hueco.bottom + 1,
  };
});
const TAMANOS = [[390, 844], [390, 667], [1280, 800]];
const abrirTodo = (page) => page.evaluate(() => document.querySelector('[data-firma-ver-todo]').click());

test('SCRUM-1762bw · albarán de 2 líneas: al abrir se ven cliente, día, lugar, las dos líneas y el nombre', salto, async () => {
  for (const t of TAMANOS) {
    const page = await abrir('albaran', 2, t);
    const v = await ver(page);
    assert.match(v.quien, /^Marta Prieto \(QA\) · \d+\/12\/2026 · Calle de la Prueba 14, Getafe$/, `🔴 a ${t} no se lee para quién, qué día y dónde`);
    assert.deepEqual([v.lineas, v.boton, v.nombre], [2, null, true], `🔴 a ${t}: ${JSON.stringify(v)}`);
    await page.close();
  }
});

test('SCRUM-1762bw · albarán de 30 líneas: las primeras, cuántas faltan, y se abren todas', salto, async () => {
  for (const t of TAMANOS) {
    const page = await abrir('albaran', 30, t);
    const v = await ver(page);
    assert.ok(v.quien && v.lineas >= 3 && v.lineas < 30, `🔴 a ${t}: ${JSON.stringify(v)}`);
    assert.equal(v.boton, `Ver todo lo que se firma (${30 - v.lineas} más)`, `🔴 a ${t} la cuenta de lo que falta no cuadra`);
    if (t[1] > 700) assert.ok(v.nombre, `🔴 a ${t} el resumen se come la casilla del nombre`);
    await abrirTodo(page);
    const d = await ver(page);
    assert.deepEqual([d.pintadas, d.boton], [30, null], '🔴 «Ver todo» no las abre todas');
    await page.close();
  }
});

test('SCRUM-1762bw · por una sola fila no se pone botón', salto, async () => {
  // La altura en la que sobra UNA línea se busca: depende de la letra de cada equipo.
  let vistos = 0;
  for (let alto = 790; alto >= 640; alto -= 15) {
    const page = await abrir('albaran', 4, [390, alto]);
    const v = await ver(page);
    if (!v.nombre && !v.boton) vistos += 1;
    assert.doesNotMatch(v.boton || '', /\(1 más\)/, `🔴 a ${alto} de alto hay un botón por una sola línea`);
    await page.close();
  }
  assert.ok(vistos > 0, '🔴 CIEGO: en ninguna altura sobraba justo una línea');
});

test('SCRUM-1762bw · el parte: se ven sus líneas, sin rótulos de bloque sueltos, y al abrirlo está entero', salto, async () => {
  for (const t of TAMANOS) for (const n of [2, 30]) {
    const page = await abrir('parte', n, t);
    const v = await ver(page);
    assert.ok(v.quien && v.lineas >= 2, `🔴 parte de ${n} a ${t}: ${JSON.stringify(v)}`);
    if (t[1] > 700) assert.ok(v.nombre, `🔴 parte de ${n} a ${t}: el resumen se come la casilla del nombre`);
    assert.equal(v.sueltos, 0, `🔴 parte de ${n} a ${t}: un bloque deja su rótulo sin ninguna línea debajo`);
    assert.equal(v.boton, `Ver todo lo que se firma (${n - v.pintadas + 7 - v.datos} más)`);
    await abrirTodo(page);
    const d = await ver(page);
    assert.deepEqual([d.pintadas, d.datos, d.boton], [n, 7, null]);
    await page.close();
  }
});

test('SCRUM-1762bw · al empezar el trazo vuelve a estar delante', salto, async () => {
  const page = await abrir('albaran', 2, [390, 844]);
  await page.evaluate(() => { const c = document.querySelector('.firma-pad__cuerpo'); c.scrollTop = c.scrollHeight; });
  assert.equal((await ver(page)).quien, '', '🔴 CIEGO: bajando no se ha ido de la vista');
  const c = await (await page.$('.firma-pad canvas')).boundingBox();
  await page.mouse.move(c.x + 60, c.y + 60);
  await page.mouse.down();
  await page.mouse.move(c.x + 160, c.y + 90, { steps: 4 });
  const v = await ver(page);
  await page.mouse.up();
  assert.ok(v.quien && v.lineas === 2, `🔴 se firma sin tenerlo delante: ${JSON.stringify(v)}`);
  await page.close();
});

test('SCRUM-1762bw · las seis calidades, de dos en dos y a 44 px', salto, async () => {
  const page = await abrir('albaran', 2, [390, 844]);
  const cajas = await page.evaluate(() => [...document.querySelectorAll('.firma-pad__calidad')].map((l) => { const r = l.getBoundingClientRect(); return { y: Math.round(r.top), alto: r.height, sale: l.scrollWidth > l.clientWidth }; }));
  assert.equal(cajas.length, 6);
  assert.equal(new Set(cajas.map((c) => c.y)).size, 3, '🔴 no van en tres filas');
  assert.ok(cajas.every((c) => c.alto >= 43.5 && !c.sale), JSON.stringify(cajas));
  // «Otro» abre su casilla a lo ancho, y sigue siendo obligatoria.
  await page.evaluate(() => document.querySelector('.firma-pad input[value="otro"]').click());
  const otra = await page.evaluate(() => { const i = document.querySelector('.firma-pad [role="radiogroup"] > input'); return i.getBoundingClientRect().width / i.parentElement.getBoundingClientRect().width; });
  assert.ok(otra > 0.99, `🔴 la casilla de «Otro» ocupa ${otra} de la línea`);
  await page.close();
});
