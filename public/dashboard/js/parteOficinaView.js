// public/dashboard/js/parteOficinaView.js — sprint Tecnosel, fila 5
//
// LA PANTALLA DE LA OFICINA: donde el jefe pone los precios de un parte YA FIRMADO.
//
// ── POR QUÉ EXISTE ────────────────────────────────────────────────────────────────────────
// El técnico cierra el parte en la obra SIN importes —eso es el diseño, y por eso su móvil no
// recibe ni un precio—. Los precios los pone la oficina después. Hasta ahora no había dónde: el
// parte llegaba firmado y sin valorar, y sin valorar no se cobra.
//
// ── 🔴 ES OTRA VISTA, NO UN MODO DE LA DEL TÉCNICO ───────────────────────────────────────
// Dos públicos distintos del mismo documento. La del técnico se sirve con
// `serializeParteParaElTecnico`, escrito campo a campo para que el dinero no cruce el cable al
// móvil; ésta se sirve con `serializeParteParaLaOficina`, por SU PROPIA ruta y admin-only. La
// separación es de RUTA y no de un `if`, para que nadie pueda invertirla sin darse cuenta.
//
// ── LO PRIMERO ES ENCONTRAR EL TRABAJO ───────────────────────────────────────────────────
// La pantalla abre por la lista de PENDIENTES DE VALORAR (`/oficina/pendientes`), no por un
// buscador: si el jefe no puede saber cuáles le faltan, la pantalla no sirve de nada.
//
// ✅ MICROCOPY APROBADA AL COMPLETO (regla 30): las once del 3-sep-2026 y, ese mismo día, la que
// quedaba suelta —el error de abrir un parte—. Ya no queda marcador en esta pantalla, así que la
// constante que los sujetaba se retiró entera: dejarla vacía habría mantenido el fichero en el
// censo de SCRUM-402 por un literal que ya no pinta nada.

function parteOficinaEuros(n) {
  if (n === null || n === undefined) return '—';
  return fmtMoneyEs(n, (window.appLocale && window.appLocale.currency) || 'EUR');
}

/**
 * SCRUM-1699 · N10 (firma SCRUM-1686 c.21471): cuántas líneas trae el parte, con palabra.
 * Sustituye a «{n} ⚬», un glifo que no decía qué contaba.
 */
function parteOficinaLineas(n) {
  return n === 1 ? '1 línea' : String(n) + ' líneas';
}

/**
 * SCRUM-1699 · N11 (firma SCRUM-1686 c.21471, que extiende a esta pantalla el alcance de las
 * firmadas nº 18-19): las columnas del detalle, en el orden de la fila. La clase es la de la
 * celda de debajo, así la cabecera y la columna comparten anchura.
 */
const PARTE_OFICINA_COLUMNAS = [
  ['po-col-cant', 'Cant.'],
  ['po-col-precio', 'Precio ud.'],
  ['po-col-importe', 'Importe'],
];

// SCRUM-1998 · rótulo REUTILIZADO, no nuevo: la columna de IVA de la factura (R5 de SCRUM-1656 c.23292),
// el mismo que lleva el selector de IVA de cada gasto en la factura del trabajo.
const PARTE_OFICINA_IVA_ROTULO = 'IVA';

/**
 * SCRUM-1998 · el tipo que el selector trae marcado: el de las líneas si TODAS las que lo tienen coinciden;
 * si no hay ninguno o no coinciden, el del documento (`TIPOS_ES[0]`). PURO, para la suite.
 */
function parteOficinaIvaInicial(lineas, tiposEs) {
  const vistos = [];
  (lineas || []).forEach(function (l) {
    const n = l && l.tipoIva !== null && l.tipoIva !== undefined ? Number(l.tipoIva) : null;
    if (n !== null && Number.isFinite(n) && vistos.indexOf(n) === -1) vistos.push(n);
  });
  return vistos.length === 1 ? vistos[0] : tiposEs[0];
}

/** SCRUM-1998 · la fila «IVA» con su selector, o `null` si la pieza de los tipos no está cargada. */
function parteOficinaSelectorIva(lineas, editable) {
  const tipos = typeof window !== 'undefined' ? window.tiposDeIva : null;
  if (!tipos || typeof tipos.montar !== 'function' || !Array.isArray(tipos.TIPOS_ES) || !tipos.TIPOS_ES.length) return null;
  const select = tipos.montar(parteOficinaIvaInicial(lineas, tipos.TIPOS_ES));
  select.disabled = !editable;
  select.setAttribute('data-iva-del-parte', '1');
  const fila = document.createElement('label');
  fila.className = 'po-iva';
  const rotulo = document.createElement('span');
  rotulo.textContent = PARTE_OFICINA_IVA_ROTULO;
  fila.append(rotulo, select);
  return { fila: fila, select: select };
}

const PARTE_OFICINA_SIN_GUARDAR = 'No se han podido guardar los precios';

/**
 * SCRUM-1535c · ¿no se guardó porque el parte se facturó mientras se ponían los precios? Devuelve el parte como está ahora, o `null`.
 *
 * El servidor contesta el mismo 409 `parte_locked` si el parte está en un albarán, y solo los distingue el `message`. No se decide por
 * ese texto: se vuelve a leer el parte y manda su candado. Si no se puede leer, `null`: el error de siempre, con su «Reintentar».
 */
async function parteOficinaYaFacturado(e, id, detalle) {
  if (!e || e.status !== 409 || e.code !== 'parte_locked') return null;
  detalle.innerHTML = '';
  uiSkeletonCards(detalle, 1);
  try {
    const parte = await apiRequest('/admin/partes/' + id + '/oficina');
    const candado = parte && parte.puedeEditarPrecios;
    return candado && !candado.ok && candado.motivo !== 'en_albaran' ? parte : null;
  } catch (_) {
    return null;
  }
}

// ═══════════════════════════════════════════════════════════════════════════════════════
// SCRUM-2198 · «SIN FACTURAR»: la segunda pestaña. Un parte firmado y con precios salía de «Partes por
// valorar» y no entraba en ninguna otra lista. Qué partes son lo decide el servidor (`partesSinFacturar.ts`).
//
// · La fila ABRE el parte, aquí debajo y con sus precios. La lista no emite: la factura se hace con la
//   «+ Nueva factura» que ese parte ya lleva (`parteSalidaFactura`), con su confirmación.
// · Se ofrece con la misma puerta que ese botón (`puedeFacturarse`): sólo admin y sólo con
//   `appDocumentoSuelto === 'factura'` ESTRICTO. Si no, la pantalla queda como siempre, sin pestañas.
// ═══════════════════════════════════════════════════════════════════════════════════════
const PARTE_OFICINA_CABECERAS = {
  valorar: ['Partes por valorar', 'Los partes que tu equipo ya ha firmado y todavía no tienen precios.'],
  facturar: ['Partes sin facturar', 'Firmados, con precio y todavía sin factura. Abre uno para hacerla.'],
};

function parteOficinaOfreceFacturar() {
  return typeof window !== 'undefined' && window.appUserRole === 'admin' && window.appDocumentoSuelto === 'factura';
}

/** «3 partes · 1.234,56 € sin IVA». Se redondea como el total del parte, más abajo: una sola forma por fichero (SCRUM-624). */
function parteOficinaSuma(partes) {
  const suma = partes.reduce(function (t, p) { return t + Number(p.total); }, 0);
  return (partes.length === 1 ? '1 parte' : partes.length + ' partes') + ' · ' + parteOficinaEuros(Math.round(suma * 100) / 100) + ' sin IVA';
}

/** Los que no están en la lista porque su trabajo tiene presupuesto: se dicen, no se callan. */
function parteOficinaConPresupuesto(n) {
  return n === 1
    ? 'Hay 1 parte más de un trabajo con presupuesto. Míralo en el trabajo.'
    : 'Hay ' + n + ' partes más de trabajos con presupuesto. Míralos en cada trabajo.';
}

/** `aria-current` en la fila de ese parte, y sólo en ella (SCRUM-1692). */
function parteOficinaMarcarFila(lista, id) {
  Array.prototype.forEach.call(lista.children, function (fila) {
    if (fila.getAttribute('data-po-parte') === String(id)) fila.setAttribute('aria-current', 'true');
    else fila.removeAttribute('aria-current');
  });
}

/**
 * SCRUM-1535d · abrir un parte desde su fila (o al llegar con uno ya elegido): se marca, se pinta y la pantalla baja hasta él, porque
 * sale debajo de la lista. El foco va a su número, no a una casilla: en el móvil abriría el teclado. Solo al ABRIR: guardar, releer las
 * listas o cambiar de pestaña no pasan por aquí. El movimiento y su «reducir» los pone `html { scroll-behavior }` (styles.css).
 */
function parteOficinaAbrir(id, lista, detalle, container, opts) {
  parteOficinaMarcarFila(lista, id);
  pintarParte(id, detalle, container, opts).then(function () {
    const numero = detalle.querySelector('.pov-parte-numero');
    if (numero) numero.focus({ preventScroll: true });
    if (typeof detalle.scrollIntoView === 'function') detalle.scrollIntoView({ block: 'nearest' });
  });
}

/** SCRUM-1535c · el parte abierto debajo (`null` si no hay ninguno): su fila es la que va marcada, también al repintar la lista. */
function parteOficinaAbierto(detalle) {
  const tarjeta = detalle.firstElementChild;
  return tarjeta ? tarjeta.getAttribute('data-po-abierto') : null;
}

/** SCRUM-1535c · repinta `lista` con `pintar` y deja como estaban la fila marcada y, si el foco estaba en una fila, el foco. */
function parteOficinaRepintar(lista, detalle, pintar) {
  const activo = document.activeElement;
  const enfocada = activo && activo.parentNode === lista ? activo.getAttribute('data-po-parte') : null;
  pintar();
  parteOficinaMarcarFila(lista, parteOficinaAbierto(detalle));
  Array.prototype.forEach.call(lista.children, function (fila) {
    if (enfocada !== null && fila.getAttribute('data-po-parte') === enfocada) fila.focus({ preventScroll: true });
  });
}

/** SCRUM-1535c · un aviso del parte abierto que contesta a lo que se acaba de pulsar: a la vista y con el foco, que se quedó sin botón. */
function parteOficinaEnfocar(aviso) {
  aviso.setAttribute('role', 'alert');
  aviso.setAttribute('tabindex', '-1');
  aviso.focus({ preventScroll: true });
  if (typeof aviso.scrollIntoView === 'function') aviso.scrollIntoView({ block: 'center' });
}

/**
 * Pinta la lista en `lista` y devuelve cuántos hay (`null` = no se ha podido leer). `alAbrir` recibe el id.
 * `alDia`: se relee con la lista a la vista, sin taparla mientras. Si coinciden dos lecturas manda la última: lo hace `apiRequest`.
 */
async function pintarPartesSinFacturar(lista, detalle, alAbrir, reintentar, alDia) {
  if (!alDia) uiSkeletonCards(lista, 3);
  let datos = null;
  try {
    datos = await apiRequest('/admin/partes/oficina/pendientes?vista=sin-facturar');
  } catch (_e) { /* se dice abajo, igual que una respuesta con otra forma */ }
  if (!datos || !Array.isArray(datos.partes)) {
    uiErrorState(lista, 'No se han podido cargar los partes', reintentar);
    return null;
  }
  const partes = datos.partes;
  parteOficinaRepintar(lista, detalle, function () { pintarFilasSinFacturar(lista, datos, alAbrir); });
  return partes.length;
}

function pintarFilasSinFacturar(lista, datos, alAbrir) {
  const partes = datos.partes;
  lista.innerHTML = '';
  if (!partes.length) {
    const vacio = document.createElement('div');
    vacio.className = 'customers-card';
    vacio.innerHTML = '<div class="empty-state"><div class="empty-state-icon">✅</div>'
      + '<div class="empty-state-title">No te queda ningún parte por facturar.</div></div>';
    lista.appendChild(vacio);
  } else {
    const suma = document.createElement('p');
    suma.className = 'pov-suma';
    suma.textContent = parteOficinaSuma(partes);
    lista.appendChild(suma);
  }
  partes.forEach(function (p) {
    // La misma fila que en «Por valorar» (SCRUM-1562c): un botón nativo.
    const fila = document.createElement('button');
    fila.type = 'button';
    fila.className = 'customers-card';
    fila.setAttribute('data-po-parte', String(p.id));
    const dia = p.firmadoDia ? p.firmadoDia.split('-').reverse().join('/') : '';
    fila.innerHTML =
      '<span><span class="pov-fila-numero">' + escHtml(p.numero || ('#' + p.id)) + '</span>'
      + '<span class="pov-fila-obra">'
      + escHtml([p.clienteNombre, p.obra].filter(Boolean).join(' · ') || '—') + '</span>'
      + (dia ? '<span class="pov-fila-obra">' + escHtml('Firmado el ' + dia) + '</span>' : '') + '</span>'
      + '<span class="pov-fila-importe">' + escHtml(parteOficinaEuros(p.total)) + '</span>';
    fila.addEventListener('click', function () { alAbrir(p.id); });
    lista.appendChild(fila);
  });
  if (datos.conPresupuesto > 0) {
    const nota = document.createElement('p');
    nota.className = 'pov-nota';
    nota.textContent = parteOficinaConPresupuesto(datos.conPresupuesto);
    lista.appendChild(nota);
  }
}

/** Las dos pestañas. `lugares`: los nodos de la pantalla. Abre siempre en «Por valorar». Devuelve cómo poner al día la segunda. */
function montarPestanasDeOficina(tira, lugares, container, opts) {
  function abrir(id) {
    parteOficinaAbrir(id, lugares.sinFacturar, lugares.detalle, container, opts);
  }
  const contador = document.createElement('span');
  contador.className = 'badge badge-amber';
  contador.hidden = true;
  function cargar(alDia) {
    return pintarPartesSinFacturar(lugares.sinFacturar, lugares.detalle, abrir, function () { cargar(); }, alDia).then(function (n) {
      contador.hidden = !n;
      contador.textContent = n ? String(n) : '';
    });
  }
  const botones = [['valorar', 'Por valorar'], ['facturar', 'Sin facturar']].map(function (par) {
    const clave = par[0];
    const b = document.createElement('button');
    b.type = 'button';
    b.className = clave === 'valorar' ? 'data-card-tab active' : 'data-card-tab';
    b.setAttribute('role', 'tab');
    b.setAttribute('aria-selected', String(clave === 'valorar'));
    b.setAttribute('data-po-pestana', clave);
    b.textContent = par[1];
    b.addEventListener('click', function () {
      if (b.getAttribute('aria-selected') === 'true') return;
      botones.forEach(function (otro) {
        otro.classList.toggle('active', otro === b);
        otro.setAttribute('aria-selected', String(otro === b));
      });
      lugares.titulo.textContent = PARTE_OFICINA_CABECERAS[clave][0];
      lugares.subtitulo.textContent = PARTE_OFICINA_CABECERAS[clave][1];
      lugares.lista.hidden = clave !== 'valorar';
      lugares.sinFacturar.hidden = clave !== 'facturar';
      lugares.detalle.innerHTML = '';
      parteOficinaMarcarFila(lugares.lista, null);
      // Se vuelve a pedir: el parte que se acaba de valorar en la otra pestaña ya tiene que estar aquí.
      if (clave === 'facturar') cargar();
    });
    tira.appendChild(b);
    return b;
  });
  botones[1].appendChild(contador);
  tira.className = 'data-card-tabs pov-pestanas';
  tira.setAttribute('role', 'tablist');
  tira.setAttribute('aria-label', 'Partes');
  tira.hidden = false;
  cargar();
  return function () { cargar(true); };
}

/** La pantalla: la lista de lo que falta por valorar, y el parte elegido al lado. */
async function renderPartesOficinaView(container, opts) {
  container.innerHTML =
    '<div class="pov-pantalla">'
    + '<div id="po-pestanas" hidden></div>'
    + '<div class="customers-card" id="po-cabecera">'
    + '<h2 class="pov-titulo">'
    + 'Partes por valorar</h2>'
    + '<p class="pov-subtitulo">'
    + 'Los partes que tu equipo ya ha firmado y todavía no tienen precios.</p>'
    + '</div>'
    + '<div id="po-lista"></div>'
    + '<div id="po-por-emitir" hidden></div>'
    + '<div id="po-detalle" class="pov-detalle"></div>'
    + '</div>';

  const lista = document.getElementById('po-lista');
  const detalle = document.getElementById('po-detalle');
  uiSkeletonCards(lista, 3);
  // SCRUM-1535c · al cambiar el parte abierto (precios guardados, o facturado desde otro sitio) se releen las dos listas y el número del
  // menú. Si una lectura falla se dice en su lista: el parte abierto, con lo que sí se guardó, no se toca.
  let alDiaSinFacturar = null;
  async function alDiaPorValorar() {
    let datos = null;
    try {
      datos = await apiRequest('/admin/partes/oficina/pendientes');
    } catch (_e) { /* se dice abajo */ }
    if (typeof contarPartesPorValorar === 'function') {
      contarPartesPorValorar(document, async function () { return datos; }, window.appUserRole);
    }
    if (!datos) { uiErrorState(lista, 'No se han podido cargar los partes', alDiaPorValorar); return; }
    parteOficinaRepintar(lista, detalle, function () { pintarPartesPorValorar(lista, datos, detalle, container, opts); });
  }
  opts = Object.assign({}, opts, {
    alCambiarElParte: function () {
      alDiaPorValorar();
      if (alDiaSinFacturar) alDiaSinFacturar();
    },
  });
  if (parteOficinaOfreceFacturar()) {
    const cabecera = document.getElementById('po-cabecera').children;
    alDiaSinFacturar = montarPestanasDeOficina(document.getElementById('po-pestanas'), {
      titulo: cabecera[0],
      subtitulo: cabecera[1],
      lista: lista,
      sinFacturar: document.getElementById('po-por-emitir'),
      detalle: detalle,
    }, container, opts);
  }

  let datos;
  try {
    datos = await apiRequest('/admin/partes/oficina/pendientes');
  } catch (e) {
    uiErrorState(lista, 'No se han podido cargar los partes',
      function () { renderPartesOficinaView(container, opts); });
    return;
  }

  // SCRUM-1899 P1 · se llega con un parte YA elegido: «Poner precios» del detalle del parte o de su fila
  // (`parteDetailView.js`, `salidaValorarDelParte`). Se abre ese, sin pulsar nada, y se marca su fila.
  // Sólo un entero positivo: cualquier otra cosa es «no viene ninguno», y la pantalla espera como siempre.
  const pedido = opts && Number(opts.parteId);
  const abrirAlEntrar = Number.isInteger(pedido) && pedido > 0 ? pedido : null;
  function abrirFila(id) { parteOficinaAbrir(id, lista, detalle, container, opts); }
  pintarPartesPorValorar(lista, datos, detalle, container, opts);
  // Se abre también si la lista está vacía: si otro lo valoró mientras, aquí se ve con sus precios (y su factura).
  if (abrirAlEntrar) abrirFila(abrirAlEntrar);
}

function pintarPartesPorValorar(lista, datos, detalle, container, opts) {
  const pendientes = (datos && datos.pendientes) || [];
  const leidos = datos && typeof datos.firmadosLeidos === 'number' ? datos.firmadosLeidos : null;

  if (!pendientes.length) {
    // 🔴 CERO NO ES UNA SOLA COSA, y aquí se distinguen las dos: «no queda ninguno» es una buena
    // noticia; «no he podido leerlos» es una avería que no se puede pintar como una buena noticia.
    // El servidor manda `firmadosLeidos` justo para esto.
    var texto = leidos === null
      ? 'No se han podido leer tus partes firmados — vuelve a intentarlo'
      : 'No te queda ningún parte por valorar.';
    lista.innerHTML = '<div class="customers-card"><div class="empty-state">'
      + '<div class="empty-state-icon">' + (leidos === null ? '⚠️' : '✅') + '</div>'
      + '<div class="empty-state-title">' + escHtml(texto) + '</div></div></div>';
    return;
  }

  lista.innerHTML = '';
  pendientes.forEach(function (p) {
    // SCRUM-1562c · la fila es un BOTÓN nativo, no un `div` con clic: era la única puerta para valorar
    // un parte y con teclado no se abría. El foco, Enter y Espacio los da el navegador; el ratón pulsa
    // la tarjeta entera, como antes. Dentro de un botón sólo cabe contenido en línea: `span` en bloque.
    const fila = document.createElement('button');
    fila.type = 'button';
    // La clase se queda EXACTAMENTE en `customers-card`: el banco de SCRUM-1285 localiza la fila así.
    // Su CSS de botón cuelga de `#po-lista > button.customers-card`.
    fila.className = 'customers-card';
    fila.setAttribute('data-po-parte', String(p.id)); // SCRUM-1899 P1: la fila del parte que llega en `parteId`
    fila.style.cssText = 'display:flex;align-items:center;justify-content:space-between;gap:12px;'
      + 'padding:12px 14px;margin-bottom:8px;cursor:pointer';
    fila.innerHTML =
      '<span><span class="pov-fila-numero">' + escHtml(p.numero || ('#' + p.id)) + '</span>'
      + '<span class="pov-fila-obra">'
      + escHtml([p.clienteNombre, p.obra].filter(Boolean).join(' · ') || '—') + '</span></span>'
      + '<span class="pov-fila-lineas">' + escHtml(parteOficinaLineas(p.lineas.length)) + '</span>';
    // SCRUM-1692 · la fila ABIERTA se marca: sin esto el detalle de abajo parecía un duplicado de una
    // fila cualquiera. `aria-current` lo anuncia el lector de pantalla; el estilo cuelga de ese mismo
    // atributo en la hoja (no de una clase: el banco de SCRUM-1285 exige `className` exacto).
    fila.addEventListener('click', function () { parteOficinaAbrir(p.id, lista, detalle, container, opts); });
    lista.appendChild(fila);
  });
}

/**
 * El parte elegido, con sus dos bloques y una casilla de precio por línea.
 *
 * `yaTraido` evita una segunda vuelta a la red tras guardar: el PATCH ya contesta con la vista
 * de oficina, que es exactamente lo que esta pantalla necesita.
 *
 * SCRUM-1535c · `sinGuardar`: se llega aquí porque el servidor no guardó los precios, al haberse facturado
 * el parte mientras tanto. El aviso lo dice y se trae a la vista: «Guardar precios» estaba debajo de las líneas.
 */
async function pintarParte(id, detalle, container, opts, yaTraido, sinGuardar) {
  detalle.innerHTML = '';
  uiSkeletonCards(detalle, 1);

  let parte = yaTraido || null;
  if (!parte) {
    try {
      parte = await apiRequest('/admin/partes/' + id + '/oficina');
    } catch (e) {
      uiErrorState(detalle, 'No se ha podido abrir el parte',
        function () { pintarParte(id, detalle, container, opts); });
      return;
    }
  }

  detalle.innerHTML = '';
  const card = document.createElement('div');
  card.className = 'customers-card';
  card.setAttribute('data-po-abierto', String(id));
  detalle.appendChild(card);

  const cab = document.createElement('div');
  cab.style.cssText = 'display:flex;justify-content:space-between;align-items:baseline;margin-bottom:12px';
  cab.innerHTML =
    '<div><div class="pov-parte-numero" tabindex="-1">' + escHtml(parte.numero) + '</div>'
    + '<div class="pov-parte-obra">'
    + escHtml([parte.clienteNombre, parte.obra].filter(Boolean).join(' · ') || '—') + '</div></div>'
    + '<div id="po-total" class="pov-parte-total"></div>';
  card.appendChild(cab);

  // 🔴 SI EL PARTE YA ESTÁ FACTURADO, NO SE OFRECE TOCAR NADA. El candado lo decide el servidor y
  // viaja resuelto (`puedeEditarPrecios`): la pantalla no vuelve a decidir la regla — dos sitios
  // decidiendo lo mismo acaban discrepando, y el que se equivoca es el de la pantalla.
  const editable = !!(parte.puedeEditarPrecios && parte.puedeEditarPrecios.ok);
  // SCRUM-2141 · cerrado por estar en un albarán no es «ya está facturado»: ahí ese aviso sería falso.
  const enAlbaran = !!parte.puedeEditarPrecios && parte.puedeEditarPrecios.motivo === 'en_albaran';
  if (!editable && !enAlbaran) {
    const aviso = document.createElement('p');
    // SCRUM-1535c · `alert` sin tono no se ve (styles.css la oculta). Se enseña por este atributo, con los colores de Aviso.
    // El `motivo` del servidor no se añade: repetía lo mismo con otras palabras.
    aviso.className = 'alert';
    aviso.setAttribute('data-precios-cerrados', '1');
    aviso.textContent = (sinGuardar ? PARTE_OFICINA_SIN_GUARDAR + '. ' : '')
      + 'Este parte ya está facturado: sus precios no se tocan.';
    card.appendChild(aviso);
    if (sinGuardar) parteOficinaEnfocar(aviso);
  }

  const entradas = [];
  // LOS DOS BLOQUES DEL PAPEL, y en su orden. Una línea sin bloque cae en el primero.
  [['mano_obra', 'Mano de obra'], ['materiales', 'Materiales']]
    .forEach(function (par, i) {
      const clave = par[0];
      const deEsteBloque = parte.lineas
        .map(function (l, indice) { return { l: l, indice: indice }; })
        .filter(function (x) {
          return i === 0 ? (x.l.bloque !== 'materiales') : (x.l.bloque === 'materiales');
        });
      if (!deEsteBloque.length) return;

      // SCRUM-1699 · N11: el rótulo del bloque es también la CABECERA de sus columnas. Las anchuras
      // salen de las mismas clases que las celdas de abajo, para que el rótulo no se separe de su
      // columna si una de las dos cambia.
      const h = document.createElement('div');
      h.className = 'po-bloque-cab';
      const rotulo = document.createElement('span');
      rotulo.className = 'po-col-desc';
      rotulo.textContent = par[1];
      h.appendChild(rotulo);
      PARTE_OFICINA_COLUMNAS.forEach(function (col) {
        const c = document.createElement('span');
        c.className = col[0];
        c.textContent = col[1];
        h.appendChild(c);
      });
      card.appendChild(h);

      deEsteBloque.forEach(function (x) {
        const f = document.createElement('div');
        f.className = 'po-linea';
        f.innerHTML =
          '<div class="po-col-desc">' + escHtml(x.l.descripcion || '—') + '</div>'
          + '<div class="po-col-cant">'
          + escHtml(x.l.unds === null ? '—' : fmtNumeroEs(x.l.unds)) + '</div>';
        const inp = document.createElement('input');
        inp.type = 'number';
        inp.step = '0.01';
        inp.min = '0';
        inp.className = 'po-col-precio';
        inp.value = x.l.precioUnitario === null ? '' : String(x.l.precioUnitario);
        inp.disabled = !editable;
        inp.setAttribute('aria-label', 'Precio por unidad');
        const imp = document.createElement('div');
        imp.className = 'po-col-importe';
        imp.textContent = parteOficinaEuros(x.l.importe);
        f.appendChild(inp);
        f.appendChild(imp);
        card.appendChild(f);
        entradas.push({ indice: x.indice, id: x.l.id, input: inp, importe: imp, unds: x.l.unds });
      });
    });

  function repintarTotal() {
    let t = 0;
    entradas.forEach(function (e) {
      const p = e.input.value === '' ? null : Number(e.input.value);
      const i = p === null || e.unds === null || !Number.isFinite(p * e.unds) ? null : p * e.unds;
      e.importe.textContent = parteOficinaEuros(i === null ? null : Math.round(i * 100) / 100);
      t += i || 0;
    });
    document.getElementById('po-total').textContent = parteOficinaEuros(Math.round(t * 100) / 100);
  }
  entradas.forEach(function (e) { e.input.addEventListener('input', repintarTotal); });
  repintarTotal();

  // SCRUM-1998 ③ · EL IVA DEL PARTE. Sin él la emisión no sale (409 `parte_sin_precio`) y la pantalla
  // volvía a ofrecer «Poner precios»: un bucle. Un selector con los tipos de la casa (`tiposDeIva`, SCRUM-611)
  // y preseleccionado: el que ya tienen las líneas si es uno solo; si no, el del documento, que es el primero
  // de la lista (`TIPOS_ES[0]`, el mismo criterio del pie de SCRUM-1980). La oficina solo confirma.
  // Va en PORCENTAJE (21), la unidad que el PATCH acepta desde 1998. Sin la pieza no se pinta (fail-closed):
  // el guardado sigue sin mandar `tipoIva`, como antes, y el parte sigue «sin valorar».
  const selectorIva = parteOficinaSelectorIva(parte.lineas, editable);
  if (selectorIva) {
    card.appendChild(selectorIva.fila);
    // El aviso del 10 % (SCRUM-1804), el mismo de la línea del presupuesto: su texto es `COPY_IVA_10`.
    if (typeof window.tiposDeIva.conectarAvisoIvaAlDiez === 'function') {
      window.tiposDeIva.conectarAvisoIvaAlDiez(selectorIva.select, null, { trasDe: selectorIva.fila });
    }
  }

  if (!editable) return;

  function haCambiado() {
    if (opts && typeof opts.alCambiarElParte === 'function') opts.alCambiarElParte();
  }

  const guardar = document.createElement('button');
  guardar.className = 'btn-primary';
  guardar.style.cssText = 'width:100%;margin-top:14px';
  guardar.textContent = 'Guardar precios';
  guardar.setAttribute('data-po-guardar', '1');
  card.appendChild(guardar);

  // SCRUM-1695 · N5, «tras valorar»: con los precios puestos, el parte puede dar su albarán. Es la MISMA
  // pieza que en el parte (`window.parteSalidaAlbaran`), y si se puede lo dice el servidor. Los dos datos
  // vienen en la respuesta del PATCH, así que aparece al quedar guardado el último precio.
  const salidaAlbaran = parte.sinValorar === false && typeof window.parteSalidaAlbaran === 'function'
    ? window.parteSalidaAlbaran(parte)
    : null;
  if (salidaAlbaran) card.appendChild(salidaAlbaran);

  // SCRUM-1899 P1 · EL ÚLTIMO TRAMO DEL CAMINO: con los precios puestos, la factura sale AQUÍ. Es la
  // MISMA pieza que en el parte y en su fila (`window.parteSalidaFactura`, parteDetailView.js, SCRUM-1780):
  // su regla fail-closed, su rótulo y su confirmación antes de emitir. Esta vista trae todo lo que la regla
  // lee (`serializeParteParaLaOficina`: candados, `invoiceId`, `sinValorar`). `soloEmitir`: aquí no se
  // ofrece «Poner precios», que sería mandar a esta misma pantalla. Tras guardar se repinta con lo que
  // devuelve el servidor, así que aparece en cuanto el último precio queda guardado. Cero texto nuevo.
  const salidaFactura = typeof window.parteSalidaFactura === 'function'
    ? window.parteSalidaFactura(parte, {
      soloEmitir: true,
      // SCRUM-1986h · el parte cambió mientras se emitía: se abre otra vez, con los precios de ahora. Si no se
      // puede leer, `pintarParte` deja su «No se ha podido abrir el parte» y los precios viejos no se quedan.
      releerElParte: async function () {
        if (detalle.firstElementChild !== card) return null; // mientras, se abrió otro parte
        await pintarParte(parte.id, detalle, container, opts);
        haCambiado();
        // SCRUM-1535c · si lo que cambió es que ya está facturado, lo dice su aviso y basta: «Míralo de nuevo antes de
        // continuar» encima sobraría, porque no hay nada que continuar. Ése recibe el foco, como lo recibiría el otro.
        const cerrado = detalle.querySelector('[data-precios-cerrados]');
        if (!cerrado) return detalle;
        parteOficinaEnfocar(cerrado);
        return null;
      },
    })
    : null;
  if (salidaFactura) {
    salidaFactura.className = 'parte-salida-presupuesto'; // el hueco y el ancho de su gemela en el parte
    card.appendChild(salidaFactura);
  }

  guardar.onclick = function () {
    const precios = entradas.map(function (e) {
      // SCRUM-889 · con el id: si el técnico quitó esa línea mientras, el precio no cae en la de detrás.
      const p = { indice: e.indice, id: e.id, precioUnitario: e.input.value === '' ? null : Number(e.input.value) };
      if (selectorIva) p.tipoIva = Number(selectorIva.select.value); // SCRUM-1998: en porcentaje
      return p;
    });
    // 🔴 SCRUM-1285 · la tarjeta ENTERA queda congelada mientras vuelve el PATCH: el repintado de
    // abajo pinta lo del servidor, y lo que se tecleara entretanto desaparecería sin aviso.
    congelarMientrasGuarda(card, function () {
      return apiRequest('/admin/partes/' + parte.id, {
        method: 'PATCH',
        body: JSON.stringify({ precios: precios }),
      });
    }).then(function (actualizado) {
      // 🔴 SE REPINTA CON LO QUE DEVUELVE EL SERVIDOR, no con lo que había en la pantalla: es la
      // única forma de que el jefe vea LO QUE SE GUARDÓ y no lo que él tecleó. Si el servidor
      // hubiera redondeado o rechazado algo, aquí se ve.
      pintarParte(actualizado.id, detalle, container, opts, actualizado);
      // SCRUM-1535c · el botón pulsado ya no está: el foco pasa al nuevo, salvo que ya se esté en otro sitio de la pantalla.
      const activo = document.activeElement;
      const nuevo = detalle.querySelector('[data-po-guardar]');
      if (nuevo && (!activo || activo === document.body)) nuevo.focus({ preventScroll: true });
      haCambiado();
    }).catch(async function (e) {
      const facturado = await parteOficinaYaFacturado(e, parte.id, detalle);
      if (facturado) { pintarParte(parte.id, detalle, container, opts, facturado, true); haCambiado(); return; }
      uiErrorState(detalle, PARTE_OFICINA_SIN_GUARDAR,
        function () { pintarParte(parte.id, detalle, container, opts); });
    });
  };
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = {
    renderPartesOficinaView: renderPartesOficinaView,
    parteOficinaIvaInicial: parteOficinaIvaInicial, // SCRUM-1998
  };
}
