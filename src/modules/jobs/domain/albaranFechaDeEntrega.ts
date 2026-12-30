// SCRUM-1762bs · el papel del albarán dice UNA fecha de entrega.
//
// La cabecera pone «Entrega/ejecución» con `Albaran.fecha`, que nace con el momento del alta. Con el día de entrega
// escrito (`fechaEntrega`), el mismo papel decía dos días distintos: manda el escrito, y sin él se dice `fecha`.

type Firmable = { estado?: string | null; firmadoAt?: Date | null; evidenciaFirma?: unknown };

/**
 * El día de entrega que dice la cabecera, o null si dice `fecha`. La misma regla que `papelConIva` (`albaranIva.ts`):
 * el PDF firmado se rehace si falta en disco, así que sólo cambia si su sobre trae la marca (la pone
 * `buildFirmaEvidencia`, fuera del hash). Los firmados antes salen como salían. NUNCA se rellena a posteriori.
 */
export function diaDeEntregaEnCabecera(a: Firmable & { fechaEntrega?: Date | null }): Date | null {
  const firmado = a.estado === 'firmado' || a.firmadoAt != null || a.evidenciaFirma != null;
  const conUna = !firmado || (a.evidenciaFirma as { papelConUnaFechaDeEntrega?: unknown } | null | undefined)?.papelConUnaFechaDeEntrega === true;
  return conUna ? a.fechaEntrega ?? null : null;
}
