// SCRUM-1964 · `hitRateLimit` cuenta en una ventana FIJA, no deslizante, y su comentario ya lo dice.
//
// La decisión tomada es ACEPTAR ese coste y dejarlo escrito, así que este fichero NO pide otra cosa:
// describe lo que el limitador hace HOY, con el reloj fingido, para que nadie vuelva a leer «como mucho
// N» donde caben 2N−1. Si algún día se cambia a una ventana deslizante, estos casos caen a propósito:
// se cambian junto con el comentario de `src/core/http/rateLimit.ts`.
//
// Sin red y sin base: se llama a la función compilada.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const RUTA = require.resolve('../dist/core/http/rateLimit.js');
const { hitRateLimit } = require(RUTA);

// Catálogo del meta-guard (SCRUM-1387 / A3, SCRUM-1731).
export const MUTACIONES_QUE_ME_TUMBAN = [
  {
    // Cada intento estira la ventana: deja de ser fija desde el primero.
    fichero: 'src/core/http/rateLimit.ts',
    de: '  b.count += 1;',
    a: '  b.count += 1; b.resetAt = now + windowMs;',
    cae: 'a caballo de dos ventanas caben 2N−1',
  },
  {
    // El tope se corre en uno.
    fichero: 'src/core/http/rateLimit.ts',
    de: '  return b.count > max;',
    a: '  return b.count > max + 1;',
    cae: 'dentro de UNA ventana pasan N y ni uno más',
  },
];

const MAX = 5;
const VENTANA = 15 * 60_000;
const T0 = Date.UTC(2026, 11, 24, 10, 0, 0);

/** Cuántos de `n` intentos seguidos deja pasar el limitador en este instante del reloj. */
const pasan = (clave, n, f = hitRateLimit) => {
  let ok = 0;
  for (let i = 0; i < n; i++) if (!f(clave, MAX, VENTANA)) ok++;
  return ok;
};

test('SCRUM-1964 · dentro de UNA ventana pasan N y ni uno más', (t) => {
  t.mock.timers.enable({ apis: ['Date'], now: T0 });
  assert.equal(pasan('1964:una', 20), MAX);
  t.mock.timers.setTime(T0 + VENTANA - 1);
  assert.equal(pasan('1964:una', 20), 0, 'un milisegundo antes de que venza sigue cerrada');
});

test('SCRUM-1964 · a caballo de dos ventanas caben 2N−1', (t) => {
  t.mock.timers.enable({ apis: ['Date'], now: T0 });
  assert.equal(pasan('1964:dos', 1), 1, 'el primer intento abre la ventana');

  t.mock.timers.setTime(T0 + VENTANA - 1000);
  const alFinal = pasan('1964:dos', 20);
  t.mock.timers.setTime(T0 + VENTANA);
  const alPrincipio = pasan('1964:dos', 20);

  assert.equal(alFinal, MAX - 1, 'los que quedaban de la primera ventana');
  assert.equal(alPrincipio, MAX, 'la segunda ventana nace entera: no recuerda los de hace un segundo');
  // Una ventana DESLIZANTE habría dejado pasar MAX en total en este tramo de un segundo.
  assert.equal(alFinal + alPrincipio, 2 * MAX - 1);
});

test('SCRUM-1964 · los contadores viven en la memoria del proceso: al arrancar otra vez, a cero', (t) => {
  t.mock.timers.enable({ apis: ['Date'], now: T0 });
  assert.equal(pasan('1964:proceso', 20), MAX);
  assert.equal(pasan('1964:proceso', 20), 0, 'CONTROL: en este proceso la clave está agotada');

  // Un despliegue es un proceso nuevo, que vuelve a cargar el módulo. Se carga una segunda copia y se
  // deja la de la caché como estaba.
  const enCache = require.cache[RUTA];
  delete require.cache[RUTA];
  try {
    const reiniciado = require(RUTA).hitRateLimit;
    assert.notEqual(reiniciado, hitRateLimit, 'tiene que ser OTRA copia, o el caso no prueba nada');
    assert.equal(pasan('1964:proceso', 20, reiniciado), MAX, 'misma clave y misma hora: vuelve a dejar pasar N');
  } finally {
    require.cache[RUTA] = enCache;
  }
});
