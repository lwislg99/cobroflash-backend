// tests/scrum1058d-escritores-del-cliente-de-la-factura.test.mjs — SCRUM-1058d (carril J2)
//
// ¿QUIÉN REESCRIBE A QUÉ CLIENTE ENLAZA UNA FACTURA YA CREADA? `fusionClientes.ts`, UNA VEZ, Y NADIE MÁS.
//
// Condición de aceptación de SCRUM-1058 c.23079: ningún escáner de la casa cazaba un escritor nuevo de
// `Invoice.customerId` (`scrum397` y `scrum401` sólo miran `paidAt` y `annulled`). La decisión del
// fundador (c.20474) autoriza UNA escritura, la de la fusión: cambiar el enlace sin tocar el documento.
// Una segunda en cualquier otro sitio es otra decisión, y tiene que salir en rojo.
//
// CÓMO MIDE: AST de `typescript`, fichero a fichero (`createSourceFile`, sin montar un Program), sobre
// todos los `.ts` de `src/`. Los nombres de los modelos y de las relaciones salen de
// `prisma/schema.prisma`, que sólo se lee. Un comentario no es un nodo: no hay nada que filtrar.
//
// LO QUE CUENTA COMO REESCRITURA
//   · `X.invoice.update | updateMany | updateManyAndReturn | upsert` con `customerId` o `customer` en su
//     `data` (o en el `update` del upsert). Sigue variables del mismo fichero: el literal, los spreads,
//     las abreviadas y las asignaciones `datos.customerId = …`;
//   · una escritura anidada en una relación a `Invoice` (`invoices: { connect … }`);
//   · SQL crudo con `UPDATE invoices … SET "customerId"`. La columna se llama `customerId` en Postgres
//     (`Invoice.customerId` no lleva `@map`); se mira también `customer_id`, que es como la escribe casi
//     todo el esquema y como la escribiría quien no lo mirase.
//
// LO QUE NO SABE RESOLVER NO SE CALLA: sale en `opacas` y se contrasta POR IGUALDAD con `OPACAS`.
//
// LO QUE NO VE, dicho aquí: un objeto que otra función rellena al recibirlo como argumento
// (`rellenar(datos)`), el delegado pasado a una función cuyo parámetro se llame como OTRO modelo, y el
// SQL que no está escrito en `src/` (una migración, psql).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';
import { escriturasDeModelo } from './_censo-escrituras-albaran.mjs';

const RAIZ = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const FUSION = 'src/modules/system/domain/fusionClientes.ts';
const NACIMIENTO = 'src/modules/invoicing/domain/crearFacturaEmitida.ts';

/** El catálogo de SCRUM-745: sin la escritura de la fusión, la lista sale vacía y el censo lo dice. */
export const MUTACIONES_QUE_ME_TUMBAN = [
  {
    fichero: 'src/modules/system/domain/fusionClientes.ts',
    de: '    await tx.invoice.updateMany({ where: { merchantId, customerId: fusionadoId }, data: { customerId: principalId } });',
    a: '',
    cae: 'SCRUM-1058d · censo ① 🔴 sólo fusionClientes.ts reescribe a qué cliente enlaza una factura, y lo hace una vez',
  },
];

/**
 * Lo que el censo no puede resolver leyendo UN fichero, con su motivo y el número EXACTO de veces que
 * aparece. Por texto, no por línea: una posición caduca. Una aparición de más o de menos es un rojo:
 * se mira qué escribe la nueva y se declara aquí (dos escrituras con el mismo texto no se esconden
 * detrás de una sola clave).
 */
const OPACAS = {
  'src/modules/system/invoiceAdmin.ts · ...campoPaidViaAlMarcar(status, paidVia)': {
    veces: 1,
    motivo: 'La función vive en `billing/domain/metodoDeCobro.ts` y su tipo de retorno es `{ paidVia?: string | null }`: '
      + 'sólo puede traer el método de cobro.',
  },
  'src/modules/system/domain/supresionMerchant.service.ts · tx[modelo].updateMany': {
    veces: 2,
    motivo: 'SCRUM-2167 partió la redacción en dos: una fila a fila (`seRedactaFilaAFila`) y otra en bloque. '
      + 'En las dos el modelo sale de las claves de `CAMPOS_PERSONALES` (`anonimizarMerchant.ts`), que no incluyen '
      + '`invoice`, y `data` es `redaccionesPara(modelo)`: sólo los campos personales de esa lista.',
  },
};

// ── el esquema, sólo lectura ────────────────────────────────────────────────────────────────

const ESQUEMA = fs.readFileSync(path.join(RAIZ, 'prisma', 'schema.prisma'), 'utf8');
const MODELOS = [...ESQUEMA.matchAll(/^model\s+(\w+)\s*\{([\s\S]*?)^\}/gm)].map((m) => ({ nombre: m[1], cuerpo: m[2] }));
const DELEGADOS = new Set(MODELOS.map((m) => m.nombre[0].toLowerCase() + m.nombre.slice(1)));
const aFactura = (lista) => new Set(MODELOS.flatMap((m) => [...m.cuerpo.matchAll(/^\s+(\w+)\s+Invoice(\[\])?\??(?=\s|$)/gm)]
  .filter((r) => !lista || (r[2] && m.nombre !== 'Invoice')).map((r) => r[1])));
/** Todas las relaciones que llegan a una factura: por cualquiera se puede anidar un `update`. */
const RELACIONES = aFactura(false);
/** Las que son lista en OTRO modelo: ahí un `connect` cambia la clave ajena de la factura. */
const RELACIONES_LISTA = aFactura(true);

// ── utilidades de AST ───────────────────────────────────────────────────────────────────────

const REESCRIBEN = new Set(['update', 'updateMany', 'updateManyAndReturn', 'upsert']);
const CREAN = new Set(['create', 'createMany', 'createManyAndReturn', 'upsert']);
const ENLAZAN = new Set(['connect', 'set', 'connectOrCreate']);
const CAMPOS = new Set(['customerId', 'customer']);

const ENVUELVE = (e) => ts.isParenthesizedExpression(e) || ts.isAsExpression(e) || ts.isNonNullExpression(e)
  || ts.isSatisfiesExpression(e) || ts.isTypeAssertionExpression(e);
/** Quita paréntesis, `as`, `!`, `satisfies` y `await`: `(tx as any).invoice` es `tx.invoice`. */
function pelar(n) {
  let e = n;
  while (e && (ENVUELVE(e) || ts.isAwaitExpression(e))) e = e.expression;
  return e;
}
const nombreFijo = (n) => (n && (ts.isIdentifier(n) || ts.isStringLiteralLike(n)) ? n.text : null);
/** El nombre de una propiedad de un objeto, o `null` si es calculado y no es un literal. */
const nombreDePropiedad = (n) => (ts.isComputedPropertyName(n) ? (ts.isStringLiteralLike(n.expression) ? n.expression.text : null) : nombreFijo(n));
const textoDe = (n, sf) => n.getText(sf).replace(/\s+/g, ' ').trim();
const esFuncion = (n) => ts.isFunctionDeclaration(n) || ts.isFunctionExpression(n) || ts.isArrowFunction(n)
  || ts.isMethodDeclaration(n) || ts.isConstructorDeclaration(n);

/** El nombre al que accede `a.b`, `a['b']` o `a[CLAVE]` si la clave es una constante del fichero. */
function nombreDeAcceso(n) {
  if (ts.isPropertyAccessExpression(n)) return n.name.text;
  if (!ts.isElementAccessExpression(n)) return null;
  const clave = pelar(n.argumentExpression);
  if (ts.isStringLiteralLike(clave)) return clave.text;
  const d = ts.isIdentifier(clave) ? declaracion(clave.text, clave) : null;
  const valor = d?.inicial ? pelar(d.inicial) : null;
  return valor && ts.isStringLiteralLike(valor) ? valor.text : null;
}

/** Los nombres que declara un patrón: `x` o `{ a, b: c }`, cada uno con la propiedad de la que sale. */
const nombresDe = (patron) => (ts.isIdentifier(patron) ? [{ nombre: patron.text, propiedad: null }]
  : patron.elements.filter((b) => !ts.isOmittedExpression(b))
    .flatMap((b) => (ts.isIdentifier(b.name) ? [{ nombre: b.name.text, propiedad: nombreFijo(b.propertyName) ?? b.name.text }] : nombresDe(b.name))));

/**
 * Quién declara `nombre` visto desde `desde`, subiendo por los ámbitos. `legible` es que hay una
 * declaración `const x = …` / `let x` que seguir; un parámetro o un trozo desestructurado no lo es.
 */
function declaracion(nombre, desde) {
  const enLista = (lista, ambito, legible) => {
    for (const d of lista.declarations) {
      const n = nombresDe(d.name).find((x) => x.nombre === nombre);
      if (n && n.propiedad === null) return { inicial: legible ? d.initializer ?? null : null, legible, ambito };
      if (n) return { inicial: null, desestructura: n.propiedad, ambito };
    }
    return null;
  };
  for (let p = desde.parent; p; p = p.parent) {
    if (esFuncion(p) && p.parameters.some((x) => nombresDe(x.name).some((y) => y.nombre === nombre))) return { inicial: null, ambito: p };
    if ((ts.isForStatement(p) || ts.isForOfStatement(p) || ts.isForInStatement(p)) && p.initializer && ts.isVariableDeclarationList(p.initializer)) {
      const d = enLista(p.initializer, p, ts.isForStatement(p));
      if (d) return d;
    }
    const sentencias = ts.isBlock(p) || ts.isSourceFile(p) || ts.isModuleBlock(p) || ts.isCaseOrDefaultClause(p) ? p.statements : [];
    for (const s of sentencias) {
      const d = ts.isVariableStatement(s) ? enLista(s.declarationList, p, true) : null;
      if (d) return d;
    }
  }
  return null;
}

const vacio = () => ({ campos: new Set(), opacos: [] });
const sumarEn = (a, b) => { for (const c of b.campos) a.campos.add(c); a.opacos.push(...b.opacos); };

/**
 * Los campos que puede llevar un objeto de datos. `opacos` son los trozos que no se pueden leer: un
 * parámetro, el resultado de una función, una clave calculada.
 */
function camposDe(expr, sf, vistos = new Set()) {
  const r = vacio();
  const e = pelar(expr);
  const op = ts.isBinaryExpression(e) ? e.operatorToken.kind : null;
  if (ts.isObjectLiteralExpression(e)) {
    for (const p of e.properties) {
      if (ts.isSpreadAssignment(p)) { sumarEn(r, camposDe(p.expression, sf, vistos)); continue; }
      const n = nombreDePropiedad(p.name);
      if (n === null) r.opacos.push(`[${textoDe(p.name.expression, sf)}]`); else r.campos.add(n);
    }
  } else if (ts.isConditionalExpression(e)) {
    sumarEn(r, camposDe(e.whenTrue, sf, vistos));
    sumarEn(r, camposDe(e.whenFalse, sf, vistos));
  } else if (op === ts.SyntaxKind.BarBarToken || op === ts.SyntaxKind.QuestionQuestionToken) {
    sumarEn(r, camposDe(e.left, sf, vistos));
    sumarEn(r, camposDe(e.right, sf, vistos));
  } else if (op === ts.SyntaxKind.AmpersandAmpersandToken) {
    sumarEn(r, camposDe(e.right, sf, vistos));
  } else if (ts.isCallExpression(e) && e.expression.getText(sf) === 'Object.assign') {
    for (const a of e.arguments) sumarEn(r, camposDe(a, sf, vistos));
  } else if (e.kind === ts.SyntaxKind.NullKeyword || (ts.isIdentifier(e) && e.text === 'undefined')) {
    return r; // no aporta campos
  } else if (ts.isIdentifier(e)) {
    const d = declaracion(e.text, e);
    if (!d?.legible) { r.opacos.push(e.text); return r; }
    const clave = `${d.ambito.pos}:${e.text}`;
    if (vistos.has(clave)) return r;
    vistos.add(clave);
    if (d.inicial) sumarEn(r, camposDe(d.inicial, sf, vistos));
    sumarEn(r, asignacionesA(e.text, d.ambito, sf, vistos));
  } else r.opacos.push(textoDe(e, sf));
  return r;
}

/** `X.campo = …`, `X['campo'] = …`, `X = {…}` y `Object.assign(X, …)` dentro del ámbito que declara X. */
function asignacionesA(nombre, ambito, sf, vistos) {
  const r = vacio();
  const esX = (n) => { const p = pelar(n); return ts.isIdentifier(p) && p.text === nombre; };
  const visitar = (n) => {
    if (ts.isBinaryExpression(n) && n.operatorToken.kind >= ts.SyntaxKind.FirstAssignment && n.operatorToken.kind <= ts.SyntaxKind.LastAssignment) {
      const izq = pelar(n.left);
      if (esX(izq)) sumarEn(r, camposDe(n.right, sf, vistos));
      else if ((ts.isPropertyAccessExpression(izq) || ts.isElementAccessExpression(izq)) && esX(izq.expression)) {
        const campo = nombreDeAcceso(izq);
        if (campo === null) r.opacos.push(textoDe(izq, sf)); else r.campos.add(campo);
      }
    }
    if (ts.isCallExpression(n) && n.expression.getText(sf) === 'Object.assign' && n.arguments[0] && esX(n.arguments[0])) {
      for (const a of n.arguments.slice(1)) sumarEn(r, camposDe(a, sf, vistos));
    }
    ts.forEachChild(n, visitar);
  };
  visitar(ambito);
  return r;
}

/** ¿De qué modelo es el delegado sobre el que se llama? `'invoice'`, `'otro'` o `null` si no se sabe. */
function delegadoDe(expr) {
  const e = pelar(expr);
  const porNombre = (n) => (n === 'invoice' ? 'invoice' : DELEGADOS.has(n) ? 'otro' : null);
  if (ts.isPropertyAccessExpression(e) || ts.isElementAccessExpression(e)) return porNombre(nombreDeAcceso(e));
  if (ts.isConditionalExpression(e)) {
    const dos = [delegadoDe(e.whenTrue), delegadoDe(e.whenFalse)];
    return dos.includes('invoice') ? 'invoice' : dos.includes(null) ? null : 'otro';
  }
  if (ts.isIdentifier(e)) {
    const d = declaracion(e.text, e);
    return d?.inicial ? delegadoDe(d.inicial) : porNombre(d?.desestructura ?? e.text);
  }
  return null;
}

/** El valor de una propiedad de los argumentos de Prisma: `{ ausente }`, `{ opaco }` o `{ nodo }`. */
function argumento(expr, nombre, sf) {
  const e = expr ? pelar(expr) : null;
  if (e && ts.isIdentifier(e)) {
    const d = declaracion(e.text, e);
    return d?.inicial ? argumento(d.inicial, nombre, sf) : { opaco: textoDe(e, sf) };
  }
  if (!e || !ts.isObjectLiteralExpression(e)) return { opaco: e ? textoDe(e, sf) : '(sin argumentos)' };
  for (const p of e.properties) {
    if (ts.isPropertyAssignment(p) && nombreDePropiedad(p.name) === nombre) return { nodo: p.initializer };
    if (ts.isShorthandPropertyAssignment(p) && p.name.text === nombre) return { nodo: p.name };
  }
  const spread = e.properties.find(ts.isSpreadAssignment);
  return spread ? { opaco: textoDe(spread, sf) } : { ausente: true };
}

// ── SQL crudo ───────────────────────────────────────────────────────────────────────────────

/** Una cadena como texto, con `§` donde haya una expresión: literal, plantilla o suma de cadenas. */
function cadena(n) {
  const e = pelar(n);
  if (ts.isStringLiteralLike(e)) return e.text;
  if (ts.isTemplateExpression(e)) return e.head.text + e.templateSpans.map((s) => '§' + s.literal.text).join('');
  if (ts.isBinaryExpression(e) && e.operatorToken.kind === ts.SyntaxKind.PlusToken) {
    const [a, b] = [cadena(e.left), cadena(e.right)];
    return a === null && b === null ? null : (a ?? '§') + (b ?? '§');
  }
  return null;
}
const TABLA = String.raw`(?:"?public"?\s*\.\s*)?"?invoices"?(?![\w"])`;
const ACTUALIZA = new RegExp(String.raw`\bupdate\s+(?:only\s+)?(?:${TABLA}|(§))[\s\S]*?\bset\b([\s\S]*?)(?:\bwhere\b|\breturning\b|$)`, 'i');
const INSERTA = new RegExp(String.raw`\binsert\s+into\s+${TABLA}([\s\S]*)`, 'i');
/** `'reescribe'`, `'opaca'`, `'nace'` o `null` para un texto que no es SQL que escriba en `invoices`. */
function juzgarSql(sql) {
  const m = ACTUALIZA.exec(sql);
  const insert = INSERTA.exec(sql);
  const enConflicto = insert ? /\bdo\s+update\s+set\b([\s\S]*)/i.exec(insert[1]) : null;
  const set = m ? m[2] : enConflicto ? enConflicto[1] : null;
  if (set === null) return insert ? 'nace' : null;
  const nombraElCliente = /\bcustomer_?id"?\s*=/i.test(set);
  const tablaPuesta = !!(m && m[1]);
  // `§ = …` al principio del SET o tras una coma: la COLUMNA la pone una expresión. Un valor (`= §`) no estorba.
  if (tablaPuesta || (!nombraElCliente && /(?:^|,)\s*"?§/.test(set))) return 'opaca';
  return nombraElCliente ? 'reescribe' : null;
}

// ── el censo ────────────────────────────────────────────────────────────────────────────────

/** Analiza UN fuente. Cada hallazgo lleva su línea para el mensaje y su texto para compararse. */
function censarFuente(codigo, ruta) {
  const sf = ts.createSourceFile(ruta, codigo, ts.ScriptTarget.Latest, true, ts.ScriptKind.TS);
  const r = { escrituras: [], reescrituras: [], opacas: [], nacimientos: [] };
  const anotar = (donde, nodo, que) => r[donde].push({ ruta, linea: sf.getLineAndCharacterOfPosition(nodo.getStart(sf)).line + 1, que });

  const juzgarDatos = (nodo, datos, que) => {
    const { campos, opacos } = camposDe(datos, sf);
    if ([...CAMPOS].some((c) => campos.has(c))) anotar('reescrituras', nodo, que);
    // Lo opaco se nombra por lo que es: el trozo que no se pudo leer, no la llamada entera.
    else for (const o of opacos) anotar('opacas', nodo, `...${o}`);
  };

  const llamada = (n, acceso) => {
    const verbo = nombreDeAcceso(acceso);
    if (!REESCRIBEN.has(verbo) && !CREAN.has(verbo)) return;
    const modelo = delegadoDe(acceso.expression);
    const que = textoDe(acceso, sf);
    if (modelo === 'invoice' && !n) anotar('opacas', acceso, que); // se coge el método sin llamarlo
    if (!n) return;
    if (modelo === 'invoice') {
      if (CREAN.has(verbo)) anotar('nacimientos', n, que);
      if (!REESCRIBEN.has(verbo)) return;
      anotar('escrituras', n, que);
      const a = argumento(n.arguments[0], verbo === 'upsert' ? 'update' : 'data', sf);
      if (a.nodo) juzgarDatos(n, a.nodo, que);
      else if (a.opaco) anotar('opacas', n, `${que}(${a.opaco})`);
    } else if (modelo === null && REESCRIBEN.has(verbo)) {
      // Delegado desconocido. `.update(` también es de `createHash()`: ahí sólo cuenta si trae `data`.
      if (verbo !== 'update' || argumento(n.arguments[0], 'data', sf).nodo) anotar('opacas', n, que);
    }
  };

  const anidada = (p) => {
    const relacion = nombreDePropiedad(p.name);
    if (!RELACIONES.has(relacion)) return;
    let v = pelar(ts.isShorthandPropertyAssignment(p) ? p.name : p.initializer);
    const d = ts.isIdentifier(v) ? declaracion(v.text, v) : null;
    if (d?.inicial) v = pelar(d.inicial);
    if (!ts.isObjectLiteralExpression(v)) return;
    for (const h of v.properties) {
      const verbo = h.name ? nombreDePropiedad(h.name) : null;
      const que = `${relacion}: { ${verbo} }`;
      if (CREAN.has(verbo) || verbo === 'connectOrCreate') anotar('nacimientos', h, que);
      if (ENLAZAN.has(verbo) && RELACIONES_LISTA.has(relacion)) anotar('reescrituras', h, que);
      if (!REESCRIBEN.has(verbo)) continue;
      const valor = pelar(ts.isShorthandPropertyAssignment(h) ? h.name : h.initializer);
      for (const uno of ts.isArrayLiteralExpression(valor) ? valor.elements : [valor]) {
        // `update: { where, data }`, `upsert: { update, create }`, o los datos a pelo en una relación a uno.
        juzgarDatos(h, argumento(uno, verbo === 'upsert' ? 'update' : 'data', sf).nodo ?? uno, que);
      }
    }
  };

  const sqlCrudo = (n) => {
    if (!ts.isStringLiteralLike(n) && !ts.isTemplateExpression(n) && !ts.isBinaryExpression(n)) return;
    // Un sumando no se juzga solo: se juzga la suma entera, en el nodo de arriba.
    if (ts.isBinaryExpression(n.parent) && n.parent.operatorToken.kind === ts.SyntaxKind.PlusToken) return;
    const sql = cadena(n);
    const juicio = sql === null ? null : juzgarSql(sql);
    if (juicio === 'reescribe') anotar('reescrituras', n, 'SQL crudo');
    if (juicio === 'opaca') anotar('opacas', n, `SQL crudo: ${sql.replace(/\s+/g, ' ').trim().slice(0, 60)}`);
    if (juicio === 'nace') anotar('nacimientos', n, 'SQL crudo');
  };

  const visitar = (n) => {
    if (ts.isPropertyAccessExpression(n) || ts.isElementAccessExpression(n)) {
      let arriba = n;
      while (ENVUELVE(arriba.parent)) arriba = arriba.parent;
      llamada(ts.isCallExpression(arriba.parent) && arriba.parent.expression === arriba ? arriba.parent : null, n);
    }
    if (ts.isPropertyAssignment(n) || ts.isShorthandPropertyAssignment(n)) anidada(n);
    sqlCrudo(n);
    ts.forEachChild(n, visitar);
  };
  ts.forEachChild(sf, visitar);
  return r;
}

function listar(dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const p = path.join(dir, e.name);
    return e.isDirectory() ? listar(p) : e.name.endsWith('.ts') ? [path.relative(RAIZ, p).split(path.sep).join('/')] : [];
  });
}

const FICHEROS = listar(path.join(RAIZ, 'src'));
const CENSO = { escrituras: [], reescrituras: [], opacas: [], nacimientos: [] };
for (const f of FICHEROS) {
  const r = censarFuente(fs.readFileSync(path.join(RAIZ, f), 'utf8'), f);
  for (const k of Object.keys(CENSO)) CENSO[k].push(...r[k]);
}
const donde = (xs) => xs.map((x) => `  ${x.ruta}:${x.linea} · ${x.que}`).join('\n') || '  (nada)';
const POBLACION = `población: ${FICHEROS.length} ficheros .ts de src/ · ${CENSO.escrituras.length} escrituras sobre invoice.* · `
  + `${CENSO.opacas.length} sin resolver · ${CENSO.nacimientos.length} nacimiento(s)`;

// ── el árbol real ───────────────────────────────────────────────────────────────────────────

test('SCRUM-1058d · censo ① 🔴 sólo fusionClientes.ts reescribe a qué cliente enlaza una factura, y lo hace una vez', (t) => {
  t.diagnostic(POBLACION);
  assert.deepEqual(CENSO.reescrituras.map((x) => x.ruta), [FUSION],
    '🔴 LA LISTA DE QUIÉN CAMBIA EL CLIENTE DE UNA FACTURA YA CREADA NO ES LA AUTORIZADA.\n'
    + `${donde(CENSO.reescrituras)}\n${POBLACION}\n`
    + 'El fundador autorizó UNA escritura, la de la fusión (SCRUM-1058 c.20474). Una más es otra decisión suya; '
    + 'si falta, la fusión ha dejado de mover las facturas.');
});

test('SCRUM-1058d · censo ② lo que no se sabe resolver está declarado, fichero a fichero y con su motivo', () => {
  const declaradas = Object.entries(OPACAS).flatMap(([que, { veces }]) => Array.from({ length: veces }, () => que));
  assert.deepEqual(CENSO.opacas.map((x) => `${x.ruta} · ${x.que}`).sort(), declaradas.sort(),
    `🔴 el censo no sabe qué escribe alguna de éstas, o ya no hace falta declararla:\n${donde(CENSO.opacas)}\n`
    + 'Mira si puede llegar a escribir `customerId`. Si no puede, declárala en OPACAS con el porqué y sus veces.');
  for (const [que, { veces, motivo }] of Object.entries(OPACAS)) {
    assert.ok(Number.isInteger(veces) && veces >= 1, `«${que}» está declarada sin un número exacto de veces`);
    assert.ok(typeof motivo === 'string' && motivo.length > 40, `«${que}» está declarada sin motivo`);
  }
});

test('SCRUM-1058d · censo ③ una factura nace en un solo sitio, y ahí recibe su cliente', () => {
  // `create` es el nacimiento, no una reescritura: se cuenta aparte para que nadie lo tome por un hueco.
  assert.deepEqual(CENSO.nacimientos.map((x) => `${x.ruta} · ${x.que}`), [`${NACIMIENTO} · tx.invoice.create`],
    `🔴 hay otra puerta por la que nace una factura:\n${donde(CENSO.nacimientos)}`);
});

test('SCRUM-1058d · censo ④ SUELO: la población no está vacía, y el censo de la casa ve las mismas escrituras', () => {
  // Otra sonda (SCRUM-878), escrita por otros: si las dos no ven lo mismo, una está ciega.
  const casa = escriturasDeModelo(RAIZ, { modelo: 'invoice', verbos: [...REESCRIBEN] });
  assert.equal(FICHEROS.length, casa.ficheros, 'CIEGO: las dos sondas no recorren los mismos ficheros');
  assert.ok(CENSO.escrituras.length > 0, 'CIEGO: ninguna escritura sobre invoice.*');
  assert.deepEqual(CENSO.escrituras.map((x) => `${x.ruta}:${x.linea}`).sort(), casa.escrituras.map((x) => `${x.fichero}:${x.linea}`).sort());
  // Y lo que se lee del esquema: con un nombre de menos, una vía entera dejaría de mirarse.
  assert.ok(DELEGADOS.has('invoice') && DELEGADOS.has('customer') && DELEGADOS.size > 20, `CIEGO: ${DELEGADOS.size} modelos leídos`);
  for (const n of ['Invoice', 'invoices']) assert.ok(RELACIONES_LISTA.has(n), `CIEGO: la relación ${n} no sale del esquema`);
  assert.ok(RELACIONES.has('rectifiedBy') && !RELACIONES_LISTA.has('rectifiedBy'), 'la rectificativa enlaza facturas entre sí, no su cliente');
});

// ── controles sembrados: el censo tiene que verlos ──────────────────────────────────────────

const cuenta = (codigo) => {
  const r = censarFuente(codigo, 'semilla.ts');
  return `reescribe ${r.reescrituras.length} · no lo sé ${r.opacas.length}`;
};
/** Las formas cuyo veredicto no es el esperado, con el que dio. */
const fallan = (formas, esperado) => Object.entries(formas).map(([forma, codigo]) => [forma, cuenta(codigo)])
  .filter(([, v]) => v !== esperado).map(([forma, v]) => `${forma}: ${v}`);

test('SCRUM-1058d · censo ⑤ 🔴 POSITIVOS: ve la reescritura en cada forma en la que se puede escribir', () => {
  assert.deepEqual(fallan({
    'updateMany directo': 'tx.invoice.updateMany({ where: { id }, data: { customerId: otro } });',
    'update con la relación': 'tx.invoice.update({ where: { id }, data: { customer: { connect: { id: otro } } } });',
    'updateManyAndReturn': 'tx.invoice.updateManyAndReturn({ where: { id }, data: { customerId: otro } });',
    'upsert, por su update': 'tx.invoice.upsert({ where: { id }, create: {}, update: { customerId: otro } });',
    'con el cliente sin tipo': '(tx as any).invoice.update({ where: { id }, data: { customerId: otro } });',
    'por corchetes': "tx['invoice']['updateMany']({ where: { id }, data: { customerId: otro } });",
    'por una clave con nombre': "const MODELO = 'invoice'; db[MODELO].updateMany({ where: { id }, data: { customerId: otro } });",
    'con alias del delegado': 'const facturas = tx.invoice; facturas.updateMany({ where: { id }, data: { customerId: otro } });',
    'desestructurando el delegado': 'const { invoice: f } = tx; f.updateMany({ where: { id }, data: { customerId: otro } });',
    'propiedad abreviada': 'const customerId = 3; tx.invoice.update({ where: { id }, data: { customerId } });',
    'data en una variable': 'const datos = { customerId: otro }; tx.invoice.update({ where: { id }, data: datos });',
    'data abreviada': 'const data = { customerId: otro }; tx.invoice.update({ where: { id }, data });',
    'argumentos en una variable': 'const args = { where: { id }, data: { customerId: otro } }; tx.invoice.update(args);',
    'asignada después': 'const datos: any = {}; if (x) datos.customerId = otro; tx.invoice.update({ where: { id }, data: datos });',
    'asignada por corchetes': "const datos: any = {}; datos['customerId'] = otro; tx.invoice.update({ where: { id }, data: datos });",
    'Object.assign': 'const datos: any = {}; Object.assign(datos, { customerId: otro }); tx.invoice.update({ where: { id }, data: datos });',
    'spread de una variable': "const extra = { customerId: otro }; tx.invoice.update({ where: { id }, data: { status: 'paid', ...extra } });",
    'spread condicional': 'tx.invoice.update({ where: { id }, data: { ...(x ? { customerId: otro } : {}) } });',
    'anidada: connect': 'tx.customer.update({ where: { id }, data: { Invoice: { connect: { id: 1 } } } });',
    'anidada: set': 'tx.quote.update({ where: { id }, data: { Invoice: { set: [{ id: 1 }] } } });',
    'anidada: connectOrCreate': 'tx.charge.update({ where: { id }, data: { invoices: { connectOrCreate: { where: {}, create: {} } } } });',
    'anidada: update': 'tx.charge.update({ where: { id }, data: { invoices: { update: { where: {}, data: { customerId: otro } } } } });',
    'anidada: updateMany en lista': 'tx.charge.update({ where: { id }, data: { invoices: { updateMany: [{ where: {}, data: { customerId: otro } }] } } });',
    'SQL con la columna real': 'tx.$executeRaw`UPDATE invoices SET "customerId" = ${a} WHERE id = ${b}`;',
    'SQL con guion bajo': "tx.$executeRawUnsafe('update \"public\".\"invoices\" set status = 1, customer_id = 2 where id = 3');",
    'SQL partido en dos cadenas': "tx.$executeRawUnsafe('UPDATE invoices ' + 'SET \"customerId\" = 2');",
    'SQL en un conflicto de alta': 'tx.$executeRaw`INSERT INTO invoices (id) VALUES (1) ON CONFLICT (id) DO UPDATE SET "customerId" = 2`;',
  }, 'reescribe 1 · no lo sé 0'), [], '🔴 CIEGO a estas formas');
});

test('SCRUM-1058d · censo ⑥ NEGATIVOS: leer por cliente, crear, comentar o escribir otra tabla no es reescribir', () => {
  assert.deepEqual(fallan({
    'el cliente sólo en el where': "tx.invoice.updateMany({ where: { customerId: 3 }, data: { status: 'paid' } });",
    'una lectura': 'prisma.invoice.findMany({ where: { customerId: 3 }, select: { customerId: true } });',
    'una lectura anidada': 'prisma.charge.findMany({ include: { invoices: { where: { customerId: 3 } } } });',
    'un comentario': '// tx.invoice.updateMany({ data: { customerId: 1 } })\nconst a = 1; /* UPDATE invoices SET "customerId" = 1 */',
    'la misma columna de otra tabla': 'tx.quote.updateMany({ where: { id }, data: { customerId: otro } });',
    'el nacimiento': 'tx.invoice.create({ data: { customerId: otro } });',
    'el create de un upsert': 'tx.invoice.upsert({ where: { id }, create: { customerId: otro }, update: { total: 1 } });',
    'otra variable con el mismo campo': "const datos: any = {}; datos.status = 'paid'; const b: any = {}; b.customerId = 1; tx.invoice.update({ where: { id }, data: datos });",
    'rectificar: facturas entre sí': 'tx.invoice.update({ where: { id }, data: { rectifiedBy: { connect: { id: 2 } } } });',
    'una huella': "createHash('sha256').update(contenido).digest('hex');",
    'SQL con el cliente en el where': 'tx.$executeRaw`UPDATE invoices SET status = ${s} WHERE "customerId" = ${c}`;',
    'SQL sobre otra tabla': 'tx.$executeRaw`UPDATE quotes SET customer_id = ${c}`;',
  }, 'reescribe 0 · no lo sé 0'), [], '🔴 acusa a quien no reescribe nada');
});

test('SCRUM-1058d · censo ⑦ 🔴 lo que no se puede leer en el fichero sale como «no lo sé», nunca como limpio', () => {
  assert.deepEqual(fallan({
    'data de un parámetro': 'function f(tx, datos) { return tx.invoice.update({ where: { id: 1 }, data: datos }); }',
    'spread de una función': 'tx.invoice.update({ where: { id }, data: { total: 1, ...campos() } });',
    'argumentos de un parámetro': 'function f(tx, args) { return tx.invoice.updateMany(args); }',
    'clave calculada': 'function f(tx, k) { return tx.invoice.update({ where: { id: 1 }, data: { [k]: 1 } }); }',
    'asignación con clave calculada': 'function f(tx, k) { const d: any = {}; d[k] = 1; return tx.invoice.update({ where: { id: 1 }, data: d }); }',
    'modelo calculado': 'function f(db, modelo, data) { return db[modelo].updateMany({ where: {}, data }); }',
    'delegado que llega de fuera': 'function f(delegado) { return delegado.update({ where: {}, data: { customerId: 1 } }); }',
    'el método suelto': 'const f = tx.invoice.updateMany;',
    'SQL con la tabla puesta': 'tx.$executeRawUnsafe(`UPDATE ${tabla} SET "customerId" = 1`);',
    'SQL con la columna puesta': 'tx.$executeRawUnsafe(`UPDATE invoices SET ${columna} = 1`);',
  }, 'reescribe 0 · no lo sé 1'), [], '🔴 se calla lo que no sabe resolver');
});
