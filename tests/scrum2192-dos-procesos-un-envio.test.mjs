// tests/scrum2192-dos-procesos-un-envio.test.mjs — SCRUM-2192 · S1-D · P5.
//
// DOS PROCESOS disparan el mismo NIF: el lote sale UNA vez. Cada proceso es el guion de verdad
// (`scripts/remision-pruebas-un-nif.mjs --enviar`) contra un Postgres desechable y un servicio falso
// en loopback. `Promise.all` en un solo node no vale: comparten cliente y bucle de eventos.
//
// La carrera se PROVOCA, no se espera:
//   · el test bloquea la fila; los dos procesos la leen «pending» y se paran al marcarla. Al soltar,
//     sin cerrojo, los DOS la mandan.
//   · con un envío en vuelo se encola otra factura; sin cerrojo, el segundo proceso abre otro envío
//     del mismo NIF sin esperar lo que la AEAT diga que hay que esperar.
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { randomInt } from 'node:crypto';
import './_staging-db.mjs'; // SCRUM-60
import { URL_BANCO } from './_banco-libro.mjs';
import { withMerchant } from './_merchant-fixture.mjs';
import { certificadoDeMentira } from './_certificado-de-mentira.mjs';
import { aeatDeMentira, registro, respuestaDe } from './_aeat-de-mentira.mjs';

const RAIZ = path.resolve(import.meta.dirname, '..');
const GUION = path.join(RAIZ, 'scripts', 'remision-pruebas-un-nif.mjs');
const TOPE_MS = 30_000;

const cierres = [];
after(async () => { for (const c of cierres) await c(); });

/** Un disparo en SU proceso. `fin` da lo que contestó el guion. */
function disparo(nif, env) {
  const p = spawn(process.execPath, [GUION, `--nif=${nif}`, '--enviar'], { cwd: RAIZ, env: { ...process.env, ...env } });
  const d = { terminado: false };
  let fuera = '';
  let error = '';
  p.stdout.on('data', (x) => { fuera += x; });
  p.stderr.on('data', (x) => { error += x; });
  d.fin = new Promise((resolver, rechazar) => {
    p.on('error', rechazar);
    p.on('close', () => {
      d.terminado = true;
      const json = fuera.trim().split('\n').reverse().find((l) => l.startsWith('{"hecho"'));
      if (json) resolver(JSON.parse(json));
      else rechazar(new Error(`🔴 CIEGO: el guion no contestó.\n${fuera}\n${error}`));
    });
  });
  d.fin.catch(() => {});
  return d;
}

async function hasta(condicion, que) {
  const limite = Date.now() + TOPE_MS;
  while (!(await condicion())) {
    if (Date.now() > limite) throw new Error(`🔴 CIEGO: no llegó a pasar «${que}»: no se ha medido la carrera`);
    await new Promise((r) => setTimeout(r, 50));
  }
}

async function montar(fn) {
  const { prisma } = await import('../dist/core/db/prisma.js');
  const cert = certificadoDeMentira();
  const nif = `T${randomInt(10_000_000, 99_999_999)}`;
  let puerta = Promise.resolve();
  const aeat = await aeatDeMentira(async (cuerpo, res) => { await puerta; res.end(respuestaDe(cuerpo)); }, cert);
  cierres.push(() => aeat.cerrar());
  const env = {
    DATABASE_URL: URL_BANCO,
    VERIFACTU_AEAT_ENDPOINT: aeat.url,
    VERIFACTU_CERT_P12_BASE64: cert.p12Base64,
    VERIFACTU_CERT_P12_PASSWORD: cert.contrasena,
  };
  await withMerchant(prisma, {
    name: 'QA 2192', taxId: nif, country: 'ES', flags: { SIF_ENABLED: true }, email: `qa-2192-${nif}@test.local`,
  }, async (merchant) => {
    const cliente = await prisma.customer.create({ data: { merchantId: merchant.id, name: 'Clienta 2192' } });
    const encolar = async (numero) => {
      const inv = await prisma.invoice.create({
        data: {
          merchantId: merchant.id, customerId: cliente.id, number: `${numero}-${nif}`, status: 'pending', total: '121.00',
          currency: 'EUR', type: 'F1', lines: [{ concept: 'Trabajo', qty: 1, price: 100, tax: 0.21 }], pdfUrl: '', qrData: '',
        },
      });
      return prisma.vfSubmission.create({
        data: { merchantId: merchant.id, invoiceId: inv.id, obligadoNif: nif, tipoOperacion: 'Alta', registroXml: registro(nif, inv.number) },
      });
    };
    try {
      await fn({ prisma, merchantId: merchant.id, nif, aeat, encolar, disparar: () => disparo(nif, env), cerrarPuerta: (p) => { puerta = p; } });
    } finally {
      await prisma.vfFlujoObligado.deleteMany({ where: { obligadoNif: nif } });
    }
  });
}

test('SCRUM-2192 P5 · POSTGRES · dos procesos a la vez con el mismo NIF → el lote sale UNA vez', { skip: !URL_BANCO && 'sin LIBRO_PG_URL (banco desechable)' }, async () => {
  await montar(async ({ prisma, nif, aeat, encolar, disparar }) => {
    const fila = await encolar('F-1');
    let dos;
    await prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM vf_submissions WHERE id = ${fila.id} FOR UPDATE`;
      dos = [disparar(), disparar()];
      // Cada uno está ya parado en la fila, o ha terminado sin tocarla. Se pregunta FUERA de la
      // transacción: dentro, `pg_stat_activity` contesta siempre lo de la primera vez.
      await hasta(async () => {
        const [{ n }] = await prisma.$queryRaw`SELECT count(*)::int AS n FROM pg_stat_activity
          WHERE datname = current_database() AND wait_event_type = 'Lock' AND query ILIKE '%UPDATE%vf_submissions%'`;
        return n + dos.filter((d) => d.terminado).length === 2;
      }, 'los dos procesos en la fila');
    }, { timeout: TOPE_MS + 5_000, maxWait: 10_000 });

    const hechos = (await Promise.all(dos.map((d) => d.fin))).map((r) => r.hecho).sort();
    assert.equal(aeat.recibidos.length, 1, `🔴 el mismo lote ha salido ${aeat.recibidos.length} veces (${hechos})`);
    assert.deepEqual(hechos, ['enviado', 'ocupado']);
    const [final] = await prisma.vfSubmission.findMany({ where: { obligadoNif: nif } });
    assert.equal(final.status, 'accepted');
    assert.equal(final.attempts, 1);
  });
});

test('SCRUM-2192 P5 · POSTGRES · con un envío en vuelo, otro proceso no abre un segundo del mismo NIF', { skip: !URL_BANCO && 'sin LIBRO_PG_URL (banco desechable)' }, async () => {
  await montar(async ({ prisma, nif, aeat, encolar, disparar, cerrarPuerta }) => {
    let abrir;
    cerrarPuerta(new Promise((r) => { abrir = r; }));
    try {
      await encolar('F-1');
      const primero = disparar();
      await hasta(() => aeat.recibidos.length === 1, 'el primer envío en vuelo');
      await encolar('F-2');
      const segundo = disparar();
      await hasta(() => segundo.terminado || aeat.recibidos.length === 2, 'el segundo decide');
      assert.equal(aeat.recibidos.length, 1, '🔴 dos envíos del mismo NIF a la vez');
      assert.equal((await segundo.fin).hecho, 'ocupado');
      abrir();
      assert.equal((await primero.fin).hecho, 'enviado');
      // El cerrojo se ha soltado: lo que manda ahora es la espera que puso la respuesta.
      assert.equal((await disparar().fin).hecho, 'esperando');
      const filas = await prisma.vfSubmission.findMany({ where: { obligadoNif: nif }, orderBy: { id: 'asc' } });
      assert.deepEqual(filas.map((f) => f.status), ['accepted', 'pending']);
    } finally {
      abrir();
    }
  });
});

test('SCRUM-2192 P5 · POSTGRES · recuperar un envío interrumpido no pisa el que otro proceso ya ha vuelto a mandar', { skip: !URL_BANCO && 'sin LIBRO_PG_URL (banco desechable)' }, async () => {
  await montar(async ({ prisma, merchantId, nif, encolar }) => {
    const { procesarObligado } = await import('../dist/modules/fiscal/verifactu/sif.procesador.js');
    const fila = await encolar('F-1');
    const ahora = new Date();
    await prisma.vfSubmission.update({ where: { id: fila.id }, data: { status: 'sent', lastSentAt: new Date(ahora.getTime() - 3_600_000) } });
    // Entre leer la fila colgada y recuperarla, OTRO proceso la recupera y la manda.
    const colgados = { ...prisma.vfSubmission, findMany: async (q) => {
      const filas = await prisma.vfSubmission.findMany(q);
      if (q.where.lastSentAt) await prisma.vfSubmission.update({ where: { id: fila.id }, data: { lastSentAt: ahora } });
      return filas;
    }, updateMany: (q) => prisma.vfSubmission.updateMany(q) };
    const cliente = { vfSubmission: colgados, vfFlujoObligado: prisma.vfFlujoObligado, merchant: prisma.merchant };
    let envios = 0;
    const r = await procesarObligado(nif, async () => { envios += 1; throw new Error('no debía salir'); }, { merchantIds: [merchantId], prisma: cliente, ahora, sifEnabled: true });
    assert.deepEqual([r.hecho, envios], ['ocupado', 0]);
    assert.equal((await prisma.vfSubmission.findUnique({ where: { id: fila.id } })).status, 'sent');
  });
});
