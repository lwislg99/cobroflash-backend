// SCRUM-2041b · borrar un cliente se lleva también su entrada en la lista de silenciados del comercio
// (`merchants.flags`, clave `CLAVE_DE_SILENCIADOS`, SCRUM-1915), EN LA MISMA transacción.
//
// Medido en staging el 11-dic: el cliente 3967 se silenció, se borró por la pantalla, y su `{id, desde}`
// se quedó. La recogida usa la puerta de la casa (`quitarSilencio`), que comprueba que el cliente es del
// comercio: por eso va ANTES de borrar su fila. Después ya no existe, contesta `not_found` y no toca nada.
// El ORDEN es parte de lo que se afirma aquí.
//
// Dos caminos: ① sin Postgres, `borrarClienteYSusDocumentos` sobre una transacción falsa que apunta cada
// llamada en orden; corre siempre. ② con Postgres desechable (`LIBRO_PG_URL`), `deleteCustomer` de verdad:
// que la lista quede bien lo dice el motor, no un doble.
import './_staging-db.mjs'; // SCRUM-60: con un gate de staging puesto, manda esa base (fail-closed anti-prod)
import { URL_BANCO } from './_banco-libro.mjs'; // el banco desechable: loopback y base «*_test», o no carga
import test from 'node:test';
import assert from 'node:assert/strict';
import { withMerchant } from './_merchant-fixture.mjs'; // SCRUM-113
import { dobleDeLaBase } from './_envio-doblado.mjs';

export const MUTACIONES_QUE_ME_TUMBAN = [
  {
    // Sin la llamada: es el código de antes de este ticket. La entrada se queda para siempre.
    fichero: 'src/modules/system/customerAdmin.ts',
    de: '  const silencio = await quitarSilencio(tx, merchantId, id);\n',
    a: "  const silencio = { ok: true } as Awaited<ReturnType<typeof quitarSilencio>>;\n",
    cae: 'SCRUM-2041b · 🔴 el borrado recoge la entrada de silenciados ANTES de borrar la fila del cliente',
  },
  {
    // Después de la fila: la puerta ya no encuentra al cliente y no escribe nada.
    fichero: 'src/modules/system/customerAdmin.ts',
    de: '  const silencio = await quitarSilencio(tx, merchantId, id);\n',
    a: '  await tx.customer.deleteMany({ where: { id, merchantId } });\n  const silencio = await quitarSilencio(tx, merchantId, id);\n',
    cae: 'SCRUM-2041b · 🔴 el borrado recoge la entrada de silenciados ANTES de borrar la fila del cliente',
  },
  {
    // Sin mirar lo que contesta la puerta: un cliente que se esfuma a mitad se sigue borrando en silencio.
    fichero: 'src/modules/system/customerAdmin.ts',
    de: "  if (!silencio.ok && silencio.motivo === 'not_found') ",
    a: '  if (false) ',
    cae: 'SCRUM-2041b · si el cliente desaparece entre la comprobación y la recogida, se lanza y no se borra nada',
  },
  {
    // Bloquear con la lista ilegible: el cliente no se podría borrar por un dato que no es suyo.
    fichero: 'src/modules/system/customerAdmin.ts',
    de: "  if (!silencio.ok && silencio.motivo === 'not_found') ",
    a: '  if (!silencio.ok) ',
    cae: 'SCRUM-2041b · con la lista de silenciados ilegible, el cliente se borra igual',
  },
  {
    // El doble deja de contestar: todo test que borre un cliente por la ruta real recibe un 500 (scrum1571).
    fichero: 'tests/_envio-doblado.mjs',
    de: '          if (escribeLaListaDeSilenciados(sentencia, valores)) return 1;\n',
    a: '',
    cae: 'SCRUM-2041b · 🔴 el doble de la casa deja borrar un cliente sin que el test declare nada del silencio',
  },
  {
    // El doble contesta a cualquier escritura de flags: un verde sobre una sentencia que no conoce.
    fichero: 'tests/_envio-doblado.mjs',
    de: '  return valores.flat().includes(CLAVE_DE_SILENCIADOS);\n',
    a: '  return true;\n',
    cae: 'SCRUM-2041b · 🔴 el doble de la casa deja borrar un cliente sin que el test declare nada del silencio',
  },
];

const { borrarClienteYSusDocumentos, BorradoBloqueado } = await import('../dist/modules/system/customerAdmin.js');
const { CLAVE_DE_SILENCIADOS, silenciadosDe } = await import('../dist/core/envios/puertaDeEnvio.js');

const A = 7, B = 8, CLI = 31;

/**
 * Una transacción falsa que apunta TODO lo que se le pide, en orden. Guarda un cliente y los `flags` del
 * comercio A; el resto de tablas están vacías. No imita el SQL: `$executeRaw` sólo apunta la sentencia
 * (qué hace con la lista lo mide el camino ②, contra el motor).
 */
function transaccionFalsa({ facturas = 0, flags = {}, seEsfumaTras = Infinity } = {}) {
  const llamadas = [];
  let vivo = true, lecturas = 0;
  const propias = {
    'customer.findFirst': ({ where }) => {
      lecturas += 1;
      return vivo && lecturas <= seEsfumaTras && where.id === CLI && where.merchantId === A ? { id: CLI } : null;
    },
    'customer.deleteMany': ({ where }) => {
      const casa = vivo && where.id === CLI && where.merchantId === A;
      if (casa) vivo = false;
      return { count: casa ? 1 : 0 };
    },
    'merchant.findUnique': ({ where }) => (where.id === A ? { flags } : null),
    'invoice.count': () => facturas,
  };
  const porDefecto = { count: () => 0, findMany: () => [], updateMany: () => ({ count: 0 }), deleteMany: () => ({ count: 0 }) };
  const modelo = (tabla) => new Proxy({}, {
    get: (_t, metodo) => async (args) => {
      const nombre = `${tabla}.${String(metodo)}`;
      const responde = propias[nombre] ?? porDefecto[metodo];
      // Un doble al que le piden algo que no sabe imitar lo DICE: contestar `undefined` daría un verde falso.
      if (!responde) throw new Error(`🔴 la transacción falsa no sabe imitar ${nombre}`);
      llamadas.push({ nombre, args });
      return responde(args);
    },
  });
  const tx = new Proxy({}, {
    get: (_t, p) => {
      if (p === '$executeRaw') {
        return async (trozos, ...valores) => { llamadas.push({ nombre: '$executeRaw', sql: trozos.join('?'), valores }); return 1; };
      }
      return modelo(String(p));
    },
  });
  return { tx, llamadas };
}

/** ¿Es la sentencia que escribe la lista de silenciados? Por la CLAVE de la casa, no por un literal. */
const escribeLaLista = (l) => l.nombre === '$executeRaw' && l.sql.includes('jsonb_set') && l.valores.flat().includes(CLAVE_DE_SILENCIADOS);
const posiciones = (llamadas, f) => llamadas.flatMap((l, i) => (f(l) ? [i] : []));
const borraLaFila = (l) => l.nombre === 'customer.deleteMany';

test('SCRUM-2041b · 🔴 el borrado recoge la entrada de silenciados ANTES de borrar la fila del cliente', async (t) => {
  const { tx, llamadas } = transaccionFalsa({ flags: { [CLAVE_DE_SILENCIADOS]: [{ id: CLI, desde: '2026-12-11T10:00:00.000Z' }] } });
  const r = await borrarClienteYSusDocumentos(tx, A, CLI);
  t.diagnostic(`población: ${llamadas.length} llamadas apuntadas → ${llamadas.map((l) => l.nombre).join(' · ')}`);

  assert.equal(r.count, 1, 'CONTROL: el cliente se ha borrado');
  const filas = posiciones(llamadas, borraLaFila);
  assert.equal(filas.length, 1, 'CONTROL: la fila del cliente se borra una vez');
  const recogidas = posiciones(llamadas, escribeLaLista);
  assert.equal(recogidas.length, 1, '🔴 el borrado no escribe la lista de silenciados: la entrada se queda para siempre');
  const { valores } = llamadas[recogidas[0]];
  assert.ok(valores.includes(String(CLI)), '🔴 la sentencia no nombra al cliente que se borra');
  assert.ok(valores.includes(A), '🔴 la sentencia no nombra al comercio (regla 2)');
  assert.ok(recogidas[0] < filas[0], '🔴 se recoge DESPUÉS de borrar la fila: la puerta ya no encuentra al cliente');
});

test('SCRUM-2041b · un cliente de otro comercio o bloqueado no pierde su silencio', async () => {
  const ajeno = transaccionFalsa();
  assert.deepEqual(await borrarClienteYSusDocumentos(ajeno.tx, B, CLI), { count: 0 });
  assert.equal(ajeno.llamadas.length, 1, 'CONTROL: se preguntó por el cliente, y nada más');
  assert.equal(ajeno.llamadas.filter(escribeLaLista).length, 0, '🔴 se escribió la lista de un comercio por un cliente ajeno');

  const conFactura = transaccionFalsa({ facturas: 1 });
  await assert.rejects(borrarClienteYSusDocumentos(conFactura.tx, A, CLI), BorradoBloqueado);
  assert.equal(conFactura.llamadas.filter(escribeLaLista).length, 0, '🔴 el cliente se queda y ha perdido su silencio');
});

test('SCRUM-2041b · con la lista de silenciados ilegible, el cliente se borra igual', async () => {
  const flags = { [CLAVE_DE_SILENCIADOS]: 'esto no es una lista' };
  assert.equal(silenciadosDe(flags), null, 'CONTROL: la casa no sabe leer esta lista');
  const { tx, llamadas } = transaccionFalsa({ flags });
  assert.equal((await borrarClienteYSusDocumentos(tx, A, CLI)).count, 1, '🔴 una lista ilegible impide borrar al cliente');
  assert.equal(llamadas.filter(borraLaFila).length, 1);
});

test('SCRUM-2041b · si el cliente desaparece entre la comprobación y la recogida, se lanza y no se borra nada', async () => {
  const { tx, llamadas } = transaccionFalsa({ seEsfumaTras: 1 });
  await assert.rejects(borrarClienteYSusDocumentos(tx, A, CLI), /SCRUM-2041b/);
  assert.equal(llamadas.filter((l) => l.nombre === 'customer.findFirst').length, 2, 'CONTROL: la puerta volvió a preguntar por el cliente');
  assert.equal(llamadas.filter(borraLaFila).length, 0, '🔴 siguió borrando tras un estado imposible');
});

// El CI cayó en scrum1571 porque el doble de la base (`_envio-doblado.mjs`) no sabía contestar a la sentencia del
// silencio, y ese test borra por la RUTA: no nombra nada de este ticket. Aquí se mide el doble tal cual lo inyecta
// `inyectarBase`, sin tocar la caché de módulos: el caso contra Postgres, abajo, necesita la base buena.
test('SCRUM-2041b · 🔴 el doble de la casa deja borrar un cliente sin que el test declare nada del silencio', async () => {
  const doble = dobleDeLaBase({ 'customer.findFirst': () => ({ id: CLI }), 'customer.deleteMany': () => ({ count: 1 }) });
  const r = await doble.$transaction((tx) => borrarClienteYSusDocumentos(tx, A, CLI));
  assert.equal(r.count, 1, '🔴 con el doble de la casa no se puede borrar un cliente');

  // CONTROL: lo que no conoce lo sigue diciendo. La segunda se parece a la del silencio y escribe otra clave.
  await assert.rejects(doble.$transaction((tx) => tx.$executeRaw`UPDATE merchants SET flags = NULL WHERE id = ${A}`), /NO SABE IMITAR/);
  await assert.rejects(
    doble.$transaction((tx) => tx.$executeRaw`UPDATE merchants SET flags = jsonb_set(flags, ${['OTRA_CLAVE']}::text[], 'true') WHERE id = ${A}`),
    /NO SABE IMITAR/, '🔴 el doble contesta a una escritura de flags que no es la del silencio');
});

const ENABLED = process.env.QA_DB_TEST === '1' || URL_BANCO !== '';

test('SCRUM-2041b · 🔴 contra Postgres: silenciar, borrar, y la lista ya no lo lleva; la del otro comercio no se toca', { skip: !ENABLED && 'sin QA_DB_TEST=1 ni LIBRO_PG_URL · npm run test:staging:gated' }, async (t) => {
  const { prisma } = await import('../dist/core/db/prisma.js');
  const { silenciarCliente } = await import('../dist/core/envios/silencio.js');
  const { deleteCustomer } = await import('../dist/modules/system/customerAdmin.js');
  const { borrarEnBloque } = await import('../dist/modules/system/domain/borradoEnBloque.js');
  const flagsDe = async (id) => (await prisma.merchant.findUnique({ where: { id }, select: { flags: true } })).flags;
  const listaDe = async (id) => silenciadosDe(await flagsDe(id)).map((s) => s.id).sort((x, y) => x - y);
  const stamp = Date.now();
  await withMerchant(prisma, { name: 'QA 2041 A', email: `qa-2041-a-${stamp}@test.local` }, (a) =>
    withMerchant(prisma, { name: 'QA 2041 B', email: `qa-2041-b-${stamp}@test.local` }, async (b) => {
      const alta = (merchantId, name) => prisma.customer.create({ data: { merchantId, name } });
      const ana = await alta(a.id, 'Ana 2041'), luis = await alta(a.id, 'Luis 2041'), pepa = await alta(a.id, 'Pepa 2041');
      const deB = await alta(b.id, 'De B 2041');
      for (const [m, c] of [[a, ana], [a, luis], [a, pepa], [b, deB]]) assert.equal((await silenciarCliente(prisma, m.id, c.id)).silenciado, true);
      await prisma.$executeRaw`UPDATE merchants SET flags = flags || '{"OUTBOUND_TO_CUSTOMERS_ENABLED": true}'::jsonb WHERE id = ${a.id}::int`;
      assert.deepEqual(await listaDe(a.id), [ana.id, luis.id, pepa.id], 'CONTROL: los tres están en la lista antes de borrar');

      // El borrado de la ficha: sale sólo el suyo.
      assert.equal((await deleteCustomer(a.id, ana.id)).count, 1);
      assert.deepEqual(await listaDe(a.id), [luis.id, pepa.id], '🔴 el borrado dejó su entrada, o se llevó la de otro');

      // B intenta borrar un cliente de A: ni el cliente ni su silencio se tocan.
      assert.equal((await deleteCustomer(b.id, luis.id)).count, 0);
      assert.deepEqual(await listaDe(a.id), [luis.id, pepa.id], '🔴 el otro comercio tocó la lista de A');

      // Todo o nada: con un presupuesto no se borra, y su silencio sigue.
      const bloqueo = await prisma.quote.create({ data: { merchantId: a.id, customerId: pepa.id, total: 1, currency: 'EUR', lines: [] } });
      await assert.rejects(deleteCustomer(a.id, pepa.id), /tiene_presupuestos/);
      assert.deepEqual(await listaDe(a.id), [luis.id, pepa.id], '🔴 el cliente se quedó y perdió su silencio');
      await prisma.quote.delete({ where: { id: bloqueo.id } });

      // El borrado en bloque pasa por la misma función.
      assert.deepEqual((await borrarEnBloque(a.id, [luis.id, pepa.id])).borrados, [luis.id, pepa.id]);
      assert.deepEqual(await listaDe(a.id), [], '🔴 el borrado en bloque dejó entradas');

      assert.deepEqual(await listaDe(b.id), [deB.id], '🔴 borrar en A tocó la lista de B');
      assert.equal((await flagsDe(a.id)).OUTBOUND_TO_CUSTOMERS_ENABLED, true, '🔴 recoger la entrada pisó otro flag');
      t.diagnostic('población: 4 clientes silenciados en 2 comercios; 3 borrados (1 por la ficha, 2 en bloque)');
    }));
});
