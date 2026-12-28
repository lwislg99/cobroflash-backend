// SCRUM-2202 · un envío cada vez, contra un Postgres DESECHABLE y con procesos distintos.
// Uso (desde la raíz, con `dist/` compilado): LIBRO_PG_URL=… node docs/master/evidencias/SCRUM-2202/procesos-a-la-vez.mjs
// El proveedor es de mentira y va en cada proceso: no sale nada a la red. Los servicios, el cerrojo y la
// tabla son los de verdad. Un proceso por petición, porque dentro de un solo node no hay dos conexiones a la vez.
import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import fs from 'node:fs';
import net from 'node:net';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { temporal } from '../../../../tests/_temporal.mjs';

const requiere = createRequire(import.meta.url);
const YO = fileURLToPath(import.meta.url);
const dist = (r) => requiere(path.resolve(path.dirname(YO), '../../../../dist', r));

const url = new URL(process.env.LIBRO_PG_URL ?? 'postgresql://falta/LIBRO_PG_URL');
if (!['127.0.0.1', 'localhost'].includes(url.hostname) || !url.pathname.endsWith('_test')) {
  throw new Error('sólo contra un Postgres en loopback y con una base terminada en _test');
}
process.env.DATABASE_URL = process.env.LIBRO_PG_URL;
const { prisma } = dist('core/db/prisma.js');

if (process.argv[2] === 'uno') {
  const [, , , tipo, quoteId, albaranId, carpeta, hora, como] = process.argv;
  console.error = console.log = console.warn = () => {};
  // Por si un doble no agarra: de aquí no sale ninguna conexión que no sea a esta máquina.
  const conecta = net.Socket.prototype.connect;
  net.Socket.prototype.connect = function soloAqui(...a) {
    const { host } = Array.isArray(a[0]) ? a[0][0] : a[0];
    if (host && !['127.0.0.1', 'localhost'].includes(host)) throw new Error('red cortada');
    return conecta.apply(this, a);
  };
  const proveedor = async () => {
    fs.writeFileSync(path.join(carpeta, `${process.pid}`), '');
    await new Promise((r) => setTimeout(r, 400));
    if (como === 'muere') process.exit(9);
    return como === 'sin_respuesta' ? { ok: false, desenlace: 'sin_respuesta' } : { ok: true };
  };
  const wa = dist('integrations/whatsapp.js');
  wa.sendWhatsAppWindowFirst = wa.sendWhatsAppTemplate = proveedor;
  wa.uploadWhatsAppMedia = async () => 'media';
  dist('modules/jobs/domain/albaran.service.js').ensureAlbaranPdf = async () => {
    const diskPath = path.join(temporal('yaqu-2202-'), 'a.pdf');
    fs.writeFileSync(diskPath, '%PDF-');
    return { numero: 'ALB-1', diskPath };
  };
  requiere('axios').post = async () => {
    if ((await proveedor()).ok) return { data: { id: `correo-${process.pid}-${Date.now()}` } };
    throw Object.assign(new Error('timeout'), { code: 'ECONNABORTED' });
  };
  dist('core/config/env.js').config.RESEND_API_KEY = 'laboratorio';
  const albaranes = dist('modules/jobs/domain/albaranWhatsApp.service.js');
  const manda = {
    presupuesto: () => dist('modules/quotes/domain/sendQuote.service.js').sendQuoteWhatsAppToCustomer(+quoteId),
    correo: () => dist('modules/messaging/domain/email.service.js').sendQuoteEmail({ quoteId: +quoteId, prisma }),
    para_firmar: () => albaranes.sendAlbaranParaFirmarWhatsApp(+albaranId),
    firmado: () => albaranes.sendAlbaranFirmadoWhatsApp(+albaranId),
  }[tipo];
  await prisma.$queryRaw`SELECT 1`;
  await new Promise((r) => setTimeout(r, Math.max(0, +hora - Date.now())));
  const r = await manda().catch((e) => ({ ok: false, error: e.message }));
  await prisma.$disconnect();
  process.stdout.write(r.ok ? 'ok' : 'no');
  setTimeout(() => process.exit(0), 50);
} else {
  const negocio = await prisma.merchant.create({ data: { name: 'QA 2202', country: 'ES', email: `qa-2202-${Date.now()}@test.local` } });
  const merchantId = negocio.id;
  let fallos = 0;
  try {
    let n = 0;
    // Cada caso, con su cliente y su trabajo recién creados: así también se ve lo que el propio envío les escribe.
    const documentos = async (tipo) => {
      n += 1;
      const cliente = await prisma.customer.create({ data: { merchantId, name: 'Clienta', phone: '34000002202', email: 'c@example.invalid' } });
      const trabajo = await prisma.job.create({ data: { merchantId, customerId: cliente.id, titulo: 'Caldera' } });
      const quote = await prisma.quote.create({ data: { merchantId, customerId: cliente.id, quoteNumber: n, total: '100', currency: 'EUR', lines: [] } });
      const albaran = await prisma.albaran.create({ data: {
        merchantId, jobId: trabajo.id, numero: `ALB-${n}`, fecha: new Date(), lineas: [], estado: tipo === 'firmado' ? 'firmado' : 'emitido',
      } });
      return { quote, albaran };
    };
    const tanda = async (tipo, d, cuantos, como = 'ok', desfase = 0) => {
      const carpeta = temporal('yaqu-2202-');
      const hora = Date.now() + 2_500 + cuantos * 500;
      const r = await Promise.all(Array.from({ length: cuantos }, (_x, i) => new Promise((ok) => {
        const p = spawn(process.execPath, [YO, 'uno', tipo, d.quote.id, d.albaran.id, carpeta, hora + i * desfase, como].map(String), { env: process.env });
        let fuera = '';
        p.stdout.on('data', (x) => { fuera += x; });
        p.stderr.on('data', (x) => process.stderr.write(x));
        p.on('close', () => ok(fuera || 'muerto'));
      })));
      const salieron = fs.readdirSync(carpeta).length;
      if (salieron > 1) {
        // Si alguna vez salen dos, aquí está con qué clave y a qué hora reservó cada uno.
        const select = { id: true, status: true, error: true, createdAt: true, updatedAt: true };
        console.log(tipo, d.quote.id, d.albaran.id, await prisma.whatsAppMessage.findMany({ where: { merchantId, templateName: 'reserva_de_envio' }, select }));
        console.log(await prisma.emailMessage.findMany({ where: { merchantId, relatedId: d.quote.id } }));
      }
      return { salieron, r: r.sort().join(' ') };
    };
    const mira = (que, hay, espera) => {
      const bien = JSON.stringify(hay) === JSON.stringify(espera);
      fallos += bien ? 0 : 1;
      console.log(`${bien ? 'bien' : 'MAL '} · ${que} · ${JSON.stringify(hay)}`);
    };
    // Lo que deja escrito quien manda, con el estado que trae el aviso del proveedor.
    const avisan = async (tipo, d, fallo) => {
      n += 1;
      if (tipo === 'correo') {
        const suyos = { merchantId, relatedType: 'quote', relatedId: d.quote.id };
        if (fallo) return prisma.emailMessage.updateMany({ where: suyos, data: { status: 'rebotado' } });
        return prisma.emailMessage.create({ data: { ...suyos, kind: 'quote', toEmail: 'c@example.invalid', status: 'entregado', providerId: `otro-${merchantId}-${n}` } });
      }
      const [relatedType, relatedId, templateName] = {
        presupuesto: ['quote', d.quote.id, 'quote_decision_es'],
        para_firmar: ['albaran', d.albaran.id, 'albaran_para_firmar_es'],
        firmado: ['albaran', d.albaran.id, 'albaran_firmado_es'],
      }[tipo];
      return prisma.whatsAppMessage.create({ data: {
        merchantId, toPhone: '34000002202', type: 'template', relatedType, relatedId, templateName,
        status: fallo ? 'failed' : 'delivered', waMessageId: `wamid.${merchantId}.${n}`,
      } });
    };
    const pasan = (ms) => prisma.$executeRaw`UPDATE whatsapp_messages SET created_at = created_at - ${ms}::int * interval '1 millisecond' WHERE merchant_id = ${merchantId}`;
    for (const tipo of ['presupuesto', 'correo', 'para_firmar', 'firmado']) {
      for (const cuantos of [2, 7]) {
        const d = await documentos(tipo);
        mira(`${tipo}: ${cuantos} a la vez`, await tanda(tipo, d, cuantos), { salieron: 1, r: Array(cuantos).fill('ok').join(' ') });
        if (cuantos === 7) {
          mira(`${tipo}: repetir enseguida`, await tanda(tipo, d, 1), { salieron: 0, r: 'ok' });
          await pasan(121_000);
          mira(`${tipo}: pasados dos minutos`, await tanda(tipo, d, 1), { salieron: 1, r: 'ok' });
        }
      }
      for (const desfase of [0, 50, 100, 200, 400, 800, 1500, 3000]) {
        mira(`${tipo}: el segundo, ${desfase} ms después`, await tanda(tipo, await documentos(tipo), 2, 'ok', desfase), { salieron: 1, r: 'ok ok' });
      }
      const f = await documentos(tipo);
      await tanda(tipo, f, 1);
      await avisan(tipo, f, true);
      mira(`${tipo}: avisan de que no llegó, y 7 a la vez`, await tanda(tipo, f, 7), { salieron: 1, r: Array(7).fill('ok').join(' ') });
      mira(`${tipo}: y repetir el reenvío`, await tanda(tipo, f, 1), { salieron: 0, r: 'ok' });
      const g = await documentos(tipo);
      await tanda(tipo, g, 1);
      await avisan(tipo, g, true);
      await avisan(tipo, g, false);
      mira(`${tipo}: falló uno y ya había salido otro`, await tanda(tipo, g, 2), { salieron: 0, r: 'ok ok' });
      const s = await documentos(tipo);
      mira(`${tipo}: sin respuesta`, await tanda(tipo, s, 2, 'sin_respuesta'), { salieron: 1, r: 'no no' });
      const m = await documentos(tipo);
      mira(`${tipo}: el proceso muere mandando`, await tanda(tipo, m, 1, 'muere'), { salieron: 1, r: 'muerto' });
      await pasan(121_000);
      mira(`${tipo}: y luego se puede`, await tanda(tipo, m, 1), { salieron: 1, r: 'ok' });
    }
    const { portalUrlDelCliente } = dist('modules/system/customerAdmin.js');
    const entretanto = {
      'sale también por correo': (e) => tanda('correo', e, 1),
      'se abre el portal del cliente desde el panel': (e) => portalUrlDelCliente(merchantId, e.quote.customerId),
      'una nota en la ficha del cliente': (e) => prisma.customer.update({ where: { id: e.quote.customerId }, data: { notes: 'Llamar por la tarde' } }),
      'una nota interna en el presupuesto': (e) => prisma.quote.update({ where: { id: e.quote.id }, data: { internalNotes: 'Ojo con el acceso' } }),
    };
    for (const [que, pasa] of Object.entries(entretanto)) {
      const e = await documentos('presupuesto');
      await tanda('presupuesto', e, 1);
      await pasa(e);
      mira(`presupuesto: entre dos envíos, ${que}`, await tanda('presupuesto', e, 1), { salieron: 0, r: 'ok' });
    }
    const d = await documentos('presupuesto');
    await tanda('presupuesto', d, 1);
    await prisma.quote.update({ where: { id: d.quote.id }, data: { total: '120' } });
    mira('presupuesto: precio editado', await tanda('presupuesto', d, 2), { salieron: 1, r: 'ok ok' });
    await prisma.quote.update({ where: { id: d.quote.id }, data: { total: '100' } });
    mira('presupuesto: y vuelta al precio de antes, 7 a la vez', await tanda('presupuesto', d, 7), { salieron: 1, r: Array(7).fill('ok').join(' ') });
    const reservas = await prisma.whatsAppMessage.count({ where: { merchantId, templateName: 'reserva_de_envio' } });
    console.log(`reservas en la tabla al acabar: ${reservas}`);
  } finally {
    for (const t of ['whatsAppMessage', 'emailMessage', 'customerEvent', 'albaran', 'quote', 'job', 'customer']) await prisma[t].deleteMany({ where: { merchantId } });
    await prisma.merchant.delete({ where: { id: merchantId } });
    await prisma.$disconnect();
  }
  console.log(fallos ? `${fallos} MAL` : 'todo bien');
  process.exit(fallos ? 1 : 0);
}
