// SCRUM-2122 · El caso de clientes pide un Postgres y el meta-guard corre sin base: en `MUTACIONES_QUE_ME_TUMBAN`
// saldría CIEGO (SCRUM-754c). Esto es la «Mutaciones: una vez → <guion>» de la A3. Muta `dist/`, y lo restaura.
//   npm run build && LIBRO_PG_URL=postgresql://…@127.0.0.1:…/…_test node docs/master/evidencias/SCRUM-2122/mutar-2122.mjs
import fs from 'node:fs';
import { spawnSync } from 'node:child_process';

if (!process.env.LIBRO_PG_URL) { console.error('CIEGO: falta LIBRO_PG_URL'); process.exit(2); }
const RUTA = 'dist/modules/system/app/routes/customersAdmin.routes.js';
const APUNTE = 'dist/modules/system/domain/apunteDeImportacion.js';
const TEST = 'tests/scrum2050-importar-en-base.test.mjs';
const CASO = 'importar clientes deja su fila en Postgres, con su meta y en su negocio';
const LLAMADA = "(0, apunteDeImportacion_1.apuntarImportacion)(req, 'customer', huellaDe(bytes), r);";
const CASOS = [
  ['clientes no apunta', RUTA, LLAMADA, ''],
  ['clientes apunta dos veces', RUTA, LLAMADA, LLAMADA + LLAMADA],
  ['apunta a otro negocio', RUTA, LLAMADA, LLAMADA.replace('(req,', '(Object.assign(Object.create(req), { merchantId: req.merchantId + 1 }),')],
  ['la huella no es la del fichero', RUTA, LLAMADA, LLAMADA.replace('huellaDe(bytes)', "'otra'")],
  ['el meta lleva las filas', RUTA, LLAMADA, LLAMADA.replace(', r);', ', { ...r, recuento: { ...r.recuento, creadas: plan.filas } });')],
  ['el meta pierde las rechazadas', APUNTE, 'creadas, rechazadas, ignoradas, lote:', 'creadas, ignoradas, lote:'],
];

/** ¿Pasa el caso de clientes? `null` si no llegó a correr. */
function correr() {
  const env = { ...process.env };
  delete env.NODE_TEST_CONTEXT;
  const r = spawnSync(process.execPath, ['--test', '--test-force-exit', '--test-reporter=tap', TEST], { encoding: 'utf8', env });
  const linea = r.stdout.split(/\r?\n/).find((l) => /^\s+(not )?ok \d+ - /.test(l) && l.includes(CASO));
  return linea ? !linea.trim().startsWith('not ok') : null;
}

const base = correr();
console.log(`BASE · ${base === true ? 'pasa' : 'CIEGO'}`);
if (base !== true) process.exit(2);
let mal = 0;
for (const [nombre, fichero, de, a] of CASOS) {
  const original = fs.readFileSync(fichero, 'utf8');
  if (original.split(de).length !== 2) { mal += 1; console.log(`CIEGO · ${nombre}: el ancla sale ${original.split(de).length - 1} veces`); continue; }
  try {
    fs.writeFileSync(fichero, original.replace(de, () => a));
    const pasa = correr();
    if (pasa !== false) mal += 1;
    console.log(`${pasa === false ? 'MUERE' : pasa ? 'VIVE ' : 'CIEGO'} · ${nombre}`);
  } finally {
    fs.writeFileSync(fichero, original);
  }
}
console.log(`${CASOS.length} mutaciones · ${mal} problema(s)`);
process.exit(mal ? 1 : 0);
