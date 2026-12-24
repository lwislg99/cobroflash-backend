#!/usr/bin/env node
// SCRUM-2181 · El REPARTO antes y después: para cada fichero del repo y cada puesto, ¿deja editar la cerradura?
// Repite la decisión de `.claude/hooks/carril.mjs` (reglaDe + excepcionPara) con el mapa de una referencia de git
// y con el del árbol. Uso, desde la raíz: node docs/master/evidencias/SCRUM-2181/reparto-igual.mjs <ref-de-antes>
// Salida 0 = idéntico · 1 = algún veredicto cambia · 2 = no pude mirar.
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';
import { PUESTOS, reglaDe, globARegex } from '../../../../scripts/_carriles.mjs';

const git = (...a) => execFileSync('git', a, { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
const ref = process.argv[2];
if (!ref) { console.log('NO-PUDE-MIRAR: falta la referencia de antes'); process.exit(2); }
const ficheros = git('ls-files', '-z').split('\0').filter(Boolean);
const antes = JSON.parse(git('show', `${ref}:.claude/carriles.json`));
const despues = JSON.parse(fs.readFileSync('.claude/carriles.json', 'utf8'));

function reparto(mapa) {
  const exc = mapa.excepciones.map((e) => ({ ...e, re: globARegex(e.patron) }));
  return ficheros.map((f) => {
    const r = reglaDe(f, mapa);
    const suyas = exc.filter((e) => e.re.test(f));
    const deja = PUESTOS.map((p) => (!r || !r.puesto || r.tipo === 'contenedor' || r.puesto === p || suyas.some((e) => e.quien.includes('*') || e.quien.includes(p)) ? '1' : '0')).join('');
    return `${r?.patron ?? '-'}|${r?.puesto ?? '-'}|${r?.tipo ?? '-'}|${r?.dueno ?? '-'}|${deja}`;
  });
}
const distintas = (a, b) => ficheros.filter((_, i) => a[i] !== b[i]);
const A = reparto(antes);
const B = reparto(despues);
const cambian = distintas(A, B);

// CONTROL POSITIVO: con UN dueño cambiado, la comparación tiene que verlo.
const trucado = structuredClone(despues);
const cebo = trucado.reglas.find((r) => r.puesto === 'S1' && ficheros.some((f) => globARegex(r.patron).test(f)));
cebo.puesto = 'J3';
const ve = distintas(A, reparto(trucado)).length;

const negados = B.reduce((n, x) => n + [...x.slice(x.lastIndexOf('|') + 1)].filter((c) => c === '0').length, 0);
console.log(`reparto · ${ficheros.length} ficheros × ${PUESTOS.length} puestos = ${ficheros.length * PUESTOS.length} veredictos (${negados} «no») · reglas ${antes.reglas.length} → ${despues.reglas.length} · excepciones ${antes.excepciones.length} → ${despues.excepciones.length}`);
console.log(`control positivo · con \`${cebo.patron}\` dado a J3 cambian ${ve} ficheros`);
if (!ve || !negados) { console.log('NO-PUDE-MIRAR: la comparación no distingue'); process.exit(2); }
console.log(cambian.length ? `CAMBIAN ${cambian.length}:\n  ${cambian.slice(0, 20).join('\n  ')}` : 'IDÉNTICO: 0 ficheros cambian de regla, dueño, tipo o permiso');
process.exit(cambian.length ? 1 : 0);
