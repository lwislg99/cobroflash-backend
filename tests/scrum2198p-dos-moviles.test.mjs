// tests/scrum2198p-dos-moviles.test.mjs — SCRUM-2198p
//
// DOS TÉCNICOS CON EL MISMO PARTE, y las treinta fotos de una revisión. Sin base: las rutas reales sobre un doble que
// hace lo que la base con el `where` (si la lista ya no es la que se leyó, no escribe y da P2025).
import test from 'node:test';
import assert from 'node:assert/strict';
import { isDeepStrictEqual } from 'node:util';
import { firmaDePrueba, png } from './_imagenes-de-prueba.mjs';
import { inyectarBase, moduloDeDist, MERCHANT } from './_envio-doblado.mjs';
import { reqDeSesion } from './_arnes-de-router.mjs';

const RUTAS = '../dist/modules/jobs/app/routes/partes.routes.js';

export const MUTACIONES_QUE_ME_TUMBAN = [
  { fichero: 'src/modules/jobs/domain/listaComprobacion.ts', de: 'respuestas: [...llegan, ...noLlegan], piezas', a: 'respuestas: llegan, piezas', cae: 'cada uno sus puntos' },
  { fichero: 'src/modules/jobs/domain/listaComprobacion.ts', de: 'if (nueva[c] === de[c]) return hay[c];', a: '', cae: 'el mismo punto' },
  { fichero: 'src/modules/jobs/domain/listaComprobacion.ts', de: "if (hay[c] !== de[c] && hay[c] !== nueva[c] && !puntos", a: 'if (false && !puntos', cae: 'de otra forma' },
  { fichero: 'src/modules/jobs/domain/listaComprobacion.ts', de: 'hay[c] !== nueva[c] && !puntos', a: 'true && !puntos', cae: 'repetir' },
  { fichero: 'src/modules/jobs/domain/listaComprobacion.ts', de: 'fotos: [...quedan, ...puestas] };', a: 'fotos: r.fotos };', cae: 'el mismo punto' },
  { fichero: 'src/modules/jobs/domain/listaComprobacion.ts', de: 'a > de ? Math.max(hay, a) : Math.min(hay, a)', a: 'hay + a - de', cae: 'las piezas' },
  { fichero: 'src/modules/jobs/domain/listaComprobacion.ts', de: 'bruto.piezas === undefined ? l.piezas : bruto.piezas', a: 'bruto.piezas === undefined ? [] : bruto.piezas', cae: 'las piezas' },
  { fichero: 'src/modules/jobs/domain/listaComprobacion.ts', de: '.filter((r) => r.resultado !== null || r.nota !== null || r.fotos.length > 0)', a: '', cae: 'vaciar' },
  { fichero: 'src/modules/jobs/app/routes/partes.routes.ts', de: 'estado: parte.estado, checklist: laMismaLista }', a: 'estado: parte.estado }', cae: 'a la vez' },
  { fichero: 'src/modules/jobs/app/routes/partes.routes.ts', de: 'estado: parte.estado, checklist: laMismaLista }', a: 'checklist: laMismaLista }', cae: 'se firma mientras' },
  { fichero: 'src/modules/jobs/app/routes/partes.routes.ts', de: 'conLista ? FOTOS_MAX_CON_LISTA : FOTOS_MAX_POR_PARTE', a: 'FOTOS_MAX_CON_LISTA', cae: 'treinta fotos' },
  { fichero: 'src/modules/jobs/app/routes/partes.routes.ts', de: 'conLista ? FOTOS_MAX_CON_LISTA : FOTOS_MAX_POR_PARTE', a: 'FOTOS_MAX_POR_PARTE', cae: 'treinta fotos' },
  { fichero: 'src/modules/jobs/app/routes/partes.routes.ts', de: 'OR: [{ sizeBytes: buffer.length }, { sizeBytes: null }]', a: 'sizeBytes: -1', cae: 'treinta fotos' },
];

const copia = (x) => JSON.parse(JSON.stringify(x));
const PUNTOS = ['red', 'sirena', 'teclado'];
const casilla = (puntoId) => ({ puntoId, elementoId: null });
const LISTA = (extra = {}) => ({
  lista: { id: 3, nombre: 'Anual', version: 1, norma: null, fechaNorma: null, items: PUNTOS.map((id) => ({ id, seccion: 'Uso', texto: id, ambito: 'instalacion' })) },
  instalacion: null, elementos: [], casillas: PUNTOS.map(casilla), respuestas: [], piezas: [], ...extra,
});
const punto = (puntoId, que = {}) => ({ ...casilla(puntoId), resultado: null, nota: null, fotos: [], ...que });
const PIEZA = { elementoId: null, descripcion: 'Pila', cantidad: 1 };

const banco = {};
const preparar = (checklist = LISTA(), extra = {}) => Object.assign(banco, {
  fotos: [1, 2, 3].map((id) => ({ id, data: Buffer.from(`foto ${id}`), sizeBytes: 6 })), trasLeer: null, pedidas: [],
  fila: {
    id: 7, merchantId: MERCHANT, jobId: 21, customerId: null, numero: 'PT-1', fecha: '2026-12-27T08:00:00.000Z', estado: 'borrador', invoiceId: null,
    obra: null, referencia: null, entrada: null, salida: null, notas: null, tipo: null, desplazamientos: null, kilometros: null, tecnicos: [],
    lineas: [], queHayQueHacerPropio: [], firmadoAt: null, firmadoPorNombre: null, firmadoPorCalidad: null, signatureUrl: null, firmadoTecnicoAt: null,
    firmadoTecnicoNombre: null, signatureTecnicoUrl: null, contenidoHash: null, contenidoVersion: null, checklist, ...extra,
  },
});
const p2025 = () => Object.assign(new Error('no casa'), { code: 'P2025' });
inyectarBase({
  'parteTrabajo.findFirst': async () => { const foto = copia(banco.fila); const f = banco.trasLeer; banco.trasLeer = null; f?.(); return foto; },
  // SCRUM-1762aw: las rutas del tiempo y las fotos cogen el parte antes de escribir.
  'parteTrabajo.updateMany': async ({ where }) => ({ count: ['id', 'merchantId', 'estado'].every((k) => where[k] === banco.fila[k]) ? 1 : 0 }),
  'parteTrabajo.findMany': async () => [],
  'parteTrabajo.update': async ({ where, data }) => {
    if (['estado', 'invoiceId'].some((c) => c in where && where[c] !== banco.fila[c])) throw p2025();
    if (where.checklist && !isDeepStrictEqual(copia(where.checklist.equals), copia(banco.fila.checklist))) throw p2025();
    Object.assign(banco.fila, copia(data));
    return copia(banco.fila);
  },
  'merchant.findUnique': async () => ({ id: MERCHANT, country: 'ES', timezone: null, flags: {} }),
  'attachment.findMany': async ({ where, select }) => {
    const suyas = banco.fotos.filter((f) => (!where.id || where.id.in.includes(f.id)) && (where.sizeBytes === undefined || f.sizeBytes === where.sizeBytes)
      && (!where.OR || where.OR.some((o) => o.sizeBytes === f.sizeBytes)));
    if (select.data) banco.pedidas.push(...suyas.map((f) => f.id));
    return suyas;
  },
  'attachment.create': async ({ data }) => { const f = { id: banco.fotos.length + 1, ...data }; banco.fotos.push(f); return f; },
  'attachment.update': async () => ({}),
  $queryRaw: async () => [{ id: 21 }],
}, [RUTAS]);
const router = moduloDeDist(RUTAS).default;
async function pedir(metodo, ruta, body) {
  const capa = router.stack.find((l) => l.route?.path === ruta && l.route.methods[metodo]);
  assert.ok(capa, `CIEGO: no encuentro ${metodo} ${ruta}`);
  const r = { status: 200, data: undefined };
  const res = { status(s) { r.status = s; return res; }, json(j) { r.data = copia(j); return res; }, setHeader() {} };
  await capa.route.stack.at(-1).handle(reqDeSesion({ rol: 'admin', merchantId: MERCHANT, params: { id: '7' }, body, headers: {} }), res);
  return r;
}
const guardar = async (respuestas, mas = {}) => pedir('patch', '/:id', { checklist: { respuestas, ...mas } });
const bien = async (promesa) => { const r = await promesa; assert.equal(r.status, 200, JSON.stringify(r.data)); return r.data; };
const guardado = () => banco.fila.checklist.respuestas.map((r) => ({ ...r, fotos: r.fotos.map((f) => f.id) }));

test('cada uno sus puntos: lo del otro no se toca, y los dos lo ven', async () => {
  preparar();
  await bien(guardar([{ ...punto('red', { resultado: 'mal', nota: 'Sin luz', fotos: [1] }), antes: null }]));
  // El segundo móvil no sabe nada de lo anterior.
  const r = await bien(guardar([{ ...punto('sirena', { resultado: 'bien' }), antes: null }]));
  const esperado = [punto('red', { resultado: 'mal', nota: 'Sin luz', fotos: [1] }), punto('sirena', { resultado: 'bien' })];
  assert.deepEqual(guardado(), esperado, '🔴 el segundo guardado ha pisado al primero');
  assert.deepEqual(r.checklist.respuestas, esperado);
  assert.deepEqual(r.checklist.faltan, [casilla('teclado')]);
});

test('los dos a la vez: el que llega segundo vuelve a leer y no pierde lo del primero', async () => {
  preparar();
  banco.trasLeer = () => { banco.fila.checklist.respuestas = [punto('red', { resultado: 'bien' })]; };
  await bien(guardar([{ ...punto('sirena', { resultado: 'bien' }), antes: null }]));
  assert.deepEqual(guardado().map((r) => r.puntoId), ['red', 'sirena'], '🔴 se ha escrito sobre una lista vieja');
});

test('se firma mientras se guarda la lista: no entra', async () => {
  preparar();
  banco.trasLeer = () => { banco.fila.estado = 'firmado'; };
  const r = await guardar([{ ...punto('red', { resultado: 'bien' }), antes: null }]);
  assert.deepEqual([r.status, r.data.error, guardado()], [409, 'parte_locked', []], '🔴 ha cambiado la lista de un parte firmado');
});

test('el mismo punto, cosas distintas: resultado de uno, foto y nota del otro, y cada cual quita solo lo suyo', async () => {
  const antes = punto('red', { fotos: [1] });
  preparar(LISTA({ respuestas: [{ ...antes, fotos: [{ id: 1, sha256: 'a'.repeat(64) }] }] }));
  await bien(guardar([{ ...antes, resultado: 'mal', fotos: [1, 2], antes }]));
  await bien(guardar([{ ...antes, nota: 'Sin luz', fotos: [3], antes }])); // quita la 1 y pone la 3
  assert.deepEqual(guardado(), [punto('red', { resultado: 'mal', nota: 'Sin luz', fotos: [2, 3] })]);
});

test('el mismo punto contestado de otra forma: 409, no se guarda nada y viaja lo que hay', async () => {
  preparar();
  await bien(guardar([{ ...punto('red', { resultado: 'mal', nota: 'Sin luz' }), antes: null }]));
  const r = await guardar([{ ...punto('red', { resultado: 'bien' }), antes: null }, { ...punto('sirena', { resultado: 'bien' }), antes: null }]);
  assert.deepEqual([r.status, r.data.error, r.data.puntos], [409, 'punto_cambiado', [casilla('red')]], '🔴 un «mal» del compañero se ha perdido sin decirlo');
  const hay = punto('red', { resultado: 'mal', nota: 'Sin luz' });
  assert.deepEqual([r.data.checklist.respuestas, guardado()], [[hay], [hay]]);
  // Visto lo que hay, decide: ya no es a ciegas.
  await bien(guardar([{ ...punto('red', { resultado: 'bien' }), antes: hay }]));
  assert.deepEqual(guardado(), [punto('red', { resultado: 'bien' })]);
});

test('repetir el mismo envío, porque no se sabe si llegó, da lo mismo', async () => {
  preparar();
  const envio = [{ ...punto('red', { resultado: 'mal', nota: 'Sin luz', fotos: [1, 2] }), antes: null }];
  const mas = { piezas: [PIEZA], piezasAntes: [] };
  await bien(guardar(envio, mas));
  const una = copia(banco.fila.checklist);
  await bien(guardar(envio, mas));
  assert.deepEqual(banco.fila.checklist, una);
});

test('las piezas: suman las de los dos, se quita la que se quita, y sin `piezas` no se tocan', async () => {
  const [bateria, cable] = [{ ...PIEZA, descripcion: 'Batería' }, { ...PIEZA, descripcion: 'Cable', cantidad: 2 }];
  preparar(LISTA({ piezas: [PIEZA] }));
  await bien(guardar([], { piezas: [PIEZA, bateria], piezasAntes: [PIEZA] }));
  await bien(guardar([], { piezas: [cable], piezasAntes: [PIEZA] })); // quitó la pila sin ver la batería
  assert.deepEqual(banco.fila.checklist.piezas, [bateria, cable]);
  await bien(guardar([], { piezas: [cable], piezasAntes: [PIEZA] }));
  assert.deepEqual(banco.fila.checklist.piezas, [bateria, cable], '🔴 al reintentar ha salido otra vez');
  await bien(guardar([{ ...punto('red', { resultado: 'bien' }), antes: null }]));
  assert.deepEqual(banco.fila.checklist.piezas, [bateria, cable]);
});

test('vaciar un punto lo deja como si no se hubiera tocado', async () => {
  preparar();
  const sin = copia(banco.fila.checklist);
  await bien(guardar([{ ...punto('red', { resultado: 'bien' }), antes: null }]));
  const r = await bien(guardar([{ ...punto('red'), antes: punto('red', { resultado: 'bien' }) }]));
  assert.deepEqual(banco.fila.checklist, sin);
  assert.equal(r.checklist.faltan.length, 3);
});

test('un `antes` que no se entiende se rechaza, no se da por vacío', async () => {
  for (const [respuestas, mas, donde] of [
    [[{ ...punto('red', { resultado: 'bien' }), antes: 'x' }], {}, 'respuestas[0].antes'],
    [[{ ...punto('red', { resultado: 'bien' }), antes: { fotos: null } }], {}, 'respuestas[0].antes'],
    [[], { piezas: [], piezasAntes: 3 }, 'piezasAntes'],
  ]) {
    preparar();
    const r = await guardar(respuestas, mas);
    assert.deepEqual([r.status, r.data.error, r.data.donde], [400, 'forma_no_valida', donde]);
    assert.deepEqual(banco.fila.checklist, LISTA());
  }
});

test('quien firma sin haber visto lo del otro no firma: la huella ya es otra', async () => {
  preparar();
  const suya = (await bien(guardar([{ ...punto('red', { resultado: 'bien' }), antes: null }]))).huella;
  await bien(guardar([{ ...punto('sirena', { resultado: 'mal', nota: 'No suena' }), antes: null }]));
  const firma = { signatureData: firmaDePrueba('Ana'), firmadoPorNombre: 'Ana', firmadoPorCalidad: 'el_propio_cliente' };
  const r = await pedir('post', '/:id/firmar', { ...firma, huella: suya });
  assert.deepEqual([r.status, r.data.error], [409, 'parte_cambiado']);
});

test('treinta fotos con lista, diez sin ella; la repetida no ocupa y no se leen los bytes de las demás', async () => {
  const subir = (data) => pedir('post', '/:id/fotos', { mime: 'image/png', data: data.toString('base64') });
  const nueva = (i) => Buffer.concat([png(), Buffer.alloc(i + 1, 65)]);
  for (const [checklist, tope] of [[LISTA(), 30], [null, 10]]) {
    preparar(checklist);
    banco.fotos = [];
    for (let i = 0; i < tope; i += 1) assert.equal((await subir(nueva(i))).status, 201, `🔴 no entra la ${i + 1} de ${tope}`);
    assert.deepEqual(banco.pedidas, [], '🔴 cada subida lee todas las fotos');
    const r = await subir(nueva(tope));
    assert.deepEqual([r.status, r.data.error], [409, 'max_fotos']);
    assert.ok(r.data.message.includes(` ${tope} `), '🔴 la frase dice otro número');
    assert.equal((await subir(nueva(4))).data.already, true, '🔴 la repetida no se reconoce');
    assert.equal(banco.fotos.length, tope);
  }
});

test('las treinta fotos salen en el PDF', async () => {
  const { generatePartePdf } = moduloDeDist('../dist/modules/jobs/infra/partePdf.service.js');
  const imagenes = async (n) => {
    const pdf = await generatePartePdf({
      numero: 'PT-1', fecha: new Date(0), zona: 'Europe/Madrid', emisor: {}, cliente: {}, tecnicos: [], lineas: [], tiempo: null, firmas: {}, contenidoHash: null,
      fotos: Array.from({ length: n }, () => ({ data: png(), mime: 'image/png', texto: null, createdAt: new Date(0) })),
    });
    return pdf.toString('latin1').split('/Subtype /Image').length - 1;
  };
  const una = await imagenes(1);
  assert.ok(una > 0, 'CIEGO: no veo la foto');
  assert.equal(await imagenes(30), 30 * una);
});
