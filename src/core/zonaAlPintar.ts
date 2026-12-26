// src/core/zonaAlPintar.ts — SCRUM-2187
//
// LA ZONA CON LA QUE SE PINTA una fecha o una hora ya guardada: la guardada del negocio; sin ella, Madrid si
// es de España; y si no, lo de siempre (UTC). Es el criterio de `zonaDeLaFranja` (SCRUM-2051), no una copia:
// el límite de Canarias sin zona guardada está escrito allí y vale igual aquí.
//
// 🔴 SÓLO PARA PINTAR. Lo que DECIDE con la zona —el número, la serie, el año, el mes de una recapitulativa, la
// fecha de un cobro, el libro, el sello— sigue en `zonaDelMerchant` y no puede venir aquí (regla 40). Y si un
// valor se guardó leyendo la hora de la pared, se pinta con la zona con la que se guardó (lo escrito a mano en los tramos del parte).
import { zonaDeLaFranja } from './envios/zonaDeLaFranja';

export function zonaAlPintar(
  merchant: { timezone?: string | null; country?: string | null } | null | undefined,
): string {
  return zonaDeLaFranja(merchant);
}
