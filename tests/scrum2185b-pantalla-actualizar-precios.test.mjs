// tests/scrum2185b-pantalla-actualizar-precios.test.mjs — SCRUM-2185 · LA PANTALLA de «Ya están en tu catálogo»
//
// Se mide contra las funciones REALES del servidor (`prepararImportacion`, `compararConCatalogo`, `leerMarcados`),
// con el catálogo en memoria. Guardar de verdad en la base lo mide scrum2185-actualizar-precios-en-base.
//
// Lo que promete: nada se cambia sin marcarlo; se manda el «antes» y el «después» que se han visto; el precio del
// archivo no se supone; importar no repite lo que ya está; y se puede deshacer.
//
// 🔴 FIXTURES 100 % SINTÉTICOS.
import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { cargarDashboard, todos } from './_banco-vistas.mjs';
import { vigilarRed } from './_red-en-calma.mjs';
import { aprobacionesDeMicrocopy } from './_microcopy-aprobada.mjs';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const vuelo = vigilarRed();
const espera = () => vuelo.enCalma();


export const MUTACIONES_QUE_ME_TUMBAN = [
  { // SCRUM-2185e: la última fila del archivo no se podría elegir como fila de títulos.
    fichero: 'public/dashboard/js/importadorCatalogo.js', de: 'Math.min(p.filas.length, MAX_OPCIONES_CABECERA)', a: 'Math.min(p.recuento.entrada, MAX_OPCIONES_CABECERA)', cae: 'SCRUM-2185b · ② importar no repite lo que ya está, y con «Lo que yo pago» lo nuevo no entra' },
  { // SCRUM-2185e: la pantalla rehace el recuento y volvería a contar la fila de títulos.
    fichero: 'public/dashboard/js/importadorCatalogo.js', de: "return f.motivo !== 'cabecera'; }); // como", a: 'return true; }); // como', cae: 'SCRUM-2185b · ② importar no repite lo que ya está, y con «Lo que yo pago» lo nuevo no entra' },
  { // SCRUM-2185c: el repetido vuelve a salir una vez por fila.
    fichero: 'public/dashboard/js/importadorCatalogo.js', de: 'return !dichos.has(clave) && dichos.add(clave);', a: 'return true;', cae: 'SCRUM-2185c · un producto repetido en el archivo se nombra una vez, no una por fila' },
  { // Las casillas nacen marcadas: actualizar todo sin que nadie lo haya pedido.
    fichero: 'public/dashboard/js/importadorCatalogo.js', de: 'class="imp-ya-casilla" data-ya-id', a: 'checked class="imp-ya-casilla" data-ya-id', cae: 'SCRUM-2185b · ① nace sin respuesta y sin marcar; solo viaja lo marcado, con el antes y el después vistos' },
  { // Se manda todo, no lo marcado.
    fichero: 'public/dashboard/js/importadorCatalogo.js', de: 'c.productos.filter(function (p) { return est.marcados[p.id]; })', a: 'c.productos.slice()', cae: 'SCRUM-2185b · ① nace sin respuesta y sin marcar; solo viaja lo marcado, con el antes y el después vistos' },
  { // Lo que casa por el código, con otro nombre, entraría repetido.
    fichero: 'public/dashboard/js/importadorCatalogo.js', de: 'cuerpo.excluidas = filasQueNoEntran();', a: 'cuerpo.excluidas = [];', cae: 'SCRUM-2185b · ② importar no repite lo que ya está, y con «Lo que yo pago» lo nuevo no entra' },
  { // Lo que se paga entraría como precio de venta.
    fichero: 'public/dashboard/js/importadorCatalogo.js', de: 'if (est.comp.precioEs !== null) cuerpo.precioEs = est.comp.precioEs;', a: '', cae: 'SCRUM-2185b · ② importar no repite lo que ya está, y con «Lo que yo pago» lo nuevo no entra' },
  { // «Falta el precio» a un archivo que no lo necesita.
    fichero: 'public/dashboard/js/importadorCatalogo.js', de: ' && !est.compPendiente && !hayYaEstan());', a: ');', cae: 'SCRUM-2185b · ③ un archivo solo con el coste actualiza sin preguntar, y no pide revisar las columnas' },
  { // Un segundo sitio cambió el precio y no se cuenta.
    fichero: 'public/dashboard/js/importadorCatalogo.js', de: "d.noDevueltos ? YA.noDevueltos(d.noDevueltos) : ''", a: "''", cae: 'SCRUM-2185b · ④ deshacer pregunta antes, y dice cuántos se quedan como están' },
  { // El fallo de deshacer se calla.
    fichero: 'public/dashboard/js/importadorCatalogo.js', de: 'else errorYaEstan(YA.noDeshace);', a: 'else errorYaEstan(\'\');', cae: 'SCRUM-2185b · ⑤ si falla, lo dice donde toca y no da nada por hecho' },
];

const D = '../dist/modules/system/domain/importadorCatalogo';
const { prepararImportacion } = await import(`${D}/peticion.js`);
const { ejecutarCatalogo } = await import(`${D}/ejecutar.js`);
const { fichaDeProductos } = await import(`${D}/productos.js`);
const { compararConCatalogo, fichaDeActualizacion, leerPrecioEs, mismosImportes } = await import(`${D}/compararPrecios.js`);
const { leerMarcados } = await import(`${D}/actualizarPrecios.js`);

const catalogoDePrueba = () => [
  { id: 1, name: 'Grifo monomando', sku: 'G-1', supplierRef: null, price: 20, cost: 10 },
  { id: 2, name: 'Codo cobre', sku: 'C-1', supplierRef: null, price: 5, cost: null },
  { id: 3, name: 'Llave de paso', sku: 'L-1', supplierRef: null, price: 8, cost: 4 },
];
const TARIFA = [
  'Nombre;Precio;Referencia',
  'Grifo monomando;22;G-1',   // cambia
  'Codo de cobre;12;C-1',     // casa por el código, con otro nombre
  'Llave de paso;8;L-1',      // igual (como precio de venta)
  'Sifón;15;S-1',             // nuevo
].join('\n');

function servidor({ falla } = {}) {
  const catalogo = catalogoDePrueba();
  const peticiones = [];
  const creados = [];
  const importes = (p) => ({ precio: p.price, coste: p.cost });
  const red = async (url, opts) => {
    const m = /\/admin\/products\/import\/(analizar|ejecutar|comparar|actualizar|actualizar\/deshacer)$/.exec(String(url));
    if (!m) return { status: 200, body: { ok: true, items: [] } };
    const que = m[1];
    const cuerpo = JSON.parse(opts.body);
    peticiones.push({ que, cuerpo });
    const f = falla && falla(que, cuerpo);
    if (f) return f;
    if (que === 'actualizar/deshacer') return { status: 200, body: { ok: true, devueltos: 1, noDevueltos: 1 } };
    const compara = que === 'comparar' || que === 'actualizar';
    const p = await prepararImportacion(cuerpo, compara ? fichaDeActualizacion : fichaDeProductos, que === 'analizar' || que === 'comparar' ? 'analizar' : 'ejecutar', fichaDeProductos);
    if (!p.ok) return { status: p.status, body: { error: p.error, max: p.max } };
    const precioEs = leerPrecioEs(cuerpo);
    if (que === 'analizar') return { status: 200, body: { ok: true, huella: p.huella, codificacion: p.tabla.codificacion, ...p.plan } };
    if (que === 'ejecutar') {
      const r = await ejecutarCatalogo(p.plan, async (d) => {
        if (catalogo.some((x) => x.name === d.name)) return 'ya_existe';
        if (precioEs === 'coste') return 'sin_precio';
        creados.push(d);
        return 'creada';
      });
      return { status: 200, body: { ok: true, ...r } };
    }
    const c = compararConCatalogo(p.plan, catalogo, precioEs);
    if (que === 'comparar') return { status: 200, body: { ok: true, huella: p.huella, hoja: p.plan.hoja, mapeo: p.plan.mapeo, ...c } };
    const marcados = leerMarcados(cuerpo.marcados);
    assert.ok(marcados && marcados.length, '🔴 el servidor no entiende lo marcado');
    const noActualizados = [];
    for (const x of marcados) {
      const prod = catalogo.find((k) => k.id === x.id);
      if (!mismosImportes(importes(prod), x.antes)) { noActualizados.push({ id: x.id, motivo: 'cambio_entre_medias' }); continue; }
      prod.price = x.despues.precio;
      prod.cost = x.despues.coste;
    }
    return { status: 200, body: { ok: true, lote: 'lote-1', actualizados: marcados.length - noActualizados.length, noActualizados } };
  };
  const fetch = async (url, opts) => {
    const r = await red(url, opts);
    return {
      ok: r.status < 400, status: r.status, statusText: String(r.status), headers: { get: () => 'application/json' },
      json: async () => r.body, text: async () => JSON.stringify(r.body), blob: async () => ({}),
    };
  };
  return { catalogo, peticiones, creados, red: { fetch: vuelo.vigilar(fetch) } };
}

async function abrir(contenido, opciones) {
  const srv = servidor(opciones);
  const banco = cargarDashboard(RAIZ, { red: srv.red, rol: 'admin' });
  assert.deepEqual(banco.fallos, [], 'un script del panel no cargó: nada de lo de abajo mediría');
  const { ctx } = banco;
  ctx.FileReader = class { readAsArrayBuffer(f) { this.onload({ target: { result: f } }); } };
  let recargas = 0;
  ctx.abrirImportadorCatalogo('productos', { alTerminar: () => { recargas++; } });
  const body = ctx.document.body;
  const input = body.querySelector('#imp-fichero');
  input.files = [new TextEncoder().encode(contenido)];
  await input.disparar('change');
  await espera();
  return { ...srv, ctx, body, recargas: () => recargas };
}

const texto = (n) => (n ? todos(n).map((x) => x._texto || '').join(' ').replace(/\s+/g, ' ').trim() : null);
const seVe = (body, sel) => { const n = body.querySelector(sel); return !!n && !n.classList.contains('csv-oculto'); };
const casillas = (body) => body.querySelectorAll('.imp-ya-casilla');
const casilla = (body, id) => casillas(body).find((x) => x.getAttribute('data-ya-id') === String(id));
async function contestar(body, valor) {
  const r = body.querySelector('#imp-ya-pregunta').querySelectorAll('.segmented-input').find((x) => x.getAttribute('value') === valor);
  r.checked = true;
  await r.onchange();
  await espera();
}
function marcar(body, id) { const c = casilla(body, id); c.checked = true; c.onchange(); }
const ultima = (b, que) => b.peticiones.filter((p) => p.que === que).at(-1);

test('SCRUM-2185b · ⓪ todos los textos constan en su ficha firmada', async () => {
  const { ctx } = await abrir(TARIFA);
  const Y = ctx.abrirImportadorCatalogo.textos.YA;
  const ficha = aprobacionesDeMicrocopy().find((x) => x.ruta === 'docs/microcopy/2026-12-23-SCRUM-2185-actualizar-precios.md');
  assert.ok(ficha && ficha.aprobada, '🔴 la ficha no está o no cuenta como aprobada');
  const dichos = [];
  for (const [k, v] of Object.entries(Y)) {
    if (typeof v === 'string') dichos.push(v);
    else if (k === 'motivo') dichos.push(...Object.values(v));
    else if (k === 'aviso') dichos.push(...Object.values(v).map((f) => f({ nombre: '{nombre}' })));
    else if (k === 'costeIlegible') dichos.push(v('{valor}'));
    else dichos.push(v(1), v('{n}'));
  }
  assert.ok(dichos.length >= 30, `🔴 CIEGO: leo ${dichos.length} textos`);
  assert.deepEqual(dichos.filter((t) => !ficha.literales.includes(t)), [], '🔴 textos sin firma');
});

test('SCRUM-2185b · ① nace sin respuesta y sin marcar; solo viaja lo marcado, con el antes y el después vistos', async () => {
  const b = await abrir(TARIFA);
  const { body } = b;
  assert.equal(seVe(body, '#imp-ya'), true, '🔴 no sale el bloque de los que ya están');
  const radios = body.querySelector('#imp-ya-pregunta').querySelectorAll('.segmented-input');
  assert.equal(radios.length, 2);
  assert.ok(radios.every((r) => !r.checked), '🔴 la pregunta del precio nace contestada');
  assert.equal(casillas(body).length, 0, '🔴 sin saber qué es el precio no hay nada que marcar');
  assert.equal(body.querySelector('#imp-ya-actualizar'), null);

  await contestar(body, 'venta');
  assert.equal(ultima(b, 'comparar').cuerpo.precioEs, 'venta');
  assert.deepEqual(casillas(body).map((c) => c.getAttribute('data-ya-id')), ['1', '2']);
  assert.ok(casillas(body).every((c) => !c.checked && c.getAttribute('checked') === null), '🔴 una casilla nace marcada');
  const boton = body.querySelector('#imp-ya-actualizar');
  assert.equal(boton.disabled, true, '🔴 se puede actualizar sin marcar nada');
  const lista = texto(body.querySelector('#imp-ya-lista'));
  for (const t of ['20,00 €', '22,00 €', '50 %', '54,55 %', 'En tu catálogo se llama «Codo cobre»', 'Revisa: cambia más de la mitad', '1 producto sin cambios',
    'Tus presupuestos y facturas ya hechos no cambian. Tus plantillas tampoco.']) {
    assert.ok(lista.replace(/\u00a0/g, ' ').includes(t), `🔴 no se ve «${t}» en: ${lista}`);
  }

  marcar(body, 1);
  assert.equal(boton.textContent, 'Actualizar 1 producto');
  assert.equal(boton.disabled, false);
  await boton.onclick();
  await espera();
  assert.deepEqual(ultima(b, 'actualizar').cuerpo.marcados, [{ id: 1, antes: { precio: 20, coste: 10 }, despues: { precio: 22, coste: 10 } }]);
  assert.deepEqual(b.catalogo.map((p) => p.price), [22, 5, 8], '🔴 ha cambiado algo que nadie marcó');
  assert.equal(texto(body.querySelector('#imp-ya-hecho')), '1 producto actualizado');
  assert.equal(casillas(body).length, 0, 'la lista de antes ya no es verdad');
  assert.equal(b.recargas(), 1, '🔴 la lista de productos no se recarga');
});

test('SCRUM-2185b · ① «Marcar todos» marca los que se ven, y se desmarca igual', async () => {
  const { body } = await abrir(TARIFA);
  await contestar(body, 'venta');
  const todas = body.querySelector('#imp-ya-todos');
  const boton = body.querySelector('#imp-ya-actualizar');
  todas.checked = true; todas.onchange();
  assert.equal(boton.textContent, 'Actualizar 2 productos');
  casilla(body, 2).checked = false; casilla(body, 2).onchange();
  assert.equal(boton.textContent, 'Actualizar 1 producto');
  assert.equal(todas.checked, false);
  todas.checked = false; todas.onchange();
  assert.equal(boton.disabled, true);
  // Cambiar la respuesta cambia el «después»: lo marcado no se arrastra.
  marcar(body, 1);
  await contestar(body, 'coste');
  assert.ok(casillas(body).length > 0 && casillas(body).every((c) => !c.checked));
  assert.equal(body.querySelector('#imp-ya-actualizar').disabled, true);
});

test('SCRUM-2185b · ② importar no repite lo que ya está, y con «Lo que yo pago» lo nuevo no entra', async () => {
  const b = await abrir(TARIFA);
  assert.equal(texto(b.body.querySelector('#imp-recuento')), 'Entraron 4 filas → se importarán 1 · rechazadas 0 · ignoradas 3');
  assert.equal(b.body.querySelector('#imp-importar').textContent, 'Importar 1 producto');
  // La fila de títulos no se cuenta, pero cualquiera de las 5 del archivo se puede elegir como tal (y «Sin fila de títulos»).
  assert.equal(b.body.querySelector('#imp-cabecera').querySelectorAll('option').length, 6);
  await b.body.querySelector('#imp-importar').onclick();
  await espera();
  assert.deepEqual(b.creados.map((d) => d.name), ['Sifón'], '🔴 ha entrado repetido un producto que ya estaba');
  assert.deepEqual(ultima(b, 'ejecutar').cuerpo.excluidas, [2, 3, 4]);
  const final = texto(b.body.querySelector('.imp-resultado'));
  assert.ok(final.includes('Ya estaba en tu catálogo: 3') && !final.includes('La has dejado fuera'), `🔴 el motivo no es el de verdad: ${final}`);
  assert.equal(seVe(b.body, '#imp-ya'), true, '🔴 importar los nuevos cierra la puerta a actualizar los demás');
  await contestar(b.body, 'venta');
  marcar(b.body, 1);
  await b.body.querySelector('#imp-ya-actualizar').onclick();
  await espera();
  assert.equal(b.catalogo[0].price, 22, '🔴 después de importar ya no se puede actualizar');

  const c = await abrir(TARIFA);
  await contestar(c.body, 'coste');
  assert.equal(texto(c.body.querySelector('#imp-recuento')), 'Entraron 4 filas → se importarán 0 · rechazadas 1 · ignoradas 3');
  assert.equal(c.body.querySelector('#imp-importar').disabled, true);
  // Con uno nuevo y precio de venta en el archivo sí entra; y la respuesta viaja siempre que se haya dado.
  const d = await abrir(TARIFA);
  await contestar(d.body, 'venta');
  await d.body.querySelector('#imp-importar').onclick();
  await espera();
  assert.equal(ultima(d, 'ejecutar').cuerpo.precioEs, 'venta', '🔴 lo contestado no viaja al importar');
});

test('SCRUM-2185b · ③ un archivo solo con el coste actualiza sin preguntar, y no pide revisar las columnas', async () => {
  const b = await abrir('Nombre;Coste\nGrifo monomando;12\nCodo cobre;raro\nLlave de paso;9');
  const { body } = b;
  assert.equal(seVe(body, '#imp-ya'), true, '🔴 un archivo solo con el coste no enseña lo que ya está');
  assert.equal(body.querySelector('#imp-ya-pregunta').querySelectorAll('.segmented-input').length, 0, '🔴 pregunta por un precio que el archivo no trae');
  assert.equal(seVe(body, '#imp-revisa'), false, '🔴 pide revisar las columnas de un archivo que sirve');
  assert.equal(seVe(body, '#imp-importar'), false);
  const lista = texto(body.querySelector('#imp-ya-lista'));
  assert.ok(lista.includes('Revisa: el precio queda por debajo del coste'), lista);
  marcar(body, 1);
  await body.querySelector('#imp-ya-actualizar').onclick();
  await espera();
  assert.deepEqual([b.catalogo[0].price, b.catalogo[0].cost], [20, 12], '🔴 el precio de venta se ha movido');

  // CONTROL: si no casa ninguno, el aviso de siempre sigue saliendo.
  const c = await abrir('Nombre;Coste\nOtra cosa;12\nOtra más;3');
  assert.equal(seVe(c.body, '#imp-ya'), false);
  assert.equal(seVe(c.body, '#imp-revisa'), true);
});

async function actualizado(opciones) {
  const b = await abrir(TARIFA, opciones);
  await contestar(b.body, 'venta');
  marcar(b.body, 1);
  await b.body.querySelector('#imp-ya-actualizar').onclick();
  await espera();
  return b;
}

test('SCRUM-2185b · ④ deshacer pregunta antes, y dice cuántos se quedan como están', async () => {
  const b = await actualizado();
  const { body } = b;
  body.querySelector('#imp-ya-deshacer').onclick();
  assert.equal(ultima(b, 'actualizar/deshacer'), undefined, '🔴 deshace sin preguntar');
  assert.ok(texto(body.querySelector('#imp-ya-confirmar')).includes('¿Volver a los precios de antes?'));
  body.querySelector('#imp-ya-no').onclick();
  assert.equal(body.querySelector('#imp-ya-confirmar'), null);
  body.querySelector('#imp-ya-deshacer').onclick();
  await body.querySelector('#imp-ya-si').onclick();
  await espera();
  assert.deepEqual(ultima(b, 'actualizar/deshacer').cuerpo, { lote: 'lote-1' });
  assert.equal(texto(body.querySelector('#imp-ya-hecho')), 'Hemos vuelto a los precios de antes. 1 se queda como está: lo has cambiado después.');
  assert.equal(body.querySelector('#imp-ya-deshacer'), null);
  assert.equal(b.recargas(), 2);
});

test('SCRUM-2185b · ⑤ si falla, lo dice donde toca y no da nada por hecho', async () => {
  const no = (cual, error = 'internal_error', status = 500) => ({ falla: (que) => (que === cual ? { status, body: { error } } : null) });

  const c = await abrir(TARIFA, no('comparar'));
  assert.equal(texto(c.body.querySelector('#imp-alert')), 'No hemos podido comprobar qué productos ya están en tu catálogo. Vuelve a elegir el archivo.');
  assert.equal(seVe(c.body, '#imp-ya'), false);

  const a = await actualizado(no('actualizar'));
  assert.equal(texto(a.body.querySelector('#imp-ya-error')), 'No sabemos si se han cambiado todos los precios. Vuelve a elegir el archivo para comprobarlo.');
  assert.equal(a.body.querySelector('#imp-ya-hecho'), null, '🔴 dice hecho lo que ha fallado');

  const deshacer = async (opciones) => {
    const b = await actualizado(opciones);
    b.body.querySelector('#imp-ya-deshacer').onclick();
    await b.body.querySelector('#imp-ya-si').onclick();
    await espera();
    return b.body;
  };
  const d = await deshacer(no('actualizar/deshacer', 'error_al_guardar'));
  assert.equal(texto(d.querySelector('#imp-ya-error')), 'No hemos podido recuperar todos los precios de antes. Vuelve a intentarlo.');
  assert.equal(d.querySelector('#imp-ya-deshacer').hidden, false, '🔴 dice «vuelve a intentarlo» sin dejar hacerlo');
  const e = await deshacer(no('actualizar/deshacer', 'no_es_la_ultima', 409));
  assert.equal(texto(e.querySelector('#imp-ya-hecho')), 'Has actualizado precios otra vez después. Solo se puede deshacer la última actualización.');
});

test('SCRUM-2185b · ⑥ lo que alguien cambia mientras se revisa no se pisa, y se nombra', async () => {
  const b = await abrir(TARIFA);
  await contestar(b.body, 'venta');
  b.catalogo[0].price = 30;
  marcar(b.body, 1);
  await b.body.querySelector('#imp-ya-actualizar').onclick();
  await espera();
  assert.equal(b.catalogo[0].price, 30);
  const queda = b.body.querySelector('#imp-ya-resultado').innerHTML;
  assert.match(queda, /<strong[^>]*>Grifo monomando<\/strong>: Ha cambiado mientras lo revisabas\. No lo cambiamos\./);
});

test('SCRUM-2185c · un producto repetido en el archivo se nombra una vez, no una por fila', async () => {
  const rep = TARIFA + '\nGrifo monomando;23;G-1\nCodo cobre;6;C-1';
  const { body } = await abrir(rep);
  await contestar(body, 'venta');
  const filas = texto(body.querySelector('#imp-ya-no-tocados'));
  assert.ok(filas, '🔴 CIEGO: no hay lista de los que no se cambian');
  assert.equal(filas.split('Grifo monomando').length - 1, 1, `🔴 el repetido sale más de una vez: ${filas}`);
  // Dos filas del mismo producto con NOMBRES distintos siguen saliendo las dos: la persona busca por el nombre de su archivo.
  for (const n of ['Codo de cobre', 'Codo cobre']) assert.equal(filas.split(n).length - 1, 1, `🔴 falta «${n}»: ${filas}`);
});
