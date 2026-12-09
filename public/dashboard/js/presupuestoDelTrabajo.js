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
    facturado: (n) => `Facturado en ${n}`,                                  // R8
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

// Textos que YA existían: se reutilizan tal cual.
const TEXTOS_PRESUPUESTO_DEL_TRABAJO_EXISTENTES = Object.freeze({
  ponerPrecios: 'Poner precios',                 // SCRUM-1899 (parteDetailView.js)
  cerrar: 'Cerrar',                              // aria-label de las × del panel (api.js)
  cargando: 'Cargando trabajo…',                 // jobDetailView.js
  noCarga: 'No pudimos cargar el trabajo.',      // jobDetailView.js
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
async function renderPresupuestoDelTrabajo(container, trabajo, o) {
  const T = TEXTOS_PRESUPUESTO_DEL_TRABAJO;
  const E = TEXTOS_PRESUPUESTO_DEL_TRABAJO_EXISTENTES;
  const TG = window.TEXTOS_GASTOS_DEL_TRABAJO || {};
  const opc = o || {};
  const taxGasto = tipoDelPieParaLosGastos(); // solo para el pie: la línea viaja sin `tax`
  const irA = opc.irA || ((vista, params) => { if (window.renderAppView) window.renderAppView(vista, params); });
  const cur = trabajo.currency || 'EUR';
  const dinero = (n) => (typeof fmtMoneyEs === 'function' ? fmtMoneyEs(n, cur) : String(n));
  const volver = () => irA('jobs-detail', { jobId: trabajo.id });

  container.innerHTML = '';
  const page = document.createElement('div');
  page.className = 'detail-section presupuesto-trabajo';
  page.dataset.presupuestoDelTrabajo = String(trabajo.id);
  container.appendChild(page);

  const cab = document.createElement('div');
  cab.className = 'presupuesto-trabajo__cab';
  const h = document.createElement('h3');
  h.className = 'detail-section-title';
  h.textContent = T.titulo;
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

  // ── Aviso: no bloquea (los partes pueden ser extras), pero se ve antes de cobrar dos veces lo mismo ──
  const ya = datos.yaFacturadoDelTrabajo;
  if (ya && Number(ya.n) > 0) {
    const aviso = document.createElement('p');
    aviso.className = 'alert warning';
    aviso.setAttribute('role', 'note');
    aviso.dataset.avisoFacturado = '1';
    aviso.textContent = T.yaFacturado(dinero(ya.importe));
    page.appendChild(aviso);
  }

  const elegiblesPartes = [];   // { parte, casilla }
  const elegiblesGastos = [];   // { gasto, casilla, precio, aviso }
  const pieTexto = document.createElement('span');
  const abrir = document.createElement('button');

  function recalcular() {
    const lineas = [];
    for (const e of elegiblesPartes) if (e.casilla.checked) lineas.push(...(e.parte.lineas || []));
    for (const e of elegiblesGastos) {
      if (!e.casilla.checked) continue;
      const p = typeof window.importeTecleado === 'function' ? window.importeTecleado(e.precio.value) : Number(e.precio.value);
      if (p >= 0) lineas.push({ qty: 1, price: p, tax: taxGasto });
    }
    const d = desgloseDeLineas(lineas);
    pieTexto.textContent = T.pie(dinero(d.base), d.ivas.map((i) => ({ tipo: tipoEs(i.tipo), cuota: dinero(i.cuota) })), dinero(d.total));
    const n = elegiblesPartes.filter((e) => e.casilla.checked).length + elegiblesGastos.filter((e) => e.casilla.checked).length;
    abrir.disabled = n === 0;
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
        const rotuloMotivo = hacer ? hacer(doc ? doc.numero : '') : '';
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
  const gastosQueSePintan = datos.gastos.filter((g) => g.valoradoEn || (g.coste != null && taxGasto != null));
  if (gastosQueSePintan.length) {
    const { sec, cab: cabG } = lista(T.gastos, 'gastos');
    for (const g of gastosQueSePintan) {
      const fila = document.createElement('div');
      fila.className = 'gastos-editor__fila';
      fila.dataset.gastoElegible = String(g.id);
      const concepto = document.createElement('span');
      concepto.className = 'gastos-editor__concepto';
      concepto.textContent = g.concept || '—';
      if (g.valoradoEn) {
        fila.classList.add('gastos-editor__fila--valorado');
        const v = document.createElement('span');
        v.className = 'gastos-editor__valorado';
        v.textContent = TG.enPresupuesto ? TG.enPresupuesto(g.valoradoEn.numeroVisible) : '';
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
      fila.append(marca, coste, campo, aviso);
      sec.appendChild(fila);
      casilla.addEventListener('change', () => { if (!casilla.checked) aviso.hidden = true; recalcular(); });
      precio.addEventListener('input', () => {
        aviso.hidden = true;
        if (String(precio.value || '').trim() && !casilla.checked) casilla.checked = true;
        recalcular();
      });
      elegiblesGastos.push({ gasto: g, casilla, precio, aviso });
    }
    if (elegiblesGastos.length) cabG.appendChild(botonTodos(elegiblesGastos));
    page.appendChild(sec);
  }

  if (!elegiblesPartes.length && !elegiblesGastos.length) {
    const vacio = document.createElement('p');
    vacio.className = 'presupuesto-trabajo__vacio';
    vacio.textContent = T.vacio;
    page.appendChild(vacio);
    return true;
  }

  // ── PIE: totales que se recalculan y la primaria ──
  const pie = document.createElement('div');
  pie.className = 'gastos-editor__pie presupuesto-trabajo__pie';
  pieTexto.className = 'presupuesto-trabajo__total';
  pieTexto.setAttribute('aria-live', 'polite');
  abrir.type = 'button';
  abrir.className = 'btn-primary job-toolbar-btn-44';
  abrir.dataset.abrirPresupuesto = '1';
  abrir.textContent = T.abrir;
  abrir.addEventListener('click', () => {
    const partesElegidos = elegiblesPartes.filter((e) => e.casilla.checked).map((e) => e.parte);
    const gastosElegidos = [];
    let falta = false;
    for (const e of elegiblesGastos) {
      if (!e.casilla.checked) continue;
      const p = typeof window.importeTecleado === 'function' ? window.importeTecleado(e.precio.value) : Number(e.precio.value);
      if (!(p >= 0)) { e.aviso.hidden = false; falta = true; continue; }
      gastosElegidos.push({ gasto: e.gasto, precio: p });
    }
    if (falta || (!partesElegidos.length && !gastosElegidos.length)) return;
    irA('quotes-new', { template: plantillaDelPresupuestoDelTrabajo(trabajo, partesElegidos, gastosElegidos) });
  });
  pie.append(pieTexto, abrir);
  page.appendChild(pie);
  recalcular();
  return true;
}

if (typeof window !== 'undefined') {
  window.TEXTOS_PRESUPUESTO_DEL_TRABAJO = TEXTOS_PRESUPUESTO_DEL_TRABAJO;
  window.renderPresupuestoDelTrabajo = renderPresupuestoDelTrabajo;
  window.plantillaDelPresupuestoDelTrabajo = plantillaDelPresupuestoDelTrabajo;
  window.desgloseDeLineas = desgloseDeLineas;
}
