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
    toca: 'Por facturar', // [PENDIENTE microcopy oficial]
    esperando_revision: 'Falta la revisión', // [PENDIENTE microcopy oficial]
    aun_no: 'Aún no toca', // [PENDIENTE microcopy oficial]
    falta_algo: 'Hay que arreglar algo', // [PENDIENTE microcopy oficial]
    cuantasTocan: '{n} por facturar', // [PENDIENTE microcopy oficial]
    cuantasEsperan: '{n} sin revisión', // [PENDIENTE microcopy oficial]
    cuantasFaltan: '{n} por arreglar', // [PENDIENTE microcopy oficial]
    cuantasAunNo: '{n} aún no', // [PENDIENTE microcopy oficial]
    verUna: 'Ver 1 cuota', // [PENDIENTE microcopy oficial]
    verVarias: 'Ver {n} cuotas', // [PENDIENTE microcopy oficial]
    nada: 'Ninguna cuota con estos filtros', // [PENDIENTE microcopy oficial]
    vacia: 'No hay ninguna cuota pendiente', // [PENDIENTE microcopy oficial]
    vaciaAyuda: 'La cuota se apunta en la ficha de cada instalación. Cuando toque facturarla, saldrá aquí.', // [PENDIENTE microcopy oficial]
    error: 'No se han podido cargar las cuotas.', // [PENDIENTE microcopy oficial]
    mientrasTanto: 'Mientras tanto puedes repasar lo que toca y marcar lo que ya hayas facturado fuera.', // [PENDIENTE microcopy oficial]

    periodo: 'Periodo', // [PENDIENTE microcopy oficial]
    delAl: '{desde} al {hasta}', // [PENDIENTE microcopy oficial]
    importe: 'Total con IVA', // [PENDIENTE microcopy oficial]
    desdeEl: 'Desde el {fecha}', // [PENDIENTE microcopy oficial]
    unoMas: '+1 periodo', // [PENDIENTE microcopy oficial]
    variosMas: '+{n} periodos', // [PENDIENTE microcopy oficial]
    sinPrimerDia: 'Falta desde cuándo se cobra', // [PENDIENTE microcopy oficial]
    sumaCero: 'La cuota suma cero', // [PENDIENTE microcopy oficial]
    malIva: 'Revisa el IVA de la cuota', // [PENDIENTE microcopy oficial]
    otroRitmo: 'De antes de cambiar cada cuánto se cobra', // [PENDIENTE microcopy oficial]
    sinPlan: 'Sin ninguna revisión programada', // [PENDIENTE microcopy oficial]

    elegir: 'Elegir {nombre}', // [PENDIENTE microcopy oficial]
    elegirTodas: 'Elegir las {n} por facturar que se ven', // [PENDIENTE microcopy oficial]
    unaElegida: '1 elegida', // [PENDIENTE microcopy oficial]
    variasElegidas: '{n} elegidas', // [PENDIENTE microcopy oficial]
    ningunaElegida: 'No elegir ninguna', // [PENDIENTE microcopy oficial]
    repasar: 'Repasar', // [PENDIENTE microcopy oficial]

    marcar: 'Marcar', // [PENDIENTE microcopy oficial]
    marcarAyuda: 'Si este periodo no se va a facturar con YaQu, di por qué. No se hace ninguna factura y lo puedes deshacer.', // [PENDIENTE microcopy oficial]
    fuera: 'Ya facturado fuera de YaQu', // [PENDIENTE microcopy oficial]
    noSeCobra: 'No se cobra', // [PENDIENTE microcopy oficial]
    deshacer: 'Deshacer', // [PENDIENTE microcopy oficial]

    titulo: 'Repasa antes de emitir', // [PENDIENTE microcopy oficial]
    tituloDespues: 'Facturas de las cuotas', // [PENDIENTE microcopy oficial]
    queVaAPasar: 'Sale una factura por instalación, con fecha de hoy. No se le envía a nadie. Una factura emitida no se puede borrar.', // [PENDIENTE microcopy oficial]
    quitar: 'Quitar {nombre}', // [PENDIENTE microcopy oficial]
    sinIva: 'Sin IVA', // [PENDIENTE microcopy oficial]
    iva: 'IVA', // [PENDIENTE microcopy oficial]
    total: 'Total', // [PENDIENTE microcopy oficial]
    emitirUna: 'Emitir 1 factura', // [PENDIENTE microcopy oficial]
    emitirVarias: 'Emitir {n} facturas', // [PENDIENTE microcopy oficial]
    resultado: 'Factura', // [PENDIENTE microcopy oficial]

    vaPor: 'Emitiendo la {i} de {n}', // [PENDIENTE microcopy oficial]
    parar: 'Parar', // [PENDIENTE microcopy oficial]
    parando: 'Se para al acabar esta', // [PENDIENTE microcopy oficial]
    enCola: 'Sin emitir', // [PENDIENTE microcopy oficial]
    emitiendo: 'Emitiendo…', // [PENDIENTE microcopy oficial]
    mirando: 'Mirando si ha salido…', // [PENDIENTE microcopy oficial]
    emitida: 'Emitida', // [PENDIENTE microcopy oficial]
    yaEstaba: 'Ya estaba facturada', // [PENDIENTE microcopy oficial]
    noEmitida: 'No emitida', // [PENDIENTE microcopy oficial]
    noConsta: 'No consta que haya salido', // [PENDIENTE microcopy oficial]
    noConstaAyuda: 'Se cortó la conexión. Si la repites y ya estaba emitida, no se hace otra.', // [PENDIENTE microcopy oficial]
    noSeSabe: 'No se sabe si ha salido', // [PENDIENTE microcopy oficial]
    noSeSabeAyuda: 'Se cortó la conexión. Míralo antes de seguir.', // [PENDIENTE microcopy oficial]
    mirar: 'Mirar si ha salido', // [PENDIENTE microcopy oficial]
    repetir: 'Volver a intentarlo', // [PENDIENTE microcopy oficial]
    seguirUna: 'Emitir la que falta', // [PENDIENTE microcopy oficial]
    seguirVarias: 'Emitir las {n} que faltan', // [PENDIENTE microcopy oficial]
    unaEmitida: '1 emitida', // [PENDIENTE microcopy oficial]
    variasEmitidas: '{n} emitidas', // [PENDIENTE microcopy oficial]
    unaNo: '1 no emitida', // [PENDIENTE microcopy oficial]
    variasNo: '{n} no emitidas', // [PENDIENTE microcopy oficial]
    unaDuda: '1 sin saber si ha salido', // [PENDIENTE microcopy oficial]
    variasDudas: '{n} sin saber si han salido', // [PENDIENTE microcopy oficial]
    pendientes: '{n} sin emitir', // [PENDIENTE microcopy oficial]
    salisteAMedias: 'Has salido y no se emiten más. Quedan {n} sin emitir.', // [PENDIENTE microcopy oficial]
    generico: 'No se ha podido emitir. Vuelve a intentarlo.', // [PENDIENTE microcopy oficial]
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
    periodo_ya_facturado: TEXTOS.yaEstaba, factura_sin_lineas: TEXTOS.sumaCero, tipo_iva_no_emitible: TEXTOS.malIva, causa_linea_no_emitible: TEXTOS.malIva,
  };
  const CIERRES = { fuera_de_yaqu: TEXTOS.fuera, no_se_cobra: TEXTOS.noSeCobra };
  const DE_LA_EMPRESA = ['facturacion_no_disponible', 'sii_declarado', 'sii_no_consta'];

  /** Por qué no puede facturar NADIE de esta empresa, con las frases que ya dicen las demás facturas. */
  const porQueNinguna = (codigo) => AVISO_SII_SIN_EMISION[codigo] || COPY_FACTURACION_NO_DISPONIBLE;
  /** Sin respuesta, o un fallo del servidor que no dice qué pasó: puede haber salido y puede que no. */
  const noSeSabe = (err) => !err || !err.status || (err.status >= 500 && !window.mensajeParaPersona(err, ''));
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
            seVen.filter((c) => c.estado === 'toca').forEach((c) => { if (todas.checked) elegidas.set(c.id, c); else elegidas.delete(c.id); });
            pintarBarra();
          });
          alCambiar.push(() => {
            const tocan = seVen.filter((c) => c.estado === 'toca');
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
      let marcado = null;
      const casilla = createElement('input', '');
      casilla.type = 'checkbox';
      casilla.dataset.mant = 'elegir';
      casilla.setAttribute('aria-label', poner(TEXTOS.elegir, { nombre: [c.name, c.customerName].filter(Boolean).join(', ') }));
      casilla.addEventListener('change', () => { if (casilla.checked) elegidas.set(c.id, c); else elegidas.delete(c.id); pintarBarra(); });
      const suCasilla = createElement('label', 'mant-casilla cuotas-casilla');
      suCasilla.appendChild(casilla);
      alCambiar.push(() => { casilla.checked = elegidas.has(c.id); fila.classList.toggle('cuotas-tr--elegida', casilla.checked); });

      function pintar() {
        hueco.replaceChildren(...(c.estado === 'toca' ? [suCasilla] : []));
        const debajo = c.estado === 'toca' ? cuantoFalta(c.dueOn, hoy) : c.estado === 'aun_no' ? poner(TEXTOS.desdeEl, { fecha: enDia(c.dueOn) }) : '';
        const mas = c.alsoDue ? (c.alsoDue === 1 ? TEXTOS.unoMas : poner(TEXTOS.variosMas, { n: c.alsoDue })) : '';
        estado.replaceChildren(createElement('span', 'cuotas-estado cuotas-estado--' + (marcado ? 'cerrada' : c.estado), marcado ? CIERRES[marcado] : CORTOS[c.state] || TEXTOS[c.estado]),
          ...(marcado || !(debajo || mas) ? [] : [createElement('span', 'mant-segunda', [debajo, mas].filter(Boolean).join(' · '))]));
        accion.replaceChildren();
        if (marcado) accion.appendChild(conNombre(boton('deshacer', createElement('button', 'mant-crear', TEXTOS.deshacer), (b) => { b.disabled = true; cerrar(null).then((bien) => { b.disabled = false; if (bien) alBoton(); }); })));
        else if (c.periodStart && c.estado !== 'aun_no') accion.appendChild(conNombre(boton('marcar', createElement('button', 'mant-crear', TEXTOS.marcar), abrirMarcar)));
      }
      const conNombre = (b) => { b.setAttribute('aria-label', `${b.textContent}: ${c.name}`); return b; };

      /** «Facturado fuera», «no se cobra» o deshacerlo (`null`). Se queda en su sitio: la lista no se recarga. Devuelve si se guardó. */
      const cerrar = (closedAs) => apiRequest(`/admin/maintenance/instalaciones/${c.id}/cuota/periodos`, { method: 'PUT', body: JSON.stringify({ periodStart: c.periodStart, periodEnd: c.periodEnd, closedAs }) })
        // Repetirlo no cambia nada, así que si se cortó se mira cómo ha quedado.
        .catch((err) => { if (!(err && err.handled) && noSeSabe(err)) return apiRequest(`/admin/maintenance/instalaciones/${c.id}/cuota/periodos`); throw err; })
        .then((r) => {
          const p = mismoPeriodo(r, c);
          const queda = p && CIERRES[p.state] ? p.state : null;
          if (queda !== closedAs) throw new Error('no se ha guardado');
          marcado = queda;
          if (r.amount) c.amount = r.amount;
          c.updatedAt = r.updatedAt;
          if (marcado) elegidas.delete(c.id);
          // Mientras está marcado no se puede elegir; al deshacerlo vuelve a como estaba.
          pintar();
          hueco.hidden = Boolean(marcado);
          casilla.disabled = Boolean(marcado);
          pintarBarra();
          return true;
        }).catch((err) => {
          if (!(err && err.handled)) window.showToast(fraseDe(err, rotulos.noGuardado(err)), 'error');
          return false;
        });
      const alBoton = () => enfocar(accion.querySelector('button'));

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
        celda('cuotas-td-periodo', c.periodStart ? elPeriodo(c) : ''), estado, celda('cuotas-td-importe', euros(c.amount.total)), accion);
      return fila;
    }

    // ── 2 · EL REPASO Y LA EMISIÓN ─────────────────────────────────────────────────────────────────────────────────
    /** La pantalla del repaso, o `null` si no hay nada que repasar (al recargar se pierde lo elegido). */
    function elRepaso() {
      if (repaso) { repaso.parar(); return repaso.nodo; }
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
        const rotulo = { cola: TEXTOS.enCola, emitiendo: TEXTOS.emitiendo, mirando: TEXTOS.mirando, emitida: f.yaEstaba ? TEXTOS.yaEstaba : TEXTOS.emitida, no: TEXTOS.noEmitida, duda: f.repetir ? TEXTOS.noConsta : TEXTOS.noSeSabe }[f.paso];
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

      /** Mientras va, por cuál va y «Parar»; al acabar, en qué ha quedado. */
      function pintarMarcha(i, n) {
        marcha.replaceChildren();
        if (!empezado) return;
        const dice = createElement('p', 'cuotas-marcha__dice');
        dice.setAttribute('role', 'status');
        marcha.appendChild(dice);
        if (emitiendo) {
          dice.textContent = poner(TEXTOS.vaPor, { i, n });
          const pista = createElement('div', 'progress');
          pista.setAttribute('aria-hidden', 'true'); // lo mismo que dice la frase
          const lleno = createElement('div', 'progress-fill');
          lleno.style.width = Math.round(((i - 1) / n) * 100) + '%';
          pista.appendChild(lleno);
          marcha.appendChild(pista);
          if (n > 1) {
            const b = boton('parar', createElement('button', 'btn btn-secondary', hayQueParar ? TEXTOS.parando : TEXTOS.parar), () => { hayQueParar = true; b.disabled = true; b.textContent = TEXTOS.parando; });
            b.disabled = hayQueParar;
            marcha.appendChild(b);
          }
          return;
        }
        const cuantas = (paso, una, varias) => { const k = de(paso).length; return k ? (k === 1 ? una : poner(varias, { n: k })) : ''; };
        dice.textContent = [cuantas('emitida', TEXTOS.unaEmitida, TEXTOS.variasEmitidas), cuantas('no', TEXTOS.unaNo, TEXTOS.variasNo), cuantas('duda', TEXTOS.unaDuda, TEXTOS.variasDudas),
          cuantas('cola', poner(TEXTOS.pendientes, { n: 1 }), TEXTOS.pendientes)].filter(Boolean).join(' · ');
      }

      const salio = (f, factura, yaEstaba) => Object.assign(f, { paso: 'emitida', factura, yaEstaba, dice: '', repetir: false });
      const noSalio = (f, dice, repetir) => Object.assign(f, { paso: 'no', dice, repetir });

      /** Emite UNA. Devuelve si se puede seguir con la siguiente. */
      async function emitir(f) {
        f.paso = 'emitiendo';
        pintarFila(f);
        try {
          const r = await apiRequest(`/admin/maintenance/instalaciones/${f.id}/cuota/facturar`, {
            method: 'POST', body: JSON.stringify({ periodStart: f.periodStart, periodEnd: f.periodEnd, total: f.amount.total, updatedAt: f.updatedAt }),
          });
          salio(f, r.factura, false);
          return true;
        } catch (err) {
          if (err && err.handled) { noSalio(f, '', true); return false; } // sin sesión o sin permiso: ya lo ha dicho la casa
          if (noSeSabe(err)) { await mirar(f); return false; }
          const ya = err.code === 'periodo_ya_facturado' && err.data.details && err.data.details.invoice;
          if (ya) { salio(f, ya, true); return true; }
          noSalio(f, fraseDe(err, window.mensajeParaPersona(err, TEXTOS.generico)), err.status >= 500);
          return !DE_LA_EMPRESA.includes(err.code) && err.status < 500;
        }
      }
      /** No se sabe si salió: se lee cómo está su periodo. Solo entonces, y si no consta, se ofrece repetirla. */
      async function mirar(f) {
        f.paso = 'mirando';
        pintarFila(f);
        try {
          const p = mismoPeriodo(await apiRequest(`/admin/maintenance/instalaciones/${f.id}/cuota/periodos`), f);
          if (p && p.invoice) salio(f, p.invoice, false);
          else if (p && p.state === 'toca') Object.assign(f, { paso: 'duda', dice: TEXTOS.noConstaAyuda, repetir: true });
          else noSalio(f, MOTIVOS.cuota_cambiada, false);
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
        for (let i = 0; i < cuales.length; i++) {
          if (hayQueParar || !nodo.isConnected) break;
          pintarMarcha(i + 1, cuales.length);
          if (i === 0) enfocar(marcha.querySelector('button') || titulo);
          const f = cuales[i];
          elegidas.delete(f.id); // intentada: no se queda elegida en la lista
          const sigue = await hacer(f);
          pintarFila(f);
          if (!sigue) break;
        }
        emitiendo = false;
        irse.disabled = false;
        filas.forEach(pintarFila);
        pintarPie();
        pintarMarcha();
        const quedan = de('cola').length;
        if (nodo.isConnected) enfocar(pie.querySelector('button') || irse);
        else if (quedan) window.showToast(poner(TEXTOS.salisteAMedias, { n: quedan }), 'warn');
      }

      filas.forEach(pintarFila);
      pintarPie();
      return { nodo, titulo, parar: () => { hayQueParar = true; } };
    }

    return { pintarLista, elRepaso };
  };
  window.cuotasPorFacturar.textos = TEXTOS;
  /** Los nombres de los estados, para el filtro. */
  window.cuotasPorFacturar.estados = Object.fromEntries(ESTADOS.map((k) => [k, TEXTOS[k]]));
})();
