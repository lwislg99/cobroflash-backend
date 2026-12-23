// SCRUM-1688 · LA COPIA DEL PARTE FIRMADO SALE SÓLO SI ALGUIEN PULSA Y CONFIRMA
//
// Decisión del fundador del 23-dic-2026: firmar un parte NO manda nada; hay un botón, con la pregunta delante.
// Se corren las RUTAS de verdad (de `dist`) con la base doblada y `WHATSAPP_DRY_RUN`: los guards de envío son
// los de producción y no sale nada hacia Meta. La pantalla, con los scripts reales del panel.
//
// Los senders se ENVUELVEN (apuntan y llaman al de verdad) porque el buzón del dry-run no guarda las
// variables de la plantilla. Los casos de fallo sustituyen la respuesta del sender.
//
// ⚠️ Límite: el doble no imita el cerrojo de Postgres. Aquí se prueba lo que decide la fila `queued`.
import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { inyectarBase, moduloDeDist, MERCHANT, CLIENTE } from './_envio-doblado.mjs';
import { reqDeSesion } from './_arnes-de-router.mjs';
import { cargarDashboard } from './_banco-vistas.mjs';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const RUTAS = '../dist/modules/jobs/app/routes/partes.routes.js';
const SERVICIO = '../dist/modules/jobs/domain/parteWhatsApp.service.js';

export const MUTACIONES_QUE_ME_TUMBAN = [
  {
    // El disparo que se quitó, puesto otra vez.
    fichero: 'src/modules/jobs/app/routes/partes.routes.ts',
    de: "      const r = await respuestaTrasFirmaAjena(req, parte.id, puedeFirmarCliente);\n      return res.status(r.code).json(r.body);\n    }\n",
    a: "      const r = await respuestaTrasFirmaAjena(req, parte.id, puedeFirmarCliente);\n      return res.status(r.code).json(r.body);\n    }\n    void sendParteFirmadoWhatsApp({ merchantId: req.merchantId, parte: updated, pdf: async () => generatePartePdf(await datosDelPdf(req.merchantId, updated)) });\n",
    cae: 'firmar un parte no manda NADA',
  },
  {
    fichero: 'src/modules/jobs/domain/parteWhatsApp.service.ts',
    de: "if (filas.some((f) => f.status !== 'queued')) return 'enviado' as const;",
    a: '',
    cae: 'ya enviado: otra pestaña no manda otro',
  },
  {
    fichero: 'src/modules/jobs/domain/parteWhatsApp.service.ts',
    de: "if (filas.some((f) => Date.now() - f.createdAt.getTime() < SIN_CONFIRMAR_MS)) return 'sin_confirmar' as const;",
    a: '',
    cae: 'dos toques a la vez: un solo mensaje',
  },
  {
    fichero: 'src/modules/jobs/domain/parteWhatsApp.service.ts',
    de: "if (r?.desenlace === 'sin_respuesta') return sinConfirmar();",
    a: '',
    cae: 'sin respuesta de Meta: ni plantilla además, ni otro envío detrás',
  },
  {
    fichero: 'src/modules/jobs/domain/parteWhatsApp.service.ts',
    de: 'if (job && parte.customerId != null && job.customerId !== parte.customerId) return null;',
    a: '',
    cae: 'el PDF de un cliente no le llega a otro',
  },
  {
    fichero: 'public/dashboard/js/parteDetailView.js',
    de: 'if (!si || boton.disabled) return;',
    a: 'if (boton.disabled) return;',
    cae: 'PANTALLA: pulsar no envía',
  },
];

const PNG = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==';
const TRAZO = `data:image/png;base64,${PNG}`;
const TRABAJO = 9;
const TELEFONO = '34000001688'; // rango imposible (SCRUM-262)
const esperar = (ms) => new Promise((r) => setTimeout(r, ms));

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

const parteFirmado = () => ({ ...parteBorrador(), estado: 'firmado', firmadoAt: new Date('2026-12-23T10:05:00.000Z'), firmadoPorNombre: 'Ana Prueba', signatureUrl: TRAZO });

const banco = {};
function reiniciar(fila = parteFirmado()) {
  Object.assign(banco, {
    fila, filasWa: [], consultas: [], siguiente: 1, ventanaAbierta: false,
    cliente: { id: CLIENTE, merchantId: MERCHANT, name: 'Ana Prueba', phone: TELEFONO, mobile: null, taxId: null, waOptOut: false },
    trabajo: { id: TRABAJO, merchantId: MERCHANT, customerId: CLIENTE, titulo: 'Cambio de caldera' },
    merchant: { id: MERCHANT, name: 'Fontanería 1688', legalName: null, taxId: null, address: null, whatsappPhone: null, logoUrl: null,
      country: 'ES', timezone: 'Europe/Madrid', flags: null },
    plantillas: [], documentos: [], subidas: [], subidaLenta: 0, respuesta: {},
  });
}
reiniciar();

const deSuNegocio = (fila, where) => (fila && where.id === fila.id && where.merchantId === fila.merchantId ? structuredClone(fila) : null);
/** El `where` de los mensajes, de verdad: igualdad, `not`, `notIn` y `gte`. Lo que no conoce, lo dice. */
function casa(fila, where) {
  return Object.entries(where).every(([k, v]) => {
    if (v === null || typeof v !== 'object') return (fila[k] ?? null) === v;
    if ('not' in v) return fila[k] !== v.not;
    if ('notIn' in v) return !v.notIn.includes(fila[k]);
    if ('gte' in v) return fila[k] >= v.gte;
    throw new Error(`CIEGO: el doble no sabe leer ${k}: ${JSON.stringify(v)}`);
  });
}
inyectarBase({
  'parteTrabajo.findFirst': ({ where }) => deSuNegocio(banco.fila, where),
  'parteTrabajo.update': ({ data }) => { Object.assign(banco.fila, structuredClone(data)); return structuredClone(banco.fila); },
  'job.findFirst': ({ where }) => deSuNegocio(banco.trabajo, where),
  'customer.findFirst': ({ where }) => { banco.consultas.push(where); return deSuNegocio(banco.cliente, where); },
  'merchant.findUnique': () => structuredClone(banco.merchant),
  'whatsAppMessage.findFirst': ({ where }) => (where.type === 'inbound'
    ? (banco.ventanaAbierta ? { id: 1 } : null)
    : [...banco.filasWa].reverse().find((f) => casa(f, where)) ?? null),
  'whatsAppMessage.findMany': ({ where }) => banco.filasWa.filter((f) => casa(f, where)).map((f) => ({ ...f })),
  'whatsAppMessage.create': ({ data }) => { const f = { id: banco.siguiente++, createdAt: new Date(), ...data }; banco.filasWa.push(f); return { ...f }; },
  'whatsAppMessage.update': ({ where, data }) => Object.assign(banco.filasWa.find((f) => f.id === where.id), data),
  'whatsAppMessage.deleteMany': ({ where }) => { banco.filasWa = banco.filasWa.filter((f) => !casa(f, where)); return { count: 1 }; },
}, [RUTAS, SERVICIO]);

// Los senders, envueltos: apuntan lo que se pide y llaman al de verdad (en dry-run).
const wa = moduloDeDist('../dist/integrations/whatsapp.js');
const deVerdad = { plantilla: wa.sendWhatsAppTemplate, documento: wa.sendWhatsAppDocument, subida: wa.uploadWhatsAppMedia };
wa.sendWhatsAppTemplate = async (p) => { banco.plantillas.push(p); return banco.respuesta.plantilla ?? deVerdad.plantilla(p); };
wa.sendWhatsAppDocument = async (p) => { banco.documentos.push(p); return banco.respuesta.documento ?? deVerdad.documento(p); };
wa.uploadWhatsAppMedia = async (p) => { banco.subidas.push(p); await esperar(banco.subidaLenta); return 'subida' in banco.respuesta ? banco.respuesta.subida : deVerdad.subida(p); };

const router = moduloDeDist(RUTAS).default;
async function pedir(metodo, ruta, body) {
  const capa = router.stack.find((l) => l.route && l.route.path === ruta && l.route.methods[metodo]);
  assert.ok(capa, `🔴 CIEGO: no encuentro ${metodo} ${ruta}`);
  const r = { status: 200, data: undefined };
  const res = { status(x) { r.status = x; return res; }, json(j) { r.data = j; return res; }, setHeader() {} };
  await capa.route.stack.at(-1).handle(reqDeSesion({ rol: 'admin', merchantId: MERCHANT, params: { id: '1688' }, body, headers: {} }), res);
  return r;
}
const enviar = () => pedir('post', '/:id/enviar-whatsapp', {});
const verEnvio = async () => (await pedir('get', '/:id')).data.envioWhatsApp;
const envios = () => banco.plantillas.length + banco.documentos.length;
const delParte = (estado) => banco.filasWa.filter((f) => f.relatedType === 'parte' && f.status === estado);

// ═══ FIRMAR ════════════════════════════════════════════════════════════════════════════════════
test('SCRUM-1688 · 🔴 firmar un parte no manda NADA: ni el cliente, ni el técnico, ni las dos', async () => {
  reiniciar(parteBorrador());
  const r = await pedir('post', '/:id/firmar', { signatureData: TRAZO, firmadoPorNombre: 'Ana Prueba', firmadoPorCalidad: 'el_propio_cliente' });
  assert.equal(r.status, 200);
  assert.ok(banco.fila.firmadoAt, 'CIEGO: la firma no se guardó');
  assert.equal((await pedir('post', '/:id/firmar-tecnico', { signatureData: TRAZO, firmadoTecnicoNombre: 'Teo' })).status, 200);
  await esperar(400);
  assert.deepEqual([envios(), banco.subidas.length, banco.filasWa.length], [0, 0, 0], '🔴 firmar ha mandado un WhatsApp al cliente');
  // CONTROL: el mismo banco SÍ ve un envío cuando se pide.
  assert.deepEqual((await enviar()).data, { ok: true, sent: true });
  assert.equal(envios(), 1);
});

// ═══ ENVIAR ════════════════════════════════════════════════════════════════════════════════════
test('SCRUM-1688 · 🔴 enviar manda el PDF con las tres variables, y la ficha dice cuándo salió', async () => {
  reiniciar();
  assert.deepEqual(await verEnvio(), { nombre: 'Ana Prueba', telefono: TELEFONO, enviado: null });
  assert.deepEqual((await enviar()).data, { ok: true, sent: true });
  const [p] = banco.plantillas;
  assert.equal(p.templateName, 'albaran_firmado_es');
  assert.equal(p.to, TELEFONO, '🔴 sale a otro número que el que enseña la ficha');
  assert.deepEqual(p.components.find((c) => c.type === 'body').parameters.map((x) => x.text), ['Ana Prueba', 'PT-2026-1688', 'Cambio de caldera']);
  assert.equal(p.components.find((c) => c.type === 'header').parameters[0].document.filename, 'PT-2026-1688.pdf');
  assert.equal(banco.subidas[0].buffer.subarray(0, 5).toString('latin1'), '%PDF-', '🔴 lo adjunto no es un PDF');
  assert.deepEqual([delParte('sent').length, delParte('queued').length], [1, 0], 'una fila: la del envío');
  const v = await verEnvio();
  assert.match(v.enviado.fecha, /^\d+ de \w+ de \d{4}$/);
  assert.match(v.enviado.hora, /^\d\d:\d\d$/);
});

test('SCRUM-1688 · 🔴 dos toques a la vez: un solo mensaje', async () => {
  reiniciar(); banco.subidaLenta = 80;
  const primero = enviar();
  await esperar(25);
  const segundo = await enviar();
  assert.deepEqual([segundo.status, segundo.data.message], [409, 'Este envío todavía no está confirmado. Espera unos minutos y vuelve a mirar.']);
  assert.equal((await primero).data.sent, true);
  assert.equal(envios(), 1, '🔴 el cliente recibe dos');
});

test('SCRUM-1688 · 🔴 ya enviado: otra pestaña no manda otro; si Meta lo da por fallido o cambia el teléfono, sí', async () => {
  reiniciar();
  await enviar();
  assert.deepEqual((await enviar()).data, { ok: true, sent: true });
  assert.equal(envios(), 1, '🔴 el cliente recibe dos');
  delParte('sent')[0].status = 'failed';
  assert.equal((await verEnvio()).enviado, null);
  await enviar();
  assert.equal(envios(), 2);
  banco.cliente.mobile = '34000001689';
  assert.deepEqual(await verEnvio(), { nombre: 'Ana Prueba', telefono: '34000001689', enviado: null });
  await enviar();
  assert.deepEqual([envios(), banco.plantillas.at(-1).to], [3, '34000001689']);
});

test('SCRUM-1688 · con la ventana de 24 h abierta va como documento; rechazado, cae a la plantilla', async () => {
  reiniciar(); banco.ventanaAbierta = true;
  assert.equal((await enviar()).data.sent, true);
  assert.deepEqual([banco.documentos.length, banco.plantillas.length], [1, 0]);
  assert.ok(banco.documentos[0].mediaId, '🔴 el PDF es privado: tiene que ir por media_id, no por enlace');
  assert.equal(banco.documentos[0].caption, undefined, 'sin texto nuevo');
  reiniciar(); banco.ventanaAbierta = true; banco.respuesta.documento = { ok: false, error: 'x', desenlace: 'rechazado' };
  await enviar();
  assert.deepEqual([banco.documentos.length, banco.plantillas.length], [1, 1]);
});

test('SCRUM-1688 · 🔴 sin respuesta de Meta: ni plantilla además, ni otro envío detrás', async () => {
  reiniciar(); banco.ventanaAbierta = true; banco.respuesta.documento = { ok: false, error: 'timeout', desenlace: 'sin_respuesta' };
  assert.deepEqual([(await enviar()).status, (await enviar()).status], [409, 409]);
  assert.deepEqual([banco.documentos.length, banco.plantillas.length], [1, 0], '🔴 el primero pudo salir');
  // Pasado el rato, quien pulsa puede volver a mandarlo.
  delParte('queued')[0].createdAt = new Date(Date.now() - 11 * 60 * 1000);
  delete banco.respuesta.documento;
  assert.equal((await enviar()).data.sent, true);
});

test('SCRUM-1688 · un fallo claro lo dice y deja volver a intentarlo', async () => {
  reiniciar(); banco.respuesta.subida = null;
  const r = await enviar();
  assert.deepEqual([r.status, r.data.sent, r.data.error], [200, false, 'media_upload_failed']);
  delete banco.respuesta.subida;
  banco.respuesta.plantilla = { ok: false, reason: 'customer_daily_cap' };
  assert.equal((await enviar()).data.error, 'customer_daily_cap');
  delete banco.respuesta.plantilla;
  assert.equal((await enviar()).data.sent, true);
});

test('SCRUM-1688 · CONTROL: sin la firma del cliente no hay envío ni a quién enseñar', async () => {
  reiniciar({ ...parteBorrador(), estado: 'firmado', firmadoTecnicoAt: new Date(), firmadoTecnicoNombre: 'Teo' });
  assert.equal(await verEnvio(), null);
  assert.equal((await enviar()).status, 409);
  assert.equal(envios(), 0);
});

test('SCRUM-1688 · 🔴 un cliente sin teléfono no recibe nada, y se dice', async () => {
  reiniciar(); banco.cliente.phone = null;
  assert.equal((await verEnvio()).telefono, null);
  const r = await enviar();
  assert.deepEqual([r.status, r.data.error, r.data.message], [409, 'customer_missing_phone', 'Este cliente no tiene WhatsApp guardado.']);
  assert.deepEqual([envios(), banco.subidas.length], [0, 0]);
});

test('SCRUM-1688 · el botón de emergencia y el cliente silenciado cortan el envío, y queda apuntado', async () => {
  for (const [flags, motivo] of [
    [{ OUTBOUND_TO_CUSTOMERS_ENABLED: false }, 'envios_apagados'],
    [{ CLIENTES_SILENCIADOS: [{ id: CLIENTE, desde: '2026-12-01' }] }, 'cliente_silenciado'],
  ]) {
    reiniciar(); banco.merchant.flags = flags;
    assert.equal((await enviar()).data.sent, false);
    assert.equal(envios(), 0);
    assert.deepEqual(delParte('failed').map((f) => f.error), [motivo]);
  }
});

test('SCRUM-1688 · 🔴 el PDF de un cliente no le llega a otro: el parte y su trabajo discrepan', async () => {
  reiniciar(); banco.trabajo.customerId = 777;
  assert.equal((await verEnvio()).telefono, null);
  assert.equal((await enviar()).status, 409);
  assert.equal(envios(), 0);
});

test('SCRUM-1688 · el cliente se busca SIEMPRE dentro de su negocio', async () => {
  reiniciar();
  await enviar();
  assert.ok(banco.consultas.length > 0, 'CIEGO: nadie ha buscado al cliente');
  for (const w of banco.consultas) assert.equal(w.merchantId, MERCHANT);
  reiniciar(); banco.cliente.merchantId = MERCHANT + 1;
  assert.equal((await enviar()).status, 409);
  assert.equal(envios(), 0);
});

// ═══ PANTALLA ══════════════════════════════════════════════════════════════════════════════════
const EN_PANTALLA = {
  id: 13, jobId: 7, customerId: 3, numero: 'PT-2026-013', clienteNombre: 'Ana Prueba', fecha: '2026-12-23T08:00:00.000Z',
  obra: '', referencia: '', entrada: '09:00', salida: '11:00', tecnicos: [], tipo: 'averia', notas: '',
  lineas: [{ bloque: 'mano_obra', unds: 2, descripcion: 'Cambio de grifo' }], estado: 'firmado', firmoElCliente: true, firmoElTecnico: true,
  puedeEditarContenido: { ok: false, motivo: 'firmado' }, puedeEditarPrecios: { ok: true, motivo: null }, firmas: null,
  envioWhatsApp: { nombre: 'Ana Prueba', telefono: TELEFONO, enviado: null },
};
async function pintar(parte, alEnviar = () => ({ ok: true, sent: true })) {
  const posts = [];
  const responder = (cuerpo) => ({ ok: true, status: 200, statusText: '200', headers: { get: () => 'application/json' }, json: async () => cuerpo, text: async () => JSON.stringify(cuerpo) });
  const estado = { parte };
  const fetch = async (url, o) => {
    if (/enviar-whatsapp$/.test(String(url))) { posts.push([o.method, String(url).replace(/^.*\/admin/, '/admin')]); return responder(await alEnviar(estado)); }
    return responder(/\/admin\/partes\/13$/.test(String(url)) ? estado.parte : {});
  };
  const b = cargarDashboard(RAIZ, { red: { fetch, navigator: { onLine: true } } });
  const caja = b.mk('div');
  b.ctx.document.body.appendChild(caja);
  assert.equal(await b.ctx.window.renderParteDetailView(caja, 13), true, '🔴 CIEGO: la ficha no se pintó');
  return { posts, uno: (sel) => caja.querySelector(sel) };
}
const texto = (n) => String(n.textContent).trim();

test('SCRUM-1688 · 🔴 PANTALLA: pulsar no envía; pregunta con el cliente y el teléfono; Cancelar, 0; «Sí, enviar», 1', async () => {
  const p = await pintar(EN_PANTALLA, (e) => {
    e.parte = { ...EN_PANTALLA, envioWhatsApp: { ...EN_PANTALLA.envioWhatsApp, enviado: { fecha: '23 de diciembre de 2026', hora: '13:05' } } };
    return { ok: true, sent: true };
  });
  assert.equal(texto(p.uno('[data-parte-whatsapp]')), 'Enviar por WhatsApp');
  p.uno('[data-parte-whatsapp]').click();
  await esperar(10);
  assert.equal(p.posts.length, 0, '🔴 un toque ha mandado el WhatsApp');
  const caja = p.uno('[data-confirmar-envio]');
  assert.deepEqual([...caja.querySelectorAll('p')].map(texto), ['¿Enviar este parte a Ana Prueba?', `Le llegará por WhatsApp al ${TELEFONO}.`]);
  assert.deepEqual([...caja.querySelectorAll('button')].map(texto), ['Sí, enviar', 'Cancelar']);
  p.uno('[data-confirmar-envio-cancelar]').click();
  await esperar(10);
  assert.equal(p.posts.length, 0, '🔴 «Cancelar» ha mandado el WhatsApp');
  p.uno('[data-parte-whatsapp]').click();
  await esperar(10);
  const si = p.uno('[data-confirmar-envio-enviar]');
  si.click(); si.click();
  await esperar(60);
  assert.deepEqual(p.posts, [['POST', '/admin/partes/13/enviar-whatsapp']]);
  assert.equal(p.uno('[data-parte-whatsapp]'), null, 'enviado: sin botón');
  assert.equal(texto(p.uno('[data-parte-enviado]')), 'Enviado por WhatsApp el 23 de diciembre de 2026 a las 13:05');
});

test('SCRUM-1688 · 🔴 PANTALLA: sin teléfono no pregunta ni manda, y lo dice; si el envío no sale, dice por qué', async () => {
  const p = await pintar({ ...EN_PANTALLA, envioWhatsApp: { nombre: 'Ana Prueba', telefono: null, enviado: null } });
  p.uno('[data-parte-whatsapp]').click();
  await esperar(10);
  assert.equal(p.uno('[data-confirmar-envio]'), null);
  assert.equal(p.posts.length, 0);
  assert.equal(texto(p.uno('[data-parte-whatsapp-aviso]')), 'Este cliente no tiene WhatsApp guardado.');
  const f = await pintar(EN_PANTALLA, () => ({ ok: true, sent: false, error: 'daily_cap', message: 'Tope de hoy.' }));
  f.uno('[data-parte-whatsapp]').click();
  await esperar(10);
  f.uno('[data-confirmar-envio-enviar]').click();
  await esperar(30);
  assert.equal(texto(f.uno('[data-parte-whatsapp-aviso]')), 'Tope de hoy.');
  assert.equal(f.uno('[data-parte-whatsapp]').disabled, false, 'se puede volver a intentar');
});

test('SCRUM-1688 · PANTALLA: sin la firma del cliente, o sin saber a quién va, no hay botón', async () => {
  for (const cambio of [{ firmoElCliente: false }, { envioWhatsApp: null }, { envioWhatsApp: undefined }]) {
    const p = await pintar({ ...EN_PANTALLA, ...cambio });
    assert.equal(p.uno('[data-parte-whatsapp]'), null);
  }
});
