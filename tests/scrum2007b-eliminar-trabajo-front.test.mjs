// tests/scrum2007b-eliminar-trabajo-front.test.mjs — SCRUM-2007 (2.º tramo: la PANTALLA), S4
//
// El servidor ya borra un trabajo VACÍO (`DELETE /admin/jobs/:id`, #3624; contrato en
// `docs/master/SCRUM-2007.md`, §«El contrato»). Aquí se mide la ficha del trabajo:
//   ① «Eliminar trabajo» (T3) solo lo ve el ADMIN, por lista blanca, y en el «⋯» (acto irreversible:
//     nunca primaria). El técnico no lo ve, y un rol que no se reconoce tampoco.
//   ② Pulsarlo NO borra: abre la confirmación con T4. Solo «Eliminar» manda el DELETE, una vez.
//     · 204 → vuelve a la lista de Trabajos (que se relee del servidor: el trabajo ya no está).
//     · 409 → enseña el `message` del servidor (T5) y QUÉ documentos tiene; no navega ni borra nada.
// Textos: los LITERALES firmados por el fundador en SCRUM-2006 c.23354 (D6). Ninguno inventado.
//
// Se mide el DOM RENDERIZADO: `renderJobDetailView` con el dashboard entero (banco de vistas), la API
// doblada en la frontera (`apiRequest`) y la navegación (`renderAppView`) anotada.
import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { cargarDashboard, pintarVista, todos } from './_banco-vistas.mjs';

const RAIZ = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');

/** Lo que este test tiene que tumbar (SCRUM-1387). */
export const MUTACIONES_QUE_ME_TUMBAN = [
  { fichero: 'public/dashboard/js/jobDetailView.js',
    de: "if (window.appUserRole === 'admin' && typeof jobsModal === 'function') { // SCRUM-2007b · solo el jefe",
    a: "if (typeof jobsModal === 'function') { // SCRUM-2007b · solo el jefe",
    cae: 'SCRUM-2007b · ① «Eliminar trabajo» está en el «⋯» de la ficha SOLO para el admin' },
  { fichero: 'public/dashboard/js/jobDetailView.js',
    de: "eliminarTrabajoBtn.addEventListener('click', () => abrirConfirmarEliminar());",
    a: "eliminarTrabajoBtn.addEventListener('click', () => borrarTrabajo(() => {}));",
    cae: 'SCRUM-2007b · ② pulsar «Eliminar trabajo» NO borra: pide confirmación con T4, y «Cancelar» no manda nada' },
  { fichero: 'public/dashboard/js/jobActionsRegistry.js',
    de: "{ id: 'btnEliminarTrabajo', destino: 'overflow' },",
    a: "{ id: 'btnEliminarTrabajo', destino: 'secundaria' },",
    cae: 'SCRUM-2007b · ① «Eliminar trabajo» está en el «⋯» de la ficha SOLO para el admin' },
];

// T3, T4 y T5: LITERALES de SCRUM-2006 c.23354 (decisión del fundador, panel `decisiones-1-11`,
// respuesta `todo-a`, 2026-12-10T18:06:21.009Z). Se copian aquí para que el test no lea la vista.
const T3 = 'Eliminar trabajo';
const T4_TITULO = '¿Eliminar este trabajo?';
const T4_TEXTO = 'Se borra para siempre, con sus fotos. No se puede deshacer.';
const T4_BOTON = 'Eliminar';
// T5 sin «Puedes archivarlo.» desde SCRUM-2007 c.23846 (firmado por el orquestador con la delegación de
// SCRUM-1656): archivar no existe. La pantalla pinta el `message` del servidor tal cual.
const T5 = 'Este trabajo ya tiene documentos y no se puede eliminar.';

const texto = (n) => String((n && n.textContent) || '').trim();
const esBoton = (x) => String(x.tagName || '').toUpperCase() === 'BUTTON';
const esperar = async (veces = 10) => { for (let i = 0; i < veces; i++) await new Promise((r) => setTimeout(r, 0)); };

function trabajo(extra) {
  return {
    id: 79, status: 'pendiente_agendar', createdAt: '2026-12-10T10:00:00.000Z', titulo: 'Cambio de grifo',
    customer: { id: 5, name: 'Cliente Uno' },
    asignados: [], operario: null, albaranes: [], gastos: [], notes: '',
    quote: null, quoteId: null, direccion: null, totalAceptado: null, totalCobrado: 0,
    ...extra,
  };
}

/** `respuesta` del DELETE: 'vacio' (204) · 'con_documentos' (409) · 'no_existe' (404). */
async function ficha({ rol = 'admin', respuesta = 'vacio', documentos = ['presupuesto', 'parte'] } = {}) {
  const banco = cargarDashboard(RAIZ);
  const escrituras = [];
  const navs = [];
  banco.ctx.apiRequest = async (u, opts) => {
    const url = String(u);
    if (opts && opts.method && opts.method !== 'GET') {
      escrituras.push({ url, method: opts.method });
      if (opts.method === 'DELETE' && respuesta === 'con_documentos') {
        // La forma de `api.js` (`apiRequest`): message, status, code y el cuerpo entero en `data`.
        const cuerpo = { error: 'trabajo_con_documentos', message: T5, documentos };
        const e = new Error(cuerpo.message); e.status = 409; e.code = cuerpo.error; e.data = cuerpo;
        throw e;
      }
      if (opts.method === 'DELETE' && respuesta === 'no_existe') {
        const e = new Error('API 404: not_found'); e.status = 404; e.code = 'not_found'; e.data = { error: 'not_found' };
        throw e;
      }
      return null; // 204: `apiRequest` devuelve null sin cuerpo
    }
    if (/\/admin\/team/.test(url)) return [];
    if (/\/admin\/merchant/.test(url)) return { name: 'Negocio QA' };
    if (/\/admin\/partes/.test(url)) return { partes: [] };
    if (/gastos/.test(url)) return [];
    return trabajo();
  };
  banco.ctx.appUserRole = rol;
  // El «⋯» no mete sus opciones en el DOM hasta que se abre: se recogen al construirlo (patrón de 1680).
  const enOverflow = [];
  const overflowOriginal = banco.ctx.overflowMenu;
  banco.ctx.overflowMenu = (els, o) => { enOverflow.push(...els); return overflowOriginal(els, o); };
  // El modal se cuelga del `body`, fuera del contenedor: se anota con su pie (donde van los botones).
  const modales = [];
  const modalOriginal = banco.ctx.jobsModal;
  banco.ctx.jobsModal = (titulo, cuerpo, acciones) => {
    const m = { titulo, cuerpo, pie: null, abierto: true };
    modales.push(m);
    const cerrar = modalOriginal(titulo, cuerpo, (pie, c) => { m.pie = pie; acciones(pie, () => { m.abierto = false; c(); }); });
    return () => { m.abierto = false; cerrar(); };
  };
  const r = await pintarVista(banco, 'renderJobDetailView', 79);
  assert.equal(r.error, null, `🔴 SUELO: la ficha no monta (${r.error && r.error.message})`);
  await esperar();
  banco.ctx.renderAppView = (vista, params) => navs.push(params === undefined ? { vista } : { vista, params });
  const n = todos(r.contenedor);
  const h2 = n.find((x) => String(x.tagName || '').toUpperCase() === 'H2');
  assert.ok(h2 && /Cambio de grifo/.test(texto(h2)), '🔴 CIEGO: la cabecera no se ha pintado');
  const cabecera = n.find((x) => /\bdetail-head-acciones\b/.test(String(x.className || '')));
  assert.ok(cabecera, '🔴 CIEGO: no encuentro la barra de acciones de la cabecera');
  const fuera = n.filter((x) => esBoton(x) && texto(x) === T3 && !enOverflow.includes(x));
  assert.equal(fuera.length, 0, '🔴 «Eliminar trabajo» se pinta suelto, fuera del «⋯»');
  const boton = enOverflow.filter((x) => esBoton(x) && texto(x) === T3)[0] || null;
  return { banco, r, enOverflow, modales, escrituras, navs, boton };
}

/** Abre la confirmación y devuelve sus piezas. */
async function confirmacion(opts) {
  const f = await ficha(opts);
  assert.ok(f.boton, 'SUELO: el admin tiene «Eliminar trabajo»');
  f.boton.click();
  await esperar();
  assert.equal(f.modales.length, 1, '🔴 pulsar «Eliminar trabajo» no abre la confirmación');
  const m = f.modales[0];
  const botonesPie = todos(m.pie).filter(esBoton);
  const eliminar = botonesPie.find((x) => texto(x) === T4_BOTON) || null;
  const cancelar = botonesPie.find((x) => texto(x) === 'Cancelar') || null;
  return { ...f, m, eliminar, cancelar };
}

test('SCRUM-2007b · ① «Eliminar trabajo» está en el «⋯» de la ficha SOLO para el admin', async () => {
  const admin = await ficha({ rol: 'admin' });
  assert.ok(admin.boton, `🔴 el admin no tiene «Eliminar trabajo». «⋯»: ${JSON.stringify(admin.enOverflow.map(texto))}`);
  const { JOB_ACTION_REGISTRY } = admin.banco.ctx;
  assert.equal(JOB_ACTION_REGISTRY.find((a) => a.id === 'btnEliminarTrabajo')?.destino, 'overflow',
    '🔴 un acto irreversible fuera del «⋯» (canon de SCRUM-823: nunca es la acción principal)');
  // El técnico, aunque el trabajo sea suyo (el servidor le da 403), y un rol que no se reconoce.
  for (const rol of ['tecnico', 'algo_nuevo']) {
    const otro = await ficha({ rol });
    assert.equal(otro.boton, null, `🔴 el rol «${rol}» ve «Eliminar trabajo»`);
  }
});

test('SCRUM-2007b · ② pulsar «Eliminar trabajo» NO borra: pide confirmación con T4, y «Cancelar» no manda nada', async () => {
  const c = await confirmacion();
  assert.equal(c.escrituras.length, 0, '🔴 abrir la confirmación ya ha escrito en el servidor');
  assert.equal(c.m.titulo, T4_TITULO, 'T4, la pregunta');
  assert.ok(todos(c.m.cuerpo).some((x) => texto(x) === T4_TEXTO), `🔴 falta T4, la explicación: «${T4_TEXTO}»`);
  assert.ok(c.eliminar, '🔴 la confirmación no tiene el botón «Eliminar» (T4)');
  assert.match(String(c.eliminar.className || ''), /\bbtn-danger\b/, 'el botón que borra se pinta como peligroso');
  assert.ok(c.cancelar, 'la confirmación se puede cancelar');
  c.cancelar.click();
  await esperar();
  assert.equal(c.escrituras.length, 0, '🔴 «Cancelar» ha mandado algo al servidor');
  assert.equal(c.navs.length, 0, '🔴 «Cancelar» ha navegado');
});

test('SCRUM-2007b · ② con 204 vuelve a la lista de Trabajos (releída: el trabajo ya no está), con UN DELETE', async () => {
  const c = await confirmacion({ respuesta: 'vacio' });
  c.eliminar.click();
  c.eliminar.click(); // el doble toque no manda dos DELETE
  await esperar();
  assert.deepEqual(c.escrituras, [{ url: '/admin/jobs/79', method: 'DELETE' }], '🔴 no manda exactamente un DELETE del trabajo');
  assert.deepEqual(JSON.parse(JSON.stringify(c.navs)), [{ vista: 'jobs' }], '🔴 con 204 no vuelve a la lista de Trabajos');
  assert.equal(c.m.abierto, false, 'la confirmación se cierra');
});

test('SCRUM-2007b · ② con 409 enseña T5 y QUÉ documentos tiene, sin navegar ni volver a ofrecer el borrado', async () => {
  const c = await confirmacion({ respuesta: 'con_documentos', documentos: ['presupuesto', 'parte', 'albaran', 'gasto', 'cobro'] });
  c.eliminar.click();
  await esperar();
  assert.deepEqual(c.escrituras, [{ url: '/admin/jobs/79', method: 'DELETE' }]);
  assert.equal(c.navs.length, 0, '🔴 con 409 se ha ido de la ficha');
  assert.equal(c.m.abierto, false, 'la confirmación se cierra para que se lea el motivo');
  const aviso = todos(c.r.contenedor).find((x) => x.dataset && x.dataset.eliminarTrabajo === 'bloqueado');
  assert.ok(aviso, '🔴 el 409 no pinta ningún aviso en la ficha');
  const dentro = todos(aviso).map(texto);
  assert.ok(dentro.includes(T5), `🔴 el aviso no dice T5. Dice: ${JSON.stringify(texto(aviso))}`);
  const items = todos(aviso).filter((x) => String(x.tagName || '').toUpperCase() === 'LI').map(texto);
  assert.deepEqual(items, ['Presupuestos', 'Partes', 'Albaranes', 'Gastos', 'Cobros'],
    '🔴 el aviso no dice qué documentos tiene (o no en el orden del contrato)');
  // Con el motivo ya dicho, el control se deshabilita (canon de SCRUM-823: explicable → deshabilitar y decirlo).
  assert.equal(c.boton.disabled, true, '🔴 tras el 409 se sigue ofreciendo borrar un trabajo con documentos');
});

test('SCRUM-2007b · 409 con un documento que la pantalla no sabe nombrar: no pinta el código crudo', async () => {
  const c = await confirmacion({ respuesta: 'con_documentos', documentos: ['parte', 'algo_nuevo'] });
  c.eliminar.click();
  await esperar();
  const aviso = todos(c.r.contenedor).find((x) => x.dataset && x.dataset.eliminarTrabajo === 'bloqueado');
  assert.ok(aviso, 'SUELO: el aviso existe');
  const items = todos(aviso).filter((x) => String(x.tagName || '').toUpperCase() === 'LI').map(texto);
  assert.deepEqual(items, ['Partes'], '🔴 se pinta un código del servidor sin texto firmado');
  // Y el aviso entero es T5 + esa lista, nada más: por contenido, no por ausencia.
  const parrafos = todos(aviso).filter((x) => String(x.tagName || '').toUpperCase() === 'P').map(texto);
  assert.deepEqual(parrafos, [T5], '🔴 el aviso pinta algo más que T5');
});

test('SCRUM-2007b · otro fallo (404): lo dice con el texto de siempre de la ficha, sin navegar ni pintar T5', async () => {
  const c = await confirmacion({ respuesta: 'no_existe' });
  c.eliminar.click();
  await esperar();
  assert.equal(c.navs.length, 0);
  const n = todos(c.r.contenedor);
  assert.equal(n.filter((x) => x.dataset && x.dataset.eliminarTrabajo === 'bloqueado').length, 0, '🔴 un 404 se pinta como 409');
  assert.ok(n.some((x) => texto(x).startsWith('No se pudo completar la acción')),
    '🔴 el fallo no se dice (o con un texto nuevo): la ficha ya tiene «No se pudo completar la acción»');
});
