// SCRUM-1921 (parte 2) · EL TAMAÑO DEL LOGO: una barra del 70 al 150 % del de siempre, en los cuatro documentos.
//
// Se generan los PDF de verdad y se escucha dónde coloca pdfkit cada cosa (`_posiciones-del-pdf.mjs`):
// 100 es lo de siempre, el logo nunca tapa un dato aunque sea larguísimo o altísimo —en TODOS los pasos de la
// barra— y la hoja de Ajustes enseña lo mismo que saldrá. Y la factura: lo emitido no cambia aunque luego se
// elija otro tamaño (regla 29), con `ensureInvoicePdf` entero, el generador de verdad y una base de mentira.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { reqDeSesion } from './_arnes-de-router.mjs';
import { cargarDashboard, pintarVista, todos } from './_banco-vistas.mjs';
import { posicionesAlPintar } from './_posiciones-del-pdf.mjs';
import { pngLiso } from './_png-liso.mjs';

// El disco del test es un temporal (SCRUM-824), y va ANTES de cargar nada de `dist/`.
const DISCO = fs.mkdtempSync(path.join(os.tmpdir(), 'yaqu-1921b-'));
process.on('exit', () => { try { fs.rmSync(DISCO, { recursive: true, force: true }); } catch { /* temporal */ } });
process.env.RAILWAY_VOLUME_MOUNT_PATH = DISCO;
const require = createRequire(import.meta.url);
const RAIZ = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const { CAJA_DEL_LOGO, LOGO_TAMANO, TOPE_DEL_LOGO, MAXIMO_DE_ELECCIONES, anotarTamanoDelLogo, leerHistorialDelLogo, tamanoDelLogoEnDocumento } = require('../dist/core/documentos/tamanoDelLogo.js');
const { generateQuotePdf, generateInvoicePdf } = require('../dist/modules/invoicing/infra/pdf/pdf.service.js');
const { generateAlbaranPdf } = require('../dist/modules/jobs/infra/albaranPdf.service.js');
const { generatePartePdf } = require('../dist/modules/jobs/infra/partePdf.service.js');
const { ensureInvoicePdf } = require('../dist/lib/invoicing.js');
const { paramsDePresupuestoParaPdf } = require('../dist/modules/quotes/domain/presupuestoParaPdf.js');
const { ensureAlbaranPdf } = require('../dist/modules/jobs/domain/albaran.service.js');
const partesRouter = require('../dist/modules/jobs/app/routes/partes.routes.js').default;
const express = require('express');
const { merchantProfileUpdateSchema } = require('../dist/core/validation/schemas.js');
const { prisma } = require('../dist/core/db/prisma.js');
const { updateMerchantProfile } = require('../dist/modules/system/merchantAdmin.js');

export const MUTACIONES_QUE_ME_TUMBAN = [
  { fichero: 'src/core/documentos/tamanoDelLogo.ts', de: 'Math.max(HUECO_DEL_LOGO, img.height * k + AIRE)', a: 'HUECO_DEL_LOGO', cae: 'SCRUM-1921b · 🔴 el logo no tapa ningún dato, ni se deforma, en ningún documento ni tamaño' },
  { fichero: 'src/core/documentos/tamanoDelLogo.ts', de: 'xTexto: x + img.width * k + SEPARACION', a: 'xTexto: x', cae: 'SCRUM-1921b · 🔴 una línea larga a la derecha se parte antes que meterse debajo del logo' },
  { fichero: 'src/core/documentos/tamanoDelLogo.ts', de: '.filter((e) => Date.parse(e.desde) <= cuando)', a: '', cae: 'SCRUM-1921b · 🔴 firmado al 150, luego 70, luego 120: el firmado sigue al 150 en presupuesto, albarán y parte' },
  { fichero: 'src/core/documentos/tamanoDelLogo.ts', de: 'if (!Array.isArray(v)) return [];', a: 'if (!Array.isArray(v)) return (v as EleccionDelLogo[]).filter(Boolean);', cae: 'SCRUM-1921b · con qué tamaño se pinta cada documento' },
  { fichero: 'src/core/documentos/tamanoDelLogo.ts', de: '!Number.isNaN(Date.parse(e.desde))', a: 'true', cae: 'SCRUM-1921b · con qué tamaño se pinta cada documento' },
  { fichero: 'src/core/documentos/tamanoDelLogo.ts', de: 'usada ? [...historial] : historial.slice(0, -1)', a: 'historial.slice(0, -1)', cae: 'SCRUM-1921b · 🔴 firmado al 150, luego 70, luego 120: el firmado sigue al 150 en presupuesto, albarán y parte' },
  { fichero: 'src/core/documentos/tamanoDelLogo.ts', de: 'h.slice(-MAXIMO_DE_ELECCIONES)', a: 'h', cae: 'SCRUM-1921b · 🔴 cada elección se apunta con su fecha, y sólo ocupa sitio la que usa algún documento' },
  { fichero: 'src/modules/jobs/app/routes/partes.routes.ts', de: 'logoTamanoHistorial: true, ', a: '', cae: 'SCRUM-1921b · 🔴 firmado al 150, luego 70, luego 120: el firmado sigue al 150 en presupuesto, albarán y parte' },
  { fichero: 'src/modules/jobs/domain/albaran.service.ts', de: 'logoTamanoHistorial: true, ', a: '', cae: 'SCRUM-1921b · 🔴 firmado al 150, luego 70, luego 120: el firmado sigue al 150 en presupuesto, albarán y parte' },
  { fichero: 'src/modules/quotes/domain/presupuestoParaPdf.ts', de: 'tamanoDelLogoEnDocumento(merchant, quote.acceptedAt ?? new Date(0))', a: 'tamanoDelLogoEnDocumento(merchant, null)', cae: 'SCRUM-1921b · 🔴 firmado al 150, luego 70, luego 120: el firmado sigue al 150 en presupuesto, albarán y parte' },
  ...['invoice', 'quote', 'albaran', 'parteTrabajo'].map((t) => ({ fichero: 'src/modules/system/merchantAdmin.ts', de: `await tx.${t}.findFirst(`, a: `await (async (_: unknown) => null)(`, cae: 'SCRUM-1921b · 🔴 cada elección se apunta con su fecha, y sólo ocupa sitio la que usa algún documento' })),
  { fichero: 'src/core/documentos/tamanoDelLogo.ts', de: '    exigirImagenLegible(logo); // SCRUM-2196\n', a: '', cae: 'SCRUM-1921b · un logo que no se puede leer no sale, y el papel sí' },
  { fichero: 'src/modules/jobs/infra/albaranPdf.service.ts', de: '  doc.x = deLogo.xTexto; //', a: '  //', cae: 'SCRUM-1921b · 🔴 una línea larga a la derecha se parte antes que meterse debajo del logo' },
  { fichero: 'src/lib/invoicing.ts', de: ', logoTamano: tamanoDelLogoEnDocumento(inv.merchant, inv.createdAt)', a: '', cae: 'SCRUM-1921b · 🔴 la factura emitida sale con el tamaño de su día, y la que ya tiene PDF no cambia nunca' },
  { fichero: 'src/modules/system/merchantAdmin.ts', de: '    if ((ultima?.tamano ?? LOGO_TAMANO.normal) === tamano) return;\n', a: '', cae: 'SCRUM-1921b · 🔴 cada elección se apunta con su fecha, y sólo ocupa sitio la que usa algún documento' },
  { fichero: 'src/core/documentos/tamanoDelLogo.ts', de: 'v <= LOGO_TAMANO.maximo ? v', a: 'v ? v', cae: 'SCRUM-1921b · con qué tamaño se pinta cada documento' },
  { fichero: 'src/core/validation/schemas.ts', de: '.max(LOGO_TAMANO.maximo)', a: '', cae: 'SCRUM-1921b · con qué tamaño se pinta cada documento' },
  { fichero: 'src/modules/invoicing/infra/pdf/pdf.service.ts', de: 'CAJA_DEL_LOGO.factura, M', a: 'CAJA_DEL_LOGO.documento, M', cae: 'SCRUM-1921b · 🔴 el logo no tapa ningún dato, ni se deforma, en ningún documento ni tamaño' },
  { fichero: 'public/dashboard/js/settingsView.js', de: 'factura: [120, 44] };', a: 'factura: [110, 40] };', cae: 'SCRUM-1921b · 🔴 la hoja de Ajustes enseña cada tamaño donde lo pone el PDF' },
  { fichero: 'public/dashboard/js/settingsView.js', de: '      logoDocHoja.style.setProperty("--logo-escala", String(logoTamano / 100));\n', a: '', cae: 'SCRUM-1921b · 🔴 la hoja de Ajustes enseña cada tamaño donde lo pone el PDF' },
  { fichero: 'public/dashboard/css/styles.css', de: 'transform: scale(var(--logo-escala, 1)); transform-origin: left top;', a: 'transform-origin: left top;', cae: 'SCRUM-1921b · 🔴 la hoja de Ajustes enseña cada tamaño donde lo pone el PDF' },
  { fichero: 'public/dashboard/js/settingsView.js', de: 'logoTamanoReloj = setTimeout(guardarTamano, LOGO_PAUSA_MS);', a: 'guardarTamano();', cae: 'SCRUM-1921b · 🔴 arrastrar mueve la hoja sin guardar; al soltar se guarda una vez, y manda lo último' },
  { fichero: 'public/dashboard/js/settingsView.js', de: 'if (logoTamanoGuardando || logoTamanoPedido === logoTamanoGuardado) return;', a: 'if (logoTamanoPedido === logoTamanoGuardado) return;', cae: 'SCRUM-1921b · 🔴 arrastrar mueve la hoja sin guardar; al soltar se guarda una vez, y manda lo último' },
  { fichero: 'public/dashboard/js/settingsView.js', de: 'logoTamano === t && fLogoUrl.input.value === logoGuardado', a: 'logoTamano === t', cae: 'SCRUM-1921b · 🔴 arrastrar mueve la hoja sin guardar; al soltar se guarda una vez, y manda lo último' },
  { fichero: 'public/dashboard/js/settingsView.js', de: '} while (logoTamanoPedido !== t);', a: '} while (false);', cae: 'SCRUM-1921b · 🔴 arrastrar mueve la hoja sin guardar; al soltar se guarda una vez, y manda lo último' },
  { fichero: 'public/dashboard/js/settingsView.js', de: '          if (logoTamano === t) ponerTamano(logoTamanoGuardado);\n', a: '', cae: 'SCRUM-1921b · 🔴 si guardar falla, se dice y la barra vuelve a lo guardado' },
  { fichero: 'public/dashboard/js/settingsView.js', de: '          if (logoTamanoPedido !== t) continue;\n', a: '', cae: 'SCRUM-1921b · 🔴 si guardar falla, se dice y la barra vuelve a lo guardado' },
];

const espera = () => new Promise((r) => setTimeout(r, 5));
const AT = new Date('2026-12-01T10:00:00.000Z');
const LINEAS = [{ concept: 'Trabajo de ejemplo', qty: 1, price: 100, tax: 0.21 }, { concept: 'Material de ejemplo', qty: 2, price: 25, tax: 0.21 }];
const NEGOCIO = { name: 'Tu empresa', legalName: null, taxId: 'B00000000', address: 'Calle de Ejemplo, 1', phone: null, email: null, whatsappPhone: null };
let n = 192110000;

/** Los cuatro documentos con el generador de verdad. `extra` va en el negocio: { logoUrl, logoTamano }. */
const DOCUMENTOS = {
  presupuesto: (extra) => generateQuotePdf({
    quoteId: ++n, quoteNumber: 1, merchant: { ...NEGOCIO, ...extra }, customer: { name: 'Cliente de ejemplo' }, currency: 'EUR', total: '181.50',
    lines: LINEAS, country: 'ES', validez: 'Válido hasta el 31 de diciembre de 2026',
  }),
  factura: (extra) => generateInvoicePdf({
    number: `EJEMPLO-${++n}`, invoiceId: n, merchantId: n, merchant: { ...NEGOCIO, ...extra }, customer: { name: 'Cliente de ejemplo' }, currency: 'EUR',
    total: '181.50', qrData: '', createdAt: AT, type: 'F1', zona: 'Europe/Madrid', lines: LINEAS, docFooterText: null, dueDate: null, payMethods: null,
  }),
  albaran: ({ numeroLargo, ...extra }) => generateAlbaranPdf({
    merchantId: n, numero: numeroLargo ?? `ALB-${++n}`, fecha: AT, emisionAt: AT, version: 1, modoValoracion: 'SIN_VALORAR', signatureData: null, firmadoAt: null,
    merchant: { address: 'Calle de Ejemplo, 1', whatsappPhone: null, ...extra }, customer: { taxId: null }, emisor: 'Tu empresa', emisorNif: 'B00000000',
    cliente: 'Cliente de ejemplo', obra: null, referenciaTrabajo: null, lineas: [{ concepto: 'Revisión', cantidad: 1, unidad: 'ud' }], totales: null,
    notas: null, firmadoPorNombre: null, firmadoPorCalidad: null, evidencia: null,
  }),
  parte: (extra) => generatePartePdf({
    numero: 'PT-2026-021', titulo: null, fecha: AT, estado: 'borrador', zona: 'Europe/Madrid',
    emisor: { nombre: 'Tu empresa', nif: 'B00000000', direccion: 'Calle de Ejemplo, 1', telefono: null, ...extra }, cliente: { nombre: 'Cliente de ejemplo', nif: null },
    obra: null, referencia: null, tipo: null, tecnicos: [], entrada: null, salida: null, desplazamientos: null, kilometros: null, lineas: [], notas: null,
    tiempo: null, fotos: [], firmas: { cliente: null, tecnico: null }, contenidoHash: null,
  }),
};
async function pintar(tipo, extra) {
  const r = await posicionesAlPintar(() => DOCUMENTOS[tipo](extra));
  assert.ok(r.textos.length > 8, `🔴 CIEGO: del PDF de ${tipo} sólo leo ${r.textos.length} textos`);
  return r;
}
const PASOS = Array.from({ length: (LOGO_TAMANO.maximo - LOGO_TAMANO.minimo) / LOGO_TAMANO.paso + 1 }, (_, i) => LOGO_TAMANO.minimo + i * LOGO_TAMANO.paso);
const cajaDe = (tipo) => CAJA_DEL_LOGO[tipo === 'factura' ? 'factura' : 'documento'];
const LOGOS = { 'muy ancho': [1200, 60], ancho: [900, 300], cuadrado: [500, 500], 'muy alto': [60, 900], pequeño: [40, 20] };
const palabras = (r) => r.textos.map((t) => t.texto).join(' ').replace(/\d{9,}/g, '#').split(/\s+/).join(' ');

test('SCRUM-1921b · 100 es lo de siempre: sin dato y con 100 sale el mismo papel', async () => {
  const cajas = { presupuesto: [110, 40], factura: [120, 44], albaran: [110, 40], parte: [110, 40] };
  for (const tipo of Object.keys(DOCUMENTOS)) for (const [w, h] of Object.values(LOGOS)) {
    const logoUrl = pngLiso(w, h);
    const sin = await pintar(tipo, { logoUrl });
    const con = await pintar(tipo, { logoUrl, logoTamano: 100 });
    const papel = (r) => [r.imagenes, r.rayas, r.textos.map((t) => [t.texto.replace(/\d{9,}/g, '#'), /\d{9,}/.test(t.texto) ? 0 : t.x, t.base, t.cuerpo])];
    assert.deepEqual(papel(con), papel(sin), `🔴 ${tipo}: 100 mueve algo`);
    // SCRUM-1921d · el alto manda: con `height`, pdfkit no mira `fit`.
    assert.ok(Math.abs(sin.imagenes[0].alto - cajas[tipo][1]) < 0.01, `🔴 ${tipo}: el logo normal ya no mide ${cajas[tipo][1]} pt de alto`);
  }
});

test('SCRUM-1921b · 🔴 el logo no tapa ningún dato, ni se deforma, en ningún documento ni tamaño', async () => {
  // SCRUM-1921d · con el tope y sin él: lo cerrado antes de que hubiera tope se sigue pintando como entonces.
  for (const logoConTope of [false, true]) for (const tipo of Object.keys(DOCUMENTOS)) for (const [nombre, [w, h]] of Object.entries(LOGOS)) {
    const logoUrl = pngLiso(w, h);
    const normal = await pintar(tipo, { logoUrl, logoConTope });
    const al100 = normal.imagenes[0].ancho;
    const techo = Math.max(TOPE_DEL_LOGO[tipo], al100);
    assert.equal(PASOS.length, 17, '🔴 CIEGO: no recorro todos los pasos de la barra');
    let anterior = 0;
    for (const tamano of PASOS) {
      if (!logoConTope && tamano === 100) continue; // el de siempre sí tapa si es muy ancho: es lo que arregla el tope
      const que = `${tipo}, logo ${nombre}, ${tamano}, ${logoConTope ? 'con' : 'sin'} tope`;
      const r = tamano === 100 ? normal : await pintar(tipo, { logoUrl, logoTamano: tamano, logoConTope });
      const [i] = r.imagenes;
      assert.ok(i, `🔴 ${que}: no sale el logo`);
      assert.ok(Math.abs(i.ancho / i.alto - w / h) < 0.01, `🔴 ${que}: deformado`);
      const k = logoConTope ? Math.min(al100 * tamano / 100, techo) / w : Math.min(cajaDe(tipo)[0] / w, cajaDe(tipo)[1] / h) * tamano / 100;
      assert.ok(Math.abs(i.ancho - w * k) < 0.01, `🔴 ${que}: mide ${i.ancho} pt y tocaban ${w * k}`);
      assert.ok(i.ancho > anterior || (logoConTope && Math.abs(i.ancho - techo) < 0.01), `🔴 ${que}: no crece al mover la barra`);
      assert.ok(i.ancho <= (logoConTope ? techo : 180) + 0.01 && i.alto <= 70.01, `🔴 ${que}: pasa de lo medido`);
      anterior = i.ancho;
      for (const t of r.textos.filter((x) => x.pagina === i.pagina)) {
        const pisa = t.x < i.x + i.ancho && t.x + t.ancho > i.x && t.arriba < i.y + i.alto && t.abajo > i.y;
        assert.ok(!pisa, `🔴 ${que}: el logo tapa «${t.texto}»`);
        assert.ok(t.x >= 49.9 && t.x + t.ancho <= 595.28 - 49.9 + 16, `🔴 ${que}: «${t.texto}» se sale del papel`);
      }
      assert.equal(palabras(r), palabras(normal), `🔴 ${que}: ya no dice lo mismo que al 100`);
      // Lo de debajo de la cabecera sigue pegado al margen izquierdo.
      const emisor = r.textos.find((t) => /Tu empresa/.test(t.texto));
      assert.equal(emisor.x, normal.textos.find((t) => /Tu empresa/.test(t.texto)).x, `🔴 ${que}: el emisor se ha corrido a la derecha`);
    }
  }
});

test('SCRUM-1921b · 🔴 una línea larga a la derecha se parte antes que meterse debajo del logo', async () => {
  const validez = 'Válido hasta el 30 de septiembre de 2026, salvo que cambie el precio del material';
  const r = await posicionesAlPintar(() => generateQuotePdf({
    quoteId: ++n, quoteNumber: 1, merchant: { ...NEGOCIO, logoUrl: pngLiso(900, 300), logoTamano: 150 }, customer: { name: 'Cliente de ejemplo' },
    currency: 'EUR', total: '181.50', lines: LINEAS, country: 'ES', validez,
  }));
  assert.ok(palabras(r).includes(validez), '🔴 la línea larga no sale entera');
  const largo = await pintar('albaran', { logoUrl: pngLiso(900, 300), logoTamano: 150, numeroLargo: 'ALB-2026-0001-REFORMA-DEL-LOCAL-DE-LA-PLAZA-MAYOR-NUMERO-CUATRO' });
  for (const { imagenes: [i], textos } of [r, largo]) for (const t of textos) assert.ok(!(t.x < i.x + i.ancho && t.arriba < i.y + i.alto && t.abajo > i.y), `🔴 «${t.texto}» se mete debajo del logo`);
});

test('SCRUM-1921b · un logo que no se puede leer no sale, y el papel sí', async () => {
  const { imagenes } = await import('./_imagenes-de-prueba.mjs');
  for (const mala of Object.values(imagenes.ilegibles)) for (const tipo of Object.keys(DOCUMENTOS)) {
    const r = await pintar(tipo, { logoUrl: `data:image/png;base64,${mala.toString('base64')}`, logoTamano: 150 });
    assert.equal(r.imagenes.length, 0, `🔴 ${tipo}: se intenta pintar un logo ilegible`);
  }
});

test('SCRUM-1921b · sin logo, el tamaño no cambia el papel', async () => {
  for (const tipo of Object.keys(DOCUMENTOS)) {
    const base = (r) => r.textos.map((t) => t.base);
    assert.deepEqual(base(await pintar(tipo, { logoUrl: null, logoTamano: 150 })), base(await pintar(tipo, { logoUrl: null })), `🔴 ${tipo}`);
  }
});

test('SCRUM-1921b · con qué tamaño se pinta cada documento', () => {
  const h = [{ desde: '2026-12-10T10:00:00.000Z', tamano: 150 }, { desde: '2026-12-12T10:00:00.000Z', tamano: 70 }];
  const elegido = { logoTamano: 70, logoTamanoHistorial: h };
  const el = (dia) => new Date(`2026-12-${dia}T10:00:00Z`);
  assert.equal(tamanoDelLogoEnDocumento(elegido, null), 70, 'abierto: lo elegido hoy');
  assert.equal(tamanoDelLogoEnDocumento(elegido, el('09')), 100, 'cerrado antes de la primera elección');
  assert.equal(tamanoDelLogoEnDocumento(elegido, el('10')), 150, 'en el mismo instante');
  assert.equal(tamanoDelLogoEnDocumento(elegido, el('11')), 150, 'entre las dos: la que regía');
  assert.equal(tamanoDelLogoEnDocumento(elegido, el('13')), 70, 'después de la última');
  assert.equal(tamanoDelLogoEnDocumento({ logoTamanoHistorial: [...h].reverse() }, el('11')), 150, 'desordenado, también');
  for (const roto of [undefined, null, 'x', 7, {}, { length: 2 }, [], [null], [7], [{}], [{ desde: 'ayer', tamano: 150 }], [{ desde: h[0].desde, tamano: 999 }], [{ desde: h[0].desde, tamano: '150' }], [{ desde: 5, tamano: 150 }]]) {
    assert.equal(tamanoDelLogoEnDocumento({ logoTamano: 150, logoTamanoHistorial: roto }, AT), 100, `🔴 historial ilegible: ${JSON.stringify(roto)}`);
  }
  assert.deepEqual(leerHistorialDelLogo([{ desde: 'ayer', tamano: 150 }, ...h]), h, '🔴 una entrada rota se lleva por delante a las buenas');
  assert.equal(tamanoDelLogoEnDocumento(elegido, new Date('nunca')), 100);
  for (const v of [undefined, null, '', 'grande', '150', 0, 69, 151, 1000, 120.5, NaN]) assert.equal(tamanoDelLogoEnDocumento({ logoTamano: v }, null), 100);
  assert.equal(tamanoDelLogoEnDocumento(null, null), 100);
  const entra = (v) => merchantProfileUpdateSchema.safeParse({ logoTamano: v });
  for (const v of [70, 100, 115, 150]) assert.equal(entra(v).data?.logoTamano, v, '🔴 el servidor tira el tamaño');
  for (const v of [69, 151, 120.5, '120', null, -100]) assert.equal(entra(v).success, false, `🔴 entra un tamaño que no vale: ${v}`);
});

/** Una base de mentira con UNA factura. Comercio no español: el portón deja salir el papel sin VeriFactu. */
function baseConFactura(negocio, createdAt) {
  n += 1;
  const fila = {
    id: n, number: `T1921-${n}`, merchantId: 7, customerId: 1, lines: LINEAS, total: { toString: () => '181.50' }, currency: 'EUR', createdAt,
    pdfUrl: 'PENDING_PDF', qrData: '', vfHash: null, vfEstado: null, type: 'F1', stageLabel: null, rectifies: null, pdfSha256: null,
  };
  return {
    fila,
    invoice: {
      findUnique: async () => ({ ...fila, merchant: { ...negocio }, customer: { id: 1, name: 'Cliente de ejemplo', email: null, phone: null } }),
      update: async (a) => Object.assign(fila, a.data),
    },
  };
}

test('SCRUM-1921b · 🔴 la factura emitida sale con el tamaño de su día, y la que ya tiene PDF no cambia nunca', async () => {
  const negocio = { ...NEGOCIO, id: 7, country: 'PT', timezone: 'Europe/Lisbon', logoUrl: pngLiso(900, 300), logoTamano: 150, logoTamanoHistorial: [{ desde: '2026-12-10T10:00:00.000Z', tamano: 150 }] };
  const emitir = async (base) => {
    let salida;
    const r = await posicionesAlPintar(async () => { salida = await ensureInvoicePdf(base.fila.id, base); });
    return { logo: r.imagenes[0], bytes: fs.readFileSync(salida.diskPath) };
  };
  const antes = await emitir(baseConFactura(negocio, new Date('2026-12-09T10:00:00Z')));
  assert.equal(antes.logo.alto.toFixed(1), '44.0', '🔴 emitida antes de elegir: tenía que salir al 100 (132 × 44 pt)');
  const base = baseConFactura(negocio, new Date('2026-12-11T10:00:00Z'));
  const despues = await emitir(base);
  assert.equal(despues.logo.alto.toFixed(1), '60.0', '🔴 emitida después de elegir: tenía que salir al 150 (180 × 60 pt)');
  Object.assign(negocio, { logoTamano: 70, logoTamanoHistorial: [...negocio.logoTamanoHistorial, { desde: '2026-12-12T10:00:00.000Z', tamano: 70 }] });
  // Una del mismo día cuyo PDF aún no se había guardado: sale con el de su día, no con el de hoy.
  assert.equal((await emitir(baseConFactura(negocio, new Date('2026-12-11T10:00:00Z')))).logo.alto.toFixed(1), '60.0', '🔴 no conserva el tamaño del día en que se emitió');
  const otraVez = await emitir(base);
  assert.equal(otraVez.logo, undefined, '🔴 se ha vuelto a pintar una factura que ya tenía su PDF');
  assert.ok(otraVez.bytes.equals(despues.bytes), '🔴 el PDF de una factura emitida ha cambiado');
});

/** Una base de mentira con el negocio y lo que se va cerrando. `cerrados[tabla]` son fechas. */
async function conNegocio(fila, extra, hacer) {
  const cerrados = { invoice: [], quote: [], albaran: [], parteTrabajo: [] };
  const campo = { invoice: 'createdAt', quote: 'acceptedAt', albaran: 'firmadoAt', parteTrabajo: 'firmadoAt' };
  const dobles = { merchant: { findUnique: async ({ select } = {}) => (select ? Object.fromEntries(Object.keys(select).map((k) => [k, fila[k] ?? null])) : { ...fila }), update: async (a) => ({ ...Object.assign(fila, a.data) }) } };
  for (const t of Object.keys(cerrados)) {
    dobles[t] = { findFirst: async ({ where }) => {
      assert.equal(where.merchantId, fila.id, '🔴 mira los documentos de otro negocio');
      return cerrados[t].some((d) => d >= where[campo[t]].gte) ? { id: 1 } : null;
    } };
  }
  for (const [t, d] of Object.entries(extra)) dobles[t] = { ...dobles[t], ...d };
  const antes = [];
  const poner = (o, k, value) => { antes.push([o, k, o[k]]); Object.defineProperty(o, k, { value, configurable: true, writable: true }); };
  for (const [t, d] of Object.entries(dobles)) for (const [k, f] of Object.entries(d)) poner(prisma[t], k, f);
  poner(prisma, '$transaction', async (f) => f(prisma));
  try { await hacer(cerrados); } finally { for (const [o, k, v] of antes.reverse()) Object.defineProperty(o, k, { value: v, configurable: true, writable: true }); }
}
const elegir = async (id, t) => { await espera(); await updateMerchantProfile(id, { logoTamano: t }); await espera(); };

test('SCRUM-1921b · 🔴 cada elección se apunta con su fecha, y sólo ocupa sitio la que usa algún documento', async () => {
  const fila = { id: 9921, logoTamano: null, logoTamanoHistorial: null };
  const tamanos = () => (fila.logoTamanoHistorial ?? []).map((e) => e.tamano);
  await conNegocio(fila, {}, async (cerrados) => {
    await elegir(9921, 100);
    assert.equal(fila.logoTamanoHistorial, null, '🔴 elegir el de siempre apunta algo');
    await elegir(9921, 150);
    assert.deepEqual([fila.logoTamano, tamanos()], [150, [150]]);
    const primera = fila.logoTamanoHistorial[0].desde;
    await elegir(9921, 150);
    assert.deepEqual(fila.logoTamanoHistorial, [{ desde: primera, tamano: 150 }], '🔴 guardar otra vez lo mismo mueve la fecha');
    // Nadie ha usado el 150: cada elección ocupa el sitio de la anterior, y volver al de siempre no deja nada.
    for (const t of [140, 130, 120]) await elegir(9921, t);
    assert.deepEqual(tamanos(), [120], '🔴 se amontonan elecciones que no usa ningún documento');
    await elegir(9921, 100);
    assert.deepEqual([fila.logoTamano, tamanos()], [100, []]);
    // Con un documento en medio, sea cual sea, la elección se queda.
    let van = [];
    for (const [tabla, t] of [
      ['invoice', 150],
      ['quote', 140],
      ['albaran', 130],
      ['parteTrabajo', 120],
    ]) {
      await elegir(9921, t); cerrados[tabla].push(new Date()); van.push(t);
      await elegir(9921, 70); await elegir(9921, 80);
      assert.deepEqual(tamanos(), [...van, 80], `🔴 con un documento de ${tabla} en medio, se pierde el tamaño que llevaba`);
    }
  });
  let h = [];
  for (let i = 0; i < MAXIMO_DE_ELECCIONES + 20; i++) h = anotarTamanoDelLogo(h, i % 2 ? 70 : 150, new Date(1.8e12 + i * 1000), true);
  assert.equal(h.length, MAXIMO_DE_ELECCIONES, '🔴 el historial crece sin fin');
  assert.equal(Date.parse(h.at(-1).desde), 1.8e12 + (MAXIMO_DE_ELECCIONES + 19) * 1000, '🔴 el tope se lleva la última y no la más antigua');
});

test('SCRUM-1921b · 🔴 firmado al 150, luego 70, luego 120: el firmado sigue al 150 en presupuesto, albarán y parte', async () => {
  // Un logo cuadrado mide lo mismo con tope y sin él: esta prueba no depende de en qué día se corre (SCRUM-1921d).
  const fila = { ...NEGOCIO, id: 9922, country: 'ES', timezone: 'Europe/Madrid', logoUrl: pngLiso(500, 500), logoTamano: null, logoTamanoHistorial: null };
  const cliente = { id: 1, merchantId: 9922, name: 'Cliente de ejemplo', taxId: null };
  const docs = {
    quote: { id: 31, merchantId: 9922, customerId: 1, quoteNumber: 1, total: '121', currency: 'EUR', lines: LINEAS, status: 'sent', acceptedAt: null, createdAt: AT },
    albaran: { id: ++n, merchantId: 9922, jobId: 1, numero: 'ALB-1', fecha: AT, createdAt: AT, version: 1, modoValoracion: 'SIN_VALORAR', lineas: [{ concepto: 'Revisión', cantidad: 1, unidad: 'ud' }], signatureUrl: null, evidenciaFirma: null, estado: 'emitido', firmadoAt: null, pdfUrl: null },
    parteTrabajo: { id: 33, merchantId: 9922, numero: 'PT-1', titulo: null, fecha: AT, estado: 'pendiente_firma', lineas: [], tecnicosIds: [], fotos: [], firmadoAt: null, createdAt: AT },
  };
  const una = (t) => ({ findFirst: async (a) => (a.where.id != null ? { ...docs[t] } : cerradas[t](a)), findUnique: async () => ({ ...docs[t] }), update: async (a) => ({ ...Object.assign(docs[t], a.data) }) });
  const cerradas = {
    quote: (a) => (docs.quote.acceptedAt >= a.where.acceptedAt.gte && docs.quote.acceptedAt ? { id: 1 } : null),
    albaran: (a) => (docs.albaran.firmadoAt && docs.albaran.firmadoAt >= a.where.firmadoAt.gte ? { id: 1 } : null),
    parteTrabajo: (a) => (docs.parteTrabajo.firmadoAt && docs.parteTrabajo.firmadoAt >= a.where.firmadoAt.gte ? { id: 1 } : null),
  };
  const nada = { findFirst: async () => null, findUnique: async () => null, findMany: async () => [] };
  const extra = { quote: una('quote'), albaran: una('albaran'), parteTrabajo: una('parteTrabajo'), job: { ...nada, findFirst: async () => ({ id: 1, customerId: 1, direccion: null, titulo: null, quoteId: null }) }, customer: { findFirst: async () => cliente, findUnique: async () => cliente }, teamMember: nada, attachment: nada, parteTramo: nada };
  const app = express();
  app.use((q, _r, sigue) => { Object.assign(q, reqDeSesion({ rol: 'admin', merchantId: 9922 })); sigue(); });
  app.use('/partes', partesRouter);
  const srv = app.listen(0, '127.0.0.1');
  await new Promise((ok) => srv.once('listening', ok));
  // `node:http` sin pool, y no `fetch`, sobre el servidor propio (SCRUM-560).
  const pedir = (ruta) => new Promise((ok, mal) => http.get({ host: '127.0.0.1', port: srv.address().port, path: ruta, agent: false }, (res) => {
    let cuerpo = '';
    res.setEncoding('latin1');
    res.on('data', (t) => { cuerpo += t; });
    res.on('end', () => ok({ status: res.statusCode, cuerpo }));
  }).on('error', mal));
  const altos = async () => {
    const alto = async (f) => (await posicionesAlPintar(f)).imagenes[0]?.alto.toFixed(1);
    return {
      presupuesto: await alto(() => generateQuotePdf(paramsDePresupuestoParaPdf({ quote: docs.quote, merchant: fila, customer: cliente, fotos: [] }))),
      albaran: await alto(() => ensureAlbaranPdf(docs.albaran.id, true)),
      parte: await alto(async () => { const r = await pedir('/partes/33/pdf'); assert.equal(r.status, 200, `🔴 CIEGO: el parte no sale: ${r.cuerpo.slice(0, 200)}`); }),
    };
  };
  const todos3 = (v) => ({ presupuesto: v, albaran: v, parte: v });
  try {
    await conNegocio(fila, extra, async () => {
      await elegir(9922, 150);
      Object.assign(docs.quote, { status: 'accepted', acceptedAt: new Date() });
      Object.assign(docs.albaran, { estado: 'firmado', firmadoAt: new Date() });
      Object.assign(docs.parteTrabajo, { estado: 'firmado', firmadoAt: new Date() });
      assert.deepEqual(await altos(), todos3('60.0'), 'recién firmados, al 150');
      await elegir(9922, 70);
      assert.deepEqual(await altos(), todos3('60.0'), '🔴 al elegir 70, lo firmado al 150 cambia');
      await elegir(9922, 120);
      assert.deepEqual(await altos(), todos3('60.0'), '🔴 al elegir 120, lo firmado al 150 cambia');
      assert.deepEqual(fila.logoTamanoHistorial.map((e) => e.tamano), [150, 120], 'el 70 no lo usó nadie');
      Object.assign(docs.quote, { status: 'sent', acceptedAt: null });
      docs.albaran.firmadoAt = null; docs.parteTrabajo.firmadoAt = null;
      assert.deepEqual(await altos(), todos3('48.0'), 'sin firmar: el de hoy');
    });
  } finally { srv.close(); }
});

/** `guardar(cuerpo)` hace de servidor cuando se guarda: lo que devuelva o lance es lo que ve la pantalla. */
async function montar(negocio, guardar = () => ({})) {
  const mandado = [];
  const banco = cargarDashboard(RAIZ, {
    datos: (url, o) => {
      if (o && o.method && o.method !== 'GET') { const cuerpo = JSON.parse(o.body); mandado.push(cuerpo); return guardar(cuerpo); }
      return /\/admin\/(merchant|me)\b/.test(String(url)) ? { country: 'ES', name: 'Taller Ruiz', ...negocio } : [];
    },
  });
  banco.ctx.window.appDocumentoSuelto = 'factura';
  const r = await pintarVista(banco, 'renderSettingsView');
  assert.equal(r.error, null, `🔴 SUELO: Ajustes no monta (${r.error && r.error.message})`);
  const nodos = () => todos(r.contenedor);
  const clase = (c) => nodos().find((x) => String((x.getAttribute && x.getAttribute('class')) || x.className || '').split(/\s+/).includes(c));
  const v = { banco, mandado, nodos, clase, escala: null };
  // El banco no guarda variables de CSS: se escucha la que pone la hoja.
  clase('logo-doc__hoja').style.setProperty = (k, x) => { if (k === '--logo-escala') v.escala = Number(x); };
  nodos().find((x) => x.tagName === 'BUTTON' && x.getAttribute('data-hoja') === 'presupuesto').disparar('click'); // que la repita
  for (let i = 0; i < 5; i++) await espera();
  v.barra = nodos().find((x) => x.tagName === 'INPUT' && x.type === 'range');
  assert.ok(v.barra, '🔴 no hay barra del tamaño');
  v.volver = nodos().find((x) => x.getAttribute && x.getAttribute('data-logo') === 'volver');
  v.estado = () => v.barra.parentNode.children.find((x) => x.getAttribute('role') === 'status').textContent;
  v.arrastrar = (t) => { v.barra.value = String(t); v.barra.disparar('input'); };
  v.soltar = (t) => { v.arrastrar(t); v.barra.disparar('change'); };
  v.pausa = () => new Promise((ok) => setTimeout(ok, 620));
  return v;
}
const FICHA = { legalName: 'Ruiz SL', taxId: 'B00000000', address: 'Calle de Ejemplo, 1', whatsappPhone: '34000000001', logoUrl: pngLiso(300, 100) };

test('SCRUM-1921b · 🔴 la hoja de Ajustes enseña cada tamaño donde lo pone el PDF', async () => {
  const css = fs.readFileSync(path.join(RAIZ, 'public/dashboard/css/styles.css'), 'utf8');
  assert.match(css, /\.logo-doc__hoja \.logo-doc__caja \{ transform: scale\(var\(--logo-escala, 1\)\); transform-origin: left top; \}/, '🔴 la caja del logo no sigue a la barra');
  for (const [w, h] of Object.values(LOGOS)) {
    const logoUrl = pngLiso(w, h);
    const v = await montar({ logoUrl });
    Object.assign(v.clase('logo-doc__img'), { naturalWidth: w, naturalHeight: h });
    for (const tamano of [70, 85, 100, 115, 130, 150]) {
      v.arrastrar(tamano);
      assert.equal(v.escala, tamano / 100, `🔴 la hoja no coge el ${tamano}`);
      for (const tipo of ['presupuesto', 'factura']) {
        v.nodos().find((x) => x.tagName === 'BUTTON' && x.getAttribute('data-hoja') === tipo).disparar('click');
        const pdf = await posicionesAlPintar(() => (tipo === 'presupuesto'
          ? generateQuotePdf({ quoteId: ++n, quoteNumber: 1, merchant: { ...NEGOCIO, logoUrl, logoTamano: tamano, logoConTope: true }, customer: { name: 'Cliente de ejemplo' }, currency: 'EUR', total: '181.50', lines: LINEAS, country: 'ES' })
          : DOCUMENTOS.factura({ logoUrl, logoTamano: tamano, logoConTope: true })));
        for (const t of ['Emisor: Tu empresa', 'Cliente: Cliente de ejemplo', 'Material de ejemplo']) {
          const enPantalla = Number(v.nodos().find((x) => x.getAttribute && x.getAttribute('font-size') && x.textContent === t).getAttribute('y'));
          const enPdf = pdf.textos.find((x) => x.texto === t)?.base;
          assert.ok(Math.abs(enPantalla - enPdf) <= 1, `🔴 ${tipo} al ${tamano}, ${w}×${h}: «${t}» en ${enPantalla} y el PDF en ${enPdf}`);
        }
      }
    }
  }
});

test('SCRUM-1921b · 🔴 la barra: con nombre, los límites del servidor, y sale lo guardado', async () => {
  const v = await montar({ ...FICHA, logoTamano: 130 });
  assert.deepEqual([v.barra.min, v.barra.max, v.barra.step].map(Number), [LOGO_TAMANO.minimo, LOGO_TAMANO.maximo, LOGO_TAMANO.paso], '🔴 la barra no tiene los límites del servidor');
  const rotulo = v.nodos().find((x) => x.tagName === 'LABEL' && (x.htmlFor || x.getAttribute('for')) === v.barra.id);
  assert.equal(rotulo?.textContent, 'Tamaño del logo', '🔴 la barra no tiene nombre');
  assert.deepEqual([v.barra.value, v.barra.getAttribute('aria-valuetext'), v.escala], ['130', '130 %', 1.3], '🔴 no sale lo guardado');
  assert.equal(v.volver.hidden, false);
  const css = fs.readFileSync(path.join(RAIZ, 'public/dashboard/css/styles.css'), 'utf8');
  assert.match(css, /\.field \.logo-doc__barra \{[^}]*height: 44px[^}]*padding: 0;/, '🔴 la barra no da 44 px de toque');
  const deHoy = await montar(FICHA);
  assert.deepEqual([deHoy.barra.value, deHoy.escala, deHoy.volver.hidden], ['100', 1, true], '🔴 sin dato no sale el de siempre');
});

test('SCRUM-1921b · 🔴 arrastrar mueve la hoja sin guardar; al soltar se guarda una vez, y manda lo último', async () => {
  const pendientes = [];
  const v = await montar({ ...FICHA, logoTamano: 100 }, () => new Promise((ok) => pendientes.push(ok)));
  for (const t of [105, 110, 115, 120]) v.arrastrar(t);
  assert.equal(v.escala, 1.2, '🔴 la hoja no sigue a la barra');
  await v.pausa();
  assert.deepEqual(v.mandado, [], '🔴 guarda sin soltar');
  for (const t of [125, 130, 135]) v.soltar(t); // con las flechas del teclado, cada pulsación suelta
  await v.pausa();
  assert.deepEqual(v.mandado, [{ logoTamano: 135 }], '🔴 no se guarda UNA vez, o viaja algo más que el tamaño');
  // Se mueve dos veces mientras el primero no ha contestado: no se cruzan, y el último manda.
  v.soltar(80); await v.pausa();
  v.soltar(90); await v.pausa();
  assert.equal(v.mandado.length, 1, '🔴 dos guardados a la vez');
  pendientes[0]({}); await espera(); await espera();
  assert.deepEqual(v.mandado.slice(1), [{ logoTamano: 90 }], '🔴 no se guarda lo último');
  assert.equal(v.estado(), '', '🔴 dice «Guardado» con otro guardado en marcha');
  pendientes[1]({}); await espera(); await espera();
  assert.equal(v.estado(), '✓ Guardado.');
  assert.equal(v.barra.value, '90');
  // Con un logo recién elegido y sin guardar, no se dice «Guardado» encima de «Todavía no está guardado».
  const logo = v.nodos().find((x) => x.tagName === 'INPUT' && x.value === FICHA.logoUrl);
  logo.value = pngLiso(200, 100);
  v.soltar(95); await v.pausa(); pendientes[2]({}); await espera(); await espera();
  assert.equal(v.estado(), '', '🔴 dice «Guardado» con el logo sin guardar');
  logo.value = FICHA.logoUrl;
  // Volver al tamaño normal: sin esperar.
  v.volver.disparar('click'); await espera();
  assert.deepEqual(v.mandado.slice(3), [{ logoTamano: 100 }]);
  assert.deepEqual([v.barra.value, v.escala, v.volver.hidden], ['100', 1, true]);
  pendientes[3]({}); await espera();
  // Salir de la barra antes de la pausa no pierde lo elegido.
  v.soltar(110); v.barra.disparar('blur'); await espera();
  assert.deepEqual(v.mandado.slice(4), [{ logoTamano: 110 }], '🔴 al salir de la barra se pierde lo elegido');
});

test('SCRUM-1921b · 🔴 si guardar falla, se dice y la barra vuelve a lo guardado', async () => {
  const fallan = [];
  const v = await montar({ ...FICHA, logoTamano: 120 }, () => new Promise((_, mal) => fallan.push(() => mal(new Error('sin red')))));
  v.soltar(140); await v.pausa();
  assert.equal(fallan.length, 1, '🔴 CIEGO: no se ha intentado guardar');
  fallan[0](); await espera(); await espera();
  assert.equal(v.estado(), 'No se pudo guardar. Inténtalo de nuevo.', '🔴 falla y no lo dice');
  assert.deepEqual([v.barra.value, v.escala], ['120', 1.2], '🔴 la barra se queda en lo que no se guardó');
  // Falla uno viejo con otro ya pedido: se intenta el nuevo, no se vuelve atrás.
  v.soltar(140); await v.pausa(); v.soltar(75); await v.pausa();
  fallan[1](); await espera(); await espera();
  assert.deepEqual(v.mandado.at(-1), { logoTamano: 75 }, '🔴 el fallo de uno viejo se come lo último');
  assert.equal(v.barra.value, '75');
});

test('SCRUM-1921b · 🔴 «Guardar cambios» no toca el tamaño, y sin logo no hay barra', async () => {
  const v = await montar({ ...FICHA, logoTamano: 120 });
  v.nodos().find((x) => x.tagName === 'FORM').disparar('submit');
  for (let i = 0; i < 10; i++) await espera();
  const cuerpo = v.mandado.find((m) => 'logoUrl' in m);
  assert.ok(cuerpo, '🔴 CIEGO: el formulario no se ha mandado');
  assert.equal('logoTamano' in cuerpo, false, '🔴 dos caminos guardan el tamaño: se pueden cruzar');
  assert.equal(v.barra.parentNode.hidden, false);
  const sin = await montar({ logoUrl: null });
  assert.equal(sin.barra.parentNode.hidden, true, '🔴 pregunta el tamaño de un logo que no hay');
});
