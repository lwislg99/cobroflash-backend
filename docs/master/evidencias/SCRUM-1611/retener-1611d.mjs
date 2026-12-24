// SCRUM-1611d · provoca en scrum58, contra un Postgres de verdad, el evento tardío del CI de la PR #3939.
// Uso: LIBRO_PG_URL=… node --import=./docs/master/evidencias/SCRUM-1611/retener-1611d.mjs --test-force-exit tests/scrum58-jobs-n1.test.mjs
// Al ver el INSERT del trabajo número 12 (el último de la preparación) retiene los eventos unos milisegundos y los suelta
// EN ORDEN. No toca el test: le deja puesto el cliente que `dist/core/db/prisma.js` reutiliza si ya existe.
import { createRequire } from 'node:module';
import path from 'node:path';

const { PrismaClient } = createRequire(path.join(process.cwd(), 'package.json'))('@prisma/client');
const url = new URL(process.env.LIBRO_PG_URL ?? 'postgresql://falta/falta');
if (url.hostname !== '127.0.0.1' || !url.pathname.endsWith('_test')) throw new Error('🔴 LIBRO_PG_URL no es un banco desechable');

const cliente = new PrismaClient({ datasourceUrl: url.href, log: [{ emit: 'event', level: 'query' }] });
const oir = cliente.$on.bind(cliente);
const cola = [];
let trabajos = 0;
let retenido = false;
cliente.$on = (tipo, f) => oir(tipo, (e) => {
  cola.push(e);
  if (/^INSERT INTO "public"\."jobs"/.test(e.query) && ++trabajos === 12) {
    retenido = true;
    console.log('retener-1611d · evento del INSERT 12 retenido');
    setTimeout(() => { retenido = false; while (cola.length) f(cola.shift()); }, 5);
  }
  while (!retenido && cola.length) f(cola.shift());
});
globalThis.prisma = cliente;
