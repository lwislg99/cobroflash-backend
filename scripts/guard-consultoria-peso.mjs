// scripts/guard-consultoria-peso.mjs — SCRUM-2004 ④ · el peso de /consultoria y de su escena 3D
//
//   node scripts/guard-consultoria-peso.mjs
//   CONSULTORIA_PUBLIC=<otro árbol>/public node scripts/guard-consultoria-peso.mjs
//
// Carga la página como un visitante (con movimiento, recorrida entera y esperada, a 390 y a
// 1440 px: lo que se pide puede depender del ancho) y suma lo que el NAVEGADOR RECIBE, por familias.
// Se juzga lo que VIAJA: cada cuerpo comprimido con gzip -9 aquí mismo (lo ya comprimido —woff2,
// imágenes, modelos binarios— cuenta tal cual). Es una estimación conservadora del tráfico real:
// Railway/Cloudflare sirven brotli, que comprime algo más. El peso sin comprimir se imprime al lado,
// porque es lo que el móvil tiene que PARSEAR.
//
// LOS TECHOS (`TECHOS`) no los elige quien los rompe: están firmados en SCRUM-2004 c.23341. Lo medido y
// quién los mueve, junto a su declaración en `_banco-consultoria.mjs`.
//
// La ESCENA 3D es todo lo que casa `PATRON_3D` (la librería y sus modelos, texturas y
// descompresores). Lo de TERCEROS que no está declarado en `_banco-consultoria.mjs` se corta y es
// HALLAZGO aquí: no se puede pesar lo que no se deja llegar, y además saca la IP del visitante a un
// tercero sin decirlo (SCRUM-1234).
//
// CONTROL: dos sondas INDEPENDIENTES de lo propio —lo que el servidor del banco sirvió y lo que el
// navegador dice haber recibido— tienen que dar el mismo conjunto de rutas y los mismos bytes. Si
// discrepan, el contador no es de fiar y el guard NO SUPO MEDIR. Si un tercero declarado no llega,
// tampoco. Salidas: 0 · 1 hallazgo · 2 no supe medir · 3 no arranca · 4 sin servidor.
import path from 'node:path';
import zlib from 'node:zlib';
import { createRequire } from 'node:module';
import { lanzarNavegador } from './_navegador.mjs';
import { veredictoDe } from './_hallazgos-y-ciegos.mjs';
import { RAIZ, ANCHOS, ARGS_WEBGL, TECHOS, PATRON_3D, publicoDe, servir, abrir, recorrer, pausa } from './_banco-consultoria.mjs';

// El catálogo del meta-guard (SCRUM-1798c): cada mutación tiene que hacer salir 1 a este guard con una
// línea que diga `cae`. Las corre también, sobre una COPIA, docs/master/evidencias/SCRUM-2004/mutar.mjs.
export const MUTACIONES_QUE_ME_TUMBAN = [
  {
    // la imagen del cerebro, pedida dos veces
    fichero: 'public/consultoria/index.html',
    de: '<script src="/consultoria/consultoria.js"></script>',
    a: '<script src="/consultoria/consultoria.js"></script><img src="/consultoria/cerebro-1120.webp?v=2004" alt="">',
    cae: 'pasa de su techo',
  },
  {
    // una imagen de 228 KB que no es de la escena
    fichero: 'public/consultoria/index.html',
    de: '<script src="/consultoria/consultoria.js"></script>',
    a: '<script src="/consultoria/consultoria.js"></script><img src="/img/og.png" alt="">',
    cae: '🔴 el total (',
  },
  {
    // un script de un tercero NO declarado
    fichero: 'public/consultoria/index.html',
    de: '<script src="/consultoria/consultoria.js"></script>',
    a: '<script src="/consultoria/consultoria.js"></script><script src="https://unpkg.com/nada-2004@1.0.0/nada.js"></script>',
    cae: 'pide a terceros NO declarados',
  },
];

const puppeteer = createRequire(path.join(RAIZ, 'package.json'))('puppeteer-core');

// `TECHOS` y `PATRON_3D` viven en el banco para que la tanda los lea sin arrancar este guard.
const YA_COMPRIMIDO = /\.(woff2?|png|jpe?g|webp|avif|gif|glb|ktx2|basis|drc|mp4|webm)(\?|$)/i;

const familiaDe = (url, tipo) => {
  if (PATRON_3D.test(url)) return 'escena 3D';
  if (tipo === 'document') return 'html';
  if (tipo === 'stylesheet') return 'css';
  if (tipo === 'script') return 'js';
  if (tipo === 'font') return 'fuentes';
  if (tipo === 'image') return 'imágenes';
  if (tipo === 'media') return 'vídeo/audio';
  return 'otros';
};
const kb = (b) => (b / 1024).toFixed(1).replace('.', ',') + ' KB';

const hallazgos = [];
const ciegos = [];
const nav = await lanzarNavegador(puppeteer, { args: [...ARGS_WEBGL] });
console.log('SCRUM-2004 ④ · peso de /consultoria y de su escena 3D');
console.log(`  página medida: ${publicoDe()}${path.sep}consultoria`);
console.log(`  techos (lo que viaja, gzip -9): total ${kb(TECHOS.total)} · escena 3D ${kb(TECHOS.escena3d)}`);

for (const ancho of ANCHOS) {
  const s = await servir({});
  const { page, red } = await abrir(nav, s.base, { ancho });
  await recorrer(page); await pausa(4500);
  // Las respuestas sin cuerpo legible (redirecciones, 304) no se pueden pesar: se dicen.
  const respuestas = red.respuestas.filter((r) => r.status !== 204);
  const sinPeso = respuestas.filter((r) => r.bytes === null);
  const cuerpos = [];
  for (const r of respuestas.filter((x) => x.bytes !== null)) {
    const viaja = r.bytes && !YA_COMPRIMIDO.test(r.url) ? zlib.gzipSync(r.cuerpo, { level: 9 }).length : r.bytes;
    cuerpos.push({ ...r, viaja, familia: familiaDe(r.url, r.tipo) });
  }
  await page.close();

  // CONTROL: lo propio, contado por el servidor y por el navegador, tiene que coincidir.
  const propiosNav = new Map();
  for (const c of cuerpos) if (c.url.startsWith(s.base) && c.status === 200) { let p = c.url.slice(s.base.length).split(/[?#]/)[0]; if (p.endsWith('/')) p += 'index.html'; propiosNav.set(p, (propiosNav.get(p) || 0) + c.bytes); }
  const propiosSrv = new Map();
  for (const x of s.servidos) propiosSrv.set(x.ruta, (propiosSrv.get(x.ruta) || 0) + x.bytes);
  const discrepan = [...new Set([...propiosNav.keys(), ...propiosSrv.keys()])]
    .filter((p) => !propiosNav.has(p) || !propiosSrv.has(p) || propiosSrv.get(p) !== propiosNav.get(p));
  await s.cerrar();
  if (!propiosNav.has('/consultoria/index.html')) { console.log(`  ⬜ ${ancho} px: el navegador no dice haber recibido el HTML de la página`); ciegos.push(`${ancho} sin html`); }
  if (discrepan.length) { console.log(`  ⬜ ${ancho} px: servidor y navegador no cuentan lo mismo en: ${discrepan.join(', ')}`); ciegos.push(`${ancho} sondas`); }
  if (red.fallidos.length) { console.log(`  ⬜ ${ancho} px: no llegó ${red.fallidos.map((f) => f.url + ' (' + f.error + ')').join(', ')} — su peso no está medido`); ciegos.push(`${ancho} red`); }
  if (sinPeso.length) { console.log(`  ⬜ ${ancho} px: ${sinPeso.length} respuesta(s) sin cuerpo legible: ${sinPeso.map((r) => r.url).join(', ')}`); ciegos.push(`${ancho} sin peso`); }

  const fam = new Map();
  for (const c of cuerpos) { const f = fam.get(c.familia) || { crudo: 0, viaja: 0, n: 0 }; f.crudo += c.bytes; f.viaja += c.viaja; f.n += 1; fam.set(c.familia, f); }
  const total = cuerpos.reduce((a, c) => a + c.viaja, 0);
  const crudo = cuerpos.reduce((a, c) => a + c.bytes, 0);
  const e3d = fam.get('escena 3D') || { crudo: 0, viaja: 0, n: 0 };
  console.log(`  ${ancho} px · ${cuerpos.length} respuestas · viaja ${kb(total)} (sin comprimir ${kb(crudo)})`);
  for (const [k, f] of [...fam].sort((a, b) => b[1].viaja - a[1].viaja)) console.log(`        ${k.padEnd(12)} ${String(f.n).padStart(2)} · viaja ${kb(f.viaja).padStart(10)} · sin comprimir ${kb(f.crudo)}`);
  if (total > TECHOS.total) { console.log(`        🔴 el total (${kb(total)}) pasa del techo (${kb(TECHOS.total)})`); hallazgos.push(`${ancho} total`); }
  if (e3d.viaja > TECHOS.escena3d) { console.log(`        🔴 la escena 3D (${kb(e3d.viaja)}) pasa de su techo (${kb(TECHOS.escena3d)})`); hallazgos.push(`${ancho} 3D`); }
  // Sin escena que pesar, su techo no guarda nada: si la escena cambia de fichero, hay que decirlo en PATRON_3D.
  if (e3d.n === 0) { console.log('        ⬜ nada casa PATRON_3D: la escena 3D no se ha pesado'); ciegos.push(`${ancho} sin escena`); }
  if (red.cortados.length) { console.log(`        🔴 pide a terceros NO declarados (cortados, sin pesar): ${red.cortados.join(', ')}`); hallazgos.push(`${ancho} terceros`); }
}

const v = veredictoDe({ hallazgos, ciegos });
console.log(v.linea);
await nav.close();
process.exit(v.codigo);
