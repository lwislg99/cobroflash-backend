// tests/scrum2090-proveedores-por-contenido.test.mjs — SCRUM-2090
//
// El importador de PROVEEDORES reconoce el teléfono, el correo y el NIF también por lo que hay DENTRO de la
// columna cuando su título no está en el diccionario («Tfnos», «E-mial», «Tax ID»), como el de clientes desde
// SCRUM-1956e. Se mira el plan, que es lo que ve la persona: no hace falta base ni sesión.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require_ = createRequire(new URL('../package.json', import.meta.url));
const { leerFichero } = require_('./dist/modules/system/domain/importadorClientes/motor.js');
const { analizarCatalogo } = require_('./dist/modules/system/domain/importadorCatalogo/motor.js');
const { fichaDeProveedores } = require_('./dist/modules/system/domain/importadorCatalogo/proveedores.js');
const { fichaDeProductos } = require_('./dist/modules/system/domain/importadorCatalogo/productos.js');

export const MUTACIONES_QUE_ME_TUMBAN = [
  {
    fichero: 'src/modules/system/domain/importadorCatalogo/motor.ts',
    de: 'validan * 2 > datos.length',
    a: 'validan * 2 >= datos.length',
    cae: 'la mitad justa de las celdas no basta para decidir una columna',
  },
  {
    fichero: 'src/modules/system/domain/importadorCatalogo/motor.ts',
    de: 'if (puestos.has(rol) || candidatas.filter((k) => k.rol === rol).length > 1) continue;',
    a: 'if (puestos.has(rol)) continue;',
    cae: 'si dos columnas valen para lo mismo, no se elige ninguna',
  },
  {
    fichero: 'src/modules/system/domain/importadorCatalogo/motor.ts',
    de: 'if (puestos.has(rol) || candidatas.filter((k) => k.rol === rol).length > 1) continue;',
    a: 'if (candidatas.filter((k) => k.rol === rol).length > 1) continue;',
    cae: 'la columna con título conocido gana a la que solo lo parece por dentro',
  },
  {
    fichero: 'src/modules/system/domain/importadorCatalogo/motor.ts',
    de: 'return filaDeTitulosPorContenido(tabla, ficha);',
    a: 'return null;',
    cae: 'una fila de títulos que no se conoce se encuentra por los datos que tiene debajo',
  },
  {
    fichero: 'src/modules/system/domain/importadorCatalogo/motor.ts',
    de: 'if (f.some((c) => esDato(c, ficha))) return null;',
    a: 'if (f.length < 0) return null;',
    cae: 'un fichero que empieza por un proveedor no pierde su primera fila',
  },
  {
    fichero: 'src/modules/system/domain/importadorCatalogo/proveedores.ts',
    de: "(v.startsWith('+') || telefonosDe(v).every((t) => t.numero.startsWith('34')))",
    a: "(v !== '' || telefonosDe(v).every((t) => t.numero.startsWith('34')))",
    cae: 'un código interno largo no es un teléfono',
  },
];

const dni = (n) => `${String(n).padStart(8, '0')}${'TRWAGMYFPDXBNJZSQVHLCKE'[n % 23]}`;
const plan = async (texto, ficha = fichaDeProveedores()) => analizarCatalogo(await leerFichero(Buffer.from(texto, 'utf8')), ficha);
const origenes = (p) => p.columnas.map((c) => c.origen);

test('teléfono, correo y NIF con un título desconocido se reconocen por su contenido', async () => {
  const p = await plan([
    'Proveedor;Tfnos;E-mial;Tax ID;Población;C.P.;Notas',
    `Fontasur;+34 000 000 041;pedidos@ejemplo.es;${dni(1)};Madrid;28001;paga a 30 días`,
    `Maderas Ejemplo;000 000 042;;${dni(2)};Sevilla;41010;`,
  ].join('\n'));
  assert.deepEqual(p.mapeo, { filaCabecera: 1, columnas: ['nombre', 'telefono', 'correo', 'nif', 'ignorar', 'ignorar', 'notas'] });
  assert.deepEqual(origenes(p), ['diccionario', 'contenido', 'contenido', 'contenido', 'ninguno', 'ninguno', 'diccionario']);
  assert.deepEqual(p.filas[1].datos, { name: 'Fontasur', legalName: null, taxId: dni(1), phone: '+34 000 000 041', email: 'pedidos@ejemplo.es', notes: 'paga a 30 días' });
});

test('la mitad justa de las celdas no basta para decidir una columna', async () => {
  const p = await plan('Proveedor;Notas;Aviso\nFontasur;a;pedidos@ejemplo.es\nMaderas Ejemplo;b;llamar antes');
  assert.equal(p.mapeo.columnas[2], 'ignorar');
});

test('si dos columnas valen para lo mismo, no se elige ninguna', async () => {
  const p = await plan('Proveedor;Notas;Tel. fijo;Tel. oficina\nFontasur;a;000 000 041;000 000 042\nMaderas Ejemplo;b;000 000 043;000 000 044');
  assert.deepEqual(p.mapeo.columnas, ['nombre', 'notas', 'ignorar', 'ignorar']);
});

test('la columna con título conocido gana a la que solo lo parece por dentro', async () => {
  const p = await plan('Proveedor;Fax;Teléfono\nFontasur;000 000 041;000 000 042\nMaderas Ejemplo;000 000 043;000 000 044');
  assert.deepEqual(p.mapeo.columnas, ['nombre', 'ignorar', 'telefono']);
});

test('un código interno largo no es un teléfono', async () => {
  // Cada uno en SU fichero: juntos competirían por el teléfono y ninguno ganaría, con la regla o sin ella.
  for (const [uno, otro] of [['8412345678905', '8412345678912'], ['4000000001', '4000000002']]) {
    const p = await plan(`Proveedor;Notas;Código\nFontasur;a;${uno}\nMaderas Ejemplo;b;${otro}`);
    assert.deepEqual(p.mapeo.columnas, ['nombre', 'notas', 'ignorar'], uno);
  }
});

test('una fila de títulos que no se conoce se encuentra por los datos que tiene debajo', async () => {
  const p = await plan([
    'Llistat de proveïdors;;',
    'Nom;Telèfon;Correu electrònic',
    'Fontasur;000 000 041;pedidos@ejemplo.es',
    'Maderas Ejemplo;000 000 042;ventas@ejemplo.es',
  ].join('\n'));
  assert.deepEqual(p.mapeo, { filaCabecera: 2, columnas: ['ignorar', 'telefono', 'correo'] });
  assert.deepEqual(p.filas.map((f) => f.motivo).slice(0, 2), ['antes_de_la_cabecera', 'cabecera']);
});

test('un fichero que empieza por un proveedor no pierde su primera fila', async () => {
  const p = await plan(`Fontasur;000 000 041;pedidos@ejemplo.es\nMaderas Ejemplo;000 000 042;ventas@ejemplo.es\nPinturas;;`);
  assert.deepEqual(p.mapeo, { filaCabecera: null, columnas: ['ignorar', 'telefono', 'correo'] });
  assert.equal(p.filas.some((f) => f.motivo === 'cabecera'), false);
});

test('en productos no se decide nada por contenido: el precio y el IVA los dice la persona', async () => {
  const texto = 'Producto;Referencia;Importe final;Contacto\nGrifo;G-1;12,50;pedidos@ejemplo.es\nTubo;T-1;3,20;ventas@ejemplo.es';
  const p = await plan(texto, fichaDeProductos({ iva: null, decimal: null }));
  assert.equal(origenes(p).includes('contenido'), false);
  assert.equal(p.mapeo.columnas[3], 'ignorar');
});
