// tests/scrum2193-el-portal-no-ensena-borradores.test.mjs — SCRUM-2193
//
// La página del cliente (`/cliente/:token`) pintaba TODOS sus presupuestos, también el borrador que el profesional
// aún no había enviado, con sus líneas y su precio. Se pide la ruta real con un Prisma de mentira que SÍ aplica el
// `where` que recibe: si la ruta deja de filtrar, el borrador vuelve a salir aquí.
import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import path from 'node:path';
import { createRequire } from 'node:module';

export const MUTACIONES_QUE_ME_TUMBAN = [
  {
    fichero: 'src/modules/system/app/routes/customerPortal.routes.ts',
    de: 'where: { customerId: customer.id, status: { notIn: PRESUPUESTOS_SIN_ENVIAR } },',
    a: 'where: { customerId: customer.id },',
    cae: 'SCRUM-2193 · el portal no enseña ni el borrador ni el que espera el visto bueno',
  },
  {
    fichero: 'src/modules/system/app/routes/customerPortal.routes.ts',
    de: "const PRESUPUESTOS_SIN_ENVIAR = ['draft', 'pending_approval'];",
    a: "const PRESUPUESTOS_SIN_ENVIAR = ['draft'];",
    cae: 'SCRUM-2193 · el portal no enseña ni el borrador ni el que espera el visto bueno',
  },
];

const RAIZ = path.resolve(import.meta.dirname, '..');
const require_ = createRequire(path.join(RAIZ, 'package.json'));

const tablas = {};
const prisma = new Proxy({}, {
  get(_t, modelo) {
    if (typeof modelo !== 'string' || modelo === 'then') return undefined;
    return new Proxy({}, {
      get(_m, metodo) {
        const f = tablas[modelo]?.[metodo];
        if (!f) return async () => { throw new Error(`test: nadie ha puesto prisma.${modelo}.${String(metodo)}`); };
        return f;
      },
    });
  },
});
const R_PRISMA = require_.resolve('./dist/core/db/prisma.js');
require_.cache[R_PRISMA] = { id: R_PRISMA, filename: R_PRISMA, loaded: true, exports: { prisma } };
const rutaPortal = require_('./dist/modules/system/app/routes/customerPortal.routes.js').default;
const express = require_('express');

const merchant = {
  id: 2193, name: 'Taller', legalName: 'Taller SL', email: 'taller@test.local', logoUrl: null, country: 'ES',
  whatsappPhone: null, flags: {}, connectStatus: 'none', stripeAccountId: null, timezone: 'Europe/Madrid', llevaLibrosPorSii: null,
};
const VISIBLES = ['sent', 'accepted', 'rejected', 'expired'];
const OCULTOS = ['draft', 'pending_approval'];
const presupuesto = (status, i) => ({
  id: 100 + i, customerId: 3, quoteNumber: 100 + i, status, createdAt: new Date('2026-12-20T10:00:00Z'), currency: 'EUR',
  total: 121, discountGlobalAmount: null, decisionToken: `tok-${status}`,
  lines: [{ concept: `Concepto ${status}`, qty: 1, price: 100, tax: 0.21 }],
});

/** Aplica las formas de `where` que usa la ruta. Una que no conozca es un fallo, no un «pasa todo». */
function cumple(fila, where) {
  return Object.entries(where).every(([campo, v]) => {
    if (v === null || typeof v !== 'object') return fila[campo] === v;
    assert.deepEqual(Object.keys(v), ['notIn'], `el doble no sabe aplicar ${campo}: ${JSON.stringify(v)}`);
    return !v.notIn.includes(fila[campo]);
  });
}

async function pedirPortal(filas) {
  tablas.customer = { findUnique: async () => ({ id: 3, merchantId: merchant.id, name: 'Ana', portalToken: 'tok2193', merchant }) };
  tablas.quote = {
    findMany: async ({ where }) => filas.filter((f) => cumple(f, where)),
    findUnique: async ({ where }) => filas.find((f) => f.id === where.id) ?? null,
  };
  tablas.invoice = { findMany: async () => [] };
  tablas.job = { findFirst: async () => null };
  const app = express();
  app.use('/portal', rutaPortal);
  const server = http.createServer(app);
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  try {
    return await new Promise((ok, ko) => {
      const req = http.request({ host: '127.0.0.1', port: server.address().port, path: '/portal/tok2193', agent: false }, (res) => {
        let b = '';
        res.setEncoding('utf8');
        res.on('data', (c) => { b += c; });
        res.on('end', () => ok({ status: res.statusCode, html: b }));
      });
      req.on('error', ko);
      req.end();
    });
  } finally {
    await new Promise((r) => server.close(r));
  }
}

test('SCRUM-2193 · el portal no enseña ni el borrador ni el que espera el visto bueno', async () => {
  const { status, html } = await pedirPortal([...VISIBLES, ...OCULTOS].map(presupuesto));
  assert.equal(status, 200);
  for (const s of OCULTOS) {
    assert.ok(!html.includes(`Concepto ${s}`), `🔴 el cliente ve las líneas de un presupuesto en «${s}»`);
    assert.ok(!html.includes(`tok-${s}`), `🔴 el portal reparte el enlace de un presupuesto en «${s}»`);
  }
});

test('SCRUM-2193 · CONTROL: enviado, aceptado, rechazado y caducado se siguen viendo con sus líneas', async () => {
  const { status, html } = await pedirPortal([...VISIBLES, ...OCULTOS].map(presupuesto));
  assert.equal(status, 200);
  for (const s of VISIBLES) assert.ok(html.includes(`Concepto ${s}`), `🔴 ha desaparecido el presupuesto en «${s}»`);
});

test('SCRUM-2193 · si solo hay borradores, el portal abre y dice que aún no hay presupuestos', async () => {
  const { status, html } = await pedirPortal(OCULTOS.map(presupuesto));
  assert.equal(status, 200);
  assert.match(html, /No hay presupuestos aún\./);
});
