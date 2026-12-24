// tests/scrum2050d-pantalla-importador.test.mjs — SCRUM-2050 · LA PANTALLA del importador de productos y proveedores
//
// La pantalla (`public/dashboard/js/importadorCatalogo.js`) se mide contra el SERVIDOR REAL de `dist`: las mismas
// funciones que llaman las rutas (`prepararImportacion`, `ejecutarCatalogo`), con la base doblada. Un plan escrito
// a mano aquí daría un verde que no dice nada de lo que va a producción.
//
// Lo que promete y se mide: primero la PREGUNTA y después el recuento (sin respuesta, el servidor rechaza todas las
// filas y «0 de 3» sería mentira); lo que se importa es lo que se vio; y todo texto consta firmado en su ficha.
//
// Sustituye a `scrum339-microcopy-import.test.mjs`, retirado en este mismo cambio con OK del orquestador
// (17-dic-2026): vigilaba el aviso del importador viejo de productsView.js, que ya no existe.
//
// 🔴 FIXTURES 100 % SINTÉTICOS.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { cargarDashboard, todos } from './_banco-vistas.mjs';
import { vigilarRed } from './_red-en-calma.mjs';
import { aprobacionesDeMicrocopy, literalesAprobados } from './_microcopy-aprobada.mjs';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const leer = (rel) => fs.readFileSync(path.join(RAIZ, rel), 'utf8');
// SCRUM-2124b · hasta que la red esté en calma, no 30 ms fijos (`_red-en-calma.mjs`).
const vuelo = vigilarRed();
const espera = () => vuelo.enCalma();
// Los retrasos A PROPÓSITO (respuesta lenta, «mientras recalcula») sí son de reloj.
const pausa = (ms) => new Promise((r) => setTimeout(r, ms));
const CATALOGO = 'src/modules/system/domain/importadorCatalogo';

/** Cada una imita un defecto que esta pantalla promete no tener, y tumba el caso que nombra. */
export const MUTACIONES_QUE_ME_TUMBAN = [
  { // Con la pregunta pendiente se enseña el recuento: «se importarán 0» a un fichero que está bien.
    fichero: 'public/dashboard/js/importadorCatalogo.js', de: 'const listo = completo && !faltaRespuesta;', a: 'const listo = true;',
    cae: 'SCRUM-2050d · ② «PVP»: primero la pregunta, sin recuento; con las dos respuestas, el recuento del motor' },
  { // El tipo de IVA elegido no viaja.
    fichero: 'public/dashboard/js/importadorCatalogo.js', de: 'cuerpo.iva = est.iva;', a: 'cuerpo.iva = undefined;',
    cae: 'SCRUM-2050d · ② «PVP»: primero la pregunta, sin recuento; con las dos respuestas, el recuento del motor' },
  { // Miles y decimales, cambiados: 1.234 € entraría como 1,23 €, o al revés.
    fichero: 'public/dashboard/js/importadorCatalogo.js', de: "decimal: m[2] === '.' ? ',' : '.' }", a: 'decimal: m[2] }',
    cae: 'SCRUM-2050d · ③ «1.234»: se pregunta con SU valor, y cada respuesta es la lectura que dice' },
  { // Con coma se pregunta por el punto.
    fichero: 'public/dashboard/js/importadorCatalogo.js', de: "(d.signo === ',' ? PREGUNTA.coma : PREGUNTA.punto)", a: '(PREGUNTA.punto)',
    cae: 'SCRUM-2050d · ③ «1,234» con COMA: la pregunta habla de la coma' },
  { // Una respuesta vieja que llega tarde pinta encima de la nueva.
    fichero: 'public/dashboard/js/importadorCatalogo.js', de: 'if (yo !== est.pedida) return;\n        est.pendiente = false;\n        est.plan = d;', a: 'est.pendiente = false;\n        est.plan = d;',
    cae: 'SCRUM-2050d · ⑤ dos cambios seguidos con el primero LENTO: manda el último' },
  { // Falla el recálculo y el botón de importar sigue ahí, con un plan que ya no es el de la pantalla.
    fichero: 'public/dashboard/js/importadorCatalogo.js', de: 'forEach(function (s) { mostrar(s, false); });', a: 'forEach(function () {});',
    cae: 'SCRUM-2050d · ⑤ si el recálculo falla, se dice y no queda recuento ni botón del plan viejo' },
  { // Un texto firmado, reescrito «para que suene mejor».
    fichero: 'public/dashboard/js/importadorCatalogo.js', de: "sin_precio: 'No tiene precio'", a: "sin_precio: 'Falta el precio'",
    cae: 'SCRUM-2050d · ① todo lo que pinta la pantalla consta en su ficha firmada' },
  { // SCRUM-2087 · Un archivo que no se lee cae al texto genérico, sin decir qué hacer.
    fichero: 'public/dashboard/js/importadorCatalogo.js', de: "case 'formato_no_admitido':", a: "case 'formato_no_admitido_x':",
    cae: 'SCRUM-2050d · ⓪ la pantalla ofrece los roles del servidor y traduce TODOS sus motivos y dudas' },
];

const { prepararImportacion } = await import('../dist/modules/system/domain/importadorCatalogo/peticion.js');
const { compararConCatalogo, fichaDeActualizacion } = await import('../dist/modules/system/domain/importadorCatalogo/compararPrecios.js');
const { ejecutarCatalogo } = await import('../dist/modules/system/domain/importadorCatalogo/ejecutar.js');
const { fichaDeProductos } = await import('../dist/modules/system/domain/importadorCatalogo/productos.js');
const { fichaDeProveedores } = await import('../dist/modules/system/domain/importadorCatalogo/proveedores.js');
const FICHA = { products: fichaDeProductos, providers: fichaDeProveedores };

/** El servidor con el motor REAL. `trasAnalizar(plan)` retoca el plan; `fallo` y `retraso`, como en scrum1905b. */
function servidor({ fallo, retraso, trasAnalizar } = {}) {
  const peticiones = [];
  const creados = [];
  async function responder(url, opts) {
    // SCRUM-2185 · la comparación con el catálogo, aquí VACÍO: lo que hace con uno lleno lo mide scrum2185b.
    if (String(url).endsWith('/admin/products/import/comparar')) {
      const c = await prepararImportacion(JSON.parse(opts.body), fichaDeActualizacion, 'analizar', fichaDeProductos);
      if (!c.ok) return { status: c.status, body: { error: c.error, max: c.max } };
      return { status: 200, body: { ok: true, huella: c.huella, hoja: c.plan.hoja, mapeo: c.plan.mapeo, ...compararConCatalogo(c.plan, [], null) } };
    }
    const m = /\/admin\/(products|providers)\/import\/(analizar|ejecutar)$/.exec(String(url));
    if (!m) return { status: 200, body: { ok: true, items: [] } };
    const cuerpo = JSON.parse(opts.body);
    peticiones.push({ que: m[1], paso: m[2], cuerpo });
    const ms = retraso && retraso(cuerpo, peticiones.length);
    if (ms) await pausa(ms);
    const f = fallo && fallo(m[2], cuerpo);
    if (f) return f;
    const p = await prepararImportacion(cuerpo, FICHA[m[1]], m[2]);
    if (!p.ok) return { status: p.status, body: { error: p.error, max: p.max } };
    if (m[2] === 'analizar') {
      const plan = trasAnalizar ? trasAnalizar(structuredClone(p.plan)) : p.plan;
      return { status: 200, body: { ok: true, huella: p.huella, codificacion: p.tabla.codificacion, ...plan } };
    }
    return { status: 200, body: { ok: true, ...(await ejecutarCatalogo(p.plan, async (d) => { creados.push(d); return 'creada'; })) } };
  }
  const fetch = async (url, opts) => {
    const r = await responder(url, opts);
    return {
      ok: r.status < 400, status: r.status, statusText: String(r.status), headers: { get: () => 'application/json' },
      json: async () => r.body, text: async () => JSON.stringify(r.body), blob: async () => ({}),
    };
  };
  return { peticiones, creados, red: { fetch: vuelo.vigilar(fetch) } };
}

/** Abre el importador, ELIGE el fichero en su `<input>` y espera la vista previa. */
async function abrir(cual, contenido, opciones = {}) {
  const srv = servidor(opciones);
  const banco = cargarDashboard(RAIZ, { red: srv.red, rol: 'admin' });
  assert.deepEqual(banco.fallos, [], 'un script del panel no cargó: nada de lo de abajo mediría');
  const { ctx } = banco;
  ctx.FileReader = class { readAsArrayBuffer(f) { this.onload({ target: { result: f } }); } };
  assert.equal(typeof ctx.abrirImportadorCatalogo, 'function', '🔴 no existe window.abrirImportadorCatalogo');
  let recargas = 0;
  ctx.abrirImportadorCatalogo(cual, { alTerminar: () => { recargas++; } });
  const body = ctx.document.body;
  const input = body.querySelector('#imp-fichero');
  input.files = [new TextEncoder().encode(contenido)];
  await input.disparar('change');
  await espera();
  return { ...srv, ctx, body, recargas: () => recargas };
}

const texto = (n) => (n ? String(n.textContent) : null);
const textoDeNodo = (n) => todos(n).map((x) => x._texto || '').join(' ');
const seVe = (body, sel) => { const n = body.querySelector(sel); return !!n && !n.classList.contains('csv-oculto'); };
const pregunta = (body, id) => {
  const h = body.querySelector(`#imp-q-${id}`);
  return h.querySelector('.segmented-legend')
    ? { texto: texto(h.querySelector('.segmented-legend')), respuestas: h.querySelectorAll('.segmented-option').map((o) => textoDeNodo(o).replace(/ +/g, ' ').trim()), radios: h.querySelectorAll('.segmented-input') }
    : null;
};
async function contestar(body, id, n) { const r = pregunta(body, id).radios[n]; r.checked = true; await r.onchange(); await espera(); }
async function elegir(body, j, rol) {
  const s = body.querySelectorAll('.imp-rol').find((x) => x.getAttribute('data-col') === String(j));
  s.value = rol; await s.disparar('change'); await espera();
}
const recuento = (r) => `${r.entrada === 1 ? 'Entró 1 fila' : `Entraron ${r.entrada} filas`} → se importarán ${r.importar} · rechazadas ${r.rechazadas} · ignoradas ${r.ignoradas}`;
/** El plan que da el servidor, por su cuenta, para comparar con lo pintado. */
async function planDe(que, contenido, extra = {}) {
  const p = await prepararImportacion({ fichero: Buffer.from(contenido, 'utf8').toString('base64'), ...extra }, FICHA[que], 'analizar');
  assert.ok(p.ok, `CONTROL: el servidor no acepta el caso (${p.error})`);
  return p.plan;
}

const TARIFA_PVP = 'Producto;PVP;Coste\nGrifo monomando;12,50;8\nLatiguillo 30 cm;3,63;1,20\nGrifo monomando;12,50;8';
const TARIFA = 'Nombre;Precio;Referencia\nGrifo;12,50;G-1\nCodo;0;C-1\nLlave;8,25;L-1';
const PROVEEDORES = 'Proveedor;Teléfono;Email;NIF\nSuministros Alfa;611223344;alfa@example.com;\nTubos Beta;12;beta@example;X1';

// ═══ ⓪ EL CONTRATO CON EL SERVIDOR ═══════════════════════════════════════════════════════════
test('SCRUM-2050d · ⓪ la pantalla ofrece los roles del servidor y traduce TODOS sus motivos y dudas', async () => {
  const { ctx } = await abrir('productos', TARIFA);
  const T = ctx.abrirImportadorCatalogo.textos;
  const conjunto = (o) => [...Object.keys(o)].sort();
  assert.deepEqual(conjunto(T.FICHAS.productos.roles), ['ignorar', ...fichaDeProductos({ iva: null, decimal: null }).roles].sort());
  assert.deepEqual(conjunto(T.FICHAS.proveedores.roles), ['ignorar', ...fichaDeProveedores().roles].sort());

  const comunes = ctx.abrirImportadorVistaPrevia.comun.MOTIVO;
  const fuente = ['motor', 'productos', 'proveedores', 'ejecutar'].map((f) => leer(`${CATALOGO}/${f}.ts`)).join('\n');
  const deImporte = [...leer(`${CATALOGO}/importeEs.ts`).matchAll(/motivo: '([a-z_]+)'/g)].map((m) => m[1])
    .filter((m) => m !== 'vacio').map((m) => `precio_${m}`); // `vacio` sale como `sin_precio` (productos.ts)
  const motivos = new Set([
    ...[...fuente.matchAll(/(?:motivo: |return no\(|return |\? )'([a-z]+(?:_[a-z]+)+)'/g)].map((m) => m[1]), ...deImporte]);
  const dudas = [...fuente.matchAll(/dudas\.push\(\{ motivo: '([a-z_]+)'/g), ...fuente.matchAll(/siVale\('[a-z]+', '([a-z_]+)'/g)].map((m) => m[1]);
  assert.ok(motivos.size >= 14 && dudas.length >= 6, `🔴 CIEGO: leo ${motivos.size} motivos y ${dudas.length} dudas`);
  for (const m of motivos) {
    if (dudas.includes(m) && m !== 'precio_dudoso') continue;
    assert.ok(m === 'ya_existe' || T.MOTIVO[m] || comunes[m], `🔴 la pantalla no traduce el motivo «${m}»`);
  }
  // `precio_dudoso` es motivo de la fila y, como duda (SCRUM-2050e), solo trae el VALOR de la pregunta: no se pinta.
  for (const d of [...dudas.filter((x) => x !== 'precio_dudoso'), 'referencia_demasiado_larga', 'ref_proveedor_demasiado_larga', 'unidad_demasiado_larga']) {
    assert.ok(T.DUDA[d] && T.DUDA[d]('x').includes('(x)'), `🔴 la pantalla no traduce la duda «${d}»`);
  }
  // SCRUM-2087: TODOS los códigos que haya dentro de `no(…)`, también los dos de un ternario.
  const errores = [...leer(`${CATALOGO}/peticion.ts`).matchAll(/\bno\(\d+, ([^;]*?)\)/g)]
    .flatMap((m) => [...m[1].matchAll(/'([a-z_]+)'/g)].map((x) => x[1]));
  assert.ok(errores.length >= 10, `🔴 CIEGO: leo ${errores.length} errores`);
  const generico = T.textoError(T.FICHAS.productos, { data: { error: 'otro' } }, false);
  for (const e of errores) assert.notEqual(T.textoError(T.FICHAS.productos, { data: { error: e, max: 1 } }, false), generico, `🔴 «${e}» cae al texto genérico`);
});

// ═══ ① LOS TEXTOS ════════════════════════════════════════════════════════════════════════════
test('SCRUM-2050d · ① todo lo que pinta la pantalla consta en su ficha firmada', async () => {
  const { ctx } = await abrir('productos', TARIFA);
  const T = ctx.abrirImportadorCatalogo.textos;
  const fichas = aprobacionesDeMicrocopy();
  const de = (nombre) => {
    const f = fichas.find((x) => x.ruta.replace(/\\/g, '/').endsWith(`docs/microcopy/${nombre}`));
    assert.ok(f && f.aprobada, `🔴 docs/microcopy/${nombre} no está o no cuenta como aprobada`);
    return f.literales;
  };
  const rotulos = de('2026-12-17-SCRUM-2050-importador-catalogo.md');
  const preguntas = de('2026-12-15-SCRUM-2050-errores-y-preguntas.md');
  const firmados = new Set(literalesAprobados());

  const { FICHAS: F, MOTIVO, DUDA, PREGUNTA: P } = T;
  const delLote = [];
  for (const f of [F.productos, F.proveedores]) delLote.push(f.titulo, f.uno, f.varios('{n}'), f.yaExiste);
  delLote.push(...Object.values(MOTIVO), ...Object.entries(DUDA).filter(([k]) => k !== 'nif_no_valido').map(([, fn]) => fn('{valor}')));
  delLote.push(P.coma('{valor}'), '⬆ Importar productos', '⬆ Importar proveedores');
  assert.deepEqual(delLote.filter((t) => !rotulos.includes(t)), [], '🔴 textos que no constan en la ficha del 17-dic');

  const error = (cod, f = F.productos) => T.textoError(f, { data: { error: cod, max: '{max}' } }, false);
  const deLaFirma = [P.llevanIva('{cabecera}'), P.conIva, P.sinIva, P.iva, P.punto('{valor}'),
    P.miles('{valor leído como miles} €'), P.decimales('{valor leído como decimal} €'), error('mapeo_no_valido', F.proveedores),
    ...['sin_fichero', 'formato_no_admitido', 'fichero_ilegible', 'fichero_vacio', 'demasiadas_filas', 'mapeo_no_valido',
      'excluidas_no_validas', 'iva_no_valido', 'decimal_no_valido', 'fichero_distinto'].map((c) => error(c))];
  assert.deepEqual(deLaFirma.filter((t) => !preguntas.includes(t)), [], '🔴 textos que no son los de SCRUM-2050 c.23629');

  const roles = [...Object.values(F.productos.roles), ...Object.values(F.proveedores.roles)];
  assert.deepEqual(roles.filter((t) => !firmados.has(t)), [], '🔴 rótulos de columna sin firma');
  assert.ok(rotulos.includes('No tiene precio') && !rotulos.includes('No tiene prec'), 'CONTROL: el firmado consta entero y un recorte suyo NO');
});

// ═══ ② LA PREGUNTA DEL IVA ═══════════════════════════════════════════════════════════════════
test('SCRUM-2050d · ② «PVP»: primero la pregunta, sin recuento; con las dos respuestas, el recuento del motor', async () => {
  const propuesto = await planDe('products', TARIFA_PVP);
  assert.equal(propuesto.recuento.importar, 0, 'CONTROL: sin respuesta el servidor no importa ninguna (es el «0 de 3»)');
  const b = await abrir('productos', TARIFA_PVP);
  const { body, peticiones } = b;

  assert.deepEqual({ ...pregunta(body, 'tipo'), radios: 0 }, { texto: 'Los precios de “PVP”, ¿llevan el IVA dentro?', respuestas: ['Sí, con IVA', 'No, sin IVA'], radios: 0 });
  assert.equal(pregunta(body, 'iva'), null);
  for (const s of ['#imp-recuento', '#imp-problemas', '#imp-detalle', '#imp-importar', '#imp-revisa']) assert.equal(seVe(body, s), false, `🔴 con la pregunta pendiente se ve ${s}`);

  await contestar(body, 'tipo', 0);
  const iva = pregunta(body, 'iva');
  assert.equal(iva.texto, '¿Qué IVA llevan los precios de tu tarifa? Lo quitamos para guardar el precio sin IVA.');
  assert.deepEqual(iva.respuestas, ['21 %', '10 %', '4 %'], '🔴 los tipos no son los de tiposDeIva.js sin el 0');
  assert.ok(iva.radios.every((r) => !r.checked), '🔴 sale un tipo ya elegido: aquí no se supone ninguno (SCRUM-646)');
  assert.equal(seVe(body, '#imp-recuento'), false);
  assert.equal(peticiones.length, 1, 'sin el tipo no hay nada que preguntarle al servidor');

  await contestar(body, 'iva', 0);
  const mapeo = { filaCabecera: 1, columnas: ['nombre', 'precio_con_iva', 'coste'] };
  assert.deepEqual(peticiones.at(-1).cuerpo.mapeo, mapeo);
  assert.equal(peticiones.at(-1).cuerpo.iva, 0.21, '🔴 el tipo elegido no viaja');
  const plan = await planDe('products', TARIFA_PVP, { mapeo, iva: 0.21 });
  assert.equal(plan.recuento.importar, 2);
  assert.equal(texto(body.querySelector('#imp-recuento')), recuento(plan.recuento));
  assert.equal(seVe(body, '#imp-recuento'), true);
  assert.equal(texto(body.querySelector('#imp-importar')), 'Importar 2 productos');
  assert.match(textoDeNodo(body.querySelector('#imp-filas')), /10,33/, '🔴 no se ve el precio SIN IVA que se va a guardar');
  assert.ok(pregunta(body, 'tipo').radios[0].checked && pregunta(body, 'iva').radios[0].checked, 'las respuestas siguen a la vista');

  // Lo que se importa es lo que se vio: mismo mapeo, mismo IVA y la huella del fichero.
  const visto = peticiones.at(-1).cuerpo;
  await body.querySelector('#imp-importar').onclick();
  await espera();
  const { huella, ...resto } = peticiones.at(-1).cuerpo;
  assert.equal(peticiones.at(-1).paso, 'ejecutar');
  assert.deepEqual(resto, visto);
  assert.match(huella, /^[0-9a-f]{64}$/);
  assert.deepEqual(b.creados.map((d) => [d.name, d.price]), [
    ['Grifo monomando', 10.33],
    ['Latiguillo 30 cm', 3],
  ]);
  assert.equal(texto(body.querySelector('#imp-recuento-final')), 'Entraron 4 filas → creados 2 · rechazadas 0 · ignoradas 2');
  assert.equal(b.recargas(), 1, '🔴 la lista de debajo no se recarga');
});

test('SCRUM-2050d · ② «PVP» sin IVA: el precio entra tal cual y no se pregunta el tipo', async () => {
  const { body, peticiones } = await abrir('productos', TARIFA_PVP);
  await contestar(body, 'tipo', 1);
  assert.deepEqual(peticiones.at(-1).cuerpo.mapeo.columnas, ['nombre', 'precio', 'coste']);
  assert.equal('iva' in peticiones.at(-1).cuerpo, false);
  assert.equal(pregunta(body, 'iva'), null);
  assert.match(textoDeNodo(body.querySelector('#imp-filas')), /12,50/);
});

test('SCRUM-2050d · ② si el precio ya es OTRA columna, «PVP» no se pregunta', async () => {
  const { body } = await abrir('productos', 'Nombre;Precio;PVP\nGrifo;10;12,10');
  assert.equal(pregunta(body, 'tipo'), null);
  assert.equal(texto(body.querySelector('#imp-importar')), 'Importar 1 producto');
});

// ═══ ③ EL PUNTO Y LA COMA ════════════════════════════════════════════════════════════════════
test('SCRUM-2050d · ③ «1.234»: se pregunta con SU valor, y cada respuesta es la lectura que dice', async () => {
  for (const [n, decimal, precio] of [[0, ',', 1234], [1, '.', null]]) {
    const b = await abrir('productos', 'Nombre;Precio\nCaldera;1.234\nTubo;15');
    const q = pregunta(b.body, 'decimal');
    assert.equal(q.texto, 'En “1.234”, ¿el punto separa los miles o los decimales?');
    // `Intl` separa el símbolo con un espacio duro; aquí se compara lo que se LEE.
    assert.deepEqual(q.respuestas.map((t) => t.replace(/\s/g, ' ')), ['Miles: 1.234,00 €', 'Decimales: 1,234 €']);
    assert.equal(seVe(b.body, '#imp-recuento'), false);
    await contestar(b.body, 'decimal', n);
    assert.equal(b.peticiones.at(-1).cuerpo.decimal, decimal);
    const plan = await planDe('products', 'Nombre;Precio\nCaldera;1.234\nTubo;15', { mapeo: { filaCabecera: 1, columnas: ['nombre', 'precio'] }, decimal });
    assert.equal(plan.filas[1].datos?.price ?? null, precio, 'CONTROL: la lectura del servidor');
    assert.equal(texto(b.body.querySelector('#imp-recuento')), recuento(plan.recuento));
    assert.ok(pregunta(b.body, 'decimal').radios[n].checked);
  }
});

test('SCRUM-2050d · ③ «1,234» con COMA: la pregunta habla de la coma', async () => {
  const { body, peticiones } = await abrir('productos', 'Nombre;Precio\nCaldera;1,234\nTubo;15');
  assert.equal(pregunta(body, 'decimal').texto, 'En “1,234”, ¿la coma separa los miles o los decimales?');
  await contestar(body, 'decimal', 0);
  assert.equal(peticiones.at(-1).cuerpo.decimal, '.');
  assert.match(textoDeNodo(body.querySelector('#imp-filas')), /1\.?234,00/);
});

const LEJOS = `Nombre;Precio\n${[1, 2, 3, 4, 5, 6].map((n) => `Pieza ${n};${n}0`).join('\n')}\nCaldera;1.234 €`;
test('SCRUM-2050d · ③ el valor dudoso lejos de las muestras: lo manda el servidor y se pregunta; sin él, la fila dice su motivo', async () => {
  const con = await abrir('productos', LEJOS);
  assert.equal(pregunta(con.body, 'decimal').texto, 'En “1.234 €”, ¿el punto separa los miles o los decimales?');
  assert.equal(seVe(con.body, '#imp-recuento'), false);

  const sin = await abrir('productos', LEJOS, { trasAnalizar: (p) => { p.filas.forEach((f) => { delete f.dudas; }); return p; } });
  assert.equal(pregunta(sin.body, 'decimal'), null);
  assert.match(textoDeNodo(sin.body.querySelector('#imp-problemas')), /No sabemos si el punto separa miles o decimales/);
  assert.equal(texto(sin.body.querySelector('#imp-importar')), 'Importar 6 productos');
});

// ═══ ④ PROVEEDORES, MOTIVOS Y COLUMNAS ═══════════════════════════════════════════════════════
test('SCRUM-2050d · ④ proveedores: sus rutas, sus columnas, sus dudas y ninguna pregunta', async () => {
  const b = await abrir('proveedores', PROVEEDORES);
  assert.equal(seVe(b.body, '#imp-preguntas'), false);
  assert.equal(texto(b.body.querySelector('#imp-importar')), 'Importar 2 proveedores');
  const filas = textoDeNodo(b.body.querySelector('#imp-filas'));
  for (const t of ['Revisa: teléfono no válido, se importa sin él (12)', 'Revisa: email no válido, se importa sin él (beta@example)', 'Revisa: NIF/CIF no válido, se importa sin él (X1)']) assert.ok(filas.includes(t), `🔴 falta «${t}»`);
  assert.match(textoDeNodo(b.body.querySelector('#imp-problemas')), /1 fila para revisar/);
  await b.body.querySelector('#imp-importar').onclick();
  await espera();
  assert.deepEqual(b.peticiones.map((p) => `${p.que}/${p.paso}`), ['providers/analizar', 'providers/ejecutar']);
  assert.deepEqual(b.creados.map((d) => d.name), ['Suministros Alfa', 'Tubos Beta']);
});

test('SCRUM-2050d · ④ lo que no entrará, arriba y por su motivo; sin la columna del precio, se dice y no se llama al servidor', async () => {
  const { body, peticiones } = await abrir('productos', TARIFA);
  assert.match(textoDeNodo(body.querySelector('#imp-problemas')), /Lo que no entrará.*El precio es cero o negativo: 1/);
  await elegir(body, 1, 'ignorar');
  assert.equal(peticiones.length, 1, '🔴 se manda un mapeo que el servidor rechaza');
  assert.equal(seVe(body, '#imp-revisa'), true);
  assert.equal(texto(body.querySelector('#imp-revisa')), 'Revisa las columnas: falta el nombre o el precio, o hay una puesta dos veces.');
  for (const s of ['#imp-recuento', '#imp-problemas', '#imp-detalle', '#imp-importar']) assert.equal(seVe(body, s), false, `🔴 se ve ${s} con las columnas sin arreglar`);
  await elegir(body, 1, 'precio');
  assert.equal(seVe(body, '#imp-revisa'), false);
  assert.equal(seVe(body, '#imp-importar'), true);
});

// ═══ ⑤ ERRORES Y CARRERAS ════════════════════════════════════════════════════════════════════
test('SCRUM-2050d · ⑤ un PDF: se dice qué hacer y se puede elegir otro archivo', async () => {
  const { body } = await abrir('productos', '%PDF-1.7 nada que leer');
  assert.equal(texto(body.querySelector('#imp-alert')), 'Este archivo no lo podemos leer. Guárdalo como Excel (.xlsx) o CSV y vuelve a subirlo.');
  assert.ok(body.querySelector('#imp-fichero'), '🔴 el aviso deja a la persona sin poder elegir otro');
});

test('SCRUM-2050d · ⑤ dos cambios seguidos con el primero LENTO: manda el último', async () => {
  const b = await abrir('productos', TARIFA, { retraso: (c, n) => (n === 2 ? 80 : 0) });
  const sel = (j) => b.body.querySelectorAll('.imp-rol').find((x) => x.getAttribute('data-col') === String(j));
  sel(2).value = 'ref_proveedor'; sel(2).disparar('change');
  sel(2).value = 'unidad'; sel(2).disparar('change');
  await espera();
  assert.equal(b.peticiones.length, 3);
  await b.body.querySelector('#imp-importar').onclick();
  await espera();
  assert.deepEqual(b.peticiones.at(-1).cuerpo.mapeo.columnas, ['nombre', 'precio', 'unidad'], '🔴 se importaría con el cambio viejo');
});

test('SCRUM-2050d · ⑤ si el recálculo falla, se dice y no queda recuento ni botón del plan viejo', async () => {
  const b = await abrir('productos', TARIFA, { fallo: (paso, c) => (c.mapeo ? { status: 500, body: { error: 'internal_error' } } : null) });
  assert.equal(seVe(b.body, '#imp-importar'), true, 'CONTROL: antes del fallo el botón está');
  await elegir(b.body, 2, 'unidad');
  assert.equal(texto(b.body.querySelector('#imp-alert')), 'No hemos podido leer el archivo.');
  for (const s of ['#imp-recuento', '#imp-detalle', '#imp-importar']) assert.equal(seVe(b.body, s), false, `🔴 tras el fallo se ve ${s}`);
});

test('SCRUM-2050d · ⑤ el archivo cambió desde la vista previa: su texto, y el botón vuelve', async () => {
  const b = await abrir('productos', TARIFA, { fallo: (paso) => (paso === 'ejecutar' ? { status: 409, body: { error: 'fichero_distinto' } } : null) });
  const btn = b.body.querySelector('#imp-importar');
  await btn.onclick();
  await espera();
  assert.equal(texto(b.body.querySelector('#imp-alert')), 'El archivo ha cambiado desde la vista previa. Vuelve a subirlo.');
  assert.equal(btn.disabled, false);
  assert.equal(texto(btn), 'Importar 2 productos');
});

// ═══ ⑥ EL ENGANCHE ═══════════════════════════════════════════════════════════════════════════
test('SCRUM-2050d · ⑥ los botones de Productos y de Proveedores abren el suyo, y el CSV viejo ya no se llama', () => {
  const productos = leer('public/dashboard/js/productsView.js');
  const proveedores = leer('public/dashboard/js/providersView.js');
  assert.match(productos, /importBtn\.textContent = "⬆ Importar productos"/);
  assert.match(productos, /abrirImportadorCatalogo\("productos", \{ alTerminar: refresh \}\)/);
  assert.match(proveedores, /importBtn\.textContent = "⬆ Importar proveedores"/);
  assert.match(proveedores, /abrirImportadorCatalogo\("proveedores", \{ alTerminar: refresh \}\)/);
  assert.ok(!productos.includes('/admin/products/import'), '🔴 Productos sigue llamando al importador viejo');
});
