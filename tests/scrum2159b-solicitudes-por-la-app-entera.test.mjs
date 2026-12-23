// SCRUM-2159 · Las solicitudes de /consultoria/, pedidas a la APP ENTERA y no al router suelto.
//
// `tests/scrum2159-solicitudes-de-consultoria.test.mjs` monta el router a mano y le pone la sesión hecha:
// prueba la puerta de la ruta, pero no que `src/app.ts` la monte ni que sin sesión se quede fuera. Aquí
// contesta `dist/app.js` por HTTP, con la base doblada (`_banco-camino-real.mjs`).
//
// Límite: la sesión la exigen DOS montajes (el de `/admin/plataforma`, anterior, y el suyo). Quitarla solo del
// suyo no cambia nada para quien llama, y esta prueba no lo distingue (medido por mutación).
//
// El 200 del dueño va en cada caso: sin él, un 401, un 403 o un 404 saldrían igual con la ruta sin montar.
import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { bancoDePrisma, montarAppReal, sesionesDe } from './_banco-camino-real.mjs';

export const MUTACIONES_QUE_ME_TUMBAN = [
  {
    fichero: 'src/app.ts',
    de: "mountAdmin(app, '/admin/plataforma/consultoria', solicitudesAdminRouter);",
    a: '',
    cae: 'el dueño de la plataforma las lee por la app entera',
  },
  {
    fichero: 'src/modules/consultoria/app/routes/solicitudesAdmin.routes.ts',
    de: "if (!isVerifiedPlatformOwner(yo)) return res.status(403).json({ error: 'forbidden' });",
    a: '',
    cae: 'el administrador normal de una empresa recibe 403',
  },
];

const RUTA = '/admin/plataforma/consultoria';
const EMPRESA = 42;
const DUENO = 'duena-de-la-plataforma@example.com';
const SOLICITUD = {
  createdAt: new Date('2026-12-01T09:00:00.000Z'), nombre: 'Persona 1', empresa: 'Empresa 1',
  contacto: 'persona1@example.com', personas: '6-20', texto: null,
};
const sesiones = sesionesDe(EMPRESA, { id: 5, merchantId: EMPRESA, name: 'Técnico', role: 'tecnico', status: 'active' });

let app; let config; let correosDeAntes;
before(async () => {
  app = await montarAppReal();
  ({ config } = createRequire(import.meta.url)('../dist/core/config/env.js'));
  correosDeAntes = config.OWNER_EMAILS;
  config.OWNER_EMAILS = [DUENO];
});
after(async () => {
  if (config) config.OWNER_EMAILS = correosDeAntes;
  await app?.cerrar();
});

/** Pide `ruta` con esa sesión. `lecturas` cuenta las veces que se leyó la tabla de solicitudes. */
async function pedir(ruta, { token, dueno = false } = {}) {
  let lecturas = 0;
  const empresa = { ...sesiones.merchant, ...(dueno ? { email: DUENO, isPlatformOwner: true } : {}) };
  bancoDePrisma().programar({
    authSession: sesiones.tabla,
    merchant: { findUnique: async () => empresa },
    consultoriaSolicitud: { findMany: async () => { lecturas += 1; return [SOLICITUD]; } },
  });
  const r = await app.pedir(ruta, { token });
  return { status: r.status, json: r.json, lecturas };
}

async function elDuenoLasLee() {
  const r = await pedir(RUTA, { token: sesiones.PROPIETARIO, dueno: true });
  assert.equal(r.status, 200, `🔴 CIEGO: al dueño le contesta ${r.status}; la ruta no está montada`);
  assert.equal(r.lecturas, 1, '🔴 CIEGO: el doble no cuenta las lecturas');
  return r;
}

test('SCRUM-2159 · el dueño de la plataforma las lee por la app entera', async () => {
  const { createdAt, ...resto } = SOLICITUD;
  assert.deepEqual((await elDuenoLasLee()).json, {
    solicitudes: [{ fecha: createdAt.toISOString(), ...resto }], hayMas: false,
  });
});

test('SCRUM-2159 · 🔴 sin sesión, 401 y no se lee nada', async () => {
  await elDuenoLasLee();
  const r = await pedir(RUTA, { dueno: true });
  assert.deepEqual([r.status, r.lecturas, r.json?.solicitudes], [401, 0, undefined]);
});

test('SCRUM-2159 · 🔴 el administrador normal de una empresa recibe 403 y no se lee nada', async () => {
  await elDuenoLasLee();
  const r = await pedir(RUTA, { token: sesiones.PROPIETARIO });
  assert.deepEqual([r.status, r.lecturas, r.json?.solicitudes], [403, 0, undefined]);
});

test('SCRUM-2159 · una ruta inventada al lado contesta 404 hasta al dueño', async () => {
  await elDuenoLasLee();
  const r = await pedir('/admin/plataforma/consultoria-inventada', { token: sesiones.PROPIETARIO, dueno: true });
  assert.deepEqual([r.status, r.lecturas], [404, 0]);
});
