// docs/master/evidencias/SCRUM-2195/cruce.mjs — SCRUM-2195
//
// Las rutas reales contra un Postgres desechable (`_banco.mjs`): volver a facturar lo que llevaba una factura
// anulada o rectificada entera, por cada puerta, y las carreras. Se corre a mano:
//   npm run build && node docs/master/evidencias/SCRUM-2195/cruce.mjs [texto que filtre el nombre]
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { abrir } from './_banco.mjs';

const { prisma, comercio, cerrar, enviados, recordar } = await abrir();
const { recalcJobCobradoForInvoice } = await import('../../../../dist/modules/jobs/domain/job.service.js'); // tras abrir(): usa su base
const filtro = process.argv[2] ?? '';
let bien = 0; let mal = 0;
async function caso(nombre, fn) {
  if (!nombre.includes(filtro)) return;
  try { await fn(await comercio()); bien++; console.log(`✔ ${nombre}`); } catch (e) { mal++; console.log(`✖ ${nombre}\n    ${String(e.message).split('\n').slice(0, 6).join('\n    ')}`); }
}
const SOLTAR = { anular: (c, id) => c.anular(id), rectificar: (c, id) => c.rectificar(id) };
const ok = (r, estado, que) => { assert.equal(r.status, estado, `${que}: ${r.status} ${r.texto.slice(0, 200)}`); return r; };
const ultima = async (c) => (await c.facturas()).at(-1);
const VEINTE = (n) => Array.from({ length: n });
/** El tramo que ofrece la ficha del presupuesto. */
const ficha = async (c, q) => (await c.get(`/admin/quotes/${q.id}`)).json;
const trabajo = async (c, job) => (await c.get(`/admin/jobs/${job.id}`)).json;

const A3070 = [{ label: 'Anticipo', percentage: 0.3 }, { label: 'Final', percentage: 0.7 }];
for (const [como, soltar] of Object.entries(SOLTAR)) {
  await caso(`presupuesto de una vez · ${como}: se vuelve a facturar UNA vez, con número propio`, async (c) => {
    const { q, job } = await c.presupuesto({ paymentTerms: 'FULL_UPFRONT' });
    ok(await c.post(`/admin/quotes/${q.id}/invoice`), 201, 'la primera');
    const vieja = await ultima(c);
    ok(await c.post(`/admin/quotes/${q.id}/invoice`), 409, 'con ella viva, no');
    ok(await soltar(c, vieja.id), como === 'anular' ? 200 : 201, como);
    const f = await ficha(c, q);
    assert.equal(f.nextStage?.index, 0); assert.equal(Number(f.importeProximaFactura), 1210);
    assert.deepEqual(f.tramosFacturados, []); assert.ok(f.invoices.every((i) => i.vale === false));
    ok(await c.post(`/admin/quotes/${q.id}/invoice`), 201, 'la nueva');
    const nueva = await ultima(c);
    assert.notEqual(nueva.number, vieja.number); assert.equal(Number(nueva.total), 1210);
    ok(await c.post(`/admin/quotes/${q.id}/invoice`), 409, 'y ya no más');
    // Cobrada la nueva, el trabajo dice lo cobrado, no cero.
    ok(await c.cobrar(nueva.id), 200, 'cobrar');
    const t = await trabajo(c, job);
    assert.equal(t.totalCobrado, 1210, `cobrado ${t.totalCobrado}`); assert.equal(t.totalFacturado, 1210); assert.equal(t.estadoCobro, 'Pagado');
  });

  for (const [plan, extra, importes] of [['50/50', { paymentTerms: 'FIFTY_FIFTY' }, [605, 605]], ['30/70', { customBillingPlan: A3070 }, [363, 847]]]) {
    for (const cual of [0, 1]) {
      await caso(`por tramos ${plan} · ${como} el ${cual + 1}º: se libera ESE y solo ése`, async (c) => {
        const { q } = await c.presupuesto(extra);
        for (const _ of importes) ok(await c.post(`/admin/quotes/${q.id}/invoice`), 201, 'emitir tramo');
        const dos = await c.facturas();
        assert.deepEqual(dos.map((f) => Number(f.total)), importes);
        await soltar(c, dos[cual].id);
        const f = await ficha(c, q);
        assert.equal(f.nextStage.index, cual); assert.equal(f.nextStage.amount, importes[cual]); assert.deepEqual(f.tramosFacturados, [1 - cual]);
        ok(await c.post(`/admin/quotes/${q.id}/invoice`), 201, 'otra vez');
        const nueva = await ultima(c);
        assert.equal(Number(nueva.total), importes[cual]); assert.equal(nueva.stageLabel, dos[cual].stageLabel);
        ok(await c.post(`/admin/quotes/${q.id}/invoice`), 409, 'y ya no más');
      });
    }
    await caso(`por tramos ${plan} · ${como} el 1º antes de emitir el 2º: salen los dos, una vez cada uno`, async (c) => {
      const { q, job } = await c.presupuesto(extra);
      ok(await c.post(`/admin/quotes/${q.id}/invoice`), 201, '1º');
      await soltar(c, (await ultima(c)).id);
      const t = await trabajo(c, job);
      assert.equal(t.remaining.amount, 1210); assert.equal(t.pendingStagesCount, 2);
      ok(await c.post(`/admin/quotes/${q.id}/invoice`), 201, '1º otra vez');
      assert.equal(Number((await ultima(c)).total), importes[0]);
      ok(await c.post(`/admin/jobs/${job.id}/collect-rest`), 200, 'cobrar el resto');
      assert.equal(Number((await ultima(c)).total), importes[1]);
      ok(await c.post(`/admin/jobs/${job.id}/collect-rest`), 409, 'nada más que cobrar');
    });
  }

  await caso(`cobrar el resto · ${como} el resto: se vuelve a cobrar`, async (c) => {
    const { q, job } = await c.presupuesto({ paymentTerms: 'FIFTY_FIFTY' });
    ok(await c.post(`/admin/quotes/${q.id}/invoice`), 201, '1º');
    ok(await c.post(`/admin/jobs/${job.id}/collect-rest`), 200, 'resto');
    await soltar(c, (await ultima(c)).id);
    assert.equal((await trabajo(c, job)).remaining.amount, 605);
    ok(await c.post(`/admin/jobs/${job.id}/collect-rest`), 200, 'resto otra vez');
    ok(await c.post(`/admin/jobs/${job.id}/collect-rest`), 409, 'y ya no más');
  });

  await caso(`sin tramos (a mano) · ${como}: se vuelve a facturar`, async (c) => {
    const { q } = await c.presupuesto({ paymentTerms: 'MANUAL' });
    ok(await c.post(`/admin/quotes/${q.id}/invoice-manual`), 201, 'la primera');
    ok(await c.post(`/admin/quotes/${q.id}/invoice-manual`), 409, 'viva, no');
    await soltar(c, (await ultima(c)).id);
    assert.equal(Number((await ficha(c, q)).importeProximaFactura), 1210);
    ok(await c.post(`/admin/quotes/${q.id}/invoice-manual`), 201, 'la nueva');
    ok(await c.post(`/admin/quotes/${q.id}/invoice-manual`), 409, 'y ya no más');
  });

  await caso(`factura del trabajo · ${como}: presupuesto, parte y gasto vuelven, y la vieja sigue en la ficha`, async (c) => {
    const { q, job } = await c.presupuesto({ paymentTerms: 'FULL_UPFRONT' });
    const p = await c.parte(job.id); const g = await c.gasto(job.id);
    const cuerpo = { parteIds: [p.id], gastoIds: [g.id], presupuestoId: q.id, lines: [{ concept: 'Todo', qty: 1, price: 1060, tax: 0.21 }] };
    ok(await c.post(`/admin/jobs/${job.id}/facturar`, cuerpo), 201, 'la primera');
    const vieja = await ultima(c);
    ok(await c.post(`/admin/jobs/${job.id}/facturar`, cuerpo), 409, 'viva, no');
    await soltar(c, vieja.id);
    const fac = (await c.get(`/admin/jobs/${job.id}/facturable`)).json;
    assert.ok(fac.presupuesto.seleccionable && fac.partes[0].seleccionable && !fac.gastos[0].facturadoEn);
    assert.equal(fac.yaFacturadoDelTrabajo.importe, 0);
    ok(await c.post(`/admin/jobs/${job.id}/facturar`, cuerpo), 201, 'la nueva');
    ok(await c.post(`/admin/jobs/${job.id}/facturar`, cuerpo), 409, 'y ya no más');
    assert.ok((await trabajo(c, job)).invoices.some((i) => i.id === vieja.id));
  });

  await caso(`parte y gasto sin presupuesto · ${como}: vuelven, y la vieja (y su R1) siguen en la ficha`, async (c) => {
    const job = await prisma.job.create({ data: { merchantId: c.m.id, customerId: c.cliente.id, status: 'terminado' } });
    const p = await c.parte(job.id); const g = await c.gasto(job.id);
    const cuerpo = { parteIds: [p.id], gastoIds: [g.id], lines: [{ concept: 'Todo', qty: 1, price: 60, tax: 0.21 }] };
    ok(await c.post(`/admin/jobs/${job.id}/facturar`, cuerpo), 201, 'la primera');
    const vieja = await ultima(c);
    await soltar(c, vieja.id);
    const [p2, g2] = [await prisma.parteTrabajo.findUnique({ where: { id: p.id } }), await prisma.expense.findUnique({ where: { id: g.id } })];
    assert.deepEqual([p2.invoiceId, g2.invoiceId], [null, null]);
    const antes = await trabajo(c, job);
    assert.deepEqual(antes.invoices.map((i) => i.id).sort(), (await c.facturas()).map((f) => f.id).sort(), 'las viejas, en la ficha');
    assert.equal(antes.totalFacturado, 0);
    const lista = (await c.get('/admin/jobs')).json; const fila = (lista.jobs ?? lista.items ?? lista).find((j) => j.id === job.id);
    assert.equal(fila.invoices.length, antes.invoices.length, 'y en la lista, las mismas');
    ok(await c.post(`/admin/jobs/${job.id}/facturar`, cuerpo), 201, 'la nueva');
    const nueva = await ultima(c);
    ok(await c.cobrar(nueva.id), 200, 'cobrar la nueva');
    const t = await trabajo(c, job);
    assert.equal(t.totalCobrado, 72.6); assert.equal(t.totalFacturado, 72.6); assert.equal(t.invoices.length, antes.invoices.length + 1);
  });

  await caso(`factura del parte · ${como}: el parte se vuelve a facturar`, async (c) => {
    const { job } = await c.presupuesto();
    const p = await c.parte(job.id);
    ok(await c.post(`/admin/partes/${p.id}/facturar`), 201, 'la primera');
    ok(await c.post(`/admin/partes/${p.id}/facturar`), 409, 'viva, no');
    const vieja = await ultima(c);
    await soltar(c, vieja.id);
    assert.ok((await trabajo(c, job)).invoices.some((i) => i.id === vieja.id), 'la vieja, en la ficha');
    ok(await c.post(`/admin/partes/${p.id}/facturar`), 201, 'la nueva');
    ok(await c.post(`/admin/partes/${p.id}/facturar`), 409, 'y ya no más');
  });

  const albaranDe = (c, jobId, precio) => prisma.albaran.create({ data: {
    merchantId: c.m.id, jobId, numero: `ALB-${crypto.randomBytes(4).toString('hex')}`, estado: 'firmado', firmadoAt: new Date(), fecha: new Date(), modoValoracion: 'VALORADO',
    lineas: [{ concepto: 'Obra', cantidad: 2, precioUnitario: precio, tipoIva: 21 }],
  } });
  await caso(`recapitulativa de dos trabajos · ${como}: vuelven sus albaranes, y cada ficha enseña su parte de la vieja`, async (c) => {
    const jobs = []; const albs = [];
    for (const precio of [50, 150]) {
      const job = await prisma.job.create({ data: { merchantId: c.m.id, customerId: c.cliente.id, status: 'terminado', tipoOperacion: 'OPERACIONES_SUELTAS' } });
      jobs.push(job); albs.push(await albaranDe(c, job.id, precio));
    }
    const cuerpo = { customerId: c.cliente.id, albaranIds: albs.map((a) => a.id) };
    const uno = await c.post('/admin/albaranes/consolidar', cuerpo);
    assert.ok(uno.status < 300, uno.texto.slice(0, 200));
    const vieja = await ultima(c); assert.equal(Number(vieja.total), 484);
    ok(await c.post('/admin/albaranes/consolidar', cuerpo), 409, 'viva, no');
    await soltar(c, vieja.id);
    for (const [i, parte] of [121, 363].entries()) {
      const f = (await trabajo(c, jobs[i])).invoices.find((x) => x.id === vieja.id);
      assert.equal(f?.parteDelTrabajo, parte);
    }
    const dos = await c.post('/admin/albaranes/consolidar', cuerpo);
    assert.ok(dos.status < 300, dos.texto.slice(0, 200));
    ok(await c.post('/admin/albaranes/consolidar', cuerpo), 409, 'y ya no más');
  });
  await caso(`albarán a medias · ${como}: su cantidad vuelve`, async (c) => {
    const job = await prisma.job.create({ data: { merchantId: c.m.id, customerId: c.cliente.id, status: 'terminado' } });
    const a = await albaranDe(c, job.id, 50);
    const cuerpo = { lineas: [{ index: 0, cantidad: 2 }] };
    const uno = await c.post(`/admin/albaranes/${a.id}/facturar-parcial`, cuerpo);
    assert.ok(uno.status < 300, uno.texto.slice(0, 200));
    ok(await c.post(`/admin/albaranes/${a.id}/facturar-parcial`, cuerpo), 409, 'viva, no');
    const vieja = await ultima(c);
    await soltar(c, vieja.id);
    assert.ok((await trabajo(c, job)).invoices.some((i) => i.id === vieja.id), 'la vieja, en la ficha');
    const dos = await c.post(`/admin/albaranes/${a.id}/facturar-parcial`, cuerpo);
    assert.ok(dos.status < 300, dos.texto.slice(0, 200));
  });
}

// ── LA FACTURA VIEJA NO CAMBIA (regla 29) ─────────────────────────────────────────────────────────
await caso('la factura vieja · rectificar: ni una columna, ni su PDF, ni su registro de emisión', async (c) => {
  const { q, job } = await c.presupuesto({ paymentTerms: 'FULL_UPFRONT' }); const p = await c.parte(job.id);
  ok(await c.post(`/admin/jobs/${job.id}/facturar`, { parteIds: [p.id], gastoIds: [], presupuestoId: q.id, lines: [{ concept: 'Todo', qty: 1, price: 1050, tax: 0.21 }] }), 201, 'emitir');
  const { id } = await ultima(c);
  const huella = async () => {
    const pdf = await c.get(`/admin/invoices/${id}/pdf`); assert.equal(pdf.status, 200, `pdf ${pdf.status} ${pdf.texto.slice(0, 150)}`); assert.match(pdf.texto.slice(0, 5), /%PDF/);
    return { fila: await prisma.invoice.findUnique({ where: { id } }), pdf: crypto.createHash('sha256').update(pdf.texto).digest('hex'), emision: await prisma.auditLog.findMany({ where: { merchantId: c.m.id, action: { in: ['factura_emitida', 'factura_sellada'] }, entityId: id } }) };
  };
  await c.get(`/admin/invoices/${id}/pdf`);
  const antes = await huella();
  ok(await c.rectificar(id), 201, 'rectificar');
  ok(await c.post(`/admin/quotes/${q.id}/invoice`), 201, 'volver a facturar');
  assert.deepEqual(await huella(), antes);
});
await caso('la factura vieja · anular: solo cambian su estado y su registro de anulación', async (c) => {
  const { q } = await c.presupuesto({ paymentTerms: 'FULL_UPFRONT' });
  ok(await c.post(`/admin/quotes/${q.id}/invoice`), 201, 'emitir');
  const antes = await ultima(c);
  ok(await c.anular(antes.id), 200, 'anular'); ok(await c.post(`/admin/quotes/${q.id}/invoice`), 201, 'volver a facturar');
  const despues = await prisma.invoice.findUnique({ where: { id: antes.id } });
  const cambian = Object.keys(antes).filter((k) => JSON.stringify(antes[k]) !== JSON.stringify(despues[k])).sort();
  assert.deepEqual(cambian, ['status', 'vfAnulHash', 'vfAnulPrevHash', 'vfAnulTimestamp']);
});

// ── LO QUE NO SUELTA NADA ─────────────────────────────────────────────────────────────────────────
// ── LA YA COBRADA (SCRUM-1656 c.24903) ────────────────────────────────────────────────────────────
const foto = async (ids) => JSON.stringify(await prisma.invoice.findMany({ where: { id: { in: ids } }, orderBy: { id: 'asc' } }));
const rastro = async (c) => ({
  cobros: await prisma.charge.count({ where: { merchantId: c.m.id } }), mensajes: await prisma.whatsAppMessage.count({ where: { merchantId: c.m.id } }),
  correos: await prisma.emailMessage.count({ where: { merchantId: c.m.id } }),
});
/** Las facturas de ese negocio a las que se les ha mandado algo. */
const avisadas = async (c) => { const suyos = enviados.filter((e) => e.negocio === c.m.id); return (await c.facturas()).filter((f) => suyos.some((e) => e.factura === f.id || e.texto?.includes(f.number))).map((f) => f.id); };
const NADA = { cobros: 0, mensajes: 0, correos: 0 };
await caso('cobrada y rectificada entera: presupuesto y parte se vuelven a facturar UNA vez; la vieja y su R1, idénticas; ni un envío', async (c) => {
  const { q, job } = await c.presupuesto({ paymentTerms: 'FULL_UPFRONT' }); const p = await c.parte(job.id);
  const cuerpo = { parteIds: [p.id], gastoIds: [], presupuestoId: q.id, lines: [{ concept: 'Todo', qty: 1, price: 1050, tax: 0.21 }] };
  ok(await c.post(`/admin/jobs/${job.id}/facturar`, cuerpo), 201, 'emitir');
  const { id } = await ultima(c); enviados.length = 0;
  ok(await c.cobrar(id), 200, 'cobrar');
  const vieja = await foto([id]); const apuntes = await prisma.invoicePayment.count({ where: { invoiceId: id } });
  ok(await c.rectificar(id), 201, 'rectificar'); const r1 = await ultima(c);
  assert.equal(await foto([id]), vieja); const par = await foto([id, r1.id]);
  ok(await c.post(`/admin/jobs/${job.id}/facturar`, cuerpo), 201, 'la nueva'); const nueva = await ultima(c);
  ok(await c.post(`/admin/jobs/${job.id}/facturar`, cuerpo), 409, 'y ya no más'); ok(await c.post(`/admin/quotes/${q.id}/invoice`), 409, 'ni por el presupuesto');
  assert.equal(await foto([id, r1.id]), par); assert.equal(await prisma.invoicePayment.count({ where: { invoiceId: id } }), apuntes, 'el dinero cobrado no se mueve');
  assert.equal(nueva.status, 'pending'); assert.equal(nueva.chargeId, null);
  const t = await trabajo(c, job);
  console.log(`    lo que ve el profesional: cobrado ${t.totalCobrado}, facturado ${t.totalFacturado}, estado «${t.estadoCobro}», por facturar ${t.remaining?.amount ?? 0}; la nueva, «${nueva.status}»`);
  await recordar();
  assert.deepEqual(await avisadas(c), []); assert.deepEqual(await rastro(c), NADA);
  ok(await c.cobrar(nueva.id), 200, 'cobrar la nueva'); const t2 = await trabajo(c, job);
  console.log(`    y cobrada la nueva: cobrado ${t2.totalCobrado}, facturado ${t2.totalFacturado}, estado «${t2.estadoCobro}»`);
});
await caso('cobrada, por tramos: rectificar el anticipo libera el anticipo; el otro tramo se recuerda como siempre', async (c) => {
  const { q } = await c.presupuesto({ paymentTerms: 'FIFTY_FIFTY' });
  for (const _ of VEINTE(2)) ok(await c.post(`/admin/quotes/${q.id}/invoice`), 201, 'tramo');
  const [uno, dos] = await c.facturas(); ok(await c.cobrar(uno.id), 200, 'cobrar'); ok(await c.rectificar(uno.id), 201, 'rectificar');
  assert.equal((await ficha(c, q)).nextStage.index, 0);
  ok(await c.post(`/admin/quotes/${q.id}/invoice`), 201, 'el anticipo otra vez'); const nueva = await ultima(c);
  ok(await c.post(`/admin/quotes/${q.id}/invoice`), 409, 'y ya no más');
  enviados.length = 0; await recordar();
  assert.deepEqual(await avisadas(c), [dos.id], 'el resto se recuerda y la sustituta no');
});
await caso('cobrada: su parte (o su albarán) se vuelve a facturar sin recordatorio, hasta que alguien pulsa enviar', async (c) => {
  const { job } = await c.presupuesto(); const p = await c.parte(job.id);
  ok(await c.post(`/admin/partes/${p.id}/facturar`), 201, 'emitir'); const vieja = await ultima(c);
  ok(await c.cobrar(vieja.id), 200, 'cobrar'); ok(await c.rectificar(vieja.id), 201, 'rectificar');
  ok(await c.post(`/admin/partes/${p.id}/facturar`), 201, 'la nueva'); const nueva = await ultima(c);
  enviados.length = 0; await recordar(); assert.deepEqual(await avisadas(c), []);
  // Lo que deja «Enviar por WhatsApp»: el cobro enlazado.
  const cobro = await prisma.charge.create({ data: { merchantId: c.m.id, customerId: c.cliente.id, concept: 'X', amount: nueva.total, currency: 'EUR', status: 'pending', method: 'card' } });
  await prisma.invoice.update({ where: { id: nueva.id }, data: { chargeId: cobro.id } });
  await recordar(); assert.deepEqual(await avisadas(c), [nueva.id], 'enviada a mano, ya se recuerda');
});
await caso('cobrada y sin presupuesto: rectificada, su trabajo deja de contar ese dinero; cobrada la nueva, cuenta la nueva', async (c) => {
  const { job } = await c.presupuesto(); await prisma.quote.updateMany({ where: { jobId: job.id }, data: { jobId: null } });
  await prisma.job.update({ where: { id: job.id }, data: { quoteId: null } }); const p = await c.parte(job.id);
  const cobrado = async () => Number((await prisma.job.findUnique({ where: { id: job.id } })).totalCobrado);
  const emitirYCobrar = async () => { ok(await c.post(`/admin/partes/${p.id}/facturar`), 201, 'emitir'); const f = await ultima(c); ok(await c.cobrar(f.id), 200, 'cobrar'); await recalcJobCobradoForInvoice(f.id); return f; };
  const vieja = await emitirYCobrar(); const antes = await cobrado(); assert.equal(antes, Number(vieja.total));
  ok(await c.rectificar(vieja.id), 201, 'rectificar'); await recalcJobCobradoForInvoice((await ultima(c)).id); const tras = await cobrado(); assert.equal(tras, 0);
  await emitirYCobrar(); assert.equal(await cobrado(), antes);
  console.log(`    cobrado del trabajo: ${antes} → rectificada ${tras} → cobrada la nueva ${await cobrado()}`);
});
await caso('cobrada, su parte y sin la fila de lo soltado: ante la duda no se recuerda; otro cliente, sí', async (c) => {
  const { job } = await c.presupuesto(); const p = await c.parte(job.id); const p2 = await c.parte(job.id);
  ok(await c.post(`/admin/partes/${p.id}/facturar`), 201, 'emitir'); const vieja = await ultima(c);
  ok(await c.cobrar(vieja.id), 200, 'cobrar'); ok(await c.rectificar(vieja.id), 201, 'rectificar');
  assert.equal((await prisma.auditLog.deleteMany({ where: { merchantId: c.m.id, action: 'factura_rectificada' } })).count, 1);
  ok(await c.post(`/admin/partes/${p.id}/facturar`), 201, 'la nueva');
  ok(await c.post(`/admin/partes/${p2.id}/facturar`), 201, 'la de otro cliente'); const deOtro = await ultima(c);
  const otro = await prisma.customer.create({ data: { merchantId: c.m.id, name: 'Otro 2195', phone: '+34600000009' } });
  await prisma.invoice.update({ where: { id: deOtro.id }, data: { customerId: otro.id } });
  enviados.length = 0; await recordar(); assert.deepEqual(await avisadas(c), [deOtro.id]);
});
await caso('recordatorio · control: la de siempre y la que sustituye a una SIN cobrar se recuerdan', async (c) => {
  const a = await c.presupuesto({ paymentTerms: 'FULL_UPFRONT' }); ok(await c.post(`/admin/quotes/${a.q.id}/invoice`), 201, 'normal'); const normal = await ultima(c);
  const b = await c.presupuesto({ paymentTerms: 'FULL_UPFRONT' }); ok(await c.post(`/admin/quotes/${b.q.id}/invoice`), 201, 'otra'); const vieja = await ultima(c);
  ok(await c.rectificar(vieja.id), 201, 'rectificar'); ok(await c.post(`/admin/quotes/${b.q.id}/invoice`), 201, 'su sustituta'); const nueva = await ultima(c);
  enviados.length = 0; await recordar();
  assert.deepEqual(await avisadas(c), [normal.id, nueva.id]); assert.ok(!(await avisadas(c)).includes(vieja.id));
});

// ── ANULAR LA YA RECTIFICADA ENTERA ───────────────────────────────────────────────────────────────
await caso('anular una rectificada entera: 409 y no cambia nada', async (c) => {
  const { q } = await c.presupuesto({ paymentTerms: 'FULL_UPFRONT' }); ok(await c.post(`/admin/quotes/${q.id}/invoice`), 201, 'emitir');
  const { id } = await ultima(c); ok(await c.rectificar(id), 201, 'rectificar'); const todas = (await c.facturas()).map((f) => f.id);
  const antes = await foto(todas); const r = ok(await c.anular(id), 409, 'anular');
  assert.equal(r.json.error, 'invoice_rectified'); assert.equal(await foto(todas), antes);
  assert.equal(await prisma.auditLog.count({ where: { merchantId: c.m.id, action: 'factura_anulada' } }), 0);
});
await caso('anular una rectificada EN PARTE: como siempre, se puede', async (c) => {
  const { q } = await c.presupuesto({ paymentTerms: 'FULL_UPFRONT' }); ok(await c.post(`/admin/quotes/${q.id}/invoice`), 201, 'emitir'); const f = await ultima(c);
  await prisma.invoice.create({ data: { merchantId: c.m.id, customerId: c.cliente.id, quoteId: q.id, number: 'R-PARCIAL', type: 'R1', rectifiesId: f.id, status: 'paid', total: '-100', currency: 'EUR', pdfUrl: 'X', qrData: 'X' } });
  ok(await c.anular(f.id), 200, 'anular');
});

await caso('rectificativa PARCIAL: no suelta el tramo ni el presupuesto', async (c) => {
  const { q } = await c.presupuesto({ paymentTerms: 'FULL_UPFRONT' });
  ok(await c.post(`/admin/quotes/${q.id}/invoice`), 201, 'emitir');
  const f = await ultima(c);
  await prisma.invoice.create({ data: { merchantId: c.m.id, customerId: c.cliente.id, quoteId: q.id, number: 'R-PARCIAL', type: 'R1', rectifiesId: f.id, status: 'paid', total: '-100', currency: 'EUR', pdfUrl: 'X', qrData: 'X' } });
  assert.equal((await ficha(c, q)).nextStage, null);
  ok(await c.post(`/admin/quotes/${q.id}/invoice`), 409, 'sigue cerrada');
});
await caso('otro negocio: su auditoría y su R1 no abren nada ni salen en la ficha ajena', async (c) => {
  const { q, job } = await c.presupuesto({ paymentTerms: 'FULL_UPFRONT' });
  ok(await c.post(`/admin/quotes/${q.id}/invoice`), 201, 'emitir');
  const f = await ultima(c); const otro = await comercio();
  const ajena = await prisma.invoice.create({ data: { merchantId: otro.m.id, customerId: otro.cliente.id, number: 'AJENA', type: 'R1', rectifiesId: f.id, status: 'paid', total: '-1210', currency: 'EUR', pdfUrl: 'X', qrData: 'X' } });
  await prisma.auditLog.create({ data: { merchantId: otro.m.id, action: 'factura_rectificada', entityType: 'invoice', entityId: ajena.id, meta: { soltado: { trabajos: [{ jobId: job.id, peso: '1' }] } } } });
  assert.deepEqual((await trabajo(c, job)).invoices.map((i) => i.id), [f.id]);
  ok(await c.post(`/admin/quotes/${q.id}/invoice`), 409, 'sigue cerrada');
});

// ── SIN CONSTANCIA NO HAY NADA ────────────────────────────────────────────────────────────────────
await prisma.$executeRawUnsafe(`CREATE FUNCTION no_audita() RETURNS trigger AS $$ BEGIN IF NEW.action IN ('factura_anulada','factura_rectificada') AND NEW.merchant_id = current_setting('yaqu.falla', true)::int THEN RAISE EXCEPTION 'auditoria caida'; END IF; RETURN NEW; END $$ LANGUAGE plpgsql`);
await prisma.$executeRawUnsafe('CREATE TRIGGER no_audita BEFORE INSERT ON audit_log FOR EACH ROW EXECUTE FUNCTION no_audita()');
for (const como of Object.keys(SOLTAR)) {
  await caso(`auditoría que falla · ${como}: no pasa nada (ni estado, ni número, ni marcas)`, async (c) => {
    const { job } = await c.presupuesto(); const p = await c.parte(job.id);
    ok(await c.post(`/admin/partes/${p.id}/facturar`), 201, 'emitir');
    const base = (await prisma.$queryRawUnsafe('SELECT current_database() AS d'))[0].d;
    const foto = async () => JSON.stringify([await c.facturas(), await prisma.parteTrabajo.findUnique({ where: { id: p.id } }), await prisma.merchant.findUnique({ where: { id: c.m.id } })]);
    const antes = await foto();
    // El ajuste es de la base entera y lo toman las conexiones nuevas: por eso va con un valor por comercio.
    await prisma.$executeRawUnsafe(`CREATE OR REPLACE FUNCTION no_audita() RETURNS trigger AS $$ BEGIN IF NEW.action IN ('factura_anulada','factura_rectificada') AND NEW.merchant_id = ${c.m.id} THEN RAISE EXCEPTION 'auditoria caida'; END IF; RETURN NEW; END $$ LANGUAGE plpgsql`);
    assert.match(base, /_test$/);
    const { id } = await ultima(c);
    const r = await SOLTAR[como](c, id);
    assert.ok(r.status >= 400, `${como} contestó ${r.status}`);
    assert.equal(await foto(), antes);
  });
}
await prisma.$executeRawUnsafe('DROP TRIGGER no_audita ON audit_log');

// ── CARRERAS ──────────────────────────────────────────────────────────────────────────────────────
const RONDAS = 10;
const vivas = async (c) => (await c.facturas()).filter((f) => f.type === 'F1' && f.status === 'pending');
for (const [nombre, extra, ruta] of [['de una vez', { paymentTerms: 'FULL_UPFRONT' }, 'invoice'], ['sin tramos', { paymentTerms: 'MANUAL' }, 'invoice-manual']]) {
  await caso(`carrera · doble clic al volver a facturar, ${nombre}: una sola (${RONDAS} rondas)`, async (c) => {
    for (const _ of VEINTE(RONDAS)) {
      const { q } = await c.presupuesto(extra);
      ok(await c.post(`/admin/quotes/${q.id}/${ruta}`), 201, 'emitir'); const vieja = await ultima(c);
      ok(await c.anular(vieja.id), 200, 'anular');
      const r = await Promise.all(VEINTE(4).map(() => c.post(`/admin/quotes/${q.id}/${ruta}`)));
      assert.deepEqual(r.map((x) => x.status).sort(), [201, 409, 409, 409]);
      assert.equal(await prisma.invoice.count({ where: { quoteId: q.id } }), 2);
    }
  });
  await caso(`carrera · anular a la vez que se factura, ${nombre}: nunca dos vivas (${RONDAS} rondas)`, async (c) => {
    let abiertas = 0;
    for (const _ of VEINTE(RONDAS)) {
      const { q } = await c.presupuesto(extra);
      ok(await c.post(`/admin/quotes/${q.id}/${ruta}`), 201, 'emitir'); const vieja = await ultima(c);
      const r = await Promise.all([c.anular(vieja.id), ...VEINTE(3).map(() => c.post(`/admin/quotes/${q.id}/${ruta}`))]);
      assert.equal(r[0].status, 200);
      const n = await prisma.invoice.count({ where: { quoteId: q.id, status: 'pending' } });
      assert.ok(n <= 1, `${n} vivas`); abiertas += n;
    }
    console.log(`    la nueva entró en ${abiertas}/${RONDAS}`);
  });
}
await caso(`carrera · doble clic en rectificar: una sola rectificativa (${RONDAS} rondas)`, async (c) => {
  for (const _ of VEINTE(RONDAS)) {
    const { q } = await c.presupuesto({ paymentTerms: 'FULL_UPFRONT' });
    ok(await c.post(`/admin/quotes/${q.id}/invoice`), 201, 'emitir'); const { id } = await ultima(c);
    const r = await Promise.all([c.rectificar(id), c.rectificar(id)]);
    assert.deepEqual(r.map((x) => x.status).sort(), [201, 409]);
  }
});
await caso(`carrera · rectificar a la vez que se vuelve a facturar el parte: nunca dos vivas (${RONDAS} rondas)`, async (c) => {
  for (const _ of VEINTE(RONDAS)) {
    const { job } = await c.presupuesto(); const p = await c.parte(job.id);
    ok(await c.post(`/admin/partes/${p.id}/facturar`), 201, 'emitir'); const vieja = await ultima(c);
    await Promise.all([c.rectificar(vieja.id), ...VEINTE(3).map(() => c.post(`/admin/partes/${p.id}/facturar`))]);
    const nuevas = (await vivas(c)).filter((f) => f.id > vieja.id);
    assert.ok(nuevas.length <= 1, `${nuevas.length} nuevas`);
    const marca = (await prisma.parteTrabajo.findUnique({ where: { id: p.id } })).invoiceId;
    assert.equal(marca, nuevas[0]?.id ?? null, 'la marca del parte es la de la factura viva');
    if (nuevas[0]) await c.anular(nuevas[0].id);
    else await prisma.parteTrabajo.delete({ where: { id: p.id } });
  }
});
await caso(`carrera · anular a la vez que se rectifica: una de las dos, nunca ambas (${RONDAS * 2} rondas)`, async (c) => {
  const gana = { anular: 0, rectificar: 0 };
  for (const i of VEINTE(RONDAS * 2).keys()) {
    const { q } = await c.presupuesto({ paymentTerms: 'FULL_UPFRONT' }); ok(await c.post(`/admin/quotes/${q.id}/invoice`), 201, 'emitir'); const { id } = await ultima(c);
    await Promise.all([c.anular(id), new Promise((f) => setTimeout(f, i * 3)).then(() => c.rectificar(id))]);
    const f = await prisma.invoice.findUnique({ where: { id }, include: { rectifiedBy: true } });
    const [an, re] = [f.status === 'annulled', f.rectifiedBy.length];
    assert.equal(Number(an) + re, 1, `anulada ${an}, rectificativas ${re}`); gana[an ? 'anular' : 'rectificar']++;
  }
  console.log(`    ganó anular ${gana.anular}, rectificar ${gana.rectificar}`);
});
console.log(`\n${bien} bien · ${mal} mal`);
await cerrar();
process.exit(mal ? 1 : 0);
