// src/modules/products/domain/products.service.ts
import type { Prisma } from '@prisma/client';
import { prisma } from '../../../core/db/prisma';
// SCRUM-312: el parseo de CSV vive en UN solo sitio del proyecto. Antes había dos (aquí y en
// el importador del navegador), y no eran equivalentes.
import { parsearLineaCsv, quitarBom, detectarSeparador } from '../../../core/csv/csv';

/**
 * La sombra normalizada de `name`. Es la ÚNICA normalización del catálogo del proyecto.
 *
 * SCRUM-761 · Se EXPORTA para que ningún sembrador tenga que escribir la suya. Había una segunda
 * en `seed-video.mjs:406` (`p.name.toLowerCase()`) y estaba MAL: no quita diacríticos, así que
 * `'Sustitución de grifo monomando'` quedaba como `'sustitución …'` y una búsqueda sin tilde
 * —la que teclea cualquiera— no la encontraba. Medido antes de tocarlo, con los dos literales
 * del catálogo puestos uno al lado del otro. Dos normalizaciones del mismo hecho se
 * desincronizan solas; ésta ya lo estaba.
 *
 * ⚠️ Derivar la NORMALIZACIÓN es el escalón 2. El escalón 1 —derivar el CAMINO ENTERO llamando a
 * `createProduct`— es el que usa `seed-demo.mjs`, y es mejor: trae gratis cualquier columna
 * derivada FUTURA. `seed-video.mjs` no puede subir a ese escalón por una imposibilidad MEDIDA,
 * no de calendario: siembra dentro de `prisma.$transaction` con el `tx`, y `createProduct`
 * escribe con el cliente global — llamarlo desde ahí dejaría el producto FUERA de la
 * transacción que envuelve al resto de la siembra.
 */
export function normalizeSearch(s: string) {
  return String(s || '')
    .trim()
    .toLowerCase()
    .normalize('NFD')                 // separa letras y diacríticos
    .replace(/[\u0300-\u036f]/g, '')  // elimina diacríticos (tildes)
    .replace(/\s+/g, ' ');            // colapsa espacios
}


type CreateProductInput = {
  name: string;
  description?: string | null;
  price: number;
  cost?: number | null;
  vat?: number | null;
  providerId?: number | null;
  isActive?: boolean;
  /** SCRUM-609 (CAT-01) · el LADO: PRODUCTO | SERVICIO. `null` = sin clasificar. */
  itemKind?: string | null;
  /** SCRUM-1008 · la ficha del artículo. `null` = nadie lo ha rellenado, no vacío por defecto. */
  sku?: string | null;
  supplierRef?: string | null;
  unit?: string | null;
};

// SCRUM-1892 · `providerId` se escribía A PELO en el alta y en la edición. La FK garantiza que el
// proveedor EXISTE, no que sea de este merchant (regla 2), y `listProducts`/`getProductById` lo
// devuelven con `include: { provider: { id, name } }`: un id ajeno colado dejaba LEER el nombre del
// proveedor de otra empresa. Es el hueco que SCRUM-135 cerró en gastos (`ExpenseRefError`), y la
// cura es la misma: la comprobación va AQUÍ, en el DOMINIO, para que ningún llamador se la salte.
export class ProductRefError extends Error {
  readonly code = 'provider_not_found' as const;
  constructor() {
    super('provider_not_found');
    this.name = 'ProductRefError';
  }
}

// MISMA respuesta para «no existe» y «no es tuyo», a propósito: distinguirlas convertiría el
// endpoint en un oráculo para enumerar ids de otros merchants (como `assertRefsOwned` de gastos).
async function assertProviderOwned(merchantId: number, providerId: number | null | undefined) {
  if (providerId == null) return;
  const provider = await prisma.provider.findFirst({ where: { id: providerId, merchantId }, select: { id: true } });
  if (!provider) throw new ProductRefError();
}

export async function createProduct(merchantId: number, input: CreateProductInput) {
  await assertProviderOwned(merchantId, input.providerId);
  return prisma.product.create({
    data: {
      merchantId,
      name: input.name,
      nameSearch: normalizeSearch(input.name),
      description: input.description ?? null,
      price: input.price,
      cost: input.cost ?? null,
      vat: input.vat ?? null,
      providerId: input.providerId ?? null,
      isActive: input.isActive ?? true,
      // Sin `?? 'PRODUCTO'`: un default aquí declararía el lado por el profesional, que es
      // justo lo que la columna nullable evita. Ausente entra como NULL = sin clasificar.
      itemKind: input.itemKind ?? null,
      sku: input.sku ?? null,
      supplierRef: input.supplierRef ?? null,
      unit: input.unit ?? null,
    },
  });
}



export async function listProducts(merchantId: number) {
  return prisma.product.findMany({
    where: { merchantId },
    orderBy: { id: 'desc' },
    include: {
      provider: {
        select: {
          id: true,
          name: true,
        },
      },
    },
  });
}

export async function exportProductsCsv(merchantId: number) {
  const products = await prisma.product.findMany({
    where: { merchantId },
    orderBy: { id: 'desc' },
    select: {
      name: true,
      description: true,
      price: true,
      // 🔴 SCRUM-635 · DECISIÓN DEL FUNDADOR (16-sep-2026): el IVA SALE del tarifario y el COSTE
      // ENTRA. El `vat` no se borra del modelo —lo teclean a mano tres merchants y su dato es
      // suyo—, sólo deja de viajar en este CSV. Ver la entrada del máster para lo que eso cuesta.
      cost: true,
      isActive: true,
    },
  });

  const escapeCsv = (v: unknown) => {
    const s = String(v ?? '');
    // SCRUM-339 (bug 3): el separador de ESTE export es `;` (abajo, :78/:88). Un campo que contenga `;`
    // DEBE entrecomillarse o al reimportar parte la fila y desplaza las columnas. Antes solo miraba
    // `,`/`\n`/`"` — nunca el propio separador —, así que exportar→reimportar no era idempotente.
    const needsQuotes = s.includes(';') || s.includes(',') || s.includes('\n') || s.includes('"');
    const escaped = s.replace(/"/g, '""');
    return needsQuotes ? `"${escaped}"` : escaped;
  };

  const rows: string[] = [];
  // ⛔ EL MARGEN NO SE EXPORTA CALCULADO, y es decisión del asesor (SCRUM-635): el margen se
  // deriva en el catálogo a partir de precio y coste. Traerlo aquí ya calculado crearía un SEGUNDO
  // sitio donde vive el mismo número — y dos sitios es como uno de los dos se queda atrás. Quien
  // abra el CSV tiene `price` y `cost`: el margen sale de ahí.
  rows.push('name;description;price;cost;isActive');

  for (const p of products) {
    rows.push(
      [
        escapeCsv(p.name),
        escapeCsv(p.description ?? ''),
        escapeCsv(p.price),
        escapeCsv(p.cost ?? ''),
        escapeCsv(p.isActive),
      ].join(';'),
    );
  }

  return '\uFEFF' + rows.join('\n');
}



/**
 * SCRUM-339: contrato ALINEADO con POST /admin/customers/import → { created, skipped, errors, errorList }.
 * Antes devolvía { inserted, skippedDuplicates } y skippedDuplicates SOLO contaba el choque P2002: el
 * duplicado normal (findFirst) hacía `continue` mudo, así que 100 filas duplicadas mostraban «0 y 0».
 * Y las filas inválidas (nombre vacío, precio ≤0, IVA fuera de 0..1) se tiraban sin reportar nada.
 */
export async function importProductsCsv(merchantId: number, csv: string) {
  // Bug 4: quita el BOM que antepone nuestro propio export (:92). El `.trim()` de la ruta ya lo mordía
  // (U+FEFF es whitespace), pero el servicio se defiende solo: no depende de quién lo llame.
  const lines = csv.replace(/^﻿/, '').split(/\r?\n/).filter(Boolean);

  if (lines.length < 2) {
    return { created: 0, skipped: 0, errors: 0, errorList: [] as string[] };
  }

  const delimiter = detectarSeparador(lines[0]);
  const header = parsearLineaCsv(lines[0], delimiter).map(s => s.trim().toLowerCase());

  const idxName = header.indexOf('name');
  const idxDesc = header.indexOf('description');
  const idxPrice = header.indexOf('price');
  const idxVat = header.indexOf('vat');
  const idxActive = header.indexOf('isactive');

  if (idxName === -1 || idxPrice === -1) {
    throw new Error('invalid_header');
  }

  let created = 0;
  let skipped = 0;
  let errors = 0;
  const errorList: string[] = [];
  // Como en clientes: errorList se capa a 10; el contador `errors` cuenta TODAS.
  const anota = (msg: string) => { errors++; if (errorList.length < 10) errorList.push(msg); };

  for (let i = 1; i < lines.length; i++) {
    const cols = parsearLineaCsv(lines[i], delimiter); // bug 3: honra comillas

    const name = String(cols[idxName] || '').trim();
    if (!name) { anota(`fila ${i}: nombre vacío`); continue; } // bug 2: antes era continue mudo

    const price = Number(cols[idxPrice]);
    if (!Number.isFinite(price) || price <= 0) { anota(`fila ${i} («${name}»): precio no numérico o ≤ 0`); continue; }

    const nameSearch = normalizeSearch(name);
    const exists = await prisma.product.findFirst({
      where: { merchantId, nameSearch },
      select: { id: true },
    });
    if (exists) { skipped++; continue; } // bug 1: antes era `continue` mudo, no sumaba nada

    const description = idxDesc >= 0 ? String(cols[idxDesc] || '').trim() : null;

    let vat: number | null = null;
    if (idxVat >= 0 && cols[idxVat] !== '') {
      const v = Number(cols[idxVat]);
      if (Number.isFinite(v) && v >= 0 && v <= 1) {
        vat = v;
      } else {
        anota(`fila ${i} («${name}»): IVA fuera de 0..1`); continue; // bug 2
      }
    }

    let isActive = true;
    if (idxActive >= 0) {
      const raw = String(cols[idxActive] ?? '').trim().toLowerCase();
      if (raw === 'false' || raw === '0' || raw === 'no') isActive = false;
      else if (raw === 'true' || raw === '1' || raw === 'si' || raw === 'sí') isActive = true;
    }

    try {
      await prisma.product.create({
        data: {
          merchantId,
          name,
          nameSearch,
          description: description || null,
          price,
          vat,
          isActive,
        },
      });
      created++;
    } catch (err: any) {
      if (err?.code === 'P2002') { skipped++; continue; } // carrera: duplicado por UNIQUE (merchant_id, name_search)
      anota(`«${name}»: ${String(err?.message ?? err).slice(0, 80)}`);
    }
  }

  return { created, skipped, errors, errorList };
}

/**
 * El buscador de la línea del presupuesto: por nombre y, desde SCRUM-2184, por código (`sku`) y por
 * la referencia del proveedor, enteros o por el principio.
 *
 * Son consultas separadas y no un `OR` porque el corte a 10 lo hace la base por orden alfabético:
 * con un `OR`, el código exacto podía quedarse fuera antes de poder ponerlo el primero.
 *
 * Los de nombre salen SIEMPRE, los mismos y en el mismo orden que antes. Los que sólo casan por
 * código van detrás (el exacto, delante de todo) y ocupan el sitio que quede hasta 10, con un mínimo
 * de 5: si no, diez nombres parecidos taparían el código que se está tecleando.
 */
export async function searchProducts(merchantId: number, q: string) {
  // Sin columna normalizada para el código: se compara sin mirar mayúsculas. Prisma lo traduce a
  // ILIKE sin escapar los comodines, y `_` es corriente en un código: se escapan aquí.
  const codigo = q.trim().replace(/[\\%_]/g, '\\$&');
  const exacto = { equals: codigo, mode: 'insensitive' as const };
  const principio = { startsWith: codigo, mode: 'insensitive' as const };

  const [porNombre, conEseSku, conEsaReferencia, porPrincipio] = await Promise.all([
    buscarActivos(merchantId, { nameSearch: { contains: normalizeSearch(q) } }),
    buscarActivos(merchantId, { sku: exacto }),
    buscarActivos(merchantId, { supplierRef: exacto }),
    buscarActivos(merchantId, { OR: [{ sku: principio }, { supplierRef: principio }] }),
  ]);

  const vistos = new Set(porNombre.map((p) => p.id));
  const soloPorCodigo = [...conEseSku, ...conEsaReferencia, ...porPrincipio]
    .filter((p) => !vistos.has(p.id) && vistos.add(p.id))
    .slice(0, Math.max(5, 10 - porNombre.length));

  const skus = new Set(conEseSku.map((p) => p.id));
  const referencias = new Set(conEsaReferencia.map((p) => p.id));
  const rango = (id: number) => (skus.has(id) ? 0 : referencias.has(id) ? 1 : 2);
  return [...porNombre, ...soloPorCodigo].sort((a, b) => rango(a.id) - rango(b.id));
}

function buscarActivos(merchantId: number, criterio: Prisma.ProductWhereInput) {
  return prisma.product.findMany({
    where: { ...criterio, merchantId, isActive: true },
    orderBy: { name: 'asc' },
    take: 10,
    select: {
      id: true,
      name: true,
      description: true,
      price: true,
      /**
       * SCRUM-661 (①) · EL COSTE SALE HACIA EL FRONT, y sin filtro por rol.
       *
       * Hace falta porque el coste se CONGELA en la línea en el momento de la venta: `cost` es
       * mutable y no tiene histórico, así que el día que alguien actualice el coste de un
       * material se reescribe el pasado de todas las ventas que lo usaron. Sin este `select` el
       * front no tiene el dato que tendría que congelar — medido en SCRUM-661: cero apariciones
       * de `costeUnitario` en todo el front, porque no había de dónde sacarlo.
       *
       * 🔴 SIN FILTRO POR ROL, Y ES UNA DECISIÓN TOMADA, no un descuido: «Sí, el operario ve el
       * precio de compra» (fundador, 02-sep-2026). La consecuencia —un operario que se va puede
       * llevarse los precios de compra— está asumida y escrita. No se enmascara ni se devuelve
       * una respuesta distinta por rol: eso sería inventar una regla que nadie ha decidido.
       *
       * ⚠️ `Decimal?` → llega como STRING o como `null`. `null` significa «no se sabe» (medido en
       * SCRUM-609: 8 de 8 productos de desarrollo no tienen coste), y eso NO es cero.
       */
      cost: true,
      vat: true,
      providerId: true,
      isActive: true,
    },
    
    
  });
}



export async function getProductById(merchantId: number, id: number) {
  return prisma.product.findFirst({
    where: { id, merchantId },
    include: {
      provider: {
        select: {
          id: true,
          name: true,
        },
      },
    },
  });
}


export async function updateProduct(
  merchantId: number,
  id: number,
  data: {
    name?: string;
    description?: string | null;
    price?: number;
    cost?: number | null;
    vat?: number | null;
    providerId?: number | null;
    isActive?: boolean;
    sku?: string | null;
    supplierRef?: string | null;
    unit?: string | null;
  },
)
 {
  // Multi-tenant: solo actualiza si pertenece al merchant
  const existing = await prisma.product.findFirst({ where: { id, merchantId } });
  const patch: any = { ...data };

  if (typeof data.name !== 'undefined') {
    patch.nameSearch = normalizeSearch(data.name);
  }

  if (!existing) return null;
  // SCRUM-1892 · la tenencia del PRODUCTO ya se miraba; la del proveedor NUEVO, no.
  await assertProviderOwned(merchantId, data.providerId);

  return prisma.product.update({
    where: { id },
    data: patch,
  });
}


// 🛑 SCRUM-614 · AQUÍ VIVÍA `deleteProduct`, UN BORRADO FÍSICO. Se retira con su ruta.
//
// Se va la FUNCIÓN, no sólo la ruta, y es deliberado: un servicio de dominio sin llamadores pasa
// todos los tests, entra verde y desde fuera es indistinguible de una función entregada — así se
// cerraron en falso `cambiarFlagFiscal` y `borrarMerchant` (SCRUM-411). Dejar aquí un
// `prisma.product.delete` huérfano sería dejar el borrado a un `import` de distancia.
//
// Quien retire un producto usa `updateProduct` con `isActive: false`, que ya existía.
