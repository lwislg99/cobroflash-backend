#!/usr/bin/env node
// SCRUM-2107 · Foco medido: PR y tickets de PRODUCTO frente a CONSULTORÍA en 30, 60 y 90 días,
// y lectura de la plantilla de horas y caja que rellena el fundador (si existe, FUERA del repo).
//
// SOLO LECTURA. Fuentes:
//   · gh   — los PR mergeados a main: la POBLACIÓN de PR (por mergedAt) y el SHA de su merge.
//   · git  — los commits de primer padre de la rama (merges y squash), con los ficheros que trae cada
//            uno frente a su primer padre. Las dos sondas se cruzan por SHA en los dos sentidos: un PR
//            cuyo merge no está en main, o un commit de main que ningún PR reclama, es una discrepancia.
//   · Jira — GET /rest/api/3/search/jql, solo si hay credenciales (las mismas que usa versiones-sync:
//            %USERPROFILE%\.yaqu\jira-api.json, o JIRA_EMAIL + JIRA_API_TOKEN). El token no se imprime.
//            Sin credenciales: «jira: no pude mirar» y salida 2, y se imprimen las JQL para contarlas
//            por otra vía (el conector de Jira), que usan EXACTAMENTE la misma regla.
//
// Uso:
//   node docs/master/evidencias/SCRUM-2107/foco.mjs [--hasta <ISO>] [--rama origin/main] [--json]
//        [--plantilla <csv rellena>] [--autoprueba]
//
// Salida: 0 = todas las fuentes miradas y git casa con gh · 1 = git y gh discrepan en algo que no está
// en DISCREPANCIAS_CONOCIDAS · 2 = alguna fuente no se pudo mirar (o la plantilla rellena está DENTRO
// del repo, o no se entiende).

import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

// ── La regla (una sola fuente para git, Jira-API y las JQL) ─────────────────────────────────────
export const VENTANAS = [30, 60, 90];

// PR por rutas. Consultoría: su página pública, su módulo de servidor y los textos, SQL y tests que
// llevan «consultori» en el NOMBRE del fichero (no en la ruta de un registro de docs/master).
const RE_CONSULTORIA = /^(public\/consultoria\/|src\/modules\/consultoria\/)|^(docs\/(microcopy|sql)|tests)\/[^/]*consultori/i;
// Producto: el código y los datos de la app.
const RE_PRODUCTO = /^(src|public|prisma|data)\//;

export function clasePR(ficheros) {
  if (!ficheros || ficheros.length === 0) return 'SIN CLASIFICAR';
  const c = ficheros.some((f) => RE_CONSULTORIA.test(f));
  const p = ficheros.some((f) => RE_PRODUCTO.test(f) && !RE_CONSULTORIA.test(f));
  if (c && p) return 'MIXTO';
  if (c) return 'CONSULTORÍA';
  if (p) return 'PRODUCTO';
  return ficheros.some((f) => f.startsWith('tests/')) ? 'EQUIPO · con tests' : 'EQUIPO · sin tests';
}

// Tickets por etiquetas (dos-equipos.md §2: qué es cada área).
export const ETIQUETA_CONSULTORIA = 'consultoria';
export const AREAS_PRODUCTO = ['area-s1', 'area-s2', 'area-s4', 'area-j1', 'area-j2', 'area-j3', 'area-j4', 'area-j5'];
export const AREAS_EQUIPO = ['area-s0', 'area-s3', 'area-s5', 'area-j6'];

export function claseTicket(etiquetas) {
  const e = new Set(etiquetas || []);
  if (e.has(ETIQUETA_CONSULTORIA)) return 'CONSULTORÍA';
  const p = AREAS_PRODUCTO.some((a) => e.has(a));
  const q = AREAS_EQUIPO.some((a) => e.has(a));
  if (p && q) return 'MIXTO';
  if (p) return 'PRODUCTO';
  if (q) return 'EQUIPO';
  return 'SIN CLASIFICAR';
}
export const CLASES_TICKET = ['PRODUCTO', 'CONSULTORÍA', 'EQUIPO', 'MIXTO', 'SIN CLASIFICAR'];
export const CLASES_PR = ['PRODUCTO', 'CONSULTORÍA', 'EQUIPO · con tests', 'EQUIPO · sin tests', 'MIXTO', 'SIN CLASIFICAR'];

// La MISMA regla en JQL. Las cinco clases son disjuntas; su suma debe dar el total (control).
const lista = (xs) => xs.join(', ');
export function jqlClases(campo, desde, hasta) {
  const base = `project = SCRUM AND ${campo} >= "${desde}" AND ${campo} < "${hasta}"`;
  const P = lista(AREAS_PRODUCTO);
  const E = lista(AREAS_EQUIPO);
  return {
    TOTAL: base,
    'CONSULTORÍA': `${base} AND labels = ${ETIQUETA_CONSULTORIA}`,
    PRODUCTO: `${base} AND labels in (${P}) AND labels not in (${lista([...AREAS_EQUIPO, ETIQUETA_CONSULTORIA])})`,
    EQUIPO: `${base} AND labels in (${E}) AND labels not in (${lista([...AREAS_PRODUCTO, ETIQUETA_CONSULTORIA])})`,
    MIXTO: `${base} AND labels in (${P}) AND labels in (${E}) AND labels not in (${ETIQUETA_CONSULTORIA})`,
    'SIN CLASIFICAR': `${base} AND (labels is EMPTY OR labels not in (${lista([...AREAS_PRODUCTO, ...AREAS_EQUIPO, ETIQUETA_CONSULTORIA])}))`,
  };
}

// Las JQL usan la zona horaria del usuario de Jira (Europe/Madrid): se escriben en hora de Madrid.
export function horaMadrid(d) {
  const f = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Madrid', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hour12: false });
  return f.format(d).replace('T', ' ');
}

// ── Plantilla de horas y caja ───────────────────────────────────────────────────────────────────
export const COLUMNAS_PLANTILLA = ['semana', 'horas_producto', 'horas_consultoria', 'horas_otras', 'eur_cobrados_consultoria', 'eur_gastados_producto', 'nota'];
export const PLANTILLA_POR_DEFECTO = path.join(os.homedir(), '.yaqu', 'horas-y-caja.csv');

export function leerPlantilla(texto) {
  const lineas = texto.replace(/^\uFEFF/, '').split(/\r?\n/).filter((l) => l.trim() && !l.trim().startsWith('#'));
  if (!lineas.length) return { error: 'sin cabecera' };
  const cab = lineas[0].split(',').map((s) => s.trim());
  if (cab.join(',') !== COLUMNAS_PLANTILLA.join(',')) return { error: 'la cabecera no es la de la plantilla' };
  const filas = [];
  const malas = [];
  lineas.slice(1).forEach((l, i) => {
    const v = l.split(',');
    const semana = (v[0] || '').trim();
    const nums = v.slice(1, 6).map((x) => (x || '').trim() === '' ? 0 : Number(String(x).trim().replace(',', '.')));
    if (!/^\d{4}-\d{2}-\d{2}$/.test(semana) || Number.isNaN(Date.parse(semana + 'T00:00:00Z')) || nums.some((n) => !Number.isFinite(n) || n < 0)) {
      malas.push(i + 2);
      return;
    }
    filas.push({ semana, hp: nums[0], hc: nums[1], ho: nums[2], ec: nums[3], eg: nums[4] });
  });
  return { filas, malas };
}

export function sumarPlantilla(filas, desdeMs, hastaMs) {
  const s = { semanas: 0, hp: 0, hc: 0, ho: 0, ec: 0, eg: 0 };
  for (const f of filas) {
    const t = Date.parse(f.semana + 'T00:00:00Z');
    if (t < desdeMs || t >= hastaMs) continue;
    s.semanas++; s.hp += f.hp; s.hc += f.hc; s.ho += f.ho; s.ec += f.ec; s.eg += f.eg;
  }
  return s;
}

export function dentroDe(ruta, raiz) {
  const r = path.relative(path.resolve(raiz), path.resolve(ruta));
  return r === '' || (!r.startsWith('..') && !path.isAbsolute(r));
}

// ── Autoprueba: la regla contra entradas FABRICADAS, con la respuesta conocida ──────────────────
function autoprueba() {
  const casos = [
    ['PR consultoría pura', clasePR(['public/consultoria/index.html', 'docs/master/SCRUM-2054.md']), 'CONSULTORÍA'],
    ['PR consultoría servidor', clasePR(['src/modules/consultoria/domain/solicitud.ts', 'tests/scrum2003-formulario-consultoria.test.mjs']), 'CONSULTORÍA'],
    ['PR producto', clasePR(['public/index.html', 'public/landing.css', 'docs/master/SCRUM-2048.md']), 'PRODUCTO'],
    ['PR producto con datos', clasePR(['data/catalogs/pintura.json']), 'PRODUCTO'],
    ['PR mixto', clasePR(['src/app.ts', 'src/modules/consultoria/app/routes/consultoriaPublic.routes.ts']), 'MIXTO'],
    ['PR equipo con tests', clasePR(['tests/scrum2088-x.test.mjs', 'package.json']), 'EQUIPO · con tests'],
    ['PR equipo sin tests', clasePR(['scripts/guard-contraste.mjs', '.github/workflows/ci.yml']), 'EQUIPO · sin tests'],
    ['PR registro que NOMBRA consultoría en la ruta de evidencias', clasePR(['docs/master/evidencias/SCRUM-2084/consultoria-fundido.mjs']), 'EQUIPO · sin tests'],
    ['PR vacío', clasePR([]), 'SIN CLASIFICAR'],
    ['ticket consultoría con área de producto', claseTicket(['area-s2', 'consultoria', 'version-1.9']), 'CONSULTORÍA'],
    ['ticket producto', claseTicket(['area-s1', 'equipo-luis']), 'PRODUCTO'],
    ['ticket producto J', claseTicket(['area-j2', 'equipo-javier']), 'PRODUCTO'],
    ['ticket equipo', claseTicket(['area-s5', 'equipo-luis', 'hallazgo-s6']), 'EQUIPO'],
    ['ticket mixto', claseTicket(['area-s1', 'area-s3']), 'MIXTO'],
    ['ticket sin etiquetas', claseTicket([]), 'SIN CLASIFICAR'],
    ['ticket etiqueta vieja «S2»', claseTicket(['S2', 'superficie-publica']), 'SIN CLASIFICAR'],
  ];
  casos.push(['asunto de un merge', prDelAsunto('Merge pull request #3762 from lwislg99/scrum-2114-duplicados-mira-el-movil'), 3762]);
  casos.push(['asunto de un squash', prDelAsunto('SCRUM-1056d: los avisos de fallo acaban en «Inténtalo de nuevo.» (#2458)'), 2458]);
  casos.push(['asunto que nombra un PR en medio no es suyo', prDelAsunto('SCRUM-2107: cuenta lo de #3462 (medido)'), null]);
  const cab = COLUMNAS_PLANTILLA.join(',');
  const p1 = leerPlantilla(`# comentario\n${cab}\n2026-12-14,10,5,1,300,20,\n2026-12-07,8,,0,0,0,nota\n`);
  casos.push(['plantilla buena: 2 filas', p1.filas?.length, 2]);
  casos.push(['plantilla buena: 0 malas', p1.malas?.length, 0]);
  const s1 = sumarPlantilla(p1.filas, Date.parse('2026-12-10T00:00:00Z'), Date.parse('2026-12-21T00:00:00Z'));
  casos.push(['plantilla: suma solo lo de la ventana', `${s1.semanas}/${s1.hp}/${s1.ec}`, '1/10/300']);
  const p2 = leerPlantilla(`${cab}\n2026-13-45,1,1,1,1,1,\n2026-12-07,-3,0,0,0,0,\n`);
  casos.push(['plantilla mala: 2 filas que no se entienden', p2.malas?.length, 2]);
  casos.push(['plantilla con otra cabecera', leerPlantilla('a,b,c\n').error, 'la cabecera no es la de la plantilla']);
  casos.push(['plantilla vacía (solo comentarios) no es «0 horas»', leerPlantilla('# nada\n').error, 'sin cabecera']);
  casos.push(['ruta dentro del repo', dentroDe('/r/docs/x.csv', '/r'), true]);
  casos.push(['ruta fuera del repo', dentroDe('/home/u/.yaqu/h.csv', '/r'), false]);
  const j = jqlClases('created', '2026-11-21 19:53', '2026-12-21 19:53');
  casos.push(['JQL: seis consultas', Object.keys(j).length, 6]);
  casos.push(['JQL: la clase producto excluye equipo y consultoría', /labels not in \(area-s0, area-s3, area-s5, area-j6, consultoria\)/.test(j.PRODUCTO), true]);
  casos.push(['hora de Madrid en invierno (UTC+1)', horaMadrid(new Date('2026-12-21T18:53:24Z')), '2026-12-21 19:53']);
  casos.push(['hora de Madrid en verano (UTC+2)', horaMadrid(new Date('2026-09-22T18:53:24Z')), '2026-09-22 20:53']);
  let mal = 0;
  for (const [n, got, want] of casos) {
    const ok = got === want;
    if (!ok) mal++;
    console.log(`${ok ? '✔' : '✘'} ${n}${ok ? '' : `  (dio ${JSON.stringify(got)}, se esperaba ${JSON.stringify(want)})`}`);
  }
  console.log(`autoprueba · ${casos.length - mal}/${casos.length} · EXIT=${mal ? 1 : 0}`);
  return mal ? 1 : 0;
}

// ── Fuentes ────────────────────────────────────────────────────────────────────────────────────
function args(argv) {
  const o = { rama: 'origin/main' };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--json') o.json = true;
    else if (a === '--autoprueba') o.autoprueba = true;
    else if (a === '--hasta') o.hasta = argv[++i];
    else if (a === '--rama') o.rama = argv[++i];
    else if (a === '--plantilla') o.plantilla = argv[++i];
    else throw new Error('argumento desconocido: ' + a);
  }
  return o;
}

function ghExe() {
  if (process.env.GH_EXE) return process.env.GH_EXE;
  const w = 'C:\\Program Files\\GitHub CLI\\gh.exe';
  return fs.existsSync(w) ? w : 'gh';
}

function horaDeGitHub() {
  const out = execFileSync(ghExe(), ['api', '-i', 'zen'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
  const m = out.match(/^date:\s*(.+)$/im);
  if (!m) throw new Error('la respuesta de GitHub no trae Date');
  const d = new Date(m[1].trim());
  if (Number.isNaN(d.getTime())) throw new Error('Date de GitHub ilegible');
  return d;
}

// El PR que NOMBRA el asunto de un commit de main: «Merge pull request #N from …» (merge) o «… (#N)» (squash).
export function prDelAsunto(asunto) {
  const m = /^Merge pull request #(\d+) from /.exec(asunto || '') || /\(#(\d+)\)\s*$/.exec(asunto || '');
  return m ? Number(m[1]) : null;
}

// Commits del PRIMER PADRE de la rama (merges y squash), con los ficheros que trae cada uno frente a
// su primer padre. Un PR entra en main por uno de estos commits; dos PR apilados comparten el mismo.
function commitsDeGit(rama, desde) {
  const margen = new Date(desde.getTime() - 2 * 86400000).toISOString();
  const out = execFileSync('git', ['log', rama, '--first-parent', `--since=${margen}`, '--diff-merges=first-parent', '--name-only', '--format=%x1e%H%x1f%cI%x1f%P%x1f%s'], { encoding: 'utf8', maxBuffer: 512 * 1024 * 1024 });
  return parsearLog(out);
}

// La salida de `git log --format=%x1e%H%x1f%cI%x1f%P%x1f%s --name-only` → Map(sha → commit). Pura.
export function parsearLog(out) {
  const porSha = new Map();
  for (const bloque of out.split('\x1e')) {
    if (!bloque.trim()) continue;
    const [cab, ...resto] = bloque.split('\n');
    const [sha, fecha, padres, asunto] = cab.split('\x1f');
    const ficheros = resto.map((s) => s.trim()).filter(Boolean);
    porSha.set(sha, { sha, fecha: new Date(fecha), esMerge: (padres || '').split(' ').filter(Boolean).length > 1, asunto, ficheros, prDelAsunto: prDelAsunto(asunto) });
  }
  return porSha;
}

function prsDeGh() {
  const out = execFileSync(ghExe(), ['pr', 'list', '--repo', 'lwislg99/cobroflash-backend', '--state', 'merged', '--base', 'main', '--limit', '6000', '--json', 'number,mergedAt,headRefName,mergeCommit'], { encoding: 'utf8', maxBuffer: 256 * 1024 * 1024, stdio: ['ignore', 'pipe', 'pipe'] });
  return JSON.parse(out).map((p) => ({ numero: p.number, fecha: new Date(p.mergedAt), rama: p.headRefName, sha: p.mergeCommit?.oid || null }));
}

// Control positivo sobre DATOS REALES: PR conocidos, uno por clase, con la clase que deben dar.
// Si alguno no está en la población de 90 días o sale con otra clase, el instrumento no vale (salida 1).
export const CONTROLES_PR = {
  3675: 'CONSULTORÍA', // SCRUM-2054 · escaparate «QA autónomo» en public/consultoria/
  3619: 'MIXTO', // SCRUM-2003 · formulario de la consultoría: su módulo + schema.prisma, src/app.ts y publicAccessDeclarations.ts
  3676: 'PRODUCTO', // SCRUM-2048 · portada nueva de yaqu.app (public/index.html, landing.css)
  3742: 'EQUIPO · con tests', // SCRUM-2088 · el pre-push corre cuatro guards más
  3744: 'EQUIPO · sin tests', // SCRUM-2092 · censo del examen de la IA: solo docs/master
};

// Discrepancias entre las dos sondas YA EXPLICADAS (se imprimen, no tumban). Una nueva sí tumba (salida 1).
export const DISCREPANCIAS_CONOCIDAS = {
  3462: 'GitHub da el PR #3462 por CERRADO sin merge (closedAt 2026-11-25T16:56:43Z), y su merge cfcc099fd entró en main a las 15:48:59Z del mismo día (medido el 21-dic-2026, SCRUM-2107)',
};

function credencialesJira() {
  if (process.env.JIRA_EMAIL && process.env.JIRA_API_TOKEN) {
    return { base: 'https://yaqu.atlassian.net', auth: 'Basic ' + Buffer.from(process.env.JIRA_EMAIL + ':' + process.env.JIRA_API_TOKEN).toString('base64') };
  }
  const f = path.join(os.homedir(), '.yaqu', 'jira-api.json');
  if (!fs.existsSync(f)) return { motivo: 'sin credenciales de Jira en esta máquina' };
  let c;
  try { c = JSON.parse(fs.readFileSync(f, 'utf8').replace(/^\uFEFF/, '')); } catch { return { motivo: 'el fichero de credenciales no se puede leer' }; }
  if (!c || !c.email || !c.token) return { motivo: 'el fichero de credenciales está incompleto' };
  const base = String(c.base || 'https://yaqu.atlassian.net').replace(/\/+$/, '');
  if (!/^https:\/\/[a-z0-9-]+\.atlassian\.net$/i.test(base)) return { motivo: 'base de Jira no permitida' };
  return { base, auth: 'Basic ' + Buffer.from(c.email + ':' + c.token).toString('base64') };
}

async function ticketsDeJira(cfg, desde, hasta) {
  const jql = `project = SCRUM AND (created >= "${horaMadrid(desde)}" OR resolved >= "${horaMadrid(desde)}") ORDER BY key DESC`;
  const todos = [];
  let tok;
  do {
    const u = new URL(cfg.base + '/rest/api/3/search/jql');
    u.searchParams.set('jql', jql);
    u.searchParams.set('fields', 'labels,created,resolutiondate');
    u.searchParams.set('maxResults', '100');
    if (tok) u.searchParams.set('nextPageToken', tok);
    const r = await fetch(u, { method: 'GET', headers: { Authorization: cfg.auth, Accept: 'application/json' }, signal: AbortSignal.timeout(30000) });
    if (!r.ok) throw new Error('Jira HTTP ' + r.status + ' en /rest/api/3/search/jql');
    const j = await r.json();
    for (const i of j.issues || []) {
      todos.push({ clave: i.key, etiquetas: i.fields?.labels || [], creado: new Date(i.fields?.created), resuelto: i.fields?.resolutiondate ? new Date(i.fields.resolutiondate) : null });
    }
    tok = j.nextPageToken;
  } while (tok && todos.length < 20000);
  return todos.filter((t) => (t.creado < hasta) || (t.resuelto && t.resuelto < hasta));
}

// ── Informe ────────────────────────────────────────────────────────────────────────────────────
function pct(n, d) { return d ? `${((100 * n) / d).toFixed(1).replace('.', ',')} %` : '—'; }

async function main() {
  const o = args(process.argv.slice(2));
  if (o.autoprueba) return autoprueba();
  const res = { fuentes: {}, ventanas: [], avisos: [] };
  let salida = 0;
  const raiz = execFileSync('git', ['rev-parse', '--show-toplevel'], { encoding: 'utf8' }).trim();

  let hasta;
  try { hasta = o.hasta ? new Date(o.hasta) : horaDeGitHub(); if (Number.isNaN(hasta.getTime())) throw new Error('--hasta ilegible'); res.fuentes.hora = o.hasta ? '--hasta' : 'GitHub (Date de gh api zen)'; }
  catch (e) { console.log(`hora: NO PUDE MIRAR (${e.message})`); return 2; }
  res.hasta = hasta.toISOString();
  const desdeMax = new Date(hasta.getTime() - Math.max(...VENTANAS) * 86400000);

  // git
  let git = null;
  try {
    const punta = execFileSync('git', ['rev-parse', o.rama], { encoding: 'utf8' }).trim();
    git = commitsDeGit(o.rama, desdeMax);
    res.fuentes.git = `${o.rama} @ ${punta} (${git.size} commits de primer padre desde ${Math.max(...VENTANAS)} días + 2 de margen)`;
  } catch (e) { res.fuentes.git = `NO PUDE MIRAR (${e.message.split('\n')[0]})`; salida = 2; }

  // gh
  let gh = null;
  try { gh = prsDeGh(); res.fuentes.gh = `gh pr list --state merged --base main (${gh.length} PR en total)`; }
  catch (e) { res.fuentes.gh = `NO PUDE MIRAR (${e.message.split('\n')[0]})`; salida = 2; }
  // Sin las dos sondas no hay cruce ni población de PR fiable: no se reparte nada.
  if (!git || !gh) { git = null; }

  // Jira
  let jira = null;
  const cfg = credencialesJira();
  if (cfg.motivo) { res.fuentes.jira = `NO PUDE MIRAR (${cfg.motivo})`; salida = 2; }
  else {
    try { jira = await ticketsDeJira(cfg, desdeMax, hasta); res.fuentes.jira = `API GET /rest/api/3/search/jql (${jira.length} tickets creados o resueltos en ${Math.max(...VENTANAS)} días)`; }
    catch (e) { res.fuentes.jira = `NO PUDE MIRAR (${e.message})`; salida = 2; }
  }

  for (const dias of VENTANAS) {
    const desde = new Date(hasta.getTime() - dias * 86400000);
    const v = { dias, desde: desde.toISOString(), desdeMadrid: horaMadrid(desde), hastaMadrid: horaMadrid(hasta) };
    if (git) {
      // Población de PR: la de GitHub (mergedAt en la ventana). Ficheros: los de SU commit en main.
      // Un PR puede tener DOS commits en main: el que GitHub le apunta y otro cuyo asunto lo nombra
      // («Merge pull request #N»). Sus ficheros se suman, para que ningún trabajo se quede sin contar.
      const porAsunto = new Map();
      for (const c of git.values()) if (c.prDelAsunto) porAsunto.set(c.prDelAsunto, [...(porAsunto.get(c.prDelAsunto) || []), c]);
      const en = gh.filter((p) => p.fecha >= desde && p.fecha < hasta).map((p) => {
        const c = p.sha ? git.get(p.sha) : null;
        const otros = (porAsunto.get(p.numero) || []).filter((o) => o.sha !== p.sha);
        const ficheros = c ? [...new Set([...c.ficheros, ...otros.flatMap((o) => o.ficheros)])] : [];
        return { ...p, commit: c, clase: c ? clasePR(ficheros) : 'SIN CLASIFICAR' };
      });
      v.prs = { total: en.length, porClase: Object.fromEntries(CLASES_PR.map((c) => [c, en.filter((p) => p.clase === c).length])) };
      v.prs.sinClasificar = en.filter((p) => p.clase === 'SIN CLASIFICAR').map((p) => `#${p.numero}${p.commit ? ' (commit sin ficheros)' : ' (su merge no está en el primer padre de la rama)'}`);
      v.prs.consultoria = en.filter((p) => p.clase === 'CONSULTORÍA' || p.clase === 'MIXTO').map((p) => `#${p.numero} ${p.rama} (${p.clase})`);
      // Cruce por SHA, en los dos sentidos.
      const fueraDeMain = en.filter((p) => !p.commit).map((p) => p.numero);
      const porCommit = new Map();
      for (const p of en) if (p.commit) porCommit.set(p.sha, [...(porCommit.get(p.sha) || []), p.numero]);
      const compartidos = [...porCommit.entries()].filter(([, ns]) => ns.length > 1).map(([sha, ns]) => `${sha.slice(0, 9)} ← #${ns.sort((a, b) => a - b).join(' + #')}`);
      const reclamados = new Set(gh.map((p) => p.sha).filter(Boolean));
      const huerfanos = [...git.values()].filter((c) => c.fecha >= desde && c.fecha < hasta && !reclamados.has(c.sha));
      const ghPorNumero = new Map(gh.map((p) => [p.numero, p]));
      const dobles = huerfanos.filter((c) => c.prDelAsunto && ghPorNumero.has(c.prDelAsunto));
      const conocidos = huerfanos.filter((c) => !dobles.includes(c) && c.prDelAsunto && DISCREPANCIAS_CONOCIDAS[c.prDelAsunto]);
      const nuevos = huerfanos.filter((c) => !dobles.includes(c) && !conocidos.includes(c));
      const commitsEnVentana = [...git.values()].filter((c) => c.fecha >= desde && c.fecha < hasta);
      v.cruce = {
        commitsDeMain: commitsEnVentana.length,
        merges: commitsEnVentana.filter((c) => c.esMerge).length,
        squash: commitsEnVentana.filter((c) => !c.esMerge).length,
        prQueCompartenCommit: compartidos,
        prConMergeFueraDeMain: fueraDeMain,
        commitsSinPR: nuevos.map((c) => `${c.sha.slice(0, 9)} ${c.asunto}`),
        prConDosCommits: dobles.map((c) => `#${c.prDelAsunto}: ${c.sha.slice(0, 9)} (su asunto) + ${(ghPorNumero.get(c.prDelAsunto).sha || '').slice(0, 9)} (el de GitHub)`),
        commitsSinPRConocidos: conocidos.map((c) => `${c.sha.slice(0, 9)} → ${DISCREPANCIAS_CONOCIDAS[c.prDelAsunto]}`),
      };
      if ((fueraDeMain.length || nuevos.length) && salida === 0) salida = 1;
      if (dias === Math.max(...VENTANAS)) {
        res.controles = Object.entries(CONTROLES_PR).map(([n, quiere]) => {
          const p = en.find((x) => x.numero === Number(n));
          return { pr: Number(n), quiere, da: p ? p.clase : 'no está en la población', ok: !!p && p.clase === quiere };
        });
        if (res.controles.some((c) => !c.ok) && salida === 0) salida = 1;
      }
    }
    v.jql = { creados: jqlClases('created', horaMadrid(desde), horaMadrid(hasta)), resueltos: jqlClases('resolved', horaMadrid(desde), horaMadrid(hasta)) };
    if (jira) {
      for (const [campo, k] of [['creados', 'creado'], ['resueltos', 'resuelto']]) {
        const en = jira.filter((t) => t[k] && t[k] >= desde && t[k] < hasta);
        v[campo] = { total: en.length, porClase: Object.fromEntries(CLASES_TICKET.map((c) => [c, en.filter((t) => claseTicket(t.etiquetas) === c).length])) };
      }
    }
    res.ventanas.push(v);
  }

  // Plantilla de horas y caja
  const rutaPl = o.plantilla || process.env.FOCO_PLANTILLA || PLANTILLA_POR_DEFECTO;
  if (!fs.existsSync(rutaPl)) res.plantilla = { estado: `sin datos del fundador (no existe ${rutaPl})` };
  else {
    const p = leerPlantilla(fs.readFileSync(rutaPl, 'utf8'));
    if (p.error) { res.plantilla = { estado: `NO PUDE LEERLA (${p.error})` }; salida = 2; }
    else if (p.filas.length && dentroDe(rutaPl, raiz)) { res.plantilla = { estado: '⛔ la copia RELLENA está DENTRO del repo, que es público: muévela fuera y no la subas' }; salida = 2; }
    else if (p.malas.length) { res.plantilla = { estado: `NO PUDE LEERLA (filas que no se entienden: ${p.malas.join(', ')})` }; salida = 2; }
    else {
      res.plantilla = { estado: `${p.filas.length} semanas leídas de ${rutaPl} · ⚠️ cifras PRIVADAS: no se pegan en el repo`, ventanas: VENTANAS.map((d) => ({ dias: d, ...sumarPlantilla(p.filas, hasta.getTime() - d * 86400000, hasta.getTime()) })) };
    }
  }

  if (o.json) { console.log(JSON.stringify(res, null, 2)); return salida; }

  console.log(`SCRUM-2107 · foco medido · hasta ${res.hasta} (${res.fuentes.hora}; Madrid ${horaMadrid(hasta)})`);
  for (const [k, v] of Object.entries(res.fuentes)) if (k !== 'hora') console.log(`  fuente ${k}: ${v}`);
  for (const v of res.ventanas) {
    console.log(`\n── ${v.dias} días · desde ${v.desde} (Madrid ${v.desdeMadrid})`);
    if (v.prs) {
      const x = v.cruce;
      console.log(`  PR mergeados a main (gh, por mergedAt): ${v.prs.total} · commits de primer padre en main (git): ${x.commitsDeMain} (${x.merges} merges + ${x.squash} squash)`);
      for (const c of CLASES_PR) console.log(`    ${c.padEnd(20)} ${String(v.prs.porClase[c]).padStart(5)}  ${pct(v.prs.porClase[c], v.prs.total)}`);
      const suma = CLASES_PR.reduce((s, c) => s + v.prs.porClase[c], 0);
      console.log(`    ${'(suma de clases)'.padEnd(20)} ${String(suma).padStart(5)}  ${suma === v.prs.total ? '= total ✔' : '≠ total ✘'}`);
      if (v.prs.consultoria.length) console.log(`    consultoría y mixtos: ${v.prs.consultoria.join(' · ')}`);
      if (v.prs.sinClasificar.length) console.log(`    sin clasificar: ${v.prs.sinClasificar.join(' ')}`);
      console.log(`    cruce · PR que comparten commit (apilados): ${x.prQueCompartenCommit.length}${x.prQueCompartenCommit.length ? ' → ' + x.prQueCompartenCommit.join(' · ') : ''}`);
      console.log(`    cruce · PR cuyo merge NO está en main: ${x.prConMergeFueraDeMain.length ? '✘ #' + x.prConMergeFueraDeMain.join(' #') : 'ninguno ✔'}`);
      console.log(`    cruce · PR con DOS commits en main (se suman sus ficheros): ${x.prConDosCommits.length}${x.prConDosCommits.length ? ' → ' + x.prConDosCommits.join(' · ') : ''}`);
      console.log(`    cruce · commits de main que ningún PR reclama: ${x.commitsSinPR.length ? '✘ ' + x.commitsSinPR.join(' · ') : 'ninguno ✔'}`);
      for (const k of x.commitsSinPRConocidos) console.log(`      conocida: ${k}`);
    }
    for (const campo of ['creados', 'resueltos']) {
      if (v[campo]) {
        console.log(`  tickets ${campo} (Jira API): ${v[campo].total}`);
        for (const c of CLASES_TICKET) console.log(`    ${c.padEnd(20)} ${String(v[campo].porClase[c]).padStart(5)}  ${pct(v[campo].porClase[c], v[campo].total)}`);
      } else {
        console.log(`  tickets ${campo}: no mirados por la API · JQL de la misma regla:`);
        for (const [c, q] of Object.entries(v.jql[campo])) console.log(`    ${c}: ${q}`);
      }
    }
  }
  if (res.controles) {
    console.log(`\ncontrol positivo (PR conocidos, población de ${Math.max(...VENTANAS)} días):`);
    for (const c of res.controles) console.log(`  ${c.ok ? '✔' : '✘'} #${c.pr} → ${c.da}${c.ok ? '' : ` (debía dar ${c.quiere})`}`);
  }
  console.log(`\nhoras y caja: ${res.plantilla.estado}`);
  if (res.plantilla.ventanas) for (const w of res.plantilla.ventanas) console.log(`  ${w.dias} días · ${w.semanas} semanas · horas producto ${w.hp} · consultoría ${w.hc} · otras ${w.ho} · € cobrados consultoría ${w.ec} · € gastados producto ${w.eg}`);
  console.log(`\nEXIT=${salida}${salida === 2 ? ' (alguna fuente NO se pudo mirar: no es un resultado)' : salida === 1 ? ' (git y gh discrepan)' : ''}`);
  return salida;
}

// Solo se mide si se ejecuta el guion; importarlo (el test de SCRUM-2107) no lanza nada.
if (process.argv[1] && pathToFileURL(path.resolve(process.argv[1])).href === import.meta.url) {
  main().then((c) => { process.exitCode = c; }, (e) => { console.error('foco.mjs: ' + e.message); process.exitCode = 2; });
}
