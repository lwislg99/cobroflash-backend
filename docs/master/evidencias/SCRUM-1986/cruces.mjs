// docs/master/evidencias/SCRUM-1986/cruces.mjs — SCRUM-1986
//
// Mide en un Postgres DESECHABLE, por las rutas reales de `dist/`, que un parte y el albarán que salió
// de él no acaban en dos facturas, y que lo legítimo sigue. NO es un test de la tanda: se corre a mano.
//
//   LIBRO_PG_URL=postgresql://…@127.0.0.1:<puerto>/<base>_test node docs/master/evidencias/SCRUM-1986/cruces.mjs [n] [--sin=albaran|parte|previa]
//
// `--sin=…` es el CONTROL: apaga EN MEMORIA una de las comprobaciones. Con ella apagada tienen que
// salir dobles; si no salen, el banco no está midiendo nada. No escribe en `src/` ni en `dist/`.
import crypto from 'node:crypto';
import http from 'node:http';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../../..');
const { parseBDSegura } = await import(pathToFileURL(path.join(RAIZ, 'scripts/_db-guard.mjs')).href);
const URL_BANCO = process.env.LIBRO_PG_URL || '';
const destino = parseBDSegura(URL_BANCO);
if (!destino || !['127.0.0.1', 'localhost', '::1'].includes(destino.host) || !destino.base.endsWith('_test')) {
  throw new Error('🔴 LIBRO_PG_URL no es un banco desechable (loopback y base «*_test»). No se toca nada.');
}
process.env.DATABASE_URL = URL_BANCO + (URL_BANCO.includes('?') ? '&' : '?') + 'connection_limit=10';
process.env.WHATSAPP_DRY_RUN = '1';
process.env.DISABLE_CRONS = 'true';

// `--mismo` mide solo un MISMO albarán pedido por dos a la vez (SCRUM-1986f), y `--dist=<carpeta>` usa otra
// compilación de la raíz: es su control, con la de una versión anterior.
const N = Number(process.argv[2]) || 60;
const DIST = (process.argv.find((a) => a.startsWith('--dist=')) || '--dist=dist').slice(7);
const SIN = (process.argv.find((a) => a.startsWith('--sin=')) || '').slice(6);
const requiere = createRequire(import.meta.url);
const dist = (r) => requiere(path.join(RAIZ, DIST, r));
const { prisma } = dist('core/db/prisma.js');
const [{ base: baseReal }] = await prisma.$queryRaw`SELECT current_database()::text AS base`;
if (baseReal !== destino.base) throw new Error(`🔴 conectado a otra base: ${baseReal}`);

const dom = dist('modules/jobs/domain/albaranDesdeParte.js');
const esTx = (c) => typeof c.$transaction !== 'function';
let apagadas = 0;
const apagar = (nombre, cuando, valor) => {
  const real = dom[nombre];
  dom[nombre] = async (c, a) => { if (cuando(c)) { apagadas++; return valor(); } return real(c, a); };
};
if (SIN === 'albaran') apagar('partesYaFacturados', esTx, () => new Set());
else if (SIN === 'parte') apagar('algunAlbaranDelParteFacturado', esTx, () => false);
else if (SIN === 'previa') apagar('partesYaFacturados', () => true, () => new Set());
else if (SIN) throw new Error(`--sin=${SIN} no existe`);

const { app } = dist('app.js');
const server = app.listen(0, '127.0.0.1');
await new Promise((r) => server.once('listening', r));
const pedir = (ruta, { method = 'GET', cookie, body } = {}) => new Promise((ok, mal) => {
  const cuerpo = body === undefined ? undefined : JSON.stringify(body);
  const headers = { ...(cookie ? { cookie } : {}), ...(cuerpo ? { 'content-type': 'application/json', 'content-length': Buffer.byteLength(cuerpo) } : {}) };
  const req = http.request({ host: '127.0.0.1', port: server.address().port, path: ruta, method, headers, agent: false }, (r) => {
    const t = [];
    r.on('data', (x) => t.push(x));
    r.on('end', () => {
      const texto = Buffer.concat(t).toString('utf8');
      let json = null; try { json = JSON.parse(texto); } catch { /* no es JSON */ }
      ok({ status: r.statusCode, json, texto });
    });
  });
  req.on('error', mal);
  req.end(cuerpo);
});

let secuencia = 0;
const sello = () => `${Date.now()}-${++secuencia}`;
async function comercio() {
  const m = await prisma.merchant.create({ data: {
    name: 'QA 1986 cruces', email: `qa1986-${sello()}@test.local`, country: 'ES', taxId: 'B12345678', llevaLibrosPorSii: false,
    defaultCurrency: 'EUR', flags: { INVOICING_ES_ENABLED: true },
  } });
  const cliente = await prisma.customer.create({ data: { merchantId: m.id, name: 'Cliente 1986' } });
  // La sesión se escribe en la base: entrar por la ruta tiene un tope por minuto que aquí no se mide.
  const token = crypto.randomBytes(16).toString('hex');
  await prisma.authSession.create({ data: { merchantId: m.id, token, type: 'session', expiresAt: new Date(Date.now() + 3600000) } });
  const cookie = `pf_session=${token}`;
  return { m, cliente, cookie };
}
const post = (c, ruta, body) => pedir(ruta, { method: 'POST', cookie: c.cookie, body: body ?? {} });

/** Trabajo + parte firmado + albarán firmado. `valorado`: la parcial y las que consolidan lo exigen. */
async function obra(c, { valorado, conParte = true, conAlbaran = true, tipoOperacion = 'OPERACIONES_INDEPENDIENTES', fecha = new Date('2026-12-01T08:00:00Z') }) {
  const ids = { merchantId: c.m.id, customerId: c.cliente.id };
  const q = await prisma.quote.create({ data: { ...ids, status: 'accepted', currency: 'EUR', total: '91.96', lines: [{ concept: 'Mano de obra', qty: 2, price: 38, tax: 0.21 }] } });
  const job = await prisma.job.create({ data: { ...ids, quoteId: q.id, status: 'terminado', tipoOperacion } });
  const parte = conParte ? await prisma.parteTrabajo.create({ data: {
    ...ids, jobId: job.id, numero: `PT-${sello()}`, fecha, estado: 'firmado', firmadoAt: new Date(), firmadoPorNombre: 'Cliente',
    lineas: [{ id: 'l1', bloque: 'mano_obra', unds: 2, descripcion: 'Mano de obra', precioUnitario: 38, tipoIva: 21 }],
  } }) : null;
  const linea = { concepto: 'Mano de obra', cantidad: 2, unidad: '', quoteLineIndex: 0, ...(valorado ? { precioUnitario: 38, tipoIva: 21 } : {}) };
  let albaran = null;
  if (conAlbaran) {
    const alta = await post(c, `/admin/jobs/${job.id}/albaranes`, conParte ? {} : { lineas: [{ concepto: 'Mano de obra', cantidad: 2, unidad: '' }] });
    if (alta.status !== 201) throw new Error(`alta de albarán: ${alta.status} ${alta.texto.slice(0, 200)}`);
    albaran = await prisma.albaran.update({ where: { id: alta.json.id }, data: {
      lineas: [linea], modoValoracion: valorado ? 'VALORADO' : 'SIN_VALORAR', estado: 'firmado', firmadoAt: new Date(), fecha,
    } });
    if (albaran.parteId !== (parte?.id ?? null)) throw new Error('🔴 el albarán no lleva el `parteId` esperado: no se mediría nada');
  }
  return { job, parte, albaran };
}

const facturarParte = (c, o) => post(c, `/admin/partes/${o.parte.id}/facturar`);
const RUTAS = {
  'convertir-en-factura': { valorado: false, error: ['albaran_ya_facturado'], ir: (c, o) => post(c, `/admin/albaranes/${o.albaran.id}/convertir-en-factura`) },
  'facturar-parcial': { valorado: true, error: ['albaran_ya_facturado'], ir: (c, o) => post(c, `/admin/albaranes/${o.albaran.id}/facturar-parcial`, { lineas: [{ index: 0, cantidad: 2 }] }) },
  consolidar: { valorado: true, error: ['consolidacion_concurrente', 'ya_facturado'], ir: (c, o) => post(c, '/admin/albaranes/consolidar', { customerId: c.cliente.id, albaranIds: [o.albaran.id] }) },
  'consolidar-albaranes': { valorado: true, error: ['consolidacion_concurrente', 'albaran_ya_facturado'], ir: (c, o) => post(c, `/admin/jobs/${o.job.id}/consolidar-albaranes`, { albaranIds: [o.albaran.id] }) },
};

const foto = async (c) => {
  const facturas = await prisma.invoice.findMany({ where: { merchantId: c.m.id }, orderBy: { id: 'asc' }, select: { id: true, number: true } });
  const { nextInvoiceNumber } = await prisma.merchant.findUnique({ where: { id: c.m.id }, select: { nextInvoiceNumber: true } });
  const emitidas = await prisma.auditLog.count({ where: { merchantId: c.m.id, action: 'factura_emitida' } });
  return { n: facturas.length, numeros: facturas.map((f) => f.number), contador: nextInvoiceNumber, emitidas };
};
const marcas = async (o) => ({
  parte: o.parte ? (await prisma.parteTrabajo.findUnique({ where: { id: o.parte.id } })).invoiceId != null : false,
  albaran: o.albaran ? (await prisma.albaran.findUnique({ where: { id: o.albaran.id } })).invoiceId != null
    || (await prisma.albaranLineaFacturada.count({ where: { albaranId: o.albaran.id } })) > 0 : false,
});
/** La serie del comercio, sin huecos ni repetidos: F260001, F260002… */
const serieEntera = (f) => f.numeros.every((x, i) => Number(x.slice(-4)) === i + 1) && f.contador === f.n + 1 && f.emitidas === f.n;

/** Cuántas sesiones esperan el cerrojo de serie de ESTE comercio (y no otro cerrojo cualquiera). */
const esperando = async (merchantId) => (await prisma.$queryRaw`
  SELECT count(*)::int AS n FROM pg_locks l JOIN pg_database d ON d.oid = l.database
  WHERE l.locktype = 'advisory' AND NOT l.granted AND d.datname = current_database()
    AND l.classid::bigint = 1749 AND l.objid::bigint = ${merchantId}::bigint`)[0].n;

/** Las dos peticiones dentro de su transacción y en cola, en el orden dado. La cola del cerrojo es FIFO. */
async function enOrden(c, primera, segunda) {
  let soltar; const suelto = new Promise((r) => { soltar = r; });
  let listo; const puesto = new Promise((r) => { listo = r; });
  const reten = prisma.$transaction(async (tx) => {
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(1749::int, ${c.m.id}::int)`;
    listo(); await suelto;
  }, { timeout: 30000, maxWait: 10000 });
  await puesto;
  const hasta = async (n) => {
    const limite = Date.now() + 4000;
    while (Date.now() < limite) { if (await esperando(c.m.id) >= n) return true; await new Promise((r) => setTimeout(r, 4)); }
    return false;
  };
  const p1 = primera(); const v1 = await hasta(1);
  const p2 = segunda(); const v2 = await hasta(2);
  soltar(); await reten;
  return { rs: [await p1, await p2], enCola: v1 && v2 };
}

const nuevo = () => ({ n: 0, enCola: 0, una: 0, dobles: 0, ganaParte: 0, ganaAlbaran: 0, raros: [], errores: {} });
const anotarError = (t, r) => { const k = `${r.status} ${r.json?.error}`; t.errores[k] = (t.errores[k] || 0) + 1; };
async function cruzar(t, c, ruta, modo) {
  const o = await obra(c, { valorado: ruta.valorado });
  const antes = await foto(c);
  const P = () => facturarParte(c, o); const A = () => ruta.ir(c, o);
  let rp; let ra; let enCola = false;
  if (modo === 'parte antes') ({ rs: [rp, ra], enCola } = await enOrden(c, P, A));
  else if (modo === 'albarán antes') ({ rs: [ra, rp], enCola } = await enOrden(c, A, P));
  else if (t.n % 2) [ra, rp] = await Promise.all([A(), P()]);
  else [rp, ra] = await Promise.all([P(), A()]);
  const tras = await foto(c); const x = await marcas(o);
  t.n++; if (enCola) t.enCola++;
  const nuevas = tras.n - antes.n;
  if (nuevas === 2) t.dobles++;
  if (nuevas === 1) t.una++;
  if (x.parte && !x.albaran) t.ganaParte++;
  if (x.albaran && !x.parte) t.ganaAlbaran++;
  const pierde = rp.status === 201 ? ra : rp;
  if (nuevas === 1) anotarError(t, pierde);
  const limpio = nuevas === 1 && [rp, ra].filter((r) => r.status === 201).length === 1 && pierde.status === 409
    && (pierde === rp ? ['parte_ya_facturado'] : ruta.error).includes(pierde.json?.error)
    && x.parte !== x.albaran && x.parte === (rp.status === 201) && serieEntera(tras);
  if (!limpio && t.raros.length < 3) t.raros.push({ rp: [rp.status, rp.json?.error], ra: [ra.status, ra.json?.error], nuevas, x, serie: serieEntera(tras) });
  if (!limpio) t.sucios = (t.sucios || 0) + 1;
}

// Con un control puesto, solo las casillas que ese control tiene que romper.
const MODOS = { '': ['parte antes', 'albarán antes', 'sueltas'], albaran: ['parte antes', 'sueltas'], parte: ['albarán antes', 'sueltas'], previa: [] }[SIN];
let fallos = 0;
const comprobar = (nombre, bien, detalle = '') => { if (!bien) fallos++; console.log(`${bien ? 'ok ' : 'MAL'} · ${nombre}${bien ? '' : ` · ${JSON.stringify(detalle)}`}`); };

if (process.argv.includes('--mismo')) { await mismoAlbaran(); await cerrar(); }

console.log(`base ${baseReal} · ${N} por casilla · comprobación apagada: ${SIN || 'ninguna'}\n`);
console.log('── Parte y albarán a la vez');
for (const [nombre, ruta] of Object.entries(RUTAS)) {
  for (const modo of MODOS) {
    const c = await comercio(); const t = nuevo();
    for (let i = 0; i < N; i++) await cruzar(t, c, ruta, modo);
    const bien = t.una === N && !t.sucios && (modo === 'sueltas' || t.enCola === N);
    if (!bien) fallos++;
    console.log(`${bien ? 'ok ' : 'MAL'} · ${nombre} · ${modo}: ${t.n} cruces, ${modo === 'sueltas' ? '' : `${t.enCola} con las dos en cola, `}${t.una} con una factura, ${t.dobles} con dos · quedó el parte ${t.ganaParte}, el albarán ${t.ganaAlbaran} · ${JSON.stringify(t.errores)}${t.raros.length ? ` · raros ${JSON.stringify(t.raros)}` : ''}`);
  }
}

console.log('\n── Una detrás de otra');
for (const [nombre, ruta] of Object.entries(RUTAS)) {
  const c = await comercio(); const o = await obra(c, { valorado: ruta.valorado });
  const a = await facturarParte(c, o); const antes = await foto(c); const b = await ruta.ir(c, o); const tras = await foto(c);
  comprobar(`${nombre} con el parte ya facturado: 409 y nada nuevo`, a.status === 201 && b.status === 409 && ruta.error.includes(b.json?.error) && b.json.error !== 'consolidacion_concurrente'
    && JSON.stringify(antes) === JSON.stringify(tras) && serieEntera(tras), [a.status, b.status, b.json, tras]);
}

if (!SIN) {
  console.log('\n── Un lote de dos meses en el que el parte de uno se factura a la vez: no sale ninguna');
  for (const nombre of ['consolidar', 'consolidar-albaranes']) {
    const c = await comercio(); const o = await obra(c, { valorado: true });
    const otro = await obra(c, { valorado: true, conParte: false, fecha: new Date('2026-10-05T08:00:00Z') });
    await prisma.albaran.update({ where: { id: otro.albaran.id }, data: { jobId: o.job.id } });
    const ids = [otro.albaran.id, o.albaran.id];
    const lote = () => (nombre === 'consolidar' ? post(c, '/admin/albaranes/consolidar', { customerId: c.cliente.id, albaranIds: ids })
      : post(c, `/admin/jobs/${o.job.id}/consolidar-albaranes`, { albaranIds: ids }));
    const { rs: [rp, rl], enCola } = await enOrden(c, () => facturarParte(c, o), lote);
    const tras = await foto(c); const x = await marcas(otro);
    comprobar(nombre, enCola && rp.status === 201 && rl.status === 409 && rl.json.error === 'consolidacion_concurrente' && tras.n === 1 && !x.albaran && serieEntera(tras), [enCola, rp.status, rl.status, rl.json, tras, x]);
    const solo = await post(c, '/admin/albaranes/consolidar', { customerId: c.cliente.id, albaranIds: [otro.albaran.id] });
    comprobar(`${nombre} · y el que no tenía problema se factura después`, solo.status === 201 && serieEntera(await foto(c)), solo.texto.slice(0, 200));
  }

  console.log('\n── Lo legítimo');
  {
    const c = await comercio(); const o = await obra(c, { valorado: true });
    const parcial = (cantidad) => post(c, `/admin/albaranes/${o.albaran.id}/facturar-parcial`, { lineas: [{ index: 0, cantidad }] });
    const r = [await parcial(0.5), await parcial(0.5), await parcial(1), await parcial(1)];
    const f = await foto(c);
    comprobar('la parcial, tres veces hasta agotar; la cuarta no cabe', r.slice(0, 3).every((x) => x.status === 201) && r[3].status === 409 && f.n === 3 && serieEntera(f), r.map((x) => [x.status, x.json?.error]));
  }
  for (const [nombre, ruta] of Object.entries(RUTAS)) {
    const c = await comercio();
    const sin = await ruta.ir(c, await obra(c, { valorado: ruta.valorado, conParte: false }));
    const con = await ruta.ir(c, await obra(c, { valorado: ruta.valorado }));
    const f = await foto(c);
    comprobar(`${nombre}: albarán sin parte, y albarán con su parte sin facturar`, sin.status === 201 && con.status === 201 && f.n === 2 && serieEntera(f), [sin.texto.slice(0, 200), con.texto.slice(0, 200)]);
  }
  {
    const c = await comercio(); const r = await facturarParte(c, await obra(c, { valorado: false, conAlbaran: false }));
    comprobar('un parte sin albarán', r.status === 201 && (await foto(c)).n === 1, r.texto.slice(0, 200));
  }
  for (const nombre of ['consolidar', 'consolidar-albaranes']) {
    const c = await comercio(); const antes = await foto(c);
    const r = await RUTAS[nombre].ir(c, await obra(c, { valorado: true, tipoOperacion: 'TRABAJO_UNICO' }));
    comprobar(`${nombre}: la obra única sigue sin agruparse`, r.status === 409 && ['obra_unica', 'consolidacion_no_aplica'].includes(r.json?.error) && JSON.stringify(antes) === JSON.stringify(await foto(c)), r.json);
  }
  for (const nombre of ['convertir-en-factura', 'facturar-parcial']) {
    const c = await comercio(); const r = await RUTAS[nombre].ir(c, await obra(c, { valorado: RUTAS[nombre].valorado, tipoOperacion: 'TRABAJO_UNICO' }));
    comprobar(`${nombre}: la obra única se factura como siempre`, r.status === 201, r.json);
  }
  for (const [nombre, ruta] of Object.entries(RUTAS)) {
    const c = await comercio(); let bien = 0;
    for (let i = 0; i < N; i++) {
      const o1 = await obra(c, { valorado: false, conAlbaran: false }); const o2 = await obra(c, { valorado: ruta.valorado });
      const rs = await Promise.all([facturarParte(c, o1), ruta.ir(c, o2)]);
      if (rs.every((r) => r.status === 201)) bien++;
    }
    const f = await foto(c);
    comprobar(`${nombre} a la vez que el parte de OTRA obra: salen las dos (${bien} de ${N})`, bien === N && f.n === 2 * N && serieEntera(f), f);
  }
}

if (SIN && apagadas === 0) { fallos++; console.log('🔴 CONTROL CIEGO: la comprobación apagada no se llegó a llamar'); }
console.log(`\nfallos: ${fallos}${SIN ? ` · llamadas apagadas: ${apagadas} (con el control se ESPERAN fallos)` : ''}`);
await cerrar();

async function cerrar() {
  await new Promise((r) => server.close(r));
  await prisma.$disconnect();
  process.exit(fallos ? 1 : 0);
}

/** SCRUM-1986f · un mismo albarán y dos que lo facturan a la vez: una factura, y nunca más de lo servido. */
async function mismoAlbaran() {
  const rechazos = ['albaran_ya_facturado', 'cantidad_excede_pendiente', 'consolidacion_concurrente', 'albaran_no_convertible', 'ya_facturado', 'facturado_parcial', 'albaran_facturado_parcial'];
  const facturado = async (id) => {
    const libro = await prisma.albaranLineaFacturada.findMany({ where: { albaranId: id }, select: { cantidad: true } });
    const entero = (await prisma.albaran.findUnique({ where: { id } })).invoiceId != null;
    return libro.reduce((t, l) => t + Number(l.cantidad), 0) + (entero ? 2 : 0);
  };
  console.log(`base ${baseReal} · compilación ${DIST} · ${N} por casilla\n\n── Un mismo albarán, dos a la vez`);
  const nombres = Object.keys(RUTAS);
  for (const a of nombres) for (const b of nombres) for (const modo of ['en orden', 'sueltas']) {
    if (modo === 'sueltas' && nombres.indexOf(b) < nombres.indexOf(a)) continue; // sin orden, el par es el mismo
    const c = await comercio(); const errores = {}; let una = 0; let dobles = 0; let cola = 0; let sucios = 0;
    for (let i = 0; i < N; i++) {
      const o = await obra(c, { valorado: RUTAS[a].valorado || RUTAS[b].valorado, conParte: false });
      const antes = await foto(c); const A = () => RUTAS[a].ir(c, o); const B = () => RUTAS[b].ir(c, o);
      let rs;
      if (modo === 'en orden') { const x = await enOrden(c, A, B); rs = x.rs; if (x.enCola) cola++; } else rs = await Promise.all([A(), B()]);
      const tras = await foto(c); const nuevas = tras.n - antes.n;
      if (nuevas === 1) una++; if (nuevas === 2) dobles++;
      const pierde = rs.find((r) => r.status !== 201);
      if (pierde) { const k = `${pierde.status} ${pierde.json?.error}`; errores[k] = (errores[k] || 0) + 1; }
      if (nuevas !== 1 || pierde?.status !== 409 || !rechazos.includes(pierde.json?.error) || !serieEntera(tras) || await facturado(o.albaran.id) !== 2) sucios++;
    }
    const bien = una === N && !sucios && (modo === 'sueltas' || cola === N);
    if (!bien) fallos++;
    console.log(`${bien ? 'ok ' : 'MAL'} · ${a} y ${b} · ${modo}: ${N} cruces, ${modo === 'sueltas' ? '' : `${cola} con las dos en cola, `}${una} con una factura, ${dobles} con dos · ${JSON.stringify(errores)}`);
  }

  console.log('\n── Lo legítimo, a la vez');
  {
    const c = await comercio(); let bien = 0;
    for (let i = 0; i < N; i++) {
      const o = await obra(c, { valorado: true, conParte: false });
      const mitad = () => post(c, `/admin/albaranes/${o.albaran.id}/facturar-parcial`, { lineas: [{ index: 0, cantidad: 1 }] });
      const { rs } = await enOrden(c, mitad, mitad);
      if (rs.every((r) => r.status === 201) && await facturado(o.albaran.id) === 2) bien++;
    }
    comprobar(`dos parciales de la mitad: salen las dos (${bien} de ${N})`, bien === N && serieEntera(await foto(c)));
  }
  for (const [nombre, ruta] of Object.entries(RUTAS)) {
    const c = await comercio(); let bien = 0;
    for (let i = 0; i < N; i++) {
      const o1 = await obra(c, { valorado: ruta.valorado, conParte: false }); const o2 = await obra(c, { valorado: ruta.valorado, conParte: false });
      const { rs } = await enOrden(c, () => ruta.ir(c, o1), () => ruta.ir(c, o2));
      if (rs.every((r) => r.status === 201)) bien++;
    }
    comprobar(`${nombre}, dos albaranes de obras distintas: salen las dos (${bien} de ${N})`, bien === N && serieEntera(await foto(c)));
  }
  console.log(`\nfallos: ${fallos}`);
}
