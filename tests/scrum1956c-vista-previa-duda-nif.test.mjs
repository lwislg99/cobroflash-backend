// tests/scrum1956c-vista-previa-duda-nif.test.mjs — SCRUM-1956 (S2) · LA VISTA PREVIA DICE EL NIF DESCARTADO
//
// S1 curó el motor (SCRUM-1956b, `tests/scrum1956b-motor-nif-y-nombre.test.mjs`): un NIF que no vale ya
// no tumba la fila; el motor lo descarta y deja una duda `{ motivo: 'nif_no_valido', columna, valor }`.
// Pero `textoDuda` de la vista previa solo pinta las dudas que conoce: sin su línea, el NIF se perdía
// SIN que la persona lo viera. Este test pasa por el motor REAL de `dist/` y por la pantalla REAL (banco
// de vistas), no por un plan escrito a mano.
//
// Texto firmado por el orquestador por delegación del fundador, SCRUM-1656 c.23373;
// docs/microcopy/2026-12-10-SCRUM-1956-duda-nif-importador.md.
//
// 🔴 FIXTURES 100 % SINTÉTICOS (nombre, dirección y NIF inventados).
import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { cargarDashboard, todos } from './_banco-vistas.mjs';
import { vigilarRed } from './_red-en-calma.mjs';
import { aprobacionesDeMicrocopy } from './_microcopy-aprobada.mjs';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
// SCRUM-2124b · hasta que la red esté en calma, no 30 ms fijos (`_red-en-calma.mjs`).
const vuelo = vigilarRed();
const espera = () => vuelo.enCalma();
const FIRMADO = 'Revisa: NIF/CIF no válido, se importa sin él ({valor})';
const FICHA = '2026-12-10-SCRUM-1956-duda-nif-importador.md';

/** Quitar la línea de `textoDuda` (o cambiarle el código) tumba el caso ①. */
export const MUTACIONES_QUE_ME_TUMBAN = [
  {
    fichero: 'public/dashboard/js/importadorVistaPrevia.js',
    de: "if (d.motivo === 'nif_no_valido') return 'Revisa: NIF/CIF no válido, se importa sin él (' + (d.valor || '') + ')';",
    a: '',
    cae: 'SCRUM-1956c · ① una duda nif_no_valido del motor REAL se pinta con su texto firmado y el valor descartado',
  },
];

const M = await import('../dist/modules/system/domain/importadorClientes/motor.js');

// 12345678A: la letra buena de 12345678 es la Z. Es la fila del caso ① de S1.
const CSV = [
  'Nombre,Móvil,Email,NIF,Dirección,CP,Ciudad',
  'Eva Martín Gil,633445566,eva@example.com,12345678A,Calle Sol 3,46001,Valencia',
].join('\n');

/** El servidor de /import/analizar emulado con el motor REAL (como en scrum1905b). */
function red() {
  const fetch = async (url, opts) => {
    const cuerpo = opts && opts.body ? JSON.parse(opts.body) : {};
    let body = [];
    if (String(url).endsWith('/import/analizar')) {
      const tabla = await M.leerFichero(Buffer.from(cuerpo.fichero, 'base64'), cuerpo.codificacion);
      const plan = cuerpo.mapeo ? M.planConMapeo(tabla, cuerpo.mapeo, cuerpo.excluidas ?? []) : await M.analizar(tabla);
      body = { ok: true, huella: 'x', codificacion: tabla.codificacion, ...plan };
    }
    return {
      ok: true, status: 200, statusText: '200', headers: { get: () => 'application/json' },
      json: async () => body, text: async () => JSON.stringify(body), blob: async () => ({}),
    };
  };
  return { fetch: vuelo.vigilar(fetch) };
}

const textoDeNodo = (n) => todos(n).map((x) => x._texto || '').join(' ');

test('SCRUM-1956c · ① una duda nif_no_valido del motor REAL se pinta con su texto firmado y el valor descartado', async () => {
  // CONTROL: el motor de este árbol es el curado (si no, este caso no mediría la pantalla).
  const plan = await M.analizar(await M.leerFichero(Buffer.from(CSV, 'utf8')));
  const f = plan.filas.find((x) => x.fila === 2);
  assert.equal(f && f.estado, 'importar', 'CONTROL: el motor de este árbol aún rechaza la fila por el NIF (falta la cura de S1)');
  assert.deepEqual(f.dudas.map((d) => [d.motivo, d.valor]), [['nif_no_valido', '12345678A']], 'CONTROL: el motor deja la duda');

  const banco = cargarDashboard(RAIZ, { red: red(), rol: 'admin' });
  assert.deepEqual(banco.fallos, [], 'un script del panel no cargó: nada de lo de abajo mediría');
  const { ctx } = banco;
  ctx.abrirImportadorVistaPrevia();
  const body = ctx.document.body;
  body.querySelector('#imp-pegar').value = CSV;
  await body.querySelector('#imp-seguir').onclick();
  await espera();

  const li = body.querySelectorAll('.imp-fila').find((x) => x.getAttribute('data-fila') === '2');
  assert.ok(li, 'CONTROL: la fila 2 se pinta en la lista fila a fila');
  const esperado = FIRMADO.replace('{valor}', '12345678A');
  assert.ok(String(li.getAttribute('class')).includes('imp-fila--duda'),
    '🔴 la fila con el NIF descartado NO se marca para revisar: el NIF se pierde sin que nadie lo vea');
  assert.ok(textoDeNodo(li).includes(esperado), `🔴 la fila no dice «${esperado}»; dice: ${textoDeNodo(li)}`);
});

test('SCRUM-1956c · ② el texto consta en SU ficha, firmado por delegación (SCRUM-1656 c.23373)', () => {
  const ficha = aprobacionesDeMicrocopy().find((a) => a.ruta.replace(/\\/g, '/').endsWith(`docs/microcopy/${FICHA}`));
  assert.ok(ficha, `🔴 no encuentro docs/microcopy/${FICHA}`);
  assert.ok(ficha.aprobada || ficha.estado === 'aprobada-sin-comprobar', `🔴 la ficha no cuenta como aprobada (estado ${ficha.estado})`);
  assert.ok(ficha.literales.includes(FIRMADO), `🔴 «${FIRMADO}» no consta en ${FICHA}`);
  assert.ok(!ficha.literales.includes('Revisa: NIF/CIF no válido'), 'CONTROL: un recorte del firmado NO consta');
});
