// src/modules/consultoria/domain/entrega.ts — SCRUM-2003
//
// QUÉ SE HACE CON UNA SOLICITUD VÁLIDA: SE GUARDA EN `consultoria_solicitudes`. UNA SOLA FUNCIÓN.
//
// Lo eligió el fundador el 10-dic (botón «consultoria-entrega» → LISTA, recibido por el orquestador):
// las solicitudes se guardan en una tabla y se leen desde admin (la vista es otra pieza). Se descartó
// el correo: chocaba con el guard de SCRUM-508 (todo envío deja fila con `merchantId`, y un visitante
// anónimo no tiene) y con J6/regla 28 (envío automático nuevo).
//
// ─────────────────────────────────────────────────────────────────────────────────────────
// 🔴 POR QUÉ EL CLIENTE SE INYECTA Y LLEVA SU PROPIO TIPO
//
// El `ALTER` de la tabla se aplica ANTES de que el modelo entre en `prisma/schema.prisma` (A5,
// regla 40): ① decisión → ② ALTER en las tres bases → ③ esquema + código en un PR. Mientras el
// modelo no está en el esquema, el cliente generado no tiene `consultoriaSolicitud`, y esta función
// FALLA CERRADA: `entregada: false`, la ruta contesta 503 y el visitante no lee «recibido». Es el
// mismo patrón de `registroDeEnvios` (cliente inyectable con su tipo mínimo), y es lo que deja que
// el test ejercite la escritura sin base.
//
// 🔴 El error de la base NO se devuelve ni se registra: un error de Prisma puede citar los valores
// que intentaba escribir, y son datos personales de alguien que todavía no es cliente.
import { prisma } from '../../../core/db/prisma';
import type { SolicitudConsultoria } from './solicitud';

type ResultadoEntrega = { entregada: true } | { entregada: false; motivo: string };

/** Lo único que esta función necesita de la base: crear una fila. */
interface ClienteSolicitudes {
  consultoriaSolicitud?: {
    create(args: { data: SolicitudConsultoria; select: { id: true } }): Promise<{ id: number }>;
  };
}

export type EntregarSolicitud = (datos: SolicitudConsultoria, cliente?: ClienteSolicitudes) => Promise<ResultadoEntrega>;

export async function entregarSolicitud(
  datos: SolicitudConsultoria,
  cliente: ClienteSolicitudes = prisma as unknown as ClienteSolicitudes,
): Promise<ResultadoEntrega> {
  const tabla = cliente.consultoriaSolicitud;
  if (!tabla || typeof tabla.create !== 'function') return { entregada: false, motivo: 'tabla_no_disponible' };
  try {
    await tabla.create({
      data: {
        nombre: datos.nombre,
        empresa: datos.empresa,
        contacto: datos.contacto,
        personas: datos.personas,
        texto: datos.texto,
      },
      select: { id: true },
    });
    return { entregada: true };
  } catch {
    return { entregada: false, motivo: 'error_al_guardar' };
  }
}
