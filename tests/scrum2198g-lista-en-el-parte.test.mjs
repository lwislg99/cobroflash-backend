// tests/scrum2198g-lista-en-el-parte.test.mjs — SCRUM-2198g
//
// EL SELLO DEL PARTE CON LISTA (versión 3) y lo que NO cambia para un parte sin ella. Sin base: el dominio real y las
// rutas reales sobre un doble. Las visitas y las firmas a la vez, contra Postgres: `scrum2198g-revision-postgres`.
import test from 'node:test';
import assert from 'node:assert/strict';
import { firmaDePrueba } from './_imagenes-de-prueba.mjs';
import { inyectarBase, moduloDeDist, MERCHANT } from './_envio-doblado.mjs';
import { reqDeSesion } from './_arnes-de-router.mjs';

const RUTAS = '../dist/modules/jobs/app/routes/partes.routes.js';

export const MUTACIONES_QUE_ME_TUMBAN = [
  { fichero: 'src/modules/jobs/domain/listaComprobacion.ts', de: '(listaDelParte(parte) ? 3 : PARTE_CONTENIDO_VERSION_ACTUAL)', a: '3', cae: 'un parte SIN lista da la huella de siempre' },
  { fichero: 'src/modules/jobs/domain/parteTrabajo.ts', de: 'if (params.checklist && version !== 3) throw', a: 'if (false) throw', cae: 'cambiar cualquier dato de la lista' },
  { fichero: 'src/modules/jobs/domain/parteTrabajo.ts', de: '\n      elementoId: r.elementoId,\n      resultado: r.resultado,\n', a: '\n      elementoId: r.elementoId,\n', cae: 'cambiar cualquier dato de la lista' },
  { fichero: 'src/modules/jobs/domain/parteTrabajo.ts', de: 'checklist: listaCanonicaParte(params.checklist),', a: 'checklist: params.checklist,', cae: 'no depende del orden' },
  { fichero: 'src/modules/jobs/domain/parteTrabajo.ts', de: "  'checklist',\n] as const;", a: '] as const;', cae: 'un parte firmado no admite' },
  { fichero: 'src/modules/jobs/app/routes/partes.routes.ts', de: 'return vista ?? (listaDelParte(parte) ? huellaDelParte(parte) : null);', a: 'return vista;', cae: 'un guardado colado' },
  { fichero: 'src/modules/jobs/app/routes/partes.routes.ts', de: "filter((c) => c !== 'checklist' || listaDelParte(parte))", a: 'filter(() => true)', cae: 'sin lista, `checklist` se ignora' },
  { fichero: 'src/modules/jobs/domain/parteTrabajo.ts', de: 'if (cuantas === 0 && !puntosContestados) {', a: 'if (cuantas === 0) {', cae: 'con un punto contestado se firma' },
  { fichero: 'src/modules/jobs/domain/listaComprobacion.ts', de: 'return l.casillas.some((c) => !pendientes.some((p) => misma(p, c)));', a: 'return true;', cae: 'con un punto contestado se firma' },
  { fichero: 'src/modules/jobs/domain/job.service.ts', de: 'const dia = diaNaturalEn(firmadoEl, zona);', a: 'const dia = firmadoEl.toISOString().slice(0, 10);', cae: 'la próxima fecha' },
  { fichero: 'src/modules/jobs/domain/job.service.ts', de: 'venceElDia(sumarMeses(dia, plan.intervalMonths), zona)', a: 'new Date(sumarMeses(dia, plan.intervalMonths))', cae: 'la próxima fecha' },
];

const { computeParteContentHash } = moduloDeDist('../dist/modules/jobs/domain/parteTrabajo.js');
const { versionDeContenido } = moduloDeDist('../dist/modules/jobs/domain/listaComprobacion.js');
const huella = (parte, version = versionDeContenido(parte)) => computeParteContentHash(parte, version);
const copia = (x) => JSON.parse(JSON.stringify(x));

const LLENO = {
  numero: 'PT-2026-0042', fecha: '2026-10-14T08:00:00.000Z', cliente: 'Comunidad Ñ', obra: 'C/ Mayor 3', referencia: 'R-7',
  entrada: '09:00', salida: '11:30', desplazamientos: 1, kilometros: 12.5, tecnicos: ['Ana', 'Teo'], tipo: 'mantenimiento',
  lineas: [
    { id: 'l1', bloque: 'mano_obra', unds: 2.5, descripcion: 'Hora de oficial', precioUnitario: 30, tipoIva: 21 },
    { id: 'l2', bloque: 'materiales', unds: 1, descripcion: 'Batería 12 V' },
  ],
  notas: 'Todo «bien»', firmadoPorNombre: 'Luz', firmadoPorCalidad: 'el_propio_cliente',
};
const VACIO = {
  numero: 'PT-2026-0001', fecha: new Date(0), cliente: null, obra: null, referencia: null, entrada: null, salida: null,
  desplazamientos: null, kilometros: null, tecnicos: [], tipo: null, lineas: [], notas: null, firmadoPorNombre: null, firmadoPorCalidad: null,
};
const LISTA = () => ({
  lista: {
    id: 3, nombre: 'Anual', version: 4, norma: 'Una norma', fechaNorma: '2020-09-09',
    items: [
      { id: 'red', seccion: 'Alimentación', texto: 'Llega corriente', ambito: 'instalacion' },
      { id: 'probado', seccion: 'Detectores', texto: 'Probado', ambito: 'elemento' },
    ],
  },
  instalacion: { id: 10, nombre: 'Alarma', ubicacion: 'Portal' },
  elementos: [{ id: 11, nombre: 'Detector 1', ubicacion: 'Pasillo' }],
  casillas: [{ puntoId: 'red', elementoId: null }, { puntoId: 'probado', elementoId: 11 }],
  respuestas: [{ puntoId: 'red', elementoId: null, resultado: 'mal', nota: 'Sin luz', fotos: [{ id: 5, sha256: 'a'.repeat(64) }] }],
  piezas: [{ elementoId: 11, descripcion: 'Pila', cantidad: 2 }],
});

// ═══ EL SELLO ══════════════════════════════════════════════════════════════════════════════════

test('un parte SIN lista da la huella de siempre, y lo sellado con las versiones 1 y 2 se sigue comprobando', () => {
  // Calculadas el 27-dic-2026 con el código anterior a este cambio (1039268a2). No se regeneran: son lo ya firmado.
  const DE_ANTES = [
    [LLENO, 1, 'e94ccd1ce35578362b434064cc44c9c7604115efcf23a22d880addc48c65d2a2'],
    [LLENO, 2, '9e036b6873303f65f0893e19ef8b170886e27505415a7febaaacf3d3c60a0755'],
    [VACIO, 1, '223353ef50f491f736ff07296b733f48faa0988ec57e8761836909d0ff54b0b7'],
    [VACIO, 2, '8ba590133c1086a34c2d92b00d7db85d841459b11ae6316a97fa171330b06661'],
  ];
  for (const [parte, version, esperada] of DE_ANTES) assert.equal(huella(parte, version), esperada, `🔴 ha cambiado la versión ${version}`);
  for (const parte of [LLENO, { ...LLENO, checklist: null }]) {
    assert.equal(versionDeContenido(parte), 2);
    assert.equal(huella(parte), DE_ANTES[1][2], '🔴 un parte sin lista da otra huella');
  }
  assert.throws(() => huella(LLENO, 3), /desconocida/, 'sin lista no hay versión 3');
});

test('cambiar cualquier dato de la lista cambia la huella', () => {
  const base = huella({ ...LLENO, checklist: LISTA() });
  assert.notEqual(base, huella(LLENO));
  assert.throws(() => computeParteContentHash({ ...LLENO, checklist: LISTA() }), /versión 2/, '🔴 la lista se queda fuera de la huella sin avisar');
  // Cada hoja del JSON, una a una: si mañana nace un dato y no se sella, cae aquí.
  let hojas = 0;
  const recorrer = (nodo, tocar) => {
    for (const [k, v] of Object.entries(nodo)) {
      if (v !== null && typeof v === 'object') recorrer(v, tocar);
      else { nodo[k] = `${v}·`; hojas += 1; tocar(k); nodo[k] = v; }
    }
  };
  const l = LISTA();
  recorrer(l, (k) => assert.notEqual(huella({ ...LLENO, checklist: l }), base, `🔴 «${k}» se puede cambiar después de firmar`));
  assert.ok(hojas >= 25, `CIEGO: solo ${hojas} datos`);
});

test('la huella no depende del orden en que la base devuelve las claves', () => {
  const alReves = (v) => (Array.isArray(v) ? v.map(alReves)
    : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).reverse().map(([k, x]) => [k, alReves(x)])) : v);
  assert.equal(huella({ ...LLENO, checklist: alReves(LISTA()) }), huella({ ...LLENO, checklist: LISTA() }));
});

// ═══ LAS RUTAS, SOBRE UN DOBLE ════════════════════════════════════════════════════════════════

const fila = (extra) => ({
  id: 7, merchantId: MERCHANT, jobId: 21, customerId: null, ...copia({ ...LLENO, cliente: undefined }), estado: 'borrador', invoiceId: null,
  queHayQueHacerPropio: [], firmadoAt: null, firmadoPorNombre: null, firmadoPorCalidad: null, signatureUrl: null,
  firmadoTecnicoAt: null, firmadoTecnicoNombre: null, signatureTecnicoUrl: null, contenidoHash: null, contenidoVersion: null, checklist: null, ...extra,
});
const banco = { fila: fila(), trasLeer: null, flags: {}, plan: 9, creado: null };
inyectarBase({
  'parteTrabajo.findFirst': async () => { const foto = copia(banco.fila); banco.trasLeer?.(); return foto; },
  'parteTrabajo.findMany': async () => [],
  'parteTrabajo.update': async ({ data }) => { Object.assign(banco.fila, copia(data)); return copia(banco.fila); },
  'parteTrabajo.create': async ({ data }) => { banco.creado = data; return { id: 8, ...data }; },
  'merchant.findUnique': async () => ({ id: MERCHANT, country: 'ES', timezone: null, flags: banco.flags }),
  'job.findFirst': async () => ({ id: 21, status: 'en_curso', customerId: null, direccion: null, tipoIntervencion: null, maintenancePlanId: banco.plan, maintenanceCompletedOn: null }),
  'maintenancePlan.findFirst': async () => ({ checklistId: 3, equipmentId: null }),
  'maintenanceChecklist.findFirstOrThrow': async () => ({ id: 3, name: 'Anual', version: 1, standardRef: null, standardDate: null, items: LISTA().lista.items }),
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
const FIRMAS = {
  '/:id/firmar': { signatureData: firmaDePrueba('Ana'), firmadoPorNombre: 'Ana', firmadoPorCalidad: 'el_propio_cliente' },
  '/:id/firmar-tecnico': { signatureData: firmaDePrueba('Teo'), firmadoTecnicoNombre: 'Teo' },
};
const preparar = (extra) => { banco.fila = fila(extra); banco.trasLeer = null; };

test('con lista, un guardado colado entre leer y firmar no se sella, aunque la firma no traiga huella', async () => {
  for (const [ruta, cuerpo] of Object.entries(FIRMAS)) {
    preparar({ checklist: LISTA() });
    assert.equal((await pedir('post', ruta, cuerpo)).status, 200, `CIEGO: ${ruta} no firma`);
    assert.equal(banco.fila.contenidoVersion, 3);
    preparar({ checklist: LISTA() });
    banco.trasLeer = () => { banco.fila.checklist.respuestas[0].resultado = 'bien'; };
    const r = await pedir('post', ruta, cuerpo);
    assert.deepEqual([r.status, r.data.error], [409, 'parte_cambiado'], `🔴 ${ruta} ha sellado una lista que no es la guardada`);
  }
});

test('sin material ni horas: con un punto contestado se firma; sin ninguno, o sin lista, sigue vacío', async () => {
  const con = (respuestas) => ({ ...LISTA(), respuestas });
  const aMedias = { ...LISTA().respuestas[0], nota: null }; // «mal» sin decir qué falla no cuenta como contestado
  for (const [ruta, cuerpo] of Object.entries(FIRMAS)) {
    for (const checklist of [null, con([]), con([aMedias])]) {
      preparar({ lineas: [], checklist });
      const r = await pedir('post', ruta, cuerpo);
      assert.deepEqual([r.status, r.data.error], [409, 'parte_vacio'], `🔴 ${ruta} firma un parte que no dice nada`);
    }
    preparar({ lineas: [], checklist: LISTA() });
    assert.equal((await pedir('post', ruta, cuerpo)).status, 200, `🔴 ${ruta} no firma una revisión con un punto contestado`);
    assert.equal(banco.fila.contenidoVersion, 3);
  }
});

test('la próxima fecha: el mediodía de ese día en la zona de la empresa, sin saltarse el mes corto', async () => {
  const { firmarYCompletarRevision } = moduloDeDist('../dist/modules/jobs/domain/job.service.js');
  const lista = { ...LISTA(), elementos: [], lista: { ...LISTA().lista, items: LISTA().lista.items.slice(0, 1) } };
  const proxima = async (firmadoEl, zona, intervalMonths) => {
    let escrito;
    const tx = {
      $queryRaw: async () => [], parteTrabajo: { findMany: async () => [{ checklist: lista }] },
      job: { updateMany: async () => ({ count: 1 }), findFirst: async () => ({ maintenancePlanId: 9 }) },
      maintenancePlan: { findFirst: async () => ({ id: 9, intervalMonths }), updateMany: async ({ data }) => { escrito = data; } },
    };
    await firmarYCompletarRevision(tx, { merchantId: MERCHANT, jobId: 21, lista, firmadoEl: new Date(firmadoEl), zona }, async () => null);
    return [escrito.lastDoneOn.toISOString().slice(0, 10), escrito.nextDueAt.toISOString()];
  };
  // Las 23:30 UTC del 30 ya son el 31 en Madrid: 31-ene + 1 mes = 28-feb.
  assert.deepEqual(await proxima('2026-01-30T23:30:00Z', 'Europe/Madrid', 1), ['2026-01-31', '2026-02-28T11:00:00.000Z']);
  assert.deepEqual(await proxima('2026-01-30T23:30:00Z', 'Atlantic/Canary', 6), ['2026-01-30', '2026-07-30T11:00:00.000Z']);
  assert.deepEqual(await proxima('2026-04-10T10:00:00Z', 'Europe/Madrid', 3), ['2026-04-10', '2026-07-10T10:00:00.000Z']);
});

test('un parte firmado no admite cambios en su lista', async () => {
  preparar({ checklist: LISTA(), estado: 'firmado' });
  const r = await pedir('patch', '/:id', { checklist: { respuestas: [], piezas: [] } });
  assert.deepEqual([r.status, r.data.error, r.data.campo], [409, 'parte_locked', 'checklist']);
  assert.deepEqual(banco.fila.checklist, LISTA());
});

test('sin lista, `checklist` se ignora y las respuestas no ganan ninguna clave', async () => {
  for (const estado of ['borrador', 'firmado']) {
    preparar({ estado });
    const r = await pedir('patch', '/:id', { checklist: { respuestas: [], piezas: [] } });
    assert.equal(r.status, 200, `${estado}: ${JSON.stringify(r.data)}`);
    assert.equal('checklist' in r.data, false);
    assert.equal(banco.fila.checklist, null);
  }
});

test('con el interruptor apagado el parte nace como siempre; encendido, con su lista', async () => {
  const abrir = async (flags, plan) => { Object.assign(banco, { flags, plan, creado: null }); return pedir('post', '/', { jobId: 21 }); };
  for (const [flags, plan] of [[{}, 9], [{ MAINTENANCE_ENABLED: true }, null]]) {
    const r = await abrir(flags, plan);
    assert.equal(r.status, 201);
    assert.equal(banco.creado.checklist, undefined);
    assert.equal('checklist' in r.data, false);
  }
  const r = await abrir({ MAINTENANCE_ENABLED: true }, 9);
  assert.deepEqual(r.data.checklist.faltan, [{ puntoId: 'red', elementoId: null }, { puntoId: 'probado', elementoId: null }]);
});
