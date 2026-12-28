// SCRUM-2202c · el parte se puede reenviar si no llegó, y el enlace de firma del albarán abre siempre.
// Contra un Postgres DESECHABLE y con dos procesos.
// Uso (desde la raíz, con `dist/` compilado): LIBRO_PG_URL=… node docs/master/evidencias/SCRUM-2202/parte-y-llave-del-albaran.mjs
// En `WHATSAPP_DRY_RUN`: nada sale hacia el proveedor. Las filas, el aviso y los cerrojos son los de verdad.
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
Object.assign(process.env, { DATABASE_URL: process.env.LIBRO_PG_URL, WHATSAPP_DRY_RUN: '1' });
// De aquí no sale ninguna conexión que no sea a esta máquina. Y se comprueba antes de empezar.
const conecta = net.Socket.prototype.connect;
net.Socket.prototype.connect = function soloAqui(...a) {
  const { host } = Array.isArray(a[0]) ? a[0][0] : a[0];
  if (host && !['127.0.0.1', 'localhost'].includes(host)) throw new Error('red cortada');
  return conecta.apply(this, a);
};
try {
  net.connect({ host: '192.0.2.1', port: 443 });
  throw new Error('CIEGO: la red no está cortada');
} catch (e) {
  if (e.message !== 'red cortada') throw e;
}

const { prisma } = dist('core/db/prisma.js');
const espera = (ms) => new Promise((r) => setTimeout(r, ms));
const hasta = async (cuando) => { await espera(Math.max(0, cuando - Date.now() - 20)); while (Date.now() < cuando); };

if (process.argv[2] === 'uno') {
  const [, , , tipo, carpeta, hora, como, ...ids] = process.argv;
  console.log = console.warn = () => {};
  if (process.env.VER) console.error = (...a) => process.stderr.write(`${a.join(' ')}\n`); else console.error = () => {};
  const wa = dist('integrations/whatsapp.js');
  const { updateWaMessageStatus } = dist('modules/messaging/domain/whatsappLog.service.js');
  const apunta = (x) => fs.writeFileSync(path.join(carpeta, `${process.pid}-${Date.now()}-${Math.random()}`), JSON.stringify(x));
  await prisma.$queryRaw`SELECT 1`;
  let r;
  if (tipo === 'firma') {
    const { sendAlbaranParaFirmarWhatsApp } = dist('modules/jobs/domain/albaranWhatsApp.service.js');
    wa.sendWhatsAppWindowFirst = async (p) => { apunta({ a: p.to, llave: p.windowCta.url.split('/').pop() }); return { ok: true }; };
    // La base tarda: los dos han leído el albarán antes de que ninguno escriba.
    let suelta = 0;
    const { findFirst } = prisma.customer;
    prisma.customer.findFirst = async (a) => { const c = await findFirst.call(prisma.customer, a); await hasta(suelta); return c; };
    r = [];
    for (const [i, id] of ids.entries()) {
      suelta = +hora + i * 200 + 120;
      await hasta(+hora + i * 200 + +como);
      r.push((await sendAlbaranParaFirmarWhatsApp(+id).catch((e) => ({ ok: false, e: e.message }))).ok);
    }
  } else {
    const llega = [];
    const filas = prisma.whatsAppMessage;
    const { create, update } = filas;
    // La base no deja apuntar la fila de un mensaje ya aceptado.
    if (como.startsWith('sin_fila')) {
      const falla = (f) => (a) => (a.data.waMessageId && a.data.relatedType === 'parte' ? Promise.reject(new Error('la base no escribe')) : f.call(filas, a));
      filas.create = falla(create);
      filas.update = falla(update);
    }
    for (const via of ['sendWhatsAppTemplate', 'sendWhatsAppDocument']) {
      const deVerdad = wa[via];
      wa[via] = async (p) => {
        const r1 = await deVerdad(p);
        const wamid = r1.data.messages[0].id;
        apunta({ wamid });
        llega.push(wamid);
        return r1;
      };
    }
    if (como === 'avisan') {
      // El aviso entra en cuanto la fila está apuntada, y el cierre mira después.
      const { findFirst, findMany } = filas;
      const antes = async () => {
        for (let i = 0; llega.length && i < 100; i += 1) {
          if (await prisma.$queryRaw`SELECT 1 FROM whatsapp_messages WHERE wa_message_id = ${llega[0]}`.then((x) => x.length)) { await updateWaMessageStatus(llega.shift(), 'failed', 'no entregable'); return; }
          await espera(10);
        }
      };
      filas.findFirst = async (a) => { await antes(); return findFirst.call(filas, a); };
      filas.findMany = async (a) => { await antes(); return findMany.call(filas, a); };
    }
    const { sendParteFirmadoWhatsApp } = dist('modules/jobs/domain/parteWhatsApp.service.js');
    const parte = await prisma.parteTrabajo.findUnique({ where: { id: +ids[0] } });
    await hasta(+hora);
    r = [(await sendParteFirmadoWhatsApp({ merchantId: parte.merchantId, parte, pdf: async () => Buffer.from('%PDF-') })).ok];
  }
  await espera(100);
  await prisma.$disconnect();
  process.stdout.write(JSON.stringify(r), () => process.exit(0));
} else {
  const { updateWaMessageStatus } = dist('modules/messaging/domain/whatsappLog.service.js');
  // El 1 es el negocio de demostración, y a ése no se le deja mandar.
  if (!await prisma.merchant.findFirst()) await prisma.merchant.create({ data: { name: 'demo', country: 'ES', email: 'demo-2202c@test.local' } });
  const { id: merchantId } = await prisma.merchant.create({ data: { name: 'QA 2202c', country: 'ES', email: `qa-2202c-${Date.now()}@test.local` } });
  let fallos = 0;
  let n = 0;
  const mira = (que, hay, quiero) => {
    const bien = JSON.stringify(hay) === JSON.stringify(quiero);
    fallos += bien ? 0 : 1;
    console.log(`${bien ? 'bien' : 'MAL '} · ${que} · ${JSON.stringify(hay)}`);
  };
  const lanza = (args) => new Promise((ok, no) => {
    const p = spawn(process.execPath, [YO, 'uno', ...args].map(String), { env: process.env });
    let fuera = '';
    p.stdout.on('data', (x) => { fuera += x; });
    p.stderr.on('data', (x) => process.stderr.write(x));
    p.on('close', (c) => (c === 0 && fuera ? ok(JSON.parse(fuera)) : no(new Error(`el proceso ha salido con ${c}`))));
  });
  const leidos = (carpeta) => fs.readdirSync(carpeta).map((f) => JSON.parse(fs.readFileSync(path.join(carpeta, f), 'utf8')));
  const cliente = () => prisma.customer.create({ data: { merchantId, name: 'Clienta', phone: '34000002202' } });
  try {
    // ── La llave de la firma ──
    const TANTOS = +(process.env.TANTOS ?? 30);
    for (const [que, cambia] of [
      ['destinos distintos', (d) => prisma.customer.update({ where: { id: d.customerId }, data: { mobile: '34000002203' } })],
      ['versiones distintas', (d) => prisma.albaran.update({ where: { id: d.id }, data: { version: { increment: 1 } } })],
      ['el mismo envío', async () => {}],
    ]) {
      const docs = [];
      for (let i = 0; i < TANTOS; i += 1) {
        n += 1;
        const c = await cliente();
        const j = await prisma.job.create({ data: { merchantId, customerId: c.id, titulo: 'Caldera' } });
        const a = await prisma.albaran.create({ data: { merchantId, jobId: j.id, numero: `ALB-${n}`, fecha: new Date(), lineas: [], estado: 'emitido', firmaToken: i ? null : `antigua-${merchantId}-${n}` } });
        docs.push({ id: a.id, customerId: c.id, antigua: a.firmaToken });
      }
      const carpeta = temporal('yaqu-2202c-');
      const hora = Date.now() + 6_000;
      const ids = docs.map((d) => d.id);
      const hijos = Promise.all([0, 70].map((desfase) => lanza(['firma', carpeta, hora, desfase, ...ids])));
      for (const [i, d] of docs.entries()) { await hasta(hora + i * 200 + 35); await cambia(d); }
      await hijos;
      const buenas = new Set((await prisma.albaran.findMany({ where: { id: { in: ids } }, select: { firmaToken: true } })).map((x) => x.firmaToken));
      const salidos = leidos(carpeta);
      console.log(`      ${que}: ${salidos.length} enlaces enviados de ${TANTOS} albaranes`);
      mira(`firma, ${que}: enlaces enviados que no abren`, salidos.filter((s) => !buenas.has(s.llave)).length, 0);
      mira(`firma, ${que}: la llave que ya existía no cambia`, buenas.has(docs[0].antigua), true);
      if (que !== 'el mismo envío') mira(`firma, ${que}: CONTROL, ha habido dos envíos del mismo albarán`, salidos.length > TANTOS, true);
      else mira('firma, el mismo envío: uno por albarán', salidos.length, TANTOS);
    }
    // ── El parte ──
    const parteNuevo = async () => {
      n += 1;
      const c = await cliente();
      const j = await prisma.job.create({ data: { merchantId, customerId: c.id, titulo: 'Caldera' } });
      return prisma.parteTrabajo.create({ data: { merchantId, jobId: j.id, customerId: c.id, numero: `PT-${n}`, fecha: new Date(), lineas: [], estado: 'firmado', firmadoAt: new Date() } });
    };
    const manda = async (parte, carpeta, cuantos, como) => {
      const hora = Date.now() + 4_000;
      return (await Promise.all(Array.from({ length: cuantos }, () => lanza(['parte', carpeta, hora, como, parte.id])))).flat();
    };
    for (const via of ['plantilla', 'documento']) {
      for (const [que, como, avisar] of [
        ['llega', 'bien', false],
        ['no llega, y se sabe mientras se cierra', 'avisan', false],
        ['no llega, y se sabe después', 'bien', true],
        ['sin fila del envío; llega', 'sin_fila', false],
        ['sin fila del envío; no llega', 'sin_fila', true],
      ]) {
        const parte = await parteNuevo();
        if (via === 'documento') await prisma.whatsAppMessage.create({ data: { merchantId, customerId: parte.customerId, type: 'inbound', status: 'received' } });
        const carpeta = temporal('yaqu-2202c-');
        await manda(parte, carpeta, 1, como);
        assert(leidos(carpeta).length === 1, `CIEGO: «${que}» no ha mandado el primero`);
        if (avisar) await updateWaMessageStatus(leidos(carpeta)[0].wamid, 'failed', 'no entregable');
        await manda(parte, carpeta, 2, 'bien');
        await manda(parte, carpeta, 1, 'bien');
        // Si llegó, uno. Si no, el que se reenvía, y sólo uno aunque lo pidan dos.
        mira(`parte por ${via}, ${que}: mensajes tras reenviar tres veces`, leidos(carpeta).length, que.includes('no llega') ? 2 : 1);
      }
    }
  } finally {
    for (const m of ['whatsAppMessage', 'albaran', 'parteTrabajo', 'job', 'customer']) await prisma[m].deleteMany({ where: { merchantId } });
    await prisma.merchant.delete({ where: { id: merchantId } });
    await prisma.$disconnect();
  }
  console.log(fallos ? `${fallos} MAL` : 'todo bien');
  process.exit(fallos ? 1 : 0);
}

function assert(bien, que) { if (!bien) throw new Error(que); }
