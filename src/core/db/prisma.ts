// src/core/db/prisma.ts
import { PrismaClient } from '@prisma/client';

const globalForPrisma = global as unknown as { prisma?: PrismaClient };

// SCRUM-58: con `QA_QUERY_LOG=1` el cliente EMITE un evento por consulta, para que un test
// pueda contarlas (`prisma.$on('query', …)`) y afirmar que el coste de una lista es CONSTANTE
// y no N+1. Sin la var, el cliente se construye exactamente igual que siempre — la var NO
// existe en producción, así que no hay coste ni ruido de logs ahí.
// El emisor tiene que estar en ESTA instancia: `$extends` devuelve un cliente NUEVO y `$use`
// ya no existe en Prisma 6, así que no hay forma de instrumentar desde fuera al cliente que
// usa la app.
//
// SCRUM-2198 · EL DNI DEL TÉCNICO NO SALE SI NO SE PIDE POR SU NOMBRE. Las rutas de equipo devuelven la fila
// entera de `TeamMember`, y ponerle un `select` a cada una dejaría fuera a la siguiente que se escriba. Aquí
// se omite para todas, también dentro de `$transaction`. Quien lo necesite lo nombra: `select: { identityDoc: true }`.
// SCRUM-2198u · Igual con el del dueño, que va en la ficha de la empresa, y con el que se copia en el parte al firmar.
const OMITIDO_POR_DEFECTO = {
  teamMember: { identityDoc: true },
  merchant: { ownerIdentityDoc: true },
  parteTrabajo: { firmadoTecnicoDni: true },
} as const;

export const prisma: PrismaClient =
  globalForPrisma.prisma ??
  (new PrismaClient({
    omit: OMITIDO_POR_DEFECTO,
    ...(process.env.QA_QUERY_LOG === '1' ? { log: [{ emit: 'event' as const, level: 'query' as const }] } : {}),
  }) as unknown as PrismaClient); // el tipo de siempre: las firmas de la casa piden `PrismaClient` a secas

if (process.env.NODE_ENV !== 'production') {
  globalForPrisma.prisma = prisma;
}
