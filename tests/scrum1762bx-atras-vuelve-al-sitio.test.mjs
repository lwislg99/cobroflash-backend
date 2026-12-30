// SCRUM-1762bx · «Atrás» deja la página donde estaba, también si la lista tarda; el campo al que lleva Inicio queda a la vista; y las horas, con coma.
// Aquí corre la pieza de verdad (vueltaAlSitio.js) con una página de mentira que recorta y avisa como el navegador. Las medidas con navegador
// están en docs/master/SCRUM-1762.md.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import { cargarDashboard, pintarVista, todos } from './_banco-vistas.mjs';
import { datosDelCenso } from '../scripts/_datos-del-censo.mjs';

const RAIZ = fileURLToPath(new URL('..', import.meta.url));
const leer = (f) => fs.readFileSync(RAIZ + f, 'utf8').replace(/\r\n/g, '\n');
const PIEZA = 'public/dashboard/js/vueltaAlSitio.js';

export const MUTACIONES_QUE_ME_TUMBAN = [
  { fichero: 'public/dashboard/js/vueltaAlSitio.js', de: '    sujeto.vigia.observe(document.body);\n', a: '', cae: 'SCRUM-1762bx ① · «Atrás» repone el sitio cuando llega la lista, y si ya no llega se queda lo más abajo posible' },
  { fichero: 'public/dashboard/js/vueltaAlSitio.js', de: 'sitios.set(e.from.key, window.scrollY)', a: 'sitios.set(e.from.key, 0)', cae: 'SCRUM-1762bx ① · «Atrás» repone el sitio cuando llega la lista, y si ya no llega se queda lo más abajo posible' },
  { fichero: 'public/dashboard/js/vueltaAlSitio.js', de: "window.scrollTo({ top: y, behavior: 'instant' })", a: 'window.scrollTo({ top: y })', cae: 'SCRUM-1762bx ① · «Atrás» repone el sitio cuando llega la lista, y si ya no llega se queda lo más abajo posible' },
  { fichero: 'public/dashboard/js/vueltaAlSitio.js', de: 'if (sujeto.alto === alto() && ', a: 'if (', cae: 'SCRUM-1762bx ② · que la página encoja y crezca de golpe no es que la mueva alguien' },
  { fichero: 'public/dashboard/js/vueltaAlSitio.js', de: ' && !recorte', a: '', cae: 'SCRUM-1762bx ② · que la página encoja y crezca de golpe no es que la mueva alguien' },
  { fichero: 'public/dashboard/js/vueltaAlSitio.js', de: 'const alto = () => document.body.offsetHeight;', a: 'const alto = () => document.documentElement.scrollHeight;', cae: 'SCRUM-1762bx ③ · en cuanto alguien toca o mueve la página, se deja de reponer' },
  { fichero: 'public/dashboard/js/vueltaAlSitio.js', de: 'window.scrollY < sujeto.puesto && ', a: '', cae: 'SCRUM-1762bx ③ · en cuanto alguien toca o mueve la página, se deja de reponer' },
  { fichero: 'public/dashboard/js/vueltaAlSitio.js', de: "    GESTOS.forEach((g) => window.addEventListener(g, soltar, { capture: true, passive: true }));\n", a: '', cae: 'SCRUM-1762bx ③ · en cuanto alguien toca o mueve la página, se deja de reponer' },
  { fichero: 'public/dashboard/js/vueltaAlSitio.js', de: "    document.addEventListener('scroll', alMoverse, { passive: true });\n", a: '', cae: 'SCRUM-1762bx ③ · en cuanto alguien toca o mueve la página, se deja de reponer' },
  { fichero: 'public/dashboard/js/vueltaAlSitio.js', de: '    sujeto.vigia.disconnect();\n', a: '', cae: 'SCRUM-1762bx ③ · en cuanto alguien toca o mueve la página, se deja de reponer' },
  { fichero: 'public/dashboard/js/vueltaAlSitio.js', de: '      else soltar();\n', a: '', cae: 'SCRUM-1762bx ④ · una pantalla nueva no hereda el sitio de otra, y los pasos dentro de la misma no se tocan' },
  { fichero: 'public/dashboard/js/vueltaAlSitio.js', de: "      if (antes === aqui) { if (e.navigationType !== 'replace') soltar(); return; }\n", a: '', cae: 'SCRUM-1762bx ④ · una pantalla nueva no hereda el sitio de otra, y los pasos dentro de la misma no se tocan' },
  { fichero: 'public/dashboard/js/vueltaAlSitio.js', de: "if (e.navigationType !== 'replace') soltar(); return;", a: 'return;', cae: 'SCRUM-1762bx ④ · una pantalla nueva no hereda el sitio de otra, y los pasos dentro de la misma no se tocan' },
  { fichero: 'public/dashboard/js/vueltaAlSitio.js', de: 'if (!sujeto && e.from', a: 'if (e.from', cae: 'SCRUM-1762bx ⑤ · con dos «Atrás» seguidos, «Adelante» o la misma pantalla dos veces, cada parada conserva su sitio' },
  { fichero: 'public/dashboard/js/vueltaAlSitio.js', de: 'sitios.get(historial.currentEntry.key)', a: '[...sitios.values()].pop()', cae: 'SCRUM-1762bx ⑤ · con dos «Atrás» seguidos, «Adelante» o la misma pantalla dos veces, cada parada conserva su sitio' },
  { fichero: 'public/dashboard/js/vueltaAlSitio.js', de: '    volverA(sitios.get(pantalla));\n', a: '', cae: 'SCRUM-1762bx ⑥ · en un navegador que no numera las paradas también vuelve, con lo que apunta app.js al salir' },
  { fichero: 'public/dashboard/js/vueltaAlSitio.js', de: '    sitios.delete(pantalla);\n', a: '', cae: 'SCRUM-1762bx ⑥ · en un navegador que no numera las paradas también vuelve, con lo que apunta app.js al salir' },
  { fichero: 'public/dashboard/js/app.js', de: 'if (apilable) window.apuntarSitio?.();', a: '', cae: 'SCRUM-1762bx ⑥ · en un navegador que no numera las paradas también vuelve, con lo que apunta app.js al salir' },
  { fichero: 'public/dashboard/index.html', de: '  <script src="./js/vueltaAlSitio.js"></script>', a: '  ', cae: 'SCRUM-1762bx ⑥ · en un navegador que no numera las paradas también vuelve, con lo que apunta app.js al salir' },
  { fichero: 'public/dashboard/js/vueltaAlSitio.js', de: "sujetar(() => nodo.scrollIntoView({ block: 'center', behavior: 'instant' }))", a: "nodo.scrollIntoView({ block: 'center', behavior: 'instant' })", cae: 'SCRUM-1762bx ⑦ · «Ir» deja el campo a la vista, sin foco, aunque después llegue una tarjeta encima' },
  { fichero: 'public/dashboard/js/homeView.js', de: '  window.tenerALaVista?.(', a: '  void (', cae: 'SCRUM-1762bx ⑦ · «Ir» deja el campo a la vista, sin foco, aunque después llegue una tarjeta encima' },
  { fichero: 'public/dashboard/js/reportsView.js', de: "fmtNumeroEs(c.avgResponseHours) + ' h'", a: "c.avgResponseHours + ' h'", cae: 'SCRUM-1762bx ⑧ · las horas de respuesta van con coma en Informes y en Inicio' },
  { fichero: 'public/dashboard/js/homeView.js', de: '`${fmtNumeroEs(data.avgResponseHours)} h`', a: '`${data.avgResponseHours} h`', cae: 'SCRUM-1762bx ⑧ · las horas de respuesta van con coma en Informes y en Inicio' },
];

const VENTANA = 800;

/** Una página con historial. `mide` es su alto; `cuadro()` hace lo que el navegador antes de pintar: avisar de lo movido y del nuevo alto. */
function pagina({ moderno = true } = {}) {
  assert.ok(fs.existsSync(RAIZ + PIEZA), '🔴 no existe la pieza que devuelve la página a su sitio');
  const oyen = [];
  const vigias = new Set();
  const pila = [{ hash: '#jobs', key: 'k0' }];
  let i = 0;
  let claves = 0;
  let y = 0;
  let mide = 5000;
  let avisado = null;
  let movida = false;
  let sobra = 0; // lo que la animación de entrada asoma por debajo: alarga la página sin cambiar el alto del cuerpo
  const poner = (n) => { const antes = y; y = Math.max(0, Math.min(n, mide + sobra - VENTANA)); if (y !== antes) movida = true; };
  const oir = (de) => (tipo, fn) => oyen.push({ de, tipo, fn });
  const callar = (de) => (tipo, fn) => { const k = oyen.findIndex((o) => o.de === de && o.tipo === tipo && o.fn === fn); if (k >= 0) oyen.splice(k, 1); };
  const suena = (tipo, e = {}) => { for (const o of oyen.filter((x) => x.tipo === tipo)) o.fn({ type: tipo, ...e }); };
  const p = {
    y: () => y,
    oyentes: () => oyen.map((o) => o.tipo).sort(),
    suena,
    medir(n) { mide = n; poner(y); return p; },
    mueve(n) { poner(n); return p; },
    asoma(n) { sobra = n; poner(y); return p; },
    cuadro() {
      if (movida) { movida = false; suena('scroll'); }
      if (avisado !== mide || [...vigias].some((v) => v.nuevo)) { avisado = mide; for (const v of [...vigias]) { v.nuevo = false; v.fn(); } }
      return p;
    },
    /** Una pantalla nueva, como el panel: apunta, apila, sube arriba y pinta. */
    va(hash, alto) {
      ctx.window.apuntarSitio?.();
      const de = pila[i];
      pila.splice(i + 1, pila.length, { hash, key: 'k' + (claves += 1) });
      i += 1;
      ctx.location.hash = hash;
      suena('currententrychange', { from: de, navigationType: 'push' });
      poner(0);
      return p.medir(alto).cuadro();
    },
    /** «Atrás»: el navegador recoloca con lo que mide la pantalla que dejas, y solo entonces se pinta la otra, vacía. */
    atras(n = -1) {
      const de = pila[i];
      i += n;
      ctx.location.hash = pila[i].hash;
      suena('currententrychange', { from: de, navigationType: 'traverse' });
      poner(0);
      suena('hashchange');
      return p.medir(VENTANA + 4);
    },
    paso() { const de = pila[i]; pila.push({ hash: de.hash, key: 'k' + (claves += 1) }); i += 1; suena('currententrychange', { from: de, navigationType: 'push' }); return p; },
    ctx: null,
  };
  const ctx = {
    location: { hash: '#jobs' },
    document: { body: { get offsetHeight() { return mide; } }, documentElement: { get scrollHeight() { return mide + sobra; } }, addEventListener: oir('documento'), removeEventListener: callar('documento') },
    addEventListener: oir('ventana'), removeEventListener: callar('ventana'),
    get scrollY() { return y; },
    innerHeight: VENTANA,
    scrollTo(o) { assert.equal(o.behavior, 'instant', '🔴 se mueve con animación: la hoja lleva `scroll-behavior: smooth`'); poner(o.top); },
    ResizeObserver: class { constructor(fn) { this.fn = fn; } observe() { this.nuevo = true; vigias.add(this); } disconnect() { vigias.delete(this); } },
  };
  if (moderno) ctx.navigation = { get currentEntry() { return { key: pila[i].key }; }, addEventListener: oir('historial') };
  ctx.window = ctx;
  p.ctx = ctx;
  vm.runInNewContext(leer(PIEZA), ctx);
  assert.ok(!p.oyentes().includes('popstate'), '🔴 la pieza se queda oyendo `popstate` (SCRUM-1945)');
  return p;
}
const enFicha = (p, y) => p.mueve(y).cuadro().va('#jobs-detail/7', 900);

test('SCRUM-1762bx ① · «Atrás» repone el sitio cuando llega la lista, y si ya no llega se queda lo más abajo posible', () => {
  const p = enFicha(pagina(), 600);
  assert.equal(p.y(), 0, '🔴 CIEGO: la ficha no empieza arriba');
  p.atras().cuadro().cuadro();
  assert.equal(p.y(), 4, '🔴 CIEGO: la lista no estaba vacía');
  p.medir(5000).cuadro();
  assert.equal(p.y(), 600, '🔴 la lista ha llegado y la página no está donde se dejó');
  const corta = enFicha(pagina(), 3000).atras().cuadro().medir(1500).cuadro();
  assert.equal(corta.y(), 700, '🔴 la lista ha encogido y no se queda en su final');
});

test('SCRUM-1762bx ② · que la página encoja y crezca de golpe no es que la mueva alguien', () => {
  const p = enFicha(pagina(), 600).atras().cuadro().medir(5000).cuadro().cuadro();
  assert.equal(p.y(), 600);
  p.medir(VENTANA).medir(6000).cuadro(); // se vacía y se vuelve a pintar antes de que el navegador avise
  assert.equal(p.y(), 600, '🔴 un repintado se ha tomado por una mano y ha soltado la página arriba');
  const q = enFicha(pagina(), 600).asoma(8).atras().cuadro().asoma(0).cuadro().medir(5000).cuadro();
  assert.equal(q.y(), 600, '🔴 al acabar la animación de entrada, el recorte se ha tomado por una mano');
});

test('SCRUM-1762bx ③ · en cuanto alguien toca o mueve la página, se deja de reponer', () => {
  for (const gesto of ['wheel', 'touchstart', 'pointerdown', 'keydown', 'click']) {
    const p = enFicha(pagina(), 600).atras().cuadro();
    p.suena(gesto);
    p.medir(5000).cuadro();
    assert.equal(p.y(), 4, `🔴 tras «${gesto}» la página se la lleva igual`);
    assert.deepEqual(p.oyentes(), ['currententrychange'], '🔴 al soltar quedan oyentes puestos');
  }
  const otra = enFicha(pagina(), 600).atras().cuadro().medir(5000).cuadro().cuadro();
  otra.mueve(200).cuadro().medir(5300).cuadro();
  assert.equal(otra.y(), 200, '🔴 otra pieza había movido la página y se la devuelve a su sitio');
  const tras = enFicha(pagina(), 600).atras().asoma(3).medir(5000).cuadro().asoma(0).cuadro();
  tras.mueve(200).cuadro().medir(5300).cuadro();
  assert.equal(tras.y(), 200, '🔴 acabada la animación de entrada, ya no se da cuenta de que la mueven');
  const alFinal = enFicha(pagina(), 600).atras().cuadro().medir(5000).cuadro().cuadro().mueve(4200).cuadro().medir(5300).cuadro();
  assert.equal(alFinal.y(), 4200, '🔴 llevarla al final no es un recorte');
});

test('SCRUM-1762bx ④ · una pantalla nueva no hereda el sitio de otra, y los pasos dentro de la misma no se tocan', () => {
  const p = enFicha(pagina(), 600).atras().cuadro().va('#customers', 900).medir(7000).cuadro();
  assert.equal(p.y(), 0, '🔴 la pantalla nueva no empieza arriba');
  const q = pagina().mueve(600).cuadro().paso().mueve(100).cuadro().atras().medir(5000).cuadro();
  assert.equal(q.y(), 0, '🔴 un paso dentro de la misma pantalla lo recoloca esta pieza');
  const r = enFicha(pagina(), 600).atras().cuadro().medir(5000).cuadro().paso().medir(100).medir(5200).cuadro();
  assert.equal(r.y(), 0, '🔴 al dar un paso dentro de la pantalla se sigue reponiendo el sitio de antes');
});

test('SCRUM-1762bx ⑤ · con dos «Atrás» seguidos, «Adelante» o la misma pantalla dos veces, cada parada conserva su sitio', () => {
  const p = enFicha(pagina(), 600).va('#jobs', 5000).mueve(1500).cuadro().va('#jobs-detail/9', 900);
  assert.equal(p.atras().cuadro().medir(5000).cuadro().y(), 1500);
  p.atras().cuadro().atras().cuadro().medir(5000).cuadro();
  assert.equal(p.y(), 600, '🔴 la primera vuelta a Trabajos ha cogido el sitio de la segunda');
  p.atras(1).cuadro().atras(1).cuadro().medir(5000).cuadro();
  assert.equal(p.y(), 1500, '🔴 «Adelante» no vuelve a su sitio');
  p.atras(1).cuadro().atras(-1).cuadro().atras(1).cuadro().atras(-1).cuadro().medir(5000).cuadro();
  assert.equal(p.y(), 1500, '🔴 ir y volver sin esperar a la lista pierde el sitio bueno');
});

test('SCRUM-1762bx ⑥ · en un navegador que no numera las paradas también vuelve, con lo que apunta app.js al salir', () => {
  const p = enFicha(pagina({ moderno: false }), 600).atras().cuadro().medir(5000).cuadro();
  assert.equal(p.y(), 600);
  assert.equal(p.atras(1).atras(-1).medir(5000).cuadro().y(), 0, '🔴 un sitio ya usado se repone otra vez, aunque sea viejo');
  // Quien lo apunta es el router, y antes de apilar: después, la dirección ya es la de la pantalla nueva.
  const app = leer('public/dashboard/js/app.js');
  const desde = app.indexOf('  const HASH_VIEWS = [');
  const fin = '    _origRender(v.view);\n  });';
  const hasta = app.indexOf(fin, desde);
  assert.ok(desde > 0 && hasta > desde, '🔴 CIEGO: no encuentro el router de app.js');
  const pasos = [];
  const window = { location: { hash: '#jobs' }, appState: {}, addEventListener() {}, scrollTo() {}, apuntarSitio: () => pasos.push('apunta ' + window.location.hash) };
  const mueve = (como) => (_a, _b, h) => { window.location.hash = h; pasos.push(como + ' ' + h); };
  // eslint-disable-next-line no-new-func
  new Function('window', 'history', 'renderView', 'apiRequest', app.slice(desde, hasta + fin.length))(window, { pushState: mueve('apila'), replaceState: mueve('cambia') }, () => {}, async () => ({}));
  window.renderAppView('customers');
  window.renderAppView('customers');
  assert.deepEqual(pasos, ['apunta #jobs', 'apila #customers', 'cambia #customers']);
  // Y la página lo carga detrás de quien decide si ese «Atrás» era para cerrar una ventana, y antes que el router.
  const guiones = [...leer('public/dashboard/index.html').matchAll(/<script src="\.\/js\/([^"]+)"/g)].map((m) => m[1]);
  const orden = ['ventanaYAtras.js', 'vueltaAlSitio.js', 'app.js'].map((f) => guiones.indexOf(f));
  assert.ok(orden[0] >= 0 && orden[0] < orden[1] && orden[1] < orden[2], `🔴 el panel no carga la pieza en su orden: ${orden}`);
});

test('SCRUM-1762bx ⑦ · «Ir» deja el campo a la vista, sin foco, aunque después llegue una tarjeta encima', () => {
  const p = pagina();
  let encima = 300; // lo que hay por encima del campo
  const campo = { scrollIntoView(o) { assert.equal(o.behavior, 'instant'); p.mueve(encima - VENTANA / 2); }, focus() { assert.fail('🔴 enfocar el campo abre el teclado'); } };
  p.ctx.tenerALaVista(campo);
  p.cuadro();
  encima = 1100;
  p.medir(5800).cuadro();
  assert.equal(p.y(), 700, '🔴 la tarjeta que llega después empuja el campo fuera de la vista');
  p.ctx.tenerALaVista(null); // un campo que no está no rompe nada
  // Y quien lo pide es «Ir →», con el campo de ese paso en la Configuración de verdad.
  const banco = cargarDashboard(RAIZ, { rol: 'admin', datos: datosDelCenso().datos });
  const doc = banco.ctx.document;
  const pantalla = doc.createElement('div');
  doc.body.appendChild(pantalla);
  const vistos = [];
  banco.ctx.tenerALaVista = (n) => vistos.push([n && n.name, doc.activeElement === n]);
  banco.ctx.renderSettingsView(pantalla);
  for (const c of ['iban', 'googleReviewUrl']) banco.ctx.abrirPestanaDelCampo(c);
  assert.deepEqual(vistos, [['iban', false], ['googleReviewUrl', false]]);
});

test('SCRUM-1762bx ⑧ · las horas de respuesta van con coma en Informes y en Inicio', async () => {
  const conHoras = (v) => (v && typeof v === 'object' ? (Array.isArray(v) ? v.map(conHoras) : Object.fromEntries(Object.entries(v).map(([k, x]) => [k, k === 'avgResponseHours' ? 6.9 : conHoras(x)]))) : v);
  for (const vista of ['renderReportsView', 'renderHomeView']) {
    const dc = datosDelCenso();
    const banco = cargarDashboard(RAIZ, { rol: 'admin', datos: (u, o) => (/\/admin\/metrics\/(home|funnel)/.test(String(u)) ? { ...conHoras(dc.datos(u, o)), avgResponseHours: 6.9 } : dc.datos(u, o)) });
    const r = await pintarVista(banco, vista);
    assert.equal(r.error, null, `🔴 ${vista} revienta: ${r.error && r.error.message}`);
    const dice = todos(banco.ctx.document.body).concat(todos(r.contenedor)).map((n) => `${n._texto || ''} ${typeof n.innerHTML === 'string' ? n.innerHTML : ''}`).join('\n');
    assert.ok(dice.includes('6,9 h'), `🔴 ${vista} no dice «6,9 h»`);
    assert.ok(!dice.includes('6.9 h'), `🔴 ${vista} dice «6.9 h»`);
  }
});
