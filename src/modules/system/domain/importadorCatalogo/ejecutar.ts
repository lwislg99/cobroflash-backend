// src/modules/system/domain/importadorCatalogo/ejecutar.ts — SCRUM-2050 (parte A)
//
// EJECUTAR UN PLAN de productos o de proveedores: crea las filas `importar` y devuelve un recuento que
// CUADRA con la entrada, con la misma forma que el de clientes. Un alta que falla se rechaza con
// `error_al_guardar` y no tumba las demás; repetir el mismo plan no duplica: lo ya creado sale `ya_existe`.
//
// ⚠️ SIN DESHACER: `products` y `providers` no guardan de qué importación vienen, así que `lote` es
// siempre `null`. Por eso la vista previa es obligatoria (la ruta exige la huella del fichero).
import type { EstadoEjecucion, FilaEjecutada, ResultadoEjecucion } from '../importadorClientes/ejecutar';
import { seCuenta, type Plan } from './motor';

export async function ejecutarCatalogo<R extends string, D>(
  plan: Plan<R, D>, alta: (datos: D) => Promise<'creada' | 'ya_existe' | 'sin_precio'>,
): Promise<ResultadoEjecucion> {
  const filas: FilaEjecutada[] = [];
  for (const f of plan.filas) {
    if (f.estado !== 'importar' || f.datos === null) {
      filas.push({ fila: f.fila, estado: f.estado === 'rechazada' ? 'rechazada' : 'ignorada', motivo: f.motivo });
      continue;
    }
    try {
      const r = await alta(f.datos);
      if (r === 'sin_precio') filas.push({ fila: f.fila, estado: 'rechazada', motivo: r }); // SCRUM-2185
      else filas.push(r === 'creada' ? { fila: f.fila, estado: 'creada', motivo: null } : { fila: f.fila, estado: 'ignorada', motivo: 'ya_existe' });
    } catch (e) {
      // Sin datos de la fila en el log: solo su número y el error.
      console.error(`[importador de catálogo] fila ${f.fila}:`, (e as { code?: string })?.code ?? (e as Error)?.name ?? typeof e);
      filas.push({ fila: f.fila, estado: 'rechazada', motivo: 'error_al_guardar' });
    }
  }
  const contadas = filas.filter(seCuenta);
  const n = (e: EstadoEjecucion) => contadas.filter((x) => x.estado === e).length;
  const recuento = { entrada: plan.recuento.entrada, creadas: n('creada'), rechazadas: n('rechazada'), ignoradas: n('ignorada') };
  if (contadas.length !== recuento.entrada) throw new Error('recuento_descuadrado: la ejecución no cuadra con la entrada');
  const porMotivo: Record<string, number> = {};
  for (const x of filas) if (x.motivo) porMotivo[x.motivo] = (porMotivo[x.motivo] ?? 0) + 1;
  return { recuento, porMotivo, filas, lote: null };
}
