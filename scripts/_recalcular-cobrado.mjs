// scripts/_recalcular-cobrado.mjs — SCRUM-2016 punto 1 (S1). Las piezas del guion `recalcular-cobrado-2016.mjs`,
// separadas para poder medirlas: el CLI solo lee el entorno, conecta y llama a estas.
//
// QUÉ RECALCULA. Hasta 83a449201 (10-dic) `recalcJobCobradoForJob` solo sumaba las facturas de los presupuestos del
// trabajo: cobrar una «Factura del trabajo» (SCRUM-1980) o la de un parte (1780c), que nacen con `quoteId` NULL, no
// movía el «Cobrado». Lo arregló 83a449201 para lo que se cobre DESDE entonces; lo cobrado ANTES sigue con el número
// viejo hasta que algo vuelva a disparar el recálculo. Este guion lo dispara una vez.
//
// CÓMO, SIN COPIAR EL CÁLCULO. Se llama a la función REAL (`dist/…/job.service.js`), que es la que mantiene el
// producto. En seco se le da un cliente que APUNTA su `job.update` en vez de ejecutarlo, dentro de una transacción
// `READ ONLY`: si algo intentara escribir por otro sitio, Postgres lo rechaza. Al escribir, la misma función con la
// `tx` de verdad, y cada trabajo con su fila de AuditLog en la MISMA transacción.
//
// LA POBLACIÓN: los trabajos con un parte o un gasto MARCADO con factura (`invoice_id`), que es como se atan las
// facturas sueltas a su trabajo (`facturasSinSuPresupuesto`), y los gastos históricos sin `job_id` por su
// presupuesto. Desde el punto 3 (S4), también los trabajos con un albarán facturado: en una recapitulativa
// (`albaranes.invoice_id`) o en una parcial (el libro `albaran_lineas_facturadas`), las dos marcas que sigue
// `facturasDeAlbaran`. Es un superconjunto: la función real decide; un trabajo que ya cuadra sale con diferencia 0 y no se toca.
//
// LA 47 (PILOTO-1) NO SE MIRA: está fuera en el WHERE de la consulta, no filtrada después. Solo se CUENTA, con el
// mismo predicado, para que el resumen diga cuántos trabajos se dejaron sin mirar.
//
// La salida lleva SOLO ids y cifras (merchantId, jobId, antes, después, diferencia): nada de nombres, emails,
// teléfonos ni NIF. La URL de la base no se imprime nunca (regla 9).

export const MERCHANT_EXCLUIDO = 47;

/** La población, sin el comparador del merchant: lo comparten la consulta y el recuento de la 47. */
const POBLACION = `AND (
    EXISTS (SELECT 1 FROM partes_trabajo p
             WHERE p.job_id = j.id AND p.merchant_id = j.merchant_id AND p.invoice_id IS NOT NULL)
    OR EXISTS (SELECT 1 FROM expenses e
             WHERE e.job_id = j.id AND e.merchant_id = j.merchant_id AND e.invoice_id IS NOT NULL)
    OR EXISTS (SELECT 1 FROM expenses e JOIN quotes q ON q.id = e.quote_id
             WHERE e.job_id IS NULL AND e.invoice_id IS NOT NULL AND e.merchant_id = j.merchant_id
               AND q."merchantId" = j.merchant_id AND (q.job_id = j.id OR j.quote_id = q.id))
    OR EXISTS (SELECT 1 FROM albaranes a
             WHERE a.job_id = j.id AND a.merchant_id = j.merchant_id AND a.invoice_id IS NOT NULL)
    OR EXISTS (SELECT 1 FROM albaran_lineas_facturadas l JOIN albaranes a ON a.id = l.albaran_id AND a.merchant_id = l.merchant_id
             WHERE a.job_id = j.id AND a.merchant_id = j.merchant_id)
  )`;

export const SQL_CANDIDATOS = `SELECT j.id AS "jobId", j.merchant_id AS "merchantId", j.total_cobrado::text AS "antes"
  FROM jobs j
  WHERE j.merchant_id <> ${MERCHANT_EXCLUIDO}
  ${POBLACION}
  ORDER BY j.merchant_id, j.id`;

export const SQL_EXCLUIDOS = `SELECT count(*)::int AS n
  FROM jobs j
  WHERE j.merchant_id = ${MERCHANT_EXCLUIDO}
  ${POBLACION}`;

/**
 * ¿Estamos DENTRO del contenedor de Railway? SCRUM-2077: `railway run` corre en el PC con 7 variables `RAILWAY_*`
 * inyectadas, entre ellas PROJECT_ID y ENVIRONMENT_ID (medida B, c.23718), y con la DATABASE_URL del servicio ya
 * bajada. `RAILWAY_REPLICA_ID` solo existe en la réplica en marcha (medida A, c.23711): se exige ADEMÁS de lo de antes.
 */
export function dentroDeRailway(env) {
  if (!env.RAILWAY_REPLICA_ID) return false;
  return Boolean(env.RAILWAY_PROJECT_ID || env.RAILWAY_ENVIRONMENT_ID);
}

export const AYUDA = [
  'SCRUM-2016 · recalcula el «Cobrado» de los trabajos con factura suelta cobrada (sin el merchant 47).',
  '',
  'Solo corre DENTRO de Railway, con el DATABASE_URL del propio servicio:',
  '  node scripts/recalcular-cobrado-2016.mjs                           # EN SECO: lista y no escribe nada',
  '  node scripts/recalcular-cobrado-2016.mjs --escribir --confirmar N  # escribe; N = «a tocar» de la pasada en seco',
].join('\n');

/**
 * Los argumentos, por lista blanca. Sin nada: en seco. Para escribir, `--escribir` Y `--confirmar N` (entero ≥ 0),
 * las dos o ninguna. Cualquier otra cosa: `{ ok: false }`.
 */
export function leerArgumentos(args) {
  // Cada `return` es un objeto LITERAL con `ok` y `ayuda`: el censo de suelos (scrum775) tiene que poder leer las dos
  // ramas de los `if` del CLI que cuelgan de ellos.
  let escribir = false; let confirmar = null; let ayuda = false;
  for (let i = 0; i < args.length; i++) {
    const a = args[i];
    if (a === '--help' || a === '-h') { ayuda = true; continue; }
    if (a === '--escribir') { escribir = true; continue; }
    let valor = null;
    if (a === '--confirmar') { valor = args[i + 1] ?? null; i++; } else if (a.startsWith('--confirmar=')) { valor = a.slice('--confirmar='.length); } else {
      return { ok: false, ayuda: false, motivo: `argumento desconocido: ${a}` };
    }
    if (valor === null || !/^\d+$/.test(valor)) {
      return { ok: false, ayuda: false, motivo: '--confirmar lleva un número entero (el «a tocar» de la pasada en seco)' };
    }
    confirmar = Number(valor);
  }
  if (ayuda) return { ok: true, escribir: false, confirmar: null, ayuda: true };
  if (escribir !== (confirmar !== null)) return { ok: false, ayuda: false, motivo: 'para escribir hacen falta --escribir Y --confirmar N, las dos' };
  return { ok: true, escribir, confirmar, ayuda: false };
}

/**
 * Un cliente que se comporta como `tx` salvo en `job.update`: lo APUNTA y devuelve `null`. Las lecturas pasan con su
 * `this` (los delegados de Prisma lo necesitan).
 */
export function clienteQueNoEscribe(tx, apuntes) {
  const pasar = (obj, p) => { const v = Reflect.get(obj, p); return typeof v === 'function' ? v.bind(obj) : v; };
  const job = new Proxy(tx.job, {
    get(t, p) {
      if (p === 'update') return async (args) => { apuntes.push({ jobId: args.where.id, totalCobrado: String(args.data.totalCobrado) }); return null; };
      return pasar(t, p);
    },
  });
  return new Proxy(tx, { get: (t, p) => (p === 'job' ? job : pasar(t, p)) });
}

// ── Cifras: en céntimos enteros, para no comparar ni restar flotantes ────────────────────────────────────────
const aCentimos = (s) => {
  const m = /^(-?)(\d+)(?:\.(\d{1,2})\d*)?$/.exec(String(s).trim());
  if (!m) throw new Error(`cifra ilegible: ${s}`);
  return (m[1] ? -1 : 1) * (Number(m[2]) * 100 + Number((m[3] ?? '0').padEnd(2, '0')));
};
const deCentimos = (c) => `${c < 0 ? '-' : ''}${Math.floor(Math.abs(c) / 100)}.${String(Math.abs(c) % 100).padStart(2, '0')}`;
const conSigno = (s) => (s.startsWith('-') ? s : `+${s}`);

/**
 * Lo que haría la función real con cada candidato, SIN escribir: la llama con `clienteQueNoEscribe(tx)`. `recalc`
 * no lanza (es best-effort y lo escribe en `console.error`): se recoge lo que diga mientras corre cada trabajo, y
 * un trabajo con error, o sin `update` apuntado, sale con su estado y no se toca.
 */
export async function calcularFilas(tx, recalc, candidatos) {
  const filas = [];
  for (const c of candidatos) {
    const apuntes = []; const errores = [];
    const original = console.error;
    console.error = (...a) => { errores.push(a.map(String).join(' ')); };
    try { await recalc(Number(c.jobId), clienteQueNoEscribe(tx, apuntes)); } finally { console.error = original; }
    const base = { merchantId: Number(c.merchantId), jobId: Number(c.jobId), antes: deCentimos(aCentimos(c.antes)) };
    if (errores.length) { filas.push({ ...base, despues: null, diferencia: null, estado: 'error', error: errores[0].slice(0, 200) }); continue; }
    const ultimo = apuntes.filter((a) => a.jobId === base.jobId).at(-1);
    if (!ultimo) { filas.push({ ...base, despues: base.antes, diferencia: '0.00', estado: 'sin_escritura' }); continue; }
    const d = aCentimos(ultimo.totalCobrado) - aCentimos(base.antes);
    filas.push({ ...base, despues: deCentimos(aCentimos(ultimo.totalCobrado)), diferencia: deCentimos(d), estado: 'ok' });
  }
  return filas;
}

const consultaCandidatos = (soloMerchants) => (soloMerchants
  ? SQL_CANDIDATOS.replace('ORDER BY', `AND j.merchant_id = ANY(ARRAY[${soloMerchants.map((n) => Number(n)).filter(Number.isInteger).join(',')}]::int[])\n  ORDER BY`)
  : SQL_CANDIDATOS);

/**
 * EN SECO: una transacción READ ONLY, la consulta (sin la 47), el recuento de la 47 y las filas.
 * `soloMerchants` lo usa SOLO el test de banco, para no tocar lo de otros tests: el CLI no lo ofrece.
 */
export async function enSeco(prisma, recalc, { soloMerchants = null } = {}) {
  return prisma.$transaction(async (tx) => {
    await tx.$executeRawUnsafe('SET TRANSACTION READ ONLY');
    const candidatos = await tx.$queryRawUnsafe(consultaCandidatos(soloMerchants));
    const [{ n }] = await tx.$queryRawUnsafe(SQL_EXCLUIDOS);
    const filas = await calcularFilas(tx, recalc, candidatos);
    return { filas, excluidos: Number(n) };
  }, { maxWait: 20000, timeout: 600000 });
}

export class Parada extends Error {}

/**
 * ESCRIBE, en UNA transacción: bloquea los candidatos (`FOR UPDATE`), vuelve a calcular en seco DENTRO, exige que
 * «a tocar» sea `confirmar`, y para cada uno llama a la función real con la `tx`, relee, comprueba que quedó lo
 * calculado y escribe su AuditLog. Cualquier cosa que no cuadre lanza `Parada` y se deshace TODO.
 */
export async function escribir(prisma, recalc, recordAuditOrThrow, confirmar, { soloMerchants = null } = {}) {
  return prisma.$transaction(async (tx) => {
    const candidatos = await tx.$queryRawUnsafe(consultaCandidatos(soloMerchants));
    const ids = candidatos.map((c) => Number(c.jobId));
    if (ids.length) await tx.$queryRawUnsafe(`SELECT id FROM jobs WHERE id = ANY(ARRAY[${ids.join(',')}]::int[]) ORDER BY id FOR UPDATE`);
    const [{ n }] = await tx.$queryRawUnsafe(SQL_EXCLUIDOS);
    const filas = await calcularFilas(tx, recalc, candidatos);
    const conError = filas.filter((f) => f.estado === 'error');
    if (conError.length) throw new Parada(`${conError.length} trabajo(s) con error al calcular: no se escribe nada`);
    const aTocar = filas.filter((f) => f.estado === 'ok' && f.diferencia !== '0.00');
    if (aTocar.length !== confirmar) throw new Parada(`confirmas ${confirmar} y ahora salen ${aTocar.length} a tocar: no se escribe nada (vuelve a pasar en seco)`);
    for (const f of aTocar) {
      if (f.merchantId === MERCHANT_EXCLUIDO) throw new Parada('el merchant 47 ha llegado a la escritura');
      await recalc(f.jobId, tx);
      const r = await tx.job.findUnique({ where: { id: f.jobId }, select: { totalCobrado: true, merchantId: true } });
      if (!r || r.merchantId !== f.merchantId || deCentimos(aCentimos(String(r.totalCobrado))) !== f.despues) {
        throw new Parada(`el trabajo ${f.jobId} no quedó en ${f.despues}: no se escribe nada`);
      }
      await recordAuditOrThrow({
        merchantId: f.merchantId,
        teamMemberId: null,
        action: 'trabajo_cobrado_recalculado',
        entityType: 'job',
        entityId: f.jobId,
        meta: { antes: f.antes, despues: f.despues, motivo: 'SCRUM-2016' },
      }, tx);
    }
    return { filas, aTocar, excluidos: Number(n) };
  }, { maxWait: 20000, timeout: 600000 });
}

/** Una fila, por LISTA BLANCA: ids y cifras, nada más. */
export function lineaDeFila(f) {
  const base = `merchant=${Number(f.merchantId)} trabajo=${Number(f.jobId)} antes=${f.antes}`;
  if (f.estado === 'error') return `${base} ERROR`;
  return `${base} despues=${f.despues} diferencia=${conSigno(f.diferencia)}`;
}

/** El resumen: totales y la 47. */
export function resumen({ filas, excluidos }) {
  const aTocar = filas.filter((f) => f.estado === 'ok' && f.diferencia !== '0.00');
  const total = aTocar.reduce((s, f) => s + aCentimos(f.diferencia), 0);
  return [
    `trabajos mirados: ${filas.length}`,
    `a tocar: ${aTocar.length}`,
    `diferencia total: ${conSigno(deCentimos(total))}`,
    `con error: ${filas.filter((f) => f.estado === 'error').length}`,
    `merchant ${MERCHANT_EXCLUIDO} excluido: ${excluidos} trabajos sin mirar`,
  ];
}
