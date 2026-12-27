// SCRUM-1762ai · AL ENVIAR UN PRESUPUESTO DESDE SU FICHA, EL AVISO SE VE. Bien: el «enviado» se escribía en la caja de la
// ficha y el repintado se lo llevaba al momento; ahora es el aviso flotante de la casa. Mal: la caja está arriba y, con la
// ficha bajada, quedaba fuera de la vista; ahora se trae. Se corre la ficha real en el banco de vistas, con la red doblada.
// Que se VEA de verdad (posición, segundos en pantalla) se midió en navegador: está en docs/master/SCRUM-1762.md.
import test from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { cargarDashboard, pintarVista, todos } from './_banco-vistas.mjs';

export const MUTACIONES_QUE_ME_TUMBAN = [
  { fichero: 'public/dashboard/js/quotesDetailView.js', de: "showToast('Presupuesto enviado por WhatsApp.');", a: "setStatus('success', 'Presupuesto enviado por WhatsApp.');", cae: 'SCRUM-1762ai · enviado o reenviado: el aviso sigue ahí después de repintar la ficha' },
  { fichero: 'public/dashboard/js/quotesDetailView.js', de: "showToast('Presupuesto enviado por correo.');", a: "setStatus('success', 'Presupuesto enviado por correo.');", cae: 'SCRUM-1762ai · enviado o reenviado: el aviso sigue ahí después de repintar la ficha' },
  { fichero: 'public/dashboard/js/quotesDetailView.js', de: "avisarALaVista('error', map[data.error] || ('No se pudo enviar: '", a: "setStatus('error', map[data.error] || ('No se pudo enviar: '", cae: 'SCRUM-1762ai · cada fallo se trae a la vista y se anuncia' },
  { fichero: 'public/dashboard/js/quotesDetailView.js', de: 'irAlAviso(); // SCRUM-1762ai · WhatsApp no salió', a: '// SCRUM-1762ai · WhatsApp no salió', cae: 'SCRUM-1762ai · cada fallo se trae a la vista y se anuncia' },
  { fichero: 'public/dashboard/js/quotesDetailView.js', de: 'irAlAviso(); // SCRUM-1762ai · WhatsApp sin red', a: '// SCRUM-1762ai · WhatsApp sin red', cae: 'SCRUM-1762ai · cada fallo se trae a la vista y se anuncia' },
  { fichero: 'public/dashboard/js/quotesDetailView.js', de: 'irAlAviso(); // SCRUM-1762ai · correo no salió', a: '// SCRUM-1762ai · correo no salió', cae: 'SCRUM-1762ai · cada fallo se trae a la vista y se anuncia' },
  { fichero: 'public/dashboard/js/quotesDetailView.js', de: 'irAlAviso(); // SCRUM-1762ai · correo sin red', a: '// SCRUM-1762ai · correo sin red', cae: 'SCRUM-1762ai · cada fallo se trae a la vista y se anuncia' },
  { fichero: 'public/dashboard/js/quotesDetailView.js', de: "type === 'error' ? 'alert' : 'status'", a: "'status'", cae: 'SCRUM-1762ai · cada fallo se trae a la vista y se anuncia' },
  { fichero: 'public/dashboard/js/quotesDetailView.js', de: 'irAlAviso(); // SCRUM-1762ai · la barra llega', a: '// SCRUM-1762ai · la barra llega', cae: 'SCRUM-1762ai · la barra de opciones, que llega después, también se trae a la vista' },
  { fichero: 'public/dashboard/js/quotesDetailView.js', de: "if (e && e.data && e.data.error === 'quote_has_newer_version') avisarALaVista(", a: 'if (false) avisarALaVista(', cae: 'SCRUM-1762ai · si el correo de la barra dice que hay versión nueva, la barra se va' },
  { fichero: 'public/dashboard/js/quotesDetailView.js', de: "if (e && e.data && e.data.error === 'quote_has_newer_version') avisarALaVista(", a: 'if (true) avisarALaVista(', cae: 'SCRUM-1762ai · si el correo de la barra dice que hay versión nueva, la barra se va' },
];

const respuesta = (status, j) => ({ ok: status < 400, status, headers: { get: () => 'application/json' }, json: async () => j, text: async () => JSON.stringify(j) });
const BIEN = () => respuesta(200, { ok: true, sent: true });
const NO_SALE = () => respuesta(200, { ok: true, sent: false });
const SUSTITUIDA = () => respuesta(409, { ok: false, error: 'quote_has_newer_version', message: 'Este presupuesto tiene una versión más reciente.' });
const SIN_RED = () => { throw new TypeError('fetch failed'); };
const respirar = () => new Promise((ok) => setTimeout(ok, 15));
const texto = (n) => String(n.textContent || '');

/** Abre la ficha y deja a mano: enviar por un canal, pulsar en la barra, y lo que hay en pantalla. */
async function abrir({ status = 'sent', whatsapp = BIEN, correo = BIEN } = {}) {
  const pedidas = [];
  const fetch = async (url, opts = {}) => {
    const u = String(url);
    const metodo = String(opts.method || 'GET').toUpperCase();
    if (/\/admin\/quotes\/1(\/|$)/.test(u)) pedidas.push(`${metodo} ${u.replace(/^.*\/admin\/quotes\/1/, '')}`.trim());
    if (metodo === 'POST') return /\/enlace$/.test(u) ? respuesta(200, { ok: true, payToken: 'llave' }) : /whatsapp$/.test(u) ? whatsapp() : correo();
    return respuesta(200, /\/admin\/quotes\/1$/.test(u) ? {
      id: 1, number: 1, quoteNumber: 1, revision: 0, revisiones: [], vigenteId: 1, status, archivedAt: null, total: '100.00', currency: 'EUR', payToken: null,
      createdAt: '2026-12-20T10:00:00.000Z', updatedAt: '2026-12-20T10:00:00.000Z', lines: [{ concept: 'Obra', qty: 1, price: 100, tax: 0 }], tiers: null, invoices: [],
      clausulasExcluidas: [], customer: { id: 3, name: 'Ana', phone: '34000017621', email: 'ana@example.invalid', notes: null, tieneNumeroDeContacto: true },
    } : []);
  };
  const b = cargarDashboard(fileURLToPath(new URL('..', import.meta.url)), { red: { fetch } });
  Object.assign(b.ctx, { appModoEmision: 'fiscal', renderAppView: () => {}, appUserRole: 'admin' });
  const { contenedor, error } = await pintarVista(b, 'renderQuoteDetailView', 1);
  assert.equal(error, null, '🔴 la ficha no pinta');
  const caja = todos(contenedor).find((n) => n.className === 'alert' && n.style.display === 'none');
  assert.ok(caja, '🔴 CIEGO: no encuentro la caja de avisos');
  const traidos = [];
  caja.scrollIntoView = (o) => traidos.push([o.block, todos(caja).some((n) => n.className === 'wa-fallback-bar')]);
  pedidas.length = 0;
  const pulsar = async (raiz, cual, que) => {
    const n = todos(raiz).find((x) => x.tagName === 'BUTTON' && cual(x));
    assert.ok(n, `🔴 CIEGO: no encuentro ${que}`);
    n.click();
    await respirar();
  };
  const conConfirmar = async (raiz, rotulo) => {
    await pulsar(raiz, (n) => rotulo.test(texto(n)), String(rotulo));
    await pulsar(b.ctx.document.body, (n) => n.getAttribute('data-confirmar-envio-enviar') != null, 'la confirmación');
  };
  return {
    contenedor, caja, traidos, pedidas,
    enviar: (canal) => conConfirmar(contenedor, new RegExp(`nviar por ${canal}`)),
    correoDeLaBarra: () => conConfirmar(caja, /Enviar por email/),
    barra: () => todos(caja).filter((n) => n.className === 'wa-fallback-bar').length,
    flotantes: () => todos(b.ctx.document.body).filter((n) => n.className === 'yaqu-toast').map((n) => [n.getAttribute('role'), n.dataset.msg]),
  };
}

test('SCRUM-1762ai · enviado o reenviado: el aviso sigue ahí después de repintar la ficha', async () => {
  for (const status of ['draft', 'sent']) {
    for (const [canal, ruta] of [['WhatsApp', '/send-whatsapp'], ['correo', '/send-email']]) {
      const f = await abrir({ status });
      await f.enviar(canal);
      assert.ok(!todos(f.contenedor).includes(f.caja), '🔴 CIEGO: la ficha no se ha repintado');
      assert.deepEqual(f.flotantes(), [['status', `Presupuesto enviado por ${canal}.`]]);
      assert.deepEqual(f.pedidas.slice(0, 2), [`POST ${ruta}`, 'GET'], '🔴 una petición de más o de menos');
      assert.equal(f.pedidas.filter((p) => p.startsWith('POST')).length, 1);
    }
  }
});

test('SCRUM-1762ai · cada fallo se trae a la vista y se anuncia', async () => {
  const casos = [['WhatsApp', NO_SALE], ['WhatsApp', SUSTITUIDA], ['WhatsApp', SIN_RED], ['correo', NO_SALE], ['correo', SIN_RED]];
  for (const [i, [canal, falla]] of casos.entries()) {
    const f = await abrir({ whatsapp: falla, correo: falla });
    await f.enviar(canal);
    assert.deepEqual(f.traidos[0], ['nearest', false], `🔴 caso ${i}: el aviso se queda fuera de la vista`);
    assert.equal(f.caja.getAttribute('role'), 'alert');
    assert.deepEqual(f.flotantes(), []);
  }
});

test('SCRUM-1762ai · la barra de opciones, que llega después, también se trae a la vista', async () => {
  const f = await abrir({ whatsapp: NO_SALE });
  await f.enviar('WhatsApp');
  assert.deepEqual(f.traidos, [['nearest', false], ['nearest', true]]);
  assert.equal(f.caja.getAttribute('aria-atomic'), 'false', '🔴 al llegar la barra se leería otra vez el aviso entero');
  assert.deepEqual(f.pedidas, ['POST /send-whatsapp', 'POST /enlace']);
});

test('SCRUM-1762ai · si el correo de la barra dice que hay versión nueva, la barra se va', async () => {
  const f = await abrir({ whatsapp: NO_SALE, correo: SUSTITUIDA });
  await f.enviar('WhatsApp');
  assert.equal(f.barra(), 1);
  await f.correoDeLaBarra();
  assert.equal(f.barra(), 0, '🔴 sigue ofreciendo el enlace de la versión sustituida');
  assert.equal(texto(f.caja), 'Este presupuesto tiene una versión más reciente.');
  assert.deepEqual(f.pedidas, ['POST /send-whatsapp', 'POST /enlace', 'POST /send-email']);
  // Control: con otro fallo del correo, la barra sigue.
  const otro = await abrir({ whatsapp: NO_SALE, correo: () => respuesta(400, { ok: false, error: 'customer_missing_email' }) });
  await otro.enviar('WhatsApp');
  await otro.correoDeLaBarra();
  assert.equal(otro.barra(), 1);
});
