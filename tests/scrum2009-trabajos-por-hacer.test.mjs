// SCRUM-2009 (cubre SCRUM-2010) · Trabajos abre en «Por hacer», marca «Cita pasada» y «Para hoy» es solo hoy.
//
// Decisiones del fundador D1-A y D2-A, y textos T1 y T2 firmados TAL CUAL (SCRUM-2006 c.23354):
//   · D1-A · al abrir Trabajos se ve solo «Por hacer»: sin agendar, agendado y en curso. Terminado y
//     cerrado van en su pestaña; «Todos» sigue, al final.
//   · D2-A · «Cita pasada» en los agendados cuya cita era de un día anterior a hoy, arriba del todo; y
//     «Para hoy» cuenta solo lo que tiene la cita hoy (no los en curso de hace semanas).
// Estados de la Parte L intactos: la pestaña SUMA tres estados, la píldora MARCA uno. Ninguno nuevo.
//
// Se monta la vista REAL (`renderJobsView`) en el banco de vistas con un Trabajo por caso; cada fila se
// reconoce por su título propio, no por su posición.
import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { cargarDashboard, pintarVista, todos } from './_banco-vistas.mjs';
import { datosDelCenso } from '../scripts/_datos-del-censo.mjs';

const RAIZ = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const clase = (n) => String((n && n.className) || '');
const tiene = (n, c) => new RegExp(`(^|\\s)${c}(\\s|$)`).test(clase(n));
const texto = (n) => todos(n).map((x) => x._texto || '').join(' ').replace(/\s+/g, ' ').trim();

/** Mediodía LOCAL de hoy + `dias`: lejos de la medianoche, para que «hoy» no dependa de la hora de la tanda. */
const aMediodia = (dias) => { const d = new Date(); d.setDate(d.getDate() + dias); d.setHours(12, 0, 0, 0); return d.toISOString(); };

const CASOS = [
  { clave: 'SIN-AGENDAR', status: 'pendiente_agendar', scheduledAt: null },
  { clave: 'AGENDADO-AYER', status: 'agendado', scheduledAt: aMediodia(-1) },
  { clave: 'AGENDADO-HOY', status: 'agendado', scheduledAt: aMediodia(0) },
  { clave: 'AGENDADO-MANANA', status: 'agendado', scheduledAt: aMediodia(1) },
  { clave: 'EN-CURSO-HOY', status: 'en_curso', scheduledAt: aMediodia(0) },
  { clave: 'EN-CURSO-VIEJO', status: 'en_curso', scheduledAt: aMediodia(-20) },
  { clave: 'TERMINADO', status: 'terminado', scheduledAt: aMediodia(-3) },
  { clave: 'CERRADO', status: 'cerrado', scheduledAt: aMediodia(-5) },
];
// SCRUM-2010: cambio de exigencia DECLARADO, los dos en curso salen de «Por hacer» («Sí, solo lo no empezado», fundador, tarjeta por-hacer-2010,
// 2026-12-23T14:21:28Z; SCRUM-2010 c.24184).
const POR_HACER = ['SIN-AGENDAR', 'AGENDADO-AYER', 'AGENDADO-HOY', 'AGENDADO-MANANA'];

async function montar(rol = 'admin') {
  const dc = datosDelCenso();
  dc.enVista('renderJobsView');
  const datos = (url, opts) => {
    const p = new URL(String(url), 'https://yaqu.app').pathname;
    if (p === '/admin/jobs') {
      const base = dc.datos('/admin/jobs')[0];
      return CASOS.map((c, i) => ({ ...structuredClone(base), id: 501 + i, titulo: c.clave, tituloPropio: c.clave,
        customer: { id: 900 + i, name: `Cliente ${c.clave}` }, status: c.status, scheduledAt: c.scheduledAt }));
    }
    if (p === '/admin/partes') return { partes: [] };
    return dc.datos(url, opts);
  };
  const banco = cargarDashboard(RAIZ, { datos, rol });
  banco.ctx.renderAppView = () => {};
  const r = await pintarVista(banco, 'renderJobsView');
  assert.equal(r.error, null, `🔴 la lista revienta: ${r.error && r.error.message}`);
  const nodos = () => todos(r.contenedor);
  const pestanas = () => nodos().filter((n) => n.tagName === 'BUTTON' && tiene(n, 'data-card-tab'));
  const leer = () => {
    const filas = nodos().filter((n) => n.tagName === 'TR' && tiene(n, 'jobs-fila'));
    const clave = (f) => {
      const c = CASOS.find((x) => todos(f).some((n) => (n._texto || '').trim() === x.clave));
      assert.ok(c, `🔴 CIEGO: una fila que no es de ningún caso: «${texto(f).slice(0, 80)}»`);
      return c.clave;
    };
    return {
      pestanas: pestanas().map(texto),
      pulsadas: pestanas().filter((b) => b.getAttribute('aria-pressed') === 'true').map(texto),
      filas: filas.map(clave),
      citaPasada: filas.filter((f) => todos(f).some((n) => tiene(n, 'jobs-cita-pasada'))).map(clave),
      rotulosCitaPasada: nodos().filter((n) => tiene(n, 'jobs-cita-pasada')).map(texto),
      plegados: nodos().filter((n) => n.tagName === 'TR' && tiene(n, 'jobs-grupo-abrir')).map(texto),
      cifras: texto(nodos().find((n) => tiene(n, 'jobs-cifras')) || { hijos: [] }),
    };
  };
  const pulsar = (rotulo) => {
    const b = pestanas().find((x) => texto(x).startsWith(rotulo + ' '));
    assert.ok(b, `🔴 CIEGO: no hay pestaña «${rotulo}»; hay ${JSON.stringify(pestanas().map(texto))}`);
    assert.ok(b.click() >= 1, `🔴 la pestaña «${rotulo}» no tiene quien la escuche`);
  };
  return { leer, pulsar };
}

test('SCRUM-2009 ① · Trabajos abre en «Por hacer» (T1): delante, pulsada, y con sin agendar + agendado + en curso', async () => {
  for (const rol of ['admin', 'tecnico']) {
    const v = await montar(rol);
    const alEntrar = v.leer();
    assert.deepEqual(alEntrar.pestanas,
      // SCRUM-2010 B1 (decision-2010-estados = «b»): cambio de exigencia DECLARADO. «Sin agendar» y
      // «Agendado» dejan de ser pestañas sueltas: los dos se ven «Por hacer» y caen en la de delante.
      // SCRUM-2127b: cambio de exigencia DECLARADO. «Archivados» se añade la última, tras «Todos».
      ['Por hacer 4', 'En curso 2', 'Terminado 1', 'Cerrado 1', 'Todos 8', 'Archivados 0'],
      `🔴 (${rol}) la tira no es «Por hacer» + las cinco de la ficha + «Todos» al final, o no cuenta bien`);
    assert.deepEqual(alEntrar.pulsadas, ['Por hacer 4'], `🔴 (${rol}) al entrar no está pulsada «Por hacer», y solo ella`);
    assert.deepEqual([...alEntrar.filas].sort(), [...POR_HACER].sort(),
      `🔴 (${rol}) «Por hacer» no enseña justo los cuatro sin empezar: ${JSON.stringify(alEntrar.filas)}`);
    assert.deepEqual(alEntrar.plegados, [], `🔴 (${rol}) en «Por hacer» asoma «Ver N cerrados»`);
  }
});

test('SCRUM-2009 ② · los terminados y cerrados siguen a un toque: «Terminado», «Cerrado» y «Todos»', async () => {
  const v = await montar();
  v.pulsar('Terminado');
  assert.deepEqual(v.leer().filas, ['TERMINADO'], '🔴 la pestaña «Terminado» no enseña el terminado');
  v.pulsar('Cerrado');
  assert.deepEqual(v.leer().filas, ['CERRADO'], '🔴 la pestaña «Cerrado» no enseña el cerrado');
  v.pulsar('Todos');
  const enTodos = v.leer();
  assert.deepEqual([...enTodos.filas].sort(), [...POR_HACER, 'EN-CURSO-HOY', 'EN-CURSO-VIEJO', 'TERMINADO'].sort(), '🔴 «Todos» no enseña los siete sin cerrar');
  assert.deepEqual(enTodos.plegados, ['Ver 1 cerrado'], '🔴 bajo «Todos» el cerrado ya no va plegado');
  v.pulsar('Por hacer');
  assert.deepEqual([...v.leer().filas].sort(), [...POR_HACER].sort(), '🔴 volver a «Por hacer» no devuelve la lista de entrada');
});

test('SCRUM-2009 ③ · «Cita pasada» (T2) solo en el agendado de un día anterior, y esa fila va la primera', async () => {
  const v = await montar();
  const l = v.leer();
  assert.deepEqual(l.citaPasada, ['AGENDADO-AYER'],
    `🔴 «Cita pasada» tiene que salir en el agendado de ayer y en ningún otro (ni hoy, ni mañana, ni el en curso viejo): ${JSON.stringify(l.citaPasada)}`);
  assert.deepEqual(l.rotulosCitaPasada, ['Cita pasada'], `🔴 el literal no es el firmado (T2): ${JSON.stringify(l.rotulosCitaPasada)}`);
  assert.equal(l.filas[0], 'AGENDADO-AYER', `🔴 la cita pasada no va arriba del todo (D2-A): ${JSON.stringify(l.filas)}`);
  // Es una marca, no un estado nuevo (Parte L). SCRUM-2010 B1 (cambio de exigencia DECLARADO): ya no hay
  // pestaña «Agendado»; el agendado vencido sigue en «Por hacer», que es lo que su píldora dice.
  v.pulsar('Todos');
  v.pulsar('Por hacer');
  assert.ok(v.leer().filas.includes('AGENDADO-AYER'), '🔴 la cita pasada dejó de estar en «Por hacer»: no es un estado nuevo');
});

test('SCRUM-2009 ④ · «Para hoy» cuenta solo lo que tiene la cita hoy (D2-A)', async () => {
  const { cifras } = (await montar()).leer();
  assert.match(cifras, /Para hoy 2 trabajos/, `🔴 «Para hoy» tiene que contar el agendado de hoy y el en curso de hoy (2): «${cifras}»`);
  assert.match(cifras, /Cliente AGENDADO-HOY/, `🔴 falta el agendado de hoy en «Para hoy»: «${cifras}»`);
  assert.match(cifras, /Cliente EN-CURSO-HOY/, `🔴 falta el en curso de hoy en «Para hoy»: «${cifras}»`);
  assert.doesNotMatch(cifras, /Cliente (EN-CURSO-VIEJO|AGENDADO-AYER|AGENDADO-MANANA)/,
    `🔴 «Para hoy» cuenta algo que no es de hoy: «${cifras}»`);
});

// Las mutaciones que tumban los casos de arriba (SCRUM-745: las ejecuta `scripts/meta-guard-mutaciones.mjs`).
export const MUTACIONES_QUE_ME_TUMBAN = [
  {
    // La lista vuelve a abrir en «Todos».
    fichero: 'public/dashboard/js/jobsView.js',
    de: "let jobsEstadoFilter = 'por_hacer';",
    a: "let jobsEstadoFilter = 'all';",
    cae: 'SCRUM-2009 ① · Trabajos abre en «Por hacer» (T1): delante, pulsada, y con sin agendar + agendado + en curso',
  },
  {
    // «Cita pasada» también en la cita de HOY (el corte deja de ser el inicio del día).
    fichero: 'public/dashboard/js/jobsView.js',
    de: '  return d.getTime() < inicioDeHoy.getTime();',
    a: '  return d.getTime() < inicioDeHoy.getTime() + 86400000;',
    cae: 'SCRUM-2009 ③ · «Cita pasada» (T2) solo en el agendado de un día anterior, y esa fila va la primera',
  },
  {
    // «Para hoy» vuelve a contar todo lo que está en curso.
    fichero: 'public/dashboard/js/jobsView.js',
    de: "  const deHoy = vivos.filter((j) => esParaHoy(j, ahora));",
    a: "  const deHoy = vivos.filter((j) => j.status === 'en_curso' || esParaHoy(j, ahora));",
    cae: 'SCRUM-2009 ④ · «Para hoy» cuenta solo lo que tiene la cita hoy (D2-A)',
  },
];
