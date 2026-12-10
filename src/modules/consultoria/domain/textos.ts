// src/modules/consultoria/domain/textos.ts — SCRUM-2003
//
// 🔴 PROPUESTA, SIN FIRMA. Estos dos literales son superficie pública (los puede enseñar la página de
// consultoría) y llevan firma NOMINAL del fundador (regla 39; orden del orquestador, 10-dic). Están
// aquí porque el trinquete de SCRUM-275 exige que toda respuesta de error pública lleve `message`, y
// viven en UN solo sitio para que la firma —o su corrección— sea un cambio de una línea.
//
// La rama NO se empuja sin esa firma: va con el GO nominal de la versión 1.9 (SCRUM-2002/2003).
export const TEXTOS_CONSULTORIA = {
  /** 400 / 413: el formulario llegó incompleto o con un dato que no vale. */
  invalida: 'Revisa el formulario: falta algún dato o no tiene el formato esperado.',
  /** 503: la solicitud era buena y no se ha podido guardar ni mandar. */
  noEntregada: 'No hemos podido recibir tu caso ahora mismo. Vuelve a intentarlo en unos minutos.',
} as const;
