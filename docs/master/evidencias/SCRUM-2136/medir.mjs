// docs/master/evidencias/SCRUM-2136/medir.mjs — SCRUM-2136, EN NAVEGADOR (Edge/Chromium, puppeteer-core).
//
// Uso:  node docs/master/evidencias/SCRUM-2136/medir.mjs <carpeta de capturas> [--a4]
//
// Monta lo REAL (hojas del panel + parteDetailView.js) por `renderParteDetailView`, a 390 y a 1280, con la red
// doblada (el dictado contesta una propuesta fija) y la IA encendida: en producción está oculta (SCRUM-1996).
// Mide, no juzga más que la ceguera. No escribe en ninguna base ni sale a la red.
//
// `--a4`: además, en el parte sin líneas, oculta a mano el título de los bloques vacíos. Es el ensayo de la
// opción A4 (qué se vería), no lo que hace el código.
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import puppeteer from 'puppeteer-core';
import { lanzarNavegador } from '../../../../scripts/_navegador.mjs';
import { levantarServidor } from '../../../../scripts/_servidor.mjs';
import { enlacesDelPanel, TIPOS_DE_FUENTE, esperarFuentes, cegueraDeLaFuente } from '../../../../scripts/_hojas-del-panel.mjs';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../../..');
const PUBLIC = path.join(RAIZ, 'public');
const SALIDA = process.argv[2];
const A4 = process.argv.includes('--a4');
if (!SALIDA) { console.error('falta la carpeta de capturas'); process.exit(2); }
fs.mkdirSync(SALIDA, { recursive: true });

const LINEAS = [
  { id: 'a', bloque: 'mano_obra', unds: 1, descripcion: 'Cambio de latiguillos del lavabo y llave de escuadra' },
  { id: 'b', bloque: 'mano_obra', unds: 2.5, descripcion: 'Horas de trabajo' },
  { id: 'c', bloque: 'materiales', unds: 12, descripcion: 'Latiguillos de 40 centímetros' },
];
const BASE = {
  id: 7, numero: 'PT-2026-005', clienteNombre: 'Cliente QA', fecha: '2026-11-10T08:00:00Z', obra: '', referencia: '',
  entrada: '09:10', salida: '11:40', desplazamientos: 2, kilometros: 12, tecnicos: ['Operario QA'], tipo: 'reparacion', notas: '',
  firmoElCliente: false, firmoElTecnico: false, puedeEditarPrecios: { ok: true, motivo: null },
};
const FIRMADO = { ...BASE, estado: 'firmado', lineas: LINEAS, puedeEditarContenido: { ok: false, motivo: 'firmado' } };
const BORRADOR = { ...BASE, estado: 'borrador', lineas: [], puedeEditarContenido: { ok: true, motivo: null } };
const PROPUESTA = {
  propuesta: {
    vacia: false, sinBloque: [], datosRetirados: [],
    mano_obra: [
      { unds: 1, descripcion: 'Cambio de latiguillos del lavabo y llave de escuadra, con sellado de la junta de la encimera' },
      { unds: null, descripcion: 'Revisión de sifón' },
    ],
    materiales: [{ unds: 2, descripcion: 'Latiguillos de acero inoxidable de 40 centímetros con rosca de media pulgada' }],
  },
  avisos: { cantidadesRetiradas: 'Falta la cantidad — ponla tú', datosRetirados: '', sin_lineas_reconocidas: '' },
};

const html = '<!doctype html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">'
  + enlacesDelPanel(PUBLIC) + '</head><body><main style="padding:12px"><div id="ficha"></div></main>'
  + '<script>window.appLocale={currency:"EUR"};</script>'
  + '<script src="/dashboard/js/api.js"></script><script src="/dashboard/js/parteDetailView.js"></script>'
  + '<script>window.iaMostrarSoloSiDisponible=function(){};</script></body></html>';
const app = express();
app.get('/__parte.html', (_q, r) => r.type('html').send(html));
app.use((req, res, next) => {
  const f = path.join(PUBLIC, req.path.replace(/^\//, ''));
  if (!f.startsWith(PUBLIC) || !fs.existsSync(f) || !fs.statSync(f).isFile()) return next();
  res.type(TIPOS_DE_FUENTE[path.extname(f)] || path.extname(f)).send(fs.readFileSync(f));
});
const srv = http.createServer(app);
const puerto = await levantarServidor(srv, 0);

const ABRIR = new Function('parte', 'propuesta', `
  return window.renderParteDetailView(document.getElementById('ficha'), 7, { apiRequest: function (u, o) {
    return Promise.resolve(/dictado$/.test(u) ? propuesta : /partes.7$/.test(u) ? parte : {});
  } }).then(function (ok) {
    var b = document.querySelector('[data-dictado-ordenar]');
    if (!b) return ok;
    document.querySelector('[data-dictado-texto]').value = 'dictado';
    b.click();
    return new Promise(function (r) { setTimeout(function () { r(ok); }, 200); });
  });`);

const ENSAYO_A4 = new Function(`
  document.querySelectorAll('.parte-bloque').forEach(function (s) {
    if (s.querySelector('[data-parte-sin-lineas]')) s.querySelector('.parte-paso-titulo').hidden = true;
  });`);

const MEDIR = new Function(`
  var lista = function (s) { return Array.prototype.slice.call(document.querySelectorAll(s)); };
  var r1 = function (n) { return Math.round(n * 10) / 10; };
  // La TINTA del texto, no la celda: las dos celdas miden lo mismo aunque el texto vaya a lados distintos.
  var tinta = function (e) { var g = document.createRange(); g.selectNodeContents(e); var b = g.getBoundingClientRect(); return { izq: r1(b.left), der: r1(b.right) }; };
  return {
    ventana: window.innerWidth, sobraAncho: document.documentElement.scrollWidth - window.innerWidth,
    columnas: lista('.parte-bloque').map(function (s) {
      return { bloque: s.getAttribute('data-parte-bloque'), cabecera: tinta(s.querySelector('th.parte-col-unds')),
        cantidades: Array.prototype.slice.call(s.querySelectorAll('td.parte-col-unds')).map(function (t) { return Object.assign({ texto: t.textContent }, tinta(t)); }) };
    }),
    propuesta: lista('[data-propuesta-desc]').map(function (d) {
      var b = d.getBoundingClientRect();
      return { etiqueta: d.tagName, ancho: r1(b.width), alto: r1(b.height), cortaAncho: d.scrollWidth - d.clientWidth, cortaAlto: d.scrollHeight - d.clientHeight };
    }),
    titulos: lista('h4').filter(function (h) { return h.offsetParent !== null && /^(Mano de obra|Materiales)$/.test(h.textContent.trim()); }).map(function (h) { return h.textContent.trim(); }),
    anadirLinea: lista('.parte-anadir').filter(function (b) { return b.offsetParent !== null; }).length,
  };`);

const navegador = await lanzarNavegador(puppeteer);
const salida = {};
let ciego = false;
const CASOS = [['firmado', FIRMADO], ['propuesta', BORRADOR], ['propuesta-con-lineas', { ...BORRADOR, lineas: LINEAS }]];
if (A4) CASOS.push(['ensayo-a4', BORRADOR]);
try {
  for (const v of [{ width: 390, height: 844, isMobile: true, hasTouch: true }, { width: 1280, height: 900 }]) {
    for (const [nombre, parte] of CASOS) {
      const p = await navegador.newPage();
      p.on('pageerror', (e) => { ciego = true; console.error('error de página:', e.message); });
      await p.setViewport(v);
      await p.goto(`http://127.0.0.1:${puerto}/__parte.html`, { waitUntil: 'load' });
      await p.evaluate('localStorage.clear()');
      const letra = cegueraDeLaFuente(await esperarFuentes(p), nombre);
      const ok = await p.evaluate(ABRIR, parte, PROPUESTA);
      if (nombre === 'ensayo-a4') await p.evaluate(ENSAYO_A4);
      const m = await p.evaluate(MEDIR);
      if (ok !== true || letra || m.columnas.length !== 2 || (nombre !== 'firmado' && m.propuesta.length !== 3)) {
        ciego = true;
        console.error('CIEGO', nombre, v.width, ok, letra, m.propuesta.length);
      }
      salida[`${nombre}-${v.width}`] = m;
      await p.screenshot({ path: path.join(SALIDA, `${nombre}-${v.width}.png`), fullPage: true });
      await p.close();
    }
  }
} finally { await navegador.close(); srv.close(); }
fs.writeFileSync(path.join(SALIDA, 'medidas.json'), JSON.stringify(salida, null, 1) + '\n');
for (const [k, m] of Object.entries(salida)) {
  console.log(`${k} · sobra ${m.sobraAncho}px · títulos ${m.titulos.join('|')} · «Añadir línea» ${m.anadirLinea}`);
  if (k.startsWith('firmado')) for (const c of m.columnas) console.log(`   ${c.bloque}: Cant. ${c.cabecera.izq}–${c.cabecera.der} · ` + c.cantidades.map((x) => `${x.texto} ${x.izq}–${x.der}`).join(' · '));
  for (const d of m.propuesta) console.log(`   ${d.etiqueta} ${d.ancho}×${d.alto} · cortado ancho ${d.cortaAncho} alto ${d.cortaAlto}`);
}
process.exit(ciego ? 2 : 0);
