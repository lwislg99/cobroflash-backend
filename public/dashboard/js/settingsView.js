// public/dashboard/js/settingsView.js

// SCRUM-298 (A8) · LOS TRES RÓTULOS DEL MODO DE EMISIÓN — DOS APROBADOS, UNO DEVUELTO.
//
// **Aprobados por el fundador el 7-ago-2026**, con la condición de verificar cada afirmación
// contra el mecanismo antes de escribirla. Se verificaron, y por eso `receipt` sigue con marcador:
// su texto afirmaba algo que el código NO hace (abajo, en su propia nota).
//
// PROCEDENCIA: `docs/master/SCRUM-298.md`, sección «Microcopy». Ahí está el detalle de qué se midió
// para cada uno y con qué ficheros — no se repite aquí para no tener dos sitios que puedan divergir.
//
// ⚠️ REGLA 26 · Ninguno nombra VeriFactu, la AEAT, Hacienda ni el calendario, y no es casualidad:
// eso se responde SOLO con el guion H2. Hay guard que lo exige, con hermano positivo.
const PENDIENTE_MODO_EMISION = '[PENDIENTE microcopy oficial]';

// SCRUM-1896 · EL LOGO CON VISTA PREVIA. Literales APROBADOS por el orquestador por delegación del
// fundador, SCRUM-1656 c.23137 (uso nº33). `pista` es la versión ENTERA de L6: su condición —que la
// página pública del cliente pinte el logo— está medida (`/pay/invoice` y `/pay/bizum` sirven
// `class="logo-img"`, tests/scrum1647-pago-sin-manejadores-en-linea.test.mjs).
const TEXTOS_LOGO = {
  titulo: 'Así se verá en tus presupuestos', // APROBADO por el orquestador el 3-dic-2026 (SCRUM-1656 c.23137, uso nº33, L1)
  documento: 'Presupuesto', // APROBADO por el orquestador el 3-dic-2026 (SCRUM-1656 c.23137, uso nº33, L2)
  numero: 'Presupuesto #1', // APROBADO por el orquestador el 3-dic-2026 (SCRUM-1656 c.23137, uso nº33, L2)
  pendiente: 'Todavía no está guardado. Pulsa «Guardar cambios» para usarlo.', // APROBADO por el orquestador el 3-dic-2026 (SCRUM-1656 c.23137, uso nº33, L3)
  pesado: 'El logo pesa demasiado (máx. 10 MB). Prueba con una imagen más ligera.', // APROBADO por el orquestador el 3-dic-2026 (SCRUM-1656 c.23137, uso nº33, L4)
  pequeno: 'Tu logo es pequeño y puede verse borroso en el PDF. Si tienes uno más grande, mejor.', // APROBADO por el orquestador el 3-dic-2026 (SCRUM-1656 c.23137, uso nº33, L5)
  pista: 'PNG, JPG o WebP, hasta 10 MB. Saldrá en tus PDFs y en la página que ve tu cliente.', // APROBADO por el orquestador el 3-dic-2026 (SCRUM-1656 c.23137, uso nº33, L6 entera)
};
const LOGO_PESO_MAX = 10 * 1024 * 1024; // L4: «máx. 10 MB» (del ORIGINAL; lo que viaja se reescala a ≤512 px)
const LOGO_ANCHO_MIN = 200; // L5: por debajo, la caja de 110 pt del PDF lo estira

// SCRUM-1921 · LA HOJA DE EJEMPLO. Textos aprobados por el orquestador: SCRUM-1921 comentario 25075, ficha en docs/microcopy.
const TEXTOS_HOJA = {
  tituloFactura: 'Así se verá en tus facturas',
  leyenda: 'Hoja de ejemplo',
  presupuesto: 'Presupuesto',
  factura: 'Factura',
  marca: 'Ejemplo',
  tamano: 'Tamaño del logo',
  volver: 'Volver al tamaño normal',
  guardado: '✓ Guardado.',
  error: 'No se pudo guardar. Inténtalo de nuevo.',
};
// SCRUM-1921 · los límites, las cajas y el aire son los de `src/core/documentos/tamanoDelLogo.ts`; el mismo test
// los ata. `bajadaPorElLogo`: cuánto baja lo que va debajo de la cabecera cuando el logo es alto.
const LOGO_TAMANO = { minimo: 70, normal: 100, maximo: 150, paso: 5 };
const LOGO_CAJAS = { presupuesto: [110, 40], factura: [120, 44] };
// SCRUM-1921d · `TOPE_DEL_LOGO` y lo que queda libre a la izquierda del texto más largo de cada cabecera (el presupuesto,
// con su «Válido hasta…»). Los ata tests/scrum1921d-logo-ancho.test.mjs, contra el PDF de verdad.
const LOGO_TOPES = { presupuesto: { tope: 280, libre: 293 }, factura: { tope: 250, libre: 404 } };
const LOGO_PAUSA_MS = 500; // con las flechas, cada pulsación «suelta» la barra: se guarda al parar
function bajadaPorElLogo(tipo, tamano, ancho, alto) {
  if (tamano === LOGO_TAMANO.normal || !(ancho > 0) || !(alto > 0)) return 0;
  return Math.max(0, 50 + anchoDelLogo(tipo, tamano, ancho, alto) * alto / ancho + 6 - HOJAS_DE_EJEMPLO[tipo].finDeCabecera);
}
// Lo que mide el logo de ancho, en puntos: la misma cuenta que `pintarConTope`.
function anchoDelLogo(tipo, tamano, ancho, alto) {
  const { tope, libre } = LOGO_TOPES[tipo];
  const normal = LOGO_CAJAS[tipo][1] * ancho / alto;
  const al100 = normal > libre ? tope : normal;
  return Math.min(al100 * tamano / 100, Math.max(tope, al100));
}
// Lo que el PDF escribe DEBAJO de la cabecera, con datos inventados. Cada fila es
// [x, línea base, cuerpo, ancla ('i' izquierda, 'd' derecha, 'c' centro), negrita, texto], en puntos de un A4
// y desde arriba. No están puestas a ojo: tests/scrum1921-hoja-de-ejemplo-del-logo.test.mjs genera los dos
// PDF con estos mismos datos y exige que cada texto caiga aquí.
const HOJA_COLUMNAS = [['i', 50], ['d', 340], ['d', 420], ['d', 470], ['d', 560]];
function filaDeHoja(base, negrita, celdas) {
  return celdas.map((t, i) => [HOJA_COLUMNAS[i][1], base, 10, HOJA_COLUMNAS[i][0], negrita && i === 0, t]);
}
const HOJAS_DE_EJEMPLO = {
  presupuesto: {
    documento: TEXTOS_LOGO.documento, numero: TEXTOS_LOGO.numero, titulo: TEXTOS_LOGO.titulo, raya: 220.9, finDeCabecera: 96,
    textos: [
      [50, 112.2, 12, 'i', false, 'Emisor: Tu empresa'],
      [50, 126.1, 12, 'i', false, 'NIF: B00000000'],
      [50, 140, 12, 'i', false, 'Calle de Ejemplo, 1'],
      [50, 167.7, 12, 'i', false, 'Cliente: Cliente de ejemplo'],
      [50, 195.5, 12, 'i', false, 'Detalle del presupuesto:'],
      ...filaDeHoja(214, false, ['Concepto', 'Cant.', 'Precio', 'IVA%', 'IMPORTE']),
      ...filaDeHoja(231.6, true, ['Trabajo de ejemplo', '1', '100,00', '21%', '100,00']),
      ...filaDeHoja(249.6, true, ['Material de ejemplo', '2', '25,00', '21%', '50,00']),
      [560, 279.1, 10, 'd', false, 'Base imponible: 150,00 EUR'],
      [560, 290.7, 10, 'd', false, 'IVA 21%: 31,50 EUR'],
      [560, 303.7, 12, 'd', false, 'Total presupuesto: 181,50 EUR'],
      [304.6, 357, 9, 'c', false, 'Presupuesto generado automáticamente por YaQu — válido salvo indicación en contrario.'],
    ],
  },
  factura: {
    documento: 'FACTURA', numero: 'Nº EJEMPLO', titulo: TEXTOS_HOJA.tituloFactura, raya: 221.8, finDeCabecera: 96.9,
    textos: [
      [545.3, 92, 11, 'd', false, 'Fecha: 01/01/2026'],
      [50, 113.1, 12, 'i', false, 'Emisor: Tu empresa'],
      [50, 127, 12, 'i', false, 'NIF: B00000000'],
      [50, 140.8, 12, 'i', false, 'Calle de Ejemplo, 1'],
      [50, 168.6, 12, 'i', false, 'Cliente: Cliente de ejemplo'],
      [50, 196.3, 12, 'i', false, 'Detalle de la factura:'],
      ...filaDeHoja(214.8, false, ['Concepto', 'Cant.', 'Precio', 'IVA%', 'IMPORTE']),
      ...filaDeHoja(232.4, true, ['Trabajo de ejemplo', '1', '100,00', '21%', '100,00']),
      ...filaDeHoja(250.4, true, ['Material de ejemplo', '2', '25,00', '21%', '50,00']),
      [297.6, 280, 10, 'i', false, 'Base imponible:'], [545.3, 280, 10, 'd', false, '150,00 EUR'],
      [297.6, 296.2, 10, 'i', false, 'IVA 21%:'], [545.3, 296.2, 10, 'd', false, '31,50 EUR'],
      [297.6, 313.8, 12, 'i', false, 'Total factura:'], [545.3, 313.8, 12, 'd', false, '181,50 EUR'],
      [297.2, 360.2, 9, 'c', false, 'Factura generada automáticamente por YaQu · yaqu.app'],
    ],
  },
};

/** El texto de una hoja, como SVG a escala del A4. Es un DIBUJO: no emite, no guarda y no pide nada. */
function dibujarHojaDeEjemplo(tipo, bajada) {
  const NS = 'http://www.w3.org/2000/svg';
  const hoja = HOJAS_DE_EJEMPLO[tipo];
  const nodo = (etiqueta, atributos, texto) => {
    const n = document.createElementNS(NS, etiqueta);
    Object.keys(atributos).forEach((k) => n.setAttribute(k, atributos[k]));
    if (texto) n.textContent = texto;
    return n;
  };
  const svg = nodo('svg', { viewBox: '0 0 595.28 841.89', class: 'logo-doc__papel', 'aria-hidden': 'true', focusable: 'false' });
  svg.appendChild(nodo('text', { x: 297.6, y: 480, 'font-size': 110, 'text-anchor': 'middle', class: 'logo-doc__marca' }, TEXTOS_HOJA.marca));
  svg.appendChild(nodo('line', { x1: 50, x2: 560, y1: hoja.raya + bajada, y2: hoja.raya + bajada, class: 'logo-doc__raya' }));
  hoja.textos.forEach(([x, y, cuerpo, ancla, negrita, texto]) => {
    svg.appendChild(nodo('text', {
      x, y: y > hoja.finDeCabecera ? y + bajada : y, 'font-size': cuerpo, 'text-anchor': { i: 'start', d: 'end', c: 'middle' }[ancla], 'font-weight': negrita ? 700 : 400,
      ...(cuerpo === 9 || cuerpo === 11 ? { class: 'logo-doc__gris' } : {}), // la fecha y el pie van en gris, como en el PDF
    }, texto));
  });
  return svg;
}

/**
 * SCRUM-1921 · EL LOGO SIN SU MARGEN VACÍO. `px` son los RGBA de `ancho × alto`. Devuelve el recuadro con
 * dibujo, o `null` si no hay nada que quitar. Vacío es TRANSPARENTE si el borde de la imagen tiene algo
 * transparente y, si no, BLANCO (con holgura: el JPG no guarda un blanco exacto). Un fondo de color no es
 * margen: es parte del logo y se queda. Tampoco se toca una imagen vacía entera.
 */
function recuadroConDibujo(px, ancho, alto) {
  const transparente = (i) => px[i * 4 + 3] <= 8;
  let bordeTransparente = false;
  for (let x = 0; x < ancho && !bordeTransparente; x++) bordeTransparente = transparente(x) || transparente((alto - 1) * ancho + x);
  for (let y = 0; y < alto && !bordeTransparente; y++) bordeTransparente = transparente(y * ancho) || transparente(y * ancho + ancho - 1);
  const vacio = bordeTransparente
    ? transparente
    : (i) => px[i * 4] >= 245 && px[i * 4 + 1] >= 245 && px[i * 4 + 2] >= 245;
  let x0 = ancho, y0 = alto, x1 = -1, y1 = -1;
  for (let y = 0; y < alto; y++) {
    for (let x = 0; x < ancho; x++) {
      if (vacio(y * ancho + x)) continue;
      if (x < x0) x0 = x;
      if (x > x1) x1 = x;
      if (y < y0) y0 = y;
      if (y > y1) y1 = y;
    }
  }
  if (x1 < 0 || (x0 === 0 && y0 === 0 && x1 === ancho - 1 && y1 === alto - 1)) return null;
  return { x: x0, y: y0, ancho: x1 - x0 + 1, alto: y1 - y0 + 1 };
}

/** El trozo de `img` que se guarda, en sus píxeles. Se busca sobre una copia de 512 px como mucho. */
function trozoUtilDelLogo(img) {
  const entera = { x: 0, y: 0, ancho: img.width, alto: img.height };
  const k = Math.min(1, 512 / Math.max(img.width, img.height));
  const lienzo = document.createElement("canvas");
  lienzo.width = Math.max(1, Math.round(img.width * k));
  lienzo.height = Math.max(1, Math.round(img.height * k));
  const ctx = lienzo.getContext("2d");
  if (!ctx || typeof ctx.getImageData !== "function") return entera;
  ctx.drawImage(img, 0, 0, lienzo.width, lienzo.height);
  const r = recuadroConDibujo(ctx.getImageData(0, 0, lienzo.width, lienzo.height).data, lienzo.width, lienzo.height);
  if (!r) return entera;
  // Un píxel de la copia de holgura por lado: reducir difumina el borde y el recorte no puede comérselo.
  const kx = img.width / lienzo.width, ky = img.height / lienzo.height;
  const x = Math.max(0, Math.floor((r.x - 1) * kx)), y = Math.max(0, Math.floor((r.y - 1) * ky));
  return {
    x, y,
    ancho: Math.min(img.width, Math.ceil((r.x + r.ancho + 1) * kx)) - x,
    alto: Math.min(img.height, Math.ceil((r.y + r.alto + 1) * ky)) - y,
  };
}

/**
 * Título y detalle de cada modo. Los dos textos van juntos: el título solo no distingue «factura»
 * de «justificante» para quien no sepa la diferencia, que es justo el profesional al que esta fila
 * le importa.
 *
 * ⚠️ CADA AFIRMACIÓN ESTÁ MEDIDA CONTRA EL CÓDIGO, no redactada de memoria:
 *
 *   · `fiscal`  — numera con la serie fiscal (`formatInvoiceNumber`, con su advisory lock
 *     `SERIE_LOCK_NS`) y no se edita ni se borra: `invoicesAdmin.routes.ts:68` es SOLO ALTA
 *     («esta ruta no edita ni borra»), regla 29.
 *   · `demo`    — `DEMO_WATERMARK = 'DEMO — no válida fiscalmente'` (`emission.service.ts:12`),
 *     aplicada en `lib/invoicing.ts:122` y `:257`. Factura completa, con marca de agua.
 *   · `receipt` — REESCRITO tras devolverlo. Ver la nota de abajo: es el que demuestra que la
 *     condición sirve para algo.
 */
// ⚠️ DOS OBJETOS PLANOS, y no es estilo: es que el guard tiene que poder VERLOS. Al escribirlos
// primero como un objeto anidado (`{ fiscal: { titulo, detalle } }`) el extractor de microcopy se
// quedó a CERO textos y su suelo saltó — «solo ve 0 textos del modo». La forma nueva la introduje
// yo, así que se cambia el código y no el analizador: enseñarle a ver una forma que acabo de
// inventar es exactamente cómo un guard se vuelve ciego sin que nadie lo note.
const TITULO_MODO_EMISION = {
  fiscal: 'Se emiten facturas',
  demo: 'Cuenta de demostración',
  receipt: 'Aún no se emiten documentos', // SCRUM-1220 · firma delegada, comentario 17385
};
const DETALLE_MODO_EMISION = {
  fiscal: 'Cada cobro genera una factura con su numeración. Una vez emitida no se puede editar ni borrar.',
  demo: 'Se generan facturas completas con una marca de agua DEMO. No tienen validez: esta cuenta es para probar.',
  receipt: 'Por ahora, YaQu no genera facturas desde tu cuenta.', // SCRUM-1257 · firma delegada, comentario 17676
};

// ── `receipt`: EL QUE SE DEVOLVIÓ, Y POR QUÉ EL DE AHORA SÍ SE SOSTIENE ───────────────────────
//
// 🔴 SCRUM-1220 (28-sep-2026) · LO DE ABAJO ES HISTORIA: esa segunda redacción también se retiró.
// Desde SCRUM-1027, en `receipt` `allocateInvoiceNumber` lanza `invoicing_es_disabled` y no sale
// NINGÚN documento, así que «Cada cobro genera un justificante» era falso para todo ES real con la
// emisión apagada. La tercera (SCRUM-1220 comentario 17385) solo NEGABA, y nombraba el justificante.
// La de ahora (SCRUM-1257 comentario 17676) niega igual y ya no lo nombra: no afirma nada nuevo.
//
// La primera redacción decía «con su propia NUMERACIÓN», y el código dice lo contrario en su
// propio comentario (`invoiceNumber.service.ts:32-35`): los J- **no consumen la serie fiscal**,
// reciben una **referencia** `J-YYYYMMDD-XXXX` **fuera de toda serie de facturación** («sin
// numeración de factura», Parte M). Y `makeReceiptNumber` la cierra con `Math.random()`, no con un
// contador. «Numeración» habría prometido una correlatividad que no existe, a un profesional que
// responde ante Hacienda, y **en el modo en el que están HOY todos los merchants ES reales**.
//
// Se devolvió, y la redacción de ahora dice «referencia». Las TRES afirmaciones, medidas:
//
//   · «con su propia referencia» — cada justificante recibe una distinta, y lo garantiza el
//     `@@unique([merchantId, number])` de `Invoice`: no pueden coexistir dos iguales. ⚠️ El texto
//     habla de DISTINCIÓN, nunca de orden — dos del mismo día no guardan ninguno entre sí.
//     (Que la unicidad la dé la restricción y no el generador es SCRUM-396, otro carril.)
//   · «no es una factura» — `type: 'JUST'`, prefijo `J-`, y nunca entra en la cadena de huellas
//     (`verifactu.service.ts:333`).
//   · «no consume tu serie de facturación» — la más fuerte de las tres:
//     `invoiceNumber.service.ts:214-219` genera la referencia y hace `return` **antes** del
//     `tx.merchant.update` que avanza `nextInvoiceNumber`. El contador no se toca ni por accidente.


function renderSettingsView(container) {
    container.innerHTML = "";

    const card = document.createElement("div");
    card.className = "customers-card";
    container.appendChild(card);

    // ── SCRUM-284 (B1) · CONFIGURACIÓN TROCEADA EN DIEZ SUBMENÚS ────────────────────────────
    //
    // El scroll único con doce asuntos distintos se parte en diez paneles. **Cada campo se coloca
    // LEYENDO EL MAPA** (`settingsSubmenus.js`), nunca por una posición escrita a mano aquí: el
    // fallo mudo de este ticket es que un ajuste desaparezca en la reorganización, y la única forma
    // de que el guard signifique algo sobre esta pantalla es que la pantalla y el guard lean LO
    // MISMO. Si aparece un campo que el mapa no conoce, `submenuDeCampo` LANZA — ruidoso a
    // propósito: caer en el sitio equivocado sería mudo.
    //
    // NO se ha movido ni reescrito la construcción de un solo campo: siguen creándose exactamente
    // igual y en el mismo orden. Lo único que cambia es DÓNDE se hace `appendChild`. Eso es lo que
    // mantiene el cambio revisable (regla 4) y lo que permite que el censo siga viendo los 25.
    const nav = document.createElement("div");
    nav.className = "settings-nav";
    nav.setAttribute("role", "tablist");
    nav.style.cssText = "display:flex;gap:8px;flex-wrap:wrap;margin:0 0 16px";
    card.appendChild(nav);

    const paneles = {};
    let submenuActivo = SUBMENUS[0];

    SUBMENUS.forEach((clave) => {
      const panel = document.createElement("div");
      panel.className = "settings-panel";
      panel.dataset.submenu = clave;
      panel.style.cssText = "display:none;flex-direction:column;gap:14px;width:100%;max-width:560px";
      paneles[clave] = panel;
    });

    /** Coloca el bloque de un campo en SU panel. El sitio lo dice el mapa, no esta función. */
    function colocar(clave, bloque) {
      paneles[submenuDeCampo(clave)].appendChild(bloque);
    }

    /**
     * El panel de una SUPERFICIE (la segunda población). Existe para que las dos poblaciones no
     * puedan descuadrarse: los `pp-*`/`qr-*` están asignados a `publica` como CAMPOS, pero quien
     * los pinta es `renderPublicProfileCard`. Si la tarjeta acabara en otro panel, esos seis campos
     * dirían una cosa en el mapa y aparecerían en otra en pantalla — y el guard de campos, que solo
     * mira el mapa, seguiría verde.
     */
    function panelDeSuperficie(nombre) {
      return paneles[submenuDeSuperficie(nombre)];
    }

    function pintarNav() {
      nav.innerHTML = "";
      SUBMENUS.forEach((clave) => {
        // Inventario AB3: mismo control segmentado que el filtro de Trabajos (SCRUM-11). Cero
        // componentes nuevos. Rótulo = marcador: los diez nombres son microcopy sin aprobar.
        const b = document.createElement("button");
        b.type = "button";
        b.className = "btn-sm " + (submenuActivo === clave ? "btn-secondary" : "btn-ghost");
        b.textContent = rotuloDeSubmenu(clave);
        b.dataset.submenu = clave;
        b.style.minHeight = "44px"; // AB6: objetivo al pulgar (btn-sm se queda en 30)
        b.setAttribute("role", "tab");
        b.setAttribute("aria-selected", submenuActivo === clave ? "true" : "false");
        b.addEventListener("click", () => { submenuActivo = clave; pintarNav(); });
        nav.appendChild(b);
      });
      SUBMENUS.forEach((clave) => {
        paneles[clave].style.display = submenuActivo === clave ? "flex" : "none";
      });
    }

    // A18.5 (AB4 · Parte M): checklist de readiness ARRIBA — qué te falta para cobrar.
    // SCRUM-284: se queda en la CABECERA, fuera de los diez. No es una superficie de Configuración:
    // es un ÍNDICE DE ESTADO, y sus tres elementos (whatsappPhone, iban, taxId) no son campos
    // propios sino REFERENCIAS a campos que ya viven en Empresa y en Cobro. Por eso no entran en el
    // mapa — y por eso el «tres destinos» deja de existir como problema que resolver eligiendo uno.
    renderReadinessCard(container, card);

    // SCRUM-284 · «Invita y gana»: COLOCACIÓN PROVISIONAL, declarada en `SUPERFICIES_PROVISIONALES`.
    //
    // Su destino es la barra lateral —no es un ajuste, no persiste nada— pero esa entrada es el
    // incremento 2. Dejarla sin llamar entre un incremento y el otro la haría INALCANZABLE, y el
    // programa de referidos paga un mes gratis al referidor: eso es una regresión de dinero, no un
    // detalle de orden. Se sigue pintando donde está hoy —tarjeta suelta al final, fuera de los diez
    // paneles— hasta que exista su destino. Quien haga el incremento 2 borra esta llamada y su
    // entrada en el mapa.
    renderReferralCard(container);
    renderPublicProfileCard(panelDeSuperficie("renderPublicProfileCard")); // A14.1 (PERFIL-1): página pública + QR
    renderRecomendarCard(panelDeSuperficie("renderRecomendarCard")); // SCRUM-2062: «Recomendar» tras firmar
    // SCRUM-138: "Descargar mis datos" se muda a Finanzas › Descargar datos
    // (public/dashboard/js/exportView.js). Es el entregable para el asesor y para una
    // inspección — dinero, no una preferencia de la cuenta — y aquí no lo encontraba nadie.

    const title = document.createElement("h2");
    title.textContent = "Datos de la empresa";
    title.style.cssText = "margin:0 0 4px;font-size:18px;font-weight:700;color:var(--ink)";
    card.insertBefore(title, nav);

    const subtitle = document.createElement("p");
    subtitle.textContent = "Se usan en presupuestos, facturas y comunicaciones con clientes.";
    subtitle.style.cssText = "margin:0 0 20px;font-size:13px;color:var(--neutral-400)";
    card.insertBefore(subtitle, nav);

    // ── SCRUM-298 (A8) · EL MODO DE EMISIÓN, VISIBLE ─────────────────────────────────────
    //
    // Hasta hoy `getEmissionMode` no llegaba ni una vez al navegador, así que dos estados que
    // producen documentos DISTINTOS —factura, factura con marca de agua, justificante— se veían
    // exactamente igual en pantalla. El profesional no tenía forma de saber en cuál estaba.
    //
    // ⚠️ SIN DATO NO SE PINTA NADA. `null` significa «no se sabe», y una fila que dijera un modo
    // equivocado es peor que no tener fila: quien la lee toma decisiones fiscales sobre una
    // pantalla que le miente y no tiene forma de sospecharlo.
    //
    // ⚠️ REGLA 26 · AQUÍ NO SE EXPLICA NADA. Ni qué es cada modo, ni por qué, ni desde cuándo, ni
    // una palabra sobre VeriFactu, la AEAT o el calendario. Esa pregunta se responde SOLO con el
    // guion H2. Los tres rótulos van con el marcador y su procedencia está en la entrada del
    // ticket: un texto que explica mal una obligación fiscal no es feo, es peligroso.
    //
    // ⚠️ Y NO ES UN INTERRUPTOR. Esto solo LEE. El modal de dos caminos quedó bloqueado porque
    // «se envía» no existe (nada envía a la AEAT) [Corregido el 13-oct-2026, SCRUM-1500h, decisión del fundador en SCRUM-1500 c.18993: aquí decía «sin cliente SOAP/mTLS, sin cola de remisión», y las dos mitades eran falsas como «no existe»: hay un cliente (`sif.client.ts`) que nadie llama y una cola que la emisión llena y ningún proceso vacía. Sigue siendo cierto que nada envía. El detalle y lo NO medido, en `src/modules/invoicing/domain/modoVisible.ts`.]: una salida inerte le
    // diría al profesional que puede elegir remitir a la AEAT, y no puede.
    //
    // ⚠️ VIVE EN `Configuración › Cumplimiento`, y el panel se pide POR EL MAPA
    // (`panelDeSuperficie`), nunca por una posición escrita a mano: el fallo mudo de B1 es que una
    // superficie acabe en un panel distinto del que declara el mapa, y el guard de campos —que
    // solo mira el mapa— seguiría verde. Antes se insertaba en la cabecera de la tarjeta, fuera
    // de los diez paneles, y por eso el submenú figuraba como hueco declarado.
    //
    // La derivación NO se toca al mudarla: sigue siendo `window.appModoEmision`, que viene de
    // `getEmissionMode` por `/admin/me`. Recalcular aquí el criterio al moverlo habría sido
    // exactamente la fuente doble que este ticket existe para impedir.
    if (window.appModoEmision) {
      const fila = document.createElement("div");
      fila.className = "settings-modo-emision";
      fila.style.cssText = "display:flex;flex-direction:column;gap:6px";
      fila.dataset.modo = window.appModoEmision;
      // Regla 30: los rótulos los aprueba el fundador. `receipt` sigue con marcador porque su
      // texto afirmaba una numeración que el código no da — el guard recorre las TRES ramas, que
      // es la lección del ternario ciego de SCRUM-346.
      const pill = document.createElement("span");
      pill.className = "status-pill";
      pill.dataset.modo = window.appModoEmision;
      pill.style.cssText = "align-self:flex-start";
      pill.textContent = TITULO_MODO_EMISION[window.appModoEmision] || PENDIENTE_MODO_EMISION;
      fila.appendChild(pill);

      const detalle = document.createElement("p");
      // Mismos tokens que el subtítulo de la cabecera: ni un color ni un tamaño nuevos (DESIGN.md).
      detalle.style.cssText = "margin:0;font-size:13px;color:var(--neutral-400);line-height:1.5";
      detalle.textContent = DETALLE_MODO_EMISION[window.appModoEmision] || PENDIENTE_MODO_EMISION;
      fila.appendChild(detalle);

      panelDeSuperficie("modoEmision").appendChild(fila);
    }

    const alertBox = document.createElement("div");
    alertBox.className = "alert";
    alertBox.style.display = "none";
    card.appendChild(alertBox);

    function setAlert(type, msg) {
      alertBox.textContent = msg || "";
      alertBox.className = "alert";
      if (type === "success") alertBox.classList.add("success");
      if (type === "error") alertBox.classList.add("error");
      alertBox.style.display = (type || msg) ? "block" : "none";
    }
  
    const form = document.createElement("form");
    form.style.cssText = "display:flex;flex-direction:column;gap:14px;width:100%;max-width:560px";
    card.appendChild(form);
    // Los diez paneles cuelgan del MISMO form: un solo «Guardar cambios» sigue guardando todo,
    // se vea el panel que se vea. Trocear la pantalla no trocea el guardado.
    SUBMENUS.forEach((clave) => form.appendChild(paneles[clave]));

    // ── LOS TRES VACÍOS DECLARADOS ──────────────────────────────────────────────────────────
    // «Un menú que lleva a una página vacía es peor que no tener el menú.» El submenú existe porque
    // el hueco está DECLARADO y con motivo en el mapa (`VACIOS_DECLARADOS`), y se dice en pantalla
    // que todavía no hay nada, en vez de dejar un panel en blanco que parezca roto.
    //
    // El motivo NO se pinta: es texto interno del mapa, no microcopy aprobada. Lo que se ve es el
    // marcador (regla 30) sobre el componente de vacío que ya existe en el inventario AB3.
    Object.keys(VACIOS_DECLARADOS).forEach((clave) => {
      const vacio = document.createElement("div");
      vacio.className = "empty-state";
      vacio.innerHTML =
        '<div class="empty-state-title">' + MARCA_MICROCOPY_SUBMENU + '</div>' +
        '<div class="empty-state-desc">' + MARCA_MICROCOPY_SUBMENU + '</div>';
      paneles[clave].appendChild(vacio);
    });

    function createField(labelText, name, type = "text", required = false) {
      const wrapper = document.createElement("div");
      wrapper.className = "field";
      const label = document.createElement("label");
      label.textContent = labelText;
      const input = document.createElement("input");
      input.name = name;
      input.type = type;
      if (required) input.required = true;
      wrapper.appendChild(label);
      wrapper.appendChild(input);
      return { wrapper, input };
    }
  
    // Campos
    const fName = createField("Nombre comercial", "name", "text", true);
    const fLegalName = createField("Razón social", "legalName", "text", true);
    const fTaxId = createField("NIF/CIF", "taxId", "text", true);
    const fAddress = createField("Dirección fiscal", "address", "text", true);

    // SCRUM-294 (fase C) · CRITERIO DE CAJA. Un <select> de TRES opciones, no una casilla: el
    // dato tiene tres estados nativos en la base (NULL / false / true) y una casilla solo sabe
    // dos, asi que leeria «no consta» como «declara que no». Mismo patron que el recargo de
    // equivalencia de la fase A, y por el mismo motivo.
    //
    // MICROCOPY: marcador (regla 30). Explicarle a un profesional si le conviene el criterio de
    // caja es asesorarle, y eso es dictamen del asesor, no producto. El dato se PIDE, no se explica.
    const criterioWrapper = document.createElement("div");
    criterioWrapper.className = "field";
    const criterioLabel = document.createElement("label");
    criterioLabel.textContent = "Criterio de caja";
    criterioLabel.htmlFor = "merchant-criterio-caja";
    const fCriterioCaja = document.createElement("select");
    fCriterioCaja.id = "merchant-criterio-caja";
    fCriterioCaja.name = "criterioCaja";
    fCriterioCaja.className = "input";
    fCriterioCaja.style.minHeight = "44px"; // AB6
    fCriterioCaja.innerHTML =
      '<option value="">No consta</option>' +
      '<option value="si">Sí, estoy acogido</option>' +
      '<option value="no">No estoy acogido</option>';
    criterioWrapper.appendChild(criterioLabel);
    criterioWrapper.appendChild(fCriterioCaja);

    // SCRUM-1102 · EL SII Y EL DOMICILIO FORAL. Mismo mecanismo que el criterio de caja: un <select>
    // de TRES opciones sobre una columna `Boolean?` (NULL / false / true), porque «no consta» no es
    // «dijo que no». Se pregunta el HECHO que el profesional conoce y no se le explica qué régimen
    // le corresponde ni qué consecuencia tiene (regla 7). Aquí solo se pregunta y se guarda.
    //
    // MICROCOPY (regla 39): los dos enunciados, aprobados por el fundador el 1-oct-2026 en
    // SCRUM-1102 (comentario 17709). Ficha: docs/microcopy/2026-10-01-SCRUM-1102-sii-y-domicilio-foral.md.
    // El `.name` va LITERAL en cada uno: es lo que lee el censo de Configuración (SCRUM-284).
    const OPCIONES_HECHO_FISCAL =
      '<option value="">No consta</option>' +
      '<option value="si">Sí</option>' +
      '<option value="no">No</option>';
    const siiWrapper = document.createElement("div");
    siiWrapper.className = "field";
    const siiLabel = document.createElement("label");
    siiLabel.textContent = "¿Llevas los libros de IVA por el SII?";
    siiLabel.htmlFor = "merchant-lleva-libros-por-sii";
    const fLlevaLibrosPorSii = document.createElement("select");
    fLlevaLibrosPorSii.id = "merchant-lleva-libros-por-sii";
    fLlevaLibrosPorSii.name = "llevaLibrosPorSii";
    fLlevaLibrosPorSii.className = "input";
    fLlevaLibrosPorSii.innerHTML = OPCIONES_HECHO_FISCAL;
    siiWrapper.appendChild(siiLabel);
    siiWrapper.appendChild(fLlevaLibrosPorSii);
    const foralWrapper = document.createElement("div");
    foralWrapper.className = "field";
    const foralLabel = document.createElement("label");
    foralLabel.textContent = "¿Tienes el domicilio fiscal en el País Vasco o en Navarra?";
    foralLabel.htmlFor = "merchant-domicilio-fiscal-foral";
    const fDomicilioFiscalForal = document.createElement("select");
    fDomicilioFiscalForal.id = "merchant-domicilio-fiscal-foral";
    fDomicilioFiscalForal.name = "domicilioFiscalForal";
    fDomicilioFiscalForal.className = "input";
    fDomicilioFiscalForal.innerHTML = OPCIONES_HECHO_FISCAL;
    foralWrapper.appendChild(foralLabel);
    foralWrapper.appendChild(fDomicilioFiscalForal);
    const fWhatsappPhone = createField(
      "Teléfono WhatsApp",
      "whatsappPhone",
      "text",
      true
    );
    // [J3] SCRUM-1781b · el prefijo aparte, +34 preseleccionado: el mismo selector que Clientes
    // (`telefonoConPrefijo`, en `onboardingView.js`). El valor guardado no cambia de formato.
    const fWhatsappPrefijo = telefonoConPrefijo.montar(fWhatsappPhone.input);
    const fDefaultCurrency = createField(
      "Moneda por defecto",
      "defaultCurrency",
      "text",
      true
    );
    const fInvoiceSeriesPrefix = createField(
      "Prefijo de serie de facturas",
      "invoiceSeriesPrefix",
      "text",
      true
    );
    const fLogoUrl = createField("Logo (URL opcional)", "logoUrl", "text", false);

    // País — SCRUM-1536g: se fija en el alta y aquí sólo se LEE (decisión (a), Jira SCRUM-1536
    // c.20245). Era un selector: cambiarlo encendía la factura sin VeriFactu para un negocio
    // español o se saltaba la exclusión territorial. Un `<output>` y no un selector bloqueado: lo
    // que no se puede escribir no se pinta como campo. Su `.name` sigue declarando la columna para
    // el censo de Configuración (SCRUM-284), y el guardado ya no la manda. Sin texto nuevo: la
    // etiqueta y el nombre del país, que ya estaban; la nota «Cambia el idioma…» se quita porque
    // describía un cambio que ya no existe.
    const NOMBRE_DE_PAIS = { ES: "España", MX: "México", CO: "Colombia", AR: "Argentina", PE: "Perú", CL: "Chile" };
    const fCountryWrapper = document.createElement("div");
    fCountryWrapper.className = "field";
    const fCountryLabel = document.createElement("label");
    fCountryLabel.textContent = "País";
    const fCountryTexto = document.createElement("output");
    fCountryTexto.name = "country";
    fCountryTexto.id = "settings-country";
    fCountryLabel.htmlFor = "settings-country";
    fCountryWrapper.appendChild(fCountryLabel);
    fCountryWrapper.appendChild(fCountryTexto);
    const fGoogleReviewUrl = createField("URL de reseñas en Google (opcional)", "googleReviewUrl", "text", false);
    const fIban  = createField("IBAN (para pagos por transferencia — España/Europa)", "iban", "text", false);
    const fClabe = createField("CLABE interbancaria (para pagos por transferencia — México)", "clabe", "text", false);

    colocar("name", fName.wrapper);
    colocar("legalName", fLegalName.wrapper);
    colocar("taxId", fTaxId.wrapper);
    colocar("address", fAddress.wrapper);
    colocar("criterioCaja", criterioWrapper);
    colocar("llevaLibrosPorSii", siiWrapper);
    colocar("domicilioFiscalForal", foralWrapper);
    colocar("whatsappPhone", fWhatsappPhone.wrapper);
    colocar("country", fCountryWrapper);
    colocar("defaultCurrency", fDefaultCurrency.wrapper);
    colocar("invoiceSeriesPrefix", fInvoiceSeriesPrefix.wrapper);

    // ── SCRUM-293 (③a) · RETENCIÓN DE IRPF ────────────────────────────────────────────
    // Las opciones salen de `tiposDeRetencionOrdenados()` (el cubo del dominio): aquí NO se
    // escribe ni un porcentaje ni se reordena nada. Si mañana se añade o se quita un tipo,
    // esta pantalla lo refleja sola — y si alguien lo añadiera sin rótulo, no compilaría.
    //
    // La primera opción es «no consta» y NO es un tipo: es la ausencia de declaración, que
    // es un estado distinto de «declaro que no retengo». Los tres viajan por separado.
    // 17-ago-2026: los tres rótulos de aquí están APROBADOS y `MARCA_RETENCION` se BORRA. Los del
    // CUBO siguen sin marca por el mismo motivo de siempre: vienen del dominio, y ahí un «15 %» es
    // el dato, no microcopy. «Sin indicar» pasó a «No consta» al aprobarse, para que los TRES
    // selectores de estado fiscal —recargo, criterio de caja y retención— digan la misma terna con
    // las mismas palabras: si uno dijera otra cosa, se leería que son estados distintos.
    const selRetencion = document.createElement("select");
    selRetencion.id = "retencion-irpf-tipo";
    // SCRUM-293 (③a-bis) · EL `.name` NO ES DECORACIÓN: es cómo un `<select>` construido a mano
    // DECLARA qué columna de `Merchant` persiste. Sus dos hermanos —`fCriterioCaja` y
    // `fCountrySelect`, hoy `fCountryTexto` (SCRUM-1536g)— lo declaran, y el censo de Configuración (SCRUM-284) lee justo eso.
    // Sin esta línea el campo era invisible para el censo y su clave en el mapa de submenús salía
    // como fantasma: el guard acusaba de «este ajuste ya no existe en la pantalla» a un ajuste que
    // sí está. Medido: 19 de las 20 claves de `colocar(…)` se veían; ésta era la única que no.
    // No cambia comportamiento — el submit sigue construyendo el payload a mano desde `.value`.
    selRetencion.name = "retencionIrpfTipo";
    selRetencion.className = "input";
    const RET_NO_CONSTA = "";      // no lo ha declarado
    const RET_NO_RETIENE = "no";   // lo ha declarado: no retiene
    [
      { value: RET_NO_CONSTA, texto: "No consta" },
      { value: RET_NO_RETIENE, texto: "No aplico retención" },
    ].forEach(function (o) {
      const op = document.createElement("option");
      op.value = o.value; op.textContent = o.texto;
      selRetencion.appendChild(op);
    });
    // Del CABLE, no de una lista local: el orden y los rótulos los manda el cubo del dominio.
    (Array.isArray(window.appRetencionOpciones) ? window.appRetencionOpciones : [])
      .forEach(function (t) {
        const op = document.createElement("option");
        op.value = String(t.tipo);
        op.textContent = t.rotulo;   // ← del CUBO, no escrito aquí
        selRetencion.appendChild(op);
      });
    const wrapRetencion = document.createElement("div");
    wrapRetencion.className = "form-group";
    const labRetencion = document.createElement("label");
    labRetencion.textContent = "Retención de IRPF";
    labRetencion.htmlFor = selRetencion.id;
    wrapRetencion.appendChild(labRetencion);
    wrapRetencion.appendChild(selRetencion);
    colocar("retencionIrpfTipo", wrapRetencion);

    // S2: ── SCRUM-1072d · EL TIPO DE ACTIVIDAD, junto a la retención ─────────────────────────
    // S2: Bloque de S2 en el contenedor de J3 (regla de contenedores, `dos-equipos.md:95`). Los
    // S2: cuatro textos están firmados (`docs/microcopy/2026-10-16-SCRUM-1072-tipo-de-actividad.md`).
    // S2: «no consta» (`null`) es la opción VACÍA y sin texto: un rótulo para ella no está firmado.
    // S2: Sólo se GUARDA: nada decide una retención con este campo (`scrum1072` ⑥).
    const ACT_NO_CONSTA = "";
    const selActividad = document.createElement("select");
    selActividad.id = "actividad-tipo";
    selActividad.name = "activityKind";   // S2: lo lee el censo de Configuración, como en la retención
    selActividad.className = "input";
    [
      { value: ACT_NO_CONSTA, texto: "" },
      { value: "profesional", texto: "Profesional" },
      { value: "empresarial", texto: "Empresarial" },
      { value: "no_lo_se", texto: "No lo sé" },
    ].forEach(function (o) {
      const op = document.createElement("option");
      op.value = o.value; op.textContent = o.texto;
      selActividad.appendChild(op);
    });
    const wrapActividad = document.createElement("div");
    wrapActividad.className = "form-group";
    const labActividad = document.createElement("label");
    labActividad.textContent = "¿Qué tipo de actividad tienes?";
    labActividad.htmlFor = selActividad.id;
    wrapActividad.appendChild(labActividad);
    wrapActividad.appendChild(selActividad);
    colocar("activityKind", wrapActividad);
    // S2: ── fin SCRUM-1072d ──────────────────────────────────────────────────────────────────
    colocar("logoUrl", fLogoUrl.wrapper);

    // ── SCRUM-D1 · LA PUERTA DE ÚLTIMA OPORTUNIDAD ───────────────────────────
    //
    // Va en el panel de NUMERACIÓN, encima del campo de la serie, porque es la pregunta que hay
    // que contestar ANTES de tocarla. Quien pasó el onboarding sin contestarla no tenía dónde.
    //
    // 🔴 El veredicto lo da el servidor (`window.appPuertaSerieDisponible`). Aquí NO se comprueba
    // `invoiceSeriesYear !== año`: esa regla vive en un sitio y solo en uno.
    const panelNumeracion = paneles[submenuDeCampo("invoiceSeriesPrefix")];
    if (window.renderPuertaSerie) {
      window.renderPuertaSerie(panelNumeracion, {
        prefijoActual: null, // se rellena al cargar el perfil, más abajo
        onGuardado: () => window.location.reload(),
      });
    }

    // Y si YA hay facturas emitidas, el campo de la serie sale BLOQUEADO CON SU MOTIVO. Un campo
    // editable que el servidor va a rechazar es peor que uno bloqueado: le deja escribir, le deja
    // guardar y le contesta que no. El motivo también lo deriva el servidor (`serieEmitida`).
    const motivoBloqueo = window.motivoSerieBloqueada && window.motivoSerieBloqueada();
    if (motivoBloqueo) {
      fInvoiceSeriesPrefix.input.disabled = true;
      fInvoiceSeriesPrefix.input.setAttribute("aria-describedby", "serie-bloqueada-motivo");
      const nota = document.createElement("p");
      nota.id = "serie-bloqueada-motivo";
      nota.style.cssText = "font-size:12px;color:var(--muted);margin:4px 0 0";
      nota.textContent = motivoBloqueo;
      fInvoiceSeriesPrefix.wrapper.appendChild(nota);
    }

    // ── Logo: SUBIR imagen en vez de pegar una URL (feedback fundador) ──
    // El input de texto pasa a ser el contenedor oculto del valor (URL antigua
    // o data-URI nuevo); el usuario ve preview + "Subir logo" + "Quitar".
    // La imagen se redimensiona en cliente a ≤512px (canvas) → data-URI ligero
    // que viaja por el PUT normal y funciona en PDFs y landings sin storage.
    fLogoUrl.input.type = "hidden";
    fLogoUrl.wrapper.querySelector("label").textContent = "Logo de tu negocio";
    const logoRow = document.createElement("div");
    logoRow.style.cssText = "display:flex;align-items:center;gap:12px;flex-wrap:wrap;margin-top:4px";
    logoRow.className = "logo-fila";
    const logoPreview = document.createElement("img");
    logoPreview.alt = "Logo";
    logoPreview.style.cssText = "max-height:44px;max-width:130px;object-fit:contain;border:1px solid var(--border);border-radius:8px;padding:4px;background:#fff;display:none";
    const logoFile = document.createElement("input");
    logoFile.type = "file";
    logoFile.accept = "image/png,image/jpeg,image/webp";
    logoFile.style.display = "none";
    const logoBtn = document.createElement("button");
    logoBtn.type = "button";
    logoBtn.className = "btn btn-secondary btn-sm";
    logoBtn.textContent = "⬆ Subir logo";
    const logoClear = document.createElement("button");
    logoClear.type = "button";
    logoClear.className = "btn-ghost btn-sm";
    logoClear.textContent = "Quitar";
    logoClear.style.display = "none";
    const logoHint = document.createElement("p");
    logoHint.style.cssText = "font-size:12px;color:var(--muted);margin:4px 0 0;width:100%";
    logoHint.textContent = TEXTOS_LOGO.pista;
    logoRow.appendChild(logoPreview);
    logoRow.appendChild(logoBtn);
    logoRow.appendChild(logoClear);
    logoRow.appendChild(logoFile);
    logoRow.appendChild(logoHint);
    fLogoUrl.wrapper.appendChild(logoRow);

    // ── SCRUM-1896 · CÓMO QUEDA EN EL DOCUMENTO, ANTES DE GUARDAR ──
    // Hoja FIEL al PDF (`generateQuotePdf` y, desde SCRUM-1921, `generateInvoicePdf`): A4 entera, logo arriba a
    // la izquierda en su caja de 110×40 pt, «Presupuesto» y su número a la derecha. Las medidas viven en
    // el CSS (`.logo-doc*`, 1 pt = 100cqw/595) y las ata al PDF tests/scrum1896-logo-con-vista-previa.test.mjs.
    // Se pinta con el valor del campo, así que enseña el logo elegido ANTES de pulsar «Guardar cambios».
    // SCRUM-1921 · y el TAMAÑO se elige aquí encima: la hoja cambia mientras se arrastra, y se guarda solo.
    const logoDoc = document.createElement("div");
    logoDoc.className = "logo-doc";
    logoDoc.setAttribute("data-logo", "vista-previa");
    const logoDocTitulo = document.createElement("p");
    logoDocTitulo.className = "logo-doc__titulo";
    logoDocTitulo.textContent = TEXTOS_LOGO.titulo;
    const logoDocMarco = document.createElement("div");
    logoDocMarco.className = "logo-doc__marco";
    const logoDocHoja = document.createElement("div");
    logoDocHoja.className = "logo-doc__hoja";
    const logoDocCaja = document.createElement("div");
    logoDocCaja.className = "logo-doc__caja";
    const logoDocImg = document.createElement("img");
    logoDocImg.className = "logo-doc__img";
    logoDocImg.alt = "";
    logoDocCaja.appendChild(logoDocImg);
    const logoDocTitulos = document.createElement("div");
    logoDocTitulos.className = "logo-doc__titulos";
    const logoDocDocumento = document.createElement("span");
    logoDocDocumento.className = "logo-doc__documento";
    logoDocDocumento.textContent = TEXTOS_LOGO.documento;
    const logoDocNumero = document.createElement("span");
    logoDocNumero.className = "logo-doc__numero";
    logoDocNumero.textContent = TEXTOS_LOGO.numero;
    logoDocTitulos.append(logoDocDocumento, logoDocNumero);
    logoDocHoja.append(logoDocCaja, logoDocTitulos);
    logoDocMarco.appendChild(logoDocHoja);
    const logoDocAviso = document.createElement("p");
    logoDocAviso.className = "logo-doc__aviso";
    logoDocAviso.setAttribute("data-logo", "pequeno");
    logoDocAviso.textContent = TEXTOS_LOGO.pequeno;
    logoDocAviso.hidden = true;
    const logoDocPendiente = document.createElement("p");
    logoDocPendiente.className = "logo-doc__pendiente";
    logoDocPendiente.setAttribute("data-logo", "pendiente");
    logoDocPendiente.setAttribute("role", "status");
    logoDocPendiente.textContent = TEXTOS_LOGO.pendiente;
    logoDocPendiente.hidden = true;
    // SCRUM-1921 · Presupuesto o Factura: las pestañas de la casa (`.customers-tab`), como en Informes. Son
    // botones porque sólo cambian lo que se MIRA: no son un ajuste ni se guardan.
    const logoDocCual = document.createElement("div");
    logoDocCual.className = "logo-doc__cual";
    const logoDocLeyenda = document.createElement("p");
    logoDocLeyenda.className = "logo-doc__leyenda";
    logoDocLeyenda.textContent = TEXTOS_HOJA.leyenda;
    const logoDocOpciones = document.createElement("div");
    logoDocOpciones.className = "customers-tabs";
    logoDocOpciones.setAttribute("role", "group");
    logoDocOpciones.setAttribute("aria-label", TEXTOS_HOJA.leyenda);
    let logoDocPapel = null;
    let logoDocTipo = "presupuesto";
    let logoTamano = LOGO_TAMANO.normal;
    let logoTamanoGuardado = LOGO_TAMANO.normal;
    function ponerHoja(tipo) {
      const hoja = HOJAS_DE_EJEMPLO[tipo];
      logoDocTipo = tipo;
      logoDocTitulo.textContent = hoja.titulo;
      logoDocDocumento.textContent = hoja.documento;
      logoDocNumero.textContent = hoja.numero;
      logoDocHoja.classList.toggle("logo-doc__hoja--factura", tipo === "factura");
      logoDocHoja.style.setProperty("--logo-escala", String(logoTamano / 100));
      const [ancho, alto] = [logoDocImg.naturalWidth, logoDocImg.naturalHeight];
      // La caja va a escala: aquí se dice cuánto mide antes de escalarla.
      logoDocHoja.style.setProperty("--logo-ancho", String(ancho > 0 && alto > 0 ? anchoDelLogo(tipo, logoTamano, ancho, alto) * 100 / logoTamano : LOGO_CAJAS[tipo][0]));
      if (logoDocPapel) logoDocPapel.remove();
      logoDocPapel = dibujarHojaDeEjemplo(tipo, fLogoUrl.input.value ? bajadaPorElLogo(tipo, logoTamano, logoDocImg.naturalWidth, logoDocImg.naturalHeight) : 0);
      logoDocHoja.appendChild(logoDocPapel);
    }
    ["presupuesto", "factura"].forEach((tipo) => {
      const boton = document.createElement("button");
      boton.type = "button";
      boton.className = "customers-tab";
      boton.setAttribute("data-hoja", tipo);
      boton.setAttribute("aria-pressed", String(tipo === "presupuesto"));
      boton.textContent = TEXTOS_HOJA[tipo];
      boton.addEventListener("click", () => {
        Array.from(logoDocOpciones.children).forEach((b) => b.setAttribute("aria-pressed", String(b === boton)));
        ponerHoja(tipo);
      });
      logoDocOpciones.appendChild(boton);
    });
    logoDocCual.append(logoDocLeyenda, logoDocOpciones);
    // SCRUM-1921 · la barra del tamaño. La hoja sigue al dedo (`input`); se guarda al soltar (`change`), una vez
    // y de una en una: si se mueve mientras se guarda, al terminar se guarda lo último. Va aparte de «Guardar cambios».
    const logoDocTamano = document.createElement("div");
    logoDocTamano.className = "logo-doc__cual";
    const logoDocTamanoFila = document.createElement("div");
    logoDocTamanoFila.className = "logo-doc__tamano";
    const logoDocTamanoRotulo = document.createElement("label");
    logoDocTamanoRotulo.className = "logo-doc__leyenda";
    logoDocTamanoRotulo.htmlFor = "logo-tamano";
    logoDocTamanoRotulo.textContent = TEXTOS_HOJA.tamano;
    const logoDocVolver = document.createElement("button");
    logoDocVolver.type = "button";
    logoDocVolver.className = "btn-ghost btn-sm";
    logoDocVolver.setAttribute("data-logo", "volver");
    logoDocVolver.textContent = TEXTOS_HOJA.volver;
    logoDocTamanoFila.append(logoDocTamanoRotulo, logoDocVolver);
    const logoDocBarra = document.createElement("input");
    logoDocBarra.type = "range";
    logoDocBarra.id = "logo-tamano";
    logoDocBarra.className = "logo-doc__barra";
    logoDocBarra.min = String(LOGO_TAMANO.minimo);
    logoDocBarra.max = String(LOGO_TAMANO.maximo);
    logoDocBarra.step = String(LOGO_TAMANO.paso);
    const logoDocTamanoEstado = document.createElement("p");
    logoDocTamanoEstado.className = "logo-doc__aviso";
    logoDocTamanoEstado.setAttribute("role", "status");
    logoDocTamano.append(logoDocTamanoFila, logoDocBarra, logoDocTamanoEstado);
    let logoTamanoReloj = null;
    let logoTamanoPedido = LOGO_TAMANO.normal;
    let logoTamanoGuardando = false;
    function ponerTamano(t) {
      logoTamano = t;
      logoDocBarra.value = String(t);
      logoDocBarra.setAttribute("aria-valuetext", t + " %");
      logoDocVolver.hidden = t === LOGO_TAMANO.normal;
      ponerHoja(logoDocTipo);
    }
    function decirTamano(texto, esError) {
      logoDocTamanoEstado.textContent = texto;
      logoDocTamanoEstado.classList.toggle("logo-doc__aviso--error", esError);
    }
    async function guardarTamano() {
      clearTimeout(logoTamanoReloj);
      logoTamanoReloj = null;
      logoTamanoPedido = logoTamano;
      if (logoTamanoGuardando || logoTamanoPedido === logoTamanoGuardado) return;
      logoTamanoGuardando = true;
      let t;
      do { // si mientras tanto se ha soltado en otro sitio, manda lo último
        t = logoTamanoPedido;
        try {
          await updateMerchantProfile({ logoTamano: t });
          logoTamanoGuardado = t;
          // Con un logo recién elegido, debajo dice que ESE falta por guardar: dos avisos contrarios, no.
          if (logoTamano === t && fLogoUrl.input.value === logoGuardado) decirTamano(TEXTOS_HOJA.guardado, false);
        } catch (err) {
          if (logoTamanoPedido !== t) continue;
          if (logoTamano === t) ponerTamano(logoTamanoGuardado);
          decirTamano(mensajeParaPersona(err, TEXTOS_HOJA.error), true);
          break;
        }
      } while (logoTamanoPedido !== t);
      logoTamanoGuardando = false;
    }
    logoDocBarra.addEventListener("input", () => {
      clearTimeout(logoTamanoReloj);
      decirTamano("", false);
      ponerTamano(Number(logoDocBarra.value));
    });
    logoDocBarra.addEventListener("change", () => {
      clearTimeout(logoTamanoReloj);
      logoTamanoReloj = setTimeout(guardarTamano, LOGO_PAUSA_MS);
    });
    logoDocBarra.addEventListener("blur", () => { if (logoTamanoReloj) guardarTamano(); });
    logoDocVolver.addEventListener("click", () => {
      decirTamano("", false);
      ponerTamano(LOGO_TAMANO.normal);
      logoDocBarra.focus(); // el botón se esconde: el foco no se pierde
      guardarTamano();
    });
    function ponerTamanoGuardado(t) {
      logoTamanoGuardado = Number.isInteger(t) && t >= LOGO_TAMANO.minimo && t <= LOGO_TAMANO.maximo ? t : LOGO_TAMANO.normal;
      ponerTamano(logoTamanoGuardado);
    }
    ponerTamano(LOGO_TAMANO.normal);
    logoDoc.appendChild(logoDocTamano);
    // Quien no puede emitir facturas ve sólo el presupuesto, sin pestañas. La señal es la del panel
    // (`appDocumentoSuelto`, SCRUM-895), en ESTRICTO: si no se sabe, no se enseña.
    if (window.appDocumentoSuelto === "factura") logoDoc.appendChild(logoDocCual);
    logoDoc.append(logoDocTitulo, logoDocMarco, logoDocAviso, logoDocPendiente);
    fLogoUrl.wrapper.appendChild(logoDoc);

    // Lo que hay GUARDADO (lo que llegó del servidor o lo último que se guardó bien): con él se sabe si
    // lo que enseña la miniatura está pendiente de «Guardar cambios».
    let logoGuardado = "";
    // Un logo de menos de LOGO_ANCHO_MIN px de ancho se estira en el PDF: se avisa, no se impide.
    function marcarTamanoLogo(ancho) {
      logoDocAviso.hidden = !(ancho > 0 && ancho < LOGO_ANCHO_MIN);
    }
    logoDocImg.addEventListener("load", () => { marcarTamanoLogo(logoDocImg.naturalWidth); ponerHoja(logoDocTipo); });

    function refreshLogoUI() {
      const v = fLogoUrl.input.value;
      logoDocPendiente.hidden = v === logoGuardado;
      logoDocTamano.hidden = !v; // sin logo no hay tamaño que elegir
      logoDocCaja.hidden = !v;
      if (v) logoDocImg.src = v; else { logoDocImg.removeAttribute("src"); marcarTamanoLogo(0); }
      ponerHoja(logoDocTipo);
      if (v) {
        logoPreview.src = v;
        logoPreview.style.display = "block";
        logoClear.style.display = "inline-block";
        logoBtn.textContent = "⬆ Cambiar logo";
      } else {
        logoPreview.style.display = "none";
        logoClear.style.display = "none";
        logoBtn.textContent = "⬆ Subir logo";
      }
    }
    logoPreview.onerror = () => { logoPreview.style.display = "none"; };
    logoBtn.addEventListener("click", () => logoFile.click());
    logoClear.addEventListener("click", () => { fLogoUrl.input.value = ""; refreshLogoUI(); });
    logoFile.addEventListener("change", () => {
      const file = logoFile.files && logoFile.files[0];
      // Se vacía el selector: si no, volver a elegir el MISMO fichero tras un rechazo no dispara `change`.
      logoFile.value = "";
      if (!file) return;
      if (!/^image\/(png|jpe?g|webp)$/.test(file.type)) { setAlert("error", "El logo debe ser PNG, JPG o WebP."); return; }
      // SCRUM-1896 · el ORIGINAL se mide antes de leerlo: una foto de 40 MB no se carga en memoria.
      if (!(file.size <= LOGO_PESO_MAX)) { setAlert("error", TEXTOS_LOGO.pesado); return; }
      const reader = new FileReader();
      reader.onload = () => {
        const img = new Image();
        img.onload = () => {
          const MAX = 512;
          const util = trozoUtilDelLogo(img); // SCRUM-1921: sin el margen vacío
          const scale = Math.min(1, MAX / Math.max(util.ancho, util.alto));
          const canvas = document.createElement("canvas");
          canvas.width = Math.max(1, Math.round(util.ancho * scale));
          canvas.height = Math.max(1, Math.round(util.alto * scale));
          canvas.getContext("2d").drawImage(img, util.x, util.y, util.ancho, util.alto, 0, 0, canvas.width, canvas.height);
          // PNG conserva transparencia; JPEG/WebP → JPEG comprimido
          const dataUrl = file.type === "image/png"
            ? canvas.toDataURL("image/png")
            : canvas.toDataURL("image/jpeg", 0.85);
          fLogoUrl.input.value = dataUrl;
          refreshLogoUI();
          marcarTamanoLogo(util.ancho);
          setAlert(null, "");
        };
        img.onerror = () => setAlert("error", "No se pudo leer la imagen.");
        img.src = reader.result;
      };
      reader.readAsDataURL(file);
    });

    // Separador — Pagos por transferencia
    fIban.input.placeholder = "ES91 2100 0418 4502 0005 1332";
    fIban.wrapper.querySelector("label").insertAdjacentHTML(
      "afterend",
      '<p class="j3e-410b62f">Se muestra al cliente en la página de pago por transferencia bancaria.</p>'
    );
    fClabe.input.placeholder = "646180110400000007";
    colocar("iban", fIban.wrapper);
    colocar("clabe", fClabe.wrapper);

    // C1-4: móvil de Bizum (default: el de WhatsApp, editable)
    const fBizumPhone = createField("Móvil de Bizum (para cobros por Bizum)", "bizumPhone", "text", false);
    fBizumPhone.input.placeholder = "+34 600 000 000";
    fBizumPhone.wrapper.querySelector("label").insertAdjacentHTML(
      "afterend",
      '<p class="j3e-410b62f">El cliente verá este móvil en la página "Pagar por Bizum". Si lo dejas vacío se usa tu número de WhatsApp.</p>'
    );
    colocar("bizumPhone", fBizumPhone.wrapper);

    // SCRUM-328 · EL AVISO DEL FALLO MUDO, Y VA AQUI POR ESO: éste es el campo que lo arregla.
    //
    // Sin teléfono, la página de pago del cliente NO pinta la opción Bizum (`payInvoice.routes.ts`)
    // y el profesional concluye que el producto está roto. Un aviso en un log —o en una pantalla
    // que no visita— no es un aviso: tiene que salir donde puede arreglarlo, y en el momento en
    // que está mirando ese campo.
    //
    // ⚠️ EL VEREDICTO NO SE CALCULA AQUI. Lo da `/admin/me` (`window.appBizumSinTelefono`) con el
    // MISMO criterio que usa la página del cliente —los dos teléfonos, con su fallback—. Si el
    // navegador lo reimplementara, acabaríamos avisando a quien no toca, y un aviso que sale
    // cuando no debe se aprende a ignorar.
    //
    // MICROCOPY: marcador, sin aprobar (regla 30). Y no es cosmético — es lo único que separa «me
    // falta rellenar un campo» de «esto no funciona».
    var estadoBizum = window.appBizumSinTelefono;
    if (estadoBizum === "falta_telefono" || estadoBizum === "no_se_pudo_leer") {
      var avisoBizum = document.createElement("p");
      avisoBizum.className = "aviso-bizum-sin-telefono";
      avisoBizum.setAttribute("role", "status");
      avisoBizum.style.cssText = "font-size:12.5px;font-weight:600;color:var(--warn,#b45309);margin:2px 0 6px";
      avisoBizum.textContent = estadoBizum === "falta_telefono"
        ? "Sin este móvil, tu cliente no ve la opción de Bizum."
        : "No hemos podido comprobar tu móvil de Bizum. Revísalo antes de cobrar por ahí.";
      fBizumPhone.wrapper.appendChild(avisoBizum);
    }

    // C1-1: card "Cobros con tarjeta" (Stripe Connect Express) — solo si el
    // flag PAYMENTS_CONNECT_ENABLED está activo (lo dice /admin/connect/status)
    const connectBlock = document.createElement("div");
    connectBlock.style.cssText = "border-top:1px solid var(--border);margin:12px 0 4px;padding-top:12px;display:none";
    connectBlock.innerHTML =
      '<p class="j3e-511ddb1">Cobros con tarjeta</p>' +
      '<div id="connect-status-body" class="j3e-15e2000">Cargando…</div>';
    panelDeSuperficie("connectStatus").appendChild(connectBlock);

    (async function renderConnectCard() {
      let st;
      try { st = await apiRequest('/admin/connect/status'); } catch { return; }
      if (!st || !st.enabled) return; // flag OFF → no se muestra nada
      connectBlock.style.display = 'block';
      const body = connectBlock.querySelector('#connect-status-body');
      if (st.connectStatus === 'active') {
        body.innerHTML = '<span class="j3e-de7fbe3">✓ Cobros con tarjeta activos</span>' +
          '<p class="j3e-a9ae080">Tus clientes pagan con tarjeta y el dinero llega a tu cuenta de Stripe. Comisión YaQu: 0,9&nbsp;% por cobro.</p>';
        return;
      }
      const label = st.connectStatus === 'none'
        ? 'Activar cobros con tarjeta'
        : 'Continuar activación';
      body.innerHTML =
        '<p class="j3e-cf446ed">Actívalo en 2 minutos con tu DNI y tu IBAN. Tus clientes podrán pagar con tarjeta y el dinero va directo a tu cuenta (0,9&nbsp;% por cobro).</p>' +
        (st.connectStatus === 'restricted'
          ? '<p class="j3e-91eb251">⚠ Stripe necesita algún dato más para activarte del todo.</p>' : '');
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'btn btn-primary';
      btn.textContent = label + ' · 2 min';
      btn.addEventListener('click', async () => {
        btn.disabled = true; btn.textContent = 'Abriendo Stripe…';
        try {
          const r = await apiRequest('/admin/connect/onboard', { method: 'POST' });
          if (r && r.url) { window.location.href = r.url; return; }
          throw new Error('Sin URL de onboarding');
        } catch (e) {
          btn.disabled = false; btn.textContent = label + ' · 2 min';
          showToast('No se pudo abrir la activación de Stripe. Inténtalo de nuevo.', 'error');
        }
      });
      body.appendChild(btn);
    })();

    // Separador visual — Automatizaciones
    fGoogleReviewUrl.input.placeholder = "https://g.page/r/tu-negocio/review";
    fGoogleReviewUrl.wrapper.querySelector("label").insertAdjacentHTML(
      "afterend",
      '<p class="j3e-410b62f">Al recibir un pago, se enviará automáticamente un WhatsApp al cliente pidiéndole una reseña.</p>'
    );
    colocar("googleReviewUrl", fGoogleReviewUrl.wrapper);

    // Separador — Notificaciones por email
    function createToggle(id, labelText, hint) {
      const wrapper = document.createElement("div");
      wrapper.className = "field inline-checkbox";
      const label = document.createElement("label");
      label.style.cssText = "display:flex;align-items:flex-start;gap:8px;cursor:pointer";
      const chk = document.createElement("input");
      chk.type = "checkbox";
      chk.id = id;
      chk.style.marginTop = "2px;flex-shrink:0";
      const textBlock = document.createElement("div");
      textBlock.innerHTML = '<span class="j3e-feec793">' + labelText + '</span>' +
        (hint ? '<br/><span class="j3e-7fc448e">' + hint + '</span>' : '');
      label.appendChild(chk);
      label.appendChild(textBlock);
      wrapper.appendChild(label);
      return { wrapper, chk };
    }

    // SCRUM-1042 · «foto del técnico», mitad FRONT. `showTechPhotoToClient` NO es una columna
    // propia: vive dentro de `Merchant.homePrefs` (JSONB) por decisión del orquestador
    // (22-sep-2026) — ese campo nació para los bloques de la Home (A6.7) pero es un JSON de
    // preferencias del comercio sin más forma cerrada que la que le da cada consumidor, y añadir
    // una columna aquí habría pedido un ALTER que este ticket no tiene (la foto en sí, sí lo
    // necesita: eso es la otra mitad, de S1). Se lee/escribe fusionando con lo que ya hubiera en
    // `homePrefs` — machacarlo entero borraría los bloques de Home que el comercio ya eligió.
    // ✅ TEXTO FIRMADO por el orquestador por delegación del fundador (22-sep-2026, SCRUM-1042).
    const tFotoTecnico = createToggle(
      "showTechPhotoToClient",
      "Enseñar la foto del técnico al cliente",
      "La verá en su portal del trabajo — nunca en la factura."
    );
    // TODO(SCRUM-1042, mitad de S1): sin foto subida el ajuste no tiene nada que enseñar. Cuando
    // exista la columna + ruta de la foto, aquí es donde avisar «ningún técnico tiene foto todavía»
    // si el comercio activa esto sin haber subido ninguna — hoy no se puede saber (no hay endpoint).

    // SCRUM-2008 · D4-B del fundador (SCRUM-2008 c.23359): el técnico asignado puede pasar un trabajo a un
    // compañero; ENCENDIDO de fábrica. Apagado, solo el jefe cambia los técnicos. Ficha en
    // `docs/microcopy/2026-12-15-SCRUM-2008-interruptor-pasar-trabajos.md`.
    const tPasarTrabajos = createToggle(
      "tecnicosPuedenPasarTrabajos",
      "Los técnicos pueden pasarse trabajos", // APROBADO por el orquestador por delegación del fundador el 15-dic-2026 (SCRUM-2008 comentario 23685)
      "El técnico que lleva un trabajo puede pasárselo a un compañero. Si lo apagas, solo tú cambias los técnicos." // APROBADO por el orquestador por delegación del fundador el 15-dic-2026 (SCRUM-2008 comentario 23685)
    );

    const tNotifyPaid = createToggle(
      "notifyEmailOnPaid",
      "Recibir email cuando un cliente paga",
      "Recibirás un email a tu dirección de cuenta cada vez que se confirme un pago."
    );
    const tNotifyAccepted = createToggle(
      "notifyEmailOnQuoteAccepted",
      "Recibir email cuando un cliente acepta un presupuesto",
      "Te avisamos por correo cuando un cliente acepte un presupuesto desde WhatsApp."
    );
    const tNotifyWeekly = createToggle(
      "notifyEmailWeeklyDigest",
      "Recibir resumen semanal por email",
      "Cada lunes a las 9h te enviamos un resumen con cobrado, facturas emitidas, presupuestos aceptados y pendiente de cobro."
    );

    const previewBtn = document.createElement("button");
    previewBtn.type = "button";
    previewBtn.className = "btn-ghost btn-sm";
    previewBtn.textContent = "Vista previa";
    previewBtn.style.cssText = "margin-top:6px;margin-left:24px";

    const previewBox = document.createElement("div");
    previewBox.style.cssText = "display:none;margin:8px 0 0 24px;max-width:420px;border:1px solid var(--border);border-radius:var(--radius-md);background:var(--neutral-50);padding:14px 16px";

    previewBtn.addEventListener("click", async () => {
      // Toggle: si ya está visible, lo ocultamos
      if (previewBox.style.display === "block") {
        previewBox.style.display = "none";
        return;
      }
      previewBtn.disabled = true;
      const original = previewBtn.textContent;
      previewBtn.textContent = "Cargando…";
      try {
        const res = await apiRequest("/admin/digest/preview");
        const s = res.stats || {};
        const fmt = (a, c) => fmtMoneyEs(a, c || (window.appLocale && window.appLocale.currency) || "EUR"); // P-A66-3
        const rows = [
          ["💰 Cobrado", fmt(s.cobrado?.amount, s.cobrado?.currency) + " · " + (s.cobrado?.count || 0) + " factura/s"],
          ["🧾 Facturas emitidas", String(s.facturasEmitidas || 0)],
          ["✅ Presupuestos aceptados", String(s.presupuestosAceptados || 0)],
          ["📋 Presupuestos enviados", String(s.presupuestosEnviados || 0)],
          ["👤 Clientes nuevos", String(s.clientesNuevos || 0)],
          ["⏳ Pendiente", fmt(s.pendiente?.amount, s.pendiente?.currency) + " · " + (s.pendiente?.count || 0) + " factura/s"],
        ];
        previewBox.innerHTML =
          '<div class="j3e-cfaa63c">' +
          escSettings(res.subject || "📊 Tu semana en YaQu") + '</div>' +
          rows.map(([k, v]) =>
            '<div class="j3e-2c7f34e">' +
            '<span class="j3e-57f9e31">' + k + '</span>' +
            '<span class="j3e-eded475">' + escSettings(v) + '</span></div>'
          ).join('');
        previewBox.style.display = "block";
      } catch (err) {
        // SCRUM-1828c · el rótulo solo, sin el crudo de `err.message` (SCRUM-1828 c.22597).
        setAlert("error", mensajeParaPersona(err, "No se pudo cargar la vista previa"));
      } finally {
        previewBtn.disabled = false;
        previewBtn.textContent = original;
      }
    });
    tNotifyWeekly.wrapper.appendChild(previewBtn);
    tNotifyWeekly.wrapper.appendChild(previewBox);

    colocar("notifyEmailOnPaid", tNotifyPaid.wrapper);
    colocar("notifyEmailOnQuoteAccepted", tNotifyAccepted.wrapper);
    colocar("notifyEmailWeeklyDigest", tNotifyWeekly.wrapper);
    colocar("showTechPhotoToClient", tFotoTecnico.wrapper);
    colocar("tecnicosPuedenPasarTrabajos", tPasarTrabajos.wrapper); // SCRUM-2008

    // ── Enterprise: branding + aprobación (ENT-1, ENT-2) ──────────────────
    // Color de marca
    const fBrandWrapper = document.createElement("div");
    fBrandWrapper.className = "field";
    fBrandWrapper.innerHTML = `
      <label>Color de marca</label>
      <p class="j3e-a0c3819">Se usa en el botón de aceptar y los acentos de la página que ve tu cliente.</p>
      <div class="j3e-b87ca32">
        <input type="color" id="brand-color-input" value="#22c55e"/>
        <span id="brand-color-hex" class="j3e-17d902b">#22c55e</span>
        <button type="button" id="brand-color-reset" class="btn-secondary btn-sm">Sin color (por defecto)</button>
      </div>`;
    colocar("brand-color-input", fBrandWrapper);
    const brandColorInput = fBrandWrapper.querySelector("#brand-color-input");
    const brandColorHex = fBrandWrapper.querySelector("#brand-color-hex");
    let brandColorEnabled = false;
    // SCRUM-1042 · lo que YA hubiera en `homePrefs` (los bloques de la Home, A6.7), para
    // fusionarlo al guardar y no machacarlo con solo el ajuste de esta pantalla.
    let homePrefsCargados = null;
    brandColorInput.addEventListener("input", () => {
      brandColorEnabled = true;
      brandColorHex.textContent = brandColorInput.value;
    });
    fBrandWrapper.querySelector("#brand-color-reset").addEventListener("click", () => {
      brandColorEnabled = false;
      brandColorInput.value = "#22c55e";
      brandColorHex.textContent = "Sin color";
    });

    // Importe máximo sin aprobación
    const fApproval = createField("Importe máximo sin aprobación", "approvalThreshold", "number", false);
    fApproval.input.min = "0";
    fApproval.input.step = "0.01";
    fApproval.input.placeholder = "Ej: 1000 (vacío = sin aprobación)";
    fApproval.wrapper.querySelector("label").insertAdjacentHTML(
      "afterend",
      '<p class="j3e-410b62f">Las cotizaciones de un operario por encima de este importe quedarán "pendientes de aprobación" hasta que un admin las apruebe.</p>'
    );
    colocar("approvalThreshold", fApproval.wrapper);

    const actions = document.createElement("div");
    actions.className = "form-actions";
    const saveBtn = document.createElement("button");
    saveBtn.type = "submit";
    saveBtn.className = "btn btn-primary btn-lg";
    saveBtn.textContent = "Guardar cambios";

    actions.appendChild(saveBtn);
    form.appendChild(actions);

    // SCRUM-894 · LO QUE FALTA EN OTRA PESTAÑA. Un `required` vacío de un panel oculto frenaba el
    // envío en silencio: el navegador no puede enfocar un campo con `display:none` y solo lo cuenta
    // en la consola. Va en el CLIC y no en `invalid` a propósito: el clic corre ANTES de que el
    // navegador valide, así que abrir aquí la pestaña deja el campo visible y es el propio navegador
    // quien lo enfoca y lo señala. Enter dentro de un campo también pasa por aquí (envío implícito =
    // clic en el botón). Qué es obligatorio no se toca: se lee de `validity`, sin disparar eventos.
    saveBtn.addEventListener("click", () => {
      form.querySelectorAll("[data-aviso-falta]").forEach((n) => n.remove());
      const faltan = Array.from(form.elements).filter((el) => el.willValidate && !el.validity.valid);
      // Fuera de los paneles se ve siempre: cuenta como la pestaña activa (avisa el navegador).
      const panelDe = (el) => {
        const p = el.closest(".settings-panel");
        return p ? p.dataset.submenu : submenuActivo;
      };
      const destino = pestanaDelQueFalta(faltan.map(panelDe), submenuActivo);
      if (!destino) return;
      const campo = faltan.find((el) => panelDe(el) === destino);
      submenuActivo = destino;
      pintarNav();
      const caja = campo.closest(".field") || campo.parentNode;
      // Firma (SCRUM-894 comentario 15672): campo y pestaña se nombran SOLO con lo que la pantalla ya
      // muestra, nunca con un nombre interno. Un campo sin rótulo visible se queda en «abrir su
      // pestaña» —el navegador lo enfoca y lo señala— en vez de inventarle nombre.
      const rotulo = caja.querySelector("label");
      const nombreVisible = rotulo ? rotulo.textContent.trim() : "";
      if (!nombreVisible) return;
      const aviso = document.createElement("p");
      aviso.dataset.avisoFalta = campo.name || campo.id;
      aviso.setAttribute("role", "alert");
      aviso.className = "aviso-falta-campo";
      aviso.textContent = avisoFaltaEnOtraPestana(
        nombreVisible,
        rotuloDeSubmenu(destino)
      );
      caja.appendChild(aviso);
      campo.classList.add("input-error");
      // SCRUM-1790 · el panel desplaza con `scroll-behavior: smooth`: el salto que hace el navegador
      // hasta el campo inválido era animado, y durante ~400 ms el aviso seguía fuera de la pantalla.
      // Sin animación y antes de que valide, la CAJA entera (rótulo, campo y aviso): con solo el aviso,
      // el campo quedaba bajo la barra superior y el navegador volvía a desplazar, animado (medido).
      caja.scrollIntoView({ block: "nearest", behavior: "instant" });
      const limpiar = () => {
        aviso.remove();
        campo.classList.remove("input-error");
        campo.removeEventListener("input", limpiar);
      };
      campo.addEventListener("input", limpiar);
    });

    // SCRUM-284 · «WhatsApp este mes» dentro de AVISOS, pero FUERA del mapa y fuera del guard.
    // No es un ajuste ni un control: es un contador de consumo y no persiste nada. Por la regla del
    // fundador («un ajuste se guarda y persiste») no pertenece al mapa de campos — pero tiene que
    // vivir en algún sitio, y Avisos es donde encaja: habla de lo que se envía.
    renderWaFairUseCard(panelDeSuperficie("renderWaFairUseCard")); // A9.3: fair use W2 visible

    // SCRUM-420 (B1 · incremento 2) · «Descargar datos» sale de la barra lateral y su camino pasa
    // por aquí. El diseño §B1 lo dice y lo declaraba el propio hueco de `datos`: «la página YA
    // EXISTE (SCRUM-244) y NO se rehace: aquí solo cambiará de dónde se enlaza».
    //
    // 🔴 ES LA OTRA MITAD DE SACARLA DE LA BARRA, no un extra. Una entrada retirada sin camino
    // nuevo no es una reorganización: es una pantalla perdida — el mismo defecto que este
    // incremento viene a arreglar, cometido por el arreglo.
    renderDescargarDatosCard(panelDeSuperficie("renderDescargarDatosCard"));

    // SCRUM-314 (D3): hueco para «Eliminar datos de ejemplo». Nace VACÍO y solo se rellena en la
    // cuenta demo (lo decide el backend con `esCuentaDemo`), así que fuera del demo no ocupa nada
    // ni se ve — no hay botón deshabilitado que invite a preguntar por él.
    //
    // SCRUM-284 · POR QUÉ CUELGA DEL `form` Y NO DE UN PANEL. Su destino natural sería «Tus datos»
    // —es un acto sobre los datos de la cuenta—, pero el botón SOLO se pinta en la cuenta demo. Meterlo
    // ahí dejaría ese submenú vacío para todo el mundo menos el demo, y un submenú que aparece vacío
    // para el 99 % de los usuarios es peor que el hueco declarado que ya tiene. Cuando «Tus datos»
    // tenga contenido propio, se muda ahí. Queda en `SUPERFICIES_PROVISIONALES` con ese motivo.
    const huecoEjemplo = document.createElement("div");
    huecoEjemplo.id = "datos-ejemplo";
    huecoEjemplo.style.marginTop = "18px";
    form.appendChild(huecoEjemplo);

    // Y con todo colocado —incluido el hueco de arriba—, se enciende la navegación: pinta las diez
    // pestañas y deja visible la primera. Va EL ÚLTIMO a propósito: pintarla antes dejaría paneles a
    // medio llenar visibles durante el render.
    pintarNav();

    // Cargar datos actuales
    async function loadMerchant() {
      try {
        setAlert(null, "Cargando datos de empresa…");
        const merchant = await getMerchantProfile();
  
        fName.input.value = merchant.name || "";
        fLegalName.input.value = merchant.legalName || "";
        fTaxId.input.value = merchant.taxId || "";
        fAddress.input.value = merchant.address || "";
        // Los tres estados, sin colapsar: `true` -> «si», `false` -> «no», y cualquier otra cosa
        // —`null` o el campo ausente— es «no consta», que es la opcion vacia.
        fCriterioCaja.value = merchant.criterioCaja === true ? "si"
          : merchant.criterioCaja === false ? "no" : "";
        fLlevaLibrosPorSii.value = merchant.llevaLibrosPorSii === true ? "si"
          : merchant.llevaLibrosPorSii === false ? "no" : "";
        fDomicilioFiscalForal.value = merchant.domicilioFiscalForal === true ? "si"
          : merchant.domicilioFiscalForal === false ? "no" : "";
        telefonoConPrefijo.repartir(merchant.whatsappPhone || "", fWhatsappPhone.input, fWhatsappPrefijo); // [J3] SCRUM-1781b
        fDefaultCurrency.input.value = merchant.defaultCurrency || "EUR";
        fInvoiceSeriesPrefix.input.value = merchant.invoiceSeriesPrefix || "";
        // SCRUM-293 · TRES estados, y el orden de las ramas importa: `declarada` primero.
        // Con `merchant.retencionIrpfTipo || ""` se colapsarían «no consta» y «no retiene».
        selRetencion.value = merchant.retencionIrpfDeclarada
          ? (merchant.retencionIrpfTipo == null ? RET_NO_RETIENE : String(merchant.retencionIrpfTipo))
          : RET_NO_CONSTA;
        // S2: SCRUM-1072d · un valor que no es de la lista cerrada se queda en «no consta», no se inventa.
        selActividad.value = ["profesional", "empresarial", "no_lo_se"].includes(merchant.activityKind)
          ? merchant.activityKind : ACT_NO_CONSTA;
        fLogoUrl.input.value = merchant.logoUrl || "";
        logoGuardado = fLogoUrl.input.value; // SCRUM-1896: lo cargado ES lo guardado
        ponerTamanoGuardado(merchant.logoTamano); // SCRUM-1921
        refreshLogoUI(); // preview del logo actual (URL antigua o data-URI)
        montarDatosDeEjemplo(merchant); // SCRUM-314 (D3)
        fGoogleReviewUrl.input.value = merchant.googleReviewUrl || "";
        fIban.input.value  = merchant.iban  || "";
        fClabe.input.value = merchant.clabe || "";
        fBizumPhone.input.value = merchant.bizumPhone || ""; // C1-4 (vacío = usa whatsappPhone)
        tNotifyPaid.chk.checked     = merchant.notifyEmailOnPaid     !== false;
        tNotifyAccepted.chk.checked = !!merchant.notifyEmailOnQuoteAccepted;
        tNotifyWeekly.chk.checked   = !!merchant.notifyEmailWeeklyDigest;
        tPasarTrabajos.chk.checked  = merchant.tecnicosPuedenPasarTrabajos !== false; // SCRUM-2008: encendido de fábrica
        // SCRUM-1042 · apagado por defecto (aceptación 2 del ticket): sin `homePrefs` o sin la
        // clave, `!!undefined` da `false`, que es justo ese defecto.
        homePrefsCargados = merchant.homePrefs || {};
        tFotoTecnico.chk.checked = !!homePrefsCargados.showTechPhotoToClient;
        if (merchant.country) fCountryTexto.textContent = NOMBRE_DE_PAIS[merchant.country] || merchant.country;
        if (merchant.brandColor) {
          brandColorEnabled = true;
          brandColorInput.value = merchant.brandColor;
          brandColorHex.textContent = merchant.brandColor;
        }
        fApproval.input.value = merchant.approvalThreshold != null ? merchant.approvalThreshold : "";

        // SCRUM-656 (T7 fase B) · 🔴 SUELO: «no ha escrito ninguna» y «no supe leerlas» son la
        // misma caja vacía en pantalla y significan lo contrario. La segunda es un PDF saliendo
        // SIN las condiciones que el profesional cree que lleva, y nadie se entera hasta que un
        // cliente discute la garantía. Por eso una columna ILEGIBLE se DICE, no se pinta vacía.
        var brutas = merchant.clausulasPresupuesto;
        if (brutas === null || brutas === undefined) {
          clausulasEstado = [];
        } else if (Array.isArray(brutas)) {
          clausulasEstado = brutas.map(function (c) {
            return { id: c && c.id, titulo: (c && c.titulo) || "", texto: (c && c.texto) || "" };
          });
        } else {
          clausulasEstado = [];
          setAlert("error", TX.clausulasIlegibles);
        }
        pintarClausulas();
  
        setAlert(null, "");
      } catch (err) {
        // SCRUM-1828b · el rótulo solo, sin el crudo de `err.message` (SCRUM-1828 c.22597).
        setAlert("error", mensajeParaPersona(err, "No se han podido cargar los datos"));
      }
    }
  
    loadMerchant();
  
    // ═══════════════════════════════════════════════════════════════════════════════════
    // SCRUM-656 (T7 fase B) · LAS CLÁUSULAS DE CIERRE DEL PRESUPUESTO
    //
    // Hoy el gerente reescribe GARANTÍA, ALCANCE y PLAZO DE VALIDEZ en cada presupuesto. Se
    // escriben aquí UNA vez y salen en todos.
    //
    // 🔴 EL TEXTO LO ESCRIBE EL MERCHANT, NO NOSOTROS (regla 30): no hay plantilla, no hay
    // ejemplo prerrellenado y no se sugiere nada. Una garantía es una obligación jurídica, y
    // ponerle a un profesional una que no ha dado sería redactar en su nombre.
    //
    // ⚠️ El `id` de cada fila VIAJA y no se recalcula: la exclusión de un presupuesto concreto
    // es una lista de `id`, y reasignarlos haría que un presupuesto que quitó la garantía
    // pasara a quitar otra cláusula. No falla nada: solo sale mal el papel.
    // ═══════════════════════════════════════════════════════════════════════════════════
    // 🔴 MICROCOPY PROPUESTA, SIN APROBAR (regla 30). Estos rótulos son de NUESTRA pantalla; el
    // texto que ve el cliente en el PDF lo escribe el merchant y no se toca desde aquí.
    //
    // ⚠️ La marca va FACTORIZADA en una constante y concatenada, igual que `MARCA_RETENCION`: el
    // censo de SCRUM-402 cuenta LITERALES que contienen la marca, no superficies marcadas, así que
    // esto añade rótulos marcados sin mover su número. Queda dicho para que nadie lea el censo
    // como «no hay nada nuevo pendiente de aprobar».
    // ✅ MICROCOPY APROBADA por el fundador el 3-sep-2026 (regla 30). LITERAL, sin marcador.
    //
    // ⚠️ El último cambió respecto a lo propuesto: decía «No hemos podido leer…» y la voz de la
    // casa no dice «no hemos podido» — suena a excusa nuestra. Es la misma corrección que se hizo
    // en los avisos del dictado, y por eso lleva raya larga y termina en el hecho, no en nosotros.
    //
    // ⛔ Estos rótulos son de NUESTRA pantalla. El texto que ve el cliente en el PDF lo escribe el
    // merchant: aquí no hay plantilla, ni ejemplo, ni sugerencia. Una garantía es una obligación
    // jurídica, y redactarla en su nombre sería ponerle una que no ha dado.
    var TX = {
      clausulasTitulo: 'Condiciones del presupuesto',
      clausulasPista: 'Se escriben una vez y salen en todos tus presupuestos.',
      clausulaTitulo: 'Título (GARANTÍA, ALCANCE…)',
      clausulaTexto: 'Texto de la condición',
      clausulaQuitar: 'Quitar',
      clausulaAnadir: 'Añadir condición',
      clausulasVacio: 'Todavía no has escrito ninguna condición.',
      clausulasIlegibles: 'No se han podido leer tus condiciones — no se ha guardado nada',
    };

    var CLAUSULAS_MAX = 10;
    var clausulasEstado = [];

    function filaClausula(c, i) {
      return '' +
        '<div class="j3e-761d3ad clausula-fila" data-clausula-fila="' + i + '">' +
        '<input type="text" data-clausula-titulo="1" placeholder="' + TX.clausulaTitulo + '" ' +
        'value="' + escapaAtributo(c.titulo || '') + '" class="j3e-17ddae7">' +
        '<textarea data-clausula-texto="1" rows="2" placeholder="' + TX.clausulaTexto + '" ' +
        'class="j3e-0466783">' + escapaTexto(c.texto || '') + '</textarea>' +
        '<button type="button" class="btn btn-ghost" data-clausula-quitar="' + i + '">' +
        TX.clausulaQuitar + '</button></div>';
    }

    function escapaAtributo(v) {
      return String(v).replace(/&/g, '&amp;').replace(/"/g, '&quot;')
        .replace(/</g, '&lt;').replace(/>/g, '&gt;');
    }
    function escapaTexto(v) {
      return String(v).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    }

    function pintarClausulas() {
      var caja = document.getElementById('clausulas-lista');
      if (!caja) return;
      // 🔴 SUELO: vacío se DICE. «No has escrito ninguna» y «no supe leerlas» son la misma caja
      // vacía y significan lo contrario; el servidor manda `[]` cuando no hay, y el aviso de
      // ilegible lo pinta la rama de error de `loadMerchant`.
      caja.innerHTML = clausulasEstado.length
        ? clausulasEstado.map(filaClausula).join('')
        : '<p class="j3e-9390c33">' + TX.clausulasVacio + '</p>';
    }

    /** Lo escrito en pantalla → lo que viaja. Se lee de los CAMPOS, no del estado. */
    function clausulasDelFormulario() {
      var caja = document.getElementById('clausulas-lista');
      if (!caja) return clausulasEstado;
      var filas = caja.querySelectorAll('[data-clausula-fila]');
      var salida = [];
      Array.prototype.forEach.call(filas, function (fila, i) {
        var t = fila.querySelector('[data-clausula-titulo="1"]');
        var x = fila.querySelector('[data-clausula-texto="1"]');
        var previa = clausulasEstado[i] || {};
        salida.push({
          // el id de la fila que ya existía se CONSERVA; una nueva va sin él y lo pone el servidor
          id: previa.id,
          titulo: (t && t.value) || '',
          texto: (x && x.value) || '',
        });
      });
      return salida;
    }

    // El envoltorio de la sección, colocado en su submenú por el mismo camino que el resto.
    // `colocar` pasa por `submenuDeCampo`, que LANZA si el campo no tiene destino declarado — por
    // eso la entrada en `settingsSubmenus.js` no es papeleo: sin ella, esto revienta al montar.
    var cajaClausulas = document.createElement('div');
    // 🔴 DECLARA SU CLAVE, como el selector de país (`_censo-configuracion.mjs`, forma 2): esta
    // sección PERSISTE `clausulasPresupuesto`, y sin decirlo el censo de SCRUM-284 no la ve y su
    // mapa de submenús queda describiendo una Configuración que no es la de hoy.
    //
    // ⚠️ Es un campo COMPUESTO —una lista de filas, no un input—, y ésa es una QUINTA forma que
    // ese censo no modela; su propia cabecera avisa de que podría aparecer. Se declara así para
    // que el censo diga la verdad. Ampliarlo es de su carril.
    cajaClausulas.name = 'clausulasPresupuesto';
    cajaClausulas.innerHTML =
      '<label class="j3e-3661921">' + TX.clausulasTitulo + '</label>' +
      '<p class="j3e-a0c3819">' + TX.clausulasPista + '</p>' +
      '<div id="clausulas-lista"></div>' +
      // AB6 (SCRUM-962b): era un `<button>` nativo de 22 px de toque y sin estilo de la casa. Con
      // `btn btn-secondary` mide lo que manda DESIGN.md §5: 44 en móvil, 36 en escritorio.
      '<button type="button" class="btn btn-secondary" id="clausulas-anadir">' + TX.clausulaAnadir + '</button>';
    colocar('clausulasPresupuesto', cajaClausulas);

    cajaClausulas.addEventListener('click', function (ev) {
      var quitar = ev.target && ev.target.getAttribute && ev.target.getAttribute('data-clausula-quitar');
      if (quitar !== null && quitar !== undefined && quitar !== '') {
        // Se lee de los CAMPOS antes de quitar: si se leyera del estado, lo que el profesional
        // acabase de escribir en las otras filas se perdería al borrar una.
        clausulasEstado = clausulasDelFormulario();
        clausulasEstado.splice(Number(quitar), 1);
        pintarClausulas();
        return;
      }
      if (ev.target && ev.target.id === 'clausulas-anadir') {
        clausulasEstado = clausulasDelFormulario();
        // El tope no es una limitación de producto: un pie de página tiene fondo.
        if (clausulasEstado.length >= CLAUSULAS_MAX) return;
        clausulasEstado.push({ titulo: '', texto: '' });   // sin `id`: lo pone el servidor
        pintarClausulas();
      }
    });

    form.addEventListener("submit", async (ev) => {
      ev.preventDefault();
      setAlert(null, "");
  
      const payload = {
        name: fName.input.value.trim(),
        legalName: fLegalName.input.value.trim(),
        taxId: fTaxId.input.value.trim(),
        address: fAddress.input.value.trim(),
        // «no consta» viaja como NULL, no como `false` ni como cadena vacia: es un valor que el
        // negocio elige, y la base lo guarda distinto de «declara que no».
        criterioCaja: fCriterioCaja.value === "si" ? true : fCriterioCaja.value === "no" ? false : null,
        llevaLibrosPorSii: fLlevaLibrosPorSii.value === "si" ? true : fLlevaLibrosPorSii.value === "no" ? false : null,
        domicilioFiscalForal: fDomicilioFiscalForal.value === "si" ? true : fDomicilioFiscalForal.value === "no" ? false : null,
        whatsappPhone: telefonoConPrefijo.componer(fWhatsappPhone.input, fWhatsappPrefijo), // [J3] SCRUM-1781b
        defaultCurrency: fDefaultCurrency.input.value.trim() || "EUR",
        invoiceSeriesPrefix: fInvoiceSeriesPrefix.input.value.trim(),
        // SCRUM-293 · se mandan LOS DOS: `declarada` dice SI lo ha dicho, `tipo` QUÉ dijo.
        // Mandar solo el tipo haría indistinguibles «no lo ha dicho» y «dice que no retiene».
        retencionIrpfDeclarada: selRetencion.value !== RET_NO_CONSTA,
        retencionIrpfTipo:
          selRetencion.value === RET_NO_CONSTA || selRetencion.value === RET_NO_RETIENE
            ? null
            : Number(selRetencion.value),
        // S2: SCRUM-1072d · «no consta» viaja como NULL, igual que los otros estados fiscales.
        activityKind: selActividad.value === ACT_NO_CONSTA ? null : selActividad.value,
        logoUrl: fLogoUrl.input.value.trim() || null,
        // A2.5: normalizar — si pegan "g.page/r/…" sin protocolo, anteponer https://
        googleReviewUrl: (function () {
          var v = fGoogleReviewUrl.input.value.trim();
          if (!v) return null;
          if (!/^https?:\/\//i.test(v)) v = 'https://' + v;
          return v;
        })(),
        iban:  fIban.input.value.trim().replace(/\s/g, '') || null,
        clabe: fClabe.input.value.trim() || null,
        bizumPhone: fBizumPhone.input.value.trim() || null, // C1-4

        notifyEmailOnPaid:          tNotifyPaid.chk.checked,
        notifyEmailOnQuoteAccepted: tNotifyAccepted.chk.checked,
        notifyEmailWeeklyDigest:    tNotifyWeekly.chk.checked,
        tecnicosPuedenPasarTrabajos: tPasarTrabajos.chk.checked, // SCRUM-2008
        // SCRUM-1042 · FUSIÓN, no reemplazo: `homePrefs` también guarda los bloques visibles de la
        // Home (A6.7); mandar solo `{showTechPhotoToClient}` los borraría de un plumazo.
        homePrefs: Object.assign({}, homePrefsCargados, { showTechPhotoToClient: tFotoTecnico.chk.checked }),
        brandColor: brandColorEnabled ? brandColorInput.value : null,
        approvalThreshold: fApproval.input.value.trim() === "" ? null : Number(fApproval.input.value),
        // SCRUM-656 (T7 fase B): las condiciones del pie del presupuesto. Van con su `id` para
        // que las exclusiones ya guardadas en presupuestos concretos sigan apuntando a la misma.
        clausulasPresupuesto: clausulasDelFormulario(),
      };
  
      if (!payload.name || !payload.legalName || !payload.taxId || !payload.address || !payload.whatsappPhone) {
        setAlert(
          "error",
          "Nombre comercial, razón social, NIF/CIF, dirección y teléfono de WhatsApp son obligatorios."
        );
        return;
      }
  
      try {
        saveBtn.disabled = true;
        saveBtn.textContent = "Guardando…";
        await updateMerchantProfile(payload);
        if (repintarQrConColor) repintarQrConColor(payload.brandColor);
        // SCRUM-1896 · guardado: la miniatura deja de decir «Todavía no está guardado».
        logoGuardado = fLogoUrl.input.value;
        refreshLogoUI();
        setAlert("success", "Datos de empresa guardados correctamente.");
      } catch (err) {
        // SCRUM-1536d · «Sí» en el domicilio foral: el servidor no guarda NADA y manda el texto
        // firmado en SCRUM-1536 c.20225 (T2a). Se pinta ése, entero y sin el «Error al guardar:».
        if (err && err.code === "territorio_excluido") setAlert("error", mensajeParaPersona(err, ""));
        else setAlert("error", mensajeParaPersona(err, "Error al guardar"));
      } finally {
        saveBtn.disabled = false;
        saveBtn.textContent = "Guardar cambios";
      }
    });
  }
  
// ── A9.3 · Fair use de WhatsApp visible (política W2 del master) ───────────
// "300 plantillas/mes de uso razonable — aviso, NUNCA corte". El contador sale
// del log J8 (solo cuentan las PLANTILLAS; lo que viaja por ventana es gratis
// y no computa). Transparencia: en demo responde a "¿y si mando muchos?".
/**
 * SCRUM-420 (B1 · incremento 2) · EL CAMINO A «Descargar datos» DESPUÉS DE SALIR DE LA BARRA.
 *
 * No rehace nada: la pantalla es la de SCRUM-244 y sigue siendo la misma vista `export`. Esto es
 * solo el enlace que el diseño §B1 pide («Descargar datos pasa a Configuración › Tus datos»).
 *
 * MICROCOPY (regla 30) — «Descargar datos», aprobado por el asesor el 10-ago-2026, y el criterio
 * queda escrito porque sirve para los que vengan: **un botón de navegación nombra su destino**, y
 * así no puede mentir sobre lo que pasa al pulsarlo. «Descargar» a secas prometería una descarga
 * inmediata, y lo que hace es llevar a una pantalla donde se elige qué y de qué fechas.
 *
 * 🔴 Y POR ESO NO HAY `<h2>`. La primera versión abría la tarjeta con el título `Descargar datos` y
 * ponía debajo un botón con el mismo texto: la misma frase dos veces seguidas, que no informa de
 * nada y encima la lee dos veces quien navega con lector de pantalla. El sitio ya tiene su rótulo
 * —la pestaña «Tus datos» del submenú—, así que lo que falta aquí no es un título: es el camino.
 *
 * Consecuencia declarada: sin `<h2>` esto **no es una SUPERFICIE** para el censo de SCRUM-284 (su
 * criterio es «función `render…(container)` que pinta un bloque con título propio»), sino un bloque
 * colocado — la misma clase que `connectStatus` y `modoEmision`, que también viven en
 * `ASIGNACION_SUPERFICIE` sin ser funciones censadas. Su colocación la sigue vigilando el guard de
 * `panelDeSuperficie(...)`, que es el que importa: es quien impide que caiga en el panel equivocado.
 */
function renderDescargarDatosCard(container) {
  if (!container) return;
  const card = document.createElement('div');
  card.className = 'customers-card';
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'btn-secondary';
  btn.id = 'btn-ir-descargar-datos';
  btn.style.minHeight = '44px'; // AB6: objetivo al pulgar, igual que las pestañas de los submenús
  btn.textContent = 'Descargar datos';
  btn.addEventListener('click', () => {
    // El mismo enrutador que usa el resto del dashboard (`app.js:372`). Guardado como en el resto
    // de vistas: si no está, no se rompe la pantalla de Configuración por un enlace.
    if (window.renderAppView) window.renderAppView('export');
  });
  card.appendChild(btn);
  container.appendChild(card);
}

async function renderWaFairUseCard(container) {
  // W2: aviso, nunca corte. El tope es el del plan y lo manda el servidor (SCRUM-2120).
  let data;
  try { data = await apiRequest('/admin/metrics/whatsapp'); } catch { return; }
  if (!data?.fairUse) return; // no se pudo contar: sin cifra, ni un 0
  const { used, limit } = data.fairUse;
  const windowFree = data?.channel?.windowMonth ?? 0;
  const pct = Math.min(100, Math.round((used / limit) * 100));
  const nearLimit = used >= limit * 0.8;
  const overLimit = used > limit;

  const card = document.createElement('div');
  card.className = 'customers-card';
  card.style.marginTop = '16px';
  card.innerHTML = `
    <h2 class="j3e-96e52bd">WhatsApp este mes</h2>
    <p class="j3e-89d44d5">
      Tu plan incluye <strong>${limit} plantillas/mes</strong> de uso razonable — si te acercas te avisamos, <strong>nunca cortamos</strong>.
    </p>
    <div class="j3e-08dcbcf">
      <span class="j3e-bcca52c">${used} de ${limit} plantillas</span>
      <span class="j3e-57f9e31">${pct}%</span>
    </div>
    <div class="j3e-8becc56">
      <div data-j3-ancho="${pct}" class="${nearLimit ? 'j3e-bdd795e' : 'j3e-deec7a5'}"></div>
    </div>
    ${nearLimit ? `<div class="j3e-4ac84be alert warning">${overLimit ? 'Este mes has pasado el uso razonable de tu plan. No se corta nada: si tu volumen crece, hablamos.' : 'Estás cerca del uso razonable de tu plan. No se corta nada — si tu volumen crece, hablamos.'}</div>` : ''}
    <p class="j3e-323ce1f">
      Además, <strong>${windowFree}</strong> mensaje${windowFree === 1 ? '' : 's'} de este mes ${windowFree === 1 ? 'ha viajado' : 'han viajado'} por la ventana de 24 h — gratis y sin computar aquí.
    </p>
  `;
  // J3: SCRUM-1756h · el ancho de la barra es un dato, no una clase: va por CSSOM, que la CSP permite (c.22122).
  card.querySelector('[data-j3-ancho]').style.width = `${pct}%`;
  container.appendChild(card);
}

/**
 * SCRUM-904 · EL BLOQUE DE «Cobros con tarjeta», PEDIDO POR SU IDENTIDAD.
 *
 * 🔴 ANTES SE BUSCABA ASÍ, y no casaba NUNCA:
 *
 *     const c = [...document.querySelectorAll('h2')].find((h) => /tarjeta|Stripe|Connect/i.test(h.textContent));
 *
 * MEDIDO en el DOM pintado, con la tarjeta de Connect renderizada de verdad: los `<h2>` que casan
 * esa expresión son **CERO**. Los cinco `<h2>` de la pantalla son «Tu cuenta, lista para cobrar»,
 * «Datos de la empresa», «WhatsApp este mes», «Tu página pública» e «Invita y gana meses gratis».
 * El rótulo del bloque de Connect es un **`<p>`**, no un `<h2>`, así que `c` salía `undefined` y
 * las NUEVE pestañas caían en la rama de reserva.
 *
 * Y es un fallo DISTINTO al de las otras tres filas: aquéllas apuntan bien y el panel está oculto;
 * ésta apuntaba a algo que no existe. Por eso no bastaba con abrir la pestaña.
 *
 * 🔒 Referenciar por posición —o por el texto de una etiqueta— caduca. Referenciar por identidad no.
 */
function bloqueDeConnect() {
  const cuerpo = document.getElementById('connect-status-body');
  return cuerpo ? cuerpo.parentNode : null;
}

/**
 * SCRUM-904 · ABRE LA PESTAÑA DONDE VIVE `destino` Y LO DEJA A LA VISTA.
 *
 * Devuelve `true` sólo si de verdad se llegó: si el elemento no existe, o sigue sin verse después
 * de abrir su panel, devuelve `false` **y no miente**. Quien llama decide qué hacer entonces —lo
 * que no puede pasar es que el clic termine en silencio dando por hecho que funcionó.
 *
 * La pestaña se abre PULSANDO LA DEL PRODUCTO, no tocando su estado por dentro: `pintarNav` y
 * `submenuActivo` viven en el cierre de `renderSettingsView` y esta tarjeta es de fuera. Pulsar el
 * mismo botón que pulsa el profesional deja UN solo sitio decidiendo qué significa «abrir una
 * pestaña»; replicarlo aquí sería la segunda fuente de siempre.
 */
function llevarASuPestana(destino) {
  if (!destino) return false;
  const panel = destino.closest('[data-submenu]');
  if (panel && panel.dataset.submenu) {
    const pestana = document.querySelector(`button[data-submenu="${panel.dataset.submenu}"]`);
    if (pestana) pestana.click();
  }
  // `offsetParent === null` = no se ve. Se comprueba DESPUÉS de abrir la pestaña, que es lo que
  // distingue «no estaba visible» de «no se puede mostrar» (el bloque de Connect con el flag
  // apagado sigue oculto aunque su panel esté abierto).
  if (destino.offsetParent === null) return false;
  destino.scrollIntoView({ behavior: 'smooth', block: 'center' });
  return true;
}

// ── A18.5 · Checklist de readiness (Parte M, AB4 Configuración) ─────────────
// Estados CLAROS de lo que desbloquea cada cosa: WhatsApp, cobro (IBAN/Bizum),
// tarjeta (Connect) y datos fiscales. Copys del master M — jamás "factura" sin
// datos fiscales: el documento es un justificante de cobro.
async function renderReadinessCard(container, mainFormCard) {
  // SCRUM-1029 (regla 24): en modo `receipt` (ES real, facturación apagada) YaQu no cobra por
  // ninguna vía — la tarjeta entera se OCULTA en vez de reescribir sus filas de cobro. Mismo
  // criterio que `window.appModoEmision`, sin recalcularlo (`settingsView.js:198-200`).
  if (window.appModoEmision === 'receipt') return;
  let m;
  try { m = await apiRequest('/admin/merchant'); } catch { return; }
  if (m.slug === undefined) return; // perfil reducido (Operario) → sin checklist

  const card = document.createElement('div');
  card.className = 'customers-card';
  card.style.marginTop = '0';
  container.insertBefore(card, container.firstChild);

  // SCRUM-519 · EL CRITERIO NO SE CALCULA AQUÍ, SE RECIBE. Esta línea era
  // `!!(m.iban || m.bizumPhone)` y dejaba fuera `whatsappPhone`, que SÍ vale como móvil de Bizum
  // (`payInvoice.routes.ts:69`): a quien solo tenía WhatsApp esta tarjeta le decía que no podía
  // cobrar mientras su cliente veía el botón de Bizum. El veredicto lo da `viasDeCobro` en el
  // servidor, la misma función que responde al checklist de la Home.
  //
  // 🔴 SIN VEREDICTO NO SE INVENTA UNO. Si el campo no viene —backend viejo, respuesta recortada—
  // esto queda en `false` y la fila sale como pendiente. Reponer aquí el `||` de antes sería
  // recrear la copia que este cambio quita, y encima en el camino que nadie mira.
  const vias = m.viasDeCobro || null;
  const chargeReady = !!(vias && vias.cobroManual);
  const fiscalReady = !!(m.legalName && m.taxId && m.address);
  const connect = String(m.connectStatus || 'none');

  // SCRUM-904 (26-sep-2026, comentario 17138) · CON EL FLAG `PAYMENTS_CONNECT_ENABLED` OFF PARA
  // ESTE MERCHANT, «Cobros con tarjeta» NO SE OFRECE COMO ACCIÓN COMPLETABLE. Antes esta fila solo
  // miraba `connectStatus` (que nace en 'none' tanto si el flag está apagado como si está
  // encendido y el profesional aún no ha empezado), así que con el flag OFF la fila prometía
  // «Activar cobros con tarjeta · 2 min» y el clic llevaba a una pestaña donde `bloqueDeConnect()`
  // sigue oculto (`renderConnectCard`, más arriba: `if (!st.enabled) return`) — la MISMA causa que
  // ya diagnosticó este ticket para el `<h2>` que no existía, con otra cara. Fallo cerrado (`{}`)
  // se trata como NO disponible: no se promete una activación que no se sabe si es posible.
  let connectEnabled = false;
  try { const cs = await apiRequest('/admin/connect/status'); connectEnabled = !!(cs && cs.enabled); } catch { connectEnabled = false; }

  const rows = [
    {
      ok: !!m.whatsappPhone,
      label: 'Presupuestos por WhatsApp',
      okText: 'Listo — tus presupuestos salen por WhatsApp',
      koText: 'Añade tu teléfono de WhatsApp para que te avisemos cuando un cliente decida',
      focus: 'whatsappPhone',
    },
    {
      ok: chargeReady,
      label: 'Cobro por transferencia o Bizum',
      // SCRUM-519 · LOS TRES TEXTOS SON LOS DE SIEMPRE, palabra por palabra: lo que cambia es a
      // qué caso corresponde cada uno. Antes «Bizum configurado» exigía `bizumPhone`; ahora sale
      // también con solo `whatsappPhone`, que es cuando el cliente ve de verdad el botón de
      // Bizum. No se añade microcopy —eso lo aprueba el asesor (regla 30)—, se deja de aplicar
      // mal la que ya estaba aprobada.
      okText: vias && vias.transferencia && vias.bizum === true
        ? 'IBAN y Bizum configurados'
        : (vias && vias.transferencia ? 'IBAN configurado' : 'Bizum configurado'),
      koText: 'Añade tu IBAN o tu Bizum para que te puedan pagar',
      focus: 'iban',
    },
    {
      ok: connectEnabled && connect === 'active',
      warn: connectEnabled && (connect === 'pending' || connect === 'restricted'),
      label: 'Cobros con tarjeta',
      okText: 'Stripe activo — tus clientes pueden pagar con tarjeta',
      warnText: connect === 'pending' ? 'Verificación en curso en Stripe' : 'Cuenta restringida — revisa Stripe',
      // SCRUM-904 (26-sep, comentario 17138): con el flag OFF, ni fecha ni plazo ni Hacienda — y
      // `completable: false` le quita la flecha y el clic (ver el forEach de abajo).
      koText: connectEnabled ? 'Activar cobros con tarjeta · 2 min, DNI e IBAN' : 'Aún no disponible en tu cuenta',
      scrollConnect: true,
      completable: connectEnabled,
    },
    {
      ok: fiscalReady,
      label: 'Datos fiscales',
      okText: 'Completos — listos para facturar cuando toque',
      // SCRUM-1257 · antes: «Sin ellos, el documento tras el pago es un justificante de cobro». Falso dos
      // veces: esta tarjeta no se ve en `receipt` y fuera de él no sale ningún justificante (SCRUM-1027),
      // y los datos fiscales no deciden el tipo de documento. Firmado en SCRUM-1257 comentario 17444 (P5).
      koText: 'Complétalos antes de emitir tu primera factura',
      focus: 'taxId',
    },
  ];

  const done = rows.filter((r) => r.ok).length;
  card.innerHTML = `
    <h2 class="j3e-96e52bd">Tu cuenta, lista para cobrar</h2>
    <p class="j3e-89d44d5">${done} de ${rows.length} en verde. Cada punto te dice qué desbloquea.</p>
    <div id="readiness-rows" class="j3e-be26537"></div>
  `;
  const box = card.querySelector('#readiness-rows');
  rows.forEach((r) => {
    const state = r.ok ? 'ok' : r.warn ? 'warn' : 'ko';
    // SCRUM-904 (26-sep, comentario 17138) · una fila puede quedar KO y aun así NO ofrecerse como
    // acción: hoy es solo el caso de Connect con el flag apagado. `completable` por defecto es
    // `true` (no cambia nada para las otras filas); una fila con `completable: false` deja de
    // pintar «Completar →» y su botón nace `disabled` — no solo cambia el texto, deja de ser
    // clicable de verdad, que es la condición que puso el orquestador.
    const completable = r.completable !== false;
    const row = document.createElement('button');
    row.type = 'button';
    if (!completable) row.disabled = true;
    row.style.cssText = 'display:flex;align-items:center;gap:12px;padding:11px 14px;min-height:44px;'
      + 'border:1px solid var(--border);border-radius:10px;background:'
      + (state === 'ok' ? 'var(--brand-tint,#ecfdf5)' : '#fff')
      + ';text-align:left;font:inherit;width:100%'
      + (completable ? ';cursor:pointer' : ';cursor:default');
    // SCRUM-904 (26-sep, comentario 17138) · el aviso de pestaña, solo mientras la fila sigue KO/
    // warn y solo si tiene `focus` (Connect no lo tiene: usa `scrollConnect` y su propio texto ya
    // dice dónde está — «en tu cuenta» — sin necesitar nombrar una pestaña). El rótulo del campo
    // sale del `<label>` YA PINTADO en el formulario, nunca de un texto escrito a mano aquí: así
    // no puede desfasarse de la pantalla (la misma garantía que pidió el orquestador al firmarlo).
    let pestanaHint = '';
    if (!r.ok && r.focus && typeof submenuDeCampo === 'function') {
      const campoEl = mainFormCard.querySelector(`[name="${r.focus}"]`);
      const ranura = campoEl ? campoEl.closest('.field') : null;
      const etiqueta = ranura ? ranura.querySelector('label') : null;
      if (etiqueta && etiqueta.textContent.trim()) {
        pestanaHint = checklistEstaEnLaPestana(etiqueta.textContent.trim(), rotuloDeSubmenu(submenuDeCampo(r.focus)));
      }
    }
    row.innerHTML = `
      <span class="${state === 'ok' ? 'j3e-7f88bb8' : state === 'warn' ? 'j3e-be23340' : 'j3e-e9a537d'}">${state === 'ok' ? '✓' : state === 'warn' ? '…' : '·'}</span>
      <span class="j3e-3922d32">
        <span class="j3e-2e36581">${r.label}</span>
        <span class="${state === 'ko' ? 'j3e-fc83829' : 'j3e-12c34af'}">${r.ok ? r.okText : r.warn ? r.warnText : r.koText}</span>
        ${pestanaHint ? `<span class="j3e-7ca806b">${pestanaHint}</span>` : ''}
      </span>
      ${state === 'ok' || !completable ? '' : '<span class="j3e-c104ac3">Completar →</span>'}
    `;
    // ── SCRUM-904 · «COMPLETAR →» LLEVA A DONDE ESTÁ EL CAMPO ───────────────────────────────
    //
    // MEDIDO, no leído. 4 filas × 9 pestañas = 36 casos, en navegador: **33 no hacían NADA** y
    // sólo 3 funcionaban —cada fila desde la pestaña donde ya vive su campo—. Es la causa de
    // SCRUM-894 otra vez: los diez paneles se pintan con `display:none` salvo el activo, y
    // `scrollIntoView`+`focus()` sobre un elemento oculto no hacen nada y no lo dicen.
    //
    // Una lista que dice «qué te falta para poder cobrar» y en la que dos de cada tres flechas no
    // llevan a ninguna parte no es una ayuda con fallos: enseña a no fiarse de ella.
    //
    // ⛔ NO cambia QUÉ es obligatorio ni qué filas salen: sólo A DÓNDE va el clic.
    if (completable) {
      row.addEventListener('click', () => {
        const destino = r.scrollConnect ? bloqueDeConnect() : mainFormCard.querySelector(`[name="${r.focus}"]`);
        if (llevarASuPestana(destino)) {
          // El foco va DESPUÉS del desplazamiento suave, como estaba: enfocar antes lo interrumpe.
          // El bloque de Connect no es un campo y no se enfoca — se muestra.
          if (!r.scrollConnect) setTimeout(() => destino.focus(), 350);
          return;
        }
        // No se pudo llevar a ninguna parte. Se hace lo de siempre, que al menos mueve la pantalla.
        mainFormCard.scrollIntoView({ behavior: 'smooth', block: 'start' });
      });
    }
    box.appendChild(row);
  });
}

// ── A14.1 · PERFIL-1: tu página pública /p/:slug (master Parte R) ──────────
// Solo muestra lo PÚBLICO (nombre, gremio, zonas, años, botón de WhatsApp);
// jamás precios/clientes/email/NIF. El flag lo activa YaQu (merchant opt-in F2).
// SCRUM-1215 · el color de marca se guarda en otra tarjeta de esta misma pantalla: con esto el QR se entera sin recargar.
let repintarQrConColor = null;

async function renderPublicProfileCard(container) {
  repintarQrConColor = null;
  let m;
  try { m = await apiRequest('/admin/merchant'); } catch { return; }
  if (m.slug === undefined) return; // rol sin acceso (el perfil reducido no trae slug)

  const card = document.createElement('div');
  card.className = 'customers-card';
  card.style.marginTop = '16px';
  container.appendChild(card);

  const COOLDOWN_MS = 30 * 24 * 60 * 60 * 1000;
  const enabled = !!m.publicProfileEnabled;

  function nextChangeDate(slugChangedAt) {
    if (!slugChangedAt) return null;
    const next = new Date(new Date(slugChangedAt).getTime() + COOLDOWN_MS);
    return next.getTime() > Date.now() ? next : null;
  }

  function paint() {
    const locked = nextChangeDate(m.slugChangedAt);
    const zonesText = Array.isArray(m.profileZones) ? m.profileZones.join(', ') : '';
    card.innerHTML = `
      <h2 class="j3e-96e52bd">Tu página pública</h2>
      <p class="j3e-89d44d5">
        La página que ve quien escanea tu QR o abre tu enlace: tu nombre, tu gremio, tus zonas
        y un botón para pedirte presupuesto por WhatsApp. Nada de precios ni datos de clientes.
      </p>
      ${enabled
        ? (m.slug
          ? `<div class="j3e-fabcc96 alert success">Tu página está <strong>activa</strong>: <a class="pp-enlace" href="/p/${escSettings(m.slug)}" target="_blank" rel="noopener">yaqu.app/p/${escSettings(m.slug)} ↗</a></div>`
          : `<div class="j3e-fabcc96 alert warning">Elige una dirección para estrenar tu página.</div>`)
        : `<div class="j3e-2d79b37 alert">Aún no está activada — déjala lista y la encendemos contigo.</div>`}
      <div class="j3e-da12f28 field">
        <label>Dirección de tu página</label>
        <div class="j3e-f560a56">
          <span class="j3e-4c7b27e">yaqu.app/p/</span>
          <input id="pp-slug" type="text" value="${escSettings(m.slug || '')}" ${locked ? 'disabled' : ''}
            placeholder="fontaneria-garcia" autocapitalize="none" autocorrect="off" spellcheck="false"
            class="j3e-4b78af7"/>
        </div>
        <p class="j3e-2eadaff">
          ${locked
            ? 'Podrás cambiarla de nuevo el ' + locked.toLocaleDateString('es-ES', { day: 'numeric', month: 'long', year: 'numeric' }) + '.'
            : 'Solo minúsculas, números y guiones (3-40). Se puede cambiar una vez cada 30 días.'}
        </p>
      </div>
      <div class="j3e-da12f28 field">
        <label>Zonas donde trabajas</label>
        <input id="pp-zones" type="text" value="${escSettings(zonesText)}" placeholder="Chamberí, Tetuán, Centro"/>
        <p class="j3e-2eadaff">Separa las zonas con comas (máx. 12).</p>
      </div>
      <div class="j3e-d1af971 field">
        <label>Años de experiencia (opcional)</label>
        <input id="pp-years" type="number" min="0" max="80" value="${m.profileYears != null ? m.profileYears : ''}"/>
      </div>
      <div class="j3e-0e184ba">
        <button id="pp-save" class="btn btn-primary btn-sm">Guardar página</button>
        <span id="pp-qr-slot"></span>
        <span id="pp-msg" class="j3e-7a35b96"></span>
      </div>
    `;

    const msg = card.querySelector('#pp-msg');
    card.querySelector('#pp-save').addEventListener('click', async (ev) => {
      const btn = ev.currentTarget;
      const slugVal = card.querySelector('#pp-slug').value.trim().toLowerCase();
      const zones = card.querySelector('#pp-zones').value.split(',').map((z) => z.trim()).filter(Boolean).slice(0, 12);
      const yearsRaw = card.querySelector('#pp-years').value.trim();
      if (slugVal && !/^[a-z0-9][a-z0-9-]{1,38}[a-z0-9]$/.test(slugVal)) {
        msg.style.color = 'var(--red-600)';
        msg.textContent = 'La dirección solo puede llevar minúsculas, números y guiones (3-40).';
        return;
      }
      btn.disabled = true; btn.textContent = 'Guardando…';
      try {
        const updated = await updateMerchantProfile({
          slug: slugVal || null,
          profileZones: zones,
          profileYears: yearsRaw === '' ? null : Number(yearsRaw),
        });
        m = Object.assign({}, m, {
          slug: updated.slug, slugChangedAt: updated.slugChangedAt,
          profileZones: updated.profileZones, profileYears: updated.profileYears,
        });
        paint();
        const okMsg = card.querySelector('#pp-msg');
        okMsg.style.color = 'var(--green-700)';
        okMsg.textContent = '✓ Guardado.';
      } catch (e) {
        btn.disabled = false; btn.textContent = 'Guardar página';
        msg.style.color = 'var(--red-600)';
        msg.textContent = mensajeParaPersona(e, 'No se pudo guardar. Inténtalo de nuevo.'); // SCRUM-1828c
      }
    });

    renderProfileQrButton(card, m); // A14.2: QR furgoneta/tarjeta
  }

  paint();
  repintarQrConColor = (brandColor) => {
    if ((m.brandColor || null) === (brandColor || null)) return;
    m = Object.assign({}, m, { brandColor });
    renderProfileQrButton(card, m);
  };
}

// ── SCRUM-2062 · «Recomendar a {Negocio}» tras firmar ─────────────────────────────────────────────
// Tras firmar, el cliente ve un botón que abre SU WhatsApp con el contacto del profesional ya escrito.
// Decisión del fundador (14-dic): ENCENDIDO por defecto, con esta casilla para quitarlo, y un detalle
// opcional que el profesional escribe con sus palabras. YaQu no gestiona, cobra ni descuenta nada (regla
// 24): el detalle viaja tal cual, a su nombre. Se guarda en `merchants.flags` (sin esquema) por
// `PUT /admin/merchant/recomendacion`, que escribe solo esa clave. Todo con `textContent`: el detalle lo
// escribe el profesional y no pasa nunca por `innerHTML`.
// Textos en un solo sitio (regla 39). Aprobados por el orquestador por delegación del fundador el
// 15-dic-2026 (SCRUM-2062 comentario 23618). Ficha: docs/microcopy/2026-12-15-SCRUM-2062-recomendar-tras-firmar.md.
const RECOMENDAR_COPY = {
  titulo: 'Que te recomienden',
  explicacion: 'Cuando un cliente firma tu presupuesto, ve un botón para pasarle tu contacto a un amigo por WhatsApp. Lo manda él desde su móvil: YaQu no envía nada.',
  casilla: 'Mostrar “Recomendar” a mis clientes después de firmar',
  detalleEtiqueta: 'Un detalle para quien llegue recomendado (opcional)',
  detallePista: 'Va en el mensaje tal cual, a tu nombre. Lo cumples tú: YaQu no lo aplica ni lo cobra.',
  guardar: 'Guardar',
  guardando: 'Guardando…',
  guardado: '✓ Guardado.',
  error: 'No se pudo guardar. Inténtalo de nuevo.',
};
const RECOMENDAR_DETALLE_MAX = 140; // el mismo tope que `DETALLE_MAX` del servidor

async function renderRecomendarCard(container) {
  if (!container) return;
  let m;
  try { m = await apiRequest('/admin/merchant'); } catch { return; }
  const pref = m && m.recomendarTrasFirmar;
  if (!pref) return; // rol sin acceso: el perfil reducido no la trae

  const card = document.createElement('div');
  card.className = 'customers-card recomendar-card';

  const h = document.createElement('h2');
  h.className = 'j3e-96e52bd';
  h.textContent = RECOMENDAR_COPY.titulo;
  card.appendChild(h);

  const p = document.createElement('p');
  p.className = 'j3e-89d44d5';
  p.textContent = RECOMENDAR_COPY.explicacion;
  card.appendChild(p);

  // La casilla, con la misma forma que `createToggle` (los avisos por correo), pero sin `innerHTML`.
  const filaCasilla = document.createElement('div');
  filaCasilla.className = 'field inline-checkbox';
  const etiquetaCasilla = document.createElement('label');
  etiquetaCasilla.className = 'recomendar-casilla';
  const casilla = document.createElement('input');
  casilla.type = 'checkbox';
  casilla.id = 'rec-mostrar';
  casilla.name = 'rec-mostrar';
  casilla.checked = pref.mostrar !== false;
  const textoCasilla = document.createElement('span');
  textoCasilla.className = 'j3e-feec793';
  textoCasilla.textContent = RECOMENDAR_COPY.casilla;
  etiquetaCasilla.appendChild(casilla);
  etiquetaCasilla.appendChild(textoCasilla);
  filaCasilla.appendChild(etiquetaCasilla);
  card.appendChild(filaCasilla);

  const campo = document.createElement('div');
  campo.className = 'j3e-da12f28 field';
  const etiqueta = document.createElement('label');
  etiqueta.setAttribute('for', 'rec-detalle');
  etiqueta.textContent = RECOMENDAR_COPY.detalleEtiqueta;
  const detalle = document.createElement('input');
  detalle.type = 'text';
  detalle.id = 'rec-detalle';
  detalle.name = 'rec-detalle';
  detalle.maxLength = RECOMENDAR_DETALLE_MAX;
  detalle.value = pref.detalle || '';
  const pista = document.createElement('p');
  pista.className = 'j3e-2eadaff';
  pista.textContent = RECOMENDAR_COPY.detallePista;
  campo.appendChild(etiqueta);
  campo.appendChild(detalle);
  campo.appendChild(pista);
  card.appendChild(campo);

  const acciones = document.createElement('div');
  acciones.className = 'j3e-0e184ba';
  const boton = document.createElement('button');
  boton.type = 'button';
  boton.id = 'rec-guardar';
  boton.className = 'btn btn-primary btn-sm recomendar-guardar'; // AB6: 44 px, en styles.css
  boton.textContent = RECOMENDAR_COPY.guardar;
  const avisoRecomendar = document.createElement('span');
  avisoRecomendar.className = 'recomendar-aviso';
  avisoRecomendar.setAttribute('role', 'status');
  acciones.appendChild(boton);
  acciones.appendChild(avisoRecomendar);
  card.appendChild(acciones);

  boton.addEventListener('click', async () => {
    boton.disabled = true;
    boton.textContent = RECOMENDAR_COPY.guardando;
    avisoRecomendar.className = 'recomendar-aviso';
    avisoRecomendar.textContent = '';
    try {
      const r = await apiRequest('/admin/merchant/recomendacion', {
        method: 'PUT',
        body: JSON.stringify({ mostrar: casilla.checked, detalle: detalle.value.trim() || null }),
      });
      const g = (r && r.recomendarTrasFirmar) || {};
      casilla.checked = g.mostrar !== false;
      detalle.value = g.detalle || '';
      avisoRecomendar.className = 'recomendar-aviso recomendar-aviso--ok';
      avisoRecomendar.textContent = RECOMENDAR_COPY.guardado;
    } catch (e) {
      avisoRecomendar.className = 'recomendar-aviso recomendar-aviso--error';
      avisoRecomendar.textContent = mensajeParaPersona(e, RECOMENDAR_COPY.error);
    } finally {
      boton.disabled = false;
      boton.textContent = RECOMENDAR_COPY.guardar;
    }
  });

  container.appendChild(card);
}

// ── A14.2 · QR de la página pública (PNG 1024px → /p/:slug?src=qr) ─────────
// Para imprimir en la furgoneta o la tarjeta: quien lo escanea ve la página y,
// si acaba registrándose en YaQu, queda atribuido (acquisitionSource='qr').
// SCRUM-230 · TODO EL TEXTO NUEVO DE ESTA TARJETA EN UN SOLO SITIO, para que sustituirlo sea
// cambiar este bloque y nada más.
//
// `ayudaSvg` y `errorGenerico` los APROBÓ el fundador el 29-jul-2026 (regla 30): NO se
// reformulan. Las otras seis llevan su firma en su línea.
const QR_COPY = {
  formato: 'Formato', // APROBADO por el orquestador por delegación del fundador el 24-dic-2026 (SCRUM-1215 comentario 24774)
  tamano: 'Tamaño', // APROBADO por el orquestador por delegación del fundador el 24-dic-2026 (SCRUM-1215 comentario 24774)
  color: 'Color', // APROBADO por el orquestador por delegación del fundador el 24-dic-2026 (SCRUM-1215 comentario 24774)
  colorNegro: 'Negro', // APROBADO por el orquestador por delegación del fundador el 24-dic-2026 (SCRUM-1215 comentario 24774)
  colorMarca: 'Color de marca', // APROBADO por el orquestador por delegación del fundador el 24-dic-2026 (SCRUM-1215 comentario 24774)
  descargar: '⬇ Descargar QR', // APROBADO por el orquestador por delegación del fundador el 24-dic-2026 (SCRUM-1215 comentario 24774)
  // APROBADOS (fundador, 29-jul-2026) — literales, no se tocan:
  ayudaSvg: 'Elige SVG si vas a imprimirlo grande (furgoneta, cartel): no se pixela.',
  errorGenerico: 'No hemos podido generar el QR con esas opciones. Prueba a cambiar el color o el tamaño.',
};

function renderProfileQrButton(card, m) {
  const slot = card.querySelector('#pp-qr-slot');
  if (!slot) return;
  if (!m.slug) { slot.innerHTML = ''; return; }

  // SCRUM-230: antes esto era un enlace de descarga a secas — el pro pedía y le caía un PNG,
  // sin verlo. No podía juzgar si le servía para la furgoneta, la tarjeta o el escaparate.
  slot.innerHTML = `
    <div class="qr-personalizar">
      <div class="qr-preview"><img id="qr-img" alt="" width="180" height="180"></div>
      <div class="qr-controles">
        <label class="qr-campo"><span>${QR_COPY.formato}</span>
          <select id="qr-formato" class="input">
            <option value="png">PNG</option>
            <option value="svg">SVG</option>
          </select>
        </label>
        <label class="qr-campo"><span>${QR_COPY.tamano}</span>
          <select id="qr-size" class="input">
            <option value="512">512 px</option>
            <option value="1024" selected>1024 px</option>
            <option value="2048">2048 px</option>
          </select>
        </label>
        <label class="qr-campo"><span>${QR_COPY.color}</span>
          <select id="qr-dark" class="input">
            <option value="">${QR_COPY.colorNegro}</option>
            ${m.brandColor ? `<option value="marca">${QR_COPY.colorMarca}</option>` : ''}
          </select>
        </label>
        <p class="qr-ayuda">${QR_COPY.ayudaSvg}</p>
        <p class="qr-error" id="qr-error" hidden></p>
        <a class="btn btn-secondary btn-sm qr-descargar" id="qr-descargar">${QR_COPY.descargar}</a>
      </div>
    </div>`;

  const img = slot.querySelector('#qr-img');
  const err = slot.querySelector('#qr-error');
  const enlace = slot.querySelector('#qr-descargar');
  const campos = ['qr-formato', 'qr-size', 'qr-dark'].map((id) => slot.querySelector('#' + id));

  function query(extra) {
    const p = new URLSearchParams();
    const [formato, size, dark] = campos.map((c) => c.value);
    if (formato) p.set('formato', formato);
    if (size) p.set('size', size);
    if (dark) p.set('dark', dark);
    Object.entries(extra || {}).forEach(([k, v]) => p.set(k, v));
    return p.toString();
  }

  async function refrescar() {
    // La previsualización siempre en PNG: un <img> con SVG del servidor no aporta nada aquí y
    // el formato solo cambia lo que se DESCARGA.
    const url = '/admin/merchant/public-profile-qr?' + query({ preview: '1', formato: 'png' });
    err.hidden = true;
    try {
      const r = await fetch(url);
      if (!r.ok) {
        // El backend devuelve el motivo (contraste_insuficiente, qr_invertido…) con su mensaje:
        // se muestra ESE, no uno inventado aquí. [PENDIENTE microcopy oficial] solo el fallback.
        const cuerpo = await r.json().catch(() => null);
        // SCRUM-1828c · el cuerpo de un `fetch`, no un error de `apiRequest`: se le da su forma.
        err.textContent = mensajeParaPersona({ data: cuerpo }, QR_COPY.errorGenerico);
        err.hidden = false;
        img.removeAttribute('src');
        return;
      }
      const blob = await r.blob();
      img.src = URL.createObjectURL(blob);
    } catch {
      err.textContent = QR_COPY.errorGenerico;
      err.hidden = false;
    }
    enlace.href = '/admin/merchant/public-profile-qr?' + query();
    enlace.setAttribute('download', `yaqu-qr-${escSettings(m.slug)}.${campos[0].value || 'png'}`);
  }

  campos.forEach((c) => c.addEventListener('change', refrescar));
  refrescar();
}

// ── Tarjeta de Referidos (Sprint REFERRAL) ────────────────────────────────
async function renderReferralCard(container) {
  const card = document.createElement("div");
  card.className = "customers-card";
  card.style.marginTop = "16px";
  card.innerHTML = `
    <h2 class="j3e-96e52bd">Invita y gana meses gratis 🎁</h2>
    <p class="j3e-2aa2a49">Por cada profesional que se suscriba con tu enlace, recibes 1 mes gratis.</p>
    <div class="j3e-d7275d8">Cargando…</div>
  `;
  container.appendChild(card);

  let data;
  try {
    data = await apiRequest('/admin/referral');
  } catch {
    card.querySelector('div').textContent = 'No se pudieron cargar tus referidos.';
    return;
  }

  card.innerHTML = `
    <h2 class="j3e-96e52bd">Invita y gana meses gratis 🎁</h2>
    <p class="j3e-2aa2a49">Por cada profesional que se suscriba con tu enlace, recibes 1 mes gratis.</p>

    <div class="j3e-033e7ec">
      <input id="ref-link" type="text" readonly value="${escSettings(data.link)}"
        class="j3e-a636e53"/>
      <button id="ref-copy" class="j3e-86abdab btn btn-primary btn-sm">Copiar link</button>
    </div>

    <div class="j3e-489e724">
      <div class="kpi-card"><div class="kpi-label">Tu código</div><div class="j3e-4ff818f kpi-value">${escSettings(data.code)}</div></div>
      <div class="kpi-card"><div class="kpi-label">Referidos</div><div class="j3e-b9199e2 kpi-value">${data.referredCount} <span class="j3e-7fc448e">(${data.payingCount} pagando)</span></div></div>
      <div class="kpi-card"><div class="kpi-label">Meses gratis ganados</div><div class="j3e-e789f74 kpi-value">${data.freeMonthsEarned}</div></div>
    </div>

    ${Number(data.freeMonthsEarned) >= 1 ? `
    <div class="j3e-3d68052">
      <div class="j3e-8c7b852">Tienes <strong>${data.freeMonthsEarned}</strong> mes${Number(data.freeMonthsEarned) !== 1 ? 'es' : ''} gratis disponible${Number(data.freeMonthsEarned) !== 1 ? 's' : ''}. Canjéalo para extender tu plan 30 días.</div>
      <button id="ref-redeem" class="j3e-86abdab btn-primary btn-sm">Canjear 1 mes gratis</button>
    </div>
    <div id="ref-redeem-msg" class="j3e-173480f"></div>
    ` : ''}
  `;

  const redeemBtn = card.querySelector('#ref-redeem');
  if (redeemBtn) {
    redeemBtn.addEventListener('click', async () => {
      redeemBtn.disabled = true;
      const original = redeemBtn.textContent;
      redeemBtn.textContent = 'Canjeando…';
      const msg = card.querySelector('#ref-redeem-msg');
      try {
        const r = await apiRequest('/admin/referral/redeem', { method: 'POST' });
        const until = r.planExpiresAt ? new Date(r.planExpiresAt).toLocaleDateString('es-ES', { day: '2-digit', month: 'long', year: 'numeric' }) : null;
        if (msg) { msg.style.color = 'var(--green-700)'; msg.textContent = '✓ Mes gratis aplicado.' + (until ? ' Tu plan llega hasta el ' + until + '.' : ''); }
        // Re-render limpio: quitar esta tarjeta y volver a pintarla con el saldo actualizado
        const parent = card.parentNode;
        setTimeout(() => { card.remove(); if (parent) renderReferralCard(parent); }, 900);
      } catch (e) {
        redeemBtn.disabled = false;
        redeemBtn.textContent = original;
        if (msg) { msg.style.color = 'var(--red-600)'; msg.textContent = e?.data?.error === 'no_credit' ? 'No te quedan meses gratis.' : 'No se pudo canjear. Inténtalo de nuevo.'; }
      }
    });
  }

  const copyBtn = card.querySelector('#ref-copy');
  copyBtn.addEventListener('click', async () => {
    const link = card.querySelector('#ref-link').value;
    try {
      await navigator.clipboard.writeText(link);
    } catch {
      const inp = card.querySelector('#ref-link');
      inp.select(); document.execCommand('copy');
    }
    copyBtn.textContent = '¡Copiado!';
    setTimeout(() => { copyBtn.textContent = 'Copiar link'; }, 1800);
  });
}


// ── SCRUM-314 (D3) · «Eliminar datos de ejemplo» ────────────────────────────────────────────
//
// SOLO se pinta en la cuenta demo, y el veredicto lo da el backend (`esCuentaDemo`, derivado de
// `isDemoMerchant`): la interfaz no reimplementa el criterio con un `id === 1`.
//
// Y no es cosmético: medido al construirlo, el registro NO siembra datos de ejemplo y no hay
// marca por fila que distinga sembrado de real. En una cuenta de verdad este botón borraría
// datos REALES bajo un rótulo que dice «de ejemplo». Por eso no se pinta, y la ruta lo rechaza
// además por su cuenta.
//
// Los cuatro textos son los APROBADOS por el fundador (regla 30) y van literales.
function montarDatosDeEjemplo(merchant) {
  const hueco = document.getElementById('datos-ejemplo');
  if (!hueco) return;
  hueco.innerHTML = '';
  if (!merchant || !merchant.esCuentaDemo) return; // fuera del demo, ni existe

  const btn = document.createElement('button');
  btn.className = 'btn-secondary';
  btn.type = 'button';
  btn.textContent = 'Eliminar datos de ejemplo';
  const salida = document.createElement('div');
  salida.style.cssText = 'margin-top:10px;font-size:13px';
  hueco.append(btn, salida);

  btn.addEventListener('click', () => {
    // CONFIRMACIÓN EXPLÍCITA. Es irreversible, y un aviso que no detiene nada solo cambia dónde
    // aparece el destrozo (SCRUM-260): por eso el borrado cuelga del botón de confirmar, no de éste.
    const overlay = document.createElement('div');
    overlay.className = 'modal-overlay';
    // Plantilla en un template literal, que es UNA de las tres formas que el censo de SCRUM-350
    // sabe leer. Con concatenación el pie existía pero sus botones eran invisibles para ese guard
    // — y un pie que el censo ve a medias es un modal que su arreglo de CSS no cubre.
    overlay.innerHTML = `
      <div class="j3e-d84af8f modal" role="dialog" aria-modal="true" aria-labelledby="de-t">

        <div class="modal-body">
          <p>Vamos a borrar los clientes, presupuestos y facturas de ejemplo. Esto no se puede deshacer.</p>
        </div>
        <div class="modal-footer">
          <button class="btn-secondary" id="de-no" type="button">Cancelar</button>
          <button class="btn-primary" id="de-si" type="button">Sí, eliminar</button>
        </div>
      </div>`;
    // SCRUM-446: la cabecera sale del constructor compartido.
    overlay.querySelector('.modal').prepend(cabeceraModal({ titulo: "Eliminar datos de ejemplo", idTitulo: "de-t", idCierre: "de-x" }));
    document.body.appendChild(overlay);
    const cerrar = () => overlay.remove();
    overlay.querySelector('#de-x').addEventListener('click', cerrar);
    overlay.querySelector('#de-no').addEventListener('click', cerrar);
    overlay.addEventListener('click', (ev) => { if (ev.target === overlay) cerrar(); });

    overlay.querySelector('#de-si').addEventListener('click', async () => {
      const si = overlay.querySelector('#de-si');
      si.disabled = true; si.textContent = 'Eliminando…';
      try {
        const r = await apiRequest('/admin/datos-ejemplo/eliminar', { method: 'POST' });
        cerrar();
        // DICE QUÉ BORRÓ: el usuario tiene que poder COMPROBAR que su cuenta está limpia, no
        // creérselo. Un «listo» a secas es indistinguible de un borrado a medias.
        salida.textContent =
          'Listo. Hemos eliminado ' + (r.clientes || 0) + ' clientes, ' + (r.presupuestos || 0) +
          ' presupuestos y ' + (r.facturas || 0) + ' facturas de ejemplo.';
        // Y SI FALLÓ A MEDIAS, LO DICE. Una cuenta medio limpia que se anuncia limpia es el fallo
        // mudo que este ticket existe para evitar.
        if (r.ok === false) {
          const aviso = document.createElement('div');
          aviso.className = 'alert warning';
          aviso.style.marginTop = '8px';
          aviso.textContent =
            'No se pudo terminar: quedan datos sin borrar (' + (r.noBarridos || []).join(', ') + ').';
          salida.appendChild(aviso);
        }
      } catch (e) {
        cerrar();
        salida.textContent = mensajeParaPersona(e, 'No se pudo eliminar');
      }
    });
  });
}

function escSettings(str) {
  return String(str == null ? '' : str)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}
