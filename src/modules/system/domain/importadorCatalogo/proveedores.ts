// src/modules/system/domain/importadorCatalogo/proveedores.ts — SCRUM-2050 (parte A)
//
// Qué es cada columna de una lista de PROVEEDORES y cómo se lee una fila.
//
// Las reglas son las del alta a mano (`providers.routes.ts`): el NIF se valida con `validarNifEspanol`, y
// un proveedor sin NIF es legítimo. Un NIF, un teléfono o un correo que no cuadra NO se guarda y SE DICE:
// el proveedor entra y la duda lleva el valor tal como venía.
import type { Prisma } from '@prisma/client';
import { z } from 'zod';
import { prisma } from '../../../../core/db/prisma';
import { normalizeSearch } from '../../../products/domain/products.service';
import { normalizarCabecera } from '../importarClientes.service';
import { esCeldaTelefono, nifDe, telefonosDe } from '../importadorClientes/motor';
import type { Duda, Ficha } from './motor';

const ROLES = ['nombre', 'razon_social', 'nif', 'telefono', 'correo', 'notas'] as const;
export type RolProveedor = (typeof ROLES)[number];
export type ProveedorImportable = {
  name: string; legalName: string | null; taxId: string | null;
  phone: string | null; email: string | null; notes: string | null;
};

/** Espacio de nombres del cerrojo (los demás: 1748-1754). `providers` no tiene índice único por nombre. */
const PROVEEDORES_LOCK_NS = 1755;
const esCorreo = (v: string): boolean => z.string().email().safeParse(v).success;
/** SCRUM-2096 · Con «ES» delante también: es el mismo NIF, y se guarda sin él. */
const esNif = (v: string): boolean => nifDe(v) !== null;
/**
 * SCRUM-2090 · Para DECIDIR que una columna es el teléfono hace falta más que para guardarlo: solo cifras, y que sean
 * un número español o lleven su «+». Sin eso, un código de barras o una cuenta de diez cifras pasaría por teléfono.
 */
const esTelefonoClaro = (v: string): boolean =>
  esCeldaTelefono(v) && (v.startsWith('+') || telefonosDe(v).every((t) => t.numero.startsWith('34')));

export function fichaDeProveedores(): Ficha<RolProveedor, ProveedorImportable> {
  return {
    roles: ROLES,
    titulos: {
      nombre: ['nombre', 'proveedor', 'empresa', 'nombrecomercial', 'nombreproveedor', 'acreedor', 'name'],
      razon_social: ['razonsocial', 'nombrefiscal', 'denominacionsocial'],
      nif: ['nif', 'cif', 'nifcif', 'cifnif', 'dni', 'nie', 'identificacionfiscal'],
      telefono: ['telefono', 'tel', 'tfno', 'tlf', 'telf', 'movil', 'telefono1', 'phone'],
      correo: ['correo', 'email', 'mail', 'correoelectronico'],
      notas: ['notas', 'nota', 'observaciones', 'comentarios', 'notes'],
    },
    preguntas: new Map(),
    comprobables: { nif: esNif, telefono: esTelefonoClaro, correo: esCorreo },
    ajustar: (roles) => roles,
    basta: (roles) => roles.includes('nombre') || roles.includes('razon_social'),
    claves: (p) => [`nombre:${normalizeSearch(p.name)}`, ...(p.taxId ? [`nif:${normalizarCabecera(p.taxId)}`] : [])],
    lector: () => (celda) => {
      const dudas: Duda[] = [];
      /** El valor que se guarda, o `null`; si había algo y no vale, se dice con lo que venía. */
      const siVale = (rol: RolProveedor, motivo: string, lee: (v: string) => string | null): string | null => {
        const v = celda(rol);
        if (v === '') return null;
        const dato = lee(v);
        if (dato === null) dudas.push({ motivo, valor: v });
        return dato;
      };
      const tal = (vale: (v: string) => boolean) => (v: string): string | null => (vale(v) ? v : null);
      const legalName = celda('razon_social') || null;
      const name = celda('nombre') || legalName || '';
      if (normalizarCabecera(name) === '') return { motivo: 'sin_nombre', dudas };
      return {
        datos: {
          name, legalName,
          taxId: siVale('nif', 'nif_no_valido', nifDe), // SCRUM-2096: limpio, sin «ES», puntos ni guiones
          phone: siVale('telefono', 'telefono_no_valido', tal((v) => telefonosDe(v).length > 0)),
          email: siVale('correo', 'correo_no_valido', tal(esCorreo)),
          notes: celda('notas') || null,
        },
        dudas,
      };
    },
  };
}

/**
 * El alta de los proveedores de UNA importación. Si ya hay uno con ese nombre o con ese NIF, se SALTA y se dice.
 *
 * Se mira dos veces, y hacen falta las dos:
 *   · contra los que había al empezar, sin tildes ni mayúsculas (`claves`, lo mismo que dentro del fichero).
 *     Postgres solo no vale: «Fontanería» y «Fontaneria» le son distintas, y según su locale, «Ú» y «ú»;
 *   · y otra vez dentro del cerrojo, que pone en fila dos importaciones a la vez. Sin él, las dos leerían «no
 *     existe» y lo crearían dos veces.
 */
export async function altasDeProveedores(merchantId: number, claves: (p: ProveedorImportable) => string[]) {
  const previos = await prisma.provider.findMany({ where: { merchantId }, select: { name: true, taxId: true } });
  const puestos = new Set(previos.flatMap((p) => claves({ ...p, legalName: null, phone: null, email: null, notes: null })));
  const igual = (v: string): Prisma.StringFilter => ({ equals: v, mode: 'insensitive' });
  return async (p: ProveedorImportable): Promise<'creada' | 'ya_existe'> => {
    if (claves(p).some((k) => puestos.has(k))) return 'ya_existe';
    return prisma.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(${PROVEEDORES_LOCK_NS}::int, ${merchantId}::int)`;
      const existe = await tx.provider.findFirst({
        where: { merchantId, OR: [{ name: igual(p.name) }, ...(p.taxId ? [{ taxId: igual(p.taxId) }] : [])] }, select: { id: true },
      });
      if (existe) return 'ya_existe';
      await tx.provider.create({ data: { merchantId, ...p }, select: { id: true } });
      return 'creada';
    });
  };
}
