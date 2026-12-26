// SCRUM-1634c · tamaño REAL de los textos visibles sin marca ni firma encontrable. Solo lee.
// Uso: node medir-1634.mjs <raiz> [salida.json]
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';
const RAIZ = path.resolve(process.argv[2]);
const ts = createRequire(path.join(RAIZ, 'package.json'))('typescript');
const { claseDeComentario } = await import(pathToFileURL(path.join(RAIZ, 'scripts/_censo-convenio-microcopy.mjs')).href);
const listar = (d, re) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => {
  const p = path.join(d, e.name);
  return e.isDirectory() ? listar(p, re) : re.test(e.name) ? [p] : [];
});
const noVendor = (f) => !/[\\/]vendor[\\/]|\.min\.js$/.test(f);
const JS = listar(path.join(RAIZ, 'public'), /\.js$/).filter(noVendor);
const HTML = listar(path.join(RAIZ, 'public'), /\.html$/).filter(noVendor);
const DOCS = [...listar(path.join(RAIZ, 'docs/microcopy'), /\.md$/),
  path.join(RAIZ, 'docs/MICROCOPY_APROBADA_SIN_APLICAR.md'), path.join(RAIZ, 'docs/YAQU_MASTER.md')];
const plano = (s) => s.replace(/\s+/g, ' ').trim();
const corpus = DOCS.map((f) => fs.readFileSync(f, 'utf8')).join('\n');
const escapa = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const memo = new Map();
const firmado = (t) => {
  if (!memo.has(t)) memo.set(t, corpus.includes(t)
    && new RegExp(`(?:[«"“\`*|]|^>)\\s*${escapa(t)}\\s*(?:[»"”\`*|]|$)`, 'm').test(corpus));
  return memo.get(t);
};
const visible = (t) => /[a-záéíóúñ]{2}/i.test(t)
  && !/[<>{}=;]|^https?:|^\/|^[a-z0-9_.:-]+$|^[A-Z0-9_]+$/.test(t)
  && !/^[a-z0-9-]+( [a-z0-9-]*-[a-z0-9-]*)+$/.test(t)
  && !/^M ?[\d.]+[ ,][\d.]+/.test(t)
  && /^[^a-z]|\s/.test(t);
const CLAVE_TECNICA = /^(className|class|id|type|method|icon|svg|style|event|key|code|locale|timeZone|rel|target|headers|Accept|Content-Type|href|url|ruta|selector|d)$/;
const PINTADA = /^(textContent|placeholder|title|innerText|ariaLabel|alt)$/;
const LLAMADA = /^(showToast|alert|confirm|setStatus|avisoDeFallo)$/;
const NO_VISIBLE = /^(querySelector|querySelectorAll|closest|matches|getElementById|addEventListener|removeEventListener|dispatchEvent|warn|error|log|info|debug|require|import|getItem|setItem|removeItem|createElement|createElementNS|setProperty|test|match|replace|split|includes|startsWith|endsWith|indexOf|has|toLocaleString|toLocaleDateString|fetch|apiFetch)$/;
const ATR = /\s(placeholder|title|aria-label|alt)=(?:"([^"]*)"|'([^']*)')/g;
const ent = (s) => s.replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&middot;/g, '·').replace(/&[lg]t;/g, '').replace(/&quot;/g, '"');

/** Los textos de un trozo de HTML: nodos de texto y atributos que se leen. HUECO = una expresión. */
const HUECO = '⟨·⟩';
function deHtml(h) {
  const out = [];
  const s = h.replace(/<!--[\s\S]*?-->/g, ' ').replace(/<(script|style|svg)\b[\s\S]*?<\/\1>/gi, ' ');
  for (const m of s.matchAll(ATR)) out.push({ t: m[2] ?? m[3], i: m.index });
  for (const m of s.matchAll(/(^|>)([^<>]*)(?=<|$)/g)) out.push({ t: m[2], i: m.index });
  return out.map((o) => plano(ent(o.t))).filter((t) => {
    const sin = plano(t.split(HUECO).join(' '));
    return visible(sin) || (/^[a-záéíóúñ]{3,}$/.test(sin) && false);
  });
}
const filas = [];
const noParsean = [];
for (const f of JS) {
  const rel = path.relative(RAIZ, f).replace(/\\/g, '/');
  const src = fs.readFileSync(f, 'utf8');
  const sf = ts.createSourceFile(rel, src, ts.ScriptTarget.Latest, true, ts.ScriptKind.JS);
  if (sf.parseDiagnostics.length) { noParsean.push(rel); continue; }
  const lineas = src.split('\n');
  const lineaDe = (n) => sf.getLineAndCharacterOfPosition(n.getStart(sf)).line;
  const conMarca = (n) => {
    const l = lineaDe(n);
    if ([lineas[l], lineas[l - 1]].some((s) => /\/\/|\/\*|^\s*\*/.test(s || '') && claseDeComentario(s))) return true;
    for (let p = n; p && p !== sf; p = p.parent) {
      if (ts.isObjectLiteralExpression(p) || ts.isPropertyAssignment(p) || ts.isVariableStatement(p) || ts.isExpressionStatement(p)) {
        const c = (ts.getLeadingCommentRanges(src, p.getFullStart()) || []).map((r) => src.slice(r.pos, r.end)).join('\n');
        if (c && claseDeComentario(c)) return true;
      }
      if (ts.isFunctionLike(p)) break;
    }
    return false;
  };
  const usados = new Set();
  const mete = (n, via, t) => filas.push({ f: rel, l: lineaDe(n) + 1, via, t, marca: conMarca(n), firma: firmado(t) });
  const anota = (n, via) => {
    if (ts.isConditionalExpression(n)) { anota(n.whenTrue, via); anota(n.whenFalse, via); return; }
    if (ts.isParenthesizedExpression(n)) { anota(n.expression, via); return; }
    if (!ts.isStringLiteral(n) && !ts.isNoSubstitutionTemplateLiteral(n)) return;
    const t = n.text.trim();
    if (visible(t)) { usados.add(n); mete(n, via, t); }
  };
  // 1ª pasada: exactamente lo que contó S4.
  (function a(n) {
    if (ts.isPropertyAssignment(n) && !CLAVE_TECNICA.test(n.name.getText(sf).replace(/['"]/g, ''))) anota(n.initializer, '1 objeto');
    else if (ts.isBinaryExpression(n) && n.operatorToken.kind === ts.SyntaxKind.EqualsToken
      && ts.isPropertyAccessExpression(n.left) && PINTADA.test(n.left.name.text)) anota(n.right, '2 directo');
    else if (ts.isCallExpression(n)) {
      const c = ts.isPropertyAccessExpression(n.expression) ? n.expression.name.text : n.expression.getText(sf);
      if (LLAMADA.test(c)) n.arguments.forEach((x) => anota(x, '2 directo'));
    }
    ts.forEachChild(n, a);
  })(sf);
  // 2ª pasada: lo que NO contó. HTML en plantillas, y el resto de cadenas con pinta de texto (techo).
  (function b(n) {
    const esT = ts.isTemplateExpression(n);
    const esS = ts.isStringLiteral(n) || ts.isNoSubstitutionTemplateLiteral(n);
    if ((esT || esS) && !usados.has(n)) {
      const txt = esT ? n.head.text + n.templateSpans.map((s) => HUECO + s.literal.text).join('') : n.text;
      if (/<\/?[a-z][^>]*>|<[a-z]+[\s>]/i.test(txt)) for (const t of deHtml(txt)) mete(n, '3 html en plantilla', t);
      else {
        let p = n.parent; while (ts.isParenthesizedExpression(p) || ts.isConditionalExpression(p)) p = p.parent;
        const llamada = ts.isCallExpression(p) || ts.isNewExpression(p)
          ? (ts.isPropertyAccessExpression(p.expression) ? p.expression.name.text : p.expression.getText(sf)) : '';
        const compara = ts.isBinaryExpression(p) && /^(===|!==|==|!=)$/.test(p.operatorToken.getText(sf));
        const atrTecnico = llamada === 'setAttribute' && !/^(title|placeholder|aria-label|alt)$/.test(p.arguments[0]?.text || '');
        const tecnica = NO_VISIBLE.test(llamada) || compara || atrTecnico || ts.isImportDeclaration(p) || ts.isExportDeclaration(p)
          || ts.isCaseClause(p) || ts.isElementAccessExpression(p) || ts.isExpressionStatement(p)
          || (ts.isPropertyAssignment(p) && (p.name === n || CLAVE_TECNICA.test(p.name.getText(sf).replace(/['"]/g, ''))))
          || (ts.isBinaryExpression(p) && ts.isPropertyAccessExpression(p.left) && /^(className|cssText|id|type|href|src|innerHTML)$/.test(p.left.name.text));
        const t = plano(txt);
        if (!tecnica && visible(plano(t.split(HUECO).join(' ')))) mete(n, '4 otras cadenas (techo)', t);
      }
    }
    ts.forEachChild(n, b);
  })(sf);
}
for (const f of HTML) {
  const rel = path.relative(RAIZ, f).replace(/\\/g, '/');
  for (const t of deHtml(fs.readFileSync(f, 'utf8'))) filas.push({ f: rel, l: 0, via: '5 ficheros .html', t, marca: false, firma: firmado(t) });
}
const superficie = (f) => f.startsWith('public/dashboard/') ? 'panel'
  : f.startsWith('public/consultoria/') || /consultor/.test(f) ? 'consultoría' : 'público (clientes, landing, acceso)';
const h = filas.filter((q) => !q.marca && !q.firma);
const dist = (x) => new Set(x.map((q) => q.t)).size;
const par = (x) => new Set(x.map((q) => q.f + '|' + q.t)).size;
console.log(`población: ${JS.length} .js + ${HTML.length} .html · no parsean ${noParsean.length} · ${DOCS.length} documentos de firma`);
for (const via of [...new Set(filas.map((q) => q.via))].sort()) {
  const x = filas.filter((q) => q.via === via), s = x.filter((q) => !q.marca && !q.firma);
  console.log(`${via}: vistos ${x.length} · marca ${x.filter((q) => q.marca).length} · firma ${x.filter((q) => !q.marca && q.firma).length} · NADA ${s.length} (distintos ${dist(s)})`);
  for (const sup of ['panel', 'consultoría', 'público (clientes, landing, acceso)']) {
    const y = s.filter((q) => superficie(q.f) === sup); console.log(`     ${sup}: ${y.length} · distintos ${dist(y)}`);
  }
}
console.log(`TOTAL sin nada: ${h.length} · distintos ${dist(h)} · pares fichero+texto ${par(h)}`);
const C = ['Materiales', 'Desplazamiento', 'Herramientas', 'Subcontrata', 'Otros', 'Alquiler de local'];
console.log('control +: ' + C.map((c) => `${c}=${filas.some((q) => q.f.endsWith('/expensesView.js') && q.t === c && q.marca)}`).join(' '));
const pf = {}; for (const q of h) pf[q.f] = (pf[q.f] || 0) + 1;
console.log(Object.entries(pf).sort((a, b) => b[1] - a[1]).slice(0, 12).map(([k, n]) => `${n} ${k}`).join('\n'), `\nficheros con alguno: ${Object.keys(pf).length}`);
for (const via of ['1', '2', '3', '4', '5']) { const x = h.filter((q) => q.via.startsWith(via)); for (let i = 0; i < 12 && x.length; i++) { const q = x[Math.floor(i * x.length / 12)]; if (q) console.log(via, `${q.f.replace('public/', '')}:${q.l} · ${q.t.slice(0, 90)}`); } }
if (process.argv[3]) fs.writeFileSync(process.argv[3], '[\n' + h.map((q) => JSON.stringify(q)).join(',\n') + '\n]\n');
