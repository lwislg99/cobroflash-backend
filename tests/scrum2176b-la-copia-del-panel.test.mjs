// SCRUM-2176b · La copia guardada del panel (`public/sw.js`): cuál se sirve y cuándo.
//
// Lo que falló (medido por S3, SCRUM-2176 c.24510): sin red salía la copia del día en que se instaló la app y
// no la última, y un 502 en un solo fichero durante un despliegue dejaba la pantalla rota hasta recargar.
//
// Se EJECUTA el `sw.js` de verdad con un `Cache` y una red de mentira. El doble guarda por URL ENTERA, query
// incluida, como la Cache API: si ignorase la query por su cuenta, esto saldría verde con el fallo dentro.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const RAIZ = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const ORIGEN = 'https://yaqu.app';

/** Cada mutación nombra el caso que tumba. */
export const MUTACIONES_QUE_ME_TUMBAN = [
  {
    fichero: 'public/sw.js',
    de: 'cache.put(claveDeLaCopia(url), copia)',
    a: 'cache.put(event.request.url, copia)',
    cae: 'SCRUM-2176b · ① sin red sale la última versión vista, no la del día en que se instaló',
  },
  {
    fichero: 'public/sw.js',
    de: 'const SERVIDOR_CAIDO = [502, 503, 504];',
    a: 'const SERVIDOR_CAIDO = [];',
    cae: 'SCRUM-2176b · ② con 502, 503 o 504 sale la copia; si no hay copia, la respuesta tal cual',
  },
  {
    fichero: 'public/sw.js',
    de: 'const SERVIDOR_CAIDO = [502, 503, 504];',
    a: 'const SERVIDOR_CAIDO = [401, 403, 404, 500, 502, 503, 504];',
    cae: 'SCRUM-2176b · ③ un 4xx, una sesión caducada y un 500 llegan como son, y no se guardan',
  },
  {
    fichero: 'public/sw.js',
    de: "if (url.pathname.startsWith('/admin/') || event.request.method !== 'GET' || !esDelPanel(url)) {",
    a: "if (event.request.method !== 'GET') {",
    cae: 'SCRUM-2176b · ④ una ruta de datos ni se guarda ni sale nunca de la copia',
  },
  {
    fichero: 'public/sw.js',
    de: "const CACHE_NAME = 'yaqu-v5';",
    a: "const CACHE_NAME = 'yaqu-v4';",
    cae: 'SCRUM-2176b · ⑥ quien ya tiene la app instalada se actualiza solo y suelta las copias viejas',
  },
];

function respuesta(status, cuerpo) {
  return { status, ok: status >= 200 && status < 300, cuerpo, clone() { return respuesta(status, cuerpo); } };
}

function almacenDeCaches() {
  const todas = new Map();
  const abs = (r) => new URL(typeof r === 'string' ? r : r.url, ORIGEN).href;
  const pelada = (u) => { const x = new URL(u); return x.origin + x.pathname; };
  const buscar = (m, req, { ignoreSearch = false } = {}) => {
    const u = abs(req);
    for (const [k, v] of m) if (k === u || (ignoreSearch && pelada(k) === pelada(u))) return v.clone();
    return undefined;
  };
  return {
    _todas: todas,
    async open(nombre) {
      if (!todas.has(nombre)) todas.set(nombre, new Map());
      const m = todas.get(nombre);
      return {
        match: async (req, o) => buscar(m, req, o),
        put: async (req, resp) => { m.set(abs(req), resp); },
        addAll: async (rutas) => { for (const r of rutas) m.set(abs(r), await this._red(abs(r))); },
      };
    },
    async match(req, o) {
      for (const m of todas.values()) { const r = buscar(m, req, o); if (r) return r; }
      return undefined;
    },
    keys: async () => [...todas.keys()],
    delete: async (n) => todas.delete(n),
  };
}

/** Una app con su `sw.js` puesto. `red.contesta(url)` es lo que diga el servidor en ese momento. */
async function montar() {
  const caches = almacenDeCaches();
  const red = { contesta: () => respuesta(200, 'instalada') };
  const fetchFalso = async (r) => red.contesta(new URL(typeof r === 'string' ? r : r.url));
  caches._red = fetchFalso;
  const oyentes = {};
  const llamado = { skipWaiting: 0, claim: 0 };
  const ctx = {
    self: {
      addEventListener: (t, fn) => { oyentes[t] = fn; },
      location: { origin: ORIGEN },
      skipWaiting: () => { llamado.skipWaiting += 1; },
      clients: { claim: () => { llamado.claim += 1; } },
    },
    caches, fetch: fetchFalso, URL, console, Response: { error: () => ({ error: true }) },
  };
  vm.createContext(ctx);
  vm.runInContext(fs.readFileSync(path.join(RAIZ, 'public', 'sw.js'), 'utf8'), ctx, { filename: 'sw.js' });
  const ciclo = async (tipo) => { const p = []; oyentes[tipo]({ waitUntil: (x) => p.push(x) }); await Promise.all(p); };
  const pedir = async (ruta, method = 'GET') => {
    const espera = [];
    let r;
    oyentes.fetch({
      request: { url: new URL(ruta, ORIGEN).href, method },
      respondWith: (p) => { r = p; },
      waitUntil: (p) => espera.push(p),
    });
    assert.ok(r, '🔴 CIEGO: el service worker no contestó');
    const out = await r;
    await Promise.all(espera);
    await new Promise((s) => setImmediate(s));
    return out;
  };
  return { caches, red, llamado, ciclo, pedir };
}

const HOME = '/dashboard/js/homeView.js';
const caida = () => { throw new TypeError('Failed to fetch'); };

/** Instalada con la 1 y vistas después la 2 y la 3, que es el caso que midió S3. */
async function conTresVersiones() {
  const app = await montar();
  app.red.contesta = () => respuesta(200, 'v1');
  await app.ciclo('install');
  await app.ciclo('activate');
  for (const v of [2, 3]) {
    app.red.contesta = () => respuesta(200, `v${v}`);
    assert.equal((await app.pedir(`${HOME}?v=${v}`)).cuerpo, `v${v}`, '🔴 con red no llega lo que manda el servidor');
  }
  return app;
}

test('SCRUM-2176b · ① sin red sale la última versión vista, no la del día en que se instaló', async () => {
  const app = await conTresVersiones();
  app.red.contesta = caida;
  for (const pedida of ['?v=3', '?v=4', '?v=2', '']) {
    assert.equal((await app.pedir(HOME + pedida)).cuerpo, 'v3', `🔴 pedida «${pedida}», sale una copia que no es la última`);
  }
  // CONTROL: lo que no se ha visto nunca no se inventa.
  assert.equal((await app.pedir('/dashboard/js/noExiste.js?v=1')).error, true);
});

test('SCRUM-2176b · ② con 502, 503 o 504 sale la copia; si no hay copia, la respuesta tal cual', async () => {
  const app = await conTresVersiones();
  for (const status of [502, 503, 504]) {
    app.red.contesta = () => respuesta(status, 'servidor caído');
    const r = await app.pedir(`${HOME}?v=4`);
    assert.deepEqual([r.status, r.cuerpo], [200, 'v3'], `🔴 con ${status} no sale la copia`);
    assert.equal((await app.pedir('/dashboard/')).status, 200, `🔴 con ${status} la página no sale de la copia`);
    const sin = await app.pedir('/dashboard/js/noExiste.js?v=1');
    assert.deepEqual([sin.status, sin.cuerpo], [status, 'servidor caído'], '🔴 sin copia, el error se ha cambiado por otra cosa');
  }
});

test('SCRUM-2176b · ③ un 4xx, una sesión caducada y un 500 llegan como son, y no se guardan', async () => {
  const app = await conTresVersiones();
  for (const status of [400, 401, 403, 404, 429, 500]) {
    app.red.contesta = () => respuesta(status, `error ${status}`);
    assert.equal((await app.pedir(`${HOME}?v=4`)).status, status, `🔴 un ${status} se ha tapado con la copia`);
  }
  app.red.contesta = caida;
  assert.equal((await app.pedir(HOME)).cuerpo, 'v3', '🔴 se ha guardado un error como copia');
});

test('SCRUM-2176b · ④ una ruta de datos ni se guarda ni sale nunca de la copia', async () => {
  const app = await montar();
  await app.ciclo('install');
  const cache = await app.caches.open((await app.caches.keys())[0]);
  const rutas = ['/admin/me', '/admin/customers?q=a', '/auth/session', '/quote/abc', '/pay/abc', '/cliente/abc', '/albaran/abc',
    '/recibo/abc', '/espera/abc', '/p/taller', '/public/founding-status', '/version', '/health', '/webhooks/x', '/invoice/1'];
  for (const ruta of rutas) {
    app.red.contesta = () => respuesta(200, 'datos');
    await app.pedir(ruta);
    assert.equal(await cache.match(ruta, { ignoreSearch: true }), undefined, `🔴 ${ruta} se ha guardado`);
    // Aunque la hubiera dejado ahí una versión anterior, no sale.
    await cache.put(ruta, respuesta(200, 'datos viejos'));
    app.red.contesta = () => respuesta(502, 'caído');
    assert.equal((await app.pedir(ruta)).status, 502, `🔴 ${ruta} sale de la copia con el servidor caído`);
    app.red.contesta = caida;
    await assert.rejects(app.pedir(ruta), `🔴 ${ruta} sale de la copia sin red`);
  }
  // Y lo que no es GET tampoco, aunque sea del panel.
  app.red.contesta = () => respuesta(502, 'caído');
  assert.equal((await app.pedir(HOME, 'POST')).status, 502);
});

test('SCRUM-2176b · ⑤ una versión nueva se ve en la carga siguiente y pasa a ser la copia', async () => {
  const app = await conTresVersiones();
  app.red.contesta = () => respuesta(502, 'desplegando');
  assert.equal((await app.pedir(`${HOME}?v=4`)).cuerpo, 'v3');
  app.red.contesta = () => respuesta(200, 'v4');
  assert.equal((await app.pedir(`${HOME}?v=4`)).cuerpo, 'v4', '🔴 la copia vieja se ha quedado pegada');
  app.red.contesta = caida;
  assert.equal((await app.pedir(`${HOME}?v=4`)).cuerpo, 'v4');
  // Una sola copia por fichero: no se acumula una por despliegue.
  const m = [...app.caches._todas.values()][0];
  assert.equal([...m.keys()].filter((k) => k.includes('homeView.js')).length, 1, '🔴 se guarda una copia por versión');
});

test('SCRUM-2176b · ⑥ quien ya tiene la app instalada se actualiza solo y suelta las copias viejas', async () => {
  const app = await montar();
  const vieja = await app.caches.open('yaqu-v4');
  await vieja.put(HOME, respuesta(200, 'v1'));
  await vieja.put('/cliente/abc', respuesta(200, 'datos viejos'));
  app.red.contesta = () => respuesta(200, 'hoy');
  await app.ciclo('install');
  assert.equal(app.llamado.skipWaiting, 1, '🔴 la versión nueva se queda esperando a que se cierre la app');
  await app.ciclo('activate');
  assert.equal(app.llamado.claim, 1, '🔴 la versión nueva no toma la pantalla abierta');
  assert.deepEqual((await app.caches.keys()).includes('yaqu-v4'), false, '🔴 las copias viejas se quedan');
  app.red.contesta = caida;
  assert.equal((await app.pedir(`${HOME}?v=9`)).cuerpo, 'hoy', '🔴 tras actualizarse, sin red sale lo viejo');
});
