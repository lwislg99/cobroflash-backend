// docs/master/evidencias/scrum1861/simulacro-r28.mjs — SCRUM-1861 · simulacro de RUNBOOKS §R28
//
// El instrumento del simulacro de restauración. NO vuelca ni restaura: eso lo hacen los scripts
// REALES (`scripts/backup-dump.mjs`, `scripts/backup-restore.mjs`), lanzados aparte, para que lo
// medido sea el camino de §R28 y no una réplica. Este guion hace las otras tres cosas:
//
//   node simulacro-r28.mjs sembrar  <url>              siembra un juego con volumen en el ORIGEN
//   node simulacro-r28.mjs censar   <url> <salida.json> foto de la base (ver «qué se censa»)
//   node simulacro-r28.mjs comparar <antes.json> <despues.json>   sale 0 si idénticas, 1 si no
//   node simulacro-r28.mjs mutar    <url>              CONTROL: cambia 1 céntimo y 1 byte
//   node simulacro-r28.mjs insertar <url>              §R28 paso 5.5: un INSERT sin id por tabla serial
//
// 🔴 SOLO CONTRA UNA BASE DESECHABLE: loopback y nombre terminado en `_test`, o no arranca. Crea,
// cambia y escribe filas. Jamás producción ni staging, ni en lectura.
//
// QUÉ SE CENSA (los seis de §R28 §5, más uno que los incluye a todos):
//   1. conteo por tabla · 2. conjunto de ids (huella) · 3. suma de CADA columna numeric ·
//   4. la cadena VeriFactu (`vf_prev_hash` == `vf_hash` de la anterior, por merchant) ·
//   5. secuencias: `last_value` >= MAX(id) en cada tabla con id serial ·
//   6. sha256 de cada `attachments.data` · 7. huella de la FILA ENTERA (`t::text`) por tabla.
import fs from 'node:fs';
import crypto from 'node:crypto';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..', '..');
const { parseBDSegura } = await import(pathToFileURL(path.join(RAIZ, 'scripts', '_db-guard.mjs')).href);

function exigirDesechable(url) {
  const p = parseBDSegura(url);
  if (!p || !['127.0.0.1', 'localhost', '::1'].includes(p.host) || !p.base.endsWith('_test')) {
    console.error(`🔴 NO: «${p ? `${p.host}/${p.base}` : 'ilegible'}» no es loopback + base _test.`);
    process.exit(2);
  }
  return `${p.host}:${p.puerto}/${p.base}`;
}

async function cliente(url) {
  const { PrismaClient } = await import('@prisma/client');
  return new PrismaClient({ datasourceUrl: url });
}

const [, , orden, a, b] = process.argv;

// ── SEMBRAR ────────────────────────────────────────────────────────────────────────────────────
// Volumen a propósito: la prueba de SCRUM-242 fueron 5 filas y su evidencia lo declara como lo
// que NO cubría. Aquí: 3 merchants × (40 clientes, 25 presupuestos, 20 facturas encadenadas,
// 8 adjuntos de 256 KiB aleatorios) = 6 MiB de bytea.
async function sembrar(url) {
  console.log(`banco: ${exigirDesechable(url)}`);
  const prisma = await cliente(url);
  const sha = (buf) => crypto.createHash('sha256').update(buf).digest('hex');
  try {
    for (let m = 1; m <= 3; m += 1) {
      const merchant = await prisma.merchant.create({
        data: { name: `Simulacro R28 ${m}`, email: `r28.${m}@simulacro.invalid`, country: 'ES', onboardingCompleted: true },
      });
      const clientes = [];
      for (let c = 1; c <= 40; c += 1) {
        clientes.push(await prisma.customer.create({
          data: { merchantId: merchant.id, name: `Cliente ${m}-${c} ñ€`, phone: `+3460${m}${String(c).padStart(6, '0')}`,
                  email: c % 3 ? `c${m}.${c}@simulacro.invalid` : null },
        }));
      }
      for (let q = 1; q <= 25; q += 1) {
        await prisma.quote.create({
          data: {
            merchantId: merchant.id, customerId: clientes[q % 40].id, quoteNumber: q, status: q % 4 ? 'sent' : 'accepted',
            total: (q * 37.13).toFixed(2), currency: 'EUR',
            lines: [{ concept: `Línea ${q} «comillas» \\ barra`, qty: q, price: 37.13, tax: 0.21 }],
            docFields: q % 2 ? { name: true, phone: false } : undefined,
            validUntil: new Date(Date.UTC(2026, 11, q, 10, 30, 15, 123)),
          },
        });
      }
      let previa = null;
      for (let i = 1; i <= 20; i += 1) {
        const huella = sha(`${merchant.id}-${i}-${previa ?? 'GENESIS'}`).toUpperCase();
        await prisma.invoice.create({
          data: {
            merchantId: merchant.id, customerId: clientes[i % 40].id, number: `2026-R28-${m}-${String(i).padStart(4, '0')}`,
            total: (i * 121.07 + 0.01).toFixed(2), currency: 'EUR', pdfUrl: 'x', qrData: 'x',
            lines: [{ concept: `Factura ${i}`, qty: 1, price: i * 100.06, tax: 0.21 }],
            vfHash: huella, vfPrevHash: previa,
          },
        });
        previa = huella;
      }
      for (let f = 1; f <= 8; f += 1) {
        const datos = crypto.randomBytes(256 * 1024);
        await prisma.attachment.create({
          data: { merchantId: merchant.id, entityType: 'customer', entityId: clientes[f].id, url: `db://r28/${m}/${f}`,
                  kind: 'document', data: datos, mime: 'application/octet-stream', fileName: `r28-${m}-${f}.bin`,
                  sizeBytes: datos.length, sha256: sha(datos) },
        });
      }
    }
    console.log('sembrado: 3 merchants · 120 clientes · 75 presupuestos · 60 facturas · 24 adjuntos (6 MiB)');
  } finally { await prisma.$disconnect(); }
}

// ── CENSAR ─────────────────────────────────────────────────────────────────────────────────────
async function censar(url, salida) {
  const destino = exigirDesechable(url);
  const prisma = await cliente(url);
  const q = (sql) => prisma.$queryRawUnsafe(sql);
  try {
    const tablas = (await q(`SELECT table_name AS t FROM information_schema.tables
      WHERE table_schema='public' AND table_type='BASE TABLE' AND table_name <> '_prisma_migrations' ORDER BY 1`)).map((r) => r.t);
    const columnas = await q(`SELECT table_name AS t, column_name AS c, data_type AS d FROM information_schema.columns
      WHERE table_schema='public' ORDER BY table_name, ordinal_position`);
    const foto = { destino, tablas: {}, cadenaVF: null, adjuntos: {} };
    for (const t of tablas) {
      const cols = columnas.filter((x) => x.t === t);
      const tieneId = cols.some((x) => x.c === 'id');
      const orden = tieneId ? 'x.id' : 'x::text';
      const [{ n, ids, filas }] = await q(`SELECT COUNT(*)::int AS n,
          md5(COALESCE(string_agg(${tieneId ? 'id::text' : "''"}, ',' ORDER BY ${orden}), '')) AS ids,
          md5(COALESCE(string_agg(x::text, E'\\n' ORDER BY ${orden}), '')) AS filas
        FROM "${t}" x`);
      const sumas = {};
      for (const c of cols.filter((x) => x.d === 'numeric')) {
        const [{ s }] = await q(`SELECT COALESCE(SUM("${c.c}"), 0)::text AS s FROM "${t}"`);
        sumas[c.c] = s;
      }
      let secuencia = null;
      if (tieneId) {
        const [{ seq }] = await q(`SELECT pg_get_serial_sequence('"${t}"', 'id') AS seq`);
        if (seq) {
          const [{ ultimo, llamado }] = await q(`SELECT last_value::text AS ultimo, is_called AS llamado FROM ${seq}`);
          const [{ max }] = await q(`SELECT COALESCE(MAX(id), 0)::text AS max FROM "${t}"`);
          // El siguiente nextval: last_value+1 si ya se llamó; last_value si no.
          const siguiente = BigInt(ultimo) + (llamado ? 1n : 0n);
          secuencia = { siguiente: siguiente.toString(), max, choca: siguiente <= BigInt(max) };
        }
      }
      foto.tablas[t] = { n, ids, filas, sumas, secuencia };
    }
    // La cadena VeriFactu, por merchant y en orden de id.
    const fx = await q(`SELECT "merchantId" AS m, id, vf_hash AS h, vf_prev_hash AS p FROM invoices ORDER BY "merchantId", id`);
    let eslabones = 0; let rotos = 0; const ultimaPor = new Map();
    for (const r of fx) {
      if (r.h == null) continue;
      const previa = ultimaPor.get(r.m) ?? null;
      if ((r.p ?? null) === previa) eslabones += 1; else rotos += 1;
      ultimaPor.set(r.m, r.h);
    }
    foto.cadenaVF = { facturas: fx.length, eslabones, rotos };
    for (const r of await q(`SELECT id, encode(sha256(data), 'hex') AS h, length(data) AS l FROM attachments WHERE data IS NOT NULL ORDER BY id`)) {
      foto.adjuntos[r.id] = `${r.h}:${r.l}`;
    }
    fs.writeFileSync(salida, JSON.stringify(foto, null, 1));
    const conFilas = Object.values(foto.tablas).filter((x) => x.n > 0).length;
    const filasTotal = Object.values(foto.tablas).reduce((s, x) => s + x.n, 0);
    const choques = Object.entries(foto.tablas).filter(([, x]) => x.secuencia?.choca).map(([t]) => t);
    const seriales = Object.values(foto.tablas).filter((x) => x.secuencia).length;
    console.log(`censo ${destino}: ${tablas.length} tablas (${conFilas} con filas, ${filasTotal} filas) · ` +
      `${seriales} con id serial, ${choques.length} cuyo siguiente id CHOCA${choques.length ? ` (${choques.join(', ')})` : ''} · ` +
      `cadena VF ${eslabones}/${fx.length} eslabones, ${rotos} rotos · ${Object.keys(foto.adjuntos).length} adjuntos con bytes`);
  } finally { await prisma.$disconnect(); }
}

// ── COMPARAR ───────────────────────────────────────────────────────────────────────────────────
function comparar(fa, fb) {
  const A = JSON.parse(fs.readFileSync(fa, 'utf8'));
  const B = JSON.parse(fs.readFileSync(fb, 'utf8'));
  const dif = [];
  const nombres = new Set([...Object.keys(A.tablas), ...Object.keys(B.tablas)]);
  for (const t of nombres) {
    const x = A.tablas[t]; const y = B.tablas[t];
    if (!x || !y) { dif.push(`${t}: solo en ${x ? 'ANTES' : 'DESPUÉS'}`); continue; }
    if (x.n !== y.n) dif.push(`${t}: conteo ${x.n} → ${y.n}`);
    if (x.ids !== y.ids) dif.push(`${t}: los ids NO son los mismos`);
    for (const c of new Set([...Object.keys(x.sumas), ...Object.keys(y.sumas)])) {
      if (x.sumas[c] !== y.sumas[c]) dif.push(`${t}.${c}: suma ${x.sumas[c]} → ${y.sumas[c]}`);
    }
    if (x.filas !== y.filas) dif.push(`${t}: el contenido de las filas difiere`);
  }
  if (JSON.stringify(A.cadenaVF) !== JSON.stringify(B.cadenaVF)) dif.push(`cadena VF ${JSON.stringify(A.cadenaVF)} → ${JSON.stringify(B.cadenaVF)}`);
  for (const id of new Set([...Object.keys(A.adjuntos), ...Object.keys(B.adjuntos)])) {
    if (A.adjuntos[id] !== B.adjuntos[id]) dif.push(`attachments#${id}: bytes ${A.adjuntos[id] ?? '∅'} → ${B.adjuntos[id] ?? '∅'}`);
  }
  // Secuencias: en el DESPUÉS ninguna puede chocar (paso 4). Se mira aparte: no es igualdad.
  const choques = Object.entries(B.tablas).filter(([, x]) => x.secuencia?.choca).map(([t]) => t);
  for (const t of choques) dif.push(`${t}: el siguiente id (${B.tablas[t].secuencia.siguiente}) CHOCA con MAX(id)=${B.tablas[t].secuencia.max}`);
  const pobl = `${nombres.size} tablas · ${Object.values(A.tablas).reduce((s, x) => s + x.n, 0)} filas · ` +
    `${Object.values(A.tablas).reduce((s, x) => s + Object.keys(x.sumas).length, 0)} columnas numeric · ` +
    `${Object.keys(A.adjuntos).length} adjuntos · ${A.cadenaVF.facturas} facturas`;
  if (dif.length === 0) { console.log(`IDÉNTICAS · población: ${pobl}`); return 0; }
  console.log(`DIFIEREN en ${dif.length} punto(s) · población: ${pobl}`);
  for (const d of dif) console.log(`  · ${d}`);
  return 1;
}

// ── MUTAR (control: ¿el comparador ve una diferencia?) ─────────────────────────────────────────
async function mutar(url) {
  console.log(`banco: ${exigirDesechable(url)}`);
  const prisma = await cliente(url);
  try {
    const [{ id: fid }] = await prisma.$queryRawUnsafe('SELECT id FROM invoices ORDER BY id LIMIT 1');
    await prisma.$executeRawUnsafe(`UPDATE invoices SET total = total + 0.01 WHERE id = ${fid}`);
    const [{ id: aid }] = await prisma.$queryRawUnsafe('SELECT id FROM attachments WHERE data IS NOT NULL ORDER BY id LIMIT 1');
    await prisma.$executeRawUnsafe(`UPDATE attachments SET data = set_byte(data, 1000, (get_byte(data, 1000) + 1) % 256) WHERE id = ${aid}`);
    console.log(`mutado: invoices#${fid}.total +0,01 · attachments#${aid} byte 1000 +1`);
  } finally { await prisma.$disconnect(); }
}

// ── INSERTAR (paso 5.5: la base restaurada puede seguir dando de alta) ─────────────────────────
async function insertar(url) {
  console.log(`banco: ${exigirDesechable(url)}`);
  const prisma = await cliente(url);
  try {
    const [m] = await prisma.$queryRawUnsafe('SELECT id FROM merchants ORDER BY id LIMIT 1');
    const c = await prisma.customer.create({ data: { merchantId: m.id, name: 'Alta tras restaurar', phone: '+34609999999' } });
    const [ci] = await prisma.$queryRawUnsafe('SELECT id FROM customers ORDER BY id LIMIT 1');
    const f = await prisma.invoice.create({
      data: { merchantId: m.id, customerId: ci.id, number: '2026-R28-TRAS', total: '1.00', currency: 'EUR', pdfUrl: 'x', qrData: 'x', lines: [] },
    });
    const mm = await prisma.merchant.create({ data: { name: 'Alta tras restaurar', email: 'r28.tras@simulacro.invalid', country: 'ES' } });
    console.log(`altas sin id explícito: customers#${c.id} · invoices#${f.id} · merchants#${mm.id} — ninguna chocó`);
  } finally { await prisma.$disconnect(); }
}

if (orden === 'sembrar') await sembrar(a);
else if (orden === 'censar') await censar(a, b);
else if (orden === 'comparar') process.exitCode = comparar(a, b);
else if (orden === 'mutar') await mutar(a);
else if (orden === 'insertar') await insertar(a);
else { console.error('uso: sembrar|censar|comparar|mutar|insertar …'); process.exitCode = 2; }
