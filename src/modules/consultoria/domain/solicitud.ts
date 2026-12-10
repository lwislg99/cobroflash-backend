// src/modules/consultoria/domain/solicitud.ts — SCRUM-2003
//
// QUÉ SE ACEPTA DEL FORMULARIO DE yaqu.app/consultoria/, Y NADA MÁS.
//
// Puro: sin red, sin base, sin log. Lo que entra es un visitante ANÓNIMO de una página pública, así
// que la validación es una lista CERRADA: cinco campos con tope, el campo trampa, y cualquier otra
// clave es un 400 (`desconocido`). Lo que sale es exactamente lo que se entrega — ni un campo más.
//
// 🔴 Nada de este fichero escribe en el log, y el router tampoco: son datos personales de alguien
// que todavía no es cliente (orden de SCRUM-2003). Los errores dicen QUÉ CAMPO y POR QUÉ, nunca el
// valor.

/** Los tramos del selector «Personas» de la página. Lista cerrada: otro valor es un 400. */
const PERSONAS_ADMITIDAS = ['1-5', '6-20', '21-50', 'Más de 50'] as const;

/**
 * El campo trampa. Va OCULTO en la página: una persona no lo ve y lo deja vacío; un robot que
 * rellena todo, no. El nombre parece un campo legítimo a propósito.
 */
const CAMPO_TRAMPA = 'web';

/** Topes en caracteres (tras recortar). No son reglas de negocio: es no aceptar campos sin fondo. */
const TOPES = {
  nombre: { min: 2, max: 80 },
  empresa: { min: 2, max: 120 },
  contacto: { min: 5, max: 120 },
  texto: { max: 2000 },
} as const;

export interface SolicitudConsultoria {
  nombre: string;
  empresa: string;
  /** Teléfono o correo, tal como lo escribió (recortado). */
  contacto: string;
  personas: (typeof PERSONAS_ADMITIDAS)[number];
  /** Opcional en la página: `null` si no escribió nada. */
  texto: string | null;
}

type MotivoInvalido = 'falta' | 'formato' | 'corto' | 'largo' | 'desconocido' | 'cuerpo';

type Validacion =
  | { ok: true; datos: SolicitudConsultoria }
  | { ok: false; campo: string | null; motivo: MotivoInvalido };

const CLAVES = new Set(['nombre', 'empresa', 'contacto', 'personas', 'texto', CAMPO_TRAMPA]);

// Una línea: ni controles C0/C1, ni DEL, ni saltos (incluidos U+2028/U+2029).
const CONTROL_EN_LINEA = /[\x00-\x1F\x7F-\x9F\u2028\u2029]/;
// Texto libre: se admiten salto de línea, retorno y tabulador; el resto de controles, no.
const CONTROL_EN_TEXTO = /[\x00-\x08\x0B\x0C\x0E-\x1F\x7F-\x9F]/;
const CORREO = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const TELEFONO = /^\+?[0-9 ().-]+$/;

function esObjetoPlano(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v)
    && Object.getPrototypeOf(v) === Object.prototype;
}

/** `true` si el robot ha rellenado el campo trampa. Cualquier valor no vacío cuenta. */
export function caeEnLaTrampa(cuerpo: unknown): boolean {
  if (!esObjetoPlano(cuerpo)) return false;
  const v = cuerpo[CAMPO_TRAMPA];
  if (v === undefined || v === null) return false;
  return typeof v !== 'string' || v.trim() !== '';
}

function linea(
  cuerpo: Record<string, unknown>, campo: 'nombre' | 'empresa' | 'contacto',
): { ok: true; v: string } | { ok: false; motivo: MotivoInvalido } {
  const crudo = cuerpo[campo];
  if (crudo === undefined || crudo === null || crudo === '') return { ok: false, motivo: 'falta' };
  if (typeof crudo !== 'string') return { ok: false, motivo: 'formato' };
  if (CONTROL_EN_LINEA.test(crudo)) return { ok: false, motivo: 'formato' };
  const v = crudo.trim();
  if (!v) return { ok: false, motivo: 'falta' };
  if (v.length > TOPES[campo].max) return { ok: false, motivo: 'largo' };
  if (v.length < TOPES[campo].min) return { ok: false, motivo: 'corto' };
  return { ok: true, v };
}

function contactoValido(v: string): boolean {
  if (CORREO.test(v)) return true;
  if (!TELEFONO.test(v)) return false;
  const cifras = v.replace(/\D/g, '').length;
  return cifras >= 9 && cifras <= 15;
}

export function validarSolicitud(cuerpo: unknown): Validacion {
  if (!esObjetoPlano(cuerpo)) return { ok: false, campo: null, motivo: 'cuerpo' };

  for (const k of Object.keys(cuerpo)) {
    if (!CLAVES.has(k)) return { ok: false, campo: k.slice(0, 40), motivo: 'desconocido' };
  }

  const nombre = linea(cuerpo, 'nombre');
  if (!nombre.ok) return { ok: false, campo: 'nombre', motivo: nombre.motivo };
  const empresa = linea(cuerpo, 'empresa');
  if (!empresa.ok) return { ok: false, campo: 'empresa', motivo: empresa.motivo };
  const contacto = linea(cuerpo, 'contacto');
  if (!contacto.ok) return { ok: false, campo: 'contacto', motivo: contacto.motivo };
  if (!contactoValido(contacto.v)) return { ok: false, campo: 'contacto', motivo: 'formato' };

  const personas = cuerpo.personas;
  if (personas === undefined || personas === null || personas === '') {
    return { ok: false, campo: 'personas', motivo: 'falta' };
  }
  if (typeof personas !== 'string' || !(PERSONAS_ADMITIDAS as readonly string[]).includes(personas)) {
    return { ok: false, campo: 'personas', motivo: 'formato' };
  }

  let texto: string | null = null;
  const t = cuerpo.texto;
  if (t !== undefined && t !== null) {
    if (typeof t !== 'string' || CONTROL_EN_TEXTO.test(t)) return { ok: false, campo: 'texto', motivo: 'formato' };
    const recortado = t.trim();
    if (recortado.length > TOPES.texto.max) return { ok: false, campo: 'texto', motivo: 'largo' };
    texto = recortado || null;
  }

  return {
    ok: true,
    datos: {
      nombre: nombre.v,
      empresa: empresa.v,
      contacto: contacto.v,
      personas: personas as SolicitudConsultoria['personas'],
      texto,
    },
  };
}
