// src/modules/fiscal/verifactu/sif.disparo.ts — SCRUM-2192 · SIF-1 · S1-D · P4 y P5.
//
// EL DISPARO A MANO: UN NIF, contra el entorno de PRUEBAS. Nada en `src/` lo llama: ni una ruta ni un
// cron. Hoy lo llama `scripts/remision-pruebas-un-nif.mjs`; cambiar de disparador no toca esto.
//
// El interruptor es `SIF_ENABLED` del COMERCIO, no el global: `procesarObligado` lee el global, así
// que aquí se resuelve antes y se le pasa. La cola va por NIF y un NIF puede ser de varios comercios:
// si UNO lo tiene en OFF, no se manda nada de ese NIF (el lote los llevaría juntos).
//
// EL CERROJO (P5): `procesarObligado` lee lo `pending` y luego lo marca `sent`. Dos procesos a la vez
// leen lo mismo y mandan el lote dos veces. Aquí solo entra uno por NIF; el otro se va con
// `ocupado`, sin esperar y sin tocar nada.

import { prisma as defaultPrisma } from '../../../core/db/prisma';
import { isFlagEnabled } from '../../../core/flags';
import type { TimeoutsPorEtapa, Traza } from './sif.client';
import { prepararEnvioDePruebas } from './sif.envio';
import { procesarObligado, type ResultadoProceso } from './sif.procesador';

/**
 * Primera clave del cerrojo consultivo; la segunda sale del NIF. Si dos NIF dieran la misma, uno
 * diría `ocupado` sin estarlo: se repite el disparo y ya está.
 */
const REMISION_LOCK_NS = 1757;

/**
 * Cuánto puede durar un envío con el cerrojo cogido: los 140 s que suman las etapas del cliente, con
 * holgura. Tiene que quedar por debajo de `SENT_INTERRUMPIDO_TRAS_MS` (10 min): si el cerrojo se
 * soltara con el sobre aún en vuelo, sus filas siguen en `sent` y nadie las coge antes de eso.
 */
const TOPE_CON_CERROJO_MS = 5 * 60 * 1000;

export type ResultadoDisparo =
  | ResultadoProceso
  | { hecho: 'sin_envio'; motivo: string; falta?: string } // configuración: la cola no se ha tocado
  | { hecho: 'ocupado' }                                   // otro proceso está con ese NIF
  | { hecho: 'listo_para_enviar'; registros: number };     // solo mirar

export interface OpcionesDisparo {
  /** Comprueba todo y no manda nada. */
  soloMirar?: boolean;
  prisma?: any;
  env?: NodeJS.ProcessEnv;
  ahora?: Date;
  traza?: Traza;
  timeouts?: Partial<TimeoutsPorEtapa>;
}

export async function dispararUnNif(nif: string, opciones: OpcionesDisparo = {}): Promise<ResultadoDisparo> {
  const prisma = opciones.prisma ?? defaultPrisma;

  // Lo vivo de ese NIF: lo que saldría ahora, más tarde, o lo que volvería de un envío interrumpido.
  const vivas: { merchantId: number; status: string }[] = await prisma.vfSubmission.findMany({
    where: { obligadoNif: nif, status: { in: ['pending', 'sent'] } },
    select: { merchantId: true, status: true },
  });
  if (vivas.length === 0) return { hecho: 'nada_pendiente' };

  const ids = [...new Set(vivas.map((f) => f.merchantId))];
  const comercios: { id: number; country: string | null; flags: unknown }[] = await prisma.merchant.findMany({
    where: { id: { in: ids } },
    select: { id: true, country: true, flags: true },
  });
  const todosEncendidos = comercios.length === ids.length
    && comercios.every((merchant) => isFlagEnabled('SIF_ENABLED', { merchant }));
  if (!todosEncendidos) return { hecho: 'pausada' };

  const envio = prepararEnvioDePruebas(opciones);
  if (!envio.ok) {
    return { hecho: 'sin_envio', motivo: envio.motivo, ...(envio.falta ? { falta: envio.falta } : {}) };
  }
  if (opciones.soloMirar) {
    return { hecho: 'listo_para_enviar', registros: vivas.filter((f) => f.status === 'pending').length };
  }

  // La transacción solo sostiene el cerrojo, que se suelta con ella pase lo que pase. El trabajo va
  // por `prisma`, FUERA de ella: el `sent` tiene que quedar escrito antes de que salga el sobre.
  return prisma.$transaction(async (tx: any): Promise<ResultadoDisparo> => {
    const [{ libre }] = await tx.$queryRaw`SELECT pg_try_advisory_xact_lock(${REMISION_LOCK_NS}::int, hashtext(${nif})) AS libre`;
    if (!libre) return { hecho: 'ocupado' };
    return procesarObligado(nif, envio.enviar, { prisma, ahora: opciones.ahora, sifEnabled: true });
  }, { timeout: TOPE_CON_CERROJO_MS });
}
