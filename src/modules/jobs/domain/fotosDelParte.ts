// src/modules/jobs/domain/fotosDelParte.ts — SCRUM-1938 · FOTOS EN EL PARTE (antes / después).
//
// Pedido del piloto: en el PARTE, el operario añade fotos —cómo estaba el sitio y cómo queda—,
// cada una con su FECHA (la de subida, `Attachment.createdAt`) y un TEXTO opcional; y se ven
// también en la ficha del TRABAJO, agrupadas por parte.
//
// 🔴 NO ES UN CAMINO NUEVO: es el del ALBARÁN (MEDIA-1 / SCRUM-382) con `entityType: 'parte'`.
// Mismo almacén (`attachments`, bytes en Postgres), mismos topes, misma idempotencia por bytes
// (`fotoYaSubida`) y el mismo servido (`GET /admin/attachments/:id`). Lo único nuevo es la columna
// `attachments.texto` (ALTER aditivo, aplicado en producción el 4-dic-2026).
//
// Los topes y los textos van AQUÍ, una vez, y `tests/scrum1938-fotos-del-parte.test.mjs` comprueba
// que siguen siendo los del albarán: dos copias de un tope divergen, y la que se queda atrás no da
// error, da un límite distinto en cada pantalla.
//
// ⚠️ El sellado del parte (`computeParteContentHash`) NO cubre las fotos, igual que no cubre
// `equipmentId`: la foto es ADJUNTO, no contenido firmado. Dicho aquí para que nadie lo lea como
// laguna.

/** Los mismos que `FOTO_MIME_ALLOWLIST` del albarán. */
export const FOTO_MIME_ALLOWLIST_PARTE: readonly string[] = ['image/jpeg', 'image/png', 'image/webp'];
/** ~5 MB por foto (decodificada): el de `FOTO_MAX_BYTES` del albarán. */
export const FOTO_MAX_BYTES_PARTE = 5 * 1024 * 1024;
/** El de `FOTOS_MAX_POR_ALBARAN`. */
export const FOTOS_MAX_POR_PARTE = 10;
/**
 * SCRUM-2198p · El de un parte con lista de comprobación: una revisión de treinta detectores no cabe en diez. Medido con
 * el techo del móvil (450 KB por foto): 30 son un PDF de unos 13 MB. Cada punto sigue admitiendo diez.
 */
export const FOTOS_MAX_CON_LISTA = 30;
/**
 * Tope del pie de foto. Es una línea («Antes», «Después», «Cuadro eléctrico»), no un informe. El
 * campo de la pantalla lleva el mismo `maxlength`, así que el 400 sólo lo ve quien llama a mano: por
 * eso viaja sin `message` (un texto nuevo sería microcopy sin firma).
 */
export const TEXTO_FOTO_MAX = 500;

/**
 * Lo que la PERSONA lee en los rechazos. Los dos 409 son los firmados (SCRUM-1656 c.23182, uso nº48,
 * calcados del albarán); el 413 y el 415 son el literal del albarán, reutilizado.
 */
export const MENSAJES_FOTOS_DEL_PARTE = {
  congelado: 'Un parte firmado está congelado: no admite fotos nuevas.', // APROBADO por delegación del fundador · SCRUM-1656 comentario 23182 (nº48)
  // LITERAL, no con `${FOTOS_MAX_POR_PARTE}`: lo firmado es la frase entera, y el guard de SCRUM-514 la busca
  // tal cual. Que el número case con el tope lo fija `tests/scrum1938-fotos-del-parte.test.mjs`.
  tope: 'Máximo 10 fotos por parte.', // APROBADO por delegación del fundador · SCRUM-1656 comentario 23182 (nº48)
  topeConLista: 'Máximo 30 fotos por parte.', // APROBADO por el orquestador por delegación del fundador, SCRUM-2198 comentario 25139
  demasiadoGrande: 'Cada foto puede ocupar como máximo 5 MB.', // reutiliza el literal del albarán (albaranes.routes.ts)
  formato: 'Formatos permitidos: JPEG, PNG o WebP.', // reutiliza el literal del albarán (albaranes.routes.ts)
  vacia: 'Falta el contenido de la foto (base64).', // reutiliza el literal del albarán (albaranes.routes.ts)
} as const;

// ═══ SCRUM-1974 · FOTOS DEL TRABAJO — añadir y quitar desde la pestaña «Fotos» del trabajo ═══════════
//
// Literal del fundador (8-dic): «las fotos no se pueden añadir ni eliminar en el trabajo completo». El
// modelo, MEDIDO: `attachments` es polimórfico (`entityType` texto + `entityId`), así que colgar una foto
// del TRABAJO es `entityType: 'job'`, sin ALTER. Regla del ticket: la foto va al parte en BORRADOR más
// reciente del trabajo (la ruta de SCRUM-1938, tal cual); solo si no hay ninguno, al trabajo.

/** El tope de fotos que cuelgan del TRABAJO (las de sus partes tienen el suyo, `FOTOS_MAX_POR_PARTE`). */
export const FOTOS_MAX_POR_TRABAJO = 20;

export const MENSAJES_FOTOS_DEL_TRABAJO = {
  // LITERAL (la frase firmada entera); que el número case con el tope lo fija el test de SCRUM-1974.
  tope: 'Máximo 20 fotos por trabajo.', // APROBADO por delegación del fundador · SCRUM-1656 comentario 23245
} as const;

export type DestinoDeLaFoto = { tipo: 'parte'; parteId: number; numero: string } | { tipo: 'trabajo' };

/**
 * A dónde va una foto hecha desde la pestaña del trabajo. `partes` llega en el orden de la pestaña (más
 * recientes primero) y `editable` es el candado del contenido del parte (`puedeEditarContenido`): el
 * primero que lo admite es el borrador activo. Sin ninguno → el trabajo.
 */
export function destinoDeLaFoto(partes: ReadonlyArray<{ id: number; numero: string; editable: boolean }>): DestinoDeLaFoto {
  const borrador = partes.find((p) => p.editable === true);
  return borrador ? { tipo: 'parte', parteId: borrador.id, numero: borrador.numero } : { tipo: 'trabajo' };
}

export type FotoDelCuerpo =
  | { ok: true; buffer: Buffer; mime: string; texto: string | null }
  | { ok: false; status: number; error: string; message?: string };

/**
 * El cuerpo de una subida de foto, validado con las MISMAS reglas y los mismos textos que la del parte
 * (`POST /admin/partes/:id/fotos`): mime de la lista, texto opcional con tope, base64 o data-URI, no vacía
 * y ≤ 5 MB. La del parte no se ha reescrito para usar esto (sus guards leen su cuerpo tal cual); que las
 * dos digan lo mismo lo comprueba `tests/scrum1974-fotos-del-trabajo.test.mjs`.
 */
export function fotoDelCuerpo(body: any): FotoDelCuerpo {
  const mime = String(body?.mime || '');
  if (!FOTO_MIME_ALLOWLIST_PARTE.includes(mime)) {
    return { ok: false, status: 415, error: 'mime_no_permitido', message: MENSAJES_FOTOS_DEL_PARTE.formato };
  }
  const texto = textoDeFoto(body?.texto);
  if (!texto.ok) return { ok: false, status: 400, error: 'texto_no_valido' };
  const rawB64 = String(body?.data || '').replace(/^data:[^;]+;base64,/, '');
  if (!rawB64) return { ok: false, status: 400, error: 'foto_vacia', message: MENSAJES_FOTOS_DEL_PARTE.vacia };
  const buffer = Buffer.from(rawB64, 'base64');
  if (buffer.length === 0) return { ok: false, status: 400, error: 'foto_vacia' };
  if (buffer.length > FOTO_MAX_BYTES_PARTE) {
    return { ok: false, status: 413, error: 'foto_demasiado_grande', message: MENSAJES_FOTOS_DEL_PARTE.demasiadoGrande };
  }
  return { ok: true, buffer, mime, texto: texto.valor };
}

export type TextoDeFoto = { ok: true; valor: string | null } | { ok: false };

/**
 * El pie de foto tal como se guarda. `undefined`/`null`/vacío → `null` (foto SIN texto, que es un
 * dato, no un hueco). Lo que no es texto, o pasa del tope, se rechaza: no se recorta en silencio.
 */
export function textoDeFoto(raw: unknown): TextoDeFoto {
  if (raw === undefined || raw === null) return { ok: true, valor: null };
  if (typeof raw !== 'string') return { ok: false };
  const t = raw.trim();
  if (t === '') return { ok: true, valor: null };
  if (t.length > TEXTO_FOTO_MAX) return { ok: false };
  return { ok: true, valor: t };
}

/** `editable` (SCRUM-1974): el parte admite quitar fotos (borrador). Si no viene, el grupo no la lleva. */
export type ParteDeLasFotos = { id: number; numero: string; fecha: Date | string | null; editable?: boolean };
export type FotoDelParte = { id: number; entityId: number; url: string; mime: string | null; texto: string | null; createdAt: Date | string };
export type GrupoDeFotos = {
  parteId: number;
  numero: string;
  fecha: Date | string | null;
  editable?: boolean;
  fotos: Array<{ id: number; url: string; mime: string | null; texto: string | null; createdAt: Date | string }>;
};

/**
 * El HISTÓRICO del trabajo: un grupo por parte, en el orden en que llegan los partes (el que los
 * pide manda: más recientes primero), y dentro de cada grupo las fotos en el orden en que llegan
 * (cronológico ascendente, el del parte). Un parte SIN fotos no da grupo: sin dato, sin fila.
 *
 * Una foto cuyo `entityId` no es ninguno de los partes dados NO se cuela en ningún grupo: la lista
 * de partes es la que ya pasó el candado del trabajo, y lo que no esté en ella no es de este trabajo.
 */
export function agruparFotosPorParte(partes: readonly ParteDeLasFotos[], fotos: readonly FotoDelParte[]): GrupoDeFotos[] {
  const porParte = new Map<number, GrupoDeFotos['fotos']>();
  for (const f of fotos) {
    const lista = porParte.get(f.entityId) ?? [];
    lista.push({ id: f.id, url: f.url, mime: f.mime, texto: f.texto, createdAt: f.createdAt });
    porParte.set(f.entityId, lista);
  }
  const grupos: GrupoDeFotos[] = [];
  for (const p of partes) {
    const suyas = porParte.get(p.id);
    if (suyas && suyas.length) {
      grupos.push(typeof p.editable === 'boolean'
        ? { parteId: p.id, numero: p.numero, fecha: p.fecha, editable: p.editable, fotos: suyas }
        : { parteId: p.id, numero: p.numero, fecha: p.fecha, fotos: suyas });
    }
  }
  return grupos;
}
