// SCRUM-307 (T2) · LOS CRUCES CONTRA POSTGRES DE VERDAD. Se lanza A MANO: no corre en `npm test` ni en el CI.
//
// `tests/scrum307t2-se-firma-lo-que-se-vio.test.mjs` imita el cerrojo de la fila; aquí lo pone el motor. Si se toca la
// firma o el PATCH de `partes.routes.ts`, hay que volver a pasarlo. Sale 0 si todo cuadra y 1 si algo no.
//
//   npm run build && LIBRO_PG_URL="postgresql://postgres@127.0.0.1:55432/<base>_test" \
//     node docs/master/evidencias/SCRUM-307/cruces-postgres.mjs
//
// Banco DESECHABLE (receta en docs/RUNBOOKS.md): crea y borra filas. Fuera de loopback o sin «_test» no toca nada.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { reqDeSesion } from '../../../../tests/_arnes-de-router.mjs';
import { withMerchant } from '../../../../tests/_merchant-fixture.mjs';
import { parseBDSegura } from '../../../../scripts/_db-guard.mjs';

const URL_BANCO = process.env.LIBRO_PG_URL || '';
const p = parseBDSegura(URL_BANCO);
if (!p || !['127.0.0.1', 'localhost', '::1'].includes(p.host) || !p.base.endsWith('_test')) {
  console.error('🔴 LIBRO_PG_URL no es un banco desechable (loopback y base «*_test»). No se toca nada.');
  process.exit(1);
}
process.env.DATABASE_URL = URL_BANCO;

const requerir = createRequire(import.meta.url);
const real = requerir('../../../../dist/core/db/prisma.js').prisma;
const router = requerir('../../../../dist/modules/jobs/app/routes/partes.routes.js').default;

const copia = (x) => (x === undefined ? undefined : JSON.parse(JSON.stringify(x)));
const esperar = (ms) => new Promise((r) => setTimeout(r, ms));
const trazo = (q) => `data:image/png;base64,${Buffer.from(`trazo de ${q}`).toString('base64')}`;
const QUIENES = {
  'el cliente': { ruta: '/:id/firmar', campo: 'firmadoAt', trazoEn: 'signatureUrl', cuerpo: (huella) => ({ signatureData: trazo('Ana'), firmadoPorNombre: 'Ana', firmadoPorCalidad: 'el_propio_cliente', huella }) },
  'el técnico': { ruta: '/:id/firmar-tecnico', campo: 'firmadoTecnicoAt', trazoEn: 'signatureTecnicoUrl', cuerpo: (huella) => ({ signatureData: trazo('Teo'), firmadoTecnicoNombre: 'Teo', huella }) },
};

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
  console.log('✔ cruces en Postgres: ni la firma sella lo que no se vio ni la oficina cambia lo firmado');
} finally {
  await real.$disconnect();
}
