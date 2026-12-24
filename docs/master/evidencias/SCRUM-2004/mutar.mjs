// docs/master/evidencias/SCRUM-2004/mutar.mjs — ⑤ cada guard de /consultoria, visto EN ROJO
//
//   node docs/master/evidencias/SCRUM-2004/mutar.mjs [texto|pantalla|sin-movimiento|peso ...] [--solo=<expresión>]
//
// Escrito para la página del 24-dic-2026 (la v3). `--solo` elige mutaciones por nombre; la BASE corre siempre.
//
// NO TOCA EL ÁRBOL. Copia `public/consultoria`, `public/fonts` y `public/webs-publicas.css` a un temporal FUERA del repo, aplica
// cada mutación a la COPIA y corre el guard con `CONSULTORIA_PUBLIC=<copia>`. Por eso no hace falta
// el baile de commit/restore de A23 (#9-#11): lo que se muta nunca es un fichero de git. Al acabar,
// comprueba que `git status --porcelain` sigue igual que al empezar.
//
// Cada fila tiene BASE: primero el guard sobre la copia SIN mutar (tiene que salir 0) y luego cada
// mutación (tiene que salir 1, hallazgo; un 2 es «no supe medir» y NO cuenta como muerta). Cada
// cambio exige que su texto de partida aparezca EXACTAMENTE una vez: una mutación que no se aplicó
// se lee igual que un guard que no ve, y aquí aborta con su nombre.
//
// La base de `pantalla` lleva una CURA mientras «YaQu ERP» reciba el toque en 43,6 px (lo arregla la S2):
// una mutación sobre una base roja no demuestra nada. Cuando la página dé verde sola, la cura se quita.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..', '..');
const git = (...a) => spawnSync('git', a, { cwd: RAIZ, encoding: 'utf8' }).stdout;
const estadoInicial = git('status', '--porcelain');

const CURA_TACTIL = '.erp-nombre { display: inline-block; padding-block: 8px; }';
const css = (extra) => ({ fichero: 'consultoria/consultoria.css', de: null, a: extra });
const JS = 'consultoria/consultoria.js', HTML = 'consultoria/index.html';
const GUION = '<script src="/consultoria/consultoria.js"></script>';
const REDUCE = (regla) => css('@media (prefers-reduced-motion: reduce) { ' + regla + ' }');

/** guard → { base: [cambios], mutaciones: [{ nombre, cambios, extra? }] } */
const PLAN = {
  texto: {
    base: [],
    mutaciones: [
      { nombre: 'una palabra cambiada en un titular (Cinco → Seis)', cambios: [{ fichero: HTML, de: '<h2>Cinco pasos, de mirar', a: '<h2>Seis pasos, de mirar' }] },
      { nombre: 'un «No» borrado dentro de un nodo', cambios: [{ fichero: HTML, de: '<p class="p">No empezamos por la tecnología:', a: '<p class="p">Empezamos por la tecnología:' }] },
      { nombre: 'una palabra cambiada en lo que pinta el JS al elegir «Compras»', cambios: [{ fichero: JS, de: "antes: 'tickets perdidos ·", a: "antes: 'tickets extraviados ·" }] },
      { nombre: 'una palabra cambiada en el botón de una demo', cambios: [{ fichero: 'consultoria/casos.js', de: "b.textContent = 'Leer otra vez'", a: "b.textContent = 'Releer ahora'" }] },
      { nombre: 'un aria-label cambiado', cambios: [{ fichero: HTML, de: '<nav aria-label="Secciones">', a: '<nav aria-label="Apartados">' }] },
      { nombre: 'aviso del formulario: datos no válidos', cambios: [{ fichero: JS, de: 'Revisa el formulario: falta algún dato', a: 'Repasa el formulario: falta algún dato' }] },
      { nombre: 'aviso del formulario: recibido', cambios: [{ fichero: JS, de: "'Recibido. Te escribimos o te llamamos", a: "'Recibido. Te contestamos hoy mismo o te llamamos" }] },
      { nombre: 'aviso del formulario: no entregado', cambios: [{ fichero: JS, de: "'No hemos podido recibir tu caso ahora mismo.", a: "'No hemos sabido recibir tu caso ahora mismo." }] },
    ],
  },
  pantalla: {
    base: [css(CURA_TACTIL)],
    mutaciones: [
      { nombre: '(a) desborde: la frase del héroe con 600 px de ancho mínimo', cambios: [css('.frase { min-width: 600px; }')] },
      { nombre: '(b) táctil: los botones de los departamentos a 30 px', cambios: [css('.ofi-deps button { min-height: 30px !important; height: 30px; padding-block: 0 !important; }')] },
      { nombre: '(c) contraste: el texto de apoyo de las secciones en #3A3A40', cambios: [css('.p { color: #3A3A40 !important; }')] },
    ],
  },
  'sin-movimiento': {
    base: [],
    mutaciones: [
      { nombre: '(a) el bucle de la escena deja de mirar reduce', cambios: [{ fichero: JS, de: 'if (!marcoVivo && !reduce) {', a: 'if (!marcoVivo) {' }, { fichero: JS, de: "    if (reduce) {\n      var pendiente = false;", a: "    if (false) {\n      var pendiente = false;" }] },
      { nombre: '(a) una animación CSS fuera del @media de movimiento', cambios: [css('@keyframes g2004m { to { opacity: .6; } } .kick { animation: g2004m 1s infinite alternate !important; }')] },
      { nombre: '(b) los textos de apoyo, a opacidad 0,2 solo sin movimiento', cambios: [REDUCE('.p { opacity: .2 !important; }')] },
      { nombre: '(b) un lienzo no decorativo que se queda vacío', cambios: [{ fichero: HTML, de: '<ul class="cifras"', a: '<canvas id="g2004-vacio" width="300" height="150"></canvas><ul class="cifras"' }] },
    ],
  },
  peso: {
    base: [],
    mutaciones: [
      { nombre: 'un JS propio de 900 KB', cambios: [{ fichero: HTML, de: GUION, a: GUION + '<script src="/consultoria/pesado.js"></script>' }],
        extra: (dir) => fs.writeFileSync(path.join(dir, 'consultoria', 'pesado.js'), '/*' + crypto.randomBytes(675 * 1024).toString('base64') + '*/') },
      { nombre: 'un modelo 3D de 300 KB', cambios: [{ fichero: HTML, de: GUION, a: GUION + '<img src="/consultoria/modelo.glb" alt="">' }],
        extra: (dir) => fs.writeFileSync(path.join(dir, 'consultoria', 'modelo.glb'), crypto.randomBytes(300 * 1024)) },
      { nombre: 'un script de un tercero NO declarado', cambios: [{ fichero: HTML, de: GUION, a: GUION + '<script src="https://unpkg.com/nada-2004@1.0.0/nada.js"></script>' }] },
    ],
  },
};

function copia() {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'scrum2004-'));
  for (const sub of ['consultoria', 'fonts']) fs.cpSync(path.join(RAIZ, 'public', sub), path.join(d, sub), { recursive: true });
  fs.copyFileSync(path.join(RAIZ, 'public', 'webs-publicas.css'), path.join(d, 'webs-publicas.css'));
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

const SOLO = (process.argv.find((x) => x.startsWith('--solo=')) || '').slice(7);
const nombrados = process.argv.slice(2).filter((x) => !x.startsWith('--'));
const pedidos = nombrados.length ? nombrados : Object.keys(PLAN);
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
  for (const m of plan.mutaciones.filter((x) => !SOLO || new RegExp(SOLO, 'i').test(x.nombre))) {
    const d = copia();
    aplicar(d, plan.base);
    aplicar(d, m.cambios);
    if (m.extra) m.extra(d);
    const r = correr(g, d);
    fs.rmSync(d, { recursive: true, force: true });
    const muere = r.codigo === 1;
    console.log(`   ${new Date().toISOString().slice(11, 19)}Z ${muere ? 'MUERE ✔' : 'VIVE 🔴'}  ${m.nombre} → salida ${r.codigo} · ${r.v}`);
    for (const l of r.rojos) console.log('        ' + l);
    filas.push({ guard: g, mutacion: m.nombre, codigo: r.codigo, ok: muere });
  }
}
const intacto = git('status', '--porcelain') === estadoInicial;
const bases = filas.filter((f) => f.mutacion === 'BASE');
const muts = filas.filter((f) => f.mutacion !== 'BASE');
console.log(`\nRESUMEN · bases verdes ${bases.filter((f) => f.ok).length}/${bases.length} · mutaciones que MUEREN ${muts.filter((f) => f.ok).length}/${muts.length} · árbol de git intacto: ${intacto ? 'sí' : '🔴 NO'}`);
process.exit(bases.every((f) => f.ok) && muts.every((f) => f.ok) && intacto ? 0 : 1);
