// tests/scrum742-internos-de-prisma.test.mjs — SCRUM-742
//
// ═════════════════════════════════════════════════════════════════════════════════════════
// EL TRINQUETE DEL CENSO DE INTERNOS DE PRISMA.
//
// El censo (`npm run censo:internos-prisma`) contesta «cuánto de esta casa depende de cosas que
// Prisma no promete». Este fichero no repite el censo: vigila que **siga sabiendo mirar** y que
// la superficie **no crezca sin que nadie lo diga**.
//
// 🔴 POR QUÉ UN TRINQUETE Y NO UN NÚMERO EXACTO. Un guard que exige «exactamente 15» cae con cada
// fichero nuevo que use `PrismaClient` bien y acaba desactivado en una tarde. Lo que importa no
// es el número: es que **añadir una dependencia nueva de un interno obligue a tocar ESTE fichero
// y a explicarlo**. Por eso el tope es un máximo con holgura y el mínimo es un suelo.
//
// 🔴 Y POR QUÉ EL CONTROL NEGATIVO ES LA MITAD DEL VALOR: el censo cuenta a propósito los usos de
// la API PÚBLICA. Si el barrido dejara de verlos, su «cero internos» sería un cero de ceguera —y
// se leería como la mejor noticia posible—. Es el mismo defecto que este ticket vino a evitar en
// su propio instrumento: la primera versión del censo se contaba A SÍ MISMA en cuatro superficies.
// ═════════════════════════════════════════════════════════════════════════════════════════
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  SUPERFICIES, DIRECTORIOS, SE_EXCLUYE,
  ficherosDelArbol, superficiesDe, censar, bloquePrismaDePackageJson, esDelInstrumento,
} from '../scripts/censo-internos-de-prisma.mjs';

// SCRUM-2067 · las mutaciones de la comparación documento ↔ censo (⑥, al final). Cada una tumba
// el control SEMBRADO: el documento real está al día, así que contra él no caería ninguna.
export const MUTACIONES_QUE_ME_TUMBAN = [
  {
    fichero: 'tests/scrum742-internos-de-prisma.test.mjs',
    de: '    const faltan = enCenso.filter((f) => !enDoc.includes(f));\n',
    a: '    const faltan = [];\n',
    cae: 'SCRUM-2067 · control sembrado: le falta un fichero, le sobra otro o la cabecera miente, y cae; exacto, pasa',
  },
  {
    fichero: 'tests/scrum742-internos-de-prisma.test.mjs',
    de: '    const sobran = enDoc.filter((f) => !enCenso.includes(f));\n',
    a: '    const sobran = [];\n',
    cae: 'SCRUM-2067 · control sembrado: le falta un fichero, le sobra otro o la cabecera miente, y cae; exacto, pasa',
  },
  {
    fichero: 'tests/scrum742-internos-de-prisma.test.mjs',
    de: '    else if (s.cabecera !== enDoc.length) {\n',
    a: '    else if (false) {\n',
    cae: 'SCRUM-2067 · control sembrado: le falta un fichero, le sobra otro o la cabecera miente, y cae; exacto, pasa',
  },
];

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

/** El censo real del árbol, tal cual lo hace el script (sin contarse a sí mismo). */
function censoDelArbol() {
  const ficheros = ficherosDelArbol(RAIZ, DIRECTORIOS)
    .filter((f) => path.relative(RAIZ, f).replace(/\\/g, '/') !== SE_EXCLUYE);
  const entradas = ficheros.map((f) => ({
    nombre: path.relative(RAIZ, f).replace(/\\/g, '/'),
    texto: fs.readFileSync(f, 'utf8'),
  }));
  return { ficheros, ...censar(entradas) };
}

const usan = (porSuperficie, id) => porSuperficie.get(id).usan;

// ═══ ① SUELOS · SIN ESTO, CUALQUIER CERO DE ABAJO ES UN CERO DE CEGUERA ══════════════════

test('SCRUM-742 · 🔴 SUELO: el barrido ve la población y ve el uso NORMAL de Prisma', () => {
  const { ficheros, porSuperficie } = censoDelArbol();
  assert.ok(ficheros.length > 900,
    `🔴 ESCÁNER CIEGO: la población es de ${ficheros.length} ficheros. Este repo tiene más de mil.`);

  const publicos = usan(porSuperficie, 'api-publica');
  assert.ok(publicos.length > 40,
    `🔴 ESCÁNER CIEGO: sólo ${publicos.length} ficheros usan la API pública de Prisma, y esta casa `
    + 'la usa por todas partes. Si el barrido no ve lo normal, su recuento de lo interno no vale.');
});

test('SCRUM-742 · 🔴 SUELO: el censo NO se cuenta a sí mismo', () => {
  // La primera versión aparecía en CUATRO superficies sin tocar ninguna: sus patrones son
  // literales de regex en código ejecutable. Un instrumento que sale en su propia medición la
  // infla justo donde uno querría creerse el número.
  const propio = path.join(RAIZ, SE_EXCLUYE);
  assert.ok(fs.existsSync(propio), `🔴 SE_EXCLUYE apunta a ${SE_EXCLUYE} y ahí no hay nada: el filtro dejó de aplicarse.`);
  const { toca } = superficiesDe(fs.readFileSync(propio, 'utf8'));
  assert.ok(toca.length >= 3,
    '🔴 el propio censo ya NO casa con sus patrones. O se han aflojado, o el fichero cambió: en '
    + 'cualquier caso la exclusión dejó de ser necesaria y hay que volver a mirar por qué está.');

  const { porSuperficie } = censoDelArbol();
  for (const s of SUPERFICIES) {
    assert.ok(!usan(porSuperficie, s.id).includes(SE_EXCLUYE),
      `🔴 el censo se cuenta a sí mismo en «${s.id}».`);
  }
});

// ═══ ② EL MÉTODO: DISTINGUIR CÓDIGO DE COMENTARIO, Y DEMOSTRARLO ═════════════════════════

test('SCRUM-742 · 🔴 el censo distingue USAR de NOMBRAR EN UN COMENTARIO', () => {
  // Es la razón entera de no usar `grep`, y se demuestra con el caso real que lo destapó:
  // `_pares-del-schema.mjs` explica en su cabecera de dónde saca el censo el OTRO camino, y ahí
  // escribe `Prisma.dmmf` — sin tocarlo nunca.
  const { porSuperficie } = censoDelArbol();
  const dmmf = porSuperficie.get('dmmf');
  assert.ok(!dmmf.usan.includes('scripts/_pares-del-schema.mjs'),
    '🔴 se cuenta `_pares-del-schema.mjs` como usuario del DMMF, y sólo lo nombra en un comentario.');
  assert.ok(dmmf.soloNombran.includes('scripts/_pares-del-schema.mjs'),
    '🔴 ni siquiera se detecta la mención: el censo ha dejado de saber que ahí pone `Prisma.dmmf`, '
    + 'así que su «no lo usa» ya no es una decisión, es ceguera.');

  // AUTOPRUEBA sobre fuente sintético: las dos direcciones, o el detector no sabe decir que no.
  const enComentario = superficiesDe('// esto habla de Prisma.dmmf y nada más\nconst x = 1;\n');
  assert.deepEqual(enComentario.toca, [], '🔴 un comentario cuenta como uso.');
  assert.deepEqual(enComentario.soloEnComentario, ['dmmf'], '🔴 no ve la mención en el comentario.');

  const enCodigo = superficiesDe('const m = Prisma.dmmf.datamodel.models;\n');
  assert.ok(enCodigo.toca.includes('dmmf'), '🔴 no ve un uso REAL del DMMF.');
});

// ═══ ③ EL TRINQUETE ══════════════════════════════════════════════════════════════════════

/**
 * Los topes. Son MÁXIMOS con holgura, no espejos: subir uno es una decisión que se toma tocando
 * este fichero, que es exactamente el punto. Medido el 4-sep-2026 contra `prisma` 6.18.0.
 *
 * 🔴 LA HOLGURA NO ES PEREZA, es la lección de SCRUM-697: aquel ticket dejó el suelo de la tanda a
 * margen 0 y el CI de su propio PR se lo comió. Un tope a ras del número de hoy cae con el primer
 * fichero legítimo que se añada, y un guard que cae por lo normal se desactiva.
 */
const TOPES = Object.freeze({
  // SCRUM-815 (15-sep-2026): sube de 12 a 16 — margen 3, el mismo que los demás. El sitio nuevo
  // es `tests/scrum815-el-modelo-apunta-a-la-tabla.test.mjs`, que lee el DMMF para comprobar que
  // el modelo `GatewayEvent` apunta a las columnas que `gateway_events` tiene DE VERDAD. Usa el
  // interno a propósito y no hay alternativa pública: el `@map` de un campo no se puede preguntar
  // desde la API estable del cliente, y sin él Prisma pediría una columna en camello que no
  // existe. El comentario decía «hoy 9» y ya eran 12 cuando se midió esto.
  // SCRUM-2064 (14-dic-2026): sube de 16 a 19 — margen 3. Medido 16 con el tope en 16, SIN fichero
  // nuevo del DMMF en este cambio: se le devuelve la holgura que pide la cabecera de este bloque.
  // Los tres que se la habían comido sin anotarse en el documento son `_censo-frontera`, `scrum1515`
  // y `scrum665b`; los tres leen el modelo de datos y están ya en la tabla del censo.
  dmmf: 19,                  // hoy 16
  'fichero-del-cliente': 3,  // hoy 1
  'paquete-interno': 1,      // hoy 0 — que suba a 1 significa una dependencia NUEVA (regla 36)
  // SCRUM-2064 (14-dic-2026): sube de 9 a 13 — margen 3, el mismo que los demás. El sitio nuevo es
  // `tests/scrum2064-generar-desde-enlace.test.mjs`, que censa las formas de la orden que la regla
  // 4-bis de `guard-dangerous.mjs` para cuando `node_modules` es un enlace al compartido. Nombra la
  // ruta a propósito y no hay alternativa: `./node_modules/.bin/prisma …` es una de esas formas, y
  // sin escribirla no se puede probar que la puerta la ve. No lanza el CLI: lanza el hook. El
  // comentario decía «hoy 6» y ya eran 9 antes de este cambio: el tope estaba a ras.
  'ruta-del-cli': 13,        // hoy 10
  'cli-invocado': 7,         // hoy 4
});

test('SCRUM-742 · 🔴 la superficie interna no crece sin que nadie lo diga', () => {
  const { porSuperficie } = censoDelArbol();
  const excedidos = [];
  for (const [id, tope] of Object.entries(TOPES)) {
    const n = usan(porSuperficie, id).length;
    if (n > tope) excedidos.push(`${id}: ${n} > ${tope}\n       ${usan(porSuperficie, id).join('\n       ')}`);
  }
  assert.deepEqual(excedidos, [],
    '🔴 HAY MÁS SITIOS APOYADOS EN INTERNOS DE PRISMA que la última vez que alguien miró:\n    '
    + excedidos.join('\n    ')
    + '\n\n  No es «arréglalo»: es «dilo». Sube el tope AQUÍ, con su motivo, y actualiza\n'
    + '  `docs/CENSO_INTERNOS_PRISMA.md` — que es la lista con la que el fundador decide si se\n'
    + '  sube de versión. Una superficie que crece en silencio hace esa decisión con datos viejos.');
});

test('SCRUM-742 · 🔴 CERO ES SOSPECHA: si una superficie baja a cero, se anota', () => {
  // El otro lado del trinquete. Un cero puede ser una buena noticia —alguien quitó la dependencia—
  // o el instrumento roto. Las dos se parecen mucho, así que se obliga a mirar.
  const { porSuperficie } = censoDelArbol();
  assert.ok(usan(porSuperficie, 'dmmf').length > 0,
    '🔴 CERO usos de `Prisma.dmmf`. Si de verdad se han quitado los nueve, es una gran noticia y '
    + 'hay que anotarla en docs/CENSO_INTERNOS_PRISMA.md y bajar el tope. Si no, el filtro se ha '
    + 'comido el fuente y este censo lleva quién sabe cuánto mirando la nada.');
  assert.ok(usan(porSuperficie, 'cli-invocado').length > 0,
    '🔴 CERO invocaciones del CLI, y hay al menos cuatro scripts que lo lanzan.');
});

// ═══ ④ LO QUE TIENE FECHA: EL BLOQUE DE package.json ═════════════════════════════════════

test('SCRUM-742 · 🔴 el aviso de Prisma 7 se cita del CLI INSTALADO, no de memoria', () => {
  // Es la ÚNICA afirmación sobre Prisma 7 que esta máquina puede hacer por sí sola, y por eso se
  // lee del paquete instalado en cada tanda en vez de copiarse a un documento donde caduca.
  const r = bloquePrismaDePackageJson(RAIZ);
  assert.equal(r.existe, true,
    '🔴 ya no hay bloque `prisma` en package.json. Si se ha migrado a `prisma.config.ts`, es una '
    + 'buena noticia: anótalo en docs/CENSO_INTERNOS_PRISMA.md y quita este test.');
  assert.ok(r.avisoDelCli,
    '🔴 NO SUPE LEER el aviso en `@prisma/config`. No se concluye que ya no exista: se concluye '
    + 'que no se pudo comprobar, que es distinto. Puede ser otra versión o otra ruta.');
  assert.match(r.avisoDelCli, /removed in Prisma \d+/,
    `🔴 el aviso del CLI ya no dice lo que decía: «${r.avisoDelCli}». Vuelve a mirar la guía de subida.`);
});

// ═══ ⑤ QUE EL CENSO SEA EJECUTABLE Y ESTÉ DOCUMENTADO ════════════════════════════════════

test('SCRUM-742 · el censo se puede ejecutar y su documento existe', () => {
  // `package.json` es la AUTORIDAD de lo que se puede ejecutar (SCRUM-548): un censo que no está
  // ahí no lo encuentra nadie, y el documento sin el comando envejece sin que se note.
  const pkg = JSON.parse(fs.readFileSync(path.join(RAIZ, 'package.json'), 'utf8'));
  assert.ok(pkg.scripts['censo:internos-prisma'],
    '🔴 el censo no está en package.json: no se puede ejecutar y nadie lo va a encontrar.');
  assert.ok(fs.existsSync(path.join(RAIZ, SE_EXCLUYE)),
    '🔴 el script del censo no está donde dice package.json.');

  const doc = path.join(RAIZ, 'docs', 'CENSO_INTERNOS_PRISMA.md');
  assert.ok(fs.existsSync(doc), '🔴 falta docs/CENSO_INTERNOS_PRISMA.md, que es donde vive la decisión.');
  const texto = fs.readFileSync(doc, 'utf8');
  assert.match(texto, /censo:internos-prisma/, '🔴 el documento no dice con qué comando se rehace.');
  assert.match(texto, /regla 36/, '🔴 el documento no recuerda que la decisión es del fundador.');

  // Y la forma correcta de lanzar el CLI, donde el próximo la busque.
  const runbooks = fs.readFileSync(path.join(RAIZ, 'docs', 'RUNBOOKS.md'), 'utf8');
  assert.match(runbooks, /prisma[\\/]build[\\/]index\.js/,
    '🔴 los RUNBOOKS ya no explican cómo se lanza el CLI de Prisma desde un script. Es lo que '
    + 'falla SIEMPRE en Windows con `node_modules/.bin/prisma`, y el fallo no habla de Prisma.');
});

// ═══ ⑥ SCRUM-2067 · EL DOCUMENTO LLEVA LO QUE DICE EL CENSO ══════════════════════════════
//
// `docs/CENSO_INTERNOS_PRISMA.md` se copia A MANO de lo que imprime el script, y nadie avisaba
// cuando se quedaba atrás (el 14-dic: 5 ficheros sin anotar y 1 de más). Esto lo compara.
//
// EL FORMATO (fijado por SCRUM-2067): cada superficie que el documento LISTA lleva una cabecera
//     ### 🟠 <título> · **N ficheros** · superficie `<id del script>`
// y debajo una tabla con UNA fila por fichero, la ruta entre acentos graves en la primera celda.
// Lo que no lleva «superficie `…`» no es una lista de internos y no entra: el bloque de
// `package.json` (no es un fichero: lo vigila ④), el «Control negativo» (API pública) y la
// «Prosa» (sus números se mueven con cada uso NORMAL de Prisma: compararlos sería el guard que
// se desactiva en una tarde, la cabecera de ③). Tampoco los totales fechados de la cabecera.
//
// EL CENSO es el que IMPRIME el script: sin LOS_MIOS. El de ③ (`censoDelArbol`) sí cuenta a
// este fichero, y por eso sus «hoy» dicen uno más en `dmmf` y en `ruta-del-cli`.

/** Superficies que el documento NO lista aparte, con su motivo (toda excepción lo lleva). */
const NO_SE_LISTAN = Object.freeze({
  'cli-invocado': 'subconjunto de ruta-del-cli: sus ficheros salen en esa tabla, y ⑥ lo comprueba',
});
const SE_COMPARAN = SUPERFICIES
  .filter((s) => !s.publico && s.cuenta !== false && !(s.id in NO_SE_LISTAN))
  .map((s) => s.id);

/** Las listas del documento, por superficie. Sólo lee lo que lleva «superficie `id`». */
export function listasDelDocumento(texto) {
  const secciones = new Map();
  const repetidas = [];
  let actual = null;
  for (const l of String(texto).split(/\r?\n/)) {
    if (/^#{1,6} /.test(l)) {
      actual = null;
      const id = l.match(/^### .*· superficie `([a-z-]+)`\s*$/);
      if (!id) continue;
      const n = l.match(/· \*\*(\d+) ficheros?\*\*/);
      if (secciones.has(id[1])) repetidas.push(id[1]);
      actual = { cabecera: n ? Number(n[1]) : null, filas: [] };
      secciones.set(id[1], actual);
      continue;
    }
    const fila = actual && l.match(/^\| `([^`]+)` \|/);
    if (fila) actual.filas.push(fila[1]);
  }
  return { secciones, repetidas };
}

/**
 * Compara el documento con un censo `{ id: [rutas] }` en las superficies `ids`. Devuelve los
 * problemas (vacío = al día) y la población por superficie («N en el documento, M en el censo»).
 */
export function compararDocumentoConCenso(texto, censo, ids) {
  const { secciones, repetidas } = listasDelDocumento(texto);
  const problemas = repetidas.map((id) => `${id}: dos subsecciones con «superficie \`${id}\`»`);
  const poblacion = [];
  for (const id of ids) {
    const enCenso = censo[id] || [];
    const s = secciones.get(id);
    if (!s) {
      problemas.push(`${id}: el documento no tiene la subsección «· superficie \`${id}\`» (CIEGO: 0 en el documento, ${enCenso.length} en el censo)`);
      continue;
    }
    const enDoc = s.filas;
    poblacion.push(`${id}: ${enDoc.length} en el documento, ${enCenso.length} en el censo`);
    const faltan = enCenso.filter((f) => !enDoc.includes(f));
    const sobran = enDoc.filter((f) => !enCenso.includes(f));
    const dobles = enDoc.filter((f, i) => enDoc.indexOf(f) !== i);
    if (faltan.length) problemas.push(`${id}: FALTAN en el documento (${enDoc.length} en el documento, ${enCenso.length} en el censo): ${faltan.join(', ')}`);
    if (sobran.length) problemas.push(`${id}: SOBRAN en el documento (${enDoc.length} en el documento, ${enCenso.length} en el censo): ${sobran.join(', ')}`);
    if (dobles.length) problemas.push(`${id}: filas repetidas: ${dobles.join(', ')}`);
    if (s.cabecera === null) problemas.push(`${id}: la cabecera no dice «**N ficheros**»`);
    else if (s.cabecera !== enDoc.length) {
      problemas.push(`${id}: la cabecera dice **${s.cabecera}** y la tabla tiene ${enDoc.length} filas`);
    }
  }
  for (const id of secciones.keys()) {
    if (!ids.includes(id)) problemas.push(`${id}: el documento lista una superficie que no se compara`);
  }
  return { problemas, poblacion };
}

test('SCRUM-2067 · 🔴 el documento lleva exactamente los ficheros del censo, superficie a superficie', (t) => {
  const { porSuperficie } = censoDelArbol();
  const censo = Object.fromEntries(SUPERFICIES.map((s) => [s.id, usan(porSuperficie, s.id).filter((f) => !esDelInstrumento(f))]));
  // SUELO: sin superficies que comparar, o con el censo vacío, un «al día» no mira nada.
  assert.ok(SE_COMPARAN.length >= 4, `🔴 CIEGO: sólo ${SE_COMPARAN.length} superficies que comparar.`);
  assert.ok(censo.dmmf.length > 0, '🔴 CIEGO: el censo no ve ningún uso de `Prisma.dmmf`.');
  // `cli-invocado` no tiene tabla propia: vale sólo si todo lanzador sale en la de la ruta.
  const sinTabla = censo['cli-invocado'].filter((f) => !censo['ruta-del-cli'].includes(f));
  assert.deepEqual(sinTabla, [], `🔴 lanzan el CLI y no salen en la tabla de \`ruta-del-cli\`: ${sinTabla.join(', ')}`);

  const texto = fs.readFileSync(path.join(RAIZ, 'docs', 'CENSO_INTERNOS_PRISMA.md'), 'utf8');
  const { problemas, poblacion } = compararDocumentoConCenso(texto, censo, SE_COMPARAN);
  t.diagnostic('POBLACIÓN · ' + (poblacion.join(' · ') || 'ninguna superficie leída'));
  assert.deepEqual(problemas, [],
    '🔴 docs/CENSO_INTERNOS_PRISMA.md NO DICE LO QUE DICE EL CENSO:\n    ' + problemas.join('\n    ')
    + '\n\n  Se arregla el DOCUMENTO (`npm run censo:internos-prisma` y copiar), no esta comparación.');
});

test('SCRUM-2067 · control sembrado: le falta un fichero, le sobra otro o la cabecera miente, y cae; exacto, pasa', (t) => {
  const ids = ['dmmf', 'ruta-del-cli'];
  const censo = { dmmf: ['a.mjs', 'b.mjs'], 'ruta-del-cli': ['c.mjs'] };
  const doc = (dmmf, n = dmmf.length) => [
    '# x', '', `### 🟠 \`Prisma.dmmf\` · **${n} ficheros** · superficie \`dmmf\``, '', '| fichero | para qué |', '|---|---|',
    ...dmmf.map((f) => `| \`${f}\` | algo |`), '', '> nota con `a.mjs`', '',
    '### 🟠 La RUTA del CLI · **1 fichero** · superficie `ruta-del-cli`', '', '| fichero | para qué |', '|---|---|', '| `c.mjs` | algo |', '',
    '### ·· Control negativo — API pública · **193 ficheros**', '', '| `z.mjs` | no entra |', '', '## 2 · Otra', '', '| `d.mjs` | tampoco |',
  ].join('\r\n');
  const casos = [
    ['exacto', doc(['a.mjs', 'b.mjs']), 0],
    ['le falta b.mjs', doc(['a.mjs']), 1],
    ['le sobra x.mjs', doc(['a.mjs', 'b.mjs', 'x.mjs'], 2), 2],
    ['la cabecera dice 3 y hay 2', doc(['a.mjs', 'b.mjs'], 3), 1],
    ['sin subsecciones (CIEGO)', '# x\n\n| `a.mjs` | y |\n', 2],
  ];
  const vistos = casos.map(([que, texto, esperado]) => {
    const { problemas } = compararDocumentoConCenso(texto, censo, ids);
    return `${que}: ${problemas.length} problema(s), se esperaban ${esperado}${problemas.length ? ' → ' + problemas.join(' | ') : ''}`;
  });
  t.diagnostic('POBLACIÓN · ' + casos.length + ' documentos sembrados');
  for (const [i, [que, , esperado]] of casos.entries()) {
    assert.equal(Number(vistos[i].split(': ')[1].split(' ')[0]), esperado, `🔴 «${que}»: ${vistos[i]}`);
  }
  // Y nombra QUÉ falta y QUÉ sobra, no sólo que algo va mal.
  assert.match(compararDocumentoConCenso(casos[1][1], censo, ids).problemas.join(), /FALTAN.*1 en el documento, 2 en el censo.*b\.mjs/);
  assert.match(compararDocumentoConCenso(casos[2][1], censo, ids).problemas.join(), /SOBRAN.*x\.mjs/);
});
