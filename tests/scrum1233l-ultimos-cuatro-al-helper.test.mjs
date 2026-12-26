// tests/scrum1233l-ultimos-cuatro-al-helper.test.mjs — SCRUM-1233l (S4)
//
// LOS CUATRO SITIOS QUE QUEDABAN decidiendo a mano qué se le enseña a una persona cuando algo falla:
// la firma, la foto y el duplicado del albarán, y «Reenviar por WhatsApp» de una factura del Trabajo.
// Este último enseñaba el código del servidor («…WhatsApp: internal_error»). Los otros tres daban por
// buena una frase en blanco: un aviso vacío. Ningún texto es nuevo.
//
// Por el camino real: la vista de verdad y el `apiRequest` de verdad contra un servidor que falla.
import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { cargarDashboard, pintarVista, todos } from './_banco-vistas.mjs';

const RAIZ = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const MOTIVO = 'El cliente no tiene teléfono.';
const FIRMA = 'No hemos podido registrar la firma';
const FOTO = 'No se pudo subir la foto.';
const GENERICO = 'No se ha podido completar la acción. Vuelve a intentarlo.';
const WHATSAPP = 'No se pudo enviar por WhatsApp.';
const TRIPA = /API \d|internal_error|Failed to fetch|desconocido/;

// Catálogo del meta-guard (SCRUM-1387): devolver cada forma vieja tumba el caso que nombra `cae`.
export const MUTACIONES_QUE_ME_TUMBAN = [
  { fichero: 'public/dashboard/js/albaranDetailView.js', de: "const detalle = mensajeParaPersona(e, '');",
    a: "const detalle = (e && e.data && e.data.message) || '';", cae: 'SCRUM-1233l · 🔴 firma del albarán: una frase en blanco no deja un paréntesis vacío' },
  { fichero: 'public/dashboard/js/albaranDetailView.js', de: "mensajeParaPersona(e, 'No se pudo subir la foto.')",
    a: "e?.data?.message || 'No se pudo subir la foto.'", cae: 'SCRUM-1233l · 🔴 foto y duplicado del albarán: sin motivo que leer, su texto de siempre' },
  { fichero: 'public/dashboard/js/albaranDetailView.js', de: "} catch (e) { setStatus('error', mensajeParaPersona(e, TEXTO_ERROR_GENERICO)); }",
    a: "} catch (e) { setStatus('error', e?.data?.message || TEXTO_ERROR_GENERICO); }", cae: 'SCRUM-1233l · 🔴 foto y duplicado del albarán: sin motivo que leer, su texto de siempre' },
  { fichero: 'public/dashboard/js/jobDetailView.js', de: "mensajeParaPersona(e, 'No se pudo enviar por WhatsApp.')",
    a: "e?.data?.message || ('No se pudo enviar por WhatsApp: ' + (e?.data?.error || 'desconocido'))", cae: 'SCRUM-1233l · 🔴 «Reenviar por WhatsApp» no enseña el código del servidor' },
];

const respuesta = (status, cuerpo) => ({
  ok: status < 400, status, statusText: String(status),
  headers: { get: () => 'application/json' },
  json: async () => cuerpo, text: async () => JSON.stringify(cuerpo), blob: async () => ({}),
});
const FALLOS = {
  codigo: async () => respuesta(500, { error: 'internal_error' }),
  sinRed: async () => { throw new TypeError('Failed to fetch'); },
  enBlanco: async () => respuesta(500, { error: 'internal_error', message: '  ' }),
  motivo: async () => respuesta(400, { error: 'x', message: MOTIVO }),
};
const esperar = (ms = 40) => new Promise((r) => setTimeout(r, ms));

/** El dashboard con un servidor que contesta los GET con `datos(url)` y falla todo lo demás con `fallo`. */
function montar(datos, fallo) {
  const llamadas = [];
  const banco = cargarDashboard(RAIZ, { red: {
    navigator: { userAgent: 'banco', language: 'es-ES', onLine: true, serviceWorker: { register: async () => ({}) } },
    fetch: async (url, o = {}) => {
      if (String(o.method || 'GET').toUpperCase() === 'GET') return respuesta(200, datos(String(url)));
      llamadas.push(String(url));
      return fallo();
    },
  } });
  banco.ctx.appModoEmision = 'fiscal';
  banco.ctx.appUserRole = 'admin';
  return { banco, llamadas };
}

/** Los avisos de error que se ven: el texto de cada nodo, tal cual (un aviso en blanco cuenta). */
const leer = (raiz) => todos(raiz).filter((n) => n && n._texto).map((n) => String(n._texto));

async function ficha(accion, fallo) {
  const { banco, llamadas } = montar((u) => (/\/admin\/albaranes\/77$/.test(u) ? {
    id: 77, numero: 'AB-77', estado: 'emitido', fecha: '2026-12-09T08:00:00.000Z', lineas: [{ concepto: 'Tubo', cantidad: 2 }],
    modoValoracion: 'SIN_VALORAR', invoiceId: null, customer: { id: 1, name: 'Ana Ruiz' }, job: { id: 5 },
  } : []), fallo);
  const { ctx } = banco;
  ctx.fotoParaGuardar = async () => 'data:image/jpeg;base64,/9j/AAAA'; // la reducción tiene su propio test (2045b)
  let selector = null;
  const crear = ctx.document.createElement.bind(ctx.document);
  ctx.document.createElement = (tag) => {
    const n = crear(tag);
    if (String(tag).toLowerCase() === 'input') selector = n;
    return n;
  };
  const v = await pintarVista(banco, 'renderAlbaranDetailView', 77);
  assert.ok(!v.error, `🔴 SUELO: la ficha no se pinta: ${v.error && v.error.message}`);
  todos(v.contenedor).find((n) => String(n.className || '').includes('overflow-trigger')).click();
  await esperar();
  const boton = todos(ctx.document.body).find((n) => n.tagName === 'BUTTON' && n.dataset && n.dataset.accion === accion);
  assert.ok(boton, `🔴 CIEGO: la ficha no ofrece ${accion}`);
  selector = null;
  boton.click();
  await esperar();
  if (accion === 'btnFoto') {
    assert.ok(selector && selector.type === 'file', '🔴 CIEGO: «Añadir foto» no abre el selector');
    selector.files = [{ name: 'IMG.jpg', type: 'image/jpeg', size: 10 }];
    selector.disparar('change');
    await esperar();
  }
  assert.equal(llamadas.length, 1, `🔴 CIEGO: ${accion} no llamó al servidor una vez (${llamadas})`);
  return leer(ctx.document.body);
}

async function reenviarFactura(fallo) {
  const { banco, llamadas } = montar(() => ({
    id: 1863, status: 'en_curso', createdAt: '2026-11-20T09:00:00Z', titulo: 'Caldera',
    customer: { id: 5, name: 'Cliente Ejemplo', phone: '34000000001', mobile: null },
    asignados: [], operario: null, gastos: [], notes: '', albaranes: [], partes: [],
    quote: null, direccion: null, totalAceptado: 100, totalCobrado: 0, estadoCobro: 'Pendiente', tipoOperacion: 'OPERACIONES_SUELTAS',
    invoices: [{
      id: 863, number: 'F-2026-1863', status: 'pending', type: 'F1', total: 100, currency: 'EUR',
      createdAt: '2026-11-21T10:00:00.000Z', paidAt: null, chargeId: 1863, payToken: 'tok-1863',
      stageLabel: null, rectifiesId: null, envioDocumento: null, estadoDelCobro: 'pending',
    }],
  }), fallo);
  const { ctx } = banco;
  ctx.confirmarEnvio = async () => true; // la pregunta tiene su propio test (1907b)
  const v = await pintarVista(banco, 'renderJobDetailView', 1863);
  assert.ok(!v.error, `🔴 SUELO: la ficha del trabajo no monta: ${v.error && v.error.message}`);
  const acts = todos(ctx.document.body).find((n) => String(n.className || '').split(/\s+/).includes('jobdet-inv-actions'));
  assert.ok(acts, '🔴 CIEGO: no encuentro las acciones de la factura');
  todos(acts).find((n) => String(n.className || '').includes('overflow-trigger')).click();
  await esperar();
  const boton = todos(ctx.document.body).find((n) => n.tagName === 'BUTTON' && String(n.textContent).trim() === 'Reenviar por WhatsApp');
  assert.ok(boton, '🔴 CIEGO: la factura no ofrece «Reenviar por WhatsApp»');
  boton.click();
  await esperar();
  assert.ok(llamadas.length === 1 && llamadas[0].endsWith('/resend-whatsapp'), `🔴 CIEGO: no llamó a resend-whatsapp (${llamadas})`);
  assert.equal(boton.disabled, false, '🔴 tras el fallo el botón se queda muerto');
  assert.equal(String(boton.textContent).trim(), 'Reenviar por WhatsApp', '🔴 el botón se queda en «Enviando…»');
  return leer(ctx.document.body);
}

test('SCRUM-1233l · 🔴 firma del albarán: una frase en blanco no deja un paréntesis vacío', async () => {
  const { banco } = montar(() => ({}), FALLOS.codigo);
  const falla = async (fallo) => {
    const otro = montar(() => ({}), fallo).banco;
    try { await otro.ctx.apiRequest('/admin/albaranes/77/firmar', { method: 'POST' }); } catch (e) { return e; }
    return assert.fail('🔴 CIEGO: la petición no falló');
  };
  const dice = async (fallo) => banco.ctx.mensajeDeFalloAlFirmar(await falla(fallo));
  assert.equal(await dice(FALLOS.enBlanco), FIRMA);
  assert.equal(await dice(FALLOS.codigo), FIRMA);
  assert.equal(await dice(FALLOS.motivo), `${FIRMA} (${MOTIVO})`, '🔴 se ha perdido el motivo del servidor');
});

test('SCRUM-1233l · 🔴 foto y duplicado del albarán: sin motivo que leer, su texto de siempre', async () => {
  for (const [accion, texto] of [['btnFoto', FOTO], ['btnDuplicar', GENERICO]]) {
    for (const caso of ['codigo', 'sinRed', 'enBlanco']) {
      const visto = await ficha(accion, FALLOS[caso]);
      assert.ok(visto.some((t) => t.includes(texto)), `🔴 ${accion}, ${caso}: no se lee «${texto}»: ${visto.join(' | ')}`);
      assert.doesNotMatch(visto.join(' | '), TRIPA, `🔴 ${accion}, ${caso}: se lee la tripa del sistema`);
    }
    const visto = await ficha(accion, FALLOS.motivo);
    assert.ok(visto.some((t) => t.includes(MOTIVO)), `🔴 ${accion}: se ha perdido el motivo del servidor`);
    assert.ok(!visto.some((t) => t.includes(texto)), `🔴 ${accion}: tapa el motivo con el texto de respaldo`);
  }
});

test('SCRUM-1233l · 🔴 «Reenviar por WhatsApp» no enseña el código del servidor', async () => {
  for (const caso of ['codigo', 'sinRed', 'enBlanco']) {
    const visto = await reenviarFactura(FALLOS[caso]);
    assert.ok(visto.some((t) => t.includes(WHATSAPP)), `🔴 ${caso}: no se lee «${WHATSAPP}»: ${visto.join(' | ')}`);
    assert.doesNotMatch(visto.join(' | '), TRIPA, `🔴 ${caso}: se lee la tripa del sistema`);
  }
  const visto = await reenviarFactura(FALLOS.motivo);
  assert.ok(visto.some((t) => t.includes(MOTIVO)), '🔴 se ha perdido el motivo del servidor');
  assert.ok(!visto.some((t) => t.includes(WHATSAPP)), '🔴 tapa el motivo con el texto de respaldo');
});
