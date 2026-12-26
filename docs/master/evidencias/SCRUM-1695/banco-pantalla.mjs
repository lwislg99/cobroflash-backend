// SCRUM-1695 · banco de la pantalla: el parte firmado, «Partes por valorar» y la hoja de alta, a 390 y 1280.
// Uso, desde la raíz del árbol: node docs/master/evidencias/SCRUM-1695/banco-pantalla.mjs <carpeta de capturas>
// Red simulada con la forma del contrato de S1. Sale con 1 si algo no cuadra.
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import puppeteer from 'puppeteer-core';
import { servirListas, abrirNavegador, abrirVista } from '../../../../scripts/_banco-lista.mjs';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../../..');
const OUT = process.argv[2];
if (!OUT) { console.error('falta la carpeta de capturas'); process.exit(2); }
fs.mkdirSync(OUT, { recursive: true });

const SI = { situacionAlbaran: 'sin_albaran', puedeHacerAlbaran: { ok: true, motivo: null } };
const NO = { situacionAlbaran: 'en_albaran', puedeHacerAlbaran: { ok: false, motivo: 'en_albaran' } };
const linea = { id: 'l1', bloque: 'mano_obra', unds: 2, descripcion: 'Cambio de grifo', precioUnitario: 30, tipoIva: 21, importe: 60 };
const parte = (extra) => ({
  id: 13, jobId: 79, customerId: 5, numero: 'PT-2026-013', clienteNombre: 'Comunidad de Propietarios Avenida de la Constitución 118',
  fecha: '2026-11-10T08:00:00.000Z', obra: 'Baño', referencia: '', entrada: '09:00', salida: '11:00', desplazamientos: 0, kilometros: 0,
  tecnicos: [], tipo: 'averia', lineas: [linea], notas: '', estado: 'firmado', firmoElCliente: true, firmoElTecnico: true,
  firmadoPorNombre: 'Ana', firmadoTecnicoNombre: 'Israel', puedeEditarContenido: { ok: false, motivo: 'El parte ya está firmado.' },
  puedeEditarPrecios: { ok: true, motivo: null }, invoiceId: null, sinValorar: false, totalBase: 60, ...SI, ...extra,
});
const job = {
  id: 79, status: 'en_curso', createdAt: '2026-09-01T09:00:00Z', titulo: 'Reforma baño', customer: { id: 5, name: 'Comunidad de Propietarios Avenida de la Constitución 118', phone: '600000000', mobile: null },
  asignados: [], operario: null, albaranes: [], gastos: [], notes: '', invoices: [], quote: null, direccion: null, totalAceptado: 0, totalCobrado: 0,
  partes: [{ ...parte(), lineas: undefined }, { ...parte({ id: 20, numero: 'PT-2026-020', ...NO }), lineas: undefined }],
};
const datos = (p) => `(function(ruta,o){
  if (o && o.method === 'PATCH') return ${JSON.stringify(p)};
  if (/oficina\\/pendientes/.test(ruta)) return { pendientes: [{ id: 13, numero: 'PT-2026-013', clienteNombre: 'Comunidad', obra: 'Baño', lineas: [{}] }], firmadosLeidos: 1 };
  if (/partes\\/13\\/oficina/.test(ruta)) return ${JSON.stringify({ ...p, sinValorar: true, totalBase: 0, lineas: [{ ...linea, precioUnitario: null, tipoIva: null, importe: null }] })};
  if (/partes\\/13$/.test(ruta)) return ${JSON.stringify(p)};
  if (/albaranes\\/serie/.test(ruta)) return { siguiente: 'AB260008' };
  if (/admin\\/jobs\\/79$/.test(ruta)) return ${JSON.stringify(job)};
  if (/partes/.test(ruta)) return { partes: [] };
  if (/merchant/.test(ruta)) return { id: 1, name: 'Fontanería Soler' };
  return []; })`;
const rutas = [
  { ruta: '/parte', fnVista: 'renderParteDetailView', args: '[13]', datos: datos(parte()), n5: 1, facturar: 1 },
  { ruta: '/parte-una-firma', fnVista: 'renderParteDetailView', args: '[13]', datos: datos(parte({ firmoElTecnico: false, firmadoTecnicoNombre: null })), n5: 1, facturar: 1 },
  { ruta: '/parte-en-albaran', fnVista: 'renderParteDetailView', args: '[13]', datos: datos(parte(NO)), n5: 0, facturar: 0 },
  { ruta: '/oficina', fnVista: 'renderPartesOficinaView', args: '[{ parteId: 13 }]', datos: datos(parte()), n5: 1, facturar: 1, guardar: true },
  { ruta: '/oficina-en-albaran', fnVista: 'renderPartesOficinaView', args: '[{ parteId: 13 }]', datos: datos(parte(NO)), n5: 0, facturar: 0, guardar: true },
  { ruta: '/hoja', fnVista: 'renderJobDetailView', args: '[79, { parteId: 13 }]', datos: datos(parte()), n5: 0, n13: 'Desde el parte PT-2026-013', casilla: 0,
    facturar: 1 }, // detrás de la hoja, la ficha: la fila del 13 (sin albarán) la ofrece y la del 20 (en albarán) no
  { ruta: '/hoja-sin-elegir', fnVista: 'renderJobDetailView', args: '[79, { quoteId: 77 }]', datos: datos(parte()), n5: 0, casilla: 1, facturar: 1 },
].map((r) => ({ ...r, modoEmision: 'fiscal' }));

let fallos = 0;
const { browser } = await abrirNavegador(puppeteer);
const { srv, puerto } = await servirListas(path.join(RAIZ, 'public'), rutas);
for (const [w, h] of [[390, 844], [1280, 900]]) for (const r of rutas) {
  const { page, errores } = await abrirVista(browser, puerto, r.ruta, w, h);
  // El modo de los documentos lo pone app.js, que aquí no se carga: se fija y se repinta la vista.
  await page.evaluate(async (fn, args) => {
    window.appDocumentoSuelto = 'factura';
    document.querySelectorAll('.modal-overlay').forEach((o) => o.remove());
    await window[fn](document.getElementById('view-container'), ...args);
    await new Promise((x) => setTimeout(x, 250));
  }, r.fnVista, new Function(`return ${r.args}`)());
  if (r.guardar) {
    await page.evaluate(() => [...document.querySelectorAll('button')].find((b) => b.textContent === 'Guardar precios').click());
    await new Promise((x) => setTimeout(x, 400));
  }
  const m = await page.evaluate(() => {
    const caja = (n) => { const q = n.getBoundingClientRect(); return { x: Math.round(q.left), y: Math.round(q.top), an: Math.round(q.width), al: Math.round(q.height), letra: getComputedStyle(n).fontSize }; };
    const n5 = [...document.querySelectorAll('[data-parte-albaran]')];
    const bloque = document.querySelector('[data-parte-salida], #po-detalle .customers-card');
    const n13 = document.querySelector('[data-alb-origen-parte]');
    return {
      n5: n5.map((b) => ({ texto: b.textContent, ...caja(b) })),
      botones: bloque ? [...bloque.querySelectorAll('button')].filter((b) => b.offsetParent).map((b) => `${b.textContent} ${JSON.stringify(caja(b))} ${/btn-primary/.test(b.className) ? 'PRIMARIO' : ''}`) : [],
      primarios: bloque ? [...bloque.querySelectorAll('.btn-primary')].filter((b) => b.offsetParent).length : 0,
      facturar: [...document.querySelectorAll('[data-parte-emision]')].filter((b) => b.offsetParent).length,
      casilla: [...document.querySelectorAll('.modal-overlay label')].filter((l) => l.textContent === 'Incluir precios en el albarán' && l.offsetParent).length,
      n13: n13 ? { texto: n13.textContent, ...caja(n13) } : null,
      desborde: document.documentElement.scrollWidth - document.documentElement.clientWidth,
    };
  });
  const mal = [];
  if (m.n5.length !== r.n5) mal.push(`N5 ×${m.n5.length}, esperado ×${r.n5}`);
  if (m.n5.some((b) => b.al < (w === 390 ? 44 : 36))) mal.push('N5 más bajo que sus vecinos');
  if (m.primarios > 1) mal.push('dos primarios');
  if (m.facturar !== r.facturar) mal.push(`«+ Nueva factura» ×${m.facturar}, esperado ×${r.facturar}`);
  if (r.casilla !== undefined && m.casilla !== r.casilla) mal.push(`casilla de precios ×${m.casilla}, esperado ×${r.casilla}`);
  if (m.desborde > 0) mal.push(`desborde ${m.desborde}`);
  if (r.n13 && (!m.n13 || m.n13.texto !== r.n13)) mal.push('falta N13');
  if (errores.length) mal.push(`errores: ${errores.join(' | ')}`);
  const objetivo = await page.$('[data-parte-albaran]');
  if (objetivo) await objetivo.evaluate((n) => n.scrollIntoView({ block: 'center' }));
  await page.screenshot({ path: path.join(OUT, `1695-${w}${r.ruta.replace('/', '-')}.png`) });
  if (mal.length) fallos++;
  console.log(mal.length ? 'MAL' : 'BIEN', w, r.ruta, JSON.stringify(m), mal.join(' · '));
  await page.close();
}
srv.close();
await browser.close();
console.log(`${rutas.length * 2 - fallos} de ${rutas.length * 2} vistas bien`);
process.exit(fallos ? 1 : 0);
