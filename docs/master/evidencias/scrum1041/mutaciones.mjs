// docs/master/evidencias/scrum1041/mutaciones.mjs — SCRUM-1041b
//
// Estropea la pantalla del libro de una en una y comprueba que cae la prueba que se nombra. Primero la
// BASE sin tocar (si no está verde, no se mide nada). Restaura siempre el fichero.
// Uso, desde la raíz y con el árbol limpio: node docs/master/evidencias/scrum1041/mutaciones.mjs
import fs from 'node:fs';
import { spawnSync } from 'node:child_process';

const VISTA = 'public/dashboard/js/libroRegistroView.js';
const P296 = 'tests/scrum296-pantalla-libro.test.mjs';
const P755 = 'tests/scrum755-el-contador-que-cuadro-solo.test.mjs';
const P1041 = 'tests/scrum1041-facturas-emitidas-sin-marcador.test.mjs';
const M = '[PENDIENTE microcopy oficial]';

const MUTANTES = [
  ['descuadre, plural', "' facturas y no ha salido ningún asiento.'", "' facturas y no sale ningún asiento.'", [P296, P1041]],
  ['descuadre, singular', "'Se ha revisado 1 factura y no", "'Se han revisado 1 factura y no", [P296, P1041]],
  ['importes ilegibles', 'los importes de estas facturas: ', 'los importes: ', [P296, P1041]],
  ['ajenas', 'facturas que no son de este negocio.', 'facturas ajenas.', [P296, P1041]],
  ['sin número, singular', "' factura sin número no aparece como asiento.'", "' factura sin número no aparece.'", [P296, P1041]],
  ['sin número, plural', "' facturas sin número no aparecen como asiento.'", "' facturas sin número no aparecen.'", [P296, P1041]],
  ['albarán posterior', "'Albarán posterior al sello'", "'Albarán posterior'", [P296, P1041]],
  ['vuelve el marcador', "avisoAjenas: 'Se han", `avisoAjenas: '${M} Se han`, [P296, P755, P1041]],
  ['aviso nuevo sin aprobar', '    avisoAjenas:', "    avisoNuevo: 'Texto sin aprobar.',\n    avisoAjenas:", [P296]],
  ['aviso nuevo con marcador', '    avisoAjenas:', `    avisoNuevo: '${M} Texto.',\n    avisoAjenas:`, [P296, P755, P1041]],
];

const env = { ...process.env };
delete env.FORCE_COLOR;
delete env.NODE_TEST_CONTEXT;
/** Pruebas que fallan en ese fichero; revienta si no se ha ejecutado ninguna. */
function caidas(prueba) {
  const r = spawnSync(process.execPath, ['--test', '--test-reporter=tap', prueba], { encoding: 'utf8', env });
  const pasan = Number((/^# pass (\d+)/m.exec(r.stdout) || [])[1]);
  const fallan = Number((/^# fail (\d+)/m.exec(r.stdout) || [])[1]);
  if (!(pasan + fallan > 0)) throw new Error(`CIEGO: ${prueba} no ha ejecutado nada`);
  return fallan;
}

const original = fs.readFileSync(VISTA, 'utf8');
for (const p of [P296, P755, P1041]) {
  if (caidas(p)) { console.error(`BASE EN ROJO: ${p}`); process.exit(2); }
}
let vivos = 0;
try {
  for (const [nombre, de, a, pruebas] of MUTANTES) {
    if (original.split(de).length !== 2) throw new Error(`CIEGO: «${nombre}» no se encuentra una sola vez`);
    fs.writeFileSync(VISTA, original.replace(de, () => a));
    for (const p of pruebas) {
      const n = caidas(p);
      if (!n) vivos++;
      console.log(`${n ? 'cae ' : 'VIVO'} · ${nombre} · ${p}`);
    }
  }
} finally {
  fs.writeFileSync(VISTA, original);
}
console.log(vivos ? `${vivos} VIVOS` : `${MUTANTES.length} mutantes, todos caen`);
process.exit(vivos ? 1 : 0);
