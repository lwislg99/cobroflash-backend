// SCRUM-1762aj · EN LA FICHA DEL PRESUPUESTO, EL AVISO SE TRAE A LA VISTA, SE PULSE DONDE SE PULSE. La caja de avisos está
// arriba; desarchivar, eliminar, aprobar, el responsable y «Marcar como pagada» están debajo, y su fallo se pintaba fuera de
// la pantalla. Se corre la ficha real en el banco de vistas, con la red doblada. Que se VEA de verdad se midió en navegador
// a 390 y 1280: está en docs/master/SCRUM-1762.md. Los envíos los mira `scrum1762ai`; la decisión, `scrum1233q`.
import test from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { cargarDashboard, pintarVista, todos } from './_banco-vistas.mjs';

export const MUTACIONES_QUE_ME_TUMBAN = [
  { fichero: 'public/dashboard/js/quotesDetailView.js', de: "avisarALaVista('error', mensajeParaPersona(err, archivar ?", a: "setStatus('error', mensajeParaPersona(err, archivar ?", cae: 'SCRUM-1762aj · archivar y desarchivar: el fallo se trae a la vista' },
  { fichero: 'public/dashboard/js/quotesDetailView.js', de: "avisarALaVista('error', motivo);", a: "setStatus('error', motivo);", cae: 'SCRUM-1762aj · eliminar: los dos fallos se traen a la vista' },
  { fichero: 'public/dashboard/js/quotesDetailView.js', de: "avisarALaVista('error', mensajeParaPersona(err, TEXTOS_ELIMINAR.error));", a: "setStatus('error', mensajeParaPersona(err, TEXTOS_ELIMINAR.error));", cae: 'SCRUM-1762aj · eliminar: los dos fallos se traen a la vista' },
  { fichero: 'public/dashboard/js/quotesDetailView.js', de: "avisarALaVista('error', window.TEXTO_ERROR_GENERICO);", a: "setStatus('error', window.TEXTO_ERROR_GENERICO);", cae: 'SCRUM-1762aj · aprobar: el fallo se trae a la vista' },
  { fichero: 'public/dashboard/js/quotesDetailView.js', de: 'avisar: avisarALaVista,', a: 'avisar: setStatus,', cae: 'SCRUM-1762aj · el responsable: el fallo se trae a la vista' },
  { fichero: 'public/dashboard/js/quotesDetailView.js', de: "avisarALaVista('error', 'Error marcando como pagada: ' + mensajeParaPersona({ data }", a: "setStatus('error', 'Error marcando como pagada: ' + mensajeParaPersona({ data }", cae: 'SCRUM-1762aj · marcar como pagada: los dos fallos se traen a la vista' },
  { fichero: 'public/dashboard/js/quotesDetailView.js', de: "avisarALaVista('error', 'Error marcando como pagada: ' + mensajeParaPersona(err", a: "setStatus('error', 'Error marcando como pagada: ' + mensajeParaPersona(err", cae: 'SCRUM-1762aj · marcar como pagada: los dos fallos se traen a la vista' },
  { fichero: 'public/dashboard/js/quotesDetailView.js', de: "avisarALaVista('success', archivar ?", a: "setStatus('success', archivar ?", cae: 'SCRUM-1762aj · archivado y desarchivado: el acierto se trae a la vista' },
  { fichero: 'public/dashboard/js/quotesDetailView.js', de: "(texto) => avisarALaVista('success', texto)", a: "(texto) => setStatus('success', texto)", cae: 'SCRUM-1762aj · plantilla guardada: el acierto se trae a la vista' },
];

const respuesta = (status, j) => ({ ok: status < 400, status, headers: { get: () => 'application/json' }, json: async () => j, text: async () => JSON.stringify(j) });
const FALLA = () => respuesta(400, { ok: false, error: 'x' });
const SIN_RED = () => { throw new TypeError('fetch failed'); };
const FACTURA = { id: 9, number: 'F260001', status: 'pending', vale: true, total: '50.00', currency: 'EUR', createdAt: '2026-12-20T10:00:00.000Z', type: 'F1' };

/** Abre la ficha, pulsa lo que diga `pulsar` y devuelve lo que se trajo a la vista, lo escrito y lo pedido. */
async function trasPulsar(quote, pulsar, contesta = FALLA) {
  const pedidas = [];
  const fetch = async (url, opts = {}) => {
    const u = String(url);
    const metodo = String(opts.method || 'GET').toUpperCase();
    if (metodo !== 'GET') { pedidas.push(`${metodo} ${u.replace(/^.*\/admin/, '/admin')}`); return contesta(); }
    if (/\/admin\/team$/.test(u)) return respuesta(200, [{ id: 4, name: 'Eva', role: 'tecnico', active: true }]);
    return respuesta(200, /\/admin\/quotes\/1$/.test(u) ? {
      id: 1, number: 1, quoteNumber: 1, revision: 0, revisiones: [], vigenteId: 1, status: 'draft', archivedAt: null, total: '100.00', currency: 'EUR', payToken: null,
      createdAt: '2026-12-20T10:00:00.000Z', updatedAt: '2026-12-20T10:00:00.000Z', lines: [{ concept: 'Obra', qty: 1, price: 100, tax: 0 }], tiers: null, invoices: [],
      charge: null, asignados: [], clausulasExcluidas: [], customer: { id: 3, name: 'Ana', phone: '34000017622', email: 'ana@example.invalid', notes: null }, ...quote,
    } : []);
  };
  const b = cargarDashboard(fileURLToPath(new URL('..', import.meta.url)), { red: { fetch } });
  Object.assign(b.ctx, { appModoEmision: 'fiscal', renderAppView: () => {}, appUserRole: 'admin', confirm: () => true });
  const { contenedor, error } = await pintarVista(b, 'renderQuoteDetailView', 1);
  assert.equal(error, null, '🔴 la ficha no pinta');
  await new Promise((ok) => setTimeout(ok, 15));
  const caja = todos(contenedor).find((n) => n.className === 'alert' && n.style.display === 'none');
  assert.ok(caja, '🔴 CIEGO: no encuentro la caja de avisos');
  const traidos = [];
  caja.scrollIntoView = (o) => traidos.push([o.block, String(caja.textContent)]);
  pedidas.length = 0;
  for (const cual of pulsar) {
    // Un texto es un `id` de la hoja de la plantilla, y con «=» lo que se escribe en él.
    const [idDeLaHoja, escrito] = typeof cual === 'string' ? cual.split('=') : [];
    const n = idDeLaHoja ? b.ctx.document.getElementById(idDeLaHoja) : todos(b.ctx.document.body).concat(todos(contenedor)).find(cual);
    assert.ok(n, `🔴 CIEGO: no encuentro ${cual}`);
    if (escrito) { n.value = escrito; continue; }
    if (n.type === 'checkbox') { n.checked = !n.checked; n.disparar('change'); } else if (n.onclick) n.onclick({}); else n.click(); // el banco no llama a `onclick` con click()
    await new Promise((ok) => setTimeout(ok, 15));
  }
  return { traidos, pedidas, rol: caja.getAttribute('role') };
}
const dato = (clave, valor) => (n) => n.getAttribute && n.getAttribute(clave) === valor;
const boton = (rotulo) => (n) => n.tagName === 'BUTTON' && n.textContent === rotulo;
const masAcciones = dato('aria-label', 'Más acciones'); // el «⋯» de la cabecera
const aLaVista = (f, texto, pedida, rol = 'alert') => assert.deepEqual(f, { traidos: [['nearest', texto]], pedidas: [pedida], rol });

test('SCRUM-1762aj · archivar y desarchivar: el fallo se trae a la vista', async () => {
  aLaVista(await trasPulsar({}, [masAcciones, dato('data-accion', 'btnArchivar')]), 'No se pudo archivar el presupuesto. Inténtalo de nuevo.', 'POST /admin/quotes/1/archivar');
  aLaVista(await trasPulsar({ archivedAt: '2026-12-21T10:00:00.000Z' }, [dato('data-archivo', 'desarchivar')]),
    'No se pudo desarchivar el presupuesto. Inténtalo de nuevo.', 'POST /admin/quotes/1/desarchivar');
});

test('SCRUM-1762aj · eliminar: los dos fallos se traen a la vista', async () => {
  const pasos = [masAcciones, dato('data-accion', 'btnEliminar'), dato('data-eliminar', 'si')];
  aLaVista(await trasPulsar({}, pasos), 'No se pudo eliminar el presupuesto. Inténtalo de nuevo.', 'DELETE /admin/quotes/1');
  aLaVista(await trasPulsar({}, pasos, () => respuesta(409, { ok: false, error: 'presupuesto_aceptado' })), 'No se puede eliminar: tu cliente ya lo aceptó.', 'DELETE /admin/quotes/1');
});

test('SCRUM-1762aj · aprobar: el fallo se trae a la vista', async () => {
  aLaVista(await trasPulsar({ status: 'pending_approval' }, [(n) => n.tagName === 'BUTTON' && /^Aprobar/.test(n.textContent)]),
    'No se ha podido completar la acción. Vuelve a intentarlo.', 'POST /admin/quotes/1/approve');
});

test('SCRUM-1762aj · el responsable: el fallo se trae a la vista', async () => {
  const casilla = (n) => n.tagName === 'INPUT' && n.type === 'checkbox' && String(n.value) === '4';
  aLaVista(await trasPulsar({}, [casilla]), 'No se ha podido guardar el responsable. Inténtalo otra vez.', 'PATCH /admin/quotes/1/asignados');
});

test('SCRUM-1762aj · marcar como pagada: los dos fallos se traen a la vista', async () => {
  const quote = { status: 'accepted', invoices: [FACTURA], decision: { acceptedAt: '2026-12-20T10:00:00.000Z', paymentTerms: 'FIFTY_FIFTY' } };
  for (const contesta of [FALLA, SIN_RED]) {
    aLaVista(await trasPulsar(quote, [boton('Marcar como pagada')], contesta), 'Error marcando como pagada: inténtalo de nuevo', 'PUT /admin/invoices/9/status');
  }
});

test('SCRUM-1762aj · archivado y desarchivado: el acierto se trae a la vista', async () => {
  const bien = () => respuesta(200, { ok: true });
  aLaVista(await trasPulsar({ archivedAt: '2026-12-21T10:00:00.000Z' }, [dato('data-archivo', 'desarchivar')], bien),
    'Presupuesto desarchivado.', 'POST /admin/quotes/1/desarchivar', 'status');
  aLaVista(await trasPulsar({}, [masAcciones, dato('data-accion', 'btnArchivar')], bien), 'Presupuesto archivado.', 'POST /admin/quotes/1/archivar', 'status');
});

test('SCRUM-1762aj · plantilla guardada: el acierto se trae a la vista', async () => {
  const tiers = [['good', 'Básico'], ['better', 'Estándar'], ['best', 'Premium']].map(([id, label], i) => ({
    id, label, recommended: id === 'better', total: 100 * (i + 1), lines: [{ concept: 'Obra', qty: 1, price: 100 * (i + 1), tax: 0 }],
  }));
  aLaVista(await trasPulsar({ status: 'sent', tiers, decision: { paymentTerms: 'FULL_UPFRONT' } }, [boton('💾 Guardar como plantilla'), 'tpl-op-nombre=Caldera', 'tpl-op-guardar'], () => respuesta(200, { ok: true })),
    'Plantilla "Caldera" guardada. Puedes usarla con el botón "📋 Usar plantilla".', 'POST /admin/templates', 'status');
});
