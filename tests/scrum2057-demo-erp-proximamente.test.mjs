// tests/scrum2057-demo-erp-proximamente.test.mjs — SCRUM-2057
//
// «YaQu por dentro», la segunda sección de la portada (`public/index.html`, #dentro): una pestaña por cosa que hace
// YaQu por ti. El fundador pidió meter también lo que aún NO tenemos (tarjeta subida-portada-2048, 14-dic 11:50:58Z), y
// el orquestador puso la condición: lo que no está en `main` lleva «Próximamente», en la pestaña Y en la pantalla.
//
//   ① cada pestaña está declarada aquí, con la PRUEBA de su estado: si es real, el símbolo del código que lo hace;
//     si es «Próximamente», lo que hoy lo impide. Una pestaña sin declarar cae.
//   ② una pestaña que no está en main conserva su «Próximamente» en la pestaña y en su panel.
//   ③ y en las dos direcciones: si lo que la impedía desaparece del código, esto cae para que se quite el sello
//     a sabiendas (y no se quede «Próximamente» algo que ya funciona, ni al revés).
//   ④ lo que no está dentro de una pestaña real (la IA que propone líneas, la que reconoce columnas) lleva su sello
//     pegado a la frase.
//   ⑤ ni cobros, ni facturas, ni Hacienda (reglas 17, 24 y 26).
//   ⑥ el patrón ARIA de las pestañas, en el marcado.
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
    // La pestaña del ticket leído por la IA pierde su sello: se leería como algo que ya funciona.
    fichero: 'public/index.html',
    de: '<span class="dt-t">Gastos con la foto del ticket</span><span class="pronto">Próximamente</span>',
    a: '<span class="dt-t">Gastos con la foto del ticket</span>',
    cae: 'SCRUM-2057 · ② lo que no está en main lleva «Próximamente» en la pestaña y en la pantalla',
  },
  {
    // La IA que propone las líneas pierde su sello dentro de una pestaña que sí es real.
    fichero: 'public/index.html',
    de: 'Le cuentas el trabajo a la IA y te propone las líneas. <span class="pronto">Próximamente</span>',
    a: 'Le cuentas el trabajo a la IA y te propone las líneas.',
    cae: 'SCRUM-2057 · ④ lo que falta dentro de una pestaña real lleva su sello pegado a la frase',
  },
];

const SELLO = '<span class="pronto">Próximamente</span>';

// [fichero, texto que tiene que estar] · medido contra origin/main 463fcbf1f el 14-dic-2026.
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
      ['src/modules/products/app/routes/products.routes.ts', "router.post('/import'"]],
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
};

// Lo que falta DENTRO de una pestaña real, con su sello pegado.
const SUBFUNCIONES = [
  { panel: 'presupuesto', frase: 'Le cuentas el trabajo a la IA y te propone las líneas.',
    impide: [['src/integrations/gemini.ts', 'export const PUERTA_GEMINI: { abierta: boolean } = { abierta: false };']] },
  { panel: 'importar', frase: 'La IA reconoce sola qué es cada columna.',
    impide: [['src/modules/system/app/routes/customersAdmin.routes.ts', 'En producción el cerebro es «ninguno»']] },
];

const trozo = (html, re, que) => { const m = html.match(re); assert.ok(m, `🔴 CIEGO: no encuentro ${que}`); return m[1]; };
const seccion = () => trozo(leer('public/index.html'), /<section id="dentro"[^>]*>([\s\S]*?)<\/section>/, '#dentro en la portada');
const pestanas = (s) => [...s.matchAll(/<button role="tab" id="dt-([a-z]+)"([^>]*)>([\s\S]*?)<\/button>/g)]
  .map((m) => ({ id: m[1], attrs: m[2], html: m[3] }));
const panel = (s, id) => trozo(s, new RegExp(`<div class="dentro-panel" role="tabpanel" id="dp-${id}"[^>]*>([\\s\\S]*?)\\n {10}</div>`), `el panel ${id}`);
const limpio = (h) => h.replace(/<[^>]*>/g, ' ').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim();

test('SCRUM-2057 · ① cada pestaña está declarada, con la prueba de su estado', () => {
  const s = seccion();
  const ids = pestanas(s).map((t) => t.id);
  assert.ok(ids.length >= 6, `🔴 CIEGO: sólo leo ${ids.length} pestañas`);
  assert.deepEqual([...ids].sort(), Object.keys(CAPACIDADES).sort(),
    '🔴 hay pestañas sin declarar (o declaradas que ya no están). Cada una necesita su prueba: el símbolo que la hace real o lo que la impide.');
  for (const [id, c] of Object.entries(CAPACIDADES)) {
    if (!c.enMain) continue;
    for (const [f, txt] of c.prueba) {
      assert.ok(leer(f).includes(txt), `🔴 «${id}» se anuncia como real y su prueba ya no está: ${f} · ${txt}`);
    }
  }
});

test('SCRUM-2057 · ② lo que no está en main lleva «Próximamente» en la pestaña y en la pantalla', () => {
  const s = seccion();
  const porId = Object.fromEntries(pestanas(s).map((t) => [t.id, t]));
  for (const [id, c] of Object.entries(CAPACIDADES)) {
    const conSello = porId[id].html.includes(SELLO);
    if (c.enMain) {
      assert.equal(conSello, false, `🔴 «${id}» está en main y su pestaña dice «Próximamente»`);
      continue;
    }
    assert.ok(conSello, `🔴 la pestaña «${id}» no está en main y ha perdido su «Próximamente»`);
    assert.ok(panel(s, id).includes(SELLO), `🔴 el panel de «${id}» no está en main y ha perdido su «Próximamente»`);
  }
});

test('SCRUM-2057 · ③ lo que hace «Próximamente» a una pestaña sigue en el código', () => {
  for (const [id, c] of Object.entries(CAPACIDADES)) {
    if (c.enMain) continue;
    for (const [f, txt] of c.impide) {
      assert.ok(leer(f).includes(txt),
        `🔴 «${id}» lleva «Próximamente» porque ${f} decía «${txt}», y ya no lo dice. Si ya funciona, quítale el sello y pásala a real aquí, con su prueba.`);
    }
    for (const [f, re] of c.sinRuta || []) {
      assert.doesNotMatch(leer(f), re, `🔴 «${id}»: ${f} ya tiene un importador. Mira si ya funciona y quítale el sello a sabiendas.`);
    }
  }
  for (const sf of SUBFUNCIONES) {
    for (const [f, txt] of sf.impide) {
      assert.ok(leer(f).includes(txt), `🔴 «${sf.frase}» lleva «Próximamente» porque ${f} decía «${txt}», y ya no lo dice.`);
    }
  }
});

test('SCRUM-2057 · ④ lo que falta dentro de una pestaña real lleva su sello pegado a la frase', () => {
  const s = seccion();
  for (const sf of SUBFUNCIONES) {
    const p = panel(s, sf.panel);
    const bloque = [...p.matchAll(/<(p|li|div) class="[^"]*con-pronto[^"]*"[^>]*>([\s\S]*?)<\/\1>/g)].map((m) => m[2])
      .find((b) => b.includes(sf.frase));
    assert.ok(bloque, `🔴 en «${sf.panel}» la frase «${sf.frase}» no está, o ya no va en un bloque con sello`);
    assert.ok(bloque.includes(SELLO), `🔴 en «${sf.panel}», «${sf.frase}» ha perdido su «Próximamente»`);
  }
});

test('SCRUM-2057 · ⑤ ni cobros, ni facturas, ni Hacienda', () => {
  const texto = limpio(seccion());
  assert.ok(texto.length > 500, '🔴 CIEGO: la sección sale casi vacía');
  assert.doesNotMatch(texto, /factur|verifactu|hacienda|aeat|legal/i, '🔴 afirmación fiscal en la demo (reglas 17 y 26)');
  assert.doesNotMatch(texto, /tarjeta|bizum|cobr|pago online|pagar/i, '🔴 la demo habla de cobros (regla 24)');
});

test('SCRUM-2057 · ⑥ las pestañas siguen el patrón ARIA', () => {
  const s = seccion();
  assert.match(s, /role="tablist" aria-label="[^"]+"/, '🔴 el tablist no tiene nombre');
  const ts = pestanas(s);
  const activas = ts.filter((t) => /aria-selected="true"/.test(t.attrs));
  assert.equal(activas.length, 1, '🔴 tiene que haber UNA pestaña activa');
  for (const t of ts) {
    assert.match(t.attrs, new RegExp(`aria-controls="dp-${t.id}"`), `🔴 «${t.id}» no controla su panel`);
    const activa = /aria-selected="true"/.test(t.attrs);
    if (!activa) assert.match(t.attrs, /tabindex="-1"/, `🔴 «${t.id}» inactiva y en el orden de tabulación`);
    const cab = trozo(s, new RegExp(`(<div class="dentro-panel" role="tabpanel" id="dp-${t.id}"[^>]*>)`), `la apertura del panel ${t.id}`);
    assert.match(cab, new RegExp(`aria-labelledby="dt-${t.id}"`), `🔴 el panel de «${t.id}» no se nombra con su pestaña`);
    assert.equal(/\shidden[\s>]/.test(cab), !activa, `🔴 el panel de «${t.id}» no está ${activa ? 'visible' : 'oculto'} al cargar`);
  }
  // el guion que las mueve está enlazado y entiende las flechas
  assert.match(leer('public/index.html'), /<script\b[^>]*\bsrc="\/portada-dentro\.js"[^>]*>/);
  const js = leer('public/portada-dentro.js');
  for (const k of ['ArrowRight', 'ArrowLeft', 'Home', 'End']) assert.ok(js.includes(`'${k}'`), `🔴 las pestañas no responden a ${k}`);
});
