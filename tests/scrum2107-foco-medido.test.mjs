// tests/scrum2107-foco-medido.test.mjs — SCRUM-2107: la regla del instrumento que reparte PR y tickets
// entre PRODUCTO, CONSULTORÍA y EQUIPO (`docs/master/evidencias/SCRUM-2107/foco.mjs`).
//
// Sin gate: ni BD, ni red, ni `dist/`, ni git. Solo las funciones PURAS del guion, con entradas
// FABRICADAS cuya respuesta se sabe. La medida real (git + gh + Jira) la corre el guion, no este test.
// El cruce git↔gh por SHA (apilados, PR con dos commits, discrepancias) no está aquí: lo vigila el
// control positivo del propio guion sobre datos reales (5 PR conocidos) y su salida 1.
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  clasePR, claseTicket, jqlClases, horaMadrid, leerPlantilla, sumarPlantilla, dentroDe, prDelAsunto,
  parsearLog, COLUMNAS_PLANTILLA,
} from '../docs/master/evidencias/SCRUM-2107/foco.mjs';

export const MUTACIONES_QUE_ME_TUMBAN = [
  {
    fichero: 'docs/master/evidencias/SCRUM-2107/foco.mjs',
    de: "/^(public\\/consultoria\\/|src\\/modules\\/consultoria\\/)|",
    a: "/^(public\\/consultoria\\/)|",
    cae: 'el módulo de servidor de la consultoría cuenta como consultoría',
  },
  {
    fichero: 'docs/master/evidencias/SCRUM-2107/foco.mjs',
    de: "  if (e.has(ETIQUETA_CONSULTORIA)) return 'CONSULTORÍA';\n",
    a: '',
    cae: 'la etiqueta consultoria manda sobre el área',
  },
  {
    fichero: 'docs/master/evidencias/SCRUM-2107/foco.mjs',
    de: "timeZone: 'Europe/Madrid'",
    a: "timeZone: 'UTC'",
    cae: 'las JQL van en hora de Madrid',
  },
  {
    fichero: 'docs/master/evidencias/SCRUM-2107/foco.mjs',
    de: "return r === '' || (!r.startsWith('..') && !path.isAbsolute(r));",
    a: 'return false;',
    cae: 'la copia rellena dentro del repo se detecta',
  },
  {
    fichero: 'docs/master/evidencias/SCRUM-2107/foco.mjs',
    de: "/\\(#(\\d+)\\)\\s*$/.exec(asunto || '')",
    a: 'null',
    cae: 'el asunto de un squash nombra su PR',
  },
  {
    fichero: 'docs/master/evidencias/SCRUM-2107/foco.mjs',
    de: "esMerge: (padres || '').split(' ').filter(Boolean).length > 1",
    a: 'esMerge: true',
    cae: 'parsearLog distingue merge de squash',
  },
  {
    fichero: 'docs/master/evidencias/SCRUM-2107/foco.mjs',
    de: '    porSha.set(sha, {',
    a: "    if ((padres || '').split(' ').filter(Boolean).length > 1) porSha.set(sha, {",
    cae: 'parsearLog guarda también los commits squash',
  },
  {
    fichero: 'docs/master/evidencias/SCRUM-2107/foco.mjs',
    de: 'nums.some((n) => !Number.isFinite(n) || n < 0)',
    a: 'nums.some((n) => !Number.isFinite(n))',
    cae: 'una fila con horas negativas no se entiende',
  },
  {
    fichero: 'docs/master/evidencias/SCRUM-2107/foco.mjs',
    de: 'labels not in (${lista([...AREAS_EQUIPO, ETIQUETA_CONSULTORIA])})',
    a: 'labels not in (${ETIQUETA_CONSULTORIA})',
    cae: 'la JQL de producto excluye equipo y consultoría',
  },
];

test('SCRUM-2107 · PR: consultoría pura, producto, equipo con y sin tests, vacío', () => {
  assert.equal(clasePR(['public/consultoria/index.html', 'docs/master/SCRUM-2054.md']), 'CONSULTORÍA');
  assert.equal(clasePR(['public/index.html', 'public/landing.css', 'docs/master/SCRUM-2048.md']), 'PRODUCTO');
  assert.equal(clasePR(['data/catalogs/pintura.json']), 'PRODUCTO');
  assert.equal(clasePR(['tests/scrum2088-x.test.mjs', 'package.json']), 'EQUIPO · con tests');
  assert.equal(clasePR(['scripts/guard-contraste.mjs', '.github/workflows/ci.yml']), 'EQUIPO · sin tests');
  // Un registro que NOMBRA la consultoría en la ruta de sus evidencias no es consultoría.
  assert.equal(clasePR(['docs/master/evidencias/SCRUM-2084/consultoria-fundido.mjs']), 'EQUIPO · sin tests');
  assert.equal(clasePR([]), 'SIN CLASIFICAR');
});

test('SCRUM-2107 · el módulo de servidor de la consultoría cuenta como consultoría', () => {
  assert.equal(clasePR(['src/modules/consultoria/domain/solicitud.ts']), 'CONSULTORÍA');
  assert.equal(clasePR(['src/app.ts', 'src/modules/consultoria/app/routes/consultoriaPublic.routes.ts']), 'MIXTO');
});

test('SCRUM-2107 · la etiqueta consultoria manda sobre el área', () => {
  assert.equal(claseTicket(['area-s2', 'consultoria', 'version-1.9']), 'CONSULTORÍA');
  assert.equal(claseTicket(['area-s1', 'equipo-luis']), 'PRODUCTO');
  assert.equal(claseTicket(['area-j2', 'equipo-javier']), 'PRODUCTO');
  assert.equal(claseTicket(['area-s5', 'equipo-luis']), 'EQUIPO');
  assert.equal(claseTicket(['area-s1', 'area-s3']), 'MIXTO');
  assert.equal(claseTicket([]), 'SIN CLASIFICAR');
  assert.equal(claseTicket(['S2', 'superficie-publica']), 'SIN CLASIFICAR');
});

test('SCRUM-2107 · las JQL van en hora de Madrid', () => {
  assert.equal(horaMadrid(new Date('2026-12-21T18:00:00Z')), '2026-12-21 19:00');
  assert.equal(horaMadrid(new Date('2026-09-22T18:00:00Z')), '2026-09-22 20:00');
});

test('SCRUM-2107 · la JQL de producto excluye equipo y consultoría', () => {
  const j = jqlClases('created', '2026-11-21 19:00', '2026-12-21 19:00');
  assert.deepEqual(Object.keys(j), ['TOTAL', 'CONSULTORÍA', 'PRODUCTO', 'EQUIPO', 'MIXTO', 'SIN CLASIFICAR']);
  assert.match(j.PRODUCTO, /labels not in \(area-s0, area-s3, area-s5, area-j6, consultoria\)/);
  assert.match(j.TOTAL, /created >= "2026-11-21 19:00" AND created < "2026-12-21 19:00"$/);
});

test('SCRUM-2107 · el asunto de un squash nombra su PR', () => {
  assert.equal(prDelAsunto('Merge pull request #3762 from lwislg99/scrum-2114-duplicados-mira-el-movil'), 3762);
  assert.equal(prDelAsunto('SCRUM-1056d: los avisos de fallo acaban en «Inténtalo de nuevo.» (#2458)'), 2458);
  assert.equal(prDelAsunto('SCRUM-2107: cuenta lo de #3462 (medido)'), null);
});

const LOG = [
  '\x1eaaa\x1f2026-12-17T19:25:32Z\x1fp1 p2\x1fMerge pull request #3738 from lwislg99/scrum-2089-x',
  '',
  'scripts/a.mjs',
  'tests/b.test.mjs',
  '\x1ebbb\x1f2026-10-20T10:00:00Z\x1fp0\x1fSCRUM-1056d: arreglo (#2458)',
  '',
  'public/dashboard/js/app.js',
  '',
].join('\n');

test('SCRUM-2107 · parsearLog distingue merge de squash', () => {
  const m = parsearLog(LOG);
  assert.equal(m.get('aaa').esMerge, true);
  assert.equal(m.get('bbb').esMerge, false);
});

test('SCRUM-2107 · parsearLog guarda también los commits squash', () => {
  const m = parsearLog(LOG);
  assert.equal(m.size, 2);
  assert.deepEqual(m.get('bbb').ficheros, ['public/dashboard/js/app.js']);
  assert.equal(m.get('bbb').prDelAsunto, 2458);
  assert.deepEqual(m.get('aaa').ficheros, ['scripts/a.mjs', 'tests/b.test.mjs']);
});

const CAB = COLUMNAS_PLANTILLA.join(',');

test('SCRUM-2107 · la plantilla suma solo lo de la ventana y no confunde vacía con cero', () => {
  const p = leerPlantilla(`# comentario\n${CAB}\n2026-12-14,10,5,1,300,20,\n2026-12-07,8,,0,0,0,nota\n`);
  assert.equal(p.filas.length, 2);
  assert.equal(p.malas.length, 0);
  const s = sumarPlantilla(p.filas, Date.parse('2026-12-10T00:00:00Z'), Date.parse('2026-12-21T00:00:00Z'));
  assert.deepEqual([s.semanas, s.hp, s.ec], [1, 10, 300]);
  assert.equal(leerPlantilla('# nada\n').error, 'sin cabecera');
  assert.equal(leerPlantilla('a,b,c\n').error, 'la cabecera no es la de la plantilla');
});

test('SCRUM-2107 · una fila con horas negativas no se entiende', () => {
  const p = leerPlantilla(`${CAB}\n2026-12-07,-3,0,0,0,0,\n2026-13-45,1,1,1,1,1,\n`);
  assert.deepEqual(p.malas, [2, 3]);
});

test('SCRUM-2107 · la copia rellena dentro del repo se detecta', () => {
  assert.equal(dentroDe('/r/docs/x.csv', '/r'), true);
  assert.equal(dentroDe('/home/u/.yaqu/h.csv', '/r'), false);
});
