// tests/scrum1233n-parte-error-legible.test.mjs — SCRUM-1233 · «Enviar por WhatsApp» del parte no enseña la tripa
//
// Al fallar el envío se leía «API 500: internal_error» o «Failed to fetch». Un corte puede llegar DESPUÉS de salir el
// mensaje, así que tampoco vale decir que no se ha enviado: se dice que no está confirmado, con la frase que el
// servidor ya usa para este envío. La vista es la REAL, con los scripts del panel. No sale nada a Meta.
import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { cargarDashboard } from './_banco-vistas.mjs';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SIN_CONFIRMAR = 'Este envío todavía no está confirmado. Espera unos minutos y vuelve a mirar.';
const esperar = (ms) => new Promise((r) => setTimeout(r, ms));

export const MUTACIONES_QUE_ME_TUMBAN = [
  { fichero: 'public/dashboard/js/parteDetailView.js', de: 'decir(window.mensajeParaPersona(e, TEXTOS.envioSinConfirmar));', a: "decir((e && e.data && e.data.message) || (e && e.message) || '');",
    cae: 'SCRUM-1233n · sin frase del servidor, el envío no está confirmado: ni tripa, ni «no se ha enviado»' },
  { fichero: 'public/dashboard/js/parteDetailView.js', de: 'decir(window.mensajeParaPersona(e, TEXTOS.envioSinConfirmar));', a: 'decir(TEXTOS.envioSinConfirmar);',
    cae: 'SCRUM-1233n · la frase del servidor se lee entera' },
  { fichero: 'public/dashboard/js/parteDetailView.js', de: 'decir(window.mensajeParaPersona({ data: d }, TEXTOS.envioSinConfirmar));', a: 'decir(d.message);',
    cae: 'SCRUM-1233n · sin frase del servidor, el envío no está confirmado: ni tripa, ni «no se ha enviado»' },
];

const PARTE = {
  id: 13, jobId: 7, customerId: 3, numero: 'PT-2026-013', clienteNombre: 'Ana Prueba', fecha: '2026-12-23T08:00:00.000Z',
  obra: '', referencia: '', entrada: '09:00', salida: '11:00', tecnicos: [], tipo: 'averia', notas: '',
  lineas: [{ bloque: 'mano_obra', unds: 2, descripcion: 'Cambio de grifo' }], estado: 'firmado', firmoElCliente: true, firmoElTecnico: true,
  puedeEditarContenido: { ok: false, motivo: 'firmado' }, puedeEditarPrecios: { ok: true, motivo: null }, firmas: null,
  envioWhatsApp: { nombre: 'Ana Prueba', telefono: '34000001688', enviado: null }, // rango imposible (SCRUM-262)
};
const respuesta = (status, cuerpo) => ({ ok: status < 400, status, statusText: String(status), headers: { get: () => 'application/json' }, json: async () => cuerpo, text: async () => JSON.stringify(cuerpo) });

/** Pulsa, confirma, y devuelve lo que se lee. */
async function enviar(alEnviar) {
  let posts = 0;
  const fetch = async (url) => {
    if (/enviar-whatsapp$/.test(String(url))) { posts += 1; return alEnviar(); }
    return respuesta(200, /\/admin\/partes\/13$/.test(String(url)) ? PARTE : {});
  };
  const b = cargarDashboard(RAIZ, { red: { fetch, navigator: { onLine: true } } });
  const caja = b.mk('div');
  b.ctx.document.body.appendChild(caja);
  assert.equal(await b.ctx.window.renderParteDetailView(caja, 13), true, '🔴 CIEGO: la ficha no se pintó');
  caja.querySelector('[data-parte-whatsapp]').click();
  await esperar(10);
  caja.querySelector('[data-confirmar-envio-enviar]').click();
  await esperar(40);
  assert.equal(posts, 1, '🔴 CIEGO: no se intentó enviar una vez');
  const aviso = caja.querySelector('[data-parte-whatsapp-aviso]');
  return { aviso: String(aviso.textContent).trim(), oculto: aviso.hidden, muerto: caja.querySelector('[data-parte-whatsapp]').disabled };
}

test('SCRUM-1233n · sin frase del servidor, el envío no está confirmado: ni tripa, ni «no se ha enviado»', async () => {
  const CASOS = {
    'un 500 con código': () => respuesta(500, { error: 'internal_error' }),
    'un 502 sin cuerpo de la casa': () => respuesta(502, {}),
    'un corte': () => { throw new TypeError('Failed to fetch'); },
    'un 200 que no salió, sin frase': () => respuesta(200, { ok: true, sent: false, error: 'whatsapp_send_failed' }),
  };
  for (const [caso, fallo] of Object.entries(CASOS)) {
    assert.deepEqual(await enviar(fallo), { aviso: SIN_CONFIRMAR, oculto: false, muerto: false }, caso);
  }
});

test('SCRUM-1233n · la frase del servidor se lee entera', async () => {
  const MOTIVO = 'Este cliente no tiene WhatsApp guardado.';
  assert.equal((await enviar(() => respuesta(409, { ok: false, error: 'customer_missing_phone', message: MOTIVO }))).aviso, MOTIVO);
  assert.equal((await enviar(() => respuesta(200, { ok: true, sent: false, error: 'daily_cap', message: 'Tope de hoy.' }))).aviso, 'Tope de hoy.');
});
