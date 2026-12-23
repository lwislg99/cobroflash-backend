#!/usr/bin/env node
// scripts/publicar-juntas.mjs — SCRUM-2073b · EL ROBOT DE PUBLICAR JUNTAS, EN ENSAYO
//
//   node scripts/publicar-juntas.mjs                        # qué publicaría ahora
//   node scripts/publicar-juntas.mjs --urgente web-caida    # igual, sin la pausa
//
// 🔴 SOLO LEE: pide `/version`, lee git y la API de GitHub, y lo cuenta. No mueve ninguna rama, no
// habla con Railway y no lanza el CI. Lo ata `tests/scrum2073b-publicar-juntas.test.mjs`.
//
// SALIDAS: 0 · hay respuesta (publicaría esto, o no hay nada) · 1 · hay cosas esperando y NO se
// podrían publicar (sin verde, o en pausa) · 2 · NO PUDE MIRAR, que no es verde.
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import { REF_PUBLICADA, decidirPublicacion, informe, juzgarCommit, referenciaDeProduccion } from './_publicar-juntas.mjs';
import { DIR_DESPLIEGUE, NOMBRE_VALIDO } from './_sql-despliegue.mjs';

const arg = (nombre, pordefecto) => {
  const i = process.argv.indexOf('--' + nombre);
  return i !== -1 && process.argv[i + 1] ? process.argv[i + 1] : pordefecto;
};
const url = arg('url', 'https://yaqu.app/version');
const crudo = arg('urgente', process.env.URGENTE || '');
const urgente = crudo === 'no' ? '' : crudo;
const API = process.env.GITHUB_API_URL || 'https://api.github.com';
const REPO = process.env.GITHUB_REPOSITORY || 'lwislg99/cobroflash-backend';

function git(...args) {
  try { return String(execFileSync('git', args, { encoding: 'utf8', timeout: 60_000 })).trim(); }
  catch { return null; }
}
async function pedir(direccion, cabeceras = {}) {
  try {
    const r = await fetch(direccion, { headers: cabeceras, signal: AbortSignal.timeout(20_000) });
    if (r.ok) return await r.json();
    console.error(`   (respuesta ${r.status} de ${direccion})`);
  } catch (e) { console.error(`   (no se pudo pedir ${direccion}: ${String(e.message).split('\n')[0]})`); }
  return null;
}

const version = ((await pedir(url, { 'cache-control': 'no-cache' })) || {}).version;
const produccion = /^[0-9a-f]{40}$/.test(String(version)) ? version : null;
// Las dos puntas, de UNA sola foto del remoto y ya como sha: todo lo de abajo se mide contra ella.
const foto = git('ls-remote', 'origin', 'refs/heads/main', REF_PUBLICADA);
const punta = (nombre) => (foto === null ? null : foto.split('\n').find((l) => l.endsWith('\t' + nombre)) || '');
const shaDeMain = (punta('refs/heads/main') || '').split('\t')[0];
const ref = referenciaDeProduccion(punta(REF_PUBLICADA), shaDeMain);
const hayRamaPublicada = ref.referencia !== 'main';
// Sin la rama (hoy), lo publicado es lo que sirve producción.
const publicado = hayRamaPublicada ? ref.sha : produccion;

let entradas = null;
if (shaDeMain && publicado && git('merge-base', '--is-ancestor', publicado, shaDeMain) !== null) {
  const crudas = git('log', '--first-parent', '--format=%H%x1f%s%x1f%b%x1e', publicado + '..' + shaDeMain);
  if (crudas !== null) {
    entradas = crudas.split('\x1e').map((x) => x.trim()).filter(Boolean).map((x) => {
      const [sha, asunto, cuerpo = ''] = x.split('\x1f');
      const pr = /^Merge pull request #(\d+)/.exec(asunto);
      return { sha, pr: pr ? Number(pr[1]) : null, titulo: (pr && cuerpo.trim().split('\n')[0]) || asunto };
    });
  }
}

const juicios = {};
const token = process.env.GH_TOKEN;
for (const e of entradas || []) {
  const j = await pedir(`${API}/repos/${REPO}/commits/${e.sha}/check-runs?per_page=100&filter=latest`,
    token ? { authorization: 'Bearer ' + token } : {});
  // Una página que no lo trae todo no es una lectura: podría faltar justo el rojo.
  juicios[e.sha] = juzgarCommit(j && Array.isArray(j.check_runs) && j.total_count <= j.check_runs.length ? j.check_runs : null);
  if (juicios[e.sha].estado === 'verde') break;
}

const d = decidirPublicacion({ publicado, produccion, hayRamaPublicada, urgente, entradas, juicios });
let sql = [];
if (d.candidato) {
  const nuevos = git('diff', '--name-only', '--diff-filter=A', publicado, d.candidato, '--', DIR_DESPLIEGUE.replace(/\\/g, '/'));
  if (nuevos === null) Object.assign(d, { accion: 'ciego', motivo: 'no se pudo leer qué cambios de base de datos entrarían' });
  else sql = nuevos.split('\n').map((r) => r.slice(r.lastIndexOf('/') + 1)).filter((n) => NOMBRE_VALIDO.test(n)).sort();
}

const texto = informe(d, { sql, ahora: new Date() });
console.log(texto);
console.log(`\nMirado: ${(entradas || []).length} entradas de main sin publicar, ${Object.keys(juicios).length} con su CI leído (se para en el primer verde).`);
if (process.env.GITHUB_STEP_SUMMARY) {
  try { fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, '### Publicar juntas\n\n' + texto + '\n'); }
  catch { /* el resumen es un extra: no cambia el veredicto */ }
}
process.exitCode = { publicaria: 0, nada: 0, 'sin-verde': 1, pausa: 1, ciego: 2 }[d.accion];
