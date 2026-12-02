#!/usr/bin/env node
// SCRUM-1907 · Censo de los puntos que ENVÍAN algo hacia fuera (WhatsApp por Meta, correo).
// Por AST con el type-checker de TypeScript (SCRUM-203: no grep). SOLO LEE `src/`.
//
// Qué hace:
//  1. Sumideros: las funciones send* de src/integrations/whatsapp.ts, enviarCorreo /
//     enviarPorResend de src/integrations/enviarCorreo.ts y cualquier `.sendMail(`.
//  2. Recorre TODAS las llamadas y referencias de src/ resolviendo el símbolo (alias de
//     import incluidos) y monta el grafo «quién llama a quién».
//  3. Sube desde cada sumidero hasta sus RAÍCES: un handler de ruta (`x.get|post|…('/ruta', …)`),
//     o una función que nadie llama dentro de src/ (cron, webhook, arranque…).
//  4. Control positivo: si no ve al menos un sumidero de cada familia y una ruta, sale ≠ 0.
//
// Uso:  node scripts/scrum1907-censo-envios.mjs [--json salida.json]
// Necesita `typescript`: lo busca en node_modules del árbol y, si no, en el del checkout padre.

import { createRequire } from 'node:module';
import fs from 'node:fs';
import path from 'node:path';

const raiz = process.cwd();
const req = createRequire(path.join(raiz, 'package.json'));
let ts;
for (const cand of [raiz, path.resolve(raiz, '../../..')]) {
  try { ts = createRequire(path.join(cand, 'package.json'))('typescript'); break; } catch { /* sigue */ }
}
if (!ts) { console.error('CIEGO: no encuentro typescript'); process.exit(2); }
void req;

const ficheros = [];
(function walk(d) {
  for (const e of fs.readdirSync(d, { withFileTypes: true })) {
    const p = path.join(d, e.name);
    if (e.isDirectory()) walk(p);
    else if (e.name.endsWith('.ts') && !e.name.endsWith('.d.ts')) ficheros.push(p);
  }
})(path.join(raiz, 'src'));

const program = ts.createProgram(ficheros, {
  target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS,
  moduleResolution: ts.ModuleResolutionKind.Node10, esModuleInterop: true,
  resolveJsonModule: true, skipLibCheck: true, noEmit: true, allowJs: false,
});
const checker = program.getTypeChecker();
const rel = (f) => path.relative(raiz, f).split(path.sep).join('/');
const linea = (n) => n.getSourceFile().getLineAndCharacterOfPosition(n.getStart()).line + 1;

const WA = 'src/integrations/whatsapp.ts';
const MAIL = 'src/integrations/enviarCorreo.ts';
const SUMIDEROS_WA = new Set(['sendWhatsAppTemplate', 'sendWhatsAppWindowFirst', 'sendWhatsAppText',
  'sendWhatsAppButtons', 'sendWhatsAppList', 'sendWhatsAppCtaUrl', 'sendWhatsAppDocument',
  'sendWhatsAppLocationRequest']);
const SUMIDEROS_MAIL = new Set(['enviarCorreo', 'enviarPorResend']);

// ---- nombre estable de un nodo función ----
function nombreDe(fn) {
  const sf = rel(fn.getSourceFile().fileName);
  if ((ts.isFunctionDeclaration(fn) || ts.isMethodDeclaration(fn)) && fn.name) {
    const cls = ts.isMethodDeclaration(fn) && fn.parent && ts.isClassDeclaration(fn.parent) && fn.parent.name
      ? fn.parent.name.text + '.' : '';
    return `${sf}::${cls}${fn.name.getText()}`;
  }
  const p = fn.parent;
  if (p && ts.isVariableDeclaration(p) && ts.isIdentifier(p.name)) return `${sf}::${p.name.text}`;
  if (p && ts.isPropertyAssignment(p)) return `${sf}::${p.name.getText()}`;
  return null; // anónima
}
const esFuncion = (n) => ts.isFunctionDeclaration(n) || ts.isMethodDeclaration(n) ||
  ts.isArrowFunction(n) || ts.isFunctionExpression(n);

const METODOS = new Set(['get', 'post', 'put', 'patch', 'delete', 'all']);
function rutaDe(call) {
  if (!ts.isCallExpression(call) || !ts.isPropertyAccessExpression(call.expression)) return null;
  const m = call.expression.name.text;
  if (!METODOS.has(m)) return null;
  const a0 = call.arguments[0];
  if (!a0 || !(ts.isStringLiteral(a0) || ts.isNoSubstitutionTemplateLiteral(a0))) return null;
  return `${m.toUpperCase()} ${a0.text}`;
}

// Contexto que contiene un nodo: sube hasta una función con nombre, o una ruta, o el módulo.
function contexto(n) {
  let cur = n.parent;
  while (cur) {
    if (esFuncion(cur)) {
      const nom = nombreDe(cur);
      if (nom) return { tipo: 'fn', id: nom };
      // anónima: ¿es argumento de un registro de ruta?
      if (cur.parent && ts.isCallExpression(cur.parent) && cur.parent.arguments.includes(cur)) {
        const r = rutaDe(cur.parent);
        if (r) return { tipo: 'ruta', id: `${r}  [${rel(cur.getSourceFile().fileName)}:${linea(cur.parent)}]` };
      }
    }
    cur = cur.parent;
  }
  return { tipo: 'modulo', id: `${rel(n.getSourceFile().fileName)}::<módulo>` };
}

function declDe(expr) {
  let s = checker.getSymbolAtLocation(expr);
  if (!s) return null;
  if (s.flags & ts.SymbolFlags.Alias) { try { s = checker.getAliasedSymbol(s); } catch { return null; } }
  const d = s.valueDeclaration || (s.declarations && s.declarations[0]);
  if (!d) return null;
  if (esFuncion(d)) return nombreDe(d);
  if (ts.isVariableDeclaration(d) && d.initializer && esFuncion(d.initializer)) return nombreDe(d.initializer);
  if (ts.isPropertyAssignment(d) && esFuncion(d.initializer)) return nombreDe(d.initializer);
  // `const { f } = await import('…')`: el símbolo es un BindingElement; su TIPO apunta a la función.
  if (ts.isBindingElement(d)) {
    const t = checker.getTypeAtLocation(expr);
    const td = t && t.symbol && t.symbol.declarations && t.symbol.declarations[0];
    if (td && esFuncion(td)) { dinamicos.push(`${rel(expr.getSourceFile().fileName)}:${linea(expr)}`); return nombreDe(td); }
  }
  return null;
}

// aristas: callee -> [{desde, tipo, sitio}]
const llamadoPor = new Map();
const add = (callee, ctx, sitio, como) => {
  if (!llamadoPor.has(callee)) llamadoPor.set(callee, []);
  llamadoPor.get(callee).push({ ...ctx, sitio, como });
};
const sendMailSitios = [];
const dinamicos = [];
const literalesMeta = [];
let llamadasVistas = 0;

for (const sf of program.getSourceFiles()) {
  if (sf.isDeclarationFile || !sf.fileName.includes('/src/') && !sf.fileName.includes('\\src\\')) continue;
  const f = rel(sf.fileName);
  if (!f.startsWith('src/')) continue;
  (function visita(n) {
    if (ts.isCallExpression(n)) {
      llamadasVistas++;
      const callee = ts.isPropertyAccessExpression(n.expression) ? n.expression.name : n.expression;
      if (ts.isPropertyAccessExpression(n.expression) && n.expression.name.text === 'sendMail') {
        const ctx = contexto(n);
        sendMailSitios.push({ ...ctx, sitio: `${f}:${linea(n)}` });
        add('<sendMail>', ctx, `${f}:${linea(n)}`, 'llama');
      }
      const d = declDe(callee);
      if (d) add(d, contexto(n), `${f}:${linea(n)}`, 'llama');
      // referencias pasadas como argumento (router.post('/x', handler), cola.push(fn)…)
      for (const a of n.arguments) {
        if (ts.isIdentifier(a) || ts.isPropertyAccessExpression(a)) {
          const da = declDe(ts.isPropertyAccessExpression(a) ? a.name : a);
          if (da) {
            const r = rutaDe(n);
            const ctx = r ? { tipo: 'ruta', id: `${r}  [${f}:${linea(n)}]` } : contexto(n);
            add(da, ctx, `${f}:${linea(n)}`, 'referencia');
          }
        }
      }
    }
    if ((ts.isStringLiteral(n) || ts.isNoSubstitutionTemplateLiteral(n) || ts.isTemplateHead(n)) &&
        /graph\.facebook\.com|api\.resend\.com/.test(n.text)) {
      literalesMeta.push(`${f}:${linea(n)}  ${n.text.slice(0, 60)}`);
    }
    ts.forEachChild(n, visita);
  })(sf);
}

// ---- subida desde los sumideros ----
const sumideros = [
  ...[...SUMIDEROS_WA].map((s) => ({ id: `${WA}::${s}`, fam: 'whatsapp' })),
  ...[...SUMIDEROS_MAIL].map((s) => ({ id: `${MAIL}::${s}`, fam: 'correo' })),
  { id: '<sendMail>', fam: 'correo-smtp' },
];
const raices = new Map(); // id raíz -> {tipo, fams:Set, cadenas:[]}
for (const s of sumideros) {
  const visto = new Set();
  const cola = [[s.id, [s.id]]];
  while (cola.length) {
    const [nodo, cadena] = cola.shift();
    if (visto.has(nodo)) continue;
    visto.add(nodo);
    const ent = llamadoPor.get(nodo) || [];
    if (!ent.length && nodo !== s.id) {
      const r = raices.get(nodo) || { tipo: 'fn-sin-llamador', fams: new Set(), cadenas: new Set() };
      r.fams.add(s.fam); r.cadenas.add(cadena.map(corto).join(' ← ')); raices.set(nodo, r);
    }
    for (const e of ent) {
      const paso = [...cadena, `${e.id}@${e.sitio}`];
      if (e.tipo === 'fn') { if (cadena.length < 12) cola.push([e.id, paso]); }
      else {
        const r = raices.get(e.id) || { tipo: e.tipo, fams: new Set(), cadenas: new Set() };
        r.fams.add(s.fam); r.cadenas.add(paso.map(corto).join(' ← ')); raices.set(e.id, r);
      }
    }
  }
}
function corto(x) { return x.replace(/^src\//, '').replace(/::/g, '#'); }

// ---- salida ----
const out = { llamadasVistas, ficheros: ficheros.length, sendMailSitios, literalesMeta,
  sumiderosVistos: sumideros.map((s) => ({ ...s, llamadores: (llamadoPor.get(s.id) || []).length })),
  raices: [...raices].map(([id, r]) => ({ id, tipo: r.tipo, fams: [...r.fams], cadenas: [...r.cadenas] })) };

console.log(`POBLACIÓN: ${ficheros.length} ficheros .ts de src/ · ${llamadasVistas} llamadas resueltas o no`);
for (const s of out.sumiderosVistos) console.log(`sumidero ${s.fam.padEnd(11)} ${corto(s.id)} · llamadores directos ${s.llamadores}`);
const dinUnicos = [...new Set(dinamicos)];
console.log(`imports dinámicos resueltos por tipo: ${dinUnicos.length}  ${dinUnicos.join(' · ')}`);
console.log(`literales graph.facebook/api.resend: ${literalesMeta.length}`);
for (const l of literalesMeta) console.log('  ' + l);
const porTipo = {};
for (const r of out.raices) porTipo[r.tipo] = (porTipo[r.tipo] || 0) + 1;
console.log(`raíces: ${out.raices.length} ${JSON.stringify(porTipo)}`);
for (const r of out.raices.sort((a, b) => a.tipo.localeCompare(b.tipo) || a.id.localeCompare(b.id))) {
  console.log(`\n[${r.tipo}] ${corto(r.id)}  {${r.fams.join(',')}}`);
  for (const c of r.cadenas) console.log('    ' + c);
}
const i = process.argv.indexOf('--json');
if (i > 0) fs.writeFileSync(process.argv[i + 1], JSON.stringify(out, null, 2));

// control positivo: si alguna familia sale vacía, el instrumento no ha visto lo que sabemos que está
const ok = out.sumiderosVistos.some((s) => s.fam === 'whatsapp' && s.llamadores > 0) &&
  out.sumiderosVistos.some((s) => s.fam === 'correo' && s.llamadores > 0) &&
  out.raices.some((r) => r.tipo === 'ruta') &&
  // la primera pasada (2-dic-2026) no veía `const { f } = await import(…)`: dos envíos de correo
  // desaparecían del censo sin error. Si hoy no resuelve ninguno, vuelve a estar ciego a ellos.
  dinUnicos.length > 0;
if (!ok) { console.error('CIEGO: control positivo fallido (familia sin llamadores, ninguna ruta o ningún import() dinámico resuelto)'); process.exit(3); }
console.log('\nEXIT=0');
