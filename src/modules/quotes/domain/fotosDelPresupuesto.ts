// src/modules/quotes/domain/fotosDelPresupuesto.ts — SCRUM-1981 (a) · FOTOS EN EL PRESUPUESTO.
//
// Literal del fundador (8-dic): «otra cosa que no tenemos es poder añadir fotos a una factura o a un
// presupuesto». MEDIDO: `attachments` es polimórfico (`entityType` + `entityId`), así que colgar una foto
// del PRESUPUESTO es `entityType: 'quote'`, sin ALTER. Mismo camino que el parte y el trabajo (SCRUM-1938 /
// 1974): el cuerpo se valida con `fotoDelCuerpo`, la repetida no consume plaza (`fotoYaSubida`) y se sirve
// por `GET /admin/attachments/:id`.
//
// 🔴 ACEPTADO = CONGELADO (ticket, ③): las fotos de un presupuesto aceptado se quedan con él. El servidor
// cierra con 409 sin frase: la pantalla no ofrece el botón (un botón cuya única respuesta es un error no se
// pinta), así que nadie la leería y no se escribe texto que no se firma.
//
// ⚠️ Las fotos NO entran en el PDF del presupuesto ni en lo que ve el cliente: eso es el resto (c) del ticket,
// que es forma que ve el cliente y espera al fundador.

/** El del parte y el albarán (`FOTOS_MAX_POR_PARTE`). */
export const FOTOS_MAX_POR_PRESUPUESTO = 10;

export const MENSAJES_FOTOS_DEL_PRESUPUESTO = {
  // LITERAL (la frase firmada entera); que el número case con el tope lo fija el test de SCRUM-1981.
  tope: 'Máximo 10 fotos por presupuesto.', // APROBADO por el orquestador por delegación del fundador el 9-dic-2026 (SCRUM-1656 comentario 23308)
} as const;

/** ¿Admite fotos nuevas (o quitar las que tiene)? Todo menos el aceptado, que se congela (ticket, ③). */
export function presupuestoAdmiteFotos(status: string | null | undefined): boolean {
  return status !== 'accepted';
}
