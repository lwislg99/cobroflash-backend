// src/modules/consultoria/domain/caducidad.ts — SCRUM-2003 (pieza b)
//
// LAS SOLICITUDES DE CONSULTORÍA SE BORRAN SOLAS A LOS 12 MESES.
//
// Firma NOMINAL del fundador (regla 39) el 10-dic-2026 18:59:37Z, «firmo-12m-auto» (panel local, item
// `privacidad-consultoria`; transcrita en SCRUM-2003 c.23360): la política de privacidad promete
// «los borramos 12 meses después de nuestra última comunicación», y el borrado es AUTOMÁTICO. Esa firma
// cubre ESTE borrado y ningún otro.
//
// 🔴 Se cuenta desde `created_at`. No hay columna de «última comunicación»: la fecha de la solicitud es
// la más temprana posible, así que nunca se guarda una fila MÁS tiempo del prometido. Si hace falta la
// columna, va por A5.
//
// ⚠️ PREGUNTA ABIERTA (c.23360, no se inventa): «si llegamos a trabajar juntos». Hoy no hay forma de
// marcar una solicitud con trato en marcha, así que este borrado se las lleva también a los 12 meses.
//
// Nada de lo que hay en las filas sale de aquí: ni al log ni en el resultado, solo cuántas.
import { prisma } from '../../../core/db/prisma';

const MESES_DE_CONSERVACION = 12;

/** Lo único que este borrado necesita de la base. Inyectable, como `entregarSolicitud`. */
interface ClienteCaducidad {
  consultoriaSolicitud: {
    deleteMany(args: { where: { createdAt: { lt: Date } } }): Promise<{ count: number }>;
  };
}

export async function borrarSolicitudesCaducadas(
  cliente: ClienteCaducidad = prisma as unknown as ClienteCaducidad,
  ahora: Date = new Date(),
): Promise<{ borradas: number }> {
  const corte = new Date(ahora);
  corte.setUTCMonth(corte.getUTCMonth() - MESES_DE_CONSERVACION);
  const r = await cliente.consultoriaSolicitud.deleteMany({ where: { createdAt: { lt: corte } } });
  return { borradas: r.count };
}
