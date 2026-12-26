// SCRUM-307 (T1b) · LO QUE NO SE GUARDA POR UN FALLO DE YAQU NO SE PIERDE, Y EL PAD DICE QUE FALTA.
//
// Dos huecos vistos en yaqu.app con T1 puesto: un 5xx al guardar un campo se llevaba lo tecleado, y el pad
// enseñaba lo guardado sin decir que había algo sin guardar.
//
// Se montan la ficha y el pad REALES en el banco de vistas; se dobla el servidor.
import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { cargarDashboard, todos } from './_banco-vistas.mjs';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

export const MUTACIONES_QUE_ME_TUMBAN = [
  { fichero: 'public/dashboard/js/parteDetailView.js', de: 'fallo.sinRed === true || fallo.status >= 500', a: 'fallo.sinRed === true',
    cae: 'un 5xx al guardar un campo no se lleva lo tecleado' },
  { fichero: 'public/dashboard/js/parteDetailView.js', de: 'fallo.sinRed === true || fallo.status >= 500', a: 'fallo.sinRed === true || fallo.status >= 400',
    cae: 'un 4xx sigue como estaba' },
  { fichero: 'public/dashboard/js/parteDetailView.js', de: "aviso: o.hayCambioSinGuardar === true ? TEXTOS.cambioSinGuardarAlFirmar : '',", a: '',
    cae: 'el pad dice que falta algo' },
  { fichero: 'public/dashboard/js/parteDetailView.js', de: "Object.keys(sinGuardar).length > 0 || lineasSinGuardar", a: 'Object.keys(sinGuardar).length > 0',
    cae: 'también con una línea corregida' },
  { fichero: 'public/dashboard/js/parteDetailView.js', de: 'return Object.keys(sinGuardar).length > 0 || ', a: 'return cuantosSinGuardar() > 0 || ',
    cae: 'un 4xx sigue como estaba' },
  { fichero: 'public/dashboard/js/signaturePad.js', de: 'pie.appendChild(antes);', a: '',
    cae: 'el pad dice que falta algo' },
  { fichero: 'public/dashboard/js/signaturePad.js', de: 'if (alb && alb.aviso) {', a: 'if (alb) {',
    cae: 'CONTROL: con todo guardado' },
];

const AVISO_CAMPO = 'No se ha podido guardar el cambio — vuelve a intentarlo';
const EN_EL_PAD = 'Hay un cambio sin guardar. No va en lo que se firma.';
const BASE = Object.freeze({
  id: 7, numero: 'PT-2026-007', clienteNombre: 'Cliente Banco', jobId: 70, fecha: '2026-09-02T08:00:00.000Z',
  obra: 'Obra de antes', referencia: 'R-9', entrada: '08:00', salida: '11:30', desplazamientos: 1, kilometros: 12,
  tecnicos: ['Uno'], tipo: 'mantenimiento', lineas: [{ id: 'l1', bloque: 'mano_obra', unds: 2, descripcion: 'Revisión' }],
  notas: 'Notas de antes', estado: 'borrador', firmoElCliente: false, firmoElTecnico: false, fotos: [],
  puedeEditarContenido: { ok: true, motivo: null }, puedeEditarPrecios: { ok: true, motivo: null },
});
const attr = (n, a) => (n && n.getAttribute ? n.getAttribute(a) : null);
const con = (c, a, v) => todos(c).filter((x) => attr(x, a) !== null && (v === undefined || attr(x, a) === v));
const pausa = (ms = 8) => new Promise((r) => setTimeout(r, ms));
const fallo = (status) => Object.assign(new Error(`API ${status}`), { status });

async function montar() {
  const s = { guardado: { ...BASE }, gets: 0, patches: 0, romper: null };
  const b = cargarDashboard(RAIZ);
  const doc = b.ctx.document;
  // El DOM del banco no sabe de lienzos; el lienzo no es lo que se mide (misma pieza que SCRUM-466).
  const crear = doc.createElement;
  doc.createElement = function (tag) {
    const n = crear.call(this, tag);
    if (String(tag).toLowerCase() === 'canvas') {
      n.getContext = () => ({ scale() {}, beginPath() {}, moveTo() {}, lineTo() {}, stroke() {}, clearRect() {} });
    }
    return n;
  };
  const c = b.mk('div');
  doc.body.appendChild(c);
  b.ctx.leerFirmasPendientes = async () => ({ estado: b.ctx.GUARDADO, firmas: [] });
  const pedir = async (_ruta, opts = {}) => {
    if ((opts.method || 'GET') === 'GET') { s.gets += 1; return { ...s.guardado }; }
    s.patches += 1;
    if (s.romper) throw s.romper;
    s.guardado = { ...s.guardado, ...JSON.parse(opts.body) };
    return { ...s.guardado };
  };
  await b.ctx.renderParteDetailView(c, 7, { apiRequest: pedir, firmar: async () => ({}) });
  const casilla = (n) => con(c, 'data-parte-campo', n)[0];
  return {
    s, c, casilla,
    escribir: async (n, v) => { casilla(n).value = v; assert.ok(casilla(n).disparar('change') > 0); await pausa(); },
    avisos: (a) => con(c, a).map((x) => x.textContent),
    /** Toca «Firmar» y devuelve los avisos del pad abierto, o `null` si no se ha abierto. */
    pad: async (quien = 'cliente') => {
      con(c, quien === 'cliente' ? 'data-parte-firmar' : 'data-parte-firmar-tecnico')[0].disparar('click');
      await pausa();
      const pad = todos(doc.body).filter((x) => attr(x, 'role') === 'dialog').pop();
      if (!pad) return null;
      const avisos = con(pad, 'data-firma-aviso').map((x) => x.textContent);
      const boton = todos(pad).find((x) => x.textContent === 'Cancelar');
      if (boton) boton.disparar('click');
      return avisos;
    },
  };
}

test('SCRUM-307 T1b · 🔴 un 5xx al guardar un campo no se lleva lo tecleado: se queda, se dice y se reintenta', async () => {
  for (const status of [500, 502, 503]) {
    const f = await montar(); const gets = f.s.gets;
    f.s.romper = fallo(status);
    await f.escribir('notas', 'Tecleado en la obra');
    assert.equal(f.casilla('notas').value, 'Tecleado en la obra', `🔴 ${status}: lo tecleado se ha perdido`);
    assert.deepEqual(f.avisos('data-parte-campo-no-guardado'), [AVISO_CAMPO]);
    assert.equal(f.s.gets, gets, 'no se relee: repintar es lo que se lo llevaba');
    f.s.romper = null;
    f.casilla('notas').disparar('blur'); await pausa();
    assert.equal(f.s.guardado.notas, 'Tecleado en la obra');
    assert.deepEqual(f.avisos('data-parte-campo-no-guardado'), []);
  }
});

test('SCRUM-307 T1b · un 4xx sigue como estaba: se relee, la casilla vuelve a lo guardado y el pad no dice que falte nada', async () => {
  const f = await montar();
  f.s.romper = fallo(400);
  await f.escribir('notas', 'Esto no entra');
  assert.equal(f.casilla('notas').value, 'Notas de antes');
  assert.deepEqual(f.avisos('data-parte-campo-no-guardado'), [AVISO_CAMPO]);
  assert.deepEqual(await f.pad(), [], '🔴 no hay nada en la ficha que falte por guardar');
});

test('SCRUM-307 T1b · 🔴 el pad dice que falta algo, al cliente y al técnico, y se abre igual', async () => {
  const f = await montar();
  f.s.romper = Object.assign(new Error('Failed to fetch'), { sinRed: true });
  await f.escribir('notas', 'Tecleado sin cobertura');
  assert.deepEqual(await f.pad('cliente'), [EN_EL_PAD]);
  assert.deepEqual(await f.pad('tecnico'), [EN_EL_PAD]);
});

test('SCRUM-307 T1b · también con una línea corregida que no se ha guardado', async () => {
  const f = await montar();
  f.s.romper = fallo(500);
  const unds = con(f.c, 'data-linea-unds', '0')[0];
  unds.value = '5'; unds.disparar('change'); await pausa();
  assert.equal(con(f.c, 'data-linea-unds', '0')[0].value, '5');
  // Sin el aviso delante, lo que cuenta es lo que hay en la casilla.
  con(f.c, 'data-aviso-de-fila').forEach((x) => x.remove());
  assert.deepEqual(await f.pad(), [EN_EL_PAD]);
});

test('SCRUM-307 T1b · CONTROL: con todo guardado el pad no añade nada', async () => {
  const f = await montar();
  assert.deepEqual(await f.pad(), []);
  await f.escribir('notas', 'Ésta sí entra');
  assert.deepEqual(await f.pad(), []);
  assert.equal(f.s.patches, 1);
});
