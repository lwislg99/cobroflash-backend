// scripts/_contraste-en-pagina.mjs — SCRUM-2004 · el medidor de contraste de `guard:contraste`, para otro guard
//
// El medidor es UNO y vive en `guard-contraste.mjs` (`medirEnPagina`). Aquí se LEE de ese fichero, con el
// analizador de TypeScript, y se entrega como texto para `page.evaluate`. No se copia (dos copias divergen) ni
// se importa (importar ese fichero lo EJECUTA). Tampoco se muda: `scrum2084` exige que siga allí.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';

const ORIGEN = path.join(path.dirname(fileURLToPath(import.meta.url)), 'guard-contraste.mjs');

/** El texto de la función. Lanza si no está: sin medidor no hay «todos AA». */
export function fuenteDelMedidor(fichero = ORIGEN) {
  const arbol = ts.createSourceFile(fichero, fs.readFileSync(fichero, 'utf8'), ts.ScriptTarget.Latest, true, ts.ScriptKind.JS);
  const f = arbol.statements.find((s) => ts.isFunctionDeclaration(s) && s.name?.text === 'medirEnPagina');
  if (!f) throw new Error('CIEGO: guard-contraste.mjs ya no tiene una función medirEnPagina');
  return f.getText(arbol);
}
