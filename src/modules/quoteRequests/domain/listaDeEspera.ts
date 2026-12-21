// src/modules/quoteRequests/domain/listaDeEspera.ts — SCRUM-2063 paso ④ · la lista de espera.
//
// Las reglas PURAS de la lista de espera, en un sitio: la llave de la página del cliente, la ventana de
// visita que pone el profesional, la urgencia que marca el cliente, el tope de fotos, el orden de la
// lista del panel y lo que ve el cliente. Las rutas (`quoteRequests.routes.ts` en el panel,
// `esperaPublic.routes.ts` para el cliente) las usan; ninguna regla vive dentro de una vista.
//
// 🔴 Sin textos para el usuario: aquí sólo hay CÓDIGOS (`visita_al_reves`…). Lo que la pantalla dice por
// cada uno está firmado en `docs/microcopy/2026-12-21-SCRUM-2063-lista-de-espera.md` (SCRUM-1656 c.23793).
//
// Ni `status` cambia ni hay estado nuevo (Parte L): «en espera» se DEDUCE —tiene ventana o llave y no
// está en `done`—, como dejó escrito el paso ① de `docs/master/SCRUM-2063.md`.
import crypto from 'crypto';
import { diaExiste } from '../../../core/zonaDelMerchant';
import { normalizePhone } from '../../../core/utils/utils';

/**
 * Fotos por solicitud, CONTANDO LAS QUE LLEGARON POR EL BOT. La cifra la firmó el orquestador por
 * delegación (SCRUM-1656 c.23793, P15: «Has llegado al máximo de 10 fotos.»). No hay tope de MB a la
 * vista del cliente (fundador, 14-dic, tarjeta `mejoras-3-decidir`, punto 7): el navegador reduce la foto
 * y el servidor solo guarda el techo técnico de 5 MB de `fotoDelCuerpo`.
 */
export const FOTOS_MAX_POR_SOLICITUD = 10;

/** El motivo de la urgencia: `urgente_motivo` es VARCHAR(280). */
export const URGENTE_MOTIVO_MAX = 280;

/** El mismo tope que la solicitud que nace en el portal (`POST /cliente/:token/quote-request`). */
export const DESCRIPCION_MAX = 2000;

/** La zona es una línea («Chamberí», «Getafe centro»), no una dirección. */
export const ZONA_MAX = 200;

// ── La llave de `/espera/:token` ──────────────────────────────────────────────────────────────────

/**
 * 128 bits opacos, como `Customer.portalToken` y `Charge.receiptToken`. Es una llave POR SOLICITUD: la del
 * portal no sirve, porque enseña todo el historial del cliente y no caduca (paso ① de SCRUM-2063).
 */
export function generarLlaveDeEspera(): string {
  return crypto.randomBytes(16).toString('hex');
}

const FORMA_DE_LA_LLAVE = /^[0-9a-f]{32}$/;

/** ¿Tiene forma de llave? Lo que no la tiene no llega a la base: da el mismo 404 que una que no existe. */
export function esLlaveDeEspera(v: unknown): v is string {
  return typeof v === 'string' && FORMA_DE_LA_LLAVE.test(v);
}

// ── La ventana de visita ─────────────────────────────────────────────────────────────────────────

export type ErrorDeVentana = 'visita_incompleta' | 'visita_no_valida' | 'visita_al_reves';

export type VentanaPedida =
  | { ok: true; cambia: false }
  | { ok: true; cambia: true; desde: Date | null; hasta: Date | null }
  | { ok: false; error: ErrorDeVentana };

const FORMA_DE_DIA = /^\d{4}-\d{2}-\d{2}$/;

/** `YYYY-MM-DD` → la fecha a medianoche UTC, que es como Prisma lee y escribe una columna `DATE`. */
function fechaDeDia(dia: string): Date {
  return new Date(`${dia}T00:00:00.000Z`);
}

/** Una columna `DATE` (o `null`) como `YYYY-MM-DD`. Sin hora: con hora, el huso podría mover un día. */
export function diaISO(d: Date | null | undefined): string | null {
  return d ? d.toISOString().slice(0, 10) : null;
}

/**
 * La ventana que manda el panel, validada.
 *
 *   · las dos AUSENTES          → no se toca la ventana;
 *   · las dos a `null`          → «Aún sin fecha» (se borra la que hubiera);
 *   · las dos con `YYYY-MM-DD`  → la ventana; un solo día es `desde = hasta`.
 *
 * Una sin la otra se rechaza: «entre el 12 y …» no es una fecha que se le pueda enseñar al cliente.
 */
export function ventanaDelCuerpo(body: any): VentanaPedida {
  const d = body?.visitaDesde;
  const h = body?.visitaHasta;
  if (d === undefined && h === undefined) return { ok: true, cambia: false };
  if (d === null && h === null) return { ok: true, cambia: true, desde: null, hasta: null };
  if (d === undefined || d === null || h === undefined || h === null) return { ok: false, error: 'visita_incompleta' };
  if (typeof d !== 'string' || typeof h !== 'string') return { ok: false, error: 'visita_no_valida' };
  if (!FORMA_DE_DIA.test(d) || !FORMA_DE_DIA.test(h) || !diaExiste(d) || !diaExiste(h)) {
    return { ok: false, error: 'visita_no_valida' };
  }
  // `YYYY-MM-DD` ordena igual como texto que como fecha.
  if (h < d) return { ok: false, error: 'visita_al_reves' };
  return { ok: true, cambia: true, desde: fechaDeDia(d), hasta: fechaDeDia(h) };
}

/** ¿La ventana pedida es la que ya había? Si lo es, no se mueve «Fecha actualizada el …». */
export function mismaVentana(
  antes: { visitaDesde: Date | null; visitaHasta: Date | null },
  ahora: { desde: Date | null; hasta: Date | null },
): boolean {
  return diaISO(antes.visitaDesde) === diaISO(ahora.desde) && diaISO(antes.visitaHasta) === diaISO(ahora.hasta);
}

// ── La urgencia que marca el cliente ─────────────────────────────────────────────────────────────

export type UrgenciaPedida =
  | { ok: true; urgente: boolean; motivo: string | null }
  | { ok: false; error: 'urgente_no_valido' | 'motivo_demasiado_largo' };

/**
 * `{ urgente: true|false, motivo? }`. El motivo se guarda recortado y SOLO si es urgente: desmarcar
 * borra el porqué, que ya no explica nada. Lo que pasa de 280 se rechaza, no se corta en silencio.
 * La longitud se mide en unidades UTF-16, la misma que el `maxlength` del navegador.
 */
export function urgenciaDelCuerpo(body: any): UrgenciaPedida {
  if (typeof body?.urgente !== 'boolean') return { ok: false, error: 'urgente_no_valido' };
  const crudo = body?.motivo;
  if (crudo !== undefined && crudo !== null && typeof crudo !== 'string') return { ok: false, error: 'urgente_no_valido' };
  const motivo = typeof crudo === 'string' ? crudo.trim() : '';
  if (motivo.length > URGENTE_MOTIVO_MAX) return { ok: false, error: 'motivo_demasiado_largo' };
  if (!body.urgente) return { ok: true, urgente: false, motivo: null };
  return { ok: true, urgente: true, motivo: motivo || null };
}

// ── Solo imágenes ────────────────────────────────────────────────────────────────────────────────

/**
 * ¿Los BYTES son de verdad la imagen que dice el `mime`? La subida es pública: un `mime` declarado no
 * demuestra nada, y lo que se guarda se sirve después con ese `Content-Type`.
 */
export function esImagenDeVerdad(bytes: Uint8Array, mime: string): boolean {
  const b = (i: number) => bytes[i];
  if (mime === 'image/jpeg') return bytes.length > 3 && b(0) === 0xff && b(1) === 0xd8 && b(2) === 0xff;
  if (mime === 'image/png') {
    const png = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
    return bytes.length > png.length && png.every((v, i) => b(i) === v);
  }
  if (mime === 'image/webp') {
    const ascii = (desde: number, n: number) => String.fromCharCode(...bytes.subarray(desde, desde + n));
    return bytes.length > 12 && ascii(0, 4) === 'RIFF' && ascii(8, 4) === 'WEBP';
  }
  return false;
}

// ── El orden de «Pendientes» ─────────────────────────────────────────────────────────────────────

export interface FilaOrdenable {
  id: number;
  urgente: boolean | null;
  visitaDesde: Date | null;
  createdAt: Date;
}

/**
 * Primero las urgentes; luego por la fecha aproximada, las que no tienen al final; luego por antigüedad,
 * la más antigua primero. `urgente = false` y `null` cuentan igual: «no es urgente». El `id` desempata,
 * para que dos cargas seguidas pinten lo mismo.
 */
export function ordenDeEspera(a: FilaOrdenable, b: FilaOrdenable): number {
  const ua = a.urgente === true ? 0 : 1;
  const ub = b.urgente === true ? 0 : 1;
  if (ua !== ub) return ua - ub;
  const fa = a.visitaDesde ? a.visitaDesde.getTime() : Number.POSITIVE_INFINITY;
  const fb = b.visitaDesde ? b.visitaDesde.getTime() : Number.POSITIVE_INFINITY;
  if (fa !== fb) return fa < fb ? -1 : 1;
  const ca = a.createdAt.getTime();
  const cb = b.createdAt.getTime();
  if (ca !== cb) return ca - cb;
  return a.id - b.id;
}

/**
 * Junta las dos consultas de «Pendientes» (urgentes y no urgentes), quita las repetidas y ordena.
 *
 * Repetidas PUEDE haber: entre una consulta y la otra el cliente puede marcar o desmarcar la urgencia, y
 * la misma fila saldría en las dos. Se queda la primera que aparece.
 */
export function juntarPendientes<T extends FilaOrdenable>(urgentes: T[], resto: T[], tope: number): T[] {
  const vistas = new Set<number>();
  const juntas: T[] = [];
  for (const f of [...urgentes, ...resto]) {
    if (vistas.has(f.id)) continue;
    vistas.add(f.id);
    juntas.push(f);
  }
  return juntas.sort(ordenDeEspera).slice(0, tope);
}

// ── Lo que ve el cliente ─────────────────────────────────────────────────────────────────────────

export interface FilaDeEspera {
  description: string;
  status: string;
  visitaDesde: Date | null;
  visitaHasta: Date | null;
  visitaActualizadaAt: Date | null;
  urgente: boolean | null;
  urgenteMotivo: string | null;
}

export interface NegocioDeEspera {
  name: string | null;
  legalName: string | null;
  logoUrl: string | null;
  whatsappPhone: string | null;
}

export interface VistaDelCliente {
  negocio: { nombre: string; logoUrl: string | null; whatsapp: string | null };
  descripcion: string;
  visita: { desde: string; hasta: string } | null;
  visitaActualizadaAt: string | null;
  urgente: boolean | null;
  motivo: string | null;
  fotos: number;
  fotosMax: number;
  cerrada: boolean;
}

/**
 * Lo que la página del cliente recibe, y NADA MÁS. Se construye campo a campo, nunca con `...fila`: lo
 * que no se nombra aquí no sale. Fuera, a propósito: ids, la llave, el `status` en crudo, el cliente (su
 * nombre y su teléfono no le hacen falta), otras solicitudes, precios y la posición en la cola (SCRUM-2111).
 *
 * El nombre del negocio es el mismo que la página del parte: `legalName` o, si no hay, `name`.
 */
export function vistaDelCliente(fila: FilaDeEspera, negocio: NegocioDeEspera, fotos: number): VistaDelCliente {
  const desde = diaISO(fila.visitaDesde);
  const hasta = diaISO(fila.visitaHasta);
  return {
    negocio: {
      nombre: (negocio.legalName || negocio.name || '').trim(),
      logoUrl: negocio.logoUrl || null,
      whatsapp: normalizePhone(negocio.whatsappPhone) || null,
    },
    descripcion: fila.description,
    visita: desde && hasta ? { desde, hasta } : null,
    visitaActualizadaAt: fila.visitaActualizadaAt ? fila.visitaActualizadaAt.toISOString() : null,
    urgente: fila.urgente,
    motivo: fila.urgente ? fila.urgenteMotivo : null,
    fotos,
    fotosMax: FOTOS_MAX_POR_SOLICITUD,
    cerrada: fila.status === 'done',
  };
}
