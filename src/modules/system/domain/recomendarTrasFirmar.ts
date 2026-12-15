// src/modules/system/domain/recomendarTrasFirmar.ts — SCRUM-2062 · «Recomendar a {Negocio}» tras firmar
//
// Mejora 1 de las tres del 14-dic (spec `specs-mejoras-14dic.md`, «Mejora 1»), MVP recortado.
// Decisiones del FUNDADOR (tarjeta mejoras-3-decidir, 14-dic 16:16:55Z; citadas en SCRUM-2062):
//   · «da igual que salga de normal… poder quitarlo eso sí» → ENCENDIDO por defecto, con una casilla en
//     Ajustes para quitarlo. Por eso AUSENTE = mostrar: solo un `mostrar: false` explícito lo apaga.
//   · «da igual prometer cosas porque todo lo podemos hacer» → el mensaje puede llevar un DETALLE que el
//     propio profesional escribe con sus palabras. YaQu no gestiona, cobra ni descuenta nada (regla 24):
//     el detalle es texto libre suyo y viaja tal cual, atribuido a él.
//
// DÓNDE SE GUARDA: en `merchants.flags`, SIN esquema nuevo, bajo UNA clave con un OBJETO
// (`RECOMENDAR_TRAS_FIRMAR: { mostrar, detalle }`). No es un flag de la Parte P: no es booleano y
// `isFlagEnabled` no lo lee (solo cuentan los booleanos de `FLAG_DEFAULTS`), igual que
// `CLIENTES_SILENCIADOS` (SCRUM-1915). Se escribe SOLO esa clave y de una vez, con `jsonb_set`: leer los
// flags, tocarlos en Node y escribirlos enteros pisaría un flag que otro cambiara entre medias.
//
// 🔴 NADA DEL CLIENTE FINAL. El enlace no lleva su nombre, su id ni su `portalToken`, y pulsar el botón
// no escribe nada en ninguna base: es un `<a>` a WhatsApp. Guardar quién recomendó es tratamiento nuevo
// de datos de clientes (STOP abierto en SCRUM-2062) y queda FUERA de esta entrega.

/** La clave en `merchants.flags`. Un solo sitio la define. */
export const CLAVE_RECOMENDAR = 'RECOMENDAR_TRAS_FIRMAR';

/** Tope del detalle que escribe el profesional: una frase, no un folleto. */
export const DETALLE_MAX = 140;

export interface PreferenciaDeRecomendar {
  mostrar: boolean;
  detalle: string | null;
}

/** Normaliza el detalle: recortado, una sola línea, con tope. Vacío → `null`. */
export function normalizarDetalle(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const limpio = raw.replace(/\s+/g, ' ').trim();
  if (!limpio) return null;
  return limpio.slice(0, DETALLE_MAX);
}

/**
 * Lo que dice HOY la preferencia del merchant, leída de su `flags` crudo.
 * Sin clave, o con una forma que no se entiende → el valor POR DEFECTO (encendido, sin detalle), que es
 * la decisión del fundador. Solo un `mostrar === false` explícito apaga el botón.
 */
export function preferenciaDeRecomendar(flags: unknown): PreferenciaDeRecomendar {
  const obj = flags && typeof flags === 'object' && !Array.isArray(flags)
    ? (flags as Record<string, unknown>)[CLAVE_RECOMENDAR]
    : undefined;
  if (!obj || typeof obj !== 'object' || Array.isArray(obj)) return { mostrar: true, detalle: null };
  const o = obj as Record<string, unknown>;
  return { mostrar: o.mostrar !== false, detalle: normalizarDetalle(o.detalle) };
}

/** Lo mínimo del merchant que hace falta para montar el enlace. */
export interface MerchantParaRecomendar {
  name?: string | null;
  legalName?: string | null;
  slug?: string | null;
  whatsappPhone?: string | null;
  flags?: unknown;
}

export interface Recomendacion {
  /** `https://wa.me/?text=…`: abre el selector de contactos del CLIENTE con el mensaje escrito. */
  url: string;
  /** El enlace de contacto que va dentro del mensaje (perfil público o wa.me del profesional). */
  contacto: string;
  /** El mensaje entero, sin codificar (para tests y para leerlo). */
  mensaje: string;
}

/**
 * El botón «Recomendar» del merchant, o `null` si no se pinta.
 *
 * `null` cuando el profesional lo ha quitado en Ajustes, o cuando no hay ningún contacto que pasar
 * (sin perfil público y sin `whatsappPhone`): un «recomiéndame» que no lleva cómo contactarle no sirve.
 *
 * @param perfilActivo  estado EFECTIVO de `PUBLIC_PROFILE_ENABLED` para ese merchant (lo calcula quien
 *                      llama con `isFlagEnabled`; aquí no se reimplementa la precedencia).
 * @param base          origen público (`BASE_URL`), sin barra final.
 * @param textos        los literales (viven en la ruta, donde están los demás textos de la página).
 */
export function recomendacionDelMerchant(
  merchant: MerchantParaRecomendar,
  perfilActivo: boolean,
  base: string,
  textos: { mensaje: (negocio: string, contacto: string) => string; detalle: (negocio: string, detalle: string) => string },
): Recomendacion | null {
  const pref = preferenciaDeRecomendar(merchant.flags);
  if (!pref.mostrar) return null;
  const slug = (merchant.slug || '').trim();
  const telefono = String(merchant.whatsappPhone || '').replace(/[^\d]/g, '');
  let contacto: string;
  if (perfilActivo && slug) contacto = `${base.replace(/\/+$/, '')}/p/${encodeURIComponent(slug)}?src=rec`;
  else if (telefono) contacto = `https://wa.me/${telefono}`;
  else return null;
  const negocio = (merchant.legalName || merchant.name || '').trim() || 'el profesional';
  let mensaje = textos.mensaje(negocio, contacto);
  if (pref.detalle) mensaje += '\n\n' + textos.detalle(negocio, pref.detalle);
  return { url: `https://wa.me/?text=${encodeURIComponent(mensaje)}`, contacto, mensaje };
}

/** El cliente mínimo de base para escribir la preferencia. Se inyecta para probarlo sin Postgres. */
export interface BaseDeRecomendar {
  $executeRaw: (trozos: TemplateStringsArray, ...valores: unknown[]) => Promise<number>;
}

/**
 * Guarda la preferencia del merchant: SOLO la clave `RECOMENDAR_TRAS_FIRMAR`, en una sentencia
 * (`jsonb_set`), filtrando por el merchant que pide (regla 2). `flags` NULL o `null` JSON cuentan como `{}`.
 */
export async function guardarPreferenciaDeRecomendar(
  db: BaseDeRecomendar, merchantId: number, pref: PreferenciaDeRecomendar,
): Promise<PreferenciaDeRecomendar> {
  const limpia: PreferenciaDeRecomendar = { mostrar: pref.mostrar !== false, detalle: normalizarDetalle(pref.detalle) };
  const valor = JSON.stringify(limpia);
  await db.$executeRaw`
    UPDATE merchants
       SET flags = jsonb_set(
             CASE WHEN flags IS NULL OR jsonb_typeof(flags) = 'null' THEN '{}'::jsonb ELSE flags END,
             ${[CLAVE_RECOMENDAR]}::text[],
             ${valor}::jsonb,
             true)
     WHERE id = ${merchantId}::int`;
  return limpia;
}
