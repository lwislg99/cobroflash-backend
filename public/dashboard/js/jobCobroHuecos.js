// public/dashboard/js/jobCobroHuecos.js — SCRUM-320 (G5)
//
// «QUÉ FALTA PARA COBRAR» — los cuatro importes y los huecos.
//
// El defecto que cierra: la pantalla decía CUÁNTO se ha cobrado y no decía QUÉ FALTA para cobrar el
// resto. Es un marcador, no una respuesta.
//
// ─────────────────────────────────────────────────────────────────────────────────────────
// ESTA SECCIÓN NO TIENE CTA PROPIO, Y ESO NO ES UNA CARENCIA
//
// La cabecera contesta «¿cuál es LA siguiente acción de este Trabajo?» — una sola, y la elige la
// escalera de SCRUM-366. Esta sección contesta otra pregunta: «¿qué falta para cobrar?», que puede
// tener VARIAS respuestas a la vez (dos albaranes sin firmar Y 300 € facturados sin cobrar).
//
// Una sección que **enumera huecos** no tiene que elegir uno. Elegir es el trabajo de la cabecera, y
// hay una sola cabecera. Por eso cada hueco lleva **su propio enlace en su propia línea**:
// `jobNextAction` no se toca, no hay una segunda escalera, y no hay forma de que la sección y la
// cabecera se contradigan.
//
// ⚠️ SOLO CUENTA COMO ENTREGADO LO FIRMADO. Un albarán en borrador o enviado-sin-firmar no es
// entrega probada. Contarlo sería decirle al profesional que puede facturar algo que el cliente no
// ha aceptado, y ése es justo el euro que acaba en discusión. **Asimetría de coste:** contar de
// menos cuesta una comprobación; contar de más cuesta la factura y el cliente.

const num = (v) => {
  // Familia SCRUM-271, con el matiz que mordió en SCRUM-367: `Number([])` es **0**, un número
  // perfectamente finito. Se exige el TIPO antes de convertir, para que un objeto vacío no se
  // convierta en un importe de cero euros que parece medido.
  if (typeof v === 'number') return Number.isFinite(v) ? v : 0;
  if (typeof v === 'string' && v.trim() !== '' && Number.isFinite(Number(v))) return Number(v);
  return 0;
};

const albaranesDe = (job) => (Array.isArray(job && job.albaranes) ? job.albaranes : []);
const facturasDe = (job) => (Array.isArray(job && job.invoices) ? job.invoices : []);

/**
 * SCRUM-1272 · LAS FACTURAS QUE SIGUEN VIVAS: ni anuladas, ni rectificadas.
 *
 * «X facturados sin cobrar» contaba como deuda todo lo que no fuera `paid`, y había dos casos en los
 * que eso le decía al profesional que le deben un dinero que no le deben:
 *
 *   · la ANULADA queda `status: 'annulled'` (`invoicesAdmin.routes.ts`, anular) y seguía sumando;
 *   · la RECTIFICADA con R1 no cambia de estado —la R1 nace `paid` y con el total negado— así que la
 *     original seguía `pending` y salía entera como deuda.
 *
 * Medido (29-sep-2026): una R1 SIEMPRE rectifica la factura ENTERA (`-original.total`, todas sus
 * líneas negadas) y solo puede haber UNA por original (`already_rectified`). No existe R1 parcial,
 * así que no se construye un neteo para un caso que no ocurre: una original con R1 no es deuda, y el
 * par original + R1 no es «facturado». Si algún día hay R1 parcial, esto hay que revisarlo.
 *
 * El dato ya viene del servidor en el detalle del Trabajo (`status`, `type`, `rectifiesId`).
 */
const facturasVigentes = (job) => {
  const todas = facturasDe(job).filter(Boolean);
  const rectificadas = new Set(todas
    .filter((inv) => String(inv.type).toUpperCase() === 'R1' && inv.rectifiesId != null)
    .map((inv) => inv.rectifiesId));
  return todas.filter((inv) => String(inv.status).toLowerCase() !== 'annulled'
    && String(inv.type).toUpperCase() !== 'R1'
    && !rectificadas.has(inv.id));
};

/**
 * SCRUM-2016c · LO QUE UNA FACTURA CUENTA EN ESTE TRABAJO. Una recapitulativa junta albaranes de varios
 * trabajos, y en cada uno cuenta solo su parte (decisión del fundador, SCRUM-2016 c.23713). El reparto lo
 * hace el servidor (`parteDelTrabajo`); aquí no se calcula. Sin el campo, el total, como siempre. Un CERO
 * es una parte, no un dato que falte.
 */
const importeEnElTrabajo = (inv) => (inv && typeof inv.parteDelTrabajo === 'number'
  ? num(inv.parteDelTrabajo)
  : num(inv && inv.total));

/** ¿Es de este trabajo solo una parte de la factura? En céntimos: los dos importes vienen a dos decimales. */
const juntaVariosTrabajos = (inv) => Math.round(importeEnElTrabajo(inv) * 100) !== Math.round(num(inv && inv.total) * 100);

/** La nota de su fila. Literal firmado; `importeTexto` llega ya formateado. */
function avisoVariosTrabajos(importeTexto) {
  return 'Junta varios trabajos: ' + importeTexto + ' son de este.'; // APROBADO por el orquestador por delegación del fundador el 17-dic-2026 (SCRUM-1656 comentario 23750)
}

/** Importe de un albarán. `totales` solo tiene contenido en modo VALORADO (serializeAlbaran). */
const importeAlbaran = (alb) => num(alb && alb.totales && alb.totales.total);

/**
 * LOS CUATRO IMPORTES, cada uno de su fuente.
 *
 * `entregadoFirmado` se deriva de los albaranes FIRMADOS, no del estado del Trabajo ni de una
 * resta: es lo único que prueba entrega.
 *
 * `facturado` suma TODAS las facturas del Trabajo, justificantes incluidos —un justificante es el
 * mismo acto de facturar con otro papel: se emite EN LUGAR de la factura cuando el merchant ES real
 * no tiene la facturación activa, así que excluirlo daría «Facturado 0 €» para todos los merchants
 * reales de hoy—. Las rectificativas ya vienen con el importe NEGADO (`-Number(original.total)`),
 * así que la resta la hace la propia suma y no hay que recordarla en ningún sitio.
 */
function importesDeCobro(job) {
  const aceptado = num(job && job.totalAceptado);
  const cobrado = num(job && job.totalCobrado);

  let entregadoFirmado = 0;
  let albaranesFirmadosConImporte = 0;
  for (const alb of albaranesDe(job)) {
    if (!alb || alb.estado !== 'firmado') continue;
    const imp = importeAlbaran(alb);
    entregadoFirmado += imp;
    if (alb.totales) albaranesFirmadosConImporte++;
  }

  let facturado = 0;
  // SCRUM-1272: sin anuladas ni pares rectificados (la R1 netea su original a cero, así que el total
  // es el mismo que sumándolos; lo que cambia es que una ANULADA ya no cuenta como facturada).
  for (const inv of facturasVigentes(job)) facturado += importeEnElTrabajo(inv);

  // SCRUM-2016 p.2 · DECIDIDO por el fundador (opción A, SCRUM-2016 c.23713): lo que falta se mide
  // contra el MAYOR de lo aceptado y lo facturado. Solo contra lo aceptado, el trabajo 77 de +qa
  // (aceptado 1,21 €, facturado y cobrado 72,60 €) decía «Cobrado del todo 1,21 €» y avisaba de un
  // cobro de más que era exactamente lo facturado. Solo contra lo facturado diría otra cosa —y más
  // pequeña— justo cuando aún queda por facturar, que es cuando el pro necesita el número entero.
  // La MISMA regla mide el eje del servidor (`importeDeReferencia`, job.service.ts), que pinta la lista.
  const referencia = Math.max(aceptado, facturado);

  return {
    aceptado,
    entregadoFirmado,
    facturado,
    cobrado,
    referencia,
    faltaPorCobrar: Math.max(0, referencia - cobrado),
    // SCRUM-907 · el `Math.max` de arriba ESCONDE el exceso: cobrar 628,60 € de 539,05 € decía «Te
    // falta por cobrar 0,00 €» y nada más. `cobradoDeMas` lo devuelve para que se pueda avisar.
    cobradoDeMas: cobradoDeMas(aceptado, cobrado, referencia),
    // ⚠️ Los albaranes SIN_VALORAR no llevan importe (`totales` es null y el modo por DEFECTO es
    // SIN_VALORAR). Este contador dice si el importe entregado se pudo medir: sin él, un
    // «Entregado y firmado 0,00 €» con tres albaranes firmados sería una afirmación falsa, no un
    // hueco. Quien pinta lo usa para omitir la línea en vez de escribir un cero.
    albaranesFirmadosConImporte,
  };
}

/**
 * LOS HUECOS, en ORDEN FIJO. Solo se devuelve el que existe.
 *
 * El orden no es estético: primero lo que el pro **puede resolver hoy mismo** (perseguir una firma),
 * luego lo que depende de él (facturar) y al final lo que depende del cliente (que pague).
 *
 * Cada hueco se deriva **por documento**, nunca restando totales: un albarán firmado y sin facturar
 * se sabe por su propio `facturado` (derivado de `invoiceId != null`), y una factura sin cobrar por
 * su propio `status`. Restar «entregado − facturado» daría cero en cuanto los dos números
 * coincidieran por caminos distintos, y el hueco desaparecería estando ahí.
 */
function huecosDeCobro(job) {
  const huecos = [];

  // 0 · SIN PRESUPUESTO ACEPTADO — SCRUM-917f. Va el PRIMERO, y por el orden que esta sección ya
  //     tenía escrito desde SCRUM-320: primero lo que el pro puede resolver HOY. Hacer el
  //     presupuesto es lo más «hoy» de los seis, y además es la CONDICIÓN de que los demás
  //     importes signifiquen algo — sin importe de referencia, «falta por cobrar» no se puede ni
  //     calcular.
  //
  //     🔴 EL DEFECTO QUE CIERRA, medido en el PASO 0 de 917 sobre el Trabajo 3101: sin importe
  //     aceptado NO salía ningún hueco, así que `seccionCobroVisible` daba falso y la tarjeta no
  //     se pintaba EN ABSOLUTO. La pantalla se callaba justo donde hay algo importante que decir,
  //     y un silencio se lee igual que un «no falta nada». Son cosas opuestas.
  //
  //     ⚠️ EL CRITERIO ES `== null`, NO `<= 0`, y es el MISMO que decide si se pinta la franja
  //     (917e, `job.totalAceptado != null`). Un presupuesto aceptado por 0 € CONSTA: el dato está
  //     y vale cero, y decirle a ese Trabajo que «no tiene presupuesto aceptado» sería falso. Si
  //     los dos criterios se separaran habría Trabajos con franja Y con este hueco a la vez.
  if (job && job.totalAceptado == null) {
    huecos.push({ id: 'sin-presupuesto', accion: 'hacer-presupuesto' });
  }

  // 1 · SIN FIRMAR — la línea más útil de la sección: es lo único que el pro puede resolver hoy
  //     mismo. No es un dato escondido; es la respuesta a «qué falta».
  const sinFirmar = albaranesDe(job).filter((a) => a && a.estado !== 'firmado');
  if (sinFirmar.length) {
    huecos.push({ id: 'sin-firmar', cantidad: sinFirmar.length, accion: 'ver-albaranes' });
  }

  // 2 · ENTREGADO Y SIN FACTURAR — por albarán, no por resta.
  //
  // 🔴 SCRUM-1271 · LO QUE QUEDA, NO EL ALBARÁN ENTERO. `alb.facturado` es `invoiceId != null`, y la
  // facturación PARCIAL no pone `invoiceId`: escribe el libro de líneas. Sumar `totales.total` decía
  // «1.000,00 € entregados sin facturar» con 600 € ya facturados, y seguía diciéndolo con todo
  // facturado en parciales. El importe pendiente lo deriva el SERVIDOR del mismo libro
  // (`importePendienteDeFacturar`, detalle del Trabajo): aquí no se recalcula (SCRUM-423, una sola
  // fuente de verdad). Si el campo no llega (servidor anterior), se cae al comportamiento de antes.
  let entregadoSinFacturar = 0;
  for (const alb of albaranesDe(job)) {
    if (!alb || alb.estado !== 'firmado' || alb.facturado) continue;
    if (alb.estadoFacturacion === 'facturado') continue;
    entregadoSinFacturar += typeof alb.importePendienteDeFacturar === 'number'
      ? num(alb.importePendienteDeFacturar)
      : importeAlbaran(alb);
  }
  if (entregadoSinFacturar > 0) {
    huecos.push({ id: 'sin-facturar', importe: entregadoSinFacturar, accion: 'facturar-lo-entregado' });
  }

  // 3 · ACEPTADO Y SIN FACTURAR NADA — el caso en que el 100 % del dinero está fuera.
  //
  // Es el hueco que faltaba, y lo destapó el invariante con la cabecera (SCRUM-320): un Trabajo
  // `terminado` con importe aceptado y **sin ningún documento** hacía que la cabecera dijera
  // «Cobrar el resto» y esta sección no listara nada — o sea, que no se pintara. **Callarse justo
  // ahí es fallar cuando más falta hace**: no es que falte una parte, es que no hay nada facturado.
  //
  // Va DESPUÉS del parcial a propósito: leídos de arriba abajo escalan el alcance —«600 € de lo
  // entregado» y luego «853,05 € del trabajo entero»—. Los dos pueden salir a la vez y son dos
  // verdades distintas, que es exactamente lo que esta sección hace: enumerar, no elegir.
  const aceptado = num(job && job.totalAceptado);
  // SCRUM-1272: un Trabajo cuya única factura está anulada (o rectificada) no tiene nada facturado.
  if (aceptado > 0 && facturasVigentes(job).length === 0) {
    huecos.push({ id: 'sin-facturar-nada', importe: aceptado, accion: 'facturar-el-trabajo' });
  }

  // 3.5 · SIN ENTREGAR — SCRUM-423, el eje de ENTREGA de C6 (SCRUM-305).
  //
  // Va ENTRE facturar y cobrar por el mismo orden que rige la sección: primero lo que el pro puede
  // resolver hoy (firmar), luego lo que depende de él (entregar lo que falta, facturar) y al final
  // lo que depende del cliente (pagar). Entregar es suyo, y es anterior a que le paguen.
  //
  // 🔴 EL NÚMERO NO SE CALCULA AQUÍ. Lo trae el backend en `job.entregaPendiente`, derivado por
  // `resumenEntrega` (C6). Recalcularlo en el navegador sería tener dos fuentes de verdad para la
  // misma pregunta — exactamente lo que C6 se negó a hacer con el eje de facturación.
  //
  // ⚠️ LAS TRES CONDICIONES DE APARICIÓN, y ninguna es cosmética:
  //
  //  ① `calculable` — C6 decide NO contestar en tres casos (adicionales, sin presupuesto, nada
  //     atribuible). Aquí eso significa que no hay línea: «o está el dato, o no está la línea»
  //     (regla de G). No se pinta el motivo, y la copy firmada de esos tres motivos queda sin usar
  //     en esta superficie — declarado en `docs/master/SCRUM-423.md`.
  //
  //  ② `lineasPendientes > 0` — cero no es un hueco: es que no falta nada por entregar.
  //
  //  ③ **CON `sinAtribuir > 0` LA LÍNEA SE PINTA IGUAL, con su coletilla detrás.**
  //
  //     🔴 Aquí me equivoqué al proponerlo, y la corrección es del asesor (10-ago-2026). Yo quería
  //     callar la línea cuando el número dejaba entregas sin contar, para no pintar un número mudo.
  //     Pero mira lo que produce callarse: el profesional abre «Qué falta para cobrar», NO ve línea
  //     de entrega, y lee que no queda nada por entregar. **Es la pantalla que dice "ya puedes
  //     facturar"** — exactamente el suelo que este ticket existe para prohibir. Con `sinAtribuir`
  //     el motor SÍ supo que había algo; sólo no supo dónde ponerlo. Callarse es peor que el número
  //     incompleto, porque el número incompleto al menos deja al profesional mirando.
  //
  //     Y NO se exige nada de `enPartesSinFirmar`: esas líneas no cuentan **por definición** de C6
  //     («solo cuenta lo firmado»), así que el número es completo respecto de lo que promete. Su
  //     declaración ya está en pantalla, en su propia línea: si hay líneas en albaranes sin firmar,
  //     existe un albarán sin firmar, y entonces el hueco ① de arriba está pintado. Hay un test que
  //     fija esa implicación para que siga siendo verdad.
  //
  // ⚠️ Y se cuenta con `lineasPendientes`, NO con `pendienteTotal`: el segundo es la suma de
  // CANTIDADES (horas, m², ud) y rotularlo «2,5 líneas sin entregar» sería falso y encima con
  // decimal. La copy aprobada habla de líneas, así que el número es de líneas.
  //  ④ **`lineasPendientes === 0` CON `sinAtribuir > 0` TAMBIÉN se pinta** — y sin texto nuevo.
  //
  //     Ese estado se puede dar y no es rebuscado: se entrega TODO lo presupuestado y además algo
  //     añadido en obra que no sale del presupuesto (medido el 10-ago-2026 — presupuesto de 1 línea
  //     entregada entera + 1 línea sin enlace → `calculable: true`, `lineasPendientes: 0`,
  //     `sinAtribuir: 1`).
  //
  //     La frase principal NO vale ahí: «0 líneas del presupuesto sin entregar · …» es una
  //     contradicción en una sola línea. Pero **la coletilla se sostiene sola** —«1 línea entregada
  //     que no sale del presupuesto» ya es una frase completa y verdadera, ya sale de
  //     `fraseDeCuenta` (copy FIRMADA de C6) y ya respeta el registro sustantivo-primero de sus
  //     cuatro vecinas—, así que se pinta ella sin acompañamiento. Sin inventar copy, sin marcador
  //     y sin tocar el trinquete de SCRUM-402.
  //
  //     🔴 Y esto CIERRA EL SUELO del ticket entero: si este caso callara, el profesional vería la
  //     sección sin línea de entrega y leería que no queda nada — la pantalla que dice «ya puedes
  //     facturar» habiendo entregas que el motor no supo atribuir.
  const entrega = job && job.entregaPendiente;
  if (entrega && entrega.calculable === true
    && (num(entrega.lineasPendientes) > 0 || entrega.fraseSinAtribuir)) {
    huecos.push({
      id: 'sin-entregar',
      cantidad: num(entrega.lineasPendientes),
      // La coletilla llega YA COMPUESTA del servidor, con la copy FIRMADA de C6. Aquí no se
      // escribe texto: sólo viaja hasta el rótulo, que la coloca detrás del número — o sola, si
      // no hay número que acompañar.
      fraseSinAtribuir: entrega.fraseSinAtribuir || null,
      accion: 'ver-albaranes',
    });
  }

  // 4 · FACTURADO Y SIN COBRAR — por factura, no por resta. Las rectificativas (importe negativo)
  //     no se cuentan como pendiente de cobro: una nota de abono no es dinero que entre.
  let facturadoSinCobrar = 0;
  // SCRUM-1272: una anulada o una rectificada no es dinero que el cliente deba.
  for (const inv of facturasVigentes(job)) {
    if (!inv || String(inv.status).toLowerCase() === 'paid') continue;
    const t = importeEnElTrabajo(inv); // SCRUM-2016c: no se reclama aquí el dinero de otro trabajo
    if (t > 0) facturadoSinCobrar += t;
  }
  if (facturadoSinCobrar > 0) {
    huecos.push({ id: 'sin-cobrar', importe: facturadoSinCobrar, accion: 'registrar-cobro' });
  }

  return huecos;
}

/**
 * Los ids en su orden canónico. El guard lo usa para comprobar que no se reordenan ni se pierden.
 *
 * SCRUM-423 añade `sin-entregar` en la posición que le toca por el orden de la sección (lo que
 * depende del pro antes que lo que depende del cliente). El guard de SCRUM-320 es de IGUALDAD
 * —cuenta los ids que el motor puede producir y los compara con esta lista—, así que la lista y el
 * motor se mueven juntos o sale rojo: es justo lo que impide que un hueco nuevo se pinte sin
 * declararse, o que uno declarado deje de salir sin que nadie se entere.
 */
// SCRUM-917f añade `sin-presupuesto` el PRIMERO, por el mismo orden de siempre (lo que el pro
// puede resolver hoy va delante). Los cinco de antes NO se reordenan: este corte solo añade.
const HUECOS_COBRO = [
  'sin-presupuesto',
  'sin-firmar',
  'sin-facturar',
  'sin-facturar-nada',
  'sin-entregar',
  'sin-cobrar',
];

/**
 * ¿Se pinta la sección? Solo si hay algún hueco.
 *
 * Sin huecos no falta nada, y una sección que pregunta «qué falta» cuando no falta nada es ruido.
 * Es la misma regla del hueco de G3 y G4: o está el dato, o no está el bloque.
 */
function seccionCobroVisible(job) {
  // SCRUM-907 · y también si se ha cobrado DE MÁS. Con todo facturado y pagado no hay huecos, y sin
  // esto la sección —que es donde va el aviso— no se pintaría justo cuando hay algo que decir.
  return huecosDeCobro(job).length > 0 || importesDeCobro(job).cobradoDeMas > 0;
}

/**
 * SCRUM-907 · cuánto se ha cobrado POR ENCIMA de lo aceptado, en euros con dos decimales exactos.
 *
 * DECIDIDO: se avisa si el exceso pasa de 0,02 € —el margen de redondeo ya aceptado en SCRUM-141—.
 * Se cuenta en CÉNTIMOS enteros: en coma flotante, 0,1 + 0,2 − 0,3 no es 0 y saldría un aviso de un
 * céntimo que no existe. Sin importe aceptado no hay contra qué medir (la regla de «Pendiente»,
 * SCRUM-363), y entonces no hay exceso.
 *
 * SCRUM-2016 p.2 · CUÁNDO salta se mide contra `referencia` (el mayor de lo aceptado y lo facturado): lo
 * cobrado que cabe en lo facturado no es un cobro de más. Pero SU CIFRA sigue siendo lo cobrado menos lo
 * ACEPTADO, porque el literal firmado dice «más de lo aceptado» y así sigue siendo verdad. Sin
 * `referencia` (quien llame con dos argumentos), lo aceptado, como antes.
 */
function cobradoDeMas(aceptado, cobrado, referencia) {
  if (!(aceptado > 0)) return 0;
  const tope = referencia > aceptado ? referencia : aceptado;
  if (Math.round(cobrado * 100) - Math.round(tope * 100) <= 2) return 0;
  return (Math.round(cobrado * 100) - Math.round(aceptado * 100)) / 100;
}

/**
 * SCRUM-907 · el aviso, en un solo sitio para las dos piezas que lo pintan. Literal firmado por
 * delegación del fundador (SCRUM-887 comentario 15697, L4). `importeTexto` llega ya formateado.
 */
function avisoCobradoDeMas(importeTexto) {
  return 'Has cobrado ' + importeTexto + ' más de lo aceptado.';
}

if (typeof window !== 'undefined') {
  window.importesDeCobro = importesDeCobro;
  window.huecosDeCobro = huecosDeCobro;
  window.seccionCobroVisible = seccionCobroVisible;
  window.HUECOS_COBRO = HUECOS_COBRO;
  window.avisoCobradoDeMas = avisoCobradoDeMas;
  window.importeEnElTrabajo = importeEnElTrabajo;
  window.juntaVariosTrabajos = juntaVariosTrabajos;
  window.avisoVariosTrabajos = avisoVariosTrabajos;
}
if (typeof module !== 'undefined' && module.exports) {
  module.exports = {
    importesDeCobro, huecosDeCobro, seccionCobroVisible, HUECOS_COBRO, avisoCobradoDeMas,
    importeEnElTrabajo, juntaVariosTrabajos, avisoVariosTrabajos,
  };
}
