// tests/scrum2051-franja-sin-zona.test.mjs — SCRUM-2051
//
// J6 del máster (regla 28): «automatismos 09:00-21:00 hora del merchant». Un negocio SIN zona
// guardada tenía la franja contada en UTC (`zonaDelMerchant` → `ZONA_POR_DEFECTO`), así que un
// negocio de España sin zona recibía recordatorios hasta las 22:00 de su reloj en invierno.
//
// Decisión del orquestador (16-dic-2026): ES sin zona → `Europe/Madrid` AL LEER; sin país → lo de
// hoy (UTC). Este banco tiene tres partes:
//   1. el recordatorio real de `dist/` con la base doblada y el WhatsApp en dry-run (el buzón);
//   2. la función `zonaDeLaFranja`, caso a caso;
//   3. el censo por AST: TODO `isQuietHours(…)` de `src/` pide la zona a `zonaDeLaFranja(…)`.
process.env.WHATSAPP_DRY_RUN = '1';
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import { inyectarBase, moduloDeDist } from './_envio-doblado.mjs';

export const MUTACIONES_QUE_ME_TUMBAN = [
  {
    fichero: 'src/modules/quotes/domain/reminder.service.ts',
    de: 'if (isQuietHours(ahora, zonaDeLaFranja(quote.merchant))) continue;',
    a: 'if (isQuietHours(ahora, zonaDeLaFranja({ ...quote.merchant, country: null }))) continue;',
    cae: 'ES sin zona · a las 21:30 de Madrid en invierno NO sale',
  },
  {
    fichero: 'src/core/envios/zonaDeLaFranja.ts',
    de: "if (String(merchant?.country ?? '').trim().toUpperCase() === 'ES') return ZONA_DE_LA_FRANJA_EN_ES;",
    a: '',
    cae: 'zonaDeLaFranja · ES sin zona → Europe/Madrid',
  },
  {
    fichero: 'src/core/envios/zonaDeLaFranja.ts',
    de: "if (declarada !== '' && zonaValida(declarada)) return declarada;",
    a: '',
    cae: 'zonaDeLaFranja · la zona guardada manda (Canarias sigue siendo Canarias)',
  },
  {
    fichero: 'src/modules/maintenance/domain/maintenance.service.ts',
    de: 'if (merchant && isQuietHours(now, zonaDeLaFranja(merchant))) {',
    a: "if (merchant && isQuietHours(now, 'UTC')) {",
    cae: 'CENSO · todo isQuietHours de src/ pide la zona a zonaDeLaFranja',
  },
];

/**
 * 🔴 EXCEPCIONES DEL CENSO, con su motivo. Se le dicen al orquestador (SCRUM-2051).
 *
 * La reseña tras el pago cuenta su franja con `zonaDelMerchant` (o sea UTC sin zona) y NO pasa a
 * `zonaDeLaFranja` en este ticket: para que la función sepa el país, los DOS webhooks de cobro que
 * la llaman (`psp.routes.ts` y `mpWebhook.routes.ts`) tendrían que pedir `country` en su `select`,
 * y tocar esas rutas es STOP de dinero (CLAUDE.md, punto 4). Queda como hueco conocido: un negocio de
 * España sin zona puede recibir la petición de reseña hasta las 22:00 de su reloj en invierno.
 * Va aparte en SCRUM-2080 (orquestador, 16-dic-2026: sin GO todavía).
 * La excepción es por LÍNEA de código, no por fichero: una segunda llamada en ese fichero cae.
 */
const EXCEPCIONES = new Map([
  ["src/modules/billing/domain/resenaTrasElPago.ts · if (isQuietHours(ahora, zonaDelMerchant(p.merchant))) return 'fuera_de_franja';",
    'webhooks de cobro: STOP de dinero (ver arriba)'],
]);

const RAIZ = fileURLToPath(new URL('..', import.meta.url));
const MERCHANT = 4251;
const TEL = '34000002051'; // rango imposible (SCRUM-262)
// Diciembre: Madrid es UTC+1.
const LAS_21_30_MADRID = new Date('2026-12-10T20:30:00Z'); // 20:30 UTC
const LAS_10_MADRID = new Date('2026-12-10T09:00:00Z');    // 09:00 UTC

let fila;
function sembrar({ timezone = null, country = 'ES' } = {}) {
  fila = {
    id: 51, merchantId: MERCHANT, customerId: 52, quoteNumber: 7, status: 'sent', total: '121.00', currency: 'EUR',
    decisionToken: 'tok-2051', reminderSentAt: null, updatedAt: new Date('2026-12-01T10:00:00Z'),
    customer: { id: 52, name: 'Cliente 2051', phone: null, mobile: TEL },
    merchant: { id: MERCHANT, name: 'Taller 2051', logoUrl: null, flags: null, country, timezone },
  };
}
/** Como Prisma: del negocio sólo viaja lo que el `select` pide. */
const proyecta = (o, select) => Object.fromEntries(Object.keys(select).map((k) => [k, o[k]]));

inyectarBase({
  'quote.findMany': ({ where, include }) => (
    fila.reminderSentAt === null && fila.updatedAt <= where.updatedAt.lte
      ? [{ ...fila, merchant: proyecta(fila.merchant, include.merchant.select) }] : []
  ),
  'quote.updateMany': ({ where, data }) => {
    if (where.reminderSentAt === null && fila.reminderSentAt !== null) return { count: 0 };
    fila.reminderSentAt = data.reminderSentAt;
    return { count: 1 };
  },
  'quote.findUnique': () => ({ decisionToken: fila.decisionToken }),
  'merchant.findUnique': () => fila.merchant,
  'whatsAppMessage.create': () => ({ id: 1 }),
  'customerEvent.create': () => ({ id: 1 }),
}, ['../dist/modules/quotes/domain/reminder.service.js', '../dist/modules/messaging/domain/whatsappLog.service.js',
  '../dist/modules/quotes/domain/quoteToken.service.js', '../dist/modules/system/customerEvents.service.js',
  '../dist/core/envios/puertaDeEnvio.js', '../dist/modules/maintenance/domain/maintenance.service.js']);
const { sendPendingReminders } = moduloDeDist('../dist/modules/quotes/domain/reminder.service.js');

async function pasada(ahora) {
  globalThis.__waDryRunOutbox = [];
  await sendPendingReminders(ahora);
  return globalThis.__waDryRunOutbox.length;
}

// ── 1. El recordatorio real ─────────────────────────────────────────────────────────────────────

test('CONTROL · ES sin zona · a las 10:00 de Madrid sale', async () => {
  sembrar();
  assert.equal(await pasada(LAS_10_MADRID), 1, 'CIEGO: el banco no llega a enviar y los «no sale» no dicen nada');
  assert.ok(fila.reminderSentAt instanceof Date);
});

test('ES sin zona · a las 21:30 de Madrid en invierno NO sale', async () => {
  sembrar();
  assert.equal(await pasada(LAS_21_30_MADRID), 0,
    'la franja de un negocio de España sin zona se contó en UTC: a las 21:30 de su reloj le salió el recordatorio');
  assert.equal(fila.reminderSentAt, null, 'fuera de franja no se toca el candado: por la mañana tiene que salir');
});

test('sin zona y sin país · lo de hoy (UTC): a las 20:30 UTC sale', async () => {
  sembrar({ country: null });
  assert.equal(await pasada(LAS_21_30_MADRID), 1, 'sin país no se supone ninguna zona: sigue contándose en UTC');
});

// ── 2. La función ───────────────────────────────────────────────────────────────────────────────

const { zonaDeLaFranja } = createRequire(import.meta.url)('../dist/core/envios/zonaDeLaFranja.js');

test('zonaDeLaFranja · ES sin zona → Europe/Madrid', () => {
  assert.equal(zonaDeLaFranja({ country: 'ES', timezone: null }), 'Europe/Madrid');
  assert.equal(zonaDeLaFranja({ country: ' es ', timezone: '' }), 'Europe/Madrid');
  assert.equal(zonaDeLaFranja({ country: 'ES', timezone: 'Zona/Inventada' }), 'Europe/Madrid',
    'una zona corrupta es como no tenerla');
});

test('zonaDeLaFranja · la zona guardada manda (Canarias sigue siendo Canarias)', () => {
  assert.equal(zonaDeLaFranja({ country: 'ES', timezone: 'Atlantic/Canary' }), 'Atlantic/Canary');
  assert.equal(zonaDeLaFranja({ country: 'ES', timezone: 'UTC' }), 'UTC', 'UTC guardada a mano es una decisión, no un hueco');
});

test('zonaDeLaFranja · sin país ES → lo de hoy (UTC)', () => {
  assert.equal(zonaDeLaFranja({ country: null, timezone: null }), 'UTC');
  assert.equal(zonaDeLaFranja({ country: 'PT', timezone: null }), 'UTC');
  assert.equal(zonaDeLaFranja(null), 'UTC');
});

// ── 3. El censo ─────────────────────────────────────────────────────────────────────────────────

function ficherosTs(dir) {
  const fuera = [];
  for (const n of readdirSync(dir)) {
    const p = join(dir, n);
    if (statSync(p).isDirectory()) fuera.push(...ficherosTs(p));
    else if (n.endsWith('.ts') && !n.endsWith('.d.ts')) fuera.push(p);
  }
  return fuera;
}

test('CENSO · todo isQuietHours de src/ pide la zona a zonaDeLaFranja', () => {
  const ts = createRequire(import.meta.url)('typescript');
  const ficheros = ficherosTs(join(RAIZ, 'src'));
  const llamadas = [];
  for (const f of ficheros) {
    const fuente = readFileSync(f, 'utf8');
    if (!fuente.includes('isQuietHours')) continue;
    const sf = ts.createSourceFile(f, fuente, ts.ScriptTarget.Latest, true);
    const visita = (n) => {
      if (ts.isCallExpression(n) && ts.isIdentifier(n.expression) && n.expression.text === 'isQuietHours') {
        const zona = n.arguments[1];
        const pide = !!zona && ts.isCallExpression(zona) && ts.isIdentifier(zona.expression)
          && zona.expression.text === 'zonaDeLaFranja';
        const rel = relative(RAIZ, f).replace(/\\/g, '/');
        let sentencia = n;
        while (sentencia.parent && !ts.isStatement(sentencia)) sentencia = sentencia.parent;
        const clave = `${rel} · ${sentencia.getText(sf).replace(/\s+/g, ' ').trim()}`;
        llamadas.push({ donde: `${rel}:${sf.getLineAndCharacterOfPosition(n.getStart()).line + 1}`, pide, clave });
      }
      ts.forEachChild(n, visita);
    };
    visita(sf);
  }
  // Población y suelo: sobre cuántos ficheros, y que vea las llamadas que sabemos que están.
  assert.ok(ficheros.length > 100, `CIEGO: sólo ${ficheros.length} ficheros .ts en src/`);
  assert.ok(llamadas.length >= 4,
    `CIEGO: ${llamadas.length} llamadas a isQuietHours sobre ${ficheros.length} ficheros; hoy hay 4 (recordatorio, reseña, mantenimiento ×2)`);
  const fueraDeLaFranja = llamadas.filter((l) => !l.pide && !EXCEPCIONES.has(l.clave)).map((l) => l.donde);
  assert.deepEqual(fueraDeLaFranja, [],
    `estas llamadas cuentan la franja de J6 con otra zona que no es zonaDeLaFranja (población: ${llamadas.length} llamadas en ${ficheros.length} ficheros)`);
  // La otra mitad: una excepción que ya no casa con nada es una lista que miente. Se borra.
  const vistas = new Set(llamadas.filter((l) => !l.pide).map((l) => l.clave));
  const caducadas = [...EXCEPCIONES.keys()].filter((k) => !vistas.has(k));
  assert.deepEqual(caducadas, [], 'estas excepciones ya no casan con ninguna llamada: se quitan de la lista');
});
