// src/modules/system/domain/importadorCatalogo/productos.ts — SCRUM-2050 (parte A)
//
// Qué es cada columna de una TARIFA y cómo se lee una fila como un producto del catálogo.
//
// `Product.price` es SIN IVA. Si el fichero trae el precio con el IVA dentro, la persona lo marca y dice
// qué tipo lleva: aquí no se supone ninguno (SCRUM-646). Por eso «PVP» no se decide solo: hay tarifas que
// lo usan con IVA y sin él, y equivocarse es un 21 % en cada presupuesto siguiente.
import { prisma } from '../../../../core/db/prisma';
import { createProduct, normalizeSearch } from '../../../products/domain/products.service';
import { normalizarCabecera } from '../importarClientes.service';
import { decimalDeLaColumna, leerImporte, type SignoDecimal } from './importeEs';
import type { PrecioEs } from './compararPrecios';
import type { Duda, Ficha } from './motor';

const ROLES = ['nombre', 'descripcion', 'precio', 'precio_con_iva', 'coste', 'referencia', 'ref_proveedor', 'unidad', 'activo'] as const;
export type RolProducto = (typeof ROLES)[number];
export type ProductoImportable = {
  name: string; description: string | null; price: number; cost: number | null;
  sku: string | null; supplierRef: string | null; unit: string | null; isActive: boolean;
};
/** `iva` en tanto por uno (0,21), solo si hay columna de precio con IVA. `decimal`, si la persona aclara «1.234». */
export type OpcionesDeTarifa = { iva: number | null; decimal: SignoDecimal | null };

/** Lo que cabe en la columna (`Decimal(12,2)`). */
export const IMPORTE_MAXIMO = 9_999_999_999.99;
/** Los mismos largos que el alta a mano (`textoOpcional` en `products.routes.ts`). */
const LARGO = { referencia: 60, ref_proveedor: 60, unidad: 40 } as const;
// SCRUM-2096 · «Sí» y «No» dicen lo que dice el TÍTULO de la columna; la palabra del estado, lo que dice ella.
const SI = new Set(['si', 's', 'true', 'verdadero', '1', 'x']);
const NO = new Set(['no', 'n', 'false', 'falso', '0']);
const ESTA_ACTIVO = new Set(['', 'activo', 'alta']);
const NO_ESTA_ACTIVO = new Set(['inactivo', 'baja', 'descatalogado', 'discontinuado', 'obsoleto']);
/** Títulos de la columna «activo» que la dicen AL REVÉS: un «Sí» debajo es que ya NO está a la venta. */
const AL_REVES = ['descatalogado', 'discontinuado', 'obsoleto', 'inactivo', 'baja', 'debaja', 'dadodebaja', 'fueradecatalogo'];

/** ¿Está activo? `null` si no se entiende. Debajo de un título al revés, «Sí» y «No» se dan la vuelta. */
function activoDe(valor: string, alReves: boolean): boolean | null {
  if (ESTA_ACTIVO.has(valor)) return true;
  if (NO_ESTA_ACTIVO.has(valor)) return false;
  if (!SI.has(valor) && !NO.has(valor)) return null;
  const si = SI.has(valor);
  return alReves ? !si : si;
}

const sinIva = (conIva: number, iva: number): number => Math.round((conIva / (1 + iva)) * 100) / 100;

/** El signo decimal de la tarifa. El fichero entero se escribe igual: el coste ayuda a entender el precio, y al revés. */
export const signoDeLaTarifa = (columna: (rol: RolProducto) => string[], decimal: SignoDecimal | null): SignoDecimal | null =>
  decimal ?? decimalDeLaColumna([...columna('precio'), ...columna('precio_con_iva'), ...columna('coste')]);

/** El precio de una fila, sin IVA, o por qué no se puede saber. Lo usan el alta y la actualización (SCRUM-2185). */
export function leerPrecio(
  celda: (rol: RolProducto) => string, signo: SignoDecimal | null, { iva }: OpcionesDeTarifa, dudas: Duda[],
): { precio: number } | { motivo: string } {
  const conIva = celda('precio_con_iva');
  const precio = conIva || celda('precio');
  const leido = leerImporte(precio, signo);
  // SCRUM-2050e · La pantalla pregunta por ESTE valor: va tal cual.
  if (!leido.ok && leido.motivo === 'dudoso') dudas.push({ motivo: 'precio_dudoso', valor: precio });
  if (!leido.ok) return { motivo: leido.motivo === 'vacio' ? 'sin_precio' : `precio_${leido.motivo}` };
  if (conIva && iva === null) return { motivo: 'falta_el_iva' };
  const price = conIva && iva !== null ? sinIva(leido.valor, iva) : leido.valor;
  if (price <= 0) return { motivo: 'precio_cero_o_negativo' };
  if (price > IMPORTE_MAXIMO) return { motivo: 'precio_demasiado_grande' };
  return { precio: price };
}

export function fichaDeProductos(opciones: OpcionesDeTarifa): Ficha<RolProducto, ProductoImportable> {
  return {
    roles: ROLES,
    titulos: {
      nombre: ['nombre', 'producto', 'articulo', 'servicio', 'concepto', 'denominacion', 'partida', 'material', 'name'],
      descripcion: ['descripcion', 'detalle', 'desc', 'observaciones', 'description'],
      // SCRUM-2096 · «Venta sin IVA» y «Venta con IVA», que es como lo escribe quien tiene coste y venta.
      precio: ['precio', 'preciosiniva', 'precioventa', 'preciodeventa', 'preciounitario', 'preciobase', 'base', 'tarifa', 'importe', 'price',
        'ventasiniva', 'precioventasiniva', 'preciodeventasiniva', 'pvpsiniva', 'preciounitariosiniva'],
      precio_con_iva: ['precioconiva', 'precioivaincluido', 'pvpconiva', 'pvpivaincluido', 'pvpivainc', 'precioivainc',
        'ventaconiva', 'ventaivaincluido', 'precioventaconiva', 'preciodeventaconiva', 'preciounitarioconiva'],
      coste: ['coste', 'costo', 'preciocoste', 'preciodecoste', 'preciocosto', 'preciocompra', 'preciodecompra', 'cost'],
      referencia: ['referencia', 'ref', 'codigo', 'cod', 'sku', 'codigoarticulo', 'codarticulo', 'refarticulo'],
      ref_proveedor: ['refproveedor', 'referenciaproveedor', 'codigoproveedor', 'referenciadelproveedor', 'reffabricante', 'referenciafabricante'],
      unidad: ['unidad', 'ud', 'uds', 'unidades', 'um', 'unidaddemedida', 'medida', 'unit'],
      activo: ['activo', 'isactive', 'enventa', ...AL_REVES],
    },
    preguntas: new Map(['pvp', 'preciopvp', 'precioventapublico'].map((t) => [t, 'precio_con_o_sin_iva'])),
    // Casi ninguna tarifa de proveedor trae «Nombre»: trae «Código · Descripción · Precio».
    // SCRUM-2096 · Con los dos precios a la vista, manda el que ya va sin IVA: es el que se guarda, sin suponer qué IVA
    // lleva el otro. Antes se quedaban los dos, y con los dos no entraba ninguna fila.
    ajustar: (roles) => (roles.includes('nombre') ? roles : roles.map((r) => (r === 'descripcion' ? 'nombre' : r)))
      .map((r) => (roles.includes('precio') && r === 'precio_con_iva' ? 'ignorar' : r)),
    basta: (roles) => roles.includes('nombre') && roles.includes('precio') !== roles.includes('precio_con_iva'),
    claves: (p) => [normalizeSearch(p.name)],
    // SCRUM-2099 · la misma lista que lee el dato: la vista previa lo dice con lo que de verdad se hace.
    alReves: (t) => AL_REVES.includes(t),
    lector: (columna, titulo) => {
      const alReves = AL_REVES.includes(titulo('activo'));
      const signo = signoDeLaTarifa(columna, opciones.decimal);
      return (celda) => {
        const dudas: Duda[] = [];
        const no = (motivo: string) => ({ motivo, dudas });
        const corto = (rol: keyof typeof LARGO): string | null => {
          const v = celda(rol);
          if (v.length <= LARGO[rol]) return v || null;
          dudas.push({ motivo: `${rol}_demasiado_larga`, valor: v });
          return null;
        };

        const name = celda('nombre');
        if (normalizarCabecera(name) === '') return no('sin_nombre');

        const leido = leerPrecio(celda, signo, opciones, dudas);
        if ('motivo' in leido) return no(leido.motivo);
        const price = leido.precio;

        let cost: number | null = null;
        const c = leerImporte(celda('coste'), signo);
        if (c.ok && c.valor >= 0 && c.valor <= IMPORTE_MAXIMO) {
          cost = c.valor;
          if (cost > price) dudas.push({ motivo: 'coste_mayor_que_el_precio', valor: celda('coste') });
        } else if (c.ok || c.motivo !== 'vacio') {
          dudas.push({ motivo: 'coste_no_se_entiende', valor: celda('coste') });
        }

        const activo = activoDe(normalizarCabecera(celda('activo')), alReves);
        if (activo === null) dudas.push({ motivo: 'activo_no_se_entiende', valor: celda('activo') });

        return {
          datos: {
            name, description: celda('descripcion') || null, price, cost,
            sku: corto('referencia'), supplierRef: corto('ref_proveedor'), unit: corto('unidad'),
            isActive: activo ?? true,
          },
          dudas,
        };
      };
    },
  };
}

/**
 * El alta de UN producto importado, por `createProduct` (el alta de siempre). Si el nombre ya está, se
 * SALTA y se dice: lo que la persona tiene en su catálogo no se pisa. El índice único
 * (`merchant_id`, `name_search`) cierra la carrera de dos importaciones a la vez.
 *
 * SCRUM-2185 · Si la persona ha dicho que el precio del archivo es lo que PAGA, uno nuevo no entra: no tiene precio
 * de venta, y guardarlo con el de compra lo pondría en cada presupuesto (SCRUM-1656 c.24451).
 */
export async function altaDeProducto(
  merchantId: number, p: ProductoImportable, precioEs: PrecioEs | null = null,
): Promise<'creada' | 'ya_existe' | 'sin_precio'> {
  const existe = await prisma.product.findFirst({ where: { merchantId, nameSearch: normalizeSearch(p.name) }, select: { id: true } });
  if (existe) return 'ya_existe';
  if (precioEs === 'coste') return 'sin_precio';
  try {
    await createProduct(merchantId, p);
    return 'creada';
  } catch (e) {
    if ((e as { code?: string })?.code === 'P2002') return 'ya_existe';
    throw e;
  }
}
