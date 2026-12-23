// tests/scrum2148-preparado-cae-sin-envio.test.mjs — SCRUM-2148
//
// El 23-dic-2026 el fundador retiró el permiso de la frase que había aprobado el 20-ago (SCRUM-328):
// queda prohibida hasta que el envío a la AEAT funcione. El guard de SCRUM-400 ya la para, pero se
// aparta el día que se emita la declaración responsable; el de SCRUM-537, que mira el CÓDIGO, la
// dejaba pasar. Sin gate: textos en memoria y ficheros del repo; ni BD, ni red.
import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  afirmacionesFalsas, comprobar, comprobarEnDisco, PAGINAS,
} from '../scripts/_guard-afirmacion-fiscal.mjs';
import { comprobar as comprobarConformidad } from '../scripts/_guard-conformidad-landing.mjs';

const RAIZ = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');

// El catálogo del meta-guard (`scripts/meta-guard-mutaciones.mjs`, SCRUM-1387).
export const MUTACIONES_QUE_ME_TUMBAN = [
  {
    // Vuelve la excepción entera: la familia D no se mira.
    fichero: 'scripts/_guard-afirmacion-fiscal.mjs',
    de: "const preparado = AFIRMA_PREPARADO.test(limpia) && fiscal;",
    a: "const preparado = false;",
    cae: 'SCRUM-2148 ① ·',
  },
  {
    // Se le presta la salida de la negación: la frase retirada lleva un «sin» y vuelve a colarse.
    fichero: 'scripts/_guard-afirmacion-fiscal.mjs',
    de: "const preparado = AFIRMA_PREPARADO.test(limpia) && fiscal;",
    a: "const preparado = AFIRMA_PREPARADO.test(limpia) && fiscal && !NEGACION.test(limpia);",
    cae: 'SCRUM-2148 ① ·',
  },
  {
    // «Prohibir la palabra»: basta nombrar VeriFactu para caer.
    fichero: 'scripts/_guard-afirmacion-fiscal.mjs',
    de: "const preparado = AFIRMA_PREPARADO.test(limpia) && fiscal;",
    a: "const preparado = fiscal;",
    cae: 'SCRUM-2148 ④ ·',
  },
  {
    // Deja de exigir el término fiscal: cae el copy de producto.
    fichero: 'scripts/_guard-afirmacion-fiscal.mjs',
    de: "const preparado = AFIRMA_PREPARADO.test(limpia) && fiscal;",
    a: "const preparado = AFIRMA_PREPARADO.test(limpia);",
    cae: 'SCRUM-2148 ④ ·',
  },
  {
    // «Se activa con…» deja de heredar el sujeto de la frase anterior.
    fichero: 'scripts/_guard-afirmacion-fiscal.mjs',
    de: "const activaLoAnterior = SE_ACTIVA_AL_EMPEZAR.test(limpia) && FISCAL.test(anterior);",
    a: "const activaLoAnterior = false;",
    cae: 'SCRUM-2148 ③ ·',
  },
  {
    // Deja de caducar con el código: rojo permanente el día que el envío exista.
    fichero: 'scripts/_guard-afirmacion-fiscal.mjs',
    de: "if ((preparado || activaLoAnterior) && !envioConstruido) {",
    a: "if (preparado || activaLoAnterior) {",
    cae: 'SCRUM-2148 ⑤ ·',
  },
];

const RETIRADA = 'Preparado para VeriFactu, y sin más papeleo del que ya haces.';
const EMITIDO = '# Declaración Responsable\nNombre: Empresa de prueba · Versión: 1.0';

const pag = (html) => [{ ruta: 'public/index.html', html }];
const veredicto = (html, envioConstruido = false) => comprobar({ paginas: pag(html), envioConstruido });
const familias = (html) => afirmacionesFalsas(html, { envioConstruido: false }).map((a) => a.familia);

test('SCRUM-2148 ① · 🔴 la frase retirada CAE, citada y por su familia', () => {
  const r = veredicto(`<p>${RETIRADA}</p>`);
  assert.equal(r.ok, false, '🔴 la frase que el fundador retiró el 23-dic vuelve a estar permitida');
  assert.ok(r.salida.includes(RETIRADA), '🔴 no la cita: no se sabe qué quitar');
  assert.match(r.salida, /familia D/);
});

test('SCRUM-2148 ② · 🔴 con la declaración EMITIDA y sin envío, uno de los dos guards la para', () => {
  // El motivo del ticket: ese día SCRUM-400 se aparta, y si éste también, la frase se publica.
  const html = `<p>${RETIRADA}</p>`;
  assert.equal(comprobarConformidad({ paginas: pag(html), documento: EMITIDO }).ok, true,
    'SCRUM-400 ya no se aparta con el documento emitido: revisa si este test sigue midiendo algo');
  assert.equal(veredicto(html).ok, false, '🔴 pasa por los DOS guards sin que exista el envío');
});

// Una frase por forma, y ninguna lleva dos.
for (const frase of [
  'Una app preparada para la AEAT.',
  'YaQu es compatible con VeriFactu.',
  'Compatibilidad con VeriFactu incluida.',
  'Listo para VeriFactu.',
  'Tus facturas, listas para Hacienda.',
  'VeriFactu se activa con un interruptor.',
]) {
  test(`SCRUM-2148 ③ · 🔴 la misma afirmación dicha de otra forma CAE: ${frase}`, () => {
    assert.deepEqual(familias(`<p>${frase}</p>`), ['D']);
  });
}

test('SCRUM-2148 ③ · 🔴 partida en dos frases, también cae', () => {
  assert.deepEqual(familias('<p>VeriFactu viene de serie. Se activa con un interruptor.</p>'), ['D']);
});

test('SCRUM-2148 ④ · CONTROL: lo legítimo que ya pasaba SIGUE pasando', () => {
  for (const legitima of [
    'VeriFactu no exige certificación: es una declaración responsable.',
    'Cuando VeriFactu sea obligatorio, lo tendrás listo.',
    'La remisión a Hacienda todavía no está construida.',
    'Desde el 1 de julio de 2027 los autónomos tendrán que facturar con VeriFactu.',
    'Tus precios y servicios listos para reutilizar en cada presupuesto.',
    'Compatible con cualquier móvil.',
    'El modo sin cobertura viene de serie. Se activa con un toque.',
    'VeriFactu entra en 2027. Tus presupuestos, listos para enviar.',
  ]) {
    assert.equal(veredicto(`<p>${legitima}</p>`).ok, true, `🔴 bloquea una frase legítima: «${legitima}»`);
  }
});

test('SCRUM-2148 ⑤ · con el envío CONSTRUIDO deja de caer sola, como las familias B y C', () => {
  assert.equal(veredicto(`<p>${RETIRADA}</p>`, true).ok, true);
});

test('SCRUM-2148 ⑥ · el repo REAL pasa, y se han leído todas las páginas', () => {
  const r = comprobarEnDisco(RAIZ);
  assert.equal(r.ok, true, r.salida);
  assert.equal(r.paginasLeidas, PAGINAS.length);
  assert.equal(r.hecho.construido, false, 'el envío ya consta como construido: la familia D no bloquea');
});
