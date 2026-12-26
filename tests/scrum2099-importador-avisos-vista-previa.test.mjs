// tests/scrum2099-importador-avisos-vista-previa.test.mjs — SCRUM-2099 (servidor ①② y pantalla ③④⑤)
//
// La vista previa necesita dos datos que el motor ya sabía y no decía: QUÉ hoja de un libro ha leído (y cuántas
// tiene) y si una columna de «activo» se lee AL REVÉS («Descatalogado: Sí» = no activo, SCRUM-2096). Solo se AÑADEN
// campos: lo que se importa no cambia, y eso también se mide aquí (mismas filas y mismos datos que el libro de una
// sola hoja). La lista de palabras al revés sigue en UN sitio, `productos.ts`. Todo sintético.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { xlsxDe } from './_xlsx-de-prueba.mjs';
import { cargarDashboard, todos } from './_banco-vistas.mjs';
import { aprobacionesDeMicrocopy } from './_microcopy-aprobada.mjs';
import { esperarCondicion } from './_espera-quieta.mjs';

const require_ = createRequire(new URL('../package.json', import.meta.url));
const M = require_('./dist/modules/system/domain/importadorClientes/motor.js');
const { prepararImportacion } = require_('./dist/modules/system/domain/importadorCatalogo/peticion.js');
const { fichaDeProductos } = require_('./dist/modules/system/domain/importadorCatalogo/productos.js');

export const MUTACIONES_QUE_ME_TUMBAN = [
  { // La hoja que se dice no es la que se ha leído.
    fichero: 'src/modules/system/domain/importadorClientes/motor.ts',
    de: 'if (sirve(h)) return { filas: h, indice: i };',
    a: 'if (sirve(h)) return { filas: h, indice: 0 };',
    cae: 'SCRUM-2099 · ① el plan dice la hoja que se ha leído y cuántas tiene el libro (xlsx)',
  },
  { // La columna al revés deja de marcarse.
    fichero: 'src/modules/system/domain/importadorCatalogo/motor.ts',
    de: 'alReves: ficha.alReves?.(normalizarCabecera(titulos[j] ?? \'\')) ?? false',
    a: 'alReves: false',
    cae: 'SCRUM-2099 · ② la columna «Descatalogado» va marcada al revés; «Activo», no',
  },
  { // El nombre de la hoja se dice tal cual está en el XML: «P&amp;L».
    fichero: 'src/modules/system/domain/importadorClientes/odsYDocx.ts',
    de: "nombres.push(decodificar(String(attrs().name ?? '')));",
    a: "nombres.push(String(attrs().name ?? ''));",
    cae: 'SCRUM-2099 · ① el plan dice la hoja que se ha leído y cuántas tiene el libro (xlsx)',
  },
  { // La pantalla pinta el nombre de la hoja SIN escapar: el nombre lo escribe quien hizo el archivo.
    fichero: 'public/dashboard/js/importadorVistaPrevia.js',
    de: "'Hemos leído la hoja “' + esc(h.nombre) + '”",
    a: "'Hemos leído la hoja “' + h.nombre + '”",
    cae: 'SCRUM-2099 · ③ pantalla: con varias hojas se dice cuál se ha leído, ENCIMA del recuento y con el nombre escapado',
  },
  { // Con una sola hoja también se dice: ruido en el caso de siempre.
    fichero: 'public/dashboard/js/importadorVistaPrevia.js',
    de: 'if (!h || !(h.total > 1) || !h.nombre) return \'\';',
    a: 'if (!h || !h.nombre) return \'\';',
    cae: 'SCRUM-2099 · ③ pantalla: con una hoja, o con un CSV, no se dice nada',
  },
  { // Productos y proveedores no dicen la hoja.
    fichero: 'public/dashboard/js/importadorCatalogo.js',
    de: "(C.textoHoja(p.hoja) ? '<p class=\"csv-guia\" id=\"imp-hoja\">' + C.textoHoja(p.hoja) + '</p>' : ''),",
    a: "'',",
    cae: 'SCRUM-2099 · ③ pantalla: productos y proveedores también dicen la hoja leída',
  },
  { // La columna al revés se sigue ofreciendo como «Activo».
    fichero: 'public/dashboard/js/importadorCatalogo.js',
    de: "c && c.alReves && r === 'activo' ? ROTULO_DE_BAJA : ficha.roles[r]",
    a: 'ficha.roles[r]',
    cae: 'SCRUM-2099 · ④ pantalla: en la columna «Descatalogado», la opción dice «De baja»; en las demás, «Activo»',
  },
];

// `xlsxDe` pide [número de fila, celdas], como en scrum2096.
const filas = (...fs) => fs.map((f, i) => [i + 1, f]);
const PORTADA = filas(['Copia de seguridad'], ['Fecha', '12/11/2026'], ['Hecha por', 'Oficina']);
const HOJA_CLIENTES = filas(['Nombre', 'Teléfono', 'Email'], ['Ana Gómez', '600 000 101', 'ana@example.com'], ['Luis Pardo', '600 000 102', 'luis@example.com']);
const b64 = (bytes) => Buffer.from(bytes).toString('base64');
const clientes = async (bytes) => M.analizar(await M.leerFichero(Buffer.from(bytes)), {});

test('SCRUM-2099 · ① el plan dice la hoja que se ha leído y cuántas tiene el libro (xlsx)', async () => {
  const p = await clientes(await xlsxDe(PORTADA, HOJA_CLIENTES, filas(['Otra'], ['x'])));
  assert.deepEqual(p.hoja, { nombre: 'Hoja2', total: 3 });
  const una = await clientes(await xlsxDe(HOJA_CLIENTES));
  assert.deepEqual(una.hoja, { nombre: 'Hoja1', total: 1 });
  // CONTROL: lo que se importa es lo mismo que con la hoja sola.
  assert.deepEqual(p.filas, una.filas);
  assert.deepEqual(p.recuento, una.recuento);
  // El nombre llega DECODIFICADO: en el XML, «P&L <x>» va como «P&amp;L &lt;x&gt;» (saxen no decodifica atributos).
  const raro = await clientes(await xlsxDe(PORTADA, { nombre: 'P&L <x>', filas: HOJA_CLIENTES }));
  assert.deepEqual(raro.hoja, { nombre: 'P&L <x>', total: 2 });
});

test('SCRUM-2099 · ① un CSV no es un libro: sin hoja', async () => {
  const p = await clientes(Buffer.from('Nombre;Teléfono\nAna;600000101\n', 'utf8'));
  assert.equal(p.hoja, null);
});

test('SCRUM-2099 · ① productos y proveedores también llevan la hoja', async () => {
  const tarifa = filas(['Nombre', 'Precio sin IVA'], ['Tubo', 3], ['Codo', 2]);
  const r = await prepararImportacion({ fichero: b64(await xlsxDe(PORTADA, tarifa)) }, fichaDeProductos, 'analizar');
  assert.ok(r.ok, `CONTROL: ${r.error}`);
  assert.deepEqual(r.plan.hoja, { nombre: 'Hoja2', total: 2 });
  const sola = await prepararImportacion({ fichero: b64(await xlsxDe(tarifa)) }, fichaDeProductos, 'analizar');
  assert.deepEqual(r.plan.filas, sola.plan.filas, 'lo que se importa no cambia');
});

test('SCRUM-2099 · ② la columna «Descatalogado» va marcada al revés; «Activo», no', async () => {
  const csv = (t) => b64(Buffer.from(`Nombre;Precio sin IVA;${t}\nTubo;3;Sí\nCodo;2;No\n`, 'utf8'));
  const al = await prepararImportacion({ fichero: csv('Descatalogado') }, fichaDeProductos, 'analizar');
  const ok = await prepararImportacion({ fichero: csv('Activo') }, fichaDeProductos, 'analizar');
  assert.ok(al.ok && ok.ok);
  assert.deepEqual(al.plan.columnas.map((c) => c.alReves), [false, false, true]);
  assert.deepEqual(ok.plan.columnas.map((c) => c.alReves), [false, false, false]);
  // CONTROL: el dato entra como ya entraba (SCRUM-2096): «Sí» debajo de «Descatalogado» es NO activo.
  assert.deepEqual(al.plan.filas.filter((f) => f.estado === 'importar').map((f) => f.datos.isActive), [false, true]);
});

// ═══ LA PANTALLA ═════════════════════════════════════════════════════════════════════════════
// Contra el SERVIDOR REAL de `dist` (el motor de clientes y `prepararImportacion`), como scrum2050d y scrum1905b:
// un plan escrito a mano aquí daría un verde que no dice nada de lo que va a producción.
const RAIZ = fileURLToPath(new URL('..', import.meta.url));
const { fichaDeProveedores } = require_('./dist/modules/system/domain/importadorCatalogo/proveedores.js');
const FICHA = { products: fichaDeProductos, providers: fichaDeProveedores };
// SCRUM-2124 · se espera a que la vista previa ESTÉ pintada, no 30 ms fijos: con el CI cargado, leer el xlsx tardaba más
// y `#imp-hoja` salía undefined. Se espera al recuento y no a la hoja: van en el mismo pintado, y así una hoja que FALTA
// sigue cayendo en su aserción. Si no llega, lanza «NO MEDIDO»: nunca se comprueba una pantalla a medias.
const vistaPintada = (body) => esperarCondicion(() => body.querySelector('#imp-recuento'),
  { que: 'la vista previa pintada (#imp-recuento)', techoMs: 10000, pasoMs: 5 });

function servidor() {
  async function responder(url, opts) {
    const cuerpo = opts && opts.body ? JSON.parse(opts.body) : {};
    const cat = /\/admin\/(products|providers)\/import\/analizar$/.exec(String(url));
    if (cat) {
      const p = await prepararImportacion(cuerpo, FICHA[cat[1]], 'analizar');
      return p.ok ? { status: 200, body: { ok: true, huella: p.huella, codificacion: p.tabla.codificacion, ...p.plan } } : { status: p.status, body: { error: p.error } };
    }
    if (/\/admin\/customers\/import\/analizar$/.test(String(url))) {
      const tabla = await M.leerFichero(Buffer.from(cuerpo.fichero, 'base64'), cuerpo.codificacion);
      const plan = cuerpo.mapeo ? M.planConMapeo(tabla, cuerpo.mapeo, cuerpo.excluidas ?? []) : await M.analizar(tabla, {});
      return { status: 200, body: { ok: true, huella: 'h', codificacion: tabla.codificacion, ...plan } };
    }
    return { status: 200, body: [] };
  }
  return {
    fetch: async (url, opts) => {
      const r = await responder(url, opts);
      return { ok: r.status < 400, status: r.status, statusText: String(r.status), headers: { get: () => 'application/json' },
        json: async () => r.body, text: async () => JSON.stringify(r.body), blob: async () => ({}) };
    },
  };
}

/** Abre el importador `cual` ('clientes', 'productos' o 'proveedores'), ELIGE el fichero y espera la vista previa. */
async function pantalla(cual, bytes) {
  const banco = cargarDashboard(RAIZ, { red: servidor(), rol: 'admin' });
  assert.deepEqual(banco.fallos, [], 'un script del panel no cargó: nada de lo de abajo mediría');
  const { ctx } = banco;
  ctx.FileReader = class { readAsArrayBuffer(f) { this.onload({ target: { result: f } }); } };
  if (cual === 'clientes') ctx.abrirImportadorVistaPrevia(); else ctx.abrirImportadorCatalogo(cual, {});
  const body = ctx.document.body;
  const input = body.querySelector('#imp-fichero');
  input.files = [new Uint8Array(bytes)];
  await input.disparar('change');
  await vistaPintada(body);
  return { ctx, body };
}
const delante = (a, b) => { const t = todos(a.parentNode); return t.indexOf(a) < t.indexOf(b); };
const NOMBRE_RARO = 'Precios <b>&';
// El banco no decodifica entidades en `textContent`: en el MARCADO tiene que estar el nombre escapado, que el navegador
// enseña como «Precios <b>&» (comprobado a ojo en la QA a 390/1280). Sin escapar, saldría una <b> de verdad.
const ESCAPADO = 'Precios &lt;b&gt;&amp;';
const firmado = (nombre, total) => `Hemos leído la hoja “${nombre}”, de las ${total} que tiene el archivo. Si tu lista está en otra, ponla la primera y vuelve a subirlo.`;

test('SCRUM-2099 · ③ pantalla: con varias hojas se dice cuál se ha leído, ENCIMA del recuento y con el nombre escapado', async () => {
  const { body } = await pantalla('clientes', await xlsxDe(PORTADA, { nombre: NOMBRE_RARO, filas: HOJA_CLIENTES }, filas(['Otra'], ['x'])));
  const aviso = body.querySelector('#imp-hoja');
  const recuento = body.querySelector('#imp-recuento');
  assert.ok(aviso && recuento, '🔴 no hay aviso de la hoja (o no hay vista previa)');
  assert.equal(aviso.textContent, firmado(ESCAPADO, 3));
  assert.equal(aviso.querySelector('b'), null, '🔴 el nombre de la hoja se ha pintado como HTML');
  assert.ok(delante(aviso, recuento), '🔴 el aviso no va encima del recuento');
  // CONTROL: el recuento es el de la hoja con clientes, no el de la portada.
  assert.match(String(recuento.textContent), /se importarán 2 /);
});

test('SCRUM-2099 · ③ pantalla: con una hoja, o con un CSV, no se dice nada', async () => {
  const una = await pantalla('clientes', await xlsxDe(HOJA_CLIENTES));
  assert.ok(una.body.querySelector('#imp-recuento'), 'CONTROL: hay vista previa');
  assert.equal(una.body.querySelector('#imp-hoja'), null);
  const csv = await pantalla('productos', Buffer.from('Nombre;Precio sin IVA\nTubo;3\n', 'utf8'));
  assert.ok(csv.body.querySelector('#imp-recuento'), 'CONTROL: hay vista previa');
  assert.equal(csv.body.querySelector('#imp-hoja'), null);
});

test('SCRUM-2099 · ③ pantalla: productos y proveedores también dicen la hoja leída', async () => {
  const tarifa = filas(['Nombre', 'Precio sin IVA'], ['Tubo', 3], ['Codo', 2]);
  const prod = await pantalla('productos', await xlsxDe(PORTADA, { nombre: NOMBRE_RARO, filas: tarifa }));
  const a = prod.body.querySelector('#imp-hoja');
  assert.ok(a, '🔴 productos no dice la hoja');
  assert.equal(a.textContent, firmado(ESCAPADO, 2));
  assert.equal(a.querySelector('b'), null, '🔴 el nombre de la hoja se ha pintado como HTML');
  assert.ok(delante(a, prod.body.querySelector('#imp-recuento')), '🔴 el aviso no va encima del recuento');
  const prov = await pantalla('proveedores', await xlsxDe(PORTADA, filas(['Proveedor', 'Teléfono'], ['Suministros Alfa', '611223344'])));
  assert.equal(String(prov.body.querySelector('#imp-hoja')?.textContent), firmado('Hoja2', 2), '🔴 proveedores no dice la hoja');
});

test('SCRUM-2099 · ④ pantalla: en la columna «Descatalogado», la opción dice «De baja»; en las demás, «Activo»', async () => {
  const { ctx, body } = await pantalla('productos', Buffer.from('Nombre;Precio sin IVA;Descatalogado;Activo\nTubo;3;Sí;Sí\n', 'utf8'));
  const T = ctx.abrirImportadorCatalogo.textos;
  const rotuloDeActivo = (j) => {
    const sel = body.querySelectorAll('.imp-rol').find((s) => s.getAttribute('data-col') === String(j));
    const o = sel.querySelectorAll('option').find((x) => x.getAttribute('value') === 'activo');
    return String(o.textContent);
  };
  assert.equal(rotuloDeActivo(2), 'De baja (“Sí” = no activo)');
  assert.equal(rotuloDeActivo(3), T.FICHAS.productos.roles.activo);
  assert.equal(rotuloDeActivo(0), T.FICHAS.productos.roles.activo);
});

test('SCRUM-2099 · ⑤ los dos textos constan, tal cual, en su ficha firmada', () => {
  // Por la RUTA EXACTA (forma fuerte de SCRUM-1306): el helper la escribe siempre `docs/microcopy/<nombre>`.
  const f = aprobacionesDeMicrocopy().find((x) => x.ruta === 'docs/microcopy/2026-12-21-SCRUM-2099-hoja-leida-y-de-baja.md');
  assert.ok(f && f.aprobada, '🔴 la ficha de SCRUM-2099 no está o no cuenta como aprobada');
  assert.ok(f.literales.includes(firmado('{nombre}', '{n}')), '🔴 el aviso de la hoja no es el firmado');
  assert.ok(f.literales.includes('De baja (“Sí” = no activo)'), '🔴 el rótulo de baja no es el firmado');
  assert.ok(!f.literales.includes('De baja'), 'CONTROL: un recorte del firmado NO consta');
});
