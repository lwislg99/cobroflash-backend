// SCRUM-1022c · LA PANTALLA DE IMPORTAR DICE LO FIRMADO, NO UNO PARECIDO.
//
// El servidor lee `.xlsx` desde SCRUM-1022 (#1723) y la pantalla no lo ofrecía. Ahora lo ofrece con
// tres textos firmados en SCRUM-1022 comentario 17016 (registro:
// docs/microcopy/2026-09-25-SCRUM-1022-importar-xlsx.md). Aquí se comprueba que lo que PINTA el
// código es exactamente eso, con `constaAprobado()` —que mira quién firma—, nunca a ojo.
//
// Que el `accept` ofrezca el `.xlsx` y que el servidor lo lea lo mide `scrum985` (su censo de
// «Excel» en `public/`); aquí sólo el texto.
//
// SCRUM-1955 · el modal viejo (`csvImport.js`) se retiró: de los cinco textos quedan aquí los dos
// de `customersView.js` (el botón y su tooltip), y se van con el modal su extractor del paso
// `pintarElegir` y el control de ese extractor. El título del modal, en la vista previa, lo mide
// `tests/scrum1905b-vista-previa-importador.test.mjs` (REUTILIZADOS); el párrafo del paso y el de
// la zona de arrastrar, en la vista previa, no los mide hoy ningún caso.

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { constaAprobado } from './_microcopy-aprobada.mjs';

const RAIZ = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const leer = (rel) => fs.readFileSync(path.join(RAIZ, rel), 'utf8');

test('SCRUM-1022c · el botón y su tooltip pintan los literales FIRMADOS (constaAprobado)', () => {
  const clientes = leer('public/dashboard/js/customersView.js');
  const tooltip = clientes.match(/importBtn\.title\s*=\s*"([^"]*)"/);
  const boton = clientes.match(/const importBtn = createElement\("button", "[^"]*", "([^"]*)"\)/);
  const vistos = [tooltip && tooltip[1], boton && boton[1]];
  assert.ok(vistos.every(Boolean), `🔴 CIEGO: no veo alguno de los dos textos: ${JSON.stringify(vistos)}`);

  for (const texto of vistos) {
    assert.notDeepEqual(constaAprobado(texto), [],
      `🔴 «${texto}» no consta aprobado en docs/microcopy/ (regla 30/39)`);
  }
});

test('SCRUM-1022c · CONTROL NEGATIVO: un texto parecido, o el de antes, NO consta aprobado', () => {
  // Si esto saliera aprobado, el test de arriba estaría midiendo «hay algo escrito», no la firma.
  assert.deepEqual(constaAprobado('Sube el .csv o el .xlsx de tu Excel.'), []);
  assert.deepEqual(constaAprobado('📂 Arrastra tu fichero CSV o haz click para elegirlo'), []);
  assert.deepEqual(constaAprobado('Importar clientes desde un fichero CSV o un Excel'), []);
  assert.deepEqual(constaAprobado('⬆ Importar CSV'), []);
  assert.deepEqual(constaAprobado('⬆ Importar clientes desde CSV'), []);
});
