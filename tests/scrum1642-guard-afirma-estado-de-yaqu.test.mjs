// tests/scrum1642-guard-afirma-estado-de-yaqu.test.mjs — SCRUM-1642
//
// El guard de conformidad de la landing (SCRUM-400) dejaba pasar «Preparado para VERI*FACTU. Se
// activa con un interruptor…» mientras sus dos controles positivos caían. Sin gate: textos en
// memoria y ficheros del repo; ni BD, ni red.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { afirmacionesDeConformidad, comprobar } from '../scripts/_guard-conformidad-landing.mjs';

const RAIZ = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');

// El catálogo del meta-guard (`scripts/meta-guard-mutaciones.mjs`, SCRUM-1387).
export const MUTACIONES_QUE_ME_TUMBAN = [
  {
    // Vuelve el defecto entero: la familia nueva no se mira.
    fichero: 'scripts/_guard-conformidad-landing.mjs',
    de: "const preparado = AFIRMA_PREPARADO.test(limpia) && FISCAL.test(limpia);",
    a: "const preparado = false;",
    cae: 'SCRUM-1642 ① ·',
  },
  {
    // «Prohibir la palabra»: basta nombrar VeriFactu para caer.
    fichero: 'scripts/_guard-conformidad-landing.mjs',
    de: "const preparado = AFIRMA_PREPARADO.test(limpia) && FISCAL.test(limpia);",
    a: "const preparado = FISCAL.test(limpia);",
    cae: 'SCRUM-1642 ④ ·',
  },
  {
    // La familia deja de exigir el término fiscal: cae «listos para reutilizar».
    fichero: 'scripts/_guard-conformidad-landing.mjs',
    de: "const preparado = AFIRMA_PREPARADO.test(limpia) && FISCAL.test(limpia);",
    a: "const preparado = AFIRMA_PREPARADO.test(limpia);",
    cae: 'SCRUM-1642 ⑤ ·',
  },
  {
    // «Se activa con…» deja de heredar el sujeto de la frase anterior.
    fichero: 'scripts/_guard-conformidad-landing.mjs',
    de: "const activaLoAnterior = SE_ACTIVA_AL_EMPEZAR.test(limpia) && FISCAL.test(anterior);",
    a: "const activaLoAnterior = false;",
    cae: 'SCRUM-1642 ⑥ ·',
  },
];

const MOTIVO_NUEVO = 'afirma que YaQu ya está preparado para la norma fiscal';
const NO_EMITIDO = '# Declaración\n> **PLANTILLA.** NO publicar.\n\nNIF: [NIF]';
const EMITIDO = '# Declaración Responsable\nNombre: Empresa de prueba · Versión: 1.0';

const veredicto = (html, documento = NO_EMITIDO) =>
  comprobar({ paginas: [{ ruta: 'public/index.html', html }], documento });
const motivos = (html) => afirmacionesDeConformidad(html).map((a) => a.motivo);

test('SCRUM-1642 ① · 🔴 la frase del ticket CAE, citada y con su motivo', () => {
  const r = veredicto('<p>Preparado para VERI*FACTU. Se activa con un interruptor…</p>');
  assert.equal(r.ok, false, '🔴 vuelve a pasar la frase que dio origen al ticket');
  assert.match(r.salida, /Preparado para VERI\*FACTU/, '🔴 no la cita: no se sabe qué quitar');
  assert.ok(r.salida.includes(MOTIVO_NUEVO), '🔴 no dice por qué cae');
});

// Una frase por forma, y ninguna lleva dos: si una sale de la expresión, cae la suya.
function caePorLaFamilia(frase) {
  assert.equal(veredicto(`<p>${frase}</p>`).ok, false, `🔴 pasa «${frase}»`);
  assert.deepEqual(motivos(`<p>${frase}</p>`), [MOTIVO_NUEVO], `🔴 «${frase}» cae por otra cosa`);
}
test('SCRUM-1642 ② · 🔴 la familia: «preparado para» CAE', () => caePorLaFamilia('Preparado para VeriFactu.'));
test('SCRUM-1642 ② · 🔴 la familia: «preparada para» CAE', () => caePorLaFamilia('Una app preparada para la AEAT.'));
test('SCRUM-1642 ② · 🔴 la familia: «compatible con» CAE', () => caePorLaFamilia('YaQu es compatible con VeriFactu.'));
test('SCRUM-1642 ② · 🔴 la familia: «compatibles con» CAE', () => caePorLaFamilia('Presupuestos y facturas compatibles con VERI*FACTU.'));
test('SCRUM-1642 ② · 🔴 la familia: «compatibilidad con» CAE', () => caePorLaFamilia('Compatibilidad con VeriFactu incluida.'));
test('SCRUM-1642 ② · 🔴 la familia: «listo para» CAE', () => caePorLaFamilia('Listo para VeriFactu.'));
test('SCRUM-1642 ② · 🔴 la familia: «listas para» CAE', () => caePorLaFamilia('Tus facturas, listas para Hacienda.'));
test('SCRUM-1642 ② · 🔴 la familia: «se activa con» CAE', () => caePorLaFamilia('VeriFactu se activa con un interruptor.'));
test('SCRUM-1642 ② · 🔴 la familia: «se activan con» CAE', () => caePorLaFamilia('Los registros VeriFactu se activan con un clic.'));

test('SCRUM-1642 ② · partida por etiquetas dentro de la línea, también cae', () => {
  assert.equal(veredicto('<h2>Preparado para <b>VERI*FACTU</b></h2>').ok, false);
});

test('SCRUM-1642 ③ · los 2 controles de SCRUM-400 siguen cayendo, y por su motivo de siempre', () => {
  const frase = 'Te contesto como fabricante: la facturación VeriFactu está construida y en '
    + 'certificación — con declaración responsable del productor, que es lo que tu gestor te pedirá.';
  for (const html of [`<p>${frase}</p>`, '<div>Facturación <b>VeriFactu en certificación</b></div>']) {
    assert.equal(veredicto(html).ok, false);
    assert.deepEqual(motivos(html), ['afirma un estado de conformidad fiscal']);
  }
});

test('SCRUM-1642 ④ · CONTROL: nombrar VeriFactu sin afirmar nuestro estado PASA', () => {
  for (const legitima of [
    'Desde el 1 de julio de 2027 los autónomos tendrán que facturar con VeriFactu.',
    '¿Qué es VeriFactu y a quién le afecta?',
    'La obligación de VeriFactu entra el 1 de enero de 2027 para las sociedades.',
    'La remisión a Hacienda todavía no está construida.',
  ]) {
    assert.equal(veredicto(`<p>${legitima}</p>`).ok, true,
      `🔴 bloquea «${legitima}»: eso es prohibir la palabra, no la afirmación`);
  }
});

test('SCRUM-1642 ④ · CONTROL: al guion H2 la familia nueva no le añade NADA', () => {
  // ⚠️ El ticket daba por hecho que H2 pasa este guard. NO: SCRUM-400 ya lo paraba (se declara
  // «fabricante» y nombra la declaración responsable), y aflojar eso no es de este ticket. Lo que
  // aquí se sujeta es que esos tres motivos sigan siendo los de antes y que no aparezca uno nuevo.
  const master = fs.readFileSync(path.join(RAIZ, 'docs/YAQU_MASTER.md'), 'utf8');
  const guion = master.match(/\*"(Te contesto como fabricante:[^"]+)"\*/)?.[1];
  assert.ok(guion && guion.length > 400, '🔴 CIEGO: no encuentro el guion H2 en el máster');
  assert.deepEqual(motivos(`<p>${guion}</p>`), [
    'se declara fabricante/productor de un sistema de facturación',
    'afirma un estado de conformidad fiscal',
    'afirma un estado de conformidad fiscal',
  ]);
});

test('SCRUM-1642 ⑤ · CONTROL: las mismas palabras sin nada fiscal al lado PASAN', () => {
  for (const legitima of [
    'Tus precios y servicios listos para reutilizar en cada presupuesto.',
    'Compatible con cualquier móvil.',
    'El modo sin cobertura se activa con un toque.',
    'VeriFactu entra en 2027. Tus presupuestos, listos para enviar.',
  ]) {
    assert.equal(veredicto(`<p>${legitima}</p>`).ok, true, `🔴 bloquea copy de producto: «${legitima}»`);
  }
});

test('SCRUM-1642 ⑥ · «Se activa con…» hereda el sujeto fiscal de la frase anterior', () => {
  assert.equal(veredicto('<p>VeriFactu viene de serie. Se activa con un interruptor.</p>').ok, false,
    '🔴 partir la afirmación en dos frases basta para colarla');
  assert.equal(veredicto('<p>El modo sin cobertura viene de serie. Se activa con un toque.</p>').ok, true);
});

test('SCRUM-1642 ⑦ · con el documento EMITIDO pasa, igual que el resto de SCRUM-400', () => {
  // No se inventa otra caducidad: la familia nueva sigue la regla que ya tenía este guard.
  assert.equal(veredicto('<p>Preparado para VeriFactu.</p>', EMITIDO).ok, true);
});
