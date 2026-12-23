// SCRUM-2171 · EL AVISO DE LA FOTO QUE NO SE ABRE NO HABLA DE UN TICKET DONDE NO HAY TICKET.
//
// «…haz una captura de pantalla del ticket» salía también al subir fotos de obra. Aquí se montan las tres
// pantallas que suben fotos de obra y enseñan el aviso (parte, trabajo y presupuesto) con la función DE VERDAD y
// una foto que el navegador no abre, y se lee lo pintado. El lado del gasto, además de aquí, lo fija en su
// pantalla `scrum1425`. El albarán no enseña este aviso: dice «No se pudo subir la foto.» (`scrum2045b`).
import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { cargarDashboard, todos, pintarVista } from './_banco-vistas.mjs';

const RAIZ = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const DE_OBRA = 'No hemos podido abrir esta foto. Prueba con otra o haz una captura de pantalla de la foto.';
const DEL_TICKET = 'No hemos podido abrir esta foto. Prueba con otra o haz una captura de pantalla del ticket.';

/** Las mutaciones que tumban este test (contrato de `scripts/meta-guard-mutaciones.mjs`). */
export const MUTACIONES_QUE_ME_TUMBAN = [
  {
    // La foto de obra vuelve a hablar del ticket.
    fichero: 'public/dashboard/js/expensesView.js',
    de: "uso === 'obra' ? AVISO_FOTO_DE_OBRA_NO_SE_ABRE : AVISO_FOTO_NO_SE_ABRE;",
    a: 'AVISO_FOTO_NO_SE_ABRE;',
    cae: 'SCRUM-2171 · 🔴 EL PARTE: la foto que no se abre lo dice sin hablar del ticket',
  },
  {
    // Y el gasto deja de hablar de él.
    fichero: 'public/dashboard/js/expensesView.js',
    de: "uso === 'obra' ? AVISO_FOTO_DE_OBRA_NO_SE_ABRE : AVISO_FOTO_NO_SE_ABRE;",
    a: 'AVISO_FOTO_DE_OBRA_NO_SE_ABRE;',
    cae: 'SCRUM-2171 · ✅ cada motivo por el que una foto no vale lleva el aviso de SU uso',
  },
];

const attr = (n, a) => (n && n.getAttribute ? n.getAttribute(a) : null);
const conAttr = (raiz, a, v) => todos(raiz).filter((x) => attr(x, a) !== null && (v === undefined || attr(x, a) === v));
const textoDe = (n) => todos(n).map((x) => x._texto || '').join('').replace(/\s+/g, ' ').trim();
const esperar = async (veces = 14) => { for (let i = 0; i < veces; i++) await new Promise((r) => setTimeout(r, 0)); };

const DATOS = 'data:image/jpeg;base64,' + Buffer.from('esto no es una imagen').toString('base64');
const NO_SE_ABRE = { name: 'obra.jpg', type: 'image/jpeg', size: 40, _dataUrl: DATOS };

/** El dashboard con la red de abrir fotos del navegador: `file._mide` es [ancho, alto], o no se abre. */
function banco() {
  const b = cargarDashboard(RAIZ);
  const { ctx } = b;
  ctx.FileReader = class { readAsDataURL(f) { this.result = f._dataUrl; Promise.resolve().then(() => this.onload && this.onload()); } };
  if (typeof ctx.atob !== 'function') ctx.atob = atob;
  ctx.createImageBitmap = async (f) => {
    if (!f._mide) throw new Error('The source image could not be decoded.');
    return { width: f._mide[0], height: f._mide[1], close() {} };
  };
  ctx.URL = { createObjectURL: () => 'blob:falso', revokeObjectURL() {} };
  ctx.Image = class { decode() { return Promise.reject(new Error('EncodingError')); } };
  return b;
}

async function elegir(raiz, marca) {
  const fichero = conAttr(raiz, marca, '1')[0];
  assert.ok(fichero, `SUELO: no hay selector de foto (${marca})`);
  fichero.files = [NO_SE_ABRE];
  fichero.disparar('change');
  await esperar();
}

/** Lo que dice la pantalla y lo que se ha mandado. */
function comprobar(raiz, enviadas) {
  const pintado = textoDe(raiz);
  assert.ok(pintado.includes(DE_OBRA), '🔴 no sale el aviso firmado para la foto de obra');
  assert.ok(!pintado.includes('del ticket'), '🔴 habla «del ticket» donde no hay ningún ticket');
  assert.deepEqual(enviadas, [], '🔴 una foto que no se abre se ha mandado');
}

test('SCRUM-2171 · 🔴 EL PARTE: la foto que no se abre lo dice sin hablar del ticket', async () => {
  const { ctx, mk } = banco();
  const c = mk('div');
  const enviadas = [];
  const parte = {
    id: 17, numero: 'PT-2026-009', clienteNombre: 'Cliente de pruebas', jobId: 77, fecha: '2026-12-03T08:00:00.000Z',
    obra: null, referencia: null, entrada: '09:10', salida: '11:40', desplazamientos: 1, kilometros: 8, tecnicos: [], tipo: null,
    lineas: [{ bloque: 'mano_obra', unds: 1, descripcion: 'Revisión' }], notas: null, estado: 'borrador',
    firmoElCliente: false, firmoElTecnico: false, puedeEditarContenido: { ok: true, motivo: null },
    puedeEditarPrecios: { ok: true, motivo: null }, visitaN: null, visitaM: null, fotos: [],
  };
  const apiRequest = async (ruta, o = {}) => {
    if (o.method) { enviadas.push(`${o.method} ${ruta}`); return {}; }
    return ruta === '/admin/partes/17' ? parte : [];
  };
  assert.equal(await ctx.renderParteDetailView(c, 17, { apiRequest }), true, 'SUELO: la ficha no se pintó');
  await elegir(c, 'data-parte-foto-fichero');
  comprobar(c, enviadas);
});

test('SCRUM-2171 · 🔴 EL TRABAJO: la foto que no se abre lo dice sin hablar del ticket', async () => {
  const b = banco();
  const enviadas = [];
  const job = {
    id: 7, status: 'en_curso', createdAt: '2026-12-01T09:00:00Z', titulo: 'Avería calentador', customer: { id: 3, name: 'Sr. Ruiz' },
    asignados: [], operario: null, quoteId: null, quote: null, albaranes: [], partes: [], notes: '', direccion: null, invoices: [],
  };
  b.ctx.apiRequest = async (u, o = {}) => {
    if (o.method === 'POST' && /\/fotos$/.test(u)) { enviadas.push(u); return {}; }
    if (u === '/admin/jobs/7/fotos') return { grupos: [], delTrabajo: [], destino: { tipo: 'trabajo' } };
    if (/\/admin\/jobs\/7\/gastos$/.test(u)) return { gastos: [] };
    if (/^\/admin\/jobs\/7$/.test(u)) return job;
    if (/\/admin\/team/.test(u)) return [];
    if (/\/admin\/partes/.test(u)) return { partes: [] };
    return {};
  };
  b.ctx.appUserRole = 'tecnico';
  const r = await pintarVista(b, 'renderJobDetailView', 7);
  assert.equal(r.error, null, `SUELO: la ficha no monta (${r.error && r.error.message})`);
  await esperar();
  await elegir(b.ctx.document.body, 'data-trabajo-foto-fichero');
  comprobar(b.ctx.document.body, enviadas);
});

test('SCRUM-2171 · 🔴 EL PRESUPUESTO: la foto que no se abre lo dice sin hablar del ticket', async () => {
  const { ctx } = banco();
  const enviadas = [];
  const hueco = ctx.document.createElement('div');
  ctx.document.body.appendChild(hueco);
  const apiRequest = async (u, o = {}) => {
    if (o.method) { enviadas.push(`${o.method} ${u}`); return {}; }
    return { editable: true, fotos: [] };
  };
  await ctx.documentoPintarFotos(hueco, { url: '/admin/quotes/11/fotos', rutaQuitar: (id) => `/admin/quotes/11/fotos/${id}`, apiRequest, confirmarQuitar: '' });
  await esperar();
  await elegir(hueco, 'data-documento-foto-fichero');
  comprobar(hueco, enviadas);
});

test('SCRUM-2171 · ✅ cada motivo por el que una foto no vale lleva el aviso de SU uso', async () => {
  const motivos = [
    ['no se abre', NO_SE_ABRE],
    ['se abre sin ancho ni alto', { ...NO_SE_ABRE, _mide: [0, 0] }],
    ['no cabe ni reducida', { ...NO_SE_ABRE, _mide: [4000, 3000] }],
  ];
  for (const [uso, aviso] of [['obra', DE_OBRA], ['ticket', DEL_TICKET]]) {
    for (const [motivo, foto] of motivos) {
      const { ctx } = banco();
      const crear = ctx.document.createElement.bind(ctx.document);
      ctx.document.createElement = (tag) => (String(tag).toLowerCase() !== 'canvas' ? crear(tag) : {
        width: 0, height: 0, getContext: () => ({ fillRect() {}, drawImage() {} }), toDataURL: () => 'x'.repeat(2 * 1024 * 1024),
      });
      await assert.rejects(ctx.fotoParaGuardar(foto, uso), (e) => {
        assert.equal(e.textoAprobado, aviso, `🔴 ${uso} · ${motivo}`);
        return true;
      }, `🔴 ${uso} · ${motivo}: la foto ha pasado`);
    }
  }
});
