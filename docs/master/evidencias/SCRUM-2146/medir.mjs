// docs/master/evidencias/SCRUM-2146/medir.mjs — SCRUM-2146, EN NAVEGADOR (Edge/Chromium, puppeteer-core).
//
// Uso:  node docs/master/evidencias/SCRUM-2146/medir.mjs <carpeta de capturas> [carpeta public de otra version]
//
// Monta lo REAL (hojas del panel + las vistas) por `renderParteDetailView`, a 390 y a 1280, con la red doblada.
// Abre «Técnicos», marca a uno y escribe a otro con el teclado. No escribe en ninguna base ni sale a la red.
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
const PUBLIC = process.argv[3] ? path.resolve(process.argv[3]) : path.join(RAIZ, 'public');
const SALIDA = process.argv[2];
if (!SALIDA) { console.error('falta la carpeta de capturas'); process.exit(2); }
fs.mkdirSync(SALIDA, { recursive: true });

const html = '<!doctype html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">'
  + enlacesDelPanel(PUBLIC) + '</head><body><main style="padding:12px"><div id="ficha"></div></main>'
  + '<script>window.appLocale={currency:"EUR"};window.appUserRole="admin";</script>'
  + '<script src="/dashboard/js/api.js"></script><script src="/dashboard/js/jobAsignados.js"></script><script src="/dashboard/js/parteTecnicos.js"></script><script src="/dashboard/js/parteDetailView.js"></script>'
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

const EQUIPO = [{ id: null, name: 'Reformas Sol', isOwner: true, status: 'active' }, { id: 1, name: 'Operario QA', status: 'active' },
  { id: 2, name: 'María de los Ángeles Fernández-Villaverde Etxeberria', status: 'active' }, { id: 3, name: 'Luis', status: 'active' }];
const PARTE = {
  id: 7, numero: 'PT-2026-005', clienteNombre: 'Cliente QA', fecha: '2026-11-10T08:00:00Z', obra: '', referencia: '', lineas: [],
  entrada: '09:10', salida: '11:40', desplazamientos: 2, kilometros: 12, tecnicos: ['Paco el de siempre'], tipo: 'reparacion', notas: '',
  estado: 'borrador', firmoElCliente: false, firmoElTecnico: false,
  puedeEditarContenido: { ok: true, motivo: null }, puedeEditarPrecios: { ok: true, motivo: null },
};
const ABRIR = new Function('parte', 'equipo', `
  window.enviadas = [];
  return window.renderParteDetailView(document.getElementById('ficha'), 7, { apiRequest: function (u, o) {
    if (o && o.method === 'PATCH') { window.enviadas.push(o.body); return Promise.resolve({}); }
    return Promise.resolve(/admin.team$/.test(u) ? equipo : /partes.7$/.test(u) ? parte : {});
  } });`);
const MEDIR = new Function(`
  var lista = function (s) { return Array.prototype.slice.call(document.querySelectorAll(s)); };
  var caja = function (e) { var b = e.getBoundingClientRect(); return [Math.round(b.width), Math.round(b.height)].join('x'); };
  var hueco = document.querySelector('[data-parte-campo="tecnicos"]');
  return {
    sobraAncho: document.documentElement.scrollWidth - window.innerWidth,
    filas: lista('.parte-tecnicos .job-asignados-fila').map(function (f) { return f.textContent + ' ' + caja(f) + (f.querySelector('input').checked ? ' marcado' : ''); }),
    hueco: { valor: hueco.value, pista: hueco.placeholder, caja: caja(hueco), rotulo: hueco.closest('label').querySelector('.parte-campo-rotulo').textContent },
    resumen: document.querySelector('[data-parte-resumen="tecnicos"]').textContent, enviadas: window.enviadas,
  };`);
const navegador = await lanzarNavegador(puppeteer);
const salida = {};
let ciego = false;
try {
  for (const v of [{ width: 390, height: 844, isMobile: true, hasTouch: true }, { width: 1280, height: 900 }]) {
    const p = await navegador.newPage();
    p.on('pageerror', (e) => { ciego = true; console.error('error de página:', e.message); });
    await p.setViewport(v);
    await p.goto(`http://127.0.0.1:${puerto}/__parte.html`, { waitUntil: 'load' });
    const letra = cegueraDeLaFuente(await esperarFuentes(p), String(v.width));
    const ok = await p.evaluate(ABRIR, PARTE, EQUIPO);
    const foto = async (nombre) => {
      await new Promise((r) => setTimeout(r, 250));
      salida[`${nombre}-${v.width}`] = await p.evaluate(MEDIR);
      await (await p.$('[data-parte-datos-del-parte]')).screenshot({ path: path.join(SALIDA, `${nombre}-${v.width}.png`) });
    };
    await p.click('[data-parte-plegable="tecnicos"] > summary');
    await foto('abierto');
    const marca = await p.$('[data-parte-tecnico="Operario QA"]');
    if (marca) await marca.click();
    await p.click('[data-parte-campo="tecnicos"]');
    await p.keyboard.press('End');
    await p.keyboard.type(', Ayudante nuevo, luis');
    await p.keyboard.press('Tab');
    await foto('elegido');
    if (ok !== true || letra) { ciego = true; console.error('CIEGO', v.width, ok, letra); }
    await p.close();
  }
} finally { await navegador.close(); srv.close(); }
fs.writeFileSync(path.join(SALIDA, 'medidas.json'), JSON.stringify(salida, null, 1) + '\n');
console.log(JSON.stringify(salida, null, 1));
process.exit(ciego ? 2 : 0);
