// tests/scrum1991-firmar-desde-el-borrador.test.mjs — SCRUM-1991
//
// «Firmar aquí mismo» en el albarán en BORRADOR (decisión del fundador por botón, 8-dic 17:29Z, sobre
// DISEÑO-1984 «encadenar»). La Parte L NO cambia: `borrador → firmado` no existe. La ficha recorre las
// dos transiciones que sí existen, y en ESTE orden:
//
//   1) se abre el pad y firma el cliente — sin escribir NADA en el servidor;
//   2) al confirmar → POST /emitir (si falla, el error sube y el trazo se queda en el pad);
//   3)              → POST /firmar.
//
// Lo que este fichero fija, cada cosa con su control:
//   · el ORDEN: /emitir antes que /firmar, y ninguno antes de confirmar;
//   · cancelar el pad no escribe nada: el albarán sigue en borrador;
//   · sin líneas no se abre el pad (el /emitir sería un 409 `albaran_sin_lineas` seguro) y se dice
//     el texto firmado de SCRUM-1673;
//   · un /emitir que falla no deja subir la firma;
//   · reintentar tras un fallo de /firmar NO vuelve a emitir;
//   · CONTROL: en `emitido` el botón firma como siempre, sin pasar por /emitir.
//
// El pad se sustituye por uno que guarda sus opciones: aquí se mide el ENCADENADO de la ficha, no el
// pad (que tiene sus propios tests: SCRUM-404, 1420, 1351).
import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { montarAlmacen, porQueEstariaCiego } from './_banco-almacen-local.mjs';
import { pintarVista, todos } from './_banco-vistas.mjs';

const RAIZ = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');

// Catálogo del meta-guard (SCRUM-1387 / A3, SCRUM-1731). Medido una vez el 9-dic con la BASE en 0 caídos:
// la primera tumba 4 casos de 7 (orden, sin líneas, /emitir que falla, reintento) y la segunda, 1.
export const MUTACIONES_QUE_ME_TUMBAN = [
  { fichero: 'public/dashboard/js/albaranDetailView.js', de: "const desdeBorrador = alb.estado === 'borrador';", a: 'const desdeBorrador = false;',
    cae: 'al confirmar, /emitir ANTES que /firmar' },
  { fichero: 'public/dashboard/js/albaranDetailView.js', de: 'if (desdeBorrador && !emitidoEnEstePad) {', a: 'if (desdeBorrador) {',
    cae: 'reintentar tras un fallo de /firmar NO vuelve a emitir' },
];
const ID = 19;
const esperar = (ms) => new Promise((r) => setTimeout(r, ms));
const TEXTO_SIN_LINEAS = 'No se puede emitir un albarán sin líneas. Añade al menos una línea con lo que se ha hecho.';

/** Un servidor con estado: emitir pasa de borrador a emitido; firmar exige emitido (como la Parte L). */
function servidor({ estado = 'borrador', lineas = [{ concepto: 'Sustituir bajante', cantidad: 1, unidad: 'ud' }], falla = {} } = {}) {
  const s = { estado, lineas, falla, escrituras: [] };
  const responder = (status, data) => ({
    ok: status >= 200 && status < 300, status, statusText: String(status),
    headers: { get: () => 'application/json' },
    json: async () => data, blob: async () => ({}), text: async () => JSON.stringify(data),
  });
  s.fetch = async (url, opts) => {
    const u = String(url);
    const metodo = (opts && opts.method) || 'GET';
    if (metodo === 'GET') {
      if (/\/admin\/albaranes\/\d+\/fotos$/.test(u)) return responder(200, []);
      if (/\/admin\/albaranes\/\d+$/.test(u)) {
        return responder(200, {
          id: ID, numero: 'AB260019', estado: s.estado, fecha: '2026-12-09T08:00:00.000Z', lugarEntrega: 'Obra',
          lineas: s.lineas, customer: { name: 'Ana Ruiz' }, job: { id: 3, titulo: 'Baño', direccion: null },
          estadoFacturacion: 'sin_facturar', modoValoracion: 'SIN_VALORAR', pendientes: [], enviadoParaFirma: false,
        });
      }
      return responder(200, {});
    }
    const ruta = u.replace(/^.*\/admin\/albaranes\/\d+/, '');
    s.escrituras.push(ruta);
    if (ruta === '/emitir') {
      if (s.falla.emitir) return responder(s.falla.emitir.status, s.falla.emitir.cuerpo);
      if (!s.lineas.length) return responder(409, { error: 'albaran_sin_lineas' });
      s.estado = 'emitido';
      return responder(200, { id: ID, estado: 'emitido' });
    }
    if (ruta === '/firmar') {
      if (s.falla.firmar && s.falla.firmar.veces > 0) { s.falla.firmar.veces -= 1; return responder(500, { error: 'internal_error', message: 'Algo ha fallado.' }); }
      if (s.estado !== 'emitido') return responder(409, { error: 'invalid_transition', message: 'Firmar exige emitido.' });
      s.estado = 'firmado';
      return responder(200, { id: ID, estado: 'firmado' });
    }
    return responder(200, {});
  };
  s.navigator = { userAgent: 'banco', language: 'es-ES', onLine: true, serviceWorker: { register: async () => ({}) } };
  return s;
}

async function montar(opciones) {
  const red = servidor(opciones);
  const b = montarAlmacen(RAIZ, { dashboard: { red } });
  b.ctx.appModoEmision = 'fiscal';
  b.ctx.confirm = () => true;
  const pads = [];
  // El pad, sustituido: se queda con sus opciones (onConfirm, onClose) para que el test las llame.
  b.ctx.openSignaturePad = (opts) => { pads.push(opts); return {}; };
  if (b.ctx.window && b.ctx.window !== b.ctx) b.ctx.window.openSignaturePad = b.ctx.openSignaturePad;
  const v = await pintarVista(b, 'renderAlbaranDetailView', ID);
  await esperar(40);
  assert.equal(v.error || null, null, `🔴 SUELO: la ficha no se pinta: ${v.error && v.error.message}`);
  return { b, red, pads, cont: v.contenedor };
}

const boton = (cont, id) => todos(cont).find((n) => n && n.dataset && n.dataset.accion === id);
const textoVisible = (cont) => todos(cont)
  .filter((x) => x && x._texto && !(x.style && x.style.display === 'none')).map((x) => x._texto).join(' | ');
const FIRMA = 'data:image/png;base64,' + 'A'.repeat(400);
const DECLARACION = { firmadoPorNombre: 'Ana Ruiz' };

async function pulsarFirmar(m) {
  const b = boton(m.cont, 'btnFirmarAqui');
  assert.ok(b, '🔴 SUELO: el borrador no ofrece «Firmar aquí mismo» (SCRUM-1991): no hay encadenado que medir');
  b.click();
  await esperar(40);
}

test('SCRUM-1991 · SUELO: el banco monta la cola y el borrador ofrece «Emitir» y «Firmar aquí mismo»', async () => {
  const m = await montar();
  assert.equal(porQueEstariaCiego(m.b, RAIZ), null, '🔴 BANCO CIEGO (almacén)');
  assert.ok(boton(m.cont, 'btnEmitir'), '🔴 «Emitir» ya no está en el borrador');
  assert.ok(boton(m.cont, 'btnFirmarAqui'), '🔴 «Firmar aquí mismo» no está en el borrador');
});

test('SCRUM-1991 · 🔴 abrir el pad NO escribe nada; al confirmar, /emitir ANTES que /firmar', async () => {
  const m = await montar();
  await pulsarFirmar(m);
  assert.equal(m.pads.length, 1, '🔴 el pad no se ha abierto');
  assert.deepEqual(m.red.escrituras, [], '🔴 se ha escrito en el servidor ANTES de que el cliente firme: si se echa atrás, el albarán ya no sería borrador');
  await m.pads[0].onConfirm(FIRMA, DECLARACION);
  await esperar(40);
  assert.deepEqual(m.red.escrituras, ['/emitir', '/firmar'], '🔴 el orden no es emitir → firmar (la Parte L exige emitido para firmar)');
  assert.equal(m.red.estado, 'firmado', '🔴 el albarán no ha acabado firmado');
});

test('SCRUM-1991 · 🔴 cancelar el pad no escribe nada: el albarán sigue en borrador', async () => {
  const m = await montar();
  await pulsarFirmar(m);
  if (typeof m.pads[0].onClose === 'function') await m.pads[0].onClose();
  await esperar(20);
  assert.deepEqual(m.red.escrituras, [], '🔴 cerrar el pad sin firmar ha escrito en el servidor');
  assert.equal(m.red.estado, 'borrador');
});

test('SCRUM-1991 · 🔴 sin líneas el pad NO se abre y se dice el texto firmado (SCRUM-1673 c.21707)', async () => {
  const m = await montar({ lineas: [] });
  await pulsarFirmar(m);
  assert.equal(m.pads.length, 0, '🔴 se abre el pad para firmar un albarán sin líneas: el /emitir sería un 409 seguro y el cliente firmaría para nada');
  assert.deepEqual(m.red.escrituras, []);
  assert.ok(textoVisible(m.cont).includes(TEXTO_SIN_LINEAS), `🔴 no se dice por qué no se puede firmar: «${textoVisible(m.cont).slice(0, 200)}»`);
});

test('SCRUM-1991 · 🔴 si /emitir falla, la firma NO se sube y el error sube al pad (el trazo se queda)', async () => {
  const m = await montar({ falla: { emitir: { status: 409, cuerpo: { error: 'albaran_sin_lineas' } } } });
  await pulsarFirmar(m);
  await assert.rejects(m.pads[0].onConfirm(FIRMA, DECLARACION), (e) => {
    assert.equal(e.message, TEXTO_SIN_LINEAS, `🔴 el pad no dice el texto firmado del 409: «${e.message}»`);
    return true;
  });
  assert.deepEqual(m.red.escrituras, ['/emitir'], '🔴 tras fallar /emitir se ha intentado /firmar');
  assert.equal(m.red.estado, 'borrador');
});

test('SCRUM-1991 · 🔴 reintentar tras un fallo de /firmar NO vuelve a emitir', async () => {
  const m = await montar({ falla: { firmar: { veces: 1 } } });
  await pulsarFirmar(m);
  await assert.rejects(m.pads[0].onConfirm(FIRMA, DECLARACION));
  assert.equal(m.red.estado, 'emitido', 'CONTROL: el primer paso salió y el albarán es `emitido` (estado legítimo)');
  await m.pads[0].onConfirm(FIRMA, DECLARACION);
  await esperar(40);
  assert.deepEqual(m.red.escrituras, ['/emitir', '/firmar', '/firmar'], '🔴 el reintento vuelve a llamar a /emitir, o no reintenta la firma');
  assert.equal(m.red.estado, 'firmado');
});

test('SCRUM-1991 · CONTROL: en `emitido` «Firmar aquí mismo» firma como siempre, sin pasar por /emitir', async () => {
  const m = await montar({ estado: 'emitido' });
  await pulsarFirmar(m);
  await m.pads[0].onConfirm(FIRMA, DECLARACION);
  await esperar(40);
  assert.deepEqual(m.red.escrituras, ['/firmar'], '🔴 el albarán ya emitido pasa otra vez por /emitir');
});
