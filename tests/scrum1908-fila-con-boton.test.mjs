// tests/scrum1908-fila-con-boton.test.mjs — SCRUM-1908 (Hotfix del piloto, SCRUM-1893)
//
// 🔴 LA FILA DE LA LISTA DE PARTES NO ENSEÑABA «+ Nueva factura».
//
// Medido por S3 en yaqu.app el 2-dic-2026: el DETALLE del parte firmado y valorado sí lleva el botón;
// su FILA en la ficha del trabajo no (literal capturado ["PT-2026-002","+ Nuevo presupuesto"]). La fila
// se pinta con `job.partes` de `GET /admin/jobs/:id`, cuyo select solo pedía id/numero/fecha/estado,
// y la puerta fail-closed del botón (`partePuedeFacturarse`, 1780 nº18 B) pide `invoiceId === null` y
// `sinValorar === false`. Sin esos datos, callada: bien callada, pero donde el usuario lo busca.
//
// ⑤ de `scrum1780-boton-nueva-factura` no lo cazó porque pasaba el parte ENTERO a la vista. Aquí la
// fila se pinta con LO QUE SALE DE LA RUTA REAL: `GET /:id` de `dist/…/jobs.routes.js`, con la base
// doblada por `_envio-doblado.mjs`. El doble de `parteTrabajo.findMany` RESPETA el `select` (como
// Prisma): con el select corto devuelve la fila corta, que es el caso medido en producción.
import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { inyectarBase, moduloDeDist, MERCHANT } from './_envio-doblado.mjs';
import { reqDeSesion } from './_arnes-de-router.mjs';
import { cargarDashboard, pintarVista, todos } from './_banco-vistas.mjs';

const RAIZ = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const RUTAS = '../dist/modules/jobs/app/routes/jobs.routes.js';
const JOB_ID = 79;
const OPERARIO = 31;
const ROTULO = '+ Nueva factura';

const JOB = {
  id: JOB_ID, merchantId: MERCHANT, quoteId: null, customerId: null, operarioId: OPERARIO,
  assignedUserId: null, title: 'Avería', status: 'en_curso', scheduledAt: null, totalAceptado: null,
  createdAt: new Date('2026-12-02T08:00:00Z'), updatedAt: new Date('2026-12-02T08:00:00Z'),
};

// Filas de `partes_trabajo` tal y como las guarda la base (las líneas, con o sin `precioUnitario`).
// SCRUM-1998 ④ · «valorada» es con precio Y con IVA (en porcentaje): sin `tipoIva` la emisión da 409
// `parte_sin_precio`, y desde 1998 `lineasSinValorar` lo cuenta como lo que es. Lo que este test vigila no cambia.
const VALORADA = [{ bloque: 'mano_obra', unds: 2, descripcion: 'Cambio de grifo', precioUnitario: 40, tipoIva: 21 }];
const SIN_PRECIO = [{ bloque: 'mano_obra', unds: 1, descripcion: 'Revisión', precioUnitario: null }];
const fila = (id, { invoiceId = null, lineas = VALORADA, estado = 'firmado' } = {}) => ({
  id, merchantId: MERCHANT, jobId: JOB_ID, numero: `PT-2026-0${id}`, fecha: new Date('2026-12-02T09:00:00Z'),
  estado, invoiceId, lineas, notas: 'contenido del parte', obra: 'C/ Mayor 3',
});
const BUENO = fila(21);
const FACTURADO = fila(22, { invoiceId: 77 });
const SIN_VALORAR = fila(23, { lineas: SIN_PRECIO });

/** Como Prisma: si la consulta lleva `select`, sólo vuelven esas columnas. */
const segunSelect = (p, select) => (select ? Object.fromEntries(Object.keys(select).filter((k) => select[k]).map((k) => [k, p[k]])) : { ...p });

/** `GET /admin/jobs/79` por la ruta real. Devuelve el cuerpo tal y como viaja (JSON). */
async function detalleDelTrabajo(partes, rol = 'admin') {
  inyectarBase({
    'job.findFirst': () => ({ ...JOB }),
    'quote.findMany': () => [],
    'parteTrabajo.findMany': (args) => partes.map((p) => segunSelect(p, args?.select)),
  }, [RUTAS]);
  const router = moduloDeDist(RUTAS).default;
  const capa = router.stack.find((l) => l.route && l.route.path === '/:id' && l.route.methods.get);
  assert.ok(capa, '🔴 CIEGO: no encuentro GET /:id en el router de trabajos');
  const h = capa.route.stack[capa.route.stack.length - 1].handle;
  const r = { status: 200, data: undefined };
  const res = { status(s) { r.status = s; return res; }, json(j) { r.data = j; return res; } };
  const errores = [];
  const callar = console.error; console.error = (...a) => errores.push(a.join(' '));
  try {
    await h(reqDeSesion({ rol, merchantId: MERCHANT, params: { id: String(JOB_ID) }, teamMemberId: OPERARIO }), res);
  } finally { console.error = callar; }
  assert.equal(r.status, 200, `🔴 CIEGO: el detalle no responde 200 (${r.status}): ${errores.join(' | ')}`);
  assert.ok(Array.isArray(r.data?.partes), '🔴 CIEGO: el detalle no trae `partes`');
  return JSON.parse(JSON.stringify(r.data));
}

/** La ficha REAL del trabajo pintada con `job.partes` = lo que mandó la ruta. */
async function pintarFicha(partesDeLaRuta) {
  const banco = cargarDashboard(RAIZ);
  const j = {
    id: JOB_ID, status: 'en_curso', createdAt: '2026-12-02T08:00:00Z', titulo: 'Avería',
    customer: { id: 5, name: 'Cliente de prueba' }, asignados: [], operario: null,
    albaranes: [], gastos: [], notes: '', quote: { currency: 'EUR' }, direccion: null, partes: partesDeLaRuta,
  };
  banco.ctx.apiRequest = async (u) => {
    if (/\/admin\/team/.test(u)) return [];
    if (/\/admin\/merchant/.test(u)) return { name: 'Epipe', timezone: 'UTC' };
    if (/\/admin\/partes/.test(u)) return { partes: [] };
    if (/gastos/.test(u)) return [];
    return j;
  };
  banco.ctx.appUserRole = 'admin';
  banco.ctx.appDocumentoSuelto = 'factura';
  const r = await pintarVista(banco, 'renderJobDetailView');
  assert.equal(r.error, null, `🔴 SUELO: la ficha del trabajo no monta (${r.error && r.error.message})`);
  const sec = todos(r.contenedor).find((n) => n.getAttribute && n.getAttribute('data-seccion') === 'partes');
  assert.ok(sec, '🔴 CIEGO: la ficha no pinta la sección «Partes»');
  const numeros = todos(sec).filter((n) => n.tagName === 'BUTTON').map((n) => String(n.textContent).trim());
  assert.ok(numeros.includes(BUENO.numero), `🔴 CIEGO: la fila del parte no está pintada (${JSON.stringify(numeros)})`);
  const enLaFila = (id) => todos(sec).find((n) => n.getAttribute && n.getAttribute('data-parte-emision') === String(id));
  return { enLaFila };
}

test('SCRUM-1908 · 🔴 el caso medido: la fila del parte firmado y valorado, pintada con lo que manda GET /admin/jobs/:id, lleva «+ Nueva factura»', async () => {
  const data = await detalleDelTrabajo([BUENO]);
  const { enLaFila } = await pintarFicha(data.partes);
  const b = enLaFila(21);
  assert.ok(b, '🔴 LA FILA NO OFRECE «+ Nueva factura»: el detalle del trabajo no manda lo que la puerta '
    + `necesita (invoiceId, sinValorar). Llegó: ${JSON.stringify(data.partes[0])}`);
  assert.equal(String(b.textContent).trim(), ROTULO);
});

test('SCRUM-1908 · control: con lo que manda la ruta, la fila del parte YA facturado y la del sin valorar NO lo ofrecen', async () => {
  const data = await detalleDelTrabajo([BUENO, FACTURADO, SIN_VALORAR]);
  const { enLaFila } = await pintarFicha(data.partes);
  assert.ok(enLaFila(21), '🔴 CIEGO: ni la fila buena lo ofrece; el control no mide nada');
  assert.equal(enLaFila(22), undefined, '🔴 la fila de un parte YA facturado ofrece otra factura');
  assert.equal(enLaFila(23), undefined, '🔴 la fila de un parte sin valorar ofrece facturar');
});

test('SCRUM-1908 · 🔴 al admin, cada parte del detalle dice a qué factura fue y si le falta algún precio', async () => {
  const { partes } = await detalleDelTrabajo([BUENO, FACTURADO, SIN_VALORAR]);
  assert.deepEqual(partes.map((p) => [p.id, p.invoiceId, p.sinValorar]), [[21, null, false], [22, 77, false], [23, null, true]],
    `🔴 el detalle no manda invoiceId/sinValorar como la lista de partes (1780i): ${JSON.stringify(partes)}`);
});

test('SCRUM-1908 · 🔴 lo que viaja del parte NO es su contenido: ni líneas ni notas, solo número, fecha, estado, los dos candados, invoiceId y sinValorar', async () => {
  const { partes } = await detalleDelTrabajo([BUENO]);
  // SCRUM-1695 (c.24035) añade si se puede hacer un albarán con él: tampoco es contenido del parte.
  assert.deepEqual(Object.keys(partes[0]).sort(), ['estado', 'fecha', 'id', 'invoiceId', 'numero', 'puedeEditarContenido', 'puedeEditarPrecios', 'puedeHacerAlbaran', 'sinValorar', 'situacionAlbaran'],
    `🔴 el detalle del trabajo manda del parte otra cosa: ${JSON.stringify(partes[0])}`);
});

test('SCRUM-1908 · control: al TÉCNICO, el detalle de su trabajo no le dice nada de facturas (como la lista de partes, 1780i)', async () => {
  const { partes } = await detalleDelTrabajo([FACTURADO], 'tecnico');
  assert.equal(partes[0]?.id, 22, '🔴 CIEGO: el técnico no ve el parte de su trabajo; el control no mide nada');
  for (const k of ['invoiceId', 'sinValorar']) {
    assert.equal(Object.prototype.hasOwnProperty.call(partes[0], k), false,
      `🔴 el detalle del trabajo le manda al TÉCNICO «${k}»: su vista no cuenta nada de facturas ni de dinero`);
  }
});

// Catálogo del meta-guard (SCRUM-1387): cada pieza de la cura, quitada, tumba el caso que nombra `cae`.
export const MUTACIONES_QUE_ME_TUMBAN = [
  // (Volver al select corto no compila desde la cura —la fila lee `invoiceId` y `lineas`—: lo caza tsc.)
  {
    fichero: 'src/modules/jobs/app/routes/jobs.routes.ts',
    de: '    invoiceId: p.invoiceId ?? null,\n    sinValorar:',
    a: '    sinValorar:',
    cae: 'SCRUM-1908 · 🔴 el caso medido: la fila del parte firmado y valorado, pintada con lo que manda GET /admin/jobs/:id, lleva «+ Nueva factura»',
  },
  {
    fichero: 'src/modules/jobs/app/routes/jobs.routes.ts',
    de: "    sinValorar: lineasSinValorar(Array.isArray(p.lineas) ? (p.lineas as any[]) : []),\n",
    a: '',
    cae: 'SCRUM-1908 · 🔴 el caso medido: la fila del parte firmado y valorado, pintada con lo que manda GET /admin/jobs/:id, lleva «+ Nueva factura»',
  },
  {
    // La puerta pide también los candados (`firmadoYSinFacturar`): sin ellos, la fila calla igual.
    fichero: 'src/modules/jobs/app/routes/jobs.routes.ts',
    de: '    puedeEditarContenido: puedeEditarContenido(p.estado as EstadoParte),\n',
    a: '',
    cae: 'SCRUM-1908 · 🔴 el caso medido: la fila del parte firmado y valorado, pintada con lo que manda GET /admin/jobs/:id, lleva «+ Nueva factura»',
  },
  {
    fichero: 'src/modules/jobs/domain/trabajoParaElRol.ts',
    de: '  if (Array.isArray(trabajo.partes)) out.partes = trabajo.partes.map(parteSinDatosDeOficina);',
    a: '',
    cae: 'SCRUM-1908 · control: al TÉCNICO, el detalle de su trabajo no le dice nada de facturas (como la lista de partes, 1780i)',
  },
];
