// tests/scrum2057-demo-erp-proximamente.test.mjs — SCRUM-2057 (y 2057b)
//
// «YaQu por dentro», la segunda sección de la portada (`public/index.html`, #dentro). Desde SCRUM-2057b es una RÉPLICA
// del panel (petición del fundador, tarjeta subida-dentro-2057, 14-dic 14:36:31Z): la barra lateral son las pestañas y
// cada pantalla su panel. Lo que hace YaQu va en bloques marcados `data-cap="…"` dentro de las pantallas, y la condición
// del orquestador sigue en pie: lo que no está en `main` lleva «Próximamente», pegado a su bloque.
//
//   ① cada pantalla de la réplica es una vista que EXISTE en el panel real (su `data-view` en public/dashboard/index.html),
//     salvo las declaradas como propias de la demo; y cada bloque `data-cap` está declarado aquí con la PRUEBA de su
//     estado: si es real, el símbolo del código que lo hace; si es «Próximamente», lo que hoy lo impide.
//   ② un bloque que no está en main conserva su «Próximamente» (y uno real no lo lleva).
//   ③ y en las dos direcciones: si lo que lo impedía desaparece del código, esto cae para que se quite el sello
//     a sabiendas (y no se quede «Próximamente» algo que ya funciona, ni al revés).
//   ④ es una réplica de verdad: las clases que copia del panel existen en public/dashboard/css/styles.css, y los
//     rótulos de los botones dibujados son los del panel.
//   ⑤ ni cobros, ni facturas, ni Hacienda (reglas 17, 24 y 26).
//   ⑥ el patrón ARIA del menú (tablist), en el marcado.
//
// ⚠️ NO mide el aspecto ni el teclado en un navegador: eso es el banco de docs/master/SCRUM-2057.md y los guards de
// navegador (contraste, toque, a11y, CLS).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const leer = (rel) => fs.readFileSync(path.join(RAIZ, rel), 'utf8');

// Las del meta-guard (`scripts/meta-guard-mutaciones.mjs`).
export const MUTACIONES_QUE_ME_TUMBAN = [
  {
    // El ticket leído por la IA pierde su sello: se leería como algo que ya funciona.
    fichero: 'public/index.html',
    de: '<h4 class="rp-h4">Escanea el ticket de un gasto</h4><span class="pronto">Próximamente</span>',
    a: '<h4 class="rp-h4">Escanea el ticket de un gasto</h4>',
    cae: 'SCRUM-2057 · ② lo que no está en main lleva «Próximamente» en su bloque',
  },
  {
    // La IA que propone las líneas pierde su sello dentro de una pantalla que sí es real.
    fichero: 'public/index.html',
    de: 'Le cuentas el trabajo a la IA y te propone las líneas. <span class="pronto">Próximamente</span>',
    a: 'Le cuentas el trabajo a la IA y te propone las líneas.',
    cae: 'SCRUM-2057 · ② lo que no está en main lleva «Próximamente» en su bloque',
  },
  {
    // Una pantalla que el panel no tiene se cuela como si lo fuera.
    fichero: 'public/index.html',
    de: 'role="tab" id="dt-gastos" aria-controls="dp-gastos"',
    a: 'role="tab" id="dt-informes" aria-controls="dp-gastos"',
    cae: 'SCRUM-2057 · ① cada pantalla es una vista del panel real y cada bloque está declarado con su prueba',
  },
];

const SELLO = '<span class="pronto">Próximamente</span>';

// Las pantallas de la réplica → la vista del panel real que copian (`data-view` en public/dashboard/index.html).
// `null` = pantalla propia de la demo, que el panel no tiene como tal: TODO lo que lleva dentro va en bloques declarados.
const PANTALLAS = {
  inicio: 'home', trabajos: 'jobs', presupuestos: 'quotes-list', clientes: 'customers', productos: 'products',
  gastos: 'expenses', importar: null,
};

// [fichero, texto que tiene que estar] · medido contra origin/main 5d87759a1 el 14-dic-2026.
const CAPACIDADES = {
  presupuesto: {
    enMain: true,
    prueba: [['src/modules/products/app/routes/products.routes.ts', "router.get('/'"],
      ['src/modules/quotes/app/routes/quotes.routes.ts', 'signatureUrl']],
  },
  whatsapp: {
    enMain: true,
    prueba: [['src/integrations/whatsapp.ts', 'export async function sendWhatsAppTemplate'],
      ['src/modules/quotes/app/routes/quotes.routes.ts', 'signatureUrl'],
      ['src/modules/quotes/domain/reminder.service.ts', 'sendPendingReminders']],
  },
  importar: {
    enMain: true,
    prueba: [['src/modules/system/app/routes/customersAdmin.routes.ts', "router.post('/import/analizar'"],
      ['src/modules/system/app/routes/customersAdmin.routes.ts', "router.post('/import/lote/:lote/deshacer'"],
      ['src/modules/system/domain/importadorClientes/motor.ts', "origen: 'csv' | 'xlsx'"]],
  },
  catalogo: {
    enMain: true,
    prueba: [['src/modules/products/app/routes/products.routes.ts', "router.post('/import'"]],
  },
  trabajos: {
    enMain: true,
    prueba: [['src/modules/jobs/app/routes/jobs.routes.ts', 'scheduledAt'],
      ['src/modules/jobs/app/routes/partes.routes.ts', "router.post('/:id/fotos'"],
      ['src/modules/jobs/app/routes/partes.routes.ts', "router.post('/:id/firmar'"]],
  },
  margen: {
    enMain: true,
    prueba: [['src/modules/expenses/app/routes/expenses.routes.ts', "router.get('/margin/:quoteId'"]],
  },
  ticket: {
    enMain: false,
    // La IA que lee el ticket: la puerta de Gemini está cerrada (SCRUM-1919) y la tarea propia no tiene banco.
    // (Guardar la foto con el gasto SÍ está: `receiptData` en expenses.routes.ts, y el bloque lo dice.)
    impide: [['src/integrations/gemini.ts', 'export const PUERTA_GEMINI: { abierta: boolean } = { abierta: false };'],
      ['src/core/cerebro/cerebro.ts', "banco: 'SIN BANCO todavía: lo construye la pieza ② de SCRUM-1987"]],
  },
  dictado: {
    enMain: false,
    impide: [['src/core/cerebro/cerebro.ts', "banco: 'SIN BANCO todavía: lo construye la pieza ② de SCRUM-1996"]],
  },
  erp: {
    enMain: false,
    // Importadores que hay: clientes y productos. De presupuestos y de historial, ninguno (ver ③).
    impide: [],
    sinRuta: [['src/modules/quotes/app/routes/quotes.routes.ts', /router\.post\(['"]\/import/],
      ['src/modules/jobs/app/routes/jobs.routes.ts', /router\.post\(['"]\/import/]],
  },
  'ia-lineas': {
    enMain: false,
    impide: [['src/integrations/gemini.ts', 'export const PUERTA_GEMINI: { abierta: boolean } = { abierta: false };']],
  },
  'ia-columnas': {
    enMain: false,
    impide: [['src/modules/system/app/routes/customersAdmin.routes.ts', 'En producción el cerebro es «ninguno»']],
  },
};

// Las clases del panel que la réplica copia (④). Las suyas propias empiezan por `rp-`, `dentro-` o son `pronto`.
const PROPIAS = /^(rp(-|$)|dentro-|pronto$|active$)/;
// Los botones dibujados: su rótulo tiene que ser el del panel.
const ROTULOS_DEL_PANEL = [
  ['⬆ Importar clientes', 'public/dashboard/js/customersView.js'],
  ['⬆ Importar CSV', 'public/dashboard/js/productsView.js'],
];

const trozo = (html, re, que) => { const m = html.match(re); assert.ok(m, `🔴 CIEGO: no encuentro ${que}`); return m[1]; };
const seccion = () => trozo(leer('public/index.html'), /<section\b[^>]*\bid="dentro"[^>]*>([\s\S]*?)<\/section\s*>/, '#dentro en la portada');
const pestanas = (s) => [...s.matchAll(/<button\b([^>]*\brole="tab"[^>]*)>([\s\S]*?)<\/button\s*>/g)]
  .map((m) => ({ id: (m[1].match(/\bid="dt-([a-z-]+)"/) || [])[1], attrs: m[1], html: m[2] }));
// Un bloque con su atributo: desde la etiqueta que lo abre hasta la que la cierra, contando anidamiento.
function bloques(html, re) {
  const out = [];
  for (const m of html.matchAll(re)) {
    const etiqueta = m[1];
    const abre = new RegExp(`<${etiqueta}\\b|</${etiqueta}\\s*>`, 'g');
    abre.lastIndex = m.index + m[0].length;
    let prof = 1, f;
    while (prof > 0 && (f = abre.exec(html))) prof += f[0].startsWith('</') ? -1 : 1;
    assert.ok(prof === 0, `🔴 CIEGO: un bloque sin cerrar en #dentro (${m[0]})`);
    out.push({ abre: m[0], html: html.slice(m.index, f.index + f[0].length) });
  }
  return out;
}
const panel = (s, id) => {
  const b = bloques(s, new RegExp(`<(div)\\b[^>]*\\bid="dp-${id}"[^>]*>`, 'g'));
  assert.equal(b.length, 1, `🔴 CIEGO: no encuentro la pantalla ${id}`);
  return b[0];
};
const caps = (s) => bloques(s, /<(div|p|section)\b[^>]*\bdata-cap="([a-z-]+)"[^>]*>/g)
  .map((b) => ({ ...b, cap: b.abre.match(/data-cap="([a-z-]+)"/)[1] }));
const limpio = (h) => h.replace(/<[^>]*>/g, ' ').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim();

test('SCRUM-2057 · ① cada pantalla es una vista del panel real y cada bloque está declarado con su prueba', () => {
  const s = seccion();
  const ids = pestanas(s).map((t) => t.id);
  assert.ok(ids.length >= 6, `🔴 CIEGO: sólo leo ${ids.length} pantallas`);
  assert.deepEqual([...ids].sort(), Object.keys(PANTALLAS).sort(),
    '🔴 hay pantallas sin declarar (o declaradas que ya no están). Cada una dice qué vista del panel copia.');
  const panelReal = leer('public/dashboard/index.html');
  for (const [id, vista] of Object.entries(PANTALLAS)) {
    if (vista) assert.ok(panelReal.includes(`data-view="${vista}"`), `🔴 la pantalla «${id}» copia la vista «${vista}», y el panel ya no la tiene`);
  }
  const encontrados = [...new Set(caps(s).map((c) => c.cap))].sort();
  assert.ok(encontrados.length >= 8, `🔴 CIEGO: sólo leo ${encontrados.length} bloques data-cap`);
  assert.deepEqual(encontrados, Object.keys(CAPACIDADES).sort(),
    '🔴 hay bloques sin declarar (o declarados que ya no están). Cada uno necesita su prueba.');
  for (const [id, c] of Object.entries(CAPACIDADES)) {
    if (!c.enMain) continue;
    for (const [f, txt] of c.prueba) {
      assert.ok(leer(f).includes(txt), `🔴 «${id}» se anuncia como real y su prueba ya no está: ${f} · ${txt}`);
    }
  }
  // Una pantalla propia de la demo no tiene más que bloques declarados: nada suelto que se lea como real sin prueba.
  for (const [id, vista] of Object.entries(PANTALLAS)) {
    if (vista) continue;
    let resto = panel(s, id).html;
    for (const c of caps(resto)) resto = resto.replace(c.html, '');
    const suelto = limpio(resto.replace(/<div\b[^>]*\bclass="home-greeting"[^>]*>[\s\S]*?<\/div\s*>/, ''));
    assert.equal(suelto, '', `🔴 la pantalla «${id}» no existe en el panel y lleva texto fuera de un bloque declarado: «${suelto}»`);
  }
});

test('SCRUM-2057 · ② lo que no está en main lleva «Próximamente» en su bloque', () => {
  const s = seccion();
  for (const b of caps(s)) {
    const c = CAPACIDADES[b.cap];
    assert.ok(c, `🔴 bloque sin declarar: ${b.cap}`);
    if (c.enMain) assert.ok(!b.html.includes(SELLO), `🔴 «${b.cap}» está en main y su bloque dice «Próximamente»`);
    else assert.ok(b.html.includes(SELLO), `🔴 «${b.cap}» no está en main y su bloque ha perdido su «Próximamente»`);
  }
  // Ninguna entrada del menú lleva sello: cada pantalla existe; lo que falta va dentro, en su bloque.
  for (const t of pestanas(s)) assert.ok(!t.html.includes(SELLO), `🔴 la entrada «${t.id}» del menú lleva «Próximamente»: el sello va en el bloque`);
  // Y no hay un sello suelto que no sea de un bloque declarado (uno que se colara sin su prueba).
  const sellos = (s.match(/<span\b[^>]*\bclass="pronto"[^>]*>/g) || []).length;
  const deBloques = caps(s).filter((b) => !CAPACIDADES[b.cap].enMain).length;
  assert.equal(sellos, deBloques, `🔴 hay ${sellos} sellos y ${deBloques} bloques «Próximamente»: alguno va suelto`);
});

test('SCRUM-2057 · ③ lo que hace «Próximamente» a un bloque sigue en el código', () => {
  for (const [id, c] of Object.entries(CAPACIDADES)) {
    if (c.enMain) continue;
    for (const [f, txt] of c.impide) {
      assert.ok(leer(f).includes(txt),
        `🔴 «${id}» lleva «Próximamente» porque ${f} decía «${txt}», y ya no lo dice. Si ya funciona, quítale el sello y pásalo a real aquí, con su prueba.`);
    }
    for (const [f, re] of c.sinRuta || []) {
      assert.doesNotMatch(leer(f), re, `🔴 «${id}»: ${f} ya tiene un importador. Mira si ya funciona y quítale el sello a sabiendas.`);
    }
  }
});

test('SCRUM-2057 · ④ es una réplica: las clases y los rótulos son los del panel', () => {
  const s = seccion();
  const rp = bloques(s, /<(div)\b[^>]*\bclass="rp"[^>]*>/g);
  assert.equal(rp.length, 1, '🔴 CIEGO: no encuentro la réplica (.rp) dentro de #dentro');
  const css = leer('public/dashboard/css/styles.css');
  const clases = new Set([...rp[0].html.matchAll(/\bclass="([^"]+)"/g)].flatMap((m) => m[1].split(/\s+/)).filter((c) => c && !PROPIAS.test(c)));
  assert.ok(clases.size >= 25, `🔴 CIEGO: sólo leo ${clases.size} clases del panel en la réplica`);
  for (const c of clases) {
    assert.match(css, new RegExp(`\\.${c.replace(/-/g, '\\-')}(?![\\w-])`), `🔴 la réplica usa «.${c}» y el panel no tiene esa clase: o es propia (rp-…) o no es una copia`);
  }
  for (const [rotulo, f] of ROTULOS_DEL_PANEL) {
    assert.ok(s.includes(rotulo), `🔴 CIEGO: la réplica ya no dibuja «${rotulo}»`);
    assert.ok(leer(f).includes(rotulo), `🔴 «${rotulo}» ya no es el rótulo del panel (${f}): la réplica se ha quedado atrás`);
  }
  assert.ok(s.includes('datos inventados'), '🔴 la ventana ha perdido la marca «datos inventados»');
});

test('SCRUM-2057 · ⑤ ni cobros, ni facturas, ni Hacienda', () => {
  const texto = limpio(seccion());
  assert.ok(texto.length > 500, '🔴 CIEGO: la sección sale casi vacía');
  assert.doesNotMatch(texto, /factur|verifactu|hacienda|aeat|legal/i, '🔴 afirmación fiscal en la demo (reglas 17 y 26)');
  assert.doesNotMatch(texto, /tarjeta|bizum|cobr|pago online|pagar/i, '🔴 la demo habla de cobros (regla 24)');
});

test('SCRUM-2057 · ⑥ el menú sigue el patrón ARIA', () => {
  const s = seccion();
  assert.match(s, /role="tablist"[^>]*aria-label="[^"]+"/, '🔴 el tablist no tiene nombre');
  const ts = pestanas(s);
  const activas = ts.filter((t) => /aria-selected="true"/.test(t.attrs));
  assert.equal(activas.length, 1, '🔴 tiene que haber UNA pantalla activa');
  for (const t of ts) {
    assert.match(t.attrs, new RegExp(`aria-controls="dp-${t.id}"`), `🔴 «${t.id}» no controla su pantalla`);
    const activa = /aria-selected="true"/.test(t.attrs);
    if (!activa) assert.match(t.attrs, /tabindex="-1"/, `🔴 «${t.id}» inactiva y en el orden de tabulación`);
    const cab = panel(s, t.id).abre;
    assert.match(cab, /role="tabpanel"/, `🔴 la pantalla de «${t.id}» no es un tabpanel`);
    assert.match(cab, new RegExp(`aria-labelledby="dt-${t.id}"`), `🔴 la pantalla de «${t.id}» no se nombra con su entrada`);
    assert.equal(/\shidden[\s>]/.test(cab), !activa, `🔴 la pantalla de «${t.id}» no está ${activa ? 'visible' : 'oculta'} al cargar`);
  }
  // el guion que las mueve está enlazado y entiende las flechas
  assert.match(leer('public/index.html'), /<script\b[^>]*\bsrc="\/portada-dentro\.js"[^>]*>/);
  const js = leer('public/portada-dentro.js');
  for (const k of ['ArrowRight', 'ArrowLeft', 'ArrowDown', 'ArrowUp', 'Home', 'End']) assert.ok(js.includes(`'${k}'`), `🔴 el menú no responde a ${k}`);
});
