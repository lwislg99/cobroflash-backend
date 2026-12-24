// docs/master/evidencias/SCRUM-2004/mutar.mjs — cada guard de /consultoria, visto EN ROJO
//
//   node docs/master/evidencias/SCRUM-2004/mutar.mjs [texto|pantalla|sin-movimiento|peso ...] [--solo=<expresión>]
//
// SIN LISTA PROPIA (SCRUM-1387): las mutaciones son las MUTACIONES_QUE_ME_TUMBAN de cada guard, las mismas
// que juzga el meta-guard. Aquí se aplican a una COPIA de `public/` fuera del repo y el guard corre con
// `CONSULTORIA_PUBLIC=<copia>`: el árbol no se toca, y al acabar se comprueba.
//
// Primero la BASE (salida 0) y luego cada mutación (salida 1 y su línea `cae`; un 2 es «no supe medir»).
//
// La base de `pantalla` lleva una CURA mientras «YaQu ERP» reciba el toque en 43,6 px (lo arregla la S2):
// una mutación sobre una base roja no demuestra nada. Con la página arreglada, la cura se quita.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { censoDeGuardsDeNavegador } from '../../../../scripts/meta-guard-mutaciones.mjs';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..', '..');
const git = (...a) => spawnSync('git', a, { cwd: RAIZ, encoding: 'utf8' }).stdout;
const estadoInicial = git('status', '--porcelain');
const CURA = { pantalla: ['public/consultoria/consultoria.css', '\n.erp-nombre { display: inline-block; padding-block: 8px; }\n'] };
const SOLO = (process.argv.find((x) => x.startsWith('--solo=')) || '').slice(7);
const pedidos = process.argv.slice(2).filter((x) => !x.startsWith('--'));
const catalogo = censoDeGuardsDeNavegador().censo
  .map((c) => ({ ...c, corto: (/guard-consultoria-(.+)\.mjs$/.exec(c.guard) || [])[1] })).filter((c) => c.corto);
if (catalogo.length !== 4) { console.log(`CIEGO: el catálogo da ${catalogo.length} guards de consultoría y son 4`); process.exit(2); }

function correr(c, m) {
  const copia = fs.mkdtempSync(path.join(os.tmpdir(), 'scrum2004-'));
  try {
    fs.cpSync(path.join(RAIZ, 'public'), path.join(copia, 'public'), { recursive: true });
    if (CURA[c.corto]) fs.appendFileSync(path.join(copia, CURA[c.corto][0]), CURA[c.corto][1]);
    if (m) {
      const f = path.join(copia, m.fichero);
      const antes = fs.readFileSync(f, 'utf8');
      if (antes.split(m.de).length !== 2) throw new Error(`MUTACIÓN NO APLICADA en ${m.fichero}: «${m.de.slice(0, 60)}»`);
      fs.writeFileSync(f, antes.replace(m.de, () => m.a));
    }
    const r = spawnSync(process.execPath, [path.join(RAIZ, c.guard)], {
      cwd: RAIZ, encoding: 'utf8', env: { ...process.env, CONSULTORIA_PUBLIC: path.join(copia, 'public'), FORCE_COLOR: '' }, timeout: 600000,
    });
    const lineas = r.stdout.split('\n');
    return { codigo: r.status, linea: m ? lineas.find((l) => l.includes(m.cae)) : null, rojos: lineas.filter((l) => /🔴|⬜/.test(l)) };
  } finally { fs.rmSync(copia, { recursive: true, force: true }); }
}

let basesMal = 0, vivas = 0, juzgadas = 0;
for (const c of catalogo.filter((x) => !pedidos.length || pedidos.includes(x.corto))) {
  const base = correr(c, null);
  if (base.codigo !== 0) basesMal += 1;
  console.log(`\n${c.corto} · BASE${CURA[c.corto] ? ' (con su cura)' : ''} → salida ${base.codigo}${base.codigo ? ' 🔴 ' + base.rojos.join(' | ').slice(0, 400) : ''}`);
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
