// SCRUM-1921 (parte 2) · EL TAMAÑO DEL LOGO: Pequeño, Normal o Grande, en los cuatro documentos.
//
// Se generan los PDF de verdad y se escucha dónde coloca pdfkit cada cosa (`_posiciones-del-pdf.mjs`):
// «Normal» es lo de siempre, el logo nunca tapa un dato aunque sea larguísimo o altísimo, y la hoja de
// Ajustes enseña lo mismo que saldrá. Y la factura: lo emitido no cambia aunque luego se elija otro tamaño
// (regla 29), con `ensureInvoicePdf` entero, el generador de verdad y una base de mentira.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { cargarDashboard, pintarVista, todos } from './_banco-vistas.mjs';
import { posicionesAlPintar } from './_posiciones-del-pdf.mjs';
import { pngLiso } from './_png-liso.mjs';

// El disco del test es un temporal (SCRUM-824), y va ANTES de cargar nada de `dist/`.
const DISCO = fs.mkdtempSync(path.join(os.tmpdir(), 'yaqu-1921b-'));
process.on('exit', () => { try { fs.rmSync(DISCO, { recursive: true, force: true }); } catch { /* temporal */ } });
process.env.RAILWAY_VOLUME_MOUNT_PATH = DISCO;
const require = createRequire(import.meta.url);
const RAIZ = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const { CAJA_DEL_LOGO, TAMANOS_DEL_LOGO, tamanoDelLogoEnDocumento } = require('../dist/core/documentos/tamanoDelLogo.js');
const { generateQuotePdf, generateInvoicePdf } = require('../dist/modules/invoicing/infra/pdf/pdf.service.js');
const { generateAlbaranPdf } = require('../dist/modules/jobs/infra/albaranPdf.service.js');
const { generatePartePdf } = require('../dist/modules/jobs/infra/partePdf.service.js');
const { ensureInvoicePdf } = require('../dist/lib/invoicing.js');
const { merchantProfileUpdateSchema } = require('../dist/core/validation/schemas.js');
const { prisma } = require('../dist/core/db/prisma.js');
const { updateMerchantProfile } = require('../dist/modules/system/merchantAdmin.js');

export const MUTACIONES_QUE_ME_TUMBAN = [
  { fichero: 'src/core/documentos/tamanoDelLogo.ts', de: 'Math.max(HUECO_DEL_LOGO, img.height * k + AIRE)', a: 'HUECO_DEL_LOGO', cae: 'SCRUM-1921b · 🔴 el logo no tapa ningún dato, ni se deforma, en ningún documento ni tamaño' },
  { fichero: 'src/core/documentos/tamanoDelLogo.ts', de: 'xTexto: x + img.width * k + SEPARACION', a: 'xTexto: x', cae: 'SCRUM-1921b · 🔴 una línea larga a la derecha se parte antes que meterse debajo del logo' },
  { fichero: 'src/core/documentos/tamanoDelLogo.ts', de: "desde && desde.getTime() <= cerradoEl.getTime() ? elegido : 'normal'", a: 'elegido', cae: 'SCRUM-1921b · 🔴 la factura emitida antes de elegir sale en Normal, y la que ya tiene PDF no cambia nunca' },
  { fichero: 'src/core/documentos/tamanoDelLogo.ts', de: '    exigirImagenLegible(logo); // SCRUM-2196\n', a: '', cae: 'SCRUM-1921b · un logo que no se puede leer no sale, y el papel sí' },
  { fichero: 'src/modules/jobs/infra/albaranPdf.service.ts', de: '  doc.x = deLogo.xTexto; //', a: '  //', cae: 'SCRUM-1921b · 🔴 una línea larga a la derecha se parte antes que meterse debajo del logo' },
  { fichero: 'src/lib/invoicing.ts', de: ', logoTamano: tamanoDelLogoEnDocumento(inv.merchant, inv.createdAt)', a: '', cae: 'SCRUM-1921b · 🔴 la factura emitida antes de elegir sale en Normal, y la que ya tiene PDF no cambia nunca' },
  { fichero: 'src/modules/system/merchantAdmin.ts', de: 'if (leerTamanoDelLogo(actual?.logoTamano) === data.logoTamano) delete data.logoTamano;', a: 'if (!actual) delete data.logoTamano;', cae: 'SCRUM-1921b · 🔴 la fecha de la elección sólo se mueve si el tamaño cambia' },
  { fichero: 'public/dashboard/js/settingsView.js', de: 'const LOGO_CAJAS = { pequeno: [76, 28], grande: [180, 70] };', a: 'const LOGO_CAJAS = { pequeno: [76, 28], grande: [180, 60] };', cae: 'SCRUM-1921b · 🔴 la hoja de Ajustes enseña cada tamaño donde lo pone el PDF' },
  { fichero: 'public/dashboard/css/styles.css', de: '.logo-doc__caja.logo-doc__caja { width: calc(180 * var(--pt)); height: calc(70 * var(--pt)); }', a: '.logo-doc__caja.logo-doc__caja { width: calc(110 * var(--pt)); height: calc(40 * var(--pt)); }', cae: 'SCRUM-1921b · 🔴 la hoja de Ajustes enseña cada tamaño donde lo pone el PDF' },
  { fichero: 'public/dashboard/js/settingsView.js', de: '        logoTamano: logoTamano, // SCRUM-1921\n', a: '', cae: 'SCRUM-1921b · 🔴 el tamaño elegido se ve al momento, avisa de que falta guardar y viaja al guardar' },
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
const LOGOS = { 'muy ancho': [1200, 60], ancho: [900, 300], cuadrado: [500, 500], 'muy alto': [60, 900], pequeño: [40, 20] };
const palabras = (r) => r.textos.map((t) => t.texto).join(' ').replace(/\d{9,}/g, '#').split(/\s+/).join(' ');

test('SCRUM-1921b · «Normal» es lo de siempre: sin dato y con «normal» sale el mismo papel', async () => {
  const cajas = { presupuesto: [110, 40], factura: [120, 44], albaran: [110, 40], parte: [110, 40] };
  for (const tipo of Object.keys(DOCUMENTOS)) for (const [w, h] of Object.values(LOGOS)) {
    const logoUrl = pngLiso(w, h);
    const sin = await pintar(tipo, { logoUrl });
    const con = await pintar(tipo, { logoUrl, logoTamano: 'normal' });
    const papel = (r) => [r.imagenes, r.rayas, r.textos.map((t) => [t.texto.replace(/\d{9,}/g, '#'), /\d{9,}/.test(t.texto) ? 0 : t.x, t.base, t.cuerpo])];
    assert.deepEqual(papel(con), papel(sin), `🔴 ${tipo}: «normal» mueve algo`);
    const k = Math.min(cajas[tipo][0] / w, cajas[tipo][1] / h);
    assert.ok(Math.abs(sin.imagenes[0].ancho - w * k) < 0.01, `🔴 ${tipo}: el logo normal ya no cabe en ${cajas[tipo]}`);
  }
});

test('SCRUM-1921b · 🔴 el logo no tapa ningún dato, ni se deforma, en ningún documento ni tamaño', async () => {
  for (const tipo of Object.keys(DOCUMENTOS)) for (const [nombre, [w, h]] of Object.entries(LOGOS)) {
    const logoUrl = pngLiso(w, h);
    const normal = await pintar(tipo, { logoUrl });
    for (const tamano of TAMANOS_DEL_LOGO) {
      const que = `${tipo}, logo ${nombre}, ${tamano}`;
      const r = tamano === 'normal' ? normal : await pintar(tipo, { logoUrl, logoTamano: tamano });
      const [i] = r.imagenes;
      assert.ok(i, `🔴 ${que}: no sale el logo`);
      assert.ok(Math.abs(i.ancho / i.alto - w / h) < 0.01, `🔴 ${que}: deformado`);
      if (tamano !== 'normal') {
        const [cw, ch] = CAJA_DEL_LOGO[tamano];
        const k = Math.min(cw / w, ch / h);
        assert.ok(Math.abs(i.ancho - w * k) < 0.01, `🔴 ${que}: mide ${i.ancho} pt y tocaban ${w * k}`);
      }
      for (const t of r.textos.filter((x) => x.pagina === i.pagina)) {
        const pisa = t.x < i.x + i.ancho && t.x + t.ancho > i.x && t.arriba < i.y + i.alto && t.abajo > i.y;
        assert.ok(!pisa, `🔴 ${que}: el logo tapa «${t.texto}»`);
        assert.ok(t.x >= 49.9 && t.x + t.ancho <= 595.28 - 49.9 + 16, `🔴 ${que}: «${t.texto}» se sale del papel`);
      }
      assert.equal(palabras(r), palabras(normal), `🔴 ${que}: ya no dice lo mismo que en normal`);
      // Lo de debajo de la cabecera sigue pegado al margen izquierdo.
      const emisor = r.textos.find((t) => /Tu empresa/.test(t.texto));
      assert.equal(emisor.x, normal.textos.find((t) => /Tu empresa/.test(t.texto)).x, `🔴 ${que}: el emisor se ha corrido a la derecha`);
    }
    const alto = async (t) => (await pintar(tipo, { logoUrl, logoTamano: t })).imagenes[0].alto;
    assert.ok(await alto('pequeno') < normal.imagenes[0].alto && normal.imagenes[0].alto < await alto('grande'), `🔴 ${tipo}, ${nombre}: no van de menor a mayor`);
  }
});

test('SCRUM-1921b · 🔴 una línea larga a la derecha se parte antes que meterse debajo del logo', async () => {
  const validez = 'Válido hasta el 30 de septiembre de 2026, salvo que cambie el precio del material';
  const r = await posicionesAlPintar(() => generateQuotePdf({
    quoteId: ++n, quoteNumber: 1, merchant: { ...NEGOCIO, logoUrl: pngLiso(900, 300), logoTamano: 'grande' }, customer: { name: 'Cliente de ejemplo' },
    currency: 'EUR', total: '181.50', lines: LINEAS, country: 'ES', validez,
  }));
  assert.ok(palabras(r).includes(validez), '🔴 la línea larga no sale entera');
  const largo = await pintar('albaran', { logoUrl: pngLiso(900, 300), logoTamano: 'grande', numeroLargo: 'ALB-2026-0001-REFORMA-DEL-LOCAL-DE-LA-PLAZA-MAYOR-NUMERO-CUATRO' });
  for (const { imagenes: [i], textos } of [r, largo]) for (const t of textos) assert.ok(!(t.x < i.x + i.ancho && t.arriba < i.y + i.alto && t.abajo > i.y), `🔴 «${t.texto}» se mete debajo del logo`);
});

test('SCRUM-1921b · un logo que no se puede leer no sale, y el papel sí', async () => {
  const { imagenes } = await import('./_imagenes-de-prueba.mjs');
  for (const mala of Object.values(imagenes.ilegibles)) for (const tipo of Object.keys(DOCUMENTOS)) {
    const r = await pintar(tipo, { logoUrl: `data:image/png;base64,${mala.toString('base64')}`, logoTamano: 'grande' });
    assert.equal(r.imagenes.length, 0, `🔴 ${tipo}: se intenta pintar un logo ilegible`);
  }
});

test('SCRUM-1921b · sin logo, el tamaño no cambia el papel', async () => {
  for (const tipo of Object.keys(DOCUMENTOS)) {
    const base = (r) => r.textos.map((t) => t.base);
    assert.deepEqual(base(await pintar(tipo, { logoUrl: null, logoTamano: 'grande' })), base(await pintar(tipo, { logoUrl: null })), `🔴 ${tipo}`);
  }
});

test('SCRUM-1921b · con qué tamaño se pinta cada documento', () => {
  const elegido = { logoTamano: 'grande', logoTamanoDesde: new Date('2026-12-10T10:00:00Z') };
  assert.equal(tamanoDelLogoEnDocumento(elegido, null), 'grande', 'abierto: lo elegido hoy');
  assert.equal(tamanoDelLogoEnDocumento(elegido, new Date('2026-12-09T10:00:00Z')), 'normal', 'cerrado antes de elegir');
  assert.equal(tamanoDelLogoEnDocumento(elegido, new Date('2026-12-11T10:00:00Z')), 'grande', 'cerrado después');
  assert.equal(tamanoDelLogoEnDocumento({ logoTamano: 'grande', logoTamanoDesde: null }, AT), 'normal', 'sin fecha no se sabe: normal');
  for (const v of [undefined, null, '', 'enorme']) assert.equal(tamanoDelLogoEnDocumento({ logoTamano: v }, null), 'normal');
  assert.equal(tamanoDelLogoEnDocumento(null, null), 'normal');
  assert.equal(merchantProfileUpdateSchema.safeParse({ logoTamano: 'grande' }).data?.logoTamano, 'grande', '🔴 el servidor tira el tamaño');
  assert.equal(merchantProfileUpdateSchema.safeParse({ logoTamano: 'enorme' }).success, false, '🔴 entra un tamaño que no existe');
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

test('SCRUM-1921b · 🔴 la factura emitida antes de elegir sale en Normal, y la que ya tiene PDF no cambia nunca', async () => {
  const negocio = { ...NEGOCIO, id: 7, country: 'PT', timezone: 'Europe/Lisbon', logoUrl: pngLiso(900, 300), logoTamano: 'grande', logoTamanoDesde: new Date('2026-12-10T10:00:00Z') };
  const emitir = async (base) => {
    let salida;
    const r = await posicionesAlPintar(async () => { salida = await ensureInvoicePdf(base.fila.id, base); });
    return { logo: r.imagenes[0], bytes: fs.readFileSync(salida.diskPath) };
  };
  const antes = await emitir(baseConFactura(negocio, new Date('2026-12-09T10:00:00Z')));
  assert.equal(antes.logo.alto.toFixed(1), '40.0', '🔴 emitida antes de elegir: tenía que salir en normal (120 × 40 pt)');
  const base = baseConFactura(negocio, new Date('2026-12-11T10:00:00Z'));
  const despues = await emitir(base);
  assert.equal(despues.logo.alto.toFixed(1), '60.0', '🔴 emitida después de elegir: tenía que salir en grande (180 × 60 pt)');
  Object.assign(negocio, { logoTamano: 'pequeno', logoTamanoDesde: new Date('2026-12-12T10:00:00Z') });
  const otraVez = await emitir(base);
  assert.equal(otraVez.logo, undefined, '🔴 se ha vuelto a pintar una factura que ya tenía su PDF');
  assert.ok(otraVez.bytes.equals(despues.bytes), '🔴 el PDF de una factura emitida ha cambiado');
});

test('SCRUM-1921b · 🔴 la fecha de la elección sólo se mueve si el tamaño cambia', async () => {
  const antes = { findUnique: prisma.merchant.findUnique, update: prisma.merchant.update };
  const fila = { id: 9921, logoTamano: null, logoTamanoDesde: null };
  Object.defineProperty(prisma.merchant, 'findUnique', { value: async () => ({ ...fila }), configurable: true, writable: true });
  Object.defineProperty(prisma.merchant, 'update', { value: async (a) => ({ ...Object.assign(fila, a.data) }), configurable: true, writable: true });
  try {
    await updateMerchantProfile(9921, { logoTamano: 'normal' });
    assert.deepEqual([fila.logoTamano, fila.logoTamanoDesde], [null, null], '🔴 guardar sin tocar el tamaño escribe algo');
    await updateMerchantProfile(9921, { logoTamano: 'grande' });
    assert.equal(fila.logoTamano, 'grande');
    assert.ok(fila.logoTamanoDesde instanceof Date, '🔴 no se guarda cuándo se eligió');
    const primera = fila.logoTamanoDesde;
    await espera();
    await updateMerchantProfile(9921, { logoTamano: 'grande' });
    assert.equal(fila.logoTamanoDesde, primera, '🔴 guardar otra vez lo mismo mueve la fecha');
  } finally {
    Object.defineProperty(prisma.merchant, 'findUnique', { value: antes.findUnique, configurable: true, writable: true });
    Object.defineProperty(prisma.merchant, 'update', { value: antes.update, configurable: true, writable: true });
  }
});

async function montar(negocio) {
  const mandado = [];
  const banco = cargarDashboard(RAIZ, {
    datos: (url, o) => {
      if (o && o.method && o.method !== 'GET') mandado.push(JSON.parse(o.body));
      return /\/admin\/(merchant|me)\b/.test(String(url)) ? { country: 'ES', name: 'Taller Ruiz', ...negocio } : [];
    },
  });
  banco.ctx.window.appDocumentoSuelto = 'factura';
  const r = await pintarVista(banco, 'renderSettingsView');
  assert.equal(r.error, null, `🔴 SUELO: Ajustes no monta (${r.error && r.error.message})`);
  for (let i = 0; i < 5; i++) await espera();
  const nodos = () => todos(r.contenedor);
  const clase = (c) => nodos().find((x) => String((x.getAttribute && x.getAttribute('class')) || x.className || '').split(/\s+/).includes(c));
  const botones = (atributo) => nodos().filter((x) => x.tagName === 'BUTTON' && x.getAttribute(atributo));
  const elegido = (atributo) => botones(atributo).filter((x) => x.getAttribute('aria-pressed') === 'true').map((x) => x.getAttribute(atributo)).join();
  const elegir = (atributo, valor) => {
    const b = botones(atributo).find((x) => x.getAttribute(atributo) === valor);
    assert.ok(b, `🔴 CIEGO: no hay botón ${valor} en ${atributo}`);
    b.disparar('click');
    assert.equal(elegido(atributo), valor, '🔴 no queda marcado lo que se pulsa');
  };
  return { banco, mandado, nodos, clase, botones, elegido, elegir };
}

test('SCRUM-1921b · 🔴 la hoja de Ajustes enseña cada tamaño donde lo pone el PDF', async () => {
  const css = fs.readFileSync(path.join(RAIZ, 'public/dashboard/css/styles.css'), 'utf8');
  for (const [w, h] of Object.values(LOGOS)) {
    const logoUrl = pngLiso(w, h);
    const v = await montar({ logoUrl });
    Object.assign(v.clase('logo-doc__img'), { naturalWidth: w, naturalHeight: h });
    for (const tamano of ['pequeno', 'grande']) {
      const m = new RegExp(`\\.logo-doc__hoja--${tamano} [^{]*\\{ width: calc\\((\\d+) \\* var\\(--pt\\)\\); height: calc\\((\\d+) \\*`).exec(css);
      assert.deepEqual(m && [Number(m[1]), Number(m[2])], [...CAJA_DEL_LOGO[tamano]], `🔴 la caja de «${tamano}» en pantalla no es la del PDF`);
      v.elegir('data-tamano', tamano);
      assert.ok(v.clase(`logo-doc__hoja--${tamano}`), `🔴 la hoja no coge el tamaño ${tamano}`);
      for (const tipo of ['presupuesto', 'factura']) {
        v.elegir('data-hoja', tipo);
        const pdf = await posicionesAlPintar(() => (tipo === 'presupuesto'
          ? generateQuotePdf({ quoteId: ++n, quoteNumber: 1, merchant: { ...NEGOCIO, logoUrl, logoTamano: tamano }, customer: { name: 'Cliente de ejemplo' }, currency: 'EUR', total: '181.50', lines: LINEAS, country: 'ES' })
          : DOCUMENTOS.factura({ logoUrl, logoTamano: tamano })));
        const bajoDelPdf = (t) => pdf.textos.find((x) => x.texto === t)?.base;
        for (const t of ['Emisor: Tu empresa', 'Cliente: Cliente de ejemplo', 'Material de ejemplo']) {
          const enPantalla = v.nodos().find((x) => x.getAttribute && x.getAttribute('font-size') && x.textContent === t);
          assert.ok(Math.abs(Number(enPantalla.getAttribute('y')) - bajoDelPdf(t)) <= 1, `🔴 ${tipo} ${tamano} ${w}×${h}: «${t}» en ${enPantalla.getAttribute('y')} y el PDF en ${bajoDelPdf(t)}`);
        }
      }
    }
  }
});

test('SCRUM-1921b · 🔴 el tamaño elegido se ve al momento, avisa de que falta guardar y viaja al guardar', async () => {
  const v = await montar({
    legalName: 'Ruiz SL', taxId: 'B00000000', address: 'Calle de Ejemplo, 1', whatsappPhone: '34000000001', logoUrl: pngLiso(300, 100), logoTamano: 'grande',
  });
  assert.equal(v.elegido('data-tamano'), 'grande', '🔴 no marca el tamaño guardado');
  assert.equal(v.clase('logo-doc__pendiente').hidden, true);
  v.elegir('data-tamano', 'pequeno');
  assert.ok(v.clase('logo-doc__hoja--pequeno') && !v.clase('logo-doc__hoja--grande'), '🔴 la hoja no cambia al momento');
  assert.equal(v.clase('logo-doc__pendiente').hidden, false, '🔴 no avisa de que falta guardar');
  const form = v.nodos().find((x) => x.tagName === 'FORM');
  form.disparar('submit');
  for (let i = 0; i < 10; i++) await espera();
  assert.equal(v.mandado.find((m) => 'logoUrl' in m)?.logoTamano, 'pequeno', '🔴 el tamaño elegido no se manda al guardar');
  assert.equal(v.clase('logo-doc__pendiente').hidden, true, '🔴 guardado y sigue diciendo que falta guardar');
});

test('SCRUM-1921b · sin logo no se pregunta el tamaño', async () => {
  const v = await montar({ logoUrl: null });
  const grupo = v.botones('data-tamano')[0].parentNode.parentNode;
  assert.equal(grupo.hidden, true, '🔴 pregunta el tamaño de un logo que no hay');
});
