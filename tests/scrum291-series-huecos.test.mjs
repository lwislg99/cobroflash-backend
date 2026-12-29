// tests/scrum291-series-huecos.test.mjs — SCRUM-291 (A4) · ④ la serie es inmutable · ① los huecos.
//
// ─────────────────────────────────────────────────────────────────────────────────────────
// ④ EL DEFECTO VIVO
//
// El prefijo de serie es editable desde Configuración (`settingsView.js:490` → `PUT
// /admin/merchant`) y **nada comprobaba si ya había facturas emitidas**: `invalidPrefijoSerie`
// solo mira el charset que admite la AEAT (SCRUM-217) y `merchantAdmin.ts` no consultaba
// `Invoice` ni una vez. Un merchant con 40 facturas `2026-CF-001…040` cambiaba el prefijo a
// `FAC` y la siguiente salía `2026-FAC-041`: mismo año, misma serie, dos prefijos, y la
// correlatividad rota sin vuelta atrás (una factura emitida no se edita, regla 29).
//
// ① Y el detector de huecos dice QUÉ NÚMEROS FALTAN. El competidor pone dos avisos en gris; un
// aviso que no comprueba nada solo reparte la culpa.
//
// ⚠️ REGLA 38: nada de esto toca el camino de emisión. Un guard de abajo lo comprueba —
// `invoiceNumber.service.ts` tiene que seguir byte-idéntico a `main`.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';

const RAIZ = path.resolve(fileURLToPath(new URL('..', import.meta.url)));

const { numerosDeLaSerie, bloqueoCambioDeSerie } = await import('../dist/core/validation/fiscalInput.js');
const { huecosDeLaSerie, MAX_SEQ_BARRIDO } = await import('../dist/modules/invoicing/domain/huecosSerie.js');
const { formatInvoiceNumber } = await import('../dist/modules/invoicing/domain/invoiceNumber.service.js');

const AÑO = 2026;
/** Números REALES, compuestos con la misma función que los compondría el emisor. */
const num = (seq, rect = false) => formatInvoiceNumber('CF', AÑO, seq, rect);

// ═════════════════════════════════════════════════════════════════════════════════════════
// ④ · LA SERIE NO SE TOCA UNA VEZ EMPEZADA
// ═════════════════════════════════════════════════════════════════════════════════════════

test('SCRUM-291 ④ · con facturas emitidas, cambiar el prefijo se BLOQUEA', () => {
  const emitidas = [num(1), num(2), num(3)];
  const r = bloqueoCambioDeSerie({
    prefijoActual: 'CF', prefijoNuevo: 'FAC', numerosDeLaSerie: emitidas,
  });

  assert.equal(r.bloqueado, true,
    '🔴 se deja cambiar el prefijo con facturas ya emitidas. La siguiente saldría con OTRO\n' +
    '  prefijo en el mismo año y la misma serie: la correlatividad que exige la AEAT se rompe,\n' +
    '  y no hay vuelta atrás porque una factura emitida no se edita (regla 29).');
  assert.equal(r.emitidas, 3, 'y se dice CUÁNTAS hay, no solo que las hay');
  assert.equal(r.ejemplo, num(3),
    '🔴 no se devuelve el último número emitido. Sin él, el profesional no puede ver el salto ' +
    'que se le está evitando.');
});

test('SCRUM-291 ④ · sin facturas emitidas, el cambio SÍ se permite', () => {
  // La otra cara. Sin esto, el arreglo puede haber bloqueado a todo el mundo —incluido quien
  // acaba de darse de alta y todavía no ha facturado— y nadie se entera hasta que lo intente.
  const r = bloqueoCambioDeSerie({ prefijoActual: 'CF', prefijoNuevo: 'FAC', numerosDeLaSerie: [] });
  assert.equal(r.bloqueado, false,
    '🔴 se bloquea el cambio a alguien que NO ha emitido nada. La serie no ha empezado: cambiarla ' +
    'no rompe ninguna correlatividad, y negárselo es impedirle configurar su propio negocio.');
});

test('SCRUM-291 ④ · reenviar el MISMO prefijo no es tocar la serie', () => {
  // El formulario de Configuración manda el prefijo en CADA guardado. Si el guard mirase solo
  // «hay facturas», un merchant con facturas no podría volver a guardar su dirección nunca más.
  const emitidas = [num(1), num(2)];
  assert.equal(
    bloqueoCambioDeSerie({ prefijoActual: 'CF', prefijoNuevo: 'CF', numerosDeLaSerie: emitidas }).bloqueado,
    false,
    '🔴 se bloquea un guardado que NO cambia el prefijo. Con eso, quien ya factura no puede tocar ' +
    'ningún otro campo de Configuración.');
  assert.equal(
    bloqueoCambioDeSerie({ prefijoActual: 'CF', prefijoNuevo: '  CF  ', numerosDeLaSerie: emitidas }).bloqueado,
    false, 'ni con espacios alrededor: es el mismo prefijo');
});

test('SCRUM-291 ④ · los JUSTIFICANTES no cuentan como serie empezada', () => {
  // Un `J-…` no va en la serie fiscal ni en VeriFactu. Contarlo bloquearía el cambio de prefijo
  // a quien todavía no ha emitido ni una factura — le negaríamos configurar la serie por culpa
  // de documentos que no están en ella.
  const soloJustificantes = ['J-20260105-abc', 'J-20260106-def'];
  const deLaSerie = numerosDeLaSerie(soloJustificantes, AÑO);
  assert.deepEqual(deLaSerie, [],
    '🔴 un justificante se está contando como parte de la serie fiscal.');
  assert.equal(
    bloqueoCambioDeSerie({ prefijoActual: 'CF', prefijoNuevo: 'FAC', numerosDeLaSerie: deLaSerie }).bloqueado,
    false);
});

test('SCRUM-291 ④ · una serie de OTRO año no bloquea la del año en curso', () => {
  // Una serie cerrada ya no admite números nuevos, así que cambiar el prefijo no la parte.
  const delAñoPasado = [formatInvoiceNumber('CF', AÑO - 1, 1), formatInvoiceNumber('CF', AÑO - 1, 2)];
  assert.deepEqual(numerosDeLaSerie(delAñoPasado, AÑO), [],
    '🔴 se están contando facturas de un año cerrado como si fueran de la serie en curso.');
});

test('SCRUM-291 ④ · el mensaje del bloqueo es el APROBADO, literal', () => {
  // Aprobado por Javier el 23-oct-2026, en el chat; lo transcribió una sesión. Sustituye al assert de «va marcado como pendiente»,
  // retirado EN EL MISMO COMMIT que quita la marca — que es lo que convierte «aprobado» en un
  // hecho comprobable y no en el recuerdo de alguien.
  // Consta en: SCRUM-1502 comentario 20514 (orquestador cobroflash-backend-62). Marca corregida en SCRUM-1502s.
  const src = fs.readFileSync(path.join(RAIZ, 'src/modules/system/merchantAdmin.ts'), 'utf8');

  assert.match(src, /TIT_SERIE_YA_EMITIDA = 'Esta serie ya tiene facturas emitidas'/,
    '🔴 el título aprobado del bloqueo ha cambiado.');
  assert.match(src, /Su numeración tiene que seguir siendo correlativa, así que no se puede cambiar/,
    '🔴 el cuerpo aprobado del bloqueo ha cambiado.');
  assert.match(src, /Escríbenos por WhatsApp y lo vemos contigo/,
    '🔴 la salida que se le ofrece al usuario ha cambiado. Si es porque YA existe «crear una serie\n' +
    '  nueva», entonces toca la OTRA variante aprobada — y eso se MIDE, no se supone.');
  assert.doesNotMatch(src, /PENDIENTE microcopy/,
    '🔴 vuelve a haber una marca de pendiente sobre un texto que ya está aprobado.');
});

test('SCRUM-291 ④ · la variante aplicada sigue siendo la que corresponde', () => {
  // ⚠️ EL TEXTO ELEGIDO DEPENDE DE UN HECHO DEL PRODUCTO, no de un gusto. La microcopy aprobada
  // traía DOS variantes: una que remite a «crea una serie nueva» y otra a WhatsApp. Se midió que
  // esa acción NO EXISTE —sin modelo `Serie` en el esquema, sin ruta que la cree, sin nada en el
  // front— y por eso se aplicó la de WhatsApp.
  //
  // Mandar al usuario a un botón inexistente convierte un bloqueo explicado en un callejón sin
  // salida: exactamente el defecto de SCRUM-338. Si algún día las series existen, este test cae y
  // obliga a cambiar el copy, en vez de dejar al profesional con la peor de las dos salidas.
  const schema = fs.readFileSync(path.join(RAIZ, 'prisma/schema.prisma'), 'utf8');
  assert.doesNotMatch(schema, /^model Serie/m,
    '🔴 ya existe un modelo de series: «crea una serie nueva» puede ser ahora una acción real, y\n' +
    '  el mensaje del bloqueo tiene que pasar a la OTRA variante aprobada.');
});

// ═════════════════════════════════════════════════════════════════════════════════════════
// ① · LOS HUECOS
// ═════════════════════════════════════════════════════════════════════════════════════════

test('SCRUM-291 ① · SUELO: sin facturas del merchant, el detector NO dice «todo bien»', () => {
  // «No hay huecos» y «no supe mirar» son el mismo número, y por eso quien llame a esto tiene
  // que poder distinguirlos. El detector devuelve `emitidos`, y con 0 su veredicto no vale.
  const r = huecosDeLaSerie([], 'CF', AÑO);
  assert.equal(r.emitidos, 0,
    '🔴 el detector inventa emitidos donde no los hay');
  assert.equal(r.ultimoSeq, 0);
  assert.deepEqual(r.huecos, [],
    '🔴 con cero facturas se reportan huecos: son números que la serie aún no ha alcanzado, no ' +
    'huecos. Sería una alarma inventada.');
  // El suelo real: quien consuma esto DEBE mirar `emitidos` antes de creerse `huecos: []`.
  assert.ok(Object.prototype.hasOwnProperty.call(r, 'emitidos'),
    '🔴 el resultado no dice cuántas miró. Sin ese número, «sin huecos» es indistinguible de ' +
    '«no encontré ninguna factura», y las dos cosas se leen como tranquilidad.');
});

test('SCRUM-291 ① · una serie correlativa no tiene huecos', () => {
  const r = huecosDeLaSerie([num(1), num(2), num(3), num(4)], 'CF', AÑO);
  assert.equal(r.emitidos, 4);
  assert.equal(r.ultimoSeq, 4);
  assert.deepEqual(r.huecos, [], '🔴 se inventan huecos en una serie perfectamente correlativa');
  assert.deepEqual(r.ajenos, []);
});

test('SCRUM-291 ① · dice QUÉ números faltan, con su nombre', () => {
  // El punto entero del ticket: no un aviso en gris, sino los números.
  const r = huecosDeLaSerie([num(1), num(2), num(5), num(6)], 'CF', AÑO);
  assert.equal(r.emitidos, 4);
  assert.equal(r.ultimoSeq, 6);
  assert.deepEqual(r.huecos, [num(3), num(4)],
    '🔴 no se nombran los números que faltan. Decir «hay huecos» sin decir cuáles es el aviso en ' +
    'gris del competidor: no ayuda a arreglarlo.');
});

test('SCRUM-291 ① · lo que la serie aún no ha alcanzado NO es un hueco', () => {
  const r = huecosDeLaSerie([num(1), num(2)], 'CF', AÑO);
  assert.deepEqual(r.huecos, [],
    '🔴 se reporta como hueco un número futuro. Eso es una alarma inventada, y la primera que ' +
    'hace que se dejen de leer las de verdad.');
});

test('SCRUM-291 ① · las rectificativas se miran APARTE', () => {
  // R1 lleva contador propio (`nextRectInvoiceNumber`). Mezclarlas con las ordinarias inventaría
  // huecos en las dos series a la vez.
  const mezcla = [num(1), num(2), num(1, true)];
  const ordinaria = huecosDeLaSerie(mezcla.filter((n) => !n.includes('-R-')), 'CF', AÑO, false);
  const rect = huecosDeLaSerie(mezcla.filter((n) => n.includes('-R-')), 'CF', AÑO, true);

  assert.deepEqual(ordinaria.huecos, [], '🔴 la R1 está inventando un hueco en la serie ordinaria');
  assert.equal(rect.emitidos, 1);
  assert.deepEqual(rect.huecos, []);
});

test('SCRUM-291 ① · un número de OTRO prefijo sale reportado como ajeno, no ignorado', () => {
  // Éste es el daño que ④ impide hacia adelante, visto hacia atrás: si alguien ya cambió el
  // prefijo con facturas emitidas, sus números viejos no casan con nada. No se tiran en
  // silencio — se dicen.
  const conPrefijoViejo = formatInvoiceNumber('OLD', AÑO, 1);
  const r = huecosDeLaSerie([conPrefijoViejo, num(1), num(2)], 'CF', AÑO);

  assert.deepEqual(r.ajenos, [conPrefijoViejo],
    '🔴 un número emitido con otro prefijo se está descartando en silencio. Es justo la señal de ' +
    'que la serie ya se partió alguna vez, y es lo que hay que ver.');
  assert.equal(r.emitidos, 3, 'y se sigue contando: no desaparece de la cuenta');
  assert.ok(r.truncado, 'el barrido llegó al tope buscando lo que no podía casar, y lo DECLARA');
  assert.deepEqual(r.huecos, [],
    '🔴 con el barrido truncado se están reportando miles de huecos falsos por encima del último ' +
    'emitido real.');
});

test('SCRUM-291 ① · los esperados se componen con la MISMA función, no con una copia del formato', () => {
  // La decisión que sostiene todo: si esto parseara el número con una expresión regular propia,
  // esa expresión sería una copia del formato y se quedaría vieja el día que el formato cambie
  // (el bloque de series que aún espera GO). Un censo viejo no avisa: tranquiliza.
  const src = fs.readFileSync(path.join(RAIZ, 'src/modules/invoicing/domain/huecosSerie.ts'), 'utf8');
  const codigo = src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');

  // SCRUM-306 (C7): el detector se generalizó con un parámetro `componer`, para que los ALBARANES
  // reutilicen este mismo barrido en vez de escribir un segundo. Con eso `formatInvoiceNumber` ya
  // no aparece LLAMADO dentro del bucle: aparece como valor POR DEFECTO del parámetro.
  //
  // El invariante que este test protege no ha cambiado —el detector compone, no parsea—, pero la
  // forma sí, y el assert miraba la forma. Se comprueba ahora lo que de verdad importa, y es más
  // fuerte que antes: que el defecto del compositor sea exactamente `formatInvoiceNumber`. Si
  // alguien lo cambiara por otra función, las llamadas de factura empezarían a componer con otra
  // cosa **sin tocar ni una de sus líneas**.
  assert.match(codigo, /=\s*formatInvoiceNumber\s*,/,
    '🔴 el detector ya no compone con `formatInvoiceNumber` por defecto: las llamadas de factura ' +
    'compondrían con otra función sin cambiar ni una de sus líneas.');
  assert.match(codigo, /const esperado = componer\(/,
    '🔴 el bucle ya no usa el compositor recibido: o volvió a fijar una función, o compone por su cuenta.');
  assert.doesNotMatch(codigo, /padStart|\\d\{3\}|match\(|\.split\('-'\)/,
    '🔴 el detector ha empezado a PARSEAR o a componer el formato por su cuenta. Eso es una copia ' +
    'del formato, y una copia se queda vieja sin avisar.');
  assert.ok(MAX_SEQ_BARRIDO >= 1000,
    '🔴 el tope del barrido se ha quedado por debajo de lo razonable para un año de facturación.');
});

// ═════════════════════════════════════════════════════════════════════════════════════════
// REGLA 38 · el camino de emisión no se ha tocado
// ═════════════════════════════════════════════════════════════════════════════════════════

// La referencia de este guard es un HASH CONGELADO EN EL REPO, no `origin/main`.
//
// La primera versión comparaba con `git diff --stat origin/main`. Falla en CI, y por una razón que
// no es un detalle: **CI no tiene `origin/main` fetcheado**, así que el guard no podía obtener su
// referencia. Como falla al no poder mirar, dejaba el PR en rojo — comportamiento correcto, pero
// inservible.
//
// ⚠️ LO QUE NO SE HIZO, Y ERA LA TENTACIÓN: que el guard se salte la comprobación cuando no
// encuentra la referencia. Ése es el verde hueco exacto — «no pude comparar» se leería igual que
// «comparé y estaba intacto», justo en el guard que protege el camino de emisión.
//
// La referencia pasa a vivir DENTRO del repo: el sha256 del contenido. Sin red, sin git, sin
// remoto; igual en un portátil que en CI. Y si el fichero no se puede leer, FALLA diciendo qué no
// pudo obtener. Nunca pasa por no poder mirar.
//
// NORMALIZANDO LOS FINALES DE LÍNEA, y no es cosmético: este repo escribe CRLF en Windows y CI
// hace checkout con LF. Hashear los bytes crudos daría un rojo por el sistema operativo, y un
// guard que grita sin motivo se acaba desactivando — que es como se pierde el que sí importaba.
const EMISOR = 'src/modules/invoicing/domain/invoiceNumber.service.ts';
//
// ⚠️ SELLO ACTUALIZADO — SCRUM-396. **GO del fundador 9-ago-2026, SCRUM-396.**
//
//   anterior: f5d1f65d905da4840ea6c6c9b508078f4028d6cfd3d60263ee3ce10ca76953a8   (SCRUM-347)
//   nuevo:    def716fd0dcaaceddb8e1dabab328f5b97f64d504d1b6e39f85d8a7649a7c56d   (SCRUM-396)
//
// Tercera vez que este trinquete hace su trabajo: avisó, y el cambio pasó por un humano con el diff
// delante antes de que nadie tocara el hash. **Un sello que se actualiza después de que alguien
// mire el diff no está silenciado: está usado.** El diff completo está pegado en
// `docs/master/SCRUM-396.md`, que es el precio de tocar el sello.
//
// QUÉ CAMBIÓ: la referencia del justificante (`J-YYYYMMDD-XXXX`) se comprueba contra el índice
// `[merchantId, number]` antes de devolverse, con TRES intentos y error propio al agotarlos. Se
// añaden `INTENTOS_REFERENCIA_JUSTIFICANTE`, `ReferenciaJustificanteAgotada` y
// `reservarReferenciaJustificante`; en el cuerpo de `allocateInvoiceNumber` cambia UNA línea, la
// del modo `receipt`: `makeReceiptNumber(now)` pasa a `await reservarReferenciaJustificante(...)`.
//
// QUÉ **NO** CAMBIÓ, verificable en ese diff y no solo afirmado: el `pg_advisory_xact_lock` sigue
// siendo la PRIMERA sentencia y con el mismo `SERIE_LOCK_NS`; la reserva de la serie fiscal
// (`resolveSeriesSeq`, los dos contadores, el reinicio anual, el `merchant.update`) no tiene ni una
// línea tocada; el `recordAuditOrThrow` sigue dentro de la misma `tx` y en el mismo punto. El
// justificante NO consume serie fiscal ni antes ni ahora.
// ⚠️ SELLO ACTUALIZADO OTRA VEZ — SCRUM-780. **GO del fundador 7-sep-2026:** «Se adopta el
// F260001 desde ya», con el corte por fecha y la retirada de `invoiceSeriesPrefix` FIRMADAS en el
// mismo mensaje. Cuarta vez que este trinquete hace su trabajo: avisó, y el hash se toca en el
// MISMO commit que el cambio, que es lo que deja el permiso escrito en el diff.
//
//   anterior: def716fd0dcaaceddb8e1dabab328f5b97f64d504d1b6e39f85d8a7649a7c56d   (SCRUM-396)
//   nuevo:    4ea68c579d53c8d0fc5640c12bf2a6a70986d643845e1c8596c3c22839fdd9f9   (SCRUM-780)
//
// QUÉ CAMBIÓ: (1) `formatInvoiceNumber` recibe DOS parámetros opcionales al final —`emitidaEn` y
// `corte`— y, cuando la fecha cae en el corte o después, compone `F<AA><NNNN>` con el sitio único
// (`core/documentos/formatoNumero`). (2) Nacen `CORTE_FORMATO_F`, `usaFormatoF`,
// `siguienteSeqDeLaSerieF` y `leerSeqDeLaSerieF`. (3) Dentro de `allocateInvoiceNumber`, la
// secuencia de la serie ORDINARIA se deriva de lo ya emitido cuando toca formato F, porque el
// fundador firmó que esa serie empieza en 0001 y `nextInvoiceNumber` no puede darlo (en dev vale
// 6). (4) `nextInvoiceNumber` pasa a escribirse con `Math.max(...)`: NO retrocede.
//
// QUÉ **NO** CAMBIÓ, verificable en el diff y no sólo afirmado: el `pg_advisory_xact_lock` sigue
// siendo la PRIMERA sentencia y con el mismo `SERIE_LOCK_NS` —y es lo que hace que derivar la
// secuencia dentro de él no tenga carrera—; el `recordAuditOrThrow` sigue dentro de la misma `tx`
// y en el mismo punto; el reinicio anual y los DOS contadores siguen donde estaban; el
// justificante no consume serie fiscal; y **la serie de RECTIFICATIVAS no se toca**: su letra R no
// está firmada y `usaFormatoF` la excluye explícitamente.
//
// 🔴 SIN RENUMERAR NI UNA: el control que decide de `tests/scrum780-…` compone los cinco números
// REALES de dev con su fecha y exige que salgan byte a byte iguales.
//
// ── SCRUM-1027 · 21-sep-2026 · GO EXPRESO DE JAVIER (jefe), en el chat de su orquestador: «825
// tal cual y el atajo también». Regla 24 (enmienda SCRUM-612c): con el interruptor en OFF, en
// España, ya NO se emite NINGÚN documento — ni siquiera el `J-…` que este mismo fichero emitía
// hasta hoy. El cambio: dentro de `allocateInvoiceNumber`, la rama `getEmissionMode(m) ===
// 'receipt'` deja de reservar una referencia de justificante y pasa a lanzar
// `invoicing_es_disabled` para los SIETE caminos (antes solo lo hacía si `rectifying`). El
// `pg_advisory_xact_lock`, el reinicio anual, los dos contadores y el corte a `F<AA><NNNN>` de
// SCRUM-780 NO SE TOCAN — verificable en el diff, no solo afirmado.
//
//   anterior: 4ea68c579d53c8d0fc5640c12bf2a6a70986d643845e1c8596c3c22839fdd9f9   (SCRUM-780)
//   anterior: b9cdfe424c97019ba1aa5daf4e06ed40fc0a106b55fe811d93a0bfdf9878a567   (SCRUM-1027)
//
// ── SCRUM-735 · 23-sep-2026 · GO de Javier en Jira, comentario 16573: «y go al reloj». El año
// de la serie (`year`) salía de `now.getFullYear()` — el reloj del PROCESO (Railway va en UTC).
// Ahora se deriva de `diaNaturalEn(now, zonaDelMerchant(m))`: en la madrugada española del salto
// de año eso podía reiniciar (o no) la serie una noche antes de tiempo. El `m` que ya se leía
// para `getEmissionMode`/`flags` se reutiliza — ni una consulta de más — y sólo se movió UNA
// línea: `const year = …` pasa de ir ANTES de `tx.merchant.findUnique` a ir DESPUÉS, porque ahora
// necesita el `m.timezone` que esa misma consulta ya trae. El `pg_advisory_xact_lock`, el
// reinicio anual, los dos contadores y el corte a `F<AA><NNNN>` de SCRUM-780 NO SE TOCAN.
//
//   anterior: ccfaacabe327b7b571d0331f50cdf500837beeb9187d69e4de62b347b09db812   (SCRUM-735)
//
// ── SCRUM-1216b · 28-sep-2026 · GO de Javier en Jira, SCRUM-1216 comentario 17347: «Sí» a tocar el
// sellado para que el número de arranque declarado llegue a la factura. El cambio: una función
// pura nueva, `seqDeLaSerieF` (máx(derivada, arranque del año)); dos campos más en el `select` de
// `allocateInvoiceNumber` (`invoiceStartSeq`, `invoiceStartYear`, columnas nuevas y nullables); y
// UNA línea en la rama F: `seq = seqDeLaSerieF(siguienteSeqDeLaSerieF(…), m, year)`. El
// `pg_advisory_xact_lock`, el reinicio anual, los dos contadores, las rectificativas, la auditoría y
// el formato `F<AA><NNNN>` NO SE TOCAN. `nextInvoiceNumber` no entra en la serie F (SCRUM-780 intacto,
// y lo prueba `scrum1216b-numero-de-arranque`).
//
//   anterior: 74d298cb83beec85cc770521162a36935c65bbc5c2db7e8f940a7717461e0fd5   (SCRUM-1216b)
//
// ── SCRUM-825 · 28-sep-2026 · FIRMA del fundador en Jira, SCRUM-825 comentario 17446: «1-Sí a las
// 3» (D1: se retira el tipo JUST y el generador J- sin llamador; D2: el suelo de scrum1027 se da la
// vuelta en el mismo PR). Y autorización expresa de Javier en la sesión de J1 para tocar este
// fichero. El cambio: se BORRAN `makeReceiptNumber`, `reservarReferenciaJustificante`,
// `ReferenciaJustificanteAgotada` e `INTENTOS_REFERENCIA_JUSTIFICANTE` —sin llamador desde
// SCRUM-1027— y el import `ZONA_POR_DEFECTO`, que sólo usaban ellos; más tres comentarios. Ni una
// línea de `allocateInvoiceNumber` cambia fuera de un comentario: el `pg_advisory_xact_lock`, el
// rechazo del modo `receipt`, los contadores, la serie F y la auditoría NO SE TOCAN. SE QUEDAN
// `isReceiptNumber` y `RECEIPT_NUMBER_PREFIX`: los J- ya emitidos los necesitan (regla 29).
//
//   anterior: 4ff56cab14efc1ddd7acb5d4d5f1d131bad6a784aa90bf679b1c34f9406cb6c2   (SCRUM-825)
//
// ── SCRUM-1585 · 23-oct-2026 · GO del fundador (camino de emisión) en Jira, SCRUM-1585 comentario 20531 (D0
// «Sí, ahora»: la comprobación del SII en el camino de emisión, sin tocar sellado ni XML; D1: «el
// servidor puede construirse antes con el código de error»; D2: el dato del SII OBLIGATORIO en cada
// consulta que alimente la emisión). El cambio: UN campo más en el `select` de
// `allocateInvoiceNumber` (`llevaLibrosPorSii`, columna que ya existe) y, en el rechazo del modo
// `receipt`, el mensaje del error pasa a ser `motivoSiiSinEmision(m) ?? 'invoicing_es_disabled'`
// (`sii_declarado` / `sii_no_consta` cuando lo que deja el modo en `receipt` es el SII). El
// `pg_advisory_xact_lock`, el reinicio anual, los dos contadores, la serie F, las rectificativas y la
// auditoría NO SE TOCAN. Lo prueba `scrum1585-sii-en-cada-emision`.
//
//   anterior: 0651d86336d084a924e9314c22d39a3d52deb0dabeb9674075de0b5de37be539   (SCRUM-1585)
//
// ── SCRUM-1780c · 21-nov-2026 · GO del fundador con el diff delante, SCRUM-1780 c.22280 («1-Sí»),
// sobre el GO de c.22237 (`YAQU_MASTER.md`, regla 40) y la decisión del orquestador J de c.22249 (por SCRUM-1585
// c.21290). El cambio: un valor nuevo, `'C7-parte'`, en el tipo `OrigenC7` y en `ORIGENES_C7`
// (factura desde el parte firmado), más el comentario de la lista («Los cuatro» → «Todos»).
// `allocateInvoiceNumber`, su `pg_advisory_xact_lock`, los contadores y la serie NO SE TOCAN.
//
//   anterior: 8c507415731900d0e774d850d0c023b31d26b6892ab51ba268681ba41ac031e8   (SCRUM-1780c)
//
// ── SCRUM-1980 F2 · 9-dic-2026 · mismo patrón que 1780c: un valor nuevo, `'C7-trabajo'`, en `OrigenC7`
// y en `ORIGENES_C7` (partes firmados y gastos de UN trabajo → UNA factura). GO del fundador pedido por el
// orquestador junto al ALTER de `expenses.invoice_id`, con este commit AISLADO como diff delante; el PR no
// se mergea sin él. `allocateInvoiceNumber`, su `pg_advisory_xact_lock`, los contadores y la serie NO SE TOCAN.
//
//   anterior: 4eaab9dd46b8710f107774f013691e4d2744b6a978a3d156377442e316004e92   (SCRUM-1980 F2)
//
// ── SCRUM-2198an · 28-dic-2026 · mismo patrón que 1780c y 1980: un valor nuevo, `'C7-mantenimiento'`, en `OrigenC7` y en
// `ORIGENES_C7` (un periodo de la cuota de una instalación → UNA factura). Los dos permisos escritos del fundador: 2026-12-28T17:13:22.412Z,
// uuid 27e4fbb3-acdf-448e-bbb6-c26cefce7b48 (SCRUM-2198 c.25357), para emitirla; y 2026-12-28T18:58:14.329Z, uuid
// 8e3ca690-07f0-4c1b-b407-c216a36b6815, para cambiar esta huella «sin quitar ninguna comprobación». Enteros en `docs/master/SCRUM-2198.md`.
// `allocateInvoiceNumber`, su `pg_advisory_xact_lock`, los contadores y la serie NO SE TOCAN.
//
//   nuevo:    2360c7f8f0a2610a2fe17f4be05697d864116e37260664f792e8ac3ec5a548f2   (SCRUM-2198an)
const EMISOR_SHA256 = '2360c7f8f0a2610a2fe17f4be05697d864116e37260664f792e8ac3ec5a548f2';

test('SCRUM-291 · el camino de emisión sigue INTACTO (regla 38)', () => {
  // El fundador puso el límite y esto lo COMPRUEBA en vez de prometerlo. Si algún día hace falta
  // tocar ese fichero, se pide GO con el diff delante — y este rojo es el recordatorio.
  let contenido;
  try {
    contenido = fs.readFileSync(path.join(RAIZ, EMISOR), 'utf8');
  } catch (e) {
    // No poder leer NO es «está bien». Se dice qué falló y se cae.
    assert.fail(
      `🔴 no se pudo leer ${EMISOR} (${e && e.code ? e.code : e}).\n\n`
      + '  Este guard no puede confirmar nada sin su referencia, y un guard que no puede mirar no\n'
      + '  sale verde: «no pude comprobarlo» y «lo comprobé y está bien» no pueden dar el mismo\n'
      + '  resultado, y menos en el fichero que sostiene la numeración fiscal.');
  }

  const sha = createHash('sha256').update(contenido.replace(/\r\n/g, '\n')).digest('hex');
  assert.equal(sha, EMISOR_SHA256,
    `🔴 ${EMISOR} ha cambiado.\n\n`
    + `  esperado: ${EMISOR_SHA256}\n`
    + `  leído:    ${sha}\n\n`
    + '  Ahí viven `allocateInvoiceNumber` y su `pg_advisory_xact_lock`, que son lo ÚNICO que hoy\n'
    + '  impide un hueco REAL en la numeración: reserva y creación en la MISMA transacción\n'
    + '  (SCRUM-219/234). Tocarlo exige GO del fundador con el diff delante (regla 38).\n\n'
    + '  Si el GO existe y el cambio es deliberado, actualiza el hash EN EL MISMO COMMIT que lo\n'
    + '  cambia: es lo que deja el permiso escrito en el diff en vez de en la memoria de alguien.');
});
