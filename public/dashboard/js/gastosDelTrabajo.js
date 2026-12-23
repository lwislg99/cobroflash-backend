// public/dashboard/js/gastosDelTrabajo.js — SCRUM-1898b / SCRUM-1902 · tramo FRONT (S2)
// Versión: Hotfix del piloto (SCRUM-1893).
//
// EL GASTO ES DEL TRABAJO (decisión del fundador, SCRUM-1898 c.23115). Este fichero reúne las tres
// piezas de pantalla de la maqueta de S4 (`MAQUETA-GASTOS-OPERARIO.md` §②), que comparten textos,
// número y regla de «quién ve el dinero»:
//
//   (a) `abrirGastoCorto` — el alta del OPERARIO desde la ficha: foto, concepto e importe. El
//       desglose fiscal no se le enseña (lo completa el jefe en Gastos, con la foto delante).
//   (b) `pintarFilasDeGastos` — la lista «Gastos de este trabajo» de la ficha. (Más abajo.)
//   (c) el panel del editor de presupuesto vive en `gastosEnElEditor.js` (otra pantalla).
//
// 🔴 SIN IA. Gemini quedó apagado (SCRUM-1919) y los dos textos de la lectura —«Leyendo el ticket…» y
// «✦ leído del ticket»— están firmados pero CONGELADOS hasta que haya lector de foto local (nº35). Aquí
// no se llama a `/leer-ticket` ni se pinta ninguno de los dos.
//
// Va ANTES de `gastosEnElEditor.js`, `quotesView.js` y `jobDetailView.js` en `index.html`: los consumen. Lo que usa
// de otros ficheros (`apiRequest`, `cabeceraModal`, `fotoParaGuardar`, `showToast`) lo busca al
// LLAMAR, no al cargar, así que el orden respecto a ellos no importa.

/**
 * LOS TEXTOS, firmados. Uso nº35 de la delegación (SCRUM-1656 c.23140, letra intacta) y nº36
 * (c.23144, el pie del jefe). Ninguno se reescribe aquí: un cambio de letra es una firma nueva.
 * Los que NO están en esta lista son textos que ya existían en el producto (se citan donde se usan).
 */
const TEXTOS_GASTOS_DEL_TRABAJO = Object.freeze({
  boton: '+ Gasto',
  tituloModal: 'Gasto de este trabajo',
  hacerFoto: '📷 Foto del ticket', // APROBADO por delegación del fundador · SCRUM-1656 comentario 23478 (SCRUM-2045)
  guardar: 'Guardar gasto',
  sinValorar: '○ sin valorar',
  enPresupuesto: (n) => `✓ en el presupuesto ${n}`,
  botonPanel: (n) => `+ Gastos de este trabajo (${n})`,
  precioAlCliente: 'Precio al cliente',
  ponUnPrecio: 'pon un precio',
  costeNoPasa: 'El coste no pasa al cliente: solo el precio que pongas.',
  ticket: '(ticket)',
  // nº37 (SCRUM-1656 c.23145): con N=1, el singular. Con N≥2, la letra del nº35.
  anadirLineas: (n) => (n === 1 ? 'Añadir 1 línea' : `Añadir ${n} líneas`),
  pieDelJefe: (coste, valorado) => `Coste ${coste} · Valorado ${valorado}`,
});

// SCRUM-1994 · el RASTRO del gasto en el parte: el resumen junto a «+ Gasto», que lleva a la pestaña
// «Gastos» del trabajo. «1 gasto» / «N gastos» son los de la línea de la ficha (`resumenDeGastos`,
// SCRUM-917); lo nuevo es « en este trabajo» (el gasto es del TRABAJO, no del parte) y, al jefe, el
// importe detrás de « · ». Ficha en `docs/microcopy/2026-12-09-SCRUM-1994-rastro-del-gasto.md`.
const TEXTOS_GASTOS_EN_EL_PARTE = Object.freeze({
  enEsteTrabajo: (resumen) => `${resumen} en este trabajo`, // APROBADO por el orquestador por delegación del fundador el 9-dic-2026 (SCRUM-1656 comentario 23294)
  conImporte: (texto, importe) => `${texto} · ${importe}`, // APROBADO por el orquestador por delegación del fundador el 9-dic-2026 (SCRUM-1656 comentario 23294)
});

/**
 * SCRUM-1994 · lo que dice el resumen del parte, o '' = no se pinta.
 *
 * '' si la lista no llegó (no es un array: «no pude mirar» no es «no hay»), si está vacía (sin gastos no
 * hay rastro que enseñar) o si falta `resumenDeGastos`. `veEconomia` (lista blanca, `puedeVerEconomia`):
 * solo entonces el importe — al operario no, como en la pestaña (maqueta §②: no ve el total del coste).
 * Y el importe solo si TODAS las filas tienen un importe legible y la misma moneda: un total que se salta
 * filas es un total falso; sin él, el resumen dice lo que sí sabe.
 */
function resumenDeGastosEnElParte(gastos, veEconomia, monedaPorDefecto) {
  if (!Array.isArray(gastos) || !gastos.length) return '';
  const texto = resumenDeLaCuentaDeGastos(gastos.length, null, null);
  if (!texto) return '';
  if (!veEconomia || typeof fmtMoneyEs !== 'function') return texto;
  const monedas = new Set(gastos.map((g) => (g && g.currency) || monedaPorDefecto || 'EUR'));
  if (monedas.size !== 1) return texto;
  let suma = 0;
  for (const g of gastos) {
    const a = Number(g && g.amount);
    if (!Number.isFinite(a)) return texto;
    suma += a;
  }
  return resumenDeLaCuentaDeGastos(gastos.length, Math.round(suma * 100) / 100, [...monedas][0]);
}

/**
 * SCRUM-1994b · el mismo resumen a partir de la CUENTA que trae el propio parte (`gastosDelTrabajo` de
 * `GET /admin/partes/:id`), para pintarlo AL ABRIR sin pedir la lista. '' si la cuenta no es un entero
 * ≥ 1. Sin `importe` (el servidor no lo manda a quien no ve la economía) o sin moneda, solo la cuenta.
 * Los rótulos son los firmados (c.23294): no hay texto nuevo.
 */
function resumenDeLaCuentaDeGastos(cuenta, importe, moneda) {
  if (!Number.isInteger(cuenta) || cuenta < 1) return '';
  const contar = typeof resumenDeGastos === 'function' ? resumenDeGastos : (typeof window !== 'undefined' ? window.resumenDeGastos : null);
  const base = typeof contar === 'function' ? contar(cuenta) : '';
  if (!base) return '';
  const T = TEXTOS_GASTOS_EN_EL_PARTE;
  const texto = T.enEsteTrabajo(base);
  if (importe === null || importe === undefined || typeof importe !== 'number' || !Number.isFinite(importe)
    || !moneda || typeof fmtMoneyEs !== 'function') return texto;
  return T.conImporte(texto, fmtMoneyEs(importe, moneda));
}

// Textos que YA existían (se reutilizan, no se inventan): los del modal del jefe (`expensesView.js`).
const TEXTOS_GASTO_EXISTENTES = Object.freeze({
  concepto: 'Concepto *',
  importe: 'Importe *',
  conceptoObligatorio: 'El concepto es obligatorio.',
  importeMayorQueCero: 'El importe debe ser mayor que 0.',
  errorAlGuardar: 'Error al guardar.',
  guardando: 'Guardando…',
  anadido: '✓ Gasto añadido a este trabajo.',
  cancelar: 'Cancelar',
});

/**
 * Un importe TECLEADO en un móvil español: «12,10», «12.10», «1.234,56». Devuelve `NaN` si no se
 * puede leer, NUNCA un 0 ni un 1 (SCRUM-271: el defecto de `Number('') || 1`). Quien llama VALIDA.
 * El campo es `type=text` + `inputmode=decimal` a propósito: un `type=number` deja al navegador
 * sanear la coma, y cuando no puede devuelve cadena vacía sin decir nada.
 */
function importeTecleado(valor) {
  const s = String(valor == null ? '' : valor).trim().replace(/\s/g, '');
  if (!s) return NaN;
  const normal = s.includes(',') ? s.replace(/\./g, '').replace(',', '.') : s;
  if (!/^\d+(\.\d+)?$/.test(normal)) return NaN;
  const n = Number(normal);
  return Number.isFinite(n) ? Math.round(n * 100) / 100 : NaN;
}

/**
 * (a) · EL ALTA CORTA DEL OPERARIO, desde la ficha de SU trabajo.
 *
 * Tres campos —foto, concepto, importe—, la fecha es hoy, el trabajo es éste y el autor lo pone el
 * servidor con la sesión (`teamMemberId`). La categoría no viaja: la columna tiene su valor por
 * defecto (`otros`) y la ruta también.
 *
 * `job`: `{ id, titulo }`. `alGuardar`: lo que se hace DESPUÉS de cerrar (la ficha vuelve a pedir su
 * lista: el gasto tiene que VERSE, no solo anunciarse con un toast — maqueta §② (a), último punto).
 */
function abrirGastoCorto(job, alGuardar) {
  if (!job || job.id == null) return;
  if (document.getElementById('gasto-corto')) return;
  const T = TEXTOS_GASTOS_DEL_TRABAJO;
  const E = TEXTOS_GASTO_EXISTENTES;

  const fondo = document.createElement('div');
  fondo.className = 'modal-overlay';
  fondo.id = 'gasto-corto';
  const modal = document.createElement('div');
  modal.className = 'modal gasto-corto';
  modal.setAttribute('role', 'dialog');
  modal.setAttribute('aria-modal', 'true');
  // Se BORRA, no se esconde (SCRUM-777: un overlay escondido deja al «?» de ayuda apagado), y con la
  // forma que el censo de ese guard sabe leer — la misma que `closeExpModal` del modal del jefe.
  const cerrar = () => { document.getElementById('gasto-corto')?.remove(); };
  if (typeof cabeceraModal === 'function') {
    modal.appendChild(cabeceraModal({ titulo: T.tituloModal, idCierre: 'gasto-corto-cerrar' }));
  } else {
    const h = document.createElement('h3');
    h.className = 'modal-title';
    h.textContent = T.tituloModal;
    modal.appendChild(h);
  }

  const cuerpo = document.createElement('div');
  cuerpo.className = 'modal-body gasto-corto__cuerpo';

  // De qué trabajo es: el operario lo lee antes de guardar. Es el nombre que la ficha ya enseña.
  const deQue = document.createElement('p');
  deQue.className = 'gasto-corto__trabajo';
  deQue.textContent = job.titulo || '';
  if (deQue.textContent) cuerpo.appendChild(deQue);

  // ── LA FOTO. Opcional: sin ticket se teclea y se guarda igual.
  // SCRUM-2045 (petición del PILOTO-1, 11-dic-2026: «ademas de sacar fotos con el movil elegirlas de
  // la galeria») · SIN `capture`: con él, el móvil abría la cámara directamente; sin él, Android e
  // iOS ofrecen hacer la foto O cogerla de la galería. Este modal tiene un solo botón, no dos como
  // el del jefe (que conserva su «Hacer foto» con cámara al lado de «Elegir foto»).
  const foto = document.createElement('input');
  foto.type = 'file';
  foto.id = 'gasto-corto-foto';
  foto.accept = 'image/*';
  foto.className = 'gasto-corto__fichero';
  const btnFoto = document.createElement('button');
  btnFoto.type = 'button';
  btnFoto.className = 'btn-secondary gasto-corto__foto';
  btnFoto.textContent = T.hacerFoto;
  btnFoto.addEventListener('click', () => foto.click());
  const vista = document.createElement('img');
  vista.className = 'gasto-corto__vista';
  vista.alt = '';
  vista.hidden = true;
  foto.addEventListener('change', () => {
    const f = foto.files && foto.files[0];
    if (!f || typeof URL === 'undefined' || typeof URL.createObjectURL !== 'function') return;
    vista.src = URL.createObjectURL(f);
    vista.hidden = false;
  });
  cuerpo.append(foto, btnFoto, vista);

  const campo = (id, rotulo, tipo, modoTeclado) => {
    const caja = document.createElement('div');
    caja.className = 'field';
    const label = document.createElement('label');
    label.setAttribute('for', id);
    label.textContent = rotulo;
    const input = document.createElement('input');
    input.id = id;
    input.type = tipo;
    if (modoTeclado) input.setAttribute('inputmode', modoTeclado);
    input.autocomplete = 'off';
    caja.append(label, input);
    cuerpo.appendChild(caja);
    return input;
  };
  const concepto = campo('gasto-corto-concepto', E.concepto, 'text', null);
  const importe = campo('gasto-corto-importe', E.importe, 'text', 'decimal');

  const error = document.createElement('div');
  error.className = 'alert error';
  error.setAttribute('role', 'alert');
  error.hidden = true;
  cuerpo.appendChild(error);
  const decir = (msg) => { error.textContent = msg; error.hidden = false; };

  const pie = document.createElement('div');
  pie.className = 'modal-footer';
  const btnCancelar = document.createElement('button');
  btnCancelar.type = 'button';
  btnCancelar.className = 'btn btn-secondary';
  btnCancelar.textContent = E.cancelar;
  btnCancelar.addEventListener('click', cerrar);
  const btnGuardar = document.createElement('button');
  btnGuardar.type = 'button';
  btnGuardar.className = 'btn btn-primary';
  btnGuardar.textContent = T.guardar;
  pie.append(btnCancelar, btnGuardar);

  modal.append(cuerpo, pie);
  fondo.appendChild(modal);
  document.body.appendChild(fondo);
  const cierre = document.getElementById('gasto-corto-cerrar');
  if (cierre) cierre.addEventListener('click', cerrar);
  fondo.addEventListener('click', (ev) => { if (ev.target === fondo) cerrar(); });

  btnGuardar.addEventListener('click', async () => {
    const c = String(concepto.value || '').trim();
    const a = importeTecleado(importe.value);
    if (!c) { decir(E.conceptoObligatorio); return; }
    if (!(a > 0)) { decir(E.importeMayorQueCero); return; }
    error.hidden = true;
    btnGuardar.disabled = true;
    btnGuardar.textContent = E.guardando;
    try {
      const f = foto.files && foto.files[0];
      // La foto se reduce con LA MISMA función que el modal del jefe (`fotoParaGuardar`, SCRUM-947):
      // una sola regla de tamaño para las dos puertas de alta.
      const receiptData = f && typeof fotoParaGuardar === 'function' ? await fotoParaGuardar(f, 'ticket') : undefined;
      const cuerpoAlta = {
        jobId: Number(job.id),
        concept: c,
        amount: a,
        date: new Date().toISOString().slice(0, 10),
        currency: (window.appLocale && window.appLocale.currency) || 'EUR',
        ...(receiptData !== undefined ? { receiptData } : {}),
      };
      await apiRequest('/admin/expenses', { method: 'POST', body: JSON.stringify(cuerpoAlta) });
      cerrar();
      if (typeof showToast === 'function') showToast(E.anadido);
      if (typeof alGuardar === 'function') await alGuardar();
    } catch (err) {
      const msg = typeof mensajeParaPersona === 'function' ? mensajeParaPersona(err, E.errorAlGuardar) : E.errorAlGuardar;
      decir(msg);
      btnGuardar.disabled = false;
      btnGuardar.textContent = T.guardar;
    }
  });
  try { concepto.focus(); } catch (_) { /* sin foco en el banco */ }
}

/**
 * SCRUM-1979 / SCRUM-1982 · LA PUERTA ÚNICA DEL ALTA DE UN GASTO DE ESTE TRABAJO.
 *
 * Hasta aquí la decisión «qué modal» vivía dentro de la ficha (SCRUM-1898b): el JEFE, el suyo completo
 * (`openExpenseModal`, expensesView.js, con el desglose fiscal); el OPERARIO, el corto. Desde 1979/1982
 * hay TRES botones «+ Gasto» —cabecera de la ficha, pestaña «Gastos» y el parte— y los tres tienen que
 * abrir lo mismo: un solo sitio decide, y ninguno puede quedarse con la regla vieja.
 *
 * La pregunta es la de la economía (`puedeVerEconomia`, lista BLANCA): un rol que no se reconoce cae
 * al corto, que enseña menos — el lado seguro. Lo que falte se busca al LLAMAR, no al cargar.
 *
 * `job`: `{ id, titulo, quoteId }` (`quoteId` solo lo usa el modal del jefe; sin él, `null`).
 * `alGuardar`: lo que se hace tras guardar (la ficha vuelve a pedir su lista; el parte, nada).
 * Devuelve `false` si no hay modal que abrir (quien pinta el botón lo pregunta antes con `hayAltaDeGasto`).
 */
function abreElDelJefe() {
  return typeof window !== 'undefined' && typeof window.puedeVerEconomia === 'function'
    && !!window.puedeVerEconomia(window.appUserRole);
}

function hayAltaDeGasto() {
  return abreElDelJefe() ? typeof openExpenseModal === 'function' : typeof abrirGastoCorto === 'function';
}

function abrirAltaDeGasto(job, alGuardar) {
  if (!job || job.id == null || !hayAltaDeGasto()) return false;
  if (!abreElDelJefe()) {
    abrirGastoCorto({ id: job.id, titulo: job.titulo }, alGuardar);
    return true;
  }
  openExpenseModal(null, {
    job: { id: job.id, quoteId: job.quoteId != null ? job.quoteId : null, titulo: job.titulo },
    onSaved: async () => {
      if (typeof showToast === 'function') showToast(TEXTOS_GASTO_EXISTENTES.anadido);
      if (typeof alGuardar === 'function') await alGuardar();
    },
  });
  return true;
}

/**
 * (b) · ¿QUÉ SE SABE de la valoración de un gasto? Tres respuestas, y la tercera es la que importa:
 *   · `{ quoteId, numeroVisible, importe }` → está en ese presupuesto («✓ en el presupuesto {N}»);
 *   · `null`                                 → el servidor miró y no está («○ sin valorar»);
 *   · ausente (`undefined`)                  → NO SE SABE: el servidor no lo mandó (un técnico, o un
 *     servidor anterior a #3556). No se pinta nada: «no pude mirar» no es «no hay nada».
 */
function estadoDeValoracion(g) {
  if (!g || !Object.prototype.hasOwnProperty.call(g, 'valoradoEn') || g.valoradoEn === undefined) return 'no_se_sabe';
  if (g.valoradoEn === null) return 'sin_valorar';
  return g.valoradoEn && g.valoradoEn.numeroVisible != null ? 'valorado' : 'no_se_sabe';
}

/**
 * (b) · El pie del jefe: la suma del coste y la de lo valorado. `null` si alguna fila no permite
 * calcularlo con verdad (estado desconocido, importe ilegible, o un valorado sin su `importe`): un
 * total que se salta filas en silencio es un total falso.
 */
function sumasDelPie(gastos) {
  if (!Array.isArray(gastos) || !gastos.length) return null;
  let coste = 0;
  let valorado = 0;
  for (const g of gastos) {
    const estado = estadoDeValoracion(g);
    if (estado === 'no_se_sabe') return null;
    const a = Number(g.amount);
    if (!Number.isFinite(a)) return null;
    coste += a;
    if (estado === 'valorado') {
      const v = g.valoradoEn.importe;
      if (typeof v !== 'number' || !Number.isFinite(v)) return null;
      valorado += v;
    }
  }
  return { coste: Math.round(coste * 100) / 100, valorado: Math.round(valorado * 100) / 100 };
}

/**
 * (b) · LAS FILAS de «Gastos de este trabajo» en la ficha.
 *
 * Cada fila: concepto (PRIMER hijo: lo fija SCRUM-1918), importe, fecha y 📷 si hay foto. La foto se
 * abre igual que en la ficha del gasto (`abrirFotoDelGasto`, expensesView.js): pestaña nueva con la
 * ruta `/admin/expenses/:id/foto`, que S1 abrió al técnico en sus trabajos.
 *
 * `o.veEconomia` (lista blanca, `puedeVerEconomia`): solo entonces se pinta quién lo apuntó, el
 * estado de valoración y el pie. Al técnico NO se le pinta aunque la fila lo trajera: la maqueta dice
 * que el operario no ve precios de venta, margen ni el total del coste.
 *
 * `o.nombres`: Map `teamMemberId → nombre` (del equipo). Sin nombre (el dueño, `null`, o un miembro
 * que ya no está) no se escribe nada: no se inventa un autor.
 */
function pintarFilasDeGastos(sec, gastos, o) {
  const T = TEXTOS_GASTOS_DEL_TRABAJO;
  const opc = o || {};
  const cur = opc.cur || 'EUR';
  const dinero = (n, moneda) => (typeof fmtMoneyEs === 'function' ? fmtMoneyEs(n, moneda || cur) : String(n));
  const fechaCorta = typeof opc.fechaCorta === 'function' ? opc.fechaCorta : (d) => String(d || '');
  for (const g of gastos) {
    const fila = document.createElement('div');
    fila.className = 'job-doc-row gasto-fila';
    fila.dataset.gasto = String(g.id);
    const concepto = document.createElement('span');
    concepto.className = 'gasto-fila__concepto';
    // SCRUM-1918: la ruta (listExpenses) devuelve `concept`; sin leerlo, el concepto real salía «—».
    concepto.textContent = g.concept || g.description || g.concepto || '—';
    const importe = document.createElement('strong');
    importe.className = 'gasto-fila__importe';
    importe.textContent = dinero(g.amount, g.currency);
    const cuando = document.createElement('span');
    cuando.className = 'gasto-fila__fecha';
    cuando.textContent = fechaCorta(g.date);
    fila.append(concepto, importe, cuando);
    if (g.tieneFoto) {
      const ver = document.createElement('button');
      ver.type = 'button';
      ver.className = 'btn-ghost btn-sm gasto-fila__foto';
      ver.textContent = '📷';
      // SCRUM-1979 · en la pestaña «Gastos», la foto del ticket EN MINIATURA dentro del MISMO botón (la
      // misma ruta que abre; la sesión va en la cookie, como las fotos del parte). El 📷 sigue siendo el
      // texto del botón: con la miniatura cargada, el CSS lo aparta a la vista; si no carga —una foto
      // que la ruta no sabe servir da 415—, se quita la imagen y vuelve a verse. Un hueco roto no dice nada.
      if (opc.miniatura) {
        const mini = document.createElement('img');
        mini.className = 'gasto-fila__miniatura';
        mini.alt = '';
        mini.loading = 'lazy';
        mini.addEventListener('error', () => {
          mini.remove();
          ver.classList.remove('gasto-fila__foto--mini');
        });
        mini.setAttribute('src', `/admin/expenses/${encodeURIComponent(g.id)}/foto`);
        ver.classList.add('gasto-fila__foto--mini');
        ver.insertBefore(mini, ver.firstChild);
      }
      // «Verla»: el texto que ya lleva el botón de la foto en el alta (`TEXTO_FOTO_VERLA`), aquí
      // como nombre accesible del icono. Sin texto nuevo.
      ver.setAttribute('aria-label', 'Verla');
      ver.addEventListener('click', () => {
        window.open(`/admin/expenses/${encodeURIComponent(g.id)}/foto`, '_blank', 'noopener');
      });
      fila.appendChild(ver);
    }
    if (opc.veEconomia) {
      const nombre = opc.nombres && g.teamMemberId != null ? opc.nombres.get(Number(g.teamMemberId)) : null;
      if (nombre) {
        const autor = document.createElement('span');
        autor.className = 'gasto-fila__autor';
        autor.textContent = nombre;
        fila.appendChild(autor);
      }
      const estado = estadoDeValoracion(g);
      if (estado !== 'no_se_sabe') {
        const marca = document.createElement('span');
        marca.className = 'gasto-fila__estado' + (estado === 'valorado' ? ' gasto-fila__estado--valorado' : '');
        marca.textContent = estado === 'valorado' ? T.enPresupuesto(g.valoradoEn.numeroVisible) : T.sinValorar;
        fila.appendChild(marca);
      }
    }
    sec.appendChild(fila);
  }
  if (opc.veEconomia) {
    const sumas = sumasDelPie(gastos);
    if (sumas) {
      const pie = document.createElement('p');
      pie.className = 'gasto-pie';
      pie.textContent = T.pieDelJefe(dinero(sumas.coste), dinero(sumas.valorado));
      sec.appendChild(pie);
    }
  }
}

if (typeof window !== 'undefined') {
  window.TEXTOS_GASTOS_DEL_TRABAJO = TEXTOS_GASTOS_DEL_TRABAJO;
  window.abrirGastoCorto = abrirGastoCorto;
  window.abrirAltaDeGasto = abrirAltaDeGasto; // SCRUM-1979/1982
  window.hayAltaDeGasto = hayAltaDeGasto; // SCRUM-1979/1982
  window.TEXTOS_GASTOS_EN_EL_PARTE = TEXTOS_GASTOS_EN_EL_PARTE; // SCRUM-1994
  window.resumenDeGastosEnElParte = resumenDeGastosEnElParte; // SCRUM-1994
  window.resumenDeLaCuentaDeGastos = resumenDeLaCuentaDeGastos; // SCRUM-1994b
  window.pintarFilasDeGastos = pintarFilasDeGastos;
  window.estadoDeValoracion = estadoDeValoracion;
  window.importeTecleado = importeTecleado;
}
if (typeof module !== 'undefined' && module.exports) {
  module.exports = { TEXTOS_GASTOS_DEL_TRABAJO, importeTecleado, estadoDeValoracion, sumasDelPie, abrirAltaDeGasto, hayAltaDeGasto };
}
