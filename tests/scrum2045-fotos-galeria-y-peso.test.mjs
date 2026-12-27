// SCRUM-2045 · FOTOS: ELEGIRLAS DE LA GALERÍA Y QUE PESEN POCO.
//
// Petición del PILOTO-1 que trajo el fundador (panel, 11-dic-2026 18:28Z), literal: «1 ademas de
// sacar fotos con el movil elegirlas de la galeria […] 3 las fotos ocupan mucho apra nuestra base de
// datos? quizas cuadnos e suban que se conviertan en un formato que no ocupe nada».
//
// LO QUE ESTE FICHERO FIJA, leyendo las fuentes con el AST de TypeScript (no con grep):
//   🔴 «hay capture»: ningún <input type=file> de imagen lleva `capture` —en el móvil abre la cámara
//      directamente y no deja elegir de la galería—, salvo UNO con su motivo escrito: el botón
//      «Hacer foto» del alta de gastos del jefe, que tiene al lado su gemelo «Elegir foto» sin él
//      (SCRUM-1155). La excepción solo vale mientras el gemelo exista.
//   🔴 «sube sin reducir»: ningún fichero elegido se lee a data-URI para SUBIRLO fuera de
//      `fotoParaGuardar` (expensesView.js). Lo que sí lo lee, cada uno con su motivo: la propia
//      función (`fileToBase64`), la vista previa del gasto (`mostrarFotoElegida`, no se manda) y el
//      logo de Ajustes (su propia compresión a ≤512 px: el encargo dice que no se toca).
//   🔴 cada llamada a `fotoParaGuardar` dice PARA QUÉ es la foto (`'obra'` o `'ticket'`), y la tabla
//      de lados dice cuánto: obra ≤ 1600 px, ticket 2000 px (lo que SCRUM-947 midió legible).
//   🔴 el censo de inputs de imagen se compara como CONJUNTO: uno nuevo tumba el test hasta que
//      alguien escriba aquí su regla (galería, y si se reduce o por qué no).
// Y con el banco, la función de verdad: una foto de 16 MP que CABÍA en la petición se mandaba tal
// cual (4624×3468, sin tocar); ahora se reduce al lado de su uso. La pequeña no se toca.
//
// Lo que NO mide: un móvil de verdad (qué menú abre cada sistema sin `capture`), ni los KB reales
// de una foto real — eso está medido en el navegador y apuntado en docs/master/SCRUM-2045.md.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';
import { cargarDashboard } from './_banco-vistas.mjs';

const RAIZ = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const JS = path.join(RAIZ, 'public', 'dashboard', 'js');

// ── El instrumento ────────────────────────────────────────────────────────────────────────────

function ficherosJs() {
  return fs.readdirSync(JS).filter((f) => f.endsWith('.js')).sort();
}
function arbol(nombre, codigo) {
  return ts.createSourceFile(nombre, codigo ?? fs.readFileSync(path.join(JS, nombre), 'utf8'), ts.ScriptTarget.Latest, true, ts.ScriptKind.JS);
}
function recorrer(n, fn) { fn(n); ts.forEachChild(n, (h) => recorrer(h, fn)); }

/** El texto de un literal de cadena o de plantilla (las partes fijas; lo interpolado no cuenta). */
function textoLiteral(n) {
  if (ts.isStringLiteral(n) || ts.isNoSubstitutionTemplateLiteral(n)) return n.text;
  if (ts.isTemplateExpression(n)) return n.head.text + n.templateSpans.map((s) => '${}' + s.literal.text).join('');
  return null;
}
/** La función con nombre que envuelve a `n` (declaración, o `const x = () =>`), o «(arriba)». */
function funcionQueEnvuelve(n) {
  for (let p = n.parent; p; p = p.parent) {
    if (ts.isFunctionDeclaration(p) && p.name) return p.name.text;
    if ((ts.isArrowFunction(p) || ts.isFunctionExpression(p)) && p.parent && ts.isVariableDeclaration(p.parent) && ts.isIdentifier(p.parent.name)) return p.parent.name.text;
  }
  return '(arriba)';
}

/**
 * Los <input type=file> que aceptan imágenes, de dos formas: escritos en HTML dentro de un literal
 * (`<input type="file" … accept="image/*">`), o creados con `createElement` y su `X.accept = '…image…'`.
 * Cada uno sale con su CLAVE (id, data-atributo o variable) y si lleva `capture`.
 */
function inputsDeImagen(nombre, sf) {
  const fuera = [];
  // Las variables con `capture` puesto a mano: `x.setAttribute('capture', …)` o `x.capture = …`.
  const conCapture = new Set();
  recorrer(sf, (n) => {
    if (ts.isCallExpression(n) && ts.isPropertyAccessExpression(n.expression) && n.expression.name.text === 'setAttribute'
      && n.arguments[0] && textoLiteral(n.arguments[0]) === 'capture') conCapture.add(n.expression.expression.getText(sf));
    if (ts.isBinaryExpression(n) && n.operatorToken.kind === ts.SyntaxKind.EqualsToken && ts.isPropertyAccessExpression(n.left)
      && n.left.name.text === 'capture') conCapture.add(n.left.expression.getText(sf));
  });
  recorrer(sf, (n) => {
    const t = textoLiteral(n);
    if (t !== null && !ts.isTemplateExpression(n.parent)) {
      for (const m of t.matchAll(/<input\b[^>]*>/g)) {
        const tag = m[0];
        if (!/type="file"/.test(tag) || !/accept="[^"]*image/.test(tag)) continue;
        const clave = (/\bid="([^"]+)"/.exec(tag) || /\b(data-[a-z-]+)="/.exec(tag) || [, '?'])[1];
        fuera.push({ fichero: nombre, clave, capture: /\bcapture\b/.test(tag), literal: t });
      }
    }
    if (ts.isBinaryExpression(n) && n.operatorToken.kind === ts.SyntaxKind.EqualsToken && ts.isPropertyAccessExpression(n.left)
      && n.left.name.text === 'accept') {
      const v = textoLiteral(n.right);
      if (v !== null && /image/.test(v)) {
        const variable = n.left.expression.getText(sf);
        fuera.push({ fichero: nombre, clave: variable, capture: conCapture.has(variable), literal: null });
      }
    }
  });
  return fuera;
}

/** Cada `readAsDataURL(…)`: dónde está. */
function lecturasADataUri(nombre, sf) {
  const fuera = [];
  recorrer(sf, (n) => {
    if (ts.isCallExpression(n) && ts.isPropertyAccessExpression(n.expression) && n.expression.name.text === 'readAsDataURL') {
      fuera.push(`${nombre} · ${funcionQueEnvuelve(n)}`);
    }
  });
  return fuera;
}

/** Cada llamada a `fotoParaGuardar(…)` (a pelo o `window.fotoParaGuardar`): con qué USO. */
function llamadasAFotoParaGuardar(nombre, sf) {
  const fuera = [];
  recorrer(sf, (n) => {
    if (!ts.isCallExpression(n)) return;
    const e = n.expression;
    const es = (ts.isIdentifier(e) && e.text === 'fotoParaGuardar')
      || (ts.isPropertyAccessExpression(e) && e.name.text === 'fotoParaGuardar');
    if (!es) return;
    const uso = n.arguments[1] ? textoLiteral(n.arguments[1]) : null;
    fuera.push(`${nombre} · ${uso === null ? '(sin uso)' : uso}`);
  });
  return fuera;
}

/** La tabla `FOTO_LADO_POR_USO = { … }` de expensesView.js, leída del AST. */
function tablaDeLados() {
  const sf = arbol('expensesView.js');
  let tabla = null;
  recorrer(sf, (n) => {
    if (ts.isVariableDeclaration(n) && ts.isIdentifier(n.name) && n.name.text === 'FOTO_LADO_POR_USO'
      && n.initializer && ts.isObjectLiteralExpression(n.initializer)) {
      tabla = {};
      for (const p of n.initializer.properties) {
        if (ts.isPropertyAssignment(p) && ts.isNumericLiteral(p.initializer)) tabla[p.name.getText(sf)] = Number(p.initializer.text);
      }
    }
  });
  return tabla;
}

// ── El censo, una sola vez ───────────────────────────────────────────────────────────────────

const FICHEROS = ficherosJs();
const INPUTS = [];
const LECTURAS = [];
const LLAMADAS = [];
for (const f of FICHEROS) {
  const sf = arbol(f);
  INPUTS.push(...inputsDeImagen(f, sf));
  LECTURAS.push(...lecturasADataUri(f, sf));
  LLAMADAS.push(...llamadasAFotoParaGuardar(f, sf));
}

// Cada input de imagen del panel, con su regla. Uno que no esté aquí tumba el test (y uno que
// desaparezca, también): la lista es de POBLACIÓN.
const REGLAS = {
  'parteFotos.js · data-parte-foto-fichero': 'galería · se reduce (obra)',
  'parteFotos.js · data-documento-foto-fichero': 'galería · se reduce (obra)',
  'parteFotos.js · data-trabajo-foto-fichero': 'galería · se reduce (obra)',
  'parteLista.js · data-lista-fichero': 'galería · se reduce (obra): sube por el mismo camino que la galería del parte (SCRUM-2198)',
  'albaranDetailView.js · input': 'galería · se reduce (obra)',
  'gastosDelTrabajo.js · foto': 'galería · se reduce (ticket)',
  'expensesView.js · exp-receipt': 'galería · se reduce (ticket)',
  'expensesView.js · exp-receipt-camara': 'CÁMARA a propósito: su gemelo «Elegir foto» es exp-receipt (SCRUM-1155)',
  'customerDetailView.js · input': 'galería · NO se reduce: documento del cliente (boletín, plano), PDF o imagen, va tal cual',
  'settingsView.js · logoFile': 'galería · NO se toca aquí: el logo tiene su propia compresión (≤512 px)',
};
const CAMARA_A_PROPOSITO = 'expensesView.js · exp-receipt-camara';
const SU_GEMELO = 'expensesView.js · exp-receipt';

const clave = (i) => `${i.fichero} · ${i.clave}`;

// ── Los controles del instrumento (A3: un cero no es «limpio») ───────────────────────────────

test('SCRUM-2045 · suelo: el censo declara su POBLACIÓN y ve lo que sabemos que está', () => {
  assert.ok(FICHEROS.length >= 100, `🔴 SUELO: solo ${FICHEROS.length} ficheros en public/dashboard/js`);
  assert.ok(INPUTS.length >= 9, `🔴 SUELO: solo ${INPUTS.length} inputs de imagen vistos`);
  // Control positivo de las DOS formas de capture: en HTML (el del jefe, que se queda) y a mano.
  assert.ok(INPUTS.some((i) => clave(i) === CAMARA_A_PROPOSITO && i.capture), '🔴 el instrumento no ve el capture escrito en HTML');
  const sinteticoHtml = inputsDeImagen('x.js', arbol('x.js', "var h = '<input type=\"file\" id=\"z\" accept=\"image/*\" capture=\"environment\" hidden>';"));
  assert.deepEqual(sinteticoHtml.map((i) => [i.clave, i.capture]), [['z', true]]);
  const sinteticoMano = inputsDeImagen('x.js', arbol('x.js', "const f = document.createElement('input'); f.accept = 'image/*'; f.setAttribute('capture', 'environment');"));
  assert.deepEqual(sinteticoMano.map((i) => [i.clave, i.capture]), [['f', true]]);
  const sinteticoLectura = lecturasADataUri('x.js', arbol('x.js', 'function subir(f) { const r = new FileReader(); r.readAsDataURL(f); }'));
  assert.deepEqual(sinteticoLectura, ['x.js · subir']);
  assert.ok(LECTURAS.length >= 3, `🔴 SUELO: solo ${LECTURAS.length} lecturas a data-URI vistas`);
  assert.ok(LLAMADAS.length >= 5, `🔴 SUELO: solo ${LLAMADAS.length} llamadas a fotoParaGuardar vistas`);
});

test('SCRUM-2045 · el censo de inputs de imagen es el CONJUNTO conocido (uno nuevo pide su regla aquí)', () => {
  const vistos = [...new Set(INPUTS.map(clave))].sort();
  assert.deepEqual(vistos, Object.keys(REGLAS).sort(),
    '🔴 un input de imagen nuevo (o uno que ya no está): escribe en REGLAS si deja elegir de la galería y si se reduce');
});

// ── 1 · GALERÍA ──────────────────────────────────────────────────────────────────────────────

test('SCRUM-2045 · 🔴 «hay capture»: ningún input de imagen abre SOLO la cámara (salvo el del jefe, con su gemelo)', () => {
  const conCapture = INPUTS.filter((i) => i.capture).map(clave).filter((k) => k !== CAMARA_A_PROPOSITO);
  assert.deepEqual(conCapture, [],
    '🔴 hay capture: en el móvil abre la cámara directamente y no deja elegir de la galería (petición del PILOTO-1, 11-dic-2026)');
});

test('SCRUM-2045 · la excepción del jefe solo vale con su gemelo «Elegir foto» en la MISMA plantilla y sin capture', () => {
  const camara = INPUTS.find((i) => clave(i) === CAMARA_A_PROPOSITO);
  const gemelo = INPUTS.find((i) => clave(i) === SU_GEMELO);
  assert.ok(camara && gemelo, '🔴 falta uno de los dos inputs del alta de gastos');
  assert.equal(gemelo.capture, false, '🔴 el gemelo de galería ha cogido capture: el jefe ya no puede elegir de la galería');
  assert.equal(camara.literal, gemelo.literal, '🔴 los dos inputs ya no viven en la misma plantilla: la excepción ha perdido su motivo');
});

// ── 2 · QUE PESEN POCO ───────────────────────────────────────────────────────────────────────

test('SCRUM-2045 · 🔴 «sube sin reducir»: ningún fichero elegido se lee a data-URI fuera de los tres sitios con motivo', () => {
  const permitidas = [
    'expensesView.js · fileToBase64', // la entrada de `fotoParaGuardar`, que decide si reduce
    'expensesView.js · mostrarFotoElegida', // la vista previa del alta de gastos: no se manda
    'settingsView.js · renderSettingsView', // el logo: su propia compresión, fuera de este encargo
  ];
  const sobran = LECTURAS.filter((l) => !permitidas.includes(l));
  assert.deepEqual(sobran, [], '🔴 sube sin reducir: este fichero se lee tal cual y se manda (pásalo por fotoParaGuardar)');
});

test('SCRUM-2045 · 🔴 cada llamada a fotoParaGuardar dice PARA QUÉ es la foto, y es el uso que toca', () => {
  const sinDefinicion = LLAMADAS.slice().sort();
  assert.deepEqual(sinDefinicion, [
    'albaranDetailView.js · obra',
    'expensesView.js · ticket',
    'expensesView.js · ticket',
    'gastosDelTrabajo.js · ticket',
    'parteFotos.js · obra',
  ]);
});

test('SCRUM-2045 · la tabla de lados: obra ~1600 px (el encargo) y ticket 2000 px (SCRUM-947: letra legible)', () => {
  const t = tablaDeLados();
  assert.ok(t, '🔴 no encuentro `FOTO_LADO_POR_USO` en expensesView.js');
  assert.deepEqual(Object.keys(t).sort(), ['obra', 'ticket']);
  assert.ok(t.obra > 0 && t.obra <= 1600, `🔴 obra a ${t.obra} px`);
  assert.equal(t.ticket, 2000, '🔴 el ticket es una prueba: bajar su lado se mide antes (legibilidad)');
});

// ── La función de verdad, en el banco ─────────────────────────────────────────────────────────

class FileReaderFalso {
  readAsDataURL(file) {
    this.result = file._dataUrl;
    Promise.resolve().then(() => { if (typeof this.onload === 'function') this.onload(); });
  }
}

/** Banco con un lienzo falso que apunta qué se le pidió. La foto «abre» con el ancho y alto dados. */
function banco() {
  const { ctx } = cargarDashboard(RAIZ);
  ctx.FileReader = FileReaderFalso;
  if (typeof ctx.atob !== 'function') ctx.atob = atob;
  ctx.createImageBitmap = async (file) => ({ width: file._w, height: file._h, close() {} });
  const lienzos = [];
  const crear = ctx.document.createElement.bind(ctx.document);
  ctx.document.createElement = (tag) => {
    if (String(tag).toLowerCase() !== 'canvas') return crear(tag);
    const l = {
      width: 0, height: 0,
      getContext: () => ({ fillRect() {}, drawImage() {}, fillStyle: '' }),
      // Un JPEG «pesa» una vigésima de sus píxeles en base64: basta para que quepa y sea menor.
      toDataURL(tipo, calidad) { lienzos.push({ w: l.width, h: l.height, tipo, calidad }); return 'data:image/jpeg;base64,' + 'B'.repeat(Math.round((l.width * l.height) / 20)); },
    };
    return l;
  };
  return { ctx, lienzos };
}
const foto = (w, h, chars) => ({ name: 'IMG.jpg', type: 'image/jpeg', size: chars, _w: w, _h: h, _dataUrl: 'data:image/jpeg;base64,/9j/' + 'A'.repeat(chars) });

test('SCRUM-2045 · 🔴 una foto de 16 MP que CABÍA se mandaba tal cual: ahora se reduce a 1600 px (obra) y 2000 px (ticket)', async () => {
  const casos = [
    ['obra', 1600],
    ['ticket', 2000],
  ];
  for (const [uso, lado] of casos) {
    const { ctx, lienzos } = banco();
    const f = foto(4624, 3468, 600000); // ~600 KB de data-URI: por debajo del techo de 1,5 MB
    const r = await ctx.fotoParaGuardar(f, uso);
    assert.notEqual(r, f._dataUrl, `🔴 ${uso}: sube sin reducir (4624×3468 tal cual)`);
    assert.equal(lienzos.length, 1);
    assert.deepEqual([lienzos[0].w, lienzos[0].h], [lado, Math.round(3468 * lado / 4624)], `🔴 ${uso}: no es el lado de su uso`);
    assert.equal(lienzos[0].tipo, 'image/jpeg');
    assert.equal(lienzos[0].calidad, 0.8);
  }
});

test('SCRUM-2045 · 🔴 la que NO cabía se reduce al lado de SU uso (antes, todas a 2000)', async () => {
  const { ctx, lienzos } = banco();
  await ctx.fotoParaGuardar(foto(4624, 3468, 2 * 1024 * 1024), 'obra');
  assert.deepEqual([lienzos[0].w, lienzos[0].h], [1600, 1200]);
});

test('SCRUM-2045 · ✅ la foto pequeña NO se toca (cabe y no pasa del lado de su uso)', async () => {
  const { ctx, lienzos } = banco();
  const f = foto(1200, 900, 300000);
  assert.equal(await ctx.fotoParaGuardar(f, 'obra'), f._dataUrl);
  assert.equal(lienzos.length, 0, '🔴 se ha recomprimido una foto que ya era pequeña');
});

test('SCRUM-2045 · 🔴 un uso que la tabla no conoce NO se convierte en otro: no se sube, con el aviso firmado (SCRUM-748)', async () => {
  for (const uso of [undefined, '', 'foto', 'toString']) {
    const { ctx, lienzos } = banco();
    await assert.rejects(ctx.fotoParaGuardar(foto(4624, 3468, 600000), uso), (e) => typeof e.textoAprobado === 'string' && e.textoAprobado.length > 0,
      `🔴 uso ${JSON.stringify(uso)}: se subió igual`);
    assert.equal(lienzos.length, 0);
  }
});

test('SCRUM-2045 · ✅ si reducirla no la hace más ligera, se queda la original', async () => {
  const { ctx } = banco();
  const f = foto(1700, 1000, 50000); // ya muy comprimida: el lienzo daría ~75 000
  assert.equal(await ctx.fotoParaGuardar(f, 'obra'), f._dataUrl, '🔴 se ha mandado una «reducida» que pesa MÁS');
});
