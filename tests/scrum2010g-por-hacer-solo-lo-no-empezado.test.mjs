// tests/scrum2010g-por-hacer-solo-lo-no-empezado.test.mjs — SCRUM-2010 (S4)
//
// Decisión del fundador: «Sí, solo lo no empezado» (panel, tarjeta por-hacer-2010, 2026-12-23T14:21:28Z;
// SCRUM-2010 c.24184). La pestaña «Por hacer» deja de sumar lo que está en curso, que ya tenía la suya: cada
// trabajo se cuenta UNA vez, y las pestañas de estado suman lo que dice «Todos». Los estados guardados y sus
// nombres (Parte L) no cambian.
import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { cargarDashboard, pintarVista, todos } from './_banco-vistas.mjs';
import { datosDelCenso } from '../scripts/_datos-del-censo.mjs';

const RAIZ = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const tiene = (n, c) => new RegExp(`(^|\\s)${c}(\\s|$)`).test(String((n && n.className) || ''));
const texto = (n) => todos(n).map((x) => x._texto || '').join(' ').replace(/\s+/g, ' ').trim();

/** Lo que este test tiene que tumbar (SCRUM-1387). */
export const MUTACIONES_QUE_ME_TUMBAN = [
  { // Vuelve lo de antes: «Por hacer» suma también lo que está en curso.
    fichero: 'public/dashboard/js/jobsView.js',
    de: "const JOBS_ESTADO_POR_HACER = ['pendiente_agendar', 'agendado'];",
    a: "const JOBS_ESTADO_POR_HACER = ['pendiente_agendar', 'agendado', 'en_curso'];",
    cae: 'SCRUM-2010g ① · las pestañas de estado suman lo que dice «Todos», y cada trabajo sale en UNA sola' },
];

// Un estado que el panel no conoce cae en «Por hacer» (fail-closed de SCRUM-748): también tiene que sumar.
const ESTADOS = ['pendiente_agendar', 'agendado', 'agendado', 'en_curso', 'en_curso', 'en_curso', 'terminado', 'cerrado', 'algo_raro'];
const DE_ESTADO = ['Por hacer', 'En curso', 'Terminado', 'Cerrado'];

async function montar(estados, rol = 'admin') {
  const dc = datosDelCenso();
  dc.enVista('renderJobsView');
  const datos = (url, opts) => {
    const u = new URL(String(url), 'https://yaqu.app');
    if (u.pathname === '/admin/jobs') {
      if (u.searchParams.get('archivados')) return [];
      const base = dc.datos('/admin/jobs')[0];
      return estados.map((status, i) => ({ ...structuredClone(base), id: 701 + i, titulo: `T${i}-${status}`, tituloPropio: `T${i}-${status}`,
        customer: { id: 970 + i, name: `Cliente ${i}` }, status, scheduledAt: null }));
    }
    if (u.pathname === '/admin/partes') return { partes: [] };
    return dc.datos(url, opts);
  };
  const banco = cargarDashboard(RAIZ, { datos, rol });
  banco.ctx.renderAppView = () => {};
  const r = await pintarVista(banco, 'renderJobsView');
  assert.equal(r.error, null, `🔴 la lista revienta: ${r.error && r.error.message}`);
  const nodos = () => todos(r.contenedor);
  const botones = () => nodos().filter((n) => n.tagName === 'BUTTON' && tiene(n, 'data-card-tab'));
  const boton = (rotulo) => {
    const b = botones().find((x) => texto(x).startsWith(rotulo + ' '));
    assert.ok(b, `🔴 CIEGO: no hay pestaña «${rotulo}»; hay ${JSON.stringify(botones().map(texto))}`);
    return b;
  };
  return {
    cuenta: (rotulo) => Number(texto(boton(rotulo)).slice(rotulo.length + 1)),
    pulsar: (rotulo) => assert.ok(boton(rotulo).click() >= 1, `🔴 la pestaña «${rotulo}» no tiene quien la escuche`),
    pestanas: () => botones().map(texto),
    pulsadas: () => botones().filter((b) => b.getAttribute('aria-pressed') === 'true').map(texto),
    filas: () => nodos().filter((n) => n.tagName === 'TR' && tiene(n, 'jobs-fila'))
      .map((f) => estados.map((s, i) => `T${i}-${s}`).find((t) => todos(f).some((n) => (n._texto || '').trim() === t))),
    vacio: () => nodos().filter((n) => tiene(n, 'jobs-vacio-filtro')).map(texto),
  };
}

test('SCRUM-2010g ① · las pestañas de estado suman lo que dice «Todos», y cada trabajo sale en UNA sola', async () => {
  for (const rol of ['admin', 'tecnico']) {
    const v = await montar(ESTADOS, rol);
    assert.equal(v.cuenta('Todos'), ESTADOS.length, `🔴 CIEGO (${rol}): «Todos» no cuenta los ${ESTADOS.length} del banco`);
    assert.equal(DE_ESTADO.reduce((n, r) => n + v.cuenta(r), 0), v.cuenta('Todos'),
      `🔴 (${rol}) las pestañas de estado no suman lo que dice «Todos»: ${JSON.stringify(v.pestanas())}`);
    const vistas = [];
    for (const rotulo of DE_ESTADO) {
      v.pulsar(rotulo);
      const filas = v.filas();
      assert.equal(filas.length, v.cuenta(rotulo), `🔴 (${rol}) «${rotulo}» dice ${v.cuenta(rotulo)} y enseña ${filas.length}`);
      vistas.push(...filas);
    }
    assert.deepEqual(vistas.sort(), ESTADOS.map((s, i) => `T${i}-${s}`).sort(), `🔴 (${rol}) algún trabajo sale en dos pestañas o en ninguna`);
  }
});

test('SCRUM-2010g ② · lo que está en curso sale SOLO en «En curso»', async () => {
  const v = await montar(ESTADOS);
  assert.deepEqual(v.filas().sort(), ['T0-pendiente_agendar', 'T1-agendado', 'T2-agendado', 'T8-algo_raro'],
    '🔴 al entrar, «Por hacer» no enseña justo lo no empezado');
  v.pulsar('En curso');
  assert.deepEqual(v.filas().sort(), ['T3-en_curso', 'T4-en_curso', 'T5-en_curso'], '🔴 «En curso» no enseña justo los tres en curso');
});

test('SCRUM-2010g ③ · sin nada por hacer y con trabajos en curso: abre en «Por hacer 0», lo dice, y «En curso» está a un toque', async () => {
  const v = await montar(['en_curso', 'en_curso']);
  assert.deepEqual(v.pulsadas(), ['Por hacer 0']);
  assert.deepEqual(v.filas(), []);
  // El literal que ya había para un filtro vacío: ningún texto nuevo (regla 39).
  assert.deepEqual(v.vacio(), ['No hay trabajos con ese filtro.']);
  assert.equal(v.cuenta('En curso'), 2);
  v.pulsar('En curso');
  assert.equal(v.filas().length, 2);
});
