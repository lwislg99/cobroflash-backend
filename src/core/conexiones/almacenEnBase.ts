// src/core/conexiones/almacenEnBase.ts — SCRUM-2151 · LAS CONEXIONES Y EL LIBRO DE USOS, EN LA BASE.
//
// Todo lleva `merchantId` (regla 2). Del libro no sale contenido: ni lo enviado ni lo contestado.
import type { ConexionIa, Prisma, PrismaClient } from '@prisma/client';
import { mesNaturalEn, zonaDelMerchant } from '../zonaDelMerchant';
import type { AlmacenDeConexiones, FilaDeConexion, LibroDeUsos } from './iaDeLaEmpresa';
import { ErrorDeIa, type ProveedorId } from './proveedorIa';

type Base = Pick<PrismaClient, 'conexionIa' | 'usoIa' | 'merchant' | '$transaction'>;

/** El turno por empresa al contar los usos. Número propio: 1748-1755 son de otros cerrojos. */
const USOS_IA_LOCK_NS = 1756;

/** Una reserva más vieja que esto se quedó sin cerrar (el proceso murió a mitad): no es un uso. */
export const RESERVA_VIVA_MS = 5 * 60_000;

/** Los que gastan del tope: los `ok` y los que están en marcha. Un `fallo` no cuenta (fundador, 23-dic-2026). */
const cuentan = (ahora: Date): Prisma.UsoIaWhereInput => ({
  OR: [
    { resultado: 'ok' },
    { resultado: 'reservado', createdAt: { gt: new Date(ahora.getTime() - RESERVA_VIVA_MS) } },
  ],
});

// Por defecto Prisma espera 2 s a que quede una conexión libre: con varias pulsaciones a la vez, las últimas
// fallaban (P2028) aunque quedara tope.
const ESPERA = { maxWait: 10_000, timeout: 10_000 };

type DatosDeConexion = { origen: 'propia' | 'incluida'; proveedor: ProveedorId; claveCifrada: string | null };

export interface ConexionesEnBase extends AlmacenDeConexiones {
  leer(merchantId: number): Promise<ConexionIa | null>;
  /** Una por empresa: guardar otra sustituye a la que hubiera. */
  guardar(merchantId: number, c: DatosDeConexion): Promise<FilaDeConexion>;
  /**
   * Guarda SÓLO si la empresa existe y su conexión sigue como en `antes`. `false` = algo cambió y no se
   * guarda. Es para lo que tarda: mientras el proveedor contesta, pudo quitarla otra pestaña.
   */
  guardarSiSigueIgual(merchantId: number, antes: ConexionIa | null, c: DatosDeConexion): Promise<boolean>;
  borrar(merchantId: number): Promise<void>;
}

function columnas(c: DatosDeConexion) {
  return { ...c, estado: 'activa', pagoDeclaradoAt: c.origen === 'propia' ? new Date() : null };
}

export function conexionesEnBase(db: Base): ConexionesEnBase {
  return {
    leer: (merchantId) => db.conexionIa.findUnique({ where: { merchantId } }),
    async marcarRechazada(merchantId, claveCifrada) {
      await db.conexionIa.updateMany({ where: { merchantId, claveCifrada }, data: { estado: 'rechazada' } });
    },
    guardar(merchantId, c) {
      const datos = columnas(c);
      return db.conexionIa.upsert({ where: { merchantId }, create: { merchantId, ...datos }, update: datos });
    },
    guardarSiSigueIgual(merchantId, antes, c) {
      return db.$transaction(async (tx) => {
        // La empresa no se puede borrar hasta que esto acabe; si ya se está borrando, se espera y no aparece.
        const empresa = await tx.$queryRaw<unknown[]>`SELECT id FROM merchants WHERE id = ${merchantId} FOR KEY SHARE`;
        if (empresa.length === 0) return false;
        const { count } = antes
          ? await tx.conexionIa.updateMany({
            // Se compara lo que dice, no su `updatedAt` (SCRUM-1381). Guardar otra vez la misma clave la cifra distinto.
            where: { id: antes.id, merchantId, origen: antes.origen, estado: antes.estado, claveCifrada: antes.claveCifrada },
            data: columnas(c),
          })
          : await tx.conexionIa.createMany({ data: [{ merchantId, ...columnas(c) }], skipDuplicates: true });
        return count === 1;
      }, ESPERA);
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
  const mesDe = async (merchantId: number, momento: Date): Promise<string> => {
    const m = await db.merchant.findUnique({ where: { id: merchantId }, select: { timezone: true } });
    return mesNaturalEn(momento, zonaDelMerchant(m));
  };
  return {
    async reservar({ tope, topeDeIntentos, ...uso }) {
      const createdAt = ahora();
      const mes = await mesDe(uso.merchantId, createdAt);
      const fila = { ...uso, mes, resultado: 'reservado', createdAt };
      if (tope === null) return (await db.usoIa.create({ data: fila, select: { id: true } })).id;
      // Contar y apuntar bajo el mismo turno: sin él, dos pulsaciones a la vez leen el mismo número y pasan las dos.
      return db.$transaction(async (tx) => {
        await tx.$executeRaw`SELECT pg_advisory_xact_lock(${USOS_IA_LOCK_NS}::int, ${uso.merchantId}::int)`;
        const suyos = { merchantId: uso.merchantId, mes, origen: uso.origen };
        const usados = await tx.usoIa.count({ where: { ...suyos, ...cuentan(createdAt) } });
        if (usados >= tope) return null;
        if (topeDeIntentos !== null && await tx.usoIa.count({ where: suyos }) >= topeDeIntentos) throw new ErrorDeIa('intentos_agotados');
        return (await tx.usoIa.create({ data: fila, select: { id: true } })).id;
      }, ESPERA);
    },
    async cerrar(merchantId, id, cierre) {
      await db.usoIa.updateMany({ where: { id, merchantId, resultado: 'reservado' }, data: cierre });
    },
    async usadosEsteMes(merchantId) {
      const momento = ahora();
      return db.usoIa.count({ where: { merchantId, mes: await mesDe(merchantId, momento), origen: 'incluida', ...cuentan(momento) } });
    },
  };
}
