// tests/scrum723-guard-contra-su-base.test.mjs — SCRUM-723
//
// ═════════════════════════════════════════════════════════════════════════════════════════
// UN GUARD QUE COMPARA CONTRA UN OBJETIVO MÓVIL ACUSA A QUIEN NO HA HECHO NADA
//
// El 4-sep-2026 el guard de SCRUM-603b se puso rojo en la rama de SCRUM-605 diciendo que el PDF
// de la factura había cambiado. No había cambiado: la rama no tocó ese fichero. Lo que pasó es
// que SCRUM-594 entró en `main` tocándolo, y el guard leía la PUNTA de `origin/main`. O sea que
// no medía lo que hace la rama: medía la distancia entre dos cosas que se mueven, y una de las
// dos se movió sola.
//
// La referencia estable de una rama es su PUNTO DE PARTIDA. Eso es lo que cambia SCRUM-723:
// **contra qué compara**, no lo que exige.
//
// LO QUE SE PRUEBA AQUÍ, y en este orden porque es el orden en que se descubrió:
//   ① el CASO QUE FALLABA, reproducido: rama limpia + `main` tocando la factura. Con la lógica
//      vieja sale rojo; con la nueva, verde. Los dos veredictos en el mismo test, porque «ahora
//      está verde» no dice nada si no se ve el rojo de al lado.
//   ② el CONTROL POSITIVO: si es la RAMA la que cambia el PDF de la factura, sigue cayendo. Un
//      guard que después del arreglo ya no puede caer no está arreglado, está apagado.
//   ③ CIEGO antes que verde: sin base que resolver lo dice, y no cae hacia `origin/main`.
//   ④ el AGUJERO que 603b dejó declarado: si alguien mueve código de la factura FUERA de
//      `generateInvoicePdf`, aquel guard deja de verlo. Aquí se ata por ÁMBITO ALCANZABLE.
//   ⑤ el CENSO: quién más compara contra una referencia móvil, con suelo y con lista declarada.
//
// 🔴 EL FIXTURE ES UN REPOSITORIO SINTÉTICO, no este repo. Probar esto contra `main` de verdad
// exigiría que `main` se moviera durante el test — o sea, exigiría suerte. Y un test que dependa
// del estado real de `main` es el mismo defecto que este ticket viene a quitar.
// ═════════════════════════════════════════════════════════════════════════════════════════
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';
import { baseDeLaRama, contenidoEnLaBase } from './_base-de-la-rama.mjs';
import { ambitoDeLaFactura, ENTRADA_FACTURA } from './_ambito-de-la-factura.mjs';
import { cambioAutorizado } from './_cambios-autorizados-de-la-factura.mjs';
import { censarReferenciaMovil, analizarFuente } from './_censo-referencia-movil.mjs';
import { temporal } from './_temporal.mjs';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const REL_PDF = 'src/modules/invoicing/infra/pdf/pdf.service.ts';

// ─────────────────────────────────────────────────────────────────────────────────────────
// EL FIXTURE · una rama y un `main` que se mueve
// ─────────────────────────────────────────────────────────────────────────────────────────
const REL = 'pdf.service.ts';

/** El fichero de mentira: dos documentos en el mismo módulo, como el de verdad. */
const modulo = (factura, presupuesto) =>
  'export async function generateInvoicePdf(x) {\n' + factura + '\n}\n\n'
  + 'export async function generateQuotePdf(x) {\n' + presupuesto + '\n}\n';

/**
 * Un repo con: un commit BASE, una rama que sale de ahí, y `origin/main` avanzado por delante.
 *
 * @param {object} o
 * @param {boolean} o.mainTocaLaFactura  `main` cambia `generateInvoicePdf` después de la rama
 * @param {boolean} o.ramaTocaLaFactura  la RAMA cambia `generateInvoicePdf`
 * @param {boolean} o.sinOrigin          no se crea ninguna referencia: no hay base que resolver
 */
function repoDeRamaYMain({ mainTocaLaFactura = true, ramaTocaLaFactura = false, sinOrigin = false } = {}) {
  const raiz = temporal('scrum723-');
  const g = (...a) => execFileSync('git', a, { cwd: raiz, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
  g('init', '-q', '-b', sinOrigin ? 'suelta' : 'main');
  g('config', 'user.email', 'fixture@yaqu.test');
  g('config', 'user.name', 'Fixture');
  g('config', 'commit.gpgsign', 'false');
  // 🔴 `core.autocrlf` NEUTRALIZADO, y lo cazó este mismo fixture al escribirlo: esta máquina lo
  // tiene en `true` a nivel system, así que el checkout escribía CRLF mientras `git show` devolvía
  // LF y TODO salía rojo por el fin de línea — incluida la lógica buena. El repo de verdad no lo
  // sufre porque su `.gitattributes` promete LF en disco (SCRUM-533). El fixture reproduce ESO.
  g('config', 'core.autocrlf', 'false');

  const F = path.join(raiz, REL);
  fs.writeFileSync(F, modulo('  doc.text("FACTURA");', '  doc.text("PRESUPUESTO");'));
  g('add', '-A'); g('commit', '-q', '-m', 'base');
  const base = g('rev-parse', 'HEAD').trim();
  if (sinOrigin) return { raiz, base, g };

  // La rama. Toca OTRO fichero —como hacía SCRUM-603 con el albarán— salvo que se pida lo otro.
  g('checkout', '-q', '-b', 'scrum-000-la-rama');
  if (ramaTocaLaFactura) {
    fs.writeFileSync(F, modulo('  doc.text("FACTURA");\n  doc.text("DE LA RAMA");', '  doc.text("PRESUPUESTO");'));
  } else {
    fs.writeFileSync(path.join(raiz, 'albaranPdf.service.ts'), 'export const x = 1;\n');
  }
  g('add', '-A'); g('commit', '-q', '-m', 'el trabajo de la rama');

  // `main` avanza POR DEBAJO, que es el caso del ticket.
  g('checkout', '-q', 'main');
  if (mainTocaLaFactura) {
    fs.writeFileSync(F, modulo('  doc.text("FACTURA");\n  doc.text("dto");', '  doc.text("PRESUPUESTO");'));
    g('add', '-A'); g('commit', '-q', '-m', 'SCRUM-594 en main');
  }
  g('update-ref', 'refs/remotes/origin/main', g('rev-parse', 'HEAD').trim());
  g('checkout', '-q', 'scrum-000-la-rama');
  return { raiz, base, g };
}

/** El recorte que usa el guard de 603b, calcado: si aquí divergiera, esto probaría otra cosa. */
const cuerpoDeLaFactura = (txt) => {
  const ini = txt.indexOf('export async function generateInvoicePdf');
  const sig = txt.indexOf('\nexport ', ini + 1);
  return txt.slice(ini, sig === -1 ? txt.length : sig);
};

/** La lógica VIEJA, conservada aquí a propósito: sin ella no se puede enseñar el rojo. */
const comoComparabaAntes = (g) => cuerpoDeLaFactura(g('show', 'origin/main:' + REL));

// ─────────────────────────────────────────────────────────────────────────────────────────
// ① EL CASO QUE FALLABA
// ─────────────────────────────────────────────────────────────────────────────────────────
test('SCRUM-723 · 🔴 EL CASO QUE FALLABA: rama LIMPIA y `main` tocando la factura', () => {
  const { raiz, base, g } = repoDeRamaYMain({ mainTocaLaFactura: true, ramaTocaLaFactura: false });
  const enDisco = cuerpoDeLaFactura(fs.readFileSync(path.join(raiz, REL), 'utf8'));

  // SUELO: la rama de verdad NO toca el fichero de la factura. Si lo tocara, el rojo de abajo
  // sería correcto y este test estaría probando lo contrario de lo que dice.
  const tocados = g('diff', '--name-only', base + '..HEAD').trim().split('\n').filter(Boolean);
  assert.deepEqual(tocados, ['albaranPdf.service.ts'],
    '🔴 el fixture no reproduce el caso: la rama tiene que estar LIMPIA respecto a ' + REL);

  // ── la lógica VIEJA: acusa a quien no ha hecho nada ──
  assert.notEqual(enDisco, comoComparabaAntes(g),
    '🔴 EL DEFECTO YA NO SE REPRODUCE. Este aserto existe para enseñar el rojo que motivó el '
    + 'ticket: comparando contra la PUNTA de `origin/main`, una rama limpia sale acusada porque '
    + '`main` se movió. Si esto deja de ser cierto, el test de abajo ya no prueba nada.');

  // ── la lógica NUEVA: la rama limpia queda limpia ──
  const { contenido, base: b } = contenidoEnLaBase(raiz, REL);
  assert.ok(b && b.sha === base, '🔴 `merge-base` no ha devuelto el punto de partida de la rama');
  assert.equal(enDisco, cuerpoDeLaFactura(contenido),
    '🔴 comparando contra la BASE, una rama que no ha tocado la factura sigue saliendo acusada. '
    + 'El arreglo de SCRUM-723 no arregla nada.');
});

// ─────────────────────────────────────────────────────────────────────────────────────────
// ② CONTROL POSITIVO · sigue cayendo cuando hay que caer
// ─────────────────────────────────────────────────────────────────────────────────────────
test('SCRUM-723 · 🔴 CONTROL POSITIVO: si es LA RAMA la que toca la factura, SIGUE cayendo', () => {
  // Sin esto, apagar el guard entero pasaría el test de arriba con nota. Es la mitad que importa:
  // lo que se ha cambiado es CONTRA QUÉ compara, no lo que exige.
  const { raiz } = repoDeRamaYMain({ mainTocaLaFactura: true, ramaTocaLaFactura: true });
  const enDisco = cuerpoDeLaFactura(fs.readFileSync(path.join(raiz, REL), 'utf8'));
  const { contenido } = contenidoEnLaBase(raiz, REL);
  assert.notEqual(enDisco, cuerpoDeLaFactura(contenido),
    '🔴 LA RAMA HA CAMBIADO EL PDF DE LA FACTURA Y EL GUARD NO SE ENTERA. Después del cambio de '
    + 'referencia ya no puede caer nunca: eso no es un guard arreglado, es un guard apagado.');

  // Y con `main` quieto también cae: el rojo no depende de que `main` se haya movido.
  const quieto = repoDeRamaYMain({ mainTocaLaFactura: false, ramaTocaLaFactura: true });
  assert.notEqual(
    cuerpoDeLaFactura(fs.readFileSync(path.join(quieto.raiz, REL), 'utf8')),
    cuerpoDeLaFactura(contenidoEnLaBase(quieto.raiz, REL).contenido),
    '🔴 con `main` quieto, el guard ya no ve el cambio de la rama');
});

// ─────────────────────────────────────────────────────────────────────────────────────────
// ③ CIEGO ANTES QUE VERDE
// ─────────────────────────────────────────────────────────────────────────────────────────
test('SCRUM-723 · sin base que resolver dice que NO SABE, y no cae hacia `origin/main`', () => {
  // Un clon somero no tiene con qué comparar. Lo que NO puede hacer es informar de un verde: «no
  // sé» y «no ha cambiado» dan exactamente el mismo color si nadie los separa.
  const { raiz } = repoDeRamaYMain({ sinOrigin: true });
  assert.equal(baseDeLaRama(raiz), null,
    '🔴 el resolutor dice haber encontrado una base donde no hay ninguna referencia');
  const r = contenidoEnLaBase(raiz, REL);
  assert.equal(r.contenido, null, '🔴 ha devuelto contenido sin base: eso sería inventárselo');
  assert.equal(r.base, null, '🔴 la base tiene que venir en `null`, no omitida');

  // CONTROL POSITIVO del resolutor: en un repo que SÍ tiene base, la encuentra. Sin esto, uno que
  // devolviera `null` siempre también pasaría el aserto de arriba.
  const bueno = repoDeRamaYMain({});
  const b = baseDeLaRama(bueno.raiz);
  assert.ok(b && b.sha === bueno.base, '🔴 el resolutor no sabe encontrar una base que existe');
});

// ─────────────────────────────────────────────────────────────────────────────────────────
// ④ EL AGUJERO QUE 603b DEJÓ DECLARADO
// ─────────────────────────────────────────────────────────────────────────────────────────
//
// 603b escribió, con estas palabras, que se acotaba al CUERPO de `generateInvoicePdf`. El hueco
// que eso abre no es teórico: mover diez líneas a un ayudante del módulo cambia lo que imprime la
// factura y deja el cuerpo de la función con una llamada donde antes había código.
//
// LAS PIEZAS DE HOY, medidas el 4-sep-2026 sobre `origin/main` = bf8cef31. Se declaran por NOMBRE
// y no por línea: referenciar por posición caduca al primer commit (SCRUM-710).
// 🔴 SCRUM-716c (8-sep-2026) · entra `tests/scrum716c-la-memoria-del-vigia.test.mjs`.
//
// Nombra `refs/remotes/origin/main` para FABRICAR esa referencia en un repo de usar y tirar,
// no para compararse contra la de este repositorio. El vigía hace `git rev-parse origin/main`,
// así que sin esa ref el repo de prueba no serviría para ejercitarlo. Es una referencia móvil
// de un repo que vive tres segundos dentro del temporal del sistema y se borra al acabar.
const AMBITO_DECLARADO = [
  'MARCADOR_MICROCOPY_DESGLOSE',
  // SCRUM-1240d (13-nov-2026) · entran `MENCION_CRITERIO_CAJA` y `llevaMencionCriterioCaja`: la
  // mención del criterio de caja (literal y GO de regla 40 en SCRUM-1240 c.21776). Deciden qué
  // imprime la F1, así que tienen que estar DENTRO de lo que vigilan 603b y este guard.
  'MENCION_CRITERIO_CAJA',
  'NOMBRE_IMPUESTO_POR_DEFECTO',
  // SCRUM-1787l (21-nov-2026) · entra `TITULO_OBSERVACIONES`: el rótulo firmado del bloque de
  // Observaciones, que la factura pinta ahora con `Invoice.docFooterText` (SCRUM-1787 c.22345 ②;
  // ALTER c.22346). Decide qué imprime la F1, así que tiene que estar DENTRO de lo que se vigila.
  // SCRUM-1787w (24-nov-2026) · entran `TABLA_DEL_DOCUMENTO` y `pintarCabeceraDeTabla`: la factura
  // pinta la tabla con las columnas y la cabecera del presupuesto (dibujo y literales firmados en
  // SCRUM-1787 c.22428; GO de regla 40 en c.22416). Deciden qué imprime la F1 y dónde, así que
  // tienen que estar DENTRO de lo que vigilan 603b y este guard.
  'TABLA_DEL_DOCUMENTO',
  'TITULO_OBSERVACIONES',
  'fmtImporte',
  'generateInvoicePdf',
  // SCRUM-1446g (26-oct-2026) · entra `importesDeLaColumnaSinIva`: el céntimo de un tramo va a la
  // línea de mayor resto (decisión del fundador, SCRUM-1446 c.20945). Decide qué imprime la columna
  // de la F1, así que tiene que estar DENTRO de lo que vigilan 603b y este guard.
  'importesDeLaColumnaSinIva',
  'llevaMencionCriterioCaja',
  'loadLogoBuffer',
  'pintarCabeceraDeTabla',
];

test('SCRUM-723 · 🔴 el ámbito de la factura es la función MÁS lo que alcanza', () => {
  const a = ambitoDeLaFactura(fs.readFileSync(path.join(RAIZ, REL_PDF), 'utf8'));
  assert.deepEqual(a.piezas, AMBITO_DECLARADO,
    '🔴 HA CAMBIADO EL ÁMBITO ALCANZABLE DE `generateInvoicePdf`.\n'
    + '     ahora:     ' + a.piezas.join(', ') + '\n'
    + '     declarado: ' + AMBITO_DECLARADO.join(', ') + '\n'
    + '  Que entre o salga una pieza no es un detalle de forma: es código que decide qué imprime '
    + 'una factura entrando o saliendo de lo que el guard vigila. Se declara aquí, con motivo.');
  assert.ok(a.texto.length > 20000,
    '🔴 SUELO: el ámbito mide ' + a.texto.length + ' caracteres. El recorte no está cogiendo las '
    + 'funciones enteras y la comparación de abajo sería casi vacía.');
});

test('SCRUM-723 · 🔴 mover código de la factura a un ayudante YA NO lo saca del guard', () => {
  // El caso exacto que 603b declaró que no veía, en un fuente de mentira para poder provocarlo.
  const antes = 'export async function generateInvoicePdf(x) {\n  doc.text("total: " + x);\n}\n'
    + 'function ayudaAlPresupuesto(y) { return y; }\n'
    + 'export async function generateQuotePdf(y) { return ayudaAlPresupuesto(y); }\n';
  const despues = 'export async function generateInvoicePdf(x) {\n  pintarTotal(doc, x);\n}\n'
    + 'function pintarTotal(doc, x) {\n  doc.text("total: " + x);\n}\n'
    + 'function ayudaAlPresupuesto(y) { return y; }\n'
    + 'export async function generateQuotePdf(y) { return ayudaAlPresupuesto(y); }\n';

  assert.deepEqual(ambitoDeLaFactura(antes).piezas, ['generateInvoicePdf'],
    '🔴 el ámbito de partida ya trae piezas de más: el caso no probaría el movimiento');
  assert.deepEqual(ambitoDeLaFactura(despues).piezas, ['generateInvoicePdf', 'pintarTotal'],
    '🔴 EL AYUDANTE NO ENTRA EN EL ÁMBITO. Es el agujero que 603b dejó declarado: se mueve el '
    + 'código de la factura a una función del módulo y el guard deja de verlo.');

  // 🔴 EL LADO QUE ABSUELVE. Sin esto, un detector que se lo tragara todo también pasaría: el
  // ayudante del PRESUPUESTO no puede entrar, o el guard volvería a bloquear el fichero entero —
  // que es justo por lo que 603b se acotó.
  assert.equal(ambitoDeLaFactura(despues).piezas.includes('ayudaAlPresupuesto'), false,
    '🔴 el ámbito se ha tragado un ayudante que la factura no llama: eso vuelve a hacer imposible '
    + 'tocar el presupuesto, que es lo que SCRUM-603b arregló.');

  // Y sin entrada no hay comparación: se dice, no se compara el vacío.
  assert.equal(ambitoDeLaFactura('export const x = 1;\n').texto, null,
    '🔴 sin `' + ENTRADA_FACTURA + '` en el fuente, el ámbito tiene que venir en `null`');
});

test('SCRUM-723 · 🔴 el ÁMBITO ENTERO de la factura no ha cambiado respecto a la base de la rama', () => {
  // Éste es el guard ancho de verdad: cubre lo que cubría 603b y además lo que la factura alcanza.
  const { contenido, base } = contenidoEnLaBase(RAIZ, REL_PDF);
  assert.ok(base && /^[0-9a-f]{40}$/.test(base.sha),
    '🔴 CIEGO: no se ha podido resolver la base de la rama. En un clon somero no hay con qué '
    + 'comparar: el checkout de CI necesita `fetch-depth: 0` (SCRUM-388).');
  assert.ok(typeof contenido === 'string' && contenido.length > 0,
    '🔴 CIEGO: no se pudo leer ' + REL_PDF + ' en la base de la rama');

  const enBase = ambitoDeLaFactura(contenido);
  const enDisco = ambitoDeLaFactura(fs.readFileSync(path.join(RAIZ, REL_PDF), 'utf8'));
  assert.ok(enBase.texto && enDisco.texto, '🔴 CIEGO: falta uno de los dos ámbitos que comparar');
  // 🔴 23-oct-2026 · SCRUM-1446d · la vía de cambio autorizado (SCRUM-1446 c.20473): sólo el PAR de
  // huellas declarado con su firma; lo demás cae aquí abajo como siempre.
  if (enDisco.texto !== enBase.texto && cambioAutorizado('ambito', enBase.texto, enDisco.texto)) return;
  assert.equal(enDisco.texto, enBase.texto,
    '🔴 ESTA RAMA CAMBIA LO QUE IMPRIME LA FACTURA — la función o algo que ella alcanza.\n'
    + '     base:  ' + base.ref + ' @ ' + base.sha.slice(0, 8) + '\n'
    + '     piezas en la base:  ' + enBase.piezas.join(', ') + '\n'
    + '     piezas en el disco: ' + enDisco.piezas.join(', ') + '\n'
    + '  Una factura emitida no se edita ni se borra (regla 29). Si el cambio es intencionado, es '
    + 'un STOP: pide el OK antes de tocar el camino de emisión.');
});

// ─────────────────────────────────────────────────────────────────────────────────────────
// ⑤ EL CENSO · quién más compara contra algo que se mueve
// ─────────────────────────────────────────────────────────────────────────────────────────
//
// Medido el 4-sep-2026 sobre `origin/main` = bf8cef31, tras arreglar el de 603b. Por FICHERO y
// subcomando, no por línea (SCRUM-710). Cada entrada dice por qué sigue ahí y quién la retira.
const HALLAZGOS_DECLARADOS = [
  // El CLI del reparto. Su pregunta es «¿qué hay hecho AHORA MISMO en main?», y para ESA pregunta
  // `origin/main` es la referencia correcta. No corre en CI y lo dice en su cabecera (SCRUM-387).
  'scripts/censo-reparto.mjs [ls-tree]',
  'scripts/censo-reparto.mjs [rev-parse]',
  // El vigía del despliegue. Su pregunta también es sobre la PUNTA: «¿el commit que dice
  // producción está en `main`, y cuántos lleva de retraso?». Contra la base de una rama no
  // significaría nada. Corre en su propio workflow, con `fetch-depth: 0`.
  'scripts/vigilante-de-despliegue.mjs [rev-parse]',
  // SCRUM-1458 · la pasada del vigía de atascados. Su pregunta es «¿cuántas horas lleva la PUNTA de
  // `main` sin moverse?» (`git log -1 --format=%cI origin/main`): la referencia móvil es el sujeto,
  // misma familia que el vigía del despliegue de arriba. Contra la base de una rama daría la edad
  // de esa base, que no es ningún parón. No acusa a ninguna rama: no corre en la tanda, sino en su
  // propio workflow, que ya trae `main` con `fetch-depth: 0`; y si la fecha no se deja leer lo DICE
  // en vez de dar a `main` por al día (`tests/scrum1458-vigia-main-parado.test.mjs`).
  // Lo retira: quien le pase a la pasada la fecha ya leída (un fichero más de los que prepara el
  // workflow), o quien retire el aviso de `main` parado.
  'scripts/vigia-pasada.mjs [log]',
  // SCRUM-1542 · el simulacro del aviso del vigía del despliegue. Para fabricar una «producción»
  // congelada necesita un commit VIEJO de la cadena de primer padre de la PUNTA
  // (`git log --first-parent origin/main`): es contra esa punta contra la que el vigía va a medir
  // el hueco acto seguido, así que la referencia móvil es el sujeto, misma familia que el vigía de
  // arriba. Contra la base de una rama fabricaría un hueco que el vigía no vería. No acusa a
  // ninguna rama ni corre en la tanda: sólo en `vigia-despliegue.yml` lanzado a mano con
  // `simulacro=true`, que trae `main` con `fetch-depth: 0`; y si no encuentra una entrada lo
  // bastante vieja lo DICE y sale 2 (`tests/scrum1542c-el-hueco-se-fecha-por-entrada.test.mjs`).
  // Lo retira: quien retire el simulacro, o quien le pase la lista de entradas ya leída.
  'scripts/equipo/simulacro-del-vigia.mjs [log]',
  // SCRUM-1300c · la memoria del orquestador contra el árbol. Su pregunta ES la punta: «lo que la memoria
  // dice EN MAIN, ¿está HOY en `origin/main`?» (`cat-file`, el `merge-base --is-ancestor` no sale aquí
  // porque la punta va en el último argumento), y sus testigos salen de ella (`rev-parse`, el último
  // «Merge pull request» por `log`). No acusa a ninguna rama ni corre en la tanda: lo corre el orquestador
  // contra su memoria, después de un `fetch`, y si no puede traer el remoto sale 2.
  // Lo retira: quien le pase la punta y los testigos ya leídos.
  'scripts/equipo/memoria-contra-el-arbol.mjs [cat-file]',
  'scripts/equipo/memoria-contra-el-arbol.mjs [log]',
  'scripts/equipo/memoria-contra-el-arbol.mjs [rev-parse]',
  // Este mismo fichero: la lógica VIEJA, conservada para poder enseñar el rojo del ticket. Vive
  // dentro de un repo SINTÉTICO —su `origin/main` no es el de nadie— y desaparece el día que se
  // borre el caso ①, no antes: sin ella, «ahora está verde» no se puede contrastar con nada.
  'tests/scrum723-guard-contra-su-base.test.mjs [show]',
  // SCRUM-637 · el enlace ticket↔rama. Su pregunta es literalmente sobre la PUNTA: «¿esta rama ya
  // está DENTRO de main, y qué commits de este ticket son ancestros de `origin/main` HOY?». La
  // referencia móvil es el SUJETO de la pregunta, no un descuido — misma familia que
  // `censo-reparto.mjs` y `vigilante-de-despliegue.mjs`. Anclarlo a `merge-base` NO lo arreglaría:
  // contestaría a otra pregunta (qué había cuando la rama salió) y su respuesta sería siempre «no
  // está mergeada», que es justo el dato inútil. No corre en CI: es herramienta de mano y lo dice
  // en su cabecera.
  // 🔴 ENTRÓ EN SILENCIO Y ESTE GUARD LO CAZÓ, que es para lo que existe: la rama
  // `scrum-637-verificacion-s5` pasó su suite en verde en su propio árbol y CI la tumbó al probar
  // el MERGE. El guard acertó y la rama estaba mal declarada, no al revés.
  // Lo retira: quien borre `scripts/verificacion-s5/`, o quien lleve el enlace ticket↔rama a un
  // mecanismo que no necesite consultar la punta de `main`.
  'scripts/verificacion-s5/enlace-ticket-rama.mjs [log]',
  // SCRUM-637 · el generador del borrado de ramas. Ya estaba en la lista de INDIRECTAS por su
  // `branch -r --merged origin/main`; ahora lee además el HISTÓRICO DE MERGES de la punta
  // (`git log --merges origin/main`) y por eso asciende también a ésta.
  //
  // El motivo es el mismo y sigue siendo el sujeto de la pregunta: para saber si borrar una rama
  // cerraría un PR abierto hay que mirar si ALGÚN merge de `main` la nombra, y eso sólo existe en
  // la punta. Contra la base de una rama el histórico estaría truncado justo por donde importa —
  // los merges recientes— y el apartado saldría vacío, que es la respuesta peligrosa: diría «no
  // hay ninguna de riesgo» sin haber mirado.
  // Lo retira: quien borre `scripts/verificacion-s5/`, o el día que haya `gh` y el estado de los
  // PR se pueda consultar de frente, que es lo que este rodeo sustituye.
  'scripts/verificacion-s5/ramas-borrables.mjs [log]',
  // SCRUM-1540 · el mismo generador, desde que juzga cada rama por su punta VIVA del remoto: resuelve
  // `origin/main` UNA vez (`rev-parse --verify`) y mide todo —las ramas y sus sondas sembradas—
  // contra ese sha congelado, que es lo que este guard pide ver. La punta es el sujeto de la pregunta
  // por el mismo motivo que el `[log]` de arriba. Lo retira quien retire el `[log]`.
  'scripts/verificacion-s5/ramas-borrables.mjs [rev-parse]',
  // SCRUM-1540b · el enlace ticket↔rama, desde que juzga el mergeado por la punta VIVA con el mismo
  // `clasificar` de `ramas-borrables.mjs`: resuelve `origin/main` UNA vez y mide cada punta contra ese
  // sha. Su `branch -r --merged` sobre refs locales atrasadas decía «se puede borrar» de una rama viva
  // sin mergear. La punta es el sujeto, como su `[log]`. Lo retira quien retire el `[log]`.
  'scripts/verificacion-s5/enlace-ticket-rama.mjs [rev-parse]',
  // SCRUM-839d · el job que resuelve los conflictos de solo registro. Su pregunta es sobre la
  // PUNTA por definición: «¿este PR choca con `main` TAL COMO ESTÁ AHORA?». Es lo que GitHub
  // mira para marcarlo CONFLICTING, y contra la base de la rama no habría conflicto que ver.
  // Corre en su workflow en cada push a `main`, no en la tanda. Lo retira quien retire el job.
  'scripts/conflicto-de-registro.mjs [rev-parse]',
  // …y su test, que resuelve `main` y `pr` dentro de repositorios SINTÉTICOS creados en el
  // temporal —su `main` no es el de nadie—, mismo caso que la entrada `[show]` de este fichero.
  'tests/scrum839d-union-solo-en-el-registro.test.mjs [rev-parse]',
  // SCRUM-839e · mismo caso: `main`, `pr` y la rama del PR en un remoto DESNUDO creado en el
  // temporal; el `rev-parse` mide si esa rama sintética se movió. No es el `main` de nadie.
  'tests/scrum839e-solo-pr-armados.test.mjs [rev-parse]',
  // SCRUM-2039b · mismo caso que 839d/839e: resuelve `main` y `pr` en repositorios SINTÉTICOS del
  // temporal, y en los casos reales solo SHA fijos (`2a61774a6`, `acab85622`…), nunca la punta. El
  // paso del pre-push que prueba sí mira `origin/main` por defecto, y es su sujeto: «¿qué merges de
  // main trae esta rama que aún no están en ningún remoto?». Lo retira quien retire ese paso.
  'tests/scrum2039b-apendice-al-final.test.mjs [rev-parse]',
  // SCRUM-899 · la puerta de las sesiones de fondo. Su `banco()` fabrica un repositorio SINTÉTICO
  // en el temporal y hace `git show origin/main:scripts/equipo/sesion.mjs` para reproducir EXACTO
  // lo que hace el instalador real: leer la copia oficial desde la punta de `main` para comparar
  // contra el fichero instalado. Ese `origin/main` es el del repo de usar y tirar que el propio
  // test crea y borra, no el de este repositorio — mismo caso que `[show]` de este mismo fichero
  // y que `scrum839d`/`scrum839e`. Lo retira quien borre `scripts/equipo/sesion.mjs` o su banco.
  'tests/scrum899-sesion-lista-blanca.test.mjs [show]',
  // SCRUM-899 (hito 2) · mismo caso: el banco de la tanda instala las copias con `git show
  // origin/main:<fichero>` desde su repositorio SINTÉTICO del temporal. No es el `main` de nadie.
  'tests/scrum899b-arranque-de-la-tanda.test.mjs [show]',
  // SCRUM-951a · el instalador del equipo de fondo. Su pregunta es sobre la PUNTA por diseño: copia a
  // la instalación los scripts y el prompt OFICIALES, que son los de `origin/main`, y no los del árbol
  // de trabajo de quien instala (que puede estar tocado o ser una rama). Es la misma lectura que hace
  // `arranque.cmd` en cada tanda y la misma contra la que compara la puerta de `sesion.mjs`: si copiara
  // desde la base de una rama, la puerta rechazaría su propia instalación. No corre en CI; se ejecuta a
  // mano al montar un puesto. Lo retira quien retire el instalador.
  'scripts/equipo/instalar.mjs [show]',
  // SCRUM-951a · la lista de verificación de la instalación. Pregunta «¿la copia instalada es IDÉNTICA a
  // la oficial de AHORA?», que es exactamente lo que la puerta de `sesion.mjs` exige para actuar; contra
  // otra referencia contestaría a una pregunta que nadie hace. Herramienta de mano, no corre en CI.
  // Lo retira quien retire `comprobar-instalacion.mjs`.
  'scripts/equipo/comprobar-instalacion.mjs [show]',
  // SCRUM-951a · su banco: mismo caso que los de 899 — un repositorio SINTÉTICO en el temporal cuyo
  // `origin/main` no es el de nadie, para comprobar que el instalador copió exactamente de ahí.
  'tests/scrum951a-equipo-configurable.test.mjs [show]',
  // SCRUM-954 · su banco: mismo caso que los de 899 y 951a — un repositorio SINTÉTICO en el temporal
  // cuyo `origin/main` no es el de nadie. Existe para montar una instalación que la puerta de
  // `sesion.mjs` acepte (exige ser idéntica, byte a byte, a `origin/main:scripts/equipo/sesion.mjs`);
  // contra cualquier otra referencia el banco no podría ejercitar lo que la puerta comprueba, que es
  // justo lo que los casos de `estado` y `olvidar` necesitan por EFECTO.
  'tests/scrum954-vivo-no-es-listado.test.mjs [show]',
  // SCRUM-959b · su banco: mismo caso que los de 899, 951a y 954 — un repositorio SINTÉTICO en el
  // temporal cuyo `origin/main` no es el de nadie, para que la puerta de `sesion.mjs` acepte la
  // instalación del banco y se pueda medir POR EFECTO qué llamadas recibe `claude` (si con el equipo
  // vivo `lanzar orquestador` llama o no a `claude --bg`). Lo retira quien borre `sesion.mjs`.
  'tests/scrum959b-el-arranque-no-duplica-el-equipo.test.mjs [show]',
  // SCRUM-1007/1011/1026 · su banco: mismo caso que los de 899, 951a, 954 y 959b — un repositorio
  // SINTÉTICO en el temporal cuyo `origin/main` no es el de nadie, para que la puerta de
  // `sesion.mjs` acepte la instalación del banco y se pueda medir POR EFECTO `lanzar`/`relevar`/
  // `estado` (confirmarArranque, sesionesBloqueadas). Lo retira quien borre `sesion.mjs`.
  'tests/scrum1007-1011-1026-relevo-lanzar-bloqueo.test.mjs [show]',
  // SCRUM-804b · el censo de la regla 42. Su pregunta es sobre la PUNTA, igual que la de
  // `censo-reparto.mjs`: «¿qué tickets abiertos ya están DENTRO de `main`?». Lee el árbol de la
  // punta, la entrada de registro de cada ticket en ella y el histórico que la nombra. Contra la
  // base de una rama contestaría sobre un pasado que no le sirve a nadie. No corre en CI salvo a
  // través de `tests/scrum804b-…`, que lleva su motivo en la lista de abajo.
  // 🔴 NO ES NUEVO: ESTABA AHÍ Y ESTE CENSO NO LO VEÍA (SCRUM-1281, 1-oct-2026). Llama a git con
  // `git([...])` —los argumentos en UN array— y el censo leía el array entero como subcomando.
  // Las tres salieron el día que aprendió a abrirlo. Lo retira: quien retire el censo de la 42.
  'scripts/censo-regla-42.mjs [log]',
  'scripts/censo-regla-42.mjs [ls-tree]',
  'scripts/censo-regla-42.mjs [show]',
  // SCRUM-1539 · el mismo censo, desde que lee el remoto UNA vez por foto: `leerRemoto` resuelve
  // `origin/main` (`rev-parse --verify`) en el instante del `ls-remote` y todo lo demás —`ls-tree`,
  // `show`, `log`, `--is-ancestor`— se mide contra ese sha congelado. La punta es el sujeto de la
  // pregunta, como en las tres de arriba. Lo retira quien retire el censo de la 42.
  'scripts/censo-regla-42.mjs [rev-parse]',
  // …y su test, que resuelve la punta y su padre sólo para tener DOS commits donde uno no contiene
  // al otro: el caso pasa igual con cualquier punta, porque lo que mide es que el censo use el sha
  // de la foto que se le da. Lo retira quien retire el test.
  'tests/scrum1539b-una-sola-foto-del-remoto.test.mjs [rev-parse]',
];

/** Ficheros que llaman a git y nombran la referencia móvil FUERA de los argumentos. */
const INDIRECTAS_DECLARADAS = [
  // SCRUM-738 · el censo del tablero contra el árbol. Su pregunta es sobre la PUNTA de `main` —
  // «¿qué tickets tienen ya trabajo suyo AHÍ?»— así que la referencia móvil es el sujeto, no un
  // descuido: contra la base de una rama respondería sobre un pasado que a nadie le sirve. La
  // nombra al listar `refs/remotes/origin/` y al explicar el motor que consulta.
  'scripts/censo-tablero-vs-arbol.mjs',
  'scripts/censo-reparto.mjs',   // el mensaje de error del CLI de arriba
  // SCRUM-810 · el suelo de la vigilancia. Nombra `origin/main` en una constante y en la prosa,
  // pero NO compara contra su punta: compara contra la BASE DE FUSIÓN, que es lo que este mismo
  // guard defiende. Lo aprendió a golpes — su control positivo salió ROJO por comparar contra la
  // punta, porque la rama iba por detrás y «había perdido» algo que nunca tuvo.
  'scripts/_suelo-contra-main.mjs',
  // …y su guard, que la nombra en la prosa que explica POR QUÉ la base y no la punta, y en el
  // motivo literal del salto que SCRUM-456 le exige («sin origin/main en este clon»).
  'tests/scrum810-el-suelo-a-la-primera.test.mjs',
  // SCRUM-1120 · el barrido de la regla 42. Su negativo —un ticket con rama viva SIN mergear—
  // se DERIVA de la punta de `origin/main`, y esa es justo la pregunta: «¿qué hay hoy fuera?».
  // Contra la base de una rama respondería sobre un pasado que a nadie le sirve, igual que el
  // censo del tablero de arriba.
  // 🔴 Y la referencia móvil es lo que ARREGLA el defecto, no lo que lo causa: ese negativo era
  // un número escrito a mano que caducó CINCO veces en ocho días (880 → 1099 → 1107 → 1118), y
  // la última vez dejó `main` en rojo y paró los cuatro PR del repositorio a la vez.
  'tests/scrum804b-el-barrido-de-la-42.test.mjs',
  'tests/_censo-eol.mjs',        // la lista de referencias que `merge-base` prueba: es la SOLUCIÓN
  'tests/_censo-tickets.mjs',    // recibe la referencia por parámetro (`ref = 'origin/main'`)
  'tests/scrum723-guard-contra-su-base.test.mjs',  // los mensajes y los comentarios de aquí mismo
  // SCRUM-839d · construye repositorios SINTÉTICOS en el temporal con una rama `main` y una `pr`, y
  // nombra `main` al montarlos y al hablar del job. Ninguno es el `main` de este repositorio.
  'tests/scrum839d-union-solo-en-el-registro.test.mjs',
  // SCRUM-839e · lo mismo: nombra `main` al montar sus repositorios sintéticos (y el remoto desnudo
  // del banco del job) y al pasárselo al CLI dentro de ellos. Ninguno es el `main` de este repositorio.
  'tests/scrum839e-solo-pr-armados.test.mjs',
  // SCRUM-899 (hito 2) · nombra `refs/remotes/origin/main` al montar el `origin/main` de su repositorio
  // SINTÉTICO (y `origin/main:<fichero>` al instalar las copias, como hace `arranque.cmd`).
  'tests/scrum899b-arranque-de-la-tanda.test.mjs',
  // SCRUM-966 · el banco del censo de ramas. Nombra `origin/main` al montar los worktrees y las ramas
  // de su repositorio SINTÉTICO del temporal, que tiene su propio remoto desnudo: ese `origin/main` no
  // es el de este repositorio. Mismo caso que 839d, 839e y 899b. Lo retira quien borre el banco.
  'tests/scrum966-censo-ve-las-ramas.test.mjs',
  // SCRUM-951a · la lista de verificación nombra `origin/main` también FUERA de los argumentos de git: en
  // los detalles que imprime («idéntica a origin/main:…») y en la prosa de su cabecera. Su llamada
  // directa está declarada arriba, con su motivo.
  'scripts/equipo/comprobar-instalacion.mjs',
  // SCRUM-775 · el guard del suelo decorativo. NO llama a git contra la referencia móvil: la
  // NOMBRA en la prosa que explica por qué NO la usa, y dentro del fragmento congelado del caso
  // roto —donde `ref = 'origin/main'` es el valor por defecto que tenía el original—.
  //
  // Y el camino hasta aquí lo puso ESTE censo: la primera versión sí leía
  // `git cat-file -p origin/main:…` para traerse el fichero de antes del arreglo, y lo tumbó como
  // llamada DIRECTA. Tenía razón por partida doble: el día que este ticket entre en `main` el caso
  // roto deja de estar ahí y el control se apagaría solo. El caso se congeló en un literal.
  'tests/scrum775-suelo-que-no-dispara.test.mjs',
  // SCRUM-753 · el censo de ALCANZABILIDAD. Aquí la referencia móvil no es un descuido: es el
  // sujeto de la pregunta —«¿está esto DENTRO de la punta de `main`?»— y contra la base de una
  // rama contestaría sobre un pasado que no le sirve a nadie. Lo que sí hace, y es lo que este
  // guard quiere ver, es RESOLVERLA UNA VEZ (`rev-parse`) y medir contra el sha congelado: el
  // nombre aparece como valor por defecto del parámetro `ref` y en la prosa que explica por qué
  // se congela, nunca como argumento de una comparación.
  // ⚠️ El CLI (`scripts/censo-alcanzabilidad.mjs`) NO entra: se le declaró de más al primer
  // intento y este guard lo rechazó. No nombra la referencia por su cuenta — la recibe ya
  // resuelta en la instantánea—, y una lista que declara de más deja de describir el árbol.
  'scripts/_censo-alcanzabilidad.mjs',
  'tests/_fixture-alcanzabilidad.mjs',             // el `origin/main` del repo SINTÉTICO, que no es el de nadie
  'tests/scrum753-censo-de-alcanzabilidad.test.mjs',
  'tests/scrum716c-la-memoria-del-vigia.test.mjs',  // los mensajes que explican la regla R10
  // SCRUM-637 · el generador del borrado de ramas ya mergeadas. Nombra `origin/main` en
  // `git branch -r --merged origin/main` —un subcomando que no está en `LECTORES`, así que llega
  // aquí y no a la lista de arriba— y en la prosa que explica por qué cruza DOS fuentes.
  // Su pregunta es «¿esta rama ya está DENTRO de la punta de main?»: la referencia móvil es el
  // sujeto, igual que en SCRUM-753. Contra la base de una rama respondería que ninguna está
  // mergeada, que es la respuesta inútil. EN SECO por defecto y fuera de CI.
  // Lo retira: quien borre `scripts/verificacion-s5/`.
  'scripts/verificacion-s5/ramas-borrables.mjs',
  // SCRUM-1540b · el enlace ticket↔rama nombra `origin/main` al resolverla UNA vez para juzgar cada
  // punta viva («¿esta rama está DENTRO de la punta de main?»), como `ramas-borrables.mjs`, cuyo
  // `clasificar` usa. La referencia móvil es el sujeto. Herramienta de mano, fuera de CI.
  // Lo retira: quien borre `scripts/verificacion-s5/`.
  'scripts/verificacion-s5/enlace-ticket-rama.mjs',
  // SCRUM-804 · el guard de la dimensión «rama viva». Nombra `main` en la PROSA que explica la
  // regla —«¿el trabajo de este ticket está dentro de `main`?»— y en la clase `'en-main'` que
  // devuelve el clasificador de SCRUM-387. NO compara contra la referencia móvil: su árbitro le
  // pregunta a `git merge-base --is-ancestor` contra `censo.inst.sha`, el sha que la instantánea
  // de SCRUM-753 CONGELA. Es el mismo motivo por el que están arriba `scrum753` y `scrum775`.
  // Lo retira: quien borre la dimensión de rama viva del censo del tablero.
  'tests/scrum804-la-rama-viva.test.mjs',
  // SCRUM-804f · el guard de «una rama `scrum-<n>` sin slug es de su ticket». Nombra `main` en la
  // PROSA del defecto (el check obligatorio de `main` cerrado por `scrum-904`) y quita el prefijo
  // `origin/` a los NOMBRES que lista `for-each-ref`. NO compara contra la referencia móvil: su
  // control positivo sólo lee NOMBRES de rama para comprobar que el cambio de regla no mueve de
  // número a ninguna que lleve slug; ningún sha ni alcanzabilidad. Lo retira: quien retire ese
  // control positivo o vuelva a exigir guion en `numeroDeRama`.
  'tests/scrum804f-la-rama-sin-slug.test.mjs',
  // SCRUM-804h · el guard de «una fase con corte (`scrum-915e1-…`) es de su ticket». Entra por el
  // MISMO motivo y con la misma forma que `scrum804f`, que es su hermano: nombra `main` en la
  // PROSA del defecto (el check obligatorio de `main` cerrado, esta vez por `scrum-915e1-…`, con
  // seis PR esperando) y quita el prefijo `origin/` a los NOMBRES que lista `for-each-ref`.
  // **NO compara contra la referencia móvil**: su control positivo lee sólo NOMBRES de rama —para
  // comprobar que el ensanche no re-atribuye a ninguna que YA tuviera ticket— y ni un sha ni una
  // alcanzabilidad. Lo retira: quien retire ese control positivo o vuelva a leer la fase como un
  // solo carácter en `numeroDeRama`.
  'tests/scrum804h-la-fase-con-corte.test.mjs',
  // SCRUM-833 · el guard de los tres instrumentos de SCRUM-637. Entra aquí por el MISMO motivo y
  // con la misma forma que su hermano de arriba: al anclarlo a `git log --merges` nombra `main`
  // en la prosa que explica por qué esa población es permanente, y en el mensaje del suelo del
  // clon superficial. **NO compara contra la referencia móvil**: le pasa a `git` el `inst.sha` que
  // la instantánea de SCRUM-753 CONGELA, nunca `origin/main`. Si comparase contra la punta, el
  // histórico saldría truncado justo por los merges recientes y su suelo pasaría sobre el vacío.
  // Lo retira: quien devuelva ese guard a una población de ramas vivas — que es el defecto que
  // SCRUM-833 vino a quitar, así que no debería pasar.
  'tests/scrum637-la-rama-que-nadie-mira.test.mjs',
  // SCRUM-637 · la pregunta CONTRARIA a la de arriba: qué ramas NO están dentro de main, con su
  // edad. Nombra `origin/main` en la prosa y como valor por defecto de `instantanea({ ref })`.
  //
  // 🔴 Y AQUÍ LA REFERENCIA MÓVIL ES EL SUJETO, no un descuido: «¿qué trabajo hay esperando fuera
  // de la punta de main?» sólo se puede contestar contra la punta de main. Anclarlo a la base de
  // esta rama respondería que TODAS las ramas están fuera —incluidas las que se mergearon ayer—,
  // que es la respuesta inútil de SCRUM-753 con el signo cambiado.
  //
  // Lo que sí hace, y por eso no reintroduce el defecto que este guard vigila: **congela el sha**
  // en `instantanea()` y mide todo contra ESE objeto, imprimiéndolo en la primera línea de su
  // salida. La referencia se resuelve una vez; a partir de ahí la pregunta ya no es móvil.
  // Sólo lee: no borra, no empuja, y está fuera de CI.
  // Lo retira: quien borre `scripts/verificacion-s5/`.
  'scripts/verificacion-s5/ramas-sin-mergear.mjs',
  // SCRUM-996 · `norma.mjs`, que imprime las normas por SECCIONES en vez del fichero entero. Nombra
  // `origin/main` como valor por defecto de `--origen` y en la línea donde declara de dónde leyó.
  // Aquí la referencia móvil es el SUJETO, no un descuido: la pregunta es «¿qué dicen las normas
  // AHORA?», y el checkout compartido de la máquina puede ir miles de commits por detrás (medido
  // el 21-sep-2026: 4.740), así que contra el árbol de trabajo serviría normas fósiles.
  // **NO compara ni emite veredicto sobre ninguna rama**: solo lee un fichero con
  // `git show <ref>:<ruta>` y imprime el origen y el sha256 en su primera línea. No corre en CI.
  // Lo retira: quien retire `norma.mjs`, o el día que las sesiones lean las normas de otro modo.
  'scripts/equipo/norma.mjs',
  // SCRUM-829b · el banco de la ref RANCIA. Nombra `refs/remotes/origin/main` en el control de la
  // poda —«podar no es vaciar: `main` tiene que seguir ahí»—, y ese `main` es el del CLON que el
  // test fabrica en un directorio temporal, no el de este repositorio: el mismo motivo por el que
  // está arriba `_fixture-alcanzabilidad.mjs`. No compara nada contra la punta de nadie.
  // Lo retira: quien quite ese control del test, o el test entero.
  'tests/scrum829b-la-ref-rancia-se-poda.test.mjs',
  // SCRUM-649 · el guard del ancla, y sus controles. Aquí `origin/main` no es un objetivo de
  // comparación: es **parte del texto que se valida**. El ancla del máster se escribe literalmente
  // «**Medido contra:** `origin/main` = `<sha40>` · <instante>», así que la cadena aparece dentro
  // de `RE_ANCLA` y en la prosa que explica el formato. Lo que el guard compara es el SHA YA
  // ESCRITO en cada entrada contra `git cat-file --batch-check`: un objeto fijo de 40 caracteres,
  // el opuesto exacto de una referencia móvil.
  //
  // Los dos entraron en esta lista el 16-sep-2026 y no por escribir nada nuevo: `scrum267` llevaba
  // años nombrando `origin/main` en su regex, pero NO llamaba a git, y este censo —con razón— sólo
  // mira los ficheros que lo llaman. SCRUM-649 le añadió la sonda de existencia, el fichero pasó a
  // llamar a git, y sus literales de siempre se hicieron visibles de golpe. El censo no falló:
  // acertó el día que tuvo materia que mirar.
  // Lo retira: quien quite la comprobación de existencia de SCRUM-649, o el día que el formato del
  // ancla deje de nombrar `origin/main`.
  'tests/scrum267-ancla-de-medicion.test.mjs',
  'tests/scrum649-el-ancla-que-no-apunta.test.mjs',
  // SCRUM-899 · nombra `origin/main` en la prosa (nombre del test «sin config.json, o sin
  // origin/main») y en la descripción de una mutación que cae sobre una variable local llamada
  // `main` (`Buffer.from(main.stdoutBuffer)`, el proceso hijo del propio script) — ninguna de las
  // dos es una comparación contra la punta de este repositorio. Lo retira quien borre esos textos.
  'tests/scrum899-sesion-lista-blanca.test.mjs',
  // SCRUM-973 · mismo caso que 839d, 839e, 899b y 966: un repositorio SINTÉTICO en el temporal con
  // su PROPIO `refs/remotes/origin/main`, avanzado a mano con `update-ref` para reproducir «el
  // último commit es el merge de main». Nombra `origin/main` en el mensaje de merge fabricado
  // (`EL_MERGE`, una cadena que imita el título por defecto de un merge de verdad) y al montar y
  // leer ese remoto sintético — ninguno de los dos es el `origin/main` de este repositorio.
  // Lo retira quien borre el banco.
  'tests/scrum973-titulo-del-pr.test.mjs',
  // SCRUM-1152 · el generador del ancla de SCRUM-267. Su llamada a git (`rev-parse origin/main`)
  // no es una comparación —solo resuelve el sha de la punta, no censa nada contra ella— y por
  // eso no entra en HALLAZGOS_DECLARADOS. Lo que SÍ nombra `origin/main` fuera de los argumentos
  // de git es el TEXTO que imprime: la línea `**Medido contra:** \`origin/main\` = ...` es el
  // formato del ancla en sí (mismo caso que scrum267/scrum649 de arriba), no un descuido.
  // Lo retira quien borre la plantilla del ancla.
  'scripts/equipo/ancla.mjs',
  // SCRUM-1298 · `prepararMesa` SÍ pregunta por la punta de verdad (`rev-parse origin/main`, en los
  // argumentos de git), y es lo que tiene que preguntar: la mesa de un puesto arranca en la oficial
  // de AHORA, no en una base fijada. Fuera de los argumentos la nombra en los MOTIVOS que devuelve
  // («la mesa quedó en X y origin/main es Y», «no se pudo leer origin/main») y en su cabecera.
  // Lo retira quien retire las mesas.
  'scripts/equipo/sesion.mjs',
  // SCRUM-1298 · su banco: mismo caso que 899b, 951a y 973 — un repositorio SINTÉTICO en el temporal
  // cuyo `origin/main` no es el de nadie, para comprobar que la mesa nace y se pone al día ahí.
  // Lo retira quien borre el banco.
  'tests/scrum1298-mesa-por-puesto.test.mjs',
  // SCRUM-1350 · el latido pregunta «¿cómo está la punta AHORA?», que es la única pregunta que tiene:
  // el último commit de `main` con el obligatorio en verde, las reglas vivas de la rama y si lo
  // empujado es lo que hay en local. No censa nada contra una base, y fijarle una lo dejaría
  // contando el estado de ayer. Herramienta de mano del orquestador; no corre en CI.
  // Lo retira quien retire el latido.
  'scripts/equipo/latido.mjs',
  // SCRUM-1372 · la criba de cierres. Aquí la punta es el SUJETO, igual que en SCRUM-753 y SCRUM-637:
  // «¿el trabajo de este cierre está DENTRO de `main` hoy?» no se puede contestar contra la base de una
  // rama. NO le pasa la referencia móvil a git: usa `instantanea()` de SCRUM-753, que la resuelve UNA
  // vez, y todo (árbol, historial, `merge-tree`) va contra ese sha congelado, que imprime en su segunda
  // línea. Fuera de los argumentos nombra `main` en los textos del informe («commit en main que lo
  // nombre», «no existe en main»). Herramienta de mano de la S0; no corre en CI.
  // Lo retira quien retire la criba.
  'scripts/auditoria-cierres.mjs',
  // SCRUM-2022 · ¿trae este cambio una dependencia vulnerable que `main` no tiene? En CI corre sobre el
  // commit de FUSIÓN de un `pull_request` (el PR ya montado sobre la punta de `main`), así que la punta
  // es la comparación correcta: contra la base de la rama, un aviso que `main` metió DESPUÉS de bifurcar
  // saldría como «nuevo» y culparía al PR de algo que no hizo. NO le pasa la referencia móvil a git dos
  // veces: la resuelve UNA vez con `rev-parse` a un sha congelado, audita ese sha y lo imprime en la
  // cabecera del informe («origin/main = <sha>»). Informativo, fuera del ruleset.
  // Lo retira quien retire `.github/workflows/auditoria-dependencias.yml`.
  'scripts/auditoria-dependencias.mjs',
  // SCRUM-1418 · qué trabajo hay comiteado solo en local. Mismo caso que la criba de arriba y que
  // SCRUM-637: la punta es el SUJETO —«¿esta rama local aporta algo que `main` no tiene hoy?» no se
  // puede contestar contra la base de una rama—. NO le pasa la referencia móvil a git: recibe la
  // `instantanea()` de SCRUM-753, que la resuelve UNA vez, y `merge-tree`, `rev-list` y `diff` van
  // contra ese sha congelado, que imprime («medido contra la punta congelada = …»). Fuera de los
  // argumentos nombra `main` y `origin` en los textos del informe («cuyo contenido cambiaría main»,
  // «no está en origin»). Solo lee: no borra, no empuja, no rescata. Herramienta de mano de la S0; no
  // corre en CI.
  // Lo retira quien retire `scripts/sesiones-que-no-volvieron.mjs`.
  'scripts/sesiones-que-no-volvieron.mjs',
  // SCRUM-1424 · `ya-esta`, que se corre ANTES de repartir un ticket. Aquí la punta es el SUJETO, igual
  // que en SCRUM-637 y SCRUM-1372: «¿qué hay YA en `main` de este ticket?» sólo se contesta contra la
  // punta de `main`; contra la base de una rama diría que no está lo que entró ayer. La resuelve UNA
  // vez (`rev-parse`) y todo lo demás —el árbol de `docs/master`, el historial, la alcanzabilidad de
  // las ramas del ticket— va contra ESE sha, que imprime en su segunda línea. Fuera de los argumentos
  // la nombra como valor por defecto de `--ref` y en los textos del informe («YA ESTÁ en origin/main»).
  // Sólo lee; herramienta de mano del orquestador, no corre en CI.
  // Lo retira quien retire el comando.
  'scripts/equipo/ya-esta.mjs',
  // SCRUM-1424 · su test: mismo caso que 1298, 899b y 973 — el comando se lanza contra un repositorio
  // SINTÉTICO en el temporal cuyo `origin/main` no es el de nadie. Fuera de los argumentos de git la
  // nombra en las aserciones sobre el texto del informe y en el ancla fabricada de un registro.
  // Lo retira quien borre el test.
  'tests/scrum1424-ya-esta.test.mjs',
  // SCRUM-1458 · la pasada del vigía de atascados, que desde este ticket lee la fecha de la punta
  // (su entrada de arriba, en los hallazgos, dice por qué). Fuera de los argumentos de git nombra
  // `main` en lo que escribe en el issue y en su traza: «`main` está PARADO», «no se pudo leer la
  // edad de `main`».
  // Lo retira quien retire el aviso de `main` parado.
  'scripts/vigia-pasada.mjs',
  // SCRUM-1458 · su test: mismo caso que 1298, 899b y 1424 — la pasada se lanza contra un repositorio
  // SINTÉTICO en el temporal cuyo `origin/main` no es el de nadie (un commit fechado a propósito).
  // Fuera de los argumentos de git nombra `main` en los nombres de sus tests y en sus aserciones.
  // Lo retira quien borre el test.
  'tests/scrum1458-vigia-main-parado.test.mjs',
  // SCRUM-1298b · la sección ARRANQUE del latido. Aquí la punta es el SUJETO, igual que en el latido
  // (SCRUM-1350) y en `ya-esta` (SCRUM-1424): la pregunta es «¿el árbol donde arrancan las sesiones trae
  // lo que `main` trae AHORA?», y contra la base de una rama no se puede contestar. Lo que hace para no
  // reintroducir el defecto que este guard vigila: pregunta la punta AL REMOTO con `ls-remote`, la congela
  // en un sha y mide todo contra ESE objeto — ninguna de sus llamadas lectoras lleva la referencia móvil.
  // Fuera de los argumentos la nombra en el valor por defecto `rama = 'main'`, en la orden que le da a
  // quien lee y en su prosa. Herramienta de mano del orquestador; no corre en CI.
  // Lo retira quien retire la sección.
  'scripts/equipo/arranque.mjs',
  // SCRUM-1298b · su test: mismo caso que 1298, 899b, 1424 y 1458 — la medición se lanza contra un
  // repositorio SINTÉTICO en el temporal con su propio remoto desnudo, cuyo `main` no es el de nadie.
  // Lo retira quien borre el test.
  'tests/scrum1298b-latido-arbol-de-arranque.test.mjs',
  // SCRUM-1549f · la sección PUERTA del latido. Su sujeto es la referencia móvil POR DISEÑO: dice si la puerta de
  // `sesion.mjs` deja lanzar, y la puerta compara contra `origin/main` del `config.repo` (ver la entrada de
  // `sesion.mjs`); contra la base de una rama contestaría otra pregunta. Lo que hace para no reintroducir el defecto
  // que este guard vigila: lee la referencia UNA vez (`rev-parse --verify`), la congela en un sha y hace el `show` y
  // el `log` contra ESE objeto. Fuera de los argumentos la nombra en la orden de refresco que da y en su prosa.
  // Herramienta de mano del orquestador; no corre en CI. Lo retira quien retire la sección.
  'scripts/equipo/puerta.mjs',
  // SCRUM-1549f · su test: mismo caso que 1298b — un repositorio SINTÉTICO en el temporal con su propio
  // `refs/remotes/origin/main`, que no es el de nadie; el resto son los nombres de sus tests y sus aserciones.
  // Lo retira quien borre el test.
  'tests/scrum1549f-latido-puerta.test.mjs',
  // SCRUM-1542 · el simulacro del aviso del vigía del despliegue. Su ÚNICA lectura de la punta es el
  // `[log]` declarado arriba; lo que sale aquí es la prosa de sus mensajes, que nombra `main` para
  // decir qué ha fabricado y sobre qué («entró en `main` hace N h», «entradas de `main` miradas»).
  // No hay ninguna referencia que viaje por una variable hasta un git. Lo retira quien retire el
  // simulacro.
  'scripts/equipo/simulacro-del-vigia.mjs',
  // SCRUM-1300c · la memoria contra el árbol: fuera de los argumentos nombra `origin/main` al montar
  // `origin/main:<ruta>` para `cat-file` y en la prosa de sus veredictos. Su sujeto es la punta (ver la
  // entrada de arriba). Lo retira quien le pase la punta ya leída.
  'scripts/equipo/memoria-contra-el-arbol.mjs',
  // …y su test: monta repositorios SINTÉTICOS en el temporal (uno con un merge, otro lineal) y les
  // pone su propio `refs/remotes/origin/main`, que no es el de nadie; el resto son los mensajes de
  // sus aserciones, que hablan de cuándo ENTRÓ algo en `main`. Mismo caso que 839d, 899b y 966.
  'tests/scrum1542c-el-hueco-se-fecha-por-entrada.test.mjs',
  // SCRUM-1540 · monta un remoto de juguete en el temporal (veinte ramas mergeadas y una que recibe
  // un commit después) y empuja a SU `main`, que no es el de nadie. Mismo caso que 1542c. Lo retira
  // quien borre el test.
  'tests/scrum1540-borrables-por-la-punta-viva.test.mjs',
  // SCRUM-2039b · `registrosTraidosDeMain()` lleva `main = 'origin/main'` por defecto. NO mide contra la
  // punta: contra la punta solo pregunta «¿este segundo padre es de main?» (`--is-ancestor`), y el
  // registro lo compara con `merge-base cabeza origin/main`, que es el último main que la rama TRAE —
  // su punto de partida, lo que este guard pide—. Lo usa el paso 3 de `npm run pre-push`, herramienta de
  // mano; no corre en CI. Lo retira quien retire ese paso.
  'scripts/conflicto-de-registro.mjs',
  // …y el pre-push que la llama con ese defecto. Mismo motivo; lo retira quien retire el paso 3.
  'scripts/pre-push.mjs',
  // …y su test: repos SINTÉTICOS del temporal y SHA fijos de la casa; su `main` no es el de nadie.
  'tests/scrum2039b-apendice-al-final.test.mjs',
  // SCRUM-2073b · el robot de publicar juntas, en ensayo. Aquí la punta es el SUJETO: «¿qué tiene
  // `main` AHORA que no esté publicado?». La pregunta al remoto con `ls-remote` UNA vez, la congela en
  // un sha y mide todo contra él. Corre en su workflow, no en la tanda. Lo retira quien retire el robot.
  'scripts/publicar-juntas.mjs',
  // …y el vigía del despliegue, que ya está arriba por su `[rev-parse]`: ahora además nombra la rama con la
  // que compara producción (`main`, o `publicado` el día que exista). Mismo motivo; lo retira quien retire aquél.
  'scripts/vigilante-de-despliegue.mjs',
  // …y su test: repos SINTÉTICOS del temporal con su propio remoto; su `main` no es el de nadie.
  'tests/scrum2073b-publicar-juntas.test.mjs',
];

// SCRUM-2088 · El censo del árbol se hace UNA vez y lo leen los dos casos: nada lo cambia entre medias.
let censoDelArbol = null;
const censoDeHoy = () => { censoDelArbol ??= censarReferenciaMovil(RAIZ); return censoDelArbol; };

test('SCRUM-723 · SUELO del censo: lee, ve los git de verdad y sabe absolver a `merge-base`', () => {
  const c = censoDeHoy();
  // 🔴 SIN ESTO, «0 hallazgos» y «no supe mirar» son el mismo verde.
  assert.ok(c.escaneados > 400,
    '🔴 CIEGO: el censo sólo ha leído ' + c.escaneados + ' ficheros de `tests/` y `scripts/`');
  assert.ok(c.conGit >= 10,
    '🔴 CIEGO: sólo ' + c.conGit + ' ficheros parecen llamar a git. El detector no está viendo '
    + 'las llamadas, y entonces su lista de hallazgos no significa nada.');
  assert.ok(c.anclados >= 1,
    '🔴 CIEGO: el censo no ve ni un `merge-base` en el árbol. O no sabe mirar, o nadie está '
    + 'anclando a su base — y las dos cosas hay que saberlas.');
  // 🔴 EL SUELO QUE CAZÓ AL CENSO. La primera versión sólo veía `execFileSync('git', …)` a pelo y
  // contaba 38 llamadas en todo el árbol; con los ENVOLTORIOS son 133. Casi todo el git de esta
  // casa se escribe a través de un `const g = (...a) => execFileSync('git', a)`, así que aquel
  // censo era ciego al idioma más común — y devolvía un árbol limpio que no existía. Si este
  // número se desploma, es que el censo ha vuelto a quedarse mirando sólo las llamadas directas.
  assert.ok(c.llamadas >= 100,
    '🔴 CIEGO: sólo ' + c.llamadas + ' llamadas a git en todo `tests/` y `scripts/`. El censo ha '
    + 'dejado de ver las que van por un envoltorio, que son la mayoría.');

  // CONTROL POSITIVO Y NEGATIVO del clasificador, con fuentes en la mano: acusa lo que hay que
  // acusar y absuelve lo que hay que absolver. Con sólo una de las dos mitades, un clasificador
  // que dijera siempre lo mismo pasaría.
  const acusable = 'execFileSync("git", ["show", "origin/main:" + r]);';
  assert.equal(analizarFuente(acusable).filter((l) => l.esHallazgo).length, 1,
    '🔴 el censo NO ve un `git show origin/main:` que le doy en la mano: no vería el de nadie');
  const ancla = 'execFileSync("git", ["merge-base", "HEAD", "origin/main"]);';
  assert.equal(analizarFuente(ancla).filter((l) => l.esHallazgo).length, 0,
    '🔴 el censo acusa a un `merge-base`, que es precisamente lo que convierte una referencia '
    + 'móvil en un commit fijo. Acusaría a la solución y acabaría desactivado.');
  const propio = 'execFileSync("git", ["show", "HEAD:x.ts"]);';
  assert.equal(analizarFuente(propio).filter((l) => l.esHallazgo).length, 0,
    '🔴 el censo acusa a `HEAD`, que es el árbol bajo prueba y no se mueve bajo los pies de nadie');

  // 🔴 EL ENVOLTORIO, que es lo que se le escapaba. Este idioma —declarar `g` y llamar `g(...)`—
  // es el que usa medio árbol, y este mismo fichero. El censo lo absolvía a él y a todos.
  const envuelto = 'const g = (...a) => execFileSync("git", a, { cwd: r });\n'
    + 'const x = g("show", "origin/main:" + rel);';
  assert.equal(analizarFuente(envuelto).filter((l) => l.esHallazgo).length, 1,
    '🔴 el censo NO ve un git que va por un envoltorio. Así es como está escrito casi todo el git '
    + 'de esta casa: un censo ciego a eso devuelve un árbol limpio que no existe.');
  // Y no llama envoltorio a cualquier función: una que no arranque git no puede colar sus
  // argumentos como si fueran de git.
  const noEsGit = 'const f = (...a) => console.log(a);\nf("show", "origin/main:x");';
  assert.equal(analizarFuente(noEsGit).length, 0,
    '🔴 el censo trata como git a una función que no lo es: contaría hallazgos inventados');
  // 🔴 SCRUM-1281 · LOS PASAMANOS. Formas que el censo absolvía, y la última cruza de fichero.
  // ① los argumentos en UN array: se leía el array entero como si fuera el subcomando.
  const enArray = 'const git = (args) => execFileSync("git", args);\n'
    + 'const x = git(["show", "origin/main:" + rel]);';
  assert.equal(analizarFuente(enArray).filter((l) => l.esHallazgo).length, 1,
    '🔴 el censo NO ve un git cuyos argumentos van en un array (`git([...])`). Así llama '
    + '`scripts/censo-regla-42.mjs`, y sus tres lecturas de la punta no salían.');
  // ② los argumentos DETRÁS de otro parámetro: se leía el directorio como subcomando.
  const trasElCwd = 'const git = (raiz, ...args) => execFileSync("git", args, { cwd: raiz });\n'
    + 'const x = git(dir, "show", "origin/main:" + rel);';
  assert.equal(analizarFuente(trasElCwd).filter((l) => l.esHallazgo).length, 1,
    '🔴 el censo NO ve un git cuyos argumentos van detrás del directorio (`git(raiz, …)`).');
  // ③ dos pisos: un pasamanos que se apoya en otro.
  const dosPisos = 'function gitDe(args, o = {}) { return execFileSync("git", args, o); }\n'
    + 'const g = (...args) => gitDe(args, { cwd: r });\n'
    + 'const x = g("show", "origin/main:" + rel);';
  assert.equal(analizarFuente(dosPisos).filter((l) => l.esHallazgo).length, 1,
    '🔴 el censo NO ve un git que pasa por DOS envoltorios. Es como escribe git la familia de '
    + 'fixtures desde SCRUM-1281: sus ficheros dejaban de contar como «llaman a git».');
  // ④ y el que viene IMPORTADO, que es por donde `_fixture-alcanzabilidad.mjs` se cayó de la lista.
  const importado = 'import { gitDe } from "./otro.mjs";\nconst x = gitDe(["show", "origin/main:" + rel]);';
  assert.equal(analizarFuente(importado).length, 0,
    '🔴 sin saber qué es `gitDe` en su origen, el censo no puede darlo por git: se inventaría llamadas');
  assert.equal(analizarFuente(importado, 'x.mjs', new Map([['gitDe', { indice: 0, resto: false }]]))
    .filter((l) => l.esHallazgo).length, 1,
    '🔴 el censo NO ve un git que llega por un pasamanos IMPORTADO, ni diciéndole que lo es');
  // 🔴 LA MITAD QUE ABSUELVE. Pasarle un parámetro propio a un pasamanos en el sitio del DIRECTORIO
  // no convierte en pasamanos a quien lo hace: si lo hiciera, `numero("main")` contaría como
  // argumento de git y esa cadena saldría de la lista de indirectas — el censo se taparía los ojos
  // con su propio arreglo. (Pasó al escribirlo: `tests/scrum854-…` entró en la lista por esto.)
  const noPasa = 'const git = (raiz, ...args) => execFileSync("git", args, { cwd: raiz });\n'
    + 'function numero(raiz) { return git(raiz, "rev-parse", "HEAD"); }\n'
    + 'const n = numero("main");';
  // Dos: el `execFileSync` de dentro del pasamanos y el `git(raiz, …)` de `numero`. Una tercera
  // sería `numero("main")` leído como git.
  assert.equal(analizarFuente(noPasa).length, 2,
    '🔴 el censo trata como git a `numero(…)`, que sólo le pasa el DIRECTORIO a un pasamanos. '
    + 'Leería sus argumentos como si fueran de git y taparía las cadenas que lleva dentro.');
  assert.ok(c.porImportado >= 1,
    '🔴 CIEGO: ningún fichero del árbol llama a git por un pasamanos importado. La familia de '
    + 'fixtures lo hace (`gitDeFixture`): si sale 0, el censo ha dejado de seguir los imports.');
  // Y no cuenta lo que sólo se NOMBRA: si contara el texto, se cazaría en este comentario que
  // dice `git show origin/main:` tres veces, que es la trampa de SCRUM-203.
  const soloTexto = '// git show origin/main:x\nconst s = "origin/main";';
  assert.equal(analizarFuente(soloTexto).filter((l) => l.esHallazgo).length, 0,
    '🔴 el censo cuenta menciones en texto: se cazaría a sí mismo y habría que apagarlo');
});

test('SCRUM-723 · 🔴 quién compara contra una referencia MÓVIL, y cada uno con su motivo', () => {
  const c = censoDeHoy();
  const vistos = [...new Set(c.hallazgos.map((h) => h.ruta + ' [' + h.cmd + ']'))].sort();
  assert.deepEqual(vistos, [...HALLAZGOS_DECLARADOS].sort(),
    '🔴 HA CAMBIADO QUIÉN COMPARA CONTRA UN OBJETIVO MÓVIL.\n'
    + '     ahora:     ' + vistos.join('\n                ') + '\n'
    + '     declarado: ' + HALLAZGOS_DECLARADOS.join('\n                ') + '\n'
    + '  Uno nuevo no es necesariamente un fallo, pero SÍ es una decisión: o compara contra su '
    + 'punto de partida (`merge-base`, como `tests/_base-de-la-rama.mjs`), o se declara aquí con '
    + 'el motivo y quién lo retira. Lo que no puede es entrar en silencio: acusará a una rama '
    + 'limpia el día que otro PR toque su fichero, y ésa es la avería de SCRUM-723.');

  const indirectas = [...new Set(c.indirectas.map((i) => i.ruta))].sort();
  assert.deepEqual(indirectas, [...INDIRECTAS_DECLARADAS].sort(),
    '🔴 HA CAMBIADO QUIÉN NOMBRA UNA REFERENCIA MÓVIL FUERA DE LOS ARGUMENTOS DE GIT.\n'
    + '     ahora:     ' + indirectas.join(', ') + '\n'
    + '     declarado: ' + INDIRECTAS_DECLARADAS.join(', ') + '\n'
    + '  Esta lista existe porque el censo se quedó corto al primer intento: `_censo-tickets.mjs` '
    + 'recibe la referencia en un parámetro por defecto y no se veía. Declararla la deja a la '
    + 'vista en vez de dejarla fuera.');
});
