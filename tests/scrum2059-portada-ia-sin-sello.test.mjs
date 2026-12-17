// tests/scrum2059-portada-ia-sin-sello.test.mjs — SCRUM-2059
//
// La portada decía, en «Cómo funciona», «O le cuentas el trabajo a la IA y te propone las líneas.», y esa IA está
// apagada (`PUERTA_GEMINI`, SCRUM-1919). La frase se quitó (firma: SCRUM-1656 c.23766). Este guard impide que vuelva:
// en la portada, ningún texto puede decir que la IA propone líneas o hace presupuestos si no lleva su «Próximamente».
//
// Qué lee (el ÁRBOL, no líneas del fichero):
//   · cada bloque de texto del HTML, con el titular que tiene al lado («Presupuestos y firma» + «Créalos… con IA»);
//   · los atributos que también se publican (meta, alt, title, aria-label, placeholder) y el JSON-LD;
//   · las cadenas de los guiones propios que carga la página (AST de TypeScript).
// Qué vale como marca: un `<span class="pronto">Próximamente</span>` en el mismo bloque o en su `data-cap` más cercano.
// En un atributo, en el JSON-LD o en un guion no cabe ese `<span>`: ahí la palabra tiene que ir en el propio texto.
//
// ⚠️ Es un léxico: ve una IA nombrada junto a líneas, presupuestos o verbos de proponer y crear. Una frase que lo
// insinúe sin nombrar a la IA se le escapa. Y NO decide cuándo se quita el sello: eso lo vigila scrum2057 ③.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';
import { nodosConAncestros } from '../scripts/_citar-fuera-del-censo.mjs';
import { podar } from '../scripts/_afirmaciones-publicadas.mjs';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const PORTADA = 'public/index.html';
const leer = (rel) => fs.readFileSync(path.join(RAIZ, rel), 'utf8');

const FRASE_QUITADA = 'O le cuentas el trabajo a la IA y te propone las líneas.';
const PASO_1 = 'Del catálogo de tu oficio, ajustas cantidades y el total se calcula solo.';

export const MUTACIONES_QUE_ME_TUMBAN = [
  {
    // Vuelve la frase que se quitó, en su sitio.
    fichero: 'public/index.html',
    de: '<p>Del catálogo de tu oficio, ajustas cantidades y el total se calcula solo.</p>',
    a: '<p>Del catálogo de tu oficio, ajustas cantidades y el total se calcula solo. O le cuentas el trabajo a la IA y te propone las líneas.</p>',
    cae: 'SCRUM-2059 · ① ningún texto de la portada dice que la IA hace presupuestos sin su «Próximamente»',
  },
  {
    // La otra aparición, la de la demo, pierde su sello.
    fichero: 'public/index.html',
    de: 'Le cuentas el trabajo a la IA y te propone las líneas. <span class="pronto">Próximamente</span>',
    a: 'Le cuentas el trabajo a la IA y te propone las líneas.',
    cae: 'SCRUM-2059 · ① ningún texto de la portada dice que la IA hace presupuestos sin su «Próximamente»',
  },
];

// Deuda conocida: afirma lo mismo y sigue publicada porque su texto es otro firmado (SCRUM-1641 c.22605, fijado por
// scrum1641) y quitarle el «con IA» necesita su propia firma. Se declara por su texto EXACTO, y ② cae cuando ya no esté.
const PENDIENTES_DE_FIRMA = ['Créalos en 30 s del catálogo de tu oficio, con IA, y fírmalos por WhatsApp.'];

const NOMBRA_IA = /(?<![\p{L}\p{N}])(?:IA|I\.A\.|AI)(?![\p{L}\p{N}])|inteligencia artificial/u;
const HABLA_DE_PRESUPUESTOS = /presupuest|(?<!\p{L})(?:l[ií]neas?(?!\p{L})|partidas?(?!\p{L})|propo[nr]|propuest|sug[ie]+r|cr[eé]a|genera|redact|escrib|prepar)/iu;
const afirma = (texto, titular = '') => NOMBRA_IA.test(texto) && HABLA_DE_PRESUPUESTOS.test(`${titular} ${texto}`);

const BLOQUE = new Set(['p', 'li', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'td', 'th', 'summary', 'figcaption', 'blockquote',
  'button', 'a', 'dt', 'dd', 'div', 'section', 'title', 'body']);
const TITULAR = /^h[1-6]$/;
const esSello = (n) => n.texto === 'Próximamente' && /\bclass="pronto"/.test(n.ancestros.at(-1)?.abre ?? '');

/** Los bloques de texto del HTML: su texto entero, el titular hermano y si llevan su sello. */
function bloquesDe(html) {
  const nodos = nodosConAncestros(podar(html));
  const porBloque = new Map();
  for (const n of nodos) {
    // Un enlace o un botón DENTRO de un párrafo es parte de su frase: manda el bloque de texto más de fuera.
    const texto = n.ancestros.find((a) => /^(p|li|td|th|summary|figcaption|blockquote|dt|dd)$|^h[1-6]$/.test(a.tag));
    const propio = texto ?? [...n.ancestros].reverse().find((a) => BLOQUE.has(a.tag));
    if (!propio) continue;
    const i = n.ancestros.findIndex((a) => a.desde === propio.desde);
    const b = porBloque.get(propio.desde) ?? {
      tag: propio.tag, padre: n.ancestros[i - 1]?.desde ?? -1, trozos: [],
      cap: n.ancestros.slice(0, i + 1).reverse().find((a) => /\bdata-cap="/.test(a.abre))?.desde ?? null, sellado: false,
    };
    if (esSello(n)) b.sellado = true; else b.trozos.push(n.texto);
    porBloque.set(propio.desde, b);
  }
  const capsSellados = new Set(nodos.filter(esSello)
    .map((n) => [...n.ancestros].reverse().find((a) => /\bdata-cap="/.test(a.abre))?.desde).filter((d) => d !== undefined));
  const bloques = [...porBloque.values()].map((b) => ({ ...b, texto: b.trozos.join(' ') }));
  const titulares = new Map(bloques.filter((b) => TITULAR.test(b.tag)).map((b) => [b.padre, b.texto]));
  return bloques.map((b) => ({ donde: `<${b.tag}>`, texto: b.texto, titular: titulares.get(b.padre) ?? '',
    sellado: b.sellado || (b.cap !== null && capsSellados.has(b.cap)) }));
}

/** Lo que se publica sin ser texto del cuerpo. Aquí no cabe un `<span>`: la marca va en la propia frase. */
function sueltosDe(html) {
  const limpio = html.replace(/<!--[\s\S]*?-->/g, ' ');
  const out = [];
  for (const [etiqueta] of limpio.matchAll(/<[a-zA-Z][^>]*>/g)) {
    for (const [, attr, v] of etiqueta.matchAll(/\s(content|alt|title|aria-label|placeholder)="([^"]*)"/g)) out.push({ donde: `@${attr}`, texto: v });
  }
  const cadenas = (v) => (typeof v === 'string' ? [v] : v && typeof v === 'object' ? Object.values(v).flatMap(cadenas) : []);
  for (const [, json] of limpio.matchAll(/<script\b[^>]*type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/g)) {
    for (const texto of cadenas(JSON.parse(json))) out.push({ donde: 'JSON-LD', texto });
  }
  return out.map((s) => ({ ...s, titular: '', sellado: /próximamente/i.test(s.texto) }));
}

/** Las cadenas de un guion, por su AST: un comentario no llega a la pantalla. */
function cadenasDeGuion(codigo, rel) {
  const sf = ts.createSourceFile(rel, codigo, ts.ScriptTarget.Latest, true, ts.ScriptKind.JS);
  const out = [];
  const visita = (n) => {
    if (ts.isStringLiteralLike(n) || ts.isTemplateHead(n) || ts.isTemplateMiddle(n) || ts.isTemplateTail(n)) out.push(n.text);
    ts.forEachChild(n, visita);
  };
  visita(sf);
  return out.map((texto) => ({ donde: rel, texto, titular: '', sellado: /próximamente/i.test(texto) }));
}

const guionesDe = (html) => [...html.matchAll(/<script\b[^>]*\bsrc="(\/[^"?]+)[^"]*"/g)].map((m) => `public${m[1]}`);
const sinSello = (textos) => textos.filter((t) => afirma(t.texto, t.titular) && !t.sellado);

test('SCRUM-2059 · ⓪ SUELO: se lee la portada entera, sus atributos, su JSON-LD y sus guiones', () => {
  const html = leer(PORTADA);
  const bloques = bloquesDe(html);
  assert.ok(bloques.length >= 150, `🔴 CIEGO: sólo leo ${bloques.length} bloques de texto en la portada`);
  // Por su titular: la demo (#dentro) repite la misma frase, y ésa no prueba que se lea #como.
  assert.ok(bloques.some((b) => b.titular === '1 · Crea el presupuesto' && b.texto.startsWith(PASO_1)), '🔴 CIEGO: no leo el paso «1 · Crea el presupuesto» de #como');
  const sueltos = sueltosDe(html);
  for (const d of ['@content', '@aria-label', 'JSON-LD']) assert.ok(sueltos.some((s) => s.donde === d), `🔴 CIEGO: no leo ningún ${d}`);
  const guiones = guionesDe(html);
  assert.ok(guiones.length >= 3, `🔴 CIEGO: sólo veo ${guiones.length} guiones en la portada`);
  for (const g of guiones) assert.ok(cadenasDeGuion(leer(g), g).length > 0, `🔴 CIEGO: no leo ni una cadena de ${g}`);
});

test('SCRUM-2059 · CONTROL: caza la frase quitada y sus variantes, y respeta la que lleva su sello', () => {
  const cazados = (h) => sinSello([...bloquesDe(h), ...sueltosDe(h)]).length;
  const SELLO = '<span class="pronto">Próximamente</span>';
  // Los que tienen que caer.
  assert.equal(cazados(`<div><h3>1 · Crea el presupuesto</h3><p>${PASO_1} ${FRASE_QUITADA}</p></div>`), 1, 'la frase quitada');
  assert.equal(cazados('<p>Le cuentas el trabajo a la <strong>IA</strong> y te propone las <a href="#">líneas</a>.</p>'), 1, 'partida por etiquetas');
  assert.equal(cazados('<div><h3>Presupuestos</h3><p>En 30 segundos, con IA.</p></div>'), 1, 'el presupuesto lo nombra el titular');
  assert.equal(cazados('<p>La inteligencia artificial redacta tu oferta.</p>'), 1, 'sin la sigla');
  assert.equal(cazados('<meta name="description" content="Presupuestos con IA en 30 segundos">'), 1, 'en la meta');
  assert.equal(cazados(`<div data-cap="a"><p>La IA te propone las líneas.</p></div><div data-cap="b"><p>Otra cosa ${SELLO}</p></div>`), 1, 'el sello es de otro bloque');
  assert.equal(cazados('<p>La IA te propone las líneas. Próximamente, más.</p>'), 1, 'la palabra suelta no es la marca');
  // Y los que no.
  assert.equal(cazados(`<p data-cap="ia-lineas">${FRASE_QUITADA} ${SELLO}</p>`), 0, 'con su sello');
  assert.equal(cazados(`<div data-cap="x"><h4>La IA te propone las líneas</h4>${SELLO}</div>`), 0, 'sello en su data-cap');
  assert.equal(cazados(`<!-- ${FRASE_QUITADA} --><p>${PASO_1}</p>`), 0, 'un comentario no se publica');
  assert.equal(cazados('<p>Del catálogo de tu oficio, presupuestos en las líneas que quieras.</p>'), 0, 'sin IA');
  // Un guion: la cadena cuenta, el comentario no.
  assert.equal(sinSello(cadenasDeGuion(`// ${FRASE_QUITADA}\nel.textContent = '${FRASE_QUITADA}';`, 'x.js')).length, 1);
});

test('SCRUM-2059 · ① ningún texto de la portada dice que la IA hace presupuestos sin su «Próximamente»', () => {
  const html = leer(PORTADA);
  const textos = [...bloquesDe(html), ...sueltosDe(html), ...guionesDe(html).flatMap((g) => cadenasDeGuion(leer(g), g))];
  // Control sobre la portada de verdad: la aparición con sello se VE como afirmación, y pasa por su sello.
  const conSello = textos.filter((t) => afirma(t.texto, t.titular) && t.sellado);
  assert.ok(conSello.some((t) => t.texto === 'Le cuentas el trabajo a la IA y te propone las líneas.'),
    '🔴 la línea de la demo (data-cap="ia-lineas") ya no se lee con su «Próximamente»');
  assert.deepEqual(sinSello(textos).filter((t) => !PENDIENTES_DE_FIRMA.includes(t.texto)).map((t) => `${t.donde} ${t.texto}`), [],
    '🔴 la portada afirma que la IA propone líneas o hace presupuestos, y esa IA está apagada. O se quita, o lleva su «Próximamente» (con firma: regla 39).');
});

test('SCRUM-2059 · ② la deuda declarada sigue siendo exactamente la que hay', () => {
  const vistos = sinSello(bloquesDe(leer(PORTADA))).map((t) => t.texto);
  for (const texto of PENDIENTES_DE_FIRMA) {
    assert.equal(vistos.filter((v) => v === texto).length, 1,
      `🔴 «${texto}» ya no está en la portada (o ya no es la misma): quítala de PENDIENTES_DE_FIRMA, que no tape nada`);
  }
});
