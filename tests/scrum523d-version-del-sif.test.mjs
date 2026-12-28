// tests/scrum523d-version-del-sif.test.mjs — SCRUM-523d · NO SE CAMBIA EL CAMINO DE EMISIÓN SIN
// SUBIR LA VERSIÓN DEL SIF.
//
// ═════════════════════════════════════════════════════════════════════════════════════════════
// LA DECISIÓN QUE HACE CUMPLIR (SCRUM-523 c.20878, del fundador, 26-oct-2026)
//
//   V1 · «Una versión» es un cambio de lo que el sistema HACE con los registros de facturación
//        (cómo se crean o se remiten), no cada despliegue.
//   V2 · La versión se sube a mano en `VERIFACTU_VERSION` (`productor.ts`), con una declaración
//        responsable nueva firmada por los dos administradores, y un guard impide cambiar el
//        camino de emisión sin subirla.
//
// La versión viaja en CADA registro (`SistemaInformatico/Version`), y el art. 13.2 RRSIF pide una
// declaración por versión. Si el camino cambia y la versión no, el registro dice que lo fabricó un
// sistema que ya no existe.
//
// ── CÓMO COMPARA, SIN BASE DE GIT ─────────────────────────────────────────────────────────────
// CI prueba el MERGE y no siempre trae `origin/main`, así que la base no es un commit: es lo que
// está CONGELADO abajo — la versión y una huella por fichero del camino. Si el camino cambia y la
// versión es la congelada, ROJO nombrando el fichero. Si la versión cambia, ROJO hasta que el mismo
// PR recongele: si no, tras la primera subida el guard quedaría mudo para siempre.
// Las huellas no se eligen: el mensaje de error las trae RECALCULADAS para pegarlas.
//
// ── LA POBLACIÓN, DERIVADA Y NO ESCRITA ───────────────────────────────────────────────────────
// No hay una lista de ficheros a mano. La frontera es el censo que ya existe del camino de emisión
// (`MODULOS_FISCALES` de `scripts/puerta-avisador-rojo.mjs`, regla 38). Dentro de ella, por los
// `import` de cada fichero (AST de TypeScript, no texto):
//   raíces  = lo que vive en `src/modules/fiscal/verifactu/` y lo que lo importa directamente, más
//             lo que importa `verifactu.service.ts` (el que sella y construye el XML);
//   miembros = las raíces y todo lo que ellas importan, transitivamente, sin salir de la frontera.
//
// ── LO QUE NO MIRA, Y HAY QUE SABERLO ─────────────────────────────────────────────────────────
//   · Lo que el camino importa FUERA de la frontera (`src/core/…`, `audit.service.ts`) no entra en
//     la huella: se imprime como FRONTERA. Un cambio de redondeo en `src/core/utils` no cae aquí.
//   · Quién LLAMA al sellado desde fuera (rutas de `jobs/`, `quotes/`, `system/`, `exports/`) no
//     entra: decide cuándo se sella, no qué lleva el registro.
//   · La huella se calcula sobre el código SIN comentarios y reimpreso, así que formato y
//     comentarios no cuentan; renombrar una variable SÍ cuenta (no distingue semántica).
//   · No comprueba que la versión nueva sea MAYOR ni que la declaración esté firmada: eso es el OK
//     del fundador en el PR que la sube.
//
// ⛔ Este fichero NO toca `src/` ni importa `dist/`: lee los fuentes (regla 38).
// ═════════════════════════════════════════════════════════════════════════════════════════════
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';
import { MODULOS_FISCALES } from '../scripts/puerta-avisador-rojo.mjs';

const RAIZ = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');

const SIF = 'src/modules/fiscal/verifactu/';
const PRODUCTOR = 'src/modules/fiscal/verifactu/productor.ts';
const SELLADOR = 'src/modules/invoicing/domain/verifactu.service.ts';
/** Las tres que el camino TIENE que contener: sin ellas el instrumento no está mirando el SIF. */
const ANCLAS = [PRODUCTOR, 'src/modules/fiscal/verifactu/registro.builder.ts', SELLADOR];

/**
 * LO CONGELADO. Sólo se toca en el PR que sube `VERIFACTU_VERSION` con el OK del fundador, y se
 * pega lo que el mensaje de error trae recalculado. Medido sobre `origin/main` =
 * 81f9c0dc7 (26-oct-2026), con `VERIFACTU_VERSION` = "1.0.0" desde el 2-ago-2026.
 *
 * Matiz del fundador, SCRUM-1585 c.21290 (30-oct-2026), sólo hasta la primera declaración
 * entregada: un cambio del camino con GO de regla 40 propio se recongela aquí en SU PR, sin subir
 * la versión, si no cambia cómo se crea o se remite un registro o si el fundador lo dice en su GO.
 * Recongeladas por esa vía: `emission.service.ts` e `invoiceNumber.service.ts` (SCRUM-1585, M, que
 * decide si se emite y no toca sellado ni XML), pegando lo que imprimió el mensaje de error.
 * Y `selladoEstado.ts` (SCRUM-665e: congelar el PDF al emitir; ni XML, ni huella, ni cuota),
 * con el GO de SCRUM-665 c.21182 y la orden de recongelar de SCRUM-665 c.21584 ③.
 * Y `registro.builder.ts` + `verifactu.service.ts` (SCRUM-1129e, ClaveRegimen 07 desde el criterio
 * de caja congelado al sellar): ESTE sí cambia el XML, y va por c.21290 porque el fundador lo dijo
 * en su GO (SCRUM-1129 c.21753, punto 3), con la condición de que la primera declaración no esté
 * entregada (medido el 13-nov-2026: 0 textos de declaración en `src/` y `public/`).
 * La de `verifactu.service.ts` se recongeló otra vez en ese PR (SCRUM-1129 c.21829, autorización de
 * Javier): el campo con nombre `merchantCriterioCaja` que pide scrum878, sin cambiar lo que se escribe.
 * Y `selladoEstado.ts` (SCRUM-1779d: con `SIF_ENABLED` en OFF la emisión no sella; con ON, como
 * antes), por SCRUM-1779 c.22239 por SCRUM-1585 c.21290 (decisión de recongelar: SCRUM-1779
 * c.22253). No cambia cómo se crea ni cómo se remite un registro: con OFF no se crea ninguno.
 * De los ficheros congelados, el guard nombró sólo éste como cambiado; huella pegada de su mensaje.
 * Y `invoiceNumber.service.ts` otra vez (SCRUM-1780 c.22237 por SCRUM-1585 c.21290): un valor nuevo,
 * `'C7-parte'`, en `OrigenC7`/`ORIGENES_C7` (factura desde el parte firmado, GO de regla 40 en
 * c.22237); no cambia cómo se crea ni se remite un registro. Decisión del orquestador J en
 * SCRUM-1780 c.22249, sin subir la versión, y GO del fundador con el diff delante en SCRUM-1780
 * c.22280; pegado lo que imprimió el mensaje de error sobre el árbol fusionado con el main de 1779d.
 * Y `invoiceNumber.service.ts` otra vez (SCRUM-1980 F2 por SCRUM-1585 c.21290): un valor nuevo,
 * `'C7-trabajo'` (partes firmados y gastos de un trabajo → una factura), con el mismo patrón. No cambia
 * cómo se crea ni se remite un registro. Va en un commit AISLADO para el GO del fundador con el diff
 * delante, pedido por el orquestador junto al ALTER de `expenses.invoice_id`; huella pegada de lo que
 * imprimió el mensaje de error (9-dic-2026).
 * Y `selladoEstado.ts` otra vez (SCRUM-2117 por SCRUM-1585 c.21290): con `SIF_ENABLED` en OFF el PDF se
 * congela al emitir, no al abrirlo. No cambia cómo se crea ni se remite un registro (con OFF no se crea
 * ninguno). GO escrito del fundador, 2026-12-23T01:00:18.529Z, citado en docs/master/SCRUM-2117.md; sin
 * subir la versión: no hay declaración responsable entregada. Huella pegada del mensaje de error.
 * Y `sif.procesador.ts`, con cuatro ficheros que ENTRAN en el camino: `sif.candado.ts`, `sif.certificado.ts`,
 * `sif.disparo.ts` y `sif.envio.ts` (SCRUM-2192 por SCRUM-1585 c.21290: el envío a la dirección de PRUEBAS,
 * construido y sin nadie que lo dispare). SÍ toca cómo se remite, y por eso va con el GO escrito que lo nombra:
 * «sube el envío a Hacienda en pruebas, apagado, y cambia esas dos pruebas sin subir la versión» (fundador,
 * 2026-12-24T03:05:54.817Z, uuid c76c130a-ba18-4b95-a45f-f85b00f0b40b, citado en docs/master/SCRUM-2192.md).
 * No hay declaración responsable entregada. Huellas pegadas del mensaje de error.
 */
const VERSION_CONGELADA = '1.0.0';
const HUELLAS_CONGELADAS = Object.freeze({
  'src/modules/fiscal/verifactu/instalacion.ts': '4e1c8389dc52ad24',
  'src/modules/fiscal/verifactu/productor.ts': 'd57941ac9e3d0797',
  'src/modules/fiscal/verifactu/registro.builder.ts': '7823fa3578a2e0ed',
  'src/modules/fiscal/verifactu/sif.candado.ts': 'b5b543d2639557ea',
  'src/modules/fiscal/verifactu/sif.certificado.ts': 'ba9b3e236328e218',
  'src/modules/fiscal/verifactu/sif.client.ts': '16065f4d390ab831',
  'src/modules/fiscal/verifactu/sif.cola.ts': '0f456c225b0e4350',
  'src/modules/fiscal/verifactu/sif.disparo.ts': '022fe41055959e25',
  'src/modules/fiscal/verifactu/sif.envio.ts': 'f92089ffd875b72c',
  'src/modules/fiscal/verifactu/sif.procesador.ts': '84a39e7b3f555e1a',
  'src/modules/invoicing/domain/clienteCongelado.ts': 'b9acb99427984fc5',
  'src/modules/invoicing/domain/emisorCongelado.ts': 'f82c1d146a9e5c15',
  'src/modules/invoicing/domain/emission.service.ts': 'fb326e3f1fb6f79f',
  'src/modules/invoicing/domain/encolarRemision.ts': '9250c4d15ce607c2',
  'src/modules/invoicing/domain/invoiceNumber.service.ts': '352b92a50e761da3', // recongelada: SCRUM-2198an por SCRUM-1585 c.21290 (origen 'C7-mantenimiento'; permiso del fundador 2026-12-28T18:58:14.329Z, uuid 8e3ca690-07f0-4c1b-b407-c216a36b6815); era 0e2da9b2b42c04e2: SCRUM-1980 F2 por SCRUM-1585 c.21290 (origen 'C7-trabajo', mismo patrón que 'C7-parte' de SCRUM-1780 c.22280; commit aislado para el GO del fundador con el diff delante; el PR no se mergea sin ese GO)
  'src/modules/invoicing/domain/selladoEstado.ts': 'cab71947910edd81', // recongelada: SCRUM-2117 por SCRUM-1585 c.21290 (era d7419e27e7450aa1); antes, al juntar SCRUM-665e (congelar el PDF al emitir) con el 1779d de main: GO SCRUM-665 c.21182, orden de recongelar c.21584 ③, entrada c.21943, por SCRUM-1585 c.21290; pegado lo que imprimió el mensaje de error sobre el árbol fusionado (23-nov-2026)
  'src/modules/invoicing/domain/tipoDocumento.ts': '09a9e00aeb1068de',
  'src/modules/invoicing/domain/vat.service.ts': '91d10ea9159cdc0c',
  'src/modules/invoicing/domain/verifactu.service.ts': '7433c5b8fb3af758',
});

// ── El instrumento ────────────────────────────────────────────────────────────────────────────

/** Todo `src/**\/*.ts` como Map ruta→texto. */
function leerArbol(raiz = RAIZ) {
  const arbol = new Map();
  const walk = (dir) => {
    if (!fs.existsSync(dir)) return;
    for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
      const p = path.join(dir, e.name);
      if (e.isDirectory()) walk(p);
      else if (e.name.endsWith('.ts') && !e.name.endsWith('.d.ts')) {
        arbol.set(path.relative(raiz, p).replace(/\\/g, '/'), fs.readFileSync(p, 'utf8'));
      }
    }
  };
  walk(path.join(raiz, 'src'));
  return arbol;
}

const enFrontera = (ruta) => MODULOS_FISCALES.some((m) => ruta.startsWith(`src/modules/${m}/`));

/** Los `import`/`export from`/`import()` relativos de un fichero, resueltos a rutas del árbol. */
function importsDe(ruta, arbol) {
  const { importedFiles } = ts.preProcessFile(arbol.get(ruta), true, true);
  const out = [];
  for (const { fileName } of importedFiles) {
    if (!fileName.startsWith('.')) continue;
    const base = path.posix.normalize(path.posix.join(path.posix.dirname(ruta), fileName.replace(/\.js$/, '')));
    const destino = [`${base}.ts`, `${base}/index.ts`].find((c) => arbol.has(c));
    if (destino) out.push(destino);
  }
  return out;
}

function poblacion(arbol) {
  const raices = [...arbol.keys()].filter((r) => enFrontera(r) && (
    r.startsWith(SIF) || importsDe(r, arbol).some((i) => i.startsWith(SIF) || i === SELLADOR)
  ));
  const miembros = new Set();
  const frontera = new Set();
  const cola = [...raices];
  while (cola.length) {
    const r = cola.pop();
    if (miembros.has(r)) continue;
    miembros.add(r);
    for (const i of importsDe(r, arbol)) (enFrontera(i) ? cola.push(i) : frontera.add(i));
  }
  return { raices: raices.sort(), miembros: [...miembros].sort(), frontera: [...frontera].sort() };
}

const IMPRESORA = ts.createPrinter({ removeComments: true, newLine: ts.NewLineKind.LineFeed });

/** Huella del CÓDIGO, no del texto: sin comentarios y reimpreso (formato y CRLF no cuentan). */
function huellaDe(ruta, texto) {
  // CRLF → LF antes de parsear: un checkout de Windows y el de CI tienen que dar la misma huella, y
  // dentro de una plantilla `…` el CRLF vale lo mismo que el LF (ECMAScript normaliza el valor).
  const sf = ts.createSourceFile(ruta, texto.replace(/\r\n?/g, '\n'), ts.ScriptTarget.Latest, false, ts.ScriptKind.TS);
  return crypto.createHash('sha256').update(IMPRESORA.printFile(sf)).digest('hex').slice(0, 16);
}

/** `VERIFACTU_VERSION` leída por AST de `productor.ts`; `null` si no está como literal exportado. */
function versionDe(arbol) {
  const texto = arbol.get(PRODUCTOR);
  if (texto == null) return null;
  const sf = ts.createSourceFile(PRODUCTOR, texto, ts.ScriptTarget.Latest, true);
  for (const st of sf.statements) {
    if (!ts.isVariableStatement(st)) continue;
    if (!st.modifiers?.some((m) => m.kind === ts.SyntaxKind.ExportKeyword)) continue;
    for (const d of st.declarationList.declarations) {
      if (ts.isIdentifier(d.name) && d.name.text === 'VERIFACTU_VERSION'
          && d.initializer && ts.isStringLiteralLike(d.initializer)) return d.initializer.text;
    }
  }
  return null;
}

/** Huellas pegables, una por línea (A23 #15), para el PR que sube la versión. */
const pegable = (huellas) => Object.entries(huellas).map(([r, h]) => `  '${r}': '${h}',`).join('\n');

/**
 * VERDE · ROJO · CIEGO. CIEGO es «no he podido mirar», y no es verde.
 * @param {Map<string,string>} arbol
 * @param {{version: string, huellas: Record<string,string>}} congelado
 */
function veredicto(arbol, congelado) {
  const version = versionDe(arbol);
  const pob = poblacion(arbol);
  const faltan = ANCLAS.filter((a) => !pob.miembros.includes(a));
  if (version === null || faltan.length) {
    return {
      estado: 'CIEGO', codigo: 'sin-camino', pob,
      mensaje: `CIEGO: ${version === null ? 'no encuentro VERIFACTU_VERSION como literal exportado en ' + PRODUCTOR : ''}`
        + `${faltan.length ? ' el camino no contiene ' + faltan.join(', ') : ''}. No he mirado el SIF: esto no es un verde.`,
    };
  }
  const huellas = Object.fromEntries(pob.miembros.map((r) => [r, huellaDe(r, arbol.get(r))]));
  const todas = new Set([...Object.keys(huellas), ...Object.keys(congelado.huellas)]);
  const cambiados = [...todas].sort().filter((r) => huellas[r] !== congelado.huellas[r]).map((r) => ({
    ruta: r, que: !(r in congelado.huellas) ? 'entra en el camino' : !(r in huellas) ? 'sale del camino' : 'cambia',
  }));
  const lista = cambiados.map((c) => `  · ${c.ruta} — ${c.que}`).join('\n');
  const recongelar = `Lo recalculado, para pegarlo en ${path.basename(fileURLToPath(import.meta.url))} `
    + `en ESE mismo PR:\n\nconst VERSION_CONGELADA = '${version}';\nconst HUELLAS_CONGELADAS = Object.freeze({\n${pegable(huellas)}\n});`;

  if (version !== congelado.version) {
    return {
      estado: 'ROJO', codigo: 'version-sin-recongelar', cambiados, huellas, pob,
      mensaje: `SCRUM-523d · VERIFACTU_VERSION ha pasado de "${congelado.version}" a "${version}" y lo congelado `
        + 'en este guard sigue en la versión anterior. Subir la versión exige el OK del fundador y una declaración '
        + 'responsable nueva firmada por los dos administradores (SCRUM-523 c.20878, V2). Con ese OK, se recongela '
        + `aquí.\n\n${recongelar}`,
    };
  }
  if (cambiados.length) {
    return {
      estado: 'ROJO', codigo: 'camino-sin-version', cambiados, huellas, pob,
      mensaje: `SCRUM-523d · Has cambiado el camino de emisión sin subir VERIFACTU_VERSION (${PRODUCTOR}, `
        + `sigue en "${version}"):\n${lista}\n\nUna versión del SIF es un cambio de lo que el sistema hace con los `
        + 'registros de facturación (SCRUM-523 c.20878, V1), y viaja en cada registro. La versión la sube un PR con '
        + 'el OK del fundador y una declaración responsable nueva firmada por los dos administradores (V2): no la '
        + 'subas para poner esto en verde sin ese OK, y no toques las huellas sin subirla (regla 41). Si el cambio '
        + `no debía tocar el camino, se deshace.\n\nCuando haya OK: ${recongelar}`,
    };
  }
  return { estado: 'VERDE', codigo: 'igual', cambiados, huellas, pob, mensaje: '' };
}

// ── Sobre el árbol de verdad ──────────────────────────────────────────────────────────────────

const ARBOL = leerArbol();
const CONGELADO = { version: VERSION_CONGELADA, huellas: HUELLAS_CONGELADAS };

test('523d · la población: declarada, con sus anclas y su frontera', () => {
  const pob = poblacion(ARBOL);
  console.log(`  población: ${ARBOL.size} ficheros .ts de src/ leídos · ${pob.raices.length} raíces · `
    + `${pob.miembros.length} en el camino · ${pob.frontera.length} en la frontera (no entran en la huella)`);
  for (const r of pob.miembros) console.log(`    camino   ${r}`);
  for (const r of pob.frontera) console.log(`    frontera ${r}`);
  assert.ok(ARBOL.size > 100, `sólo ${ARBOL.size} ficheros en src/: no es el árbol del repo`);
  for (const a of ANCLAS) assert.ok(pob.miembros.includes(a), `el camino no contiene ${a}`);
  for (const r of pob.miembros) assert.ok(enFrontera(r), `${r} está en el camino y fuera de MODULOS_FISCALES`);
});

test('523d · el camino de emisión es el congelado, o la versión ha subido', () => {
  const v = veredicto(ARBOL, CONGELADO);
  assert.equal(v.estado, 'VERDE', v.mensaje);
  assert.equal(Object.keys(v.huellas).length, Object.keys(HUELLAS_CONGELADAS).length);
});

// ── Los controles, SEMBRADOS sobre una copia en memoria del árbol de verdad ───────────────────
// Comparan contra la BASE recalculada del árbol de hoy, no contra lo congelado: así un camino que
// ya ha cambiado tumba SOLO el test de arriba, y los controles siguen diciendo si el instrumento ve.

const BASE = (() => {
  const version = versionDe(ARBOL);
  const v = veredicto(ARBOL, { version, huellas: {} });
  assert.ok(v.huellas, `no se pudo calcular la base: ${v.mensaje}`);
  return { version, huellas: v.huellas };
})();

const conCambio = (ruta, f) => { const a = new Map(ARBOL); a.set(ruta, f(a.get(ruta))); return a; };
const BUILDER = 'src/modules/fiscal/verifactu/registro.builder.ts';
/** Un cambio de CÓDIGO: una sentencia nueva al final del fichero. */
const sembrar = (t) => `${t}\nexport const __SCRUM523D_SEMBRADO = 1;\n`;
const subir = (t) => t.replace(/(VERIFACTU_VERSION\s*=\s*")[^"]*(")/, '$19.9.9-sembrada$2');

test('523d · 🔴 tocar el camino sin subir la versión CAE y nombra el fichero', () => {
  for (const ruta of [BUILDER, SELLADOR, 'src/modules/invoicing/domain/vat.service.ts']) {
    const v = veredicto(conCambio(ruta, sembrar), BASE);
    assert.equal(v.estado, 'ROJO', `${ruta}: ${v.mensaje}`);
    assert.equal(v.codigo, 'camino-sin-version');
    assert.deepEqual(v.cambiados, [{ ruta, que: 'cambia' }]);
    assert.match(v.mensaje, /OK del fundador/);
  }
});

test('523d · 🔴 un fichero nuevo que el camino empieza a importar CAE como «entra en el camino»', () => {
  const nuevo = 'src/modules/fiscal/verifactu/__sembrado523d.ts';
  const a = conCambio(BUILDER, (t) => `import { X } from './__sembrado523d.js';\n${t}`);
  a.set(nuevo, 'export const X = 1;\n');
  const v = veredicto(a, BASE);
  assert.equal(v.estado, 'ROJO', v.mensaje);
  assert.ok(v.cambiados.some((c) => c.ruta === nuevo && c.que === 'entra en el camino'), v.mensaje);
});

test('523d · 🔴 subir la versión sin recongelar CAE; subirla y recongelar PASA', () => {
  const a = conCambio(PRODUCTOR, subir);
  a.set(BUILDER, sembrar(a.get(BUILDER)));
  assert.equal(versionDe(a), '9.9.9-sembrada', 'la siembra de la versión no se aplicó');
  const sin = veredicto(a, BASE);
  assert.equal(sin.estado, 'ROJO', sin.mensaje);
  assert.equal(sin.codigo, 'version-sin-recongelar');
  assert.match(sin.mensaje, /VERSION_CONGELADA = '9\.9\.9-sembrada'/);
  const con = veredicto(a, { version: '9.9.9-sembrada', huellas: sin.huellas });
  assert.equal(con.estado, 'VERDE', con.mensaje);
});

test('523d · 🟢 lo que NO es camino no cae: otro módulo, un comentario, un reformateo', () => {
  const otro = [...ARBOL.keys()].find((r) => r.startsWith('src/modules/quotes/'));
  assert.ok(otro, 'no hay ningún fichero en src/modules/quotes/ para sembrar el negativo');
  assert.ok(!poblacion(ARBOL).miembros.includes(otro), `${otro} no debería estar en el camino`);
  const fuera = veredicto(conCambio(otro, sembrar), BASE);
  assert.equal(fuera.estado, 'VERDE', fuera.mensaje);

  const comentario = veredicto(conCambio(BUILDER, (t) => `// SCRUM-523d sembrado\n${t}\n/* otro */\n`), BASE);
  assert.equal(comentario.estado, 'VERDE', comentario.mensaje);
  // El mismo fichero con CRLF (un checkout de Windows) y con líneas en blanco fuera del código.
  const crlf = veredicto(conCambio(BUILDER, (t) => `\n\n${t.replace(/\r?\n/g, '\r\n')}\r\n\r\n`), BASE);
  assert.equal(crlf.estado, 'VERDE', crlf.mensaje);
  // El positivo con la MISMA siembra sobre el camino: sin él, los verdes de arriba pasarían igual
  // con una huella que no viera nada.
  assert.equal(veredicto(conCambio(BUILDER, sembrar), BASE).estado, 'ROJO');
});

test('523d · ⚫ sin productor, sin versión o sin árbol el instrumento dice CIEGO, no verde', () => {
  const sinProductor = new Map(ARBOL);
  sinProductor.delete(PRODUCTOR);
  assert.equal(veredicto(sinProductor, BASE).estado, 'CIEGO');
  const sinVersion = conCambio(PRODUCTOR, (t) => t.replace(/export const VERIFACTU_VERSION[^\n]*\n/, ''));
  assert.equal(versionDe(sinVersion), null, 'la siembra (quitar la versión) no se aplicó');
  assert.equal(veredicto(sinVersion, BASE).estado, 'CIEGO');
  assert.equal(veredicto(new Map(), BASE).estado, 'CIEGO');
  assert.equal(veredicto(leerArbol(path.join(RAIZ, 'no-existe-523d')), BASE).estado, 'CIEGO');
});
