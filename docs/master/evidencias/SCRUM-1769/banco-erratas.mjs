// SCRUM-1769 ① · BANCO de navegador: ¿qué pasa si en «Trabajo nuevo» se escribe con faltas?
//
// Abre yaqu.app con la cuenta QA (merchant 46; si no es la 46, PARA), sirve los JS del panel de esta rama y TECLEA.
// La cookie sale de `C:/Users/Admin/.yaqu-qa-sesion.txt` y no se imprime.
// 🔴 NO SE GUARDA NADA: todo lo que no es GET se aborta, salvo el alta de trabajo y la de cliente, que se contestan
// aquí con los validadores REALES del servidor compilados (`dist/`): `datosDeTrabajoDirecto` y `customerCreateSchema`.
// Uso: node banco-erratas.mjs <salida.json> <árbol>
import { createRequire } from 'node:module';
import fs from 'node:fs';
import path from 'node:path';

const [OUT, ARBOL] = process.argv.slice(2);
if (!OUT || !ARBOL) { console.error('uso: node banco-erratas.mjs <salida.json> <árbol>'); process.exit(3); }
const { chromium } = createRequire('C:/Users/Admin/AppData/Local/npm-cache/_npx/e41f203b7505f1fb/node_modules/')('playwright-core');
const deDist = createRequire(path.join(ARBOL, 'package.json'));
const { datosDeTrabajoDirecto } = deDist('./dist/modules/jobs/domain/trabajoDirecto.js');
const { customerCreateSchema } = deDist('./dist/core/validation/schemas.js');
const { normalizePhone } = deDist('./dist/core/utils/utils.js');

const cookie = fs.readFileSync('C:/Users/Admin/.yaqu-qa-sesion.txt', 'utf8').trim().replace(/^pf_session=/, '').split(';')[0];
const json = (status, body) => ({ status, contentType: 'application/json', body: JSON.stringify(body) });
const CLIENTES = [
  { id: 901, name: 'José Pérez Núñez', numero: 1 }, { id: 902, name: 'Ñaki Etxeberria', numero: 2 },
  { id: 903, name: 'Comunidad Avenida', numero: 3 },
];

const TRABAJO = [
  ['Qué hay que hacer', 'descripcion', 'aberia en la caldera q no calienta i pierde agua'],
  ['Qué hay que hacer', 'descripcion', 'ARREGLAR grifo COZINA, ablar con el portero'],
  ['Qué hay que hacer', 'descripcion', 'ir el jueves 8 a las 9 y media, tlf 600 12 34 56 (la muger)'],
  ['Qué hay que hacer', 'descripcion', 'pasar 32/13/26 o cuando pueda!!! tel. +34-600.123.456'],
  ['Qué hay que hacer', 'descripcion', 'tubo de 3/4" <roto> & "goteando" \\ 100% 🔧'],
  ['Qué hay que hacer', 'descripcion', 'linea uno\nlinea dos sin tilde\n\n- vañera'],
  ['Dirección de la obra', 'direccion', 'c/ mallor 14 3ºB alcala de enares'],
  ['Dirección de la obra', 'direccion', 'AVDA. D LA CONSTITUSION nº12, bajo dcha.'],
  ['Dirección de la obra', 'direccion', 'al lao del var de paco'],
];
const CLIENTE = [
  ['Nombre', { name: 'jose peres nuñes' }], ['Nombre', { name: 'MARI carmen (la del 3º)' }],
  ['Teléfono', { phone: '600 12 34 56' }], ['Teléfono', { phone: '+34 600 123 456' }], ['Teléfono', { phone: '0034600123456' }],
  ['Teléfono', { phone: '600-12-34-56' }], ['Teléfono', { phone: '600.12.34.56' }], ['Teléfono', { phone: '600123456 (la mujer)' }],
  ['Teléfono', { phone: '60012345' }], ['Teléfono', { phone: '12' }],
  ['Móvil', { mobile: '600.12.34.56' }], ['Móvil', { mobile: '600/12/34/56' }],
  ['Email', { email: ' jose@gmail.com ' }], ['Email', { email: 'Jose@GMAIL.com' }], ['Email', { email: 'jose@gmail,com' }],
  ['Email', { email: 'jose @gmail.com' }], ['Email', { email: 'jose@gmail' }], ['Email', { email: 'josé@gmail.com' }],
  ['NIF/CIF', { taxId: '12345678z' }], ['NIF/CIF', { taxId: '12.345.678-Z' }], ['NIF/CIF', { taxId: '12345678' }], ['NIF/CIF', { taxId: '12345678A' }],
  ['Descuento', { dtoPorDefecto: '10,5' }], ['Descuento', { dtoPorDefecto: '10%' }],
  ['Código postal', { billingPostalCode: '28.801' }],
];

const browser = await chromium.launch();
const r = { cuando: new Date().toISOString(), servidas: 0, abortadas: [], errores: [], trabajo: [], cliente: [], buscar: [], corrector: null };
try {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block', locale: 'es-ES', timezoneId: 'Europe/Madrid' });
  await ctx.addCookies([{ name: 'pf_session', value: cookie, domain: 'yaqu.app', path: '/', secure: true, httpOnly: true }]);
  const yo = await (await ctx.request.get('https://yaqu.app/admin/merchant')).json();
  if (Number(yo.id) !== 46) { console.error('PARO: la sesión no es la 46'); process.exit(4); }
  const page = await ctx.newPage();
  page.on('pageerror', (e) => r.errores.push(String(e.message || e)));
  let ultimo = null;
  await page.route('**/*', async (route) => {
    const req = route.request();
    const u = new URL(req.url());
    const propio = u.hostname === 'yaqu.app';
    if (propio && req.method() === 'POST' && u.pathname === '/admin/jobs') {
      const e = datosDeTrabajoDirecto(JSON.parse(req.postData()));
      ultimo = { status: e.ok ? 201 : 400, guardado: e.ok ? e.datos : null, error: e.ok ? null : e.error };
      return route.fulfill(e.ok ? json(201, { id: 1, ...e.datos }) : json(400, { error: e.error }));
    }
    if (propio && req.method() === 'POST' && u.pathname === '/admin/customers') {
      const p = customerCreateSchema.safeParse(JSON.parse(req.postData()));
      if (!p.success) {
        ultimo = { status: 400, error: p.error.issues.map((i) => `${i.path.join('.')}:${i.code}`).join(' ') };
        return route.fulfill(json(400, { error: 'validation_error', details: p.error.issues }));
      }
      const d = { ...p.data };
      // Lo mismo que `normalizarIdentificadores` (customerAdmin.ts): lo que no se entiende se guarda como se escribió.
      for (const k of ['phone', 'mobile']) if (d[k] !== undefined) d[k] = normalizePhone(d[k]) || d[k];
      ultimo = { status: 201, guardado: d };
      return route.fulfill(json(201, { id: 950, ...d }));
    }
    if (req.method() !== 'GET') { r.abortadas.push(`${req.method()} ${u.pathname}`); return route.abort(); }
    if (propio && u.pathname === '/admin/customers') return route.fulfill(json(200, CLIENTES));
    const local = path.join(ARBOL, 'public', u.pathname);
    if (propio && u.pathname.startsWith('/dashboard/js/') && fs.existsSync(local)) {
      r.servidas++;
      return route.fulfill({ status: 200, contentType: 'application/javascript; charset=utf-8', body: fs.readFileSync(local) });
    }
    return route.continue();
  });
  await page.goto('https://yaqu.app/dashboard/', { waitUntil: 'networkidle' });
  const abrir = async () => {
    await page.evaluate(() => {
      document.querySelectorAll('.modal-overlay').forEach((m) => m.querySelector('#tn-cliente') && m.remove());
      window.__creado = null;
      abrirModalTrabajoNuevo((j) => { window.__creado = j; });
    });
    await page.waitForFunction(() => document.querySelectorAll('#tn-cliente option').length > 2);
  };
  const avisoTn = () => page.evaluate(() => document.querySelector('#tn-alert')?.textContent || '');

  for (const [campo, id, escrito] of TRABAJO) {
    ultimo = null;
    await abrir();
    await page.selectOption('#tn-cliente', '901');
    await page.locator(`#tn-${id}`).pressSequentially(escrito);
    const enCampo = await page.inputValue(`#tn-${id}`);
    await page.click('#tn-crear');
    await page.waitForTimeout(150);
    const cerrado = await page.evaluate(() => !document.querySelector('#tn-cliente') && !!window.__creado);
    r.trabajo.push({ campo, escrito, status: ultimo?.status, cerrado, aviso: await avisoTn(), igual: enCampo === escrito && ultimo?.guardado?.[id] === escrito, guardado: ultimo?.guardado?.[id] });
  }
  // Control: sin cliente TIENE que avisar y no mandar nada.
  ultimo = null; await abrir(); await page.click('#tn-crear');
  r.control = { sinCliente: await avisoTn(), mando: !!ultimo };

  // Buscar al cliente tecleando sobre el desplegable (con teclado, en ordenador).
  for (const t of ['José', 'Jose', 'jose peres', 'Naki', 'Perez', 'comunidad']) {
    await abrir();
    await page.focus('#tn-cliente');
    await page.keyboard.type(t, { delay: 20 });
    r.buscar.push({ tecleado: t, elegido: await page.evaluate(() => { const s = document.querySelector('#tn-cliente'); return s.options[s.selectedIndex].text; }) });
    await page.waitForTimeout(1200);
  }
  r.corrector = await page.evaluate(() => ['tn-direccion', 'tn-descripcion'].map((i) => { const e = document.getElementById(i); return { campo: i, spellcheck: e.spellcheck, lang: document.documentElement.lang, autocapitalize: e.autocapitalize }; }));

  for (const [campo, datos] of CLIENTE) {
    ultimo = null;
    await abrir();
    await page.selectOption('#tn-cliente', '__alta_cliente__');
    await page.waitForSelector('input[name=name]:visible');
    const todo = { name: 'Cliente Banco', ...datos };
    for (const [k, v] of Object.entries(todo)) {
      await page.evaluate((n) => { for (let e = document.querySelector(`form [name="${n}"]`); e; e = e.parentElement) if (e.tagName === 'DETAILS') e.open = true; }, k);
      const c = page.locator(`form [name="${k}"]:visible`).first();
      await c.fill(''); await c.pressSequentially(v);
    }
    const clave = Object.keys(datos)[0];
    const sel = `form [name="${clave}"]`;
    const enCampo = await page.locator(`${sel}:visible`).first().inputValue();
    const nativo = await page.locator(`${sel}:visible`).first().evaluate((e) => e.validationMessage);
    await page.locator('form button[type=submit]:visible').first().click();
    await page.waitForTimeout(250);
    const estado = await page.evaluate(() => ({
      avisos: [...document.querySelectorAll('.modal .alert, .modal [role=alert], .modal .field-hint')].filter((e) => e.getClientRects().length && e.textContent.trim()).map((e) => e.textContent.trim()),
      elegido: (() => { const s = document.querySelector('#tn-cliente'); return s ? s.options[s.selectedIndex].text : null; })(),
    }));
    r.cliente.push({ campo, escrito: datos[clave], enCampo, status: ultimo?.status ?? 'no sale', error: ultimo?.error, nativo, guardado: ultimo?.guardado?.[clave], ...estado });
    await page.evaluate(() => window.altaClienteModal.cerrar());
  }
} finally {
  await browser.close();
  fs.writeFileSync(OUT, JSON.stringify(r, null, 1) + '\n');
}
console.log(`servidas ${r.servidas} · trabajo ${r.trabajo.length} · cliente ${r.cliente.length} · errores ${r.errores.length}`);
