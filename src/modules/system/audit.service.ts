// src/modules/system/audit.service.ts — A11.1 (EXT3, S2 F1-mínimo) + SCRUM-207 (AUDIT-FISCAL-1)
//
// Auditoría de las acciones sensibles. Nació fire-safe (un fallo del log jamás tumba la
// acción de negocio) y para las 8 acciones originales ESO SIGUE SIENDO LO CORRECTO.
//
// ── QUÉ CAMBIÓ EN SCRUM-207, y por qué no bastaba con añadir acciones ──────────────────
// El contrato (`docs/legal/AUDITLOG_FISCAL_CONTRATO.md`) exige que ante un ámbar «conste
// que el sistema informó y que el usuario decidió», y que una factura no exista sin su
// registro. `recordAudit` era ESTRUCTURALMENTE INCAPAZ de garantizar eso:
//   · devolvía `void` → nadie podía esperarla;
//   · `.catch(console.error)` → el fallo desaparecía;
//   · usaba el cliente GLOBAL → no podía participar en la transacción de quien la llama.
// Las tres cosas juntas significan que «se registra» era una intención, no un mecanismo.
//
// Ahora hay DOS puertas, y el nivel de durabilidad se ve en el nombre de la que se usa:
//   · `recordAudit`         (T3) — fire-safe. Igual que siempre. Las 8 originales no se tocan.
//   · `recordAuditOrThrow`  (T1/T2) — se ESPERA y PROPAGA, y acepta un cliente inyectado
//     para escribir DENTRO de una transacción ajena. Si falla, quien llama decide — y en
//     `allocateInvoiceNumber` esa decisión es que la transacción entera se deshaga.
//
// ── LA PROHIBICIÓN TIENE MECANISMO, NO COMENTARIO ─────────────────────────────────────
// Las acciones BLOQUEANTES no se pueden escribir por la puerta fire-safe: `recordAudit`
// no las acepta EN EL TIPO, así que un intento es un error de compilación, no una bomba
// que salta en producción el día que importa. `npm test` compila antes de nada, o sea que
// el guard corre en cada tanda sin que nadie tenga que acordarse de él.
import { prisma } from '../../core/db/prisma';
import { isFlagEnabled } from '../../core/flags';
import type { Request } from 'express';

export type AuditAction =
  | 'marcar_pagado_manual'
  | 'deshacer_pago'
  // ⚠️ LEGADO — NO USAR EN CÓDIGO NUEVO (SCRUM-207, decisión D-3 del fundador).
  // Cubría DOS hechos fiscales distintos con el mismo nombre: la anulación (SCRUM-153) y
  // la rectificativa R1. Se parte en `factura_anulada` / `factura_rectificada`. Las filas
  // ya escritas NO se tocan: reescribir un registro de auditoría para «limpiarlo» es
  // justamente lo que este módulo existe para impedir. La regla de unión para consultarlas
  // está en la §7.4 del contrato y vive en código en `auditoriaFiscal.query.ts`.
  | 'anular_factura'
  // Declarada desde A11.1 y JAMÁS escrita: no existe ningún camino de código que cambie un
  // flag (verificado en SCRUM-207: `flags` no aparece en ningún schema de validación ni en
  // ningún `merchant.update`). La escritura es manual del fundador contra la BD — ver
  // `core/flags.ts`. Se conserva declarada para el día que exista esa superficie (D-7).
  | 'cambio_flag'
  // SCRUM-14 (Parte L): traza del versionado del albarán — cada edición de un
  // albarán no firmado deja version++ y su registro aquí (decisión fundador 13-jul).
  | 'albaran_editado'
  // SCRUM-52 (carril A): autoría del operario congelada al crear el Trabajo desde el
  // accept (teamMemberId = creador del presupuesto; null = propietario).
  | 'operario_asignado'
  // SCRUM-66 (TRABAJO-4): el pro fija el tipo de operación del Trabajo (varias sueltas vs
  // trabajo único) → traza de que la decisión es del usuario/su asesor (caveat fiscal).
  | 'tipo_operacion_elegido'
  // SCRUM-651 (T2, aprobado 2-sep-2026): un Trabajo abierto SIN presupuesto. El camino del
  // presupuesto deja traza por otra via (`operario_asignado` al congelar la autoria); el
  // directo no dejaba ninguna, y **un registro de auditoria con un agujero es peor que no
  // tenerlo**, porque quien lo lee lo cree completo.
  | 'trabajo_creado'
  // SCRUM-2007 (D3-A, SCRUM-2006 c.23354; rastro del diseño de S4, SCRUM-2007 c.23350): un trabajo
  // VACÍO eliminado por el jefe. Se escribe DENTRO de la transacción del borrado (`recordAuditOrThrow`
  // con la `tx`): el trabajo desaparece, y esta fila es lo único que dice que existió.
  | 'trabajo_eliminado'
  // SCRUM-2127 (D3-A, SCRUM-2006 c.23354; rastro del diseño de S4, SCRUM-2007 c.23350): el jefe archiva un
  // trabajo, o lo devuelve a la lista. Se escriben DENTRO de la transacción del cambio.
  // APROBADO `trabajo_desarchivado` · SCRUM-1656 comentario 23922
  | 'trabajo_archivado'
  | 'trabajo_desarchivado'
  // SCRUM-25 (S2/S4): el merchant se descarga sus datos (CSV o paquete completo).
  // Queda traza de QUÉ fichero y con qué rango: es material que sale de la plataforma
  // con datos personales de los clientes finales.
  | 'datos_exportados'
  // ── SCRUM-244 · DERECHOS RGPD ───────────────────────────────────────────────────────
  // Los DOS instantes del art. 12.3, que da UN MES desde la solicitud. Están separados por un
  // humano A PROPÓSITO (opción C MIXTA, decisión del fundador 3-ago-2026): el profesional
  // SOLICITA desde su cuenta —eso arranca el plazo— y el fundador EJECUTA tras revisar.
  // Lo que hoy falta para cumplir no es poder exportar, que ya se puede: es poder DEMOSTRAR
  // que se atendió y cuándo.
  //
  // La fila de ATENCIÓN guarda en `entityId` el `id` de SU SOLICITUD. Esa correlación es lo que
  // permite contestar «¿cuántas llevan más de N días sin atender?», que es la única pregunta
  // que hace útil el registro. Detalle en `modules/exports/domain/portabilidadRegistro.ts`.
  | 'portabilidad_solicitada'
  | 'portabilidad_atendida'
  // ── SCRUM-207 · acciones FISCALES ───────────────────────────────────────────────────
  // A1 · se consume número de serie. **Punto de no retorno A** (SCRUM-200 §5). T1.
  | 'factura_emitida'
  // A5 · la factura entra en la cadena de huellas. **Punto de no retorno B**, que puede
  // ocurrir días después y que en C1/C2 lo dispara el CLIENTE descargando su PDF.
  | 'factura_sellada'
  // A6 · el sellado falló y el documento siguió su curso. Antes de esto solo quedaba un
  // `console.error` (lib/invoicing.ts:58 y :152): el fallo mudo del contrato §2.2.
  | 'sellado_fallido'
  // SCRUM-1296 · una factura SELLADA que no quedó en la cola de remisión a la AEAT: o la
  // exportación la excluye (no hay registro que encolar) o falló la escritura. La factura queda
  // sellada igual. FIRMA del fundador (SCRUM-1296, comentario 17642: «1-Firmo»), que levanta la
  // regla 5 para ESTA acción y ninguna más. `meta: { numero, motivo: 'excluida' | 'error',
  // errorMensaje, tipoOperacion: 'Alta' }`. No reusa `sellado_fallido`: mentiría (sí está sellada).
  | 'encolado_fallido'
  // A7/A8 · las dos mitades de `anular_factura` (D-3).
  | 'factura_anulada'
  | 'factura_rectificada'
  // A9 · sale de la plataforma el registro fiscal (XML RRSIF de inspección, R13).
  | 'exportacion_fiscal'
  // A2/A3/A4 · el semáforo. A3 es BLOQUEANTE: si no consta la decisión, no se emite (D-2).
  //
  // 🚩 PUNTO DE ENGANCHE DE D-6 — DECLARADAS, TODAVÍA SIN ESCRITOR, y a propósito.
  // Escribir un aviso exige resolver su texto del CATÁLOGO VERSIONADO (contrato §6), y los
  // textos son regla 30: los aprueba el fundador, no se inventan. Hasta que existan, un
  // escritor solo podría guardar un identificador sin texto — es decir, exactamente el
  // registro incompleto que este ticket viene a evitar.
  //
  // Lo que SÍ queda montado para el ticket del front que las use:
  //   · `aviso_ambar_decidido` está en ACCIONES_BLOQUEANTES, así que `recordAudit` (fire-safe)
  //     NO la acepta: quien la escriba tendrá que usar `recordAuditOrThrow` y decidir qué
  //     hacer si falla. La garantía de D-2 no depende de que alguien se acuerde;
  //   · el sobre (`sobreFiscal`) ya lleva actor y flags congelados;
  //   · falta el bloque `aviso{ id, version, hash, texto, plantilla, variables }` del §5.2 y
  //     su guard (§8 T-1…T-4). Eso entra CON el catálogo, no antes.
  | 'aviso_ambar_mostrado'
  | 'aviso_ambar_decidido'
  | 'bloqueo_rojo_mostrado'
  // SCRUM-244 (RGPD-1) · DOS acciones y no una, por decisión del fundador (10-ago-2026): borrar y
  // anonimizar son actos DISTINTOS. Si compartieran acción, dentro de un año nadie podría saber
  // qué se hizo con los datos de quién — y ése es exactamente el rastro que este ticket existe
  // para dejar. La regla 5 (unión cerrada) se levanta solo para estas dos.
  | 'merchant_borrado'
  | 'merchant_anonimizado'
  // SCRUM-1519e · CABLE TRAMPA, no funcionalidad. Al aceptar un presupuesto cuyo cliente es de OTRO
  // negocio, no se crea el Trabajo y queda esta fila (`entityType: 'quote'`, `meta: { quoteId,
  // customerId }`). Nadie abre esa cadena por la puerta (J1, SCRUM-1519 c.19192), así que si salta
  // es dato anterior a cerrar las puertas o un agujero sin encontrar: en los dos casos hay que
  // enterarse. La regla 5 se levanta para ESTA acción y ninguna más.
  // APROBADO · SCRUM-1519 comentario 19913
  | 'trabajo_omitido_cliente_ajeno'
  // SCRUM-1808 · la fila de `POST /admin/charges/:id/cancel` (SCRUM-1532b): un cobro `pending` pasa a
  // `cancelled`. Clave interna, fire-safe (no va en ACCIONES_BLOQUEANTES). La escribe 1532c, no esta línea.
  // La regla 5 se levanta para ESTA acción y ninguna más.
  // APROBADO · SCRUM-1532 comentario 22435
  | 'cobro_cancelado'
  // SCRUM-2046 · EL HISTORIAL DEL TRABAJO (petición del PILOTO-1): quién lo asignó, cambió de estado o de
  // cita, o lo empezó al abrir el primer parte. `meta: { antes, despues }`; `teamMemberId` null = el
  // propietario. Fire-safe (no van en ACCIONES_BLOQUEANTES). La regla 5 se levanta para ESTAS CUATRO y
  // ninguna más.
  // APROBADO · SCRUM-1656 comentario 23479
  | 'trabajo_asignacion_cambiada'
  | 'trabajo_estado_cambiado'
  | 'trabajo_cita_cambiada'
  | 'trabajo_empezado'
  // SCRUM-2050 · una importación de clientes, productos o proveedores desde un fichero. UNA fila por
  // importación: `entityType` dice de qué y `meta` trae la huella del fichero y el recuento, sin ningún
  // dato personal. Fire-safe: si el apunte falla, la importación ya hecha no se deshace. La regla 5 se
  // levanta para ESTA acción y ninguna más.
  // APROBADO · SCRUM-2050 comentario 23490
  | 'importacion_ejecutada'
  // SCRUM-2016 (punto 1) · el «Cobrado» de un trabajo recalculado por el guion de una sola vez
  // `scripts/recalcular-cobrado-2016.mjs` (facturas sueltas cobradas antes de que el cálculo las sumara).
  // UNA fila por trabajo tocado, DENTRO de la transacción que lo escribe (`recordAuditOrThrow` con la `tx`):
  // `entityType: 'job'`, `meta: { antes, despues, motivo: 'SCRUM-2016' }`, sin ningún dato personal. La regla 5
  // se levanta para ESTA acción y ninguna más.
  // APROBADO · SCRUM-1656 comentario 23676
  | 'trabajo_cobrado_recalculado'
  // SCRUM-2008 · el técnico ASIGNADO pasa el trabajo a un compañero (`POST /admin/jobs/:id/pasar`). `meta: { de, a }`
  // (ids de TeamMember); `teamMemberId` = quien lo pasa. Fire-safe: el pase ya está guardado y no se deshace si
  // el apunte falla. El jefe lo lee en el Historial de la ficha (T8). La regla 5 se levanta para ESTA y ninguna más.
  // APROBADO · SCRUM-2008 comentario 23685
  | 'trabajo_pasado'
  // SCRUM-2185 · al volver a importar una tarifa, los precios que la persona marcó. Una fila por bloque, DENTRO de la
  // transacción que los cambia (`recordAuditOrThrow` con la `tx`): `meta: { huella, precioEs, lote, cambios: [{ id,
  // antes, despues }] }`, con precio y coste y sin nombres. De ahí sale el deshacer, que deja la suya. La regla 5 se
  // levanta para ESTAS DOS y ninguna más.
  // APROBADO · SCRUM-1656 comentario 24451
  | 'precios_actualizados'
  | 'precios_deshechos'
  // SCRUM-2198n · el administrador pone, cambia o quita el DNI de un miembro del equipo. `meta: { habia, hay }`, dos
  // booleanos: el DNI no se escribe aquí JAMÁS.
  // APROBADO · SCRUM-1656 comentario 25134
  | 'dni_tecnico_cambiado'
  // SCRUM-2198x · un tiempo quitado de un parte. `entityType: 'parte'` y, en `meta`, solo `{ claveEnvio }` si llegó con ella: ni
  // horas ni textos. Se escribe DENTRO de la transacción que lo borra (`recordAuditOrThrow` con la `tx`), porque de esta fila
  // depende que ese envío, si llega otra vez, no lo vuelva a apuntar. La regla 5 se levanta para ESTA acción y ninguna más.
  // APROBADO · SCRUM-2198 comentario 25204
  | 'tramo_quitado'
  // SCRUM-2198am · una revisión de mantenimiento hecha a distancia o en papel, apuntada a mano, y su deshacer. `entityType:
  // 'maintenance_plan'` y, en `meta`, `{ revisionId, doneOn, how, antes, despues }`: fechas, sin nombres ni la nota. DENTRO de la
  // transacción que mueve el plan (`recordAuditOrThrow` con la `tx`). La regla 5 se levanta para ESTAS DOS y ninguna más.
  // APROBADO por el orquestador por delegación del fundador el 28-dic-2026 (SCRUM-2198 comentario 25374)
  | 'revision_de_fuera_apuntada'
  | 'revision_de_fuera_deshecha';

/**
 * Las que EXIGEN constancia: si no se pueden registrar, la acción NO ocurre.
 * Lista CERRADA — ampliarla es una decisión del fundador, no un detalle de implementación.
 */
// SCRUM-218b · `cambio_flag` entra aquí por decisión del fundador (29-jul-2026), y el motivo
// es de ALCANCE: la transacción de `cambiarFlagFiscal` protege ESE camino; esta lista protege
// el que alguien escriba mañana, en COMPILACIÓN y sin depender de ningún call site. Encender
// `INVOICING_ES_ENABLED` es el instante en que un profesional empieza a emitir con efectos
// fiscales: si eso llegara a registrarse con el `recordAudit` fire-safe, un fallo del log se
// tragaría y nos quedaríamos sin poder acreditar desde cuándo emite. Con la acción aquí, `tsc`
// lo impide ANTES de que exista el segundo escritor.
//
// SCRUM-221 · `exportacion_fiscal` entra aquí por decisión del fundador (29-jul-2026). Es la
// acción por la que los registros fiscales SALEN del sistema hacia una gestoría o una
// inspección: un pack que se descargó sin dejar rastro es exactamente lo que ese ticket
// impide. Mismo criterio que `factura_emitida`.
//
// ⚠️ CON UNA PRECISIÓN QUE HAY QUE LEER ANTES DE USAR ESTA FILA COMO PRUEBA, y que va aquí
// —y no solo en el ticket— porque quien la lea en una inspección tendrá el código delante,
// no el Jira:
//
//   `exportacion_fiscal` registra una PETICIÓN AUTORIZADA, NO UNA ENTREGA CONFIRMADA.
//
// El export NO es transaccional (a diferencia de `factura_emitida`, que se escribe dentro de
// la `$transaction` que consume el número). Aquí la fila se escribe ANTES de enviar los bytes,
// así que puede constar un export cuya descarga se cayó después — cliente que aborta, red que
// se corta. Se asume A CONCIENCIA: registrar de más es infinitamente menos grave que registrar
// de menos, que es lo que este ticket impide. Pero quien lea esta fila tiene que saber qué
// prueba (que alguien con permiso pidió el pack, cuándo, con qué alcance) y qué NO prueba
// (que el fichero llegara a su destino).
export const ACCIONES_BLOQUEANTES = [
  'factura_emitida',
  'aviso_ambar_decidido',
  'cambio_flag',
  'exportacion_fiscal',
  // SCRUM-244 · las dos de RGPD son BLOQUEANTES por el mismo motivo que `exportacion_fiscal`:
  // registrar de menos es lo único que este registro existe para impedir. Una solicitud que se
  // pierde en silencio deja un plazo legal corriendo que NADIE sabe que corre — y el día que
  // alguien pregunte, no hay nada que enseñar. Fire-and-forget aquí sería construir la prueba
  // y tirarla si el INSERT falla.
  'portabilidad_solicitada',
  'portabilidad_atendida',
] as const;
export type AuditActionBloqueante = (typeof ACCIONES_BLOQUEANTES)[number];
/** Todo lo demás. Es lo ÚNICO que `recordAudit` (fire-safe) acepta. */
export type AuditActionFireSafe = Exclude<AuditAction, AuditActionBloqueante>;

// ── EL SOBRE FISCAL (contrato §4.2) ───────────────────────────────────────────────────
// Decisión D-1 del fundador: **todo en `meta`, sin columnas nuevas.** En una tabla
// polimórfica cualquier columna nueva sería nullable, y una nullable no aporta integridad
// que un sobre declarado + guard no aporte ya.

export const SOBRE_VERSION = 1;

/**
 * Quién actúa. `teamMemberId = null` significaba «el propietario», y eso ya era falso: el
 * camino de emisión más transitado (C1) lo dispara el CLIENTE FINAL sin login. Sin este
 * campo, una factura emitida por el cliente quedaba atribuida al propietario.
 */
export type ActorTipo =
  | 'pro_propietario'
  | 'pro_equipo'
  | 'cliente_final'
  | 'sistema'
  | 'psp'
  // SCRUM-381 · un script de siembra. Decisión del asesor (6-ago-2026), y el eje importa:
  //
  //   `camino` contesta POR QUÉ VÍA se emitió el número, y un número sembrado SÍ se emite por
  //   una vía real — el sembrador llama a este mismo código. Meterle un «C8» ensuciaría una
  //   lista que enumera CAMINOS DEL PRODUCTO con algo que no lo es. Lo que de verdad es
  //   distinto es QUIÉN LO PIDIÓ: ni un profesional, ni el sistema actuando por un merchant,
  //   sino un script. `actor` es exactamente el eje donde vive el «esto no es real».
  //
  // Y `sistema` NO se reutiliza para esto — ni como atajo: ya lo escribe un camino real
  // (`lib/invoicing.ts`, `ref:'ensureInvoiceForCharge'`), así que un número sembrado dejaría
  // de distinguirse de una emisión de verdad mirando el AuditLog, que es justo lo que hay que
  // poder hacer. `ref` matiza (qué sembrador, qué tanda) pero NO clasifica.
  //
  // ⚠️ NINGUNA ruta real puede escribirlo. Lo sostiene `tests/scrum381-semilla.test.mjs`: el
  // día que alguien lo use para salir de un apuro, el valor deja de significar nada.
  | 'semilla';

export interface ActorAudit {
  tipo: ActorTipo;
  teamMemberId?: number | null;
  /** 'webhook:mp' | 'cron:x' | 'quote_token'… NUNCA el token en claro: sería un llavero. */
  ref?: string | null;
}

export interface SobreFiscal {
  v: number;
  actor: ActorAudit;
  /**
   * El modo fiscal EN EL MOMENTO del hecho, CONGELADO y no derivado — por el mismo motivo
   * que `vfPrevHash` se guarda como dato: dentro de un año, mirar el flag actual para
   * explicar por qué aquella factura salió `J-` es reconstruir, no probar.
   */
  flagsFiscales: { INVOICING_ES_ENABLED: boolean; SIF_ENABLED: boolean };
  [k: string]: unknown;
}

export function sobreFiscal(params: {
  actor: ActorAudit;
  flagsFiscales: { INVOICING_ES_ENABLED: boolean; SIF_ENABLED: boolean };
  payload?: Record<string, unknown>;
}): SobreFiscal {
  return {
    v: SOBRE_VERSION,
    actor: {
      tipo: params.actor.tipo,
      teamMemberId: params.actor.teamMemberId ?? null,
      ref: params.actor.ref ?? null,
    },
    flagsFiscales: params.flagsFiscales,
    ...(params.payload ?? {}),
  };
}

/**
 * El actor cuando hay una sesión del merchant detrás. `teamMemberId == null` sigue
 * significando «el propietario» — pero ahora se DICE (`pro_propietario`) en vez de
 * deducirse de un nulo, que es lo que hacía indistinguible al propietario del cliente
 * final y de un webhook.
 */
export function actorDeRequest(req: { teamMemberId?: number | null }): ActorAudit {
  const t = req.teamMemberId ?? null;
  return { tipo: t == null ? 'pro_propietario' : 'pro_equipo', teamMemberId: t };
}

/**
 * Los dos flags fiscales, resueltos y CONGELADOS a partir de un merchant ya leído. Si no
 * hay merchant a mano se devuelven en `false`, que es el default de la tabla P — nunca se
 * adivina «probablemente estaba encendido».
 */
export function flagsFiscalesDe(
  merchant: { id?: number | null; country?: string | null; flags?: unknown } | null,
): { INVOICING_ES_ENABLED: boolean; SIF_ENABLED: boolean } {
  if (!merchant) return { INVOICING_ES_ENABLED: false, SIF_ENABLED: false };
  return {
    INVOICING_ES_ENABLED: isFlagEnabled('INVOICING_ES_ENABLED', { merchant }),
    SIF_ENABLED: isFlagEnabled('SIF_ENABLED', { merchant }),
  };
}

export function requestIp(req: Request): string | null {
  const fwd = req.headers['x-forwarded-for'];
  const raw = Array.isArray(fwd) ? fwd[0] : (fwd || req.socket?.remoteAddress || '');
  return String(raw).split(',')[0].trim() || null;
}

export interface AuditParams<A extends AuditAction = AuditAction> {
  merchantId: number;
  teamMemberId?: number | null; // null = owner/admin implícito (ver `meta.actor` en lo fiscal)
  action: A;
  entityType?: string | null;
  entityId?: number | null;
  meta?: Record<string, unknown> | null;
  ip?: string | null;
}

/**
 * Cliente mínimo capaz de escribir el registro. Lo cumplen tanto el `prisma` global como
 * un `Prisma.TransactionClient`: esa es toda la gracia — poder escribir DENTRO de la
 * transacción de quien llama, para que el registro y el hecho se confirmen o se deshagan
 * juntos. Se tipa por estructura (y no como `Prisma.TransactionClient`) para que un test
 * pueda inyectar un doble que falle a propósito y probar el rojo.
 */
export interface AuditClient {
  auditLog: { create(args: { data: Record<string, unknown> }): Promise<unknown> };
}

function datosDe(params: AuditParams<AuditAction>): Record<string, unknown> {
  return {
    merchantId: params.merchantId,
    teamMemberId: params.teamMemberId ?? null,
    action: params.action,
    entityType: params.entityType ?? null,
    entityId: params.entityId ?? null,
    meta: (params.meta as any) ?? undefined,
    ip: params.ip ?? null,
  };
}

/**
 * **T3 · fire-safe.** No se espera y los fallos se tragan: un fallo del log JAMÁS tumba la
 * acción de negocio. Correcto para todo lo que NO es constitutivo de una prueba.
 *
 * No acepta las acciones bloqueantes: el tipo lo impide y `tsc` lo caza en cada tanda.
 */
export function recordAudit(params: AuditParams<AuditActionFireSafe>): void {
  // SCRUM-1705 · SIGUE SIN TUMBAR LA ACCIÓN, PERO YA NO CALLA. Antes salía sólo `e?.message`, y
  // en el CI del 11-nov esa línea salió VACÍA decenas de veces: un fallo de escritura que no decía
  // ni qué acción, ni de qué merchant, ni qué error. Ahora el canal de errores del servidor
  // (stderr, el que recoge Railway) dice las tres cosas. `meta` NO se imprime: puede llevar datos
  // personales, y para encontrar la fila que falta bastan la acción, el merchant y la entidad.
  prisma.auditLog
    .create({ data: datosDe(params) as any })
    .catch((e: any) => {
      const codigo = e?.code ? ` ${e.code}` : '';
      const motivo = e?.message || String(e);
      console.error(
        `[audit] no se pudo registrar «${params.action}» (merchant ${params.merchantId}` +
          `${params.entityType ? `, ${params.entityType} ${params.entityId ?? '-'}` : ''}):` +
          ` ${e?.name ?? typeof e}${codigo}: ${motivo}`,
      );
    });
}

/**
 * **T1/T2 · se espera y PROPAGA.** Si el registro no se puede escribir, el error sube y
 * quien llama decide. Dentro de una `$transaction` (pasando `tx` como `client`) esa
 * decisión es automática: la transacción se deshace y el hecho no ocurre.
 *
 * No lleva `try/catch` A PROPÓSITO. Un `catch` aquí reconstruiría exactamente el fallo
 * mudo que este módulo viene a cerrar.
 */
export async function recordAuditOrThrow(
  params: AuditParams<AuditAction>,
  client: AuditClient = prisma as unknown as AuditClient,
): Promise<{ id: number }> {
  // SCRUM-244 · DEVUELVE LA FILA. Antes era `Promise<void>` y el cambio es ADITIVO: los
  // llamadores que la ignoran —todos los fiscales— siguen igual, porque `await` sobre un valor
  // que no se usa no cambia nada.
  //
  // Hace falta porque el registro de RGPD necesita el `id` de la SOLICITUD para que la fila de
  // ATENCIÓN pueda apuntar a ella. La alternativa era releer la fila recién escrita para
  // averiguar su id, que es una carrera contra uno mismo y además una consulta de más.
  return (await client.auditLog.create({ data: datosDe(params) })) as { id: number };
}
