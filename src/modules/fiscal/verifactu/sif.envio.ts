// src/modules/fiscal/verifactu/sif.envio.ts — SCRUM-2192 · SIF-1 · S1-D · P3.
//
// JUNTA LAS PIEZAS: certificado del entorno + dirección de pruebas + `enviarSobre`, y da la función
// `enviar` que pide el procesador. Si falta algo NO hay función: quien llama se entera antes de tocar
// la cola.
//
// 🔴 EL NOMBRE DEL FICHERO IMPORTA. El guard de afirmaciones fiscales (SCRUM-1128) no cuenta como
// «envío construido» lo que vive en `sif.<algo>.ts`. Esto solo habla con el entorno de PRUEBAS: que
// siga sin contar es lo correcto.

import { prisma as defaultPrisma } from '../../../core/db/prisma';
import { leerEndpointDePruebas } from './sif.candado';
import { leerCertificadoDelEntorno } from './sif.certificado';
import { enviarSobre, type TimeoutsPorEtapa, type Traza } from './sif.client';
import { SENT_INTERRUMPIDO_TRAS_MS, type Enviar } from './sif.procesador';

export type EnvioPreparado =
  | { ok: true; enviar: Enviar }
  | { ok: false; motivo: string; falta?: string };

export function prepararEnvioDePruebas(
  opciones: { env?: NodeJS.ProcessEnv; traza?: Traza; timeouts?: Partial<TimeoutsPorEtapa> } = {},
): EnvioPreparado {
  const direccion = leerEndpointDePruebas(opciones.env);
  if (!direccion.ok) return direccion;
  const certificado = leerCertificadoDelEntorno(opciones.env);
  if (!certificado.ok) return certificado;

  // El certificado se queda en este cierre. Se nombra campo a campo porque sus propiedades no son
  // enumerables: el `…spread` del cliente no las vería y saldría un envío SIN certificado.
  const { pfx, passphrase } = certificado.tls;
  return {
    ok: true,
    enviar: ({ cuerpoSoap, envioId }) => enviarSobre({
      endpoint: direccion.url,
      cuerpoSoap,
      envioId,
      tls: { pfx, passphrase },
      timeouts: opciones.timeouts,
      traza: opciones.traza,
    }),
  };
}

/**
 * Los NIF con algo que mandar ahora: lo pendiente y vencido, y lo que se quedó en `sent` porque el
 * proceso murió. Lo segundo solo lo recupera `procesarObligado`, así que un NIF que solo tenga eso
 * también sale en la lista. Solo mira los comercios que se le dan: los que tienen el envío encendido.
 */
export async function nifsConRemisionPendiente(
  merchantIds: number[],
  opciones: { prisma?: any; ahora?: Date } = {},
): Promise<string[]> {
  const prisma = opciones.prisma ?? defaultPrisma;
  const ahora = opciones.ahora ?? new Date();
  const filas: { obligadoNif: string }[] = await prisma.vfSubmission.findMany({
    where: {
      merchantId: { in: merchantIds },
      OR: [
        { status: 'pending', nextAttemptAt: null },
        { status: 'pending', nextAttemptAt: { lte: ahora } },
        { status: 'sent', lastSentAt: { lt: new Date(ahora.getTime() - SENT_INTERRUMPIDO_TRAS_MS) } },
      ],
    },
    distinct: ['obligadoNif'],
    select: { obligadoNif: true },
  });
  return filas.map((f) => f.obligadoNif);
}
