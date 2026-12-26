// src/core/contacto/nombreQueFirma.ts — SCRUM-2049 (D6 y D7)
//
// El nombre del negocio en los WhatsApp del presupuesto y de la factura: el envío y sus recordatorios. En un
// solo sitio porque eran dos copias que ya habían divergido (una decía la razón social y la otra el
// nombre comercial). Fundador, tarjeta `go-push-2049`, 2026-12-13T13:48:17Z: firma el NOMBRE COMERCIAL.
// Sin él, la razón social; sin ninguno, `sinNombre`, el texto que ya decía cada mensaje.
//
// SCRUM-2046d (c.23867): también es el nombre del propietario en el Historial del trabajo y en la actividad
// del equipo, que tienen que decir el mismo.
//
// ⛔ No es para documentos: en el PDF y en los libros manda la razón social.
export function nombreQueFirma(
  negocio: { name?: string | null; legalName?: string | null } | null | undefined,
  sinNombre = 'Tu proveedor',
): string {
  return negocio?.name?.trim() || negocio?.legalName?.trim() || sinNombre;
}
