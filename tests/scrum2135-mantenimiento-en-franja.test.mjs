// tests/scrum2135-mantenimiento-en-franja.test.mjs — SCRUM-2135
//
// J6 del máster: «automatismos 09:00-21:00 hora del merchant». Las propuestas de mantenimiento salían de un cron diario
// a las 10:00 UTC y, además, se filtraban por la franja del negocio: en Ciudad de México esa pasada cae a las 04:00, así
// que se saltaba SIEMPRE y la propuesta no salía nunca. Es lo que SCRUM-2133 curó en las facturas, y se reutiliza su
// pieza (`leTocaAhora`): el cron pasa cada hora y a cada negocio le toca UNA pasada al día, dentro de su franja.
//
// Se mide el cron REAL: `startCronJobs` de `dist/` con `node-cron` doblado, el reloj fingido hora a hora y las horas en
// que dispara leídas de su propia expresión. Base doblada con estado y WhatsApp en dry-run: no sale nada.
process.env.WHATSAPP_DRY_RUN = '1';
process.env.TZ = 'UTC'; // el proceso de Railway
delete process.env.MAINTENANCE_ENABLED; // el interruptor lo decide el negocio del banco
delete process.env.OUTBOUND_TO_CUSTOMERS_ENABLED;
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { inyectarBase, moduloDeDist } from './_envio-doblado.mjs';

export const MUTACIONES_QUE_ME_TUMBAN = [
  { // el cron vuelve a ser diario: a América no le llega nunca.
    fichero: 'src/core/cron/cron.ts',
    de: "programar('mantenimientos (cada hora; a cada negocio, una pasada al día)', cron.schedule('0 * * * *'",
    a: "programar('mantenimientos (cada hora; a cada negocio, una pasada al día)', cron.schedule('0 10 * * *'",
    cae: 'en América sale dentro de la franja del negocio, y una sola vez',
  },
  { // sin mirar a quién le toca: a todos, y cada hora de su franja.
    fichero: 'src/modules/maintenance/domain/pasadaDeMantenimiento.ts',
    de: 'negocios.filter((m) => leTocaAhora(m, ahora))',
    a: 'negocios.filter((m) => leTocaAhora(m, ahora) || true)',
    cae: 'a cada negocio se le mira UNA vez al día, también si su plan se queda sin proponer',
  },
  { // a quién le toca no llega a la consulta: el lote lleno de otro tapa a los demás.
    fichero: 'src/modules/maintenance/domain/maintenance.service.ts',
    de: 'const deTurno = soloDe ? { merchantId: { in: soloDe } } : {};',
    a: 'const deTurno = {};',
    cae: 'un lote lleno de otro negocio no deja sin propuesta al que le toca a otra hora',
  },
  { // la vigilancia del primer cliente real se va a cada hora.
    fichero: 'src/core/cron/cron.ts',
    de: "programar('puerta del primer cliente real (diario 10:00)', cron.schedule('0 10 * * *'",
    a: "programar('puerta del primer cliente real (diario 10:00)', cron.schedule('0 * * * *'",
    cae: 'la puerta del primer cliente real se sigue mirando una vez al día, a las 10:00',
  },
];

const requiere = createRequire(import.meta.url);
const HORA = 60 * 60 * 1000;
const MID = 4242;
const TEL_PRO = '34000002135'; // rango imposible (SCRUM-262)
const MEXICO = 'America/Mexico_City';
const instante = (v) => new Date(v).getTime();

let negocios;
let planes;
let miradas; // cada vez que un lote trae el plan 800: es «le tocó pasada»
let puerta;  // cuándo se llamó a `avisarSiEntroClienteReal`

function sembrar(zona, { country = 'MX', activo = true, otros = 0 } = {}) {
  miradas = [];
  puerta = [];
  const negocio = (id, timezone, pais) => ({ id, name: `Taller ${id}`, country: pais, timezone, trade: 'fontanero', whatsappPhone: TEL_PRO,
    flags: { MAINTENANCE_ENABLED: activo }, nextQuoteNumber: 1, quoteSeriesYear: 2026 });
  const plan = (id, merchantId) => ({ id, merchantId, customerId: id, quoteId: null, title: 'Revisión de termo', intervalMonths: 12,
    active: true, nextDueAt: new Date('2026-01-01T00:00:00Z'), lastProposedAt: null, rejectedStreak: 0 });
  negocios = [negocio(MID, zona, country)];
  planes = [];
  if (otros > 0) {
    negocios.unshift(negocio(1000, 'Europe/Madrid', 'ES'));
    for (let i = 0; i < otros; i++) planes.push(plan(2000 + i, 1000));
  }
  planes.push(plan(800, MID));
}

inyectarBase({
  'merchant.findMany': () => negocios,
  'merchant.findUnique': ({ where }) => negocios.find((m) => m.id === where.id) ?? null,
  'maintenancePlan.findMany': ({ where, take }) => {
    const lote = planes.filter((p) => p.active && p.nextDueAt <= where.nextDueAt.lte
      && (!where.merchantId || where.merchantId.in.includes(p.merchantId))).slice(0, take);
    if (lote.some((p) => p.id === 800)) miradas.push(new Date());
    return lote.map((p) => ({ ...p }));
  },
  'maintenancePlan.aggregate': ({ where }) => ({
    _max: { lastProposedAt: planes.find((p) => p.customerId === where.customerId && p.lastProposedAt)?.lastProposedAt ?? null } }),
  'maintenancePlan.update': ({ where, data }) => Object.assign(planes.find((p) => p.id === where.id), data),
  'customer.findUnique': ({ where }) => ({ id: where.id, name: `Cliente ${where.id}`, phone: '34000002136', waOptOut: false,
    merchantId: planes.find((p) => p.customerId === where.id).merchantId }),
  'quote.create': ({ data }) => ({ id: 991, ...data }),
  'whatsAppMessage.create': () => ({ id: 1 }),
  'customerEvent.create': () => ({ id: 1 }),
}, ['../dist/core/cron/cron.js', '../dist/modules/maintenance/domain/maintenance.service.js',
  '../dist/modules/messaging/domain/whatsappLog.service.js', '../dist/modules/system/customerEvents.service.js',
  '../dist/core/envios/puertaDeEnvio.js', '../dist/modules/billing/domain/invoiceReminder.service.js']);
moduloDeDist('../dist/modules/system/domain/avisoPuerta.service.js').avisarSiEntroClienteReal = async () => {
  puerta.push(new Date());
  return { avisado: false };
};

/** Las tareas que monta `startCronJobs` y llaman a `funcion`: su expresión y su callback. */
function tareasCon(funcion) {
  const nodeCron = requiere('node-cron');
  const montadas = [];
  const caras = [nodeCron, nodeCron.default].filter((o) => typeof o?.schedule === 'function');
  const buenos = caras.map((o) => o.schedule);
  const log = console.log;
  for (const o of caras) o.schedule = (expresion, correr) => { montadas.push({ expresion, correr }); return {}; };
  console.log = () => {};
  try { moduloDeDist('../dist/core/cron/cron.js').startCronJobs(); } finally { caras.forEach((o, i) => { o.schedule = buenos[i]; }); console.log = log; }
  const suyas = montadas.filter((m) => funcion.test(String(m.correr)));
  assert.equal(suyas.length, 1, `CIEGO: ${suyas.length} tareas con ${funcion} entre ${montadas.length}`);
  return suyas;
}
/** La de las propuestas y la de la puerta (una sola tarea antes de SCRUM-2135, dos después). */
const TAREAS = [...new Map([
  ...tareasCon(/runMaintenanceProposals|pasadaDeMantenimiento/), ...tareasCon(/avisarSiEntroClienteReal/),
].map((t) => [String(t.correr), t])).values()];

/** Corre esas tareas `dias` días seguidos con el reloj fingido. Devuelve lo que salió por WhatsApp, con su hora. */
async function correr(t, dia, dias = 1) {
  const horaDe = TAREAS.map((tarea) => {
    const [minuto, hora, ...resto] = tarea.expresion.split(' ');
    assert.ok(minuto === '0' && /^(\*|\d+)$/.test(hora) && resto.join(' ') === '* * *', `CIEGO: no sé leer «${tarea.expresion}»`);
    return hora;
  });
  const salidas = [];
  const mudos = ['log', 'warn', 'error'].map((k) => [k, console[k]]);
  t.mock.timers.enable({ apis: ['Date'], now: instante(`${dia}T00:00:00Z`) });
  for (const [k] of mudos) console[k] = () => {};
  try {
    for (let h = 0; h < 24 * dias; h++) {
      t.mock.timers.setTime(instante(`${dia}T00:00:00Z`) + h * HORA);
      for (let i = 0; i < TAREAS.length; i++) {
        if (horaDe[i] !== '*' && Number(horaDe[i]) !== h % 24) continue;
        globalThis.__waDryRunOutbox = [];
        await TAREAS[i].correr();
        for (const m of globalThis.__waDryRunOutbox) salidas.push({ to: m.to, texto: JSON.stringify(m), cuando: new Date() });
      }
    }
  } finally {
    for (const [k, f] of mudos) console[k] = f;
    t.mock.timers.reset();
    delete globalThis.__waDryRunOutbox;
  }
  return salidas;
}
const horaEn = (zona, cuando) => new Intl.DateTimeFormat('es-ES', { hour: '2-digit', minute: '2-digit', hour12: false, timeZone: zona }).format(cuando);

test('en España sale a la misma hora que antes, una vez: 11:00 en invierno y 12:00 en verano', async (t) => {
  for (const [dia, zona, esperada] of [
    ['2026-12-10', 'Europe/Madrid', '11:00'], ['2026-07-10', 'Europe/Madrid', '12:00'], ['2026-12-10', 'Atlantic/Canary', '10:00'],
  ]) {
    sembrar(zona, { country: 'ES' });
    const salidas = await correr(t, dia, 2);
    assert.deepEqual(salidas.map((s) => horaEn(zona, s.cuando)), [esperada], `${zona} ${dia}`);
    assert.equal(salidas[0].to, TEL_PRO, 'la propuesta va al profesional');
  }
});

test('en América sale dentro de la franja del negocio, y una sola vez', async (t) => {
  for (const zona of [MEXICO, 'America/Bogota', 'America/Argentina/Buenos_Aires', 'America/New_York']) {
    for (const dia of ['2026-12-10', '2026-07-10']) {
      sembrar(zona);
      const horas = (await correr(t, dia, 2)).map((s) => horaEn(zona, s.cuando));
      // Buenos Aires es UTC-3: las 10:00 UTC son las 07:00, fuera de franja, como las demás.
      assert.deepEqual(horas, ['09:00'], `${zona} ${dia}`);
    }
  }
});

test('a cada negocio se le mira UNA vez al día, también si su plan se queda sin proponer', async (t) => {
  // Con el interruptor apagado el plan sigue vencido: si le tocara más de una pasada, se vería aquí.
  for (const [zona, country, hora] of [['Europe/Madrid', 'ES', '11:00'], [MEXICO, 'MX', '09:00']]) {
    sembrar(zona, { country, activo: false });
    assert.deepEqual(await correr(t, '2026-12-10', 3), [], `${zona}: con el interruptor apagado no sale nada`);
    assert.deepEqual(miradas.map((m) => horaEn(zona, m)), [hora, hora, hora], `${zona}: tres días, tres pasadas`);
  }
});

test('un lote lleno de otro negocio no deja sin propuesta al que le toca a otra hora', async (t) => {
  sembrar(MEXICO, { otros: 120 }); // 120 de España y lotes de 50
  const salidas = await correr(t, '2026-12-10');
  const suyas = salidas.filter((s) => s.texto.includes('mant_ok_800_'));
  assert.deepEqual(suyas.map((s) => horaEn(MEXICO, s.cuando)), ['09:00']);
  assert.equal(salidas.length - suyas.length, 50, 'el tope de 50 por pasada, el de siempre, sigue para España');
});

test('la puerta del primer cliente real se sigue mirando una vez al día, a las 10:00', async (t) => {
  sembrar('Europe/Madrid', { country: 'ES' });
  await correr(t, '2026-12-10', 3);
  assert.deepEqual(puerta.map((p) => p.toISOString()),
    ['2026-12-10T10:00:00.000Z', '2026-12-11T10:00:00.000Z', '2026-12-12T10:00:00.000Z']);
});
