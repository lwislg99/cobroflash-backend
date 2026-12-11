// scripts/_filtro-sql-aditivo.mjs — SCRUM-2005
//
// EL FILTRO ÚNICO Y ESTRICTO DEL SQL QUE UNA SESIÓN APLICA SIN EL FUNDADOR (dev y staging; y el
// que aplicará producción al desplegar, fase 2). PURO: recibe texto, no lee disco ni conecta.
//
// ═════════════════════════════════════════════════════════════════════════════════════════
// POR QUÉ UN TERCER FILTRO, Y NO UNO DE LOS DOS QUE YA HAY
//
// SCRUM-1214 midió que el consejero de staging/producción (`_clasificador-sql.mjs`) es MÁS LAXO que
// el guarda de dev (`_aplicar-sql-dev.mjs`), y dejó registradas cuatro diferencias vivas, cada una
// con su decisión. Para que una SESIÓN aplique sin que una persona lea el SQL, el orden de
// SCRUM-2005 es «manda el ESTRICTO». Este módulo no elige uno: exige LOS DOS y, encima, la lista
// del ticket. Una sentencia pasa sólo si:
//
//   ① el guarda de dev la acepta (`revisar`, lista blanca de formas);
//   ② el consejero la acepta (`clasificarFichero`, SIN autorizaciones nominales: aquí no hay
//      persona que autorice, así que la puerta de la huella no existe);
//   ③ su forma está en la lista del ticket: ADD COLUMN · CREATE [UNIQUE] INDEX · CREATE TABLE.
//      Lo demás que alguno de los dos admite —`DROP DEFAULT` (sólo dev), `CREATE TYPE … AS ENUM`,
//      `ALTER TYPE … ADD VALUE`, `COMMENT ON`— queda FUERA hasta que se decida a conciencia;
//   ④ los dos lectores cuentan las MISMAS sentencias. El de dev parte por `;` a ciegas y el
//      consejero fuera de literales: si discrepan, hay un `;` dentro de algo, y lo que no se sabe
//      leer igual dos veces no se aplica;
//   ⑤ y pasa las comprobaciones de FORMA FINA de abajo, que ninguno de los dos hacía.
//
// ── ⑤ LA FORMA FINA: lo que las dos listas dejaban pasar dentro de una forma «aditiva» ──────────
//
//   · `ADD COLUMN` se lee con GRAMÁTICA CERRADA: nombre, tipo, y sólo `NOT NULL` · `NULL` ·
//     `DEFAULT <literal>`. Fuera `REFERENCES` en línea (es una clave ajena sobre una tabla con
//     filas: lo que 1214 rechaza como `ADD CONSTRAINT`, escrito de otra manera), `CHECK`,
//     `UNIQUE`, `PRIMARY KEY`, `GENERATED … STORED` (reescribe la tabla calculando para cada fila)
//     y cualquier `DEFAULT` que llame a una función: un `DEFAULT` volátil se EVALÚA PARA CADA FILA
//     EXISTENTE al añadir la columna, así que un `DEFAULT f()` ejecuta `f` N veces sobre producción.
//     Se admiten literales, números, TRUE/FALSE/NULL, `CURRENT_TIMESTAMP`/`CURRENT_DATE`/`now()` y
//     `ARRAY[]::tipo` — lo que genera `prisma migrate diff`.
//   · `CREATE INDEX` sólo sobre COLUMNAS, sin expresiones ni `WHERE`: una expresión se evalúa para
//     cada fila existente. Y sin `CONCURRENTLY`, que no puede ir dentro de una transacción, y aquí
//     todo va en UNA (todo o nada).
//   · `CREATE TABLE` acaba en su paréntesis: nada detrás (`INHERITS`, `PARTITION`, `AS`…). Dentro,
//     las restricciones van sobre una tabla VACÍA, que es por lo que 1214 las admite ahí.
//
// Lo desconocido se rechaza: este fichero es una lista blanca, y crece SÓLO con su caso y su test.

import { revisar } from './_aplicar-sql-dev.mjs';
import { clasificarFichero, desnudar, partirSentencias } from './_clasificador-sql.mjs';

export const FORMAS_DEL_TICKET = Object.freeze([
  'ALTER TABLE … ADD COLUMN',
  'CREATE [UNIQUE] INDEX',
  'CREATE TABLE … ( … )',
]);

// ── piezas de la gramática cerrada ──────────────────────────────────────────────────────────
const ID = String.raw`(?:"(?:[^"]|"")+"|[A-Za-z_][A-Za-z0-9_$]*)`;
const QID = String.raw`${ID}(?:\s*\.\s*${ID})?`;
const PALABRAS_DE_TIPO = String.raw`(?:\s+(?:PRECISION|VARYING|WITHOUT\s+TIME\s+ZONE|WITH\s+TIME\s+ZONE))*`;
const TIPO = String.raw`${QID}(?:\s*\(\s*\d+(?:\s*,\s*\d+)?\s*\))?${PALABRAS_DE_TIPO}(?:\s*\[\s*\])*`;
const LITERAL = String.raw`'(?:[^']|'')*'`;
const DEFAULT_SEGURO = String.raw`(?:${LITERAL}(?:\s*::\s*${TIPO})?|-?\d+(?:\.\d+)?|TRUE|FALSE|NULL|CURRENT_TIMESTAMP(?:\s*\(\s*\d\s*\))?|CURRENT_DATE|now\s*\(\s*\)|ARRAY\s*\[\s*\]\s*::\s*${TIPO})`;
const RESTRICCION_COLUMNA = String.raw`(?:NOT\s+NULL|NULL|DEFAULT\s+${DEFAULT_SEGURO})`;

export const RE_ADD_COLUMN = new RegExp(
  String.raw`^ADD\s+COLUMN\s+(?:IF\s+NOT\s+EXISTS\s+)?(${ID})\s+${TIPO}(?:\s+${RESTRICCION_COLUMNA})*$`, 'i');
const RE_CABEZA_ALTER = new RegExp(String.raw`^ALTER\s+TABLE\s+(${QID})\s+`, 'i');
const COLUMNA_DE_INDICE = String.raw`${ID}(?:\s+(?:ASC|DESC))?(?:\s+NULLS\s+(?:FIRST|LAST))?`;
export const RE_CREATE_INDEX = new RegExp(
  String.raw`^CREATE\s+(UNIQUE\s+)?INDEX\s+(?:IF\s+NOT\s+EXISTS\s+)?(${ID})\s+ON\s+(${QID})\s*(?:USING\s+(?:btree|hash|gin|gist|brin)\s*)?\(\s*${COLUMNA_DE_INDICE}(?:\s*,\s*${COLUMNA_DE_INDICE})*\s*\)$`, 'i');
const RE_CABEZA_TABLE = new RegExp(String.raw`^CREATE\s+TABLE\s+(?:IF\s+NOT\s+EXISTS\s+)?(${QID})\s*\(`, 'i');

/** `"a""b"` → `a"b`; `Abc` → `abc` (Postgres pliega a minúsculas lo que no va entre comillas). */
export function nombreReal(id) {
  const t = String(id).trim();
  if (t.startsWith('"')) return t.slice(1, -1).replace(/""/g, '"');
  return t.toLowerCase();
}

/** `"public"."t"` → { esquema: 'public', tabla: 't' }; `"t"` → { esquema: 'public', tabla: 't' }. */
export function partirQid(qid) {
  const partes = [];
  const re = new RegExp(ID, 'g');
  let m;
  while ((m = re.exec(qid))) partes.push(nombreReal(m[0]));
  return partes.length === 2 ? { esquema: partes[0], tabla: partes[1] } : { esquema: 'public', tabla: partes[0] };
}

/** Las acciones de un ALTER TABLE por comas de primer nivel, fuera de literales. */
function accionesDe(cuerpo) {
  const { desnudo, sinCerrar } = desnudar(cuerpo);
  if (sinCerrar) return null;
  const out = [];
  let prof = 0, desde = 0;
  for (let i = 0; i < desnudo.length; i++) {
    if (desnudo[i] === '(') prof++;
    else if (desnudo[i] === ')') prof--;
    else if (desnudo[i] === ',' && prof === 0) { out.push(cuerpo.slice(desde, i).trim()); desde = i + 1; }
  }
  out.push(cuerpo.slice(desde).trim());
  return out;
}

/** Índice del paréntesis que cierra al que abre en `desde`, fuera de literales; -1 si no cierra. */
function cierreDe(texto, desde) {
  const { desnudo } = desnudar(texto);
  let prof = 0;
  for (let i = desde; i < desnudo.length; i++) {
    if (desnudo[i] === '(') prof++;
    else if (desnudo[i] === ')') { prof--; if (prof === 0) return i; }
  }
  return -1;
}

/**
 * La FORMA FINA de una sentencia (ya sin comentarios, espacios plegados, sin `;`).
 * Devuelve `{ ok, forma, objetos }` o `{ ok: false, motivo }`. `objetos` es lo que la comprobación
 * de después tiene que encontrar en el catálogo.
 */
export function formaFina(sentencia) {
  const s = String(sentencia).trim();
  const alter = s.match(RE_CABEZA_ALTER);
  if (alter) {
    const { esquema, tabla } = partirQid(alter[1]);
    const acciones = accionesDe(s.slice(alter[0].length));
    if (!acciones || acciones.some((a) => !a)) return { ok: false, motivo: 'ALTER TABLE ilegible (acción vacía o literal sin cerrar)' };
    const objetos = [];
    for (const a of acciones) {
      const m = a.match(RE_ADD_COLUMN);
      if (!m) return { ok: false, motivo: `acción fuera de la gramática cerrada de ADD COLUMN: «${a.slice(0, 90)}»` };
      if (/\bNOT\s+NULL\b/i.test(a) && !/\bDEFAULT\b/i.test(a)) {
        return { ok: false, motivo: `NOT NULL sin DEFAULT: falla en seco si «${tabla}» tiene filas` };
      }
      objetos.push({ tipo: 'columna', esquema, tabla, columna: nombreReal(m[1]) });
    }
    return { ok: true, forma: 'ALTER TABLE … ADD COLUMN', objetos };
  }
  if (/^CREATE\s+(UNIQUE\s+)?INDEX\b/i.test(s)) {
    if (/\bCONCURRENTLY\b/i.test(s)) return { ok: false, motivo: 'CREATE INDEX CONCURRENTLY no puede ir dentro de una transacción, y aquí todo va en una' };
    const m = s.match(RE_CREATE_INDEX);
    if (!m) return { ok: false, motivo: 'índice fuera de la gramática cerrada: sólo columnas, sin expresiones ni WHERE' };
    const { esquema, tabla } = partirQid(m[3]);
    return { ok: true, forma: 'CREATE [UNIQUE] INDEX', objetos: [{ tipo: 'indice', esquema, tabla, indice: nombreReal(m[2]), unico: Boolean(m[1]) }] };
  }
  const ct = s.match(RE_CABEZA_TABLE);
  if (ct) {
    const abre = ct[0].length - 1;
    const cierra = cierreDe(s, abre);
    if (cierra < 0) return { ok: false, motivo: 'CREATE TABLE sin su paréntesis de cierre' };
    if (s.slice(cierra + 1).trim()) return { ok: false, motivo: `CREATE TABLE con algo DETRÁS de sus columnas: «${s.slice(cierra + 1).trim().slice(0, 60)}»` };
    const { esquema, tabla } = partirQid(ct[1]);
    // Las columnas declaradas, para comprobarlas una a una después: cada elemento de primer nivel
    // que no empieza por una palabra de restricción.
    const elementos = accionesDe(s.slice(abre + 1, cierra)) || [];
    const columnas = elementos
      .filter((e) => e && !/^(CONSTRAINT|PRIMARY|UNIQUE|CHECK|FOREIGN|EXCLUDE|LIKE)\b/i.test(e))
      .map((e) => nombreReal(e.match(new RegExp(`^${ID}`))?.[0] ?? ''))
      .filter(Boolean);
    if (!columnas.length) return { ok: false, motivo: 'CREATE TABLE sin ninguna columna legible' };
    return { ok: true, forma: 'CREATE TABLE … ( … )', objetos: [{ tipo: 'tabla', esquema, tabla, columnas }] };
  }
  return { ok: false, motivo: 'forma fuera de la lista del ticket (ADD COLUMN · CREATE [UNIQUE] INDEX · CREATE TABLE)' };
}

/**
 * Quita comentarios CONSERVANDO posiciones y el contenido de literales e identificadores (que
 * `desnudar` borra y aquí hacen falta: el `DEFAULT 'x'` y los nombres se leen del original).
 * `null` si algo queda sin cerrar.
 */
export function quitarComentarios(sql) {
  const s = String(sql ?? '');
  let out = '';
  for (let i = 0; i < s.length;) {
    const c = s[i], d = s[i + 1];
    if (c === '-' && d === '-') { while (i < s.length && s[i] !== '\n') { out += ' '; i++; } continue; }
    if (c === '/' && d === '*') {
      const fin = s.indexOf('*/', i + 2);
      if (fin < 0) return null;
      for (; i < fin + 2; i++) out += s[i] === '\n' ? '\n' : ' ';
      continue;
    }
    if (c === "'" || c === '"') {
      let j = i + 1;
      for (;;) {
        if (j >= s.length) return null;
        if (s[j] === c && s[j + 1] === c) { j += 2; continue; }
        if (s[j] === c) break;
        j++;
      }
      out += s.slice(i, j + 1); i = j + 1;
      continue;
    }
    out += c; i++;
  }
  return out;
}

/**
 * Las sentencias por `;` FUERA de literales: `{ norm, crudo }`. `norm` (espacios plegados) es para
 * CLASIFICAR; `crudo` (sin comentarios, literales intactos) es lo que se APLICA. `null` si ilegible.
 */
export function sentenciasOriginales(sql) {
  const { desnudo, sinCerrar } = desnudar(sql);
  const limpio = quitarComentarios(sql);
  if (sinCerrar || limpio == null || limpio.length !== desnudo.length) return null;
  // Las dos conservan posiciones: los `;` del desnudo (fuera de literales) cortan el original.
  const out = [];
  let desde = 0;
  for (let i = 0; i <= desnudo.length; i++) {
    if (i === desnudo.length || desnudo[i] === ';') {
      const crudo = limpio.slice(desde, i).trim();
      if (crudo) out.push({ norm: crudo.replace(/\s+/g, ' '), crudo });
      desde = i + 1;
    }
  }
  return out;
}

/** Forma canónica para COTEJAR dos textos de la misma sentencia (la copia de alguien vs el diff). */
export function normalizarParaCotejo(sentencia) {
  return String(sentencia).replace(/\s+/g, ' ').replace(/\s*([(),;])\s*/g, '$1').replace(/;+$/, '').trim().toUpperCase();
}

/**
 * ¿Pide el ESQUEMA lo que el fichero quiere aplicar? Cada sentencia pendiente tiene que estar,
 * tal cual, en el diff «base → schema.prisma» (A5: «el DDL sale de `prisma migrate diff` y de
 * ningún otro sitio»). Lo que el diff trae y el fichero no, es deriva AJENA: se cuenta, no se toca.
 */
export function cotejarConPreview(pendientes, sqlPreview) {
  const delDiff = (sentenciasOriginales(String(sqlPreview ?? '')) ?? []).map((s) => normalizarParaCotejo(s.norm));
  const enDiff = new Set(delDiff);
  const faltanEnDiff = pendientes.filter((s) => !enDiff.has(normalizarParaCotejo(s.sql)));
  const nuestras = new Set(pendientes.map((s) => normalizarParaCotejo(s.sql)));
  const ajenas = delDiff.filter((d) => !nuestras.has(d));
  return { ok: faltanEnDiff.length === 0, faltanEnDiff, ajenas };
}

/**
 * IDEMPOTENCIA. Con el estado PREVIO de cada objeto en el catálogo (`existe: bool` por objeto),
 * cada sentencia es `falta` (no hay nada: se aplica), `ya_esta` (está todo: se salta y se dice) o
 * `a_medias` (parte sí, parte no: NO se entiende el estado y se PARA). Es el caso de
 * «column "campos_extra" … already exists» del 10-dic: lo que ya está no se vuelve a lanzar.
 */
export function planificar(sentencias, existe) {
  const plan = sentencias.map((s) => {
    const vistos = s.objetos.map((o) => existe(o));
    const estado = vistos.every(Boolean) ? 'ya_esta' : vistos.some(Boolean) ? 'a_medias' : 'falta';
    return { ...s, estado };
  });
  return {
    plan,
    aMedias: plan.filter((p) => p.estado === 'a_medias'),
    pendientes: plan.filter((p) => p.estado === 'falta'),
    yaEstan: plan.filter((p) => p.estado === 'ya_esta'),
  };
}

/**
 * EL VEREDICTO. `{ ok: true, sentencias: [{ n, sql, forma, objetos }] }` o
 * `{ ok: false, motivo, mensaje, rechazadas? }`. Fail-closed: cualquier duda es un `ok: false`.
 */
export function filtrarEstricto(sql, { ruta = '(texto)' } = {}) {
  const dev = revisar(sql, { ruta });
  if (!dev.ok) return { ok: false, motivo: `guarda_de_dev:${dev.motivo}`, mensaje: `① el guarda de dev lo rechaza:\n${dev.mensaje}`, rechazadas: dev.rechazadas };

  const consejo = clasificarFichero(sql); // sin autorizaciones: aquí no autoriza nadie
  if (!consejo.ok) {
    const lista = consejo.rechazadas.map((r) => `      línea ${r.linea}: ${r.forma} — ${r.motivo}`).join('\n');
    return { ok: false, motivo: 'consejero', mensaje: `② el consejero de staging/producción lo rechaza:\n${consejo.motivoGlobal ?? lista}`, rechazadas: consejo.rechazadas };
  }

  const originales = sentenciasOriginales(String(sql));
  const nConsejo = partirSentencias(desnudar(sql).desnudo).length;
  if (!originales || originales.length !== dev.permitidas.length || originales.length !== nConsejo) {
    return {
      ok: false, motivo: 'lectores_discrepan',
      mensaje: `④ los dos lectores no cuentan lo mismo (dev ${dev.permitidas.length}, consejero ${nConsejo}, original ${originales?.length ?? 'ilegible'}): ` +
        'hay un `;` dentro de algo. Lo que no se lee igual dos veces no se aplica.',
    };
  }

  const sentencias = [];
  const rechazadas = [];
  originales.forEach(({ norm: s, crudo }, i) => {
    const fina = formaFina(s);
    if (!fina.ok) rechazadas.push({ n: i + 1, linea: dev.permitidas[i].linea, sql: s, motivo: fina.motivo });
    else if (!FORMAS_DEL_TICKET.includes(fina.forma)) rechazadas.push({ n: i + 1, linea: dev.permitidas[i].linea, sql: s, motivo: `③ forma fuera de la lista del ticket: ${fina.forma}` });
    else sentencias.push({ n: i + 1, linea: dev.permitidas[i].linea, sql: s, crudo, forma: fina.forma, objetos: fina.objetos });
  });
  if (rechazadas.length) {
    return {
      ok: false, motivo: 'forma_fina', rechazadas,
      mensaje: `③/⑤ ${rechazadas.length} sentencia(s) fuera del filtro estricto:\n` +
        rechazadas.map((r) => `      línea ${r.linea}: ${r.motivo}\n         ${r.sql.slice(0, 110)}`).join('\n') +
        `\n   Sólo: ${FORMAS_DEL_TICKET.join(' · ')}, con su gramática cerrada (SCRUM-2005). Lo desconocido se rechaza.`,
    };
  }
  return { ok: true, sentencias };
}
