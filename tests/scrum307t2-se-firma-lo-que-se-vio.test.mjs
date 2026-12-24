// SCRUM-307 (T2) · SE FIRMA LO QUE SE VIO.
//
// Al firmar un parte se sellaba lo que hubiera en la fila en ese momento. Si la oficina lo cambiaba
// entre que se abría y se firmaba, quedaba firmado algo que el cliente no había leído, con y sin red.
//
// Tres mitades: la RUTA real sobre una base doblada que respeta el `where`, el cerrojo de la fila y la
// vuelta atrás de la transacción; la PANTALLA y la COLA reales; y la ruta contra Postgres de verdad
// (`LIBRO_PG_URL`, banco DESECHABLE), que es quien puede decir si dos peticiones cruzadas se cuelan.
import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import { inyectarBase, moduloDeDist, MERCHANT } from './_envio-doblado.mjs';
import { reqDeSesion } from './_arnes-de-router.mjs';
import { cargarDashboard, todos } from './_banco-vistas.mjs';
import { parseBDSegura } from '../scripts/_db-guard.mjs';
import { withMerchant } from './_merchant-fixture.mjs';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const RUTAS = '../dist/modules/jobs/app/routes/partes.routes.js';

export const MUTACIONES_QUE_ME_TUMBAN = [
  { fichero: 'src/modules/jobs/app/routes/partes.routes.ts',
    de: "nombre.message });\n\n    // SCRUM-307 (T2) · con lo demás ya en regla: ¿es lo que tenía delante quien firma?\n    const huellaVista = huellaQueSeVio(req.body);\n    if (huellaVista !== null && huellaVista !== huellaDelParte(parte)) return res.status(409).json({ error: 'parte_cambiado' });\n\n    const firmadoAt",
    a: 'nombre.message });\n\n    const huellaVista = null;\n\n    const firmadoAt',
    cae: 'la oficina cambia el parte antes de que firme: el cliente' },
  { fichero: 'src/modules/jobs/app/routes/partes.routes.ts',
    de: "nombre.message });\n\n    // SCRUM-307 (T2) · con lo demás ya en regla: ¿es lo que tenía delante quien firma?\n    const huellaVista = huellaQueSeVio(req.body);\n    if (huellaVista !== null && huellaVista !== huellaDelParte(parte)) return res.status(409).json({ error: 'parte_cambiado' });\n\n    // El sello",
    a: 'nombre.message });\n\n    const huellaVista = null;\n\n    // El sello',
    cae: 'la oficina cambia el parte antes de que firme: el técnico' },
  { fichero: 'src/modules/jobs/app/routes/partes.routes.ts',
    de: 'if (!esLoQueSeVio) throw new ParteCambiadoError();', a: '',
    cae: 'cruzadas: el guardado de la oficina entra entre la lectura y la firma' },
  { fichero: 'src/modules/jobs/app/routes/partes.routes.ts',
    de: 'where: { id: parte.id, estado: parte.estado }, data', a: 'where: { id: parte.id }, data',
    cae: 'cruzadas al revés: la firma entra entre la lectura y el guardado de la oficina' },
  { fichero: 'src/modules/jobs/app/routes/partes.routes.ts',
    de: 'huella: huellaDelParte({ ...parte, ...guardado })', a: 'huella: huellaDelParte({ ...updated, clienteNombre: parte.clienteNombre })',
    cae: 'la huella que devuelve un guardado no trae de contrabando' },
  { fichero: 'src/modules/jobs/app/routes/partes.routes.ts',
    de: 'if (huellaVista === null) return escribir(prisma);', a: "if (huellaVista === null) throw new ParteCambiadoError();",
    cae: 'sin huella se firma como siempre' },
  { fichero: 'public/dashboard/js/parteDetailView.js',
    de: "if (typeof parte.huella === 'string') cuerpo.huella = parte.huella;", a: '',
    cae: 'la firma lleva la huella de lo que enseña el pad' },
  { fichero: 'public/dashboard/js/parteDetailView.js',
    de: 'if (r.huellaDeAntes === parte.huella) parte.huella = r.huella;', a: 'if (true) parte.huella = r.huella;',
    cae: 'si alguien más ha tocado el parte' },
  { fichero: 'public/dashboard/js/parteDetailView.js',
    de: '    else parte.hayQueReleer = true;', a: '',
    cae: 'si alguien más ha tocado el parte' },
  { fichero: 'public/dashboard/js/parteDetailView.js',
    de: "if (codigo === 'parte_cambiado') {", a: 'if (false) {',
    cae: 'rechazada con red: el pad se cierra' },
  { fichero: 'public/dashboard/js/parteDetailView.js',
    de: 'return o.alCerrarElPad(descartada ?', a: 'return o.alCerrarElPad(false ?',
    cae: 'rechazada con red: el pad se cierra' },
  { fichero: 'public/dashboard/js/colaDeFirmas.js',
    de: "  '409:parte_cambiado',\n", a: '',
    cae: 'la cola: con huella sube con ella' },
  { fichero: 'public/dashboard/js/colaDeFirmas.js',
    de: "'firmadoTecnicoNombre', 'huella']", a: "'firmadoTecnicoNombre']",
    cae: 'la cola: con huella sube con ella' },
];

const copia = (x) => (x === undefined ? undefined : JSON.parse(JSON.stringify(x)));
const esperar = (ms) => new Promise((r) => setTimeout(r, ms));
const trazo = (q) => `data:image/png;base64,${Buffer.from(`trazo de ${q}`).toString('base64')}`;

// ═══ LA RUTA, SOBRE UNA BASE DOBLADA ═══════════════════════════════════════════════════════════
const parteNuevo = () => ({
  id: 307, merchantId: MERCHANT, jobId: null, customerId: 9, numero: 'PT-2026-0307', fecha: '2026-12-24T08:00:00.000Z',
  obra: 'Sótano -2', referencia: null, entrada: '09:00', salida: '11:00', desplazamientos: null, kilometros: 12.5, tecnicos: ['Uno'], tipo: 'mantenimiento',
  lineas: [{ id: 'l1', bloque: 'mano_obra', unds: 1, descripcion: 'Revisar cuadro', precioUnitario: null, tipoIva: null }],
  notas: null, estado: 'borrador', invoiceId: null, queHayQueHacerPropio: [],
  firmadoAt: null, firmadoPorNombre: null, firmadoPorCalidad: null, signatureUrl: null,
  firmadoTecnicoAt: null, firmadoTecnicoNombre: null, signatureTecnicoUrl: null, contenidoHash: null, contenidoVersion: null,
});
// `trasLeer(n)`: lo que otro hace justo DESPUÉS de la lectura n-ésima, que es el hueco de la carrera.
const base = { fila: parteNuevo(), cliente: 'Cliente Banco', lecturas: 0, trasLeer: null };
const P2025 = () => Object.assign(new Error('Record to update not found.'), { code: 'P2025' });
const modeloDelParte = {
  findFirst: async ({ where }) => {
    if (where.id !== base.fila.id || where.merchantId !== base.fila.merchantId) return null;
    const foto = copia(base.fila);
    base.lecturas += 1;
    if (base.trasLeer) await base.trasLeer(base.lecturas);
    return foto;
  },
  findMany: async () => [copia(base.fila)],
  update: async ({ where, data }) => {
    for (const [k, v] of Object.entries(where)) if (JSON.stringify(base.fila[k] ?? null) !== JSON.stringify(v ?? null)) throw P2025();
    Object.assign(base.fila, copia(data));
    return copia(base.fila);
  },
};
inyectarBase({
  'parteTrabajo.findFirst': modeloDelParte.findFirst, 'parteTrabajo.findMany': modeloDelParte.findMany, 'parteTrabajo.update': modeloDelParte.update,
  'customer.findFirst': async () => ({ id: 9, name: base.cliente }),
}, [RUTAS]);
// La transacción del doble de la casa no deshace. Aquí importa: un parte que no se firma se queda como estaba.
const { prisma } = createRequire(import.meta.url)('../dist/core/db/prisma.js');
const transaccion = async (fn) => {
  const antes = copia(base.fila);
  try { return await fn({ parteTrabajo: modeloDelParte }); } catch (e) { base.fila = antes; throw e; }
};
const conTransaccion = new Proxy(prisma, { get: (t, k) => (k === '$transaction' ? transaccion : t[k]) });
createRequire(import.meta.url)('../dist/core/db/prisma.js').prisma = conTransaccion;

const router = moduloDeDist(RUTAS).default;
async function pedir(metodo, ruta, body = {}, rol = 'admin') {
  const capa = router.stack.find((l) => l.route && l.route.path === ruta && l.route.methods[metodo]);
  assert.ok(capa, `🔴 CIEGO: no encuentro ${metodo} ${ruta}`);
  const r = { status: 200, data: undefined };
  const res = { status(s) { r.status = s; return res; }, json(j) { r.data = copia(j); return res; }, setHeader() {} };
  const callar = console.error; console.error = () => {};
  try { await capa.route.stack.at(-1).handle(reqDeSesion({ rol, merchantId: MERCHANT, params: { id: '307' }, body, headers: {} }), res); }
  finally { console.error = callar; }
  return r;
}
const reiniciar = () => { base.fila = parteNuevo(); base.cliente = 'Cliente Banco'; base.lecturas = 0; base.trasLeer = null; };
const abrir = async () => { const r = await pedir('get', '/:id'); assert.equal(r.status, 200, JSON.stringify(r.data)); assert.match(r.data.huella, /^[0-9a-f]{64}$/, '🔴 el parte no trae su huella'); return r.data; };
const guardar = (cuerpo) => pedir('patch', '/:id', cuerpo);
const QUIENES = {
  'el cliente': { ruta: '/:id/firmar', campo: 'firmadoAt', trazoEn: 'signatureUrl', cuerpo: (huella) => ({ signatureData: trazo('Ana'), firmadoPorNombre: 'Ana', firmadoPorCalidad: 'el_propio_cliente', ...(huella === undefined ? {} : { huella }) }) },
  'el técnico': { ruta: '/:id/firmar-tecnico', campo: 'firmadoTecnicoAt', trazoEn: 'signatureTecnicoUrl', cuerpo: (huella) => ({ signatureData: trazo('Teo'), firmadoTecnicoNombre: 'Teo', ...(huella === undefined ? {} : { huella }) }) },
};
const firmar = (q, huella) => pedir('post', q.ruta, q.cuerpo(huella));
const sinFirmar = (q) => {
  assert.equal(base.fila[q.campo], null, '🔴 ha quedado firmado algo que no se vio');
  assert.equal(base.fila[q.trazoEn], null, '🔴 el trazo desechado se ha guardado');
  assert.equal(base.fila.contenidoHash, null, '🔴 ha quedado sellado');
  assert.equal(base.fila.estado, 'borrador');
};

// Cada dato que entra en el sello, cambiado de uno en uno. `cliente` y `numero` no los cambia el PATCH: se cambian debajo.
const CAMBIOS = {
  obra: { obra: 'Otra obra' }, referencia: { referencia: 'R-1' }, entrada: { entrada: '08:00' }, salida: { salida: '18:00' },
  desplazamientos: { desplazamientos: 3 }, kilometros: { kilometros: 80 }, tecnicos: { tecnicos: ['Uno', 'Dos'] }, tipo: { tipo: 'instalacion' }, notas: { notas: 'Otra nota' },
  'unidades de una línea': { lineas: [{ id: 'l1', bloque: 'mano_obra', unds: 8, descripcion: 'Revisar cuadro' }] },
  'descripción de una línea': { lineas: [{ id: 'l1', bloque: 'mano_obra', unds: 1, descripcion: 'Cambiar cuadro' }] },
  'bloque de una línea': { lineas: [{ id: 'l1', bloque: 'materiales', unds: 1, descripcion: 'Revisar cuadro' }] },
  'una línea más': { lineas: [{ id: 'l1', bloque: 'mano_obra', unds: 1, descripcion: 'Revisar cuadro' }, { bloque: 'materiales', unds: 1, descripcion: 'Diferencial' }] },
};

async function noFirmaLoCambiado(q) {
  for (const [que, cambio] of Object.entries(CAMBIOS)) {
    reiniciar();
    const visto = await abrir();
    const g = await guardar(cambio);
    assert.equal(g.status, 200, `🔴 SUELO: la oficina no ha podido cambiar ${que}: ${JSON.stringify(g.data)}`);
    const r = await firmar(q, visto.huella);
    assert.deepEqual([r.status, r.data], [409, { error: 'parte_cambiado' }], `🔴 se firma con ${que} cambiado`);
    sinFirmar(q);
    // Y con lo nuevo delante, se firma a la primera.
    const r2 = await firmar(q, (await abrir()).huella);
    assert.equal(r2.status, 200, `🔴 releído (${que}) y sigue sin poder firmarse: ${JSON.stringify(r2.data)}`);
  }
  for (const debajo of [() => { base.cliente = 'Otro nombre'; }, () => { base.fila.numero = 'PT-2026-0308'; }]) {
    reiniciar(); const visto = await abrir(); debajo();
    assert.equal((await firmar(q, visto.huella)).status, 409);
    sinFirmar(q);
  }
}

async function laOficinaSeCruza(q) {
  reiniciar();
  const visto = await abrir(); base.lecturas = 0;
  let colado = null;
  base.trasLeer = async (n) => { if (n === 1) { colado = guardar({ obra: 'Colada a media firma' }); await colado; } };
  const r = await firmar(q, visto.huella);
  assert.equal((await colado).status, 200, '🔴 SUELO: el guardado cruzado no ha entrado');
  assert.deepEqual([r.status, r.data], [409, { error: 'parte_cambiado' }]);
  sinFirmar(q);
  assert.equal(base.fila.obra, 'Colada a media firma', '🔴 rechazar la firma se ha llevado el guardado de la oficina');
}

async function laFirmaSeCruza(q) {
  reiniciar();
  const visto = await abrir(); base.lecturas = 0;
  let firma = null;
  base.trasLeer = async (n) => { if (n === 1) { firma = firmar(q, visto.huella); await firma; } };
  const g = await guardar({ obra: 'Después de firmar' });
  assert.equal((await firma).status, 200, '🔴 SUELO: la firma cruzada no ha entrado');
  assert.equal(g.status, 409, '🔴 la oficina ha cambiado un parte recién firmado');
  assert.equal(g.data.error, 'parte_locked');
  assert.equal(base.fila.obra, 'Sótano -2');
  assert.equal(base.fila.contenidoHash, visto.huella, '🔴 lo sellado no es lo que se vio');
}

async function sinHuella(q) {
  reiniciar(); await guardar({ obra: 'Cambiada' });
  const r = await firmar(q, undefined);
  assert.equal(r.status, 200, JSON.stringify(r.data));
  assert.ok(base.fila[q.campo]);
  assert.match(base.fila.contenidoHash, /^[0-9a-f]{64}$/);
}

test('SCRUM-307 T2 · 🔴 la oficina cambia el parte antes de que firme: el cliente no firma lo que no ha visto', () => noFirmaLoCambiado(QUIENES['el cliente']));
test('SCRUM-307 T2 · 🔴 cruzadas: el guardado de la oficina entra entre la lectura y la firma, y no se cuela (el cliente)', () => laOficinaSeCruza(QUIENES['el cliente']));
test('SCRUM-307 T2 · 🔴 cruzadas al revés: la firma entra entre la lectura y el guardado de la oficina (el cliente)', () => laFirmaSeCruza(QUIENES['el cliente']));
test('SCRUM-307 T2 · sin huella se firma como siempre: el cliente, desde una pestaña de antes o una cola ya guardada', () => sinHuella(QUIENES['el cliente']));
test('SCRUM-307 T2 · 🔴 la oficina cambia el parte antes de que firme: el técnico no firma lo que no ha visto', () => noFirmaLoCambiado(QUIENES['el técnico']));
test('SCRUM-307 T2 · 🔴 cruzadas: el guardado de la oficina entra entre la lectura y la firma, y no se cuela (el técnico)', () => laOficinaSeCruza(QUIENES['el técnico']));
test('SCRUM-307 T2 · 🔴 cruzadas al revés: la firma entra entre la lectura y el guardado de la oficina (el técnico)', () => laFirmaSeCruza(QUIENES['el técnico']));
test('SCRUM-307 T2 · sin huella se firma como siempre: el técnico, desde una pestaña de antes o una cola ya guardada', () => sinHuella(QUIENES['el técnico']));

test('SCRUM-307 T2 · no salta sin motivo: guardar lo mismo, precios, tareas propias, y las dos firmas en los dos órdenes', async () => {
  const { 'el cliente': cliente, 'el técnico': tecnico } = QUIENES;
  for (const [caso, hacer] of [
    ['guardar lo mismo', () => guardar({ obra: 'Sótano -2', kilometros: 12.5, tecnicos: ['Uno'], lineas: [{ id: 'l1', bloque: 'mano_obra', unds: 1, descripcion: 'Revisar cuadro' }] })],
    ['sólo precios', () => guardar({ precios: [{ indice: 0, id: 'l1', precioUnitario: 45, tipoIva: 21 }] })],
    ['«qué hay que hacer»', () => guardar({ queHayQueHacerPropio: ['Llevar escalera'] })],
  ]) {
    reiniciar(); const visto = await abrir();
    const g = await hacer(); assert.equal(g.status, 200, `SUELO ${caso}: ${JSON.stringify(g.data)}`);
    assert.equal((await firmar(cliente, visto.huella)).status, 200, `🔴 ${caso}: rechaza una firma buena`);
  }
  for (const [a, b] of [[cliente, tecnico], [tecnico, cliente]]) {
    reiniciar(); const visto = await abrir();
    assert.equal((await firmar(a, visto.huella)).status, 200);
    const sello = base.fila.contenidoHash;
    assert.equal((await firmar(b, visto.huella)).status, 200, '🔴 la segunda firma se rechaza sin que nada haya cambiado');
    assert.equal(base.fila.contenidoHash, sello);
    assert.equal(sello, visto.huella);
    // Repetirla (la respuesta se perdió) sigue siendo «ya la tiene», que la cola da por buena.
    assert.equal((await firmar(b, visto.huella)).data.error, 'parte_locked');
  }
  // Precios puestos A MEDIA firma: no se sellan ni los ve el cliente.
  reiniciar(); const visto = await abrir(); base.lecturas = 0;
  base.trasLeer = async (n) => { if (n === 1) await guardar({ precios: [{ indice: 0, id: 'l1', precioUnitario: 45, tipoIva: 21 }] }); };
  assert.equal((await firmar(cliente, visto.huella)).status, 200);
  assert.equal(base.fila.lineas[0].precioUnitario, 45);
});

test('SCRUM-307 T2 · sin líneas manda el aviso de siempre (`parte_vacio`), no el de cambiado', async () => {
  reiniciar(); const visto = await abrir(); await guardar({ lineas: [] });
  assert.equal((await firmar(QUIENES['el cliente'], visto.huella)).data.error, 'parte_vacio');
});

test('SCRUM-307 T2 · la huella que devuelve un guardado no trae de contrabando lo que cambió la oficina', async () => {
  reiniciar(); const visto = await abrir();
  const mia = await pedir('patch', '/:id', { notas: 'Mía' });
  assert.equal(mia.data.huellaDeAntes, visto.huella);
  assert.equal(mia.data.huella, (await abrir()).huella, 'CONTROL: sin nadie más, es la de la fila');
  // Ahora la oficina se cruza en mitad de MI guardado: la huella que me llevo no vale para firmar.
  reiniciar(); const v2 = await abrir(); base.lecturas = 0;
  base.trasLeer = async (n) => { if (n === 1) await guardar({ obra: 'De la oficina' }); };
  const cruzado = await pedir('patch', '/:id', { notas: 'Mía' });
  base.trasLeer = null;
  assert.equal(cruzado.data.huellaDeAntes, v2.huella);
  assert.equal((await firmar(QUIENES['el cliente'], cruzado.data.huella)).status, 409, '🔴 firmaría una obra que su pantalla no enseña');
});

// ═══ LA PANTALLA Y LA COLA ═════════════════════════════════════════════════════════════════════
const attr = (n, a) => (n && n.getAttribute ? n.getAttribute(a) : null);
const con = (c, a, v) => todos(c).filter((x) => attr(x, a) !== null && (v === undefined || attr(x, a) === v));
const VISTA = Object.freeze({
  id: 7, numero: 'PT-7', clienteNombre: 'Cliente Banco', jobId: 70, fecha: '2026-12-24T08:00:00.000Z', obra: 'Obra de antes', referencia: null,
  entrada: null, salida: null, desplazamientos: null, kilometros: null, tecnicos: [], tipo: null, notas: null,
  lineas: [{ id: 'l1', bloque: 'mano_obra', unds: 1, descripcion: 'Revisión' }], estado: 'borrador', firmoElCliente: false, firmoElTecnico: false, fotos: [],
  puedeEditarContenido: { ok: true, motivo: null }, puedeEditarPrecios: { ok: true, motivo: null }, huella: 'H0',
});
/** Una ficha real con un servidor que lleva la cuenta de su huella: `H<n>`, una más por cada cambio. */
async function ficha() {
  const s = { fila: { ...VISTA }, n: 0, gets: 0, firmas: [], alFirmar: null };
  s.oficina = (cambio) => { s.n += 1; s.fila = { ...s.fila, ...cambio, huella: `H${s.n}` }; };
  const pedirVista = async (ruta, o = {}) => {
    if ((o.method || 'GET') === 'GET') { s.gets += 1; return { ...s.fila }; }
    const cuerpo = JSON.parse(o.body);
    if (o.method === 'PATCH') { const huellaDeAntes = s.fila.huella; s.oficina(cuerpo); return { ...s.fila, huellaDeAntes }; }
    s.firmas.push({ ruta, cuerpo });
    if (cuerpo.huella !== undefined && cuerpo.huella !== s.fila.huella) throw Object.assign(new Error('409'), { status: 409, code: 'parte_cambiado', data: { error: 'parte_cambiado' } });
    s.fila = { ...s.fila, firmoElCliente: true, estado: 'firmado' };
    return { ...s.fila };
  };
  const b = cargarDashboard(RAIZ);
  const c = b.mk('div'); b.ctx.document.body.appendChild(c);
  const cola = new Map();
  Object.assign(b.ctx, {
    leerFirmasPendientes: async () => ({ estado: b.ctx.GUARDADO, firmas: [...cola.values()] }),
    guardarFirmaPendiente: async (f) => { cola.set(f.claveIdempotencia, f); return { estado: b.ctx.GUARDADO }; },
    quitarFirmaPendiente: async (k) => { cola.delete(k); return { estado: b.ctx.GUARDADO }; },
  });
  const pads = [];
  const ok = await b.ctx.renderParteDetailView(c, 7, { apiRequest: pedirVista, abrirPad: (p) => pads.push(p) });
  assert.notEqual(ok, false, '🔴 SUELO: la ficha no se ha montado');
  assert.equal(typeof b.ctx.firmarConRedDeSeguridad, 'function', '🔴 SUELO: la cola real no está cargada');
  return {
    s, b, c, pads, cola,
    pulsar: async (a = 'data-parte-firmar') => { con(c, a)[0].disparar('click'); await esperar(10); },
    escribir: async (n, v) => { const k = con(c, 'data-parte-campo', n)[0]; k.value = v; k.disparar('change'); await esperar(5); },
    avisos: () => con(c, 'data-parte-firma-rechazada').map((x) => x.textContent),
  };
}
const DECLARA = { firmadoPorNombre: 'Ana', firmadoPorCalidad: 'el_propio_cliente' };

test('SCRUM-307 T2 · la firma lleva la huella de lo que enseña el pad, también tras guardar varios campos y líneas', async () => {
  const f = await ficha();
  await f.pulsar(); await f.pads[0].onConfirm(trazo('Ana'), DECLARA);
  assert.equal(f.s.firmas[0].cuerpo.huella, 'H0');
  const g = await ficha();
  // Dos campos a la vez y una línea: van en fila, así que ninguno deja vieja la huella del otro.
  const [obra, notas] = ['obra', 'notas'].map((n) => con(g.c, 'data-parte-campo', n)[0]);
  obra.value = 'Nueva'; obra.disparar('change'); notas.value = 'Nota'; notas.disparar('change');
  const unds = con(g.c, 'data-linea-unds', '0')[0]; unds.value = '4'; unds.disparar('change');
  const gets = g.s.gets;
  await g.pulsar();
  assert.equal(g.s.gets, gets, '🔴 relee sin motivo');
  const r = await g.pads[0].onConfirm(trazo('Ana'), DECLARA);
  assert.equal(g.s.firmas[0].cuerpo.huella, 'H3');
  assert.equal(r.estado, g.b.ctx.FIRMA_A_SALVO);
});

test('SCRUM-307 T2 · si alguien más ha tocado el parte mientras se escribía, se relee ANTES de abrir el pad', async () => {
  const f = await ficha();
  f.s.oficina({ obra: 'De la oficina' });
  await f.escribir('notas', 'Mía');
  await f.pulsar();
  assert.equal(f.pads.length, 1);
  assert.equal(f.pads[0].albaran.lugar, 'De la oficina', '🔴 el pad enseña la obra de antes');
  await f.pads[0].onConfirm(trazo('Ana'), DECLARA);
  assert.equal(f.s.firmas.length, 1);
  assert.equal(f.s.fila.estado, 'firmado');
});

test('SCRUM-307 T2 · 🔴 rechazada con red: el pad se cierra sin darla por buena, la ficha enseña lo nuevo y dice que hay que firmar otra vez', async () => {
  const f = await ficha();
  await f.pulsar();
  f.s.oficina({ obra: 'De la oficina' });
  const r = await f.pads[0].onConfirm(trazo('Ana'), DECLARA); // si LANZA, el pad se queda abierto con lo viejo
  assert.notEqual(r && r.estado, f.b.ctx.FIRMA_A_SALVO, '🔴 una firma desechada se da por buena');
  assert.equal(f.cola.size, 0, '🔴 la firma desechada se queda en la cola');
  assert.equal(con(f.c, 'data-parte-campo', 'obra')[0].value, 'De la oficina');
  assert.deepEqual(f.avisos(), ['La firma que quedó pendiente no se ha podido registrar. Vuelve a firmar el parte.']);
  let foco = false;
  const pdf = f.b.mk('button'); pdf.setAttribute('data-parte-pdf', '1'); pdf.focus = () => { foco = true; }; f.c.appendChild(pdf);
  f.pads[0].onClose({ confirmada: true }); await esperar(5);
  assert.equal(foco, false, '🔴 se lleva al técnico al PDF como si se hubiera firmado');
  await f.pulsar();
  assert.equal(f.pads[1].albaran.lugar, 'De la oficina');
  await f.pads[1].onConfirm(trazo('Ana'), DECLARA);
  assert.equal(f.s.fila.estado, 'firmado');
  assert.deepEqual(f.avisos(), []);
});

test('SCRUM-307 T2 · la cola: con huella sube con ella; rechazada, sale y deja constancia; las que ya estaban, sin huella, suben como siempre', async () => {
  const b = cargarDashboard(RAIZ);
  const guardadas = new Map([
    ['firma:parte:1', { claveIdempotencia: 'firma:parte:1', albaranId: 1, tipo: 'parte', signatureData: 'x', firmadoPorNombre: 'Ana', encoladaEn: 1 }],
    ['firma:parte:2', { claveIdempotencia: 'firma:parte:2', albaranId: 2, tipo: 'parte', signatureData: 'x', firmadoPorNombre: 'Ana', huella: 'H2', encoladaEn: 2 }],
    ['firma:parte-tecnico:3', { claveIdempotencia: 'firma:parte-tecnico:3', albaranId: 3, tipo: 'parte-tecnico', signatureData: 'x', firmadoTecnicoNombre: 'Teo', huella: 'VIEJA', encoladaEn: 3 }],
  ]);
  const subidas = []; const rechazos = [];
  Object.assign(b.ctx, {
    leerFirmasPendientes: async () => ({ estado: b.ctx.GUARDADO, firmas: [...guardadas.values()] }),
    quitarFirmaPendiente: async (k) => { guardadas.delete(k); return { estado: b.ctx.GUARDADO }; },
    guardarRechazoDeFirma: async (r) => { rechazos.push([r.clave, r.codigo]); return { estado: b.ctx.GUARDADO }; },
    apiRequest: async (_ruta, o) => {
      const c = JSON.parse(o.body); subidas.push(c);
      if (c.huella === 'VIEJA') throw Object.assign(new Error('409'), { status: 409, code: 'parte_cambiado' });
      return { id: 1, estado: 'firmado' };
    },
  });
  const r = await b.ctx.drenarFirmasPendientes(b.ctx.subirFirmaDeLaCola);
  assert.deepEqual(subidas.map((c) => c.huella), [undefined, 'H2', 'VIEJA']);
  assert.equal('huella' in subidas[0], false, 'la de antes viaja exactamente igual que antes');
  assert.equal(r.subidas, 2);
  assert.deepEqual(rechazos, [['firma:parte-tecnico:3', 'parte_cambiado']]);
  assert.equal(guardadas.size, 0);
});

// ═══ CRUZADAS CONTRA POSTGRES (banco desechable) ═══════════════════════════════════════════════
// El doble imita el cerrojo de la fila; aquí lo pone el motor. Las mismas rutas, con el cliente de verdad.
const URL_BANCO = process.env.LIBRO_PG_URL || '';
if (URL_BANCO) {
  const p = parseBDSegura(URL_BANCO);
  if (!p || !['127.0.0.1', 'localhost', '::1'].includes(p.host) || !p.base.endsWith('_test')) {
    throw new Error('🔴 LIBRO_PG_URL no es un banco desechable (loopback y base «*_test»). No se toca nada.');
  }
  process.env.DATABASE_URL = URL_BANCO;
}
test('SCRUM-307 T2 · 🔴 CRUZADAS en Postgres: ni la firma sella lo que no se vio ni la oficina cambia lo firmado',
  { skip: !URL_BANCO && 'sin LIBRO_PG_URL (banco desechable) · receta en docs/RUNBOOKS.md' }, async () => {
    const req = createRequire(import.meta.url);
    const rutaPrisma = req.resolve('../dist/core/db/prisma.js');
    const doblado = req.cache[rutaPrisma];
    delete req.cache[rutaPrisma];
    const real = req(rutaPrisma).prisma;
    const deDobles = doblado.exports.prisma;
    doblado.exports.prisma = real; // las rutas leen `prisma` de este módulo en cada llamada
    try {
      await withMerchant(real, { name: 'QA 307', email: `qa-307-${Date.now()}@test.local` }, async (m) => {
        const cliente = await real.customer.create({ data: { merchantId: m.id, name: 'Cliente 307' } });
        let n = 0;
        const nuevo = () => real.parteTrabajo.create({ data: { merchantId: m.id, customerId: cliente.id, numero: `T307-${++n}`, fecha: new Date(), obra: 'Vista',
          lineas: [{ id: 'l1', bloque: 'mano_obra', unds: 1, descripcion: 'Grifo' }], tecnicos: [], estado: 'borrador' } });
        const leer = (id) => real.parteTrabajo.findUnique({ where: { id } });
        const llamar = async (id, metodo, ruta, body = {}) => {
          const capa = router.stack.find((l) => l.route && l.route.path === ruta && l.route.methods[metodo]);
          const r = { status: 200, data: undefined };
          const res = { status(s) { r.status = s; return res; }, json(j) { r.data = copia(j); return res; }, setHeader() {} };
          await capa.route.stack.at(-1).handle(reqDeSesion({ rol: 'admin', merchantId: m.id, params: { id: String(id) }, body, headers: {} }), res);
          return r;
        };
        const huellaDe = async (id) => (await llamar(id, 'get', '/:id')).data.huella;
        // Otro tiene la fila cogida; la petición la lee como estaba, se queda esperando, y entonces se suelta.
        const conLaFilaCogida = async (id, cambio, peticion) => {
          let pendiente; let acabo = false;
          await real.$transaction(async (tx) => {
            await tx.parteTrabajo.update({ where: { id }, data: cambio });
            pendiente = peticion().then((r) => { acabo = true; return r; });
            await esperar(400);
            assert.equal(acabo, false, '🔴 SUELO: la petición no ha llegado a esperar; esto no mide el cruce');
          }, { timeout: 20000 });
          return pendiente;
        };

        for (const [quien, q] of Object.entries(QUIENES)) {
          const a = await nuevo(); const visto = await huellaDe(a.id);
          const r = await conLaFilaCogida(a.id, { obra: 'De la oficina' }, () => llamar(a.id, 'post', q.ruta, q.cuerpo(visto)));
          assert.deepEqual([r.status, r.data], [409, { error: 'parte_cambiado' }], quien);
          const fila = await leer(a.id);
          assert.deepEqual([fila.estado, fila.obra, fila.contenidoHash, fila[q.campo], fila[q.trazoEn]], ['borrador', 'De la oficina', null, null, null], quien);

          const b = await nuevo();
          const g = await conLaFilaCogida(b.id, { estado: 'firmado', [q.campo]: new Date() }, () => llamar(b.id, 'patch', '/:id', { obra: 'Tarde' }));
          assert.deepEqual([g.status, g.data.error], [409, 'parte_locked'], quien);
          assert.equal((await leer(b.id)).obra, 'Vista');
        }

        // Y sin colocarlas: a la vez, muchas veces. Gana una de las dos, nunca media.
        const cuenta = { firma: 0, oficina: 0 };
        for (let i = 0; i < 60; i++) {
          const q = Object.values(QUIENES)[i % 2];
          const p = await nuevo(); const visto = await huellaDe(p.id);
          const firma = () => llamar(p.id, 'post', q.ruta, q.cuerpo(visto));
          const cambio = async () => { if (i % 3) await esperar(i % 3); return llamar(p.id, 'patch', '/:id', { obra: 'De la oficina' }); }; // la firma tarda más: sin esto gana siempre la oficina
          const orden = i % 4 < 2;
          const [x, y] = await Promise.all(orden ? [firma(), cambio()] : [cambio(), firma()]);
          const [f, o] = orden ? [x, y] : [y, x];
          const fila = await leer(p.id);
          if (f.status === 200) {
            cuenta.firma += 1;
            assert.deepEqual([o.status, fila.obra, fila.estado, fila.contenidoHash], [409, 'Vista', 'firmado', visto]);
          } else {
            cuenta.oficina += 1;
            assert.deepEqual([f.data.error, o.status, fila.obra, fila.estado, fila.contenidoHash], ['parte_cambiado', 200, 'De la oficina', 'borrador', null]);
          }
        }
        console.log(`   a la vez, 60 veces: ganó la firma ${cuenta.firma}, ganó la oficina ${cuenta.oficina}`);

        // Las dos firmas a la vez, con la misma huella: entran las dos y el sello es uno.
        const d = await nuevo(); const visto = await huellaDe(d.id);
        const dos = await Promise.all(Object.values(QUIENES).map((q) => llamar(d.id, 'post', q.ruta, q.cuerpo(visto))));
        assert.deepEqual(dos.map((r) => r.status), [200, 200]);
        assert.equal((await leer(d.id)).contenidoHash, visto);
      });
    } finally {
      doblado.exports.prisma = deDobles;
      await real.$disconnect();
    }
  });
