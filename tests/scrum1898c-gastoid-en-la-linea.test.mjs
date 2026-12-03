// tests/scrum1898c-gastoid-en-la-linea.test.mjs — SCRUM-1898c (S1) · Hotfix del piloto (SCRUM-1893)
//
// LA LÍNEA QUE VALORA UN GASTO LLEVA SU `gastoId`, Y LA PUERTA NO PUEDE BORRARLO.
//
// Medido por S2 sobre `dist/` (con control positivo): `QuoteLineSchema` es un `z.object`, y zod
// QUITA EN SILENCIO las claves que no declara —lo que ya les pasó a `suplido` (SCRUM-500),
// `costeUnitario` (SCRUM-661), `description` (SCRUM-632) y `agrupado` (SCRUM-1807d)—. Sin declararla,
// `estaValorado` (`accesoAlGasto.ts`, `array_contains` sobre `gastoId` en `Quote.lines`) no
// encontraría NUNCA nada: el operario podría corregir o borrar un gasto ya presupuestado.
//
// Lo que se mira:
//   ① la clave SOBREVIVE al parse, en `lines` y dentro de un `tiers` — con CONTROL POSITIVO: en el
//     MISMO parse, `description` (declarada) sobrevive; si no, el test no estaría mirando nada;
//   ② una línea SIN `gastoId` sale SIN la clave (nada de default: el silencio no es un dato);
//   ③ un `gastoId` que no es un id (0, negativo, decimal, texto) se rechaza;
//   ④ r40 — SÓLO LECTURA del emisor de la factura suelta: `facturaSuelta.ts` lee del shape de la
//     línea (`REGLAS_DE_LINEA`) SÓLO `description` y `dto` (AST, no grep), las claves del shape son
//     las de antes MÁS `gastoId`, y una línea suelta con `gastoId` valida EXACTAMENTE igual que sin él.
//     O sea: la clave opcional nueva NO cambia lo que ese emisor acepta.
//
// ⛔ Sin base y sin red: todo es puro, contra `dist/`.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import ts from 'typescript';

const require = createRequire(import.meta.url);
const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const { CreateQuoteSchema } = require('../dist/core/validation/schemas.js');
const { validarFacturaSuelta } = await import('../dist/modules/invoicing/domain/facturaSuelta.js');

/** Mutaciones que este test tiene que tumbar (se aplican con `aplicarUna`, scripts/meta-guard-mutaciones.mjs). */
export const MUTACIONES_QUE_ME_TUMBAN = [
  {
    // La puerta deja de declarar la clave: zod la borra en silencio (el defecto que midió S2).
    fichero: 'src/core/validation/schemas.ts',
    de: '  gastoId: z.number().int().positive().optional(),',
    a: '',
    cae: 'SCRUM-1898c · ① gastoId SOBREVIVE al parse de la línea (control positivo: description)',
  },
  {
    // Un default convierte en dato el silencio de todas las líneas que no valoran un gasto.
    fichero: 'src/core/validation/schemas.ts',
    de: '  gastoId: z.number().int().positive().optional(),',
    a: '  gastoId: z.number().int().positive().optional().default(0),',
    cae: 'SCRUM-1898c · ② una línea SIN gastoId sale SIN la clave',
  },
  {
    // Cualquier número vale: un 0 o un decimal no son el id de ningún gasto.
    fichero: 'src/core/validation/schemas.ts',
    de: '  gastoId: z.number().int().positive().optional(),',
    a: '  gastoId: z.number().optional(),',
    cae: 'SCRUM-1898c · ③ un gastoId que no es un id se rechaza',
  },
];

const BASE = { merchant_id: 1, customer_id: 1, currency: 'EUR' };
const LINEA = { concept: 'Tubo de cobre', qty: 2, price: 10, tax: 0.21 };

test('SCRUM-1898c · ① gastoId SOBREVIVE al parse de la línea (control positivo: description)', () => {
  const r = CreateQuoteSchema.safeParse({
    ...BASE,
    lines: [{ ...LINEA, description: 'del almacén', gastoId: 7 }],
  });
  assert.equal(r.success, true, JSON.stringify(r.error?.issues));
  const linea = r.data.lines[0];
  // Control positivo: una clave DECLARADA viaja en el mismo parse. Si ésta cayera, el test estaría ciego.
  assert.equal(linea.description, 'del almacén', 'CIEGO: ni la clave declarada sobrevive');
  assert.equal(linea.gastoId, 7, 'zod ha borrado gastoId en silencio: estaValorado no lo encontraría nunca');

  // Y en el modo Good/Better/Best: el tramo usa el MISMO esquema de línea.
  const tramo = (id) => ({ id, label: id, lines: [{ ...LINEA, gastoId: 9 }] });
  const t = CreateQuoteSchema.safeParse({ ...BASE, tiers: [tramo('good'), tramo('better'), tramo('best')] });
  assert.equal(t.success, true, JSON.stringify(t.error?.issues));
  assert.equal(t.data.tiers[1].lines[0].gastoId, 9);
});

test('SCRUM-1898c · ② una línea SIN gastoId sale SIN la clave', () => {
  const r = CreateQuoteSchema.safeParse({ ...BASE, lines: [{ ...LINEA }] });
  assert.equal(r.success, true, JSON.stringify(r.error?.issues));
  assert.equal(Object.hasOwn(r.data.lines[0], 'gastoId'), false, 'un default escribiría un gasto que nadie valoró');
});

test('SCRUM-1898c · ③ un gastoId que no es un id se rechaza', () => {
  for (const malo of [0, -3, 1.5, '7', null]) {
    const r = CreateQuoteSchema.safeParse({ ...BASE, lines: [{ ...LINEA, gastoId: malo }] });
    assert.equal(r.success, false, `aceptó gastoId=${JSON.stringify(malo)}`);
  }
});

test('SCRUM-1898c · ④ r40: la clave nueva NO cambia lo que acepta la factura suelta (sólo lectura)', () => {
  // (a) Qué lee el emisor del shape de la línea: AST, no grep (SCRUM-203).
  const fichero = path.join(RAIZ, 'src/modules/invoicing/domain/facturaSuelta.ts');
  const fuente = ts.createSourceFile(fichero, fs.readFileSync(fichero, 'utf8'), ts.ScriptTarget.Latest, true);
  const leidas = new Set();
  let declarada = false;
  (function visitar(n) {
    if (ts.isVariableDeclaration(n) && n.name.getText() === 'REGLAS_DE_LINEA') declarada = true;
    if (ts.isPropertyAccessExpression(n) && n.expression.getText() === 'REGLAS_DE_LINEA') leidas.add(n.name.text);
    if (ts.isElementAccessExpression(n) && n.expression.getText() === 'REGLAS_DE_LINEA') leidas.add('<acceso dinámico>');
    if (ts.isIdentifier(n) && n.text === 'REGLAS_DE_LINEA' && n.parent
      && !ts.isVariableDeclaration(n.parent) && !ts.isPropertyAccessExpression(n.parent)) leidas.add('<uso entero>');
    ts.forEachChild(n, visitar);
  })(fuente);
  assert.equal(declarada, true, 'CIEGO: facturaSuelta.ts ya no declara REGLAS_DE_LINEA; este test no mira nada');
  assert.deepEqual([...leidas].sort(), ['description', 'dto'],
    'facturaSuelta.ts lee del shape de la línea algo más que description/dto: revisar r40 antes de seguir');

  // (b) Las claves del shape: las de antes, MÁS gastoId. Nada se quita ni se renombra.
  const ANTES = ['agrupado', 'apartado', 'concept', 'costeUnitario', 'description', 'dto', 'price', 'qty', 'suplido', 'tax'];
  const shape = CreateQuoteSchema.shape.lines.unwrap().element.shape;
  assert.deepEqual(Object.keys(shape).sort(), [...ANTES, 'gastoId'].sort());

  // (c) Comportamiento: una línea suelta con gastoId valida EXACTAMENTE igual que sin él (y no lo arrastra).
  const linea = { concept: 'Mano de obra', qty: 1, price: 50, tax: 0.21, description: 'x', dto: 10 };
  const sin = validarFacturaSuelta({ customerId: 5, lines: [linea] });
  const con = validarFacturaSuelta({ customerId: 5, lines: [{ ...linea, gastoId: 7 }] });
  assert.equal(sin.ok, true, JSON.stringify(sin));
  assert.deepEqual(con, sin);
});
