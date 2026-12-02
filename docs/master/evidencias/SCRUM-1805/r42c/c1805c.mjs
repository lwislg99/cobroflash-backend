// SCRUM-1805 (c) · las ≤5 emisiones, UNA por camino, en yaqu.app con la cuenta +qa (merchant 46).
//
//   node c1805c.mjs sembrar <C1|C2|C3|C4|C7>   crea SU presupuesto (y lo que el camino pide), sin emitir
//   node c1805c.mjs emitir  <C1|C2|C3|C4|C7>   la ÚNICA emisión de ese camino, luego GET + congelación
//   node c1805c.mjs ver     <C1|C2|C3|C4|C7>   solo GET + congelación (no escribe)
//
// Cerrojos: solo https://yaqu.app, sin seguir redirecciones; antes de CUALQUIER escritura,
// GET /admin/me → merchant 46 y modo `fiscal`, y el cliente 83 sin teléfono ni correo. Cada
// no-GET queda en escrituras.jsonl con camino, método, ruta, código e ids. Un camino ya emitido
// no se vuelve a emitir (estado.json). Gatillo: valor en un campo de sellado/remisión, o el
// texto «agenciatributaria» en el GET de la factura → PARAR (salida 9).
import fs from 'node:fs';
import path from 'node:path';

const DIR = path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Z]:)/, '$1'));
const ESTADO = path.join(DIR, 'estado.json');
const ESCRITURAS = path.join(DIR, 'escrituras.jsonl');
const BASE = 'https://yaqu.app';
const CK = fs.readFileSync('C:/Users/Admin/.yaqu-qa-sesion.txt', 'utf8').trim();
const MERCHANT = 46;
// 16:16Z: el 83 tiene `mobile` (no sale en /admin/customers/:id, sí en la ficha del presupuesto) y
// C2 mandó su cobro por WhatsApp. Desde ahí, el 84 (`tieneNumeroDeContacto: false`) y el cerrojo
// lo exige por la ficha del presupuesto.
const CLIENTE = ['C1', 'C7'].includes(process.argv[3]) ? 84 : 83;
async function sinNumero(quoteId) {
  const d = await pedir('GET', `/admin/quotes/${quoteId}`);
  const c = (d.j?.quote ?? d.j)?.customer;
  if (d.s !== 200 || c?.id !== CLIENTE || c.tieneNumeroDeContacto !== false || c.phone || c.email) {
    throw new Error(`cliente del Q${quoteId} con número o ilegible: ${JSON.stringify(c)?.slice(0, 200)}`);
  }
  console.log(`  cerrojo ✔ · Q${quoteId} → cliente ${c.id} sin ningún número (tieneNumeroDeContacto: false)`);
}
const CAMINOS = ['C1', 'C2', 'C3', 'C4', 'C7'];

const [orden, camino] = process.argv.slice(2);
if (!['sembrar', 'emitir', 'ver'].includes(orden) || !CAMINOS.includes(camino)) {
  console.error('uso: sembrar|emitir|ver C1|C2|C3|C4|C7'); process.exit(3);
}
const estado = fs.existsSync(ESTADO) ? JSON.parse(fs.readFileSync(ESTADO, 'utf8')) : {};
const guardar = () => fs.writeFileSync(ESTADO, JSON.stringify(estado, null, 2));
const e = (estado[camino] ??= {});

async function pedir(metodo, ruta, cuerpo, { publica = false } = {}) {
  if (!ruta.startsWith('/') || ruta.startsWith('//')) throw new Error('ruta no relativa: ' + ruta);
  const url = new URL(BASE + ruta);
  if (url.host !== 'yaqu.app') throw new Error('host ajeno: ' + url.host);
  const headers = { accept: 'application/json' };
  if (!publica) headers.cookie = CK;
  if (cuerpo !== undefined) headers['content-type'] = 'application/json';
  const r = await fetch(url, { method: metodo, headers, body: cuerpo === undefined ? undefined : JSON.stringify(cuerpo), redirect: 'manual' });
  let j = null; const t = await r.text(); try { j = JSON.parse(t); } catch { j = { _texto: t.slice(0, 300) }; }
  if (metodo !== 'GET') {
    const rutaTapada = ruta.replace(/\/quote\/[^/]+\/decision/, '/quote/<token>/decision');
    fs.appendFileSync(ESCRITURAS, JSON.stringify({ hora: r.headers.get('date'), camino, metodo, ruta: rutaTapada, codigo: r.status, id: j?.id ?? j?.invoiceId ?? j?.quote?.id ?? j?.albaran?.id ?? null, error: j?.error ?? null }) + '\n');
    console.log(`  ✎ ${metodo} ${rutaTapada} → ${r.status}${j?.error ? ' ' + j.error : ''}`);
  }
  return { s: r.status, j, fecha: r.headers.get('date') };
}

async function cerrojos() {
  const me = await pedir('GET', '/admin/me');
  if (me.s !== 200 || me.j?.merchantId !== MERCHANT) throw new Error(`NO ES +qa: ${me.s} ${me.j?.merchantId}`);
  if (me.j.modoEmision !== 'fiscal') throw new Error(`modo ${me.j.modoEmision}, no fiscal`);
  const c = await pedir('GET', `/admin/customers/${CLIENTE}`);
  const cli = c.j?.customer ?? c.j;
  if (c.s !== 200 || cli?.id !== CLIENTE) throw new Error(`cliente ${CLIENTE} ilegible: ${c.s}`);
  if (cli.phone || cli.email || cli.whatsappPhone) throw new Error(`cliente ${CLIENTE} con contacto: no se escribe`);
  console.log(`cerrojos ✔ · merchant 46 fiscal · cliente ${CLIENTE} sin phone/email en su ficha · ${me.fecha}`);
}

// Lo que cada camino congela, distinto por camino para que no se confundan entre sí.
const PIE = (c) => `[QA-1805c-${c}] Observaciones de prueba: tienen que llegar idénticas a la factura.\nSegunda línea con acentos (áéíóú ñ), «comillas» y 1,21 €.`;
const FORMAS = { C1: ['bizum', 'transfer'], C2: ['transfer', 'bizum'], C3: ['transfer'], C4: ['bizum'], C7: ['card', 'transfer'] };
const TERMINOS = { C1: 'FULL_UPFRONT', C2: 'FULL_UPFRONT', C3: 'FULL_UPFRONT', C4: 'MANUAL', C7: 'MANUAL' };

async function jobDe(quoteId) {
  for (let i = 0; i < 6; i++) {
    const js = await pedir('GET', '/admin/jobs?limit=100');
    const l = Array.isArray(js.j) ? js.j : js.j?.jobs ?? js.j?.items ?? [];
    const j = l.find((x) => (x.quoteId ?? x.quote?.id) === quoteId);
    if (j) return j;
    await new Promise((r) => setTimeout(r, 1500));
  }
  throw new Error('sin Trabajo para el presupuesto ' + quoteId);
}

async function sembrar() {
  if (e.quoteId) { console.log(`${camino} ya sembrado: Q${e.quoteId}`); return; }
  await cerrojos();
  const cuerpo = {
    merchant_id: MERCHANT, customer_id: CLIENTE, currency: 'EUR',
    lines: [{ concept: `[QA-1805c-${camino}] Prueba de emisión de SCRUM-1805 (no es un trabajo real)`, qty: 1, price: 1, tax: 0.21 }],
    paymentTerms: TERMINOS[camino], payMethods: FORMAS[camino], docFooterText: PIE(camino),
  };
  const q = await pedir('POST', '/quote/create', cuerpo);
  const quoteId = q.j?.id ?? q.j?.quote?.id ?? q.j?.quoteId;
  if (q.s >= 300 || !quoteId) throw new Error('alta fallida: ' + JSON.stringify(q.j).slice(0, 300));
  Object.assign(e, { quoteId, enviado: { docFooterText: cuerpo.docFooterText, payMethods: cuerpo.payMethods, paymentTerms: cuerpo.paymentTerms } });
  guardar();
  console.log(`  Q${quoteId} creado`);
  await sinNumero(quoteId);
  if (camino === 'C1') { console.log('  C1 se queda en borrador: lo acepta el cliente por su enlace al emitir'); return; }
  const a = await pedir('POST', `/admin/quotes/${quoteId}/accept`, { channel: 'backoffice', comment: '[QA-1805c] aceptado para la prueba de emisión' });
  if (a.s !== 200) throw new Error('aceptar falló');
  // Aceptar NO emite (acceptQuoteAdmin): se comprueba.
  const inv0 = await pedir('GET', `/admin/quotes/${quoteId}`);
  if (((inv0.j?.quote ?? inv0.j)?.invoices ?? []).length) throw new Error('¡aceptar emitió!');
  if (camino === 'C2' || camino === 'C7') {
    const job = await jobDe(quoteId);
    e.jobId = job.id; guardar();
    console.log(`  Trabajo J${job.id} (${job.status})`);
    if (camino === 'C2') {
      for (const [to, extra] of [['agendado', { scheduledAt: new Date().toISOString() }], ['en_curso', {}], ['terminado', {}]]) {
        const p = await pedir('PATCH', `/admin/jobs/${job.id}`, { status: to, ...extra });
        if (p.s !== 200) throw new Error(`transición a ${to}: ${p.s} ${JSON.stringify(p.j).slice(0, 200)}`);
      }
    } else {
      const al = await pedir('POST', `/admin/jobs/${job.id}/albaranes`, {
        lineas: [{ concepto: `[QA-1805c-C7] Prueba de emisión de SCRUM-1805`, cantidad: 1, unidad: 'ud', quoteLineIndex: 0 }],
      });
      const albId = al.j?.id ?? al.j?.albaran?.id;
      if (al.s >= 300 || !albId) throw new Error('albarán: ' + JSON.stringify(al.j).slice(0, 300));
      e.albaranId = albId; guardar();
      const em = await pedir('POST', `/admin/albaranes/${albId}/emitir`, {});
      if (em.s !== 200) throw new Error('emitir albarán: ' + em.s);
      const png = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';
      const fi = await pedir('POST', `/admin/albaranes/${albId}/firmar`, { signatureData: png, firmadoPorNombre: 'Firmante de pruebas QA-1805c' });
      if (fi.s !== 200) throw new Error('firmar: ' + fi.s + ' ' + JSON.stringify(fi.j).slice(0, 200));
      const ag = await pedir('GET', `/admin/albaranes/${albId}`);
      const A = ag.j?.albaran ?? ag.j;
      console.log(`  Albarán A${albId} estado=${A?.estado} lineas=${JSON.stringify(A?.lineas)}`);
    }
  }
}

const CAMPOS_SELLO = /^(vf|aeat|sif|huella|remision|registro|register)|hash|qr/i;
function gatillo(inv) {
  const alarmas = [];
  for (const [k, v] of Object.entries(inv)) {
    if (!CAMPOS_SELLO.test(k)) continue;
    const vacio = v === null || v === undefined || v === '' || v === 'PENDING_QR' || (k === 'vfEstado' && v === 'no_aplica');
    console.log(`    sello · ${k} = ${JSON.stringify(v)?.slice(0, 80)}${vacio ? '' : '   ⛔'}`);
    if (!vacio) alarmas.push(k);
  }
  const todo = JSON.stringify(inv);
  if (/agenciatributaria/i.test(todo)) alarmas.push('texto agenciatributaria');
  return alarmas;
}

async function ver() {
  if (!e.invoiceId) throw new Error(`${camino} sin factura en estado.json`);
  const g = await pedir('GET', `/admin/invoices/${e.invoiceId}`);
  const inv = g.j?.invoice ?? g.j;
  if (g.s !== 200 || inv?.id !== e.invoiceId) throw new Error('GET factura: ' + g.s);
  console.log(`  GET /admin/invoices/${inv.id} → ${g.s} · ${g.fecha} · nº ${inv.number} · total ${inv.total} · quoteId ${inv.quoteId} · type ${inv.type}`);
  const alarmas = gatillo(inv);
  const q = inv.quote ?? {};
  const fila = (nombre, a, b) => {
    const A = JSON.stringify(a ?? null), B = JSON.stringify(b ?? null);
    const igual = Buffer.from(A, 'utf8').equals(Buffer.from(B, 'utf8'));
    console.log(`    ${nombre}: ${igual ? 'IGUAL' : 'DISTINTO'} · factura ${A.length} B · origen ${B.length} B`);
    if (!igual) console.log(`      factura=${A.slice(0, 200)}\n      origen =${B.slice(0, 200)}`);
    return igual;
  };
  const r = {
    pie_vs_presupuesto: fila('docFooterText factura vs presupuesto (GET)', inv.docFooterText, q.docFooterText),
    pie_vs_enviado: fila('docFooterText factura vs lo enviado al crear', inv.docFooterText, e.enviado.docFooterText),
    formas_vs_presupuesto: fila('payMethods factura vs presupuesto (GET)', inv.payMethods, q.payMethods),
    formas_vs_enviado: fila('payMethods factura vs lo enviado al crear', inv.payMethods, e.enviado.payMethods),
  };
  e.medida = { hora: g.fecha, numero: inv.number, total: inv.total, quoteId: inv.quoteId, vfEstado: inv.vfEstado ?? null, ...r, alarmas,
    claves: Object.keys(inv).filter((k) => CAMPOS_SELLO.test(k)) };
  guardar();
  if (alarmas.length) { console.error(`⛔ GATILLO: ${alarmas.join(', ')} → PARAR`); process.exit(9); }
}

async function emitir() {
  if (!e.quoteId) throw new Error(`${camino} sin sembrar`);
  if (e.invoiceId || e.emitido) throw new Error(`${camino} YA EMITIDO (factura ${e.invoiceId}): no se repite`);
  await cerrojos();
  if (['C1', 'C7'].includes(camino)) await sinNumero(e.quoteId);
  e.emitido = 'en_curso'; guardar(); // antes de la petición: si algo corta, no se reintenta a ciegas
  let r;
  if (camino === 'C3') r = await pedir('POST', `/admin/quotes/${e.quoteId}/invoice`, {});
  if (camino === 'C4') r = await pedir('POST', `/admin/quotes/${e.quoteId}/invoice-manual`, {});
  if (camino === 'C2') r = await pedir('POST', `/admin/jobs/${e.jobId}/collect-rest`, {});
  if (camino === 'C7') r = await pedir('POST', `/admin/albaranes/${e.albaranId}/convertir-en-factura`, {});
  if (camino === 'C1') {
    const d = await pedir('GET', `/admin/quotes/${e.quoteId}`);
    const tok = (d.j?.quote ?? d.j)?.payToken;
    if (!tok) throw new Error('sin token público');
    r = await pedir('POST', `/quote/${encodeURIComponent(tok)}/decision`, { decision: 'accept' }, { publica: true });
  }
  console.log(`  respuesta: ${r.s} ${JSON.stringify(r.j).slice(0, 400)}`);
  let invoiceId = r.j?.invoiceId ?? r.j?.invoice?.id ?? r.j?.id ?? null;
  if (camino === 'C1' || !invoiceId) {
    // C1 no devuelve el id de la factura: se lee del presupuesto.
    const d = await pedir('GET', `/admin/quotes/${e.quoteId}`);
    const invs = (d.j?.quote ?? d.j)?.invoices ?? [];
    console.log(`  facturas del presupuesto Q${e.quoteId}: ${JSON.stringify(invs.map((i) => ({ id: i.id, number: i.number, total: i.total })))}`);
    if (invs.length === 1) invoiceId = invs[0].id;
  }
  e.respuesta = { codigo: r.s, fecha: r.fecha, error: r.j?.error ?? null };
  e.emitido = invoiceId ? 'hecho' : 'sin_factura';
  e.invoiceId = invoiceId; guardar();
  if (!invoiceId) { console.error('⛔ no hay factura que leer: PARAR y mirar'); process.exit(1); }
  await ver();
}

try {
  if (orden === 'sembrar') await sembrar();
  if (orden === 'emitir') await emitir();
  if (orden === 'ver') await ver();
} catch (err) { console.error('⛔', err.message); process.exit(1); }
