// src/modules/consultoria/domain/textos.ts — SCRUM-2003
//
// 🔴 FIRMADOS, LITERALES. Superficie pública (los puede enseñar la página de consultoría): firma
// NOMINAL del fundador (regla 39) el 10-dic-2026 a las 17:56:25Z, «firmo las 4 tal cual» — panel
// local, item `textos-formulario-consultoria`; transcrita en SCRUM-2003 c.23348 (textos 1 y 2; el 3 y
// el 4 son de la pantalla, S2). No se cambia una letra sin otra firma. Están aquí porque el trinquete
// de SCRUM-275 exige que toda respuesta de error pública lleve `message`, y viven en UN solo sitio.
export const TEXTOS_CONSULTORIA = {
  /** 400 / 413: el formulario llegó incompleto o con un dato que no vale. */
  invalida: 'Revisa el formulario: falta algún dato o no tiene el formato esperado.',
  /** 503: la solicitud era buena y no se ha podido guardar ni mandar. */
  noEntregada: 'No hemos podido recibir tu caso ahora mismo. Vuelve a intentarlo en unos minutos.',
} as const;
