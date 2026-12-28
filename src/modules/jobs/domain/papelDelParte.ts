// src/modules/jobs/domain/papelDelParte.ts — SCRUM-1762ar
//
// LO QUE EL PAPEL DEL PARTE TOMA DE OTRAS FICHAS, COPIADO CON LA PRIMERA FIRMA.
//
// El parte firmado no se toca, pero su papel leía EN VIVO la ficha del cliente y la de la empresa: con cambiar un nombre,
// un NIF o la zona horaria, la copia ya firmada salía distinta, y con otro nombre la huella dejaba de cuadrar. Mismo patrón
// que `clienteCongelado.ts` y `emisorCongelado.ts` (facturas): se escribe al firmar y, si está, manda ella.
//
// · La escribe la PRIMERA firma, en la misma escritura que la huella (`contenidoHash`). La segunda no la toca.
// · Un parte firmado antes de esto no la lleva y NO se rellena: no hay de dónde sacar qué decían las fichas aquel día.
// · El logo no va: sigue siendo el de hoy (con el tamaño del día de la firma, SCRUM-1921).
import type { Prisma } from '@prisma/client';
import { zonaAlPintar } from '../../../core/zonaAlPintar';
import { zonaDelMerchant } from '../../../core/zonaDelMerchant';
import type { ZonasDeTramos } from './parteTramos';

/** De la ficha de la empresa, lo que se copia. */
export const SELECT_EMPRESA_DEL_PAPEL = {
  name: true, legalName: true, taxId: true, address: true, whatsappPhone: true, timezone: true, country: true,
} as const;

interface FichaDeEmpresa {
  name?: string | null;
  legalName?: string | null;
  taxId?: string | null;
  address?: string | null;
  whatsappPhone?: string | null;
  timezone?: string | null;
  country?: string | null;
}

export interface PapelCongelado {
  v: 1;
  cliente: { nombre: string | null; nif: string | null };
  empresa: { nombre: string | null; nif: string | null; direccion: string | null; telefono: string | null };
  /** Las DOS: lo escrito a mano se guarda leyendo la pared con `aMano`, y con otra saldría corrido. */
  zonas: ZonasDeTramos;
}

/** Los datos de la empresa como los imprime el papel: con ellos se firma y con ellos se pinta el que no lleva copia. */
export function empresaDelPapel(ficha: FichaDeEmpresa | null | undefined): PapelCongelado['empresa'] {
  return {
    nombre: ficha?.legalName || ficha?.name || null,
    nif: ficha?.taxId ?? null,
    direccion: ficha?.address ?? null,
    telefono: ficha?.whatsappPhone ?? null,
  };
}

/**
 * La copia que se guarda con la primera firma. `parte` es el de `findParte`: su `clienteNombre` es el que entra en la huella,
 * y el NIF viene de la MISMA lectura, así que papel y huella no pueden decir dos clientes distintos.
 */
export function congelarPapel(
  parte: { clienteNombre?: string | null; clienteNif?: string | null }, ficha: FichaDeEmpresa | null,
): Prisma.InputJsonObject {
  const papel: PapelCongelado = {
    v: 1,
    cliente: { nombre: parte.clienteNombre ?? null, nif: parte.clienteNif ?? null },
    empresa: empresaDelPapel(ficha),
    zonas: { pintar: zonaAlPintar(ficha), aMano: zonaDelMerchant(ficha) },
  };
  return papel as unknown as Prisma.InputJsonObject;
}

/** La copia del parte, o `null` si no lleva (sin firmar, o firmado antes de esto): entonces se leen las fichas, como siempre. */
export function papelCongelado(parte: { papelCongelado?: unknown }): PapelCongelado | null {
  const papel = parte.papelCongelado as PapelCongelado | null | undefined;
  return papel?.v === 1 ? papel : null;
}
