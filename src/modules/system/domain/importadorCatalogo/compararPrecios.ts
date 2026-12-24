// src/modules/system/domain/importadorCatalogo/compararPrecios.ts — SCRUM-2185
//
// Al volver a importar una tarifa: qué productos del catálogo casan con el archivo y qué precio y qué coste
// quedarían. NO ESCRIBE NADA: lo que cambia lo marca la persona y lo hace `actualizarPrecios.ts`.
//
// Ante la duda no se propone el cambio y se dice el motivo (SCRUM-2185 c.24443): dos productos que encajan, o
// dos filas del archivo que van al mismo. Los motivos y los avisos son CÓDIGOS; los textos los pone la pantalla.
import { normalizeSearch } from '../../../products/domain/products.service';
import { normalizarCabecera } from '../importarClientes.service';
import { leerImporte } from './importeEs';
import type { Duda, Ficha, Plan } from './motor';
import { fichaDeProductos, IMPORTE_MAXIMO, leerPrecio, signoDeLaTarifa, type OpcionesDeTarifa, type RolProducto } from './productos';

/** Qué es la columna «Precio» del archivo: lo que el profesional paga o lo que cobra. Lo dice la persona. */
export type PrecioEs = 'coste' | 'venta';
/** Lo contestado en el cuerpo de la petición: `null` si no ha contestado, `undefined` si no es una respuesta. */
export function leerPrecioEs(body: unknown): PrecioEs | null | undefined {
  const v = (body as { precioEs?: unknown } | null | undefined)?.precioEs ?? null;
  return v === null || v === 'coste' || v === 'venta' ? v : undefined;
}
export type Importes = { precio: number; coste: number | null };
/** Una fila de la tarifa para actualizar. `null` en un importe es «el archivo no lo dice»: no borra nada. */
export type FilaDeTarifa = { name: string; sku: string | null; supplierRef: string | null; precio: number | null; coste: number | null };
export type ProductoDelCatalogo = {
  id: number; name: string; sku: string | null; supplierRef: string | null; price: unknown; cost: unknown;
};
export type Aviso = 'cambio_grande' | 'bajo_coste' | 'nombre_distinto';
export type Propuesta = {
  id: number; fila: number; nombre: string; nombreEnArchivo: string;
  antes: Importes; despues: Importes; avisos: Aviso[]; dudas: Duda[];
};
export type Comparacion = {
  /** ¿Hay que preguntar qué es el precio? Solo si el archivo trae una columna de precio. */
  preguntaPrecio: boolean;
  precioEs: PrecioEs | null;
  /** Productos del catálogo que casan con UNA fila, cambien o no. */
  emparejados: number;
  productos: Propuesta[];
  noTocados: { fila: number; nombre: string; motivo: 'varios_candidatos' | 'repetido_en_el_fichero' }[];
  sinCambios: number;
  nuevos: number;
  /**
   * Las filas del archivo que ya están en el catálogo, también las dudosas. El alta solo mira el nombre: sin quitarlas
   * (`excluidas`), un producto con el mismo código y el nombre retocado entraría repetido.
   */
  filasQueYaEstan: number[];
};

/**
 * La ficha de la tarifa leída para ACTUALIZAR: las mismas columnas y títulos que al importar, pero basta con el
 * nombre y algún importe (el alta sigue exigiendo el precio de venta).
 */
export function fichaDeActualizacion(opciones: OpcionesDeTarifa): Ficha<RolProducto, FilaDeTarifa> {
  return {
    ...fichaDeProductos(opciones),
    basta: (roles) => roles.includes('nombre')
      && !(roles.includes('precio') && roles.includes('precio_con_iva'))
      && (['precio', 'precio_con_iva', 'coste'] as const).some((r) => roles.includes(r)),
    // Las filas repetidas se miran por el PRODUCTO al que van, no por su nombre: ver `compararConCatalogo`.
    claves: () => [],
    lector: (columna) => {
      const signo = signoDeLaTarifa(columna, opciones.decimal);
      return (celda) => {
        const dudas: Duda[] = [];
        const no = (motivo: string) => ({ motivo, dudas });
        const name = celda('nombre');
        if (normalizarCabecera(name) === '') return no('sin_nombre');

        const p = leerPrecio(celda, signo, opciones, dudas);
        if ('motivo' in p && p.motivo !== 'sin_precio') return no(p.motivo);
        const precio = 'precio' in p ? p.precio : null;

        const c = leerImporte(celda('coste'), signo);
        const coste = c.ok && c.valor >= 0 && c.valor <= IMPORTE_MAXIMO ? c.valor : null;
        if (coste === null && (c.ok || c.motivo !== 'vacio')) dudas.push({ motivo: 'coste_no_se_entiende', valor: celda('coste') });
        return { datos: { name, sku: celda('referencia') || null, supplierRef: celda('ref_proveedor') || null, precio, coste }, dudas };
      };
    },
  };
}

/** Un código, sin contar mayúsculas ni espacios. El guion y el punto SÍ cuentan: «G-01» no es «G01». */
const codigo = (s: string | null): string => [...String(s ?? '').toLowerCase()].filter((c) => c.trim() !== '').join('');

const centimos = (v: number): number => Math.round(v * 100);
const importesDe = (p: { price: unknown; cost: unknown }): Importes => ({
  precio: Number(p.price), coste: p.cost === null || p.cost === undefined ? null : Number(p.cost),
});
export const mismosImportes = (a: Importes, b: Importes): boolean =>
  centimos(a.precio) === centimos(b.precio)
  && (a.coste === null || b.coste === null ? a.coste === b.coste : centimos(a.coste) === centimos(b.coste));

function indice(catalogo: readonly ProductoDelCatalogo[], clave: (p: ProductoDelCatalogo) => string): (k: string) => ProductoDelCatalogo[] {
  const m = new Map<string, ProductoDelCatalogo[]>();
  for (const p of catalogo) {
    const k = clave(p);
    if (k !== '') m.set(k, [...(m.get(k) ?? []), p]);
  }
  return (k) => m.get(k) ?? [];
}

/** Más de la mitad, por arriba o por abajo. De un importe que no había no se puede decir. */
const cambiaMucho = (antes: number | null, despues: number | null): boolean =>
  antes !== null && despues !== null && Math.abs(centimos(despues) - centimos(antes)) * 2 > centimos(antes);

function avisosDe(antes: Importes, despues: Importes, distinto: boolean): Aviso[] {
  const avisos: Aviso[] = [];
  if (cambiaMucho(antes.precio, despues.precio) || cambiaMucho(antes.coste, despues.coste)) avisos.push('cambio_grande');
  if (despues.coste !== null && centimos(despues.precio) < centimos(despues.coste)) avisos.push('bajo_coste');
  if (distinto) avisos.push('nombre_distinto');
  return avisos;
}

/** El catálogo del negocio frente a la tarifa leída. `precioEs`, lo que ha contestado la persona (o nada). */
export function compararConCatalogo(
  plan: Plan<RolProducto, FilaDeTarifa>, catalogo: readonly ProductoDelCatalogo[], precioEs: PrecioEs | null,
): Comparacion {
  const porCodigo = indice(catalogo, (p) => codigo(p.sku));
  const porReferencia = indice(catalogo, (p) => codigo(p.supplierRef));
  const porNombre = indice(catalogo, (p) => normalizeSearch(p.name));
  const hay = (rol: RolProducto) => plan.mapeo.columnas.includes(rol);
  const preguntaPrecio = hay('precio') || hay('precio_con_iva');
  const falta = preguntaPrecio && precioEs === null;
  // Con una columna «Coste» en el archivo, el coste es ése: el precio que se paga no lo pisa.
  const costeDelPrecio = precioEs === 'coste' && !hay('coste');

  const noTocados: Comparacion['noTocados'] = [];
  const casan: { fila: number; datos: FilaDeTarifa; dudas: Duda[]; producto: ProductoDelCatalogo }[] = [];
  const veces = new Map<number, number>();
  const filasQueYaEstan: number[] = [];
  let nuevos = 0;
  for (const f of plan.filas) {
    if (f.estado !== 'importar' || f.datos === null) continue;
    const d = f.datos;
    const candidatos = new Map([
      ...porCodigo(codigo(d.sku)), ...porReferencia(codigo(d.supplierRef)), ...porNombre(normalizeSearch(d.name)),
    ].map((p) => [p.id, p] as const));
    if (candidatos.size === 0) { nuevos++; continue; }
    filasQueYaEstan.push(f.fila);
    // El código lleva a uno y el nombre a otro, o dos productos comparten código: no se elige.
    if (candidatos.size > 1) {
      noTocados.push({ fila: f.fila, nombre: d.name, motivo: 'varios_candidatos' });
      continue;
    }
    const [producto] = candidatos.values();
    veces.set(producto.id, (veces.get(producto.id) ?? 0) + 1);
    casan.push({ fila: f.fila, datos: d, dudas: f.dudas, producto });
  }

  const productos: Propuesta[] = [];
  let emparejados = 0;
  let sinCambios = 0;
  for (const c of casan) {
    if ((veces.get(c.producto.id) ?? 0) > 1) {
      noTocados.push({ fila: c.fila, nombre: c.datos.name, motivo: 'repetido_en_el_fichero' });
      continue;
    }
    emparejados++;
    if (falta) continue;
    const antes = importesDe(c.producto);
    const despues: Importes = {
      precio: (precioEs === 'venta' ? c.datos.precio : null) ?? antes.precio,
      coste: (costeDelPrecio ? c.datos.precio : c.datos.coste) ?? antes.coste,
    };
    if (mismosImportes(antes, despues)) { sinCambios++; continue; }
    const distinto = normalizeSearch(c.producto.name) !== normalizeSearch(c.datos.name);
    productos.push({
      id: c.producto.id, fila: c.fila, nombre: c.producto.name, nombreEnArchivo: c.datos.name,
      antes, despues, avisos: avisosDe(antes, despues, distinto), dudas: c.dudas,
    });
  }
  noTocados.sort((a, b) => a.fila - b.fila);
  return { preguntaPrecio, precioEs: preguntaPrecio ? precioEs : null, emparejados, productos, noTocados, sinCambios, nuevos, filasQueYaEstan };
}
