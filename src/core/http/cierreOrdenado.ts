// src/core/http/cierreOrdenado.ts — SCRUM-2073 (S1) · el servidor se cierra EN ORDEN al recibir SIGTERM
//
// Medido por S5 (SCRUM-2053, 15-dic 13:40Z): en 6 de 6 despliegues una petición a yaqu.app se quedaba colgada al
// cambiar de commit, y en uno salió un 502. `src/index.ts` arrancaba con `app.listen` y en `src/` no había ningún
// manejador de SIGTERM: Railway le pide al proceso viejo que se vaya, y se iba con lo que tuviera en vuelo.
//
// Al recibir SIGTERM (o SIGINT), UNA vez:
//   1 · `server.close()`: deja de aceptar conexiones nuevas; las peticiones EN VUELO siguen hasta terminar.
//   2 · `closeIdleConnections()`: las conexiones keep-alive ociosas se cierran ya (si no, retendrían el cierre).
//   3 · TOPE: si al cabo de `topeMs` algo sigue abierto, `closeAllConnections()` lo corta. Un cliente colgado no
//       retiene el proceso hasta que llegue el SIGKILL.
//   4 · `alCerrar`, en orden y aunque uno falle (los crons, Prisma): lo que no se cierre aquí se corta a medias.
//   5 · sale: 0 si drenó entero, 1 si tuvo que cortar al tope.
//
// ⚠️ Lo que esto NO arregla: si Railway manda SIGKILL antes de que acabe el drenaje, o enruta tráfico al proceso viejo
// después de la señal, eso es configuración de Railway (healthcheck, solapamiento, segundos de drenaje) y es del
// fundador, no de este código (SCRUM-2073, «Aparte»). El tope de aquí debe quedar POR DEBAJO de esos segundos.
import type { Server } from 'node:http';

/** El tope por defecto para drenar. MI LECTURA, no medida: por debajo de lo que Railway deje entre SIGTERM y SIGKILL. */
export const TOPE_DRENAJE_MS = 10_000;

export interface OpcionesCierreOrdenado {
  server: Server;
  /** Lo que se cierra después del servidor, en orden (parar los crons, desconectar Prisma). */
  alCerrar?: Array<() => unknown>;
  topeMs?: number;
  /** Inyectables para medir sin matar al proceso de los tests. */
  salir?: (codigo: number) => void;
  log?: (linea: string) => void;
  proceso?: { on(senal: string, oyente: () => void): unknown };
  senales?: string[];
}

export function instalarCierreOrdenado(o: OpcionesCierreOrdenado): { cerrar: (motivo: string) => Promise<number> } {
  const { server } = o;
  const alCerrar = o.alCerrar ?? [];
  const topeMs = o.topeMs ?? TOPE_DRENAJE_MS;
  const salir = o.salir ?? ((codigo: number) => process.exit(codigo));
  const log = o.log ?? ((l: string) => console.log(l));
  const proceso = o.proceso ?? process;
  const senales = o.senales ?? ['SIGTERM', 'SIGINT'];

  let enCurso: Promise<number> | null = null;
  const cerrar = (motivo: string): Promise<number> => (enCurso ??= (async () => {
    log(`[cierre] ${motivo}: no entran conexiones nuevas; se drenan las abiertas (tope ${topeMs} ms)`);
    let forzado = false;
    const cerrado = new Promise<void>((ok) => { server.close(() => ok()); });
    server.closeIdleConnections();
    const tope = setTimeout(() => {
      forzado = true;
      log('[cierre] tope alcanzado: se cortan las conexiones que quedan');
      server.closeAllConnections();
    }, topeMs);
    tope.unref();
    await cerrado;
    clearTimeout(tope);
    for (const paso of alCerrar) {
      try { await paso(); } catch (e) { log(`[cierre] un paso de alCerrar falló: ${e instanceof Error ? e.message : String(e)}`); }
    }
    const codigo = forzado ? 1 : 0;
    log(`[cierre] hecho${forzado ? ', cortando al tope' : ''} · sale ${codigo}`);
    salir(codigo);
    return codigo;
  })());

  for (const senal of senales) proceso.on(senal, () => { void cerrar(senal); });
  return { cerrar };
}
