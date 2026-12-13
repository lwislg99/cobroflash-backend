// src/modules/quotes/domain/nombreQueFirma.ts — SCRUM-2049 (D6)
//
// El nombre del negocio en los WhatsApp del presupuesto: el primer envío y su recordatorio. Vive en un
// solo sitio porque eran dos copias que ya habían divergido (una decía la razón social y la otra el
// nombre comercial). Fundador, tarjeta `go-push-2049`, 2026-12-13T13:48:17Z: firma el NOMBRE COMERCIAL.
// Sin él, la razón social.
//
// ⛔ No es para documentos: en el PDF y en los libros manda la razón social.
export function nombreQueFirma(negocio: { name?: string | null; legalName?: string | null } | null | undefined): string {
  return negocio?.name?.trim() || negocio?.legalName?.trim() || 'Tu proveedor';
}
