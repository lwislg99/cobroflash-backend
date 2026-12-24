// docs/master/evidencias/SCRUM-2004/mutar.mjs — ⑤ cada guard de /consultoria, visto EN ROJO
//
//   node docs/master/evidencias/SCRUM-2004/mutar.mjs [texto|pantalla|sin-movimiento|peso ...]
//
// NO TOCA EL ÁRBOL. Copia `public/consultoria` y `public/fonts` a un temporal FUERA del repo, aplica
// cada mutación a la COPIA y corre el guard con `CONSULTORIA_PUBLIC=<copia>`. Por eso no hace falta
// el baile de commit/restore de A23 (#9-#11): lo que se muta nunca es un fichero de git. Al acabar,
// comprueba que `git status --porcelain` sigue igual que al empezar.
//
// Cada fila tiene BASE: primero el guard sobre la copia SIN mutar (tiene que salir 0) y luego cada
// mutación (tiene que salir 1, hallazgo; un 2 es «no supe medir» y NO cuenta como muerta). Cada
// cambio exige que su texto de partida aparezca EXACTAMENTE una vez: una mutación que no se aplicó
// se lee igual que un guard que no ve, y aquí aborta con su nombre.
//
// La base de `pantalla` lleva una CURA: la v1 de `main` ya da objetivos táctiles cortos (es el
// hallazgo que se le pasa a la v2), y una mutación sobre una base roja no demuestra nada. La cura
// (CSS añadido a la copia) se prueba verde primero; las mutaciones van encima.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..', '..');
const git = (...a) => spawnSync('git', a, { cwd: RAIZ, encoding: 'utf8' }).stdout;
const estadoInicial = git('status', '--porcelain');

const CURA_TACTIL = `
/* cura de la copia (SCRUM-2004 mutar.mjs): base verde para ② */
nav a { display: inline-flex; align-items: center; min-height: 36px; }
nav .mini { min-height: 44px; box-sizing: border-box; }
.lnk { display: inline-flex; align-items: center; min-height: 44px; }
.ofi-etis button { min-height: 44px; }
`;
const css = (extra) => ({ fichero: 'consultoria/consultoria.css', de: null, a: extra });

/** guard → { base: [cambios], mutaciones: [{ nombre, cambios, extra? }] } */
const PLAN = {
  texto: {
    base: [],
    mutaciones: [
      { nombre: 'una palabra cambiada en un titular (Cinco → Seis)', cambios: [{ fichero: 'consultoria/index.html', de: '<h2>Cinco fases, cada una con entregable.</h2>', a: '<h2>Seis fases, cada una con entregable.</h2>' }] },
      { nombre: 'un «No» borrado dentro de un nodo', cambios: [{ fichero: 'consultoria/index.html', de: '<p class="p">No empezamos por la tecnología:', a: '<p class="p">Empezamos por la tecnología:' }] },
      { nombre: 'una palabra cambiada en lo que pinta el JS al pulsar «Compras»', cambios: [{ fichero: 'consultoria/consultoria.js', de: "lec: 'tickets perdidos ·", a: "lec: 'tickets extraviados ·" }] },
      { nombre: 'un aria-label cambiado', cambios: [{ fichero: 'consultoria/index.html', de: 'aria-label="Maqueta 3D de una empresa:', a: 'aria-label="Maqueta 3D interactiva de una empresa:' }] },
      { nombre: 'el aviso oculto del formulario cambiado', cambios: [{ fichero: 'consultoria/index.html', de: 'Formulario en marcha esta misma semana.', a: 'Formulario listo hoy mismo.' }] },
    ],
  },
  pantalla: {
    base: [css(CURA_TACTIL)],
    mutaciones: [
      { nombre: '(a) desborde: el texto de apoyo con 600 px de ancho mínimo', cambios: [css('.apoyo { min-width: 600px; }')] },
      { nombre: '(b) táctil: los botones de la maqueta a 30 px', cambios: [css('.ofi-etis button { min-height: 30px !important; height: 30px; padding: 0 16px; }')] },
      { nombre: '(c) contraste: el texto de apoyo de las secciones en #3A3A40', cambios: [css('.p { color: #3A3A40; }')] },
    ],
  },
  'sin-movimiento': {
    base: [],
    mutaciones: [
      { nombre: '(a) el bucle de la escena del héroe deja de mirar reduce', cambios: [{ fichero: 'consultoria/consultoria.js', de: 'if (!reduce) requestAnimationFrame(marco);', a: 'requestAnimationFrame(marco);' }] },
      { nombre: '(a) una animación CSS fuera del @media de movimiento', cambios: [css('@keyframes g2004m { to { opacity: .6; } } .kick { animation: g2004m 1s infinite alternate; }')] },
      { nombre: '(b) las secciones a opacidad 0,2 para todos', cambios: [css('.sec { opacity: 0.2 !important; }')] },
      { nombre: '(b) la maqueta no se pinta con reduce', cambios: [{ fichero: 'consultoria/consultoria.js', de: 'if (reduce) { marco3(16); }', a: 'if (reduce) { }' }] },
    ],
  },
  peso: {
    base: [],
    mutaciones: [
      { nombre: 'un JS propio de 900 KB', cambios: [{ fichero: 'consultoria/index.html', de: '<script src="/consultoria/consultoria.js"></script>', a: '<script src="/consultoria/consultoria.js"></script><script src="/consultoria/pesado.js"></script>' }],
        extra: (dir) => fs.writeFileSync(path.join(dir, 'consultoria', 'pesado.js'), '/*' + crypto.randomBytes(675 * 1024).toString('base64') + '*/') },
      { nombre: 'un modelo 3D de 300 KB', cambios: [{ fichero: 'consultoria/index.html', de: '<script src="/consultoria/consultoria.js"></script>', a: '<script src="/consultoria/consultoria.js"></script><img src="/consultoria/modelo.glb" alt="">' }],
        extra: (dir) => fs.writeFileSync(path.join(dir, 'consultoria', 'modelo.glb'), crypto.randomBytes(300 * 1024)) },
      { nombre: 'un script de un tercero NO declarado', cambios: [{ fichero: 'consultoria/index.html', de: '<script src="/consultoria/consultoria.js"></script>', a: '<script src="/consultoria/consultoria.js"></script><script src="https://unpkg.com/nada-2004@1.0.0/nada.js"></script>' }] },
    ],
  },
};

function copia() {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'scrum2004-'));
  for (const sub of ['consultoria', 'fonts']) fs.cpSync(path.join(RAIZ, 'public', sub), path.join(d, sub), { recursive: true });
  return d;
}

function aplicar(dir, cambios) {
  for (const c of cambios) {
    const f = path.join(dir, c.fichero);
    const antes = fs.readFileSync(f, 'utf8');
    let despues;
    if (c.de === null) despues = antes + '\n' + c.a + '\n';
    else {
      const veces = antes.split(c.de).length - 1;
      if (veces !== 1) throw new Error(`MUTACIÓN NO APLICADA: «${c.de.slice(0, 50)}» aparece ${veces} veces en ${c.fichero}`);
      despues = antes.replace(c.de, c.a);
    }
    if (despues === antes) throw new Error('MUTACIÓN NO APLICADA: el fichero no cambió');
    fs.writeFileSync(f, despues);
  }
}

function correr(guard, dir) {
  const r = spawnSync(process.execPath, [path.join(RAIZ, 'scripts', `guard-consultoria-${guard}.mjs`)], {
    cwd: RAIZ, encoding: 'utf8', env: { ...process.env, CONSULTORIA_PUBLIC: dir, FORCE_COLOR: '' }, timeout: 600000,
  });
  const v = (r.stdout.split('\n').filter((l) => l.includes('⟦veredicto⟧')).pop() || '(sin veredicto)').trim();
  const rojos = r.stdout.split('\n').filter((l) => /🔴|⬜/.test(l)).map((l) => l.trim()).slice(0, 4);
  return { codigo: r.status, v, rojos };
}

const pedidos = process.argv.slice(2).length ? process.argv.slice(2) : Object.keys(PLAN);
const filas = [];
for (const g of pedidos) {
  const plan = PLAN[g];
  const dBase = copia();
  aplicar(dBase, plan.base);
  const base = correr(g, dBase);
  fs.rmSync(dBase, { recursive: true, force: true });
  console.log(`\n══ ${g} · BASE ${plan.base.length ? '(con su cura)' : '(sin mutar)'} → salida ${base.codigo} · ${base.v}`);
  for (const l of base.rojos) console.log('     ' + l);
  filas.push({ guard: g, mutacion: 'BASE', codigo: base.codigo, ok: base.codigo === 0 });
  for (const m of plan.mutaciones) {
    const d = copia();
    aplicar(d, plan.base);
    aplicar(d, m.cambios);
    if (m.extra) m.extra(d);
    const r = correr(g, d);
    fs.rmSync(d, { recursive: true, force: true });
    const muere = r.codigo === 1;
    console.log(`   ${muere ? 'MUERE ✔' : 'VIVE 🔴'}  ${m.nombre} → salida ${r.codigo} · ${r.v}`);
    for (const l of r.rojos) console.log('        ' + l);
    filas.push({ guard: g, mutacion: m.nombre, codigo: r.codigo, ok: muere });
  }
}
const intacto = git('status', '--porcelain') === estadoInicial;
const bases = filas.filter((f) => f.mutacion === 'BASE');
const muts = filas.filter((f) => f.mutacion !== 'BASE');
console.log(`\nRESUMEN · bases verdes ${bases.filter((f) => f.ok).length}/${bases.length} · mutaciones que MUEREN ${muts.filter((f) => f.ok).length}/${muts.length} · árbol de git intacto: ${intacto ? 'sí' : '🔴 NO'}`);
process.exit(bases.every((f) => f.ok) && muts.every((f) => f.ok) && intacto ? 0 : 1);
