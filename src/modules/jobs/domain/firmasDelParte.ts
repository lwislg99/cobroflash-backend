// src/modules/jobs/domain/firmasDelParte.ts — SCRUM-1952 · LAS FIRMAS DEL PARTE, PARA VERLAS.
//
// Pedido del fundador (4-dic-2026): «¿no estaría bien que en el parte se vea la firma, o haya forma de
// ver la firma, o verlo rollo en un PDF de firma?». Medido (docs/master/SCRUM-1952.md ①): el trazo SÍ
// se guarda desde SCRUM-653 (`signatureUrl` / `signatureTecnicoUrl`, data-URI), pero no viajaba.
//
// Una sola lectura de «qué firmó quién y cuándo» para los DOS sitios que la enseñan —la ficha del parte
// (`GET /admin/partes/:id`) y su PDF (`partePdf.service.ts`)—: dos copias de la misma regla acaban
// diciendo cosas distintas sobre el mismo papel.
//
// 🔴 SÓLO LEE. El sello (`contenidoHash`) no se calcula ni se toca aquí, y el parte firmado no cambia.
import { etiquetaCalidad } from './albaranFirmante';
import { llevaMarcadorPendiente } from '../../../core/documentos/sinMarcadorPendiente';

export interface FirmaParaVer {
  /** El data-URI del trazo, SÓLO si es una imagen PNG/JPEG en base64; si no, `null` (ver `trazoQueSePuedePintar`). */
  trazo: string | null;
  nombre: string | null;
  /** La etiqueta de «en calidad de» (sólo la del cliente); `null` si no se pidió o no es una de las conocidas. */
  calidad: string | null;
  /** «4 de diciembre de 2026», en la zona del negocio. */
  fecha: string;
  /** «10:32», en la zona del negocio. */
  hora: string;
  /** El instante, ISO. */
  at: string;
}

export interface FirmasParaVer {
  cliente: FirmaParaVer | null;
  tecnico: FirmaParaVer | null;
}

// Lo mismo que aceptan las dos rutas de firma (`partes.routes.ts`: `^data:image/(png|jpeg);base64,`),
// y además el resto entero en base64: el valor acaba en el `src` de una imagen, y una comilla o un
// espacio colado ahí sería marcado, no un trazo.
const RE_TRAZO = /^data:image\/(png|jpeg);base64,[A-Za-z0-9+/]+={0,2}$/;

export function trazoQueSePuedePintar(valor: unknown): string | null {
  if (typeof valor !== 'string') return null;
  return RE_TRAZO.test(valor) ? valor : null;
}

/** La fecha y la hora de un instante de firma, en la zona del negocio (`zonaDelMerchant`). */
export function fechaYHoraDeFirma(instante: Date | string, zona: string): { fecha: string; hora: string } {
  const d = new Date(instante);
  const fecha = d.toLocaleDateString('es-ES', { timeZone: zona, day: 'numeric', month: 'long', year: 'numeric' });
  const hora = d.toLocaleTimeString('es-ES', { timeZone: zona, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
  return { fecha, hora };
}

function calidadParaVer(valor: unknown): string | null {
  const etiqueta = etiquetaCalidad(typeof valor === 'string' ? valor : null);
  // Un id que no es de los seis devuelve el marcador: en pantalla se calla, no se enseña «[PENDIENTE…]».
  if (!etiqueta || llevaMarcadorPendiente(etiqueta)) return null;
  return etiqueta;
}

function firma(at: unknown, trazo: unknown, nombre: unknown, calidad: string | null, zona: string): FirmaParaVer | null {
  if (at === null || at === undefined) return null;
  const instante = new Date(at as any);
  if (Number.isNaN(instante.getTime())) return null;
  return {
    trazo: trazoQueSePuedePintar(trazo),
    nombre: typeof nombre === 'string' && nombre.trim() ? nombre : null,
    calidad,
    ...fechaYHoraDeFirma(instante, zona),
    at: instante.toISOString(),
  };
}

/**
 * Las dos firmas del parte, tal y como se enseñan. Una ranura sin firmar es `null` —aunque la fila
 * conservara un trazo— porque lo que dice si se firmó es la FECHA, como en `firmoElCliente`.
 * Los partes firmados antes de SCRUM-653 tienen fecha y nombre y no trazo: salen con `trazo: null`.
 */
export function firmasParaVer(parte: any, zona: string): FirmasParaVer {
  return {
    cliente: firma(parte?.firmadoAt, parte?.signatureUrl, parte?.firmadoPorNombre, calidadParaVer(parte?.firmadoPorCalidad), zona),
    // El técnico no firma «en calidad de» (SCRUM-653, `schema.prisma`): no hay ranura que leer.
    tecnico: firma(parte?.firmadoTecnicoAt, parte?.signatureTecnicoUrl, parte?.firmadoTecnicoNombre, null, zona),
  };
}
