#!/usr/bin/env node
// SCRUM-1956j (S1) · EL BANCO POR FAMILIA, ANTES Y DESPUÉS, CIFRA A CIFRA.
//
//   node docs/master/evidencias/SCRUM-1956/banco-por-familia.mjs <árbol BASE> <árbol DESPUÉS>
//
// Cada árbol con su `npm run build` hecho. De cada uno usa su `tests/_banco-ia-importador.mjs` (que carga SU
// `dist/`): `medirBanco()` para H…H4b (con la cinta de Qwen) y `medirJuego` para H5a…H5d (sin cinta: solo 0 y 1
// edición). Compara cifra a cifra y, fuera de las cifras, la fila de títulos y el mapeo de cada juego × variante.
// «Empeora» = baja un punto, o sube un sobrante, una pérdida en silencio o una edición de la cinta.
//
// Control positivo ANTES de comparar: una copia de la base con una cifra bajada tiene que salir «empeora 1».
// Si no, el comparador no ve y sale CIEGO.
// Salida: 0 = 0 empeoran · 1 = alguna empeora · 2 = CIEGO (falta un árbol o un fichero, poblaciones distintas,
// o el control no caza).
import { existsSync } from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const [base, despues] = process.argv.slice(2);
if (!base || !despues) { console.log('uso: banco-por-familia.mjs <árbol BASE> <árbol DESPUÉS>'); process.exit(2); }
const ciego = (m) => { console.log(`CIEGO · ${m}`); process.exit(2); };

async function medir(arbol) {
  const lib = path.join(arbol, 'tests/_banco-ia-importador.mjs');
  if (!existsSync(lib) || !existsSync(path.join(arbol, 'dist/modules/system/domain/importadorClientes/motor.js'))) ciego(`falta el banco o el dist en ${arbol}`);
  const banco = await import(pathToFileURL(lib).href);
  const { res } = await banco.medirBanco();
  const out = {};
  for (const v of banco.VARIANTES) for (const id of Object.keys(res[v])) {
    const r = res[v][id];
    out[`${id}/${v}`] = { ...r.cifras, puntosCintaSinDiscrepa: r.detalle.puntosCintaSinDiscrepa, filaCabecera: r.detalle.mapeo.filaCabecera, mapeo: r.detalle.mapeo.columnas.join(',') };
  }
  for (const id of ['H5a', 'H5b', 'H5c', 'H5d']) {
    const f = path.join(arbol, `tests/fixtures/banco-ia-importador/holdout${id.slice(1).toLowerCase()}.mjs`);
    if (!existsSync(f)) ciego(`falta ${f}`);
    const mod = await import(pathToFileURL(f).href);
    const juego = { id, bytes: Buffer.from(mod.H_CSV, 'utf8'), esperado: mod.H_ESPERADO };
    for (const v of banco.VARIANTES) {
      const { cifras: c, detalle } = await banco.medirJuego(juego, v, { columnas: [], filaCabeceraV4: null });
      out[`${id}/${v}`] = { total: c.total, puntos0: c.puntos0, sobrantes0: c.sobrantes0, perdidasEnSilencio0: c.perdidasEnSilencio0, puntos1: c.puntos1, sobrantes1: c.sobrantes1, filaCabecera: detalle.mapeo.filaCabecera, mapeo: detalle.mapeo.columnas.join(',') };
    }
  }
  return out;
}

function comparar(a, b, decir = () => {}) {
  if (JSON.stringify(Object.keys(a)) !== JSON.stringify(Object.keys(b))) return null;
  const t = { cifras: 0, mejoran: 0, empeoran: 0, iguales: 0, otros: 0 };
  for (const k of Object.keys(a)) for (const c of Object.keys(a[k])) {
    const x = a[k][c], y = b[k][c];
    if (typeof x !== 'number') { if (x !== y) { t.otros++; decir(`${k} ${c}: ${x} → ${y}`); } continue; }
    t.cifras++;
    if (x === y) { t.iguales++; continue; }
    const malo = /sobrantes|perdidas|ediciones/.test(c) ? y > x : y < x;
    if (malo) t.empeoran++; else t.mejoran++;
    decir(`${k} ${c}: ${x} → ${y} ${malo ? 'EMPEORA' : 'mejora'}`);
  }
  return t;
}

const A = await medir(base);
const B = await medir(despues);
const k0 = Object.keys(A)[0];
const control = comparar(A, { ...A, [k0]: { ...A[k0], puntos0: A[k0].puntos0 - 1 } });
if (!control || control.empeoran !== 1) ciego('el control positivo (una cifra bajada) no sale «empeora 1»');
const t = comparar(A, B, (l) => console.log(l));
if (!t) ciego('las dos poblaciones no son las mismas (juegos × variantes distintos)');
const conCabecera = Object.values(B).filter((r) => r.filaCabecera != null).length;
console.log(`población ${Object.keys(A).length} juegos × variante (H…H4b ×2 con cinta, H5a…H5d ×2 sin cinta) · ${t.cifras} cifras · mejoran ${t.mejoran} · empeoran ${t.empeoran} · iguales ${t.iguales} · fila de títulos o mapeo distintos ${t.otros}`);
console.log(`fila de títulos encontrada (DESPUÉS): ${conCabecera} de ${Object.keys(B).length} · control positivo: caza 1 de 1`);
process.exit(t.empeoran > 0 ? 1 : 0);
