// tests/scrum1762ar-postgres.test.mjs — SCRUM-1762ar
//
// La copia de lo que se firma, contra un Postgres DESECHABLE (`LIBRO_PG_URL`), por la aplicación REAL y con sesiones de verdad:
// que la columna guarda y devuelve lo que se escribió, y que con las dos firmas a la vez (y la ficha del cliente cambiando
// en medio) la copia y la huella siguen siendo del mismo cliente. Todos los datos son inventados.
import './_staging-db.mjs';
import { URL_BANCO } from './_banco-libro.mjs';
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import http from 'node:http';
import { withMerchant } from './_merchant-fixture.mjs'; // SCRUM-113
import { firmaDePrueba } from './_imagenes-de-prueba.mjs';

/** Piden el banco: no las ve el meta-guard. Se corren a mano con `LIBRO_PG_URL`. */
export const MUTACIONES_CON_BASE = [
  { fichero: 'src/modules/jobs/app/routes/partes.routes.ts', de: '  if (papel) return { clienteNombre: papel.cliente.nombre, clienteNif: papel.cliente.nif };\n', a: '', cae: 'CONTRA POSTGRES' },
  { fichero: 'src/modules/jobs/app/routes/partes.routes.ts', de: '  if (parte.contenidoHash) return undefined;\n', a: '', cae: 'CONTRA POSTGRES' },
];

const cargar = async () => ({ ...(await import('../dist/core/db/prisma.js')), ...(await import('../dist/app.js')) });
after(async () => { if (URL_BANCO) await (await cargar()).prisma.$disconnect(); });

/** Una empresa, y la aplicación servida. `pedir(sesion, metodo, ruta, cuerpo)`. */
async function conEmpresa(fn) {
  const { prisma, app } = await cargar();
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
    await withMerchant(prisma, { name: 'QA 1762ar', legalName: 'QA Uno SL', taxId: 'B00000001', address: 'Calle Uno 1', email: `qa-1762ar-${sello}@test.local`, country: 'ES', timezone: null }, async (m) => {
      const entrar = async (teamMemberId = null) => {
        const token = `qa1762ar-${crypto.randomBytes(12).toString('hex')}`;
        await prisma.authSession.create({ data: { merchantId: m.id, teamMemberId, token, type: 'magic_link', expiresAt: new Date(Date.now() + 600000) } });
        const { cookie } = await pedir('', 'GET', `/auth/verify?token=${token}`);
        assert.match(cookie, /^pf_session=/, 'CIEGO: no hay sesión');
        return cookie;
      };
      const parteNuevo = (mas = {}) => prisma.parteTrabajo.create({ data: { merchantId: m.id, numero: `P-${crypto.randomUUID().slice(0, 8)}`, fecha: new Date(), lineas: [{ bloque: 'mano_obra', unds: 1, descripcion: 'Revisión' }], ...mas } });
      await fn({ prisma, m, pedir, entrar, parteNuevo });
    });
  } finally { await new Promise((ok) => srv.close(ok)); }
}

test('CONTRA POSTGRES: la copia vuelve como se escribió, y con las dos firmas a la vez copia y huella son del mismo cliente',
  { skip: !URL_BANCO && 'sin LIBRO_PG_URL (banco desechable)' }, () => conEmpresa(async ({ prisma, m, pedir, entrar, parteNuevo }) => {
    const jefe = await entrar();
    const cliente = await prisma.customer.create({ data: { merchantId: m.id, name: 'Ana Prueba', taxId: '00000001R', phone: '34000001762' } });
    const comoEsta = (id) => prisma.parteTrabajo.findUniqueOrThrow({ where: { id } });
    const ficha = async (id) => (await pedir(jefe, 'GET', `/admin/partes/${id}`)).json;
    const delCliente = (id) => pedir(jefe, 'POST', `/admin/partes/${id}/firmar`, { signatureData: firmaDePrueba('ana'), firmadoPorNombre: 'Ana Prueba', firmadoPorCalidad: 'el_propio_cliente' });
    const delTecnico = (id) => pedir(jefe, 'POST', `/admin/partes/${id}/firmar-tecnico`, { signatureData: firmaDePrueba('teo'), firmadoTecnicoNombre: 'Teo' });

    const uno = await parteNuevo({ customerId: cliente.id });
    assert.equal(uno.papelCongelado, null);
    assert.equal((await delCliente(uno.id)).status, 200);
    const copia = {
      v: 1, cliente: { nombre: 'Ana Prueba', nif: '00000001R' },
      empresa: { nombre: 'QA Uno SL', nif: 'B00000001', direccion: 'Calle Uno 1', telefono: m.whatsappPhone ?? null },
      zonas: { pintar: 'Europe/Madrid', aMano: 'UTC' },
    };
    assert.deepEqual((await comoEsta(uno.id)).papelCongelado, copia);
    const firmas = (await ficha(uno.id)).firmas.cliente;
    await prisma.customer.update({ where: { id: cliente.id }, data: { name: 'Berta Cambiada', taxId: '00000002W' } });
    await prisma.merchant.update({ where: { id: m.id }, data: { legalName: 'Cambiada SL', timezone: 'America/New_York' } });
    assert.equal((await delTecnico(uno.id)).status, 200);
    const firmado = await comoEsta(uno.id), visto = await ficha(uno.id);
    assert.deepEqual(firmado.papelCongelado, copia, '🔴 la segunda firma ha cambiado la copia');
    assert.deepEqual([visto.clienteNombre, visto.huella, visto.firmas.cliente], ['Ana Prueba', firmado.contenidoHash, firmas]);

    // Las dos firmas a la vez y la ficha cambiando en medio: gane quien gane, un solo cliente.
    for (let i = 0; i < 8; i++) {
      const parte = await parteNuevo({ customerId: cliente.id });
      const [c, t] = await Promise.all([delCliente(parte.id), delTecnico(parte.id),
        prisma.customer.update({ where: { id: cliente.id }, data: { name: `Nombre ${i}`, taxId: `NIF ${i}` } })]);
      assert.deepEqual([c.status, t.status], [200, 200]);
      const { papelCongelado: p, contenidoHash } = await comoEsta(parte.id);
      assert.equal(p.cliente.nombre.replace('Nombre', 'NIF'), p.cliente.nif.replace('00000002W', 'Berta Cambiada'), '🔴 nombre de uno y NIF de otro');
      assert.equal((await ficha(parte.id)).huella, contenidoHash, '🔴 la huella no es la del cliente copiado');
    }
  }));
