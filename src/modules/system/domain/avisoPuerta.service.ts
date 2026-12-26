// src/modules/system/domain/avisoPuerta.service.ts — SCRUM-390 · el paso del cron que avisa.
//
// ─────────────────────────────────────────────────────────────────────────────────────────
// POR QUÉ ASÍ Y NO DE OTRA FORMA — decisión del fundador, 10-ago-2026
//
//   · **NO al log solo.** Con el backup se aprendió que algo que solo escribe en un log es algo
//     que nadie ejecuta. Un aviso que nadie lee es prosa otra vez, que es el defecto del ticket.
//   · **NO al arranque.** Un `exit(1)` por esto tiraría el servicio. La puerta AVISA, no frena.
//   · **WhatsApp** porque ya está construido (regla 36: cero dependencias nuevas) y es el canal
//     que el fundador lee.
//
// ⚠️ EL PASO NO PUEDE TUMBAR EL CRON. Si el aviso falla, el cron sigue y el fallo se registra:
// **un vigilante que rompe lo que vigila es peor que no tenerlo.** De ahí que todo vaya dentro de
// un `try` y que la función devuelva un resultado en vez de lanzar.
//
// ⚠️ EL AVISO VA SOLO AL FUNDADOR. Ni un merchant recibe nada — es un mensaje interno (regla 28).
// El número sale de `ALERTA_FUNDADOR_TELEFONO` (Railway); aquí no se escribe ninguno, y sin esa
// variable el paso no manda nada y lo dice.
import { prisma } from '../../../core/db/prisma';
import { sendWhatsAppText } from '../../../integrations/whatsapp';
import {
  evaluarPuerta, debeAvisar, mensajeParaElFundador, CUENTAS_DE_PRUEBA_DECLARADAS,
} from './puertaClienteReal';

/** Las cláusulas que dependían de que no hubiera cliente real. Se NOMBRAN en el aviso. */
export const CLAUSULAS_DEPENDIENTES = Object.freeze([
  'docs/YAQU_MASTER.md — la regla fechada de los datos de producción',
  'docs/MIGRATIONS_PENDING.md — el backfill que se dejó caer por ella',
  'SCRUM-402 — el rótulo de Bizum necesita microcopy aprobada ANTES de encender la bandera',
  // SCRUM-242 · Medido: el panel de Railway dice hoy, literal, «No Backups — this service's volume
  // does not have any backups», y PITR solo existe en el plan Pro. Cero copias del proveedor, cero
  // copias propias ejecutándose (0 invocaciones, probado) y ninguna fuera de la infraestructura.
  //
  // ⚠️ CORREGIDO OTRA VEZ EL 28-NOV-2026 (SCRUM-1861): lo que decía el 10-ago («existen §R14» y
  // «nadie dispara el volcado») ya no es verdad, y las dos mitades se han movido:
  //   · LA COPIA: desde SCRUM-1525 (#2370, #3421) `scripts/respaldo-programado.mjs` es el comando de
  //     la tarea DIARIA de Railway (decisión del fundador del 13-oct): lanza `backup-dump.mjs` y manda
  //     el volcado cifrado por correo. Que la tarea CORRA cada noche (servicio «respaldo», 03:00) es
  //     dato del equipo J (25-nov); desde el repo no se ve.
  //   · LA VUELTA: el runbook es **RUNBOOKS §R28** (§R14 es «Disputa de tarjeta» desde SCRUM-1842b), y
  //     su simulacro del 28-nov contra una base desechable la midió ROTA: `scripts/backup-restore.mjs`
  //     escribe todas las filas y muere al reponer las secuencias en la primera tabla sin columna `id`
  //     (`job_assignees`, en el esquema desde el 2-sep). Cifras y arreglo medido en
  //     `docs/master/SCRUM-1861.md`; el arreglo no es de este fichero.
  // Se dice así de exacto a propósito: un motivo que exagera se descarta entero el día que alguien
  // comprueba una de sus partes, y uno que se queda viejo, también.
  //
  // Hoy no urge porque los datos de producción son desechables; el día que la puerta se abra es
  // LETAL — y además incumplimiento fiscal, porque las facturas emitidas y los albaranes firmados
  // hay obligación de conservarlos.
  'SCRUM-242 — hay copia de seguridad diaria de la base, cifrada y por correo (restaurar está probado con datos de prueba; falta probarlo con una copia real)',
]);

export interface ResultadoAviso {
  abierta: boolean;
  avisado: boolean;
  motivo: string;
  /** Lo que impidió avisar, si algo lo impidió. NUNCA se lanza: se devuelve. */
  fallo?: string;
}

const DIA_MS = 24 * 60 * 60 * 1000;

/**
 * Mira la puerta y, si toca, avisa al fundador. **No lanza nunca.**
 *
 * `db` y `enviar` entran por parámetro para poder probarlo sin base y sin mandar WhatsApps.
 */
export async function avisarSiEntroClienteReal(opciones: {
  db?: any;
  enviar?: typeof sendWhatsAppText;
  telefono?: string;
  ahora?: Date;
} = {}): Promise<ResultadoAviso> {
  const db = opciones.db ?? prisma;
  const enviar = opciones.enviar ?? sendWhatsAppText;
  const telefono = opciones.telefono ?? (process.env.ALERTA_FUNDADOR_TELEFONO || '').replace(/\D/g, '');
  const ahora = opciones.ahora ?? new Date();

  try {
    const [total, conSuscripcion, primero] = await Promise.all([
      db.merchant.count(),
      db.merchant.count({ where: { stripeSubscriptionId: { not: null } } }),
      db.merchant.findFirst({
        where: { stripeSubscriptionId: { not: null } },
        orderBy: { createdAt: 'asc' },
        select: { createdAt: true },
      }),
    ]);

    const v = evaluarPuerta({ total, conSuscripcion }, [...CLAUSULAS_DEPENDIENTES], CUENTAS_DE_PRUEBA_DECLARADAS);
    // La fecha de apertura se DERIVA del dato que la abre. Si la abrió el conteo (un merchant de
    // más sin suscripción), no hay fecha y la cadencia lo trata como «no se sabe» → avisa.
    const diasDesdeApertura = primero?.createdAt
      ? Math.floor((ahora.getTime() - new Date(primero.createdAt).getTime()) / DIA_MS)
      : null;

    const decision = debeAvisar(v, { diasDesdeApertura });
    if (!decision.avisa) return { abierta: v.abierta, avisado: false, motivo: decision.motivo };

    if (!telefono) {
      return {
        abierta: true, avisado: false, motivo: decision.motivo,
        fallo: 'sin ALERTA_FUNDADOR_TELEFONO: la puerta está abierta y no hay a quién avisar',
      };
    }

    // La CADENCIA viaja al texto: sin ella el recordatorio de la octava semana diría «ha entrado
    // el primer cliente real» otra vez, que al mes se lee como que ha entrado otro.
    await enviar({ to: telefono, text: mensajeParaElFundador(v, { diasDesdeApertura }) });
    return { abierta: true, avisado: true, motivo: decision.motivo };
  } catch (err: any) {
    // El cron sigue. Siempre.
    return { abierta: false, avisado: false, motivo: 'no se pudo evaluar', fallo: String(err?.message ?? err) };
  }
}
