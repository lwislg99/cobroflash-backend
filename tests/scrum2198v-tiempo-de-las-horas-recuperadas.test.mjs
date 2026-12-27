// SCRUM-2198v · «TIEMPO EN LA OBRA» SALE DE LO QUE DICEN LAS CASILLAS, TAMBIÉN DE LAS HORAS RECUPERADAS.
//
// Visto en yaqu.app: salida corregida sin red, cerrar y reabrir. Las casillas traían 07:35 y 09:35 y el tiempo seguía en el de antes
// (6 h 5 min), también después de subir. Con ello, el resto de lo que la ficha calcula y lo que enseña el cuadro de firma.
import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { cargarDashboard, todos } from './_banco-vistas.mjs';

const RAIZ = path.resolve(import.meta.dirname, '..');

export const MUTACIONES_QUE_ME_TUMBAN = [
  { fichero: 'public/dashboard/js/parteDetailView.js', de: 'if (escrito.campos.entrada || escrito.campos.salida) refrescarDuracion();', a: '', cae: '2198v ① al reabrir' },
  { fichero: 'public/dashboard/js/parteDetailView.js', de: "casilla.addEventListener('blur', refrescarDuracion);", a: '', cae: '2198v ② una hora a medias' },
];

const BASE = {
  id: 7, numero: 'PT-2026-007', clienteNombre: 'Cliente Banco', jobId: 70, fecha: '2026-12-02T08:00:00.000Z', obra: 'Obra de antes',
  referencia: 'R-9', entrada: '07:35', salida: '13:40', desplazamientos: 1, kilometros: 12, tecnicos: ['Uno'], tipo: 'mantenimiento',
  lineas: [{ id: 'l1', bloque: 'mano_obra', unds: 2, descripcion: 'Revisión' }], notas: 'Notas de antes', queHayQueHacerPropio: ['Mirar la caldera'],
  estado: 'borrador', firmoElCliente: false, firmoElTecnico: false, fotos: [],
  puedeEditarContenido: { ok: true, motivo: null }, puedeEditarPrecios: { ok: true, motivo: null },
};
const copia = (x) => JSON.parse(JSON.stringify(x));
const attr = (n, a) => (n && n.getAttribute ? n.getAttribute(a) : null);
const con = (c, a, v) => todos(c).filter((x) => attr(x, a) !== null && (v === undefined || attr(x, a) === v));
const pausa = (ms = 12) => new Promise((r) => setTimeout(r, ms));
const sinRed = () => Object.assign(new Error('Failed to fetch'), { sinRed: true });
const fallo = (status, code) => Object.assign(new Error(code), { status, code });

/** Lo que hay en YaQu. Cada móvil tiene su red. `antes`/`despues` rompen un guardado antes o después de escribirlo. */
function servidor(cambios = {}) {
  const s = { parte: { ...copia(BASE), ...cambios }, patches: [], sig: 100, antes: null, despues: null };
  s.firmar = () => { s.parte.estado = 'firmado'; s.parte.puedeEditarContenido = { ok: false, motivo: 'El parte está firmado.' }; };
  s.escribir = (cuerpo) => {
    // Las reglas de la ruta (`partes.routes.ts` y `casarLineasPorIdentidad`): recorta, el hueco es null, una cantidad vacía es 0 y un id que no conoce estrena otro.
    const de = {
      lineas: (v) => v.map((l) => ({ ...l, id: s.parte.lineas.some((x) => x.id === l.id) ? l.id : `n${s.sig++}`, unds: Number(l.unds), descripcion: String(l.descripcion).trim() })),
      tecnicos: (v) => v.map((x) => String(x).trim()).filter(Boolean),
    };
    const recorta = (v) => (typeof v === 'string' ? v.trim() || null : copia(v));
    for (const k of Object.keys(cuerpo)) s.parte[k] = (de[k] || recorta)(cuerpo[k]);
  };
  s.pedir = (movil) => async (ruta, op = {}) => {
    if (!movil.red) throw sinRed();
    if (/\/fotos$/.test(ruta)) return [];
    if ((op.method || 'GET') === 'GET') { if (s.alLeer) await s.alLeer(); return copia(s.parte); }
    const cuerpo = JSON.parse(op.body);
    if (!s.parte.puedeEditarContenido.ok) throw fallo(409, 'parte_locked');
    if (s.antes) await s.antes(cuerpo);
    if (cuerpo.lineas && cuerpo.lineas.some((l) => !Number.isFinite(Number(l.unds)) || !String(l.descripcion ?? '').trim())) throw fallo(400, 'lineas_invalidas');
    s.patches.push(cuerpo);
    s.escribir(cuerpo);
    if (s.despues) await s.despues(cuerpo);
    return copia(s.parte);
  };
  return s;
}

/** Un móvil con el parte abierto. `movil` se conserva de una carga a otra: es el teléfono. */
async function abrir(s, movil = {}, { cuenta = 1 } = {}) {
  movil.red ??= true;
  movil.teclas ??= {};
  const b = cargarDashboard(RAIZ);
  const deEste = movil.teclas;
  b.ctx.localStorage = {
    get length() { return Object.keys(deEste).length; },
    key: (i) => Object.keys(deEste)[i] ?? null,
    getItem: (k) => (k in deEste ? deEste[k] : null),
    setItem: (k, v) => { deEste[k] = String(v); },
    removeItem: (k) => { delete deEste[k]; },
  };
  b.ctx.appMerchantId = cuenta;
  b.ctx.appUserRole = 'admin';
  b.ctx.leerFirmasPendientes = async () => ({ estado: b.ctx.GUARDADO, firmas: [] });
  const relojes = [];
  b.ctx.setInterval = (fn, ms) => { relojes.push({ fn, ms, vivo: true }); return relojes.length; };
  b.ctx.clearInterval = (n) => { if (relojes[n - 1]) relojes[n - 1].vivo = false; };
  const c = b.mk('div');
  b.ctx.document.body.appendChild(c);
  const pads = [];
  const op = { apiRequest: s.pedir(movil), abrirPad: (p) => { pads.push(p); }, firmar: async () => ({}) };
  // Sin IndexedDB en el banco: sin red, la copia del parte es la última que se leyó.
  b.ctx.leerCopiaDeParte = async () => ({ copia: movil.copia ? { parte: copia(movil.copia), guardadaEn: Date.now() } : null });
  b.ctx.guardarCopiaDeParte = async (p) => { movil.copia = copia(p); };
  b.ctx.apuntarEnLaCopia = async () => {};
  await b.ctx.renderParteDetailView(c, 7, op);
  await pausa();
  const f = {
    b, c, pads, movil,
    casilla: (n) => con(c, 'data-parte-campo', n)[0],
    escribir: async (n, v) => { const x = f.casilla(n); x.value = v; assert.ok(x.disparar('change') > 0); await pausa(); },
    vuelve: async () => { movil.red = true; for (const r of relojes.filter((x) => x.vivo && x.ms === 30000)) r.fn(); await pausa(25); },
    avisos: () => con(c, 'data-parte-campo-no-guardado').map((x) => x.textContent),
    firmar: async () => { con(c, 'data-parte-firmar')[0].click(); await pausa(); },
  };
  return f;
}
const tiempo = (f) => todos(con(f.c, 'data-parte-duracion')[0]).map((x) => x._texto || '').filter(Boolean).join(' ').replace(/\s+/g, ' ').trim();
const horas = (f) => [f.casilla('entrada').value, f.casilla('salida').value];
const resumen = (f, k) => con(f.c, 'data-parte-resumen', k)[0].textContent;
const delPad = (p) => Object.fromEntries(p.albaran.datos.map((d) => [d.rotulo, String(d.valor)]));

test('2198v ① al reabrir y al subir, el tiempo es el de las casillas', async () => {
  const s = servidor();
  const a = await abrir(s);
  assert.match(tiempo(a), /6 h 5 min/, '🔴 SUELO');
  a.movil.red = false;
  await a.escribir('salida', '09:35');
  const b = await abrir(s, a.movil);
  assert.deepEqual(horas(b), ['07:35', '09:35'], '🔴 SUELO');
  assert.match(tiempo(b), /2 h$/, '🔴 al reabrir sin red');
  await b.vuelve();
  assert.equal(s.parte.salida, '09:35', '🔴 SUELO: no ha subido');
  assert.match(tiempo(b), /2 h$/, '🔴 después de subir');
  b.movil.red = false; await b.escribir('entrada', '09:00');
  b.movil.red = true;
  const c = await abrir(s, a.movil); // con red desde el principio
  await pausa(30);
  assert.match(tiempo(c), /35 min$/, '🔴 al reabrir con red');
});

test('2198v ① unas horas al revés también se avisan al reabrir', async () => {
  const s = servidor();
  const a = await abrir(s); a.movil.red = false;
  await a.escribir('salida', '06:00');
  const b = await abrir(s, a.movil);
  assert.equal(con(b.c, 'data-parte-duracion')[0].innerHTML.includes('parte-duracion-mal'), true);
});

test('2198v ① si otro cambió la misma hora, el tiempo es el de la casilla, y al elegir la mía cambia con ella', async () => {
  const s = servidor();
  const a = await abrir(s); a.movil.red = false;
  await a.escribir('salida', '09:35');
  s.parte.salida = '10:35'; a.movil.red = true;
  const b = await abrir(s, a.movil);
  assert.deepEqual([horas(b)[1], /3 h$/.test(tiempo(b))], ['10:35', true]);
  con(b.c, 'data-escrito-elegir', 'mia')[0].click(); await pausa();
  assert.deepEqual([horas(b)[1], /2 h$/.test(tiempo(b))], ['09:35', true]);
});

test('2198v ② una hora a medias que vuelve a la de antes: el tiempo vuelve con ella', async () => {
  const f = await abrir(servidor());
  const x = f.casilla('salida');
  x.value = ''; x.validity = { badInput: true }; x.disparar('input'); // borrada la hora, quedan los minutos
  assert.equal(tiempo(f), '', 'SUELO: con una hora a medias no hay tiempo');
  x.disparar('change'); x.disparar('blur'); await pausa();
  assert.equal(x.value, '13:40', 'SUELO');
  assert.match(tiempo(f), /6 h 5 min/);
});

test('2198v ③ lo demás que calcula la ficha ya salía de lo recuperado', async () => {
  const s = servidor();
  const a = await abrir(s); a.movil.red = false;
  for (const [k, v] of [['obra', 'Calle Nueva 1'], ['tecnicos', 'Uno, Dos'], ['notas', 'Cuadro cambiado']]) await a.escribir(k, v);
  const b = await abrir(s, a.movil);
  assert.deepEqual([/Calle Nueva 1/.test(resumen(b, 'obra')), resumen(b, 'tecnicos'), resumen(b, 'notas')], [true, 'Uno, Dos', 'Cuadro cambiado']);
});

test('2198v ③ el cuadro de firma: sin subir enseña lo de YaQu y lo avisa; subido, lo nuevo', async () => {
  const s = servidor();
  const a = await abrir(s); a.movil.red = false;
  await a.escribir('salida', '09:35');
  await a.firmar();
  const T = a.b.ctx.PARTE_TEXTOS;
  assert.equal(a.pads.length, 1, '🔴 SUELO');
  assert.deepEqual([delPad(a.pads[0])[T.salida], a.pads[0].albaran.aviso], ['13:40', T.cambioSinGuardarAlFirmar]);
  const b = await abrir(s, a.movil);
  await b.vuelve();
  await b.firmar(); await pausa(30);
  assert.deepEqual([delPad(b.pads.at(-1))[T.salida], b.pads.at(-1).albaran.aviso], ['09:35', '']);
});
