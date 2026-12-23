// SCRUM-1987e (S5) · Una lectura de ticket que no cuadra se marca «dudosa»; nunca se corrige.
//
// Sostiene:
//   · lo que cuadra sale limpio (los 48 tickets de los dos bancos), y el proveedor sale «sin comprobar», no como bueno;
//   · cada cosa que no cuadra marca SU campo, y un dato que falta también es dudoso (el validador de NIF da por
//     válido el vacío, y `Number(null)` es un 0 % que existe);
//   · lo leído sale tal cual entró;
//   · la medida cuenta aciertos Y falsas alarmas, y sin población dice que está ciega.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { leerBanco, CAMPOS } from '../scripts/examen-ticket/examen.mjs';
import { comprobar, medirPasada, MOTIVOS } from '../scripts/examen-ticket/comprobar.mjs';

const FICHERO = 'scripts/examen-ticket/comprobar.mjs';
export const MUTACIONES_QUE_ME_TUMBAN = [
  { fichero: 'scripts/examen-ticket/comprobar.mjs', de: 'if (Math.abs(cuota - esperada) > 1) dudar(', a: 'if (false) dudar(', cae: 'una cuota que no sale de su base y su tipo' },
  { fichero: 'scripts/examen-ticket/comprobar.mjs', de: 'if (base + cuotas !== total) dudar(', a: 'if (false) dudar(', cae: 'el descuento leido como IVA se delata' },
  { fichero: 'scripts/examen-ticket/comprobar.mjs', de: 'if (base !== bases) dudar(', a: 'if (false) dudar(', cae: 'la base que no es la suma de las bases' },
  { fichero: 'scripts/examen-ticket/comprobar.mjs', de: 'if (!TIPOS_IVA_ES_BP.has(bp)) dudar(', a: 'if (false) dudar(', cae: 'un tipo de IVA que no existe' },
  { fichero: 'scripts/examen-ticket/comprobar.mjs', de: 'if (nif === \'\') dudar(', a: 'if (false) dudar(', cae: 'lo que falta es dudoso' },
  { fichero: 'scripts/examen-ticket/comprobar.mjs', de: 'else if (!validarNifEspanol(nif).valido) dudar(', a: 'else if (false) dudar(', cae: 'un NIF con el control mal' },
  { fichero: 'scripts/examen-ticket/comprobar.mjs', de: 'else if (l.fecha.trim() > hoy) dudar(', a: 'else if (false) dudar(', cae: 'una fecha que no existe o que aun no ha llegado' },
  { fichero: 'scripts/examen-ticket/comprobar.mjs', de: 'if (!fechaReal(l.fecha)) dudar(', a: 'if (false) dudar(', cae: 'una fecha que no existe o que aun no ha llegado' },
];

const HOY = '2026-12-23';
const BUENA = { proveedor: 'Ferretería La Bisagra Torcida SL', nif: 'B56841364', fecha: '2026-06-08', base: 36.53, iva: [{ tipo: 21, base: 36.53, cuota: 7.67 }], total: 44.2 };
const dudosos = (l) => comprobar(l, { hoy: HOY }).dudosos;
const motivos = (l, campo) => comprobar(l, { hoy: HOY }).campos[campo].motivos;

test('los 48 tickets bien leídos de los dos bancos salen sin ninguna duda', () => {
  const casos = ['gasto.leer_ticket', 'gasto.leer_ticket-nuevos'].flatMap((d) => leerBanco(`docs/cerebro/examenes/${d}`).casos);
  assert.equal(casos.length, 48, 'población: 24 + 24');
  assert.ok(casos.some((c) => c.buena.iva.length > 1), 'control: hay tickets con varios tipos');
  for (const c of casos) assert.deepEqual(dudosos(c.buena), [], c.id);
});

test('el proveedor no se da por bueno: no hay con qué comprobarlo', () => {
  const r = comprobar(BUENA, { hoy: HOY });
  assert.equal(r.campos.proveedor.estado, 'sin_comprobar');
  assert.equal(r.campos.total.estado, 'cuadra');
});

test('el descuento leido como IVA se delata: base + cuotas no da el total', () => {
  const l = { ...BUENA, base: 46.53, iva: [...BUENA.iva, { tipo: 10, base: 10, cuota: 1 }] };
  assert.deepEqual(dudosos(l), ['base', 'iva', 'total']);
  assert.ok(motivos(l, 'iva').includes(MOTIVOS.NO_SUMA_TOTAL));
});

test('un céntimo de más en el total ya no cuadra', () => {
  assert.deepEqual(dudosos({ ...BUENA, total: 44.21 }), ['base', 'iva', 'total']);
});

test('una cuota que no sale de su base y su tipo, aunque el conjunto sume', () => {
  const l = { ...BUENA, iva: [{ tipo: 10, base: 36.53, cuota: 7.67 }] };
  assert.deepEqual(dudosos(l), ['base', 'iva']);
  assert.deepEqual(motivos(l, 'iva'), [MOTIVOS.CUOTA]);
  // El redondeo de un céntimo en la cuota es normal cuando el precio lleva el IVA dentro.
  assert.deepEqual(dudosos({ ...BUENA, iva: [{ tipo: 21, base: 36.53, cuota: 7.68 }], total: 44.21 }), []);
});

test('la base que no es la suma de las bases', () => {
  const l = { ...BUENA, base: 30 };
  assert.ok(motivos(l, 'base').includes(MOTIVOS.BASE_NO_ES_SUMA));
});

test('un tipo de IVA que no existe', () => {
  const l = { ...BUENA, base: 100, iva: [{ tipo: 15, base: 100, cuota: 15 }], total: 115 };
  assert.deepEqual(dudosos(l), ['base', 'iva']);
  assert.deepEqual(motivos(l, 'iva'), [MOTIVOS.TIPO]);
});

test('un NIF con el control mal, y el mismo NIF bueno escrito de otra forma', () => {
  assert.deepEqual(dudosos({ ...BUENA, nif: 'B56841365' }), ['nif']);
  assert.deepEqual(dudosos({ ...BUENA, nif: 'ES-B56841364' }), []);
  assert.deepEqual(dudosos({ ...BUENA, nif: 'b-5684136 4' }), []);
});

test('una fecha que no existe o que aun no ha llegado', () => {
  assert.deepEqual(motivos({ ...BUENA, fecha: '2026-02-30' }, 'fecha'), [MOTIVOS.FECHA]);
  assert.deepEqual(motivos({ ...BUENA, fecha: '08-06-26' }, 'fecha'), [MOTIVOS.FECHA]);
  assert.deepEqual(motivos({ ...BUENA, fecha: '2026-12-24' }, 'fecha'), [MOTIVOS.FECHA_FUTURA]);
  assert.deepEqual(dudosos({ ...BUENA, fecha: HOY }), [], 'la de hoy vale');
  assert.throws(() => comprobar(BUENA, {}), /hoy/, 'sin saber qué día es no se puede decir que no es futura');
});

test('lo que falta es dudoso, no bueno', () => {
  for (const nada of [null, undefined, '', {}, 'no veo la imagen']) assert.deepEqual(dudosos(nada), CAMPOS, String(nada));
  assert.deepEqual(dudosos({ ...BUENA, nif: '' }), ['nif']);
  assert.deepEqual(dudosos({ ...BUENA, proveedor: '  ' }), ['proveedor']);
  assert.deepEqual(motivos({ ...BUENA, iva: [{ tipo: null, base: 44.2, cuota: 0 }], base: 44.2 }, 'iva'), [MOTIVOS.FALTA]);
  assert.ok(dudosos({ ...BUENA, iva: [] }).includes('iva'));
  assert.ok(dudosos({ ...BUENA, base: 0, iva: [{ tipo: 21, base: 0, cuota: 0 }], total: 0 }).includes('total'), 'todo a cero suma, y no es un ticket');
});

test('nunca corrige: lo leído sale igual que entró', () => {
  const l = Object.freeze({ ...BUENA, nif: 'b-56841365', fecha: '2026-02-30', total: '99,00', iva: Object.freeze([Object.freeze({ tipo: 15, base: 1, cuota: 9 })]) });
  const antes = JSON.stringify(l);
  const r = comprobar(l, { hoy: HOY });
  assert.equal(JSON.stringify(l), antes);
  assert.equal(r.leido, l);
});

test('la medida cuenta lo que atrapa y las falsas alarmas, sobre las pasadas guardadas', () => {
  const pasadas = JSON.parse(fs.readFileSync('docs/master/evidencias/SCRUM-1987/1987d-pasadas.json', 'utf8'));
  const p = pasadas.find((x) => x.banco === 'nuevos');
  const m = medirPasada(p, leerBanco('docs/cerebro/examenes/gasto.leer_ticket-nuevos').casos, { hoy: HOY });
  assert.equal(m.tickets, 24);
  assert.equal(m.malos, 2);
  assert.equal(m.malosAtrapados, 1, 'el descuento sí, el nombre no');
  assert.equal(m.buenosMarcados, 0);
  assert.deepEqual(m.escapan.map((x) => x.id), ['caso-21']);
  assert.throws(() => medirPasada({ casos: [] }, [], { hoy: HOY }), /CIEGO/);
  assert.throws(() => medirPasada({ casos: [{ id: 'caso-01', entero: false, fallan: ['nif'] }] }, [{ id: 'caso-01', buena: BUENA }], { hoy: HOY }), /CIEGO/, 'un fallo sin su respuesta guardada no se inventa');
});

test('no se sirve: nadie en src/ la nombra', () => {
  const ficheros = fs.readdirSync('src', { recursive: true }).map(String).filter((f) => f.endsWith('.ts'));
  assert.ok(ficheros.length > 100, `población: ${ficheros.length} ficheros`);
  assert.deepEqual(ficheros.filter((f) => fs.readFileSync(`src/${f}`, 'utf8').includes('examen-ticket/comprobar')), []);
  assert.ok(fs.existsSync(FICHERO));
});
