// src/modules/fiscal/verifactu/sif.candado.ts — SCRUM-2192 · SIF-1 · S1-D · P2.
//
// EL CANDADO DE «SOLO PRUEBAS». `validarEndpoint` acepta cualquier `https:`: con el envío
// construido, bastaría cambiar una variable del servicio para presentar registros de verdad. Aquí la
// lista es CERRADA y está en el código. Ampliarla es una decisión del fundador, no una configuración.

import { leerEndpointDeConfiguracion, type EndpointLeido } from './sif.client';

/**
 * El entorno de PRUEBAS de la AEAT (`docs/SIF_SPEC_NOTES.md`): con certificado de persona o de
 * representante, y con sello de entidad. Ninguna dirección del servicio real va aquí.
 */
export const DIRECCIONES_DE_PRUEBAS: readonly string[] = [
  'https://prewww1.aeat.es/wlpl/TIKE-CONT/ws/SistemaFacturacion/VerifactuSOAP',
  'https://prewww10.aeat.es/wlpl/TIKE-CONT/ws/SistemaFacturacion/VerifactuSOAP',
];

/** La propia máquina: el servidor falso de los tests. De ahí no sale nada. */
const LOOPBACK = new Set(['127.0.0.1', 'localhost', '[::1]']);

export function leerEndpointDePruebas(env: NodeJS.ProcessEnv = process.env): EndpointLeido {
  const leido = leerEndpointDeConfiguracion(env);
  if (!leido.ok) return leido;
  if (LOOPBACK.has(leido.url.hostname) || DIRECCIONES_DE_PRUEBAS.includes(leido.url.href)) return leido;
  return { ok: false, motivo: 'endpoint_fuera_de_pruebas' };
}
