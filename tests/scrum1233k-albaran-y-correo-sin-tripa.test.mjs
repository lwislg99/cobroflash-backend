// tests/scrum1233k-albaran-y-correo-sin-tripa.test.mjs — SCRUM-1233k (S4)
//
// CINCO SITIOS LE ENSEÑABAN A UNA PERSONA LA TRIPA DEL SISTEMA («API 500: internal_error», «Failed to
// fetch») cuando el servidor no mandaba motivo: cuatro acciones de la ficha del albarán y el correo de la
// barra de fallo de WhatsApp. Textos firmados en SCRUM-1656 c.24236. Con motivo, se ve como siempre.
//
// Por el camino real: la ficha de verdad y el `apiRequest` de verdad contra un servidor que falla.
import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { cargarDashboard, pintarVista, todos } from './_banco-vistas.mjs';
import { montarAlmacen } from './_banco-almacen-local.mjs';

const RAIZ = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const GENERICO = 'No se ha podido completar la acción. Vuelve a intentarlo.';
const NO_SE_SABE = 'Este envío todavía no está confirmado. Espera unos minutos y vuelve a mirar.';
const CORREO = 'No se pudo enviar el email. Puedes reintentarlo.';
const MOTIVO = 'El cliente no tiene teléfono.';

// Catálogo del meta-guard (SCRUM-1387): devolver la forma cruda tumba el caso que nombra `cae`.
export const MUTACIONES_QUE_ME_TUMBAN = [
  { fichero: 'public/dashboard/js/albaranDetailView.js', de: "sinLineas || mensajeParaPersona(e, TEXTO_ERROR_GENERICO)", a: "sinLineas || e?.data?.message || e.message",
    cae: 'SCRUM-1233k · 🔴 ficha del albarán: sin motivo del servidor, las cuatro acciones dicen el texto firmado' },
  { fichero: 'public/dashboard/js/albaranDetailView.js', de: "          : mensajeParaPersona(e, TEXTO_ERROR_GENERICO));", a: "          : (e?.data?.message || e.message));",
    cae: 'SCRUM-1233k · 🔴 ficha del albarán: sin motivo del servidor, las cuatro acciones dicen el texto firmado' },
  { fichero: 'public/dashboard/js/api.js', de: "motivo ? 'Email falló: ' + motivo : TEXTO_CORREO_NO_SALIO", a: "'Email falló: ' + (motivo || e.message)",
    cae: 'SCRUM-1233k · 🔴 correo: sin motivo, el texto firmado y sin prefijo; con motivo, como siempre' },
];

const respirar = async (n = 60) => { for (let i = 0; i < n; i++) await new Promise((r) => setImmediate(r)); };
const respuesta = (status, cuerpo) => ({
  ok: status < 400, status, statusText: String(status),
  headers: { get: () => 'application/json' },
  json: async () => cuerpo, text: async () => JSON.stringify(cuerpo), blob: async () => ({}),
});

/** Las cuatro acciones que fallan: su botón, su ruta y el estado del albarán en el que se ofrece. */
const ACCIONES = [
  { id: 'btnEmitir', ruta: '/emitir', estado: 'borrador' },
  { id: 'btnEnviarFirmar', ruta: '/enviar-para-firmar', estado: 'emitido' },
  { id: 'btnConvertirFactura', ruta: '/convertir-en-factura', estado: 'firmado' },
  { id: 'btnWhatsApp', ruta: '/enviar-whatsapp', estado: 'firmado' },
];

/** Monta la ficha, pulsa la acción contra un servidor que falla con `fallo()` y devuelve lo que se lee. */
async function pulsar(accion, fallo) {
  const llamadas = [];
  const red = {
    navigator: { userAgent: 'banco', language: 'es-ES', onLine: true, serviceWorker: { register: async () => ({}) } },
    fetch: async (url, opts = {}) => {
      const u = String(url);
      if (String(opts.method || 'GET').toUpperCase() !== 'GET') { llamadas.push(u); return fallo(); }
      if (/\/fotos$/.test(u)) return respuesta(200, []);
      if (/\/admin\/albaranes\/\d+$/.test(u)) {
        return respuesta(200, {
          id: 19, numero: 'AB260019', estado: accion.estado, fecha: '2026-12-09T08:00:00.000Z', lugarEntrega: 'Obra',
          lineas: [{ concepto: 'Sustituir bajante', cantidad: 1, unidad: 'ud' }], quote: { id: 4 },
          customer: { name: 'Ana Ruiz', puedeRecibirWhatsApp: true }, job: { id: 3, titulo: 'Baño', direccion: null },
          estadoFacturacion: 'sin_facturar', modoValoracion: 'SIN_VALORAR', pendientes: [], enviadoParaFirma: false,
        });
      }
      return respuesta(200, {});
    },
  };
  const b = montarAlmacen(RAIZ, { dashboard: { red } });
  b.ctx.appModoEmision = 'fiscal';
  b.ctx.confirmarEmision = async () => true; // SCRUM-1748 · la pregunta tiene su propio test
  b.ctx.confirmarEnvio = async () => true; // SCRUM-2169 · ídem, los dos WhatsApp de la ficha
  const v = await pintarVista(b, 'renderAlbaranDetailView', 19);
  await new Promise((r) => setTimeout(r, 40));
  assert.equal(v.error || null, null, `🔴 SUELO: la ficha no se pinta (${v.error && v.error.message})`);
  const boton = todos(v.contenedor).find((n) => n && n.dataset && n.dataset.accion === accion.id);
  assert.ok(boton, `🔴 CIEGO: la ficha en «${accion.estado}» no ofrece ${accion.id}`);
  boton.click();
  await respirar();
  assert.ok(llamadas.length === 1 && llamadas[0].endsWith(accion.ruta), `🔴 CIEGO: ${accion.id} no llamó a ${accion.ruta} (${llamadas})`);
  return todos(v.contenedor).filter((x) => x && x._texto).map((x) => String(x._texto)).join(' | ');
}

test('SCRUM-1233k · 🔴 ficha del albarán: sin motivo del servidor, las cuatro acciones dicen el texto firmado', async () => {
  for (const accion of ACCIONES) {
    for (const [caso, fallo] of [
      ['500 sin motivo', async () => respuesta(500, { error: 'internal_error' })],
      ['sin red', async () => { throw new TypeError('Failed to fetch'); }],
    ]) {
      const texto = await pulsar(accion, fallo);
      // Un envío sin red o con un 5xx sin motivo pudo salir. Lo decidió el fundador, 28-dic-2026 (SCRUM-2202g): «sí, que la ficha del albarán también diga que no sabe si el envío ha salido cuando el servidor falla sin explicarlo, cambia esas dos pruebas y súbelo».
      const esperado = /^\/enviar-/.test(accion.ruta) ? NO_SE_SABE : GENERICO;
      assert.ok(texto.includes(esperado), `🔴 ${accion.id}, ${caso}: no dice el texto firmado. Se lee: ${texto}`);
      assert.doesNotMatch(texto, /API \d|internal_error|Failed to fetch/, `🔴 ${accion.id}, ${caso}: se lee la tripa del sistema`);
    }
  }
});

test('SCRUM-1233k · CONTROL: con motivo del servidor, las cuatro acciones lo siguen enseñando tal cual', async () => {
  for (const accion of ACCIONES) {
    const texto = await pulsar(accion, async () => respuesta(409, { error: 'x', message: MOTIVO }));
    assert.ok(texto.includes(MOTIVO), `🔴 ${accion.id}: se ha perdido el motivo del servidor. Se lee: ${texto}`);
    assert.ok(!texto.includes(GENERICO), `🔴 ${accion.id}: tapa el motivo con el texto genérico`);
  }
});

test('SCRUM-1233k · CONTROL: lo que iba delante sigue delante (albarán sin líneas; motivos de la conversión)', async () => {
  const sinLineas = await pulsar(ACCIONES[0], async () => respuesta(409, { error: 'albaran_sin_lineas' }));
  assert.ok(sinLineas.includes('No se puede emitir un albarán sin líneas.'), `🔴 se perdió el texto de SCRUM-1673: ${sinLineas}`);
  const motivos = await pulsar(ACCIONES[2], async () => respuesta(409, { error: 'x', motivos: ['Falta el presupuesto', 'Sin líneas'] }));
  assert.ok(motivos.includes('Falta el presupuesto · Sin líneas'), `🔴 se perdieron los motivos del 409: ${motivos}`);
});

test('SCRUM-1233k · 🔴 correo: sin motivo, el texto firmado y sin prefijo; con motivo, como siempre', async () => {
  const correo = async (onEmail) => {
    const { ctx } = cargarDashboard(RAIZ);
    const avisos = [];
    ctx.showToast = (t, tipo) => avisos.push([t, tipo]);
    const barra = ctx.waFallbackBar({ onEmail });
    const boton = todos(barra).find((n) => n.tagName === 'BUTTON' && /Enviar por email/.test(String(n.textContent)));
    assert.ok(boton, '🔴 CIEGO: la barra no pinta «Enviar por email»');
    boton.click();
    await respirar();
    assert.equal(boton.disabled, false, '🔴 tras el fallo, el botón se queda muerto: no se puede reintentar');
    return JSON.parse(JSON.stringify(avisos));
  };
  assert.deepEqual(await correo(async () => { throw new Error('API 500: internal_error'); }), [[CORREO, 'error']]);
  assert.deepEqual(await correo(async () => { throw new TypeError('Failed to fetch'); }), [[CORREO, 'error']]);
  assert.deepEqual(await correo(async () => ({ ok: true, sent: false })), [[CORREO, 'error']], '🔴 200 con sent:false y sin motivo');
  assert.deepEqual(await correo(async () => ({ ok: true, sent: false, message: MOTIVO })), [['Email falló: ' + MOTIVO, 'error']]);
});
