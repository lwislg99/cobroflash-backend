// src/modules/reports/app/routes/reports.routes.ts
import { Router } from 'express';
import { prisma } from '../../../../core/db/prisma';
import { originalesRectificadas, r1DeLoNoCobrado } from '../../../billing/domain/rectificadaEntera'; // SCRUM-2190c
import { cuboDeFactura, cuboDeGasto, desglosarPorEmpleado } from '../../domain/desgloseEmpleado'; // SCRUM-228
import { filasDelInforme } from '../../domain/cobrosPorCubo'; // SCRUM-488 / SCRUM-491
import { leerLibroRegistro } from '../../../invoicing/domain/libroRegistro.repo'; // SCRUM-389: un solo agregador
import { leerLibroRecibidas } from '../../../invoicing/domain/libroRecibidas.repo'; // SCRUM-1151: solo lectura (regla 38)
import { rangoTrimestre } from '../../../fiscal/modelo303/modelo303'; // SCRUM-389: un solo criterio de fechas
import { zonaDelMerchantParaElLibro } from '../../../invoicing/domain/zonaDelLibro'; // SCRUM-1872b (SCRUM-1836 c.22871)
import { diaNaturalEn } from '../../../../core/zonaDelMerchant'; // SCRUM-1872b: el día que se pinta, en la misma zona
import { avisosLibroRecibidas } from '../../../fiscal/librosAeat/librosAeat'; // SCRUM-1151: solo lectura (regla 38)
import { calcularBeneficioSobreLaBase } from '../../domain/beneficioBaseImponible'; // SCRUM-1047 (CON-06)
import { construirResumenTrimestre } from '../../domain/resumenTrimestre'; // SCRUM-1048 (CON-07a)

const router = Router();

const MONTHS_ES = ['Ene','Feb','Mar','Abr','May','Jun','Jul','Ago','Sep','Oct','Nov','Dic'];

/**
 * GET /admin/reports/pl?year=2026
 * Devuelve los 12 meses del año con:
 *   ingresos (facturas pagadas), gastos, beneficio neto
 * Además totales anuales y variación respecto al año anterior.
 */
router.get('/pl', async (req, res) => {
  try {
    const year = Number(req.query.year) || new Date().getFullYear();
    const merchantId = req.merchantId;

    const yearStart = new Date(year, 0, 1);
    const yearEnd   = new Date(year, 11, 31, 23, 59, 59, 999);
    const prevStart = new Date(year - 1, 0, 1);
    const prevEnd   = new Date(year - 1, 11, 31, 23, 59, 59, 999);

    const r1SinCobro = await r1DeLoNoCobrado(merchantId); // SCRUM-2190c
    // Facturas pagadas del año
    const paidInvoices = await prisma.invoice.findMany({
      where: {
        merchantId,
        id: { notIn: r1SinCobro },
        status: 'paid',
        paidAt: { gte: yearStart, lte: yearEnd },
      },
      select: { paidAt: true, total: true, currency: true,
        // SCRUM-228: `quoteId` distingue «no atribuible» (sin presupuesto) de «del propietario»
        // (presupuesto con `teamMemberId` null). Son cosas distintas y van a filas distintas.
        quoteId: true,
        // A15.3 (MANT-1): € cobrados que nacieron del ciclo de mantenimientos
        quote: { select: { origin: true, teamMemberId: true } },
        // SCRUM-1047 (CON-06): las líneas son lo único de lo que se puede sacar la base sin IVA.
        lines: true,
      },
    });

    // Gastos del año
    const expenses = await prisma.expense.findMany({
      where: {
        merchantId,
        date: { gte: yearStart, lte: yearEnd },
      },
      // SCRUM-228: `teamMemberId` null = propietario (SCRUM-109), nunca «sin asignar».
      // SCRUM-1047 (CON-06): `baseAmount` es la base sin IVA; `null` = sin clasificar.
      select: { date: true, amount: true, teamMemberId: true, baseAmount: true },
    });

    // Facturas pagadas año anterior (para comparación)
    const prevInvoices = await prisma.invoice.aggregate({
      where: { merchantId, id: { notIn: r1SinCobro }, status: 'paid', paidAt: { gte: prevStart, lte: prevEnd } },
      _sum: { total: true },
    });
    const prevExpenses = await prisma.expense.aggregate({
      where: { merchantId, date: { gte: prevStart, lte: prevEnd } },
      _sum: { amount: true },
    });

    // Agrupar por mes (0-11)
    const monthlyRevenue = Array(12).fill(0);
    const monthlyExpenses = Array(12).fill(0);
    const monthlyMaintenance = Array(12).fill(0); // A15.3
    let currency = 'EUR';

    for (const inv of paidInvoices) {
      const m = new Date(inv.paidAt!).getMonth();
      monthlyRevenue[m] += Number(inv.total);
      if (inv.quote?.origin === 'maintenance') monthlyMaintenance[m] += Number(inv.total);
      if (inv.currency) currency = inv.currency;
    }
    for (const exp of expenses) {
      const m = new Date(exp.date).getMonth();
      monthlyExpenses[m] += Number(exp.amount);
    }

    // SCRUM-1438 (cara 2) · la base de un trozo del año (un mes, un empleado), con la misma cuenta y las mismas
    // listas que la del año: los trozos suman `totals.revenueBase/expensesBase/profitBase` al céntimo.
    const baseDe = (
      deFactura: (inv: (typeof paidInvoices)[number]) => boolean,
      deGasto: (exp: (typeof expenses)[number]) => boolean,
    ) => {
      const { revenueBase, expensesBase, profitBase } = calcularBeneficioSobreLaBase({
        invoices: paidInvoices.filter(deFactura), expenses: expenses.filter(deGasto),
      });
      return { revenueBase, expensesBase, profitBase };
    };

    const months = MONTHS_ES.map((label, i) => ({
      month: i + 1,
      label,
      revenue:  Math.round(monthlyRevenue[i]  * 100) / 100,
      expenses: Math.round(monthlyExpenses[i] * 100) / 100,
      profit:   Math.round((monthlyRevenue[i] - monthlyExpenses[i]) * 100) / 100,
      maintenance: Math.round(monthlyMaintenance[i] * 100) / 100, // A15.3
      ...baseDe((inv) => new Date(inv.paidAt!).getMonth() === i, (exp) => new Date(exp.date).getMonth() === i),
    }));

    const totalRevenue  = monthlyRevenue.reduce((a, b) => a + b, 0);
    const totalExpenses = monthlyExpenses.reduce((a, b) => a + b, 0);
    const totalProfit   = totalRevenue - totalExpenses;

    // ── SCRUM-228 · desglose por empleado ────────────────────────────────────────────────
    //
    // Se calcula sobre `paidInvoices` y `expenses`, que son EXACTAMENTE las listas de las que
    // salen los totales de arriba. No es una consulta paralela: si lo fuera, que las partes
    // sumen el total sería una coincidencia que se rompe el día que las dos consultas divergen.
    const [miembros, negocio] = await Promise.all([
      prisma.teamMember.findMany({ where: { merchantId }, select: { id: true, name: true } }),
      prisma.merchant.findUnique({ where: { id: merchantId }, select: { name: true } }),
    ]);
    const desglose = desglosarPorEmpleado({
      invoices: paidInvoices,
      expenses,
      miembros,
      // La fila del propietario lleva el nombre del NEGOCIO, igual que en Equipo.
      nombrePropietario: negocio?.name ?? 'Propietario',
    });

    const prevRev = Number(prevInvoices._sum.total ?? 0);
    const prevExp = Number(prevExpenses._sum.amount ?? 0);

    // SCRUM-1047 (CON-06) · el beneficio SOBRE LA BASE (sin IVA), aparte del «con IVA» de
    // siempre. Sobre las MISMAS listas (`paidInvoices`, `expenses`) que arman `revenue`/`expenses`
    // arriba, para que las dos cifras no puedan divergir por venir de consultas distintas.
    // Aditivo: `totals.revenue/expenses/profit` NO cambian — la pantalla nueva (S2) lee estos.
    const baseImponible = calcularBeneficioSobreLaBase({ invoices: paidInvoices, expenses });

    return res.json({
      year,
      currency,
      months,
      totals: {
        revenue:  Math.round(totalRevenue  * 100) / 100,
        expenses: Math.round(totalExpenses * 100) / 100,
        profit:   Math.round(totalProfit   * 100) / 100,
        maintenance: Math.round(monthlyMaintenance.reduce((a, b) => a + b, 0) * 100) / 100, // A15.3
        // SCRUM-1047: con y sin IVA por separado; el beneficio se calcula sobre la base.
        // Sin claims fiscales (regla 7): el rótulo de pantalla («sobre la base») lo pone S2.
        revenueBase: baseImponible.revenueBase,
        revenueWithVat: baseImponible.revenueWithVat,
        revenueSinDesglose: baseImponible.revenueSinDesglose,
        expensesBase: baseImponible.expensesBase,
        expensesWithVat: baseImponible.expensesWithVat,
        expensesSinClasificar: baseImponible.expensesSinClasificar,
        profitBase: baseImponible.profitBase,
      },
      byEmployee: desglose.filas.map((f) => ({
        ...f,
        ...baseDe((inv) => cuboDeFactura(inv) === f.key, (exp) => cuboDeGasto(exp) === f.key),
      })),
      prevYear: {
        revenue:  Math.round(prevRev * 100) / 100,
        expenses: Math.round(prevExp * 100) / 100,
        profit:   Math.round((prevRev - prevExp) * 100) / 100,
      },
    });
  } catch (err) {
    console.error('[GET /admin/reports/pl]', err);
    res.status(500).json({ error: 'internal_error' });
  }
});

/**
 * GET /admin/reports/x2?year=YYYY — A16.1: las métricas X2 que FALTABAN
 * (tasa de aceptación, tiempo a decisión y top servicios ya viven en el funnel;
 * € de mantenimiento en /pl). Aquí: cobros por método · € generados por
 * recordatorios (pago ≤72h tras el recordatorio) · pendiente por antigüedad
 * (copy SIEMPRE neutro — prohibido "morosos", X2).
 */
router.get('/x2', async (req, res) => {
  try {
    const year = Number(req.query.year) || new Date().getFullYear();
    const merchantId = req.merchantId;
    const yearStart = new Date(year, 0, 1);
    const yearEnd = new Date(year, 11, 31, 23, 59, 59, 999);

    const paid = await prisma.invoice.findMany({
      where: { merchantId, id: { notIn: await r1DeLoNoCobrado(merchantId) }, status: 'paid', paidAt: { gte: yearStart, lte: yearEnd } },
      select: {
        total: true, paidAt: true,
        reminder7SentAt: true, reminder14SentAt: true,
        // SCRUM-491 · lo que el profesional DECLARA al marcar la factura cobrada a mano
        // (SCRUM-441 lo escribe). Sin esta línea el dato se escribía y no lo leía nadie.
        paidVia: true,
        charge: { select: { method: true, status: true } },
      },
    });

    // Cobros por método (paid_via) — el reparto vive en el dominio para poder ejercerlo en la tanda.
    //
    // 🔴 SCRUM-488 fase 2 — la clave de agrupación es el CUBO, no el valor crudo. Antes, `card` y
    // `card:stripe` eran dos filas distintas del informe **etiquetadas las dos «💳 Tarjeta»**: el
    // profesional veía dos filas idénticas con importes distintos y en ninguna parte el total de lo
    // cobrado con tarjeta. Lo que `cuboDeCobro` no clasifica NO se agrupa: sale como salía.
    //
    // 🔴 SCRUM-491 — el MÉTODO sale de `Charge.method` o de `Invoice.paidVia`, y el REGISTRO («lo
    // marcó una persona») deja de ocupar esa columna: aquí se fabricaba un `'manual'` que se
    // pintaba «✍️ Marcado a mano» en el sitio donde va por dónde entró el dinero. Sale contado
    // aparte en `marcadosAMano` — el hecho es real y no se borra; DÓNDE se enseña es microcopy.
    const { byMethod, marcadosAMano } = filasDelInforme(paid);

    let reminderEur = 0;
    const H72 = 72 * 3600 * 1000;
    for (const inv of paid) {
      // € por recordatorios: pagó ≤72h después de CUALQUIERA de los dos avisos.
      // ⚠️ SCRUM-117: `reminderXSentAt` solo significa «se envió» DESDE SCRUM-116 (deploy
      // 2026-07-23 15:22 UTC). Antes se marcaba aunque el WhatsApp fallara, así que una fecha
      // ANTERIOR a esa podría ser un recordatorio que nunca salió — y NO hay dato guardado para
      // distinguirlo (el fallo pre-116 no dejó rastro: ni WhatsAppMessage ni customerEvent). Se
      // evaluó un SUELO de fiabilidad en la lectura (contar solo `reminderXSentAt >= 2026-07-23`),
      // pero un COUNT read-only contra prod el 23-jul dio 0 filas pre-fix sumando aquí (0 €):
      // montar el suelo infra-reportaría PARA SIEMPRE una era vacía. Decisión (fundador):
      // documentar, sin suelo. Si algún día esta métrica abarca un periodo con volumen real
      // pre-116, reabrir SCRUM-117 (nulear el histórico NO es opción: es el candado del cron).
      const paidTs = inv.paidAt ? new Date(inv.paidAt).getTime() : 0;
      const after = (d: Date | null) => !!d && paidTs >= new Date(d).getTime() && paidTs - new Date(d).getTime() <= H72;
      if (after(inv.reminder7SentAt) || after(inv.reminder14SentAt)) reminderEur += Number(inv.total);
    }

    // Pendiente por antigüedad (foto de HOY, no del año)
    const pending = await prisma.invoice.findMany({
      where: { merchantId, status: 'pending', id: { notIn: await originalesRectificadas([merchantId]) } },
      select: { total: true, createdAt: true },
    });
    const buckets = [
      { bucket: '0-7', label: 'Menos de 7 días', maxDays: 7, count: 0, eur: 0 },
      { bucket: '8-30', label: '8-30 días', maxDays: 30, count: 0, eur: 0 },
      { bucket: '31-60', label: '31-60 días', maxDays: 60, count: 0, eur: 0 },
      { bucket: '60+', label: 'Más de 60 días', maxDays: Infinity, count: 0, eur: 0 },
    ];
    const now = Date.now();
    for (const inv of pending) {
      const days = (now - new Date(inv.createdAt).getTime()) / 86_400_000;
      const b = buckets.find((x) => days <= x.maxDays)!;
      b.count += 1; b.eur += Number(inv.total);
    }

    return res.json({
      year,
      byMethod,
      // 🔴 SCRUM-491 · EL REGISTRO, SIN PINTAR TODAVÍA — y sin borrar. Cuánto de la caja lo apuntó
      // una persona en vez de una pasarela es un hecho REAL y útil, y hasta SCRUM-491 salía en la
      // columna del método diciendo «✍️ Marcado a mano», que contesta otra pregunta. DÓNDE se le
      // enseña al profesional es microcopy y lo aprueba el asesor (regla 30): viaja aquí, contado y
      // con su importe, para que quien lo decida no tenga que volver a deducirlo. La vista NO lo
      // lee — si algún día lo pinta, el texto pasa antes por el asesor.
      marcadosAMano,
      reminderEur: Math.round(reminderEur * 100) / 100,
      aging: buckets.map(({ bucket, label, count, eur }) => ({ bucket, label, count, eur: Math.round(eur * 100) / 100 })),
      pendingTotal: Math.round(pending.reduce((a, i) => a + Number(i.total), 0) * 100) / 100,
    });
  } catch (err) {
    console.error('[GET /admin/reports/x2]', err);
    res.status(500).json({ error: 'internal_error' });
  }
});

/**
 * GET /admin/reports/vat?year=2026&quarter=2
 * Resumen de IVA REPERCUTIDO del trimestre (los datos que el profesional copia
 * en el modelo 303): base imponible y cuota por tipo de IVA, desde las líneas
 * de las facturas EMITIDAS en el trimestre (criterio de devengo = fecha de
 * emisión, independiente de si están cobradas). Las rectificativas (R1, líneas
 * en negativo) restan. Las facturas antiguas sin líneas no se pueden desglosar:
 * se excluyen del cuadro y se informan aparte (`excluded`).
 */
router.get('/vat', async (req, res) => {
  try {
    const now = new Date();
    const year = Number(req.query.year) || now.getFullYear();
    const qRaw = Number(req.query.quarter) || Math.floor(now.getMonth() / 3) + 1;
    const quarter = Math.min(4, Math.max(1, qRaw));

    // SCRUM-389 · el periodo lo fija `rangoTrimestre`, el MISMO que usa el 303. Antes se
    // construía aquí con las mismas dos líneas, y dos copias del mismo criterio de fechas es
    // exactamente cómo empiezan a discrepar dos cifras que deberían ser una.
    // SCRUM-1872b (SCRUM-1836 c.22871) · con la zona del comercio, como el 303 y los libros desde
    // 1445f: sin ella el borde era el de la zona del PROCESO. Falla cerrado si no se lee el comercio.
    const zona = await zonaDelMerchantParaElLibro(prisma, req.merchantId);
    const { desde: from, hasta: to } = rangoTrimestre(year, quarter, zona);

    // Y los euros salen del LIBRO (SCRUM-296), no de una lectura propia: es la única forma de
    // que Informes, el Libro y el 303 no puedan decir tres cifras distintas del mismo trimestre.
    const libro = await leerLibroRegistro(prisma, { merchantId: req.merchantId, desde: from, hasta: to });

    const rateMap = new Map<number, { base: number; cuota: number }>();
    let currency = 'EUR';
    let excludedCount = 0;
    let excludedTotal = 0;

    for (const a of libro.asientos) {
      if (a.moneda) currency = a.moneda;
      // Sin desglose no entra en el cuadro y se informa aparte — el mismo criterio de siempre.
      if (a.porTipo.length === 0) {
        excludedCount += 1;
        excludedTotal += a.total ?? 0;
        continue;
      }
      for (const e of a.porTipo) {
        const acc = rateMap.get(e.tipo) ?? { base: 0, cuota: 0 };
        acc.base += e.base;
        acc.cuota += e.cuota;
        rateMap.set(e.tipo, acc);
      }
    }

    // ⚠️ Las filas SIN NÚMERO cambian de sitio, y se dice: antes sus euros entraban en el cuadro
    // (el lector viejo no miraba el número); ahora el Libro las aparta, así que van al aviso de
    // «no incluidas», donde se pueden revisar a mano. Medido antes de tocar nada: con los datos
    // que el código puede producir hoy no existe ninguna —`formatInvoiceNumber` nunca devuelve
    // cadena vacía y los siete `invoice.create` del árbol sacan el número de
    // `allocateInvoiceNumber`—, así que ninguna cifra que el profesional haya visto cambia.
    excludedCount += libro.sinNumero;
    excludedTotal += libro.sinNumeroImporte;

    const r2 = (n: number) => Math.round(n * 100) / 100;
    const rates = [...rateMap.entries()]
      .map(([rate, v]) => ({ rate, base: r2(v.base), cuota: r2(v.cuota) }))
      .sort((a, b) => b.rate - a.rate);

    return res.json({
      year,
      quarter,
      from: diaNaturalEn(from, zona), // SCRUM-1872b: el día en la zona del comercio
      to: diaNaturalEn(to, zona),
      currency,
      rates,
      totals: {
        base:  r2(rates.reduce((a, e) => a + e.base, 0)),
        cuota: r2(rates.reduce((a, e) => a + e.cuota, 0)),
      },
      // `miradas` es lo que contaba `invoices.length`: TODAS las filas del periodo, entren o no
      // en el cuadro.
      invoiceCount: libro.miradas,
      excluded: { count: excludedCount, total: r2(excludedTotal) },
    });
  } catch (err) {
    console.error('[GET /admin/reports/vat]', err);
    res.status(500).json({ error: 'internal_error' });
  }
});

/**
 * GET /admin/reports/resumen-trimestre?year=2026&quarter=2 — SCRUM-1048 (CON-07a)
 *
 * IVA repercutido, IVA soportado y su diferencia, como BORRADOR para el asesor (regla 7: nunca
 * «lo que debes» ni «Hacienda»). El repercutido sale del mismo libro y el mismo periodo que
 * `/vat` (SCRUM-296/389 — un solo agregador, un solo criterio de fechas); el soportado es nuevo
 * aquí, sobre `Expense.vatRate/vatAmount/vatDeducible` (SCRUM-403), sumando SOLO lo que el
 * profesional ya marcó — esta ruta no decide qué gasto es deducible.
 *
 * Las retenciones sufridas NO están: `Invoice` no guarda la retención aplicada (falta el ALTER
 * de SCRUM-293/A2). El campo `retenciones.disponible` lo dice, en vez de devolver un 0,00 que
 * afirmaría «no hubo» cuando lo cierto es «no se guarda todavía».
 *
 * SCRUM-1151 (CON-07b) · `gastosNoDeducibleDeclarados` y `avisosLibroRecibidas` son ADITIVOS:
 * la nota firmada «N gastos… no los has marcado como IVA deducible» (Jira SCRUM-1049) necesita
 * el MISMO conteo que pinta `/admin/libros/recibidas.json` sobre sus filas —
 * `deducible !== 'Sí'` sobre asientos CON base—, no `ivaSoportado.noDeducible.count +
 * ivaSoportado.sinClasificar.count`: medido con 2000 lotes aleatorios, las dos sumas difieren en
 * 1718 casos (`sinClasificar` de `calcularIvaSoportado` también cuenta gastos con base pero SIN
 * `vatRate`/`vatAmount`, que el libro sigue contando como asiento). Cablear la nota a la suma
 * equivocada le cambiaría el significado a un texto firmado sin que nadie lo notara (regla 39).
 * Por eso se reutiliza `leerLibroRecibidas`/`avisosLibroRecibidas` (solo lectura, regla 38) en
 * vez de derivarlo de `resumen.ivaSoportado`.
 */
router.get('/resumen-trimestre', async (req, res) => {
  try {
    const now = new Date();
    const year = Number(req.query.year) || now.getFullYear();
    const qRaw = Number(req.query.quarter) || Math.floor(now.getMonth() / 3) + 1;
    const quarter = Math.min(4, Math.max(1, qRaw));

    // SCRUM-1872b · la misma zona que `/vat`: el mismo trimestre, los mismos bordes.
    const zona = await zonaDelMerchantParaElLibro(prisma, req.merchantId);
    const { desde: from, hasta: to } = rangoTrimestre(year, quarter, zona);

    // Mismo libro que `/vat`: si este resumen leyera las facturas por su cuenta, el repercutido
    // de las dos rutas podría acabar diciendo cifras distintas del mismo trimestre.
    const libro = await leerLibroRegistro(prisma, { merchantId: req.merchantId, desde: from, hasta: to });

    let facturasSinDesgloseCount = 0;
    let facturasSinDesgloseImporte = 0;
    const repercutidoPorTipo: { tipo: number; base: number; cuota: number }[] = [];
    for (const a of libro.asientos) {
      if (a.porTipo.length === 0) {
        facturasSinDesgloseCount += 1;
        facturasSinDesgloseImporte += a.total ?? 0;
        continue;
      }
      repercutidoPorTipo.push(...a.porTipo);
    }
    facturasSinDesgloseCount += libro.sinNumero;
    facturasSinDesgloseImporte += libro.sinNumeroImporte;

    // Gastos del MISMO periodo, por fecha de apunte — mismo criterio que `/pl` y
    // `beneficioBaseImponible` (SCRUM-1047).
    const expenses = await prisma.expense.findMany({
      where: { merchantId: req.merchantId, date: { gte: from, lte: to } },
      select: { amount: true, vatRate: true, vatAmount: true, baseAmount: true, vatDeducible: true },
    });

    const resumen = construirResumenTrimestre({ año: year, trimestre: quarter, repercutidoPorTipo, expenses });

    // SCRUM-1151: MISMO periodo, MISMO libro que pintaría `/admin/libros/recibidas.json` — solo
    // se cuenta, no se suma ninguna cuota aquí (eso ya lo hace `construirResumenTrimestre` arriba).
    const libroRecibidas = await leerLibroRecibidas(prisma, { merchantId: req.merchantId, desde: from, hasta: to });
    const gastosNoDeducibleDeclarados = libroRecibidas.asientos
      .filter((a) => a.deducible !== true).length;
    // `avisos[0]` es siempre el de formato provisional (SCRUM-1040); la nota firmada solo quiere
    // los que importan de verdad («N gastos sin datos de IVA no figuran…»).
    const avisosLibroRecibidasSinFormato = avisosLibroRecibidas(libroRecibidas).slice(1);

    return res.json({
      ...resumen,
      from: diaNaturalEn(from, zona), // SCRUM-1872b: el día en la zona del comercio
      to: diaNaturalEn(to, zona),
      facturasSinDesglose: {
        count: facturasSinDesgloseCount,
        importe: Math.round(facturasSinDesgloseImporte * 100) / 100,
      },
      invoiceCount: libro.miradas,
      expenseCount: expenses.length,
      gastosNoDeducibleDeclarados,
      avisosLibroRecibidas: avisosLibroRecibidasSinFormato,
    });
  } catch (err) {
    console.error('[GET /admin/reports/resumen-trimestre]', err);
    res.status(500).json({ error: 'internal_error' });
  }
});

export default router;
