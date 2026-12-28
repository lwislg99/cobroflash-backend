// src/modules/quotes/domain/revision.ts — SCRUM-655 (T6, sprint Tecnosel)
//
// LA REVISIÓN DE UN PRESUPUESTO: UN NÚMERO APARTE, Y EL «P2004226.1» SE DERIVA AL PINTARLO.
//
// ── POR QUÉ NO VIVE DENTRO DE LA CADENA DEL NÚMERO (decisión del fundador) ────────────────
// Si el «.1» viviera dentro del texto del número, saber qué revisiones hay obligaría a PARSEAR
// UN TEXTO ESCRITO PARA HUMANOS. Así se pierden los datos: alguien reescribe el formato un
// martes —un guion en vez de un punto, un «rev.2»— y el mecanismo muere en silencio, sin que
// falle nada. El número y la revisión son dos datos y se guardan como dos.
//
// Y «VIGENTE» TAMBIÉN SE DERIVA: es la revisión más alta. Una bandera `vigente` sería un tercer
// dato que puede contradecir a los otros dos —dos filas marcadas vigentes, o ninguna— y esta casa
// ya sabe cómo acaba eso.
//
// ── QUIÉN LLAMA A ESTE MÓDULO, HOY (15-sep-2026, SCRUM-688) ──────────────────────────────
//
// Las dos mitades están cableadas y `Quote` tiene su columna `revision` desde SCRUM-674:
//
//   · LEER  — `getQuoteDetailAdmin` (`system/quoteAdmin.ts`) usa `vistaDeRevisiones` y
//     `numeroConRevision` para contestar qué versiones hay y cuál está vigente.
//   · CREAR — `crearRevisionDeQuote` (mismo fichero) usa `nuevaRevisionDe` y `vigenteUnicaDe`,
//     y lo alcanza `POST /admin/quotes/:id/revisiones` desde la pantalla de revisiones.
//
// 🔴 AQUÍ HABÍA DOS CABECERAS QUE SE CONTRADECÍAN, y conviene que conste por qué se corrigen en
// vez de borrarse. Una decía «CADUCADO… YA TIENE LLAMADOR» y la de debajo, intacta, «ESTE MÓDULO
// NO LO LLAMA NADIE TODAVÍA, Y ES DELIBERADO» — afirmando además que `Quote` NO tiene campo de
// revisión, que era falso desde SCRUM-674. Dos afirmaciones opuestas en el mismo fichero, y la
// segunda describía un árbol que ya no existía.
//
// Quien leyera la de abajo habría dado por supuesto que este motor sigue esperando su columna, y
// habría vuelto a «prepararlo» en vez de usarlo. Un comentario que afirma algo falso no es ruido:
// se lee como medición, y manda a trabajar en la dirección equivocada.

/** Un presupuesto, reducido a lo que hace falta para hablar de revisiones. */
export interface RevisionDePresupuesto {
  /** El identificador del documento, SIN la revisión. `P2004226`. */
  numero: string;
  /** 0 = original. 1 = primera revisión. Nunca se mete dentro de `numero`. */
  revision: number;
}

/**
 * El número tal y como se PINTA: `P2004226` la original, `P2004226.1` la primera revisión.
 *
 * La revisión 0 no se escribe. Un documento que pone «.0» le está diciendo al cliente que existe
 * otra versión, y no existe.
 */
export function numeroConRevision(q: RevisionDePresupuesto): string {
  const n = typeof q?.numero === 'string' ? q.numero : '';
  const r = Number(q?.revision);
  if (!Number.isFinite(r) || r <= 0) return n;
  return `${n}.${Math.trunc(r)}`;
}

/**
 * El número de un presupuesto tal y como lo imprime su PAPEL, sin la almohadilla: `12` la
 * original, `12.1` su primera revisión (SCRUM-1444).
 *
 * 🔴 ES LA REGLA DE `generateQuotePdf` (`pdf.service.ts`, SCRUM-688), ESCRITA AQUÍ PARA LO QUE NO
 * ES EL PAPEL. La página donde el cliente firma y el correo que le lleva el presupuesto pintaban
 * `quoteNumber ?? id` a pelo: la revisión salía con el MISMO número que el original, en la página
 * desde la que se abre un PDF que dice `#12.1`. Dos nombres para el documento que se firma.
 *
 * El respaldo al `id` es el del papel, igual que estaba: sobre un id no se pinta revisión. Que un
 * presupuesto sin número enseñe una clave interna es un asunto propio (la familia de SCRUM-95) y
 * no se decide aquí.
 *
 * ⚠️ `pdf.service.ts` conserva su copia de la regla (es de J1): si cambia allí, cambia aquí.
 */
export function numeroQueImprimeElPapel(
  q: { id: number; quoteNumber?: number | null; revision?: number | null },
): string {
  if (q.quoteNumber == null) return String(q.id);
  return numeroConRevision({ numero: String(q.quoteNumber), revision: Number(q.revision ?? 0) });
}

/**
 * EL NÚMERO DE UN PRESUPUESTO TAL Y COMO LO LEE EL PROFESIONAL EN SU PANEL, YA HECHO: `#12` el
 * original, `#12.1` su primera revisión (SCRUM-1483; la decisión, en SCRUM-1444 c.18429: «el
 * servidor manda el TEXTO; el panel no lo compone»).
 *
 * 🔴 ES UN TEXTO, CON SU ALMOHADILLA, Y SE ESCRIBE AQUÍ Y EN NINGÚN OTRO SITIO. Una respuesta que
 * manda la secuencia en crudo obliga al navegador a componer el número, y entonces hay dos sitios
 * escribiéndolo: así nació «P12» en una pantalla y `#205` (el id de la tabla) en el buscador. La
 * respuesta que use esta función NO manda además `quoteNumber`.
 *   ⚠️ EXCEPCIÓN DECLARADA, CON FECHA DE FIN · SCRUM-1444c (decisión del orquestador, 18-oct-2026,
 *   opción A): las respuestas de S1 que llevan `numeroVisible` desde 1444c lo llevan AL LADO de su
 *   número crudo (`number` / `quoteNumber`), porque sus pantallas todavía leen el crudo y quitarlo
 *   las rompería. Cada pantalla que pase a leer `numeroVisible` pide quitar el crudo de SU
 *   respuesta; cuando no quede ninguna, esta excepción se borra. Lista y estado: `docs/master/SCRUM-1444.md`.
 *
 * 🔴 HOY ESCRIBE LO MISMO QUE EL PAPEL (`#12`), NO LA SERIE (`P260012`), Y ES A PROPÓSITO. La
 * serie está decidida (SCRUM-1444 c.18405) y desde SCRUM-1490 su año se guarda en la fila
 * (`Quote.seriesYear`), pero el PDF sigue diciendo `#12` y las filas viejas esperan su relleno:
 * repartir la serie por el panel es de SCRUM-1444. El día que cambie, cambia AQUÍ, y con esta
 * función cambian a la vez todas las respuestas que la usan.
 *
 * Sin número devuelve `null`: ni una raya ni el `id` de la tabla (c.18405, punto 2). Quien pinta
 * decide cómo nombra un presupuesto sin número, y ese texto es suyo. Por eso NO es
 * `numeroQueImprimeElPapel` con una almohadilla delante: aquélla respalda al `id`.
 */
export function numeroVisibleDelPresupuesto(
  q: { quoteNumber: number | null; revision: number },
): string | null {
  if (q.quoteNumber == null) return null;
  return `#${numeroConRevision({ numero: String(q.quoteNumber), revision: q.revision })}`;
}

/**
 * Lo que alguien teclea para buscar un presupuesto POR SU NÚMERO, leído al revés de como
 * `numeroVisibleDelPresupuesto` lo escribe: `12`, `#12`, `12.1`, `#12.1` (SCRUM-1483).
 *
 * 🔴 EL QUE ESCRIBE EL NÚMERO Y EL QUE LO LEE VIVEN JUNTOS. Un buscador con su propia idea de qué
 * es «un número» deja de encontrar lo que la pantalla enseña el día que el formato cambie, y no
 * falla: devuelve cero. Si el formato de arriba cambia, este patrón cambia en el mismo commit.
 *
 * Devuelve `null` si el texto no es un número de presupuesto — y entonces NO se busca por número.
 * Nunca se busca por el `id` de la tabla: es una clave interna, no algo que el profesional vea.
 * Sin la revisión, casa el grupo entero (el original y sus revisiones se llaman `12`).
 */
export function numeroBuscado(texto: string): { quoteNumber: number; revision?: number } | null {
  const m = /^#?(\d{1,9})(?:\.(\d{1,4}))?$/.exec(String(texto ?? '').trim());
  if (!m) return null;
  const quoteNumber = Number(m[1]);
  return m[2] === undefined ? { quoteNumber } : { quoteNumber, revision: Number(m[2]) };
}

/**
 * Cuál es la VIGENTE de un grupo de revisiones del mismo presupuesto: la de revisión más alta.
 *
 * 🔴 Y LAS DEMÁS SIGUEN AHÍ. Esta función no borra, no marca y no devuelve «la buena y basura»:
 * devuelve cuál está vigente HOY sobre una lista que no toca. Es la diferencia entre «revisar» y
 * «sobrescribir con otro nombre» — si crear la `.1` hiciera desaparecer la original, el cliente
 * que pregunta por lo que firmó no tendría dónde mirarlo.
 *
 * Con la lista vacía devuelve `null`: no hay vigente, y eso no es un error que haya que inventar.
 */
export function vigenteDe(revisiones: readonly RevisionDePresupuesto[] | null | undefined): RevisionDePresupuesto | null {
  const src = Array.isArray(revisiones) ? revisiones : [];
  let mejor: RevisionDePresupuesto | null = null;
  for (const q of src) {
    const r = Number(q?.revision);
    if (!Number.isFinite(r)) continue;          // ilegible: no compite, y no tumba al resto
    if (mejor === null || r > Number(mejor.revision)) mejor = q;
  }
  return mejor;
}

/** ¿Es ésta la vigente del grupo? Derivado, nunca almacenado. */
export function esVigente(q: RevisionDePresupuesto, grupo: readonly RevisionDePresupuesto[]): boolean {
  const v = vigenteDe(grupo);
  return v !== null && v.numero === q.numero && Number(v.revision) === Number(q.revision);
}

// ═════════════════════════════════════════════════════════════════════════════════════════
// FASE B (2-sep-2026) · YA HAY CAMPO, Y YA HAY LLAMADOR
//
// El bloque de arriba decía «`Quote` … NO tiene campo de revisión (medido)». Eso dejó de ser
// cierto: `prisma/schema.prisma` trae `revision Int @default(0)` (SCRUM-674, medido en el árbol,
// no leído de un acta). Lo de abajo es lo que hacía falta para enchufarlo a una pantalla.
// ═════════════════════════════════════════════════════════════════════════════════════════

// ── SCRUM-1150 · UNA CAUSA, UN CÓDIGO ────────────────────────────────────────────────────────
//
// Las dos clases de abajo se lanzan desde CUATRO sitios, y la ruta los contestaba todos con un solo
// código y con el `message` de la excepción. Un código con varias causas no admite una frase cierta
// para la persona: la que explica una miente sobre las otras. Por eso cada sitio que lanza dice
// AQUÍ cuál es (`motivo`), y eso es lo que viaja; el `message` es el diagnóstico para quien lo
// arregla y se queda en el log.
//
//   revisiones_dos_vigentes    dos filas del grupo con la MISMA revisión más alta. Son los datos:
//                              reintentar no lo arregla.
//   revision_no_posterior      el número calculado para la nueva no supera al de la que se revisa.
//                              Es un fallo NUESTRO al calcularlo, no de los datos.
//   revisiones_sin_leer        el grupo llega sin ninguna revisión legible: no se ha leído nada.
//   revisiones_sin_la_propia   el censo de un presupuesto no lo incluye a él mismo.
//
// Los nombres de clase NO cambian: su test (`scrum655b`) y la ruta deciden por `e.name`. El tipo del
// `motivo` es cerrado para que lanzar sin decir la causa no compile. Lo censa
// `tests/scrum1150-un-codigo-por-causa.test.mjs`.
type MotivoDeRevisionesAmbiguas = 'revisiones_dos_vigentes' | 'revision_no_posterior';
type MotivoDeCensoCiego = 'revisiones_sin_leer' | 'revisiones_sin_la_propia';

/** Dos filas del mismo grupo se disputan el «vigente». No hay respuesta, y no se elige una. */
export class RevisionesAmbiguas extends Error {
  constructor(public readonly motivo: MotivoDeRevisionesAmbiguas, mensaje: string) {
    super(mensaje);
    this.name = 'RevisionesAmbiguas';
  }
}

/** El censo de revisiones no se ve ni a sí mismo. */
export class CensoDeRevisionesCiego extends Error {
  constructor(public readonly motivo: MotivoDeCensoCiego, mensaje: string) {
    super(mensaje);
    this.name = 'CensoDeRevisionesCiego';
  }
}

/**
 * La vigente, EXIGIENDO que haya UNA.
 *
 * 🔴 POR QUÉ NO VALE `vigenteDe`. Aquélla resuelve el empate en silencio: recorre y se queda con
 * la primera que vio, así que dos filas con la MISMA revisión devuelven una respuesta con pinta de
 * buena. Y «cuál está vigente» con dos respuestas posibles no es una respuesta: es el momento en
 * que la pantalla le enseña al profesional una versión y el PDF le enseña otra, sin que nada falle.
 *
 * Aquí el empate PARA y nombra a las dos. `vigenteDe` se queda como estaba —hay sitios donde
 * «la más alta, y si no hay, null» es lo que se quiere— y ésta es la que usa quien tiene que
 * contestar la pregunta de la pantalla.
 */
export function vigenteUnicaDe<T extends RevisionDePresupuesto>(revisiones: readonly T[]): T {
  const src = Array.isArray(revisiones) ? revisiones : [];
  const legibles = src.filter((q) => Number.isFinite(Number(q?.revision)));
  if (legibles.length === 0) {
    throw new CensoDeRevisionesCiego(
      'revisiones_sin_leer',
      'CENSO CIEGO · se ha pedido la revisión vigente de un grupo SIN revisiones legibles. Todo '
      + 'presupuesto es al menos su propia revisión, así que un grupo vacío aquí no significa «no '
      + 'tiene revisiones»: significa que no se ha leído nada — grupo mal armado, `quoteNumber` '
      + 'nulo tratado como clave, o la consulta filtrando por otro merchant.',
    );
  }
  const alta = Math.max(...legibles.map((q) => Number(q.revision)));
  const empatadas = legibles.filter((q) => Number(q.revision) === alta);
  if (empatadas.length > 1) {
    const quienes = empatadas.map((q) => `${numeroConRevision(q)} (revisión ${q.revision})`).join(' y ');
    throw new RevisionesAmbiguas(
      'revisiones_dos_vigentes',
      `DOS VIGENTES A LA VEZ: ${quienes}.\n`
      + '  «Cuál está vigente» con dos respuestas no es una respuesta. Elegir una de las dos aquí\n'
      + '  sería peor que fallar: la pantalla enseñaría una y el PDF podría enseñar la otra, y nadie\n'
      + '  vería nunca que hay dos. La revisión es la CLAVE del grupo — dos filas con la misma no\n'
      + '  pueden convivir, y eso se arregla en los datos, no eligiendo aquí.',
    );
  }
  return empatadas[0];
}

/**
 * El censo de revisiones de UN presupuesto, con su suelo.
 *
 * 🔴 EL SUELO. Un listado de revisiones que devuelve CERO no puede pasar por «este presupuesto no
 * tiene revisiones»: todo presupuesto es al menos la suya. Un cero aquí es el síntoma de que el
 * grupo se armó mal —agrupar por un `quoteNumber` nulo mete a todos los sin numerar en el mismo
 * saco, o en ninguno— y con él la pantalla diría «no hay otras versiones» de un documento que sí
 * las tiene. Que es exactamente la frase que no se puede decir mal.
 */
export function revisionesDe<T extends RevisionDePresupuesto>(
  propia: RevisionDePresupuesto,
  grupo: readonly T[] | null | undefined,
): T[] {
  const src = Array.isArray(grupo) ? grupo.slice() : [];
  const seVeASiMisma = src.some(
    (q) => q?.numero === propia?.numero && Number(q?.revision) === Number(propia?.revision),
  );
  if (!seVeASiMisma) {
    throw new CensoDeRevisionesCiego(
      'revisiones_sin_la_propia',
      `CENSO CIEGO · el censo de revisiones de ${numeroConRevision(propia)} devuelve `
      + `${src.length} y NO SE INCLUYE A SÍ MISMO. Todo presupuesto es al menos su propia revisión, `
      + 'así que esto no es «no tiene otras versiones»: es que el grupo no se ha leído — agrupado '
      + 'por un `quoteNumber` nulo, por otro merchant, o simplemente vacío. Con este cero la '
      + 'pantalla diría «no hay otras versiones» de un documento que sí las tiene.',
    );
  }
  return src.sort((a, b) => Number(a.revision) - Number(b.revision));
}

// ═════════════════════════════════════════════════════════════════════════════════════════
// 🔴 CREAR UNA REVISIÓN NO ES EDITAR LA ANTERIOR
//
// Un presupuesto FIRMADO no se reescribe. Si el cliente pide cambios sobre uno que ya firmó, eso
// es una versión NUEVA — la firma cubre lo que el cliente VIO, igual que en el parte. Reescribir
// la firmada dejaría un trazo de tinta encima de un documento que ya no es el que se firmó, y el
// día que ese cliente diga «yo no pedí esto» no habría dónde mirarlo.
//
// Por eso esta función es PURA y devuelve LOS DATOS DE LA FILA NUEVA. No recibe un cliente de base
// de datos, no escribe, y no tiene forma de tocar la anterior aunque alguien se lo pidiera: lo que
// devuelve no lleva `id`, así que no hay a quién sobrescribir.
// ═════════════════════════════════════════════════════════════════════════════════════════

/**
 * Los campos de `Quote` que una revisión HEREDA: el CONTENIDO, que es lo que el cliente pidió
 * cambiar y de lo que se parte para cambiarlo.
 */
export const REVISION_HEREDA = [
  'jobId', 'esAdicional', 'origin', 'validUntil', 'docFields', 'customerId', 'payMethods',
  'total', 'currency', 'lines', 'paymentTerms', 'customBillingPlan', 'tiers', 'selectedTierId',
  'internalNotes', 'teamMemberId', 'ivaModo', 'clausulasExcluidas',
  // ── 2-sep-2026 · LA CABECERA Y EL PIE DEL DOCUMENTO (SCRUM-593, PR #931 de Javier) ────────
  //
  // Entraron en `Quote` desde otro carril y el guard de abajo los cazó SIN CLASIFICAR, que es
  // exactamente para lo que está: un campo sin clasificar no viaja a la revisión, y eso no falla —
  // se descubre cuando el cliente echa de menos algo en el PDF.
  //
  // DECISIÓN DEL ASESOR (2-sep-2026, SCRUM-686): LAS DOS SE HEREDAN, y ya NO es provisional.
  //
  // Son CONTENIDO del documento que escribió el profesional, no un hecho de la versión anterior
  // —firma, token, envío, cobro—. Una revisión de «P2004226.1» es OTRA VERSIÓN DEL MISMO
  // DOCUMENTO: sale con la misma cabecera y el mismo pie salvo que él los cambie. Si los pierde,
  // el cliente recibe algo que se ve distinto de lo que aprobó. Y heredar es REVERSIBLE —se puede
  // borrar— mientras que no heredar no lo es: el texto ya no está.
  //
  // 🔴 CLASIFICAR NO ES QUE VIAJEN, y por eso este bloque no basta solo. El bucle de
  // `nuevaRevisionDe` copia `if (campo in anterior)`: si quien la llame no trae el campo en el
  // objeto, el dato NO llega aunque esté aquí escrito. Lo prueba
  // `tests/scrum686-cabecera-y-pie-viajan.test.mjs`, con el copiado ejercitado de verdad.
  //
  // `albaranes.doc_header_text` NO entra aquí: no es campo de `Quote`.
  'docHeaderText', 'docFooterText',
  // ── 3-sep-2026 · EL DESCUENTO GLOBAL (SCRUM-594, DOC-04) ─────────────────────────────────
  //
  // Lo cazó este mismo guard, otra vez sin clasificar, y otra vez antes de que costara nada.
  //
  // HEREDA, y aquí el motivo es más fuerte que el de la cabecera: `total` y `lines` YA heredan.
  // Un descuento que no viajara dejaría la revisión INCOHERENTE CONSIGO MISMA — el total
  // heredado no cuadraría con sus propias líneas—, y sobre todo **subiría el precio en
  // silencio**: el profesional revisa un presupuesto de 3.000 € rebajados a 2.700 y le sale de
  // nuevo a 3.000 sin que nadie se lo diga. Eso es justo lo contrario de lo que este ticket
  // viene a resolver.
  //
  // Es CONTENIDO negociado con el cliente, igual que la cabecera y el pie, y heredar es
  // reversible —se puede quitar— mientras que no heredar no lo es.
  'discountGlobalAmount',
  // ── 4-sep-2026 · LA DIRECCIÓN DE LA OBRA (SCRUM-602, DOC-12) ─────────────────────────────
  //
  // Lo cazó este mismo guard, igual que al descuento global y por tercera vez: una columna
  // nueva de `Quote` nace SIN clasificar, y sin clasificar simplemente no viaja.
  //
  // HEREDAN LAS DOS. Una revisión es OTRA versión del MISMO trabajo, y el trabajo se hace en el
  // mismo sitio: la obra no se muda porque el profesional cambie un precio. Si no heredaran, el
  // presupuesto revisado saldría SIN la dirección que el anterior sí llevaba —el cliente vería
  // desaparecer del papel el único dato que le decía dónde iban a trabajar— y nadie lo notaría
  // hasta tener los dos documentos delante.
  //
  // Van LAS DOS y no sólo el texto: heredar `shippingAddress` sin `shippingAddressMode` dejaría
  // una dirección guardada que el documento no imprime, porque el modo manda.
  'shippingAddress', 'shippingAddressMode',
  // ── 7-sep-2026 · LAS ETIQUETAS DEL DOCUMENTO (SCRUM-595, DOC-05) ─────────────────────────
  //
  // Lo cazó este mismo guard, por CUARTA vez y otra vez antes de que costara nada. Una columna
  // nueva de `Quote` nace SIN clasificar, y sin clasificar simplemente no viaja.
  //
  // HEREDA. El precedente exacto está tres líneas más arriba y es `internalNotes`: metadato del
  // PROFESIONAL sobre el documento, que no sale en el papel ni lo ve el cliente. Una revisión es
  // otra versión del MISMO trabajo, y el trabajo sigue siendo de la misma obra y del mismo
  // cliente moroso: la etiqueta no caduca porque cambie un precio.
  //
  // 🔴 Y el defecto que evita es MUDO, que es lo que lo decide: sin heredar, revisar un
  // presupuesto lo SACA del filtro «obra puerto» sin decir nada. El profesional no ve un error —
  // ve una lista con un documento menos, y no tiene forma de saber que le falta. Heredar es
  // REVERSIBLE (se quita la etiqueta); no heredar no lo es, porque ya no se sabe cuál llevaba.
  //
  // ⚠️ Clasificar NO es que viaje (ver arriba), y aquí no hay viaje que probar: `nuevaRevisionDe`
  // sigue SIN LLAMADOR (SCRUM-688 abierto). Cuando lo tenga, `tags` tiene que ir en lo que ese
  // llamador lea, igual que exigió SCRUM-686 para la cabecera y el pie.
  'tags',
] as const;

/**
 * SCRUM-2202 · el contenido del presupuesto tal como está en la fila: los mismos campos que hereda una
 * revisión. Con él se sabe si lo que se va a enviar es lo que ya se envió o ha cambiado. No lleva el
 * estado, ni las fechas, ni la llave del enlace: cambian por enviarlo.
 */
export function contenidoQueSeEnvia(quote: Record<string, unknown>): unknown[] {
  return REVISION_HEREDA.map((campo) => quote[campo] ?? null);
}

/**
 * Los que NO se heredan, con su motivo. Todos son lo MISMO: pertenecen a la versión anterior y a
 * ninguna otra. Heredar cualquiera de éstos es la forma silenciosa de reescribir lo firmado.
 */
export const REVISION_NO_HEREDA: Readonly<Record<string, string>> = Object.freeze({
  signatureUrl:    'el trazo del cliente cubre LO QUE VIO. Copiarlo a una versión distinta es firmar por él',
  evidence:        'la evidencia técnica de aquella decisión: hora, IP, canal. No es de este documento',
  evidenciaFirma:  'el SELLO de lo que se firmó (SCRUM-805). Heredarlo sería peor que heredar el trazo: su `contentHash` certifica el contenido de AQUEL documento, así que en esta versión no cuadraría — y un sello que no cuadra se lee como una falsificación que nadie ha cometido',
  acceptedAt:      'aceptó AQUELLO. Esta versión aún no la ha visto nadie',
  rejectedAt:      'rechazó AQUELLO, por lo mismo',
  decisionChannel: 'por dónde decidió aquella vez',
  decisionComment: 'lo que dijo al decidir aquella vez',
  rejectionReason: 'por qué rechazó aquella vez',
  chargeId:        'el cobro cuelga del documento que lo originó, y no se duplica al revisar',
  decisionToken:   'el enlace público es de UN documento: compartirlo llevaría al cliente a la versión vieja',
  pdfUrl:          'el PDF pintado de la versión anterior. La nueva se pinta cuando exista',
  reminderSentAt:  'los recordatorios ya enviados son de aquella versión',
  archivedAt:      'archivar es quitar de la lista AQUELLA versión (SCRUM-1273). La revisión la acaba de crear el profesional: nace en la lista',
});

/** Los que pone el sistema al crear la revisión — ni se heredan ni se copian: se calculan. */
export const REVISION_LA_PONE_EL_SISTEMA: Readonly<Record<string, string>> = Object.freeze({
  id:          'fila nueva: la anterior conserva la suya, y por eso sigue existiendo',
  merchantId:  'el del que la crea; se comprueba contra el anterior, no se arrastra a ciegas',
  quoteNumber: 'EL NÚMERO BASE NO CAMBIA: es lo que hace que esto sea «P2004226.1» y no otro presupuesto',
  seriesYear:  'EL AÑO DE LA SERIE TAMPOCO: es el de su ORIGINAL, no el del día en que se revisa (SCRUM-1490). La `.1` del 12 de 2026 creada en enero sigue siendo del 12 de 2026',
  revision:    'la siguiente del grupo. Es el dato del ticket',
  status:      'nace borrador: nadie la ha visto todavía',
  createdVia:  'queda marcado que nació como revisión, no como presupuesto suelto',
  createdAt:   'la fecha de la fila NUEVA. La anterior conserva la suya: es su fecha de emisión',
  updatedAt:   'la fecha de la fila NUEVA; arrastrar la anterior mentiría sobre cuándo se tocó qué',
});

/** Lo que hay que saber de la versión anterior para poder revisarla. */
export interface VersionAnterior {
  id: number;
  merchantId: number;
  quoteNumber: number | null;
  /** El año de la serie del grupo (SCRUM-1490). La revisión nueva lo guarda tal cual. */
  seriesYear?: number | null;
  revision: number;
  signatureUrl?: string | null;
  [campo: string]: unknown;
}

/**
 * Los datos de la fila NUEVA. No toca la anterior — no puede: no devuelve su `id`.
 *
 * @param anterior la versión de la que se parte (normalmente la vigente).
 * @param siguienteRevision el número de la nueva, calculado sobre el grupo ENTERO y no sobre
 *        `anterior.revision + 1`: revisar la `.1` cuando ya existe una `.2` crearía una segunda
 *        `.2`, que es exactamente el empate que `vigenteUnicaDe` tiene que impedir.
 */
export function nuevaRevisionDe(
  anterior: VersionAnterior,
  siguienteRevision: number,
): Record<string, unknown> {
  if (!Number.isInteger(siguienteRevision) || siguienteRevision <= Number(anterior?.revision)) {
    throw new RevisionesAmbiguas(
      'revision_no_posterior',
      `LA REVISIÓN NUEVA (${siguienteRevision}) NO ES POSTERIOR A LA QUE SE REVISA `
      + `(${anterior?.revision}). Crearla así pondría dos filas con la misma revisión en el mismo `
      + 'grupo, y entonces «cuál está vigente» deja de tener respuesta. El número sale del grupo '
      + 'ENTERO, no de sumar uno a la que se está mirando.',
    );
  }
  const nueva: Record<string, unknown> = {
    merchantId: anterior.merchantId,
    quoteNumber: anterior.quoteNumber,   // el número base NO cambia
    revision: siguienteRevision,
    status: 'draft',
    createdVia: 'revision',
  };
  // SCRUM-1490: el año de la serie viaja con el número base. Quien llama lo trae ya resuelto
  // (`crearRevisionDeQuote` le pone el del grupo aunque la fila anterior sea vieja y no lo guarde).
  if (anterior.seriesYear != null) nueva.seriesYear = anterior.seriesYear;
  for (const campo of REVISION_HEREDA) {
    if (campo in anterior) nueva[campo] = (anterior as Record<string, unknown>)[campo];
  }
  // SCRUM-1999 · nace SIN fotos (no se copian), así que nace también sin la marca que las pide (c.24850).
  if ('docFields' in nueva) nueva.docFields = sinLaMarcaDeFotos(nueva.docFields);
  return nueva;
}

/** Una copia sin la marca: la versión anterior conserva la suya. */
function sinLaMarcaDeFotos(docFields: unknown): unknown {
  if (!docFields || typeof docFields !== 'object' || !('fotos' in docFields)) return docFields;
  const { fotos: _fotos, ...resto } = docFields as Record<string, unknown>;
  return resto;
}

// ═════════════════════════════════════════════════════════════════════════════════════════
// LO QUE CONTESTA LA PANTALLA: QUÉ REVISIONES HAY Y CUÁL ESTÁ VIGENTE
//
// Vive aquí, y no dentro del endpoint, por una razón que no es de estilo: dentro del endpoint sólo
// se podría probar con base de datos, y entonces la regla del ticket —«dos vigentes no es una
// respuesta»— quedaría detrás de un gate. Aquí es una función pura y su test la CORRE.
// ═════════════════════════════════════════════════════════════════════════════════════════

/** Una fila del grupo, con lo justo para pintarla. `firmado` ya viene derivado: el trazo NO viaja. */
export interface FilaDeRevision extends RevisionDePresupuesto {
  id: number;
  firmado: boolean;
}

export interface VistaDeRevisiones {
  /** Todas las versiones del mismo número base, de la más vieja a la más nueva. */
  revisiones: ReadonlyArray<FilaDeRevision & { esVigente: boolean }>;
  /** El `id` de la vigente. Uno, o esto no habría devuelto nada. */
  vigenteId: number;
  /** El número tal y como se pinta ESTA versión: `P2004226` o `P2004226.1`. */
  numero: string;
}

export function vistaDeRevisiones(propia: FilaDeRevision, grupo: readonly FilaDeRevision[]): VistaDeRevisiones {
  const ordenadas = revisionesDe(propia, grupo);   // el suelo de ceguera
  const laVigente = vigenteUnicaDe(ordenadas);     // el que no elige ante un empate
  return {
    // `esVigente` es la de arriba, no una comparación nueva: el grupo comparte `numero` y la
    // vigente es única (si no, `vigenteUnicaDe` no habría devuelto nada), así que preguntar por
    // {numero, revisión} y comparar `id` dicen lo mismo — y esto no duplica el criterio.
    revisiones: ordenadas.map((q) => ({ ...q, esVigente: esVigente(q, ordenadas) })),
    vigenteId: laVigente.id,
    numero: numeroConRevision(propia),
  };
}
