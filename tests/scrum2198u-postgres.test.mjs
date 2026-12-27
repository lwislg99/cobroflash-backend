// tests/scrum2198u-postgres.test.mjs — SCRUM-2198u
//
// Los cuatro huecos contra un Postgres DESECHABLE (`LIBRO_PG_URL`), por la aplicación REAL y con sesiones de verdad: el
// tiempo a mano que sube tarde, los sitios que crea una importación, y los DNI del dueño y de quien firma, que no salen
// por ninguna lectura. Todos los datos son inventados; los DNI son relleno con su letra.
//
// ⚠️ Mira texto y JSON. Lo comprimido (PDF, ZIP) no se lee: la descarga completa de la empresa SÍ lleva el del parte.
import './_staging-db.mjs';
import { URL_BANCO } from './_banco-libro.mjs';
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import http from 'node:http';
import util from 'node:util';
import { withMerchant } from './_merchant-fixture.mjs'; // SCRUM-113
import { firmaDePrueba } from './_imagenes-de-prueba.mjs';

/** Piden el banco: no las ve el meta-guard. Se corren a mano con `LIBRO_PG_URL`. */
export const MUTACIONES_CON_BASE = [
  { fichero: 'src/core/db/prisma.ts', de: '  merchant: { ownerIdentityDoc: true },\n', a: '', cae: 'los DNI' },
  { fichero: 'src/core/db/prisma.ts', de: '  parteTrabajo: { firmadoTecnicoDni: true },\n', a: '', cae: 'los DNI' },
  { fichero: 'src/modules/jobs/app/routes/partes.routes.ts', de: 'if (lista && await mantenimientosEncendidos(req.merchantId)) {', a: 'if (await mantenimientosEncendidos(req.merchantId)) {', cae: 'al firmar' },
  { fichero: 'src/modules/jobs/app/routes/partes.routes.ts', de: 'if (lista && await mantenimientosEncendidos(req.merchantId)) {', a: 'if (lista) {', cae: 'al firmar' },
  { fichero: 'src/modules/jobs/app/routes/partes.routes.ts', de: '        firmadoTecnicoDni: dni ?? undefined, // sin DNI, la columna no se escribe\n', a: '', cae: 'al firmar' },
  { fichero: 'src/modules/jobs/app/routes/partes.routes.ts', de: "dni ? queFallo.replaceAll(dni, '[dni]') : queFallo", a: 'queFallo', cae: 'al firmar' },
  { fichero: 'src/modules/jobs/app/routes/partes.routes.ts', de: 'const sigue = await tx.parteTrabajo.updateMany({ where: { id: parte.id, merchantId: req.merchantId, estado: parte.estado }, data: { updatedAt: parte.updatedAt } });', a: 'const sigue = { count: await tx.parteTrabajo.count({ where: { id: parte.id, merchantId: req.merchantId, estado: parte.estado } }) };', cae: 'el tiempo a mano' },
  { fichero: 'src/modules/jobs/app/routes/partes.routes.ts', de: "const ya = e?.code === 'P2002' && await", a: "const ya = e?.code === 'NUNCA' && await", cae: 'el tiempo a mano' },
  { fichero: 'src/modules/jobs/app/routes/partes.routes.ts', de: "    if (esCerrojoSaturado(err)) return res.status(ESTADO_CERROJO_SATURADO).json({ error: 'tiempo_agotado' });\n", a: '', cae: 'el tiempo a mano' },
  { fichero: 'src/modules/maintenance/app/routes/maintenance.routes.ts', de: "    const { id } = await conCerrojo(req.merchantId, async (tx: Prisma.TransactionClient) => {\n      const cliente =", a: "    const { id } = await prisma.$transaction(async (tx: Prisma.TransactionClient) => {\n      const cliente =", cae: 'los sitios' },
  { fichero: 'src/modules/maintenance/domain/importarInstalaciones.ts', de: 'deEseNombre.length === 0 || deEseNombre.length > 1 && enEsaDireccion.length === 1 ?', a: 'deEseNombre.length === 0 ?', cae: 'los sitios' },
  { fichero: 'src/modules/maintenance/domain/importarInstalaciones.ts', de: '(deEseNombre.length > 1 ? deEseNombre : suyos)', a: 'suyos', cae: 'los sitios' },
  { fichero: 'src/modules/maintenance/domain/importarInstalaciones.ts', de: 'data: sitios.map((s) => ({ ...deAqui, ...s }))', a: 'data: sitios.map((s) => ({ merchantId, ...s }))', cae: 'los sitios' },
  { fichero: 'src/modules/maintenance/domain/importarInstalaciones.ts', de: '.filter((s) => s.updatedAt.getTime() === s.createdAt.getTime());', a: ';', cae: 'los sitios' },
  { fichero: 'src/modules/maintenance/domain/importarInstalaciones.ts', de: 'suyos.filter((s) => !ocupados.has(s.id))', a: 'suyos', cae: 'los sitios' },
  { fichero: 'src/modules/maintenance/domain/importarInstalaciones.ts', de: '.filter((e) => !van.has(e.id))', a: '', cae: 'los sitios' },
  { fichero: 'src/modules/maintenance/domain/importarInstalaciones.ts', de: '    if (suya.sitioNuevo) suya.location = null;', a: '', cae: 'los sitios' },
];

const cargar = async () => ({ ...(await import('../dist/core/db/prisma.js')), ...(await import('../dist/app.js')), ...(await import('../dist/core/http/adminMounts.js')) });
after(async () => { if (URL_BANCO) await (await cargar()).prisma.$disconnect(); });
const DEL_DUENO = '12345678Z', DE_ANA = '87654321X', DE_LUIS = 'X1234567L';

/** Una empresa, y la aplicación servida. `pedir(sesion, metodo, ruta, cuerpo)`. */
async function conEmpresa(fn) {
  const { prisma, app, getAdminMounts } = await cargar();
  const srv = await new Promise((ok) => { const s = app.listen(0, '127.0.0.1', () => ok(s)); });
  const pedir = (cookie, metodo, ruta, cuerpo) => new Promise((ok, ko) => {
    const pet = http.request({ host: '127.0.0.1', port: srv.address().port, path: ruta, method: metodo, agent: false,
      headers: { 'content-type': 'application/json', accept: 'application/json', cookie } }, (res) => {
      const trozos = [];
      res.on('data', (c) => trozos.push(c));
      res.on('end', () => {
        const texto = Buffer.concat(trozos).toString('utf8');
        let json; try { json = JSON.parse(texto); } catch { /* un PDF o una página */ }
        ok({ status: res.statusCode, texto, json, cookie: String(res.headers['set-cookie'] ?? '').split(';')[0] });
      });
    });
    pet.on('error', ko);
    pet.end(cuerpo && JSON.stringify(cuerpo));
  });
  const sello = `${process.pid}-${Date.now()}`;
  try {
    await withMerchant(prisma, { name: 'QA 2198u', email: `qa-2198u-${sello}@test.local`, country: 'ES', timezone: 'Europe/Madrid', flags: { MAINTENANCE_ENABLED: true } }, async (m) => {
      const entrar = async (teamMemberId = null) => {
        const token = `qa2198u-${crypto.randomBytes(12).toString('hex')}`;
        await prisma.authSession.create({ data: { merchantId: m.id, teamMemberId, token, type: 'magic_link', expiresAt: new Date(Date.now() + 600000) } });
        const { cookie } = await pedir('', 'GET', `/auth/verify?token=${token}`);
        assert.match(cookie, /^pf_session=/, 'CIEGO: no hay sesión');
        return cookie;
      };
      const miembro = (name, identityDoc, role = 'tecnico') => prisma.teamMember.create({ data: { merchantId: m.id, name, identityDoc, email: `qa-2198u-${name}-${sello}@test.local`, role, status: 'active' } });
      const parteNuevo = (mas = {}) => prisma.parteTrabajo.create({ data: { merchantId: m.id, numero: `P-${crypto.randomUUID().slice(0, 8)}`, fecha: new Date(), lineas: [{ bloque: 'mano_obra', unds: 1, descripcion: 'Revisión' }], ...mas } });
      await fn({ prisma, app, getAdminMounts, m, pedir, entrar, miembro, parteNuevo });
    });
  } finally { await new Promise((ok) => srv.close(ok)); }
}
const diaEnMadrid = (hace) => new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Madrid' }).format(new Date(Date.now() - hace * 86_400_000));

test('CONTRA POSTGRES: el tiempo a mano que sube tarde: una sola vez, en su día, y nunca en un parte recién firmado', { skip: !URL_BANCO && 'sin LIBRO_PG_URL (banco desechable)' },
  () => conEmpresa(async ({ prisma, m, pedir, entrar, parteNuevo }) => {
    const jefe = await entrar(), parte = await parteNuevo(), otro = await parteNuevo();
    const apuntar = (cuerpo, p = parte) => pedir(jefe, 'POST', `/admin/partes/${p.id}/tramos`, cuerpo);
    const cuantos = () => prisma.parteTramo.count({ where: { merchantId: m.id } });
    const anteayer = diaEnMadrid(2), rato = { minutos: 45, dia: anteayer, claveEnvio: 'clave-de-rato-1' };
    const comoEsta = () => prisma.parteTrabajo.findUniqueOrThrow({ where: { id: parte.id } }), antes = await comoEsta();
    // Cinco a la vez: uno lo apunta y los demás lo encuentran.
    const cinco = await Promise.all(Array.from({ length: 5 }, () => apuntar(rato)));
    assert.deepEqual([cinco.map((r) => r.status), await cuantos()], [Array(5).fill(201), 1]);
    assert.deepEqual(await comoEsta(), antes, '🔴 apuntar tiempo ha cambiado el parte');
    const fila = await prisma.parteTramo.findFirstOrThrow({ where: { merchantId: m.id } });
    assert.equal(fila.dia.toISOString(), `${anteayer}T00:00:00.000Z`);
    assert.ok(Date.now() - fila.createdAt.getTime() < 60_000, '🔴 `createdAt` no es cuándo se apuntó');
    assert.deepEqual(cinco[4].json.tiempo.tramos.map((t) => [t.dia, t.minutos]), [[anteayer, 45]]);
    // Con horas, en su día y en la hora de Madrid.
    const horas = { de: '09:00', a: '10:30', dia: anteayer, claveEnvio: 'clave-de-horas-1' };
    assert.deepEqual((await apuntar(horas)).json.tiempo.tramos.map((t) => [t.dia, t.inicioHora, t.finHora]), [[anteayer, '09:00', '10:30'], [anteayer, null, null]]);

    for (const mal of [{ ...rato, minutos: 46 }, { ...rato, dia: diaEnMadrid(1) }, { de: '09:00', a: '10:00', claveEnvio: rato.claveEnvio }, { ...horas, a: '10:31' }]) {
      const r = await apuntar(mal);
      assert.deepEqual([r.status, r.json.error], [409, 'tramo_clave_repetida'], JSON.stringify(mal));
    }
    assert.equal((await apuntar(rato, otro)).json.error, 'tramo_clave_repetida', 'la misma clave en otro parte');

    // Corregido, y luego llega otra vez el envío: manda lo corregido.
    const deRato = (await apuntar(rato)).json.tiempo.tramos.find((t) => t.minutos === 45);
    assert.equal((await pedir(jefe, 'PATCH', `/admin/partes/${parte.id}/tramos/${deRato.id}`, { minutos: 50 })).status, 200);
    const corregido = await apuntar(rato);
    assert.deepEqual([corregido.status, corregido.json.tiempo.tramos.find((t) => t.id === deRato.id).minutos, await cuantos()], [201, 50, 2]);

    // El parte, bloqueado más de lo que se espera: 503, sin escribir, y repetido entra.
    let atascado;
    const tarde = { minutos: 20, claveEnvio: 'clave-atascada-1' };
    await prisma.$transaction(async (tx) => {
      await tx.parteTrabajo.update({ where: { id: otro.id }, data: { obra: 'Obra' } });
      atascado = apuntar(tarde, otro);
      await new Promise((ok) => setTimeout(ok, 6000));
    }, { timeout: 15_000 });
    assert.deepEqual([(await atascado).status, (await atascado).json, await cuantos()], [503, { error: 'tiempo_agotado' }, 2]);
    assert.deepEqual([(await apuntar(tarde, otro)).status, await cuantos()], [201, 3]);
    await prisma.parteTramo.deleteMany({ where: { merchantId: m.id, parteId: otro.id } });

    // Se firma justo mientras sube uno nuevo: el envío espera a la firma y se niega.
    let nuevo;
    await prisma.$transaction(async (tx) => {
      await tx.parteTrabajo.update({ where: { id: parte.id }, data: { estado: 'firmado' } });
      nuevo = apuntar({ ...rato, claveEnvio: 'clave-de-rato-2' });
      await Promise.race([nuevo, new Promise((ok) => setTimeout(ok, 1500))]);
    }, { timeout: 10_000 });
    assert.deepEqual([(await nuevo).status, (await nuevo).json.error, await cuantos()], [409, 'parte_locked', 2], '🔴 se ha colado tiempo en un parte firmado');
    // Lo que ya estaba apuntado se contesta igual, y no se escribe nada.
    assert.deepEqual([(await apuntar(rato)).status, (await apuntar(horas)).status, await cuantos()], [201, 201, 2]);
    assert.equal((await apuntar({ minutos: 5 })).json.error, 'parte_locked');
  }));

test('CONTRA POSTGRES: los sitios que crea una importación: solo si se piden, uno por sitio, y deshacer quita los que nadie usa', { skip: !URL_BANCO && 'sin LIBRO_PG_URL (banco desechable)' },
  () => conEmpresa(async ({ prisma, m, pedir, entrar }) => {
    const jefe = await entrar();
    const cliente = await prisma.customer.create({ data: { merchantId: m.id, name: 'Cliente Inventado' } });
    const deAntes = await prisma.customerSite.create({ data: { merchantId: m.id, customerId: cliente.id, name: 'Local', address: 'Calle Falsa 1' } });
    const maint = (metodo, ruta, cuerpo) => pedir(jefe, metodo, `/admin/maintenance${ruta}`, cuerpo);
    const fichero = Buffer.from(['Cliente;Sitio;Dirección;CP;Ciudad;Alarma',
      'Cliente Inventado;Nave;Calle Falsa 2;28001;Madrid;Uno', 'Cliente Inventado;NAVE;Calle Falsa 2;;;Dos', 'Cliente Inventado;Nave;Calle Falsa 9;;;Tres',
      'Cliente Inventado;;Calle Falsa 3;;;Cuatro', 'Cliente Inventado;;Calle Falsa 1;;;Cinco', 'Cliente Inventado;Taller;Calle Falsa 5;;;Seis'].join('\n')).toString('base64');
    const traer = async (mas) => {
      const v = (await maint('POST', '/import/analizar', { fichero, ...mas })).json;
      return { v, r: (await maint('POST', '/import/ejecutar', { fichero, huella: v.huella, mapeo: v.mapeo, ...mas })).json };
    };
    const sitios = async () => (await prisma.customerSite.findMany({ where: { merchantId: m.id }, orderBy: { id: 'asc' } }));
    const deshacer = (lote) => maint('POST', `/import/lote/${lote}/deshacer`).then((x) => x.json);

    // Sin pedirlo, como hasta ahora: la dirección, en la instalación.
    const sin = await traer({});
    assert.deepEqual([sin.v.crear, 'newSite' in sin.v.filas[1].crea, (await sitios()).length], [{ instalaciones: 6, detectores: 0, planes: 0 }, false, 1]);
    assert.equal((await prisma.equipment.findFirst({ where: { merchantId: m.id, name: 'Cuatro' } })).location, 'Calle Falsa 3');
    assert.deepEqual((await deshacer(sin.r.lote)).sitios, []);

    const { v, r } = await traer({ crearSitios: true });
    assert.deepEqual([v.crear.sitios, r.creado.sitios], [4, 4]);
    const creado = await sitios();
    assert.deepEqual(creado.slice(1).map((s) => [s.name, s.address, s.postalCode, s.city, s.customerId, s.importLote]).sort(), [
      ['Calle Falsa 3', 'Calle Falsa 3', null, null], ['Nave', 'Calle Falsa 2', '28001', 'Madrid'], ['Nave', 'Calle Falsa 9', null, null], ['Taller', 'Calle Falsa 5', null, null],
    ].map((s) => [...s, cliente.id, r.lote]));
    const donde = async (name) => { const e = await prisma.equipment.findFirstOrThrow({ where: { merchantId: m.id, name } }); return [creado.find((s) => s.id === e.customerSiteId)?.address, e.location]; };
    assert.deepEqual(await Promise.all(['Uno', 'Dos', 'Tres', 'Cuatro', 'Cinco'].map(donde)), ['2', '2', '9', '3', '1'].map((n) => [`Calle Falsa ${n}`, null]));
    assert.equal((await traer({ crearSitios: true })).r.lote, null, 'el mismo fichero otra vez no crea nada');
    assert.equal((await sitios()).length, 5);

    // Otro Excel de las dos «Nave»: con su calle se sabe cuál es; sin ella o con otra, no. Y la calle de otro sitio no engaña.
    await prisma.customerSite.create({ data: { merchantId: m.id, customerId: cliente.id, name: 'Portería', address: 'Calle Falsa 2' } });
    const segundo = Buffer.from(['Cliente;Sitio;Dirección;Alarma', ...['Calle Falsa 2', 'calle falsa 9', '', 'Calle Falsa 7'].map((c, i) => `Cliente Inventado;Nave;${c};Nueva ${i}`)].join('\n')).toString('base64');
    for (const mas of [{}, { crearSitios: true }]) {
      const { filas } = (await maint('POST', '/import/analizar', { fichero: segundo, ...mas })).json;
      const cual = (calle) => creado.find((s) => s.name === 'Nave' && s.address === calle).id;
      assert.deepEqual(filas.slice(1).map((f) => [f.crea.site?.id ?? null, f.dudas.some((d) => d.motivo === 'sitio_dudoso')]), [[cual('Calle Falsa 2'), false], [cual('Calle Falsa 9'), false], [null, true], [null, true]]);
    }
    await prisma.customerSite.deleteMany({ where: { merchantId: m.id, name: 'Portería' } });

    // Se da de alta una instalación en un sitio mientras «Deshacer» lo borra: espera, y se dice que ya no está.
    const fugaz = await prisma.customerSite.create({ data: { merchantId: m.id, customerId: cliente.id, name: 'Fugaz' } });
    let alta;
    await prisma.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(1759::int, ${m.id}::int)`; // el cerrojo que coge «Deshacer»
      await tx.customerSite.deleteMany({ where: { merchantId: m.id, id: fugaz.id } });
      alta = maint('POST', '/instalaciones', { type: 'Alarma', name: 'A la vez', customerId: cliente.id, customerSiteId: fugaz.id });
      await Promise.race([alta, new Promise((ok) => setTimeout(ok, 1500))]);
    }, { timeout: 10_000 });
    assert.deepEqual([(await alta).status, (await alta).json.error, await prisma.equipment.count({ where: { merchantId: m.id, name: 'A la vez' } })], [404, 'site_not_found', 0]);

    // Uno lo usa ya otra instalación, y a otro le han puesto un contacto: se quedan. El de antes no se toca nunca.
    const [nueve, tres] = ['Calle Falsa 9', 'Calle Falsa 3'].map((a) => creado.find((s) => s.address === a));
    await prisma.equipment.create({ data: { merchantId: m.id, customerId: cliente.id, customerSiteId: nueve.id, type: 'Alarma', name: 'A mano' } });
    assert.equal((await pedir(jefe, 'PUT', `/admin/customers/${cliente.id}/sites/${tres.id}`, { contactName: 'Contacto' })).status, 200);
    const previa = (await maint('GET', `/import/lote/${r.lote}/previa`)).json;
    assert.deepEqual(previa.sitios.map((s) => s.name).sort(), ['Nave', 'Taller']);
    assert.equal((await sitios()).length, 5, '🔴 la previa ha borrado');
    assert.deepEqual(await deshacer(r.lote), previa);
    assert.deepEqual((await sitios()).map((s) => s.id).sort(), [deAntes.id, nueve.id, tres.id].sort());
  }));

test('CONTRA POSTGRES: 2.499 sitios nuevos de UN cliente, todos con el mismo nombre, caben en los 5 s, y deshacer los quita',
  { skip: !URL_BANCO && 'sin LIBRO_PG_URL (banco desechable)' }, async (t) => conEmpresa(async ({ prisma, m, pedir, entrar }) => {
    const jefe = await entrar();
    await prisma.customer.create({ data: { merchantId: m.id, name: 'Cliente Inventado' } });
    const maint = (ruta, cuerpo) => pedir(jefe, 'POST', `/admin/maintenance${ruta}`, cuerpo).then((x) => x.json);
    // El mismo nombre en todos: lo que los distingue es la dirección. Es lo que más obliga a comparar.
    const fichero = Buffer.from(['Cliente;Sitio;Dirección;CP;Ciudad;Alarma', ...Array.from({ length: 2499 }, (_, i) => `Cliente Inventado;Local;Calle Falsa ${i};28001;Madrid;Central ${i}`)].join('\n')).toString('base64');
    const v = await maint('/import/analizar', { fichero, crearSitios: true }), t0 = performance.now();
    const r = await maint('/import/ejecutar', { fichero, huella: v.huella, mapeo: v.mapeo, crearSitios: true });
    t.diagnostic(`ejecutar: ${Math.round(performance.now() - t0)} ms`);
    assert.equal(r.creado?.sitios, 2499, JSON.stringify(r).slice(0, 200));
    // Otro Excel de esos mismos sitios: cada fila encuentra el suyo entre los 2.499 que se llaman igual, y también cabe.
    const otroFichero = Buffer.from(['Cliente;Sitio;Dirección;Alarma', ...Array.from({ length: 2499 }, (_, i) => `Cliente Inventado;Local;Calle Falsa ${i};Otra ${i}`)].join('\n')).toString('base64');
    const v2 = await maint('/import/analizar', { fichero: otroFichero, crearSitios: true }), t1 = performance.now();
    const r2 = await maint('/import/ejecutar', { fichero: otroFichero, huella: v2.huella, mapeo: v2.mapeo, crearSitios: true });
    t.diagnostic(`ejecutar sobre los que ya están: ${Math.round(performance.now() - t1)} ms`);
    assert.deepEqual([r2.creado?.instalaciones, r2.creado?.sitios], [2499, 0], JSON.stringify(r2).slice(0, 200));
    assert.equal((await maint(`/import/lote/${r2.lote}/deshacer`)).seQuitan.length, 2499);
    assert.equal((await maint(`/import/lote/${r.lote}/deshacer`)).sitios.length, 2499);
    assert.equal(await prisma.customerSite.count({ where: { merchantId: m.id } }), 0);
  }));

test('CONTRA POSTGRES: al firmar una revisión se copia el DNI de quien firma; en un parte normal o apagado, no', { skip: !URL_BANCO && 'sin LIBRO_PG_URL (banco desechable)' }, async () => {
  for (const encendido of [true, false]) {
    await conEmpresa(async ({ prisma, m, pedir, entrar, miembro, parteNuevo }) => {
      const ana = await miembro('Ana', DE_ANA);
      await prisma.merchant.update({ where: { id: m.id }, data: { ownerIdentityDoc: DEL_DUENO } });
      const cliente = await prisma.customer.create({ data: { merchantId: m.id, name: 'Cliente' } });
      const alarma = await prisma.equipment.create({ data: { merchantId: m.id, customerId: cliente.id, type: 'alarma', name: 'Alarma' } });
      const lista = await prisma.maintenanceChecklist.create({ data: { merchantId: m.id, name: 'Trimestral', intervalMonths: 3, items: [{ id: 'red', seccion: 'Uso', texto: 'Llega corriente', ambito: 'instalacion' }] } });
      const plan = await prisma.maintenancePlan.create({ data: { merchantId: m.id, customerId: cliente.id, title: 'Alarma', intervalMonths: 3, nextDueAt: new Date('2026-01-15T12:00:00Z'), equipmentId: alarma.id, checklistId: lista.id, proposeQuote: false } });
      const job = await prisma.job.create({ data: { merchantId: m.id, customerId: cliente.id, maintenancePlanId: plan.id, maintenanceDueOn: new Date('2026-01-15'), assignedUserId: ana.id } });
      const jefe = await entrar(), deAna = await entrar(ana.id);
      const copia = (await import('../dist/modules/jobs/domain/listaComprobacion.js')).listaParaLaVisita;
      // La visita se abrió con los mantenimientos encendidos; en la segunda vuelta se apagan antes de firmar.
      const poner = (si) => prisma.merchant.update({ where: { id: m.id }, data: { flags: si ? { MAINTENANCE_ENABLED: true } : {} } });
      const conLista = async () => {
        await poner(true);
        const checklist = await prisma.$transaction((tx) => copia(tx, m.id, job));
        assert.ok(checklist, 'CIEGO: la visita no lleva lista');
        await poner(encendido);
        return parteNuevo({ jobId: job.id, checklist });
      };
      const firmar = async (p, nombre, sesion, mas = {}) => {
        const r = await pedir(sesion, 'POST', `/admin/partes/${p.id}/firmar-tecnico`, { signatureData: firmaDePrueba('Ana'), firmadoTecnicoNombre: nombre, ...mas });
        assert.equal(r.status, 200, r.texto);
        assert.ok(!r.texto.includes('Dni') && !r.texto.includes(DE_ANA), '🔴 la respuesta de la firma lleva el DNI');
        return (await prisma.parteTrabajo.findUnique({ where: { id: p.id }, select: { firmadoTecnicoDni: true } })).firmadoTecnicoDni;
      };
      const vale = (dni) => (encendido ? dni : null);
      assert.equal(await firmar(await conLista(), ' ANA ', deAna), vale(DE_ANA));
      assert.equal(await firmar(await conLista(), 'Marta', jefe, { firmaElTitular: true }), vale(DEL_DUENO));
      assert.equal(await firmar(await conLista(), 'Marta', jefe), null, 'no se sabe quién es Marta');
      assert.equal(await firmar(await parteNuevo({ jobId: job.id }), 'Ana', deAna), null, 'un parte que no es de una revisión');

      // La base rechaza la firma y repite en el error lo que se iba a guardar: al registro no llega.
      const roto = await conLista(), salida = [], original = console.error;
      await prisma.$executeRawUnsafe(`CREATE FUNCTION qa_2198u() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN IF NEW.id = ${roto.id} THEN RAISE EXCEPTION 'no cabe: %', NEW.firmado_tecnico_dni; END IF; RETURN NEW; END $$`);
      try {
        await prisma.$executeRawUnsafe('CREATE TRIGGER qa_2198u BEFORE UPDATE ON partes_trabajo FOR EACH ROW EXECUTE FUNCTION qa_2198u()');
        console.error = (...a) => salida.push(util.format(...a));
        assert.equal((await pedir(deAna, 'POST', `/admin/partes/${roto.id}/firmar-tecnico`, { signatureData: firmaDePrueba('Ana'), firmadoTecnicoNombre: 'Ana' })).status, 500);
      } finally { console.error = original; await prisma.$executeRawUnsafe('DROP FUNCTION qa_2198u() CASCADE'); }
      assert.ok(salida.some((l) => l.includes(encendido ? 'no cabe: [dni]' : 'no cabe:')), `CIEGO: ${salida}`);
      assert.ok(!salida.some((l) => l.includes(DE_ANA)), '🔴 el DNI está en los registros');
    });
  }
});

test('CONTRA POSTGRES: los DNI del dueño y del parte no salen por ninguna lectura, y la supresión tapa el del dueño', { skip: !URL_BANCO && 'sin LIBRO_PG_URL (banco desechable)' },
  () => conEmpresa(async ({ prisma, app, getAdminMounts, m, pedir, entrar, miembro, parteNuevo }) => {
    const luis = await miembro('Luis', DE_LUIS), jefe = await entrar(), tecnico = await entrar(luis.id);
    const suya = '/admin/team/propietario/dni';
    assert.deepEqual([(await pedir(tecnico, 'GET', suya)).status, (await pedir(tecnico, 'PUT', suya, { ownerIdentityDoc: null })).status], [403, 403]);
    assert.deepEqual((await pedir(jefe, 'PUT', suya, { ownerIdentityDoc: ' 12345678-z ' })).json, { ownerIdentityDoc: DEL_DUENO });
    assert.deepEqual((await pedir(jefe, 'GET', suya)).json, { ownerIdentityDoc: DEL_DUENO }, 'CONTROL: el administrador sí');
    const cliente = await prisma.customer.create({ data: { merchantId: m.id, name: 'Cliente' } });
    const job = await prisma.job.create({ data: { merchantId: m.id, customerId: cliente.id, assignedUserId: luis.id, titulo: 'Trabajo', scheduledAt: new Date() } });
    const quote = await prisma.quote.create({ data: { merchantId: m.id, customerId: cliente.id, lines: [], currency: 'EUR', total: 10, status: 'sent' } });
    const parte = await parteNuevo({ jobId: job.id, customerId: cliente.id, estado: 'firmado', firmadoTecnicoAt: new Date(), firmadoTecnicoNombre: 'Ana', firmadoTecnicoDni: DE_ANA, signatureTecnicoUrl: firmaDePrueba('Ana') });
    const ids = { jobs: job.id, customers: cliente.id, quotes: quote.id, partes: parte.id, team: luis.id };

    const rutas = app.router.stack.filter((c) => c.route?.methods.get).flatMap((c) => [c.route.path].flat()).filter((p) => String(p).startsWith('/admin'));
    for (const { prefix, router } of getAdminMounts()) for (const c of router.stack) if (c.route?.methods.get) for (const p of [c.route.path].flat()) rutas.push(prefix + (p === '/' ? '' : p));
    const vistas = [], salida = [], mudos = ['log', 'info', 'warn', 'error'].map((k) => [k, console[k]]);
    for (const [k] of mudos) console[k] = (...a) => salida.push(util.format(...a));
    try {
      vistas.push(['PUT ficha', await pedir(jefe, 'PUT', '/admin/merchant', { name: 'QA', ownerIdentityDoc: DE_LUIS })]);
      vistas.push(['PATCH parte', await pedir(jefe, 'PATCH', `/admin/partes/${parte.id}`, { firmadoTecnicoDni: DE_LUIS, lineas: [{ bloque: 'mano_obra', unds: 1, descripcion: 'Revisión', precioUnitario: 5, tipoIva: 21 }] })]);
      for (const patron of new Set(rutas)) {
        if (patron === suya) continue;
        const ruta = patron.replace(/:[A-Za-z]+/g, String(ids[patron.split('/')[2]] ?? 999999));
        for (const quien of [jefe, tecnico]) vistas.push([`${quien === jefe ? 'jefe' : 'técnico'} ${ruta}`, await pedir(quien, 'GET', ruta)]);
      }
    } finally { for (const [k, f] of mudos) console[k] = f; }
    const buenas = vistas.filter(([, r]) => r.status === 200);
    assert.ok(buenas.length >= 60, `CIEGO: solo ${buenas.length} respuestas buenas`);
    assert.ok(buenas.some(([ruta, r]) => ruta === `técnico /admin/partes/${parte.id}` && r.json.firmadoTecnicoNombre === 'Ana'), 'CIEGO: no se ha visto el parte firmado');
    const sale = (t) => [DEL_DUENO, DE_ANA, 'ownerIdentityDoc', 'owner_identity_doc', 'firmadoTecnicoDni', 'firmado_tecnico_dni'].some((x) => t.includes(x));
    assert.deepEqual(vistas.filter(([, r]) => sale(r.texto)).map(([ruta]) => ruta), [], '🔴 sale el DNI');
    assert.deepEqual(salida.filter(sale), [], '🔴 el DNI está en los registros');
    const rastro = await prisma.auditLog.findMany({ where: { merchantId: m.id } });
    assert.deepEqual(rastro.filter((f) => f.action === 'dni_tecnico_cambiado').map((f) => [f.entityType, f.entityId, f.meta]), [['merchant', m.id, { habia: false, hay: true }]]);
    assert.ok(!sale(JSON.stringify(rastro)), '🔴 el DNI está en la auditoría');
    // Las rutas del parte escriben sus respuestas campo a campo; que una fila entera no lo traiga, se mira en el cliente.
    assert.ok(!('firmadoTecnicoDni' in await prisma.parteTrabajo.findFirstOrThrow({ where: { id: parte.id } })), '🔴 los DNI: una consulta del parte lo trae sin pedirlo');
    const guardados = async () => [(await prisma.merchant.findUnique({ where: { id: m.id }, select: { ownerIdentityDoc: true } })).ownerIdentityDoc, (await prisma.parteTrabajo.findUnique({ where: { id: parte.id }, select: { firmadoTecnicoDni: true } })).firmadoTecnicoDni];
    assert.deepEqual(await guardados(), [DEL_DUENO, DE_ANA], '🔴 la ficha o la edición del parte los han tocado');

    // La supresión tapa el del dueño. El del parte firmado se queda: SIN DECIDIR (tests/scrum497, SIN_DECIDIR).
    const { redaccionesPara, REDACTADO } = await import('../dist/modules/system/domain/anonimizarMerchant.js');
    await prisma.merchant.update({ where: { id: m.id }, data: redaccionesPara('merchant') });
    assert.deepEqual(await guardados(), [REDACTADO, DE_ANA]);
  }));
