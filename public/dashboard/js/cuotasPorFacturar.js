// public/dashboard/js/cuotasPorFacturar.js — SCRUM-2198ar · LAS CUOTAS QUE TOCA FACTURAR, DE TODA LA EMPRESA
//
// Dos pasos dentro de «Mantenimientos»: la lista, donde se eligen, y el repaso, donde se emiten. Los filtros, la tabla y las filas son
// las piezas de `mantenimientosView.js`, que las presta al abrirla. Qué toca y qué no lo dice el servidor; aquí no se calcula.
//
//  · UNA FACTURA POR INSTALACIÓN, de una en una y con la ruta de siempre. No hay emisión en bloque: se puede parar entre dos.
//  · Solo se emite al pulsar. Nada se repite solo: si no se sabe si una salió, se vuelve a leer su periodo antes de ofrecer repetirla, y
//    la serie se para. Repetir el mismo periodo tampoco haría dos: el servidor contesta qué factura tiene.
//  · Se manda lo que se estaba viendo (periodo, total y versión de la cuota). Si ha cambiado, el servidor dice que no.
//  · No avisa a nadie.
(function () {
  'use strict';

  // Ficha: docs/microcopy/2026-12-29-SCRUM-2198-cuotas-por-facturar.md.
  const TEXTOS = {
    toca: 'Por facturar', // APROBADO por el orquestador por delegación del fundador el 29-dic-2026 (SCRUM-2198 comentario 25399)
    esperando_revision: 'Falta la revisión', // APROBADO por el orquestador por delegación del fundador el 29-dic-2026 (SCRUM-2198 comentario 25399)
    aun_no: 'Aún no toca', // APROBADO por el orquestador por delegación del fundador el 29-dic-2026 (SCRUM-2198 comentario 25399)
    falta_algo: 'Hay que arreglar algo', // APROBADO por el orquestador por delegación del fundador el 29-dic-2026 (SCRUM-2198 comentario 25399)
    cuantasTocan: '{n} por facturar', // APROBADO por el orquestador por delegación del fundador el 29-dic-2026 (SCRUM-2198 comentario 25399)
    cuantasEsperan: '{n} sin revisión', // APROBADO por el orquestador por delegación del fundador el 29-dic-2026 (SCRUM-2198 comentario 25399)
    cuantasFaltan: '{n} por arreglar', // APROBADO por el orquestador por delegación del fundador el 29-dic-2026 (SCRUM-2198 comentario 25399)
    cuantasAunNo: '{n} aún no', // APROBADO por el orquestador por delegación del fundador el 29-dic-2026 (SCRUM-2198 comentario 25399)
    verUna: 'Ver 1 cuota', // APROBADO por el orquestador por delegación del fundador el 29-dic-2026 (SCRUM-2198 comentario 25399)
    verVarias: 'Ver {n} cuotas', // APROBADO por el orquestador por delegación del fundador el 29-dic-2026 (SCRUM-2198 comentario 25399)
    nada: 'Ninguna cuota con estos filtros', // APROBADO por el orquestador por delegación del fundador el 29-dic-2026 (SCRUM-2198 comentario 25399)
    vacia: 'No hay ninguna cuota pendiente', // APROBADO por el orquestador por delegación del fundador el 29-dic-2026 (SCRUM-2198 comentario 25399)
    vaciaAyuda: 'La cuota se apunta en la ficha de cada instalación. Cuando toque facturarla, saldrá aquí.', // APROBADO por el orquestador por delegación del fundador el 29-dic-2026 (SCRUM-2198 comentario 25399)
    error: 'No se han podido cargar las cuotas.', // APROBADO por el orquestador por delegación del fundador el 29-dic-2026 (SCRUM-2198 comentario 25399)
    mientrasTanto: 'Mientras tanto puedes repasar lo que toca y marcar lo que ya hayas facturado fuera.', // APROBADO por el orquestador por delegación del fundador el 29-dic-2026 (SCRUM-2198 comentario 25399)

    periodo: 'Periodo', // APROBADO por el orquestador por delegación del fundador el 29-dic-2026 (SCRUM-2198 comentario 25399)
    delAl: '{desde} al {hasta}', // APROBADO por el orquestador por delegación del fundador el 29-dic-2026 (SCRUM-2198 comentario 25399)
    importe: 'Total con IVA', // APROBADO por el orquestador por delegación del fundador el 29-dic-2026 (SCRUM-2198 comentario 25399)
    desdeEl: 'Desde el {fecha}', // APROBADO por el orquestador por delegación del fundador el 29-dic-2026 (SCRUM-2198 comentario 25399)
    unoMas: '+1 periodo', // APROBADO por el orquestador por delegación del fundador el 29-dic-2026 (SCRUM-2198 comentario 25399)
    variosMas: '+{n} periodos', // APROBADO por el orquestador por delegación del fundador el 29-dic-2026 (SCRUM-2198 comentario 25399)
    sinPrimerDia: 'Falta desde cuándo se cobra', // APROBADO por el orquestador por delegación del fundador el 29-dic-2026 (SCRUM-2198 comentario 25399)
    sumaCero: 'La cuota suma cero', // APROBADO por el orquestador por delegación del fundador el 29-dic-2026 (SCRUM-2198 comentario 25399)
    malIva: 'Revisa el IVA de la cuota', // APROBADO por el orquestador por delegación del fundador el 29-dic-2026 (SCRUM-2198 comentario 25399)
    otroRitmo: 'De antes de cambiar cada cuánto se cobra', // APROBADO por el orquestador por delegación del fundador el 29-dic-2026 (SCRUM-2198 comentario 25399)
    sinPlan: 'Sin ninguna revisión programada', // APROBADO por el orquestador por delegación del fundador el 29-dic-2026 (SCRUM-2198 comentario 25399)

    elegir: 'Elegir {nombre}', // APROBADO por el orquestador por delegación del fundador el 29-dic-2026 (SCRUM-2198 comentario 25399)
    elegirTodas: 'Elegir las {n} por facturar que se ven', // APROBADO por el orquestador por delegación del fundador el 29-dic-2026 (SCRUM-2198 comentario 25399)
    unaElegida: '1 elegida', // APROBADO por el orquestador por delegación del fundador el 29-dic-2026 (SCRUM-2198 comentario 25399)
    variasElegidas: '{n} elegidas', // APROBADO por el orquestador por delegación del fundador el 29-dic-2026 (SCRUM-2198 comentario 25399)
    ningunaElegida: 'No elegir ninguna', // APROBADO por el orquestador por delegación del fundador el 29-dic-2026 (SCRUM-2198 comentario 25399)
    repasar: 'Repasar', // APROBADO por el orquestador por delegación del fundador el 29-dic-2026 (SCRUM-2198 comentario 25399)

    marcar: 'Marcar', // APROBADO por el orquestador por delegación del fundador el 29-dic-2026 (SCRUM-2198 comentario 25399)
    marcarAyuda: 'Si este periodo no se va a facturar con YaQu, di por qué. No se hace ninguna factura y lo puedes deshacer.', // APROBADO por el orquestador por delegación del fundador el 29-dic-2026 (SCRUM-2198 comentario 25399)
    fuera: 'Ya facturado fuera de YaQu', // APROBADO por el orquestador por delegación del fundador el 29-dic-2026 (SCRUM-2198 comentario 25399)
    noSeCobra: 'No se cobra', // APROBADO por el orquestador por delegación del fundador el 29-dic-2026 (SCRUM-2198 comentario 25399)
    deshacer: 'Deshacer', // APROBADO por el orquestador por delegación del fundador el 29-dic-2026 (SCRUM-2198 comentario 25399)

    titulo: 'Repasa antes de emitir', // APROBADO por el orquestador por delegación del fundador el 29-dic-2026 (SCRUM-2198 comentario 25399)
    tituloDespues: 'Facturas de las cuotas', // APROBADO por el orquestador por delegación del fundador el 29-dic-2026 (SCRUM-2198 comentario 25399)
    queVaAPasar: 'Sale una factura por instalación, con fecha de hoy. No se le envía a nadie. Una factura emitida no se puede borrar.', // APROBADO por el orquestador por delegación del fundador el 29-dic-2026 (SCRUM-2198 comentario 25399)
    quitar: 'Quitar {nombre}', // APROBADO por el orquestador por delegación del fundador el 29-dic-2026 (SCRUM-2198 comentario 25399)
    sinIva: 'Sin IVA', // APROBADO por el orquestador por delegación del fundador el 29-dic-2026 (SCRUM-2198 comentario 25399)
    iva: 'IVA', // APROBADO por el orquestador por delegación del fundador el 29-dic-2026 (SCRUM-2198 comentario 25399)
    total: 'Total', // APROBADO por el orquestador por delegación del fundador el 29-dic-2026 (SCRUM-2198 comentario 25399)
    emitirUna: 'Emitir 1 factura', // APROBADO por el orquestador por delegación del fundador el 29-dic-2026 (SCRUM-2198 comentario 25399)
    emitirVarias: 'Emitir {n} facturas', // APROBADO por el orquestador por delegación del fundador el 29-dic-2026 (SCRUM-2198 comentario 25399)
    resultado: 'Factura', // APROBADO por el orquestador por delegación del fundador el 29-dic-2026 (SCRUM-2198 comentario 25399)

    vaPor: 'Emitiendo la {i} de {n}', // APROBADO por el orquestador por delegación del fundador el 29-dic-2026 (SCRUM-2198 comentario 25399)
    parar: 'Parar', // APROBADO por el orquestador por delegación del fundador el 29-dic-2026 (SCRUM-2198 comentario 25399)
    parando: 'Se para al acabar esta', // APROBADO por el orquestador por delegación del fundador el 29-dic-2026 (SCRUM-2198 comentario 25399)
    enCola: 'Sin emitir', // APROBADO por el orquestador por delegación del fundador el 29-dic-2026 (SCRUM-2198 comentario 25399)
    emitiendo: 'Emitiendo…', // APROBADO por el orquestador por delegación del fundador el 29-dic-2026 (SCRUM-2198 comentario 25399)
    mirando: 'Mirando si ha salido…', // APROBADO por el orquestador por delegación del fundador el 29-dic-2026 (SCRUM-2198 comentario 25399)
    emitida: 'Emitida', // APROBADO por el orquestador por delegación del fundador el 29-dic-2026 (SCRUM-2198 comentario 25399)
    yaEstaba: 'Ya estaba facturada', // APROBADO por el orquestador por delegación del fundador el 29-dic-2026 (SCRUM-2198 comentario 25399)
    noEmitida: 'No emitida', // APROBADO por el orquestador por delegación del fundador el 29-dic-2026 (SCRUM-2198 comentario 25399)
    noConsta: 'No consta que haya salido', // APROBADO por el orquestador por delegación del fundador el 29-dic-2026 (SCRUM-2198 comentario 25399)
    noConstaAyuda: 'Algo falló al emitirla. Si la repites y ya estaba emitida, no se hace otra.', // APROBADO por el orquestador por delegación del fundador el 29-dic-2026 (SCRUM-2198 comentario 25399)
    noSeSabe: 'No se sabe si ha salido', // APROBADO por el orquestador por delegación del fundador el 29-dic-2026 (SCRUM-2198 comentario 25399)
    noSeSabeAyuda: 'Algo falló al emitirla. Míralo antes de seguir.', // APROBADO por el orquestador por delegación del fundador el 29-dic-2026 (SCRUM-2198 comentario 25399)
    mirar: 'Mirar si ha salido', // APROBADO por el orquestador por delegación del fundador el 29-dic-2026 (SCRUM-2198 comentario 25399)
    repetir: 'Volver a intentarlo', // APROBADO por el orquestador por delegación del fundador el 29-dic-2026 (SCRUM-2198 comentario 25399)
    seguirUna: 'Emitir la que falta', // APROBADO por el orquestador por delegación del fundador el 29-dic-2026 (SCRUM-2198 comentario 25399)
    seguirVarias: 'Emitir las {n} que faltan', // APROBADO por el orquestador por delegación del fundador el 29-dic-2026 (SCRUM-2198 comentario 25399)
    unaEmitida: '1 emitida', // APROBADO por el orquestador por delegación del fundador el 29-dic-2026 (SCRUM-2198 comentario 25399)
    variasEmitidas: '{n} emitidas', // APROBADO por el orquestador por delegación del fundador el 29-dic-2026 (SCRUM-2198 comentario 25399)
    unaNo: '1 no emitida', // APROBADO por el orquestador por delegación del fundador el 29-dic-2026 (SCRUM-2198 comentario 25399)
    variasNo: '{n} no emitidas', // APROBADO por el orquestador por delegación del fundador el 29-dic-2026 (SCRUM-2198 comentario 25399)
    unaDuda: '1 sin saber si ha salido', // APROBADO por el orquestador por delegación del fundador el 29-dic-2026 (SCRUM-2198 comentario 25399)
    variasDudas: '{n} sin saber si han salido', // APROBADO por el orquestador por delegación del fundador el 29-dic-2026 (SCRUM-2198 comentario 25399)
    pendientes: '{n} sin emitir', // APROBADO por el orquestador por delegación del fundador el 29-dic-2026 (SCRUM-2198 comentario 25399)
    salisteAMedias: 'Has salido y no se emiten más. Quedan {n} sin emitir.', // APROBADO por el orquestador por delegación del fundador el 29-dic-2026 (SCRUM-2198 comentario 25399)
    generico: 'No se ha podido emitir.', // APROBADO por el orquestador por delegación del fundador el 29-dic-2026 (SCRUM-2198 comentario 25399)
    unaYa: '1 ya estaba facturada', // APROBADO por el orquestador por delegación del fundador el 29-dic-2026 (SCRUM-2198 comentario 25399)
    variasYa: '{n} ya estaban facturadas', // APROBADO por el orquestador por delegación del fundador el 29-dic-2026 (SCRUM-2198 comentario 25399)
    salisteEnDuda: 'Has salido sin saber si la última factura ha salido. Mira cómo está antes de repetirla.', // APROBADO por el orquestador por delegación del fundador el 29-dic-2026 (SCRUM-2198 comentario 25399)
    salisteSinSalir: 'Has salido y la última factura no se ha emitido.', // APROBADO por el orquestador por delegación del fundador el 29-dic-2026 (SCRUM-2198 comentario 25399)
  };

  // Ficha: docs/microcopy/2026-12-28-SCRUM-2198-factura-de-la-cuota.md. El servidor contesta con estos códigos.
  const MOTIVOS = {
    sin_cuota: 'Esta instalación no tiene cuota.', // APROBADO por el orquestador por delegación del fundador el 28-dic-2026 (SCRUM-2198 comentario 25384)
    falta_primer_dia: 'Falta decir desde cuándo se cobra. Sin esa fecha no se puede facturar.', // APROBADO por el orquestador por delegación del fundador el 28-dic-2026 (SCRUM-2198 comentario 25384)
    cuota_cambiada: 'La cuota ha cambiado mientras la mirabas y no se ha hecho ninguna factura. Mira cómo está ahora.', // APROBADO por el orquestador por delegación del fundador el 28-dic-2026 (SCRUM-2198 comentario 25384)
    aun_no: 'Este periodo todavía no toca. Se podrá facturar desde el {fecha}.', // APROBADO por el orquestador por delegación del fundador el 28-dic-2026 (SCRUM-2198 comentario 25384)
    esperando_revision: 'Falta hacer la revisión de este periodo.', // APROBADO por el orquestador por delegación del fundador el 28-dic-2026 (SCRUM-2198 comentario 25384)
    sin_plan_de_revision: 'Esta cuota se factura después de la revisión, y la instalación no tiene ninguna programada.', // APROBADO por el orquestador por delegación del fundador el 28-dic-2026 (SCRUM-2198 comentario 25384)
    baja: 'Este periodo empieza después de la baja.', // APROBADO por el orquestador por delegación del fundador el 28-dic-2026 (SCRUM-2198 comentario 25384)
    fuera_de_yaqu: 'Este periodo está marcado como facturado fuera de YaQu.', // APROBADO por el orquestador por delegación del fundador el 28-dic-2026 (SCRUM-2198 comentario 25384)
    no_se_cobra: 'Este periodo está marcado como que no se cobra.', // APROBADO por el orquestador por delegación del fundador el 28-dic-2026 (SCRUM-2198 comentario 25384)
    de_otro_ritmo: 'Este periodo es de antes de cambiar cada cuánto se cobra, y YaQu no guarda qué precio tenía. Haz una factura aparte y márcalo como facturado fuera de YaQu.', // APROBADO por el orquestador por delegación del fundador el 28-dic-2026 (SCRUM-2198 comentario 25392)
    factura_sin_lineas: 'La cuota suma cero: no hay nada que facturar.', // APROBADO por el orquestador por delegación del fundador el 28-dic-2026 (SCRUM-2198 comentario 25384)
  };

  const ESTADOS = ['toca', 'falta_algo', 'esperando_revision', 'aun_no'];
  const CORTOS = {
    sin_plan_de_revision: TEXTOS.sinPlan, de_otro_ritmo: TEXTOS.otroRitmo, falta_primer_dia: TEXTOS.sinPrimerDia,
    periodo_ya_facturado: TEXTOS.yaEstaba, facturado: TEXTOS.yaEstaba, baja: MOTIVOS.baja, factura_sin_lineas: TEXTOS.sumaCero, tipo_iva_no_emitible: TEXTOS.malIva, causa_linea_no_emitible: TEXTOS.malIva,
  };
  const CIERRES = { fuera_de_yaqu: TEXTOS.fuera, no_se_cobra: TEXTOS.noSeCobra };
  /** Lo que hay que arreglar en la cuota, sea cual sea el periodo. */
  const DE_LA_CUOTA = ['falta_primer_dia', 'factura_sin_lineas', 'tipo_iva_no_emitible', 'causa_linea_no_emitible'];
  /** Los 409 que hablan de UNA cuota y dejan seguir con las demás. Con cualquier otra respuesta la serie se para. */
  const DE_UNA_SOLA = [...DE_LA_CUOTA, 'sin_cuota', 'cuota_cambiada', 'periodo_no_facturable', 'periodo_ya_facturado'];
  const DE_LA_EMPRESA = ['facturacion_no_disponible', 'sii_declarado', 'sii_no_consta'];

  /** Por qué no puede facturar NADIE de esta empresa, con las frases que ya dicen las demás facturas. */
  const porQueNinguna = (codigo) => AVISO_SII_SIN_EMISION[codigo] || COPY_FACTURACION_NO_DISPONIBLE;
  /** Sin respuesta, o un fallo del servidor que no dice qué pasó: puede haber salido y puede que no. */
  const noSeSabe = (err) => !err || !err.status || (err.status >= 500 && !window.mensajeParaPersona(err, ''));
  /** Lo ya marcado no se elige, ni una a una ni con todas. */
  const sePuedeElegir = (c) => c.estado === 'toca' && !c.marcada;
  const alDiaSiguiente = (ymd) => new Date(Date.parse(ymd) + 864e5).toISOString().slice(0, 10);
  const centimos = (texto) => Math.round(Number(texto) * 100);

  /** `piezas`: las de `mantenimientosView.js`. Lo elegido vive aquí, y dura lo que dure abierta esa pantalla. */
  window.cuotasPorFacturar = function (piezas) {
    const { listaConFiltros, tabla, celda, boton, vacio, acciones, poner, enDia, cuantoFalta, clienteYPoblacion, enfocar, abrirInstalacion, irARepaso, volver, rotulos } = piezas;
    const elegidas = new Map(); // id de la instalación → su cuota, como se vio
    let bloqueo = null;
    let moneda = 'EUR';
    let repaso = null; // la pantalla del repaso, para que «atrás» y «adelante» la encuentren como estaba

    const euros = (n) => window.fmtMoneyEs(n, moneda);
    const suma = (cuotas, que) => cuotas.reduce((s, c) => s + centimos(c.amount[que]), 0) / 100;
    /** Del mismo día al mismo día, como lo dice la línea de la factura. */
    const elPeriodo = (c) => poner(TEXTOS.delAl, { desde: enDia(c.periodStart), hasta: enDia(alDiaSiguiente(c.periodEnd)) });
    const mismoPeriodo = (r, c) => r.periods.find((p) => p.periodStart === c.periodStart && p.periodEnd === c.periodEnd);

    function fraseDe(err, respaldo) {
      const datos = (err && err.data) || {};
      const codigo = err && err.code === 'periodo_no_facturable' ? datos.details && datos.details.state : err && err.code;
      if (DE_LA_EMPRESA.includes(codigo)) return porQueNinguna(codigo);
      if (MOTIVOS[codigo]) return poner(MOTIVOS[codigo], { fecha: enDia(datos.details && datos.details.dueOn) });
      return CORTOS[codigo] || respaldo;
    }
    const avisoDeBloqueo = () => {
      const caja = createElement('div', 'alert warning cuotas-aviso');
      caja.append(createElement('strong', '', porQueNinguna(bloqueo)), ' ', createElement('span', '', TEXTOS.mientrasTanto));
      return caja;
    };

    // ── 1 · LA LISTA ───────────────────────────────────────────────────────────────────────────────────────────────
    function pintarLista(zona) {
      const barra = createElement('div', 'cuotas-barra');
      const alCambiar = []; // las casillas que se ven, para ponerse al día

      function pintarBarra() {
        const n = elegidas.size;
        barra.hidden = !n;
        alCambiar.forEach((f) => f());
        if (!n) { barra.replaceChildren(); return; }
        const dice = createElement('p', 'cuotas-barra__dice');
        dice.setAttribute('role', 'status');
        dice.append(createElement('span', '', n === 1 ? TEXTOS.unaElegida : poner(TEXTOS.variasElegidas, { n })),
          createElement('strong', 'cuotas-barra__total', euros(suma([...elegidas.values()], 'total'))));
        barra.replaceChildren(dice,
          boton('ninguna', createElement('button', 'btn btn-ghost', TEXTOS.ningunaElegida), () => { elegidas.clear(); pintarBarra(); }),
          boton('repasar', createElement('button', 'btn btn-primary', TEXTOS.repasar), () => { repaso = null; irARepaso(); }));
      }

      const lista = listaConFiltros(zona, {
        clave: 'cuotas',
        leer: (que) => apiRequest('/admin/maintenance/cuotas?' + que),
        ver: (n) => (n === 1 ? TEXTOS.verUna : poner(TEXTOS.verVarias, { n })),
        cifras,
        ordenes: rotulos.ordenes,
        nada: TEXTOS.nada,
        error: TEXTOS.error,
        vacia: () => { elegidas.clear(); pintarBarra(); return vacio(TEXTOS.vacia, TEXTOS.vaciaAyuda); },
        pintarLista(caja, r) {
          bloqueo = r.blockedBy;
          moneda = r.currency || 'EUR';
          alCambiar.length = 0;
          const seVen = [];
          if (bloqueo) caja.appendChild(avisoDeBloqueo());
          const todas = createElement('input', '');
          todas.type = 'checkbox';
          todas.dataset.mant = 'todas';
          const suTexto = createElement('span', '');
          const rotulo = createElement('label', 'mant-casilla cuotas-todas');
          rotulo.append(todas, suTexto);
          todas.addEventListener('change', () => {
            seVen.filter(sePuedeElegir).forEach((c) => { if (todas.checked) elegidas.set(c.id, c); else elegidas.delete(c.id); });
            pintarBarra();
          });
          alCambiar.push(() => {
            const tocan = seVen.filter(sePuedeElegir);
            const puestas = tocan.filter((c) => elegidas.has(c.id)).length;
            rotulo.hidden = !tocan.length;
            suTexto.textContent = poner(TEXTOS.elegirTodas, { n: tocan.length });
            todas.checked = puestas > 0 && puestas === tocan.length;
            todas.indeterminate = puestas > 0 && puestas < tocan.length;
          });
          const { t, cuerpo } = tabla([['cuotas-th-casilla', rotulos.elegir, true], ['', rotulos.instalacionYCliente], ['mant-th-poblacion', rotulos.poblacion],
            ['cuotas-th-periodo', TEXTOS.periodo], ['cuotas-th-estado', rotulos.estado], ['cuotas-th-importe', TEXTOS.importe], ['cuotas-th-accion', rotulos.accion, true]]);
          t.classList.add('mant-tabla--cuotas');
          const anadir = (de) => {
            de.cuotas.forEach((c) => {
              // Lo elegido se pone al día con lo que se ve ahora; si ya no toca, deja de estar elegido.
              if (elegidas.has(c.id)) { if (c.estado === 'toca') elegidas.set(c.id, c); else elegidas.delete(c.id); }
              seVen.push(c);
              cuerpo.appendChild(filaDeCuota(c, de.hoy, alCambiar, pintarBarra));
            });
            pintarBarra();
          };
          anadir(r);
          caja.append(rotulo, t);
          return anadir;
        },
      });
      zona.appendChild(barra);
      pintarBarra();
      return lista;
    }

    /** Cuántas hay de cada con los demás filtros. Al pulsar una se ven solo esas, como en «Lo que vence». */
    function cifras(r, soloEstado, puestos) {
      const caja = createElement('div', 'mant-cuentas');
      [['toca', TEXTOS.cuantasTocan], ['falta_algo', TEXTOS.cuantasFaltan], ['esperando_revision', TEXTOS.cuantasEsperan], ['aun_no', TEXTOS.cuantasAunNo]].forEach(([k, texto]) => {
        const o = ((r.opciones && r.opciones.estado) || []).find((x) => x.valor === k);
        const n = o ? o.n : 0;
        const puesta = puestos.has(k);
        if (!n && !puesta && k === 'falta_algo') return;
        const b = boton('estado', createElement('button', `mant-cifra mant-cifra--${k}` + (n ? '' : ' mant-cifra--cero') + (puestos.size && !puesta ? ' mant-cifra--apagada' : ''), poner(texto, { n })), () => soloEstado(k));
        b.dataset.estado = k;
        b.setAttribute('aria-pressed', String(puesta));
        caja.appendChild(b);
      });
      return caja;
    }

    function filaDeCuota(c, hoy, alCambiar, pintarBarra) {
      const fila = createElement('tr', 'mant-tr');
      fila.dataset.instalacion = String(c.id);
      const abre = boton('abrir', createElement('button', 'mant-abre', c.name), () => abrirInstalacion(c.id));
      abre.title = [c.name, c.customerName, c.city, c.contractRef].filter(Boolean).join(' · ');
      const hueco = celda('cuotas-td-casilla');
      const estado = celda('cuotas-td-estado');
      const accion = celda('mant-td-accion');
      const importe = celda('cuotas-td-importe');
      const casilla = createElement('input', '');
      casilla.type = 'checkbox';
      casilla.dataset.mant = 'elegir';
      casilla.setAttribute('aria-label', poner(TEXTOS.elegir, { nombre: [c.name, c.customerName].filter(Boolean).join(', ') }));
      casilla.addEventListener('change', () => { if (casilla.checked) elegidas.set(c.id, c); else elegidas.delete(c.id); pintarBarra(); });
      const suCasilla = createElement('label', 'mant-casilla cuotas-casilla');
      suCasilla.appendChild(casilla);
      alCambiar.push(() => { casilla.checked = elegidas.has(c.id); fila.classList.toggle('cuotas-tr--elegida', casilla.checked); });

      function pintar() {
        const marcado = c.marcada;
        importe.textContent = euros(c.amount.total);
        hueco.replaceChildren(...(sePuedeElegir(c) ? [suCasilla] : []));
        const debajo = c.estado === 'toca' ? cuantoFalta(c.dueOn, hoy) : c.estado === 'aun_no' ? poner(TEXTOS.desdeEl, { fecha: enDia(c.dueOn) }) : '';
        const mas = c.alsoDue ? (c.alsoDue === 1 ? TEXTOS.unoMas : poner(TEXTOS.variosMas, { n: c.alsoDue })) : '';
        estado.replaceChildren(createElement('span', 'cuotas-estado cuotas-estado--' + (marcado ? 'cerrada' : c.estado), marcado ? CIERRES[marcado] : CORTOS[c.state] || TEXTOS[c.estado]),
          ...(marcado || !(debajo || mas) ? [] : [createElement('span', 'mant-segunda', [debajo, mas].filter(Boolean).join(' · '))]));
        accion.replaceChildren();
        if (marcado) accion.appendChild(conNombre(boton('deshacer', createElement('button', 'mant-crear', TEXTOS.deshacer), (b) => { b.disabled = true; deshacer().then((bien) => { b.disabled = false; if (bien) alBoton(); }); })));
        else if (c.periodStart && !['aun_no', 'cerrada'].includes(c.estado)) accion.appendChild(conNombre(boton('marcar', createElement('button', 'mant-crear', TEXTOS.marcar), abrirMarcar)));
      }
      const conNombre = (b) => { b.setAttribute('aria-label', `${b.textContent}: ${c.name}`); return b; };

      /** «Facturado fuera», «no se cobra» o deshacerlo (`null`). Se queda en su sitio: la lista no se recarga. Devuelve si se guardó. */
      const cerrar = (closedAs) => apiRequest(`/admin/maintenance/instalaciones/${c.id}/cuota/periodos`, { method: 'PUT', body: JSON.stringify({ periodStart: c.periodStart, periodEnd: c.periodEnd, closedAs }) })
        // Repetirlo no cambia nada, así que si se cortó se mira cómo ha quedado.
        .catch((err) => { if (!(err && err.handled) && noSeSabe(err)) return apiRequest(`/admin/maintenance/instalaciones/${c.id}/cuota/periodos`); throw err; })
        .then((r) => {
          ponerAlDia(r);
          if (c.marcada !== closedAs) throw new Error('no se ha guardado');
          return true;
        }).catch(noSeGuardo);
      const noSeGuardo = (err) => {
        if (!(err && err.handled)) window.showToast(fraseDe(err, rotulos.noGuardado(err)), 'error');
        return false;
      };
      /** Quita SU marca. Antes se vuelve a mirar: si entretanto otra persona la ha cambiado, no se toca y se enseña lo que hay. */
      const deshacer = () => apiRequest(`/admin/maintenance/instalaciones/${c.id}/cuota/periodos`).then((r) => {
        const era = c.marcada;
        ponerAlDia(r);
        return c.marcada === era ? cerrar(null) : true;
      }).catch(noSeGuardo);

      /** La fila, con lo que acaba de contestar el servidor de esta cuota: importe, versión y cómo está su periodo. */
      function ponerAlDia(r) {
        const p = mismoPeriodo(r, c);
        if (!p) throw Object.assign(new Error('ese periodo ya no está'), { code: 'cuota_cambiada', status: 409 });
        c.marcada = CIERRES[p.state] ? p.state : null;
        if (r.amount) c.amount = r.amount;
        c.updatedAt = r.updatedAt;
        c.alsoDue = r.periods.filter((x) => x.state === 'toca' && x !== p).length;
        if (!c.marcada) {
          // Si lo que impide facturar es de la empresa, el servidor no llega a mirar la cuota: vale lo que ya se sabía de ella.
          const falta = DE_LA_CUOTA.includes(r.blockedBy) ? r.blockedBy : r.blockedBy && DE_LA_CUOTA.includes(c.state) ? c.state : null;
          c.state = falta || p.state;
          c.dueOn = p.dueOn;
          c.estado = ['facturado', 'baja'].includes(p.state) ? 'cerrada' : ESTADOS.includes(c.state) ? c.state : 'falta_algo';
          if (c.estado === 'cerrada') c.state = p.state;
        }
        if (!sePuedeElegir(c)) elegidas.delete(c.id);
        pintar();
        pintarBarra();
      }
      const alBoton = () => enfocar(accion.querySelector('button') || abre);

      function abrirMarcar(b) {
        b.disabled = true;
        const caja = createElement('div', 'cuotas-marcar');
        let quitarHueco;
        const cancelar = () => { quitarHueco(); b.disabled = false; b.focus(); };
        const motivo = MOTIVOS[c.state] && c.estado === 'falta_algo' ? createElement('p', 'cuotas-marcar__motivo', MOTIVOS[c.state]) : null;
        const poniendo = (closedAs) => () => window.congelarMientrasGuarda(caja, () => cerrar(closedAs)).then((bien) => { if (bien) { quitarHueco(); alBoton(); } });
        const fuera = boton('fuera', createElement('button', 'btn btn-secondary', TEXTOS.fuera), poniendo('fuera_de_yaqu'));
        caja.append(...[motivo, createElement('p', 'mant-ayuda', TEXTOS.marcarAyuda), acciones(
          fuera, boton('no-se-cobra', createElement('button', 'btn btn-secondary', TEXTOS.noSeCobra), poniendo('no_se_cobra')),
          boton('cancelar-marcar', createElement('button', 'btn btn-ghost', rotulos.cancelar), cancelar))].filter(Boolean));
        if (window.innerWidth <= 640) {
          quitarHueco = window.hojaInferior({ titulo: TEXTOS.marcar, debajo: [c.name, elPeriodo(c)].join(' · '), contenido: [caja], alCerrar: cancelar }).cerrar;
        } else {
          const debajo = createElement('tr', 'mant-tr-alta');
          const suCelda = celda('mant-td-alta', caja);
          suCelda.colSpan = 7;
          debajo.appendChild(suCelda);
          fila.after(debajo);
          quitarHueco = () => debajo.remove();
        }
        enfocar(fuera);
      }

      pintar();
      fila.append(hueco, celda('mant-td-quien', abre, clienteYPoblacion(c.customerName, c.city)), celda('mant-td-poblacion', c.city || ''),
        celda('cuotas-td-periodo', c.periodStart ? elPeriodo(c) : ''), estado, importe, accion);
      return fila;
    }

    // ── 2 · EL REPASO Y LA EMISIÓN ─────────────────────────────────────────────────────────────────────────────────
    /** La pantalla del repaso, o `null` si no hay nada que repasar (al recargar se pierde lo elegido). */
    function elRepaso() {
      // Solo se conserva el que ya ha empezado, por lo que dice de cada una. Si no, se rehace con lo elegido ahora.
      if (repaso && repaso.empezado()) { repaso.parar(); return repaso.nodo; }
      repaso = null;
      if (!elegidas.size) return null;
      repaso = nuevoRepaso([...elegidas.values()].map((c) => ({ ...c, paso: 'cola', dice: '', factura: null, repetir: false })));
      return repaso.nodo;
    }

    function nuevoRepaso(filas) {
      const nodo = createElement('div', 'cuotas-repaso');
      const irse = boton('volver', createElement('button', 'btn btn-ghost mant-volver', rotulos.volver), () => { repaso = null; volver(); });
      const titulo = createElement('h2', 'mant-ficha-titulo', TEXTOS.titulo);
      const caja = createElement('section', 'data-card mant-caja');
      const { t, cuerpo } = tabla([['', rotulos.instalacionYCliente], ['cuotas-th-periodo', TEXTOS.periodo], ['cuotas-th-importe', TEXTOS.importe], ['cuotas-th-resultado', TEXTOS.resultado]]);
      t.classList.add('mant-tabla--cuotas', 'mant-tabla--repaso');
      const marcha = createElement('div', 'cuotas-marcha');
      const pie = createElement('div', 'cuotas-pie');
      caja.append(t);
      const queVaAPasar = createElement('p', 'mant-ayuda', TEXTOS.queVaAPasar);
      nodo.append(irse, titulo, queVaAPasar);
      if (bloqueo) nodo.appendChild(avisoDeBloqueo());
      nodo.append(marcha, caja, pie);

      let emitiendo = false;
      let hayQueParar = false;
      let empezado = false;
      const de = (paso) => filas.filter((f) => f.paso === paso);

      const celdas = new Map(filas.map((f) => {
        const tr = createElement('tr', 'mant-tr');
        const resultado = celda('cuotas-td-resultado');
        const quien = createElement('span', 'cuotas-nombre', f.name);
        tr.append(celda('mant-td-quien', quien, clienteYPoblacion(f.customerName, f.city)), celda('cuotas-td-periodo', elPeriodo(f)),
          celda('cuotas-td-importe', euros(f.amount.total)), resultado);
        cuerpo.appendChild(tr);
        return [f, { tr, resultado }];
      }));

      function pintarFila(f) {
        const { resultado } = celdas.get(f);
        resultado.replaceChildren();
        if (!empezado) {
          const x = boton('quitar', createElement('button', 'cuota-fila__quitar', '×'), () => {
            const sitio = filas.indexOf(f);
            filas.splice(sitio, 1);
            elegidas.delete(f.id);
            celdas.get(f).tr.remove();
            if (!filas.length) { repaso = null; volver(); return; }
            pintarPie();
            const vecina = celdas.get(filas[Math.min(sitio, filas.length - 1)]);
            enfocar(vecina.resultado.querySelector('button'));
          });
          x.setAttribute('aria-label', poner(TEXTOS.quitar, { nombre: [f.name, f.customerName].filter(Boolean).join(', ') }));
          resultado.appendChild(x);
          return;
        }
        const rotulo = { cola: TEXTOS.enCola, emitiendo: TEXTOS.emitiendo, mirando: TEXTOS.mirando, emitida: TEXTOS.emitida, ya: TEXTOS.yaEstaba, no: TEXTOS.noEmitida, duda: f.repetir ? TEXTOS.noConsta : TEXTOS.noSeSabe }[f.paso];
        resultado.appendChild(createElement('span', 'cuotas-paso cuotas-paso--' + f.paso, rotulo));
        if (f.factura) {
          // Mientras se emiten las demás no lleva a la factura: salir de aquí para la serie.
          resultado.appendChild(emitiendo ? createElement('span', 'cuotas-numero', f.factura.number)
            : boton('ver-factura', createElement('button', 'cuotas-numero cuotas-numero--abre', f.factura.number), () => window.renderAppView('invoice-detail', { invoiceId: f.factura.id })));
        }
        if (f.dice) resultado.appendChild(createElement('span', 'mant-segunda', f.dice));
        if (emitiendo) return;
        if (f.paso === 'duda' && !f.repetir) resultado.appendChild(boton('mirar', createElement('button', 'mant-crear', TEXTOS.mirar), () => seguirCon([f], mirar)));
        else if (f.repetir) resultado.appendChild(boton('repetir', createElement('button', 'mant-crear', TEXTOS.repetir), () => seguirCon([f], emitir)));
      }

      function pintarPie() {
        const suman = empezado ? de('emitida') : filas;
        const dl = createElement('dl', 'cuota-suma');
        [[TEXTOS.sinIva, 'base'], [TEXTOS.iva, 'vat'], [TEXTOS.total, 'total', 'cuota-suma__total']].forEach(([rotulo, que, clase]) => {
          const par = createElement('div', clase || '');
          par.append(createElement('dt', '', rotulo), createElement('dd', '', euros(suma(suman, que))));
          dl.appendChild(par);
        });
        const botones = [];
        const quedan = de('cola').length;
        if (!empezado) {
          const b = boton('emitir', createElement('button', 'btn btn-primary', quedan === 1 ? TEXTOS.emitirUna : poner(TEXTOS.emitirVarias, { n: quedan })), () => seguirCon(de('cola'), emitir));
          b.disabled = Boolean(bloqueo);
          botones.push(b);
        } else if (!emitiendo && quedan) {
          botones.push(boton('seguir', createElement('button', 'btn btn-primary', quedan === 1 ? TEXTOS.seguirUna : poner(TEXTOS.seguirVarias, { n: quedan })), () => seguirCon(de('cola'), emitir)));
        }
        pie.replaceChildren(dl, acciones(...botones));
        // En el resumen, lo que suma es lo emitido: si no ha salido ninguna no hay total que enseñar.
        dl.hidden = empezado && !suman.length;
      }

      // Por cuál va, mientras va; al acabar, en qué ha quedado. Se crea una vez: quien está en «Parar» no pierde el sitio entre dos.
      const dice = createElement('p', 'cuotas-marcha__dice');
      dice.setAttribute('role', 'status');
      const pista = createElement('div', 'progress');
      pista.setAttribute('aria-hidden', 'true'); // lo mismo que dice la frase
      const lleno = createElement('div', 'progress-fill');
      pista.appendChild(lleno);
      const elParar = boton('parar', createElement('button', 'btn btn-secondary', TEXTOS.parar), () => { hayQueParar = true; elParar.disabled = true; elParar.textContent = TEXTOS.parando; });

      function abrirMarcha(n) {
        elParar.disabled = false;
        elParar.textContent = TEXTOS.parar;
        marcha.replaceChildren(dice, pista, ...(n > 1 ? [elParar] : []));
      }
      function vaPor(i, n) {
        dice.textContent = poner(TEXTOS.vaPor, { i, n });
        lleno.style.width = Math.round(((i - 1) / n) * 100) + '%';
      }
      function cerrarMarcha() {
        marcha.replaceChildren(dice);
        const cuantas = (paso, una, varias) => { const k = de(paso).length; return k ? (k === 1 ? una : poner(varias, { n: k })) : ''; };
        dice.textContent = [cuantas('emitida', TEXTOS.unaEmitida, TEXTOS.variasEmitidas), cuantas('ya', TEXTOS.unaYa, TEXTOS.variasYa), cuantas('no', TEXTOS.unaNo, TEXTOS.variasNo), cuantas('duda', TEXTOS.unaDuda, TEXTOS.variasDudas),
          cuantas('cola', poner(TEXTOS.pendientes, { n: 1 }), TEXTOS.pendientes)].filter(Boolean).join(' · ');
      }

      const salio = (f, factura, paso) => Object.assign(f, { paso, factura, dice: '', repetir: false });
      const noSalio = (f, dice, repetir) => Object.assign(f, { paso: 'no', dice, repetir });

      /** Emite UNA. Devuelve si se puede seguir con la siguiente. */
      async function emitir(f) {
        f.paso = 'emitiendo';
        pintarFila(f);
        try {
          const r = await apiRequest(`/admin/maintenance/instalaciones/${f.id}/cuota/facturar`, {
            method: 'POST', body: JSON.stringify({ periodStart: f.periodStart, periodEnd: f.periodEnd, total: f.amount.total, updatedAt: f.updatedAt }),
          });
          salio(f, r.factura, 'emitida');
          return true;
        } catch (err) {
          if (err && err.handled) { noSalio(f, '', true); return false; } // la prueba ha caducado: ya lo ha dicho la casa
          if (noSeSabe(err)) { await mirar(f); return false; }
          const ya = err.code === 'periodo_ya_facturado' && err.data.details && err.data.details.invoice;
          if (ya) { salio(f, ya, 'ya'); return true; }
          const soloEsta = err.status === 409 && DE_UNA_SOLA.includes(err.code);
          noSalio(f, fraseDe(err, window.mensajeParaPersona(err, TEXTOS.generico)), !soloEsta);
          return soloEsta;
        }
      }
      /** No se sabe si salió: se lee cómo está su periodo. Solo entonces, y si no consta, se ofrece repetirla. */
      async function mirar(f) {
        f.paso = 'mirando';
        pintarFila(f);
        try {
          const p = mismoPeriodo(await apiRequest(`/admin/maintenance/instalaciones/${f.id}/cuota/periodos`), f);
          if (p && p.invoice) salio(f, p.invoice, 'emitida');
          else if (p && p.state === 'toca') Object.assign(f, { paso: 'duda', dice: TEXTOS.noConstaAyuda, repetir: true });
          else noSalio(f, fraseDe({ code: 'periodo_no_facturable', data: { details: p } }, MOTIVOS.cuota_cambiada), false);
        } catch (_e) { Object.assign(f, { paso: 'duda', dice: TEXTOS.noSeSabeAyuda, repetir: false }); }
        return false;
      }

      /** De una en una. Se para si se pide, si se sale de la pantalla o si una no se sabe cómo ha quedado. */
      async function seguirCon(cuales, hacer) {
        if (emitiendo) return;
        emitiendo = true;
        empezado = true;
        hayQueParar = false;
        irse.disabled = true;
        titulo.textContent = TEXTOS.tituloDespues;
        queVaAPasar.hidden = true;
        filas.forEach(pintarFila);
        pintarPie();
        abrirMarcha(cuales.length);
        let ultima = null;
        for (let i = 0; i < cuales.length; i++) {
          if (hayQueParar || !nodo.isConnected) break;
          vaPor(i + 1, cuales.length);
          if (i === 0) enfocar(marcha.querySelector('button') || titulo);
          const f = cuales[i];
          ultima = f;
          elegidas.delete(f.id); // intentada: no se queda elegida en la lista
          const sigue = await hacer(f);
          pintarFila(f);
          if (!sigue) break;
        }
        emitiendo = false;
        irse.disabled = false;
        filas.forEach(pintarFila);
        pintarPie();
        cerrarMarcha();
        // Al resumen, y no a «Emitir las que faltan»: quien acaba de parar con el teclado la pondría en marcha otra vez.
        if (nodo.isConnected) { enfocar(dice); return; }
        const quedan = de('cola').length;
        const avisos = [ultima.paso === 'duda' && TEXTOS.salisteEnDuda, ultima.paso === 'no' && TEXTOS.salisteSinSalir, quedan && poner(TEXTOS.salisteAMedias, { n: quedan })].filter(Boolean);
        if (avisos.length) window.showToast(avisos.join(' '), 'warn');
      }

      filas.forEach(pintarFila);
      pintarPie();
      return { nodo, empezado: () => empezado, parar: () => { hayQueParar = true; } };
    }

    return { pintarLista, elRepaso };
  };
  window.cuotasPorFacturar.textos = TEXTOS;
  /** Los nombres de los estados, para el filtro. */
  window.cuotasPorFacturar.estados = Object.fromEntries(ESTADOS.map((k) => [k, TEXTOS[k]]));
})();
