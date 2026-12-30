// tests/scrum1762bu-la-copia-que-no-llego.test.mjs — SCRUM-1762bu
//
// El cliente firma en remoto, su copia no sale (por ejemplo, por el máximo de mensajes de ese día) y el profesional no se
// enteraba. La ficha del albarán lo dice, leyéndolo de `whatsapp_messages`, hasta que una copia salga.
//
// La app REAL por HTTP con un doble de datos que HONRA el `where`, y la ficha en el banco de vistas. Nada sale a la red.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import net from 'node:net';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { montarAppReal, bancoDePrisma, sesionesDe } from './_banco-camino-real.mjs';
import { cargarDashboard, pintarVista, todos } from './_banco-vistas.mjs';

// ── LA RED, CORTADA ── cualquier conexión que no sea a este equipo falla y queda apuntada.
const fuera = [];
const conectar = net.Socket.prototype.connect;
net.Socket.prototype.connect = function (...args) {
  const o = Array.isArray(args[0]) ? args[0][0] : args[0];
  const host = o && typeof o === 'object' ? (o.host || 'localhost') : 'localhost';
  if (!['127.0.0.1', '::1', 'localhost'].includes(host)) {
    fuera.push(host);
    process.nextTick(() => this.destroy(new Error('RED CORTADA')));
    return this;
  }
  return conectar.apply(this, args);
};

const app = await montarAppReal();
after(() => { net.Socket.prototype.connect = conectar; return app.cerrar(); });

const RAIZ = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const TOPE = 'La copia firmada no le llegó a tu cliente: ese día ya había recibido el máximo de mensajes. Envíasela por WhatsApp o descarga el PDF.';
const OTRO = 'El cliente todavía no tiene su copia. Envíasela por WhatsApp.';
const SIN_WHATSAPP = 'No podemos enviarle la copia por WhatsApp a este cliente. Descarga el PDF para dársela.';
const NO_SE_SABE = 'No hemos podido comprobar si tu cliente tiene su copia firmada. Vuelve a abrir el albarán.';

export const MUTACIONES_QUE_ME_TUMBAN = [
  { fichero: 'src/modules/jobs/domain/copiaFirmada.ts', de: "if (albaran.estado !== 'firmado') return null;", a: '', cae: 'SCRUM-1762bu · sin firmar no hay copia: ni se consulta ni se dice nada' },
  { fichero: 'src/modules/jobs/domain/copiaFirmada.ts', de: "status: { in: ['sent', 'delivered', 'read'] },", a: "status: { in: ['delivered', 'read'] },", cae: 'SCRUM-1762bu · una copia que salió quita el aviso, sea anterior o posterior al fallo' },
  { fichero: 'src/modules/jobs/domain/copiaFirmada.ts', de: "if (salio) return { estado: 'salio', motivo: null };", a: '', cae: 'SCRUM-1762bu · una copia que salió quita el aviso, sea anterior o posterior al fallo' },
  { fichero: 'src/modules/jobs/domain/copiaFirmada.ts', de: "albaran.id, templateName: WA_TEMPLATES.albaranFirmado,\n        status", a: "albaran.id,\n        status", cae: 'SCRUM-1762bu · el WhatsApp «para firmar», otro albarán y otro comercio no cuentan' },
  { fichero: 'src/modules/jobs/domain/copiaFirmada.ts', de: "merchantId, relatedType: 'albaran', relatedId: albaran.id, templateName", a: "relatedType: 'albaran', relatedId: albaran.id, templateName", cae: 'SCRUM-1762bu · el WhatsApp «para firmar», otro albarán y otro comercio no cuentan' },
  { fichero: 'src/modules/jobs/domain/copiaFirmada.ts', de: "merchantId, relatedType: 'albaran', relatedId: albaran.id,\n        // La puerta", a: "relatedType: 'albaran', relatedId: albaran.id,\n        // La puerta", cae: 'SCRUM-1762bu · el WhatsApp «para firmar», otro albarán y otro comercio no cuentan' },
  { fichero: 'src/modules/jobs/domain/copiaFirmada.ts', de: "{ templateName: null, type: 'template' }", a: '{ templateName: null }', cae: 'SCRUM-1762bu · el WhatsApp «para firmar», otro albarán y otro comercio no cuentan' },
  { fichero: 'src/modules/jobs/domain/copiaFirmada.ts', de: ", { templateName: null, type: 'template' }", a: '', cae: 'SCRUM-1762bu · el servidor dice por qué no salió la copia' },
  { fichero: 'src/modules/jobs/domain/copiaFirmada.ts', de: "ultima.error === 'customer_daily_cap' ? 'tope_del_cliente' : 'otro'", a: "ultima.error?.endsWith('daily_cap') ? 'tope_del_cliente' : 'otro'", cae: 'SCRUM-1762bu · el servidor dice por qué no salió la copia' },
  { fichero: 'src/modules/jobs/domain/copiaFirmada.ts', de: "return { estado: 'no_se_pudo_leer', motivo: null };", a: "return { estado: 'sin_rastro', motivo: null };", cae: 'SCRUM-1762bu · no poder leer no es «no hay nada»' },
  { fichero: 'public/dashboard/js/albaranDetailView.js', de: "if (estado !== 'firmado' || !copiaFirmada) return null;", a: 'if (!copiaFirmada) return null;', cae: 'SCRUM-1762bu · la ficha calla si la copia salió, si no hay rastro o si no está firmado' },
  { fichero: 'public/dashboard/js/albaranDetailView.js', de: "if (copiaFirmada.estado !== 'fallo') return null;", a: '', cae: 'SCRUM-1762bu · la ficha calla si la copia salió, si no hay rastro o si no está firmado' },
  { fichero: 'public/dashboard/js/albaranDetailView.js', de: " && copiaFirmada.motivo === 'tope_del_cliente'", a: '', cae: 'SCRUM-1762bu · la ficha avisa con el texto de cada caso' },
  { fichero: 'public/dashboard/js/albaranDetailView.js', de: "if (copiaFirmada.estado === 'no_se_pudo_leer') return", a: 'if (false) return', cae: 'SCRUM-1762bu · la ficha avisa con el texto de cada caso' },
  { fichero: 'public/dashboard/js/albaranDetailView.js', de: "(opciones.copiaRecienEnviada === true ? null : avisoDeLaCopiaFirmada(deLaCopia))", a: 'avisoDeLaCopiaFirmada(deLaCopia)', cae: 'SCRUM-1762bu · recién enviada con éxito, el aviso se va aunque su fila no esté escrita todavía' },
];

// ── EL SERVIDOR ──────────────────────────────────────────────────────────────────────────────
const M = 62;
const ses = sesionesDe(M, { id: 9, role: 'tecnico', merchantId: M });
const FIRMADO = 'albaran_firmado_es';
const ALBARAN = {
  id: 7, merchantId: M, jobId: 70, numero: 'AB260007', fecha: new Date('2026-12-30T00:00:00Z'), modoValoracion: 'SIN_VALORAR',
  lineas: [], estado: 'firmado', version: 1, firmadoAt: new Date('2026-12-30T09:00:00Z'), notas: null, invoiceId: null,
  firmaToken: 'f'.repeat(32), enviadoParaFirmaAt: null,
};
let n = 0;
const wa = (extra) => ({
  id: ++n, merchantId: M, relatedType: 'albaran', relatedId: 7, type: 'template', templateName: FIRMADO, status: 'failed', error: null,
  toPhone: '34000000001', createdAt: new Date(1e12 + n * 1000), updatedAt: new Date(1e12 + n * 1000), ...extra,
});
const casa = (f, where) => Object.entries(where).every(([k, v]) => (k === 'OR' ? v.some((w) => casa(f, w))
  : (v && Array.isArray(v.in) ? v.in.includes(f[k]) : f[k] === v)));

async function detalle({ filas = [], estado = 'firmado', rota = false, rol = 'PROPIETARIO' } = {}) {
  const lecturas = [];
  const banco = bancoDePrisma();
  banco.programar({
    authSession: ses.tabla,
    merchant: { findUnique: async () => ({ ...ses.merchant, country: 'ES', email: 'qa62@test.local', flags: null }) },
    albaran: { findFirst: async () => ({ ...ALBARAN, estado }) },
    job: { findFirst: async () => ({ id: 70, titulo: 'T', direccion: null, customerId: null, quoteId: null, operarioId: 9, assignedUserId: 9, assignees: [{ teamMemberId: 9 }] }) },
    whatsAppMessage: {
      findFirst: async (a) => {
        lecturas.push(a);
        if (rota) throw new Error('conexión perdida');
        return filas.filter((f) => casa(f, a.where)).sort((x, y) => (y.createdAt - x.createdAt) || (y.id - x.id))[0] ?? null;
      },
    },
  });
  const r = await app.pedir('/admin/albaranes/7', { token: ses[rol] });
  assert.equal(r.status, 200, `🔴 SUELO: ${r.status} ${r.texto?.slice(0, 200)}`);
  assert.ok('copiaFirmada' in r.json, '🔴 el detalle no dice cómo acabó la copia firmada');
  assert.deepEqual(banco.escrituras.filter((e) => e.modelo === 'whatsAppMessage'), [], '🔴 leer la ficha ha escrito un mensaje');
  return { copia: r.json.copiaFirmada, lecturas };
}

test('SCRUM-1762bu · CONTROL: la red está cortada de verdad', async () => {
  const antes = fuera.length;
  await assert.rejects(fetch('http://192.0.2.1/'), (e) => /RED CORTADA/.test(String(e.cause?.message)));
  assert.equal(fuera.length, antes + 1);
  fuera.length = 0;
});

test('SCRUM-1762bu · el servidor dice por qué no salió la copia', async () => {
  for (const [fila, motivo] of [
    [{ error: 'customer_daily_cap' }, 'tope_del_cliente'],
    [{ error: 'daily_cap' }, 'otro'],
    [{ error: '131026', waMessageId: 'wamid.X' }, 'otro'],
    [{ error: 'interruptor', templateName: null }, 'otro'],
  ]) {
    assert.deepEqual((await detalle({ filas: [wa(fila)] })).copia, { estado: 'fallo', motivo }, `🔴 ${JSON.stringify(fila)}`);
  }
  // Manda el último intento.
  const { copia } = await detalle({ filas: [wa({ error: 'customer_daily_cap' }), wa({ error: 'not_configured' })] });
  assert.deepEqual(copia, { estado: 'fallo', motivo: 'otro' });
});

test('SCRUM-1762bu · una copia que salió quita el aviso, sea anterior o posterior al fallo', async () => {
  for (const status of ['sent', 'delivered', 'read']) {
    assert.deepEqual((await detalle({ filas: [wa({ error: 'customer_daily_cap' }), wa({ status })] })).copia, { estado: 'salio', motivo: null });
    assert.deepEqual((await detalle({ filas: [wa({ status }), wa({ error: 'customer_daily_cap' })] })).copia, { estado: 'salio', motivo: null });
  }
});

test('SCRUM-1762bu · el WhatsApp «para firmar», otro albarán y otro comercio no cuentan', async () => {
  const fallo = wa({ error: 'customer_daily_cap' });
  const ajenas = [{ templateName: 'albaran_para_firmar_es' }, { relatedId: 8 }, { merchantId: M + 1 }];
  for (const a of ajenas) {
    assert.equal((await detalle({ filas: [fallo, wa({ status: 'delivered', ...a })] })).copia.estado, 'fallo', `🔴 cuenta como copia: ${JSON.stringify(a)}`);
    assert.equal((await detalle({ filas: [wa({ error: 'customer_daily_cap', ...a })] })).copia.estado, 'sin_rastro', `🔴 cuenta como fallo: ${JSON.stringify(a)}`);
  }
  assert.equal((await detalle({ filas: [wa({ type: 'service', templateName: null, error: 'interruptor' })] })).copia.estado, 'sin_rastro');
});

test('SCRUM-1762bu · sin firmar no hay copia: ni se consulta ni se dice nada', async () => {
  for (const estado of ['borrador', 'emitido']) {
    const { copia, lecturas } = await detalle({ estado, filas: [wa({ error: 'customer_daily_cap' })] });
    assert.equal(copia, null);
    assert.equal(lecturas.length, 0);
  }
  assert.deepEqual((await detalle()).copia, { estado: 'sin_rastro', motivo: null }, 'sin fila (cliente sin teléfono) no se inventa un fallo');
  assert.deepEqual((await detalle({ filas: [wa({ status: 'queued' })] })).copia, { estado: 'sin_rastro', motivo: null });
});

test('SCRUM-1762bu · no poder leer no es «no hay nada»', async () => {
  assert.deepEqual((await detalle({ rota: true, filas: [wa({ status: 'sent' })] })).copia, { estado: 'no_se_pudo_leer', motivo: null });
});

test('SCRUM-1762bu · el operario del trabajo lo recibe igual: el botón de enviar la copia ya lo tiene', async () => {
  assert.deepEqual((await detalle({ rol: 'TECNICO', filas: [wa({ error: 'customer_daily_cap' })] })).copia, { estado: 'fallo', motivo: 'tope_del_cliente' });
});

// ── LA FICHA ─────────────────────────────────────────────────────────────────────────────────
const FICHA = Object.freeze({
  id: 46, numero: 'AB260046', estado: 'firmado', modoValoracion: 'SIN_VALORAR', estadoFacturacion: 'sin_facturar', quote: null, invoiceId: null,
  job: { id: 76, titulo: 'Trabajo QA', direccion: null }, customer: { id: 3, name: 'Cliente QA', puedeRecibirWhatsApp: true },
  pendientes: [], lineas: [{ concepto: 'Tubería', cantidad: 2 }], enviadoParaFirma: false, firmaToken: null,
});
const TEXTOS = [TOPE, OTRO, SIN_WHATSAPP, NO_SE_SABE];

async function ficha(cambios, opciones = {}, { rol = 'admin', alEnviar } = {}) {
  const alb = { ...FICHA, ...cambios };
  const resp = (data) => ({ ok: true, status: 200, statusText: '200', headers: { get: () => 'application/json' }, json: async () => data, blob: async () => ({}), text: async () => JSON.stringify(data) });
  const pedidas = [];
  const banco = cargarDashboard(RAIZ, { rol, red: {
    fetch: async (url, o) => {
      pedidas.push(`${(o && o.method) || 'GET'} ${url}`);
      if (/\/enviar-whatsapp$/.test(String(url))) return resp(alEnviar);
      return resp(/\/admin\/albaranes\/46$/.test(String(url)) ? alb : []);
    },
    navigator: { userAgent: 'banco', language: 'es-ES', onLine: true, serviceWorker: { register: async () => ({}) } },
  } });
  banco.ctx.appModoEmision = 'fiscal';
  const v = await pintarVista(banco, 'renderAlbaranDetailView', 46, opciones);
  assert.ok(!v.error, `🔴 SUELO: la ficha no se pinta: ${v.error && v.error.message}`);
  const avisos = () => todos(v.contenedor).filter((x) => TEXTOS.includes(x.textContent) && /(^|\s)alert(\s|$)/.test(x.className || '')).map((x) => [x.className, x.textContent]);
  return { v, banco, avisos, pedidas };
}
const fallo = (motivo) => ({ copiaFirmada: { estado: 'fallo', motivo } });

test('SCRUM-1762bu · la ficha avisa con el texto de cada caso', async () => {
  for (const rol of ['admin', 'tecnico']) {
    assert.deepEqual((await ficha(fallo('tope_del_cliente'), {}, { rol })).avisos(), [['alert warning', TOPE]]);
    assert.deepEqual((await ficha(fallo('otro'), {}, { rol })).avisos(), [['alert warning', OTRO]]);
  }
  const sinCanal = { customer: { ...FICHA.customer, puedeRecibirWhatsApp: false } };
  assert.deepEqual((await ficha({ ...fallo('tope_del_cliente'), ...sinCanal })).avisos(), [['alert warning', SIN_WHATSAPP]], '🔴 manda a pulsar un botón que no está');
  assert.deepEqual((await ficha({ copiaFirmada: { estado: 'no_se_pudo_leer', motivo: null } })).avisos(), [['alert info', NO_SE_SABE]]);
  // Recién firmado en el pad manda el recordatorio de siempre, y uno solo.
  assert.deepEqual((await ficha(fallo('tope_del_cliente'), { recienFirmadoEnElPad: true })).avisos(), [['alert info', OTRO]]);
});

test('SCRUM-1762bu · la ficha calla si la copia salió, si no hay rastro o si no está firmado', async () => {
  for (const c of [{ copiaFirmada: { estado: 'salio', motivo: null } }, { copiaFirmada: { estado: 'sin_rastro', motivo: null } }, { copiaFirmada: null }, {},
    { estado: 'emitido', copiaFirmada: { estado: 'no_se_pudo_leer', motivo: null } }]) {
    assert.deepEqual((await ficha(c)).avisos(), [], `🔴 avisa con ${JSON.stringify(c)}`);
  }
});

test('SCRUM-1762bu · recién enviada con éxito, el aviso se va aunque su fila no esté escrita todavía', async () => {
  for (const [sent, quedan] of [[true, 0], [false, 1]]) {
    const f = await ficha(fallo('tope_del_cliente'), {}, { alEnviar: sent ? { ok: true, sent } : { ok: true, sent, reason: 'whatsapp_send_failed', message: 'No salió.' } });
    f.banco.ctx.confirmarEnvio = async () => true;
    assert.equal(f.avisos().length, 1);
    const boton = todos(f.v.contenedor).find((x) => x.tagName === 'BUTTON' && x.dataset.accion === 'btnWhatsApp');
    assert.ok(boton && boton.click() >= 1, '🔴 CIEGO: no está «Enviar por WhatsApp»');
    for (let i = 0; i < 40; i++) await new Promise((r) => setImmediate(r));
    assert.equal(f.pedidas.filter((p) => /^POST .*enviar-whatsapp$/.test(p)).length, 1, '🔴 CIEGO: el envío no llegó a pedirse');
    assert.equal(f.avisos().length, quedan, `🔴 con sent=${sent}`);
  }
});

test('SCRUM-1762bu · nada de lo anterior ha intentado salir a la red', () => {
  assert.deepEqual(fuera, []);
});
