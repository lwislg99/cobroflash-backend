// SCRUM-1762cc · Si no se guarda un campo del parte, el aviso va justo debajo de ESE campo. Al final de su apartado, a 390 px
// el de «Dirección de la obra» caía debajo de «REF» y parecía que lo que había fallado era REF (QA del 30-dic-2026).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { cargarDashboard, todos } from './_banco-vistas.mjs';

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), '..');
const PARTE = {
  id: 7, numero: 'PT-2026-007', clienteNombre: 'Comunidad Los Olivos', fecha: '2026-09-02T08:00:00.000Z',
  obra: 'C/ Mayor 3', referencia: 'R-9', entrada: '08:00', salida: '11:30', desplazamientos: 1, kilometros: 12,
  tecnicos: ['Israel'], tipo: 'mantenimiento', notas: 'Llave en portería', estado: 'borrador',
  lineas: [{ bloque: 'mano_obra', unds: 2, descripcion: 'Revisión' }],
  puedeEditarContenido: { ok: true, motivo: null }, puedeEditarPrecios: { ok: true, motivo: null },
};
const attr = (n, a) => (n.getAttribute ? n.getAttribute(a) : null);
const esDe = (n) => attr(n, 'data-parte-campo-no-guardado');
const pausa = () => new Promise((r) => setTimeout(r, 5));

/** Abre el parte con los guardados rotos y cambia un campo. Devuelve lo que hay en la fila de ese campo, en orden. */
async function falla(nombre) {
  const b = cargarDashboard(RAIZ);
  const c = b.mk('div');
  b.ctx.document.body.appendChild(c);
  await b.ctx.renderParteDetailView(c, 7, {
    apiRequest: async (_ruta, op = {}) => { if (op.method === 'PATCH') throw new Error('API 500: server_error'); return structuredClone(PARTE); },
  });
  const casilla = () => todos(c).find((x) => attr(x, 'data-parte-campo') === nombre);
  assert.ok(casilla(), `SUELO: no está la casilla «${nombre}»`);
  casilla().value = 'Otra cosa';
  assert.ok(casilla().disparar('change') > 0, `SUELO: nadie escucha «${nombre}»`);
  await pausa();
  const avisos = todos(c).filter((x) => esDe(x) != null);
  assert.deepEqual(avisos.map(esDe), [nombre], 'un aviso, y el suyo');
  const orden = [...casilla().closest('.parte-datos').children].map((x) => {
    const suya = todos(x).find((y) => attr(y, 'data-parte-campo') != null);
    return suya ? attr(suya, 'data-parte-campo') : esDe(x) != null ? 'AVISO' : '?';
  });
  return { orden, aviso: avisos[0] };
}

test('SCRUM-1762cc · el aviso de «Dirección de la obra» va entre su casilla y «REF», no debajo de REF', async () => {
  const { orden, aviso } = await falla('obra');
  assert.deepEqual(orden, ['obra', 'AVISO', 'referencia']);
  assert.ok(!aviso.style.marginTop, 'el hueco ya lo pone la rejilla: no se suma otro');
});

test('SCRUM-1762cc · los demás campos de «Datos del parte», también debajo del suyo', async () => {
  assert.deepEqual((await falla('referencia')).orden, ['obra', 'referencia', 'AVISO']);
  assert.deepEqual((await falla('tecnicos')).orden, ['tecnicos', 'AVISO']);
  assert.deepEqual((await falla('notas')).orden, ['notas', 'AVISO']);
});

test('SCRUM-1762cc · con dos campos por fila, cada aviso en la columna del suyo y sin mover al vecino', () => {
  const css = readFileSync(join(RAIZ, 'public/dashboard/css/styles.css'), 'utf8').replace(/\r\n/g, '\n');
  assert.match(css, /\.parte-datos \{ grid-auto-flow: row dense; \}/);
  assert.match(css, /\.parte-datos > \.alert \{ grid-column: 1; \}/);
  assert.match(css, /\.parte-datos > \.alert\[data-parte-campo-no-guardado="referencia"\] \{ grid-column: 2; \}/);
});

export const MUTACIONES_QUE_ME_TUMBAN = [
  {
    fichero: 'public/dashboard/js/parteDetailView.js',
    de: "suCampo.insertAdjacentElement('afterend', aviso);",
    a: 'suCampo.parentNode.appendChild(aviso);',
    cae: 'SCRUM-1762cc · el aviso de «Dirección de la obra» va entre su casilla y «REF», no debajo de REF',
  },
  {
    fichero: 'public/dashboard/js/parteDetailView.js',
    de: "if (suCampo) { aviso.style.marginTop = '';",
    a: 'if (suCampo) {',
    cae: 'SCRUM-1762cc · el aviso de «Dirección de la obra» va entre su casilla y «REF», no debajo de REF',
  },
  {
    fichero: 'public/dashboard/js/parteDetailView.js',
    de: "var suCampo = casilla.closest('.parte-datos') && casilla.closest('.parte-campo');",
    a: "var suCampo = nombre === 'obra' && casilla.closest('.parte-campo');",
    cae: 'SCRUM-1762cc · los demás campos de «Datos del parte», también debajo del suyo',
  },
  {
    fichero: 'public/dashboard/css/styles.css',
    de: '.parte-datos > .alert[data-parte-campo-no-guardado="referencia"] { grid-column: 2; }',
    a: '',
    cae: 'SCRUM-1762cc · con dos campos por fila, cada aviso en la columna del suyo y sin mover al vecino',
  },
];
