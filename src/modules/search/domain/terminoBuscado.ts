// src/modules/search/domain/terminoBuscado.ts — SCRUM-2027
//
// LO QUE SE TECLEA EN EL BUSCADOR, leído como teléfono, como número de parte o como concepto.
import { Prisma } from '@prisma/client';
import { prisma } from '../../../core/db/prisma';

/**
 * Las formas de buscar lo tecleado en un teléfono: tal cual y, si son cifras con separadores, sin ellos
 * y con y sin el 34 delante. Los números se guardan como los deja `normalizePhone` (solo cifras), así
 * que «012 345 678» tal cual no casaba con nada.
 */
export function trozosDeTelefono(q: string): string[] {
  if (!/^[\d\s\-().+]+$/.test(q)) return [q];
  const cifras = q.replace(/\D/g, '').replace(/^00/, '');
  const sinPais = cifras.length === 11 && cifras.startsWith('34') ? cifras.slice(2) : '';
  return [...new Set([q, cifras, sinPais])].filter((t) => t !== ''); // un trozo vacío casaría con todos
}

/** El `OR` de un cliente por su teléfono fijo o su móvil. Lo usan el buscador y la lista de Clientes. */
export function porTelefono(q: string) {
  return trozosDeTelefono(q).flatMap((trozo) => [
    { phone: { contains: trozo, mode: 'insensitive' as const } },
    { mobile: { contains: trozo, mode: 'insensitive' as const } },
  ]);
}

/** «PT-020» → «-020», el final de «PT-2026-020». `null` si no es la forma corta de un número de parte. */
export function finDelNumeroDeParte(q: string): string | null {
  const m = /^pt[\s-]*(\d{1,6})$/i.exec(q);
  return m ? `-${String(Number(m[1])).padStart(3, '0')}` : null;
}

// Tope de la lista de ids que vuelve a Prisma (Postgres admite 32.767 parámetros). Los más recientes.
const MAX_IDS = 5000;

/**
 * Los conceptos viven en JSON y Prisma no sabe buscar texto dentro de una lista de objetos: se pregunta
 * con SQL. Se mira SOLO el texto de la línea, nunca el JSON entero: buscar «7731» no puede delatar un
 * precio. `strpos` y no `LIKE`: un «%» tecleado es un carácter, no un comodín.
 *
 * 🔴 Devuelven los del NEGOCIO, sin recorte de rol: quien los usa los cruza con su puerta (`AND`).
 */
export async function presupuestosPorConcepto(merchantId: number, q: string): Promise<number[]> {
  const texto = q.toLowerCase();
  const filas = await prisma.$queryRaw<{ id: number }[]>(
    Prisma.sql`SELECT d."id" FROM "quotes" d WHERE d."merchantId" = ${merchantId} AND EXISTS (
      SELECT 1 FROM (
        SELECT jsonb_path_query(d."lines", '$[*].concept') AS t
        UNION ALL SELECT jsonb_path_query(d."lines", '$[*].description')
        UNION ALL SELECT jsonb_path_query(d."tiers", '$[*].lines[*].concept')
        UNION ALL SELECT jsonb_path_query(d."tiers", '$[*].lines[*].description')
      ) x WHERE strpos(lower(x.t #>> '{}'), ${texto}) > 0
    ) ORDER BY d."id" DESC LIMIT ${MAX_IDS}`,
  );
  return filas.map((f) => f.id);
}

// Partes que se leen de una vez.
const TANDA_PARTES = 500;

/**
 * Lo mismo para los partes, sin SQL en crudo: SCRUM-1488 no deja que ninguna cadena de `src/` nombre su
 * tabla, tampoco para leer. Se leen por tandas, del más reciente al más antiguo, y se mira aquí el texto.
 */
export async function partesPorConcepto(merchantId: number, q: string): Promise<number[]> {
  const texto = q.toLowerCase();
  const encontrados: number[] = [];
  let antesDe: number | undefined; // sin valor en la primera tanda: Prisma no filtra por un `undefined`
  for (;;) {
    const tanda: { id: number; lineas: Prisma.JsonValue }[] = await prisma.parteTrabajo.findMany({
      where: { merchantId, id: { lt: antesDe } },
      select: { id: true, lineas: true },
      orderBy: { id: 'desc' },
      take: TANDA_PARTES,
    });
    for (const { id, lineas } of tanda) {
      if (!Array.isArray(lineas)) continue;
      const casa = lineas.some((l) => String((l as { descripcion?: unknown } | null)?.descripcion ?? '').toLowerCase().includes(texto));
      if (casa && encontrados.push(id) === MAX_IDS) return encontrados;
    }
    if (tanda.length < TANDA_PARTES) return encontrados;
    antesDe = tanda[tanda.length - 1].id;
  }
}
