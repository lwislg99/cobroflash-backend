// SCRUM-2045 · EL ALBARÁN REDUCE LA FOTO GRANDE EN VEZ DE RECHAZARLA.
//
// Una foto de un móvil de 16 MP pesa 6,9 MB (medido en docs/master/SCRUM-2045.md). El albarán miraba el peso
// del fichero ELEGIDO antes de reducirlo y la rechazaba. Aquí se monta el detalle de verdad, se pulsa «Añadir
// foto» y se mira qué viaja. Lo que no mide: el navegador reduciendo una foto real (el lienzo es falso).
import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { cargarDashboard, pintarVista, todos } from './_banco-vistas.mjs';

const RAIZ = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');

/** Las mutaciones que tumban este test (contrato de `scripts/meta-guard-mutaciones.mjs`). */
export const MUTACIONES_QUE_ME_TUMBAN = [
  {
    fichero: 'public/dashboard/js/albaranDetailView.js',
    de: "        if (!file) return;\n        let data;\n",
    a: "        if (!file || file.size > 5 * 1024 * 1024) return;\n        let data;\n",
    cae: 'una foto de 6,9 MB se reduce y se sube',
  },
  {
    fichero: 'public/dashboard/js/albaranDetailView.js',
    de: "          data = await fotoParaGuardar(file, 'obra');\n",
    a: "          data = await fileToBase64(file);\n",
    cae: 'una foto de 6,9 MB se reduce y se sube',
  },
];

const ALB = { id: 77, numero: 'AB-77', estado: 'emitido', fecha: '2026-09-30T08:00:00.000Z', lineas: [{ concepto: 'Tubo', cantidad: 2 }],
  modoValoracion: 'SIN_VALORAR', invoiceId: null, customer: { id: 1, name: 'Ana Ruiz' }, job: { id: 5 } };
const resp = (data) => ({ ok: true, status: 200, statusText: '200', headers: { get: () => 'application/json' },
  json: async () => data, blob: async () => ({}), text: async () => JSON.stringify(data) });
const esperar = (ms = 20) => new Promise((r) => setTimeout(r, ms));

async function subir(foto) {
  const enviadas = [];
  const banco = cargarDashboard(RAIZ, { red: {
    fetch: async (url, o = {}) => {
      if (/\/albaranes\/77\/fotos$/.test(String(url)) && o.method === 'POST') { enviadas.push(JSON.parse(o.body)); return resp({ ok: true }); }
      return resp(/\/admin\/albaranes\/77$/.test(String(url)) ? JSON.parse(JSON.stringify(ALB)) : []);
    },
    navigator: { userAgent: 'banco', language: 'es-ES', onLine: true, serviceWorker: { register: async () => ({}) } },
  } });
  const { ctx } = banco;
  ctx.appModoEmision = 'fiscal';
  ctx.FileReader = class { readAsDataURL(f) { this.result = f._dataUrl; Promise.resolve().then(() => this.onload && this.onload()); } };
  if (typeof ctx.atob !== 'function') ctx.atob = atob;
  ctx.createImageBitmap = async (f) => {
    if (!f._w) throw new Error('no es una imagen');
    return { width: f._w, height: f._h, close() {} };
  };
  const lienzos = [];
  let elegir = null;
  const crear = ctx.document.createElement.bind(ctx.document);
  ctx.document.createElement = (tag) => {
    if (String(tag).toLowerCase() === 'canvas') {
      const l = { width: 0, height: 0, getContext: () => ({ fillRect() {}, drawImage() {} }),
        toDataURL() { lienzos.push([l.width, l.height]); return 'data:image/jpeg;base64,/9j/REDUCIDA'; } };
      return l;
    }
    const n = crear(tag);
    if (String(tag).toLowerCase() === 'input') elegir = n;
    return n;
  };
  const v = await pintarVista(banco, 'renderAlbaranDetailView', ALB.id);
  assert.ok(!v.error, `NO PUDE MIRAR: el detalle no se pinta: ${v.error && v.error.message}`);
  todos(v.contenedor).find((n) => String(n.className || '').includes('overflow-trigger')).click();
  await esperar();
  const boton = todos(ctx.document.body).find((n) => n.tagName === 'BUTTON' && n.dataset && n.dataset.accion === 'btnFoto');
  assert.ok(boton, 'NO PUDE MIRAR: no se ofrece «Añadir foto»');
  elegir = null;
  boton.click();
  await esperar();
  assert.ok(elegir && elegir.type === 'file', 'NO PUDE MIRAR: «Añadir foto» no abre el selector');
  elegir.files = [foto];
  elegir.disparar('change');
  await esperar(40);
  const pantalla = todos(ctx.document.body).map((n) => n.textContent || '').join(' ');
  return { enviadas, lienzos, pantalla };
}
const foto = (w, h, bytes) => ({ name: 'IMG.jpg', type: 'image/jpeg', size: bytes, _w: w, _h: h,
  _dataUrl: 'data:image/jpeg;base64,/9j/' + 'A'.repeat(Math.ceil(bytes * 4 / 3)) });

test('SCRUM-2045 · 🔴 una foto de 6,9 MB se reduce y se sube, no se rechaza por su peso', async () => {
  const r = await subir(foto(4624, 3468, 6.9 * 1024 * 1024));
  assert.deepEqual(r.lienzos, [[1600, 1200]], '🔴 no se ha reducido a 1600 px');
  assert.deepEqual(r.enviadas, [{ data: 'data:image/jpeg;base64,/9j/REDUCIDA', mime: 'image/jpeg' }], '🔴 la foto grande no llega al servidor');
  assert.doesNotMatch(r.pantalla, /como máximo 5 MB/);
});

test('SCRUM-2045 · CONTROL: la foto pequeña del albarán sube tal cual', async () => {
  const f = foto(900, 1200, 87000);
  const r = await subir(f);
  assert.deepEqual(r.lienzos, []);
  assert.deepEqual(r.enviadas, [{ data: f._dataUrl, mime: 'image/jpeg' }]);
});

test('SCRUM-2045 · CONTROL: un fichero grande que no es una foto no se manda, y se dice', async () => {
  const r = await subir(foto(0, 0, 6.9 * 1024 * 1024));
  assert.deepEqual(r.enviadas, []);
  assert.match(r.pantalla, /No se pudo subir la foto\./);
});
