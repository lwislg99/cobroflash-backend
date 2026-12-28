// SCRUM-1762ar · EL PARTE FIRMADO DICE LO QUE DECÍA EL DÍA QUE SE FIRMÓ.
//
// El papel leía en vivo la ficha del cliente y la de la empresa. Ahora la primera firma guarda una copia
// (`papelCongelado`) en la misma escritura que la huella, y con copia manda ella: PDF, ficha y listas de la oficina.
// Se corren las RUTAS de verdad (de `dist`) y se lee el texto del PDF. El doble de la base guarda el parte y APLICA el
// `select`: una columna que la consulta no pida, aquí tampoco llega.
import test from 'node:test';
import assert from 'node:assert/strict';
import { inyectarBase, moduloDeDist, MERCHANT, CLIENTE } from './_envio-doblado.mjs';
import { reqDeSesion } from './_arnes-de-router.mjs';
import { textoDePdf } from './_pdf-texto.mjs';
import { firmaDePrueba } from './_imagenes-de-prueba.mjs';

const RUTAS = '../dist/modules/jobs/app/routes/partes.routes.js';

export const MUTACIONES_QUE_ME_TUMBAN = [
  { // La firma del cliente no guarda la copia.
    fichero: 'src/modules/jobs/app/routes/partes.routes.ts',
    de: "        signatureUrl: signatureData,\n        contenidoHash,\n        contenidoVersion: parte.contenidoVersion ?? versionDeContenido(parte),\n        papelCongelado: papel,\n",
    a: "        signatureUrl: signatureData,\n        contenidoHash,\n        contenidoVersion: parte.contenidoVersion ?? versionDeContenido(parte),\n",
    cae: 'SCRUM-1762ar · 🔴 la primera firma guarda la copia en la misma escritura que la huella, firme quien firme; la segunda no la toca',
  },
  { // Ni la del técnico.
    fichero: 'src/modules/jobs/app/routes/partes.routes.ts',
    de: "        signatureTecnicoUrl: signatureData,\n        contenidoHash,\n        contenidoVersion: parte.contenidoVersion ?? versionDeContenido(parte),\n        papelCongelado: papel,\n",
    a: "        signatureTecnicoUrl: signatureData,\n        contenidoHash,\n        contenidoVersion: parte.contenidoVersion ?? versionDeContenido(parte),\n",
    cae: 'SCRUM-1762ar · 🔴 la primera firma guarda la copia en la misma escritura que la huella, firme quien firme; la segunda no la toca',
  },
  { // La segunda firma la reescribe, o rellena un parte firmado antes de esto.
    fichero: 'src/modules/jobs/app/routes/partes.routes.ts', de: '  if (parte.contenidoHash) return undefined;\n', a: '',
    cae: 'SCRUM-1762ar · 🔴 un parte firmado antes de esto se queda como estaba, también con la segunda firma',
  },
  { // El cliente se vuelve a leer de su ficha.
    fichero: 'src/modules/jobs/app/routes/partes.routes.ts', de: '  if (papel) return { clienteNombre: papel.cliente.nombre, clienteNif: papel.cliente.nif };\n', a: '',
    cae: 'SCRUM-1762ar · 🔴 firmado, cambian el cliente, la empresa y la zona: el PDF y la ficha dicen lo mismo y la huella cuadra',
  },
  { // La empresa del PDF, la de hoy.
    fichero: 'src/modules/jobs/app/routes/partes.routes.ts', de: '...(papel?.empresa ?? empresaDelPapel(merchant)),', a: '...empresaDelPapel(merchant),',
    cae: 'SCRUM-1762ar · 🔴 firmado, cambian el cliente, la empresa y la zona: el PDF y la ficha dicen lo mismo y la huella cuadra',
  },
  { // La zona del PDF, la de hoy.
    fichero: 'src/modules/jobs/app/routes/partes.routes.ts', de: '  const zona = papel?.zonas.pintar ?? zonaAlPintar(merchant);', a: '  const zona = zonaAlPintar(merchant);',
    cae: 'SCRUM-1762ar · 🔴 firmado, cambian el cliente, la empresa y la zona: el PDF y la ficha dicen lo mismo y la huella cuadra',
  },
  { // Los tramos del PDF, con la zona de hoy.
    fichero: 'src/modules/jobs/app/routes/partes.routes.ts', de: 'papel?.zonas ?? { aMano: zonaDelMerchant(merchant) });', a: '{ aMano: zonaDelMerchant(merchant) });',
    cae: 'SCRUM-1762ar · 🔴 firmado, cambian el cliente, la empresa y la zona: el PDF y la ficha dicen lo mismo y la huella cuadra',
  },
  { // Los de la ficha, también.
    fichero: 'src/modules/jobs/app/routes/partes.routes.ts', de: 'found.parte.id, papelCongelado(found.parte)?.zonas);', a: 'found.parte.id);',
    cae: 'SCRUM-1762ar · 🔴 firmado, cambian el cliente, la empresa y la zona: el PDF y la ficha dicen lo mismo y la huella cuadra',
  },
  { // Y las firmas de la ficha.
    fichero: 'src/modules/jobs/app/routes/partes.routes.ts', de: 'firmasParaVer(found.parte, papelCongelado(found.parte)?.zonas.pintar ?? zona)', a: 'firmasParaVer(found.parte, zona)',
    cae: 'SCRUM-1762ar · 🔴 firmado, cambian el cliente, la empresa y la zona: el PDF y la ficha dicen lo mismo y la huella cuadra',
  },
  { // Una sola zona para todo: lo escrito a mano se movería.
    fichero: 'src/modules/jobs/domain/papelDelParte.ts', de: 'aMano: zonaDelMerchant(ficha) }', a: 'aMano: zonaAlPintar(ficha) }',
    cae: 'SCRUM-1762ar · 🔴 firmado, cambian el cliente, la empresa y la zona: el PDF y la ficha dicen lo mismo y la huella cuadra',
  },
  { // Las listas de la oficina, con el nombre de hoy.
    fichero: 'src/modules/jobs/app/routes/partes.routes.ts', de: '  if (papel) return papel.cliente.nombre;\n', a: '',
    cae: 'SCRUM-1762ar · 🔴 las dos listas de la oficina llaman al cliente como el papel firmado',
  },
  { // «Por facturar» no pide la columna.
    fichero: 'src/modules/jobs/domain/partesSinFacturar.ts', de: 'lineas: true, papelCongelado: true },', a: 'lineas: true },',
    cae: 'SCRUM-1762ar · 🔴 las dos listas de la oficina llaman al cliente como el papel firmado',
  },
];

const TRAZO = firmaDePrueba('1762ar');
const EL_CLIENTE = { name: 'Ana Prueba', taxId: '00000001R' };
const LA_EMPRESA = {
  name: 'Fontanería Uno', legalName: 'Fontanería Uno SL', taxId: 'B00000001', address: 'Calle Uno 1', whatsappPhone: '34000001762', timezone: null, country: 'ES',
};
const OTRO_CLIENTE = { name: 'Berta Cambiada', taxId: '00000002W' };
const OTRA_EMPRESA = {
  name: 'Cambiada', legalName: 'Cambiada SL', taxId: 'B00000002', address: 'Avenida Dos 2', whatsappPhone: '34000009999', timezone: 'America/New_York', country: 'ES',
};
const LA_COPIA = {
  v: 1,
  cliente: { nombre: 'Ana Prueba', nif: '00000001R' },
  empresa: { nombre: 'Fontanería Uno SL', nif: 'B00000001', direccion: 'Calle Uno 1', telefono: '34000001762' },
  zonas: { pintar: 'Europe/Madrid', aMano: 'UTC' },
};
const DE_HOY = ['Berta Cambiada', '00000002W', 'Cambiada SL', 'B00000002', 'Avenida Dos 2', '34000009999'];

const banco = {};
function poner(extra = {}) {
  Object.assign(banco, {
    cliente: { id: CLIENTE, merchantId: MERCHANT, phone: '34000001763', mobile: null, waOptOut: false, ...EL_CLIENTE },
    empresa: { id: MERCHANT, email: 'demo@yaqu.app', logoUrl: null, flags: null, ...LA_EMPRESA },
    parte: {
      id: 1762, merchantId: MERCHANT, jobId: 9, customerId: CLIENTE, numero: 'PT-2026-1762', fecha: new Date('2026-12-28T10:00:00Z'), obra: 'Portal 3',
      referencia: null, entrada: null, salida: null, desplazamientos: null, kilometros: null, tecnicos: [], tipo: null, equipmentId: null, checklist: null,
      lineas: [{ id: 'l1', bloque: 'mano_obra', unds: 1, descripcion: 'Hora' }], notas: null, estado: 'borrador', invoiceId: null,
      firmadoAt: null, firmadoPorNombre: null, firmadoPorCalidad: null, signatureUrl: null,
      firmadoTecnicoAt: null, firmadoTecnicoNombre: null, signatureTecnicoUrl: null, contenidoHash: null, contenidoVersion: null, papelCongelado: null,
      createdAt: new Date('2026-12-28T10:00:00Z'), updatedAt: new Date('2026-12-28T10:00:00Z'), ...extra,
    },
    tramos: [
      { id: 1, inicio: new Date('2026-12-28T09:00:00Z'), fin: new Date('2026-12-28T10:15:00Z'), minutos: null, origen: 'manual', dia: null, createdAt: new Date('2026-12-28T12:00:00Z') },
      { id: 2, inicio: new Date('2026-12-28T11:00:00Z'), fin: new Date('2026-12-28T11:20:00Z'), minutos: null, origen: 'fichaje', dia: null, createdAt: new Date('2026-12-28T11:20:00Z') },
    ],
    equipo: { id: 5, brand: 'Marca Uno', modelName: 'Modelo Uno', serialNumber: 'SERIE-1' },
    escrituras: [],
    trasLeerElCliente: null,
  });
}
const cambiarLasFichas = () => { Object.assign(banco.cliente, OTRO_CLIENTE); Object.assign(banco.empresa, OTRA_EMPRESA); };
const conSelect = (fila, select) => (select ? Object.fromEntries(Object.keys(select).map((k) => [k, fila[k]])) : { ...fila });
const delNegocio = (where) => where.merchantId === MERCHANT;

inyectarBase({
  'merchant.findUnique': ({ where, select }) => (where.id === MERCHANT ? conSelect(banco.empresa, select) : null),
  'parteTrabajo.findFirst': ({ where, select }) => (where.id === banco.parte.id && delNegocio(where) ? conSelect(banco.parte, select) : null),
  'parteTrabajo.findMany': ({ where, select }) => (delNegocio(where) && where.estado === banco.parte.estado ? [conSelect(banco.parte, select)] : []),
  'parteTrabajo.update': ({ where, data }) => {
    for (const k of ['firmadoAt', 'firmadoTecnicoAt']) {
      if (k in where && banco.parte[k] !== null) throw Object.assign(new Error('no está'), { code: 'P2025' });
    }
    banco.escrituras.push(data);
    for (const [k, v] of Object.entries(data)) if (v !== undefined) banco.parte[k] = k === 'papelCongelado' ? JSON.parse(JSON.stringify(v)) : v;
    return { ...banco.parte };
  },
  'job.findFirst': () => ({ id: 9, merchantId: MERCHANT, customerId: CLIENTE, titulo: 'Caldera', operarioId: null, assignees: [] }),
  'job.findUnique': () => ({ id: 9, merchantId: MERCHANT, customerId: CLIENTE, titulo: 'Caldera', direccion: null, quoteId: null }),
  'job.findMany': () => [{ id: 9, quoteId: null }],
  'customer.findFirst': ({ where, select }) => {
    const fila = where.id === CLIENTE && delNegocio(where) ? conSelect(banco.cliente, select) : null;
    banco.trasLeerElCliente?.();
    return fila;
  },
  'customer.findMany': ({ where, select }) => (delNegocio(where) ? [conSelect(banco.cliente, select)] : []),
  'parteTramo.findMany': () => banco.tramos,
  // SCRUM-2198ai: la marca, el modelo y el nº de serie de la instalación, que se copian de su ficha al firmar.
  'equipment.findMany': ({ where, select }) => (delNegocio(where) ? [conSelect(banco.equipo, select)] : []),
  'parteTrabajo.updateMany': ({ where, data }) => {
    if (!delNegocio(where) || JSON.stringify(where.checklist.equals) !== JSON.stringify(banco.parte.checklist)) return { count: 0 };
    Object.assign(banco.parte, JSON.parse(JSON.stringify(data)));
    return { count: 1 };
  },
}, [RUTAS]);

const router = moduloDeDist(RUTAS).default;
async function pedir(metodo, ruta, body = {}, query = {}) {
  const capa = router.stack.find((l) => l.route && l.route.path === ruta && l.route.methods[metodo]);
  assert.ok(capa, `🔴 CIEGO: no encuentro ${metodo} ${ruta}`);
  const r = { status: 200, data: undefined };
  const res = { status(x) { r.status = x; return res; }, json(j) { r.data = JSON.parse(JSON.stringify(j)); return res; }, send(b) { r.data = b; return res; }, setHeader() {} };
  await capa.route.stack.at(-1).handle(reqDeSesion({ rol: 'admin', merchantId: MERCHANT, params: { id: '1762' }, body, query, headers: {} }), res);
  return r;
}
async function bien(...args) {
  const r = await pedir(...args);
  assert.ok(r.status < 400, `🔴 CIEGO: ${args[0]} ${args[1]} → ${r.status} ${JSON.stringify(r.data)}`);
  return r.data;
}
const FIRMAR = {
  cliente: () => bien('post', '/:id/firmar', { signatureData: TRAZO, firmadoPorNombre: 'Ana Prueba', firmadoPorCalidad: 'el_propio_cliente' }),
  tecnico: () => bien('post', '/:id/firmar-tecnico', { signatureData: TRAZO, firmadoTecnicoNombre: 'Teo' }),
};
const elPdf = async () => textoDePdf(await bien('get', '/:id/pdf')).replace(/\s+/g, '');
const dice = (papel, frase) => papel.includes(frase.replace(/\s+/g, ''));
const horas = (tiempo) => tiempo.tramos.map((t) => [t.inicioHora, t.finHora]);

test('SCRUM-1762ar · 🔴 la primera firma guarda la copia en la misma escritura que la huella, firme quien firme; la segunda no la toca', async () => {
  for (const [primero, segundo] of [['cliente', 'tecnico'], ['tecnico', 'cliente']]) {
    poner();
    const respuesta = await FIRMAR[primero]();
    assert.equal(banco.escrituras.length, 1, `🔴 ${primero}: una sola escritura`);
    assert.deepEqual(banco.escrituras[0].papelCongelado, LA_COPIA, `🔴 ${primero} firma primero: la copia`);
    assert.ok(banco.escrituras[0].contenidoHash, `🔴 ${primero}: la huella va en la misma escritura`);
    assert.ok(!('papelCongelado' in respuesta) && !('clienteNif' in respuesta), '🔴 la copia no sale en la respuesta');

    const huella = banco.parte.contenidoHash;
    cambiarLasFichas();
    await FIRMAR[segundo]();
    assert.equal(banco.escrituras.length, 2);
    assert.equal(banco.escrituras[1].papelCongelado, undefined, `🔴 ${segundo} firma después y reescribe la copia`);
    assert.deepEqual(banco.parte.papelCongelado, LA_COPIA);
    assert.equal(banco.parte.contenidoHash, huella);
  }
});

test('SCRUM-1762ar · 🔴 firmado, cambian el cliente, la empresa y la zona: el PDF y la ficha dicen lo mismo y la huella cuadra', async () => {
  poner();
  await FIRMAR.cliente();
  await FIRMAR.tecnico();
  const antes = { papel: await elPdf(), ficha: await bien('get', '/:id') };
  for (const f of ['Ana Prueba', '00000001R', 'Fontanería Uno SL', 'B00000001', 'Calle Uno 1', '34000001762']) assert.ok(dice(antes.papel, f), `🔴 CIEGO: el PDF no trae «${f}»`);
  assert.deepEqual(horas(antes.ficha.tiempo).sort(), [['09:00', '10:15'], ['12:00', '12:20']], '🔴 CIEGO: lo escrito a mano como se escribió y lo fichado en hora de Madrid');

  cambiarLasFichas();
  const papel = await elPdf();
  for (const f of DE_HOY) assert.ok(!dice(papel, f), `🔴 el papel firmado dice «${f}», que es de después`);
  assert.equal(papel, antes.papel, '🔴 el PDF firmado ha cambiado');
  const ficha = await bien('get', '/:id');
  assert.equal(ficha.clienteNombre, 'Ana Prueba');
  assert.deepEqual(ficha.firmas, antes.ficha.firmas, '🔴 las firmas de la ficha se han movido de hora');
  assert.deepEqual(horas(ficha.tiempo), horas(antes.ficha.tiempo), '🔴 los tiempos de la ficha se han movido de hora');
  assert.equal(ficha.huella, banco.parte.contenidoHash, '🔴 la huella ya no es la que se firmó');
  assert.ok(!('papelCongelado' in ficha) && !('clienteNif' in ficha), '🔴 la copia no sale en la ficha');
});

test('SCRUM-1762ar · 🔴 las dos listas de la oficina llaman al cliente como el papel firmado', async () => {
  poner({ lineas: [{ id: 'l1', bloque: 'mano_obra', unds: 1, descripcion: 'Hora' }] });
  await FIRMAR.cliente();
  banco.parte.firmadoAt = new Date('2026-12-28T23:30:00Z'); // en Madrid, pasada la medianoche; en Nueva York, la tarde del 28
  cambiarLasFichas();
  const { pendientes } = await bien('get', '/oficina/pendientes');
  assert.deepEqual(pendientes.map((p) => p.clienteNombre), ['Ana Prueba'], '🔴 «sin valorar»');
  banco.parte.lineas = [{ id: 'l1', bloque: 'mano_obra', unds: 1, descripcion: 'Hora', precioUnitario: 40, tipoIva: 21 }];
  const { partes } = await bien('get', '/oficina/pendientes', {}, { vista: 'sin-facturar' });
  assert.deepEqual(partes.map((p) => [p.clienteNombre, p.firmadoDia]), [['Ana Prueba', '2026-12-29']], '🔴 «por facturar»');
  assert.ok(!('papelCongelado' in partes[0]), '🔴 la copia no sale en la lista');
});

test('SCRUM-1762ar · 🔴 la ficha del cliente cambia entre leer y firmar: nombre, NIF y huella son del mismo', async () => {
  for (const quien of ['cliente', 'tecnico']) {
    poner();
    banco.trasLeerElCliente = () => { Object.assign(banco.cliente, OTRO_CLIENTE); };
    await FIRMAR[quien]();
    banco.trasLeerElCliente = null;
    assert.equal(banco.cliente.name, 'Berta Cambiada', '🔴 CIEGO: la ficha no ha cambiado entre medias');
    assert.deepEqual(banco.parte.papelCongelado.cliente, LA_COPIA.cliente, `🔴 ${quien}: nombre y NIF del mismo cliente`);
    assert.equal((await bien('get', '/:id')).huella, banco.parte.contenidoHash, `🔴 ${quien}: la huella es la de ese cliente`);
  }
  // Y si lo que se vio en el móvil era lo de antes del cambio, no se firma: como siempre.
  poner();
  const { huella } = await bien('get', '/:id');
  cambiarLasFichas();
  const r = await pedir('post', '/:id/firmar', { signatureData: TRAZO, firmadoPorNombre: 'Ana Prueba', firmadoPorCalidad: 'el_propio_cliente', huella });
  assert.deepEqual([r.status, r.data.error, banco.escrituras.length], [409, 'parte_cambiado', 0]);
});

test('SCRUM-1762ar · 🔴 un parte firmado antes de esto se queda como estaba, también con la segunda firma', async () => {
  poner();
  await FIRMAR.cliente();
  banco.parte.papelCongelado = null; // así están los de antes
  cambiarLasFichas();
  await FIRMAR.tecnico();
  assert.equal(banco.parte.papelCongelado, null, '🔴 la segunda firma rellena un parte de antes con las fichas de hoy');
  const papel = await elPdf();
  for (const f of DE_HOY) assert.ok(dice(papel, f), `🔴 sin copia se leen las fichas, como siempre: falta «${f}»`);
});

test('SCRUM-1762ar · CONTROL · en borrador se leen las fichas, y sin cliente se firma igual', async () => {
  poner();
  cambiarLasFichas();
  assert.equal((await bien('get', '/:id')).clienteNombre, 'Berta Cambiada');
  poner({ customerId: null });
  await FIRMAR.cliente();
  assert.deepEqual(banco.parte.papelCongelado, { ...LA_COPIA, cliente: { nombre: null, nif: null } });
  assert.equal((await bien('get', '/:id')).clienteNombre, null);
});

test('SCRUM-1762ar · 🔴 en una revisión, la primera firma guarda las dos copias: la de los aparatos y la del papel', async () => {
  poner({
    jobId: null,
    checklist: {
      lista: { id: 1, nombre: 'Lista', version: 1, norma: null, fechaNorma: null, items: [] },
      instalacion: { id: 5, nombre: 'Alarma', ubicacion: null, marca: null, modelo: null, serie: null },
      elementos: [], casillas: [], respuestas: [], piezas: [], autorizacion: null,
    },
  });
  banco.empresa.licenseNumber = 'AUT-1';
  await FIRMAR.cliente();
  const { checklist, papelCongelado, contenidoHash, contenidoVersion } = banco.parte;
  assert.deepEqual([contenidoVersion, checklist.autorizacion, checklist.instalacion.marca, checklist.instalacion.serie], [4, 'AUT-1', 'Marca Uno', 'SERIE-1'], '🔴 falta la copia de los aparatos');
  assert.deepEqual(papelCongelado, LA_COPIA, '🔴 falta la copia del papel');
  const antes = await elPdf();
  cambiarLasFichas();
  banco.empresa.licenseNumber = 'AUT-2';
  Object.assign(banco.equipo, { brand: 'Marca Dos', serialNumber: 'SERIE-2' });
  assert.equal(await elPdf(), antes, '🔴 el papel de la revisión ha cambiado');
  assert.equal((await bien('get', '/:id')).huella, contenidoHash, '🔴 la huella ya no cuadra');
});
