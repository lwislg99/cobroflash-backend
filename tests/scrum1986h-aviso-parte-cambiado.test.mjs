// tests/scrum1986h-aviso-parte-cambiado.test.mjs — SCRUM-1986h
//
// El servidor contesta 409 `parte_cambiado` si el parte cambió mientras se emitía su factura (SCRUM-1986g).
// La pantalla lo tiene que decir y enseñar el parte de AHORA antes de ofrecer otra vez «+ Nueva factura»:
// con «Inténtalo otra vez» y los datos de antes a la vista, el siguiente intento saldría sin que nadie
// hubiera visto lo nuevo.
//
// La pieza es una (`window.parteSalidaFactura`) y vive en TRES pantallas: la ficha del parte, su fila en la
// ficha del trabajo y «Partes por valorar». Se EJECUTAN las tres en el banco del panel, pulsando, contra un
// servidor doblado que cambia el parte justo cuando rechaza la emisión.
import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { cargarDashboard, pintarVista, todos } from './_banco-vistas.mjs';

const RAIZ = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const respirar = async () => { for (let i = 0; i < 60; i++) await new Promise((r) => setImmediate(r)); };
const texto = (n) => String(n.textContent || '').trim();

const AVISO = 'El parte acaba de cambiar. Míralo de nuevo antes de continuar.'; // docs/microcopy/2026-12-27-SCRUM-1986-…
const ERROR_DE_SIEMPRE = { t: 'No hemos podido emitir la factura. Inténtalo otra vez.', tipo: 'error' };

const parteCon = (precio, extra = {}) => ({
  id: 13, jobId: 79, customerId: 5, numero: 'PT-2026-013', clienteNombre: 'Cliente de prueba',
  fecha: '2026-11-10T08:00:00.000Z', obra: 'Baño', referencia: '', entrada: '09:00', salida: '11:00',
  desplazamientos: 0, kilometros: 0, tecnicos: [], tipo: 'averia',
  lineas: [{ id: 'l1', bloque: 'mano_obra', unds: 2, descripcion: 'Cambio de grifo', precioUnitario: precio, tipoIva: 21, importe: precio * 2 }],
  notas: '', estado: 'firmado', firmoElCliente: true, firmoElTecnico: true, firmadoPorNombre: 'Ana', firmadoTecnicoNombre: 'Israel',
  puedeEditarContenido: { ok: false, motivo: 'firmado' }, puedeEditarPrecios: { ok: true, motivo: null },
  invoiceId: null, sinValorar: false, ...extra,
});

const responder = (status, cuerpo) => ({
  ok: status < 400, status, headers: { get: () => 'application/json' },
  json: async () => cuerpo, blob: async () => ({}), text: async () => JSON.stringify(cuerpo),
});
const NAVEGADOR = { userAgent: 'banco', language: 'es-ES', onLine: true, serviceWorker: { register: async () => ({}) } };

/**
 * Monta una de las tres pantallas, abre la confirmación y pulsa «Emitir factura».
 * `rechazo` = [status, código] de la ruta · `despues` = el parte que hay desde ese momento ·
 * `lecturaRota` = desde el rechazo, ninguna lectura contesta.
 */
async function emitirEn(pantalla, { rechazo = [409, 'parte_cambiado'], despues = parteCon(45), lecturaRota = false, alRechazar } = {}) {
  let parte = parteCon(30);
  let rota = false;
  const posts = [];
  const fetch = async (url, o = {}) => {
    const u = String(url);
    if (String(o.method || 'GET').toUpperCase() !== 'GET') {
      posts.push(u);
      parte = despues;
      rota = lecturaRota;
      if (alRechazar) alRechazar(banco, banco.montada);
      return responder(rechazo[0], { error: rechazo[1] });
    }
    if (rota) return responder(500, { error: 'internal_error' });
    if (/\/oficina\/pendientes$/.test(u)) return responder(200, { pendientes: [{ id: 13, numero: 'PT-2026-013', lineas: [{}] }], firmadosLeidos: 1 });
    if (/\/admin\/partes\/13(\/oficina)?$/.test(u)) return responder(200, parte);
    if (/\/admin\/jobs\/\d+$/.test(u)) {
      return responder(200, {
        id: 79, status: 'en_curso', createdAt: '2026-09-01T09:00:00Z', titulo: 'Revisión anual',
        customer: { id: 5, name: 'Cliente de prueba' }, asignados: [], operario: null,
        albaranes: [], gastos: [], notes: '', quote: { currency: 'EUR' }, direccion: null, partes: [parte],
      });
    }
    if (/\/admin\/team|gastos/.test(u)) return responder(200, []);
    if (/\/admin\/partes/.test(u)) return responder(200, { partes: [parte] });
    return responder(200, {});
  };
  const banco = cargarDashboard(RAIZ, { red: { fetch, navigator: NAVEGADOR } });
  const w = banco.ctx.window;
  w.appUserRole = 'admin';
  w.appDocumentoSuelto = 'factura';
  const avisos = [];
  w.showToast = (t, tipo) => { avisos.push({ t: String(t), tipo: tipo || null }); };
  // El banco no lleva la cuenta del foco: se apunta quién lo pide.
  const focos = [];
  const crear = banco.ctx.document.createElement;
  banco.ctx.document.createElement = function (...a) {
    const n = crear.apply(this, a);
    n.focus = () => { focos.push(n); };
    return n;
  };
  const v = pantalla === 'oficina' ? await pintarVista(banco, 'renderPartesOficinaView', { parteId: 13 })
    : pantalla === 'fila' ? await pintarVista(banco, 'renderJobDetailView', 79)
      : await pintarVista(banco, 'renderParteDetailView', 13);
  assert.equal(v.error, null, `🔴 SUELO: la pantalla «${pantalla}» no monta (${v.error && v.error.message})`);
  await respirar();
  const c = v.contenedor;
  const todosCon = (attr) => todos(c).filter((n) => n.getAttribute && n.getAttribute(attr) !== null && n.getAttribute(attr) !== undefined);
  const uno = (attr) => todosCon(attr)[0] || null;
  const antes = { boton: uno('data-parte-emision'), confirmar: uno('data-parte-emision-confirmar'), emitir: uno('data-parte-emision-emitir') };
  assert.ok(antes.boton && antes.emitir, `🔴 CIEGO: «${pantalla}» no ofrece «+ Nueva factura»`);
  antes.boton.click();
  antes.emitir.click();
  await respirar();
  assert.equal(posts.length, 1, 'SUELO: no salió UNA petición');
  assert.ok(posts[0].endsWith('/admin/partes/13/facturar'), `SUELO: se pidió otra ruta: ${posts[0]}`);
  return { c, posts, avisos, focos, antes, uno, todosCon };
}

function elAvisoSeVe(r, pantalla) {
  const avisos = r.todosCon('data-parte-cambiado');
  assert.equal(avisos.length, 1, `🔴 «${pantalla}»: el aviso no está en la pantalla (hay ${avisos.length})`);
  assert.equal(texto(avisos[0]), AVISO, '🔴 el texto no es el firmado');
  assert.equal(avisos[0].getAttribute('role'), 'alert');
  assert.equal(avisos[0].getAttribute('tabindex'), '-1', '🔴 sin `tabindex` el aviso no puede recibir el foco');
  assert.equal(r.focos[r.focos.length - 1], avisos[0], '🔴 el foco se queda en un botón que ya no existe');
  assert.deepEqual(r.avisos, [], '🔴 además sale «Inténtalo otra vez»');
  return avisos[0];
}

function seOfreceDeNuevo(r, pantalla) {
  const boton = r.uno('data-parte-emision');
  assert.ok(boton, `🔴 «${pantalla}»: con el parte recién leído no se puede emitir`);
  assert.notEqual(boton, r.antes.boton, '🔴 el botón es el de antes: no se ha repintado');
  assert.equal(boton.hidden, false);
  assert.equal(r.uno('data-parte-emision-confirmar').hidden, true, '🔴 la confirmación sigue abierta');
}

test('SCRUM-1986h · la ficha del parte: se relee, se repinta y el aviso se ve con el foco puesto', async () => {
  const r = await emitirEn('ficha', { despues: parteCon(45, { obra: 'Cocina nueva' }) });
  const aviso = elAvisoSeVe(r, 'ficha');
  seOfreceDeNuevo(r, 'ficha');
  assert.ok(todos(r.uno('data-parte-salida-emision')).includes(aviso), '🔴 el aviso no va donde se pulsó');
});

test('SCRUM-1986h · «Partes por valorar»: el precio nuevo está a la vista y el aviso, encima', async () => {
  const r = await emitirEn('oficina');
  const aviso = elAvisoSeVe(r, 'oficina');
  seOfreceDeNuevo(r, 'oficina');
  const casillas = todos(r.c).filter((n) => n.tagName === 'INPUT');
  assert.deepEqual(casillas.map((n) => String(n.value)), ['45'], '🔴 la casilla enseña el precio de antes');
  const orden = todos(r.c);
  assert.ok(orden.indexOf(aviso) < orden.indexOf(casillas[0]), '🔴 el aviso queda debajo de los precios');
});

test('SCRUM-1986h · la fila en la ficha del trabajo: se repinta la ficha y el aviso va en la fila de ESE parte', async () => {
  const r = await emitirEn('fila');
  const aviso = elAvisoSeVe(r, 'fila');
  seOfreceDeNuevo(r, 'fila');
  const celda = r.todosCon('data-parte-fila-estado').find((n) => n.getAttribute('data-parte-fila-estado') === '13');
  assert.ok(celda && todos(celda).includes(aviso), '🔴 el aviso no está en la fila del parte');
});

test('SCRUM-1986h · si al releer el parte ya está facturado, sale el aviso y no se ofrece otra', async () => {
  const facturado = parteCon(45, { invoiceId: 77, puedeEditarPrecios: { ok: false, motivo: 'el parte ya está facturado' } });
  for (const pantalla of ['ficha', 'fila']) {
    const r = await emitirEn(pantalla, { despues: facturado });
    elAvisoSeVe(r, pantalla);
    assert.equal(r.uno('data-parte-emision'), null, `🔴 «${pantalla}»: ofrece facturar un parte facturado`);
  }
});

test('SCRUM-1986h · la ficha, si la relectura falla: el aviso sale igual y no hay forma de reintentar', async () => {
  const r = await emitirEn('ficha', { lecturaRota: true });
  elAvisoSeVe(r, 'ficha');
  assert.equal(r.antes.confirmar.hidden, true, '🔴 la confirmación sigue abierta sobre los datos viejos');
  assert.equal(r.antes.boton.hidden, true, '🔴 se puede reintentar con los datos viejos a la vista');
  assert.ok(r.c.querySelector('[data-parte-firmas]'), '🔴 la ficha se tapa con un error');
  r.antes.emitir.click();
  await respirar();
  assert.equal(r.posts.length, 1, '🔴 sale otra petición con los datos viejos');
});

test('SCRUM-1986h · «Partes por valorar», si la relectura falla: el aviso sale igual y los precios viejos se van', async () => {
  const r = await emitirEn('oficina', { lecturaRota: true });
  elAvisoSeVe(r, 'oficina');
  assert.equal(r.uno('data-parte-emision'), null, '🔴 se puede reintentar');
  assert.equal(todos(r.c).filter((n) => n.tagName === 'INPUT').length, 0, '🔴 los precios viejos siguen a la vista');
});

test('SCRUM-1986h · la fila, si la relectura falla: el aviso sale igual y no queda botón', async () => {
  const r = await emitirEn('fila', { lecturaRota: true });
  elAvisoSeVe(r, 'fila');
  assert.equal(r.uno('data-parte-emision'), null, '🔴 se puede reintentar');
});

test('SCRUM-1986h · la pieza sola, sin nadie que relea, tampoco deja reintentar', async () => {
  const banco = cargarDashboard(RAIZ, { red: { fetch: async () => responder(200, {}), navigator: NAVEGADOR } });
  const w = banco.ctx.window;
  w.appUserRole = 'admin';
  w.appDocumentoSuelto = 'factura';
  const nodo = w.parteSalidaFactura(parteCon(30), { apiRequest: async () => { throw Object.assign(new Error('x'), { code: 'parte_cambiado', status: 409 }); } });
  const de = (attr) => todos(nodo).find((n) => n.getAttribute && n.getAttribute(attr) === '13');
  de('data-parte-emision').click();
  de('data-parte-emision-emitir').click();
  await respirar();
  assert.ok(todos(nodo).some((n) => texto(n) === AVISO), '🔴 no avisa');
  assert.equal(de('data-parte-emision').hidden, true);
  assert.equal(de('data-parte-emision-confirmar').hidden, true);
});

test('SCRUM-1986h · si mientras tanto se pasó a otra pantalla, no se le pinta el parte encima', async () => {
  for (const pantalla of ['ficha', 'fila', 'oficina']) {
    let otra;
    const r = await emitirEn(pantalla, {
      // El hueco es el mismo para todas las pantallas: la siguiente lo vacía y pinta lo suyo.
      alRechazar: (banco, hueco) => { hueco.innerHTML = ''; otra = banco.mk('div'); hueco.appendChild(otra); },
    });
    assert.deepEqual(r.c.children.length, 1, `🔴 desde «${pantalla}» se pinta algo en la pantalla de otro`);
    assert.equal(r.c.firstElementChild, otra, `🔴 desde «${pantalla}» se tapa la pantalla a la que se había ido`);
  }
});

test('SCRUM-1986h · CONTROL: cualquier otro rechazo sigue como estaba, con la confirmación abierta', async () => {
  for (const rechazo of [[503, 'serie_ocupada'], [409, 'parte_ya_facturado'], [500, 'internal_error']]) {
    for (const pantalla of ['ficha', 'fila', 'oficina']) {
      const r = await emitirEn(pantalla, { rechazo });
      assert.deepEqual(r.avisos, [ERROR_DE_SIEMPRE], `🔴 ${rechazo[1]} en «${pantalla}»: cambia lo que se dice`);
      assert.equal(r.uno('data-parte-cambiado'), null, `🔴 ${rechazo[1]}: dice que el parte ha cambiado`);
      assert.equal(r.uno('data-parte-emision-emitir'), r.antes.emitir, `🔴 ${rechazo[1]}: se repinta`);
      assert.equal(r.antes.confirmar.hidden, false);
      assert.equal(r.antes.emitir.disabled, false, `🔴 ${rechazo[1]}: no se puede reintentar`);
    }
  }
});

// ── Catálogo del meta-guard (SCRUM-1387): cada pieza quitada tumba el caso que nombra `cae`. ────
export const MUTACIONES_QUE_ME_TUMBAN = [
  { fichero: 'public/dashboard/js/parteDetailView.js', de: "if (e && e.code === 'parte_cambiado') { await elParteHaCambiado(); return; }", a: '', cae: 'SCRUM-1986h · la ficha del parte: se relee, se repinta y el aviso se ve con el foco puesto' },
  { fichero: 'public/dashboard/js/parteDetailView.js', de: "if (e && e.code === 'parte_cambiado') { await", a: "if (e) { await", cae: 'SCRUM-1986h · CONTROL: cualquier otro rechazo sigue como estaba, con la confirmación abierta' },
  { fichero: 'public/dashboard/js/parteDetailView.js', de: "var elParteHaCambiado = async function () {\n      confirmar.hidden = true;", a: "var elParteHaCambiado = async function () {", cae: 'SCRUM-1986h · la ficha, si la relectura falla: el aviso sale igual y no hay forma de reintentar' },
  { fichero: 'public/dashboard/js/parteDetailView.js', de: "avisarDeQueCambio(sitio || caja);", a: "if (sitio) avisarDeQueCambio(sitio);", cae: 'SCRUM-1986h · la ficha, si la relectura falla: el aviso sale igual y no hay forma de reintentar' },
  { fichero: 'public/dashboard/js/parteDetailView.js', de: "aviso.focus({ preventScroll: true });", a: '', cae: 'SCRUM-1986h · la fila en la ficha del trabajo: se repinta la ficha y el aviso va en la fila de ESE parte' },
  { fichero: 'public/dashboard/js/parteDetailView.js', de: "if (contenedor.querySelector('[data-parte-lateral]') !== lateral) return null;", a: '', cae: 'SCRUM-1986h · si mientras tanto se pasó a otra pantalla, no se le pinta el parte encima' },
  { fichero: 'public/dashboard/js/jobDetailView.js', de: 'if (container.firstElementChild !== page) return null;', a: '', cae: 'SCRUM-1986h · si mientras tanto se pasó a otra pantalla, no se le pinta el parte encima' },
  { fichero: 'public/dashboard/js/jobDetailView.js', de: 'return container.querySelector(`[data-parte-fila-estado="${p.id}"]`) || container.firstElementChild;', a: 'return container.firstElementChild;', cae: 'SCRUM-1986h · la fila en la ficha del trabajo: se repinta la ficha y el aviso va en la fila de ESE parte' },
  { fichero: 'public/dashboard/js/parteOficinaView.js', de: "await pintarParte(parte.id, detalle, container, opts);", a: '', cae: 'SCRUM-1986h · «Partes por valorar»: el precio nuevo está a la vista y el aviso, encima' },
];
