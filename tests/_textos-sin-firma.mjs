// tests/_textos-sin-firma.mjs — SCRUM-1634c
//
// Los textos VISIBLES de `public/` y si alguien los firmó. Lo usa `scrum1634c-lo-nuevo-sin-firma-tumba`.
//
// QUÉ MIRA, por AST y no por texto. Son las vías 1, 2, 3 y 5 del contador que midió la deuda
// (`docs/master/evidencias/SCRUM-1634/contador-1634c.mjs`):
//   objeto     `{ titulo: 'Texto' }`
//   directo    `x.textContent = 'Texto'`, `showToast('Texto')`
//   html       los nodos de texto y los title/placeholder/aria-label/alt del HTML de una cadena
//   .html      lo mismo, en los ficheros `.html`
//
// QUÉ NO MIRA, y se dice: las «otras cadenas» (vía 4: un texto guardado en una variable, pasado a una función
// propia o concatenado), y los textos de `src/` (correos, PDF, WhatsApp). De ésos este censo no afirma nada.
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import ts from 'typescript';
import { claseDeComentario } from '../scripts/_censo-convenio-microcopy.mjs';

/** Donde el texto lleva una expresión: `Hola ${nombre}`. */
export const HUECO = '⟨·⟩';
const plano = (s) => s.replace(/\s+/g, ' ').trim();
const sinHuecos = (s) => plano(s.split(HUECO).join(' '));
const noVendor = (f) => !/(^|\/)vendor\/|\.min\.js$/.test(f);
const DE_LA_CASA = (f) => f.startsWith('public/') && /\.(js|html)$/.test(f) && noVendor(f);

const visible = (t) => /[a-záéíóúñ]{2}/i.test(t)
  && !/[<>{}=;]|^https?:|^\/|^[a-z0-9_.:-]+$|^[A-Z0-9_]+$/.test(t)
  && !/^[a-z0-9-]+( [a-z0-9-]*-[a-z0-9-]*)+$/.test(t)
  && !/^M ?[\d.]+[ ,][\d.]+/.test(t)
  && /^[^a-z]|\s/.test(t);
const CLAVE_TECNICA = /^(className|class|id|type|method|icon|svg|style|event|key|code|locale|timeZone|rel|target|headers|Accept|Content-Type|href|url|ruta|selector|d)$/;
const PINTADA = /^(textContent|placeholder|title|innerText|ariaLabel|alt)$/;
const LLAMADA = /^(showToast|alert|confirm|setStatus|avisoDeFallo)$/;
const ATRIBUTO = /\s(?:placeholder|title|aria-label|alt)=(?:"([^"]*)"|'([^']*)')/g;
const entidades = (s) => s.replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&middot;/g, '·')
  .replace(/&[lg]t;/g, '').replace(/&quot;/g, '"');

function deHtml(html) {
  const s = html.replace(/<!--[\s\S]*?-->/g, ' ').replace(/<(script|style|svg)\b[\s\S]*?<\/\1>/gi, ' ');
  const trozos = [...s.matchAll(ATRIBUTO)].map((m) => m[1] ?? m[2]);
  for (const m of s.matchAll(/(?:^|>)([^<>]*)(?=<|$)/g)) trozos.push(m[1]);
  return trozos.map((t) => plano(entidades(t))).filter((t) => visible(sinHuecos(t)));
}

/** Los textos de un `.js`, cada uno con si lleva la marca del convenio (`APROBADO…` / `PENDIENTE…`) al lado. */
function deJs(rel, src, clase = ts.ScriptKind.JS) {
  const sf = ts.createSourceFile(rel, src, ts.ScriptTarget.Latest, true, clase);
  if (sf.parseDiagnostics.length) return null;
  const filas = [];
  const lineas = src.split(/\r?\n/);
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
  const mete = (n, via, t) => filas.push({ f: rel, l: lineaDe(n) + 1, via, t, marca: conMarca(n) });
  const usados = new Set();
  const cadenas = new Set();
  const anota = (n, via) => {
    if (ts.isConditionalExpression(n)) { anota(n.whenTrue, via); anota(n.whenFalse, via); return; }
    if (ts.isParenthesizedExpression(n)) { anota(n.expression, via); return; }
    if (!ts.isStringLiteral(n) && !ts.isNoSubstitutionTemplateLiteral(n)) return;
    const t = plano(n.text);
    if (visible(t)) { usados.add(n); mete(n, via, t); }
  };
  (function anda(n) {
    if (ts.isPropertyAssignment(n) && !CLAVE_TECNICA.test(n.name.getText(sf).replace(/['"]/g, ''))) anota(n.initializer, 'objeto');
    else if (ts.isBinaryExpression(n) && n.operatorToken.kind === ts.SyntaxKind.EqualsToken
      && ts.isPropertyAccessExpression(n.left) && PINTADA.test(n.left.name.text)) anota(n.right, 'directo');
    else if (ts.isCallExpression(n)) {
      const c = ts.isPropertyAccessExpression(n.expression) ? n.expression.name.text : n.expression.getText(sf);
      if (LLAMADA.test(c)) n.arguments.forEach((x) => anota(x, 'directo'));
    }
    const plantilla = ts.isTemplateExpression(n);
    if ((plantilla || ts.isStringLiteral(n) || ts.isNoSubstitutionTemplateLiteral(n)) && !usados.has(n)) {
      const txt = plantilla ? n.head.text + n.templateSpans.map((s) => HUECO + s.literal.text).join('') : n.text;
      cadenas.add(plano(txt));
      if (/<\/?[a-z][^>]*>|<[a-z]+[\s>]/i.test(txt)) for (const t of deHtml(txt)) mete(n, 'html en plantilla', t);
    }
    ts.forEachChild(n, anda);
  })(sf);
  return { filas, cadenas };
}

/** `{ruta: contenido}` de los `.js` y `.html` de `public/`: del disco o, con `sha`, de ese commit. */
export function ficherosDe(raiz, sha = null) {
  const out = new Map();
  if (!sha) {
    const anda = (d) => {
      for (const e of fs.readdirSync(path.join(raiz, d), { withFileTypes: true })) {
        const rel = `${d}/${e.name}`;
        if (e.isDirectory()) anda(rel);
        else if (DE_LA_CASA(rel)) out.set(rel, fs.readFileSync(path.join(raiz, rel), 'utf8'));
      }
    };
    anda('public');
    return out;
  }
  const git = (args, input) => execFileSync('git', args, { cwd: raiz, input, maxBuffer: 512 << 20, stdio: ['pipe', 'pipe', 'pipe'] });
  const rutas = git(['ls-tree', '-r', '-z', '--name-only', sha, '--', 'public']).toString('utf8').split('\0').filter(DE_LA_CASA);
  // Un solo proceso de git para todos: uno por fichero son cientos (A23 nº 16).
  const crudo = git(['cat-file', '--batch'], rutas.map((r) => `${sha}:${r}\n`).join(''));
  let i = 0;
  for (const r of rutas) {
    const fin = crudo.indexOf(10, i);
    const bytes = Number(crudo.toString('utf8', i, fin).split(' ')[2]);
    if (!Number.isInteger(bytes)) throw new Error(`CIEGO: git no me dio ${r} en ${sha}`);
    out.set(r, crudo.toString('utf8', fin + 1, fin + 1 + bytes));
    i = fin + 1 + bytes + 1;
  }
  return out;
}

/**
 * Todos los textos de esos ficheros. `noParsean` se devuelve: un fichero que no se sabe leer no está limpio.
 * `cadenas` son TODAS las del código, también las que ninguna vía juzga: valen para saber si un texto ya estaba.
 */
export function textosDe(ficheros) {
  const filas = [];
  const noParsean = [];
  const cadenas = new Set();
  for (const [rel, src] of ficheros) {
    if (rel.endsWith('.html')) {
      for (const t of deHtml(src)) filas.push({ f: rel, l: 0, via: '.html', t, marca: false });
      continue;
    }
    const x = deJs(rel, src);
    if (!x) { noParsean.push(rel); continue; }
    filas.push(...x.filas);
    for (const c of x.cadenas) cadenas.add(c);
  }
  return { filas, cadenas, noParsean, ficheros: ficheros.size };
}

const escapa = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/**
 * ¿Lo firmó quien puede? Contesta con los literales de las fichas que CUENTAN (`aprobacionesDeMicrocopy`, que
 * mira quién firma), por identidad y no por subcadena. Un hueco casa con lo que la ficha ponga en su sitio.
 */
export function firmadorDe(aprobaciones) {
  const literales = new Set(aprobaciones.filter((a) => a.aprobada).flatMap((a) => a.literales.map(plano)));
  const lista = [...literales];
  return (t) => {
    if (literales.has(t)) return true;
    if (!t.includes(HUECO)) return false;
    const re = new RegExp(`^${t.split(HUECO).map(escapa).join('.{1,80}?')}$`);
    return lista.some((l) => re.test(l));
  };
}

/** Lo que tumba: sin marca, sin firma, y la base no lo tenía en NINGÚN fichero. Mover o copiar no es nuevo. */
export function nuevosSinFirma(ahora, base, firmado) {
  const deAntes = new Set([...base.cadenas, ...base.filas.map((q) => q.t)]);
  return ahora.filas.filter((q) => !q.marca && !deAntes.has(q.t) && !firmado(q.t));
}

/**
 * De ésos, los que la base no tenía TAMPOCO en `src/`: un texto que pasa del servidor a la pantalla no es nuevo.
 * Solo abre los `.ts` que lo llevan escrito, y ahí lo compara por AST: que lo nombre un comentario no cuenta.
 */
export function quitaLosDelServidor(raiz, sha, filas) {
  const git = (...a) => execFileSync('git', a, { cwd: raiz, encoding: 'utf8', maxBuffer: 512 << 20, stdio: ['ignore', 'pipe', 'pipe'] });
  const enElServidor = (texto) => {
    let rutas;
    try {
      rutas = git('grep', '-l', '-z', '-F', '-e', texto.split(HUECO)[0].trim() || texto, sha, '--', 'src/*.ts').split('\0').filter(Boolean);
    } catch (e) { if (e.status === 1) return false; throw e; }
    return rutas.some((r) => deJs('x.ts', git('show', r), ts.ScriptKind.TS)?.cadenas.has(texto));
  };
  const memo = new Map();
  return filas.filter((q) => {
    if (!memo.has(q.t)) memo.set(q.t, enElServidor(q.t));
    return !memo.get(q.t);
  });
}
