// scripts/mutar-consultoria.mjs — cada guard de /consultoria, visto EN ROJO
//
//   node scripts/mutar-consultoria.mjs [texto|pantalla|sin-movimiento|peso ...] [--solo=<expresión>]
//
// Las mutaciones salen de `_mutaciones-consultoria.mjs`, y allí está por qué no van en el catálogo del
// meta-guard. Aquí se aplican a una COPIA de `public/` fuera del repo y el guard corre con
// `CONSULTORIA_PUBLIC=<copia>`: el árbol no se toca, y al acabar se comprueba.
//
// Primero la BASE (salida 0) y luego cada mutación (salida 1 y su línea `cae`; un 2 es «no supe medir»).
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { MUTACIONES_DE_CONSULTORIA } from './_mutaciones-consultoria.mjs';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const git = (...a) => spawnSync('git', a, { cwd: RAIZ, encoding: 'utf8' }).stdout;
const estadoInicial = git('status', '--porcelain');
const SOLO = (process.argv.find((x) => x.startsWith('--solo=')) || '').slice(7);
const pedidos = process.argv.slice(2).filter((x) => !x.startsWith('--'));
const catalogo = Object.entries(MUTACIONES_DE_CONSULTORIA)
  .map(([corto, mutaciones]) => ({ corto, mutaciones, guard: `scripts/guard-consultoria-${corto}.mjs` }));
const raros = pedidos.filter((x) => !catalogo.some((c) => c.corto === x));
if (raros.length) { console.log(`CIEGO: no conozco ${raros.join(', ')}; son ${catalogo.map((c) => c.corto).join(', ')}`); process.exit(2); }

function correr(c, m) {
  const copia = fs.mkdtempSync(path.join(os.tmpdir(), 'scrum2004-'));
  try {
    fs.cpSync(path.join(RAIZ, 'public'), path.join(copia, 'public'), { recursive: true });
    if (m) {
      const antes = fs.readFileSync(path.join(RAIZ, m.fichero), 'utf8'); // se lee del árbol y se escribe en la copia
      if (antes.split(m.de).length !== 2) throw new Error(`MUTACIÓN NO APLICADA en ${m.fichero}: «${m.de.slice(0, 60)}»`);
      fs.writeFileSync(path.join(copia, m.fichero), antes.replace(m.de, () => m.a));
    }
    const entorno = { ...process.env, CONSULTORIA_PUBLIC: path.join(copia, 'public') };
    delete entorno.FORCE_COLOR;
    delete entorno.NODE_OPTIONS;
    delete entorno.NODE_TEST_CONTEXT;
    const r = spawnSync(process.execPath, [path.join(RAIZ, c.guard)], {
      cwd: RAIZ, encoding: 'utf8', env: entorno, timeout: 600000,
    });
    const lineas = r.stdout.split('\n');
    return { codigo: r.status, linea: m ? lineas.find((l) => l.includes(m.cae)) : null, rojos: lineas.filter((l) => /🔴|⬜/.test(l)) };
  } finally { fs.rmSync(copia, { recursive: true, force: true }); }
}

let basesMal = 0, vivas = 0, juzgadas = 0;
for (const c of catalogo.filter((x) => !pedidos.length || pedidos.includes(x.corto))) {
  const base = correr(c, null);
  if (base.codigo !== 0) basesMal += 1;
  console.log(`\n${c.corto} · BASE → salida ${base.codigo}${base.codigo ? ' 🔴 ' + base.rojos.join(' | ').slice(0, 400) : ''}`);
  for (const m of c.mutaciones.filter((x) => !SOLO || new RegExp(SOLO, 'i').test(x.a))) {
    const t0 = Date.now();
    const r = correr(c, m);
    const muere = r.codigo === 1 && Boolean(r.linea);
    juzgadas += 1;
    if (!muere) vivas += 1;
    console.log(`  ${muere ? 'MUERE ✔' : 'VIVE 🔴'} ${Math.round((Date.now() - t0) / 1000)} s · «${m.cae.trim()}» → salida ${r.codigo} · ${(r.linea || '(su línea no sale)').trim().slice(0, 170)}`);
  }
}
const intacto = git('status', '--porcelain') === estadoInicial;
console.log(`\nRESUMEN · bases rojas ${basesMal} · mutaciones que MUEREN ${juzgadas - vivas}/${juzgadas} · árbol de git intacto: ${intacto ? 'sí' : '🔴 NO'}`);
process.exit(basesMal || vivas || !juzgadas || !intacto ? 1 : 0);
