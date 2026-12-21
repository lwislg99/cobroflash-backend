// src/modules/metrics/domain/embudoDelDueno.ts — SCRUM-2100
//
// LO QUE EL DUEÑO DE LA PLATAFORMA VE ADEMÁS DEL EMBUDO DE V0-3 (`getPlatformFunnel`): cuántas
// cuentas están ACTIVAS cada semana, cuántos minutos pasan desde el alta hasta el primer
// presupuesto enviado, quién paga y si se cobra algo antes de empezar el trabajo.
//
// Definición FIRMADA por el fundador (21-dic-2026, 00:57Z, tarjeta decisiones-piloto-21dic):
//   «activo = envía al menos un presupuesto a un cliente real en la semana».
//
// CÓMO SE MIDE CADA COSA (todo de filas que ya existen: sin esquema nuevo, regla 3/A5):
//   · ENVÍO = una fila de `customer_events` con `type = 'quote_sent'`. Es la ÚNICA huella con
//     fecha de un envío: `quotes` no guarda cuándo salió (sólo el estado). La escriben los dos
//     caminos de envío que hay (WhatsApp, `sendQuote.service`; correo, `quotesAdmin.routes`).
//     Lo que NO deja huella y por tanto no cuenta: el enlace copiado a mano, y un apunte que falló
//     (los dos caminos lo dejan escrito en el log y siguen, SCRUM-1465).
//   · SEMANA = de lunes 00:00 a lunes 00:00 en UTC. La clave es la fecha del lunes.
//   · «CLIENTE REAL» = un cliente de una cuenta que NO está fuera del embudo. Dentro de una cuenta
//     real no hay forma de distinguir un envío de prueba a uno mismo sin un dato nuevo.
//   · QUIÉN PAGA sale de las columnas de suscripción del comercio (las escribe el webhook de
//     Stripe y, el plan sin Stripe, `PUT /admin/plataforma/merchants/:id/plan` de SCRUM-1818).
//   · INICIO DEL TRABAJO = el primer parte abierto del trabajo (`partes_trabajo.created_at`): abrir
//     un parte es lo que pasa el trabajo a `en_curso` (`empezarTrabajoAlAbrirParte`), y `jobs` no
//     guarda la hora. Sin parte no hay inicio medible y el trabajo no entra en la cuenta.
//     COBRO ANTES DEL INICIO = un cobro del presupuesto del trabajo con fecha anterior a ese parte:
//     el `charge` pagado del presupuesto (`paid_at`) o un `invoice_payment` vivo de una factura del
//     presupuesto (`fecha_cobro`).
//
// FUERA DEL EMBUDO (no cuentan en ningún agregado; su fila sigue saliendo con el motivo):
//   demo (regla 8), la cuenta dueña de la plataforma, correos de QA/prueba y la lista de
//   `EMBUDO_EXCLUIDOS`. CERCANÍA: `EMBUDO_CERCANOS` → «cercano»; el resto, «desconocido». Las dos
//   listas son ids separados por comas en variables de entorno: sin esquema, y sin escribir en el
//   repositorio (que es público) qué comercio es de un conocido.
import { isDemoMerchant } from '../../invoicing/domain/emission.service';

export type MotivoFuera = 'demo' | 'dueno' | 'lista' | 'qa' | 'prueba';
export type Cercania = 'cercano' | 'desconocido';
export type Pago = 'stripe_activa' | 'stripe_impagada' | 'plan_manual' | 'no_paga';

export interface CuentaDelEmbudo {
  id: number;
  email: string | null;
  createdAt: Date;
  isPlatformOwner: boolean;
  plan: string | null;
  subscriptionStatus: string | null;
  stripeSubscriptionId: string | null;
}

export interface ListasDelEmbudo {
  cercanos: Set<number>;
  excluidos: Set<number>;
}

/** Ids enteros positivos de una lista separada por comas. Lo que no es un id se descarta. */
export function listaDeIds(crudo?: string | null): Set<number> {
  const ids = new Set<number>();
  for (const trozo of String(crudo ?? '').split(',')) {
    const t = trozo.trim();
    if (/^\d+$/.test(t) && Number(t) > 0) ids.add(Number(t));
  }
  return ids;
}

export function leerListasDelEmbudo(env: NodeJS.ProcessEnv = process.env): ListasDelEmbudo {
  return { cercanos: listaDeIds(env.EMBUDO_CERCANOS), excluidos: listaDeIds(env.EMBUDO_EXCLUIDOS) };
}

const ETIQUETA_DE_PRUEBA = /^(qa|test|prueba|demo)/;
const DOMINIO_DE_PRUEBA = /(^|\.)(example\.(com|org|net)|example|test|invalid|localhost|local)$/;

/** Por qué una cuenta queda fuera del embudo, o `null` si cuenta. */
export function motivoFueraDelEmbudo(m: CuentaDelEmbudo, listas: ListasDelEmbudo): MotivoFuera | null {
  if (isDemoMerchant({ id: m.id, email: m.email })) return 'demo';
  if (m.isPlatformOwner) return 'dueno';
  if (listas.excluidos.has(m.id)) return 'lista';
  const email = (m.email ?? '').trim().toLowerCase();
  const arroba = email.lastIndexOf('@');
  const local = arroba >= 0 ? email.slice(0, arroba) : email;
  const dominio = arroba >= 0 ? email.slice(arroba + 1) : '';
  const mas = local.indexOf('+');
  if (mas >= 0 && ETIQUETA_DE_PRUEBA.test(local.slice(mas + 1))) return 'qa';
  if (dominio === 'yaqu.app' || DOMINIO_DE_PRUEBA.test(dominio)) return 'prueba';
  return null;
}

export function pagoDe(m: CuentaDelEmbudo): Pago {
  if (m.stripeSubscriptionId && m.subscriptionStatus === 'active') return 'stripe_activa';
  if (m.subscriptionStatus === 'past_due') return 'stripe_impagada';
  if (!m.stripeSubscriptionId && m.plan && m.plan !== 'trial') return 'plan_manual';
  return 'no_paga';
}

/** El lunes 00:00 UTC de la semana de `d`, como `AAAA-MM-DD`. */
export function lunesDe(d: Date): string {
  const dia = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
  dia.setUTCDate(dia.getUTCDate() - ((dia.getUTCDay() + 6) % 7));
  return dia.toISOString().slice(0, 10);
}

/** Las `n` semanas que acaban en la de `ahora` (incluida), de la más antigua a la más reciente. */
export function semanasHasta(ahora: Date, n: number): string[] {
  const ultimo = new Date(`${lunesDe(ahora)}T00:00:00.000Z`);
  const out: string[] = [];
  for (let i = n - 1; i >= 0; i--) {
    const l = new Date(ultimo);
    l.setUTCDate(l.getUTCDate() - 7 * i);
    out.push(l.toISOString().slice(0, 10));
  }
  return out;
}

function mediana(valores: number[]): number | null {
  if (valores.length === 0) return null;
  const v = [...valores].sort((a, b) => a - b);
  const mitad = Math.floor(v.length / 2);
  return v.length % 2 ? v[mitad] : Math.round((v[mitad - 1] + v[mitad]) / 2);
}

export interface EntradaDelEmbudo {
  ahora: Date;
  semanas: number;
  cuentas: CuentaDelEmbudo[];
  /** Cada envío de la ventana de semanas: `customer_events` `quote_sent`. */
  envios: Array<{ merchantId: number; createdAt: Date }>;
  /** El primer envío de cada cuenta, de TODA su historia (no sólo de la ventana). */
  primerEnvio: Map<number, Date>;
  /** Cada trabajo con presupuesto y con su primer parte: inicio y primer cobro (o null). */
  trabajos: Array<{ merchantId: number; inicio: Date; primerCobro: Date | null }>;
  listas: ListasDelEmbudo;
}

export interface FilaDelDueno {
  fueraDelEmbudo: MotivoFuera | null;
  cercania: Cercania;
  pago: Pago;
  minutosHastaPrimerEnvio: number | null;
  enviosEnLaVentana: number;
  trabajosConInicio: number;
  cobroAntesDelInicio: number;
}

type PorCercania<T> = { cercano: T; desconocido: T };

export function calcularEmbudoDelDueno(e: EntradaDelEmbudo) {
  const claves = semanasHasta(e.ahora, e.semanas);
  const filas = new Map<number, FilaDelDueno>();
  for (const m of e.cuentas) {
    const primero = e.primerEnvio.get(m.id) ?? null;
    filas.set(m.id, {
      fueraDelEmbudo: motivoFueraDelEmbudo(m, e.listas),
      cercania: e.listas.cercanos.has(m.id) ? 'cercano' : 'desconocido',
      pago: pagoDe(m),
      minutosHastaPrimerEnvio: primero ? Math.round((primero.getTime() - m.createdAt.getTime()) / 60_000) : null,
      enviosEnLaVentana: 0,
      trabajosConInicio: 0,
      cobroAntesDelInicio: 0,
    });
  }

  const activas = new Map<string, PorCercania<Set<number>>>(
    claves.map((k) => [k, { cercano: new Set<number>(), desconocido: new Set<number>() }]),
  );
  for (const ev of e.envios) {
    const fila = filas.get(ev.merchantId);
    if (!fila) continue;
    const semana = activas.get(lunesDe(ev.createdAt));
    if (!semana) continue;
    fila.enviosEnLaVentana += 1;
    if (fila.fueraDelEmbudo) continue;
    semana[fila.cercania].add(ev.merchantId);
  }

  for (const t of e.trabajos) {
    const fila = filas.get(t.merchantId);
    if (!fila) continue;
    fila.trabajosConInicio += 1;
    if (t.primerCobro && t.primerCobro.getTime() < t.inicio.getTime()) fila.cobroAntesDelInicio += 1;
  }

  const excluidas: Record<MotivoFuera, number> = { demo: 0, dueno: 0, lista: 0, qa: 0, prueba: 0 };
  const pago: Record<Pago, number> = { stripe_activa: 0, stripe_impagada: 0, plan_manual: 0, no_paga: 0 };
  const minutos: PorCercania<number[]> = { cercano: [], desconocido: [] };
  const cuentas: PorCercania<number> = { cercano: 0, desconocido: 0 };
  const senal = { trabajosConInicio: 0, cobroAntesDelInicio: 0 };
  for (const fila of filas.values()) {
    if (fila.fueraDelEmbudo) { excluidas[fila.fueraDelEmbudo] += 1; continue; }
    cuentas[fila.cercania] += 1;
    pago[fila.pago] += 1;
    if (fila.minutosHastaPrimerEnvio !== null) minutos[fila.cercania].push(fila.minutosHastaPrimerEnvio);
    senal.trabajosConInicio += fila.trabajosConInicio;
    senal.cobroAntesDelInicio += fila.cobroAntesDelInicio;
  }

  const resumen = (c: Cercania) => ({
    cuentas: cuentas[c],
    conEnvio: minutos[c].length,
    medianaMinutos: mediana(minutos[c]),
  });

  return {
    filas,
    dueno: {
      definicionActivo: 'quote_sent_en_la_semana',
      semanas: claves.map((k) => {
        const s = activas.get(k)!;
        return { semana: k, activos: s.cercano.size + s.desconocido.size, cercano: s.cercano.size, desconocido: s.desconocido.size };
      }),
      minutosHastaPrimerEnvio: { cercano: resumen('cercano'), desconocido: resumen('desconocido') },
      pago,
      senalAntesDelInicio: senal,
      excluidas,
    },
  };
}
