// docs/master/evidencias/SCRUM-1762/capturas-firma-a-la-vista.mjs — SCRUM-1762bw
//
// AL ABRIR LA FIRMA, ¿SE VE LO QUE SE FIRMA? Albarán y parte (cliente y técnico), con 2 líneas y con 30, a 390×844,
// 390×667 y 1280×800, ANTES (merge-base de la rama) y DESPUÉS, firmando hasta el final.
//
// Uso: `node docs/master/evidencias/SCRUM-1762/capturas-firma-a-la-vista.mjs [carpeta de capturas]`
//
// Datos inventados y servidor local. Todo lo que no sea 127.0.0.1 se corta, y un `fetch` de control lo demuestra.
// Cada fila dice, SIN BAJAR: si se leen cliente, día y lugar, cuántas líneas enteras y si el nombre está a la vista.
// Después: con el teclado (300 px menos de ventana), al trazar, y qué sale en el POST de la firma.
// Sale con 1 si en DESPUÉS falla algo, y con 2 si no supo medir (o si ANTES ya enseñaba las líneas).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import puppeteer from 'puppeteer-core';
import { servirListas, abrirNavegador, arbolDePartida } from '../../../../scripts/_banco-lista.mjs';
import { ALBARAN_ROTULOS, ALBARAN_AYUDAS, PARTE_AYUDAS, firmanteCalidadOpciones } from '../../../../dist/modules/jobs/domain/albaranFirmante.js';

const RAIZ = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..', '..');
const DESTINO = process.argv[2] || null;
if (DESTINO) fs.mkdirSync(DESTINO, { recursive: true });
const TECLADO = 300;

const lineas = (n) => Array.from({ length: n }, (_, i) => ({ concepto: i % 3 ? `Latiguillo flexible de 40 cm, ${i + 1}` : `Sustituir el tramo de bajante de PVC del patio interior, ${i + 1}`, cantidad: i % 2 ? 2 : 1.5, unidad: 'ud', precioUnitario: 77.77 }));
const albaran = (n) => ({
  id: 19, numero: 'AB260019', estado: 'emitido', fecha: '2026-12-09T08:00:00.000Z', fechaEntrega: '2026-12-05T00:00:00.000Z',
  lugarEntrega: 'Calle de la Prueba 14, 2.º B, Getafe', lineas: lineas(n), customer: { id: 3, name: 'Marta Prieto (QA)', phone: '34000000001' },
  job: { id: 42, titulo: 'Cambio de bajante', direccion: null }, estadoFacturacion: 'sin_facturar',
  modoValoracion: 'VALORADO', pendientes: [], enviadoParaFirma: false, cabenMasFotos: true,
});
const parte = (n) => ({
  id: 22, numero: 'PT-0022', jobId: 42, clienteNombre: 'Marta Prieto (QA)', fecha: '2026-12-05T08:00:00.000Z', obra: 'Calle de la Prueba 14, 2.º B, Getafe',
  referencia: 'OT-118', tipo: 'reparacion', tecnicos: ['Operario QA'], entrada: '09:00', salida: '12:30', desplazamientos: '1', kilometros: '14',
  notas: 'El cliente pide que se revise también la llave de paso.', estado: 'borrador', firmoElCliente: false, firmoElTecnico: false, huella: 'h1',
  puedeEditarContenido: { ok: true, motivo: null }, puedeEditarPrecios: { ok: true, motivo: null }, materiales: [], fotos: [],
  lineas: lineas(n).map((l, i) => ({ id: i + 1, bloque: i < n / 2 ? 'mano_obra' : 'materiales', unds: l.cantidad, descripcion: l.concepto })),
});
const datos = (ficha) => `(function () { return function (ruta, o) {
  if (o && o.method === 'POST') return { ok: true };
  if (/\\/admin\\/team|\\/fotos|gastos|lineas-sugeridas/.test(ruta)) return [];
  if (/\\/admin\\/merchant/.test(ruta)) return { id: 1, name: 'Fontanería QA', defaultCurrency: 'EUR', country: 'ES', timezone: 'Europe/Madrid' };
  return ${JSON.stringify(ficha)}; }; })()`;
const RUTAS = [], CASOS = [];
for (const n of [2, 30]) {
  RUTAS.push({ ruta: `/albaran-${n}`, fnVista: 'renderAlbaranDetailView', modoEmision: 'fiscal', args: '[19]', datos: datos(albaran(n)) });
  RUTAS.push({ ruta: `/parte-${n}`, fnVista: 'renderParteDetailView', modoEmision: 'fiscal', args: '[22]', datos: datos(parte(n)) });
  CASOS.push({ id: `albaran-${n}`, ruta: `/albaran-${n}`, boton: '[data-accion="btnFirmarAqui"]', n });
  CASOS.push({ id: `parte-${n}`, ruta: `/parte-${n}`, boton: '[data-parte-firmar]', n });
  CASOS.push({ id: `parte-tecnico-${n}`, ruta: `/parte-${n}`, boton: '[data-parte-firmar-tecnico]', n });
}

/** Qué se ve del pad sin tocar nada: lo que está dentro de la ventana Y del hueco que se desplaza. */
const medir = (page) => page.evaluate(() => {
  const pad = document.querySelector('.firma-pad');
  const hueco = pad.querySelector('.firma-pad__cuerpo').getBoundingClientRect();
  const seVe = (el) => {
    if (!el) return null;
    const r = el.getBoundingClientRect();
    if (!r.height) return false;
    const caja = el.closest('[data-firma-albaran]'); // el resumen tenía su propio desplazamiento
    const c = caja ? caja.getBoundingClientRect() : hueco;
    return r.top >= Math.max(hueco.top, c.top) - 1 && r.bottom <= Math.min(hueco.bottom, c.bottom, window.innerHeight) + 1;
  };
  const resumen = pad.querySelector('[data-firma-albaran]');
  const dentro = (el) => { const r = el.getBoundingClientRect(); return r.top >= -0.5 && r.bottom <= window.innerHeight + 0.5; };
  const nombre = pad.querySelector('#sp-nombre');
  const calidades = pad.querySelector('[role="radiogroup"]');
  return {
    quien: seVe(resumen.firstElementChild),
    lineas: [...resumen.querySelectorAll('tr')].filter(seVe).length,
    datos: [...resumen.querySelectorAll('dt')].filter(seVe).length,
    nombre: seVe(nombre), nombreFin: Math.round(nombre.getBoundingClientRect().bottom),
    boton: (pad.querySelector('[data-firma-ver-todo]') || {}).textContent || null,
    calidadesAlto: calidades ? Math.round(calidades.getBoundingClientRect().height) : null,
    pie: dentro(pad.querySelector('canvas')) && [...pad.querySelectorAll('.firma-pad__botones button')].every(dentro),
    precio: /77,77|77\.77|€/.test(pad.textContent),
    desborde: document.documentElement.scrollWidth > window.innerWidth || pad.querySelector('.firma-pad__cuerpo').scrollWidth > pad.querySelector('.firma-pad__cuerpo').clientWidth,
    bajos: [...pad.querySelectorAll('button, label:has(input)')].filter((b) => b.getBoundingClientRect().height > 0 && b.getBoundingClientRect().height < 43.5).length,
  };
});

const antes = arbolDePartida(RAIZ, 'antes-1762bw');
if (!antes.publico) { console.error('🔴 NO SUPE MIRAR: no resuelvo el merge-base de la rama'); process.exit(2); }
const { browser } = await abrirNavegador(puppeteer);
const filas = [], fuera = [];
let controlCortado = 0;
try {
  for (const [etiqueta, publico] of [['antes', antes.publico], ['despues', path.join(RAIZ, 'public')]]) {
    const { srv, puerto } = await servirListas(publico, RUTAS);
    try {
      for (const [ancho, alto] of [[390, 844], [390, 667], [1280, 800]]) {
        for (const caso of CASOS) {
          const page = await browser.newPage();
          await page.setRequestInterception(true);
          page.on('request', (r) => {
            const aqui = /^(http:\/\/127\.0\.0\.1[:/]|data:|blob:)/.test(r.url());
            if (aqui) return r.continue();
            fuera.push(r.url());
            return r.abort();
          });
          const movil = ancho < 600;
          const ventana = (h) => page.setViewport({ width: ancho, height: h, isMobile: movil, hasTouch: movil });
          await ventana(alto);
          await page.goto(`http://127.0.0.1:${puerto}${caso.ruta}`, { waitUntil: 'load' });
          await page.waitForFunction('window.__listo === true', { timeout: 20000 });
          if (await page.evaluate(() => fetch('https://fuera.invalid/control').then(() => false, () => true))) controlCortado += 1;
          await page.evaluate((mc) => Object.assign(window, mc), {
            appAlbaranRotulos: ALBARAN_ROTULOS, appAlbaranAyudas: ALBARAN_AYUDAS, appParteAyudas: PARTE_AYUDAS, appAlbaranFirmanteOpciones: firmanteCalidadOpciones(),
          });
          await page.evaluate((s) => { const b = document.querySelector(s); if (b) b.click(); }, caso.boton);
          const abierto = await page.waitForSelector('.firma-pad canvas', { timeout: 5000 }).then(() => true, () => false);
          const fila = { id: `${caso.id}-${ancho}x${alto}`, etiqueta, caso, abierto };
          filas.push(fila);
          if (!abierto) { await page.close(); continue; }
          const foto = (m) => (DESTINO ? page.screenshot({ path: path.join(DESTINO, `${fila.id}-${etiqueta}-${m}.png`) }) : null);
          Object.assign(fila, await medir(page));
          await foto('1-al-abrir');

          // El teclado. En iPhone y en Chrome TAPA la parte de abajo; en otros navegadores ENCOGE la ventana.
          await page.evaluate(() => { const n = document.querySelector('#sp-nombre'); n.value = ''; n.focus(); });
          fila.tecladoTapa = (await medir(page)).nombreFin <= alto - TECLADO;
          if (movil) {
            await ventana(alto - TECLADO);
            await page.evaluate(() => document.querySelector('#sp-nombre').scrollIntoView({ block: 'nearest' }));
            fila.tecladoEncoge = (await medir(page)).nombre;
            await foto('2-teclado');
          }
          await page.keyboard.type('Persona de Prueba');
          await ventana(alto);
          await page.evaluate(() => { const r = document.querySelector('.firma-pad input[value="portero_o_conserje"]'); if (r) r.click(); });
          await foto('3-relleno');

          if (caso.n === 30) {
            await page.evaluate(() => { const b = document.querySelector('[data-firma-ver-todo]'); if (b) b.click(); });
            fila.todas = await page.evaluate(() => [...document.querySelectorAll('[data-firma-albaran] tr')].filter((t) => t.getBoundingClientRect().height > 0).length);
            await foto('4-ver-todo');
          }
          const c = await (await page.$('.firma-pad canvas')).boundingBox();
          await page.mouse.move(c.x + c.width * 0.2, c.y + c.height * 0.6);
          await page.mouse.down();
          for (let i = 1; i <= 14; i++) await page.mouse.move(c.x + c.width * (0.2 + 0.04 * i), c.y + c.height * (0.6 + (i % 2 ? -0.2 : 0.1)));
          await page.mouse.up();
          fila.alTrazar = await medir(page);
          await foto('5-firmando');
          await page.evaluate(() => [...document.querySelectorAll('.firma-pad__botones button')].pop().click());
          fila.cerrado = await page.waitForFunction("!document.querySelector('.firma-pad')", { timeout: 5000 }).then(() => true, () => false);
          fila.envio = await page.evaluate(() => {
            const p = window.__peticiones.filter((x) => x.metodo === 'POST' && /firmar/.test(x.ruta));
            return p.map((x) => { const b = JSON.parse(x.cuerpo); b.signatureData = b.signatureData.slice(0, 22); return x.ruta + ' ' + JSON.stringify(b); }).join(' ‖ ');
          });
          fila.errores = await page.evaluate(() => window.__errores);
          await page.close();
        }
      }
    } finally { srv.close(); }
  }
} finally {
  await browser.close();
  antes.limpiar();
}

const si = (x) => (x === null || x === undefined ? '—' : x ? 'sí' : 'NO');
for (const f of filas) {
  if (!f.abierto) { console.log(`${f.etiqueta.padEnd(8)}${f.id}: NO ABRE`); continue; }
  console.log(`${f.etiqueta.padEnd(8)}${f.id.padEnd(28)} cliente/día/lugar ${si(f.quien)} · líneas ${f.lineas}/${f.caso.n} · datos ${f.datos} · nombre ${si(f.nombre)} · calidades ${f.calidadesAlto} px · pie ${si(f.pie)} · «${f.boton || ''}» · teclado tapa/encoge ${si(f.tecladoTapa)}/${si(f.tecladoEncoge)} · al trazar ${si(f.alTrazar.quien)} ${f.alTrazar.lineas} · todas ${f.todas ?? '—'} · cierra ${si(f.cerrado)}`);
}
const de = (e) => filas.filter((f) => f.etiqueta === e);
const malas = [];
for (const f of de('despues')) {
  const a = de('antes').find((x) => x.id === f.id);
  const mal = [];
  if (!f.quien || f.lineas < Math.min(f.caso.n, 2)) mal.push('no se ve lo que se firma');
  if (!f.pie) mal.push('el recuadro o los botones se salen');
  if (f.precio) mal.push('enseña un precio');
  if (f.desborde || f.bajos) mal.push(`desborde ${f.desborde} · controles bajos ${f.bajos}`);
  if (!f.alTrazar || !f.alTrazar.quien || !(f.alTrazar.lineas + f.alTrazar.datos)) mal.push('al trazar no está delante');
  if (f.caso.n === 30 && f.todas !== 30) mal.push(`abiertas ${f.todas} de 30`);
  if (!f.cerrado || !f.envio || !a || f.envio !== a.envio) mal.push(`el envío no es el de antes: ${f.envio} / ${a && a.envio}`);
  if (f.errores && f.errores.length) mal.push(f.errores.join(' | '));
  if (mal.length) malas.push(`${f.id}: ${mal.join(' · ')}`);
}
const deFuera = fuera.filter((u) => !u.startsWith('https://fuera.invalid/'));
console.log(`\nun envío de muestra: ${(de('despues')[0] || {}).envio}`);
console.log(`red: ${controlCortado} controles cortados de ${filas.length} · otras peticiones hacia fuera: ${deFuera.length}`);
console.log(`población: ${filas.length} de ${CASOS.length * 6} · después con defecto: ${malas.length}`);
malas.forEach((m) => console.log('  🔴 ' + m));
const ciego = filas.length !== CASOS.length * 6 || filas.some((f) => !f.abierto) || controlCortado !== filas.length || de('antes').every((f) => f.lineas > 0);
if (malas.length) process.exitCode = 1;
else if (ciego) { console.log('  🔴 NO SUPE MEDIR'); process.exitCode = 2; }
