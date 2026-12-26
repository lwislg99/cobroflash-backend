// SCRUM-2176b · el sw.js en Chromium de verdad: app instalada con el de main, llega el nuevo, corte 502 y sin red.
// Uso: node banco-sw.mjs <raiz con node_modules/playwright> <sw de antes> <sw nuevo>
import http from 'node:http'; import fs from 'node:fs'; import { createRequire } from 'node:module';
const [raiz, viejo, nuevo] = process.argv.slice(2); const req = createRequire(raiz + '/package.json');
let pw; for (const n of [process.env.PW]) { try { pw = req(n); break; } catch {} } if (!pw) { console.log('CIEGO sin playwright'); process.exit(2); }
const e = { sw: viejo, v: 1, modo: 'bien' };
const srv = http.createServer((q, r) => { const u = new URL(q.url, 'http://x');
  if (e.modo === '502') { r.writeHead(502, { 'content-type': 'text/plain' }); return r.end('proxy 502'); }
  if (e.modo === '401') { r.writeHead(401); return r.end('401'); }
  const js = u.pathname.endsWith('.js'); r.writeHead(200, { 'content-type': js ? 'text/javascript' : u.pathname.endsWith('.css') ? 'text/css' : 'text/html', 'cache-control': u.pathname === '/dashboard/' ? 'no-store' : 'public, max-age=0' });
  if (u.pathname === '/sw.js') return r.end(fs.readFileSync(e.sw));
  if (u.pathname === '/dashboard/') return r.end(`<title>pagina v${e.v}</title><script>navigator.serviceWorker.register('/sw.js')</script><script src="./js/homeView.js?v=h${e.v}"></script>`);
  r.end(js ? `window.VISTA='v${e.v}'` : 'v' + e.v); });
await new Promise((s) => srv.listen(0, '127.0.0.1', s)); const base = `http://127.0.0.1:${srv.address().port}`;
const nav = await pw.chromium.launch({ headless: true, executablePath: process.env.EXE }); let mal = 0; const mira = (q, a, b) => { const ok = JSON.stringify(a) === JSON.stringify(b); if (!ok) mal++; console.log(ok ? 'BIEN' : 'MAL ', q, '->', JSON.stringify(a), ok ? '' : 'esperaba ' + JSON.stringify(b)); };
try { const c = await nav.newContext(); const p = await c.newPage(); p.setDefaultTimeout(15000);
  const ve = async () => { await p.goto(base + '/dashboard/').catch(() => {}); return [await p.title(), await p.evaluate(() => window.VISTA)]; };
  const pide = (ruta) => p.evaluate((x) => fetch(x).then(async (r) => r.status + ' ' + (await r.text()).slice(0, 12), () => 'sin red'), ruta);
  const caches_ = () => p.evaluate(() => caches.keys());
  await ve(); await p.waitForFunction(() => !!navigator.serviceWorker.controller);
  await pide('/cliente/abc'); await p.waitForTimeout(300);
  mira('instalada con el de antes', await caches_(), ['yaqu-v4']);
  e.v = 2; await ve(); e.modo = '502'; mira('ANTES: 502 en la pagina', (await ve())[0], ''); e.modo = 'bien';
  e.sw = nuevo; e.v = 3; await ve();
  const t0 = Date.now(); while ((await caches_()).join() !== 'yaqu-v5' && Date.now() - t0 < 20000) await p.waitForTimeout(100); console.log('tarda en actualizarse', Date.now() - t0, 'ms, sin tocar nada'); mira('una visita y se actualiza solo', await caches_(), ['yaqu-v5']);
  e.v = 4; mira('version nueva, en la carga siguiente', await ve(), ['pagina v4', 'v4']); await p.waitForTimeout(300);
  e.modo = '502'; mira('502 en todo: la ultima copia', await ve(), ['pagina v4', 'v4']);
  mira('502: un fichero con otra huella', await pide('/dashboard/js/homeView.js?v=h5'), "200 window.VISTA");
  mira('502: datos del panel', await pide('/admin/me'), '502 proxy 502'); mira('502: pagina del cliente', await pide('/cliente/abc'), '502 proxy 502');
  e.modo = '401'; mira('401 no se tapa', await pide('/dashboard/js/homeView.js?v=h5'), '401 401');
  e.modo = 'bien'; e.v = 5; mira('vuelve el servidor: sale la nueva', await ve(), ['pagina v5', 'v5']); await p.waitForTimeout(300);
  const n = await p.evaluate(async () => (await (await caches.open('yaqu-v5')).keys()).filter((k) => k.url.includes('homeView')).length); mira('una copia por fichero', n, 1);
  srv.close(); srv.closeAllConnections(); mira('sin servidor: la ultima vista', await ve(), ['pagina v5', 'v5']);
  mira('sin servidor: datos', [await pide('/admin/me'), await pide('/cliente/abc')], ['sin red', 'sin red']);
} finally { await nav.close(); srv.close(); } console.log('mal', mal); process.exit(mal ? 1 : 0);
