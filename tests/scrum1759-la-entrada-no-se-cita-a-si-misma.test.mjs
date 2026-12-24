// SCRUM-1759 · una entrada de registro que sólo se cita a sí misma no prueba que la obra esté en main.
//
// Va en su propio fichero y no en `scrum804b`: este caso es puro, y `scrum1331` fija cuántos casos declara
// aquel fichero sin red (medido: con el caso dentro, el CI del #3911 salió rojo).
import test from 'node:test';
import assert from 'node:assert/strict';
import { clasificar, DENTRO, NO_DECIDIBLE } from '../scripts/censo-regla-42.mjs';

export const MUTACIONES_QUE_ME_TUMBAN = [
  {
    // SCRUM-1759 · la entrada vuelve a valer como artefacto citado de sí misma.
    fichero: 'scripts/censo-regla-42.mjs',
    de: '    const nombrados = artefactosQueNombra(entrada).filter((f) => !(ES_ENTRADA.test(f) && numerosDeFichero(f).has(n)));',
    a: '    const nombrados = artefactosQueNombra(entrada);',
    cae: 'SCRUM-1759 · 🔴 una entrada que sólo se cita A SÍ MISMA no prueba que la obra esté en main',
  },
];

/** Un ticket sin ramas, sin entrada y sin commits: sólo cuentan los ficheros que se le pasen. */
const SIN_NADA = { ramas: new Map(), entrada: null, commits: 0, primeraEntrada: 192, main: 'x', somero: false };

test('SCRUM-1759 · 🔴 una entrada que sólo se cita A SÍ MISMA no prueba que la obra esté en main', () => {
  // El otro camino de SCRUM-804j: allí la entrada contaba como fichero propio, aquí como ruta citada.
  // Los tres casos medidos por S5 al entregar 804j, con la forma en que se citan.
  for (const n of [452, 466, 862]) {
    const propia = `docs/master/SCRUM-${n}.md`;
    const ctx = { ...SIN_NADA, ficheros: [propia, 'docs/master/SCRUM-1.md', 'src/otra/cosa.ts'] };
    const sola = clasificar(n, { ...ctx, entrada: `Registro: \`${propia}\`.` });
    assert.equal(sola.cubo, NO_DECIDIBLE, `🔴 SCRUM-${n} sale ${sola.cubo} (${sola.motivo}) y su única prueba es su propia entrada.`);
    assert.match(sola.motivo, /NINGÚN artefacto comprobable \(0 rutas citadas/, '🔴 la propia entrada se sigue contando entre las rutas citadas.');
    // CONTROL: lo que se descarta es LA PROPIA, no `docs/master/` entero ni las demás rutas.
    for (const otra of ['src/otra/cosa.ts', 'docs/master/SCRUM-1.md']) {
      const con = clasificar(n, { ...ctx, entrada: `Registro: \`${propia}\`, y \`${otra}\`.` });
      assert.equal(con.cubo, DENTRO, `🔴 SCRUM-${n} cita ${otra}, que está en main, y sale ${con.cubo}.`);
      assert.match(con.motivo, /1\/1 artefactos/, '🔴 la cuenta de artefactos incluye la propia entrada.');
    }
  }
});
