// tests/scrum1995-pista-foto-firmada.test.mjs — SCRUM-1995 · la pestaña «Fotos» del trabajo DICE por qué
// una foto de un parte FIRMADO no se puede quitar.
//
// Medida de S3 (SCRUM-1995 c.23284, staging): ① borrador y ③ foto del trabajo se quitan bien; ② en un parte
// firmado el servidor cierra con 409 `parte_locked` (correcto) y la pantalla no ofrecía el botón NI decía por
// qué: el grupo era «PT-2026-012 · 9 dic 2026» y la foto, sin más. Parecía roto.
// Cura SOLO de pantalla: el candado del parte (el dibujo de `.parte-candado`, SCRUM-1822) y una frase firmada
// por delegación del fundador (SCRUM-1656 c.23293). Servidor intacto.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { cargarDashboard, todos, pintarVista } from './_banco-vistas.mjs';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const leer = (rel) => fs.readFileSync(path.join(RAIZ, rel), 'utf8');
const FRASE = 'Parte firmado: sus fotos ya no se pueden quitar.';

// Mutaciones del catálogo (meta-guard, A3): cada una tumba al menos un test de este fichero.
export const MUTACIONES_QUE_ME_TUMBAN = [
  {
    fichero: 'public/dashboard/js/parteFotos.js',
    // La pista desaparece: vuelve el grupo mudo que medió S3.
    de: '          var firmado = g.editable === false && fotos.length > 0;',
    a: '          var firmado = false;',
    cae: 'PANTALLA · parte FIRMADO con fotos: candado y su frase; sin «Quitar»',
  },
  {
    fichero: 'public/dashboard/js/parteFotos.js',
    // La pista se pinta sin que el servidor lo diga: afirmaría «firmado» de un grupo que no lo dice.
    de: '          var firmado = g.editable === false && fotos.length > 0;',
    a: '          var firmado = g.editable !== true && fotos.length > 0;',
    cae: 'PANTALLA · borrador, firmado sin fotos y grupo que no dice `editable`: SIN pista',
  },
];

const attr = (n, a) => (n && n.getAttribute ? n.getAttribute(a) : null);
const textoDe = (n) => todos(n).map((x) => x._texto || '').join('').replace(/\s+/g, ' ').trim();
const conAttr = (raiz, a, v) => todos(raiz).filter((x) => attr(x, a) !== null && (v === undefined || attr(x, a) === v));
const esperar = async (veces = 12) => { for (let i = 0; i < veces; i++) await new Promise((r) => setTimeout(r, 0)); };

const foto = (id) => ({ id, url: `/admin/attachments/${id}`, mime: 'image/jpeg', texto: null, createdAt: '2026-12-03T09:00:00.000Z' });
const JOB = {
  id: 7, status: 'en_curso', createdAt: '2026-12-01T09:00:00Z', titulo: 'Avería calentador',
  customer: { id: 3, name: 'Sr. Ruiz' }, asignados: [], operario: null, quoteId: null, quote: null,
  albaranes: [], partes: [], notes: '', direccion: null, invoices: [],
};

/** La ficha del trabajo con `fotos` como respuesta de `GET /admin/jobs/7/fotos` (el banco de SCRUM-1974). */
async function fichaDelTrabajo(fotos) {
  const b = cargarDashboard(RAIZ);
  b.ctx.apiRequest = async (u, o = {}) => {
    const metodo = (o.method || 'GET').toUpperCase();
    if (metodo === 'GET' && u === '/admin/jobs/7/fotos') return fotos;
    if (/\/admin\/jobs\/7\/gastos$/.test(u)) return { gastos: [] };
    if (/^\/admin\/jobs\/7$/.test(u)) return JOB;
    if (/\/admin\/team/.test(u)) return [];
    if (/\/admin\/partes/.test(u)) return { partes: [] };
    return {};
  };
  b.ctx.appUserRole = 'tecnico';
  const r = await pintarVista(b, 'renderJobDetailView', 7);
  assert.equal(r.error, null, `SUELO: la ficha no monta (${r.error && r.error.message})`);
  await esperar();
  return b.ctx.document.body;
}

test('el texto nuevo es el firmado (c.23293), letra a letra y con su firma en la línea', () => {
  const b = cargarDashboard(RAIZ);
  assert.deepEqual({ ...b.ctx.TEXTOS_FOTOS_FIRMADAS }, { parteFirmado: FRASE });
  const linea = leer('public/dashboard/js/parteFotos.js').split('\n').find((l) => l.includes(`'${FRASE}'`));
  assert.ok(linea && /APROBADO .*SCRUM-1656 comentario 23293/.test(linea), '🔴 la pista sin su firma en la línea');
  const ficha = leer('docs/microcopy/2026-12-09-SCRUM-1995-pista-foto-firmada.md');
  assert.ok(ficha.includes(`> ${FRASE}`), '🔴 la ficha de microcopy no lleva el literal');
});

test('PANTALLA · parte FIRMADO con fotos: candado y su frase; sin «Quitar»', async () => {
  const cuerpo = await fichaDelTrabajo({
    destino: { tipo: 'trabajo' }, delTrabajo: [],
    grupos: [{ parteId: 16, numero: 'PT-2026-012', fecha: '2026-12-09T08:00:00Z', editable: false, fotos: [foto(53)] }],
  });
  const grupo = conAttr(cuerpo, 'data-trabajo-fotos-parte', '16')[0];
  assert.ok(grupo, 'SUELO: el grupo del parte firmado');
  assert.equal(conAttr(grupo, 'data-parte-foto', '53').length, 1, 'SUELO: la foto se ve');
  assert.equal(conAttr(grupo, 'data-parte-foto-quitar').length, 0, '🔴 un parte firmado ofrece «Quitar» (el servidor diría 409)');
  const pista = conAttr(grupo, 'data-trabajo-fotos-candado', '1');
  assert.equal(pista.length, 1, '🔴 el grupo del parte firmado no dice por qué no hay «Quitar» (el defecto medido)');
  assert.equal(textoDe(pista[0]), FRASE);
  assert.equal(attr(pista[0], 'class'), 'trabajo-fotos-candado', 'la clase que lleva el candado dibujado');
});

test('PANTALLA · borrador, firmado sin fotos y grupo que no dice `editable`: SIN pista', async () => {
  const cuerpo = await fichaDelTrabajo({
    destino: { tipo: 'parte', parteId: 17, numero: 'PT-2026-013' }, delTrabajo: [foto(54)],
    grupos: [
      { parteId: 17, numero: 'PT-2026-013', fecha: null, editable: true, fotos: [foto(55)] },
      { parteId: 16, numero: 'PT-2026-012', fecha: null, editable: false, fotos: [] },
      { parteId: 15, numero: 'PT-2026-011', fecha: null, fotos: [foto(56)] },
    ],
  });
  assert.equal(conAttr(cuerpo, 'data-trabajo-fotos-parte').length, 3, 'SUELO: los tres grupos se pintan');
  assert.equal(conAttr(cuerpo, 'data-trabajo-fotos-candado').length, 0,
    '🔴 pista donde no toca: en un borrador se quita, sin fotos no hay nada que quitar y sin `editable` no se sabe');
  assert.equal(conAttr(conAttr(cuerpo, 'data-trabajo-fotos-parte', '17')[0], 'data-parte-foto-quitar', '55').length, 1,
    'el borrador sigue ofreciendo «Quitar»');
});

test('CSS · la pista lleva el MISMO dibujo de candado que el parte, y sin `style=` en línea', () => {
  const css = leer('public/dashboard/css/styles.css');
  assert.ok(/\.parte-candado,\s*\.trabajo-fotos-candado\s*\{\s*--parte-icono:/.test(css),
    '🔴 la pista no comparte el dibujo del candado de SCRUM-1822');
  assert.ok(/\.trabajo-fotos-candado::before\s*\{[^}]*mask: var\(--parte-icono\)/.test(css), '🔴 el candado no se dibuja');
  assert.ok(/\.trabajo-fotos-candado\s*\{[^}]*color: var\(--muted\)/.test(css), 'una nota, con el color de las notas');
});
