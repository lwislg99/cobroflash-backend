// SCRUM-1941 · la PANTALLA de eliminar en bloque y deshacer una importación: las frases del modal
// (singular y plural de verdad, a partir de lo que dice el servidor) y dónde se ofrece cada botón.
// Los textos son R1-R11, firma nº52 (SCRUM-1656 comentario 23198).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';

const requiere = createRequire(import.meta.url);
const BB = requiere('../public/dashboard/js/borradoEnBloque.js');
const leer = (r) => readFileSync(new URL(r, import.meta.url), 'utf8');

const uno = (id, nombre, motivos) => (motivos ? { id, nombre, motivos } : { id, nombre });

test('SCRUM-1941b · la previa de la selección: cuántos sí, cuántos no, y el aviso cuando no se puede ninguno', () => {
  const T = BB.TEXTOS_SELECCION;
  assert.deepEqual(BB.frasesDeLaPrevia({ seBorran: [uno(1, 'A')], enUso: [] }, T),
    { seBorran: 'Se elimina 1 cliente con sus documentos, sus sitios y sus equipos.', enUso: null, ninguno: null });
  assert.deepEqual(BB.frasesDeLaPrevia({ seBorran: [uno(1, 'A'), uno(2, 'B')], enUso: [uno(3, 'C', ['tiene_facturas'])] }, T),
    { seBorran: 'Se eliminan 2 clientes con sus documentos, sus sitios y sus equipos.', enUso: '1 no se puede eliminar porque está en uso:', ninguno: null });
  assert.deepEqual(BB.frasesDeLaPrevia({ seBorran: [], enUso: [uno(3, 'C', ['tiene_facturas']), uno(4, 'D', ['tiene_trabajos'])] }, T),
    { seBorran: null, enUso: '2 no se pueden eliminar porque están en uso:', ninguno: 'Ninguno de los seleccionados se puede eliminar: todos están en uso.' });
  // 1000 sin separador de millares: el número es dato (como el contador de la selección).
  const mil = Array.from({ length: 1000 }, (_, i) => uno(i + 1, 'X'));
  assert.equal(BB.frasesDeLaPrevia({ seBorran: mil, enUso: [] }, T).seBorran, 'Se eliminan 1000 clientes con sus documentos, sus sitios y sus equipos.');
});

test('SCRUM-1941b · la previa de deshacer y los avisos finales, con su singular', () => {
  const T = BB.TEXTOS_IMPORTACION;
  assert.equal(BB.frasesDeLaPrevia({ seBorran: [uno(1, 'A')], enUso: [] }, T).seBorran, 'Se elimina el cliente que creó esta importación.');
  assert.equal(BB.frasesDeLaPrevia({ seBorran: [uno(1, 'A'), uno(2, 'B')], enUso: [uno(3, 'C', ['tiene_presupuestos'])] }, T).enUso, '1 ya se ha usado y se queda:');
  assert.equal(BB.frasesDeLaPrevia({ seBorran: [], enUso: [uno(3, 'C'), uno(4, 'D')] }, T).ninguno, 'Todos los clientes de esta importación ya se han usado: no se elimina ninguno.');
  assert.equal(BB.fraseDelHecho({ borrados: [1] }, T), 'Importación deshecha: 1 cliente eliminado.');
  assert.equal(BB.fraseDelHecho({ borrados: [1, 2, 3] }, T), 'Importación deshecha: 3 clientes eliminados.');
  assert.equal(BB.fraseDelHecho({ borrados: [1] }, BB.TEXTOS_SELECCION), '1 cliente eliminado');
  assert.equal(BB.fraseDelHecho({ borrados: [1, 2] }, BB.TEXTOS_SELECCION), '2 clientes eliminados');
  assert.equal(BB.fraseDelHecho({ borrados: [] }, T), null, 'con cero no se dice «0 eliminados»');
  assert.equal(BB.fraseDelHecho(undefined, T), null);
});

test('SCRUM-1941b · cada texto del módulo lleva su firma en la línea, y está en el registro de microcopy', () => {
  const fuente = leer('../public/dashboard/js/borradoEnBloque.js');
  const registro = leer('../docs/microcopy/2026-12-04-SCRUM-1941-borrado-en-bloque.md');
  const textos = [...Object.values(BB.TEXTOS_SELECCION), ...Object.values(BB.TEXTOS_IMPORTACION)];
  assert.equal(textos.length, 17, 'R1-R11 con sus singulares: 9 de la selección y 8 de la importación');
  for (const t of textos) {
    const linea = fuente.split('\n').find((l) => l.includes(`'${t}'`));
    assert.ok(linea && /APROBADO .*SCRUM-1656 comentario 23198/.test(linea), `sin firma en su línea: «${t}»`);
    assert.ok(registro.includes(`| ${t} |`), `no está en el registro de microcopy: «${t}»`);
  }
});

test('SCRUM-1941b · dónde se ofrece: la barra de Clientes solo al admin, y deshacer solo con el lote que devolvió el servidor', () => {
  const vista = leer('../public/dashboard/js/customersView.js');
  assert.match(vista, /if \(puedeEtiquetar\) barraSeleccion\.appendChild\(btnEliminarSeleccion\);/, 'el botón solo se pinta para el admin');
  assert.match(vista, /\/admin\/customers\/borrado-en-bloque\/previa/, 'primero la previa');
  const imp = leer('../public/dashboard/js/importadorVistaPrevia.js');
  assert.match(imp, /if \(!lote \|\| !BB \|\| window\.appUserRole !== 'admin'\) return;/, 'sin lote (ninguna alta) no hay nada que deshacer');
  assert.match(imp, /\/admin\/customers\/import\/lote\//);
  // Medido en el banco visual del 4-dic: con `'alert'` a secas el aviso R5/R10 NO se pintaba (styles.css oculta
  // un `.alert` sin clase de color), y el modal quedaba con la lista y un «Cerrar» sin decir por qué.
  assert.match(leer('../public/dashboard/js/borradoEnBloque.js'), /el\('div', 'alert warning', f\.ninguno\)/);
  const html = leer('../public/dashboard/index.html');
  assert.ok(html.indexOf('./js/borradoEnBloque.js') >= 0 && html.indexOf('./js/borradoEnBloque.js') < html.indexOf('./js/customersView.js'),
    'el módulo carga ANTES de customersView.js, que lee sus textos al pintar la barra');
});
