// tests/scrum2196d-firma-que-no-es-imagen.test.mjs — SCRUM-2196d
//
// EN EL PARTE Y EN EL ALBARÁN SÓLO ENTRA COMO FIRMA UNA IMAGEN. Las cuatro rutas, por su manejador real, con la base
// doblada: lo que no es una imagen recibe 400 `firma_invalida` con el mensaje de siempre y no escribe nada; una firma
// sana entra igual que antes. Y el código es el que la cola del móvil da por definitivo: sale una vez y se dice.
import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { reqDeSesion } from './_arnes-de-router.mjs';
import { inyectarBase, moduloDeDist, MERCHANT, CLIENTE } from './_envio-doblado.mjs';
import { bancoDelParte } from './_banco-firma-del-parte.mjs';
import { cargarDashboard } from './_banco-vistas.mjs';
import { png, jpeg } from './_imagenes-de-prueba.mjs';

export const MUTACIONES_QUE_ME_TUMBAN = [
  { fichero: 'src/core/imagenes/imagenLegible.ts', de: '  return firmaLegible(dataUri); // SCRUM-2196d', a: '  return firmaLegible(dataUri) || !esPng(bytesDe(dataUri));', cae: 'SCRUM-2196d · 🔴 parte · cliente' },
  { fichero: 'src/core/imagenes/imagenLegible.ts', de: '  return firmaLegible(dataUri); // SCRUM-2196d', a: '  return false;', cae: 'SCRUM-2196d · una firma sana entra en las cuatro' },
  { fichero: 'src/modules/jobs/app/routes/albaranes.routes.ts', de: ' || (signatureData.length <= FIRMA_MAX_CHARS && !firmaAdmisible(signatureData))', a: '', cae: 'SCRUM-2196d · 🔴 albarán · en obra' },
  { fichero: 'src/modules/jobs/app/routes/albaranPublic.routes.ts', de: ' || (signatureData.length <= FIRMA_MAX_CHARS && !firmaAdmisible(signatureData))', a: '', cae: 'SCRUM-2196d · 🔴 albarán · por el enlace' },
  { fichero: 'src/modules/jobs/app/routes/albaranes.routes.ts', de: "res.status(400).json({ error: 'firma_invalida'", a: "res.status(422).json({ error: 'firma_invalida'", cae: 'SCRUM-2196d · 🔴 la cola del móvil' },
];

const uri = (b, tipo = 'png') => `data:image/${tipo};base64,${b.toString('base64')}`;
const SANAS = { png: uri(png({ alfa: true })), jpeg: uri(jpeg(), 'jpeg') };
const NO_SON_IMAGEN = {
  'un texto': uri(Buffer.from('no es una imagen')),
  'un texto que dice ser JPEG': uri(Buffer.from('no es una imagen'), 'jpeg'),
  'nada': uri(Buffer.alloc(0)),
  'otro formato': uri(Buffer.from('GIF89a, que no es de los dos que se admiten')),
};

const PARTES = '../dist/modules/jobs/app/routes/partes.routes.js';
const ALBARANES = '../dist/modules/jobs/app/routes/albaranes.routes.js';

/** Un manejador real sobre una fila que recuerda lo escrito. */
function enElPanel(modulo, ruta, modelo, fila, cuerpo, mas = {}) {
  const escrito = [];
  inyectarBase({
    [`${modelo}.findFirst`]: () => structuredClone(fila),
    [`${modelo}.findUnique`]: () => structuredClone(fila),
    [`${modelo}.update`]: ({ data }) => { escrito.push(data); Object.assign(fila, data); return structuredClone(fila); },
    ...mas,
  }, [modulo]);
  const capa = moduloDeDist(modulo).default.stack.find((l) => l.route?.path === ruta && l.route.methods.post);
  assert.ok(capa, `🔴 CIEGO: no encuentro POST ${ruta}`);
  return async (signatureData) => {
    const r = { status: 200, data: undefined };
    const res = { status(s) { r.status = s; return res; }, json(j) { r.data = JSON.parse(JSON.stringify(j)); return res; }, setHeader() { return res; } };
    const callar = console.error; console.error = () => {};
    try {
      await capa.route.stack.at(-1).handle(reqDeSesion({ rol: 'admin', merchantId: MERCHANT, params: { id: String(fila.id) }, headers: {}, ip: '127.0.0.1', socket: {}, body: { signatureData, ...cuerpo } }), res);
    } finally { console.error = callar; }
    return { ...r, escrituras: escrito.filter((d) => 'signatureUrl' in d || 'signatureTecnicoUrl' in d).length, guardada: fila.signatureUrl ?? fila.signatureTecnicoUrl ?? null };
  };
}
const parte = () => ({
  id: 2196, merchantId: MERCHANT, jobId: null, customerId: null, numero: 'PT-2026-2196', fecha: '2026-12-24T08:00:00.000Z', obra: 'C/ Mayor 3',
  referencia: null, entrada: '09:00', salida: '11:00', desplazamientos: null, kilometros: null, tecnicos: [], tipo: 'reparacion_asistencia',
  lineas: [{ id: 'l1', bloque: 'mano_obra', unds: 2, descripcion: 'Hora de oficial', precioUnitario: 30, tipoIva: 0.21 }], notas: null, estado: 'borrador',
  firmadoAt: null, firmadoPorNombre: null, firmadoPorCalidad: null, signatureUrl: null, firmadoTecnicoAt: null, firmadoTecnicoNombre: null,
  signatureTecnicoUrl: null, contenidoHash: null, contenidoVersion: null,
});
const albaran = () => ({
  id: 2197, merchantId: MERCHANT, jobId: 9, numero: 'ALB-2026-2197', fecha: new Date('2026-12-24T08:00:00Z'), estado: 'emitido', version: 3,
  firmaToken: null, modoValoracion: 'SIN_VALORAR', lineas: [], notas: null, lugarEntrega: null, signatureUrl: null, firmadoAt: null,
  firmadoPorNombre: null, firmadoPorCalidad: null, evidenciaFirma: null, pdfUrl: null,
});
const DEL_PANEL = 'La firma debe ser una imagen PNG o JPEG (data-URI base64).';
const RUTAS = {
  'parte · cliente': { mensaje: DEL_PANEL, abrir: () => enElPanel(PARTES, '/:id/firmar', 'parteTrabajo', parte(), { firmadoPorNombre: 'Ana', firmadoPorCalidad: 'el_propio_cliente' }) },
  'parte · técnico': { mensaje: DEL_PANEL, abrir: () => enElPanel(PARTES, '/:id/firmar-tecnico', 'parteTrabajo', parte(), { firmadoTecnicoNombre: 'Teo' }) },
  'albarán · en obra': {
    mensaje: DEL_PANEL,
    abrir: () => enElPanel(ALBARANES, '/:id/firmar', 'albaran', albaran(), { firmadoPorNombre: 'Ana', firmadoPorCalidad: '' }, {
      'job.findUnique': () => ({ id: 9, customerId: CLIENTE, titulo: 'Caldera', direccion: null, merchantId: MERCHANT }),
      'job.findFirst': () => ({ id: 9, customerId: CLIENTE, titulo: 'Caldera', quoteId: null }),
      'customer.findFirst': () => null,
      'customer.findUnique': () => ({ id: CLIENTE, name: 'Cliente 2196', legalName: null, taxId: null }),
      'merchant.findUnique': () => ({ id: MERCHANT, name: 'Taller 2196', legalName: null, taxId: null }),
    }),
  },
  'albarán · por el enlace': {
    mensaje: 'La firma no es válida.',
    abrir: () => {
      const b = bancoDelParte();
      return async (signatureData) => ({ ...(await b.firmar({ signatureData })), escrituras: b.cuenta.escrituras, guardada: b.fila.signatureUrl });
    },
  },
};

const noEntra = (nombre) => async () => {
  const { mensaje, abrir } = RUTAS[nombre];
  for (const [que, firma] of Object.entries(NO_SON_IMAGEN)) {
    const r = await abrir()(firma);
    assert.deepEqual([r.status, r.data, r.escrituras, r.guardada], [400, { error: 'firma_invalida', message: mensaje }, 0, null], `🔴 ${que}`);
  }
};
test('SCRUM-2196d · 🔴 parte · cliente: lo que no es una imagen no entra, y no se guarda nada', noEntra('parte · cliente'));
test('SCRUM-2196d · 🔴 parte · técnico: lo que no es una imagen no entra, y no se guarda nada', noEntra('parte · técnico'));
test('SCRUM-2196d · 🔴 albarán · en obra: lo que no es una imagen no entra, y no se guarda nada', noEntra('albarán · en obra'));
test('SCRUM-2196d · 🔴 albarán · por el enlace: lo que no es una imagen no entra, y no se guarda nada', noEntra('albarán · por el enlace'));

test('SCRUM-2196d · una firma sana entra en las cuatro, y se guarda tal cual', async () => {
  for (const [nombre, { abrir }] of Object.entries(RUTAS)) {
    for (const firma of Object.values(SANAS)) {
      const r = await abrir()(firma);
      assert.deepEqual([r.status, r.escrituras, r.guardada === firma], [200, 1, true], `🔴 ${nombre}: ${JSON.stringify(r.data)}`);
    }
  }
});

test('SCRUM-2196d · tras un rechazo, el mismo documento se puede firmar bien', async () => {
  for (const [nombre, { abrir }] of Object.entries(RUTAS)) {
    const firmar = abrir();
    assert.equal((await firmar(NO_SON_IMAGEN['un texto'])).status, 400, nombre);
    assert.equal((await firmar(SANAS.png)).status, 200, `🔴 ${nombre}: el rechazo ha dejado el documento sin poder firmarse`);
  }
});

test('SCRUM-2196d · 🔴 la cola del móvil da esa respuesta por definitiva: ni la reintenta sin fin ni la toma por subida', async () => {
  const { ctx } = cargarDashboard(path.resolve(import.meta.dirname, '..'));
  for (const [nombre, { abrir }] of Object.entries(RUTAS)) {
    const r = await abrir()(NO_SON_IMAGEN['un texto']);
    const error = { status: r.status, code: r.data.error };
    assert.equal(ctx.elServidorLaRechaza(error), true, `🔴 ${nombre}: ${r.status} ${r.data.error} se queda en la cola para siempre`);
    assert.equal(ctx.elServidorYaLaTiene(error), false, `🔴 ${nombre}: la cola la daría por subida`);
  }
  assert.equal(ctx.elServidorLaRechaza({ status: 422, code: 'firma_invalida' }), false, 'control: la cola mira también el número');
});
