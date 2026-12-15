// tests/scrum2060b-portada-sin-promesa-de-cobro.test.mjs — SCRUM-2060b (S2, 15-dic-2026)
//
// La portada prometía cobros que hoy no están construidos para todos: la tarjeta solo con Stripe Connect en ese
// comercio (reglas 18 y 23), y el recordatorio automático de pago es un envío automático que pasa por J6. Sigue la
// decisión del fundador del 13-dic: los cobros, «En construcción». Se quitaron cuatro frases, con
// textos firmados por el orquestador por delegación del fundador el 15-dic-2026 (uso registrado en
// SCRUM-1656). Este test cae si CUALQUIERA de las cuatro vuelve a CUALQUIER fichero servido de `public/`.
//
// Lo que mira: todos los .html, .js, .json, .css, .txt, .xml y .webmanifest de `public/`, recorridos del
// disco (no una lista a mano), incluidos comentarios y secciones `hidden`, porque van en los bytes que se
// sirven. Compara sin distinguir mayúsculas y con los espacios plegados, para que un salto de línea en
// mitad de la frase no la esconda.
// Lo que NO mira: lo que no está en `public/` (correos de `src/`, plantillas de Meta, el bot) ni otras
// formas de decir lo mismo. Es una lista de frases concretas, no un detector de promesas.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const PUBLIC = path.join(RAIZ, 'public');
const EXTENSIONES = new Set(['.html', '.js', '.json', '.css', '.txt', '.xml', '.webmanifest']);

const RETIRADAS = [
  'te paga — con tarjeta, Bizum o transferencia',
  'cobro integrado',
  'no cobra y no avisa',
  'El recordatorio sale solo',
];

const plegar = (s) => s.replace(/\s+/g, ' ').toLowerCase();

/** Devuelve [{ fichero, frase }] de cada frase retirada que aparece en el texto. */
function buscar(fichero, texto) {
  const t = plegar(texto);
  return RETIRADAS.filter((f) => t.includes(plegar(f))).map((frase) => ({ fichero, frase }));
}

function ficherosServidos(dir) {
  const fuera = [];
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) fuera.push(...ficherosServidos(p));
    else if (EXTENSIONES.has(path.extname(e.name).toLowerCase())) fuera.push(p);
  }
  return fuera;
}

test('SCRUM-2060b · CONTROL: el detector caza las cuatro frases, también partidas por un salto de línea', () => {
  const muestra = [
    '<p>tu cliente lo firma desde el móvil y te paga — con tarjeta,\n      Bizum o transferencia.</p>',
    '"description": "Cotizaciones en 30 segundos, Cobro Integrado"',
    '<h2>Tu libreta no firma, no cobra y no avisa.</h2>',
    '<p>Con YaQu El recordatorio\nsale solo.</p>',
  ].join('\n');
  assert.deepEqual(buscar('muestra', muestra).map((h) => h.frase), RETIRADAS);
  assert.deepEqual(buscar('limpia', '<h2>Tu libreta no firma ni avisa.</h2>'), []);
});

test('SCRUM-2060b · ninguna de las cuatro promesas de cobro retiradas vuelve a public/', () => {
  const ficheros = ficherosServidos(PUBLIC);
  // Suelo: si el recorrido no ve la portada ni el manifest, no ha mirado; no es un verde.
  const rel = ficheros.map((f) => path.relative(PUBLIC, f).split(path.sep).join('/'));
  assert.ok(rel.includes('index.html') && rel.includes('manifest.json'),
    `🔴 NO SUPE MIRAR: el recorrido de public/ no encuentra index.html y manifest.json (vio ${ficheros.length})`);
  assert.ok(ficheros.length > 50, `🔴 NO SUPE MIRAR: solo ${ficheros.length} ficheros en public/`);

  const hallazgos = ficheros.flatMap((f) => buscar(path.relative(RAIZ, f), fs.readFileSync(f, 'utf8')));
  assert.deepEqual(hallazgos, [],
    '🔴 HA VUELTO UNA PROMESA DE COBRO que se retiró el 15-dic-2026 (SCRUM-2060b):\n'
    + hallazgos.map((h) => `   · ${h.fichero}: «${h.frase}»`).join('\n')
    + '\n  No está construida para todos (tarjeta sin Connect, recordatorio automático: J6). Un texto nuevo sobre cobros pasa por la'
    + '\n  firma del fundador (regla 39) y por los bloques «En construcción» de la portada.');
});
