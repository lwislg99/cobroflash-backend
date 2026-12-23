// tests/scrum1682b-horas-dichas-al-tiempo.test.mjs — SCRUM-1682
//
// «Las horas van a "Tiempo en la obra", sin línea» (Javier, SCRUM-1682 c.21938), en la PANTALLA: la
// propuesta enseña el tiempo dicho y «Añadir al parte» lo apunta por la ruta de siempre
// (`POST /admin/partes/:id/tramos`), una sola vez y sólo si el parte no tenía ya tiempo.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { nodo, almacenDeTeclas } from './_banco-vistas.mjs';

const VISTA = path.resolve(import.meta.dirname, '..', 'public', 'dashboard', 'js', 'parteDetailView.js');

export const MUTACIONES_QUE_ME_TUMBAN = [
  {
    fichero: 'public/dashboard/js/parteDetailView.js',
    de: 'if (!(minutos > 0) || !vistaDelTiempo(parte) || hayTramos(parte)) return 0;',
    a: 'if (!(minutos > 0) || !vistaDelTiempo(parte)) return 0;',
    cae: 'SCRUM-1682b · 🔴 si las líneas fallan, el segundo toque no apunta el tiempo dos veces',
  },
  {
    fichero: 'public/dashboard/js/parteDetailView.js',
    de: 'return a !== null && b !== null && b > a ? 0 : minutos;',
    a: 'return minutos;',
    cae: 'SCRUM-1682b · 🔴 con tiempo ya apuntado no se enseña ni se suma otro',
  },
];

const TIEMPO_VACIO = { hoy: '2026-12-23', tramos: [], totalMin: 0 };
const TRAMO = { id: 1, dia: '2026-12-23', minutos: 150, duracionMin: 150, origen: 'manual', corriendo: false };
const PARTE = {
  id: 7, numero: 'PT-2026-1682', clienteNombre: 'Comunidad Los Olivos', fecha: '2026-12-23T08:00:00.000Z',
  obra: null, referencia: null, entrada: null, salida: null, desplazamientos: null, kilometros: null,
  tecnicos: [], tipo: 'averia', notas: null, estado: 'borrador', lineas: [], tiempo: TIEMPO_VACIO,
  firmoElCliente: false, firmoElTecnico: false, firmasCompletas: false,
  puedeEditarContenido: { ok: true, motivo: null }, puedeEditarPrecios: { ok: true, motivo: null },
};
const ROLLO = { unds: 1, descripcion: 'Rollo de teflón' };
const copia = (x) => JSON.parse(JSON.stringify(x));
const vaciar = async () => { for (let i = 0; i < 12; i++) await new Promise((r) => setImmediate(r)); };

async function abrirConPropuesta(cambios = {}, materiales = [ROLLO]) {
  const reg = { porId: new Map(), selectoresNoSoportados: [] };
  const ctx = {
    console, window: null, Date, Array, Object, String, Number, JSON, Promise, Error, isFinite, Math, Intl,
    setInterval: () => 1, clearInterval: () => {},
    document: { createElement: (t) => nodo(t, reg) }, localStorage: almacenDeTeclas(),
  };
  ctx.window = ctx;
  vm.createContext(ctx);
  vm.runInContext(fs.readFileSync(VISTA, 'utf8'), ctx, { filename: 'parteDetailView.js' });
  const srv = { parte: { ...copia(PARTE), ...cambios }, escrituras: [], fallaPatch: false, fallaTiempo: false };
  const apiRequest = async (ruta, o = {}) => {
    const metodo = o.method || 'GET';
    const cuerpo = o.body ? JSON.parse(o.body) : null;
    if (ruta.endsWith('/dictado')) {
      return { propuesta: { vacia: false, mano_obra: [], materiales, sinBloque: [], datosRetirados: [], minutosDichos: 150 }, avisos: {} };
    }
    if (metodo === 'GET') return copia(srv.parte);
    srv.escrituras.push({ metodo, ruta, cuerpo });
    if (ruta.endsWith('/tramos')) {
      if (srv.fallaTiempo) throw new Error('sin red');
      srv.parte.tiempo = { ...TIEMPO_VACIO, tramos: [TRAMO], totalMin: 150 };
      return { tiempo: copia(srv.parte.tiempo) };
    }
    if (srv.fallaPatch) throw new Error('sin red');
    srv.parte.lineas = cuerpo.lineas.map((l, i) => ({ ...l, id: l.id || 'n' + i }));
    return copia(srv.parte);
  };
  const cont = nodo('div', reg);
  await ctx.renderParteDetailView(cont, 7, { apiRequest });
  const cuadro = cont.querySelector('[data-dictado-texto]');
  assert.ok(cuadro, '🔴 NO PUDE MIRAR: no hay cuadro del dictado');
  cuadro.value = 'Dos horas y media de trabajo. He puesto un rollo de teflón.';
  cont.querySelector('[data-dictado-ordenar]').dispararClick();
  await vaciar();
  const boton = () => cont.querySelector('[data-propuesta-confirmar]');
  assert.ok(boton(), '🔴 NO PUDE MIRAR: la propuesta no está en pantalla');
  return { cont, srv, boton, anadir: async () => { boton().dispararClick(); await vaciar(); } };
}
const rutas = (srv) => srv.escrituras.map((e) => `${e.metodo} ${e.ruta}`);
const POST = 'POST /admin/partes/7/tramos';
const PATCH = 'PATCH /admin/partes/7';

test('SCRUM-1682b · el tiempo dicho se enseña antes, y al añadir se apunta con las líneas', async () => {
  const { cont, srv, anadir } = await abrirConPropuesta();
  const caja = cont.querySelector('[data-dictado-propuesta]');
  assert.ok(caja.innerHTML.includes('Tiempo en la obra') && caja.innerHTML.includes('2 h 30 min'), '🔴 se añadiría un tiempo que nadie ha visto');
  assert.deepEqual(rutas(srv), [], 'ordenar no guarda nada');
  await anadir();
  assert.deepEqual(rutas(srv), [POST, PATCH]);
  assert.deepEqual(srv.escrituras[0].cuerpo, { minutos: 150 });
  assert.deepEqual(srv.parte.lineas.map((l) => l.descripcion), ['Rollo de teflón'], 'ninguna línea de horas');
  assert.equal(cont.querySelectorAll('[data-tramo-id]').length, 1, '🔴 el tiempo está guardado y la ficha no lo enseña');
});

test('SCRUM-1682b · 🔴 con tiempo ya apuntado no se enseña ni se suma otro', async () => {
  for (const cambios of [
    { entrada: '09:10', salida: '11:40' },
    { tiempo: { ...TIEMPO_VACIO, tramos: [TRAMO], totalMin: 150 } },
    { tiempo: null },   // el servidor no pudo leer los tramos: no es «no hay»
  ]) {
    const { cont, srv, anadir } = await abrirConPropuesta(cambios);
    assert.equal(cont.querySelector('[data-propuesta-minutos]'), null);
    await anadir();
    assert.deepEqual(rutas(srv), [PATCH]);
  }
});

test('SCRUM-1682b · 🔴 si las líneas fallan, el segundo toque no apunta el tiempo dos veces', async () => {
  const { srv, anadir } = await abrirConPropuesta();
  srv.fallaPatch = true;
  await anadir();
  srv.fallaPatch = false;
  await anadir();
  assert.deepEqual(rutas(srv), [POST, PATCH, PATCH]);
  assert.equal(srv.parte.lineas.length, 1);
});

test('SCRUM-1682b · si falla el tiempo no se guarda nada y la propuesta sigue', async () => {
  const { srv, boton, anadir } = await abrirConPropuesta();
  srv.fallaTiempo = true;
  await anadir();
  assert.deepEqual(rutas(srv), [POST]);
  assert.ok(boton(), '🔴 la propuesta se ha ido sin guardarse');
});

test('SCRUM-1682b · sólo horas: se puede añadir; con una línea sin cantidad a la espera, no', async () => {
  const solo = await abrirConPropuesta({}, []);
  assert.equal(!!solo.boton().disabled, false);
  await solo.anadir();
  assert.deepEqual(rutas(solo.srv), [POST], 'sin líneas nuevas no se manda la lista');
  const espera = await abrirConPropuesta({}, [{ descripcion: 'Canaleta' }]);
  assert.equal(espera.boton().disabled, true, '🔴 añadir vaciaría la propuesta y se perdería la línea');
});