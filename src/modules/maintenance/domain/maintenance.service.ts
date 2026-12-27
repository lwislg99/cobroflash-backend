// src/modules/maintenance/domain/maintenance.service.ts — MANT-1 (EXT3 Ola 15)
// Master Parte R: mantenimientos recurrentes tras flag MAINTENANCE_ENABLED (OFF,
// merchant opt-in). Tres piezas:
//   1) proponer al ACEPTAR: línea que matchea categoría mantenible del gremio →
//      toggle "Crear recordatorio de mantenimiento" (intervalo prefijado editable);
//   2) ciclo del cron (una pasada al día por negocio, en su franja): plan vencido → quote DRAFT (origin='maintenance')
//      → WhatsApp AL PRO (jamás directo al cliente) con [Aprobar y enviar]
//      [Posponer 30d] [Cancelar plan]; aprobar = flujo normal de envío;
//   3) anti-spam LITERAL de la spec: 1 propuesta/cliente/90d · respeta waOptOut ·
//      horas tranquilas · 2 rechazos seguidos → el plan se pausa solo.
import { prisma } from '../../../core/db/prisma';
import { isFlagEnabled } from '../../../core/flags';
import { sendWhatsAppButtons, sendWhatsAppText } from '../../../integrations/whatsapp';
import { sendQuoteWhatsAppToCustomer } from '../../quotes/domain/sendQuote.service';
import { estaSustituido } from '../../quotes/domain/versionMasReciente'; // SCRUM-1444m
import { recordCustomerEvent, existeEventoDePlan } from '../../system/customerEvents.service';
import { normalizePhone, formatMoneyEs, maskPhone, calcTotal } from '../../../core/utils/utils';
import { allocateQuoteNumber } from '../../quotes/domain/quoteNumber.service';
import { numeroQueImprimeElPapel } from '../../quotes/domain/revision'; // SCRUM-1444l
import { sinTildes } from '../../../core/texto/sinTildes';
import { zonaDeLaFranja } from '../../../core/envios/zonaDeLaFranja'; // SCRUM-2051: ES sin zona → Madrid

const DAY_MS = 24 * 60 * 60 * 1000;
const PROPOSAL_COOLDOWN_DAYS = 90; // 1 propuesta/cliente/90d (spec literal)
const POSTPONE_DAYS = 30;
const MAX_REJECTED_STREAK = 2; // 2 rechazos seguidos → pausa

// ── SCRUM-394 · EL AVISO DE QUE EL PLAN NO SE PROPONE ────────────────────────────────────────
//
// **APROBADO por el asesor el 7-ago-2026** (SCRUM-394 c.12814), con la condición de verificar cada afirmación contra
// el mecanismo antes de escribirla. Las tres se verificaron:
//
//   · «no recibe mensajes de WhatsApp» — `whatsapp.ts:251-253` bloquea el envío a un número con
//     `waOptOut` para ese merchant y devuelve `wa_opt_out`. Es el canal, no el cliente.
//   · «el mantenimiento sigue vivo» — cierto, y **solo lo es porque NO se reprograma**: el plan
//     queda `active: true` con `nextDueAt` en el pasado, así que el `where` del cron lo recoge
//     otra vez al día siguiente. Si esta rama pasara a reprogramar, esta frase dejaría de ser
//     cierta y hay que reescribirla.
//   · «tendrás que llegar a él por otra vía» — el opt-out es del canal de WhatsApp; nada impide
//     llamarle. Por eso se le dice: la alternativa existe y es suya.
//
// ⚠️ Es información del CLIENTE, y el sujeto de las dos frases es el MANTENIMIENTO, no él. No se
// reprocha nada ni se le atribuye intención: se dice qué pasa con su plan y qué puede hacer.
const EVENTO_SIN_CANAL = 'maintenance_sin_canal';
const TITULO_SIN_CANAL = 'Mantenimiento no propuesto';
const DETALLE_SIN_CANAL =
  'Este cliente no recibe mensajes de WhatsApp. El mantenimiento sigue vivo: si quieres '
  + 'proponérselo, tendrás que llegar a él por otra vía.';

// Semillas del master (Parte R, MANT-1) — el PRO siempre puede editar intervalo.
// SCRUM-1325: `match` se aplica a `sinTildes(concepto)`, así que va en ASCII. La eñe llega como
// «n»: por eso «bano» va ANCLADO (`\bbano`), o casaría dentro de «urbano».
type MaintSeed = { match: RegExp; title: string; intervalMonths: number };
export const MAINTAINABLE_SEEDS: Record<string, MaintSeed[]> = {
  climatizacion: [
    { match: /aire\s*acondicionado|a\/?a\b|split|clima/i, title: 'Revisión de A/A pre-verano', intervalMonths: 12 },
    { match: /caldera/i, title: 'Revisión de caldera pre-invierno', intervalMonths: 12 },
  ],
  fontanero: [
    { match: /termo|calentador/i, title: 'Revisión de termo/calentador', intervalMonths: 12 },
    { match: /descalcificador/i, title: 'Mantenimiento del descalcificador', intervalMonths: 6 },
    { match: /caldera/i, title: 'Revisión de caldera pre-invierno', intervalMonths: 12 },
  ],
  electricista: [
    { match: /cuadro/i, title: 'Revisión del cuadro eléctrico', intervalMonths: 24 },
  ],
  cerrajero: [
    { match: /cerradura|bombin|puerta/i, title: 'Engrase y ajuste de cerradura', intervalMonths: 24 },
  ],
  pintor: [
    { match: /pintura|pintar/i, title: 'Repaso de pintura', intervalMonths: 36 },
  ],
  reformista: [
    { match: /reforma|obra|\bbano|cocina/i, title: 'Visita post-obra (garantía)', intervalMonths: 12 },
  ],
};

export function addMonths(date: Date, months: number): Date {
  const d = new Date(date);
  d.setMonth(d.getMonth() + months);
  return d;
}

type QuoteLine = { concept?: string; price?: number | string; qty?: number | string; tax?: number | string };

// 1) ¿Alguna línea del presupuesto matchea una categoría mantenible del gremio?
export function suggestMaintenance(
  trade: string | null | undefined,
  lines: unknown,
): { title: string; intervalMonths: number; matchedConcept: string; line: QuoteLine } | null {
  const seeds = trade ? MAINTAINABLE_SEEDS[trade] : undefined;
  if (!seeds || !Array.isArray(lines)) return null;
  for (const raw of lines as QuoteLine[]) {
    const concept = String(raw?.concept ?? '').trim();
    if (!concept) continue;
    for (const seed of seeds) {
      if (seed.match.test(sinTildes(concept))) {
        return { title: seed.title, intervalMonths: seed.intervalMonths, matchedConcept: concept, line: raw };
      }
    }
  }
  return null;
}

// Horas tranquilas (anti-spam de la spec): el ciclo solo propone entre 9 y 21h
// HORA DEL COMERCIO (máster, J6: «automatismos 09:00-21:00 hora del merchant»). A qué hora le toca
// a cada comercio lo decide `negociosEnSuPasada` (SCRUM-2135); esto protege ejecuciones manuales.
// SCRUM-1622: decía `Europe/Madrid` a mano. La zona se resuelve con `zonaDeLaFranja` (SCRUM-2051: la de J6; ES sin zona → Europe/Madrid); sin ella
// se rechaza, porque `Intl` sin `timeZone` cae al reloj del PROCESO.
export function isQuietHours(now: Date, zona: string): boolean {
  if (typeof zona !== 'string' || zona === '') throw new Error('zona_requerida');
  const hour = Number(
    new Intl.DateTimeFormat('es-ES', { hour: 'numeric', hour12: false, timeZone: zona }).format(now),
  ) % 24;
  return hour < 9 || hour >= 21;
}

/** ¿Es hora tranquila para ESTE comercio? Una lectura de su zona, y nada más. */
async function horaTranquilaDe(db: any, merchantId: number, now: Date): Promise<boolean> {
  const m = await db.merchant.findUnique({ where: { id: merchantId }, select: { timezone: true, country: true } });
  return isQuietHours(now, zonaDeLaFranja(m));
}

// 2) Ciclo del cron. Devuelve un resumen para logs/tests.
/**
 * Dependencias del aviso, inyectables y **con default al real**: en producción nadie las pasa.
 *
 * Es el patrón que la casa ya declara (`tests/_audit-log-sync.mjs:66`, `_merchant-fixture.mjs:332`:
 * «va por parámetro con default al real… así un test puede inyectar un doble y comprobar que el
 * REGISTRO ocurre, sin BD y sin gate»). Aquí hace falta por lo mismo: lo que SCRUM-394 tiene que
 * demostrar es que **queda un evento**, y eso es un EFECTO, no una decisión. Sin esto, la garantía
 * principal del ticket viviría fuera de `npm test`, detrás de un turno de staging.
 */
export type DepsAviso = {
  recordCustomerEvent: typeof recordCustomerEvent;
  existeEventoDePlan: typeof existeEventoDePlan;
};

const DEPS_REALES: DepsAviso = { recordCustomerEvent, existeEventoDePlan };

/**
 * SCRUM-394 · El aviso de que un plan vencido no se propone porque su cliente no tiene canal.
 *
 * Vive APARTE del bucle a propósito, y no por estilo: el encargo dice que no se toque el mecanismo
 * de propuesta, así que lo que se extrae es **solo esta rama**. El bucle la llama y sigue igual.
 *
 * @returns `true` si ha registrado el aviso; `false` si el episodio ya estaba avisado.
 */
export async function avisarPlanSinCanal(
  plan: { id: number; merchantId: number; lastProposedAt: Date | null },
  customerId: number,
  deps: DepsAviso = DEPS_REALES,
): Promise<boolean> {
  // UNA VEZ POR EPISODIO, no una por ejecución: un cron diario grabando lo mismo llenaría la ficha
  // del cliente de entradas idénticas. El episodio se cierra solo cuando el plan vuelve a
  // proponerse —o sea, cuando el cliente vuelve—, y eso es justo lo que marca `lastProposedAt`:
  // los avisos anteriores quedan detrás y un opt-out posterior vuelve a avisar, porque ya es otro
  // episodio. `lastProposedAt` solo se LEE aquí; el anti-spam no se toca.
  const yaAvisado = await deps.existeEventoDePlan(
    plan.merchantId, customerId, EVENTO_SIN_CANAL, plan.id, plan.lastProposedAt,
  );
  if (yaAvisado) return false;
  await deps.recordCustomerEvent({
    merchantId: plan.merchantId,
    customerId,
    type: EVENTO_SIN_CANAL,
    title: TITULO_SIN_CANAL,
    detail: DETALLE_SIN_CANAL,
    // `planId` en `meta` es lo que permite distinguir episodios de dos planes del mismo cliente
    // sin añadir una columna: el schema es territorio del fundador.
    meta: { planId: plan.id },
  });
  return true;
}

/** El tope del lote diario. Se nombra porque ahora hay DOS lotes y comparten techo. */
export const TOPE_LOTE = 50;

/**
 * SCRUM-399 · LOS DOS LOTES DEL CICLO, decididos EN LA CONSULTA y no dentro del bucle.
 *
 * ═════════════════════════════════════════════════════════════════════════════════════════
 * EL HAMBRE DEL LOTE
 *
 * El recorrido coge `orderBy: nextDueAt asc, take: 50` y el opt-out se filtraba DENTRO del bucle.
 * Un plan sin canal **nunca se reprograma** —y eso es correcto: es lo que hace cierto el «si
 * vuelve, se retoma» de SCRUM-394— así que su `nextDueAt` se queda en el pasado **para siempre** y
 * `asc` lo pone EN CABEZA. Resultado: se come un hueco de los 50 todos los días, por delante de
 * los demás. Con 50 planes así, el cron **no llega a ningún plan bueno** — y ese fallo también es
 * mudo: nadie ve una bandeja que no llega.
 *
 * ⚠️ LA SALIDA NO ES REPROGRAMAR. Está descartado y el motivo está en `SCRUM-394.md`: rompería la
 * reanudación automática.
 *
 * ─────────────────────────────────────────────────────────────────────────────────────────
 * 🔴 LA TRAMPA, Y CÓMO SE RESUELVE: hacen falta DOS LOTES, no un filtro
 *
 * Si los planes sin canal simplemente dejaran de entrar, **desaparecería el sitio donde SCRUM-394
 * registra su aviso**: para poder decir que un plan está parado hay que verlo. Las dos cosas se
 * resuelven juntas o no se resuelve ninguna.
 *
 *   · `aProponer`        — los que SÍ tienen canal. Es el lote de trabajo, y ya no compite.
 *   · `sinCanalVencidos` — los mudos, en su PROPIO recorrido y con su propio techo. No se
 *     proponen (no hay canal), pero se ven, y por eso se les puede avisar.
 *
 * ⚠️ Se filtra por `customerId` con una lista, y no con `where: { customer: … }`, porque
 * **`MaintenancePlan` no declara relación con `Customer`** (solo `customerId Int`) y el schema es
 * territorio del fundador. Medido, no supuesto.
 *
 * ⚠️ Y el `where` se construye SIN la cláusula cuando no hay ningún opt-out, en vez de mandar un
 * `notIn: []`: un filtro vacío es justo el sitio donde un motor puede decidir por su cuenta que no
 * pasa nadie, y eso vaciaría el lote entero en el caso más común de todos.
 */
export async function seleccionarLotes(
  now: Date,
  // SCRUM-2135 · `soloDe`: los comercios a los que les toca esta pasada. Sin él, todos, como siempre.
  { prisma: db = prisma, soloDe }: { prisma?: any; soloDe?: number[] } = {},
): Promise<{ aProponer: any[]; sinCanalVencidos: any[]; idsSinCanal: number[] }> {
  // ⚠️ SE TRAE EL `merchantId` DEL CLIENTE, y no es por gusto: lo cazó el guard multi-tenant de
  // SCRUM-243 y era una REGRESIÓN de verdad. El bucle comprobaba `customer.merchantId !==
  // plan.merchantId` ANTES de tocar nada, y el recorrido nuevo de los mudos se la había saltado —
  // registrando un `CustomerEvent` en la ficha de un cliente que podría no ser de ese merchant.
  // Este cron es global (recorre todos los merchants), así que la pareja plan↔cliente es lo único
  // que ata cada dato a su dueño.
  const sinCanal = await db.customer.findMany({
    where: { waOptOut: true }, select: { id: true, merchantId: true },
  });
  const idsSinCanal = sinCanal.map((c: any) => c.id);
  const merchantDeCliente = new Map<number, number>(sinCanal.map((c: any) => [c.id, c.merchantId]));
  const deTurno = soloDe ? { merchantId: { in: soloDe } } : {};
  const vencidos = { active: true, nextDueAt: { lte: now } };
  // SCRUM-2198 · un plan de REVISIÓN (`proposeQuote: false`) no entra en ninguno de los dos lotes: ni presupuesto, ni
  // WhatsApp, ni el aviso de «no se propone» (nadie esperaba que se propusiera). Va EN LA CONSULTA y no en el bucle
  // por el hambre del lote: no se reprograma, y vencido se comería un hueco de los 50 cada día.
  const queProponen = { ...vencidos, proposeQuote: true };

  const aProponer = await db.maintenancePlan.findMany({
    where: idsSinCanal.length ? { ...queProponen, ...deTurno, customerId: { notIn: idsSinCanal } } : { ...queProponen, ...deTurno },
    orderBy: { nextDueAt: 'asc' },
    take: TOPE_LOTE,
  });

  const sinCanalVencidos = idsSinCanal.length
    ? await db.maintenancePlan.findMany({
      where: { ...queProponen, ...deTurno, customerId: { in: idsSinCanal } },
      orderBy: { nextDueAt: 'asc' },
      take: TOPE_LOTE,
    })
    : [];

  // LA RED: un plan solo entra en el lote de los mudos si su cliente es SUYO. Un plan que apunta a
  // un cliente de otro merchant es un dato roto, y lo que no puede pasar es que además le
  // escribamos un aviso en la ficha — sería contarle a un profesional algo de un cliente ajeno.
  // Se descartan aquí, en silencio para el lote pero visibles: el bucle de propuesta ya los
  // marcaba como `customer_gone` y ese camino no cambia.
  const mudosPropios = sinCanalVencidos.filter(
    (p: any) => merchantDeCliente.get(p.customerId) === p.merchantId,
  );

  return { aProponer, sinCanalVencidos: mudosPropios, idsSinCanal };
}

/**
 * 🔴 SCRUM-929 · POR QUÉ EL CICLO ACEPTA SUS DEPENDENCIAS, Y POR QUÉ SON DOS Y NO CUATRO.
 *
 * El defecto de 929 vive en el `Quote.total` que este bucle ESCRIBE, y hasta hoy **ningún test
 * tocaba este bucle**: medido por AST el 17-sep-2026, `runMaintenanceProposals` sólo la importaba
 * `cron.ts`. Un importe mal calculado en el camino del dinero sin una sola prueba que lo mire.
 *
 * Es el MISMO patrón que este fichero ya declara dos veces —`seleccionarLotes(now, { prisma })` y
 * `DepsAviso` treinta líneas más arriba—: «va por parámetro con default al real… así un test puede
 * inyectar un doble y comprobar que el EFECTO ocurre, sin BD y sin gate». En producción nadie pasa
 * nada y el comportamiento es idéntico.
 *
 * ⚠️ Y son exactamente DOS, no todas las que se podrían:
 *   · `prisma` — es por donde sale el `quote.create` cuyo `total` hay que poder leer. Se pasa
 *     también a `seleccionarLotes`, que antes lo cogía del módulo: dos clientes distintos en el
 *     mismo ciclo darían un lote de una base y una escritura en otra.
 *   · `recordCustomerEvent` — no porque haga falta observarlo, sino porque el bucle lo llama SIN
 *     `await` (abajo). Con el cliente real y sin base, esa promesa se rechaza sola y se lleva por
 *     delante la tanda entera con un fallo que no es del test.
 *
 * `sendWhatsAppButtons` NO se inyecta a propósito: el bucle no lo llama si el merchant no tiene
 * `whatsappPhone`, así que un doble sin teléfono ya cierra esa puerta sin tocar el código. Y
 * `allocateQuoteNumber` tampoco: recibe el `tx` de la transacción, o sea que el doble del `tx` ya
 * lo gobierna. Una dependencia que se puede evitar desde el fixture no se inyecta: cada inyección
 * es una rama más que producción no recorre.
 */
export type DepsCiclo = {
  prisma: typeof prisma;
  recordCustomerEvent: typeof recordCustomerEvent;
};

export async function runMaintenanceProposals(
  now: Date = new Date(),
  deps: Partial<DepsCiclo> = {},
  soloDe?: number[],
): Promise<{
  due: number; proposed: number; skipped: string[];
}> {
  const db = deps.prisma ?? prisma;
  const registrarEvento = deps.recordCustomerEvent ?? recordCustomerEvent;
  const skipped: string[] = [];
  // SCRUM-1622 · LAS HORAS TRANQUILAS SON DE CADA COMERCIO, así que ya no cortan el ciclo entero
  // de una vez: se miran plan a plan, con la zona de su comercio. Un plan en hora tranquila no se
  // toca —ni aviso ni propuesta— y sigue vencido para el siguiente ciclo, igual que antes.
  const { aProponer, sinCanalVencidos } = await seleccionarLotes(now, { prisma: db, soloDe });

  // Los MUDOS primero, y en su propio recorrido: no se proponen, pero se les avisa. Éste es el
  // sitio que SCRUM-394 necesita y que un filtro a secas habría borrado.
  for (const plan of sinCanalVencidos) {
    if (await horaTranquilaDe(db, plan.merchantId, now)) {
      skipped.push(`plan ${plan.id}: quiet_hours`);
      continue;
    }
    await avisarPlanSinCanal(plan, plan.customerId);
    skipped.push(`plan ${plan.id}: wa_opt_out`);
  }

  const due = aProponer;
  let proposed = 0;

  for (const plan of due) {
    const merchant = await db.merchant.findUnique({
      where: { id: plan.merchantId },
      select: { id: true, name: true, country: true, flags: true, whatsappPhone: true, trade: true, timezone: true },
    });
    if (merchant && isQuietHours(now, zonaDeLaFranja(merchant))) {
      skipped.push(`plan ${plan.id}: quiet_hours`);
      continue;
    }
    if (!merchant || !isFlagEnabled('MAINTENANCE_ENABLED', { merchant })) {
      skipped.push(`plan ${plan.id}: flag_off`);
      continue;
    }

    const customer = await db.customer.findUnique({
      where: { id: plan.customerId },
      select: { id: true, name: true, phone: true, waOptOut: true, merchantId: true },
    });
    if (!customer || customer.merchantId !== plan.merchantId) {
      skipped.push(`plan ${plan.id}: customer_gone`);
      continue;
    }
    // ── SCRUM-394 · NO SE PROPONE, PERO SE DICE ──────────────────────────────────────────
    //
    // Respeta waOptOut: sin canal con el cliente el ciclo no propone (si vuelve, se retoma).
    // Eso era correcto y sigue igual. Lo que fallaba es que **no se decía**: el plan quedaba
    // `active` con `nextDueAt` en el pasado, saltándose cada día, y el único rastro era el
    // `skipped` que va al LOG DEL CRON — que el profesional no ve jamás. Dos situaciones muy
    // distintas —«todavía no le toca» y «se paró por el opt-out de otro»— producían la misma
    // bandeja vacía.
    //
    // 🔴 EL `continue` NO SE TOCA, Y NO ES PEREZA. Se estudió reprogramar `nextDueAt` como hace
    // la rama del cooldown tres líneas más abajo, y **no encaja**, por dos motivos medidos:
    //
    //   1. El cooldown caduca SOLO, por tiempo: `resumeAt = last + 90d` es calculable. El
    //      opt-out caduca cuando el cliente vuelve a darse de alta — un evento externo e
    //      impredecible. No hay `resumeAt` que calcular.
    //   2. Reprogramar rompería la propiedad que este comentario declara. Hoy «si vuelve, se
    //      retoma» es cierto PRECISAMENTE porque `nextDueAt` se queda en el pasado y el cron
    //      reevalúa el plan cada día. Con una fecha futura, el plan dormiría hasta ella aunque
    //      el cliente volviera al día siguiente: se retrasaría el ciclo del profesional por una
    //      decisión del cliente **que ya se había revertido**.
    //
    // Así que el plan sigue vivo y lo que se añade es la VOZ, con el mecanismo que este mismo
    // bucle ya usa cuando sí propone: un `CustomerEvent`, que el profesional lee en la ficha de
    // ese cliente (`customersAdmin.routes.ts` → `customerDetailView.js`).
    //
    // ⚠️ Es CONSULTABLE, no una notificación: solo lo ve quien entra en esa ficha. Que se entere
    // sin ir a buscarlo es superficie nueva y otro ticket (no hay pantalla de planes: las rutas
    // de mantenimiento solo tienen POST y DELETE).
    // 🔴 AQUÍ YA NO SE FILTRA: esto es una DEFENSA, y la diferencia importa.
    //
    // Desde SCRUM-399 el opt-out se decide EN LA CONSULTA (`seleccionarLotes`), porque filtrarlo
    // aquí dejaba a los planes sin canal comiéndose un hueco del lote todos los días. Si uno llega
    // hasta este punto, el filtro de la consulta se ha roto — así que no se calla como antes: se
    // marca con un motivo DISTINTO para que se vea en el log del cron.
    //
    // No es una segunda opinión sobre el criterio: es que respetar el opt-out no puede depender de
    // que una consulta salga bien. El aviso NO se registra aquí (ya lo hizo su propio recorrido);
    // duplicarlo rompería el «una vez por episodio».
    if (customer.waOptOut) {
      skipped.push(`plan ${plan.id}: wa_opt_out_INESPERADO_en_lote`);
      continue;
    }

    // 1 propuesta/CLIENTE/90d — cuenta cualquier plan del mismo cliente.
    const lastForCustomer = await db.maintenancePlan.aggregate({
      where: { merchantId: plan.merchantId, customerId: plan.customerId, lastProposedAt: { not: null } },
      _max: { lastProposedAt: true },
    });
    const last = lastForCustomer._max.lastProposedAt;
    if (last && now.getTime() - last.getTime() < PROPOSAL_COOLDOWN_DAYS * DAY_MS) {
      const resumeAt = new Date(last.getTime() + PROPOSAL_COOLDOWN_DAYS * DAY_MS);
      await db.maintenancePlan.update({ where: { id: plan.id }, data: { nextDueAt: resumeAt } });
      skipped.push(`plan ${plan.id}: customer_cooldown_90d`);
      continue;
    }

    // Quote DRAFT desde las líneas del plan: la línea mantenible del presupuesto
    // origen (mismo precio); si no hay origen, línea con el título a precio 0
    // (borrador SIEMPRE editable — el pro aprueba antes de que salga nada).
    let line: QuoteLine = { concept: plan.title, qty: 1, price: 0, tax: 0 };
    if (plan.quoteId) {
      const src = await db.quote.findUnique({ where: { id: plan.quoteId }, select: { lines: true } });
      const match = suggestMaintenance(merchant.trade, src?.lines);
      if (match?.line) line = { ...match.line, concept: `${plan.title}` };
    }
    // ── 🔴 SCRUM-929 · EL IMPORTE SALE DE `calcTotal`, QUE ES LA ARITMÉTICA DE LA CASA ───────
    //
    // Aquí ponía `Number(line.price ?? 0) * Number(line.qty ?? 1)`, y esa multiplicación es la
    // ÚNICA aritmética del árbol que produce un `Quote.total` sin pasar por `calcTotal`. La misma
    // línea entrando por `POST /quote/create` sí pasa, y `calcTotal` (`utils.ts:224-228`)
    // multiplica por `(1 + tax)` y aplica el `dto` de la línea con `precioConDto`.
    //
    // El defecto NO era «se olvida el IVA»: era **que había dos aritméticas**, y la de aquí se
    // deja fuera todo lo que la de la casa sabe. Medido línea a línea (SCRUM-929.md):
    //
    //     320 € al 21 % ................ guardaba 320,00 · son 387,20   ← 21 % DE MENOS
    //     150 € ×2 al 10 % ............. guardaba 300,00 · son 330,00
    //     320 € con dto 50 %, IVA 0 .... guardaba 320,00 · son 160,00   ← EL DOBLE, al cliente
    //     IVA 0, sin `tax`, cabecera, suplido .......... igual que antes
    //
    // Las dos direcciones duelen y por motivos distintos: sin el IVA el profesional cobra un 21 %
    // menos de lo que le cuesta el trabajo; sin el descuento se le pide al CLIENTE un importe que
    // no es el que se pactó. Y ninguna de las dos se ve: el número es coherente consigo mismo en
    // la lista, en el detalle y en el WhatsApp al pro, porque los tres leen esta misma columna.
    //
    // ⚠️ `calcTotal` recibe la línea EN UN ARRAY de uno, que es su contrato. Eso trae de regalo lo
    // que ya sabe hacer: `lineasQueSuman` descarta una cabecera de apartado (que puede colarse
    // aquí, porque `suggestMaintenance` casa contra el `concept` y una cabecera tiene concepto) y
    // `precioConDto` aplica el descuento de línea. No se toca `calcTotal`: es la buena, y la usa
    // todo lo demás.
    const price = calcTotal([line as Parameters<typeof calcTotal>[0][number]]);

    const draft = await db.$transaction(async (tx) => {
      // SCRUM-592 · la fila guarda la SECUENCIA; el texto `P260001` se deriva al pintarlo.
      const { seq: quoteNumber, year: seriesYear } = await allocateQuoteNumber(tx, plan.merchantId);
      return tx.quote.create({
        data: {
          merchantId: plan.merchantId,
          customerId: plan.customerId,
          quoteNumber,
          seriesYear, // SCRUM-1490: el año en que se numeró, guardado en la fila
          status: 'draft',
          origin: 'maintenance', // A15.3: métrica € por origen
          total: price.toFixed(2),
          currency: 'EUR',
          lines: [line] as any,
          createdVia: 'maintenance', // V0-3: telemetría
        },
      });
    });
    const quoteNumber = draft.quoteNumber;

    // WhatsApp AL PRO (jamás al cliente): botones de respuesta con plan+draft.
    const proPhone = normalizePhone(merchant.whatsappPhone);
    let waNote = 'sin teléfono del pro';
    if (proPhone) {
      const result = await sendWhatsAppButtons({
        to: proPhone,
        merchantId: plan.merchantId,
        exentoDeLaPuerta: 'aviso-al-merchant', // SCRUM-1961: va al teléfono del merchant, no a un cliente
        bodyText:
          `🔧 Toca ${plan.title.toLowerCase()} de ${customer.name}.\n` +
          `¿Enviar presupuesto de ${formatMoneyEs(price)}?`,
        buttons: [
          { id: `mant_ok_${plan.id}_${draft.id}`, title: 'Aprobar y enviar' },
          { id: `mant_later_${plan.id}_${draft.id}`, title: 'Posponer 30d' },
          { id: `mant_cancel_${plan.id}_${draft.id}`, title: 'Cancelar plan' },
        ],
      });
      waNote = result.ok
        ? 'WA al pro enviado'
        : `WA al pro falló (${(result as { reason?: string }).reason || 'meta_error'}) — el borrador queda en Presupuestos`;
    }

    await db.maintenancePlan.update({
      where: { id: plan.id },
      data: {
        lastProposedAt: now,
        // Checkpoint de reintento: si el pro no contesta, el 90d/cliente manda.
        nextDueAt: new Date(now.getTime() + PROPOSAL_COOLDOWN_DAYS * DAY_MS),
      },
    });

    registrarEvento({
      merchantId: plan.merchantId,
      customerId: plan.customerId,
      type: 'maintenance_proposed',
      title: `🔧 Propuesta de mantenimiento: ${plan.title}`,
      detail: `Borrador #${quoteNumber} creado (${formatMoneyEs(price)}) · ${waNote}`,
    });

    proposed += 1;
    console.log(`[maintenance] plan ${plan.id} → draft #${quoteNumber} (${waNote})`);
  }

  return { due: due.length, proposed, skipped };
}

// 3) Respuesta del PRO a los botones (webhook). El teléfono del emisor debe ser
// el whatsappPhone del merchant dueño del plan — nadie más maneja el ciclo.
export async function handleMaintenanceButton(
  fromPhone: string,
  action: 'ok' | 'later' | 'cancel',
  planId: number,
  draftQuoteId: number,
): Promise<boolean> {
  const plan = await prisma.maintenancePlan.findUnique({ where: { id: planId } });
  if (!plan) return false;

  const merchant = await prisma.merchant.findUnique({
    where: { id: plan.merchantId },
    select: { id: true, country: true, flags: true, whatsappPhone: true, timezone: true },
  });
  if (!merchant) return false;
  const proPhone = normalizePhone(merchant.whatsappPhone);
  if (!proPhone || normalizePhone(fromPhone) !== proPhone) {
    console.warn(`[maintenance] botón de ${maskPhone(fromPhone)} ignorado: no es el pro del plan ${planId}`);
    return false;
  }
  if (!isFlagEnabled('MAINTENANCE_ENABLED', { merchant })) return false;

  const draft = await prisma.quote.findFirst({
    where: { id: draftQuoteId, merchantId: plan.merchantId, origin: 'maintenance' },
  });

  // SCRUM-1961: `proPhone` es el teléfono del merchant, no el de un cliente: la puerta de envíos no lo corta.
  const replyToPro = (text: string) =>
    sendWhatsAppText({ to: proPhone, text, merchantId: plan.merchantId, exentoDeLaPuerta: 'aviso-al-merchant' }).catch(() => null);

  if (action === 'ok') {
    // SCRUM-1444m · y uno que ya se revisó en el panel tampoco se manda: el botón lleva el id de la versión vieja.
    if (!draft || await estaSustituido(draft, merchant)) {
      await replyToPro('Ese borrador ya no existe (¿lo gestionaste desde el panel?).');
      return true;
    }
    const result = await sendQuoteWhatsAppToCustomer(draft.id, plan.merchantId);
    await prisma.maintenancePlan.update({
      where: { id: plan.id },
      data: { rejectedStreak: 0, nextDueAt: addMonths(new Date(), plan.intervalMonths) },
    });
    if (result.ok) {
      await replyToPro(`✅ Presupuesto #${numeroQueImprimeElPapel(draft)} enviado al cliente. Próxima revisión: en ${plan.intervalMonths} meses.`);
    } else {
      await replyToPro(`⚠️ No se pudo enviar por WhatsApp (${result.reason}). El borrador sigue en tu panel de Presupuestos para reintentarlo.`);
    }
    return true;
  }

  if (action === 'later') {
    const streak = plan.rejectedStreak + 1;
    const paused = streak >= MAX_REJECTED_STREAK;
    await prisma.maintenancePlan.update({
      where: { id: plan.id },
      data: {
        rejectedStreak: streak,
        active: paused ? false : plan.active,
        nextDueAt: new Date(Date.now() + POSTPONE_DAYS * DAY_MS),
      },
    });
    if (draft && draft.status === 'draft') {
      await prisma.quote.delete({ where: { id: draft.id } }).catch(() => null);
    }
    await replyToPro(
      paused
        ? '⏸ Pospuesto. Tras dos aplazamientos seguidos el plan queda en pausa — no se vuelve a proponer solo.'
        : `⏸ Pospuesto ${POSTPONE_DAYS} días.`,
    );
    return true;
  }

  // cancel
  await prisma.maintenancePlan.update({ where: { id: plan.id }, data: { active: false } });
  if (draft && draft.status === 'draft') {
    await prisma.quote.delete({ where: { id: draft.id } }).catch(() => null);
  }
  await replyToPro('✔️ Plan de mantenimiento cancelado.');
  return true;
}

// A15.3 — € COBRADOS con origin='maintenance' en el mes dado (justificantes/
// facturas pagadas cuyas quotes nacieron del ciclo).
export async function maintenanceEurInMonth(merchantId: number, monthStart: Date): Promise<number> {
  const monthEnd = addMonths(monthStart, 1);
  const rows = await prisma.invoice.findMany({
    where: {
      merchantId,
      status: 'paid',
      paidAt: { gte: monthStart, lt: monthEnd },
      quote: { origin: 'maintenance' },
    },
    select: { total: true },
  });
  return rows.reduce((acc, r) => acc + Number(r.total), 0);
}
