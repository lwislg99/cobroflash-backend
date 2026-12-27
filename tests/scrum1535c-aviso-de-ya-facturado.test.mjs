// SCRUM-1535c · en «Partes por valorar», el aviso de «ya está facturado» se ve y se dice una vez; y si el parte se factura mientras se
// ponen los precios, la pantalla lo dice en vez de ofrecer un «Reintentar» que no guardaba nada.
//
// El 409 es el del servidor (`partes.routes.ts`, PATCH /:id): el mismo código para «facturado» y para «en un albarán». Los motivos salen
// de la función del servidor, no se copian aquí.
import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { createRequire } from 'node:module';
import { cargarDashboard, pintarVista, todos } from './_banco-vistas.mjs';
import { leerFuente } from './_guard-texto.mjs';

const RAIZ = path.resolve(import.meta.dirname, '..');
const { puedeEditarPrecios } = createRequire(import.meta.url)('../dist/modules/jobs/domain/parteTrabajo.js');

export const MUTACIONES_QUE_ME_TUMBAN = [
  { fichero: 'public/dashboard/css/styles.css', de: '#po-detalle .alert[data-precios-cerrados] { display: block;', a: '#po-detalle .alert[data-precios-cerrados] {', cae: 'SCRUM-1535c ①' },
  { fichero: 'public/dashboard/css/styles.css', de: '.alert.warning,\n#po-detalle .alert[data-precios-cerrados] {', a: '.alert.warning {', cae: 'SCRUM-1535c ①' },
  { fichero: 'public/dashboard/js/parteOficinaView.js', de: "    aviso.setAttribute('data-precios-cerrados', '1');\n", a: '', cae: 'SCRUM-1535c ①' },
  { fichero: 'public/dashboard/js/parteOficinaView.js', de: "sus precios no se tocan.';", a: "sus precios no se tocan. ' + parte.puedeEditarPrecios.motivo;", cae: 'SCRUM-1535c ①' },
  { fichero: 'public/dashboard/js/parteOficinaView.js', de: '      if (facturado) { pintarParte(parte.id, detalle, container, opts, facturado, true); return; }\n', a: '', cae: 'SCRUM-1535c ②' },
  { fichero: 'public/dashboard/js/parteOficinaView.js', de: 'opts, facturado, true); return; }', a: 'opts, facturado); return; }', cae: 'SCRUM-1535c ②' },
  { fichero: 'public/dashboard/js/parteOficinaView.js', de: "aviso.scrollIntoView({ block: 'center' });", a: 'void 0;', cae: 'SCRUM-1535c ②' },
  { fichero: 'public/dashboard/js/parteOficinaView.js', de: "if (sinGuardar) aviso.setAttribute('role', 'alert');", a: '', cae: 'SCRUM-1535c ②' },
  { fichero: 'public/dashboard/js/parteOficinaView.js', de: " && candado.motivo !== 'en_albaran' ? parte", a: ' ? parte', cae: 'SCRUM-1535c ③' },
  { fichero: 'public/dashboard/js/parteOficinaView.js', de: 'return candado && !candado.ok && candado', a: 'return candado && candado', cae: 'SCRUM-1535c ③' },
  { fichero: 'public/dashboard/js/parteOficinaView.js', de: "e.status !== 409 || e.code !== 'parte_locked'", a: 'false', cae: 'SCRUM-1535c ③' },
  { fichero: 'public/dashboard/js/parteOficinaView.js', de: '        if (!cerrado) return detalle;\n', a: '        return detalle;\n', cae: 'SCRUM-1535c ⑤' },
  { fichero: 'public/dashboard/js/parteOficinaView.js', de: 'if (!cerrado) return detalle;', a: 'if (!cerrado) return null;', cae: 'SCRUM-1535c ⑤' },
  { fichero: 'public/dashboard/js/parteOficinaView.js', de: '        cerrado.focus({ preventScroll: true });\n', a: '', cae: 'SCRUM-1535c ⑤' },
  { fichero: 'public/dashboard/js/parteOficinaView.js', de: "        cerrado.setAttribute('tabindex', '-1');\n", a: '', cae: 'SCRUM-1535c ⑤' },
  { fichero: 'public/dashboard/js/parteOficinaView.js', de: "        cerrado.scrollIntoView({ block: 'center' });\n", a: '', cae: 'SCRUM-1535c ⑤' },
];

const FACTURADO = puedeEditarPrecios('firmado', 77);
const EN_ALBARAN = puedeEditarPrecios('firmado', null, true);
const LIBRE = puedeEditarPrecios('firmado', null);
const AVISO = 'Este parte ya está facturado: sus precios no se tocan.';
const FALLO = 'No se han podido guardar los precios';

/** La pantalla con el parte 12 abierto, que tiene guardado un precio de 30. `guarda` es lo que contesta el PATCH; `luego`, el candado al releer. */
async function oficina(candado) {
  const p = { candado, guarda: null, relee: true, lecturas: 0, alaVista: [], focos: [] };
  const doc = () => ({
    id: 12, jobId: 77, customerId: 5, clienteNombre: 'Cliente de prueba', numero: 'PT-2026-012', obra: 'Baño', estado: 'firmado',
    lineas: [{ id: 'l1', bloque: 'mano_obra', unds: 2, descripcion: 'Cambio de grifo', precioUnitario: 30, tipoIva: 21, importe: 60 }],
    sinValorar: false, invoiceId: null, puedeEditarContenido: { ok: false, motivo: 'firmado' }, puedeEditarPrecios: p.candado,
  });
  const di = (status, cuerpo) => ({ ok: status < 400, status, headers: { get: () => 'application/json' }, json: async () => cuerpo, text: async () => JSON.stringify(cuerpo) });
  const fetch = async (url, o = {}) => {
    const r = String(url);
    if (o.method === 'PATCH') { if (!p.guarda) throw new TypeError('Failed to fetch'); return di(...p.guarda); }
    if (o.method === 'POST' && /\/12\/facturar$/.test(r)) { p.candado = p.alEmitir; return di(409, { error: 'parte_cambiado' }); }
    if (/\/12\/oficina$/.test(r)) { p.lecturas += 1; return p.relee ? di(200, doc()) : di(500, { error: 'internal_error' }); }
    return di(200, /pendientes$/.test(r) ? { pendientes: [], firmadosLeidos: 1 } : {});
  };
  const b = cargarDashboard(RAIZ, { red: { fetch, navigator: { userAgent: 'banco', language: 'es-ES', onLine: true, serviceWorker: { register: async () => ({}) } } } });
  b.ctx.appUserRole = 'admin';
  b.ctx.appDocumentoSuelto = 'factura';
  const crear = b.ctx.document.createElement;
  b.ctx.document.createElement = (t) => { const n = crear.call(b.ctx.document, t); n.scrollIntoView = (op) => p.alaVista.push([n.className, op.block]); n.focus = () => p.focos.push(n); return n; };
  const v = await pintarVista(b, 'renderPartesOficinaView', { parteId: 12 });
  assert.equal(v.error, null, `🔴 la pantalla revienta: ${v.error && v.error.message}`);
  const respirar = async () => { for (let i = 0; i < 40; i++) await new Promise((r) => setImmediate(r)); };
  await respirar();
  const nodos = () => todos(v.contenedor);
  const casilla = () => nodos().find((n) => n.tagName === 'INPUT' && n.className === 'po-col-precio');
  const boton = (t) => nodos().filter((n) => n.tagName === 'BUTTON' && String(n.textContent).trim() === t);
  p.aviso = () => nodos().filter((n) => n.getAttribute && n.getAttribute('data-precios-cerrados') !== null);
  p.ve = () => ({
    aviso: p.aviso().map((n) => n.textContent),
    casilla: casilla() ? [String(casilla().value), !!casilla().disabled] : null,
    guardar: boton('Guardar precios').length,
    fallo: nodos().some((n) => !(n.getAttribute && n.getAttribute('data-precios-cerrados')) && `${n._html || ''}${n.children && n.children.length ? '' : n.textContent || ''}`.includes(FALLO)),
  });
  p.con = (attr) => nodos().filter((n) => n.getAttribute && n.getAttribute(attr) != null);
  p.emitir = async () => {
    const [abrir, si] = ['data-parte-emision', 'data-parte-emision-emitir'].map((a) => p.con(a)[0]);
    assert.ok(abrir && si, '🔴 CIEGO: no se ofrece «+ Nueva factura»');
    abrir.click();
    si.click();
    await respirar();
  };
  p.guardar = async (escrito) => {
    casilla().value = escrito;
    assert.equal(boton('Guardar precios').length, 1, '🔴 CIEGO: no hay «Guardar precios»');
    boton('Guardar precios')[0].onclick();
    await respirar();
  };
  return p;
}
const BLOQUEADO = (motivo) => [409, { error: 'parte_locked', campo: 'precios', grupo: 'precios', message: motivo }];

test('SCRUM-1535c ① · al abrir un parte facturado, el aviso se ve y lo dice una sola vez', async () => {
  const p = await oficina(FACTURADO);
  assert.deepEqual(p.ve(), { aviso: [AVISO], casilla: ['30', true], guardar: 0, fallo: false });
  assert.deepEqual([p.aviso()[0].getAttribute('role'), p.alaVista], [null, []], '🔴 al abrirlo no ha fallado nada: ni se anuncia ni se mueve la página');
  const css = leerFuente(path.join(RAIZ, 'public/dashboard/css/styles.css'), { ancla: '#po-detalle' });
  assert.match(css, /\.alert:not\(\.success\)[^{]*\{\s*display: none;/, '🔴 CIEGO: la regla que lo ocultaba ya no está');
  assert.ok(css.includes('#po-detalle .alert[data-precios-cerrados] { display: block;'), '🔴 el aviso está en la página y no se ve');
  assert.match(css, /\.alert\.warning,\s*#po-detalle \.alert\[data-precios-cerrados\] \{/, '🔴 sin los colores de Aviso');
});

test('SCRUM-1535c ② · si se factura mientras se ponen los precios: bloqueado, con su aviso a la vista, y lo escrito no parece guardado', async () => {
  const p = await oficina(LIBRE);
  assert.deepEqual(p.ve(), { aviso: [], casilla: ['30', false], guardar: 1, fallo: false });
  p.candado = FACTURADO;
  p.guarda = BLOQUEADO(FACTURADO.motivo);
  await p.guardar('95');
  assert.deepEqual(p.ve(), { aviso: [`${FALLO}. ${AVISO}`], casilla: ['30', true], guardar: 0, fallo: false });
  assert.equal(p.aviso()[0].getAttribute('role'), 'alert', '🔴 quien no ve la pantalla no se entera');
  assert.deepEqual(p.alaVista, [['alert', 'center']], '🔴 en el móvil el aviso queda por encima de la pantalla');
});

test('SCRUM-1535c ③ · lo demás, como hasta ahora: en un albarán, otro error, sin red, o si no se puede releer', async () => {
  const casos = [
    ['en un albarán', BLOQUEADO(EN_ALBARAN.motivo), { candado: EN_ALBARAN }],
    ['bloqueado, pero al releer está libre', BLOQUEADO(FACTURADO.motivo), {}],
    ['bloqueado y no se puede releer', BLOQUEADO(FACTURADO.motivo), { candado: FACTURADO, relee: false }],
    ['otro 409', [409, { error: 'otro' }], { candado: FACTURADO }],
    ['error del servidor', [500, { error: 'internal_error' }], { candado: FACTURADO }],
    ['sin red', null, { candado: FACTURADO }],
  ];
  for (const [que, guarda, luego] of casos) {
    const p = await oficina(LIBRE);
    Object.assign(p, { guarda }, luego);
    await p.guardar('95');
    assert.deepEqual(p.ve(), { aviso: [], casilla: null, guardar: 0, fallo: true }, `🔴 ${que}`);
  }
  const bien = await oficina(LIBRE);
  bien.guarda = [200, { id: 12, numero: 'PT-2026-012', lineas: [{ id: 'l1', bloque: 'mano_obra', unds: 2, descripcion: 'x', precioUnitario: 95, tipoIva: 21, importe: 190 }], puedeEditarPrecios: LIBRE }];
  await bien.guardar('95');
  assert.deepEqual(bien.ve(), { aviso: [], casilla: ['95', false], guardar: 1, fallo: false }, '🔴 guardar bien ya no enseña lo guardado');
});

test('SCRUM-1535c ⑤ · si al emitir el parte había cambiado, sale un aviso y no dos: el de facturado, o el de que ha cambiado', async () => {
  const p = await oficina(LIBRE);
  p.alEmitir = FACTURADO;
  await p.emitir();
  assert.deepEqual([p.ve().aviso, p.con('data-parte-cambiado').length, p.con('data-parte-emision').length], [[AVISO], 0, 0], '🔴 dos avisos para el mismo parte');
  const [aviso] = p.aviso();
  assert.deepEqual([aviso.getAttribute('role'), aviso.getAttribute('tabindex'), p.focos.includes(aviso), p.alaVista[0]], ['alert', '-1', true, ['alert', 'center']], '🔴 no se entera quien acaba de pulsar «Emitir factura»');

  const q = await oficina(LIBRE);
  q.alEmitir = LIBRE;
  await q.emitir();
  assert.deepEqual([q.ve().aviso, q.con('data-parte-cambiado').length], [[], 1], '🔴 ha cambiado otra cosa y no se dice');
});
