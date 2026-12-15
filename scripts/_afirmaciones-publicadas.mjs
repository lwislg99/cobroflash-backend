// scripts/_afirmaciones-publicadas.mjs — SCRUM-564
//
// ─────────────────────────────────────────────────────────────────────────────────────────
// 🔴 LAS AFIRMACIONES DEL COPY PUBLICADO — LAS QUE PUEDEN SER FALSAS
//
// SCRUM-563 midió que las cinco secciones publicadas (`#como`, `#todo`, `#precios`, `#probar`,
// `#faq`) suman 148 nodos de texto que nadie aprobó ni marcó. De ésos, **28 afirman algo del
// producto**. Decisión del fundador con la tabla delante: se revisan SÓLO esos 28. Los otros
// 120 quedan **DECLARADOS fuera de alcance**, no callados — su motivo, en `FUERA_DE_ALCANCE`.
//
// El criterio del fundador, y es el bueno: **los 28 pueden ser FALSOS; los otros 120 sólo
// pueden ser feos.**
//
// ── El extractor: aquí NO vale el esquema del bloque F ────────────────────────────────────
// El censo de anclas extrae con `h1|h2|h3|p|li`. Medido en estas cinco secciones, eso ve 37 de
// 148 nodos, y en `#probar` y `#faq` es **casi ciego**: `#faq` guarda sus preguntas en
// `<details>/<summary>`, que no es ninguna de las cinco etiquetas, y las 5 afirmaciones de
// `#faq` y las 9 de `#probar` caen TODAS fuera.
//
// 🔴 CONTAR 28 Y MEDIR 12 SERÍA PEOR QUE NO MEDIR. Así que la unidad aquí es **cualquier
// elemento que contenga texto directamente**, no una lista de cinco etiquetas. El identificador
// sigue el mismo esquema derivado —`sección/etiqueta#orden`— para que se pueda cruzar con todo
// lo demás.
//
// ── Las anclas: se REUTILIZA el mecanismo, no se monta un tercero ─────────────────────────
// `anclaViva()` de SCRUM-551 (el símbolo EXISTE) y `alcanzabilidad()` de SCRUM-558 (un merchant
// nuevo LLEGA a él). Las dos condiciones, las mismas funciones, importadas del censo del bloque
// F. Un tercer mecanismo sería una tercera verdad que discreparía el día que importe.
// ─────────────────────────────────────────────────────────────────────────────────────────
import fs from 'node:fs';
import path from 'node:path';
import { MARCAS_CAPACIDAD, LANDING } from './censo-anclas-bloque-f.mjs';
import { IDENTIDAD, CONDICION } from './_citar-fuera-del-censo.mjs';

/** Las cinco secciones publicadas que SCRUM-563 dejó en `NI_UNA_COSA_NI_OTRA`. */
export const SECCIONES_PUBLICADAS = ['como', 'todo', 'precios', 'probar', 'faq'];

const VACIAS = new Set(['br', 'img', 'input', 'meta', 'link', 'hr', 'source', 'area', 'base',
  'col', 'embed', 'track', 'wbr']);
const limpiar = (s) => s.replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim();

export function podar(html) {
  return html
    .replace(/<!--[\s\S]*?-->/g, ' ')
    .replace(/<script\b[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style\b[\s\S]*?<\/style>/gi, ' ')
    .replace(/<svg\b[\s\S]*?<\/svg>/gi, ' ');
}

export function cuerpoDeSeccion(html, id) {
  const m = new RegExp(`<section[^>]{0,400}?\\bid="${id}"[\\s\\S]{0,400}?>`).exec(html);
  if (!m) return null;
  const fin = html.indexOf('</section>', m.index);
  return html.slice(m.index, fin === -1 ? html.length : fin);
}

/** Las tres señales. Son las MISMAS que usa el censo del bloque F: un texto no puede afirmar
 *  una cosa aquí y otra allí según qué fichero lo mire. */
export function afirmacionesDe(texto) {
  return [
    IDENTIDAD.test(texto) ? 'IDENTIDAD' : null,
    CONDICION.test(texto) ? 'CONDICION' : null,
    MARCAS_CAPACIDAD.some((re) => re.test(texto)) ? 'CAPACIDAD' : null,
  ].filter(Boolean);
}

/**
 * Toda unidad de texto de una sección: **cualquier elemento que contenga texto directamente**.
 * El identificador es `sección/etiqueta#orden`, el mismo esquema derivado de todo lo demás.
 */
export function unidadesDe(html, id) {
  const cuerpo = cuerpoDeSeccion(podar(html), id);
  if (cuerpo === null) return null;
  const out = [];
  const cuenta = {};
  const pila = [];
  const re = /<\/?([a-zA-Z][a-zA-Z0-9-]*)\b[^>]*>/g;
  let ultimo = 0;
  let m;
  while ((m = re.exec(cuerpo)) !== null) {
    const t = limpiar(cuerpo.slice(ultimo, m.index));
    if (t) {
      const propio = pila[pila.length - 1] || { tag: 'seccion' };
      const clave = `${id}/${propio.tag}`;
      cuenta[clave] = (cuenta[clave] || 0) + 1;
      out.push({ id: `${clave}#${cuenta[clave]}`, texto: t, etiqueta: propio.tag, seccion: id });
    }
    ultimo = re.lastIndex;
    const tag = m[1].toLowerCase();
    if (m[0][1] === '/') {
      const i = pila.map((x) => x.tag).lastIndexOf(tag);
      if (i !== -1) pila.length = i;
    } else if (!(/\/>\s*$/.test(m[0]) || VACIAS.has(tag))) {
      pila.push({ tag, abre: m[0] });
    }
  }
  const t = limpiar(cuerpo.slice(ultimo));
  if (t) {
    const propio = pila[pila.length - 1] || { tag: 'seccion' };
    const clave = `${id}/${propio.tag}`;
    cuenta[clave] = (cuenta[clave] || 0) + 1;
    out.push({ id: `${clave}#${cuenta[clave]}`, texto: t, etiqueta: propio.tag, seccion: id });
  }
  return out;
}

/** Las cinco secciones, con sus unidades y cuáles afirman. */
export function censar(html) {
  const secciones = {};
  const ausentes = [];
  for (const id of SECCIONES_PUBLICADAS) {
    const u = unidadesDe(html, id);
    if (u === null) { ausentes.push(id); continue; }
    secciones[id] = u.map((x) => ({ ...x, afirma: afirmacionesDe(x.texto) }));
  }
  const todas = Object.values(secciones).flat();
  return { secciones, ausentes, todas, afirman: todas.filter((u) => u.afirma.length > 0) };
}

/**
 * 🔴 LOS QUE NO AFIRMAN NADA · declarados fuera de alcance, no callados.
 *
 * Decisión del fundador con la tabla de SCRUM-563 delante: se revisan sólo los que afirman. Los
 * demás —rótulos, glifos, etiquetas de navegación, precios sueltos, la maqueta de la demo— NO se
 * revisan en este ticket. **Y por eso se cuentan:** «no revisado» y «no existe» se leen igual si
 * nadie escribe la diferencia.
 *
 * El motivo, entero: **los que afirman pueden ser FALSOS; éstos sólo pueden ser feos.** Un texto
 * feo se arregla cuando toque; una promesa que el producto no cumple es el art. 5 LCD.
 */
export const FUERA_DE_ALCANCE = {
  motivo: 'no afirman ninguna capacidad, condición ni identidad del producto: sólo pueden ser '
    + 'feos, no falsos (decisión del fundador, 20-ago-2026)',
  comoSeCuentan: 'censar(html).todas.length − censar(html).afirman.length',
  ticket: 'SCRUM-564',
};

/** Lectura desde disco. */
export const leerLanding = (raiz) => fs.readFileSync(path.join(raiz, LANDING), 'utf8');

// ═════════════════════════════════════════════════════════════════════════════════════════
// PUNTO 5 · EL LÉXICO ES SUELO, NO TECHO — los que se descartan, con el texto delante
// ═════════════════════════════════════════════════════════════════════════════════════════
/**
 * Dos de los 28 los marca el léxico y **no son afirmaciones del producto**. Se descartan con su
 * motivo, no en silencio: un descarte callado y un olvido se leen igual.
 *
 * No se «arregla» el léxico para que deje de verlos. Ya se midió en SCRUM-555 que un léxico
 * ajustado a las frases de hoy da falsa sensación de vigilancia; lo que sostiene esto es la lista
 * revisada con el texto literal delante.
 */
export const DESCARTADAS = {
  'probar/div#1': {
    texto: 'app.yaqu.app · Nuevo presupuesto',
    motivo: 'marca IDENTIDAD por la palabra «app», y es la BARRA DE DIRECCIONES de un navegador '
      + 'simulado dentro de la demo. No afirma nada del producto: enseña una URL.',
  },
  'faq/summary#1': {
    texto: 'Ya mando presupuestos por WhatsApp gratis. ¿Para qué esto?',
    motivo: 'marca CONDICION por «gratis», y es la PREGUNTA DEL CLIENTE, no una promesa de YaQu. '
      + 'Lo gratis que se nombra es WhatsApp, no el producto.',
  },
  // SCRUM-2048 e (14-dic-2026) · texto elegido por el fundador (tarjeta comision-tarjeta-portada, 11:27:15Z,
  // «proximamente»). NO se declara en ANCLAS_564: anclada a la ruta de la tarjeta saldría FALSA (el cobro con tarjeta
  // no se alcanza hoy, flag de Connect apagado), y eso es justo lo que la frase DICE. Lo que la hace verdad es su
  // «(próximamente)», y quitarlo la tumba en scrum2048d ⑤, en las tres pantallas. Si un día se quita el
  // «(próximamente)», esta entrada caduca (el texto ya no es el de aquí) y la frase vuelve SIN DECLARAR.
  'precios/p#3': {
    texto: 'Cobro con tarjeta (próximamente): 0,9 % por cobro',
    motivo: 'marca el COBRO por «tarjeta», y no afirma que hoy se pueda cobrar: anuncia que llegará y con qué '
      + 'comisión. La condición va DENTRO del texto («próximamente»), firmada por el fundador.',
  },
};

/** Un ancla que no es un símbolo del código sino un recuento del propio marcado. */
export const ANCLA_EN_EL_MARCADO = 'ANCLA_EN_EL_MARCADO';
/** Afirma una capacidad que hoy no está disponible para un merchant nuevo. */
export const SIN_ANCLA = 'SIN_ANCLA';

const FIRMA = 'src/modules/quotes/app/routes/quotes.routes.ts::signatureUrl';
const WHATSAPP = 'src/integrations/whatsapp.ts::sendWhatsAppTemplate';
const RECORDATORIO = 'src/modules/billing/domain/invoiceReminder.service.ts::sendInvoicePaymentReminders';
/** SCRUM-1086: recordatorio de FIRMA (no de cobro) — cron ya lo llama para todo merchant, sin flag. */
const RECORDATORIO_FIRMA = 'src/modules/quotes/domain/reminder.service.ts::sendPendingReminders';
const TRANSFERENCIA = 'src/modules/billing/app/routes/payBank.routes.ts::router';
const PRUEBA = 'src/modules/auth/domain/auth.service.ts::planExpiresAt';
const CSV = 'src/modules/exports/domain/exportData.ts::csvBody';
const ANUAL = 'src/modules/billing/domain/stripePrices.ts::pro_annual';
// ── SCRUM-2048 (13-dic-2026) · la portada nueva enseña Trabajos, partes y planes: sus símbolos ──
const PARTE_FOTOS = 'src/modules/jobs/app/routes/partes.routes.ts::/:id/fotos';
const PARTE_FIRMA = 'src/modules/jobs/app/routes/partes.routes.ts::/:id/firmar';
const ALBARAN_FIRMA = 'src/modules/jobs/app/routes/albaranPublic.routes.ts::/:token/firmar';
const CITA = 'src/modules/jobs/app/routes/jobs.routes.ts::scheduledAt';
const ASIGNACION = 'src/modules/jobs/domain/asignacionDeTrabajo.ts::escribirAsignados';
const HISTORIAL_TRABAJO = 'src/modules/jobs/app/routes/jobs.routes.ts::/:id/historial';
const HISTORIAL_CLIENTE = 'src/modules/system/app/routes/customersAdmin.routes.ts::/:id/historial';
const ROLES = 'src/core/http/roleCapabilities.ts::seesAllJobs';
const MARGEN = 'src/modules/expenses/app/routes/expenses.routes.ts::/margin/:quoteId';
const GASTO_FOTO = 'src/modules/expenses/app/routes/expenses.routes.ts::/:id/foto';
const INFORMES = 'src/modules/reports/app/routes/reports.routes.ts::/pl';
const RESUMEN_SEMANAL = 'src/modules/messaging/domain/weeklyDigest.service.ts::sendWeeklyDigests';
const CATALOGO = 'src/modules/products/app/routes/products.routes.ts::router';
const IA_PRESUPUESTO = 'src/modules/ai/app/routes/ai.routes.ts::/suggest-quote';

// ═════════════════════════════════════════════════════════════════════════════════════════
// 🔴 SCRUM-568 · LAS NUEVE CONDICIONADAS A UN FLAG — ancladas, no declaradas «falsas» a mano
// ═════════════════════════════════════════════════════════════════════════════════════════
//
// Decisión del fundador del 20-ago-2026, DESPUÉS de leer la medición: **no se documenta la
// condición**. Los tres medios se quedan enunciados como están. «Cuando hagamos el go para
// empezar a vender, todo será verdad. De momento no pasa nada.»
//
// Eso convierte una frase falsa-hoy en una **promesa con fecha**, y una promesa con fecha
// necesita mecanismo. Es éste: las nueve dejan de estar declaradas a mano como `SIN_ANCLA` y
// pasan a tener **ancla real + `tras`**, así que su veredicto lo DERIVA `alcanzabilidad()`
// (SCRUM-558) del valor que tengan HOY los flags. Hoy salen INALCANZABLE las nueve; el día que
// los flags se enciendan pasan a alcanzables **sin que nadie toque este fichero**.
//
// 🔴 POR QUÉ `tras` NO LLEVA `porDefecto` — es una desviación del encargo, y va medida:
//
//     con `porDefecto: false`   flag apagado   → 🔴 ANCLADA PERO INALCANZABLE
//                               flag encendido → EL VALOR DECLARADO CADUCÓ   ← SIGUE EN ROJO
//     sin `porDefecto`          flag apagado   → 🔴 ANCLADA PERO INALCANZABLE
//                               flag encendido → sin problemas → ALCANZABLE  ← cambia solo
//
// `porDefecto` es un CENTINELA DE LA FOTO: avisa de que alguien movió el valor y hay que volver
// a mirar la frase. Es útil — pero exige una edición para pasar a verde, que es exactamente lo
// que el punto 2 prohíbe («si hay que editar un fichero para que cambien, NO SIRVE»). Gana el
// punto 2. El valor observado no se pierde: está en el `motivo` y en `DEFECTOS_AL_DECLARAR`,
// que lo vigila SIN condicionar el veredicto de nadie.
const TARJETA = 'src/modules/billing/app/routes/payCard.routes.ts::/card/:token';
const BIZUM = 'src/modules/billing/app/routes/payBizum.routes.ts::/bizum/:token';
const TRANSFER = 'src/modules/billing/app/routes/payBank.routes.ts::/bank/:token';

const TRAS_TARJETA = {
  flag: 'PAYMENTS_CONNECT_ENABLED',
  motivo: 'reglas 18 y 23: tarjeta real SOLO con Stripe Connect activo en ESE merchant. Al '
    + 'declararla (21-ago-2026) su valor por defecto era false. El símbolo existe; lo que no '
    + 'existe es el camino del usuario hasta él.',
};
const TRAS_BIZUM = {
  flag: 'BIZUM_MANUAL_ENABLED',
  motivo: 'OFF hasta C1-4. Al declararla (21-ago-2026) su valor por defecto era false. Mientras '
    + 'tanto, transferencia manual.',
};

/**
 * La foto de los defaults el día que se declararon las nueve. **No condiciona ningún veredicto**
 * —para eso está `tras` sin `porDefecto`—: sirve para que un test pueda DECIR que el mundo se ha
 * movido, en vez de que se mueva en silencio.
 */
export const DEFECTOS_AL_DECLARAR = {
  fecha: '2026-08-21',
  PAYMENTS_CONNECT_ENABLED: false,
  BIZUM_MANUAL_ENABLED: false,
};

/**
 * EL REGISTRO DE ANCLAS de las 26 que quedan. Mismo formato que `ANCLAS_F`, para que se lo puedan
 * comer `anclaViva()` (SCRUM-551) y `alcanzabilidad()` (SCRUM-558) sin adaptador ninguno.
 */
export const ANCLAS_564 = {
  // ── firma y envío por WhatsApp: el símbolo existe y el usuario llega ───────────────────
  'como/h3#2': { texto: '2 · Firma por WhatsApp', anclas: [FIRMA, WHATSAPP] },
  'como/p#3': { texto: 'Le llega como un mensaje normal con un botón. Lo abre, lo revisa y firma con el dedo.', anclas: [FIRMA, WHATSAPP] },
  'todo/h3#1': { texto: 'Presupuestos y firma', anclas: [FIRMA] },
  // SCRUM-2048: era `precios/li#2` «Envío por WhatsApp + firma digital».
  'precios/li#1': { texto: 'Presupuestos ilimitados, enviados por WhatsApp y firmados desde el móvil', anclas: [FIRMA, WHATSAPP] },
  // SCRUM-2048: era `probar/span#9`; se fue el rótulo «Pruébalo tú» y el índice bajó a #8.
  'probar/span#8': { texto: 'Lo firma desde el móvil', anclas: [FIRMA] },
  'probar/div#6': { texto: 'Firma para aceptar', anclas: [FIRMA] },
  // SCRUM-1130 · el final de la demo, firmado en SCRUM-1130 comentario 17403. ANCLADA y no descartada:
  // afirma que el presupuesto se firma, y la firma existe con la emisión apagada (veredicto del
  // orquestador, 28-sep-2026). Misma ancla que su hermana `probar/span#8`.
  'probar/div#7': { texto: 'Firmado · Acepto', anclas: [FIRMA] },
  'probar/p#1': {
    texto: 'Pulsa el botón verde dentro del móvil y avanza — del presupuesto a la firma, como lo viven tú y tu cliente.',
    anclas: [FIRMA],
    // SCRUM-1086 (comentario 16602, 23-sep-2026): cabecera de #probar firmada — decía «al pago».
  },

  // ── cobro · SCRUM-1086 retiró el lote firmado; queda UNA, sin tocar (ver nota abajo).
  //    Su veredicto lo sigue derivando `alcanzabilidad()`, igual que antes.
  //    SCRUM-2048 (13-dic-2026): el fundador la cambió — «lo de la tarjeta y bizum pues habrá que
  //    ponerlo en construcción» (13:13Z). Fuera «Cobra…», la transferencia y los recordatorios de
  //    cobro; el rótulo «En construcción» va en el `span` de al lado. Era `todo/p#3`. Sigue atada a
  //    los DOS flags: el día que se enciendan, su veredicto cambia solo y el rótulo se ha quedado viejo.
  'todo/p#8': {
    texto: 'Tarjeta y Bizum, dentro de YaQu.',
    anclas: [TARJETA, BIZUM], tras: [TRAS_TARJETA, TRAS_BIZUM],
    // ⚠️ SCRUM-1086 (23-sep-2026) quitó el resto del lote de cobro de `#como`, `#precios` y
    //    `#probar` (regla 24). Ésta queda en `#todo` sin tocar — sigue siendo la que «va
    //    delante del fundador», ahora sola.
  },

  // ── recordatorios de FIRMA (no de cobro) · SCRUM-1086, nuevas ──────────────────────────
  // SCRUM-2048: era `precios/li#3` «Recordatorios automáticos de firma», en plural. El código manda
  // UNO (`reminderSentAt: null`), así que el texto baja a uno.
  'precios/li#2': {
    texto: 'Recordatorio automático si el cliente no firma',
    anclas: [RECORDATORIO_FIRMA],
    // Medido 23-sep-2026: `sendPendingReminders` avisa por WhatsApp a las 24h de un presupuesto
    // `sent` sin decisión (src/core/cron/cron.ts la llama para todo merchant, sin flag).
  },
  'faq/div#1': {
    texto: 'Exacto — por eso esto es WhatsApp. La diferencia: el tuyo no firma ni lleva el seguimiento solo. Y aquí además llevas clientes, gastos y albaranes en el mismo sitio.',
    anclas: [FIRMA, RECORDATORIO_FIRMA],
    // SCRUM-1551d (22-oct-2026): «facturas» → «albaranes» es L1, firmado en SCRUM-1551 c.20256
    // (propuesta de c.20249 y del tramo 1551c). Mismas anclas: la firma y su seguimiento.
  },

  // ── condiciones comerciales ───────────────────────────────────────────────────────────
  'precios/p#1': { texto: '14 días gratis, sin tarjeta. Y sin letra pequeña.', anclas: [PRUEBA] },
  'precios/a#1': { texto: 'Empieza gratis', anclas: [PRUEBA] },
  'precios/p#2': {
    texto: 'Pagando el año, 2 meses gratis.',
    anclas: [ANUAL],
    // SCRUM-2048 (13-dic-2026): era «o 16,58 €/mes pagando el año (199 € · 2 meses gratis)». El ancla
    // cubre el plan de 19,90 €: el precio anual de Equipo y Empresa AÚN NO EXISTE en Stripe, y por
    // eso la portada nueva no se publica hasta que se puedan comprar (bloqueo escrito en el registro).
    // Era `precios/p#6`: SCRUM-1086 quitó el fee-note que iba delante y el índice bajó a #2.
  },
  'faq/div#4': {
    texto: 'Sin permanencia. Tus datos son tuyos: clientes, presupuestos, trabajos y gastos se exportan en CSV cuando quieras.',
    anclas: [CSV],
    // SCRUM-1551e (23-oct-2026): fuera «facturas, cobros» es C1, firmado en SCRUM-1551 c.20437
    // (propuesta de c.20377). Misma ancla: los CSV de exportación siguen existiendo.
  },

  // ── SCRUM-2048 (13-dic-2026) · lo que la portada nueva dice de más. El léxico sólo marca dos de
  //    éstas (`todo/p#3` y `precios/th#4`); las demás se declaran igual, porque son capacidades.
  'todo/p#3': { texto: 'Cada trabajo, con su cita y su técnico. El parte se hace en el móvil, con fotos y firma.', anclas: [CITA, ASIGNACION, PARTE_FOTOS, PARTE_FIRMA] },
  'todo/p#4': { texto: 'El presupuesto sale por WhatsApp y, si tu cliente no contesta, YaQu se lo recuerda.', anclas: [WHATSAPP, RECORDATORIO_FIRMA] },
  'todo/p#7': { texto: 'Margen de cada presupuesto, gastos y resumen semanal. Y tu equipo con roles (admin y operarios).', anclas: [MARGEN, GASTO_FOTO, RESUMEN_SEMANAL, ROLES] },
  'como/p#2': { texto: 'Del catálogo de tu oficio, ajustas cantidades y el total se calcula solo. O le cuentas el trabajo a la IA y te propone las líneas.', anclas: [CATALOGO, IA_PRESUPUESTO] },
  'precios/th#2': { texto: 'Equipo con roles (admin y operarios)', anclas: [ROLES] },
  'precios/th#3': { texto: 'Trabajos con cita y asignación a técnicos', anclas: [CITA, ASIGNACION] },
  'precios/th#4': { texto: 'Partes de trabajo y albaranes con fotos y firma', anclas: [PARTE_FOTOS, PARTE_FIRMA, ALBARAN_FIRMA] },
  'precios/th#5': { texto: 'Historial de cada trabajo: quién cambió qué y cuándo', anclas: [HISTORIAL_TRABAJO] },
  'precios/th#6': { texto: 'Informes y márgenes', anclas: [INFORMES, MARGEN] },
  'precios/li#3': { texto: 'Catálogo con tus precios de siempre', anclas: [CATALOGO] },
  'precios/li#4': { texto: 'Clientes con su historial, y proveedores', anclas: [HISTORIAL_CLIENTE] },
  'precios/li#5': { texto: 'Gastos con la foto del ticket', anclas: [GASTO_FOTO] },
  'precios/li#6': { texto: 'Tus datos son tuyos: exportar en CSV cuando quieras', anclas: [CSV] },

  // ── identidad ─────────────────────────────────────────────────────────────────────────
  'todo/h2#1': {
    texto: 'Seis herramientas. Una sola app.',
    anclas: ANCLA_EN_EL_MARCADO,
    cuenta: { clase: 'prod', seccion: 'todo', dice: 6 },
    nota: 'no es un símbolo del código: es un RECUENTO. La frase dice cuántas cosas hay, y las '
      + 'cosas están en el marcado — seis `.prod` en #todo. Ya lleva trinquete en '
      + 'tests/scrum555-lo-que-el-censo-no-ve.test.mjs, entre las cifras acopladas.',
  },
  'faq/div#3': {
    texto: 'Todo: presupuestos y firma, más clientes, proveedores, productos, gastos, informes y equipo. Es tu herramienta de gestión completa, no solo para cotizar.',
    anclas: SIN_ANCLA,
    promete: 'enumera ocho capacidades como si estuvieran todas disponibles (SCRUM-1086 retiró '
      + '«cobro» de la lista; antes eran nueve, con el mismo motivo que las de arriba).',
  },
};

// ═════════════════════════════════════════════════════════════════════════════════════════
// EL VEREDICTO · derivado, no declarado
// ═════════════════════════════════════════════════════════════════════════════════════════
export const CON_ANCLA = 'VERDAD HOY, CON ANCLA';
export const ANCLA_A_DECLARAR = 'VERDAD HOY, SIN ANCLA DE CODIGO';
export const FALSA = 'FALSA O NO VERIFICABLE';
export const DESCARTADA = 'DESCARTADA (falso positivo del lexico)';
export const SIN_DECLARAR = 'SIN DECLARAR';

/**
 * Los tres grupos del encargo, SACADOS DEL MECANISMO y no de una etiqueta que yo escriba:
 *
 *   · el símbolo existe (`anclaViva`, SCRUM-551) **y** un merchant nuevo llega (`alcanzabilidad`,
 *     SCRUM-558) → `CON_ANCLA`.
 *   · el ancla no es un símbolo sino un recuento del marcado → `ANCLA_A_DECLARAR`, y se comprueba
 *     el recuento.
 *   · `SIN_ANCLA`, o el símbolo no existe, o existe y el flag lo deja inalcanzable → `FALSA`.
 *
 * Que el grupo se derive importa: si lo escribiera yo en cada entrada, el día que alguien
 * encienda un flag la etiqueta seguiría diciendo lo de ayer.
 */
export function veredictos(html, raiz, { anclaViva, alcanzabilidad, defaultsDeLaTablaP }, tablaPInyectada) {
  const c = censar(html);
  // La tabla P se puede INYECTAR. No es un adorno: es lo que permite comprobar que el veredicto
  // cambia solo al encender un flag SIN tocar  — y sin una prueba que lo
  // ejercite, «cambia solo» seria una intencion escrita en un comentario.
  const tablaP = tablaPInyectada || defaultsDeLaTablaP(raiz);
  const out = [];
  for (const u of c.afirman) {
    if (DESCARTADAS[u.id]) {
      out.push({ ...u, grupo: DESCARTADA, motivo: DESCARTADAS[u.id].motivo });
      continue;
    }
    const reg = ANCLAS_564[u.id];
    if (!reg) { out.push({ ...u, grupo: SIN_DECLARAR }); continue; }
    if (reg.texto !== u.texto) {
      out.push({ ...u, grupo: SIN_DECLARAR, caduco: reg.texto });
      continue;
    }
    if (reg.anclas === SIN_ANCLA) {
      out.push({ ...u, grupo: FALSA, promete: reg.promete, anclas: [] });
      continue;
    }
    if (reg.anclas === ANCLA_EN_EL_MARCADO) {
      const cuerpo = cuerpoDeSeccion(podar(html), reg.cuenta.seccion);
      const hay = cuerpo === null ? 0
        : (cuerpo.match(new RegExp('class="[^"]*\\b' + reg.cuenta.clase + '\\b[^"]*"', 'g')) || []).length;
      out.push({
        ...u,
        grupo: hay === reg.cuenta.dice ? ANCLA_A_DECLARAR : FALSA,
        nota: reg.nota,
        recuento: `dice ${reg.cuenta.dice}, hay ${hay} .${reg.cuenta.clase}`,
        anclas: [],
      });
      continue;
    }
    const muertas = reg.anclas.filter((a) => !anclaViva(a, raiz).viva);
    const problemas = alcanzabilidad(u.id, reg, raiz, tablaP);
    out.push({
      ...u,
      grupo: muertas.length || problemas.length ? FALSA : CON_ANCLA,
      anclas: reg.anclas,
      muertas,
      problemas,
    });
  }
  return { veredictos: out, total: c.afirman.length, unidades: c.todas.length, ausentes: c.ausentes };
}

// ═════════════════════════════════════════════════════════════════════════════════════════
// EL ESTADO, EN UNA LÍNEA · SCRUM-568 punto 3
// ═════════════════════════════════════════════════════════════════════════════════════════
/**
 * «De las N afirmaciones condicionadas a un flag, M son alcanzables hoy.»
 *
 * N se cuenta por las entradas del registro que declaran `tras` — no por una lista escrita a
 * mano, que se quedaría vieja el día que se añada la décima. M sale de `alcanzabilidad()`.
 *
 * ⚠️ ESTO ES UN REGISTRO, NO UNA PUERTA. No devuelve un código de salida ni bloquea nada: un
 * rojo permanente por una decisión de producto correcta es el que el segundo que lo ve desactiva
 * (SCRUM-559). Lo que hace es que el estado se pueda LEER y que un trinquete lo vigile.
 */
export function estadoCondicionadas(html, raiz, censoF, tablaPInyectada) {
  const condicionadas = Object.entries(ANCLAS_564).filter(([, r]) => Array.isArray(r.tras) && r.tras.length);
  const r = veredictos(html, raiz, censoF, tablaPInyectada);
  const porId = new Map(r.veredictos.map((v) => [v.id, v]));
  const alcanzables = condicionadas.filter(([id]) => {
    const v = porId.get(id);
    return v && v.grupo === CON_ANCLA;
  });
  const flags = [...new Set(condicionadas.flatMap(([, r2]) => r2.tras.map((t) => t.flag)))].sort();
  return {
    N: condicionadas.length,
    M: alcanzables.length,
    ids: condicionadas.map(([id]) => id),
    alcanzables: alcanzables.map(([id]) => id),
    flags,
    linea: `de las ${condicionadas.length} afirmaciones condicionadas a un flag, `
      + `${alcanzables.length} son alcanzables hoy`,
  };
}
