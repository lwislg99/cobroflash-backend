// SCRUM-1762by · La ficha a la que se vuelve se comprueba en el servidor antes de pintarla. Si la respuesta llega cuando ya se está en otra pantalla,
// ni se pinta encima ni avisa. Aquí corre el router de verdad (app.js) con un servidor que contesta cuando se le dice.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';

const RAIZ = fileURLToPath(new URL('..', import.meta.url));

export const MUTACIONES_QUE_ME_TUMBAN = [
  { fichero: 'public/dashboard/js/app.js', de: '    if (pedida !== abrirFichaDesdeHash.pedidas) return;\n    _origRender(', a: '    _origRender(', cae: 'SCRUM-1762by ① · con varios «Atrás» seguidos se queda la última pantalla, aunque la ficha de en medio llegue después' },
  { fichero: 'public/dashboard/js/app.js', de: '    abrirFichaDesdeHash.pedidas += 1;\n    const v = viewFromHash();', a: '    const v = viewFromHash();', cae: 'SCRUM-1762by ① · con varios «Atrás» seguidos se queda la última pantalla, aunque la ficha de en medio llegue después' },
  { fichero: 'public/dashboard/js/app.js', de: '      if (pedida !== abrirFichaDesdeHash.pedidas) return;\n', a: '', cae: 'SCRUM-1762by ② · si lo que llega tarde es un error, tampoco avisa, ni te lleva a la lista, ni cambia la dirección' },
  { fichero: 'public/dashboard/js/app.js', de: 'const pedida = abrirFichaDesdeHash.pedidas = (abrirFichaDesdeHash.pedidas || 0) + 1;', a: 'const pedida = abrirFichaDesdeHash.pedidas;', cae: 'SCRUM-1762by ③ · la ficha del enlace compartido no se pinta encima de la que se ha abierto entretanto' },
  { fichero: 'public/dashboard/js/app.js', de: '    abrirFichaDesdeHash.pedidas += 1; // SCRUM-1762by', a: '    // SCRUM-1762by', cae: 'SCRUM-1762by ③ · la ficha del enlace compartido no se pinta encima de la que se ha abierto entretanto' },
  { fichero: 'public/dashboard/js/app.js', de: '    if (pedida !== abrirFichaDesdeHash.pedidas) return;\n    _origRender(', a: '    if (viewFromHash()?.view !== view) return;\n    _origRender(', cae: 'SCRUM-1762by ④ · dos fichas del mismo tipo: se queda la segunda, llegue cuando llegue la primera' },
  { fichero: 'public/dashboard/js/app.js', de: '    if (pedida !== abrirFichaDesdeHash.pedidas) return;\n    _origRender(', a: '    if (viewFromHash()?.id !== id) return;\n    _origRender(', cae: 'SCRUM-1762by ⑤ · la misma ficha pedida dos veces se pinta, y una sola vez' },
];

/** El router de `app.js`. `llega(n)` contesta la petición n, y con `fallo`, que no. */
function router(hash) {
  const src = fs.readFileSync(RAIZ + 'public/dashboard/js/app.js', 'utf8').replace(/\r\n/g, '\n');
  const desde = src.indexOf('  const HASH_VIEWS = [');
  const fin = '    _origRender(v.view);\n  });';
  const hasta = src.indexOf(fin, desde);
  assert.ok(desde > 0 && hasta > desde, '🔴 CIEGO: no encuentro el router de app.js, de HASH_VIEWS al oyente del hash');
  const pintado = [];
  const avisos = [];
  const peticiones = [];
  let alCambiar = null;
  const window = { location: { hash }, appState: {}, scrollTo() {}, addEventListener: (t, f) => { assert.equal(t, 'hashchange'); alCambiar = f; } };
  const mueve = (_a, _b, h) => { window.location.hash = h; };
  // eslint-disable-next-line no-new-func
  const abrir = new Function('window', 'history', 'renderView', 'apiRequest', 'showToast', `${src.slice(desde, hasta + fin.length)}\nreturn abrirFichaDesdeHash;`)(
    window, { pushState: mueve, replaceState: mueve }, (v, o) => pintado.push(o ? `${v} ${Object.values(o)}` : v),
    (ruta) => new Promise((si, no) => peticiones.push({ ruta, si, no })), (t) => avisos.push(t));
  return {
    pintado, avisos, abrir, peticiones,
    ir: (v, o) => window.renderAppView(v, o),
    va: (h) => { window.location.hash = h; alCambiar(); },
    donde: () => window.location.hash,
    async llega(n, fallo) { assert.ok(peticiones[n], '🔴 CIEGO: esa ficha no se ha pedido'); if (fallo) peticiones[n].no(fallo); else peticiones[n].si({}); await new Promise((r) => setImmediate(r)); },
  };
}
const noExiste = () => Object.assign(new Error('no'), { status: 404 });
const sinRed = () => Object.assign(new Error('red'), { sinRed: true });

test('SCRUM-1762by ① · con varios «Atrás» seguidos se queda la última pantalla, aunque la ficha de en medio llegue después', async () => {
  const r = router('#customer-360/3');
  r.va('#customers'); r.va('#jobs-detail/7'); r.va('#jobs');
  await r.llega(0);
  assert.deepEqual(r.pintado, ['customers', 'jobs'], '🔴 la dirección dice Trabajos y se ha pintado la ficha encima');
  const control = router('#jobs');
  control.va('#jobs-detail/7');
  await control.llega(0);
  assert.deepEqual(control.pintado, ['jobs-detail 7'], '🔴 quien sigue ahí ya no ve su ficha');
});

test('SCRUM-1762by ② · si lo que llega tarde es un error, tampoco avisa, ni te lleva a la lista, ni cambia la dirección', async () => {
  for (const fallo of [noExiste(), sinRed()]) {
    const r = router('#home');
    r.va('#quotes-detail/7'); r.va('#invoices');
    await r.llega(0, fallo);
    assert.deepEqual([r.pintado, r.avisos, r.donde()], [['invoices'], [], '#invoices'], '🔴 un error de la ficha que ya se ha dejado mueve a la persona');
  }
  const sigue = router('#home');
  sigue.va('#quotes-detail/7');
  await sigue.llega(0, noExiste());
  assert.deepEqual([sigue.pintado, sigue.avisos, sigue.donde()], [['quotes-list'], ['Ese presupuesto ya no existe.'], '#quotes-list'], '🔴 a quien sigue ahí ya no se le dice');
});

test('SCRUM-1762by ③ · la ficha del enlace compartido no se pinta encima de la que se ha abierto entretanto', async () => {
  // Por el menú o desde una lista se cambia de pantalla sin que el navegador avise de nada.
  const r = router('#jobs-detail/7');
  const pedida = r.abrir('jobs-detail', '7');
  r.ir('customers');
  await r.llega(0);
  await pedida;
  assert.deepEqual(r.pintado, ['customers']);
  // Dos enlaces abiertos por el mismo camino, sin moverse por el historial: manda el último.
  const dos = router('#jobs-detail/7');
  dos.abrir('jobs-detail', '7'); dos.abrir('jobs-detail', '8');
  await dos.llega(1);
  await dos.llega(0);
  assert.deepEqual(dos.pintado, ['jobs-detail 8']);
});

test('SCRUM-1762by ④ · dos fichas del mismo tipo: se queda la segunda, llegue cuando llegue la primera', async () => {
  for (const orden of [[1, 0], [0, 1]]) {
    const r = router('#jobs');
    r.va('#jobs-detail/7'); r.va('#jobs-detail/8');
    assert.deepEqual(r.peticiones.map((p) => p.ruta), ['/admin/jobs/7', '/admin/jobs/8']);
    for (const n of orden) await r.llega(n);
    assert.deepEqual(r.pintado, ['jobs-detail 8'], `🔴 llegando en el orden ${orden} no se queda la segunda`);
  }
});

test('SCRUM-1762by ⑤ · la misma ficha pedida dos veces se pinta, y una sola vez', async () => {
  // «Atrás» y «Adelante», o salir y volver: hay dos respuestas de camino para la misma dirección.
  for (const orden of [[0, 1], [1, 0]]) {
    const r = router('#jobs');
    r.va('#jobs-detail/7'); r.va('#jobs'); r.va('#jobs-detail/7');
    for (const n of orden) await r.llega(n);
    assert.deepEqual(r.pintado, ['jobs', 'jobs-detail 7'], '🔴 la ficha no se pinta, o se pinta dos veces y la segunda se lleva lo que se estuviera escribiendo');
  }
  // Y «Atrás» y «Adelante» con la ficha como parada de vuelta: queda la pantalla de «Adelante».
  const v = router('#customers');
  v.va('#jobs-detail/7'); v.va('#customers');
  await v.llega(0);
  assert.deepEqual(v.pintado, ['customers']);
});
