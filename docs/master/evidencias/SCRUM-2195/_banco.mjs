// docs/master/evidencias/SCRUM-2195/_banco.mjs — el banco de las medidas de SCRUM-2195.
//
// Postgres DESECHABLE en loopback y base terminada en `_test`, o no arranca. Crea su propia base, le pone el
// esquema de `prisma/schema.prisma` de este árbol (con `scripts/preview-migracion.mjs`, sin conexión) y llama a
// las RUTAS REALES de la app compilada. Sin WhatsApp, sin crons y con SIF_ENABLED fuera del entorno.
import { execFileSync } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { createRequire } from 'node:module';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..', '..');
const requiere = createRequire(path.join(RAIZ, 'package.json'));
const URL_BASE = process.env.BANCO_2195 || 'postgresql://postgres@127.0.0.1:55432/yaqu_2195_test';
const destino = new URL(URL_BASE);
const base = destino.pathname.slice(1);
if (!['127.0.0.1', 'localhost'].includes(destino.hostname) || !/^[a-z0-9_]+_test$/.test(base)) {
  throw new Error(`🔴 banco no desechable: ${destino.hostname}/${base}`);
}
for (const k of Object.keys(process.env)) if (/^(DATABASE_URL|SIF_|WHATSAPP|STRIPE|RESEND|SMTP)/.test(k)) delete process.env[k];
process.env.DATABASE_URL = URL_BASE;
process.env.DISABLE_CRONS = 'true';
process.env.SESSION_SECRET ||= 'banco-2195';

const { PrismaClient } = requiere('@prisma/client');

async function montar() {
  const admin = new PrismaClient({ datasources: { db: { url: URL_BASE.replace(`/${base}`, '/postgres') } } });
  await admin.$executeRawUnsafe(`DROP DATABASE IF EXISTS "${base}" WITH (FORCE)`);
  await admin.$executeRawUnsafe(`CREATE DATABASE "${base}"`);
  await admin.$disconnect();
  const carpeta = fs.mkdtempSync(path.join(os.tmpdir(), 'yaqu2195-'));
  let salida;
  try {
    const vacio = path.join(carpeta, 'vacio.prisma');
    fs.writeFileSync(vacio, 'generator client {\n  provider = "prisma-client-js"\n}\ndatasource db {\n  provider = "postgresql"\n  url = env("DATABASE_URL")\n}\n');
    salida = execFileSync(process.execPath, [path.join(RAIZ, 'scripts/preview-migracion.mjs'), '--desde', vacio], { encoding: 'utf8', cwd: RAIZ });
  } finally {
    fs.rmSync(carpeta, { recursive: true, force: true });
  }
  const sql = salida.split('SQL QUE SE APLICARÍA ────────')[1]?.split('──────── VEREDICTO')[0];
  if (!sql || !sql.includes('CREATE TABLE "invoices"')) throw new Error('🔴 CIEGO: el DDL no trae la tabla de facturas');
  const db = new PrismaClient();
  const sentencias = sql.split(/;\s*\n/).map((s) => s.replace(/^\s*--.*$/gm, '').trim()).filter(Boolean);
  for (const s of sentencias) await db.$executeRawUnsafe(s);
  await db.$disconnect();
}

const pedir = (url, { method = 'GET', headers = {}, body } = {}) => new Promise((ok, mal) => {
  const u = new URL(url);
  const cuerpo = body === undefined ? undefined : JSON.stringify(body);
  const cabeceras = { ...headers, ...(cuerpo === undefined ? {} : { 'content-type': 'application/json', 'content-length': Buffer.byteLength(cuerpo) }) };
  const req = http.request({ host: u.hostname, port: u.port, path: u.pathname + u.search, method, headers: cabeceras, agent: false }, (r) => {
    const t = [];
    r.on('data', (x) => t.push(x));
    r.on('end', () => {
      const texto = Buffer.concat(t).toString('utf8');
      let json = null; try { json = JSON.parse(texto); } catch { /* no es JSON */ }
      ok({ status: r.statusCode, json, texto, cookie: [].concat(r.headers['set-cookie'] || []).join(';') });
    });
  });
  req.on('error', mal);
  req.end(cuerpo);
});

export const COMERCIO = {
  country: 'ES', taxId: 'B12345678', llevaLibrosPorSii: false, defaultCurrency: 'EUR',
  iban: 'PT50000201231234567890154', bizumPhone: '+34600111222', connectStatus: 'none', stripeAccountId: null,
  flags: { INVOICING_ES_ENABLED: true, PAYMENTS_CONNECT_ENABLED: false, BIZUM_MANUAL_ENABLED: true, BIZUM_AUTO_ENABLED: false },
};
let n = 0;

export async function abrir() {
  await montar();
  const { prisma } = await import(pathToFileURL(path.join(RAIZ, 'dist/core/db/prisma.js')).href);
  const { app } = await import(pathToFileURL(path.join(RAIZ, 'dist/app.js')).href);
  const [{ d }] = await prisma.$queryRawUnsafe('SELECT current_database() AS d');
  if (d !== base) throw new Error(`🔴 la app no está en ${base}, sino en ${d}`);
  // Ningún envío sale: se cuentan aquí. Es la puerta por la que pasan el enlace de pago y el recordatorio.
  const enviados = [];
  const wa = requiere(path.join(RAIZ, 'dist/integrations/whatsapp.js'));
  wa.sendWhatsAppWindowFirst = async (m) => { enviados.push({ negocio: m.merchantId, factura: m.log?.relatedId ?? null, texto: m.windowText }); return { ok: true, via: 'window' }; };
  wa.sendWhatsAppText = async (m) => { enviados.push({ negocio: m.merchantId, factura: null, texto: m.text }); return { ok: true }; };
  const { sendInvoicePaymentReminders } = requiere(path.join(RAIZ, 'dist/modules/billing/domain/invoiceReminder.service.js'));
  /** La pasada diaria de las 10:00 UTC, dentro de 15 días. */
  const recordar = () => { const d = new Date(Date.now() + 15 * 86400000); d.setUTCHours(10, 0, 0, 0); return sendInvoicePaymentReminders(d); };
  const server = app.listen(0, '127.0.0.1');
  await new Promise((r) => server.once('listening', r));
  const url = `http://127.0.0.1:${server.address().port}`;

  /** Un comercio inventado, con su cliente y su sesión. */
  async function comercio() {
    const m = await prisma.merchant.create({ data: { name: `QA 2195 ${++n}`, email: `qa2195-${n}@test.local`, ...COMERCIO } });
    const cliente = await prisma.customer.create({ data: { merchantId: m.id, name: 'Cliente 2195', phone: '+34600000000' } });
    const token = 'qa2195-' + crypto.randomBytes(12).toString('hex');
    // La sesión se escribe directa: `/auth/verify` limita los intentos y aquí hay decenas de comercios.
    await prisma.authSession.create({ data: { merchantId: m.id, token, type: 'session', expiresAt: new Date(Date.now() + 3600000) } });
    const cookie = `pf_session=${token}`;
    const post = (ruta, body = {}) => pedir(url + ruta, { method: 'POST', headers: { cookie }, body });
    const get = (ruta) => pedir(url + ruta, { headers: { cookie } });
    const facturas = () => prisma.invoice.findMany({ where: { merchantId: m.id }, orderBy: { id: 'asc' } });
    /** Presupuesto aceptado de 1.210 € (base 1.000) con su trabajo terminado. */
    const presupuesto = async (extra = {}, lineas = [{ concept: 'Reforma', qty: 1, price: 1000, tax: 0.21 }]) => {
      const total = lineas.reduce((s, l) => s + l.qty * l.price * (1 + l.tax), 0).toFixed(2);
      const q = await prisma.quote.create({ data: { merchantId: m.id, customerId: cliente.id, quoteNumber: ++n, status: 'accepted', acceptedAt: new Date(), total, currency: 'EUR', lines: lineas, ...extra } });
      const job = await prisma.job.create({ data: { merchantId: m.id, customerId: cliente.id, quoteId: q.id, status: 'terminado', totalAceptado: total } });
      await prisma.quote.update({ where: { id: q.id }, data: { jobId: job.id } });
      return { q, job };
    };
    const parte = (jobId, precio = 50) => prisma.parteTrabajo.create({ data: { merchantId: m.id, jobId, customerId: cliente.id, numero: `PT-${++n}`, fecha: new Date(), estado: 'firmado', firmadoAt: new Date(), lineas: [{ id: 'l1', bloque: 'mano_obra', unds: 1, descripcion: 'Hora', precioUnitario: precio, tipoIva: 21 }] } });
    const gasto = (jobId, extra = {}) => prisma.expense.create({ data: { merchantId: m.id, jobId, concept: 'Tubo', amount: '12.10', baseAmount: '10.00', ...extra } });
    const anular = (id) => post(`/admin/invoices/${id}/annul`, { motivo: 'error_sin_operacion' });
    const rectificar = (id) => post(`/admin/invoices/${id}/rectify`);
    const cobrar = async (id) => {
      const r = await pedir(`${url}/admin/invoices/${id}/status`, { method: 'PUT', headers: { cookie }, body: { status: 'paid', paidVia: 'transferencia' } });
      await new Promise((f) => setTimeout(f, 1000)); // el cobrado del trabajo se recalcula sin que la ruta lo espere
      return r;
    };
    return { m, cliente, post, get, facturas, presupuesto, parte, gasto, anular, rectificar, cobrar, prisma };
  }
  const cerrar = async () => { await new Promise((r) => server.close(r)); await prisma.$disconnect(); };
  return { prisma, comercio, cerrar, enviados, recordar };
}
export const corto = (r) => `${r.status} ${r.json?.error ?? r.json?.number ?? r.json?.factura?.number ?? ''} ${r.json?.total ?? r.json?.factura?.total ?? r.json?.amount ?? ''}`.trim();
