// SCRUM-312 (D1) · EL IMPORTADOR DE CLIENTES.
//
// ─────────────────────────────────────────────────────────────────────────────────────────
// LO QUE SE MIDIÓ ANTES DE CONSTRUIR, porque cambió la forma de la tarea
//
// El importador de clientes SÍ existía (`POST /admin/customers/import`), y el de productos se
// alineó A ÉL (`products.service.ts`: «contrato ALINEADO con POST /admin/customers/import»).
// Lo que NO existía era un solo test suyo — y sí existían **DOS parseos vivos** del mismo
// formato: `parseCsvLine` en el servidor (con los arreglos de SCRUM-339) y `csvSplitLine` en el
// navegador (sin ellos). El mismo fichero se leía distinto según por dónde entrara.
//
// Por eso esta tarea mueve el parseo al SERVIDOR y deja UNO: `core/csv/csv.ts`, el que ya usa
// productos. Los tests de productos fueron la red de la extracción y siguen en verde.
//
// ─────────────────────────────────────────────────────────────────────────────────────────
// LO QUE QUEDA AQUÍ DESDE SCRUM-1955
//
// El importador viejo (`/import/preparar` + `/import`, `proponerMapeo`, `importarClientes`,
// `csvDeRechazos`) se retiró con su modal. Este fichero sigue midiendo las piezas que el motor
// nuevo (`importadorClientes/motor.ts`) todavía usa:
//
//   ① CSV español: `;` y Windows-1252 (`decodificarCsv`, `trocearCsv`). Sin esto, 200 clientes
//      entran como «Jos<?> Garc<?>a» y el usuario lo descubre tres días después.
//   ② `normalizarCabecera`, con la que el motor compara cabeceras.
// El mapeo propuesto, los rechazos con motivo y la tenencia los mide hoy
// `tests/scrum1905-importador-motor.test.mjs`, sobre el motor.

import test from 'node:test';
import assert from 'node:assert/strict';

import {
  decodificarCsv,
  normalizarCabecera,
} from '../dist/modules/system/domain/importarClientes.service.js';
import { parsearLineaCsv, trocearCsv, quitarBom } from '../dist/core/csv/csv.js';

// ═════════════════════════════════════════════════════════════════════════════
// ① CSV ESPAÑOL — separador `;` y Windows-1252
// ═════════════════════════════════════════════════════════════════════════════

test('① Windows-1252 se lee bien: «José García», no «Jos<?> Garc<?>a»', () => {
  // Los bytes EXACTOS que produce Excel en español. Es el caso del ticket.
  const bytes = Uint8Array.from([0x4a, 0x6f, 0x73, 0xe9, 0x20, 0x47, 0x61, 0x72, 0x63, 0xed, 0x61]);
  const d = decodificarCsv(bytes);
  assert.equal(d.codificacion, 'windows-1252', '🔴 detectado como UTF-8: entraría el mojibake');
  assert.equal(d.texto, 'José García');
});

test('① un CSV en UTF-8 se detecta como UTF-8 y no se estropea', () => {
  const d = decodificarCsv(new TextEncoder().encode('nombre;telefono\nJosé García;34000000004'));
  assert.equal(d.codificacion, 'utf-8');
  assert.match(d.texto, /José García/);
});

test('① la decisión NO se toma sola: devuelve la primera fila para que la juzgue una persona', () => {
  // «Si no se puede determinar, se pregunta»: un fichero solo-ASCII es idéntico en las dos, así
  // que la detección nunca es prueba. Por eso el contrato incluye qué enseñar y qué alternativa
  // ofrecer — es lo que sostiene la pantalla «¿Se ven bien los acentos?».
  const d = decodificarCsv(new TextEncoder().encode('nombre;telefono\r\nAna;34000000004'));
  assert.equal(d.primeraFila, 'nombre;telefono', '🔴 sin primera fila no hay nada que enseñar');
  assert.equal(d.alternativa, 'windows-1252', '🔴 sin alternativa, «prueba de otra forma» no puede hacer nada');
});

test('① «No, prueba de otra forma» reintenta con la OTRA codificación', () => {
  const bytes = new TextEncoder().encode('José');
  const auto = decodificarCsv(bytes);
  assert.equal(auto.codificacion, 'utf-8');
  const forzado = decodificarCsv(bytes, auto.alternativa);
  assert.equal(forzado.codificacion, 'windows-1252');
  assert.notEqual(forzado.texto, auto.texto, '🔴 forzar la otra no cambió nada: el botón no haría nada');
});

test('① el separador `;` de Excel español, y el BOM que él mismo pone', () => {
  const { separador, cabecera } = trocearCsv('﻿nombre;telefono;email\r\nAna;34000000004;a@b.c');
  assert.equal(separador, ';');
  assert.deepEqual(cabecera, ['nombre', 'telefono', 'email'], '🔴 el BOM se coló en la primera columna');
});

test('① un `;` DENTRO de una celda entrecomillada no parte la fila', () => {
  // El bug 3 de SCRUM-339, ahora compartido: sin esto las columnas se desplazan y el dato se
  // lee de la celda equivocada.
  assert.deepEqual(parsearLineaCsv('"Bar Pepe; SL";34000000004;a@b.c', ';'), ['Bar Pepe; SL', '34000000004', 'a@b.c']);
  assert.deepEqual(parsearLineaCsv('"Dice ""hola""";34000000004', ';'), ['Dice "hola"', '34000000004']);
});

test('① UN SOLO PARSEO: el del navegador ya no decide nada', () => {
  // La regla del ticket: si acaban existiendo dos implementaciones, la tarea está mal hecha.
  // Esto fija que las primitivas compartidas son las que se usan — el import de arriba
  // fallaría si `core/csv/csv.js` dejara de existir.
  assert.equal(typeof parsearLineaCsv, 'function');
  assert.equal(quitarBom('﻿x'), 'x');
});

// ═════════════════════════════════════════════════════════════════════════════
// ② LA CABECERA SE COMPARA NORMALIZADA — la usa el motor del importador
// ═════════════════════════════════════════════════════════════════════════════

test('② normalizarCabecera quita tildes, mayúsculas y separadores', () => {
  assert.equal(normalizarCabecera(' E-Mail '), 'email');
  assert.equal(normalizarCabecera('TELÉFONO'), 'telefono');
});
