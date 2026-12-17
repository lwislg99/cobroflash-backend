#!/usr/bin/env node
// scripts/recalcular-cobrado-2016.mjs — SCRUM-2016 punto 1 (S1). GUION DE UNA SOLA VEZ, contra PRODUCCIÓN.
//
// Recalcula el «Cobrado» de los trabajos que tienen una factura suelta (del trabajo o de un parte) cobrada antes de
// 83a449201, que es cuando el cálculo empezó a sumarlas, y los que tienen una factura de ALBARÁN cobrada antes del
// punto 3 (recapitulativa o parcial). El qué y el cómo, en `_recalcular-cobrado.mjs`.
//
// Decisión y condiciones: fundador, «si-todo» 15-dic 13:22:51Z (SCRUM-2016 c.23644); camino A (dentro de Railway)
// y la acción de AuditLog, orquestador por delegación: SCRUM-1656 c.23676.
//
//   0 · `--help` o argumentos malos: se dice y se sale, sin mirar el entorno ni conectar.
//   1 · DESTINO: SOLO dentro de Railway, con el DATABASE_URL del propio servicio. Fuera, sale 2 sin conectar.
//   2 · EN SECO por defecto: transacción READ ONLY, la lista (solo ids y cifras) y el resumen. No escribe nada.
//   3 · ESCRIBIR: `--escribir --confirmar N`, con N el «a tocar» de la pasada en seco. UNA transacción: si al
//       volver a calcular no salen N, o algo no queda como se calculó, no se escribe NADA. AuditLog por trabajo.
//   4 · DESPUÉS de escribir, se mide otra vez en seco: los tocados tienen que salir con diferencia 0.
//
// Salidas: 0 hecho · 1 parada o fallo · 2 entorno o argumentos.
//
//   railway ssh -- node scripts/recalcular-cobrado-2016.mjs
//   railway ssh -- node scripts/recalcular-cobrado-2016.mjs --escribir --confirmar N

import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import {
  AYUDA, Parada, dentroDeRailway, enSeco, escribir, leerArgumentos, lineaDeFila, resumen,
} from './_recalcular-cobrado.mjs';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const tapar = (t) => String(t ?? '').replace(/[a-z][a-z0-9+.-]*:\/\/[^\s'"]+/gi, '«url tapada»');
function morir(mensaje, codigo) {
  console.error(`\n🔴 ${tapar(mensaje)}\n`);
  process.exit(codigo);
}

// ── 0 · ARGUMENTOS ─────────────────────────────────────────────────────────────────────────
const args = leerArgumentos(process.argv.slice(2));
if (!args.ok) morir(`${args.motivo}\n\n${AYUDA}`, 2);
if (args.ayuda) { console.log(AYUDA); process.exit(0); }

// ── 1 · DESTINO ────────────────────────────────────────────────────────────────────────────
if (!dentroDeRailway(process.env)) {
  morir('fuera de Railway no se conecta con nada: este guion corre DENTRO del servicio (railway ssh), con su DATABASE_URL.', 2);
}
const url = process.env.DATABASE_URL;
if (!url) morir('dentro de Railway pero sin DATABASE_URL en el servicio.', 2);
// SCRUM-746 · LA COMPROBACIÓN DE DESTINO de este guion. Dentro de Railway el destino correcto ES la base del propio
// servicio (producción), así que no se compara con una lista de no-producción (`_clave-vs-destino` lo rechazaría, y
// es lo que tiene que hacer en un árbol): se exige que se pueda LEER, y se imprime cuál es (host/base, sin llave)
// para que quien revisa la salida vea contra qué se corrió. Ilegible: no se conecta a ciegas.
const { parseBDSegura, describirBD } = await import('./_db-guard.mjs');
const destino = parseBDSegura(url);
if (!destino || !destino.host || !destino.base) morir('el DATABASE_URL del servicio no se puede leer: no se conecta a ciegas.', 2);

console.log('SCRUM-2016 · recalcular el «Cobrado» de los trabajos con factura suelta cobrada');
console.log(`   entorno : Railway · ${process.env.RAILWAY_ENVIRONMENT_NAME ?? '(sin nombre)'} · commit ${process.env.RAILWAY_GIT_COMMIT_SHA ? process.env.RAILWAY_GIT_COMMIT_SHA.slice(0, 9) : '(desconocido)'}`);
console.log(`   destino : ${describirBD(url)}`);
console.log(`   modo    : ${args.escribir ? `ESCRIBIR (confirmas ${args.confirmar})` : 'EN SECO (no escribe nada)'}`);

const { PrismaClient } = await import('@prisma/client');
const cliente = new PrismaClient({ datasourceUrl: url });
const dist = (rel) => import(pathToFileURL(path.join(RAIZ, 'dist', rel)).href);

let codigo = 0;
try {
  const { recalcJobCobradoForJob } = await dist('modules/jobs/domain/job.service.js');
  if (!args.escribir) {
    // ── 2 · EN SECO ────────────────────────────────────────────────────────────────────────
    const r = await enSeco(cliente, recalcJobCobradoForJob);
    console.log('\n── lista (solo los que cambian) ──');
    for (const f of r.filas.filter((x) => x.estado === 'error' || x.diferencia !== '0.00')) console.log(`   ${lineaDeFila(f)}`);
    console.log('\n── resumen ──');
    for (const l of resumen(r)) console.log(`   ${l}`);
    if (r.filas.some((f) => f.estado === 'error')) { console.log('\n🔴 hay trabajos con error: no se puede escribir así.'); codigo = 1; }
    console.log('\nEN SECO: no se ha escrito nada.');
  } else {
    // ── 3 · ESCRIBIR ───────────────────────────────────────────────────────────────────────
    const { recordAuditOrThrow } = await dist('modules/system/audit.service.js');
    const w = await escribir(cliente, recalcJobCobradoForJob, recordAuditOrThrow, args.confirmar);
    console.log('\n── escrito (y con su AuditLog «trabajo_cobrado_recalculado») ──');
    for (const f of w.aTocar) console.log(`   ${lineaDeFila(f)}`);
    // ── 4 · MEDIR DESPUÉS ──────────────────────────────────────────────────────────────────
    const d = await enSeco(cliente, recalcJobCobradoForJob);
    const tocados = new Set(w.aTocar.map((f) => f.jobId));
    const siguen = d.filas.filter((f) => tocados.has(f.jobId) && (f.estado !== 'ok' || f.diferencia !== '0.00'));
    console.log('\n── medido después ──');
    for (const l of resumen(d)) console.log(`   ${l}`);
    console.log(`   tocados que ya cuadran: ${tocados.size - siguen.length} de ${tocados.size}`);
    if (siguen.length) { for (const f of siguen) console.log(`   🔴 ${lineaDeFila(f)}`); codigo = 1; }
  }
} catch (e) {
  if (e instanceof Parada) { console.error(`\n🔴 PARADA: ${tapar(e.message)}`); codigo = 1; } else { console.error(`\n🔴 FALLO: ${tapar(e?.message ?? e)}`); codigo = 1; }
} finally {
  await cliente.$disconnect();
}
process.exit(codigo);
