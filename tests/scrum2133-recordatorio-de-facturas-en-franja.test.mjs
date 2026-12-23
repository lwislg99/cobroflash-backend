// tests/scrum2133-recordatorio-de-facturas-en-franja.test.mjs — SCRUM-2133
//
// J6 del máster: «automatismos 09:00-21:00 hora del merchant». El recordatorio de FACTURAS (7 y 14 días) salía a las
// 10:00 del servidor, que va en UTC: a las 11:00 en Madrid en invierno, pero a las 04:00 en México y las 05:00 en Bogotá.
//
// Copiar lo de presupuestos (SCRUM-1912: «fuera de franja, `continue`») no bastaba: aquel cron corre cada hora y este
// corría UNA vez al día, así que a un negocio de América no le saldría NUNCA. Por eso corre cada hora y a cada negocio le
// toca UNA: la de siempre si cae en su franja y, si no, la primera de su franja. Un intento al día, como antes: una
// entrega que falla se repite al día siguiente (SCRUM-116), no cada hora.
//
// Se mide el cron REAL: `startCronJobs` de `dist/` con `node-cron` doblado, el reloj fingido hora a hora y las horas en
// que dispara leídas de su propia expresión. Base doblada con estado y WhatsApp en dry-run: no sale nada.
process.env.WHATSAPP_DRY_RUN = '1';
process.env.TZ = 'UTC'; // el proceso de Railway
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { inyectarBase, moduloDeDist } from './_envio-doblado.mjs';

export const MUTACIONES_QUE_ME_TUMBAN = [
  { // sin mirar a quién le toca: a todos, y cada hora.
    fichero: 'src/modules/billing/domain/invoiceReminder.service.ts',
    de: 'negocios.filter((m) => leTocaAhora(m, ahora))',
    a: 'negocios.filter((m) => leTocaAhora(m, ahora) || true)',
    cae: 'en América sale dentro de la franja del negocio, una vez al día',
  },
  { // el cron vuelve a ser diario: a América no le llega nunca.
    fichero: 'src/core/cron/cron.ts',
    de: "programar('recordatorio facturas (cada hora; a cada negocio, una al día)', cron.schedule('0 * * * *'",
    a: "programar('recordatorio facturas (cada hora; a cada negocio, una al día)', cron.schedule('0 10 * * *'",
    cae: 'en América sale dentro de la franja del negocio, una vez al día',
  },
  { // toda la franja, y no una hora: una entrega que falla se repetiría cada hora.
    fichero: 'src/modules/billing/domain/invoiceReminder.service.ts',
    de: '&& isQuietHours(new Date(ahora.getTime() - HORA_MS), zonaDeLaFranja(negocio))',
    a: '',
    cae: 'si la entrega falla no se repite hasta el día siguiente, tampoco en América',
  },
  { // la hora de siempre deja de ser la de siempre.
    fichero: 'src/modules/billing/domain/invoiceReminder.service.ts',
    de: 'const PASADA_UTC = 10;',
    a: 'const PASADA_UTC = 12;',
    cae: 'en España sale a la misma hora que antes: 11:00 en invierno y 12:00 en verano',
  },
];

const requiere = createRequire(import.meta.url);
const HORA = 60 * 60 * 1000;
const DIA = 24 * HORA;
const MID = 4242;
const TEL = '34000002133'; // rango imposible (SCRUM-262)

let facturas;
let negocios;
let falla;
let intentos;
const instante = (v) => new Date(v).getTime();
function sembrar(zona, dia, { country = 'MX', otras = 0 } = {}) {
  falla = false;
  intentos = [];
  const creada = new Date(instante(`${dia}T00:00:00Z`) - 8 * DIA); // 8 días: solo le toca el aviso de 7
  const negocio = (id, timezone, pais) => ({ id, name: `Taller ${id}`, legalName: null, whatsappPhone: null, flags: null, country: pais, timezone });
  const factura = (id, merchant) => ({
    id, merchantId: merchant.id, customerId: 55, number: `J-${id}`, status: 'pending', createdAt: creada, total: '100.00', currency: 'EUR',
    chargeId: null, charge: null, stageLabel: null, reminder7SentAt: null, reminder14SentAt: null, merchant,
    customer: { id: 55, merchantId: merchant.id, name: 'Cliente 2133', phone: TEL, mobile: null, waOptOut: false },
  });
  negocios = [negocio(MID, zona, country)];
  facturas = [];
  if (otras > 0) {
    negocios.unshift(negocio(1000, 'Europe/Madrid', 'ES'));
    for (let i = 0; i < otras; i++) facturas.push(factura(2000 + i, negocios[0]));
  }
  facturas.push(factura(800, negocios.at(-1)));
}

const CANDADO = (o) => ['reminder7SentAt', 'reminder14SentAt'].find((c) => c in o);
inyectarBase({
  'invoice.findMany': ({ where, take }) => facturas.filter((f) => f[CANDADO(where)] === null && f.createdAt <= where.createdAt.lte
    && (!where.merchantId || where.merchantId.in.includes(f.merchantId))).slice(0, take),
  'invoice.updateMany': ({ where, data }) => {
    const f = facturas.find((x) => x.id === where.id);
    const c = CANDADO(data);
    if (where[c] === null && f[c] !== null) return { count: 0 };
    f[c] = data[c];
    if (data[c] !== null) intentos.push({ id: f.id, cuando: new Date() });
    return { count: 1 };
  },
  'merchant.findMany': () => negocios,
  // Sin negocio, la puerta de envíos falla cerrada (SCRUM-1953): es la entrega que falla.
  'merchant.findUnique': ({ where }) => (falla ? null : negocios.find((m) => m.id === where.id) ?? null),
  'whatsAppMessage.findFirst': () => ({ id: 1 }),
  'whatsAppMessage.create': () => ({ id: 1 }),
  'customerEvent.create': () => ({ id: 1 }),
}, ['../dist/core/cron/cron.js', '../dist/modules/billing/domain/invoiceReminder.service.js',
  '../dist/modules/messaging/domain/whatsappLog.service.js', '../dist/modules/system/customerEvents.service.js',
  '../dist/core/envios/puertaDeEnvio.js', '../dist/modules/maintenance/domain/maintenance.service.js']);

/** La tarea de facturas tal y como la monta `startCronJobs`: su expresión y su callback. */
function tareaDeFacturas() {
  const nodeCron = requiere('node-cron');
  const montadas = [];
  const caras = [nodeCron, nodeCron.default].filter((o) => typeof o?.schedule === 'function');
  const buenos = caras.map((o) => o.schedule);
  const log = console.log;
  for (const o of caras) o.schedule = (expresion, correr) => { montadas.push({ expresion, correr }); return {}; };
  console.log = () => {};
  try { moduloDeDist('../dist/core/cron/cron.js').startCronJobs(); } finally { caras.forEach((o, i) => { o.schedule = buenos[i]; }); console.log = log; }
  const suyas = montadas.filter((m) => /sendInvoicePaymentReminders/.test(String(m.correr)));
  assert.equal(suyas.length, 1, `CIEGO: ${suyas.length} tareas de facturas entre ${montadas.length}`);
  return suyas[0];
}
const TAREA = tareaDeFacturas();

/** Corre el cron de facturas `dias` días seguidos con el reloj fingido. */
async function correr(t, dia, dias = 1) {
  const [minuto, hora, ...resto] = TAREA.expresion.split(' ');
  assert.ok(minuto === '0' && /^(\*|\d+)$/.test(hora) && resto.join(' ') === '* * *', `CIEGO: no sé leer «${TAREA.expresion}»`);
  globalThis.__waDryRunOutbox = [];
  const mudos = ['log', 'warn', 'error'].map((k) => [k, console[k]]);
  t.mock.timers.enable({ apis: ['Date'], now: instante(`${dia}T00:00:00Z`) });
  for (const [k] of mudos) console[k] = () => {};
  try {
    for (let h = 0; h < 24 * dias; h++) {
      if (hora === '*' || Number(hora) === h % 24) {
        t.mock.timers.setTime(instante(`${dia}T00:00:00Z`) + h * HORA);
        await TAREA.correr();
      }
    }
  } finally {
    for (const [k, f] of mudos) console[k] = f;
    t.mock.timers.reset();
  }
  return globalThis.__waDryRunOutbox.length;
}
const horaEn = (zona, cuando) => new Intl.DateTimeFormat('es-ES', { hour: '2-digit', minute: '2-digit', hour12: false, timeZone: zona }).format(cuando);
const horas = (zona) => intentos.filter((i) => i.id === 800).map((i) => horaEn(zona, i.cuando));

test('en España sale a la misma hora que antes: 11:00 en invierno y 12:00 en verano', async (t) => {
  for (const [dia, zona, esperada] of [
    ['2026-12-10', 'Europe/Madrid', '11:00'], ['2026-07-10', 'Europe/Madrid', '12:00'], ['2026-12-10', 'Atlantic/Canary', '10:00'],
  ]) {
    sembrar(zona, dia, { country: 'ES' });
    assert.equal(await correr(t, dia, 2), 1, `${zona} ${dia}: un aviso, y solo uno`);
    assert.deepEqual(horas(zona), [esperada], `${zona} ${dia}`);
  }
  sembrar(null, '2026-12-10', { country: 'ES' }); // España sin zona guardada → Madrid (SCRUM-2051)
  await correr(t, '2026-12-10');
  assert.deepEqual(horas('Europe/Madrid'), ['11:00']);
});

test('en América sale dentro de la franja del negocio, una vez al día', async (t) => {
  for (const zona of ['America/Mexico_City', 'America/Bogota', 'America/Argentina/Buenos_Aires', 'America/New_York']) {
    for (const dia of ['2026-12-10', '2026-07-10']) {
      sembrar(zona, dia);
      assert.equal(await correr(t, dia, 2), 1, `${zona} ${dia}: un aviso, y solo uno`);
      assert.deepEqual(horas(zona), ['09:00'], `${zona} ${dia}`);
    }
  }
});

test('si la entrega falla no se repite hasta el día siguiente, tampoco en América', async (t) => {
  for (const [zona, country, hora] of [['Europe/Madrid', 'ES', '11:00'], ['America/Mexico_City', 'MX', '09:00']]) {
    sembrar(zona, '2026-12-10', { country });
    falla = true;
    assert.equal(await correr(t, '2026-12-10', 3), 0, 'CIEGO: la entrega no estaba fallando');
    assert.deepEqual(horas(zona), [hora, hora, hora], `${zona}: tres días, tres intentos`);
  }
});

test('un lote lleno de otro negocio no deja sin aviso al que le toca a otra hora', async (t) => {
  sembrar('America/Mexico_City', '2026-12-10', { otras: 120 }); // 120 de España y lotes de 50
  await correr(t, '2026-12-10');
  assert.deepEqual(horas('America/Mexico_City'), ['09:00']);
  assert.equal(intentos.filter((i) => i.id !== 800).length, 50, 'el tope de 50 por pasada, el de siempre, sigue para España');
});
