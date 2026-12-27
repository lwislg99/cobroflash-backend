// SCRUM-1921d · UN LOGO ANCHO NO TAPA NADA, Y LA BARRA PARTE DE LO QUE SE VE AL 100.
//
// La línea de siempre lleva `{ height: 40, fit: [110, 40] }` y pdfkit, con `height`, no mira `fit`: un logo 4:1 medía 160 pt
// al 100 y 115 al 105, y uno 10:1 tapaba «Presupuesto». Aquí el tamaño del logo NO se calcula: se LEE del PDF que sale
// (la matriz con la que se pinta la imagen). Los textos los coloca pdfkit y se escuchan (`_posiciones-del-pdf.mjs`).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import zlib from 'node:zlib';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { reqDeSesion } from './_arnes-de-router.mjs';
import { cargarDashboard, pintarVista, todos } from './_banco-vistas.mjs';
import { contenidoEnLaBase } from './_base-de-la-rama.mjs';
import { posicionesAlPintar } from './_posiciones-del-pdf.mjs';
import { pngLiso } from './_png-liso.mjs';

const DISCO = fs.mkdtempSync(path.join(os.tmpdir(), 'yaqu-1921d-'));
process.on('exit', () => { try { fs.rmSync(DISCO, { recursive: true, force: true }); } catch { /* temporal */ } });
process.env.RAILWAY_VOLUME_MOUNT_PATH = DISCO;
const require = createRequire(import.meta.url);
const RAIZ = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const { LOGO_CON_TOPE_DESDE, LOGO_TAMANO, TOPE_DEL_LOGO, logoConTope } = require('../dist/core/documentos/tamanoDelLogo.js');
const { generateQuotePdf, generateInvoicePdf } = require('../dist/modules/invoicing/infra/pdf/pdf.service.js');
const { generateAlbaranPdf } = require('../dist/modules/jobs/infra/albaranPdf.service.js');
const { generatePartePdf } = require('../dist/modules/jobs/infra/partePdf.service.js');
const { ensureInvoicePdf } = require('../dist/lib/invoicing.js');
const { ensureAlbaranPdf } = require('../dist/modules/jobs/domain/albaran.service.js');
const { paramsDePresupuestoParaPdf } = require('../dist/modules/quotes/domain/presupuestoParaPdf.js');
const partesRouter = require('../dist/modules/jobs/app/routes/partes.routes.js').default;
const { prisma } = require('../dist/core/db/prisma.js');
const express = require('express');
const PDFDocument = require('pdfkit');

const NUCLEO = 'src/core/documentos/tamanoDelLogo.ts';

export const MUTACIONES_QUE_ME_TUMBAN = [
  { fichero: 'src/core/documentos/tamanoDelLogo.ts', de: 'const img = aparte.openImage(logo);', a: 'const img = (doc as unknown as typeof aparte).openImage(logo);', cae: 'SCRUM-1921d · 🔴 al 100, un logo que no tapa nada sale idéntico byte a byte' },
  { fichero: 'src/core/documentos/tamanoDelLogo.ts', de: 'const al100 = tapaba ? Math.min(anchoNormal, tope) : anchoNormal;', a: 'const al100 = Math.min(anchoNormal, 110);', cae: 'SCRUM-1921d · 🔴 la barra parte de lo que se ve al 100: 95 un poco menos, 105 un poco más, sin saltos' },
  { fichero: 'src/core/documentos/tamanoDelLogo.ts', de: 'const ancho = Math.min((al100 * pct) / 100, Math.max(tope, al100));', a: 'const ancho = (al100 * pct) / 100;', cae: 'SCRUM-1921d · 🔴 el logo no tapa el título ni ningún texto, por ancho que sea' },
  { fichero: 'src/core/documentos/tamanoDelLogo.ts', de: 'const tapaba = anchoNormal > doc.page.width - 2 * x - Math.max(...textos);', a: 'const tapaba = false as boolean; void textos;', cae: 'SCRUM-1921d · 🔴 el logo no tapa el título ni ningún texto, por ancho que sea' },
  { fichero: 'src/core/documentos/tamanoDelLogo.ts', de: 'xTexto: x + ancho + SEPARACION', a: 'xTexto: x', cae: 'SCRUM-1921d · 🔴 el logo no tapa el título ni ningún texto, por ancho que sea' },
  { fichero: 'src/core/documentos/tamanoDelLogo.ts', de: 'factura: 250, albaran: 225', a: 'factura: 270, albaran: 225', cae: 'SCRUM-1921d · el tope es la hoja menos el texto más largo de cada documento' },
  { fichero: 'src/core/documentos/tamanoDelLogo.ts', de: '(cerradoEl ?? ahora).getTime() >=', a: 'ahora.getTime() >=', cae: 'SCRUM-1921d · 🔴 lo emitido o firmado antes del tope sale como salía; lo de después, con tope' },
  { fichero: 'src/lib/invoicing.ts', de: ', logoConTope: logoConTope(inv.createdAt)', a: ', logoConTope: logoConTope(null)', cae: 'SCRUM-1921d · 🔴 lo emitido o firmado antes del tope sale como salía; lo de después, con tope' },
  { fichero: 'src/modules/jobs/app/routes/partes.routes.ts', de: 'logoConTope: logoConTope(parte.firmadoAt),', a: 'logoConTope: logoConTope(null),', cae: 'SCRUM-1921d · 🔴 lo emitido o firmado antes del tope sale como salía; lo de después, con tope' },
  { fichero: 'src/modules/jobs/domain/albaran.service.ts', de: 'logoConTope: logoConTope(albaran.firmadoAt)', a: 'logoConTope: logoConTope(null)', cae: 'SCRUM-1921d · 🔴 lo emitido o firmado antes del tope sale como salía; lo de después, con tope' },
  { fichero: 'src/modules/quotes/domain/presupuestoParaPdf.ts', de: 'logoConTope(estaFirmado(quote) ? quote.acceptedAt ?? new Date(0) : null)', a: 'logoConTope(null)', cae: 'SCRUM-1921d · 🔴 lo emitido o firmado antes del tope sale como salía; lo de después, con tope' },
  { fichero: 'public/dashboard/js/settingsView.js', de: 'presupuesto: { tope: 280, libre: 293 }', a: 'presupuesto: { tope: 280, libre: 9999 }', cae: 'SCRUM-1921d · 🔴 la hoja de Ajustes mide el logo como el PDF' },
  { fichero: 'public/dashboard/js/settingsView.js', de: 'anchoDelLogo(tipo, logoTamano, ancho, alto) * 100 / logoTamano', a: 'LOGO_CAJAS[tipo][0]', cae: 'SCRUM-1921d · 🔴 la hoja de Ajustes mide el logo como el PDF' },
  { fichero: 'public/dashboard/css/styles.css', de: 'width: calc(var(--logo-ancho, 110) * var(--pt));', a: '', cae: 'SCRUM-1921d · 🔴 la hoja de Ajustes mide el logo como el PDF' },
  { fichero: 'public/dashboard/css/styles.css', de: '.logo-fila .btn-sm { min-height: 44px; }', a: '', cae: 'SCRUM-1921d · «Cambiar logo» y «Quitar» se pueden tocar: 44 px' },
];

const AT = new Date('2026-12-01T10:00:00.000Z');
const LINEAS = [{ concept: 'Trabajo de ejemplo', qty: 1, price: 100, tax: 0.21 }];
const NEGOCIO = { name: 'Tu empresa', legalName: null, taxId: 'B00000000', address: 'Calle de Ejemplo, 1', phone: null, email: null, whatsappPhone: null };
const CLIENTE = { name: 'Cliente de ejemplo' };
const ALTO = { presupuesto: 40, factura: 44, albaran: 40, parte: 40 };
let n = 192140000;

const presupuesto = (extra, o = {}) => generateQuotePdf({ quoteId: 7, quoteNumber: 2004226, merchant: { ...NEGOCIO, ...extra }, customer: CLIENTE, currency: 'EUR', total: '121', lines: LINEAS, country: 'ES', validez: 'Válido hasta el 30 de septiembre de 2026', ...o });
const factura = (extra, o = {}) => generateInvoicePdf({ number: '2026-0001', invoiceId: 7, merchantId: 7, merchant: { ...NEGOCIO, ...extra }, customer: CLIENTE, currency: 'EUR', total: '121', qrData: '', createdAt: AT, type: 'F1', zona: 'Europe/Madrid', lines: LINEAS, docFooterText: null, dueDate: null, payMethods: null, ...o });
/** Cada documento con lo más largo que escribe a la derecha. `CORTOS`: los mismos, con lo mínimo. */
const LARGOS = {
  presupuesto,
  factura: (extra) => factura(extra, { type: 'R1', rectifiesNumber: '2026-0001', stageLabel: 'Anticipo', dueDate: new Date('2026-09-30T10:00:00Z'), payMethods: ['card', 'bizum', 'transfer'] }),
  albaran: (extra) => generateAlbaranPdf({
    merchantId: 7, numero: 'ALB-2026-0001', fecha: AT, emisionAt: AT, version: 1, modoValoracion: 'SIN_VALORAR', signatureData: null, firmadoAt: null,
    merchant: { address: null, whatsappPhone: null, ...extra }, customer: { taxId: null }, emisor: 'Tu empresa', emisorNif: null, cliente: 'Cliente de ejemplo', obra: null,
    referenciaTrabajo: null, lineas: [{ concepto: 'Revisión', cantidad: 1, unidad: 'ud' }], totales: null, notas: null, firmadoPorNombre: null, firmadoPorCalidad: null, evidencia: null,
  }),
  parte: (extra) => generatePartePdf({
    numero: 'PT-2026-0001', titulo: null, fecha: AT, estado: 'borrador', zona: 'Europe/Madrid', emisor: { nombre: 'Tu empresa', nif: null, direccion: null, telefono: null, ...extra },
    cliente: { nombre: 'Cliente de ejemplo', nif: null }, obra: null, referencia: null, tipo: null, tecnicos: [], entrada: null, salida: null, desplazamientos: null, kilometros: null,
    lineas: [], notas: null, tiempo: null, fotos: [], firmas: { cliente: null, tecnico: null }, contenidoHash: null,
  }),
};
const CORTOS = { presupuesto: (extra) => presupuesto(extra, { validez: null }), factura };
const TIPOS = Object.keys(LARGOS);

const bytesDe = (s) => (Buffer.isBuffer(s) ? s : fs.readFileSync(s.outPath ?? s.diskPath));
/** [ancho, alto] de la imagen, LEÍDOS de la página ya escrita: `ancho 0 0 -alto x pie cm /I1 Do`, con el origen arriba. */
function logoEnElPdf(b) {
  for (const m of b.toString('latin1').matchAll(/stream\r?\n([\s\S]*?)\r?\nendstream/g)) {
    let pagina; // lo comprimido puede acabar en «\r», que se va con el salto: por eso no se exige el cierre
    try { pagina = zlib.inflateSync(Buffer.from(m[1], 'latin1'), { finishFlush: zlib.constants.Z_SYNC_FLUSH }).toString('latin1'); } catch { continue; }
    if (pagina.length > 200000) continue; // los píxeles del logo
    const q = /^([\d.]+) 0 0 -([\d.]+) ([\d.]+) ([\d.]+) cm\n\/I\d+ Do/m.exec(pagina);
    if (q) return { ancho: Number(q[1]), alto: Number(q[2]), x: Number(q[3]), y: Number(q[4]) - Number(q[2]) };
  }
  return null;
}
async function pintar(hacer, extra) {
  let salida;
  const r = await posicionesAlPintar(async () => { salida = await hacer(extra); });
  const bytes = bytesDe(salida);
  const logo = logoEnElPdf(bytes);
  assert.ok(logo && r.textos.length > 5, '🔴 CIEGO: no leo el logo o los textos del PDF');
  return { ...r, bytes, logo };
}
const tapados = ({ logo, textos }) => textos.filter((t) => t.pagina === 1 && t.x < logo.x + logo.ancho && t.x + t.ancho > logo.x && t.arriba < logo.y + logo.alto && t.abajo > logo.y).map((t) => t.texto);
const FORMAS = { '4:1': [400, 100], '10:1': [1000, 100], '1:1': [300, 300], '1:2': [100, 200], '7:1': [700, 100], '20:1': [2000, 100] };
const PASOS = Array.from({ length: 17 }, (_, i) => 70 + i * 5);
const cerca = (a, b) => Math.abs(a - b) < 0.02;

test('SCRUM-1921d · 🔴 al 100, un logo que no tapa nada sale idéntico byte a byte', async (t) => {
  t.mock.timers.enable({ apis: ['Date'], now: Date.parse('2027-01-05T10:00:00Z') }); // el PDF lleva dentro la hora en que se hizo

  const cuantos = { iguales: 0, tapan: 0 };
  for (const docs of [LARGOS, CORTOS]) for (const tipo of Object.keys(docs)) for (const [forma, [w, h]] of Object.entries(FORMAS)) {
    const logoUrl = pngLiso(w, h);
    const antes = await pintar(docs[tipo], { logoUrl });
    assert.ok(cerca(antes.logo.alto, ALTO[tipo]) && cerca(antes.logo.ancho, ALTO[tipo] * w / h), `🔴 CIEGO: ${tipo} ${forma} ya no se pinta como siempre`);
    for (const logoTamano of [undefined, 100]) {
      const ahora = await pintar(docs[tipo], { logoUrl, logoTamano, logoConTope: true });
      if (tapados(antes).length) { cuantos.tapan++; assert.ok(ahora.logo.ancho < antes.logo.ancho, `🔴 ${tipo} ${forma}: tapaba y sigue igual`); continue; }
      cuantos.iguales++;
      assert.ok(ahora.bytes.equals(antes.bytes), `🔴 ${tipo} ${forma}: no tapaba nada y el documento ha cambiado`);
    }
  }
  assert.ok(cuantos.iguales > 40 && cuantos.tapan > 10, `🔴 CIEGO: ${JSON.stringify(cuantos)}`);
});

test('SCRUM-1921d · 🔴 la barra parte de lo que se ve al 100: 95 un poco menos, 105 un poco más, sin saltos', async () => {
  assert.deepEqual([LOGO_TAMANO.minimo, LOGO_TAMANO.maximo, LOGO_TAMANO.paso], [70, 150, 5]);
  for (const tipo of TIPOS) for (const [forma, [w, h]] of Object.entries(FORMAS)) {
    const logoUrl = pngLiso(w, h);
    const ancho = {};
    for (const p of PASOS) {
      const { logo } = await pintar(LARGOS[tipo], { logoUrl, logoTamano: p, logoConTope: true });
      assert.ok(Math.abs(logo.ancho / logo.alto - w / h) < 0.01, `🔴 ${tipo} ${forma} ${p}: deformado`);
      ancho[p] = logo.ancho;
    }
    const techo = Math.max(TOPE_DEL_LOGO[tipo], ancho[100]);
    for (const p of PASOS) assert.ok(cerca(ancho[p], Math.min(ancho[100] * p / 100, techo)), `🔴 ${tipo} ${forma}: al ${p} mide ${ancho[p]} y al 100, ${ancho[100]}`);
    if (['4:1', '1:1', '1:2'].includes(forma)) {
      assert.ok(cerca(ancho[100], ALTO[tipo] * w / h), `🔴 ${tipo} ${forma}: el 100 no es el de siempre`);
      assert.ok(ancho[95] < ancho[100] && ancho[100] < ancho[105], `🔴 ${tipo} ${forma}: 95 → ${ancho[95]}, 100 → ${ancho[100]}, 105 → ${ancho[105]}`);
    }
  }
});

test('SCRUM-1921d · 🔴 el logo no tapa el título ni ningún texto, por ancho que sea', async () => {
  assert.ok(tapados(await pintar(LARGOS.presupuesto, { logoUrl: pngLiso(1000, 100) })).includes('Presupuesto'), '🔴 CIEGO: el fallo que se arregla no se ve');
  for (const docs of [LARGOS, CORTOS]) for (const tipo of Object.keys(docs)) for (const [forma, [w, h]] of Object.entries(FORMAS)) {
    const logoUrl = pngLiso(w, h);
    for (const logoTamano of PASOS) {
      const r = await pintar(docs[tipo], { logoUrl, logoTamano, logoConTope: true });
      assert.deepEqual(tapados(r), [], `🔴 ${tipo}, logo ${forma} al ${logoTamano}`);
    }
  }
  // Más largo de lo previsto: el texto se parte, no se mete debajo.
  const validez = 'Válido hasta el 30 de septiembre de 2026, salvo que cambie el precio del material';
  for (const logoTamano of [100, 150]) {
    const r = await pintar((extra) => presupuesto(extra, { validez }), { logoUrl: pngLiso(400, 100), logoTamano, logoConTope: true });
    assert.deepEqual(tapados(r), [], `🔴 una línea muy larga, al ${logoTamano}`);
    assert.ok(r.textos.map((t) => t.texto).join(' ').includes(validez), '🔴 la línea larga no sale entera');
  }
});

test('SCRUM-1921d · el tope es la hoja menos el texto más largo de cada documento', async () => {
  const doc = new PDFDocument({ size: 'A4', margin: 50 });
  for (const tipo of TIPOS) {
    const { textos } = await pintar(LARGOS[tipo], { logoUrl: pngLiso(100, 100) });
    // Lo que pone a la derecha, y el título más largo de los tres de la factura.
    const derecha = textos.filter((t) => t.pagina === 1 && t.arriba < 120 && t.x > 200).map((t) => t.ancho);
    if (tipo === 'factura') derecha.push(doc.font('Helvetica-Bold').fontSize(18).widthOfString('JUSTIFICANTE DE COBRO'));
    const cabe = 495.28 - Math.max(...derecha) - 12;
    assert.ok(TOPE_DEL_LOGO[tipo] <= cabe && TOPE_DEL_LOGO[tipo] > cabe - 5, `🔴 ${tipo}: caben ${cabe.toFixed(1)} pt y el tope es ${TOPE_DEL_LOGO[tipo]}`);
  }
});

test('SCRUM-1921d · 🔴 el tope empieza DESPUÉS de servirse: la rama que lo trae no puede llegar tarde', () => {
  const { contenido, base } = contenidoEnLaBase(RAIZ, NUCLEO);
  assert.ok(base, '🔴 CIEGO: no encuentro de dónde sale la rama');
  if (contenido?.includes('LOGO_CON_TOPE_DESDE')) return; // ya está en main: la hora no se vuelve a tocar
  assert.ok(LOGO_CON_TOPE_DESDE.getTime() > Date.now(), '🔴 la hora del tope ya ha pasado: lo firmado entre esa hora y el despliegue cambiaría. Pon una posterior en `LOGO_CON_TOPE_DESDE`');
});

const ANTES = new Date(LOGO_CON_TOPE_DESDE.getTime() - 1);
const DESDE = new Date(LOGO_CON_TOPE_DESDE.getTime());

test('SCRUM-1921d · 🔴 lo emitido o firmado antes del tope sale como salía; lo de después, con tope', async (t) => {
  assert.deepEqual([logoConTope(ANTES, DESDE), logoConTope(DESDE, ANTES), logoConTope(null, ANTES), logoConTope(null, DESDE), logoConTope(new Date('nunca'), DESDE)], [false, true, false, true, false]);
  // Cada tamaño con el que se haya podido cerrar algo, en una empresa que eligió 150 y hoy tiene 70.
  for (const [logoTamanoHistorial, firmadoAl] of [[null, 100], [[{ desde: '2026-12-01T00:00:00.000Z', tamano: 150 }], 150]]) {
    const logoUrl = pngLiso(1000, 100);
    const negocio = { ...NEGOCIO, id: 9924, country: 'ES', timezone: 'Europe/Madrid', logoUrl, logoTamano: 70, logoTamanoHistorial };
    const cliente = { id: 1, merchantId: 9924, name: 'Cliente de ejemplo', taxId: null };
    const antiguo = {}; const nuevo = {};
    for (const tipo of TIPOS) {
      antiguo[tipo] = (await pintar(LARGOS[tipo], { logoUrl, logoTamano: firmadoAl })).logo.ancho;
      nuevo[tipo] = (await pintar(LARGOS[tipo], { logoUrl, logoTamano: firmadoAl, logoConTope: true })).logo.ancho;
      assert.ok(Math.abs(antiguo[tipo] - nuevo[tipo]) > 5, '🔴 CIEGO: las dos formas de pintar miden lo mismo');
    }
    const salen = async (cerrado) => {
      const docs = {
        quote: { id: 41, merchantId: 9924, customerId: 1, quoteNumber: 1, total: '121', currency: 'EUR', lines: LINEAS, status: 'accepted', acceptedAt: cerrado, createdAt: AT },
        albaran: { id: ++n, merchantId: 9924, jobId: 1, numero: 'ALB-1', fecha: AT, createdAt: AT, version: 1, modoValoracion: 'SIN_VALORAR', lineas: [{ concepto: 'Revisión', cantidad: 1, unidad: 'ud' }], signatureUrl: null, evidenciaFirma: null, estado: 'firmado', firmadoAt: cerrado, pdfUrl: null },
        parteTrabajo: { id: 43, merchantId: 9924, numero: 'PT-1', titulo: null, fecha: AT, estado: 'firmado', lineas: [], tecnicosIds: [], fotos: [], firmadoAt: cerrado, createdAt: AT },
      };
      const nada = { findFirst: async () => null, findUnique: async () => null, findMany: async () => [] };
      const siempre = (f) => ({ findFirst: async () => ({ ...f }), findUnique: async () => ({ ...f }), update: async () => ({ ...f }) });
      const dobles = {
        merchant: siempre(negocio), quote: siempre(docs.quote), albaran: siempre(docs.albaran), parteTrabajo: siempre(docs.parteTrabajo), customer: siempre(cliente),
        job: siempre({ id: 1, customerId: 1, direccion: null, titulo: null, quoteId: null }), teamMember: nada, attachment: nada, parteTramo: nada,
      };
      const deAntes = [];
      for (const [tabla, d] of Object.entries(dobles)) for (const [k, value] of Object.entries(d)) {
        deAntes.push([tabla, k, prisma[tabla][k]]);
        Object.defineProperty(prisma[tabla], k, { value, configurable: true, writable: true });
      }
      const app = express();
      app.use((q, _r, sigue) => { Object.assign(q, reqDeSesion({ rol: 'admin', merchantId: 9924 })); sigue(); });
      app.use('/partes', partesRouter);
      const srv = app.listen(0, '127.0.0.1');
      await new Promise((ok) => srv.once('listening', ok));
      try {
        const parte = await new Promise((ok, mal) => http.get({ host: '127.0.0.1', port: srv.address().port, path: '/partes/43/pdf', agent: false }, (res) => {
          const trozos = [];
          res.on('data', (x) => trozos.push(x));
          res.on('end', () => (res.statusCode === 200 ? ok(Buffer.concat(trozos)) : mal(new Error(`🔴 CIEGO: el parte da ${res.statusCode}: ${Buffer.concat(trozos)}`))));
        }).on('error', mal));
        const fila = { id: ++n, number: `T1921D-${n}`, merchantId: 9924, customerId: 1, lines: LINEAS, total: { toString: () => '121' }, currency: 'EUR', createdAt: cerrado, pdfUrl: 'PENDING_PDF', qrData: '', vfHash: null, vfEstado: null, type: 'F1', stageLabel: null, rectifies: null, pdfSha256: null };
        // Comercio no español: el portón deja salir el papel sin VeriFactu.
        const base = { invoice: { findUnique: async () => ({ ...fila, merchant: { ...negocio, country: 'PT' }, customer: { ...cliente, email: null, phone: null } }), update: async (a) => Object.assign(fila, a.data) } };
        const albaran = await ensureAlbaranPdf(docs.albaran.id, true);
        return {
          presupuesto: logoEnElPdf(bytesDe(await generateQuotePdf(paramsDePresupuestoParaPdf({ quote: docs.quote, merchant: negocio, customer: cliente, fotos: [] })))).ancho,
          factura: logoEnElPdf(bytesDe(await ensureInvoicePdf(fila.id, base))).ancho,
          albaran: logoEnElPdf(bytesDe(albaran)).ancho,
          parte: logoEnElPdf(parte).ancho,
        };
      } finally {
        srv.close();
        for (const [tabla, k, value] of deAntes) Object.defineProperty(prisma[tabla], k, { value, configurable: true, writable: true });
      }
    };
    // «Hoy» es un año después del tope: lo que manda es cuándo se cerró, no cuándo se mira.
    t.mock.timers.enable({ apis: ['Date'], now: DESDE.getTime() + 365 * 86400000 });
    try {
      const [ayer, hoy] = [await salen(ANTES), await salen(DESDE)];
      for (const tipo of TIPOS) {
        assert.ok(cerca(ayer[tipo], antiguo[tipo]), `🔴 ${tipo} cerrado al ${firmadoAl} antes del tope: medía ${antiguo[tipo]} y ahora ${ayer[tipo]}`);
        assert.ok(Math.abs(hoy[tipo] - antiguo[tipo]) > 5, `🔴 ${tipo} cerrado al ${firmadoAl} después del tope sigue como antes`);
      }
    } finally { t.mock.timers.reset(); }
  }
});

test('SCRUM-1921d · 🔴 la hoja de Ajustes mide el logo como el PDF', async () => {
  const css = fs.readFileSync(path.join(RAIZ, 'public/dashboard/css/styles.css'), 'utf8');
  const caja = css.indexOf('.logo-doc__marco .logo-doc__hoja .logo-doc__caja { width: calc(var(--logo-ancho, 110) * var(--pt)); }');
  assert.ok(caja > 0, '🔴 la caja de la hoja no coge el ancho del logo');
  const espera = () => new Promise((r) => setTimeout(r, 5));
  for (const [forma, [w, h]] of Object.entries(FORMAS)) {
    const logoUrl = pngLiso(w, h);
    const banco = cargarDashboard(RAIZ, { datos: (url) => (/\/admin\/(merchant|me)\b/.test(String(url)) ? { country: 'ES', name: 'Taller Ruiz', logoUrl } : []) });
    banco.ctx.window.appDocumentoSuelto = 'factura';
    const r = await pintarVista(banco, 'renderSettingsView');
    assert.equal(r.error, null, `🔴 SUELO: Ajustes no monta (${r.error && r.error.message})`);
    for (let i = 0; i < 5; i++) await espera();
    const nodos = () => todos(r.contenedor);
    const clase = (c) => nodos().find((x) => String((x.getAttribute && x.getAttribute('class')) || x.className || '').split(/\s+/).includes(c));
    const puesto = {};
    clase('logo-doc__hoja').style.setProperty = (k, x) => { puesto[k] = Number(x); };
    Object.assign(clase('logo-doc__img'), { naturalWidth: w, naturalHeight: h });
    const barra = nodos().find((x) => x.tagName === 'INPUT' && x.type === 'range');
    for (const tamano of [70, 95, 100, 105, 150]) for (const tipo of ['presupuesto', 'factura']) {
      barra.value = String(tamano); barra.disparar('input');
      nodos().find((x) => x.tagName === 'BUTTON' && x.getAttribute('data-hoja') === tipo).disparar('click');
      const k = Math.min(puesto['--logo-ancho'] / w, ALTO[tipo] / h) * puesto['--logo-escala']; // `object-fit: contain`, y la caja a escala
      const pdf = await pintar(tipo === 'factura' ? factura : presupuesto, { logoUrl, logoTamano: tamano, logoConTope: true });
      assert.ok(Math.abs(w * k - pdf.logo.ancho) < 0.1 && Math.abs(h * k - pdf.logo.alto) < 0.1, `🔴 ${tipo} ${forma} al ${tamano}: la hoja lo enseña a ${(w * k).toFixed(1)}×${(h * k).toFixed(1)} y el PDF lo pinta a ${pdf.logo.ancho}×${pdf.logo.alto}`);
      const t = 'Emisor: Tu empresa';
      const enPantalla = Number(nodos().find((x) => x.getAttribute && x.getAttribute('font-size') && x.textContent === t).getAttribute('y'));
      const enPdf = pdf.textos.find((x) => x.texto === t).base;
      assert.ok(Math.abs(enPantalla - enPdf) <= 1, `🔴 ${tipo} ${forma} al ${tamano}: «${t}» en ${enPantalla} y el PDF en ${enPdf}`);
    }
  }
});

test('SCRUM-1921d · «Cambiar logo» y «Quitar» se pueden tocar: 44 px', () => {
  const css = fs.readFileSync(path.join(RAIZ, 'public/dashboard/css/styles.css'), 'utf8');
  const vista = fs.readFileSync(path.join(RAIZ, 'public/dashboard/js/settingsView.js'), 'utf8');
  const [mia, general] = ['\n.logo-fila .btn-sm { min-height: 44px; }', '\n.btn.btn-sm { '].map((x) => css.indexOf(x));
  assert.ok(general > 0 && mia > general, '🔴 los botones del logo se quedan en 30 px');
  assert.match(vista, /logoRow\.className = "logo-fila";/);
  for (const b of ['logoBtn', 'logoClear']) assert.match(vista, new RegExp(`${b}\\.className = "[^"]*\\bbtn-sm"`));
});
