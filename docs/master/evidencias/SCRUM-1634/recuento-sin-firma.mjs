// SCRUM-1634 (aceptación 1) · cuántos rótulos de `public/` están como las cinco categorías de gasto:
// en pantalla, sin comentario de convenio (el censo de SCRUM-1157 no los ve) y sin firma encontrable.
// Solo lee. Uso, desde la raíz: node docs/master/evidencias/SCRUM-1634/recuento-sin-firma.mjs [salida.json]
//
// «Firma encontrable» = el literal exacto sale, delimitado, en un documento de aprobación. Que salga no prueba
// que la firma sea de ESTA pantalla. NO se cuentan los textos escritos dentro de plantillas de HTML.
import fs from 'node:fs';
import path from 'node:path';
import ts from 'typescript';
import { censar, claseDeComentario, RAIZ } from '../../../../scripts/_censo-convenio-microcopy.mjs';

const listar = (d, re) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => {
  const p = path.join(d, e.name);
  return e.isDirectory() ? listar(p, re) : re.test(e.name) ? [p] : [];
});
const FUENTES = listar(path.join(RAIZ, 'public'), /\.js$/).filter((f) => !/[\\/]vendor[\\/]|\.min\.js$/.test(f));
const DOCS = [...listar(path.join(RAIZ, 'docs/microcopy'), /\.md$/),
  path.join(RAIZ, 'docs/MICROCOPY_APROBADA_SIN_APLICAR.md'), path.join(RAIZ, 'docs/YAQU_MASTER.md')];
const corpus = DOCS.map((f) => fs.readFileSync(f, 'utf8')).join('\n');

const escapa = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const firmado = (t) => corpus.includes(t)
  && new RegExp(`(?:[«"“\`*|]|^>)\\s*${escapa(t)}\\s*(?:[»"”\`*|]|$)`, 'm').test(corpus);

/** Texto que lee una persona: ni código, ni HTML, ni clases, ni rutas. */
const visible = (t) => /[a-záéíóúñ]{2}/i.test(t)
  && !/[<>{}=;]|^https?:|^\/|^[a-z0-9_.:-]+$|^[A-Z0-9_]+$/.test(t)
  && !/^[a-z0-9-]+( [a-z0-9-]*-[a-z0-9-]*)+$/.test(t)
  && !/^M ?[\d.]+[ ,][\d.]+/.test(t) // el trazo de un icono
  && /^[^a-z]|\s/.test(t);
const CLAVE_TECNICA = /^(className|class|id|type|method|icon|svg|style|event|key|code|locale|timeZone|rel|target|headers|Accept|Content-Type|href|url|ruta|selector|d)$/;
const PROPIEDAD_PINTADA = /^(textContent|placeholder|title|innerText|ariaLabel|alt)$/;
const LLAMADA_PINTADA = /^(showToast|alert|confirm|setStatus|avisoDeFallo)$/;

const filas = [];
const noParsean = [];
for (const f of FUENTES) {
  const rel = path.relative(RAIZ, f).replace(/\\/g, '/');
  const src = fs.readFileSync(f, 'utf8');
  const sf = ts.createSourceFile(rel, src, ts.ScriptTarget.Latest, true, ts.ScriptKind.JS);
  if (sf.parseDiagnostics.length) { noParsean.push(rel); continue; }
  const lineas = src.split('\n');
  const lineaDe = (n) => sf.getLineAndCharacterOfPosition(n.getStart(sf)).line;

  /** Comentario de convenio en su línea, en la de encima, o encima de un objeto o sentencia que lo contiene. */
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
  const anota = (n, via) => {
    if (ts.isConditionalExpression(n)) { anota(n.whenTrue, via); anota(n.whenFalse, via); return; }
    if (ts.isParenthesizedExpression(n)) { anota(n.expression, via); return; }
    if (!ts.isStringLiteral(n) && !ts.isNoSubstitutionTemplateLiteral(n)) return;
    const t = n.text.trim();
    if (visible(t)) filas.push({ fichero: rel, linea: lineaDe(n) + 1, via, t, marca: conMarca(n), firma: firmado(t) });
  };
  (function recorre(n) {
    if (ts.isPropertyAssignment(n) && !CLAVE_TECNICA.test(n.name.getText(sf).replace(/['"]/g, ''))) anota(n.initializer, 'objeto');
    else if (ts.isBinaryExpression(n) && n.operatorToken.kind === ts.SyntaxKind.EqualsToken
      && ts.isPropertyAccessExpression(n.left) && PROPIEDAD_PINTADA.test(n.left.name.text)) anota(n.right, 'directo');
    else if (ts.isCallExpression(n)) {
      const c = ts.isPropertyAccessExpression(n.expression) ? n.expression.name.text : n.expression.getText(sf);
      if (LLAMADA_PINTADA.test(c)) n.arguments.forEach((a) => anota(a, 'directo'));
    }
    ts.forEachChild(n, recorre);
  })(sf);
}

const huerfanas = filas.filter((q) => !q.marca && !q.firma);
const cuenta = (via) => {
  const x = filas.filter((q) => q.via === via);
  const s = x.filter((q) => !q.marca && !q.firma);
  return { textos: x.length, conMarca: x.filter((q) => q.marca).length, sinMarcaConFirma: x.filter((q) => !q.marca && q.firma).length,
    sinMarcaNiFirma: s.length, distintos: new Set(s.map((q) => q.t)).size, ficheros: new Set(s.map((q) => q.fichero)).size };
};
console.log(JSON.stringify({ ficheros: FUENTES.length, noParsean, documentos: DOCS.length, hojasDelCenso: censar().hojas?.length,
  objeto: cuenta('objeto'), directo: cuenta('directo'), distintosEnTotal: new Set(huerfanas.map((q) => q.t)).size }, null, 1));

const panel = huerfanas.filter((q) => q.fichero.startsWith('public/dashboard/'));
console.log(`PANEL (public/dashboard): ${panel.length} apariciones · ${new Set(panel.map((q) => q.t)).size} textos distintos`);

const CONTROL = ['Materiales', 'Desplazamiento', 'Herramientas', 'Subcontrata', 'Otros', 'Alquiler de local'];
console.log('CONTROL · ' + filas.filter((q) => q.fichero.endsWith('/expensesView.js') && q.linea < 20 && CONTROL.includes(q.t))
  .map((q) => `${q.t}: marca=${q.marca} firma=${q.firma}`).join(' · '));

const porFichero = {};
for (const q of huerfanas) porFichero[q.fichero] = (porFichero[q.fichero] || 0) + 1;
console.log(Object.entries(porFichero).sort((a, b) => b[1] - a[1]).slice(0, 12).map(([k, n]) => `${n} ${k}`).join('\n'));

if (process.argv[2]) fs.writeFileSync(process.argv[2], '[\n' + huerfanas.map((q) => JSON.stringify({ donde: `${q.fichero}:${q.linea}`, via: q.via, t: q.t })).join(',\n') + '\n]\n');
else for (let i = 0; i < huerfanas.length; i += Math.ceil(huerfanas.length / 24)) console.log('muestra ·', huerfanas[i].via, `${huerfanas[i].fichero}:${huerfanas[i].linea}`, '·', huerfanas[i].t.slice(0, 80));
