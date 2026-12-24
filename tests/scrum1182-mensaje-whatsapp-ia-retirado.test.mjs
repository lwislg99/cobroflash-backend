// SCRUM-1182 · EL «MENSAJE DE WHATSAPP CON IA» DEL PRESUPUESTO ESTÁ RETIRADO, ENTERO.
//
// Nació el 22-may (modal + ruta + función del servidor) y nunca tuvo botón. Decisión del fundador
// (24-dic-2026, SCRUM-1656 c.24552): se retira. Aquí se mira por AST, sin comentarios: explicar por
// qué se quitó algo no lo resucita. El control es la hermana que SÍ se usa, «Sugerir con IA»: el
// mismo buscador tiene que encontrarla en las tres capas, o su «no está» no vale nada.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import ts from 'typescript';

const RAIZ = path.resolve(import.meta.dirname, '..');

/** Lo que tumba este fichero. Cada campo, literal (SCRUM-757). */
export const MUTACIONES_QUE_ME_TUMBAN = [
  {
    fichero: 'src/modules/ai/app/routes/ai.routes.ts',
    de: 'export default router;',
    a: "router.post('/quote-message', async (_req, res) => res.json({ message: '' }));\n\nexport default router;",
    cae: 'el mensaje de WhatsApp con IA no está en ninguna capa',
  },
];

const PIEZAS = {
  retirada: { modal: 'openAiMessageModal', ruta: '/quote-message', funcion: 'generateQuoteMessage' },
  enUso: { modal: 'openAiSuggestModal', ruta: '/suggest-quote', funcion: 'suggestQuoteLines' },
};

function ficheros(dir, exts) {
  return fs.readdirSync(path.join(RAIZ, dir), { withFileTypes: true, recursive: true })
    .filter((d) => d.isFile() && exts.some((e) => d.name.endsWith(e)))
    .map((d) => path.relative(RAIZ, path.join(d.parentPath, d.name)).replaceAll('\\', '/'));
}
const POBLACION = [...ficheros('public/dashboard/js', ['.js']), ...ficheros('src', ['.ts'])];

/** Ficheros donde `nombre` es un identificador, o un literal que ES la ruta o acaba en ella. */
function dondeSale(pieza) {
  const out = { modal: [], ruta: [], funcion: [] };
  for (const f of POBLACION) {
    const texto = fs.readFileSync(path.join(RAIZ, f), 'utf8');
    if (!Object.values(pieza).some((p) => texto.includes(p))) continue;
    const visto = new Set();
    const visita = (n) => {
      if (ts.isIdentifier(n)) {
        if (n.text === pieza.modal) visto.add('modal');
        if (n.text === pieza.funcion) visto.add('funcion');
      }
      if (ts.isStringLiteralLike(n) && n.text.endsWith(pieza.ruta)) visto.add('ruta');
      ts.forEachChild(n, visita);
    };
    visita(ts.createSourceFile(f, texto, ts.ScriptTarget.Latest, true));
    for (const v of visto) out[v].push(f);
  }
  return out;
}

test('SCRUM-1182 · CONTROL: el buscador ve «Sugerir con IA» en sus tres capas', () => {
  assert.ok(POBLACION.length > 300, `🔴 CIEGO: sólo ${POBLACION.length} ficheros`);
  const v = dondeSale(PIEZAS.enUso);
  assert.ok(v.modal.includes('public/dashboard/js/quotesView.js'), '🔴 CIEGO: no ve al llamador del modal');
  assert.ok(v.ruta.includes('src/modules/ai/app/routes/ai.routes.ts'), '🔴 CIEGO: no ve la ruta');
  assert.ok(v.funcion.includes('src/modules/ai/domain/ai.service.ts'), '🔴 CIEGO: no ve la función');
});

test('SCRUM-1182 · el mensaje de WhatsApp con IA no está en ninguna capa', () => {
  assert.deepEqual(dondeSale(PIEZAS.retirada), { modal: [], ruta: [], funcion: [] },
    `🔴 vuelve algo que se retiró por decisión del fundador (SCRUM-1656 c.24552); mirados ${POBLACION.length} ficheros`);
});
