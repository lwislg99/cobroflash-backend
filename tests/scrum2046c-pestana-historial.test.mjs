// SCRUM-2046 c · Versión 1.11 (piloto) · S2 · LA PESTAÑA «HISTORIAL» DEL TRABAJO.
//
// Petición del PILOTO-1 (fundador, panel, 11-dic 18:28Z): «una pestaña de histórico con los movimientos y
// qué cuenta lo ha hecho». El servidor (a+b, S1) manda claves, nombres y fechas; las frases son de aquí.
//
// Se mide en el banco de vistas: la ficha REAL de `public/`, con los scripts de `index.html` en su orden,
// y la API doblada en la frontera (`apiRequest`) con la forma que documenta docs/master/SCRUM-2046.md §b.
import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { cargarDashboard, pintarVista, todos } from './_banco-vistas.mjs';

const RAIZ = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');

/** Lo que este test tiene que tumbar (SCRUM-1387). */
export const MUTACIONES_QUE_ME_TUMBAN = [
  { fichero: 'public/dashboard/js/jobDetailView.js',
    de: "if (window.appUserRole === 'admin' && typeof window.pintarHistorialDelTrabajo === 'function') {",
    a: "if (typeof window.pintarHistorialDelTrabajo === 'function') {",
    cae: 'SCRUM-2046c · 🔴 solo el jefe: ni el técnico ni un rol desconocido tienen pestaña, y NO se pide la ruta' },
  { fichero: 'public/dashboard/js/jobHistorial.js',
    de: 'return antes && despues && antes !== despues ?', a: 'return antes && despues ?',
    cae: 'SCRUM-2046c · 🔴 «Por hacer» → «Por hacer» no se pinta: son dos claves con la misma etiqueta (SCRUM-2010)' },
  { fichero: 'public/dashboard/js/jobHistorial.js',
    de: "return JOBS_ESTADOS_DE_LA_LISTA.includes(clave) ? jobStatusMeta(clave).label : '';", a: 'return jobStatusMeta(clave).label;',
    cae: 'SCRUM-2046c · 🔴 un estado que la ficha no conoce NO se enseña como «Por hacer» (la salida por defecto de jobStatusMeta)' },
  { fichero: 'public/dashboard/js/jobHistorial.js',
    de: 'if (salen.length === 1 && entran.length === 1)', a: 'if (salen.length >= 1 && entran.length >= 1)',
    cae: 'SCRUM-2046c · 🔴 varios técnicos a la vez: una frase firmada por técnico, y «pasó» solo si es uno por uno' },
  { fichero: 'public/dashboard/js/jobHistorial.js',
    de: "if (!respuesta || !Array.isArray(respuesta.movimientos)) throw new Error('historial sin lista de movimientos');",
    a: "if (!respuesta || !Array.isArray(respuesta.movimientos)) respuesta = { movimientos: [] };",
    cae: 'SCRUM-2046c · 🔴 una respuesta sin lista NO es «no hay cambios»' },
  { fichero: 'public/dashboard/js/jobHistorial.js',
    de: '    .filter((t) => t && t.nombre)\n', a: '',
    cae: 'SCRUM-2046c · 🔴 sin nombre no se inventa nada ni se pinta «null»' },
  { fichero: 'public/dashboard/js/jobHistorial.js',
    de: 'return concepto && Number.isFinite(importe)', a: 'return concepto',
    cae: 'SCRUM-2046e · 🔴 a medias no se pinta: un importe ilegible no es «0,00 €» ni un parte sin número deja la frase coja' },
  { fichero: 'public/dashboard/js/jobHistorial.js',
    de: 'if (minutos === null) return', a: 'if (!minutos) return',
    cae: 'SCRUM-2046e · 🔴 `minutos: null` es el reloj en marcha, no «0 min»; y 0 minutos no es el reloj' },
  { fichero: 'public/dashboard/js/jobHistorial.js',
    de: 'window.parteEnHorasYMinutos(minutos)', a: '`${minutos} min`',
    cae: 'SCRUM-2046e · 🔴 unas horas dicen la duración como el parte, y el número del parte ENTERO' },
  { fichero: 'public/dashboard/js/jobHistorial.js',
    de: 'fmtMoneyEs(importe, moneda || undefined)', a: '`${importe} €`',
    cae: 'SCRUM-2046e · 🔴 un gasto dice quién, qué y cuánto, con el importe como lo escribe la app' },
];

const texto = (n) => String((n && n.textContent) || '').trim();
const attr = (n, a) => (n && typeof n.getAttribute === 'function' ? n.getAttribute(a) : null);
const tiene = (n, c) => String((n && n.className) || '').split(/\s+/).includes(c);
const esperar = async (veces = 8) => { for (let i = 0; i < veces; i++) await new Promise((r) => setTimeout(r, 0)); };

const JEFA = { teamMemberId: null, nombre: 'Reformas Sol' };
const ANA = { id: 11, nombre: 'Ana' };
const LUIS = { id: 12, nombre: 'Luis' };
const EVA = { id: 13, nombre: 'Eva' };
let siguienteId = 1;
const cambio = (accion, antes, despues, extra) => Object.assign({
  tipo: 'cambio', id: siguienteId++, fecha: '2026-12-11T18:30:00.000Z', quien: JEFA, accion, antes, despues,
}, extra);

async function montarFicha({ rol = 'admin', movimientos = [], respuesta = { movimientos }, falla = false } = {}) {
  const banco = cargarDashboard(RAIZ);
  const job = {
    id: 7, status: 'en_curso', createdAt: '2026-12-01T09:00:00Z', titulo: 'Avería calentador',
    customer: { id: 3, name: 'Sr. Ruiz' }, asignados: [], operario: null, quoteId: null, quote: null,
    albaranes: [], partes: [], notes: '', direccion: null, invoices: [],
  };
  const pedidas = [];
  banco.ctx.apiRequest = async (u) => {
    pedidas.push(u);
    if (/\/admin\/jobs\/7\/historial$/.test(u)) {
      if (falla) throw new Error('API 500: internal_error');
      return respuesta;
    }
    if (/\/admin\/team/.test(u)) return [];
    if (/\/admin\/merchant/.test(u)) return { name: 'Taller', timezone: 'UTC' };
    if (/\/admin\/jobs\/7\/gastos$/.test(u)) return { gastos: [] };
    if (/^\/admin\/jobs\/7$/.test(u)) return job;
    return {};
  };
  banco.ctx.appUserRole = rol;
  const r = await pintarVista(banco, 'renderJobDetailView', 7);
  assert.equal(r.error, null, `🔴 SUELO: la ficha no monta (${r.error && r.error.message})`);
  await esperar();
  const seccion = todos(r.contenedor).find((n) => n.dataset && n.dataset.seccion === 'historial') || null;
  return { banco, r, seccion, pedidas: pedidas.filter((u) => /historial/.test(u)) };
}

const filasDe = (seccion) => todos(seccion).filter((n) => tiene(n, 'trabajo-historial__fila'));
const frasesDe = (nodo) => todos(nodo).filter((n) => tiene(n, 'trabajo-historial__frase')).map(texto);
const todoElTexto = (nodo) => todos(nodo).map(texto).filter(Boolean).join(' | ');

const VACIO = 'Aún no hay cambios apuntados en este trabajo.';
const FALLO = 'No se pudo cargar el historial.';

test('SCRUM-2046c · 🔴 el jefe tiene la pestaña «Historial», delante de «El trabajo»', async () => {
  const { r, seccion, pedidas } = await montarFicha();
  assert.ok(seccion, '🔴 no hay sección [data-seccion=historial]');
  assert.equal(attr(seccion, 'role'), 'tabpanel', '🔴 la sección no es una pestaña (SCRUM-1768 no la vio)');
  const pestanas = todos(r.contenedor).filter((n) => attr(n, 'role') === 'tab').map(texto);
  assert.equal(pestanas[pestanas.indexOf('El trabajo') - 1], 'Historial', `orden: ${pestanas.join(' · ')}`);
  assert.deepEqual(pedidas, ['/admin/jobs/7/historial'], 'se pide una vez, y la de ESTE trabajo');
});

test('SCRUM-2046c · 🔴 solo el jefe: ni el técnico ni un rol desconocido tienen pestaña, y NO se pide la ruta', async () => {
  for (const rol of ['tecnico', 'gestor', '', null]) {
    const { r, seccion, pedidas } = await montarFicha({ rol });
    assert.equal(seccion, null, `🔴 el rol ${rol} ve el historial`);
    const pestanas = todos(r.contenedor).filter((n) => attr(n, 'role') === 'tab').map(texto);
    assert.ok(pestanas.length > 1, 'SUELO: la ficha de ese rol sí tiene pestañas');
    assert.ok(!pestanas.includes('Historial'));
    assert.deepEqual(pedidas, [], `🔴 el rol ${rol} pide una ruta que le da 403`);
  }
});

test('SCRUM-2046c · 🔴 cada movimiento dice su frase firmada, letra a letra', async () => {
  const casos = [
    [cambio('trabajo_asignacion_cambiada', [], [ANA]), 'Reformas Sol asignó el trabajo a Ana'],
    [cambio('trabajo_asignacion_cambiada', [ANA], []), 'Reformas Sol quitó a Ana'],
    [cambio('trabajo_asignacion_cambiada', [ANA], [LUIS]), 'Reformas Sol pasó el trabajo de Ana a Luis'],
    [cambio('trabajo_estado_cambiado', 'en_curso', 'terminado'), 'Reformas Sol cambió el estado de En curso a Terminado'],
    [cambio('trabajo_cita_cambiada', '2026-12-12T09:00:00.000Z', null), 'Reformas Sol quitó la cita'],
    [cambio('trabajo_creado', null, null), 'Reformas Sol creó el trabajo'],
    [cambio('trabajo_empezado', 'agendado', 'en_curso'), 'Reformas Sol empezó el trabajo'],
  ];
  const { seccion } = await montarFicha({ movimientos: casos.map(([m]) => m) });
  const filas = filasDe(seccion);
  assert.equal(filas.length, casos.length, 'una fila por movimiento');
  assert.deepEqual(filas.map(frasesDe), casos.map(([, frase]) => [frase]));
  assert.ok(!todoElTexto(seccion).includes(VACIO), 'con movimientos no se pinta el vacío');
});

test('SCRUM-2046c · la cita nueva dice su fecha y su hora, con el formato de la ficha', async () => {
  const iso = '2026-12-12T09:05:00.000Z';
  const { seccion } = await montarFicha({ movimientos: [cambio('trabajo_cita_cambiada', null, iso)] });
  const esperada = new Date(iso).toLocaleString('es-ES', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
  assert.deepEqual(frasesDe(seccion), [`Reformas Sol cambió la cita al ${esperada}`]);
});

test('SCRUM-2046c · cada fila lleva su fecha y hora, y se respeta el orden que manda el servidor', async () => {
  const nueva = '2026-12-11T18:30:00.000Z';
  const vieja = '2026-11-02T07:15:00.000Z';
  const { seccion } = await montarFicha({ movimientos: [
    cambio('trabajo_asignacion_cambiada', [ANA], [LUIS], { fecha: nueva }),
    cambio('trabajo_creado', null, null, { fecha: vieja }),
  ] });
  const formato = (w) => new Date(w).toLocaleString('es-ES', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
  const cuandos = todos(seccion).filter((n) => tiene(n, 'trabajo-historial__fecha'));
  assert.deepEqual(cuandos.map(texto), [formato(nueva), formato(vieja)]);
  assert.deepEqual(cuandos.map((n) => attr(n, 'datetime')), [nueva, vieja], 'la fecha legible por máquina, en su <time>');
});

test('SCRUM-2046c · 🔴 varios técnicos a la vez: una frase firmada por técnico, y «pasó» solo si es uno por uno', async () => {
  const { seccion } = await montarFicha({ movimientos: [
    cambio('trabajo_asignacion_cambiada', [ANA], [LUIS, EVA]),
    cambio('trabajo_asignacion_cambiada', [ANA, LUIS], [ANA, EVA]),
  ] });
  assert.deepEqual(filasDe(seccion).map(frasesDe), [
    ['Reformas Sol quitó a Ana', 'Reformas Sol asignó el trabajo a Luis', 'Reformas Sol asignó el trabajo a Eva'],
    ['Reformas Sol pasó el trabajo de Luis a Eva'], // Ana sigue: no se nombra
  ]);
});

test('SCRUM-2046c · 🔴 sin nombre no se inventa nada ni se pinta «null»', async () => {
  const sinNadie = { teamMemberId: 99, nombre: null };
  const borrado = { id: 98, nombre: null };
  const { seccion } = await montarFicha({ movimientos: [
    cambio('trabajo_asignacion_cambiada', [], [ANA], { quien: sinNadie }),
    cambio('trabajo_creado', null, null, { quien: sinNadie }),
    // De los dos lados de «pasó», el que no tiene nombre: queda lo que sí se sabe, y es verdad.
    cambio('trabajo_asignacion_cambiada', [borrado], [ANA]),
    cambio('trabajo_asignacion_cambiada', [ANA], [borrado]),
  ] });
  assert.deepEqual(filasDe(seccion).map(frasesDe), [
    ['Asignó el trabajo a Ana'],
    ['Creó el trabajo'],
    ['Reformas Sol asignó el trabajo a Ana'],
    ['Reformas Sol quitó a Ana'],
  ]);
  assert.doesNotMatch(todoElTexto(seccion), /null|undefined|Invalid/);
});

test('SCRUM-2046c · 🔴 «Por hacer» → «Por hacer» no se pinta: son dos claves con la misma etiqueta (SCRUM-2010)', async () => {
  const { seccion } = await montarFicha({ movimientos: [
    cambio('trabajo_estado_cambiado', 'pendiente_agendar', 'agendado'),
    cambio('trabajo_estado_cambiado', 'agendado', 'en_curso'),
  ] });
  assert.deepEqual(filasDe(seccion).map(frasesDe), [['Reformas Sol cambió el estado de Por hacer a En curso']]);
});

test('SCRUM-2046c · 🔴 un estado que la ficha no conoce NO se enseña como «Por hacer» (la salida por defecto de jobStatusMeta)', async () => {
  const { banco, seccion } = await montarFicha({ movimientos: [cambio('trabajo_estado_cambiado', 'estado_raro', 'terminado')] });
  assert.equal(banco.ctx.jobStatusMeta('estado_raro').label, 'Por hacer', 'SUELO: la trampa existe');
  assert.deepEqual(filasDe(seccion), []);
});

test('SCRUM-2046c · lo que hoy queda fuera no sale, ni crudo ni con una frase inventada', async () => {
  const { seccion } = await montarFicha({ movimientos: [
    cambio('operario_asignado', null, null),
    cambio('tipo_operacion_elegido', null, null),
    cambio('accion_del_futuro', null, null),
    { tipo: 'tipo_del_futuro', id: 90, fecha: '2026-12-11T18:30:00.000Z', quien: JEFA },
  ] });
  assert.deepEqual(filasDe(seccion), []);
  assert.ok(todoElTexto(seccion).includes(VACIO), 'sin nada que contar, el vacío firmado');
});

// Gastos y horas: frases firmadas en SCRUM-2046 c.23867. La forma es la de `historialDelTrabajo.ts`.
const gasto = (g, extra) => Object.assign({
  tipo: 'gasto', id: siguienteId++, fecha: '2026-12-11T18:30:00.000Z', quien: { teamMemberId: 11, nombre: 'Ana' },
  gasto: Object.assign({ concepto: 'Tubo de cobre', importe: 24.5, moneda: 'EUR' }, g),
}, extra);
const horas = (h, extra) => Object.assign({
  tipo: 'horas', id: siguienteId++, fecha: '2026-12-11T18:30:00.000Z', quien: { teamMemberId: 11, nombre: 'Ana' },
  horas: Object.assign({ parteId: 60, parteNumero: 'PT-2026-001', minutos: 210, origen: 'manual' }, h),
}, extra);
/** El espacio duro que `Intl` pone delante del símbolo se compara como espacio. */
const sinEspacioDuro = (listas) => listas.map((l) => l.map((f) => f.replace(/\u00a0/g, ' ')));

test('SCRUM-2046e · 🔴 un gasto dice quién, qué y cuánto, con el importe como lo escribe la app', async () => {
  const { seccion } = await montarFicha({ movimientos: [gasto(), gasto({ concepto: 'Caldera', importe: 1500 })] });
  assert.deepEqual(sinEspacioDuro(filasDe(seccion).map(frasesDe)), [
    ['Ana apuntó un gasto: Tubo de cobre, 24,50 €'],
    ['Ana apuntó un gasto: Caldera, 1.500,00 €'],
  ]);
});

test('SCRUM-2046e · 🔴 unas horas dicen la duración como el parte, y el número del parte ENTERO', async () => {
  const { seccion } = await montarFicha({ movimientos: [horas(), horas({ minutos: 45 }), horas({ minutos: 120 })] });
  assert.deepEqual(filasDe(seccion).map(frasesDe), [
    ['Ana apuntó 3 h 30 min en el parte PT-2026-001'],
    ['Ana apuntó 45 min en el parte PT-2026-001'],
    ['Ana apuntó 2 h en el parte PT-2026-001'],
  ]);
});

test('SCRUM-2046e · 🔴 `minutos: null` es el reloj en marcha, no «0 min»; y 0 minutos no es el reloj', async () => {
  const { seccion } = await montarFicha({ movimientos: [horas({ minutos: null, origen: 'reloj' }), horas({ minutos: 0 })] });
  assert.deepEqual(filasDe(seccion).map(frasesDe), [
    ['Ana puso en marcha el reloj en el parte PT-2026-001'],
    ['Ana apuntó 0 min en el parte PT-2026-001'],
  ]);
});

test('SCRUM-2046e · sin quién, las tres frases empiezan por su verbo', async () => {
  const nadie = { quien: { teamMemberId: 99, nombre: null } };
  const { seccion } = await montarFicha({ movimientos: [gasto({}, nadie), horas({}, nadie), horas({ minutos: null }, nadie)] });
  assert.deepEqual(sinEspacioDuro(filasDe(seccion).map(frasesDe)), [
    ['Apuntó un gasto: Tubo de cobre, 24,50 €'],
    ['Apuntó 3 h 30 min en el parte PT-2026-001'],
    ['Puso en marcha el reloj en el parte PT-2026-001'],
  ]);
});

test('SCRUM-2046e · 🔴 a medias no se pinta: un importe ilegible no es «0,00 €» ni un parte sin número deja la frase coja', async () => {
  const { seccion } = await montarFicha({ movimientos: [
    gasto({ importe: null }), gasto({ importe: NaN }), gasto({ concepto: '' }), gasto({}, { gasto: undefined }),
    horas({ parteNumero: '' }), horas({ minutos: undefined }), horas({}, { horas: undefined }),
  ] });
  assert.deepEqual(filasDe(seccion).map(frasesDe), []);
});

test('SCRUM-2046e · el concepto entra como TEXTO, nunca como marcado', async () => {
  const { seccion } = await montarFicha({ movimientos: [gasto({ concepto: '<b>Tubo</b>' })] });
  assert.deepEqual(sinEspacioDuro([frasesDe(seccion)]), [['Ana apuntó un gasto: <b>Tubo</b>, 24,50 €']]);
  assert.equal(todos(seccion).filter((n) => n.tagName === 'B').length, 0);
});

test('SCRUM-2046c · 🔴 el vacío y el fallo se dicen distinto', async () => {
  const vacia = await montarFicha({ movimientos: [] });
  assert.ok(todoElTexto(vacia.seccion).includes(VACIO));
  assert.ok(!todoElTexto(vacia.seccion).includes(FALLO));
  const rota = await montarFicha({ falla: true });
  assert.ok(todoElTexto(rota.seccion).includes(FALLO));
  assert.ok(!todoElTexto(rota.seccion).includes(VACIO), '🔴 un fallo se lee como «no hay cambios»');
  assert.doesNotMatch(todoElTexto(rota.seccion), /API 500|internal_error/, '🔴 asoma la tripa del servidor');
});

test('SCRUM-2046c · 🔴 una respuesta sin lista NO es «no hay cambios»', async () => {
  for (const respuesta of [{}, null, { movimientos: 'no es una lista' }]) {
    const { seccion } = await montarFicha({ respuesta });
    assert.ok(todoElTexto(seccion).includes(FALLO), `🔴 ${JSON.stringify(respuesta)} no dice el fallo`);
    assert.ok(!todoElTexto(seccion).includes(VACIO), `🔴 ${JSON.stringify(respuesta)} se lee como «no hay cambios»`);
  }
});

test('SCRUM-2046c · los nombres entran como TEXTO, nunca como marcado', async () => {
  const { seccion } = await montarFicha({ movimientos: [
    cambio('trabajo_asignacion_cambiada', [], [{ id: 5, nombre: '<b>Ana</b>' }]),
  ] });
  assert.deepEqual(frasesDe(seccion), ['Reformas Sol asignó el trabajo a <b>Ana</b>']);
  assert.equal(todos(seccion).filter((n) => n.tagName === 'B').length, 0);
});
