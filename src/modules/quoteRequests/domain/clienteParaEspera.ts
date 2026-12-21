// src/modules/quoteRequests/domain/clienteParaEspera.ts — SCRUM-2063 paso ④ · «Apuntar en espera».
//
// El cliente de una solicitud apuntada a mano: el que YA tiene ese móvil en este comercio, o uno nuevo con
// el alta de siempre (`createCustomer`, con su número de cliente, su llave de portal y la casilla J3 de la
// baja de WhatsApp). No es un alta paralela: si el alta cambia, esto cambia con ella.
//
// 🔴 Multi-tenant (regla 2): la búsqueda va SIEMPRE por `merchantId`. El mismo móvil en otro comercio es
// otro cliente.
import { prisma } from '../../../core/db/prisma';
import { customerCreateSchema } from '../../../core/validation/schemas';
import { createCustomer } from '../../system/customerAdmin';
import { buscarCoincidencias, formasBuscables } from '../../system/domain/identificadoresDuplicados';

export interface ClienteParaEspera {
  customerId: number;
  reutilizado: boolean;
}

/**
 * Se busca el móvil en el FIJO y en el MÓVIL de los clientes (un número puede estar guardado en
 * cualquiera de los dos) y se compara por la forma canónica de SCRUM-578 (`+34 600…` = `600…`). Si casan
 * varios, gana el más antiguo (`id` menor): es una regla fija y el panel dice con quién ha casado (P49).
 */
export async function clienteParaEspera(
  merchantId: number,
  datos: { nombre: string; movil: string; waOptOut: boolean },
): Promise<ClienteParaEspera> {
  // `formasBuscables('600000001')` da `600000001`, `+600000001` y `34600000001`, pero NO `+34600000001`, que
  // es como queda guardado un móvil que se escribió con su «+». Se añade aquí la forma con «+»
  // de cada forma numérica, sin tocar el helper compartido (el hueco queda anotado en SCRUM-2063.md).
  const base = formasBuscables(datos.movil);
  const formas = [...new Set([...base, ...base.filter((f) => /^\d+$/.test(f)).map((f) => `+${f}`)])];
  const candidatos = await prisma.customer.findMany({
    where: { merchantId, OR: [{ phone: { in: formas } }, { mobile: { in: formas } }] },
    select: { id: true, phone: true, mobile: true },
    orderBy: { id: 'asc' },
  });
  const casa = (c: { id: number; phone: string | null; mobile: string | null }) =>
    buscarCoincidencias({ id: 0, phone: datos.movil }, [{ id: c.id, phone: c.phone }, { id: c.id, phone: c.mobile }]).length > 0;
  const ya = candidatos.filter(casa).sort((a, b) => a.id - b.id)[0];
  if (ya) return { customerId: ya.id, reutilizado: true };

  const nuevo = await createCustomer(
    merchantId,
    customerCreateSchema.parse({ name: datos.nombre, mobile: datos.movil, waOptOut: datos.waOptOut }),
  );
  return { customerId: nuevo.id, reutilizado: false };
}
