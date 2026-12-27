// tests/scrum2195-volver-a-facturar.test.mjs — SCRUM-2195
//
// AL ANULAR O RECTIFICAR ENTERA UNA FACTURA, LO QUE LLEVABA SE PUEDE VOLVER A FACTURAR, una sola vez. Permisos del
// fundador (24-dic-2026): SCRUM-1656 c.24898 (que se pueda) y c.24903 (también la ya pagada, sin mandar avisos
// solos; y no anular una que ya está rectificada entera).
//
// Las rutas de `dist/` sobre una base en memoria con estado que DESHACE la transacción que falla
// (`_banco-volver-a-facturar.mjs`). QUÉ NO MIDE: dos peticiones a la vez, las restricciones del esquema ni las
// puertas de albarán. Eso, contra Postgres: docs/master/evidencias/SCRUM-2195/cruce.mjs.
import test from 'node:test';
import assert from 'node:assert/strict';
import { AJENO, CLIENTE, L, NEGOCIO, base, empezar, pedir, trabajo } from './_banco-volver-a-facturar.mjs';
import { requiere, rutaDe } from './_banco-emision-con-estado.mjs';

const { facturasQueValen, tramosDelPlan } = requiere(rutaDe('dist/modules/quotes/domain/facturasQueValen.js'));
const { sendInvoicePaymentReminders } = requiere(rutaDe('dist/modules/billing/domain/invoiceReminder.service.js'));
const { sustitutasSinEnviar } = requiere(rutaDe('dist/modules/jobs/domain/sustitutasSinEnviar.js'));

export const MUTACIONES_QUE_ME_TUMBAN = [
  {
    fichero: 'src/modules/quotes/domain/facturasQueValen.ts',
    de: "if (f.status === 'annulled') return false;",
    a: '',
    cae: 'SCRUM-2195 · ① la regla: anulada y rectificada entera no valen; la rectificada en parte sí',
  },
  {
    fichero: 'src/modules/quotes/domain/facturasQueValen.ts',
    de: "return !(f.type === 'R1' && f.rectifiesId != null && rectificadas.has(f.rectifiesId));",
    a: 'return true;',
    cae: 'SCRUM-2195 · ① la regla: anulada y rectificada entera no valen; la rectificada en parte sí',
  },
  { // Vuelve el recuento a secas: con el anticipo anulado y el resto vivo, «una emitida» señala otra vez el resto.
    fichero: 'src/modules/quotes/domain/facturasQueValen.ts',
    de: 'if (valen.length === todas.length) {',
    a: 'if (true) {',
    cae: 'SCRUM-2195 · ② 🔴 anular el anticipo libera el anticipo, no el resto',
  },
  {
    fichero: 'src/modules/jobs/domain/soltarLoFacturado.ts',
    de: 'if (partes.length > 0) await tx.parteTrabajo.updateMany({ where: suyo, data: { invoiceId: null } });',
    a: '',
    cae: 'SCRUM-2195 · ③ 🔴 anular o rectificar entera suelta partes, gastos, albaranes y líneas; nada de otra factura ni de otro negocio',
  },
  {
    fichero: 'src/modules/jobs/domain/soltarLoFacturado.ts',
    de: 'if (gastos.length > 0) await tx.expense.updateMany({ where: suyo, data: { invoiceId: null } });',
    a: '',
    cae: 'SCRUM-2195 · ③ 🔴 anular o rectificar entera suelta partes, gastos, albaranes y líneas; nada de otra factura ni de otro negocio',
  },
  {
    fichero: 'src/modules/jobs/domain/soltarLoFacturado.ts',
    de: 'await tx.albaran.updateMany({ where: suyo, data: { invoiceId: null } });',
    a: '',
    cae: 'SCRUM-2195 · ③ 🔴 anular o rectificar entera suelta partes, gastos, albaranes y líneas; nada de otra factura ni de otro negocio',
  },
  {
    fichero: 'src/modules/jobs/domain/soltarLoFacturado.ts',
    de: 'await tx.albaranLineaFacturada.deleteMany({ where: suyo });',
    a: '',
    cae: 'SCRUM-2195 · ③ 🔴 anular o rectificar entera suelta partes, gastos, albaranes y líneas; nada de otra factura ni de otro negocio',
  },
  {
    fichero: 'src/modules/jobs/domain/soltarLoFacturado.ts',
    de: 'const suyo = { merchantId, invoiceId };',
    a: 'const suyo = { invoiceId };',
    cae: 'SCRUM-2195 · ③ 🔴 anular o rectificar entera suelta partes, gastos, albaranes y líneas; nada de otra factura ni de otro negocio',
  },
  { // La parcial soltaría como la entera.
    fichero: 'src/modules/quotes/domain/facturasQueValen.repo.ts',
    de: 'else if (esPorElImporteEntero({ total: original.total }, { total: r1.total })) enteras',
    a: 'else enteras',
    cae: 'SCRUM-2195 · ③ una rectificativa parcial no libera nada',
  },
  { // La constancia sale de la transacción: se rectifica aunque no se pueda escribir qué se soltó.
    fichero: 'src/modules/system/app/routes/invoicesAdmin.routes.ts',
    de: "      await recordAuditOrThrow({\n        merchantId: req.merchantId, teamMemberId: req.teamMemberId ?? null,\n        action: 'factura_rectificada'",
    a: "      recordAudit({\n        merchantId: req.merchantId, teamMemberId: req.teamMemberId ?? null,\n        action: 'factura_rectificada'",
    cae: 'SCRUM-2195 · ④ 🔴 si falla a mitad, la rectificativa entera se deshace: ni documento, ni número, ni nada suelto',
  },
  {
    fichero: 'src/modules/system/app/routes/invoicesAdmin.routes.ts',
    de: "      await recordAuditOrThrow({\n        merchantId: req.merchantId!, teamMemberId: req.teamMemberId ?? null,\n        action: 'factura_anulada'",
    a: "      recordAudit({\n        merchantId: req.merchantId!, teamMemberId: req.teamMemberId ?? null,\n        action: 'factura_anulada'",
    cae: 'SCRUM-2195 · ④ 🔴 si no se puede escribir lo soltado, no se anula',
  },
  { // Una puerta detrás de otra: vuelven a contar todas las facturas.
    fichero: 'src/modules/system/app/routes/quotesAdmin.routes.ts',
    de: 'const tramoPrevio = tramoTrasEmitidas(tramosDelPlan(quote, quote.Invoice, rectificadas).siguiente ?? plan.length);',
    a: 'const tramoPrevio = tramoTrasEmitidas((quote.Invoice || []).length);',
    cae: 'SCRUM-2195 · ② 🔴 el presupuesto de una vez se vuelve a facturar, y solo una vez',
  },
  { // Y dentro de la transacción.
    fichero: 'src/modules/quotes/domain/facturasQueValen.repo.ts',
    de: 'return siguiente ?? resolveBillingPlan(quote).length;',
    a: 'return emitidas;',
    cae: 'SCRUM-2195 · ② 🔴 el presupuesto de una vez se vuelve a facturar, y solo una vez',
  },
  {
    fichero: 'src/modules/system/app/routes/quotesAdmin.routes.ts',
    de: 'const existingInvoices = facturasQueValen(quote.Invoice, rectificadas);',
    a: 'const existingInvoices = quote.Invoice;',
    cae: 'SCRUM-2195 · ② 🔴 a mano: se vuelve a facturar, y solo una vez',
  },
  {
    fichero: 'src/modules/system/app/routes/quotesAdmin.routes.ts',
    de: 'if (facturasQueValen(suyas, rectificadas).length > 0) return null;',
    a: 'if (suyas.length > 0) return null;',
    cae: 'SCRUM-2195 · ② 🔴 a mano: se vuelve a facturar, y solo una vez',
  },
  {
    fichero: 'src/modules/invoicing/domain/facturaDelTrabajo.ts',
    de: 'const suyas = emitidas === 0 ? 0 : facturasQueValen(await facturasDelPresupuesto(tx, merchantId, presupuestoId), rectificadas).length;',
    a: 'const suyas = emitidas;',
    cae: 'SCRUM-2195 · ② 🔴 la factura del trabajo se vuelve a hacer entera, y solo una vez',
  },
  {
    fichero: 'src/modules/jobs/domain/facturableDelTrabajo.ts',
    de: 'facturasQueValen(delPresupuesto, await rectificadasEntre(merchantId, delPresupuesto))',
    a: 'delPresupuesto',
    cae: 'SCRUM-2195 · ② 🔴 la factura del trabajo se vuelve a hacer entera, y solo una vez',
  },
  {
    fichero: 'src/modules/jobs/app/routes/jobs.routes.ts',
    de: 'const emitted = tramosDelPlan(quote, quote.Invoice, rectificadas).siguiente ?? plan.length;',
    a: 'const emitted = quote.Invoice.length;',
    cae: 'SCRUM-2195 · ② 🔴 «cobrar el resto» vuelve a cobrar el tramo que quedó libre',
  },
  {
    fichero: 'src/modules/system/app/routes/quotesAdmin.routes.ts',
    de: 'const val = validarEdicionPlan((quote as any).customBillingPlan, req.body?.customBillingPlan, ocupados);',
    a: 'const val = validarEdicionPlan((quote as any).customBillingPlan, req.body?.customBillingPlan, emitidas);',
    cae: 'SCRUM-2195 · ② el plan: el tramo libre se puede cambiar y el facturado no',
  },
  { // Pasada de frenada: ni la rectificada en parte se podría anular.
    fichero: 'src/modules/system/app/routes/invoicesAdmin.routes.ts',
    de: 'if (r1?.rectifiesId === invoice.id && esPorElImporteEntero(invoice, r1)) throw',
    a: 'if (r1?.rectifiesId === invoice.id) throw',
    cae: 'SCRUM-2195 · ⑥ 🔴 la rectificada entera no se anula; la rectificada en parte, sí',
  },
  {
    fichero: 'src/modules/system/app/routes/invoicesAdmin.routes.ts',
    de: 'throw new RectificadaMientrasSeAnulaba();',
    a: 'void 0;',
    cae: 'SCRUM-2195 · ⑥ 🔴 la R1 que entra mientras se anula, o mientras se rectifica, para la segunda',
  },
  {
    fichero: 'src/modules/system/app/routes/invoicesAdmin.routes.ts',
    de: 'if (yaRectificada?.rectifiesId === id) return',
    a: 'if (false) return',
    cae: 'SCRUM-2195 · ⑥ 🔴 la R1 que entra mientras se anula, o mientras se rectifica, para la segunda',
  },
  {
    fichero: 'src/modules/billing/domain/invoiceReminder.service.ts',
    de: ', ...await sustitutasSinEnviar(lesToca)',
    a: '',
    cae: 'SCRUM-2195 · ⑦ 🔴 la nueva de una ya cobrada no se recuerda hasta que alguien la envía',
  },
  { // Deja de mirar si ya se envió: la nueva no se recordaría nunca.
    fichero: 'src/modules/jobs/domain/sustitutasSinEnviar.ts',
    de: "status: 'pending', chargeId: null }",
    a: "status: 'pending' }",
    cae: 'SCRUM-2195 · ⑦ 🔴 la nueva de una ya cobrada no se recuerda hasta que alguien la envía',
  },
  { // Pasada de frenada: calla a cualquiera de ese presupuesto.
    fichero: 'src/modules/jobs/domain/sustitutasSinEnviar.ts',
    de: 'if (nueva) salida.add(nueva.id);',
    a: 'for (const f of deSuPresupuesto) salida.add(f.id);',
    cae: 'SCRUM-2195 · ⑦ CONTROL: las demás se recuerdan como siempre',
  },
  {
    fichero: 'src/modules/jobs/domain/sustitutasSinEnviar.ts',
    de: 'for (const m of marcas) if (m.invoiceId != null) salida.add(m.invoiceId);',
    a: '',
    cae: 'SCRUM-2195 · ⑦ 🔴 tampoco se recuerda la que lleva lo soltado sin venir de un presupuesto',
  },
  {
    fichero: 'src/modules/jobs/domain/sustitutasSinEnviar.ts',
    de: "OR: [{ id: { in: [...salida] } }, ...aCiegas]",
    a: "id: { in: [...salida] }",
    cae: 'SCRUM-2195 · ⑦ 🔴 sin la fila de lo soltado, calla: solo las posteriores de ese cliente y sin enviar',
  },
  {
    fichero: 'src/modules/jobs/domain/sustitutasSinEnviar.ts',
    de: "&& !conFila.has(r.rectifiesId)",
    a: "",
    cae: 'SCRUM-2195 · ⑦ 🔴 sin la fila de lo soltado, calla: solo las posteriores de ese cliente y sin enviar',
  },
  {
    fichero: 'src/modules/jobs/domain/sustitutasSinEnviar.ts',
    de: "customerId: r.rectifies!.customerId, id: { gt: r.id }",
    a: "id: { gt: r.id }",
    cae: 'SCRUM-2195 · ⑦ 🔴 sin la fila de lo soltado, calla: solo las posteriores de ese cliente y sin enviar',
  },
  {
    fichero: 'src/modules/jobs/domain/sustitutasSinEnviar.ts',
    de: "customerId: r.rectifies!.customerId, id: { gt: r.id }",
    a: "customerId: r.rectifies!.customerId",
    cae: 'SCRUM-2195 · ⑦ 🔴 sin la fila de lo soltado, calla: solo las posteriores de ese cliente y sin enviar',
  },
  {
    fichero: 'src/modules/jobs/domain/job.service.ts',
    de: '...(sinCobro.length ? { id: { notIn: sinCobro } } : {})',
    a: '',
    cae: 'SCRUM-2195 · ⑧ 🔴 cobrada la nueva, el trabajo dice lo cobrado y no cero',
  },
  {
    fichero: 'src/modules/jobs/domain/job.service.ts',
    de: 'return inv?.rectifiesId == null ? []',
    a: 'return true || inv?.rectifiesId == null ? []',
    cae: 'SCRUM-2195 · ⑧ 🔴 rectificada la cobrada de un parte, su trabajo deja de contar ese dinero',
  },
  {
    fichero: 'src/modules/jobs/domain/job.service.ts',
    de: 'if (!tuvoFacturas) {',
    a: '{',
    cae: 'SCRUM-2195 · ⑧ 🔴 rectificada la cobrada de un parte, su trabajo deja de contar ese dinero',
  },
  {
    fichero: 'src/modules/jobs/domain/soltarLoFacturado.ts',
    de: "entityType: 'invoice', entityId: invoiceId }, // regla 2",
    a: "entityType: 'invoice' }, // regla 2",
    cae: 'SCRUM-2195 · ⑧ 🔴 rectificada la cobrada de un parte, su trabajo deja de contar ese dinero',
  },
  {
    fichero: 'src/modules/system/app/routes/invoicesAdmin.routes.ts',
    de: 'recalcJobCobradoForInvoice(rect.id)',
    a: 'Promise.resolve()',
    cae: 'SCRUM-2195 · ⑧ 🔴 rectificada la cobrada de un parte, su trabajo deja de contar ese dinero',
  },
  {
    fichero: 'src/modules/system/app/routes/invoicesAdmin.routes.ts',
    de: 'recalcJobCobradoForInvoice(rect.id)',
    a: 'recalcJobCobradoForInvoice(original.id)',
    cae: 'SCRUM-2195 · ⑧ 🔴 rectificada la cobrada de un parte, su trabajo deja de contar ese dinero',
  },
  {
    fichero: 'src/modules/system/app/routes/invoicesAdmin.routes.ts',
    de: 'recalcJobCobradoForInvoice(rect.id)',
    a: 'Promise.resolve()',
    cae: 'SCRUM-2195 · ⑧ 🔴 rectificada la cobrada de un presupuesto, el trabajo no dice cobrado hasta que se cobra la nueva',
  },
  {
    fichero: 'src/modules/system/app/routes/invoicesAdmin.routes.ts',
    de: 'recalcJobCobradoForInvoice(rect.id)',
    a: 'await prisma.job.update({ where: { id: 80 }, data: {} }); Promise.resolve()',
    cae: 'SCRUM-2195 · ⑧ 🔴 si el recálculo falla, la rectificativa sale igual',
  },
];

const FACT = 'system/app/routes/invoicesAdmin'; const PRES = 'system/app/routes/quotesAdmin'; const TRAB = 'jobs/app/routes/jobs';
const DE = (id) => ({ params: { id: String(id) } });
const anular = (id, mas) => pedir(FACT, 'post', '/:id/annul', { ...DE(id), body: { motivo: 'duplicada' }, ...mas });
const rectificar = (id) => pedir(FACT, 'post', '/:id/rectify', DE(id));
const facturarPresupuesto = (id = 600) => pedir(PRES, 'post', '/:id/invoice', DE(id));
const facturarTrabajo = (body) => pedir(TRAB, 'post', '/:id/facturar', { ...DE(80), body });
const MODOS = [['anular', anular, 200], ['rectificar', rectificar, 201]];
const facturas = () => base.tablas.invoice;
const ultima = () => facturas().at(-1);
const cobrar = (f) => Object.assign(f, { status: 'paid', paidAt: new Date() });
const enviados = () => globalThis.__waDryRunOutbox.length;
const es = (r, estado, que) => { assert.equal(r.estado, estado, `🔴 ${que}: ${r.estado} ${JSON.stringify(r.cuerpo)}`); return r.cuerpo; };
test.beforeEach(empezar);

// ── ① LA REGLA ──────────────────────────────────────────────────────────────────────────────────
const F = (id, mas = {}) => ({ id, status: 'pending', type: 'F1', rectifiesId: null, total: '605.00', stageLabel: null, ...mas });

test('SCRUM-2195 · ① la regla: anulada y rectificada entera no valen; la rectificada en parte sí', () => {
  const lista = [F(1), F(2, { status: 'annulled' }), F(3, { status: 'paid' }), F(4, { type: 'R1', status: 'paid', rectifiesId: 3, total: '-605.00' }), F(5, { status: 'paid' }), F(6, { type: 'R1', status: 'paid', rectifiesId: 5, total: '-10.00' })];
  assert.deepEqual(facturasQueValen(lista, new Set([3])).map((f) => f.id), [1, 5, 6]);
  assert.deepEqual(facturasQueValen([F(7, { status: null })]).map((f) => f.id), [7], 'sin estado, cuenta: falla cerrado');
});

test('SCRUM-2195 · ① por tramos queda libre ESE tramo, y solo ése', () => {
  const mitades = { discountGlobalAmount: null, paymentTerms: 'FIFTY_FIFTY', customBillingPlan: null, total: '1210.00', lines: [L('Obra', 1000)] };
  const libres = (facturas_, rect) => tramosDelPlan(mitades, facturas_, new Set(rect)).libres;
  assert.deepEqual(libres([F(1), F(2)], []), [], 'las dos vivas');
  assert.deepEqual(libres([F(1, { status: 'annulled' }), F(2)], []), [0], 'anulado el primero');
  assert.deepEqual(libres([F(1), F(2, { status: 'annulled' })], []), [1], 'anulado el segundo');
  const r1 = F(3, { type: 'R1', status: 'paid', rectifiesId: 1, total: '-605.00' });
  assert.deepEqual(libres([F(1), F(2), r1], [1]), [0], 'rectificado entero el primero');
  const medida = { ...mitades, paymentTerms: null, customBillingPlan: [{ label: 'Anticipo', percentage: 0.3 }, { label: 'Final', percentage: 0.7 }] };
  const final = F(2, { total: '847.00', stageLabel: 'Final' });
  assert.deepEqual(tramosDelPlan(medida, [F(1, { status: 'annulled', total: '363.00', stageLabel: 'Anticipo' }), final]).libres, [0]);
});

// ── ② LAS PUERTAS ───────────────────────────────────────────────────────────────────────────────
test('SCRUM-2195 · ② 🔴 el presupuesto de una vez se vuelve a facturar, y solo una vez', async () => {
  for (const [modo, soltar, bien] of MODOS) {
    empezar(); trabajo();
    es(await facturarPresupuesto(), 201, 'la primera');
    const vieja = ultima();
    es(await facturarPresupuesto(), 409, 'con ella viva');
    es(await soltar(vieja.id), bien, modo);
    es(await facturarPresupuesto(), 201, `${modo}: la nueva`);
    assert.equal(Number(ultima().total), 1210);
    assert.notEqual(ultima().number, vieja.number, 'lleva su propio número');
    es(await facturarPresupuesto(), 409, `${modo}: y ya no más`);
  }
});

test('SCRUM-2195 · ② 🔴 anular el anticipo libera el anticipo, no el resto', async () => {
  for (const [modo, soltar, bien] of MODOS) {
    for (const cual of [0, 1]) {
      empezar();
      trabajo({ customBillingPlan: [{ label: 'Anticipo', percentage: 0.3 }, { label: 'Final', percentage: 0.7 }], paymentTerms: null });
      es(await facturarPresupuesto(), 201, 'el anticipo'); es(await facturarPresupuesto(), 201, 'el final');
      const dos = [...facturas()];
      assert.deepEqual(dos.map((f) => f.stageLabel), ['Anticipo', 'Final'], '🔴 SUELO');
      es(await soltar(dos[cual].id), bien, modo);
      es(await facturarPresupuesto(), 201, `${modo}: el tramo libre`);
      assert.deepEqual([ultima().stageLabel, Number(ultima().total)], [dos[cual].stageLabel, Number(dos[cual].total)], modo);
      es(await facturarPresupuesto(), 409, `${modo}: el otro sigue facturado`);
    }
  }
});

test('SCRUM-2195 · ② 🔴 a mano: se vuelve a facturar, y solo una vez', async () => {
  const aMano = () => pedir(PRES, 'post', '/:id/invoice-manual', DE(600));
  for (const [modo, soltar, bien] of MODOS) {
    empezar(); trabajo({ paymentTerms: 'MANUAL' });
    es(await aMano(), 201, 'la primera');
    assert.equal(es(await aMano(), 409, 'viva').error, 'already_invoiced');
    es(await soltar(ultima().id), bien, modo);
    es(await aMano(), 201, `${modo}: la nueva`);
    assert.equal(es(await aMano(), 409, 'y ya no más').error, 'already_invoiced');
  }
});

test('SCRUM-2195 · ② 🔴 «cobrar el resto» vuelve a cobrar el tramo que quedó libre', async () => {
  const cobrarResto = () => pedir(TRAB, 'post', '/:id/collect-rest', DE(80));
  for (const [modo, soltar, bien] of MODOS) {
    empezar(); trabajo({ paymentTerms: 'FIFTY_FIFTY' });
    base.tablas.job[0].status = 'terminado';
    es(await facturarPresupuesto(), 201, 'el primero');
    es(await cobrarResto(), 200, 'el resto');
    es(await cobrarResto(), 409, 'todo facturado');
    es(await soltar(ultima().id), bien, modo);
    const antes = facturas().length;
    es(await cobrarResto(), 200, `${modo}: el resto, otra vez`);
    assert.deepEqual([facturas().length, Number(ultima().total)], [antes + 1, 605]);
    es(await cobrarResto(), 409, `${modo}: y ya no más`);
  }
});

test('SCRUM-2195 · ② el plan: el tramo libre se puede cambiar y el facturado no', async () => {
  const plan = (anticipo, final) => [{ label: 'Anticipo', percentage: anticipo }, { label: final, percentage: 1 - anticipo }];
  trabajo({ customBillingPlan: plan(0.5, 'Final'), paymentTerms: null });
  es(await facturarPresupuesto(), 201, 'el anticipo'); const anticipo = ultima();
  es(await facturarPresupuesto(), 201, 'el final');
  es(await anular(anticipo.id), 200, 'anular el anticipo');
  const [q] = base.tablas.quote; q.updatedAt = new Date();
  const editar = (customBillingPlan) => pedir(PRES, 'patch', '/:id/billing-plan', { ...DE(600), body: { version: q.updatedAt.toISOString(), customBillingPlan } });
  assert.equal(es(await editar(plan(0.5, 'Otro nombre')), 409, 'el final sigue facturado').error, 'tramo_emitido_intocable');
  es(await editar([{ label: 'Señal', percentage: 0.5 }, plan(0.5, 'Final')[1]]), 200, 'el anticipo quedó libre');
});

const PARTE = (id, mas = {}) => ({ id, merchantId: NEGOCIO, jobId: 80, customerId: CLIENTE, numero: `PT-${id}`, fecha: new Date(), estado: 'firmado', invoiceId: null, tecnicos: [], fotos: null, createdAt: new Date(), lineas: [{ bloque: 'mano_obra', descripcion: 'Sellado', unds: 1, precioUnitario: 40, tipoIva: 21 }], ...mas });
const GASTO = (id, mas = {}) => ({ id, merchantId: NEGOCIO, jobId: 80, quoteId: null, concept: 'Tubo', amount: 24.2, baseAmount: 20, date: new Date(), invoiceId: null, ...mas });
const DEL_TRABAJO = { presupuestoId: 600, parteIds: [1], gastoIds: [16], lines: [L('Obra', 1000), L('Sellado', 40), L('Tubo', 20)] };

test('SCRUM-2195 · ② 🔴 la factura del trabajo se vuelve a hacer entera, y solo una vez', async () => {
  for (const [modo, soltar, bien] of MODOS) {
    empezar(); trabajo();
    base.tablas.parteTrabajo.push(PARTE(1)); base.tablas.expense.push(GASTO(16));
    es(await facturarTrabajo(DEL_TRABAJO), 201, 'la primera');
    es(await facturarTrabajo(DEL_TRABAJO), 409, 'viva');
    es(await soltar(ultima().id), bien, modo);
    const ofrece = es(await pedir(TRAB, 'get', '/:id/facturable', DE(80)), 200, 'facturable');
    assert.deepEqual([ofrece.presupuesto.seleccionable, ofrece.partes[0].seleccionable, ofrece.gastos[0].facturadoEn, ofrece.yaFacturadoDelTrabajo.importe], [true, true, null, 0], modo);
    es(await facturarTrabajo(DEL_TRABAJO), 201, `${modo}: la nueva`);
    es(await facturarTrabajo(DEL_TRABAJO), 409, `${modo}: y ya no más`);
  }
});

// ── ③ LO QUE SE SUELTA ──────────────────────────────────────────────────────────────────────────
const ALBARAN = (id, mas = {}) => ({ id, merchantId: NEGOCIO, jobId: 80, invoiceId: null, lineas: [{ cantidad: 1, precio: 100 }], ...mas });
const MARCAS = ['parteTrabajo', 'expense', 'albaran', 'albaranLineaFacturada'];
const marcas = () => Object.fromEntries(MARCAS.map((t) => [t, base.tablas[t].map((f) => [f.id, f.invoiceId])]));
const R1_DE = (f, total) => ({ ...f, id: 900, number: 'R-900', type: 'R1', status: 'paid', total, rectifiesId: f.id, lines: [], chargeId: null });
/** Una factura pendiente con todo colgando, otra al lado y una marca con el MISMO número en otro negocio. */
function conTodo() {
  trabajo();
  const f = (id, mas) => ({ id, merchantId: NEGOCIO, customerId: CLIENTE, number: `F26${id}`, type: 'F1', status: 'pending', total: '121.00', currency: 'EUR', lines: [L('Todo', 100)], quoteId: null, rectifiesId: null, chargeId: null, paidAt: null, stageLabel: null, vfHash: null, vfEstado: 'no_aplica', createdAt: new Date(), ...mas });
  facturas().push(f(500), f(501));
  base.tablas.parteTrabajo.push(PARTE(1, { invoiceId: 500 }), PARTE(2, { invoiceId: 501 }), PARTE(3, { invoiceId: 500, merchantId: AJENO }));
  base.tablas.expense.push(GASTO(16, { invoiceId: 500 }), GASTO(17, { invoiceId: 501 }), GASTO(18, { invoiceId: 500, merchantId: AJENO }));
  base.tablas.albaran.push(ALBARAN(30, { invoiceId: 500 }), ALBARAN(31, { invoiceId: 501 }), ALBARAN(32), ALBARAN(33, { invoiceId: 500, merchantId: AJENO }));
  const libro = (id, albaranId, invoiceId, merchantId = NEGOCIO) => ({ id, merchantId, albaranId, lineaIndex: 0, cantidad: 2, invoiceId });
  base.tablas.albaranLineaFacturada.push(libro(40, 32, 500), libro(41, 32, 501), libro(42, 33, 500, AJENO));
}
const SOLTADO_ESPERADO = {
  parteTrabajo: [[1, null], [2, 501], [3, 500]], expense: [[16, null], [17, 501], [18, 500]],
  albaran: [[30, null], [31, 501], [32, null], [33, 500]], albaranLineaFacturada: [[41, 501], [42, 500]],
};

test('SCRUM-2195 · ③ 🔴 anular o rectificar entera suelta partes, gastos, albaranes y líneas; nada de otra factura ni de otro negocio', async () => {
  for (const [modo, soltar, bien] of MODOS) {
    empezar(); conTodo();
    es(await soltar(500), bien, modo);
    assert.deepEqual(marcas(), SOLTADO_ESPERADO, modo);
    const [fila] = base.tablas.auditLog.filter((a) => a.action === (modo === 'anular' ? 'factura_anulada' : 'factura_rectificada'));
    assert.deepEqual({ ...fila.meta.soltado, trabajos: undefined }, { partes: [1], gastos: [16], albaranes: [30], lineasLibro: [{ albaranId: 32, lineaIndex: 0, cantidad: '2' }], trabajos: undefined }, 'queda escrito qué se soltó');
  }
});

test('SCRUM-2195 · ③ una rectificativa parcial no libera nada', async () => {
  // YaQu rectifica siempre por el total: la parcial se pone a mano en la base.
  trabajo();
  es(await facturarPresupuesto(), 201, 'la primera');
  facturas().push(R1_DE(ultima(), '-50.00'));
  es(await facturarPresupuesto(), 409, 'rectificada en parte, sigue facturada');
  facturas().at(-1).total = '-1210.00';
  es(await facturarPresupuesto(), 201, 'SUELO: la misma R1, entera, sí la libera');
});

// ── ④ TODO O NADA ───────────────────────────────────────────────────────────────────────────────
test('SCRUM-2195 · ④ 🔴 si falla a mitad, la rectificativa entera se deshace: ni documento, ni número, ni nada suelto', async () => {
  const cortes = {
    'al soltar los gastos': (que) => que === 'expense.updateMany',
    'al borrar las líneas': (que) => que === 'albaranLineaFacturada.deleteMany',
    'al escribir lo soltado': (que, a) => que === 'auditLog.create' && a.data.action === 'factura_rectificada',
  };
  for (const [cual, corte] of Object.entries(cortes)) {
    empezar(); conTodo();
    const antes = structuredClone({ m: marcas(), f: facturas(), n: base.tablas.merchant });
    base.fallar = corte;
    assert.equal((await rectificar(500)).estado, 500, cual);
    assert.deepEqual({ m: marcas(), f: facturas(), n: base.tablas.merchant }, antes, `🔴 ${cual}: quedó algo a medias`);
    base.fallar = null;
    es(await rectificar(500), 201, `${cual}: SUELO, sin el fallo sí se rectifica`);
  }
});

test('SCRUM-2195 · ④ 🔴 si no se puede escribir lo soltado, no se anula', async () => {
  conTodo();
  const antes = marcas();
  base.fallar = (que, a) => que === 'auditLog.create' && a.data.action === 'factura_anulada';
  assert.notEqual((await anular(500)).estado, 200);
  assert.deepEqual([facturas()[0].status, marcas()], ['pending', antes]);
  base.fallar = null;
  es(await anular(500), 200, 'SUELO: sin el fallo sí se anula');
});

// ── ⑤ LA VIEJA ──────────────────────────────────────────────────────────────────────────────────
test('SCRUM-2195 · ⑤ 🔴 la factura vieja y su rectificativa no cambian, y siguen en la ficha del trabajo', async () => {
  trabajo();
  base.tablas.parteTrabajo.push(PARTE(1)); base.tablas.expense.push(GASTO(16));
  const soloParte = { parteIds: [1], gastoIds: [16], lines: [L('Sellado', 40), L('Tubo', 20)] };
  es(await facturarTrabajo(soloParte), 201, 'sin presupuesto: solo la ataban sus marcas');
  const vieja = structuredClone(ultima());
  es(await rectificar(vieja.id), 201, 'rectificar');
  const r1 = structuredClone(ultima());
  es(await facturarTrabajo(soloParte), 201, 'la nueva');
  assert.deepEqual([facturas().find((f) => f.id === vieja.id), facturas().find((f) => f.id === r1.id)], [vieja, r1]);
  const ficha = es(await pedir(TRAB, 'get', '/:id', DE(80)), 200, 'la ficha');
  assert.deepEqual(ficha.invoices.map((i) => i.id).sort(), [vieja.id, r1.id, ultima().id].sort());
  assert.equal(ficha.totalFacturado, 72.6, 'y solo suma la nueva');
});

// ── ⑥ NO SE CORRIGE DOS VECES ───────────────────────────────────────────────────────────────────
test('SCRUM-2195 · ⑥ 🔴 la rectificada entera no se anula; la rectificada en parte, sí', async () => {
  conTodo();
  es(await rectificar(500), 201, 'rectificar entera');
  const antes = structuredClone(facturas());
  assert.equal(es(await anular(500), 409, 'anular la rectificada entera').error, 'invoice_rectified');
  assert.deepEqual(facturas(), antes, 'y no se toca nada');
  empezar(); conTodo();
  facturas().push(R1_DE(facturas()[0], '-50.00'));
  es(await anular(500), 200, 'la rectificada en parte se anula como siempre');
});

test('SCRUM-2195 · ⑥ 🔴 la R1 que entra mientras se anula, o mientras se rectifica, para la segunda', async () => {
  // La R1 entra cuando la petición ya ha pasado sus preguntas de fuera: se cuela al leer la ficha del negocio o del cliente.
  for (const [modo, accion, cuando, error] of [['anular', anular, 'merchant.findUnique', 'invoice_rectified'], ['rectificar', rectificar, 'customer.findFirst', 'already_rectified']]) {
    empezar(); conTodo();
    const antes = marcas();
    let entro = false;
    base.fallar = (que) => { if (!entro && que === cuando) { entro = true; facturas().push(R1_DE(facturas()[0], '-121.00')); } return false; };
    const r = await accion(500);
    assert.ok(entro, `🔴 CIEGO: ${modo} ya no pasa por ${cuando}`);
    assert.equal(es(r, 409, modo).error, error);
    assert.equal(facturas().length, 3, 'ningún documento más');
    assert.equal(facturas()[0].status, 'pending');
    assert.deepEqual(marcas(), antes);
  }
});

// ── ⑦ LA YA COBRADA ─────────────────────────────────────────────────────────────────────────────
const DIA = 86_400_000;
const recordarATodas = async () => {
  for (const f of facturas()) if (f.createdAt > new Date(Date.now() - 20 * DIA)) f.createdAt = new Date(Date.now() - 8 * DIA);
  const antes = facturas().filter((f) => f.reminder7SentAt).map((f) => f.id);
  const ahora = new Date(); ahora.setUTCHours(10, 0, 0, 0);
  await sendInvoicePaymentReminders(ahora);
  return facturas().filter((f) => f.reminder7SentAt && !antes.includes(f.id)).map((f) => f.id);
};

test('SCRUM-2195 · ⑦ 🔴 la ya cobrada también se vuelve a facturar, y nada sale solo', async () => {
  trabajo();
  es(await facturarPresupuesto(), 201, 'la primera');
  const vieja = cobrar(ultima());
  es(await rectificar(vieja.id), 201, 'rectificar la cobrada');
  es(await facturarPresupuesto(), 201, 'la nueva');
  es(await facturarPresupuesto(), 409, 'y ya no más');
  assert.deepEqual([vieja.status, Number(vieja.total)], ['paid', 1210], 'el cobro apuntado se queda en la vieja');
  assert.deepEqual([enviados(), base.tablas.charge.length], [0, 0], '🔴 ha salido algo solo');
});

test('SCRUM-2195 · ⑦ 🔴 la nueva de una ya cobrada no se recuerda hasta que alguien la envía', async () => {
  trabajo();
  es(await facturarPresupuesto(), 201, 'la primera');
  const vieja = cobrar(ultima());
  es(await rectificar(vieja.id), 201, 'rectificar');
  es(await facturarPresupuesto(), 201, 'la nueva');
  const nueva = ultima();
  assert.deepEqual([await sustitutasSinEnviar([NEGOCIO]), await sustitutasSinEnviar([AJENO])], [[nueva.id], []]);
  assert.deepEqual([await recordarATodas(), enviados()], [[], 0]);
  base.tablas.charge.push({ id: 70, merchantId: NEGOCIO, customerId: CLIENTE, status: 'pending', payToken: 'zz', amount: '1210.00', currency: 'EUR' });
  nueva.chargeId = 70; // lo que deja el envío del enlace de pago
  assert.deepEqual(await recordarATodas(), [nueva.id], 'enviada, se recuerda como todas');
});

test('SCRUM-2195 · ⑦ CONTROL: las demás se recuerdan como siempre', async () => {
  trabajo({ paymentTerms: 'FIFTY_FIFTY' });
  es(await facturarPresupuesto(), 201, 'el anticipo'); const anticipo = cobrar(ultima());
  es(await facturarPresupuesto(), 201, 'el resto'); const resto = ultima();
  es(await rectificar(anticipo.id), 201, 'rectificar el anticipo cobrado');
  trabajo({ id: 81, quoteId: 601 });
  es(await facturarPresupuesto(601), 201, 'una corriente'); const corriente = ultima();
  trabajo({ id: 82, quoteId: 602 });
  es(await facturarPresupuesto(602), 201, 'una que se rectifica sin cobrar');
  es(await rectificar(ultima().id), 201, 'rectificar');
  es(await facturarPresupuesto(602), 201, 'y su nueva'); const deNoCobrada = ultima();
  assert.deepEqual(await recordarATodas(), [resto.id, corriente.id, deNoCobrada.id]);
  assert.equal(enviados(), 3, '🔴 CIEGO: el doble de WhatsApp no cuenta lo que sale');
});

test('SCRUM-2195 · ⑦ 🔴 tampoco se recuerda la que lleva lo soltado sin venir de un presupuesto', async () => {
  trabajo();
  base.tablas.parteTrabajo.push(PARTE(1), PARTE(2));
  const de = (id) => ({ parteIds: [id], gastoIds: [], lines: [L('Sellado', 40)] });
  es(await facturarTrabajo(de(1)), 201, 'la primera');
  const vieja = cobrar(ultima());
  es(await rectificar(vieja.id), 201, 'rectificar');
  es(await facturarTrabajo(de(1)), 201, 'la nueva del mismo parte');
  es(await facturarTrabajo(de(2)), 201, 'la de otro parte'); const otra = ultima();
  assert.deepEqual(await recordarATodas(), [otra.id]);
});

test('SCRUM-2195 · ⑦ 🔴 sin la fila de lo soltado, calla: solo las posteriores de ese cliente y sin enviar', async () => {
  // «deja volver a facturar la que ya estaba pagada sin mandar avisos solos» (fundador, 24-dic-2026, SCRUM-1656 c.24903).
  const de = (id) => ({ parteIds: [id], gastoIds: [], lines: [L('Sellado', 40)] });
  for (const falta of [false, true]) {
    empezar();
    trabajo();
    base.tablas.parteTrabajo.push(PARTE(1), PARTE(2), PARTE(3), PARTE(4), PARTE(5));
    es(await facturarTrabajo(de(5)), 201, 'una anterior'); const anterior = ultima();
    es(await facturarTrabajo(de(1)), 201, 'la primera'); const vieja = cobrar(ultima());
    es(await rectificar(vieja.id), 201, 'rectificar');
    es(await facturarTrabajo(de(1)), 201, 'la nueva del mismo parte'); const nueva = ultima();
    es(await facturarTrabajo(de(2)), 201, 'otra del mismo cliente'); const otra = ultima();
    es(await facturarTrabajo(de(3)), 201, 'la de otro cliente'); const deOtro = ultima();
    base.tablas.customer.push({ ...base.tablas.customer[0], id: 9001, name: 'Otro cliente', phone: '34000000002' });
    deOtro.customerId = 9001;
    es(await facturarTrabajo(de(4)), 201, 'y una ya enviada'); const enviada = ultima();
    base.tablas.charge.push({ id: 71, merchantId: NEGOCIO, customerId: CLIENTE, status: 'pending', payToken: 'zy', amount: '48.40', currency: 'EUR' });
    enviada.chargeId = 71;
    const filas = base.tablas.auditLog.length;
    if (falta) base.tablas.auditLog = base.tablas.auditLog.filter((a) => a.action !== 'factura_rectificada');
    assert.equal(filas - base.tablas.auditLog.length, falta ? 1 : 0, '🔴 CIEGO: no se ha quitado la fila');
    const calladas = falta ? [nueva.id, otra.id] : [nueva.id];
    assert.deepEqual(await sustitutasSinEnviar([NEGOCIO]), calladas, falta ? 'sin la fila' : 'con la fila');
    const todas = [anterior.id, nueva.id, otra.id, deOtro.id, enviada.id];
    assert.deepEqual(await recordarATodas(), todas.filter((id) => !calladas.includes(id)));
  }
});

// ── ⑧ LO QUE DICE EL TRABAJO ────────────────────────────────────────────────────────────────────
test('SCRUM-2195 · ⑧ 🔴 cobrada la nueva, el trabajo dice lo cobrado y no cero', async () => {
  const { recalcJobCobradoForJob } = requiere(rutaDe('dist/modules/jobs/domain/job.service.js'));
  trabajo();
  es(await facturarPresupuesto(), 201, 'la primera');
  es(await rectificar(ultima().id), 201, 'rectificar sin cobrar');
  es(await facturarPresupuesto(), 201, 'la nueva');
  cobrar(ultima());
  await recalcJobCobradoForJob(80);
  assert.equal(Number(base.tablas.job[0].totalCobrado), 1210);
});

test('SCRUM-2195 · ⑧ 🔴 rectificada la cobrada de un parte, su trabajo deja de contar ese dinero', async () => {
  const { recalcJobCobradoForInvoice } = requiere(rutaDe('dist/modules/jobs/domain/job.service.js'));
  // Dos trabajos sin presupuesto, con un parte cada uno. Solo se rectifica la factura del primero.
  trabajo(); trabajo({ id: 81, quoteId: 601 });
  base.tablas.quote.length = 0; for (const j of base.tablas.job) j.quoteId = null;
  base.tablas.parteTrabajo.push(PARTE(1), { ...PARTE(2), jobId: 81 });
  const cobrado = () => base.tablas.job.map((j) => Number(j.totalCobrado));
  const emitir = async (jobId, parteId, precio) => {
    es(await pedir(TRAB, 'post', '/:id/facturar', { ...DE(jobId), body: { parteIds: [parteId], gastoIds: [], lines: [L('Sellado', precio)] } }), 201, 'emitir');
    const f = cobrar(ultima()); await recalcJobCobradoForInvoice(f.id); return f;
  };
  const vieja = await emitir(80, 1, 100); const otra = await emitir(81, 2, 40);
  const [uno, dos] = cobrado();
  assert.ok(uno > 0 && dos > 0, `🔴 CIEGO: los trabajos no tenían nada cobrado (${uno}, ${dos})`);
  // SCRUM-2195e · recalcula la propia ruta: «sí, que al rectificar una factura cobrada el trabajo recalcule lo cobrado, y ajusta
  // esa prueba» (fundador, 26-dic-2026, uuid 4742dde1, SCRUM-2195 c.24937).
  es(await rectificar(otra.id), 201, 'la del otro');
  assert.deepEqual(cobrado(), [uno, 0]);
  base.tablas.job[1].totalCobrado = dos; // un cobro apuntado por otra vía: recalcular ese trabajo lo borraría
  es(await rectificar(vieja.id), 201, 'rectificar');
  assert.deepEqual(cobrado(), [0, dos]); // solo el suyo: el otro trabajo no se mueve
});

test('SCRUM-2195 · ⑧ 🔴 rectificada la cobrada de un presupuesto, el trabajo no dice cobrado hasta que se cobra la nueva', async () => {
  const { recalcJobCobradoForInvoice } = requiere(rutaDe('dist/modules/jobs/domain/job.service.js'));
  trabajo({ paymentTerms: 'FIFTY_FIFTY' });
  const cobrado = () => Number(base.tablas.job[0].totalCobrado);
  const cobrarla = async (f) => { cobrar(f); await recalcJobCobradoForInvoice(f.id); };
  es(await facturarPresupuesto(), 201, 'el anticipo'); const anticipo = ultima(); await cobrarla(anticipo);
  es(await facturarPresupuesto(), 201, 'el resto'); await cobrarla(ultima());
  assert.equal(cobrado(), 1210);
  es(await rectificar(anticipo.id), 201, 'rectificar el anticipo');
  assert.equal(cobrado(), 605, 'el otro tramo se sigue contando');
  es(await facturarPresupuesto(), 201, 'el anticipo otra vez');
  assert.equal(cobrado(), 605, 'pendiente no es cobrado');
  await cobrarla(ultima());
  assert.equal(cobrado(), 1210);
});

test('SCRUM-2195 · ⑧ 🔴 si el recálculo falla, la rectificativa sale igual', async () => {
  trabajo();
  es(await facturarPresupuesto(), 201, 'la primera'); const vieja = cobrar(ultima());
  let pedido = 0;
  base.fallar = (que) => que === 'job.update' && ++pedido > 0;
  es(await rectificar(vieja.id), 201, 'rectificar');
  assert.equal(pedido, 1, '🔴 CIEGO: no se ha intentado recalcular');
  assert.equal(ultima().rectifiesId, vieja.id);
});
