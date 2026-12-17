// SCRUM-2016 p.3 · CUÁNTOS TRABAJOS TIENEN YA COBRADA UNA FACTURA DE ALBARÁN SIN PRESUPUESTO. SOLO LECTURA.
//
// Es el recuento de ANTES del despliegue: los trabajos que, al desplegar, saldrían «falta por cobrar» de más hasta que
// se recalcule su «Cobrado». En producción todavía no están ni `facturasDeAlbaran` ni el guion ampliado, así que el
// recuento no depende de nada desplegado: solo de `@prisma/client` y de las tablas.
//
//   node contar-cobradas-de-albaran.mjs --modulo     imprime este mismo fichero como un módulo `data:` (no conecta)
//   $m = node …/contar-cobradas-de-albaran.mjs --modulo
//   & <railway.exe> ssh -s <servicio> -- node --import $m --eval=0      lo corre DENTRO del contenedor
//
// El módulo va en porcentajes (solo letras, cifras, `%`, `:`, `/` y `,`): no tiene nada que una shell pueda interpretar.
//
// Qué NO hace: escribir (transacción READ ONLY, comprobada antes de consultar), enseñar nombres, emails, teléfonos, NIF,
// números de factura ni la URL. De la 47 (PILOTO-1) sale UN número, de un `count`; está fuera en el WHERE de lo demás.
// Salidas: 0 contado · 1 fallo · 2 no es el contenedor de Railway.
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';

const MARCADAS = `marcadas AS (
    SELECT a.merchant_id, a.job_id, a.invoice_id FROM albaranes a WHERE a.invoice_id IS NOT NULL
    UNION
    SELECT a.merchant_id, a.job_id, l.invoice_id
      FROM albaran_lineas_facturadas l JOIN albaranes a ON a.id = l.albaran_id AND a.merchant_id = l.merchant_id
  ), de_albaran AS (
    SELECT DISTINCT m.merchant_id, m.job_id, i.id AS invoice_id, i.status, i.total
      FROM marcadas m
      JOIN invoices i ON i."merchantId" = m.merchant_id AND i."quoteId" IS NULL
                     AND (i.id = m.invoice_id OR i.rectifies_id = m.invoice_id)
  )`;

const SQL_LISTA = `WITH ${MARCADAS}
  SELECT j.merchant_id AS merchant, j.id AS trabajo, j.total_cobrado::text AS cobrado,
         count(*)::int AS facturas, sum(d.total)::text AS total_facturas, string_agg(d.invoice_id::text, '+' ORDER BY d.invoice_id) AS ids
    FROM de_albaran d JOIN jobs j ON j.id = d.job_id AND j.merchant_id = d.merchant_id
   WHERE j.merchant_id <> 47 AND d.status = 'paid'
   GROUP BY j.merchant_id, j.id, j.total_cobrado ORDER BY j.merchant_id, j.id`;

const SQL_CONTROL = `WITH ${MARCADAS}
  SELECT (SELECT count(*) FROM jobs WHERE merchant_id <> 47)::int AS trabajos,
         (SELECT count(*) FROM albaranes WHERE merchant_id <> 47)::int AS albaranes,
         (SELECT count(DISTINCT job_id) FROM de_albaran WHERE merchant_id <> 47)::int AS con_factura,
         (SELECT count(DISTINCT invoice_id) FROM de_albaran WHERE merchant_id <> 47)::int AS facturas,
         (SELECT count(DISTINCT invoice_id) FROM de_albaran WHERE merchant_id <> 47 AND status = 'paid')::int AS cobradas`;

const SQL_47 = `WITH ${MARCADAS}
  SELECT count(DISTINCT job_id)::int AS n FROM de_albaran WHERE merchant_id = 47 AND status = 'paid'`;

async function contar() {
  const e = process.env;
  if (!e.RAILWAY_REPLICA_ID || !e.DATABASE_URL) { console.error('🔴 esto no es el contenedor de Railway: no se conecta con nada.'); return 2; }
  console.log(`SCRUM-2016 p.3 · recuento, SOLO LECTURA · ${e.RAILWAY_SERVICE_NAME} · ${e.RAILWAY_ENVIRONMENT_NAME} · commit ${String(e.RAILWAY_GIT_COMMIT_SHA).slice(0, 9)}`);
  const { PrismaClient } = createRequire(`${process.cwd()}/package.json`)('@prisma/client');
  const db = new PrismaClient({ log: [] });
  try {
    const r = await db.$transaction(async (tx) => {
      await tx.$executeRawUnsafe('SET TRANSACTION READ ONLY');
      await tx.$executeRawUnsafe("SET LOCAL statement_timeout = '20s'");
      const [{ transaction_read_only: ro }] = await tx.$queryRawUnsafe('SHOW transaction_read_only');
      if (ro !== 'on') throw new Error('la transacción no es de solo lectura: no se consulta nada');
      return {
        lista: await tx.$queryRawUnsafe(SQL_LISTA),
        control: (await tx.$queryRawUnsafe(SQL_CONTROL))[0],
        n47: (await tx.$queryRawUnsafe(SQL_47))[0].n,
      };
    }, { maxWait: 10000, timeout: 60000 });
    const c = r.control;
    console.log(`control (sin la 47): ${c.trabajos} trabajos · ${c.albaranes} albaranes · ${c.con_factura} trabajos con factura de albarán sin presupuesto · ${c.facturas} facturas, ${c.cobradas} cobradas`);
    for (const f of r.lista) console.log(`  merchant=${f.merchant} trabajo=${f.trabajo} cobrado_guardado=${f.cobrado} facturas_cobradas=${f.facturas} ids=${f.ids} total_de_esas_facturas=${f.total_facturas}`);
    console.log(`TRABAJOS CON UNA FACTURA DE ALBARÁN COBRADA, sin la 47: ${r.lista.length}`);
    console.log(`TRABAJOS CON UNA FACTURA DE ALBARÁN COBRADA, en la 47 (solo el número): ${r.n47}`);
    return 0;
  } catch (err) {
    console.error(`🔴 FALLO (${err?.code ?? err?.name ?? 'sin código'}): ${String(err?.message ?? err).replace(/[a-z][a-z0-9+.-]*:\/\/\S+/gi, '«url tapada»').slice(-300)}`);
    return 1;
  } finally { await db.$disconnect(); }
}

if (process.argv.includes('--modulo')) {
  // Sin las líneas de comentario, y con todo lo que no sea letra o cifra en %XX.
  const codigo = readFileSync(new URL(import.meta.url), 'utf8').replace(/\r/g, '').split('\n').filter((l) => !/^\s*\/\//.test(l)).join('\n');
  const enPorcentajes = [...Buffer.from(codigo, 'utf8')].map((b) => (/[A-Za-z0-9]/.test(String.fromCharCode(b)) ? String.fromCharCode(b) : `%${b.toString(16).padStart(2, '0').toUpperCase()}`)).join('');
  process.stdout.write(`data:text/javascript,${enPorcentajes}`);
} else {
  process.exitCode = await contar();
}
