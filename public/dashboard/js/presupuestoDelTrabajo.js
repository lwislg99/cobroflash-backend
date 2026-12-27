// public/dashboard/js/presupuestoDelTrabajo.js — SCRUM-1980 Fase 1 (S1, encargo del orquestador)
//
// «PRESUPUESTO DEL TRABAJO»: elegir partes y gastos del trabajo y abrir el presupuesto en BORRADOR.
// Diseño: DISEÑO-1980.md §2 (el flujo) y §3 (qué se puede elegir).
//
// · QUÉ SE PUEDE ELEGIR lo decide el SERVIDOR (`GET /admin/jobs/:id/facturable`,
//   `facturableDelTrabajo.ts`): esta pantalla solo pinta su veredicto (canon SCRUM-831). Una fila
//   no seleccionable no lleva casilla y dice su motivo; si el motivo tiene arreglo, lleva su enlace.
// · NO ESCRIBE NADA. «Abrir presupuesto» abre el editor de siempre (`quotes-new`) con
//   `template = { deTrabajo, lines }`: el editor ES el borrador, y el presupuesto se genera por el
//   camino de siempre. Los partes NO se marcan (un presupuesto no cobra, §3).
// · Las líneas de gasto son las de SCRUM-1898b (`lineaDesdeGasto`: `gastoId` + `costeUnitario`), así
//   que al generar el presupuesto el gasto sale «✓ en el presupuesto {N}» sin servidor nuevo, y ya no
//   se vuelve a ofrecer aquí (la anti-repetición de la Fase 1: `valoradoEn`).
// · 🔴 VALORAR ≠ COPIAR EL COSTE (regla firmada de 1898b): el precio al cliente nace VACÍO.
// · Solo admin: la ficha solo ofrece el botón al admin y la ruta es `requireRole('admin')`.
//
// TEXTOS: firmados por el orquestador por delegación del fundador, SCRUM-1656 c.23278 (R2, R4-R11,
// R14-R17, R23). Los reutilizados vienen de donde se dice en cada uno; ninguno se reescribe aquí.
// Registro: docs/microcopy/2026-12-09-SCRUM-1980-presupuesto-del-trabajo.md.

const TEXTOS_PRESUPUESTO_DEL_TRABAJO = Object.freeze({
  boton: 'Presupuesto del trabajo',                                         // R2
  titulo: '¿Qué entra en el presupuesto?',                                  // R4
  partes: 'Partes',                                                         // R5
  gastos: 'Gastos',                                                         // R5
  todos: 'Todos',                                                           // R6
  motivo: {
    sin_firmar: () => 'Sin firmar',                                         // R7
    // R8 · «(anulada)»: SCRUM-1233u, solo si el servidor dice que lo está (SCRUM-1233 comentario 24821).
    facturado: (n, anulada) => (anulada === true ? `Facturado en ${n} (anulada)` : `Facturado en ${n}`),
    en_albaran: (n) => `En el albarán ${n}`,                                // R9
    sin_precio: () => 'Sin precios',                                        // R10
    otro_cliente: () => 'Otro cliente',                                     // R11
  },
  coste: (importe) => `coste ${importe}`,                                   // R14 (+ «(ticket)», 1898b)
  pie: (base, ivas, total) => ['Base ' + base, ...ivas.map((i) => `IVA ${i.tipo} % ${i.cuota}`), 'Total ' + total].join(' · '), // R15
  // La clave NO se llama `aviso`: el censo de SCRUM-601 hereda el sumidero POR NOMBRE de función, y
  // con `aviso` contaba de más el `aviso` de `DETALLES` en `app.js` (medido: 169 → 170).
  yaFacturado: (importe) => `Este trabajo ya tiene ${importe} facturados.`,       // R16
  abrir: 'Abrir presupuesto',                                               // R17
  vacio: 'Este trabajo no tiene partes firmados ni gastos para el presupuesto.', // R23 (letra de c.23278)
});

// SCRUM-1980 FASE 2 · «FACTURA DEL TRABAJO»: la MISMA pantalla en modo factura (`o.modo === 'factura'`).
// Firmados por el orquestador por delegación del fundador, SCRUM-1656 c.23292 (R1, R3, R18, R21, R23f).
// La pregunta de confirmación (R19) va EN LÍNEA donde se pinta, como la del parte: así el censo de
// SCRUM-601 la lee. Registro: docs/microcopy/2026-12-09-SCRUM-1980-factura-del-trabajo.md.
// SCRUM-2014 Pieza 2 · T1-T3, firmados por el fundador al elegir la opción 1 (`decision-2014-facturar`,
// «opcion-1», eventos.log 2026-12-11T07:02:39.280Z: «firmarlos es elegir esta opción»). R18 y R19 se retiran
// de esta pantalla con la revisión de solo lectura. Registro: docs/microcopy/2026-12-11-SCRUM-2014-abrir-factura.md.
const TEXTOS_FACTURA_DEL_TRABAJO = Object.freeze({
  // SCRUM-2040 · cada clave lleva su firma en su línea: con una firma dentro, el censo de SCRUM-1157 lee
  // el objeto entero por la convención, y una clave sin la suya sale acusada.
  boton: 'Factura del trabajo', // R1 · APROBADO por el orquestador por delegación del fundador el 9-dic-2026 (SCRUM-1656 comentario 23292)
  titulo: '¿Qué entra en la factura?', // R3 · APROBADO por el orquestador por delegación del fundador el 9-dic-2026 (SCRUM-1656 comentario 23292)
  abrir: 'Abrir factura', // T1 (sustituye a R18 aquí) · APROBADO por el fundador el 11-dic-2026 (SCRUM-2014 comentario 23410)
  // T2 · APROBADO por el fundador el 11-dic-2026 (SCRUM-2014 comentario 23410); el tramo de partes con 0,
  // por el orquestador por delegación del fundador el 15-dic-2026 (SCRUM-2040 comentario 23636, b y c).
  // Singular «1 parte», «1 gasto»; con 0 partes o 0 gastos se omite su tramo. Sin título: «Del trabajo · 1 parte».
  delTrabajo: (titulo, n, m) => [
    ['Del trabajo', String(titulo || '').trim()].filter(Boolean).join(' '),
    ...(n > 0 ? [`${n} ${n === 1 ? 'parte' : 'partes'}`] : []),
    ...(m > 0 ? [`${m} ${m === 1 ? 'gasto' : 'gastos'}`] : []),
  ].join(' · '),
  cambiar: 'Cambiar lo elegido', // T3 · APROBADO por el fundador el 11-dic-2026 (SCRUM-2014 comentario 23410)
  seCruzo: 'Algo de lo elegido se ha facturado mientras tanto. Vuelve a cargar la lista.', // R21 · APROBADO por el orquestador por delegación del fundador el 9-dic-2026 (SCRUM-1656 comentario 23292)
  // SCRUM-1986i · un parte de los elegidos ya no es el que se cargó (409 `trabajo_cambiado`): registro en
  // docs/microcopy/2026-12-27-SCRUM-1986-trabajo-cambiado.md.
  haCambiado: 'El trabajo acaba de cambiar. Míralo de nuevo antes de continuar.', // APROBADO por el orquestador por delegación del fundador el 27-dic-2026 (SCRUM-1656 comentario PENDIENTE)
  vacio: 'Este trabajo no tiene partes firmados ni gastos por facturar.', // R23f · APROBADO por el orquestador por delegación del fundador el 9-dic-2026 (SCRUM-1656 comentario 23292)
  // SCRUM-2040 a · 409 `cliente_distinto_del_trabajo`. APROBADO por el orquestador por delegación del
  // fundador el 15-dic-2026 (SCRUM-2040 comentario 23636). Lo pinta el aviso de siempre del editor.
  clienteDistinto: 'Esta factura tiene que ir al mismo cliente que el trabajo. Cambia el cliente o factura desde el trabajo correcto.',
  // SCRUM-1233t · por qué el presupuesto del trabajo no entra en esta factura. `facturado`, `otro_cliente` y
  // `sin_precio` son los de las filas de los partes (`T.motivo`); aquí, los que solo tiene el presupuesto.
  presupuestoFuera: {
    por_tramos: 'Se cobra por tramos: factúralo desde el presupuesto.', // APROBADO por el orquestador por delegación del fundador el 24-dic-2026 (SCRUM-1233 comentario 24821)
    con_suplidos: 'Lleva suplidos y no puede ir en la factura del trabajo.', // APROBADO por el orquestador por delegación del fundador el 24-dic-2026 (SCRUM-1233 comentario 24821)
    con_causa: 'Tiene una línea sin IVA que no puede ir en la factura del trabajo.', // APROBADO por el orquestador por delegación del fundador el 24-dic-2026 (SCRUM-1233 comentario 24821)
    gasto_facturado: 'Incluye un gasto que ya está facturado.', // APROBADO por el orquestador por delegación del fundador el 24-dic-2026 (SCRUM-1233 comentario 24821)
    gasto_ajeno: 'Incluye un gasto de otro trabajo.', // APROBADO por el orquestador por delegación del fundador el 24-dic-2026 (SCRUM-1233 comentario 24821)
    // La misma que da el servidor al facturar ese presupuesto (descuentoGlobalConVariosIva.ts, L2). Atada por prueba.
    descuento_global_varios_iva: 'No se puede facturar: este presupuesto tiene un descuento global y varios tipos de IVA. Duplícalo, pon el descuento en cada línea y envíaselo al cliente para que lo firme.', // APROBADO por el orquestador por delegación del fundador (SCRUM-887 comentario 15698)
  },
  presupuestoFueraSinMotivo: 'No se puede añadir a esta factura.', // APROBADO por el orquestador por delegación del fundador el 24-dic-2026 (SCRUM-1233 comentario 24821)
});

// Textos que YA existían: se reutilizan tal cual.
const TEXTOS_PRESUPUESTO_DEL_TRABAJO_EXISTENTES = Object.freeze({
  ponerPrecios: 'Poner precios',                 // SCRUM-1899 (parteDetailView.js)
  cerrar: 'Cerrar',                              // aria-label de las × del panel (api.js)
  cargando: 'Cargando trabajo…',                 // jobDetailView.js
  noCarga: 'No pudimos cargar el trabajo.',      // jobDetailView.js
  iva: 'IVA',                                    // la columna de IVA de la factura (invoiceDetailView.js; R5 de c.23292)
});

/**
 * El IVA (fracción) con el que el PIE de esta pantalla cuenta la línea de un gasto.
 *
 * La línea del gasto viaja SIN `tax`, en la forma de 1898b (`lineaDesdeGasto`): el editor le pone el
 * «IVA por defecto» del documento, como a cualquier línea que nace sin tipo (cascada de SCRUM-611/660).
 * Ese defecto, en un presupuesto nuevo, es el primero del selector: `tiposDeIva.TIPOS_ES[0]`. El pie lo
 * lee de ahí — la lista vive en un solo sitio (SCRUM-611) y aquí no se escribe ningún tipo (SCRUM-827).
 * ⛔ NO `locale.defaultVat`: va por PAÍS y a un canario le daría el 21 (SCRUM-611/646).
 * `null` si el selector no está cargado: entonces los gastos no se ofrecen (no se adivina un tipo).
 */
function tipoDelPieParaLosGastos() {
  const lista = window.tiposDeIva && window.tiposDeIva.TIPOS_ES;
  const t = Array.isArray(lista) ? Number(lista[0]) : NaN;
  return Number.isFinite(t) && t >= 0 && t < 100 ? t / 100 : null;
}

const r2 = (n) => Math.round(n * 100) / 100;

/** SCRUM-1233t · la frase de por qué el presupuesto no entra. Un código que no conocemos nunca se enseña. */
function motivoDelPresupuestoFuera(p) {
  const T = TEXTOS_PRESUPUESTO_DEL_TRABAJO.motivo;
  const TF = TEXTOS_FACTURA_DEL_TRABAJO;
  const numero = p.documento && p.documento.numero;
  if (p.motivo === 'facturado' && numero) return T.facturado(numero, p.documento.anulada);
  if (p.motivo === 'otro_cliente' || p.motivo === 'sin_precio') return T[p.motivo]();
  return Object.prototype.hasOwnProperty.call(TF.presupuestoFuera, p.motivo || '') ? TF.presupuestoFuera[p.motivo] : TF.presupuestoFueraSinMotivo;
}

/**
 * Base, IVA por tipo y total de unas líneas `{qty, price, tax}` (tax en fracción). Misma aritmética
 * que `calcVatBreakdown` (servidor): agrupa por tipo, suma sin redondear y redondea al final. Es el
 * total ORIENTATIVO de la pantalla (§4.1); el que vale es el del documento que se genere.
 */
function desgloseDeLineas(lineas) {
  const porTipo = new Map();
  for (const l of lineas || []) {
    const qty = Number.isFinite(Number(l.qty)) ? Number(l.qty) : 0;
    const price = Number(l.price) || 0;
    const tax = Number(l.tax) || 0;
    const tipo = Math.round(tax * 10000) / 100;
    const e = porTipo.get(tipo) || { tipo, base: 0, cuota: 0 };
    e.base += qty * price;
    e.cuota += qty * price * tax;
    porTipo.set(tipo, e);
  }
  const ivas = [...porTipo.values()].map((e) => ({ tipo: e.tipo, base: r2(e.base), cuota: r2(e.cuota) }))
    .sort((a, b) => b.tipo - a.tipo);
  const base = r2(ivas.reduce((s, e) => s + e.base, 0));
  const cuota = r2(ivas.reduce((s, e) => s + e.cuota, 0));
  return { base, ivas, total: r2(base + cuota) };
}

/** La línea de un gasto valorado: la de 1898b (`lineaDesdeGasto`), tal cual —sin `tax`: lo pone el editor—. */
function lineaDelGastoElegido(g, precio) {
  return typeof window.lineaDesdeGasto === 'function'
    ? window.lineaDesdeGasto({ id: g.id, concept: g.concept, baseAmount: g.deTicket ? null : g.coste, amount: g.coste }, precio, {})
    : { concept: g.concept || '', qty: 1, price: precio, gastoId: Number(g.id), ...(g.coste != null ? { costeUnitario: g.coste } : {}) };
}

/**
 * La plantilla del editor con lo elegido: partes en el orden de la lista (por fecha) y, dentro, el
 * orden del servidor (mano de obra, luego materiales); al final los gastos (§2.4).
 */
function plantillaDelPresupuestoDelTrabajo(trabajo, partesElegidos, gastosElegidos) {
  const lines = [];
  for (const p of partesElegidos) for (const l of p.lineas || []) lines.push({ concept: l.concept, qty: l.qty, price: l.price, tax: l.tax });
  for (const { gasto, precio } of gastosElegidos) lines.push(lineaDelGastoElegido(gasto, precio));
  return { deTrabajo: { jobId: trabajo.id, customerId: trabajo.customerId != null ? trabajo.customerId : null }, lines };
}

/** El tipo como se escribe en España: 21, 10, 7,5. */
const tipoEs = (t) => String(t).replace('.', ',');

/**
 * La pantalla. `trabajo` = { id, customerId, currency }.
 * `o.cargar()` → la regla del servidor (`GET …/facturable`). La LLAMADA la pone la ficha del trabajo,
 * que es la superficie que habla con la API de Trabajos y la que consulta la escalera de la siguiente
 * acción (SCRUM-366). Esta pantalla no decide nada de un Trabajo: es el formulario de una acción ya
 * elegida, y su primaria es «Abrir presupuesto», no un paso del Trabajo. Sin `cargar` no hay datos que
 * pintar (fail-closed). `o.irA` es la costura de la navegación.
 */
//
// SCRUM-1980 FASE 2 · con `o.modo === 'factura'` es la «Factura del trabajo» (DISEÑO-1980 §2 y §3):
//   · Mismas listas y misma regla del servidor. El gasto se elige con su precio (VACÍO) y su IVA: un
//     selector por gasto con los tipos de la casa (`tiposDeIva`) y el del documento preseleccionado. Aquí
//     el IVA SÍ viaja: lo emite el servidor, no un editor que lo ponga después.
//   · No se elige lo ya FACTURADO (parte o gasto: «Facturado en {número}», con su enlace). Lo valorado en
//     un presupuesto SÍ se puede facturar: un presupuesto no cobra (§3, la tabla de la anti-repetición).
//   · SCRUM-2014 Pieza 2 · la primaria es «Abrir factura» (T1): abre EL EDITOR DE FACTURA DE SIEMPRE
//     (`renderQuotesView(…, true)`) DENTRO de la ficha, con lo elegido puesto, y ahí se cambia todo (D1-A).
//     Su «Emitir factura» emite por `o.emitir(cuerpo)` (`POST /admin/jobs/:id/facturar`, que pone la ficha
//     del trabajo, SCRUM-366), NUNCA por `/admin/invoices`: así los partes y gastos elegidos quedan marcados
//     en la misma transacción. Sin `o.emitir`, no hay primaria (fail-closed).
//   · Si algo se ha facturado mientras tanto (409 `trabajo_algo_ya_facturado`), la tira lo dice (R21) y
//     «Cambiar lo elegido» (T3) vuelve a la lista CARGADA DE NUEVO, que ya no lo ofrece.
//   · SCRUM-2014f · EL PRESUPUESTO ACEPTADO DEL TRABAJO: si el servidor lo da `seleccionable`
//     (`facturable.presupuesto`, su regla vive allí), sus líneas entran SOLAS: cuentan en el pie, abren el
//     editor DELANTE de lo elegido y viajan como `presupuestoId`. Con él, «Abrir factura» vale aunque no se
//     marque nada. Sus gastos van dentro de sus líneas: se pintan «en el presupuesto {N}» (rótulo que ya
//     existe) y sin casilla. Sin presupuesto, o no seleccionable, la pantalla es la de antes. 0 textos nuevos.
async function renderPresupuestoDelTrabajo(container, trabajo, o) {
  const T = TEXTOS_PRESUPUESTO_DEL_TRABAJO;
  const TF = TEXTOS_FACTURA_DEL_TRABAJO;
  const E = TEXTOS_PRESUPUESTO_DEL_TRABAJO_EXISTENTES;
  const TG = window.TEXTOS_GASTOS_DEL_TRABAJO || {};
  const opc = o || {};
  const fac = opc.modo === 'factura';
  // Presupuesto: solo para el pie (la línea viaja sin `tax`). Factura: el preseleccionado del selector.
  const taxGasto = tipoDelPieParaLosGastos();
  const selectorIva = fac && window.tiposDeIva && typeof window.tiposDeIva.montar === 'function' ? window.tiposDeIva : null;
  const irA = opc.irA || ((vista, params) => { if (window.renderAppView) window.renderAppView(vista, params); });
  const cur = trabajo.currency || 'EUR';
  const dinero = (n) => (typeof fmtMoneyEs === 'function' ? fmtMoneyEs(n, cur) : String(n));
  const volver = () => irA('jobs-detail', { jobId: trabajo.id });

  container.innerHTML = '';
  const page = document.createElement('div');
  page.className = 'detail-section presupuesto-trabajo';
  if (fac) page.dataset.facturaDelTrabajo = String(trabajo.id);
  else page.dataset.presupuestoDelTrabajo = String(trabajo.id);
  container.appendChild(page);

  const cab = document.createElement('div');
  cab.className = 'presupuesto-trabajo__cab';
  const h = document.createElement('h3');
  h.className = 'detail-section-title';
  h.textContent = fac ? TF.titulo : T.titulo;
  const x = document.createElement('button');
  x.type = 'button';
  x.className = 'btn-ghost btn-sm job-toolbar-btn-44';
  x.setAttribute('aria-label', E.cerrar);
  x.textContent = '×';
  x.addEventListener('click', volver);
  cab.append(h, x);
  page.appendChild(cab);

  const estado = document.createElement('p');
  estado.className = 'presupuesto-trabajo__estado';
  estado.textContent = E.cargando;
  page.appendChild(estado);

  let datos;
  try {
    datos = typeof opc.cargar === 'function' ? await opc.cargar() : null;
  } catch (_) {
    datos = null;
  }
  if (!datos || !Array.isArray(datos.partes) || !Array.isArray(datos.gastos)) {
    estado.className = 'alert error';
    estado.setAttribute('role', 'alert');
    estado.textContent = E.noCarga;
    return false;
  }
  estado.remove();

  // SCRUM-2014f · el presupuesto aceptado, SOLO en factura y solo si el servidor lo deja facturar.
  const pres = fac && datos.presupuesto && datos.presupuesto.seleccionable === true && Array.isArray(datos.presupuesto.lineas)
    ? datos.presupuesto : null;
  const gastosDelPresupuesto = new Set(pres && Array.isArray(pres.gastoIds) ? pres.gastoIds.map(Number) : []);

  // ── Aviso: no bloquea (los partes pueden ser extras), pero se ve antes de cobrar dos veces lo mismo ──
  const ya = datos.yaFacturadoDelTrabajo;
  // SCRUM-2134b · rectificado entero, el importe queda en 0 y no hay nada de lo que avisar. Redondeado con `r2`, para que un resto
  // de coma flotante no pinte «0,00 €»; sin importe, el aviso sigue saliendo.
  if (ya && Number(ya.n) > 0 && !(r2(Number(ya.importe)) <= 0)) {
    const aviso = document.createElement('p');
    aviso.className = 'alert warning';
    aviso.setAttribute('role', 'note');
    aviso.dataset.avisoFacturado = '1';
    aviso.textContent = T.yaFacturado(dinero(ya.importe));
    page.appendChild(aviso);
  }

  const elegiblesPartes = [];   // { parte, casilla }
  const elegiblesGastos = [];   // { gasto, casilla, precio, aviso, iva (solo factura) }
  const pieTexto = document.createElement('span');
  const abrir = document.createElement('button');
  /** El IVA (fracción) de la línea de un gasto: el de su selector en factura; el del pie en presupuesto. */
  const taxDe = (e) => (e.iva ? Number(e.iva.value) / 100 : taxGasto);
  const precioDe = (e) => (typeof window.importeTecleado === 'function' ? window.importeTecleado(e.precio.value) : Number(e.precio.value));

  function recalcular() {
    const lineas = pres ? [...pres.lineas] : [];
    for (const e of elegiblesPartes) if (e.casilla.checked) lineas.push(...(e.parte.lineas || []));
    for (const e of elegiblesGastos) {
      if (!e.casilla.checked) continue;
      const p = precioDe(e);
      if (p >= 0) lineas.push({ qty: 1, price: p, tax: taxDe(e) });
    }
    const d = desgloseDeLineas(lineas);
    pieTexto.textContent = T.pie(dinero(d.base), d.ivas.map((i) => ({ tipo: tipoEs(i.tipo), cuota: dinero(i.cuota) })), dinero(d.total));
    const n = elegiblesPartes.filter((e) => e.casilla.checked).length + elegiblesGastos.filter((e) => e.casilla.checked).length;
    abrir.disabled = n === 0 && !pres;
  }

  const lista = (rotulo, clave) => {
    const sec = document.createElement('div');
    sec.className = 'presupuesto-trabajo__lista';
    sec.dataset.lista = clave;
    const c = document.createElement('div');
    c.className = 'presupuesto-trabajo__lista-cab';
    const t = document.createElement('h4');
    t.className = 'gastos-editor__titulo';
    t.textContent = rotulo;
    c.appendChild(t);
    sec.appendChild(c);
    return { sec, cab: c };
  };
  const botonTodos = (filas) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'btn-ghost btn-sm job-toolbar-btn-44';
    b.dataset.todos = '1';
    b.textContent = T.todos;
    b.addEventListener('click', () => { for (const e of filas) e.casilla.checked = true; recalcular(); });
    return b;
  };
  const enlace = (texto, alPulsar, attr) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'btn-ghost btn-sm job-toolbar-btn-44';
    b.textContent = texto;
    if (attr) b.setAttribute(attr[0], attr[1]);
    b.addEventListener('click', alPulsar);
    return b;
  };

  // ── EL PRESUPUESTO QUE NO ENTRA (SCRUM-1233t) ── antes desaparecía sin decir nada. Solo se ve: sin casilla,
  // y ni el total ni lo que se manda cuentan con él (los dos salen de `pres`, que aquí es null).
  if (fac && datos.presupuesto && !pres) {
    const p = datos.presupuesto;
    const sec = document.createElement('div');
    sec.className = 'presupuesto-trabajo__lista';
    const fila = document.createElement('div');
    fila.className = 'gastos-editor__fila gastos-editor__fila--valorado';
    fila.dataset.presupuestoFuera = '1';
    const nombre = document.createElement('span');
    nombre.className = 'gastos-editor__concepto';
    nombre.textContent = ['Presupuesto', p.numero].filter(Boolean).join(' ');
    const rotulo = motivoDelPresupuestoFuera(p);
    const doc = p.motivo === 'facturado' && p.documento && p.documento.tipo === 'factura' && p.documento.numero ? p.documento : null;
    let motivo;
    if (doc) {
      motivo = enlace(rotulo, () => irA('invoice-detail', { invoiceId: doc.id }), ['data-abre-factura', String(doc.id)]);
    } else {
      motivo = document.createElement('span');
      motivo.className = 'presupuesto-trabajo__motivo';
      motivo.textContent = rotulo;
    }
    fila.append(nombre, motivo);
    sec.appendChild(fila);
    page.appendChild(sec);
  }

  // ── PARTES ──
  if (datos.partes.length) {
    const { sec, cab: cabP } = lista(T.partes, 'partes');
    for (const p of datos.partes) {
      const fila = document.createElement('div');
      fila.className = 'gastos-editor__fila';
      fila.dataset.parteElegible = String(p.id);
      const nombre = document.createElement('span');
      nombre.className = 'gastos-editor__concepto';
      const fecha = p.fecha ? new Date(p.fecha) : null;
      const dia = fecha && !isNaN(fecha.getTime()) ? fecha.toLocaleDateString('es-ES', { day: 'numeric', month: 'short' }) : '';
      nombre.textContent = dia ? `${p.numero} · ${dia}` : p.numero;
      if (p.seleccionable) {
        const marca = document.createElement('label');
        marca.className = 'gastos-editor__marca';
        const casilla = document.createElement('input');
        casilla.type = 'checkbox';
        casilla.addEventListener('change', recalcular);
        marca.append(casilla, nombre);
        const importe = document.createElement('span');
        importe.className = 'gastos-editor__coste';
        importe.textContent = p.base != null ? dinero(p.base) : '';
        fila.append(marca, importe);
        elegiblesPartes.push({ parte: p, casilla });
      } else {
        fila.classList.add('gastos-editor__fila--valorado');
        fila.dataset.motivo = p.motivo || '';
        const hacer = T.motivo[p.motivo];
        const doc = p.documento || null;
        const rotuloMotivo = hacer ? hacer(doc ? doc.numero : '', doc && doc.anulada) : '';
        // Con documento, el motivo ES el enlace a él («Facturado en F-…», «En el albarán A-…»).
        let motivo;
        if (doc && doc.tipo === 'factura') {
          motivo = enlace(rotuloMotivo, () => irA('invoice-detail', { invoiceId: doc.id }), ['data-abre-factura', String(doc.id)]);
        } else if (doc && doc.tipo === 'albaran') {
          motivo = enlace(rotuloMotivo, () => irA('albaran-detail', { albaranId: doc.id }), ['data-abre-albaran', String(doc.id)]);
        } else {
          motivo = document.createElement('span');
          motivo.className = 'presupuesto-trabajo__motivo';
          motivo.textContent = rotuloMotivo;
        }
        fila.append(nombre, motivo);
        if (p.motivo === 'sin_precio') {
          fila.appendChild(enlace(E.ponerPrecios, () => irA('partes-oficina', { parteId: p.id }), ['data-poner-precios', String(p.id)]));
        }
      }
      sec.appendChild(fila);
    }
    if (elegiblesPartes.length) cabP.appendChild(botonTodos(elegiblesPartes));
    page.appendChild(sec);
  }

  // ── GASTOS ──
  // El que no trae coste no se ofrece (fail-closed, como el panel del editor de 1898b).
  // Y sin el tipo con el que el editor la contará (`taxGasto`), tampoco: el pie no adivina un IVA.
  // En factura, además, sin el selector de IVA de la casa no se ofrece: la línea no saldría sin tipo.
  // El ya FACTURADO (F2) se pinta en los dos modos, sin casilla: no se cobra ni se presupuesta otra vez.
  const sePuedeElegir = (g) => g.coste != null && taxGasto != null && (!fac || selectorIva != null);
  const bloqueadoPorPresupuesto = (g) => !fac && g.valoradoEn;
  // SCRUM-2014f · en factura, el gasto que valora el presupuesto que entra ya va en SUS líneas: sin casilla.
  const vaEnElPresupuesto = (g) => gastosDelPresupuesto.has(Number(g.id));
  const gastosQueSePintan = datos.gastos.filter((g) => g.facturadoEn || bloqueadoPorPresupuesto(g) || vaEnElPresupuesto(g) || sePuedeElegir(g));
  if (gastosQueSePintan.length) {
    const { sec, cab: cabG } = lista(T.gastos, 'gastos');
    for (const g of gastosQueSePintan) {
      const fila = document.createElement('div');
      fila.className = 'gastos-editor__fila';
      fila.dataset.gastoElegible = String(g.id);
      const concepto = document.createElement('span');
      concepto.className = 'gastos-editor__concepto';
      concepto.textContent = g.concept || '—';
      if (g.facturadoEn) {
        // R8, reutilizado: «Facturado en {número}», y el motivo ES el enlace a esa factura (como el parte).
        fila.classList.add('gastos-editor__fila--valorado');
        fila.dataset.motivo = 'facturado';
        const doc = g.facturadoEn;
        fila.append(concepto, enlace(T.motivo.facturado(doc.numero || ''), () => irA('invoice-detail', { invoiceId: doc.id }), ['data-abre-factura', String(doc.id)]));
        sec.appendChild(fila);
        continue;
      }
      if (bloqueadoPorPresupuesto(g) || vaEnElPresupuesto(g)) {
        fila.classList.add('gastos-editor__fila--valorado');
        const v = document.createElement('span');
        v.className = 'gastos-editor__valorado';
        // SCRUM-2014f · el del presupuesto que entra lleva SU número (`valoradoEn` da el primero que lo nombra).
        const numero = vaEnElPresupuesto(g) ? pres.numero : (g.valoradoEn && g.valoradoEn.numeroVisible);
        v.textContent = TG.enPresupuesto ? TG.enPresupuesto(numero || '') : '';
        fila.append(concepto, v);
        sec.appendChild(fila);
        continue;
      }
      const marca = document.createElement('label');
      marca.className = 'gastos-editor__marca';
      const casilla = document.createElement('input');
      casilla.type = 'checkbox';
      marca.append(casilla, concepto);
      const coste = document.createElement('span');
      coste.className = 'gastos-editor__coste';
      coste.textContent = T.coste(dinero(g.coste)) + (g.deTicket && TG.ticket ? ` ${TG.ticket}` : '');
      const campo = document.createElement('label');
      campo.className = 'gastos-editor__precio';
      const rotulo = document.createElement('span');
      rotulo.textContent = TG.precioAlCliente || '';
      const precio = document.createElement('input');
      precio.type = 'text';
      precio.setAttribute('inputmode', 'decimal');
      precio.autocomplete = 'off';
      precio.dataset.precio = String(g.id);
      precio.value = ''; // 🔴 NACE VACÍO: valorar no es copiar el coste (1898b).
      campo.append(rotulo, precio);
      const aviso = document.createElement('span');
      aviso.className = 'gastos-editor__aviso';
      aviso.setAttribute('role', 'alert');
      aviso.textContent = TG.ponUnPrecio || '';
      aviso.hidden = true;
      // Factura: el IVA de la línea, con los tipos de la casa y el del documento preseleccionado (el
      // primero, el mismo que el pie del presupuesto). Ningún tipo se escribe aquí (SCRUM-827).
      let iva = null;
      if (fac) {
        iva = selectorIva.montar(Math.round(taxGasto * 10000) / 100);
        iva.dataset.ivaDelGasto = String(g.id);
        const campoIva = document.createElement('label');
        campoIva.className = 'gastos-editor__precio';
        const rotuloIva = document.createElement('span');
        rotuloIva.textContent = E.iva;
        campoIva.append(rotuloIva, iva);
        fila.append(marca, coste, campo, campoIva, aviso);
        iva.addEventListener('change', recalcular);
      } else {
        fila.append(marca, coste, campo, aviso);
      }
      sec.appendChild(fila);
      casilla.addEventListener('change', () => { if (!casilla.checked) aviso.hidden = true; recalcular(); });
      precio.addEventListener('input', () => {
        aviso.hidden = true;
        if (String(precio.value || '').trim() && !casilla.checked) casilla.checked = true;
        recalcular();
      });
      elegiblesGastos.push({ gasto: g, casilla, precio, aviso, iva });
    }
    if (elegiblesGastos.length) cabG.appendChild(botonTodos(elegiblesGastos));
    page.appendChild(sec);
  }

  if (!elegiblesPartes.length && !elegiblesGastos.length && !pres) {
    const vacio = document.createElement('p');
    vacio.className = 'presupuesto-trabajo__vacio';
    vacio.textContent = fac ? TF.vacio : T.vacio;
    page.appendChild(vacio);
    return true;
  }
  // Factura sin quien emita: se ve lo que hay, pero no hay primaria (fail-closed).
  if (fac && typeof opc.emitir !== 'function') return true;

  // ── PIE: totales que se recalculan y la primaria ──
  const pie = document.createElement('div');
  pie.className = 'gastos-editor__pie presupuesto-trabajo__pie';
  pieTexto.className = 'presupuesto-trabajo__total';
  pieTexto.setAttribute('aria-live', 'polite');
  abrir.type = 'button';
  abrir.className = 'btn-primary job-toolbar-btn-44';
  if (fac) abrir.dataset.abrirFactura = '1';
  else abrir.dataset.abrirPresupuesto = '1';
  abrir.textContent = fac ? TF.abrir : T.abrir;
  abrir.addEventListener('click', () => {
    const partesElegidos = elegiblesPartes.filter((e) => e.casilla.checked).map((e) => e.parte);
    const gastosElegidos = [];
    let falta = false;
    for (const e of elegiblesGastos) {
      if (!e.casilla.checked) continue;
      const p = precioDe(e);
      if (!(p >= 0)) { e.aviso.hidden = false; falta = true; continue; }
      gastosElegidos.push({ gasto: e.gasto, precio: p, tipoIva: e.iva ? Number(e.iva.value) : null });
    }
    if (falta || (!partesElegidos.length && !gastosElegidos.length && !pres)) return;
    if (fac) { abrirEditor(partesElegidos, gastosElegidos); return; }
    irA('quotes-new', { template: plantillaDelPresupuestoDelTrabajo(trabajo, partesElegidos, gastosElegidos) });
  });
  pie.append(pieTexto, abrir);
  page.appendChild(pie);

  // ── FACTURA: «Abrir factura» (T1) ── el EDITOR DE FACTURA DE SIEMPRE, con lo elegido, DENTRO de la ficha.
  // · Se pinta en un hueco propio junto a la selección, que se esconde y NO se borra: «Cambiar lo elegido»
  //   (T3) la devuelve con lo marcado. El hash no cambia: un F5 vuelve a la ficha, nunca a una factura
  //   SUELTA en blanco (que se emitiría por /admin/invoices sin marcar los partes: cobrar dos veces).
  // · El editor emite por `deTrabajo.emitir`, que es esto: lo que compone el editor (`cuerpoDelDocumentoSuelto`:
  //   customerId, lines, payMethods?, dueDate?) + `parteIds` + `gastoIds`, el contrato de S1. El servidor NO
  //   ata las líneas a los partes (D1-A): lo que queda marcado es lo ELEGIDO, y por eso la tira (T2) cuenta
  //   `parteIds`/`gastoIds`, nunca las líneas.
  // · El «borrador» es el editor abierto (D4): no se guarda nada hasta «Emitir factura».
  // · Errores: solo los códigos del contrato. El cruce (`trabajo_algo_ya_facturado`) lo dice la tira con
  //   R21 y deja «Emitir» apagado; `cliente_distinto_del_trabajo` lleva su frase firmada (SCRUM-2040 a) en
  //   el aviso de siempre del editor; cualquier otro, el aviso de siempre con su rótulo de siempre.
  // · SCRUM-1986i · con lo elegido van los partes TAL COMO SE CARGARON (`partesVistos`): si alguno ha cambiado desde
  //   entonces, el servidor no emite (`trabajo_cambiado`). Lo dice la misma tira, con el foco puesto, y se sale
  //   por donde del cruce: «Cambiar lo elegido» vuelve a la lista cargada de nuevo. «Emitir» se queda apagado.
  function abrirEditor(partesElegidos, gastosElegidos) {
    // Sin el editor o sin los rótulos del documento no hay «Emitir factura» que pintar (fail-closed).
    if (typeof window.renderQuotesView !== 'function' || !window.rotulosDelDocumento) return;
    const parteIds = partesElegidos.map((p) => Number(p.id));
    const gastoIds = gastosElegidos.map((g) => Number(g.gasto.id));
    const partesVistos = partesElegidos.map((p) => ({ id: Number(p.id), lineas: p.lineas || [] }));
    // SCRUM-2014f · las del presupuesto, PRIMERO: es lo que el cliente aceptó; los partes y gastos son lo demás.
    const lineas = pres ? pres.lineas.map((l) => ({ ...l })) : [];
    for (const p of partesElegidos) for (const l of p.lineas || []) lineas.push({ concept: l.concept, qty: l.qty, price: l.price, tax: l.tax });
    for (const g of gastosElegidos) lineas.push({ concept: g.gasto.concept || '', qty: 1, price: g.precio, tax: g.tipoIva / 100 });

    const zona = document.createElement('div');
    zona.className = 'presupuesto-trabajo__editor';
    zona.dataset.editorFacturaDelTrabajo = String(trabajo.id);
    page.hidden = true;
    container.appendChild(zona);

    // La tira: T2 + T3, y R21 escondido para el cruce. Nace aquí y se cuelga en la cabecera del editor.
    const caja = document.createElement('div');
    caja.className = 'alert info presupuesto-trabajo__tira';
    caja.dataset.tiraDelTrabajo = String(trabajo.id);
    const fila = document.createElement('div');
    fila.className = 'alb-confirmar-fila';
    const tira = document.createElement('span');
    tira.dataset.tiraTexto = '1';
    tira.textContent = TF.delTrabajo(trabajo.titulo, parteIds.length, gastoIds.length);
    const cambiar = document.createElement('button');
    cambiar.type = 'button';
    cambiar.className = 'btn-ghost btn-sm job-toolbar-btn-44';
    cambiar.dataset.cambiarLoElegido = '1';
    cambiar.textContent = TF.cambiar;
    fila.append(tira, cambiar);
    const cruce = document.createElement('p');
    cruce.className = 'alert warning';
    cruce.setAttribute('role', 'alert');
    cruce.dataset.seCruzo = '1';
    cruce.textContent = TF.seCruzo;
    cruce.hidden = true;
    caja.append(fila, cruce);

    let seCruzo = false;
    cambiar.addEventListener('click', () => {
      // Tras un cruce, la lista que había ya no es verdad: se vuelve a CARGAR (R21 lo pide).
      if (seCruzo) { renderPresupuestoDelTrabajo(container, trabajo, opc); return; }
      zona.remove();
      page.hidden = false;
    });

    const emitir = async (delDocumento) => {
      const delEditor = { ...delDocumento, partesVistos }; // SCRUM-1986i
      // SCRUM-2014f · con el presupuesto, su id: el servidor lo marca con la factura (su `quoteId`).
      const cuerpo = pres ? { ...delEditor, presupuestoId: Number(pres.id) } : delEditor;
      try { return await opc.emitir({ ...cuerpo, parteIds, gastoIds }); }
      catch (e) {
        if (e && e.code === 'trabajo_algo_ya_facturado') {
          seCruzo = true;
          cruce.hidden = false;
          // El editor no pinta su aviso genérico y deja «Emitir» apagado: lo elegido ya no vale.
          e.atendidoPorElTrabajo = true;
        } else if (e && e.code === 'trabajo_cambiado') {
          seCruzo = true;
          cruce.textContent = TF.haCambiado;
          cruce.hidden = false;
          cruce.setAttribute('tabindex', '-1');
          cruce.focus({ preventScroll: true });
          cruce.scrollIntoView({ block: 'center' });
          e.atendidoPorElTrabajo = true;
        } else if (e && e.code === 'cliente_distinto_del_trabajo') {
          // SCRUM-2040 a · su frase firmada, en el aviso de siempre del editor; se puede reintentar.
          e.avisoDelTrabajo = TF.clienteDistinto;
        }
        throw e;
      }
    };
    window.renderQuotesView(zona, {
      deTrabajo: { jobId: trabajo.id, customerId: trabajo.customerId != null ? trabajo.customerId : null, emitir },
      lines: lineas,
    }, true);
    const cabecera = zona.querySelector('.quotes-header-block');
    if (cabecera) cabecera.appendChild(caja);
    else zona.insertBefore(caja, zona.firstChild);
  }

  recalcular();
  return true;
}

if (typeof window !== 'undefined') {
  window.TEXTOS_PRESUPUESTO_DEL_TRABAJO = TEXTOS_PRESUPUESTO_DEL_TRABAJO;
  window.TEXTOS_FACTURA_DEL_TRABAJO = TEXTOS_FACTURA_DEL_TRABAJO;
  window.renderPresupuestoDelTrabajo = renderPresupuestoDelTrabajo;
  window.plantillaDelPresupuestoDelTrabajo = plantillaDelPresupuestoDelTrabajo;
  window.desgloseDeLineas = desgloseDeLineas;
}
