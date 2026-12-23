// SCRUM-1668b · la línea «IVA (21 %)» entre Base y Total del albarán VALORADO.
//
// Decisión del fundador: SCRUM-1656 c.24117, punto 3 (y antes SCRUM-1668 c.21895, punto 2). Sale en la
// página de firma y en el PDF, una por cada tipo de IVA del documento. Sigue sin ser una factura: ni
// serie fiscal ni QR, y la leyenda de importes orientativos se queda.
import { formatImporteEs, formatNumeroEs } from '../../../core/utils/utils';

export interface IvaDeUnTipo { tipo: number; cuota: number }

/** El renglón, uno solo para la página y para el papel: así no pueden decir dos cosas. */
export function textoIvaAlbaran(iva: IvaDeUnTipo): string {
  return `IVA (${formatNumeroEs(iva.tipo)} %): ${formatImporteEs(iva.cuota)} €`;
}

/**
 * ¿Este papel lleva la línea de IVA? El PDF se REGENERA cuando falta en disco (cada despliegue), así que
 * cambiar la plantilla sin más reescribiría lo ya firmado. Sin firmar: sí. Firmado: sólo si su sobre
 * dice que se firmó con ella (`papelConIva`, lo pone `buildFirmaEvidencia`). Los firmados antes no
 * tienen la marca y salen como salían. NUNCA se rellena a posteriori.
 */
export function papelConIva(a: { estado?: string | null; firmadoAt?: Date | null; evidenciaFirma?: unknown }): boolean {
  const firmado = a.estado === 'firmado' || a.firmadoAt != null || a.evidenciaFirma != null;
  return !firmado || (a.evidenciaFirma as { papelConIva?: unknown } | null | undefined)?.papelConIva === true;
}
