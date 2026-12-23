// src/modules/system/domain/supresionMerchant.service.ts — SCRUM-244 (RGPD-1) · la supresión.
//
// ─────────────────────────────────────────────────────────────────────────────────────────
// 🔴 LA ANOTACIÓN VA ANTES, Y TIENE QUE SOBREVIVIR
//
// Anotar en `AuditLog` **antes** de ejecutar no basta: `ORDEN_BORRADO_MERCHANT` incluye
// `auditLog`, así que un borrado completo **se llevaría por delante la propia anotación**. Sería
// decorativa — la misma trampa que un vigilante que rompe lo que vigila.
//
// Se cierra por diseño y no por promesa: **el rastro no se borra, se ANONIMIZA** (decisión del
// fundador, 10-ago-2026, art. 17.3.b RGPD). Como las filas de `auditLog` se conservan con sus
// textos redactados, la anotación previa sigue ahí cuando todo termina — y un test lo comprueba
// leyéndola DESPUÉS.
//
// ⚠️ La ruta que llama aquí va tras `MERCHANT_DELETE_ENABLED` (OFF por defecto): esto se
// construye, no se enciende.
import { recordAuditOrThrow, type ActorAudit } from '../audit.service';
import { planDeAnonimizado, redaccionesPara, seRedactaFilaAFila, tocaIntocables, CAMPOS_PERSONALES } from './anonimizarMerchant';

export interface ResultadoSupresion {
  ok: boolean;
  anotadoAntes: boolean;
  redactados: { modelo: string; filas: number }[];
  /** SCRUM-2172 · sesiones y enlaces que aún no habían caducado y se han cerrado. */
  accesosCerrados?: number;
  motivo?: string;
}

/**
 * Anonimiza un merchant: quita sus datos personales y los de sus clientes, y **conserva el asiento
 * fiscal con su encadenamiento**.
 *
 * `db` y `auditar` entran por parámetro para poder probarlo contra la base desechable o con dobles;
 * **nunca** contra producción ni staging.
 */
export async function suprimirMerchant(params: {
  merchantId: number;
  /**
   * Quién lo pide. Va al rastro DOS veces —`teamMemberId` en la fila y `meta.actor` con su
   * tipo—, que es la forma en que ya se registra lo fiscal. Una supresión sin actor no se
   * puede defender después: «alguien borró estos datos» no responde a nadie.
   */
  actor: ActorAudit;
  db: any;
  auditar?: typeof recordAuditOrThrow;
}): Promise<ResultadoSupresion> {
  const { merchantId, actor, db } = params;
  // ⚠️ `recordAuditOrThrow` y NO `recordAudit`, por dos razones que este test destapó:
  //   ① LANZA si no puede escribir. `recordAudit` es fire-safe —no puede tumbar una respuesta— y
  //      aquí eso sería justo lo contrario de lo que hace falta: el rastro ES el requisito.
  //   ② acepta el CLIENTE por parámetro. La primera versión usaba el singleton, así que la
  //      anotación se iba a OTRA base que la redacción: constancia en otro sitio no es constancia,
  //      y el test contra el banco lo cazó con «la anotación NO ha sobrevivido».
  const auditar = params.auditar ?? recordAuditOrThrow;
  const plan = planDeAnonimizado();

  // ── ① ANOTAR PRIMERO. Si esto falla, no se toca nada. ───────────────────────────────────
  //
  // Y se espera (`await`): `recordAudit` es fire-safe en las rutas normales —no puede tumbar una
  // respuesta— pero aquí el rastro ES el requisito. Anotar «a lo mejor» antes de borrar datos de
  // forma irreversible no es anotar.
  try {
    await auditar({
      merchantId,
      teamMemberId: actor.teamMemberId ?? null,
      action: 'merchant_anonimizado',
      entityType: 'merchant',
      entityId: merchantId,
      meta: {
        actor,
        plan: plan.redacciones,
        conservado: plan.conservado,
        // El instante lo pone el propio registro; aquí va el porqué, que es lo que no se puede
        // reconstruir después.
        base_legal: 'art. 17 RGPD (supresión) con la excepción del 17.3.b (obligación legal)',
      },
    }, db);
  } catch (err: any) {
    return { ok: false, anotadoAntes: false, redactados: [], motivo: `no se pudo dejar constancia: ${err?.message ?? err}` };
  }

  // ── ② LA RED, antes de escribir nada: solo los campos elegidos, y ningún intocable. ───────
  const redactados: { modelo: string; filas: number }[] = [];
  for (const modelo of Object.keys(CAMPOS_PERSONALES)) {
    const prohibidos = tocaIntocables(redaccionesPara(modelo) ?? {});
    if (prohibidos.length) {
      return {
        ok: false, anotadoAntes: true, redactados,
        motivo: `la redacción de «${modelo}» tocaría ${prohibidos.join(', ')}: lo sellado no se toca (regla 29)`,
      };
    }
  }

  // ── ③ REDACTAR Y CERRAR LAS PUERTAS, todo o nada (SCRUM-2172). ────────────────────────────
  //
  // En UNA transacción: si algo falla a mitad, la empresa no queda medio tapada ni con las sesiones
  // vivas. La anotación de ① va FUERA a propósito: el intento queda en el rastro aunque esto se deshaga.
  const accesosCerrados = await db.$transaction(async (tx: any): Promise<number> => {
    // LO PRIMERO, LA CONEXIÓN DE IA (SCRUM-2151): es una credencial viva. Se quita la clave y se apaga, para
    // que tampoco siga la incluida, que no tiene clave que quitar. La fila se queda: la supresión redacta, no
    // borra (SCRUM-497).
    await tx.conexionIa.updateMany({ where: { merchantId }, data: { claveCifrada: null, estado: 'rechazada' } });

    for (const modelo of Object.keys(CAMPOS_PERSONALES)) {
      const where = modelo === 'merchant' ? { id: merchantId } : { merchantId };
      if (seRedactaFilaAFila(modelo)) {
        // SCRUM-2167 · un campo único y obligatorio no puede llevar el mismo valor en dos filas.
        const filas = await tx[modelo].findMany({ where, select: { id: true } });
        let escritas = 0;
        for (const { id } of filas) {
          const una = await tx[modelo].updateMany({ where: { ...where, id }, data: redaccionesPara(modelo) });
          escritas += una?.count ?? 0;
        }
        redactados.push({ modelo, filas: escritas });
        continue;
      }
      const r = await tx[modelo].updateMany({ where, data: redaccionesPara(modelo) });
      redactados.push({ modelo, filas: r?.count ?? 0 });
    }

    // Todo lo que hoy dejaría entrar: las sesiones y los enlaces, los de acceso (y su código, que sale del
    // enlace) y los de invitación; del dueño y de los empleados. Se CADUCAN y no se borran: la supresión no
    // borra filas. Un segundo atrás, porque una sesión que caduca en este mismo instante aún se da por buena.
    // DESPUÉS de tapar los correos, para que no quepa pedir un enlace nuevo entre medias.
    const ahora = new Date();
    const accesos = await tx.authSession.updateMany({
      where: { merchantId, expiresAt: { gt: ahora } },
      data: { expiresAt: new Date(ahora.getTime() - 1000) },
    });
    return accesos?.count ?? 0;
  });

  return { ok: true, anotadoAntes: true, redactados, accesosCerrados };
}
