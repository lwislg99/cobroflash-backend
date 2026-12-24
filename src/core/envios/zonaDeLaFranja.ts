// src/core/envios/zonaDeLaFranja.ts — SCRUM-2051
//
// LA ZONA EN LA QUE SE CUENTA LA FRANJA DE J6 («automatismos 09:00-21:00 hora del merchant», regla
// 28): decide CUÁNDO puede salir un envío automático, nunca qué sale ni a quién. El mismo criterio lo usa
// `core/zonaAlPintar.ts` (SCRUM-2187) para pintar fechas y horas; para decidir otra cosa, no.
//
// El hueco: `zonaDelMerchant` cae a UTC cuando el negocio no tiene zona guardada (decisión A del
// fundador, 2-sep-2026, y se queda así: la usan el calendario fiscal y el sello). Para la franja eso
// deja a un negocio de España sin zona con la franja en 10:00-22:00 en invierno y 11:00-23:00 en
// verano. Medido en el banco de `tests/scrum2051-franja-sin-zona.test.mjs`: a las 21:30 de Madrid
// en diciembre el recordatorio SALÍA.
//
// Decisión del orquestador (16-dic-2026, encargo de SCRUM-2051):
//   · zona guardada y válida  → esa, como hasta hoy;
//   · sin zona y país `ES`    → `Europe/Madrid`, AL LEER: no se escribe nada en la base;
//   · sin zona y sin país `ES` → lo de hoy (`zonaDelMerchant`, o sea UTC).
//
// ⚠️ LÍMITE REGISTRADO, no adivinado: un negocio CANARIO sin zona cae a la península. Con la franja
// de Madrid, en Canarias puede salir a las 08:00 de su reloj (una hora antes). No se deduce Canarias
// de ningún otro dato: la zona la escribe el alta desde la provincia (`zonaDeAlta`, SCRUM-1522e), y
// un negocio sin zona es anterior a ella.
//
// 🔴 Por qué un módulo aparte y NO cambiar `ZONA_POR_DEFECTO`: esa constante la leen el sello de la
// factura, el año de la serie y los plazos. Cambiarla movería el camino de emisión (regla 40). La
// franja es de J6 y su decisión vive aquí; todos los `isQuietHours` de `src/` la piden a esta
// función (lo censa `tests/scrum2051-franja-sin-zona.test.mjs`).

import { zonaDelMerchant, zonaValida } from '../zonaDelMerchant';

/** La zona peninsular: la que se supone a un negocio de España que no ha guardado la suya. */
export const ZONA_DE_LA_FRANJA_EN_ES = 'Europe/Madrid';

export function zonaDeLaFranja(
  merchant: { timezone?: string | null; country?: string | null } | null | undefined,
): string {
  const declarada = typeof merchant?.timezone === 'string' ? merchant.timezone.trim() : '';
  if (declarada !== '' && zonaValida(declarada)) return declarada;
  if (String(merchant?.country ?? '').trim().toUpperCase() === 'ES') return ZONA_DE_LA_FRANJA_EN_ES;
  return zonaDelMerchant(merchant);
}
