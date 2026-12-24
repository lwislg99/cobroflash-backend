// src/modules/fiscal/verifactu/sif.disparo.ts — SCRUM-2192 · SIF-1 · S1-D · P4.
//
// EL DISPARO A MANO: UN NIF, contra el entorno de PRUEBAS. Nada en `src/` lo llama: ni una ruta ni un
// cron. Hoy lo llama `scripts/remision-pruebas-un-nif.mjs`; cambiar de disparador no toca esto.
//
// El interruptor es `SIF_ENABLED` del COMERCIO, no el global: `procesarObligado` lee el global, así
// que aquí se resuelve antes y se le pasa. La cola va por NIF y un NIF puede ser de varios comercios:
// si UNO lo tiene en OFF, no se manda nada de ese NIF (el lote los llevaría juntos).

import { prisma as defaultPrisma } from '../../../core/db/prisma';
import { isFlagEnabled } from '../../../core/flags';
import type { TimeoutsPorEtapa, Traza } from './sif.client';
import { prepararEnvioDePruebas } from './sif.envio';
import { procesarObligado, type ResultadoProceso } from './sif.procesador';

export type ResultadoDisparo =
  | ResultadoProceso
  | { hecho: 'sin_envio'; motivo: string; falta?: string } // configuración: la cola no se ha tocado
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
  return procesarObligado(nif, envio.enviar, { prisma, ahora: opciones.ahora, sifEnabled: true });
}
