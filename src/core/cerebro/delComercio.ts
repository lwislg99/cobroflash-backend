// src/core/cerebro/delComercio.ts — SCRUM-1925 (1.2·P4) · EL CEREBRO QUE LE TOCA A UN COMERCIO.
//
// Una sola función, para que quien pregunta «¿qué IA tiene este comercio?» (`GET /admin/ia/disponible`
// y, desde SCRUM-1951, `POST /admin/customers/import/analizar`) no elija adaptador por su cuenta: la
// única puerta sigue siendo `crearCerebro` (SCRUM-1924), y fuera de cerebro.ts solo se la llama desde
// AQUÍ (censo por AST en tests/scrum1951-puerta-unica-msmax.test.mjs).
//
// HOY devuelve «ninguno» para TODOS los comercios: de dónde sale la config en producción (variable,
// columna, flag) es la decisión pendiente D3, y un interruptor nuevo es cambio de máster (reglas 27
// y 30). Por eso no lee entorno ni base. Cuando D3 se firme, se cambia AQUÍ y en ningún otro sitio.
//
// La disponibilidad es de TAREAS, no de pantallas: ningún flag del comercio la enciende ni la apaga.
import { crearCerebro, type Cerebro } from './cerebro';

export function cerebroDelComercio(_merchantId: number): Cerebro {
  return crearCerebro();
}
