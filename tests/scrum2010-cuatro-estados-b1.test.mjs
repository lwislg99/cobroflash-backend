// tests/scrum2010-cuatro-estados-b1.test.mjs — SCRUM-2010 opción B, tramo B1 (S4): CUATRO estados a la vista
//
// Decisión del fundador: `decision-2010-estados` = «b» (panel-yaqu/eventos.log, 2026-12-11T07:03:38.048Z).
// Plan B1 aprobado por el orquestador (11-dic, SendMessage): SOLO PRESENTACIÓN.
//   · Se ve: Por hacer → En curso → Terminado → Cerrado. `pendiente_agendar` y `agendado` se ven los dos
//     «Por hacer» (T1 de SCRUM-2006 c.23354), y la fecha va como DATO en su celda: la fecha, «Cita pasada»
//     (T2, ídem) o «Sin fecha» (firmado por el orquestador por delegación, SCRUM-1656, 11-dic ~07:20Z).
//   · Lo GUARDADO no cambia: «Agendar» sigue escribiendo `agendado` (lo leen el portal del cliente y su
//     historial), sin UPDATE ni ALTER. Y la FSM tampoco: «Volver a en curso» es B2 y NO entra aquí.
//   · Cerrado deja de pintarse con el gris del principio (era el mismo que «Sin agendar»).
//   · La tira: «Por hacer» (suma, como en 2009) · En curso · Terminado · Cerrado · Todos. Sin «Sin agendar»
//     ni «Agendado» sueltas, que a 390 empujaban fuera lo terminado.
import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { cargarDashboard, pintarVista, todos } from './_banco-vistas.mjs';
import { datosDelCenso } from '../scripts/_datos-del-censo.mjs';

const RAIZ = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const leerFichero = (r) => readFileSync(path.join(RAIZ, r), 'utf8');
const clase = (n) => String((n && n.className) || '');
const tiene = (n, c) => new RegExp(`(^|\\s)${c}(\\s|$)`).test(clase(n));
const texto = (n) => todos(n).map((x) => x._texto || '').join(' ').replace(/\s+/g, ' ').trim();

/** Lo que este test tiene que tumbar (SCRUM-1387). */
export const MUTACIONES_QUE_ME_TUMBAN = [
  { fichero: 'public/dashboard/js/api.js',
    de: "agendado:          { label: 'Por hacer',   pillClass: 'status-pill-draft' },",
    a: "agendado:          { label: 'Agendado',    pillClass: 'status-pill-draft' },",
    cae: 'SCRUM-2010 B1 ② · la píldora: sin agendar y agendado dicen «Por hacer»; Cerrado ya no es el gris del principio' },
  { fichero: 'public/dashboard/js/api.js',
    de: "cerrado:           { label: 'Cerrado',     pillClass: 'status-pill-accepted' },",
    a: "cerrado:           { label: 'Cerrado',     pillClass: 'status-pill-draft' },",
    cae: 'SCRUM-2010 B1 ② · la píldora: sin agendar y agendado dicen «Por hacer»; Cerrado ya no es el gris del principio' },
  { fichero: 'public/dashboard/js/jobsView.js',
    de: "const JOBS_PESTANAS_DE_ESTADO = ['en_curso', 'terminado', 'cerrado'];",
    a: "const JOBS_PESTANAS_DE_ESTADO = ['pendiente_agendar', 'agendado', 'en_curso', 'terminado', 'cerrado'];",
    cae: 'SCRUM-2010 B1 ① · la tira: «Por hacer» · En curso · Terminado · Cerrado · Todos, y cuentan bien' },
  { fichero: 'public/dashboard/js/jobsView.js',
    de: '  } else if (JOBS_ESTADO_POR_HACER.includes(j.status)) {',
    a: '  } else if (false) {',
    cae: 'SCRUM-2010 B1 ③ · la fecha es un DATO: «Sin fecha» en el Por hacer sin fecha, «Cita pasada» en el vencido' },
];

/** Mediodía LOCAL de hoy + `dias`: lejos de la medianoche, para que «hoy» no dependa de la hora de la tanda. */
const aMediodia = (dias) => { const d = new Date(); d.setDate(d.getDate() + dias); d.setHours(12, 0, 0, 0); return d.toISOString(); };

const CASOS = [
  { clave: 'SIN-AGENDAR', status: 'pendiente_agendar', scheduledAt: null },
  { clave: 'AGENDADO-AYER', status: 'agendado', scheduledAt: aMediodia(-1) },
  { clave: 'AGENDADO-MANANA', status: 'agendado', scheduledAt: aMediodia(1) },
  { clave: 'EN-CURSO', status: 'en_curso', scheduledAt: aMediodia(0) },
  { clave: 'EN-CURSO-SIN-FECHA', status: 'en_curso', scheduledAt: null },
  { clave: 'TERMINADO', status: 'terminado', scheduledAt: aMediodia(-3) },
  { clave: 'CERRADO', status: 'cerrado', scheduledAt: aMediodia(-5) },
];

async function montar(casos = CASOS, rol = 'admin') {
  const dc = datosDelCenso();
  dc.enVista('renderJobsView');
  const datos = (url, opts) => {
    const p = new URL(String(url), 'https://yaqu.app').pathname;
    if (p === '/admin/jobs') {
      const base = dc.datos('/admin/jobs')[0];
      return casos.map((c, i) => ({ ...structuredClone(base), id: 601 + i, titulo: c.clave, tituloPropio: c.clave,
        customer: { id: 950 + i, name: `Cliente ${c.clave}` }, status: c.status, scheduledAt: c.scheduledAt }));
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
  const filas = () => nodos().filter((n) => n.tagName === 'TR' && tiene(n, 'jobs-fila'));
  const claveDe = (f) => {
    const c = casos.find((x) => todos(f).some((n) => (n._texto || '').trim() === x.clave));
    assert.ok(c, `🔴 CIEGO: una fila que no es de ningún caso: «${texto(f).slice(0, 80)}»`);
    return c.clave;
  };
  const fila = (clave) => filas().find((f) => claveDe(f) === clave);
  const pulsar = (rotulo) => {
    const b = pestanas().find((x) => texto(x).startsWith(rotulo + ' '));
    assert.ok(b, `🔴 CIEGO: no hay pestaña «${rotulo}»; hay ${JSON.stringify(pestanas().map(texto))}`);
    assert.ok(b.click() >= 1, `🔴 la pestaña «${rotulo}» no tiene quien la escuche`);
  };
  return { banco, nodos, pestanas: () => pestanas().map(texto), filas: () => filas().map(claveDe), fila, pulsar };
}

const pildoraDe = (f) => todos(f).find((n) => tiene(n, 'status-pill') && !tiene(n, 'jobs-cita-pasada'));
const celdaFecha = (f) => todos(f).find((n) => tiene(n, 'cell-date'));

test('SCRUM-2010 B1 ① · la tira: «Por hacer» · En curso · Terminado · Cerrado · Todos, y cuentan bien', async () => {
  for (const rol of ['admin', 'tecnico']) {
    const v = await montar(CASOS, rol);
    // SCRUM-2127b: cambio de exigencia DECLARADO. «Archivados» (T6, SCRUM-2006 c.23354) se añade la última, tras «Todos».
    // SCRUM-2010: cambio de exigencia DECLARADO, «Por hacer» 5 → 3 («Sí, solo lo no empezado», fundador, tarjeta por-hacer-2010,
    // 2026-12-23T14:21:28Z; SCRUM-2010 c.24184).
    assert.deepEqual(v.pestanas(), ['Por hacer 3', 'En curso 2', 'Terminado 1', 'Cerrado 1', 'Todos 7', 'Archivados 0'],
      `🔴 (${rol}) la tira no es la de los cuatro estados (o no cuenta bien)`);
    // «Por hacer» sigue siendo la puerta (2009, D1-A) y enseña lo que no ha empezado: el en curso, solo en la suya.
    assert.deepEqual(v.filas().sort(), ['AGENDADO-AYER', 'AGENDADO-MANANA', 'SIN-AGENDAR'],
      `🔴 (${rol}) al entrar, «Por hacer» no enseña justo lo no empezado`);
    v.pulsar('En curso');
    assert.deepEqual(v.filas().sort(), ['EN-CURSO', 'EN-CURSO-SIN-FECHA'], `🔴 (${rol}) «En curso» no enseña solo lo que está en curso`);
    v.pulsar('Terminado');
    assert.deepEqual(v.filas(), ['TERMINADO'], `🔴 (${rol}) «Terminado»`);
    v.pulsar('Cerrado');
    assert.deepEqual(v.filas(), ['CERRADO'], `🔴 (${rol}) «Cerrado»`);
  }
});

test('SCRUM-2010 B1 ① · CONTROL NEGATIVO (viene de 1725i ②): una pestaña sin trabajos enseña VACÍO, lo dice, y la tira sigue', async () => {
  // Con la tira nueva, la población de 1725i ya no tiene ninguna pestaña a cero; el control vive aquí.
  const v = await montar(CASOS.filter((c) => c.status !== 'cerrado'));
  assert.deepEqual(v.pestanas(), ['Por hacer 3', 'En curso 2', 'Terminado 1', 'Cerrado 0', 'Todos 6', 'Archivados 0']);
  v.pulsar('Cerrado');
  assert.deepEqual(v.filas(), [], '🔴 «Cerrado» (0) enseña filas');
  assert.deepEqual(v.nodos().filter((n) => tiene(n, 'jobs-vacio-filtro')).map(texto), ['No hay trabajos con ese filtro.'], '🔴 la pestaña vacía no lo dice');
  assert.deepEqual(v.pestanas(), ['Por hacer 3', 'En curso 2', 'Terminado 1', 'Cerrado 0', 'Todos 6', 'Archivados 0'], '🔴 con la lista vacía desaparecen las pestañas');
});

test('SCRUM-2010 B1 ② · la píldora: sin agendar y agendado dicen «Por hacer»; Cerrado ya no es el gris del principio', async () => {
  const v = await montar();
  v.pulsar('Todos');
  for (const clave of ['SIN-AGENDAR', 'AGENDADO-AYER', 'AGENDADO-MANANA']) {
    const p = pildoraDe(v.fila(clave));
    assert.equal(texto(p), 'Por hacer', `🔴 ${clave}: la píldora no dice «Por hacer»`);
  }
  assert.equal(texto(pildoraDe(v.fila('EN-CURSO'))), 'En curso');
  assert.equal(texto(pildoraDe(v.fila('TERMINADO'))), 'Terminado');
  const meta = v.banco.ctx.jobStatusMeta;
  assert.equal(meta('cerrado').label, 'Cerrado');
  assert.notEqual(meta('cerrado').pillClass, meta('pendiente_agendar').pillClass, '🔴 el final y el principio se pintan igual');
  assert.ok(['status-pill-accepted', 'status-pill-pending', 'status-pill-draft', 'status-pill-rejected'].includes(meta('cerrado').pillClass),
    'Cerrado usa una píldora de las cuatro de DESIGN.md (ni token ni clase nueva)');
  assert.equal(meta('agendado').pillClass, meta('pendiente_agendar').pillClass, 'los dos «Por hacer» se pintan igual');
  // Un estado que no se conoce sigue cayendo en el principio (fail-closed de SCRUM-748): «Por hacer».
  assert.equal(meta('algo_raro').label, 'Por hacer');
});

test('SCRUM-2010 B1 ③ · la fecha es un DATO: «Sin fecha» en el Por hacer sin fecha, «Cita pasada» en el vencido', async () => {
  const v = await montar();
  v.pulsar('Todos');
  assert.equal(texto(celdaFecha(v.fila('SIN-AGENDAR'))), 'Sin fecha', '🔴 el Por hacer sin fecha no lo dice');
  const ayer = texto(celdaFecha(v.fila('AGENDADO-AYER')));
  assert.ok(ayer.includes('Cita pasada') && !ayer.includes('Sin fecha'), `🔴 el vencido: «${ayer}»`);
  const manana = texto(celdaFecha(v.fila('AGENDADO-MANANA')));
  assert.ok(manana.length > 0 && !manana.includes('Sin fecha') && !manana.includes('Cita pasada'), `🔴 el de mañana enseña su fecha: «${manana}»`);
  // Solo en «Por hacer»: un en curso sin fecha no es «sin agendar», y su celda no se rellena (917c).
  assert.equal(texto(celdaFecha(v.fila('EN-CURSO-SIN-FECHA'))), '', '🔴 «Sin fecha» se cuela fuera de Por hacer');
});

test('SCRUM-2010 B1 ④ · lo GUARDADO no cambia: «Agendar» sigue escribiendo `agendado`, y no se reabre (eso es B2)', () => {
  assert.match(leerFichero('public/dashboard/js/jobAgendar.js'), /patch\(\{ status: 'agendado', scheduledAt:/,
    '🔴 «Agendar» dejó de escribir `agendado`: el portal y el historial del cliente lo buscan por ese valor');
  const fsm = leerFichero('src/modules/jobs/domain/job.service.ts');
  // SCRUM-2010 B2 · CAMBIO DE EXIGENCIA DECLARADO (S1): el «sí» llegó (`go-2010-reabrir`, eventos.log,
  // 2026-12-11T07:16:35.528Z) y B2 añade la arista. Este cable trampa pasa a fijar la FSM CON B2, y nada más:
  // la tabla entera, par a par, la vigila `scrum2010-volver-a-en-curso-b2` ①.
  assert.match(fsm, /\n\s*terminado: \['cerrado', 'en_curso'\],/, '🔴 la FSM cambió: con B2 es terminado → cerrado | en_curso, y nada más');
  assert.match(fsm, /export const JOB_STATES = \['pendiente_agendar', 'agendado', 'en_curso', 'terminado', 'cerrado'\]/,
    '🔴 los valores guardados cambiaron: B1 es solo presentación');
});
