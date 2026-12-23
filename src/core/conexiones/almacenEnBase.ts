// src/core/conexiones/almacenEnBase.ts — SCRUM-2151 · LAS CONEXIONES Y EL LIBRO DE USOS, EN LA BASE.
//
// Todo lleva `merchantId` (regla 2). Del libro no sale contenido: ni lo enviado ni lo contestado.
import type { PrismaClient } from '@prisma/client';
import { mesNaturalEn, zonaDelMerchant } from '../zonaDelMerchant';
import type { AlmacenDeConexiones, FilaDeConexion, LibroDeUsos } from './iaDeLaEmpresa';
import type { ProveedorId } from './proveedorIa';

type Base = Pick<PrismaClient, 'conexionIa' | 'usoIa' | 'merchant' | '$transaction'>;

/** El turno por empresa al contar los usos. Número propio: 1748-1755 son de otros cerrojos. */
const USOS_IA_LOCK_NS = 1756;

/** Los que gastan del tope. Un `fallo` no cuenta (fundador, 23-dic-2026). */
const CUENTAN = ['reservado', 'ok'];

// Por defecto Prisma espera 2 s a que quede una conexión libre: con varias pulsaciones a la vez, las últimas
// fallaban (P2028) aunque quedara tope.
const ESPERA = { maxWait: 10_000, timeout: 10_000 };

export interface ConexionesEnBase extends AlmacenDeConexiones {
  /** Una por empresa: guardar otra sustituye a la que hubiera. */
  guardar(merchantId: number, c: { origen: 'propia' | 'incluida'; proveedor: ProveedorId; claveCifrada: string | null }): Promise<FilaDeConexion>;
  borrar(merchantId: number): Promise<void>;
}

export function conexionesEnBase(db: Base): ConexionesEnBase {
  return {
    leer: (merchantId) => db.conexionIa.findUnique({ where: { merchantId } }),
    async marcarRechazada(merchantId, claveCifrada) {
      await db.conexionIa.updateMany({ where: { merchantId, claveCifrada }, data: { estado: 'rechazada' } });
    },
    guardar(merchantId, c) {
      const datos = { ...c, estado: 'activa', pagoDeclaradoAt: c.origen === 'propia' ? new Date() : null };
      return db.conexionIa.upsert({ where: { merchantId }, create: { merchantId, ...datos }, update: datos });
    },
    async borrar(merchantId) {
      await db.conexionIa.deleteMany({ where: { merchantId } });
    },
  };
}

export interface LibroEnBase extends LibroDeUsos {
  /** Los usos de la incluida que ya cuentan este mes. */
  usadosEsteMes(merchantId: number): Promise<number>;
}

export function libroEnBase(db: Base, ahora: () => Date = () => new Date()): LibroEnBase {
  // El mes es el de la empresa, no el del servidor.
  const mesDe = async (merchantId: number): Promise<string> => {
    const m = await db.merchant.findUnique({ where: { id: merchantId }, select: { timezone: true } });
    return mesNaturalEn(ahora(), zonaDelMerchant(m));
  };
  return {
    async reservar({ tope, ...uso }) {
      const mes = await mesDe(uso.merchantId);
      const fila = { ...uso, mes, resultado: 'reservado' };
      if (tope === null) return (await db.usoIa.create({ data: fila, select: { id: true } })).id;
      // Contar y apuntar bajo el mismo turno: sin él, dos pulsaciones a la vez leen el mismo número y pasan las dos.
      return db.$transaction(async (tx) => {
        await tx.$executeRaw`SELECT pg_advisory_xact_lock(${USOS_IA_LOCK_NS}::int, ${uso.merchantId}::int)`;
        const usados = await tx.usoIa.count({ where: { merchantId: uso.merchantId, mes, origen: uso.origen, resultado: { in: CUENTAN } } });
        if (usados >= tope) return null;
        return (await tx.usoIa.create({ data: fila, select: { id: true } })).id;
      }, ESPERA);
    },
    async cerrar(merchantId, id, cierre) {
      await db.usoIa.updateMany({ where: { id, merchantId, resultado: 'reservado' }, data: cierre });
    },
    async usadosEsteMes(merchantId) {
      return db.usoIa.count({ where: { merchantId, mes: await mesDe(merchantId), origen: 'incluida', resultado: { in: CUENTAN } } });
    },
  };
}
