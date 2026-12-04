// SCRUM-1923 · sustituye los teléfonos de reloj sin rellenar por telefonoPorReloj(carril, n). Uso: node migrar-telefonos.mjs <raiz>
import fs from 'node:fs';
import path from 'node:path';
const raiz = process.argv[2];
const T = (s) => '`' + s + '`';
const S = '${stamp % 1000000}';
const cambios = [
  ['albaran.test.mjs', T('34600' + S), 'telefonoPorReloj(0, stamp)'],
  ['albaran.test.mjs', T('34601' + S), 'telefonoPorReloj(1, stamp)'],
  ['pdfs.test.mjs', T('34604' + S), 'telefonoPorReloj(4, stamp)'],
  ['scrum17-recapitulativa.test.mjs', T('346${merchant.id}${stamp % 100000}'), 'telefonoPorReloj(7, stamp + merchant.id)'],
  ['scrum1714-exports-miran-el-sii.test.mjs', T('34604' + S), 'telefonoPorReloj(4, stamp)'],
  ['scrum22-operario-readpath.test.mjs', T('34600' + S), 'telefonoPorReloj(0, stamp)'],
  ['scrum221-export-fiscal-cero-bytes.test.mjs', T('34604' + S), 'telefonoPorReloj(4, stamp)'],
  ['scrum47-enviar-albaran-wa.test.mjs', T('34600' + S), 'telefonoPorReloj(0, stamp)'],
  ['scrum49-firma-remota.test.mjs', T('34600' + S), 'telefonoPorReloj(0, stamp)'],
  ['scrum50-bot-albaranes.test.mjs', T('34600' + S), 'telefonoPorReloj(0, stamp)'],
  ['scrum51-job-sin-quote.test.mjs', T('34600' + S), 'telefonoPorReloj(0, stamp)'],
  ['scrum57-operario-propagacion.test.mjs', T('34600' + S), 'telefonoPorReloj(0, stamp)'],
  ['scrum66-tipo-operacion.test.mjs', T('34603' + S), 'telefonoPorReloj(3, stamp)'],
  ['scrum68-evidencias-firma.test.mjs', T('34602' + S), 'telefonoPorReloj(2, stamp)'],
  ['scrum73-verifactu-gate.test.mjs', T('34602' + S), 'telefonoPorReloj(2, stamp)'],
  ['scrum74-recibo-token.test.mjs', T("3460${tag === 'A' ? 5 : 6}" + S), "telefonoPorReloj(tag === 'A' ? 5 : 6, stamp)"],
  ['scrum82-zip-verifactu.test.mjs', T('34603' + S), 'telefonoPorReloj(3, stamp)'],
  ['scrum85-pay-routes-token.test.mjs', T("3461${tag === 'A' ? 0 : 1}" + S), "telefonoPorReloj(tag === 'A' ? 8 : 9, stamp)"],
  ['scrum90-pay-bank-mp-token.test.mjs', T("3462${tag === 'A' ? 0 : 1}" + S), "telefonoPorReloj(tag === 'A' ? 8 : 9, stamp)"],
  ['tenancy-permisos.test.mjs', T('34601' + S), 'telefonoPorReloj(1, stamp)'],
  ['webhooks-idempotencia.test.mjs', T('34603' + S), 'telefonoPorReloj(3, stamp)'],
];
const IMPORT = "import { telefonoPorReloj } from './_telefono-por-reloj.mjs'; // SCRUM-1923: 11 cifras siempre, rango de prueba";
const tocados = new Set();
let mal = 0;
for (const [f, de, a] of cambios) {
  const p = path.join(raiz, 'tests', f);
  const txt = fs.readFileSync(p, 'utf8');
  const veces = txt.split(de).length - 1;
  if (veces !== 1) { console.log(`🔴 ${f}: «${de}» aparece ${veces} veces`); mal++; continue; }
  fs.writeFileSync(p, txt.replace(de, a));
  tocados.add(f);
}
for (const f of tocados) {
  const p = path.join(raiz, 'tests', f);
  const eol = fs.readFileSync(p, 'utf8').includes('\r\n') ? '\r\n' : '\n';
  const lineas = fs.readFileSync(p, 'utf8').split(eol);
  // la última línea de import de la cabecera: termina en `;` y empieza por `import ` o cierra un `} from '…';`
  let ultima = -1;
  for (let i = 0; i < lineas.length; i++) {
    const l = lineas[i];
    if (/^import\s/.test(l) || /^\}\s*from\s+['"]/.test(l)) {
      let j = i; while (j < lineas.length && !/;\s*(\/\/.*)?$/.test(lineas[j])) j++;
      ultima = j; i = j; continue;
    }
    if (ultima >= 0 && l.trim() !== '' && !l.startsWith('//') && !/^\s/.test(l)) break;
  }
  if (ultima < 0) { console.log(`🔴 ${f}: sin imports`); mal++; continue; }
  lineas.splice(ultima + 1, 0, IMPORT);
  fs.writeFileSync(p, lineas.join(eol));
  console.log(`✔ ${f} · import tras la línea ${ultima + 1}`);
}
console.log(`POBLACIÓN: ${cambios.length} sustituciones en ${tocados.size} ficheros · fallos ${mal}`);
console.log(`EXIT=${mal ? 1 : 0}`);
process.exit(mal ? 1 : 0);
