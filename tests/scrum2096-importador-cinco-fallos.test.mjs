// tests/scrum2096-importador-cinco-fallos.test.mjs — SCRUM-2096
//
// Los cinco fallos del importador que destapó el examen ampliado (SCRUM-2094): «Descatalogado: Sí» entraba como
// activo, los clientes de la segunda hoja no entraban, una cabecera en dos filas dejaba el fichero sin nombres,
// «Venta sin IVA» no era un precio y un NIF con «ES» delante se tiraba. Todo sintético. Se mira el plan, que es lo
// que ve la persona: no hace falta base ni sesión.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { ZipArchive } from 'archiver';
import { PassThrough } from 'node:stream';
import { xlsxDe } from './_xlsx-de-prueba.mjs';

const require_ = createRequire(new URL('../package.json', import.meta.url));
const M = require_('./dist/modules/system/domain/importadorClientes/motor.js');
const { prepararImportacion } = require_('./dist/modules/system/domain/importadorCatalogo/peticion.js');
const { fichaDeProductos } = require_('./dist/modules/system/domain/importadorCatalogo/productos.js');
const { fichaDeProveedores } = require_('./dist/modules/system/domain/importadorCatalogo/proveedores.js');

export const MUTACIONES_QUE_ME_TUMBAN = [
  { // ① La columna se lee como si dijera «activo».
    fichero: 'src/modules/system/domain/importadorCatalogo/productos.ts',
    de: 'return alReves ? !si : si;',
    a: 'return si;',
    cae: '① «Descatalogado: Sí» entra como NO activo, y «No» como activo',
  },
  { // ② Vuelve a leerse solo la primera hoja.
    fichero: 'src/modules/system/domain/importadorClientes/motor.ts',
    de: 'if (sirve(h)) return { filas: h, indice: i };', // reanclada en SCRUM-2099: `hojaQueSirve` dice también el índice
    a: 'if (sirve(h)) break;',
    cae: '② los clientes de la segunda hoja entran cuando la primera es una portada',
  },
  { // ② Se salta una primera hoja con datos que el código no supo leer.
    fichero: 'src/modules/system/domain/importadorClientes/motor.ts',
    de: 'if (esLista(primera) || sirve(primera)) return { filas: primera, indice: 0 };', // reanclada en SCRUM-2099
    a: 'if (sirve(primera)) return { filas: primera, indice: 0 };',
    cae: '② una primera hoja con una lista no se cambia por otra, aunque no se entienda',
  },
  { // ③ La segunda fila de títulos deja de completar la primera.
    fichero: 'src/modules/system/domain/importadorClientes/motor.ts',
    de: 'return campos.size >= 2 && leFaltaba;',
    a: 'return campos.size >= 99 && leFaltaba;',
    cae: '③ una cabecera en dos filas se lee como una: el campo de abajo y, si no hay, el de arriba',
  },
  { // ③ Una fila de cliente debajo de los títulos se toma por títulos.
    fichero: 'src/modules/system/domain/importadorClientes/motor.ts',
    de: 'if (rolDe(arriba[j] ?? \'\') !== null && rol === null) return false;',
    a: 'if (rol === null) continue;',
    cae: '③ un cliente sin datos debajo de los títulos no es la segunda fila de la cabecera',
  },
  { // ④ Con los dos precios reconocidos se queda sin decidir, y no entra ninguno.
    fichero: 'src/modules/system/domain/importadorCatalogo/productos.ts',
    de: "roles.includes('precio') && r === 'precio_con_iva' ? 'ignorar' : r",
    a: "roles.includes('precio') && r === 'coste' ? 'ignorar' : r",
    cae: '④ «Venta sin IVA» es el precio, aunque al lado esté «Venta con IVA»',
  },
  { // ⑤ El NIF vuelve a compararse con su «ES».
    fichero: 'src/modules/system/domain/importadorClientes/motor.ts',
    de: "normalizarNif(celda).replace(/^ES(?=[A-Z0-9]{9}$)/, '')",
    a: 'normalizarNif(celda)',
    cae: '⑤ un NIF con «ES» delante se guarda sin él, en clientes y en proveedores',
  },
];

const b64 = (x) => Buffer.from(x).toString('base64');
const deCatalogo = async (bytes, ficha, mas = {}) => {
  const r = await prepararImportacion({ fichero: b64(bytes), ...mas }, ficha, 'analizar');
  assert.ok(r.ok, r.error);
  return r.plan;
};
const productos = (bytes, mas) => deCatalogo(bytes, fichaDeProductos, mas);
const proveedores = (bytes) => deCatalogo(bytes, () => fichaDeProveedores());
const clientes = async (bytes) => M.analizar(await M.leerFichero(Buffer.from(bytes)), {});
const entran = (plan) => plan.filas.filter((f) => f.estado === 'importar').map((f) => f.datos ?? f.cliente);
const filas = (...fs) => fs.map((f, i) => [i + 1, f]);

// ── ① Descatalogado ──

test('① «Descatalogado: Sí» entra como NO activo, y «No» como activo', async () => {
  const p = await productos('Nombre;Precio;Descatalogado\nPlato;20,00;Sí\nTubo;5,00;No\nCodo;2,00;\nLlave;3,00;X');
  assert.deepEqual(entran(p).map((d) => [d.name, d.isActive]), [['Plato', false], ['Tubo', true], ['Codo', true], ['Llave', false]]);
  assert.deepEqual(p.filas.flatMap((f) => f.dudas), [], 'se entiende: no hay nada que revisar');
});

test('① también cuando la columna la pone la persona en la vista previa', async () => {
  const mapeo = { filaCabecera: 1, columnas: ['nombre', 'precio', 'activo'] };
  const p = await productos('Cosa;Precio;Descatalogado\nPlato;20,00;Sí\nTubo;5,00;No', { mapeo });
  assert.deepEqual(entran(p).map((d) => d.isActive), [false, true]);
});

test('① «Activo» sigue diciendo lo que decía, y un estado escrito con su palabra no se da la vuelta', async () => {
  const activo = await productos('Nombre;Precio;Activo\nPlato;20,00;Sí\nTubo;5,00;No\nCodo;2,00;Baja');
  assert.deepEqual(entran(activo).map((d) => d.isActive), [true, false, false]);
  const baja = await productos('Nombre;Precio;Descatalogado\nPlato;20,00;Descatalogado\nTubo;5,00;Activo\nCodo;2,00;quizá');
  assert.deepEqual(entran(baja).map((d) => d.isActive), [false, true, true]);
  assert.deepEqual(baja.filas[3].dudas, [{ motivo: 'activo_no_se_entiende', valor: 'quizá' }], 'lo que no se entiende se dice');
});

// ── ② Varias hojas ──

const PORTADA = filas(['Copia de seguridad'], ['Fecha', '12/11/2026'], ['Teléfono', '000 000 099'], ['Hecha por', 'Oficina']);
const HOJA_CLIENTES = filas(['Nombre', 'Teléfono', 'Email'], ['Ana Gómez', '600 000 101', 'ana@example.com'], ['Luis Pardo', '600 000 102', null]);
const HOJA_PRODUCTOS = filas(['Código', 'Artículo', 'Precio'], ['M-1', 'Tubo', 2.5], ['M-2', 'Codo', 1.1]);

test('② los clientes de la segunda hoja entran cuando la primera es una portada', async () => {
  const p = await clientes(await xlsxDe(PORTADA, HOJA_CLIENTES, HOJA_PRODUCTOS));
  assert.deepEqual(entran(p).map((c) => c.name), ['Ana Gómez', 'Luis Pardo']);
  assert.equal(p.recuento.entrada, 3, 'solo las filas de SU hoja: de la portada no sale nadie');
});

test('② la hoja que se busca es la de cada importador, y vale con la primera vacía', async () => {
  const libro = await xlsxDe(PORTADA, HOJA_CLIENTES, HOJA_PRODUCTOS);
  assert.deepEqual(entran(await productos(libro)).map((d) => [d.name, d.price]), [
    ['Tubo', 2.5],
    ['Codo', 1.1],
  ]);
  assert.deepEqual(entran(await clientes(await xlsxDe([], HOJA_CLIENTES))).map((c) => c.name), ['Ana Gómez', 'Luis Pardo']);
});

test('② una tarifa con «PVP» en la segunda hoja también se encuentra: la pregunta del IVA sigue en pie', async () => {
  const p = await productos(await xlsxDe(PORTADA, filas(['Artículo', 'Referencia', 'PVP'], ['Tubo', 'M-1', 2.5])));
  assert.equal(p.columnas[2].pregunta, 'precio_con_o_sin_iva');
});

test('② al importar se lee la MISMA hoja que se enseñó, ponga lo que ponga la persona', async () => {
  const libro = await xlsxDe(PORTADA, HOJA_PRODUCTOS);
  const mapeo = { filaCabecera: 1, columnas: ['ignorar', 'nombre', 'precio'] };
  const visto = await productos(libro);
  for (const mas of [{ mapeo }, { mapeo, excluidas: [2] }, { mapeo, decimal: '.' }]) {
    assert.equal((await productos(libro, mas)).filas.length, visto.filas.length, JSON.stringify(mas));
  }
});

test('② una primera hoja con una lista no se cambia por otra, aunque no se entienda', async () => {
  // La tarifa de este año tiene títulos que no se conocen; la del año pasado, sí. Cambiar de hoja metería precios viejos.
  const p = await productos(await xlsxDe(filas(['Cosa', 'Euros'], ['Tubo', 3], ['Codo', 2]), HOJA_PRODUCTOS));
  assert.deepEqual([p.columnas.map((c) => c.cabecera), entran(p)], [['', ''], []]);
  // Y una agenda sin títulos: la persona dice cuál es el nombre, como hasta ahora.
  const a = await clientes(await xlsxDe(filas(['Eva Ruiz', 'Madrid', '600 000 201'], ['Pau Vidal', 'Lugo', '600 000 202']), HOJA_CLIENTES));
  assert.equal(a.filas.length, 2);
});

test('② con la primera hoja buena se lee la primera; y si ninguna sirve, también', async () => {
  assert.deepEqual(entran(await clientes(await xlsxDe(HOJA_CLIENTES, filas(['Nombre', 'Teléfono'], ['Otra', '600 000 301'])))).map((c) => c.name), ['Ana Gómez', 'Luis Pardo']);
  const una = filas(['Nombre', 'Teléfono'], ['Ana Gómez', '600 000 101']); // un solo cliente: poca lista, pero sirve
  assert.deepEqual(entran(await clientes(await xlsxDe(una, HOJA_CLIENTES))).map((c) => c.name), ['Ana Gómez']);
  assert.equal((await clientes(await xlsxDe(PORTADA, HOJA_PRODUCTOS))).filas.length, 4);
});

test('② una hoja de LibreOffice (.ods) hace lo mismo', async () => {
  const c = (t) => `<table:table-cell office:value-type="string"><text:p>${t ?? ''}</text:p></table:table-cell>`;
  const tabla = (hoja) => `<table:table>${hoja.map(([, f]) => `<table:table-row>${f.map(c).join('')}</table:table-row>`).join('')}</table:table>`;
  const a = new ZipArchive(), p = new PassThrough(), trozos = [];
  p.on('data', (x) => trozos.push(x));
  const fin = new Promise((ok, mal) => { p.on('end', ok); a.on('error', mal); });
  a.pipe(p);
  a.append('application/vnd.oasis.opendocument.spreadsheet', { name: 'mimetype', store: true });
  a.append(`<?xml version="1.0"?><office:document-content xmlns:office="o" xmlns:table="t" xmlns:text="x"><office:body><office:spreadsheet>${tabla(PORTADA)}${tabla(HOJA_CLIENTES)}</office:spreadsheet></office:body></office:document-content>`, { name: 'content.xml' });
  await a.finalize(); await fin;
  assert.deepEqual(entran(await clientes(Buffer.concat(trozos))).map((x) => x.name), ['Ana Gómez', 'Luis Pardo']);
});

// ── ③ Cabecera en dos filas ──

test('③ una cabecera en dos filas se lee como una: el campo de abajo y, si no hay, el de arriba', async () => {
  const p = await clientes([
    'CARTERA;;;;;;',
    'Cliente;Contacto;;Dirección;;;NIF',
    ';Móvil;Email;Calle;C.P.;Población;',
    'Ana Gómez;600 000 101;ana@example.com;C/ Mayor 1;28012;Madrid;00000001R',
    'Luis Pardo;600 000 102;;;;;',
  ].join('\n'));
  assert.deepEqual(p.columnas.map((c) => c.cabecera), ['Cliente', 'Móvil', 'Email', 'Calle', 'C.P.', 'Población', 'NIF']);
  assert.deepEqual(p.mapeo, { filaCabecera: 2, columnas: ['nombre', 'telefono', 'correo', 'direccion', 'cp', 'ciudad', 'nif'] });
  assert.deepEqual(p.filas.map((f) => f.motivo), ['titulo', 'cabecera', 'cabecera', null, null]);
  assert.deepEqual(entran(p).map((c) => [c.name, c.taxId, c.billingCity]), [['Ana Gómez', '00000001R', 'Madrid'], ['Luis Pardo', null, null]]);
});

test('③ y da igual que la fila con más títulos sea la de arriba', async () => {
  const p = await clientes('Cliente;Contacto;;NIF;Notas;Población\n;Móvil;Email;;;\nAna Gómez;600 000 101;ana@example.com;00000001R;;Madrid');
  assert.deepEqual(p.mapeo, { filaCabecera: 1, columnas: ['nombre', 'telefono', 'correo', 'nif', 'notas', 'ciudad'] });
  assert.equal(p.recuento.importar, 1);
});

test('③ en una tarifa también', async () => {
  const p = await productos('Artículo;Ud.;Importes;\n;;Coste;Venta sin IVA\nTubo;m;1,50;3,20\nCodo;ud;0,30;0,85');
  assert.deepEqual(p.mapeo, { filaCabecera: 1, columnas: ['nombre', 'unidad', 'coste', 'precio'] });
  assert.deepEqual(p.filas.map((f) => f.motivo), ['cabecera', 'cabecera', null, null]);
  assert.deepEqual(entran(p).map((d) => [d.name, d.cost, d.price]), [['Tubo', 1.5, 3.2], ['Codo', 0.3, 0.85]]);
});

test('③ un cliente sin datos debajo de los títulos no es la segunda fila de la cabecera', async () => {
  // «Customer» y «Mobile» son títulos en otras lenguas y aquí son valores (SCRUM-1956n). El nombre lo delata.
  const p = await clientes('Nombre;Teléfono;Tipo;Etiqueta;Email\nMarta Vidal;;Customer;Mobile;\nAna Gómez;600 000 101;Customer;Mobile;ana@example.com');
  assert.deepEqual(p.filas.map((f) => [f.estado, f.motivo]), [['ignorada', 'cabecera'], ['rechazada', 'solo_nombre'], ['importar', null]]);
});

// ── ④ Venta sin IVA ──

test('④ «Venta sin IVA» es el precio, aunque al lado esté «Venta con IVA»', async () => {
  const p = await productos('Artículo;Coste;Venta sin IVA;Venta con IVA\nTubo;1,50;3,20;3,87\nCodo;0,30;0,85;1,03');
  assert.deepEqual(p.mapeo.columnas, ['nombre', 'coste', 'precio', 'ignorar']);
  assert.deepEqual(entran(p).map((d) => [d.price, d.cost]), [[3.2, 1.5], [0.85, 0.3]]);
});

test('④ con solo «Venta con IVA» no se adivina: falta decir qué IVA lleva', async () => {
  const p = await productos('Artículo;Venta con IVA\nTubo;12,10');
  assert.deepEqual([p.mapeo.columnas[1], p.filas[1].motivo], ['precio_con_iva', 'falta_el_iva']);
  assert.equal(entran(await productos('Artículo;Venta con IVA\nTubo;12,10', { iva: 0.21 }))[0].price, 10);
});

// ── ⑤ NIF con «ES» ──

test('⑤ un NIF con «ES» delante se guarda sin él, en clientes y en proveedores', async () => {
  const texto = 'Nombre;NIF;Teléfono\nFontasur;ESA58818501;600 000 101\nMaderas;es-00000001-r;600 000 102\nYesos;A-58.818.501;600 000 103';
  const p = await proveedores(texto.replace('A-58.818.501', '00000002W'));
  assert.deepEqual(entran(p).map((d) => d.taxId), ['A58818501', '00000001R', '00000002W']);
  const c = await clientes(texto.replace('A-58.818.501', '00000002W'));
  assert.deepEqual(entran(c).map((d) => d.taxId), ['A58818501', '00000001R', '00000002W']);
  assert.deepEqual([...p.filas, ...c.filas].flatMap((f) => f.dudas), []);
  // Es el MISMO NIF: escrito de dos formas, la segunda fila es la repetida.
  assert.equal((await proveedores(texto)).filas[3].motivo, 'duplicada_en_el_fichero');
});

test('⑤ con «ES» delante y la letra de control mal, se sigue descartando y diciendo', async () => {
  const p = await proveedores('Nombre;NIF\nFontasur;ESA58818502\nMaderas;ES');
  assert.deepEqual(entran(p).map((d) => d.taxId), [null, null]);
  assert.deepEqual(p.filas.flatMap((f) => f.dudas).map((d) => d.valor), ['ESA58818502', 'ES'], 'la duda lleva lo que venía');
});
