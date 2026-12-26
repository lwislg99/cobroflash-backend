// tests/scrum1535b-el-parte-facturado-no-se-edita.test.mjs — SCRUM-1535b (SCRUM-1986)
//
// EL PARTE FACTURADO NO SE EDITA, TAMPOCO SI SE FACTURÓ MIENTRAS SE GUARDABA. El `PATCH` real de `dist/`
// sobre una base doblada que respeta el `where`. Corre siempre, sin base.
//
// 🔴 LO QUE NO PRUEBA: dos peticiones a la vez de verdad en Postgres. Eso se midió aparte
// (`docs/master/SCRUM-1986.md`, tramo 1535b).
import test from 'node:test';
import assert from 'node:assert/strict';
import { inyectarBase, moduloDeDist, MERCHANT } from './_envio-doblado.mjs';
import { reqDeSesion } from './_arnes-de-router.mjs';

const RUTAS = '../dist/modules/jobs/app/routes/partes.routes.js';

export const MUTACIONES_QUE_ME_TUMBAN = [
  {
    fichero: 'src/modules/jobs/app/routes/partes.routes.ts',
    de: 'estado: parte.estado, invoiceId: parte.invoiceId }, data',
    a: 'estado: parte.estado }, data',
    cae: 'SCRUM-1535b · se factura mientras se guarda el precio → 409 de siempre y el precio no entra',
  },
  {
    fichero: 'src/modules/jobs/app/routes/partes.routes.ts',
    de: "if (e?.code !== 'P2025' || intento >= REINTENTOS_DEL_GUARDADO) throw e;",
    a: 'throw e;',
    cae: 'SCRUM-1535b · se factura mientras se guarda el precio → 409 de siempre y el precio no entra',
  },
];

const parteNuevo = (extra) => ({
  id: 1535, merchantId: MERCHANT, jobId: null, customerId: 9, numero: 'PT-2026-1535', fecha: new Date('2026-12-20T08:00:00Z'),
  obra: null, referencia: null, entrada: null, salida: null, desplazamientos: null, kilometros: null, tecnicos: [], tipo: null,
  lineas: [{ id: 'l1', bloque: 'mano_obra', unds: 2, descripcion: 'Mano de obra', precioUnitario: 38, tipoIva: 21 }],
  notas: null, estado: 'firmado', invoiceId: null, queHayQueHacerPropio: [],
  firmadoAt: new Date('2026-12-20T10:00:00Z'), firmadoPorNombre: 'Cliente', firmadoPorCalidad: null, signatureUrl: null,
  firmadoTecnicoAt: null, firmadoTecnicoNombre: null, signatureTecnicoUrl: null, contenidoHash: 'h', contenidoVersion: 2, ...extra,
});
const base = { fila: null, trasLeer: null, intentos: 0 };
inyectarBase({
  'parteTrabajo.findFirst': async ({ where }) => {
    if (where.id !== base.fila.id || where.merchantId !== base.fila.merchantId) return null;
    const foto = structuredClone(base.fila);
    base.trasLeer?.();
    base.trasLeer = null;
    return foto;
  },
  'parteTrabajo.update': async ({ where, data }) => {
    base.intentos += 1;
    if (Object.entries(where).some(([k, v]) => base.fila[k] !== v)) throw Object.assign(new Error('no casa'), { code: 'P2025' });
    Object.assign(base.fila, structuredClone(data));
    return structuredClone(base.fila);
  },
  'albaran.findMany': async () => [],
  'customer.findFirst': async () => ({ id: 9, name: 'Cliente 1535' }),
}, [RUTAS]);
const router = moduloDeDist(RUTAS).default;

async function guardar(fila, body, trasLeer = null) {
  Object.assign(base, { fila, trasLeer, intentos: 0 });
  const capa = router.stack.find((l) => l.route?.path === '/:id' && l.route.methods.patch);
  assert.ok(capa, '🔴 CIEGO: no encuentro PATCH /:id');
  const r = { status: 200, body: null };
  const res = { status(s) { r.status = s; return res; }, json(b) { r.body = b; return res; }, setHeader() {} };
  await capa.route.stack.at(-1).handle(reqDeSesion({ rol: 'admin', merchantId: MERCHANT, params: { id: '1535' }, body, headers: {} }), res);
  return r;
}
const PRECIO = { precios: [{ indice: 0, precioUnitario: 95, tipoIva: 21 }] };
const facturado = {
  error: 'parte_locked', campo: 'precios', grupo: 'precios',
  message: 'el parte ya está facturado: los importes los fija la factura, y una factura emitida no se edita',
};
const precio = () => base.fila.lineas[0].precioUnitario;

test('SCRUM-1535b · se factura mientras se guarda el precio → 409 de siempre y el precio no entra', async () => {
  const r = await guardar(parteNuevo(), PRECIO, () => { base.fila.invoiceId = 77; });
  assert.deepEqual([r.status, r.body], [409, facturado]);
  assert.equal(precio(), 38, '🔴 ha cambiado el precio de un parte ya facturado');
  assert.equal(base.fila.invoiceId, 77);
});

test('SCRUM-1535b · control: ya facturado al leerlo → el mismo 409, sin intentar escribir', async () => {
  const r = await guardar(parteNuevo({ invoiceId: 77 }), PRECIO);
  assert.deepEqual([r.status, r.body, base.intentos], [409, facturado, 0]);
});

test('SCRUM-1535b · control: sin factura, el precio se guarda a la primera', async () => {
  const r = await guardar(parteNuevo(), PRECIO);
  assert.deepEqual([r.status, precio(), base.intentos], [200, 95, 1], JSON.stringify(r.body));
});

test('SCRUM-1535b · control: el contenido de un borrador se guarda como siempre', async () => {
  const r = await guardar(parteNuevo({ estado: 'borrador', firmadoAt: null }), { notas: 'Falta una junta' });
  assert.deepEqual([r.status, base.fila.notas], [200, 'Falta una junta'], JSON.stringify(r.body));
});
