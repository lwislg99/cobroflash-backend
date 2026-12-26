// SCRUM-1921 · LA HOJA DE EJEMPLO DEL LOGO (Ajustes › Marca) ES EL PDF, NO UN PARECIDO.
//
// Al elegir un logo se ve, antes de guardar, en una hoja A4 de presupuesto y en otra de factura. Aquí se
// generan los DOS PDF de verdad con los datos inventados de la hoja, se escucha dónde coloca pdfkit cada
// texto, la raya y el logo (`_posiciones-del-pdf.mjs`), y se exige que la pantalla lo ponga en el mismo
// sitio (±1 pt). Si el PDF se mueve, cae aquí. La hoja de factura es un dibujo: no emite ni guarda.
// Y el recorte del margen vacío del logo, sobre píxeles de verdad.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { cargarDashboard, pintarVista, todos } from './_banco-vistas.mjs';
import { posicionesAlPintar } from './_posiciones-del-pdf.mjs';

const { generateQuotePdf, generateInvoicePdf } = await import('../dist/modules/invoicing/infra/pdf/pdf.service.js');

export const MUTACIONES_QUE_ME_TUMBAN = [
  { fichero: 'public/dashboard/js/settingsView.js', de: "[50, 167.7, 12, 'i', false, 'Cliente: Cliente de ejemplo'],", a: "[50, 172, 12, 'i', false, 'Cliente: Cliente de ejemplo'],", cae: 'SCRUM-1921 · 🔴 cada texto de la hoja está donde lo pone el PDF, y no falta ni sobra ninguno' },
  { fichero: 'public/dashboard/js/settingsView.js', de: "[297.6, 313.8, 12, 'i', false, 'Total factura:'], ", a: '', cae: 'SCRUM-1921 · 🔴 cada texto de la hoja está donde lo pone el PDF, y no falta ni sobra ninguno' },
  { fichero: 'public/dashboard/css/styles.css', de: '.logo-doc__hoja--factura .logo-doc__caja { width: calc(120 * var(--pt)); height: calc(44 * var(--pt)); }', a: '', cae: 'SCRUM-1921 · 🔴 el logo ocupa en la hoja lo mismo que en el PDF: ancho, alto y apaisado' },
  { fichero: 'public/dashboard/js/settingsView.js', de: '        ponerHoja(tipo);\n', a: '', cae: 'SCRUM-1921 · 🔴 «Factura» enseña la hoja de factura, sin pedir ni guardar nada, y dice «Ejemplo»' },
  { fichero: 'public/dashboard/js/settingsView.js', de: "  marca: 'Ejemplo',", a: "  marca: '',", cae: 'SCRUM-1921 · 🔴 «Factura» enseña la hoja de factura, sin pedir ni guardar nada, y dice «Ejemplo»' },
  { fichero: 'public/dashboard/js/settingsView.js', de: 'const vacio = bordeTransparente\n', a: 'const vacio = true\n', cae: 'SCRUM-1921 · 🔴 el margen vacío se quita: transparente o blanco' },
  { fichero: 'public/dashboard/js/settingsView.js', de: 'if (x1 < 0 || (', a: 'if ((', cae: 'SCRUM-1921 · un fondo de color, un logo sin margen y una imagen vacía se quedan como están' },
  { fichero: 'public/dashboard/js/settingsView.js', de: 'drawImage(img, util.x, util.y, util.ancho, util.alto, 0, 0,', a: 'drawImage(img, 0, 0, img.width, img.height, 0, 0,', cae: 'SCRUM-1921 · 🔴 lo que se guarda es el logo recortado, con la proporción del dibujo' },
  { fichero: 'public/dashboard/js/settingsView.js', de: 'if (window.appDocumentoSuelto === "factura") logoDoc', a: 'if (window.appDocumentoSuelto !== "no") logoDoc', cae: 'SCRUM-1921 · 🔴 la hoja de factura sólo se ofrece a quien puede facturar; los demás ven el presupuesto, sin pestañas' },
];

const RAIZ = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const espera = () => new Promise((r) => setTimeout(r, 5));

/** Un PNG liso de `ancho × alto`, para que pdfkit lo encaje de verdad. */
async function pngLiso(ancho, alto) {
  const zlib = await import('node:zlib');
  const crc = (b) => { let c = ~0; for (const x of b) { c ^= x; for (let k = 0; k < 8; k++) c = c & 1 ? (c >>> 1) ^ 0xedb88320 : c >>> 1; } return ~c >>> 0; };
  const trozo = (tipo, datos) => {
    const cuerpo = Buffer.concat([Buffer.from(tipo, 'latin1'), datos]);
    const l = Buffer.alloc(4); l.writeUInt32BE(datos.length);
    const c = Buffer.alloc(4); c.writeUInt32BE(crc(cuerpo));
    return Buffer.concat([l, cuerpo, c]);
  };
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(ancho, 0); ihdr.writeUInt32BE(alto, 4); ihdr[8] = 8; ihdr[9] = 2;
  const png = Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 13, 10, 26, 10]), trozo('IHDR', ihdr),
    trozo('IDAT', zlib.deflateSync(Buffer.alloc(alto * (1 + ancho * 3), 0))), trozo('IEND', Buffer.alloc(0)),
  ]);
  return `data:image/png;base64,${png.toString('base64')}`;
}

let nId = 192100000;
/** El PDF de verdad con los datos inventados de la hoja. */
async function pdfDe(tipo, logoUrl) {
  const merchant = { name: 'Tu empresa', legalName: null, taxId: 'B00000000', address: 'Calle de Ejemplo, 1', logoUrl, phone: null, email: null, whatsappPhone: null };
  const lines = [{ concept: 'Trabajo de ejemplo', qty: 1, price: 100, tax: 0.21 }, { concept: 'Material de ejemplo', qty: 2, price: 25, tax: 0.21 }];
  const comun = { merchant, customer: { name: 'Cliente de ejemplo' }, currency: 'EUR', total: '181.50', lines };
  nId += 1;
  let fichero;
  const r = await posicionesAlPintar(async () => {
    const s = tipo === 'presupuesto'
      ? await generateQuotePdf({ ...comun, quoteId: nId, quoteNumber: 1, country: 'ES' })
      : await generateInvoicePdf({
        ...comun, number: 'EJEMPLO', invoiceId: nId, merchantId: nId, qrData: '', createdAt: new Date('2026-01-01T12:00:00Z'), type: 'F1',
        zona: 'Europe/Madrid', merchantCriterioCaja: null, docFooterText: null, dueDate: null, payMethods: null,
      });
    fichero = s.outPath;
  });
  fs.rmSync(fichero, { force: true });
  assert.ok(r.textos.length > 20 && r.imagenes.length === 1, `🔴 CIEGO: del PDF de ${tipo} sólo leo ${r.textos.length} textos y ${r.imagenes.length} imágenes`);
  return r;
}

async function montar(documento = 'factura') {
  const pedidas = [];
  const banco = cargarDashboard(RAIZ, {
    datos: (url) => { pedidas.push(String(url)); return /\/admin\/(merchant|me)\b/.test(String(url)) ? { country: 'ES', name: 'Taller Ruiz' } : []; },
  });
  banco.ctx.window.appDocumentoSuelto = documento;
  const r = await pintarVista(banco, 'renderSettingsView');
  assert.equal(r.error, null, `🔴 SUELO: Ajustes no monta (${r.error && r.error.message})`);
  for (let i = 0; i < 5; i++) await espera();
  const nodos = () => todos(r.contenedor);
  const clase = (c) => nodos().find((n) => String((n.getAttribute && n.getAttribute('class')) || n.className || '').split(/\s+/).includes(c));
  const elegirHoja = (tipo) => {
    const botones = nodos().filter((n) => n.tagName === 'BUTTON' && n.getAttribute('data-hoja'));
    assert.equal(botones.length, 2, '🔴 CIEGO: no hay dos opciones de hoja');
    botones.find((b) => b.getAttribute('data-hoja') === tipo).disparar('click');
    assert.deepEqual(botones.filter((b) => b.getAttribute('aria-pressed') === 'true').map((b) => b.getAttribute('data-hoja')), [tipo], '🔴 no queda marcada la hoja que se ve');
  };
  return { banco, pedidas, nodos, clase, elegirHoja };
}

/** Los textos de la hoja en pantalla, con su sitio en puntos. */
function textosDeLaHoja(v) {
  const papel = v.clase('logo-doc__papel');
  assert.ok(papel, '🔴 CIEGO: no hay hoja en pantalla');
  const atr = (n, k) => n.getAttribute(k);
  return todos(papel).filter((n) => n.getAttribute && atr(n, 'font-size') && atr(n, 'class') !== 'logo-doc__marca').map((n) => ({
    texto: n.textContent, x: Number(atr(n, 'x')), base: Number(atr(n, 'y')), cuerpo: Number(atr(n, 'font-size')),
    ancla: atr(n, 'text-anchor'), negrita: String(atr(n, 'font-weight')) === '700',
  }));
}

const LOGO = await pngLiso(300, 100);

test('SCRUM-1921 · 🔴 cada texto de la hoja está donde lo pone el PDF, y no falta ni sobra ninguno', async () => {
  const v = await montar();
  for (const tipo of ['presupuesto', 'factura']) {
    v.elegirHoja(tipo);
    const pdf = await pdfDe(tipo, LOGO);
    const hoja = textosDeLaHoja(v);
    // El título y el número son HTML (los ata scrum1896): el resto, de aquí.
    const cabecera = [v.clase('logo-doc__documento').textContent, v.clase('logo-doc__numero').textContent];
    assert.deepEqual(pdf.textos.slice(0, 2).map((t) => t.texto), cabecera, `🔴 ${tipo}: el título o el número no son los del PDF`);
    const resto = pdf.textos.slice(2);
    assert.deepEqual(hoja.map((t) => t.texto).sort(), resto.map((t) => t.texto).sort(), `🔴 ${tipo}: la hoja no dice lo mismo que el PDF`);
    const libres = [...resto];
    for (const h of hoja) {
      const en = { start: (t) => t.x, end: (t) => t.x + t.ancho, middle: (t) => t.x + t.ancho / 2 }[h.ancla];
      const i = libres.findIndex((t) => t.texto === h.texto && Math.abs(en(t) - h.x) <= 1 && Math.abs(t.base - h.base) <= 1);
      const donde = libres.filter((t) => t.texto === h.texto).map((t) => `${en(t).toFixed(1)},${t.base.toFixed(1)}`).join(' o ');
      assert.ok(i >= 0, `🔴 ${tipo}: «${h.texto}» está en ${h.x},${h.base} y el PDF lo pone en ${donde}`);
      const [p] = libres.splice(i, 1);
      assert.deepEqual([h.cuerpo, h.negrita], [p.cuerpo, p.negrita], `🔴 ${tipo}: «${h.texto}» no lleva la letra del PDF`);
    }
    const raya = todos(v.clase('logo-doc__papel')).find((n) => n.getAttribute && n.getAttribute('class') === 'logo-doc__raya');
    assert.ok(Math.abs(Number(raya.getAttribute('y1')) - pdf.rayas[0].y) <= 1, `🔴 ${tipo}: la raya de la tabla no está donde el PDF`);
  }
});

test('SCRUM-1921 · 🔴 el logo ocupa en la hoja lo mismo que en el PDF: ancho, alto y apaisado', async () => {
  const css = fs.readFileSync(path.join(RAIZ, 'public/dashboard/css/styles.css'), 'utf8');
  const caja = (selector) => {
    const m = new RegExp(`\\n${selector.replace(/\./g, '\\.')} \\{[^}]*?width: calc\\((\\d+) \\* var\\(--pt\\)\\); height: calc\\((\\d+) \\*`).exec(css);
    return m ? [Number(m[1]), Number(m[2])] : null;
  };
  const cajas = { presupuesto: caja('.logo-doc__caja'), factura: caja('.logo-doc__hoja--factura .logo-doc__caja') };
  for (const tipo of ['presupuesto', 'factura']) {
    assert.ok(cajas[tipo], `🔴 no hay caja del logo para la hoja de ${tipo}`);
    for (const [w, h] of [[900, 60], [60, 600], [300, 100], [40, 20]]) {
      const [i] = (await pdfDe(tipo, await pngLiso(w, h))).imagenes;
      const k = Math.min(cajas[tipo][0] / w, cajas[tipo][1] / h); // `object-fit: contain`
      assert.ok(Math.abs(i.ancho - w * k) < 0.01 && Math.abs(i.alto - h * k) < 0.01, `🔴 ${tipo}, logo de ${w}×${h}: el PDF lo pinta a ${i.ancho}×${i.alto} pt y la hoja a ${w * k}×${h * k}`);
      assert.deepEqual([i.x, i.y], [50, 50]);
    }
  }
});

test('SCRUM-1921 · 🔴 «Factura» enseña la hoja de factura, sin pedir ni guardar nada, y dice «Ejemplo»', async () => {
  const v = await montar();
  assert.equal(v.clase('logo-doc__documento').textContent, 'Presupuesto', '🔴 no empieza por el presupuesto');
  const antes = v.pedidas.length;
  v.elegirHoja('factura');
  for (let i = 0; i < 5; i++) await espera();
  assert.equal(v.clase('logo-doc__documento').textContent, 'FACTURA');
  assert.equal(v.clase('logo-doc__titulo').textContent, 'Así se verá en tus facturas');
  assert.equal(v.clase('logo-doc__marca').textContent, 'Ejemplo', '🔴 la factura de ejemplo no dice «Ejemplo»');
  assert.equal(v.pedidas.length, antes, '🔴 enseñar la factura de ejemplo ha pedido algo al servidor');
  assert.ok(v.clase('logo-doc__hoja--factura'), '🔴 la caja del logo sigue siendo la del presupuesto');
  v.elegirHoja('presupuesto');
  assert.equal(v.clase('logo-doc__documento').textContent, 'Presupuesto', '🔴 no se puede volver al presupuesto');
  assert.equal(v.clase('logo-doc__marca').textContent, 'Ejemplo');
  assert.equal(v.nodos().filter((n) => n.getAttribute && n.getAttribute('class') === 'logo-doc__papel').length, 1, '🔴 se amontonan las hojas');
});

test('SCRUM-1921 · 🔴 la hoja de factura sólo se ofrece a quien puede facturar; los demás ven el presupuesto, sin pestañas', async () => {
  const pestanas = (v) => v.nodos().filter((n) => n.getAttribute && n.getAttribute('data-hoja')).map((n) => n.textContent);
  assert.deepEqual(pestanas(await montar('factura')), ['Presupuesto', 'Factura'], '🔴 quien factura no puede ver la hoja de factura');
  for (const documento of ['no', 'justificante', null]) {
    const v = await montar(documento);
    assert.deepEqual(pestanas(v), [], `🔴 con «${documento}» se ofrece la hoja de factura`);
    assert.equal(v.clase('logo-doc__leyenda'), undefined, '🔴 queda el rótulo de unas pestañas que no están');
    assert.equal(v.clase('logo-doc__documento').textContent, 'Presupuesto');
    assert.ok(textosDeLaHoja(v).some((t) => t.texto === 'Emisor: Tu empresa'), '🔴 el presupuesto de ejemplo no sale');
  }
});

/** Píxeles de `ancho × alto` de color `fondo`, con un rectángulo `dibujo` = [x, y, w, h] de color `tinta`. */
function pixeles(ancho, alto, fondo, dibujo, tinta) {
  const px = new Uint8ClampedArray(ancho * alto * 4);
  for (let y = 0; y < alto; y++) for (let x = 0; x < ancho; x++) {
    const dentro = dibujo && x >= dibujo[0] && x < dibujo[0] + dibujo[2] && y >= dibujo[1] && y < dibujo[1] + dibujo[3];
    px.set(dentro ? tinta : fondo, (y * ancho + x) * 4);
  }
  return px;
}
const llano = (r) => (r === null ? null : { x: r.x, y: r.y, ancho: r.ancho, alto: r.alto });

test('SCRUM-1921 · 🔴 el margen vacío se quita: transparente o blanco', async () => {
  const { recuadroConDibujo } = (await montar()).banco.ctx;
  assert.equal(typeof recuadroConDibujo, 'function', '🔴 CIEGO: no encuentro el recorte');
  const esperado = { x: 10, y: 5, ancho: 20, alto: 8 };
  for (const [nombre, fondo, tinta] of [
    ['transparente', [0, 0, 0, 0], [200, 0, 0, 255]],
    ['transparente con dibujo BLANCO', [0, 0, 0, 0], [255, 255, 255, 255]],
    ['blanco', [255, 255, 255, 255], [0, 0, 0, 255]],
    ['blanco de JPG', [248, 250, 247, 255], [0, 60, 0, 255]],
  ]) assert.deepEqual(llano(recuadroConDibujo(pixeles(60, 40, fondo, [10, 5, 20, 8], tinta), 60, 40)), esperado, `🔴 margen ${nombre}`);
});

test('SCRUM-1921 · un fondo de color, un logo sin margen y una imagen vacía se quedan como están', async () => {
  const { recuadroConDibujo } = (await montar()).banco.ctx;
  const BLANCO = [255, 255, 255, 255];
  assert.equal(recuadroConDibujo(pixeles(60, 40, [0, 80, 160, 255], [10, 5, 20, 8], BLANCO), 60, 40), null, '🔴 ha recortado el fondo azul, que es del logo');
  assert.equal(recuadroConDibujo(pixeles(60, 40, BLANCO, [0, 0, 60, 40], [0, 0, 0, 255]), 60, 40), null);
  assert.equal(recuadroConDibujo(pixeles(60, 40, BLANCO, null), 60, 40), null, '🔴 una imagen toda blanca se queda en nada');
});

test('SCRUM-1921 · 🔴 lo que se guarda es el logo recortado, con la proporción del dibujo', async () => {
  const v = await montar();
  const { ctx } = v.banco;
  // Un original de 1000 × 1000 con el dibujo en una franja de 800 × 200, en el centro.
  ctx.FileReader = class { readAsDataURL() { this.result = 'data:x'; setTimeout(() => this.onload(), 0); } };
  ctx.Image = class { set src(_) { this.width = 1000; this.height = 1000; setTimeout(() => this.onload(), 0); } };
  const trozos = [];
  const crear = ctx.document.createElement.bind(ctx.document);
  ctx.document.createElement = (tag) => {
    if (String(tag).toLowerCase() !== 'canvas') return crear(tag);
    const c = { width: 0, height: 0, toDataURL: () => 'data:image/png;base64,RECORTADO' };
    c.getContext = () => ({
      drawImage: (_i, ...a) => trozos.push({ a, w: c.width, h: c.height }),
      getImageData: (_x, _y, w, h) => ({ data: pixeles(w, h, [255, 255, 255, 255], [w * 0.1, h * 0.4, w * 0.8, h * 0.2].map(Math.round), [0, 0, 0, 255]) }),
    });
    return c;
  };
  const selector = v.nodos().find((n) => n.tagName === 'INPUT' && n.type === 'file' && /image\/png/.test(String(n.accept || '')));
  selector.files = [{ type: 'image/png', size: 5000, name: 'logo.png' }];
  selector.disparar('change');
  for (let i = 0; i < 8; i++) await espera();
  const { a, w, h } = trozos.at(-1);
  const [x, y, ancho, alto] = a;
  assert.equal(a.length, 8, '🔴 se ha guardado la imagen entera, con su margen');
  assert.ok(x <= 100 && x > 90 && x + ancho >= 900 && x + ancho < 910, `🔴 a lo ancho coge de ${x} a ${x + ancho} y el dibujo va de 100 a 900`);
  assert.ok(y <= 400 && y > 390 && y + alto >= 600 && y + alto < 610, `🔴 a lo alto coge de ${y} a ${y + alto} y el dibujo va de 400 a 600`);
  assert.equal(w, 512, '🔴 el recorte no aprovecha los 512 px');
  assert.ok(Math.abs(w / h - ancho / alto) < 0.02, '🔴 el recorte se guarda deformado');
});
