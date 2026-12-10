// tests/scrum2003b-borrado-consultoria.test.mjs — SCRUM-2003 (pieza b)
//
// LAS SOLICITUDES DE CONSULTORÍA SE BORRAN SOLAS A LOS 12 MESES, Y LA POLÍTICA LO DICE.
//
// Firma NOMINAL del fundador (regla 39), panel local, item `privacidad-consultoria`, respuesta
// `firmo-12m-auto`, 2026-12-10T18:59:37.455Z; transcrita en SCRUM-2003 c.23360: el párrafo de S0
// (c.23355) con «12 meses» y borrado AUTOMÁTICO, contado desde `created_at` mientras no haya una
// columna de «última comunicación». La política no puede prometer un borrado que no existe: los dos
// van en el MISMO PR.
//
// Tres mitades sin base (la regla del corte, que el cron lo monta y el texto de la política) y una
// con base, gateada como scrum120: las filas de verdad en `consultoria_solicitudes`.
//   LIBRO_PG_URL=postgresql://…@127.0.0.1:…/…_test  (o QA_DB_TEST=1 · npm run test:staging:gated)
import './_staging-db.mjs'; // SCRUM-60: fuerza la BD de staging cuando QA_DB_TEST=1 (fail-closed anti-prod)
import { URL_BANCO } from './_banco-libro.mjs'; // SCRUM-1599i: segundo destino (LIBRO_PG_URL), fail-closed
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { borrarSolicitudesCaducadas } from '../dist/modules/consultoria/domain/caducidad.js';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const ENABLED = process.env.QA_DB_TEST === '1' || URL_BANCO !== '';
const AHORA = new Date('2026-12-10T12:00:00.000Z');

test('SCRUM-2003b · el corte es 12 meses antes de ahora, y se borra lo ANTERIOR al corte', async () => {
  const llamadas = [];
  const cliente = { consultoriaSolicitud: { deleteMany: async (args) => { llamadas.push(args); return { count: 3 }; } } };
  const r = await borrarSolicitudesCaducadas(cliente, AHORA);
  assert.equal(llamadas.length, 1, 'un solo borrado');
  assert.deepEqual(llamadas[0], { where: { createdAt: { lt: new Date('2025-12-10T12:00:00.000Z') } } },
    'el corte es la misma fecha y hora un año antes, y solo cae lo estrictamente anterior');
  assert.deepEqual(r, { borradas: 3 }, 'devuelve cuántas, y nada de lo que había en ellas');
});

test('SCRUM-2003b · el cron lo monta, a diario, con la anotación de lo programado (SCRUM-475)', () => {
  const cron = fs.readFileSync(path.join(RAIZ, 'src/core/cron/cron.ts'), 'utf8');
  const bloque = cron.match(/programar\('borrado de solicitudes de consultoría[^']*',\s*cron\.schedule\('([^']+)'[\s\S]*?\n {2}\}\)\);/);
  assert.ok(bloque, '🔴 el cron no programa el borrado de solicitudes de consultoría: la política prometería algo que no pasa');
  assert.match(bloque[1], /^\d+ \d+ \* \* \*$/, 'una vez al día');
  assert.ok(bloque[0].includes('borrarSolicitudesCaducadas('), 'y lo que corre es el borrado');
});

test('SCRUM-2003b · la política de privacidad lleva la viñeta FIRMADA, literal, y la fecha al día', () => {
  const html = fs.readFileSync(path.join(RAIZ, 'public/privacidad.html'), 'utf8');
  const plano = html.replace(/<[^>]+>/g, '').replace(/\s+/g, ' ');
  const FIRMADO = 'Solicitudes de consultoría: si nos escribes desde el formulario de consultoría, guardamos tu nombre, tu empresa, '
    + 'el dato de contacto que nos dejas, el tamaño de tu equipo y lo que nos cuentes de tu caso. De estos datos YaQu es '
    + 'responsable del tratamiento, y los usa solo para estudiar tu caso y contestarte: no los usamos para enviarte publicidad '
    + 'ni los cedemos a nadie. La base legal es atender tu petición antes de un posible contrato (art. 6.1.b RGPD). Solo los '
    + 'lee el equipo de YaQu que atiende la consultoría, y se guardan en nuestra base de datos, alojada en Railway. Si no '
    + 'llegamos a trabajar juntos, los borramos 12 meses después de nuestra última comunicación. Puedes pedir que los '
    + 'borremos antes escribiendo a hola@yaqu.app.';
  assert.equal(plano.split(FIRMADO).length - 1, 1, '🔴 el párrafo firmado (SCRUM-2003 c.23360) no está, o no está UNA vez, literal');
  // Etiquetas buscadas con `[^>]*` (SCRUM-553): un atributo nuevo no las deja ciegas.
  const ini = html.search(/<h2\b[^>]*>\s*2\./);
  const fin = html.search(/<h2\b[^>]*>\s*3\./);
  assert.ok(ini >= 0 && fin > ini, '🔴 no encuentro la §2 de la política: lo de abajo no mediría nada');
  assert.match(html.slice(ini, fin), /<li\b[^>]*>\s*<strong\b[^>]*>Solicitudes de consultoría:<\/strong>/,
    'va como viñeta de la §2, en negrita como sus hermanas');
  assert.match(html, /Última actualización: 10 de diciembre de 2026/, 'y la fecha de la última actualización se mueve con él');
});

test('SCRUM-2003b · CONTRA POSTGRES: cae lo de más de 12 meses y se queda lo demás', { skip: !ENABLED && 'sin QA_DB_TEST=1 ni LIBRO_PG_URL · npm run test:staging:gated' }, async () => {
  const { prisma } = await import('../dist/core/db/prisma.js');
  const contacto = 'borrado.s2003b@example.com';
  const fila = (createdAt, texto) => prisma.consultoriaSolicitud.create({
    data: { nombre: 'Prueba Borrado', empresa: 'Borrado SL', contacto, personas: '1-5', texto, createdAt },
  });
  // El reloj de la prueba es la hora real: el borrado de verdad corre con `new Date()`.
  const ahora = new Date();
  const haceMeses = (m, masMs = 0) => { const d = new Date(ahora); d.setUTCMonth(d.getUTCMonth() - m); return new Date(d.getTime() - masMs); };
  try {
    const vieja = await fila(haceMeses(13), 'vieja');
    const justoPasada = await fila(haceMeses(12, 60_000), 'justo-pasada');
    const reciente = await fila(haceMeses(11), 'reciente');
    const hoy = await fila(ahora, 'hoy');

    const r = await borrarSolicitudesCaducadas(undefined, ahora);
    assert.ok(r.borradas >= 2, `borró ${r.borradas}`);
    const quedan = (await prisma.consultoriaSolicitud.findMany({ where: { contacto }, select: { id: true } })).map((x) => x.id).sort();
    assert.deepEqual(quedan, [reciente.id, hoy.id].sort(), 'solo quedan las de menos de 12 meses');
    assert.ok(![vieja.id, justoPasada.id].some((id) => quedan.includes(id)));
  } finally {
    await prisma.consultoriaSolicitud.deleteMany({ where: { contacto } });
    await prisma.$disconnect();
  }
});

// Sin base: la mitad de la regla y la del cron. La corre el meta-guard de mutaciones.
export const MUTACIONES_QUE_ME_TUMBAN = [
  { fichero: 'src/modules/consultoria/domain/caducidad.ts', de: 'createdAt: { lt: corte }', a: 'createdAt: { lte: corte }',
    cae: 'SCRUM-2003b · el corte es 12 meses antes de ahora' },
  { fichero: 'src/core/cron/cron.ts', de: 'await borrarSolicitudesCaducadas(', a: 'await Promise.resolve(',
    cae: 'SCRUM-2003b · el cron lo monta' },
];
