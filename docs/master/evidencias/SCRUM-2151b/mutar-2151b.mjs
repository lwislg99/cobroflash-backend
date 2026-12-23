// SCRUM-2151b · Estas pruebas piden un Postgres y el meta-guard corre sin base: en `MUTACIONES_QUE_ME_TUMBAN`
// saldrían CIEGAS (SCRUM-754c). Las que no piden base sí están allí. Esto es la «Mutaciones: una vez → <guion>» de
// la A3: en git, repetible. Muta `dist/` y los guiones de copia, y restaura.
//   npm run build && LIBRO_PG_URL=postgresql://…@127.0.0.1:…/…_test node docs/master/evidencias/SCRUM-2151b/mutar-2151b.mjs
import fs from 'node:fs';
import { spawnSync } from 'node:child_process';

if (!process.env.LIBRO_PG_URL) { console.error('CIEGO: falta LIBRO_PG_URL'); process.exit(2); }
const ALMACEN = 'dist/core/conexiones/almacenEnBase.js';
const CASOS = [
  ['sin cerrojo', ALMACEN, 'await tx.$executeRaw `SELECT pg_advisory_xact_lock(${USOS_IA_LOCK_NS}::int, ${uso.merchantId}::int)`;', '', 'entran 5'],
  ['un turno para todas', ALMACEN, '${uso.merchantId}::int)`', '${0}::int)`', 'ESPERA al turno'],
  ['el fallido cuenta', ALMACEN, "['reservado', 'ok']", "['reservado', 'ok', 'fallo']", 'el fallido no cuenta'],
  ['el reservado no cuenta', ALMACEN, "['reservado', 'ok']", "['ok']", 'el fallido no cuenta'],
  ['cierra el uso de otra', ALMACEN, "where: { id, merchantId, resultado: 'reservado' }", "where: { id, resultado: 'reservado' }", 'el fallido no cuenta'],
  ['cuenta todos los meses', ALMACEN, 'merchantId: uso.merchantId, mes, origen', 'merchantId: uso.merchantId, origen', 'el fallido no cuenta'],
  ['apaga la clave nueva', ALMACEN, 'where: { merchantId, claveCifrada }', 'where: { merchantId }', 'leer, rechazar y borrar'],
  ['borra la de todas', ALMACEN, 'deleteMany({ where: { merchantId } })', 'deleteMany({})', 'leer, rechazar y borrar'],
  ['el técnico entra', 'dist/app.js', "'/admin/conexion-ia', (0, authMiddleware_1.requireRole)('admin'), ", "'/admin/conexion-ia', ", 'conectar, ver y quitar'],
  ['la vista lleva la clave', 'dist/core/conexiones/iaDeLaEmpresa.js', 'return { conectada: true, ', 'return { conectada: true, c: fila.claveCifrada, ', 'conectar, ver y quitar'],
  ['el borrado la deja', 'dist/modules/system/domain/borradoMerchant.js', "'conexionIa', 'usoIa',", '', 'borrar o suprimir'],
  ['la supresión la deja', 'dist/modules/system/domain/supresionMerchant.service.js', 'for (const modelo of BORRADO_ENTERO)', 'for (const modelo of [])', 'borrar o suprimir'],
  ['la copia la vuelca', 'scripts/backup-dump.mjs', 'if (t in TABLAS_SIN_FILAS) { out.tables[t] = []; continue; }', '', 'la copia de verdad'],
];

function correr(patron) {
  const env = { ...process.env };
  delete env.NODE_TEST_CONTEXT;
  const r = spawnSync(process.execPath, ['--test', '--test-force-exit', '--test-reporter=tap', `--test-name-pattern=${patron}`,
    'tests/scrum2151b-conexiones-en-base.test.mjs'], { encoding: 'utf8', env });
  const n = (k) => Number(r.stdout.match(new RegExp(`^# ${k} (\\d+)`, 'm'))?.[1] ?? NaN);
  return { pass: n('pass'), fail: n('fail') };
}

let mal = 0;
for (const patron of new Set(CASOS.map((c) => c[4]))) {
  const b = correr(patron);
  const ok = b.pass === 1 && b.fail === 0;
  if (!ok) mal += 1;
  console.log(`${ok ? 'BASE ' : 'CIEGO'} · ${patron} · pass ${b.pass} fail ${b.fail}`);
}
for (const [nombre, fichero, de, a, patron] of CASOS) {
  const original = fs.readFileSync(fichero, 'utf8');
  if (original.split(de).length !== 2) { mal += 1; console.log(`CIEGO · ${nombre}: el ancla sale ${original.split(de).length - 1} veces`); continue; }
  try {
    fs.writeFileSync(fichero, original.replace(de, () => a));
    const r = correr(patron);
    if (r.fail !== 1) mal += 1;
    console.log(`${r.fail === 1 ? 'MUERE' : 'VIVE '} · ${nombre} · «${patron}» · pass ${r.pass} fail ${r.fail}`);
  } finally {
    fs.writeFileSync(fichero, original);
  }
}
console.log(`${CASOS.length} mutaciones · ${mal} problema(s)`);
process.exit(mal ? 1 : 0);
