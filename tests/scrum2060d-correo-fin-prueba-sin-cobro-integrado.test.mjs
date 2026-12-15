// tests/scrum2060d-correo-fin-prueba-sin-cobro-integrado.test.mjs — SCRUM-2060d (S2, 15-dic-2026)
//
// El correo del día 12 de prueba (`lifecycle.service.ts`, el que sale con el asunto «Solo 2 días de prueba
// en YaQu») prometía «cobro integrado»: una promesa de cobro que hoy no está construida para todos (la
// tarjeta solo con Stripe Connect en ese comercio, reglas 18 y 23). El fundador firmó el texto nuevo el
// 15-dic-2026 (tarjeta `correccion-privacidad-correo`, «recomendado», 13:51:20Z):
//   «Si activas el plan Pro, sigues creando presupuestos y facturas sin límite, y con soporte.»
//
// Lo que mira: el FUENTE de `lifecycle.service.ts` entero (comentarios incluidos: es pequeño y un
// comentario con la frase vieja es el primer paso para que vuelva), sin mayúsculas y con los espacios
// plegados. Y que la frase firmada siga en el `<p>` del día 12, para que el verde no sea «se borró el correo».
// Lo que NO mira: otros correos ni otras formas de prometer lo mismo; eso es de `tests/_copy-cobro-profesional.mjs`.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const FICHERO = path.join(RAIZ, 'src', 'modules', 'messaging', 'domain', 'lifecycle.service.ts');

const RETIRADA = 'cobro integrado';
const FIRMADA = 'Si activas el plan Pro, sigues creando presupuestos y facturas sin límite, y con soporte.';

const plegar = (s) => s.replace(/\s+/g, ' ').toLowerCase();
const contiene = (texto, frase) => plegar(texto).includes(plegar(frase));

test('SCRUM-2060d · CONTROL: el detector caza «cobro integrado» aunque cambie de mayúsculas o se parta de línea', () => {
  assert.equal(contiene('sigues con cotizaciones, Cobro\n   Integrado y soporte', RETIRADA), true);
  assert.equal(contiene(FIRMADA, RETIRADA), false);
});

test('SCRUM-2060d · el correo del día 12 no vuelve a prometer «cobro integrado» y lleva la frase firmada', () => {
  const fuente = fs.readFileSync(FICHERO, 'utf8');
  // Suelo: si no se encuentra el correo del día 12, no se ha mirado.
  assert.match(fuente, /alreadySent\(m, 'day12'\)/, '🔴 NO SUPE MIRAR: no encuentro el correo del día 12');
  assert.match(fuente, /Solo 2 días de prueba en YaQu/, '🔴 NO SUPE MIRAR: no encuentro su asunto');

  assert.equal(contiene(fuente, RETIRADA), false,
    `🔴 HA VUELTO «${RETIRADA}» a lifecycle.service.ts (retirada el 15-dic-2026, SCRUM-2060d): es una promesa`
    + ' de cobro que hoy no está construida para todos (tarjeta sin Connect, reglas 18 y 23). Un texto nuevo de'
    + ' correo pasa por la firma del fundador (regla 39).');
  assert.ok(fuente.includes(FIRMADA), '🔴 la frase firmada del día 12 ya no está, o ha cambiado sin firma');
});
