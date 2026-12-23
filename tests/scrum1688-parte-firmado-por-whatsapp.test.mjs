// SCRUM-1688 · AL FIRMAR EL CLIENTE UN PARTE, LE LLEGA SU PDF POR WHATSAPP, UNA SOLA VEZ
//
// Decisión del fundador (SCRUM-1688 c.24118). Hasta hoy el cliente firmaba en el móvil del operario y se
// quedaba sin nada. Se corre la RUTA de verdad (`POST /admin/partes/:id/firmar`, de `dist`) con la base
// doblada y `WHATSAPP_DRY_RUN`: los guards de envío son los de producción y no sale nada hacia Meta.
//
// Los senders se ENVUELVEN (apuntan y llaman al de verdad) porque el buzón del dry-run no guarda las
// variables de la plantilla. Los casos de fallo sustituyen la respuesta del sender.
//
// La hora: J6 sólo deja automatismos de 9 a 21 en la zona del negocio. Para no depender del reloj de quien
// corre la prueba, el banco elige una zona en la que AHORA es mediodía (o las 3 de la madrugada).
import test from 'node:test';
import assert from 'node:assert/strict';
import { inyectarBase, moduloDeDist, MERCHANT, CLIENTE } from './_envio-doblado.mjs';
import { reqDeSesion } from './_arnes-de-router.mjs';

const RUTAS = '../dist/modules/jobs/app/routes/partes.routes.js';
const SERVICIO = '../dist/modules/jobs/domain/parteWhatsApp.service.js';

export const MUTACIONES_QUE_ME_TUMBAN = [
  {
    fichero: 'src/modules/jobs/app/routes/partes.routes.ts',
    de: 'where: { id: parte.id, firmadoAt: null },',
    a: 'where: { id: parte.id },',
    cae: 'dos firmas del cliente a la vez: un solo envío',
  },
  {
    fichero: 'src/modules/jobs/domain/parteWhatsApp.service.ts',
    de: "if (isQuietHours(p.ahora ?? new Date(), zonaDeLaFranja(merchant))) return await noSale('fuera_de_franja');",
    a: '',
    cae: 'fuera de la franja de J6 no sale, y queda apuntado',
  },
  {
    fichero: 'src/modules/jobs/domain/parteWhatsApp.service.ts',
    de: "if (enVentana.desenlace !== 'rechazado' && enVentana.desenlace !== 'no_enviado') return fallo(enVentana.reason);",
    a: '',
    cae: 'ventana abierta y sin respuesta de Meta: no se manda además la plantilla',
  },
  {
    fichero: 'src/modules/jobs/domain/parteWhatsApp.service.ts',
    de: 'if (job && parte.customerId != null && job.customerId !== parte.customerId)',
    a: 'if (false)',
    cae: 'el PDF de un cliente no le llega a otro',
  },
];

const PNG = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==';
const TRAZO = `data:image/png;base64,${PNG}`;
const TRABAJO = 9;
const TELEFONO = '34000001688'; // rango imposible (SCRUM-262)
const esperar = (ms) => new Promise((r) => setTimeout(r, ms));

/** Una zona fija (Etc/GMT±n) en la que ahora mismo son las `hora`. Cubren las 24 horas del día. */
function zonaDondeSon(hora) {
  for (let n = -14; n <= 12; n += 1) {
    const zona = n === 0 ? 'Etc/GMT' : `Etc/GMT${n > 0 ? '+' : ''}${n}`;
    const h = Number(new Intl.DateTimeFormat('es-ES', { hour: 'numeric', hour12: false, timeZone: zona }).format(new Date())) % 24;
    if (h === hora) return zona;
  }
  throw new Error(`CIEGO: ninguna zona donde sean las ${hora}`);
}

const parteBorrador = () => ({
  id: 1688, merchantId: MERCHANT, jobId: TRABAJO, customerId: CLIENTE,
  numero: 'PT-2026-1688', fecha: new Date('2026-12-23T08:00:00.000Z'), obra: 'C/ Mayor 3', referencia: null,
  entrada: '09:00', salida: '11:00', desplazamientos: null, kilometros: null, tecnicos: [], tipo: 'reparacion_asistencia',
  lineas: [{ id: 'l1', bloque: 'mano_obra', unds: 2, descripcion: 'Hora de oficial' }],
  notas: null, estado: 'borrador',
  firmadoAt: null, firmadoPorNombre: null, firmadoPorCalidad: null, signatureUrl: null,
  firmadoTecnicoAt: null, firmadoTecnicoNombre: null, signatureTecnicoUrl: null,
  contenidoHash: null, contenidoVersion: null, invoiceId: null,
});

const banco = {};
function reiniciar() {
  Object.assign(banco, {
    fila: parteBorrador(), lecturaLenta: 0, ventanaAbierta: false, filasWa: [], consultas: [],
    cliente: { id: CLIENTE, merchantId: MERCHANT, name: 'Ana Prueba', phone: TELEFONO, mobile: null, taxId: null, waOptOut: false },
    trabajo: { id: TRABAJO, merchantId: MERCHANT, customerId: CLIENTE, titulo: 'Cambio de caldera' },
    merchant: { id: MERCHANT, name: 'Fontanería 1688', legalName: null, taxId: null, address: null, whatsappPhone: null, logoUrl: null,
      country: 'ES', timezone: zonaDondeSon(12), flags: null },
    plantillas: [], documentos: [], subidas: [], respuesta: {},
  });
}
reiniciar();

const deSuNegocio = (fila, where) => (fila && where.id === fila.id && where.merchantId === fila.merchantId ? structuredClone(fila) : null);
inyectarBase({
  'parteTrabajo.findFirst': async ({ where }) => {
    const foto = deSuNegocio(banco.fila, where);
    await esperar(banco.lecturaLenta);
    return foto;
  },
  'parteTrabajo.update': ({ where, data }) => {
    for (const [k, v] of Object.entries(where)) {
      const casa = v === null ? banco.fila[k] == null : banco.fila[k] === v;
      if (!casa) throw Object.assign(new Error('Record to update not found.'), { code: 'P2025' });
    }
    Object.assign(banco.fila, structuredClone(data));
    return structuredClone(banco.fila);
  },
  'job.findFirst': ({ where }) => deSuNegocio(banco.trabajo, where),
  'customer.findFirst': ({ where }) => { banco.consultas.push(where); return deSuNegocio(banco.cliente, where); },
  'merchant.findUnique': () => structuredClone(banco.merchant),
  'whatsAppMessage.findFirst': ({ where }) => (where.type === 'inbound' && banco.ventanaAbierta ? { id: 1 } : null),
  'whatsAppMessage.create': ({ data }) => { banco.filasWa.push(data); return { id: banco.filasWa.length, ...data }; },
}, [RUTAS, SERVICIO]);

// Los senders, envueltos: apuntan lo que se pide y llaman al de verdad (en dry-run).
const wa = moduloDeDist('../dist/integrations/whatsapp.js');
const deVerdad = { plantilla: wa.sendWhatsAppTemplate, documento: wa.sendWhatsAppDocument, subida: wa.uploadWhatsAppMedia };
wa.sendWhatsAppTemplate = async (p) => { banco.plantillas.push(p); return banco.respuesta.plantilla ?? deVerdad.plantilla(p); };
wa.sendWhatsAppDocument = async (p) => { banco.documentos.push(p); return banco.respuesta.documento ?? deVerdad.documento(p); };
wa.uploadWhatsAppMedia = async (p) => { banco.subidas.push(p); return 'subida' in banco.respuesta ? banco.respuesta.subida : deVerdad.subida(p); };

const router = moduloDeDist(RUTAS).default;
async function pedir(ruta, body) {
  const capa = router.stack.find((l) => l.route && l.route.path === ruta && l.route.methods.post);
  assert.ok(capa, `🔴 CIEGO: no encuentro POST ${ruta}`);
  const r = { status: 200, data: undefined };
  const res = { status(s) { r.status = s; return res; }, json(j) { r.data = j; return res; }, setHeader() {} };
  await capa.route.stack.at(-1).handle(reqDeSesion({ rol: 'admin', merchantId: MERCHANT, params: { id: '1688' }, body, headers: {} }), res);
  return r;
}
/** El envío sale después de contestar: se espera a que la cuenta de filas y de senders se quede quieta. */
async function reposo() {
  const foto = () => JSON.stringify([banco.subidas.length, banco.plantillas.length, banco.documentos.length, banco.filasWa.length]);
  let antes = foto();
  for (let quietas = 0, i = 0; quietas < 6 && i < 200; i += 1) {
    await esperar(25);
    const ahora = foto();
    quietas = ahora === antes ? quietas + 1 : 0;
    antes = ahora;
  }
}
const firmaCliente = { signatureData: TRAZO, firmadoPorNombre: 'Ana Prueba', firmadoPorCalidad: 'el_propio_cliente' };
const firmar = async (extra = {}) => { const r = await pedir('/:id/firmar', { ...firmaCliente, ...extra }); await reposo(); return r; };
const envios = () => banco.plantillas.length + banco.documentos.length;
const fallidas = () => banco.filasWa.filter((f) => f.status === 'failed');

test('SCRUM-1688 · 🔴 firmar un parte le manda al cliente su PDF, con las tres variables de la plantilla', async () => {
  reiniciar();
  const r = await firmar();
  assert.equal(r.status, 200);
  assert.equal(envios(), 1, '🔴 el cliente firma y no recibe nada');
  const [p] = banco.plantillas;
  assert.equal(p.templateName, 'albaran_firmado_es');
  assert.equal(p.to, TELEFONO);
  assert.equal(p.merchantId, MERCHANT);
  const cuerpo = p.components.find((c) => c.type === 'body').parameters.map((x) => x.text);
  assert.deepEqual(cuerpo, ['Ana Prueba', 'PT-2026-1688', 'Cambio de caldera']);
  assert.equal(p.components.find((c) => c.type === 'header').parameters[0].document.filename, 'PT-2026-1688.pdf');
  assert.equal(banco.subidas.length, 1);
  assert.equal(banco.subidas[0].buffer.subarray(0, 5).toString('latin1'), '%PDF-', '🔴 lo adjunto no es un PDF');
  assert.deepEqual(p.log, { customerId: CLIENTE, relatedType: 'parte', relatedId: 1688 });
});

test('SCRUM-1688 · 🔴 dos firmas del cliente a la vez: un solo envío', async () => {
  reiniciar(); banco.lecturaLenta = 30;
  const rs = await Promise.all([pedir('/:id/firmar', firmaCliente), pedir('/:id/firmar', firmaCliente)]);
  await reposo();
  assert.deepEqual(rs.map((r) => r.status), [200, 409]);
  assert.equal(envios(), 1, `🔴 ${envios()} envíos de un parte`);
});

test('SCRUM-1688 · 🔴 reintentar la firma ya hecha, o firmar después el técnico, no manda otro', async () => {
  reiniciar();
  await firmar();
  assert.equal((await firmar()).status, 409);
  assert.equal((await pedir('/:id/firmar-tecnico', { signatureData: TRAZO, firmadoTecnicoNombre: 'Teo' })).status, 200);
  await reposo();
  assert.equal(envios(), 1);
});

test('SCRUM-1688 · si sólo firma el técnico, el cliente aún no recibe nada; cuando firma él, sí', async () => {
  reiniciar();
  await pedir('/:id/firmar-tecnico', { signatureData: TRAZO, firmadoTecnicoNombre: 'Teo' });
  await reposo();
  assert.equal(envios(), 0);
  await firmar();
  assert.equal(envios(), 1);
});

test('SCRUM-1688 · con la ventana de 24 h abierta va como documento, sin gastar plantilla', async () => {
  reiniciar(); banco.ventanaAbierta = true;
  await firmar();
  assert.equal(banco.plantillas.length, 0);
  assert.equal(banco.documentos.length, 1);
  const [d] = banco.documentos;
  assert.ok(d.mediaId, '🔴 el PDF es privado: tiene que ir por media_id, no por enlace');
  assert.equal(d.filename, 'PT-2026-1688.pdf');
  assert.equal(d.caption, undefined, 'sin texto nuevo');
  const fila = banco.filasWa.at(-1);
  assert.deepEqual([fila.type, fila.status, fila.relatedType, fila.relatedId], ['service', 'sent', 'parte', 1688]);
});

test('SCRUM-1688 · ventana abierta y Meta rechaza el documento: cae a la plantilla', async () => {
  reiniciar(); banco.ventanaAbierta = true; banco.respuesta.documento = { ok: false, error: 'x', desenlace: 'rechazado' };
  await firmar();
  assert.deepEqual([banco.documentos.length, banco.plantillas.length], [1, 1]);
});

test('SCRUM-1688 · 🔴 ventana abierta y sin respuesta de Meta: no se manda además la plantilla', async () => {
  reiniciar(); banco.ventanaAbierta = true; banco.respuesta.documento = { ok: false, error: 'timeout', desenlace: 'sin_respuesta' };
  await firmar();
  assert.deepEqual([banco.documentos.length, banco.plantillas.length], [1, 0], '🔴 el documento pudo salir: la plantilla sería el segundo');
});

test('SCRUM-1688 · CONTROL: un parte sin firma del cliente no envía nada, ni llamando al servicio a mano', async () => {
  reiniciar();
  assert.equal((await firmar({ signatureData: 'no-es-una-imagen' })).status, 400);
  const { sendParteFirmadoWhatsApp } = moduloDeDist(SERVICIO);
  const r = await sendParteFirmadoWhatsApp({ merchantId: MERCHANT, parte: parteBorrador(), pdf: async () => Buffer.from('%PDF-') });
  assert.deepEqual(r, { ok: false, reason: 'parte_sin_firma_del_cliente' });
  assert.equal(envios(), 0);
});

test('SCRUM-1688 · CONTROL: un cliente sin teléfono no recibe nada, y la firma vale', async () => {
  reiniciar(); banco.cliente.phone = null;
  const r = await firmar();
  assert.equal(r.status, 200);
  assert.ok(banco.fila.firmadoAt);
  assert.deepEqual([envios(), banco.subidas.length], [0, 0]);
});

test('SCRUM-1688 · 🔴 fuera de la franja de J6 no sale, y queda apuntado', async () => {
  reiniciar(); banco.merchant.timezone = zonaDondeSon(3);
  const r = await firmar();
  assert.equal(r.status, 200);
  assert.equal(envios(), 0, '🔴 un WhatsApp automático a las 3 de la madrugada');
  assert.deepEqual(fallidas().map((f) => [f.error, f.relatedType, f.relatedId, f.customerId]), [['fuera_de_franja', 'parte', 1688, CLIENTE]]);
});

test('SCRUM-1688 · el botón de emergencia y el cliente silenciado cortan el envío, y queda apuntado', async () => {
  for (const [flags, motivo] of [
    [{ OUTBOUND_TO_CUSTOMERS_ENABLED: false }, 'envios_apagados'],
    [{ CLIENTES_SILENCIADOS: [{ id: CLIENTE, desde: '2026-12-01' }] }, 'cliente_silenciado'],
  ]) {
    reiniciar(); banco.merchant.flags = flags;
    assert.equal((await firmar()).status, 200);
    assert.equal(envios(), 0);
    assert.deepEqual(fallidas().map((f) => f.error), [motivo]);
  }
});

test('SCRUM-1688 · 🔴 si el envío falla, la firma sigue hecha y el fallo queda apuntado', async () => {
  reiniciar(); banco.respuesta.subida = null;
  const r = await firmar();
  assert.equal(r.status, 200);
  assert.ok(banco.fila.firmadoAt);
  assert.equal(envios(), 0);
  assert.deepEqual(fallidas().map((f) => f.error), ['media_upload_failed']);
});

test('SCRUM-1688 · 🔴 el PDF de un cliente no le llega a otro: el parte y su trabajo discrepan', async () => {
  reiniciar(); banco.trabajo.customerId = 777;
  assert.equal((await firmar()).status, 200);
  assert.equal(envios(), 0);
  assert.deepEqual(fallidas().map((f) => f.error), ['cliente_no_coincide']);
});

test('SCRUM-1688 · el cliente se busca SIEMPRE dentro de su negocio', async () => {
  reiniciar();
  await firmar();
  assert.ok(banco.consultas.length > 0, 'CIEGO: nadie ha buscado al cliente');
  for (const w of banco.consultas) assert.equal(w.merchantId, MERCHANT);
  // Un cliente con el mismo id en OTRO negocio no se encuentra: no hay envío.
  reiniciar(); banco.cliente.merchantId = MERCHANT + 1;
  await firmar();
  assert.equal(envios(), 0);
});
