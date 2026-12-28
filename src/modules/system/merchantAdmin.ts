// src/modules/system/merchantAdmin.ts
import { isDemoMerchant } from '../invoicing/domain/emission.service'; // SCRUM-314
// SCRUM-291 (A4) · la decision de si la serie ya empezo es PURA y vive en validacion fiscal,
// no aqui: aqui solo se lee la base y se lanza el error.
import { bloqueoCambioDeSerie, numerosDeLaSerie, anioDeLaSerie } from '../../core/validation/fiscalInput';
import type { NextFunction, Request, Response } from 'express';
import type { Prisma } from '@prisma/client'; // SCRUM-1921
import { prisma } from '../../core/db/prisma';
import { anotarTamanoDelLogo, leerHistorialDelLogo, LOGO_TAMANO } from '../../core/documentos/tamanoDelLogo'; // SCRUM-1921
import { normalizarClausulasParaGuardar } from '../quotes/domain/clausulas';
import { isFlagEnabled } from '../../core/flags';
import { mantenimientosEncendidos } from '../maintenance/domain/mantenimientosEncendidos'; // SCRUM-2198n
import { TEXTO_FORAL_EN_AJUSTES } from '../auth/domain/territorioDeAlta'; // SCRUM-1536d

export const DEFAULT_MERCHANT_ID = 1; // de momento trabajamos con el merchant demo

// Datos que vamos a permitir editar desde el panel
export type MerchantProfileInput = {
  name?: string;
  legalName?: string;
  taxId?: string;
  address?: string;
  trade?: string | null;
  defaultCurrency?: string;
  invoiceSeriesPrefix?: string;
  logoUrl?: string | null;
  logoTamano?: number; // SCRUM-1921
  whatsappPhone?: string | null;
  googleReviewUrl?: string | null;
  country?: string;
  iban?: string | null;
  clabe?: string | null;
  notifyEmailOnPaid?: boolean;
  notifyEmailOnQuoteAccepted?: boolean;
  notifyEmailWeeklyDigest?: boolean;
  // SCRUM-2008 (D4-B): el interruptor del jefe «los técnicos pueden pasarse trabajos».
  tecnicosPuedenPasarTrabajos?: boolean;
  brandColor?: string | null;
  brandAccentColor?: string | null;
  approvalThreshold?: number | null;
  // A14.1 (PERFIL-1): página pública /p/:slug
  slug?: string | null;
  profileZones?: string[] | null;
  profileYears?: number | null;
  // SCRUM-1536d: el «Sí» se rechaza en `updateMerchantProfile` (forales fuera de YaQu por ahora)
  domicilioFiscalForal?: boolean | null;
  // SCRUM-2198n: su nº de autorización (seguridad privada). Lo escribe la empresa; YaQu no lo comprueba.
  licenseNumber?: string | null;
};

// A14.1 — rutas/palabras que un slug JAMÁS puede pisar (master Parte R: "lista
// reservada admin/api/pay/p/login…"). Añadir aquí cualquier ruta pública nueva.
export const RESERVED_SLUGS: ReadonlySet<string> = new Set([
  'admin', 'api', 'pay', 'p', 'login', 'auth', 'register', 'legal', 'precios',
  'dashboard', 'webhooks', 'webhook', 'health', 'exports', 'informes', 'static',
  'assets', 'public', 'quote', 'invoice', 'q', 'r', 'u', 'demo', 'yaqu', 'app',
  'www', 'mail', 'blog', 'ayuda', 'soporte', 'portal', 'index', 'favicon',
]);

export const SLUG_COOLDOWN_DAYS = 30;

// Error tipado para que la ruta lo traduzca a HTTP (409/400/429) con mensaje humano.
export class SlugError extends Error {
  constructor(public code: 'slug_reserved' | 'slug_taken' | 'slug_cooldown', message: string,
              public nextChangeAt?: Date) {
    super(message);
  }
}

/** SCRUM-1536d · el «Sí» foral en Ajustes. La ruta lo traduce a 409 con el texto firmado. */
export class TerritorioError extends Error {
  public code = 'territorio_excluido' as const;
  constructor() {
    super(TEXTO_FORAL_EN_AJUSTES);
  }
}

/**
 * SCRUM-1536g · el país no se cambia una vez creada la cuenta (decisión (a) del fundador, Jira
 * SCRUM-1536 c.20245). Medido en 1536f: pasar de ES a otro país encendía la factura sin VeriFactu
 * y con cobro (regla 24), y de otro país a ES se saltaba la exclusión territorial de 1536d.
 * Texto firmado en c.20245, copiado de c.20242. La ruta lo traduce a 409.
 */
export const MSG_PAIS_NO_CAMBIABLE = 'El país no se puede cambiar una vez creada la cuenta. Escríbenos por WhatsApp y lo vemos contigo.';
export class PaisError extends Error {
  public code = 'pais_no_cambiable' as const;
  constructor() {
    super(MSG_PAIS_NO_CAMBIABLE);
  }
}

/**
 * SCRUM-291 (A4) · el cambio de serie con facturas ya emitidas. Mismo patrón que `SlugError`:
 * error TIPADO lanzado antes del `update`, para que la ruta lo convierta en un 409 con motivo y
 * no en un 500 — lo que se le niega al profesional es una acción legítima de su negocio, así que
 * tiene derecho a saber exactamente por qué y con qué números.
 */
export class SerieError extends Error {
  constructor(
    public code: 'serie_ya_emitida',
    message: string,
    public detalle: { titulo: string; emitidas: number; ultimo: string; prefijoActual: string },
  ) {
    super(message);
  }
}

// Microcopy APROBADA por el fundador (5-ago-2026), literal.
//
// ⚠️ SE MIDIÓ CUÁL DE LAS DOS VARIANTES APLICA, no se eligió. La aprobada traía dos versiones:
// una que remite a «crea una serie nueva» y otra que remite a WhatsApp. Medido en `main`: **no
// existe la acción de crear una serie nueva** — no hay modelo `Serie` en el esquema (la serie son
// cuatro campos escalares de `Merchant`), no hay ruta que la cree y el front no la nombra. Las
// series múltiples son justo la parte de A4 que sigue esperando GO.
//
// Mandar al usuario a un botón que no existe convierte un bloqueo explicado en un callejón sin
// salida — que es literalmente el defecto de SCRUM-338. Por eso va la variante de WhatsApp.
export const TIT_SERIE_YA_EMITIDA = 'Esta serie ya tiene facturas emitidas';
export const MSG_SERIE_YA_EMITIDA =
  'Su numeración tiene que seguir siendo correlativa, así que no se puede cambiar. '
  + 'Escríbenos por WhatsApp y lo vemos contigo.';

// 1) Obtener el perfil del merchant (para pintar el formulario del dashboard)
export async function getMerchantProfile(merchantId: number = DEFAULT_MERCHANT_ID) {
  const merchant = await prisma.merchant.findUnique({
    where: { id: merchantId },
    select: {
      id: true,
      // SCRUM-314: se lee para derivar `esCuentaDemo` y NO se devuelve — el front no necesita el
      // email, necesita la respuesta. Una fuente única para «¿es el demo?» (`isDemoMerchant`),
      // en vez de que la interfaz reimplemente el criterio con un `id === 1`.
      email: true,
      name: true,
      legalName: true,
      taxId: true,
      address: true,
      trade: true,
      defaultCurrency: true,
      // 🔴 SCRUM-633 · LA ZONA, Y ESTE ES EL ESLABÓN QUE MÁS FÁCIL SE PIERDE.
      //
      // El `select` es EXPLÍCITO: lo que no esté aquí NO SALE, aunque esté en la columna. Sin
      // esta línea, el navegador del profesional no sabría en qué calendario vive su negocio y
      // volvería a calcular la caducidad en UTC — que es el defecto entero de este ticket. Es la
      // misma advertencia que dejó SCRUM-579 con la dirección de facturación, y por eso hay un
      // test que la ata en vez de confiar en que nadie la borre.
      timezone: true,
      invoiceSeriesPrefix: true,
      logoUrl: true,
      logoTamano: true, // SCRUM-1921
      whatsappPhone: true,
      bizumPhone: true, // C1-4
      connectStatus: true, // C1-1 (solo lectura; lo gobierna el webhook)
      googleReviewUrl: true,
      country: true,
      iban: true,
      clabe: true,
      notifyEmailOnPaid: true,
      notifyEmailOnQuoteAccepted: true,
      notifyEmailWeeklyDigest: true,
      tecnicosPuedenPasarTrabajos: true, // SCRUM-2008: el interruptor de Ajustes › Equipo
      brandColor: true,
      brandAccentColor: true,
      approvalThreshold: true,
      // A14.1 (PERFIL-1)
      slug: true,
      slugChangedAt: true,
      profileZones: true,
      profileYears: true,
      // A14.3: overrides de flags por merchant (Parte P) — /admin/me y el estado
      // efectivo de publicProfileEnabled los calculan con esto
      flags: true,
      // 🔴 SCRUM-1227 · LO QUE CONFIGURACIÓN GUARDA TIENE QUE VOLVER AQUÍ. Estos cinco los escribe
      // el PUT y no salían en el GET, así que la pantalla los recibía vacíos y el siguiente guardado
      // —de CUALQUIER ajuste— los machacaba: se borraban las cláusulas del PDF, los bloques de la
      // Home, el criterio de caja y la retención IRPF. `scrum656b` probaba que el PUT los ACEPTA,
      // no que el GET los DEVUELVA. El test de ida y vuelta (`scrum1227`) compara contra lo que la
      // pantalla manda al guardar: un campo nuevo en el formulario sin su línea aquí lo pone rojo.
      clausulasPresupuesto: true,
      homePrefs: true,
      criterioCaja: true,
      retencionIrpfDeclarada: true,
      retencionIrpfTipo: true,
      // SCRUM-1072 · la actividad: sin su línea aquí, el siguiente guardado la devolvería a NULL.
      activityKind: true,
      // SCRUM-1102 · las dos respuestas de Configuración (SII y domicilio foral). Mismo aviso que
      // arriba: sin su línea aquí, el siguiente guardado de cualquier ajuste las devolvería a NULL.
      llevaLibrosPorSii: true,
      domicilioFiscalForal: true,
      licenseNumber: true, // SCRUM-2198n: la ruta lo quita con los mantenimientos apagados (abajo)
    },
  });

  if (!merchant) return merchant;
  // El email sale del objeto: lo único que viaja es el veredicto.
  const { email, ...perfil } = merchant as typeof merchant & { email: string | null };
  return { ...perfil, esCuentaDemo: isDemoMerchant({ id: merchant.id, email }) };
}

/**
 * SCRUM-2198n · La ficha que se va a contestar, sin el nº de autorización si la empresa no tiene los mantenimientos
 * encendidos: apagados, la clave ni existe, y por ella sabe la pantalla si ofrecer el campo.
 */
export function quitarAutorizacionDeLaFicha(ficha: { country: string; flags: unknown; licenseNumber?: string | null }): void {
  if (!isFlagEnabled('MAINTENANCE_ENABLED', { merchant: ficha })) delete ficha.licenseNumber;
}

/**
 * SCRUM-2198n · El cuerpo del guardado, sin el nº de autorización si la empresa no tiene los mantenimientos encendidos:
 * para ella ese campo no existe, como antes, y ni se guarda ni se valida. Quien no lo manda no paga la consulta.
 */
export async function quitarAutorizacionSiApagado(req: Request, _res: Response, next: NextFunction): Promise<void> {
  try {
    const { body } = req;
    if (body && typeof body === 'object' && 'licenseNumber' in body && !(await mantenimientosEncendidos(req.merchantId))) {
      delete body.licenseNumber;
    }
    next();
  } catch (err) { next(err); }
}

/** SCRUM-2198ab · un parte con solo la firma del técnico también está firmado: su papel sale con el logo de ese día. */
function parteSoloDelTecnicoDesde(tx: Prisma.TransactionClient, merchantId: number, desde: Date): Promise<{ id: number } | null> {
  return tx.parteTrabajo.findFirst({ where: { merchantId, firmadoAt: { equals: null }, firmadoTecnicoAt: { gte: desde } }, select: { id: true } });
}

/** SCRUM-1921 · ¿se ha emitido o firmado algo desde esa fecha? Decide si una elección del logo la usa alguien. */
async function algoCerradoDesde(tx: Prisma.TransactionClient, merchantId: number, desde: Date): Promise<boolean> {
  const select = { id: true };
  return !!(await tx.invoice.findFirst({ where: { merchantId, createdAt: { gte: desde } }, select })
    ?? await tx.quote.findFirst({ where: { merchantId, acceptedAt: { gte: desde } }, select })
    ?? await tx.albaran.findFirst({ where: { merchantId, firmadoAt: { gte: desde } }, select })
    ?? await tx.parteTrabajo.findFirst({ where: { merchantId, firmadoAt: { gte: desde } }, select })
    ?? await parteSoloDelTecnicoDesde(tx, merchantId, desde));
}

/**
 * SCRUM-1921 · guarda el tamaño del logo y lo apunta en su historial. La primera escritura bloquea la fila: dos
 * guardados a la vez van uno detrás de otro, y el segundo lee el historial que dejó el primero.
 */
async function guardarTamanoDelLogo(merchantId: number, tamano: number): Promise<void> {
  await prisma.$transaction(async (tx) => {
    const fila = await tx.merchant.update({ where: { id: merchantId }, data: { logoTamano: tamano }, select: { logoTamanoHistorial: true } });
    const historial = leerHistorialDelLogo(fila.logoTamanoHistorial);
    const ultima = historial.at(-1);
    if ((ultima?.tamano ?? LOGO_TAMANO.normal) === tamano) return;
    const ahora = new Date();
    const usada = !ultima || await algoCerradoDesde(tx, merchantId, new Date(ultima.desde));
    await tx.merchant.update({ where: { id: merchantId }, data: { logoTamanoHistorial: anotarTamanoDelLogo(historial, tamano, ahora, usada) } });
  });
}

// 2) Actualizar el perfil del merchant (cuando guarde el formulario)
export async function updateMerchantProfile(
  merchantId: number = DEFAULT_MERCHANT_ID,
  data: MerchantProfileInput,
) {
  // SCRUM-1536d · el domicilio fiscal foral NO entra en YaQu por ahora (Jira c.20218): marcar «Sí»
  // en Ajustes se rechaza ENTERO, antes de leer o escribir nada, con el texto firmado en c.20225
  // (T2a: «No hemos guardado este cambio», y no se guarda ningún campo). «No» y «no consta» pasan.
  // Ningún estado nuevo y nada se borra (registro 1536c, pieza B).
  if (data.domicilioFiscalForal === true) throw new TerritorioError();

  // SCRUM-1536g · el país se fija en el alta y desde aquí no se cambia: un país DISTINTO del
  // guardado se rechaza entero, antes de escribir nada. El mismo país (Empresa lo mandaba en cada
  // guardado) pasa. No toca la emisión (regla 38): decide si se admite un cambio de AJUSTE.
  // Sin país guardado no hay nada que cambiar: la columna es NOT NULL y en la base no ocurre, pero
  // los bancos de ida y vuelta (scrum1227, scrum1269) guardan sobre una fila sin él.
  if (data.country !== undefined) {
    const actual = await prisma.merchant.findUnique({ where: { id: merchantId }, select: { country: true } });
    if (actual?.country && actual.country !== data.country) throw new PaisError();
  }

  // A14.1 — el slug tiene reglas propias (reservados, unicidad, 1 cambio/30d)
  if (data.slug !== undefined) {
    const current = await prisma.merchant.findUnique({
      where: { id: merchantId },
      select: { slug: true, slugChangedAt: true },
    });
    const next = data.slug; // ya normalizado (trim+lowercase) por el schema Zod
    if ((current?.slug ?? null) === next) {
      delete data.slug; // sin cambio real → no consume el cooldown
    } else {
      if (next && RESERVED_SLUGS.has(next)) {
        throw new SlugError('slug_reserved', 'Esa dirección no está disponible.');
      }
      if (next) {
        const taken = await prisma.merchant.findUnique({ where: { slug: next }, select: { id: true } });
        if (taken && taken.id !== merchantId) {
          throw new SlugError('slug_taken', 'Esa dirección ya está cogida por otro negocio.');
        }
      }
      if (current?.slugChangedAt) {
        const nextChangeAt = new Date(
          current.slugChangedAt.getTime() + SLUG_COOLDOWN_DAYS * 24 * 60 * 60 * 1000,
        );
        if (nextChangeAt.getTime() > Date.now()) {
          throw new SlugError(
            'slug_cooldown',
            'La dirección solo se puede cambiar una vez cada 30 días.',
            nextChangeAt,
          );
        }
      }
      (data as Record<string, unknown>).slugChangedAt = new Date();
    }
  }
  // SCRUM-291 (A4) · LA SERIE NO SE TOCA UNA VEZ EMPEZADA.
  //
  // Hasta aquí el prefijo se validaba solo por charset (`invalidPrefijoSerie`, SCRUM-217) y NADIE
  // miraba si ya había facturas emitidas: un merchant con 40 `2026-CF-001…040` podía pasar a
  // `FAC` y la siguiente salía `2026-FAC-041`. Mismo año, misma serie, dos prefijos — y la
  // correlatividad que la AEAT exige rota, sin vuelta atrás (una factura emitida no se edita).
  //
  // Se BLOQUEA, no se avisa: lo que se impide es irreversible. Mismo patrón que el slug — error
  // tipado antes del `update`, nunca un 500.
  //
  // ⚠️ No toca el camino de emisión (regla 38): decide si se admite un cambio de AJUSTE.
  // `allocateInvoiceNumber` y su cerrojo quedan intactos.
  if (data.invoiceSeriesPrefix !== undefined) {
    const actual = await prisma.merchant.findUnique({
      where: { id: merchantId },
      select: { invoiceSeriesPrefix: true, timezone: true },
    });
    // Se lee la serie del año EN CURSO, que es la que el cambio partiría. Una serie de un año
    // cerrado ya no admite números nuevos, así que no la afecta.
    // SCRUM-1168: «en curso» en la zona del MERCHANT, que es con la que numera
    // `allocateInvoiceNumber`; con el reloj del proceso, en Nochevieja miraba la serie de otro año.
    const año = anioDeLaSerie(actual);
    const emitidas = await prisma.invoice.findMany({
      where: { merchantId, number: { startsWith: `${año}-` } },
      select: { number: true },
    });
    const veredicto = bloqueoCambioDeSerie({
      prefijoActual: actual?.invoiceSeriesPrefix,
      prefijoNuevo: data.invoiceSeriesPrefix,
      numerosDeLaSerie: numerosDeLaSerie(emitidas.map((f) => f.number), año),
    });
    if (veredicto.bloqueado) {
      throw new SerieError('serie_ya_emitida', MSG_SERIE_YA_EMITIDA, {
        titulo: TIT_SERIE_YA_EMITIDA,
        emitidas: veredicto.emitidas,
        ultimo: veredicto.ejemplo,
        prefijoActual: (actual?.invoiceSeriesPrefix ?? '').trim(),
      });
    }
  }

  // profileZones: Json — null se guarda como [] (limpiar chips)
  const { profileZones, ...rest } = data;

  // SCRUM-656 (T7 fase B) · se sanean ANTES de guardar, no solo al pintar. Guardar una cláusula
  // con el texto vacío dejaría en Configuración una fila que el profesional VE y que en el PDF no
  // sale nunca: el producto le estaría mintiendo en su propia pantalla de ajustes.
  const clausulas = (rest as Record<string, unknown>).clausulasPresupuesto;
  if (clausulas !== undefined) {
    (rest as Record<string, unknown>).clausulasPresupuesto =
      clausulas === null ? [] : normalizarClausulasParaGuardar(clausulas);
  }

  if (rest.logoTamano !== undefined) {
    await guardarTamanoDelLogo(merchantId, rest.logoTamano);
    delete rest.logoTamano;
  }

  const updated = await prisma.merchant.update({
    where: { id: merchantId },
    data: {
      ...rest,
      ...(profileZones !== undefined ? { profileZones: profileZones ?? [] } : {}),
    },
  });

  return updated;
}
