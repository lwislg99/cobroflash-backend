// SCRUM-1896 (hotfix del piloto, SCRUM-1893) · EL LOGO, VISTO EN EL DOCUMENTO ANTES DE GUARDARLO.
//
// Ajustes › Marca ya dejaba subir el logo, pero la única vista previa era una miniatura de 44 px:
// nada enseñaba cómo queda EN el presupuesto. Ahora hay una miniatura de la cabecera del PDF, que se
// pinta con lo elegido ANTES de «Guardar cambios», y dos límites: el peso del original (10 MB, se
// rechaza) y un ancho de menos de 200 px (se avisa, no se impide).
//
// La miniatura es FIEL o no sirve: sus medidas viven en `styles.css` (`.logo-doc*`) y este test las
// ata al PDF real, leyendo `generateQuotePdf` por AST (margen, caja `fit` del logo, tamaño de los dos
// textos) y el ancho del A4 de pdfkit corriéndolo. Si el PDF cambia, cae aquí.
// Literales: SCRUM-1656 c.23137 (uso nº33). El TAMAÑO elegible del logo es SCRUM-1921, no esto.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { cargarDashboard, pintarVista, todos } from './_banco-vistas.mjs';

// Las mutaciones que este banco CAZA (catálogo del meta-guard, SCRUM-1387).
export const MUTACIONES_QUE_ME_TUMBAN = [
  { fichero: 'public/dashboard/css/styles.css', de: 'width: calc(110 * var(--pt))', a: 'width: calc(120 * var(--pt))', cae: 'SCRUM-1896 · 🔴 TABLA = PDF: margen, caja del logo y tamaños de la miniatura son los de `generateQuotePdf`' },
  { fichero: 'public/dashboard/css/styles.css', de: '--pt: calc(100cqw / 595);', a: '--pt: calc(100cqw / 600);', cae: 'SCRUM-1896 · 🔴 la miniatura usa la escala del A4 de pdfkit (corrido, no supuesto)' },
  { fichero: 'public/dashboard/css/styles.css', de: 'object-fit: contain; object-position: left top; }', a: 'object-fit: fill; object-position: left top; }', cae: 'SCRUM-1896 · 🔴 TABLA = PDF: margen, caja del logo y tamaños de la miniatura son los de `generateQuotePdf`' },
  { fichero: 'public/dashboard/js/settingsView.js', de: 'if (!(file.size <= LOGO_PESO_MAX))', a: 'if (false)', cae: 'SCRUM-1896 · 🔴 más de 10 MB se rechaza con su motivo, sin leer el fichero ni cambiar el logo' },
  { fichero: 'public/dashboard/js/settingsView.js', de: 'if (!(file.size <= LOGO_PESO_MAX))', a: 'if (!(file.size < LOGO_PESO_MAX))', cae: 'SCRUM-1896 · CONTROL del límite: 10 MB justos SÍ entran' },
  { fichero: 'public/dashboard/js/settingsView.js', de: 'logoDocAviso.hidden = !(ancho > 0 && ancho < LOGO_ANCHO_MIN);', a: 'logoDocAviso.hidden = true;', cae: 'SCRUM-1896 · un logo de menos de 200 px se deja usar, pero se avisa (L5); 200 px no avisa' },
  { fichero: 'public/dashboard/js/settingsView.js', de: 'logoGuardado = fLogoUrl.input.value; // SCRUM-1896: lo cargado ES lo guardado', a: '// mutado', cae: 'SCRUM-1896 · un logo ya guardado se enseña en la miniatura y NO sale como pendiente' },
  { fichero: 'public/dashboard/js/settingsView.js', de: 'if (v) logoDocImg.src = v; else', a: 'if (false) logoDocImg.src = v; else', cae: 'SCRUM-1896 · 🔴 elegir un logo lo enseña EN el documento antes de guardar, y avisa de que no está guardado' },
];

const RAIZ = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const require = createRequire(import.meta.url);
const ts = require('typescript');

const T = {
  titulo: 'Así se verá en tus presupuestos',
  documento: 'Presupuesto',
  numero: 'Presupuesto #1',
  pendiente: 'Todavía no está guardado. Pulsa «Guardar cambios» para usarlo.',
  pesado: 'El logo pesa demasiado (máx. 10 MB). Prueba con una imagen más ligera.',
  pequeno: 'Tu logo es pequeño y puede verse borroso en el PDF. Si tienes uno más grande, mejor.',
  pista: 'PNG, JPG o WebP, hasta 10 MB. Saldrá en tus PDFs y en la página que ve tu cliente.',
};

// ═══ ① LO QUE EL PDF HACE DE VERDAD ════════════════════════════════════════════════════════════

function medirPdfDelPresupuesto() {
  const ruta = path.join(RAIZ, 'src/modules/invoicing/infra/pdf/pdf.service.ts');
  const sf = ts.createSourceFile(ruta, fs.readFileSync(ruta, 'utf8'), ts.ScriptTarget.Latest, true);
  let fn = null;
  const buscar = (n) => {
    if (ts.isFunctionDeclaration(n) && n.name && n.name.text === 'generateQuotePdf') fn = n;
    ts.forEachChild(n, buscar);
  };
  buscar(sf);
  if (!fn) return null;
  const num = (e) => (e && ts.isNumericLiteral(e) ? Number(e.text) : null);
  const prop = (obj, nombre) => obj.properties.find((p) => ts.isPropertyAssignment(p) && p.name.getText(sf) === nombre);
  // El `.fontSize(n)` de la cadena que termina en un `.text(…)`.
  const tamanoDeLaCadena = (llamada) => {
    let e = llamada.expression.expression;
    while (e) {
      if (ts.isCallExpression(e) && ts.isPropertyAccessExpression(e.expression) && e.expression.name.text === 'fontSize') return num(e.arguments[0]);
      e = ts.isCallExpression(e) ? e.expression.expression : (ts.isPropertyAccessExpression(e) ? e.expression : null);
    }
    return null;
  };
  const m = { margen: null, fit: null, titulo: null, numero: null };
  const visitar = (n) => {
    if (ts.isNewExpression(n) && n.expression.getText(sf) === 'PDFDocument' && n.arguments && ts.isObjectLiteralExpression(n.arguments[0])) {
      const p = prop(n.arguments[0], 'margin');
      if (p) m.margen = num(p.initializer);
    }
    if (ts.isCallExpression(n) && ts.isPropertyAccessExpression(n.expression)) {
      const nombre = n.expression.name.text;
      if (nombre === 'image' && n.arguments[0] && n.arguments[0].getText(sf) === 'logoBuf' && ts.isObjectLiteralExpression(n.arguments[3])) {
        const p = prop(n.arguments[3], 'fit');
        if (p && ts.isArrayLiteralExpression(p.initializer)) m.fit = p.initializer.elements.map(num);
      }
      if (nombre === 'text' && n.arguments[0]) {
        const a = n.arguments[0];
        if (ts.isIdentifier(a) && a.text === 'QUOTE_LABEL') m.titulo = tamanoDeLaCadena(n);
        if (ts.isTemplateExpression(a) && a.templateSpans[0] && a.templateSpans[0].expression.getText(sf) === 'QUOTE_LABEL'
          && a.templateSpans[0].literal.text.startsWith(' #')) m.numero = tamanoDeLaCadena(n);
      }
    }
    ts.forEachChild(n, visitar);
  };
  visitar(fn);
  return m;
}

function cssDe(selector) {
  const css = fs.readFileSync(path.join(RAIZ, 'public/dashboard/css/styles.css'), 'utf8');
  const i = css.indexOf(`\n${selector} {`);
  if (i < 0) return null;
  return css.slice(i, css.indexOf('}', i));
}
const pts = (bloque, propiedad) => {
  const m = new RegExp(`(?:^|[;{\\s])${propiedad}:\\s*calc\\((\\d+(?:\\.\\d+)?) \\* var\\(--pt\\)\\)`).exec(bloque || '');
  return m ? Number(m[1]) : null;
};

test('SCRUM-1896 · SUELO: leo el PDF del presupuesto (margen, caja del logo y los dos tamaños)', () => {
  const m = medirPdfDelPresupuesto();
  assert.ok(m, '🔴 CIEGO: no encuentro `generateQuotePdf` en pdf.service.ts');
  for (const k of ['margen', 'titulo', 'numero']) assert.equal(typeof m[k], 'number', `🔴 CIEGO: no leo «${k}» del PDF (${JSON.stringify(m)})`);
  assert.ok(Array.isArray(m.fit) && m.fit.length === 2 && m.fit.every((x) => typeof x === 'number'), `🔴 CIEGO: no leo el \`fit\` del logo (${JSON.stringify(m.fit)})`);
});

test('SCRUM-1896 · 🔴 la miniatura usa la escala del A4 de pdfkit (corrido, no supuesto)', () => {
  const PDFDocument = require('pdfkit');
  const doc = new PDFDocument({ size: 'A4', margin: 50 });
  const ancho = doc.page.width;
  doc.end();
  const hoja = cssDe('.logo-doc__hoja');
  assert.ok(hoja, '🔴 CIEGO: no hay `.logo-doc__hoja` en styles.css');
  const m = /--pt:\s*calc\(100cqw \/ (\d+(?:\.\d+)?)\)/.exec(hoja);
  assert.ok(m, '🔴 la hoja no define 1 pt = 100cqw / <ancho del A4>');
  assert.equal(Number(m[1]), Math.round(ancho), `🔴 la miniatura escala sobre ${m[1]} pt y el A4 de pdfkit mide ${ancho}`);
});

test('SCRUM-1896 · 🔴 TABLA = PDF: margen, caja del logo y tamaños de la miniatura son los de `generateQuotePdf`', () => {
  const m = medirPdfDelPresupuesto();
  const caja = cssDe('.logo-doc__caja');
  const titulos = cssDe('.logo-doc__titulos');
  assert.ok(caja && titulos, '🔴 CIEGO: faltan `.logo-doc__caja` o `.logo-doc__titulos` en styles.css');
  assert.deepEqual([pts(caja, 'width'), pts(caja, 'height')], m.fit, '🔴 la caja del logo en pantalla no es la del PDF');
  assert.deepEqual([pts(caja, 'left'), pts(caja, 'top')], [m.margen, m.margen], '🔴 el logo no está donde lo pone el PDF');
  assert.deepEqual([pts(titulos, 'right'), pts(titulos, 'top')], [m.margen, m.margen], '🔴 los títulos no están donde los pone el PDF');
  assert.equal(pts(cssDe('.logo-doc__documento'), 'font-size'), m.titulo, '🔴 «Presupuesto» no lleva el tamaño del PDF');
  assert.equal(pts(cssDe('.logo-doc__numero'), 'font-size'), m.numero, '🔴 el número no lleva el tamaño del PDF');
  // Y cómo encaja pdfkit una imagen en `fit` sin `align`/`valign`: sin deformar, arriba a la izquierda.
  const img = cssDe('.logo-doc__img');
  assert.match(img || '', /object-fit:\s*contain/, '🔴 la miniatura deforma el logo (pdfkit lo encaja con su proporción)');
  assert.match(img || '', /object-position:\s*left top/, '🔴 la miniatura no pega el logo arriba a la izquierda, como pdfkit');
});

// ═══ ② LA PANTALLA MONTADA ═════════════════════════════════════════════════════════════════════

/** Dobles del navegador para leer un fichero: FileReader, Image (con el ancho que se le diga) y canvas. */
function instalarLectorDeImagen(banco, anchoDeLaImagen) {
  banco.ctx.FileReader = class {
    readAsDataURL() { this.result = 'data:image/png;base64,ORIGINAL'; setTimeout(() => this.onload && this.onload(), 0); }
  };
  banco.ctx.Image = class {
    set src(v) { this._src = v; this.width = anchoDeLaImagen; this.height = Math.round(anchoDeLaImagen / 3); setTimeout(() => this.onload && this.onload(), 0); }
    get src() { return this._src; }
  };
  const crear = banco.ctx.document.createElement.bind(banco.ctx.document);
  banco.ctx.document.createElement = (tag) => {
    if (String(tag).toLowerCase() !== 'canvas') return crear(tag);
    return { width: 0, height: 0, getContext: () => ({ drawImage() {} }), toDataURL: () => 'data:image/png;base64,REESCALADO' };
  };
}

const espera = () => new Promise((r) => setTimeout(r, 5));

async function montar(logoUrl = null) {
  const banco = cargarDashboard(RAIZ, {
    datos: (url) => (/\/admin\/(merchant|me)\b/.test(String(url)) ? { country: 'ES', name: 'Taller Ruiz', logoUrl } : []),
  });
  const r = await pintarVista(banco, 'renderSettingsView');
  assert.equal(r.error, null, `🔴 SUELO: Ajustes no monta (${r.error && r.error.message})`);
  for (let i = 0; i < 5; i++) await espera();
  const nodos = () => todos(r.contenedor);
  const por = (v) => nodos().find((n) => n.getAttribute && n.getAttribute('data-logo') === v);
  const clase = (c) => nodos().find((n) => String(n.className || '').split(/\s+/).includes(c));
  const selector = nodos().find((n) => n.tagName === 'INPUT' && n.type === 'file' && /image\/png/.test(String(n.accept || '')));
  const alerta = () => nodos().find((n) => /\balert\b/.test(String(n.className)) && n.style && n.style.display === 'block');
  return { banco, r, nodos, por, clase, selector, alerta };
}

async function elegir(v, fichero) {
  v.selector.files = [fichero];
  v.selector.disparar('change');
  for (let i = 0; i < 5; i++) await espera();
}

const texto = (n) => String((n && n.textContent) || '').trim();

test('SCRUM-1896 · la miniatura está en Marca, con sus textos firmados, y la pista es L6', async () => {
  const v = await montar();
  assert.ok(v.selector, '🔴 CIEGO: no encuentro el selector de fichero del logo');
  const doc = v.por('vista-previa');
  assert.ok(doc, '🔴 no hay miniatura del documento junto al logo');
  assert.equal(texto(v.clase('logo-doc__titulo')), T.titulo);
  assert.equal(texto(v.clase('logo-doc__documento')), T.documento);
  assert.equal(texto(v.clase('logo-doc__numero')), T.numero);
  assert.ok(v.nodos().some((n) => texto(n) === T.pista), '🔴 la pista del logo no es la firmada (L6)');
  // Sin logo, el PDF no pinta caja: la miniatura tampoco. Y no hay nada pendiente de guardar.
  assert.equal(v.clase('logo-doc__caja').hidden, true, '🔴 sin logo, la miniatura pinta una caja que el PDF no pinta');
  assert.equal(v.por('pendiente').hidden, true, '🔴 sin tocar nada, dice que hay algo sin guardar');
});

test('SCRUM-1896 · 🔴 elegir un logo lo enseña EN el documento antes de guardar, y avisa de que no está guardado', async () => {
  const v = await montar();
  instalarLectorDeImagen(v.banco, 600);
  await elegir(v, { type: 'image/png', size: 300 * 1024, name: 'logo.png' });
  assert.equal(v.clase('logo-doc__caja').hidden, false, '🔴 elegido el logo, la miniatura no lo pinta');
  assert.equal(v.clase('logo-doc__img').src, 'data:image/png;base64,REESCALADO', '🔴 la miniatura no enseña lo que se va a guardar (el reescalado)');
  assert.equal(v.por('pendiente').hidden, false, '🔴 no dice que el logo aún no está guardado');
  assert.equal(texto(v.por('pendiente')), T.pendiente);
  assert.equal(v.por('pequeno').hidden, true, '🔴 avisa de logo pequeño con 600 px');
});

test('SCRUM-1896 · un logo ya guardado se enseña en la miniatura y NO sale como pendiente', async () => {
  const v = await montar('data:image/png;base64,GUARDADO');
  assert.equal(v.clase('logo-doc__img').src, 'data:image/png;base64,GUARDADO', '🔴 la miniatura no enseña el logo guardado');
  assert.equal(v.por('pendiente').hidden, true, '🔴 el logo que llegó del servidor sale como «no guardado»');
});

test('SCRUM-1896 · 🔴 más de 10 MB se rechaza con su motivo, sin leer el fichero ni cambiar el logo', async () => {
  const v = await montar();
  let leido = false;
  v.banco.ctx.FileReader = class { readAsDataURL() { leido = true; } };
  await elegir(v, { type: 'image/jpeg', size: 10 * 1024 * 1024 + 1, name: 'foto.jpg' });
  assert.equal(texto(v.alerta()), T.pesado, '🔴 el rechazo por peso no dice L4');
  assert.equal(leido, false, '🔴 leyó un original de más de 10 MB');
  assert.equal(v.clase('logo-doc__caja').hidden, true, '🔴 un logo rechazado acabó en la miniatura');
  assert.equal(v.por('pendiente').hidden, true, '🔴 un rechazo dejó algo pendiente de guardar');
});

test('SCRUM-1896 · CONTROL del límite: 10 MB justos SÍ entran', async () => {
  const v = await montar();
  instalarLectorDeImagen(v.banco, 600);
  await elegir(v, { type: 'image/jpeg', size: 10 * 1024 * 1024, name: 'foto.jpg' });
  assert.equal(v.clase('logo-doc__caja').hidden, false, '🔴 10 MB justos se rechazaron: el tope es «máx. 10 MB»');
});

test('SCRUM-1896 · un logo de menos de 200 px se deja usar, pero se avisa (L5); 200 px no avisa', async () => {
  const v = await montar();
  instalarLectorDeImagen(v.banco, 120);
  await elegir(v, { type: 'image/png', size: 2000, name: 'mini.png' });
  assert.equal(v.clase('logo-doc__caja').hidden, false, '🔴 un logo pequeño se rechazó: sólo se avisa');
  assert.equal(v.por('pequeno').hidden, false, '🔴 no avisa de un logo de 120 px');
  assert.equal(texto(v.por('pequeno')), T.pequeno);
  const w = await montar();
  instalarLectorDeImagen(w.banco, 200);
  await elegir(w, { type: 'image/png', size: 2000, name: 'justo.png' });
  assert.equal(w.por('pequeno').hidden, true, '🔴 avisa con 200 px: el umbral es «menos de 200»');
});

test('SCRUM-1896 · «Quitar» deja el documento sin logo, como el PDF, y pendiente de guardar', async () => {
  const v = await montar('data:image/png;base64,GUARDADO');
  const quitar = v.nodos().find((n) => n.tagName === 'BUTTON' && texto(n) === 'Quitar');
  assert.ok(quitar, '🔴 CIEGO: no hay «Quitar» con un logo guardado');
  quitar.click();
  assert.equal(v.clase('logo-doc__caja').hidden, true, '🔴 quitado el logo, la miniatura lo sigue pintando');
  assert.equal(v.por('pendiente').hidden, false, '🔴 quitar el logo no dice que falta guardar');
});
