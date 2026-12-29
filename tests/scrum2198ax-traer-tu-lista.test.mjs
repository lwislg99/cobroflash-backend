// tests/scrum2198ax-traer-tu-lista.test.mjs — SCRUM-2198ax
//
// Traer la lista de revisión de la empresa: elegir un archivo o pegar el texto, repasar solo lo dudoso y guardar. Pulsando, y leyendo
// contra la ruta de VERDAD con archivos hechos aquí. Todas las listas son inventadas.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { cerrar, empezar, pedirCrudo } from './_banco-cuotas-del-excel.mjs';
import { cargarDashboard, pintarVista, todos } from './_banco-vistas.mjs';
import { moduloDeDist } from './_envio-doblado.mjs';
import { vigilarRed } from './_red-en-calma.mjs';
import { xlsxDe } from './_xlsx-de-prueba.mjs';

const RAIZ = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
export const MUTACIONES_QUE_ME_TUMBAN = [
  { fichero: 'public/dashboard/js/mantenimientosView.js', de: 'items: window.traerLista.items(leida),', a: 'items: [],', cae: 'SCRUM-2198ax P1' },
  { fichero: 'public/dashboard/js/mantenimientosView.js', de: 'let tocada = Boolean(traida);', a: 'let tocada = false;', cae: 'SCRUM-2198ax P1' },
  { fichero: 'public/dashboard/js/mantenimientosView.js', de: 'if (traida) trayendo = null;', a: '', cae: 'SCRUM-2198ax P1' },
  { fichero: 'public/dashboard/js/traerLista.js', de: "entrada.accept = '.docx,.xlsx,.ods,.csv,.txt';", a: "entrada.accept = '.docx,.xlsx,.ods,.csv,.txt,.pdf';", cae: 'SCRUM-2198ax P2' },
  { fichero: 'public/dashboard/js/traerLista.js', de: "que.appendChild(createElement('span', 'lista-repaso__texto', enUnaLinea(texto)));", a: "que.innerHTML = '<span>' + enUnaLinea(texto) + '</span>';", cae: 'SCRUM-2198ax P3' },
  { fichero: 'public/dashboard/js/traerLista.js', de: "    word_antiguo: 'Es", a: "    word_viejo: 'Es", cae: 'SCRUM-2198ax P4' },
  { fichero: 'public/dashboard/js/traerLista.js', de: "    casillas: 'Casillas',", a: "    casilla: 'Casillas',", cae: 'SCRUM-2198ax P4' },
  { fichero: 'public/dashboard/js/traerLista.js', de: 'repetir.hidden = esDelArchivo(err);', a: '', cae: 'SCRUM-2198ax P4' },
  { fichero: 'public/dashboard/js/traerLista.js', de: 'elegido.hidden = Boolean(leida);', a: 'elegido.hidden = true;', cae: 'SCRUM-2198ax P5' },
  { fichero: 'public/dashboard/js/traerLista.js', de: 'if (archivo.size > PESO_MAX) {', a: 'if (false) {', cae: 'SCRUM-2198ax P5' },
  { fichero: 'public/dashboard/js/traerLista.js', de: 'return err && err.sinRed ? ERRORES.sin_conexion : ERRORES.otro;', a: 'return ERRORES.otro;', cae: 'SCRUM-2198ax P5' },
  { fichero: 'public/dashboard/js/traerLista.js', de: 'return t !== null && igualado(t) === igualado(p.texto);', a: 'return true;', cae: 'SCRUM-2198ax P6' },
  { fichero: 'public/dashboard/js/traerLista.js', de: '      if (ahora === ultimo) return;\n', a: '      if (ultimo) return;\n', cae: 'SCRUM-2198ax P6' },
  { fichero: 'public/dashboard/js/listaPorBloques.js', de: 'const ir = (b, control) => { b.plegable.open = true; enfocar', a: 'const ir = (b, control) => { enfocar', cae: 'SCRUM-2198ax P6' },
  { fichero: 'public/dashboard/js/listaPorBloques.js', de: 'const suyo = nombre ? nombre.length > NOMBRE_MAX : filas.length > 0;', a: 'const suyo = false;', cae: 'SCRUM-2198ax P6' },
  { fichero: 'public/dashboard/js/traerLista.js', de: 'return suyos.length ? suyos : leida.bloques', a: 'return suyos.length ? suyos : [].concat(', cae: 'SCRUM-2198ax P7' },
  { fichero: 'public/dashboard/js/traerLista.js', de: "      const bloque = bloques.meter(enUnaLinea(a.texto), encima && encima.id);", a: '      const bloque = bloques.meter(enUnaLinea(a.texto));', cae: 'SCRUM-2198ax P8' },
  { fichero: 'public/dashboard/js/traerLista.js', de: 'apartado.splice(apartado.indexOf(a), 1);', a: '', cae: 'SCRUM-2198ax P8' },
  { fichero: 'public/dashboard/js/listaPorBloques.js', de: "        if (cuantos() >= PUNTOS_MAX) { window.showToast(rotulos.demasiadosPuntos, 'warn'); return null; }\n", a: '', cae: 'SCRUM-2198ax P8' },
  { fichero: 'public/dashboard/js/traerLista.js', de: 'if (haCambiado() && !window.confirm(TEXTOS.seguroOtraHoja)) return;', a: '', cae: 'SCRUM-2198ax P9' },
  { fichero: 'public/dashboard/js/traerLista.js', de: 'fichero: suyo, hoja', a: 'fichero: suyo', cae: 'SCRUM-2198ax P9' },
  { fichero: 'public/dashboard/js/mantenimientosView.js', de: "if (hayCambios.deLista && !puedoIrme()) { apuntarEnHistorial({ lista: 'editor' }); return; }", a: '', cae: 'SCRUM-2198ax P10' },
  { fichero: 'public/dashboard/js/mantenimientosView.js', de: "if (hayCambios.deLista && !puedoIrme()) { apuntarEnHistorial({ lista: 'editor' }); return; }", a: 'if (hayCambios.deLista && !puedoIrme()) return;', cae: 'SCRUM-2198ax P10' },
  { fichero: 'public/dashboard/js/mantenimientosView.js', de: "if (enLaLista() === 'traer' && trayendo) return pintarTraerLista(zona);", a: '', cae: 'SCRUM-2198ax P10' },
  { fichero: 'public/dashboard/js/mantenimientosView.js', de: '    apuntarFiltros();\n    soltarRastroDeLista();\n', a: '    apuntarFiltros();\n', cae: 'SCRUM-2198ax P10' },
  { fichero: 'public/dashboard/js/traerLista.js', de: 'return nodo.isConnected ? leida : null;', a: 'return leida;', cae: 'SCRUM-2198ax P11' },
  { fichero: 'public/dashboard/js/listaPorBloques.js', de: 'if (seccion.length > NOMBRE_MAX) return no(', a: 'if (false) return no(', cae: 'SCRUM-2198ax P12' },
  { fichero: 'public/dashboard/js/listaPorBloques.js', de: 'if (texto.length > TEXTO_MAX) return no(', a: 'if (false) return no(', cae: 'SCRUM-2198ax P12' },
  { fichero: 'public/dashboard/js/listaPorBloques.js', de: '      if (todo.length > PUNTOS_MAX) { mal(rotulos.demasiadosPuntos, null); return null; }\n', a: '', cae: 'SCRUM-2198ax P12' },
];

const { validarItems } = moduloDeDist('../dist/modules/jobs/domain/listasDeAlarmas.js');
test.beforeEach(empezar);
test.after(cerrar);
const visibles = (n, out = []) => { if (n.hidden) return out; out.push(n); for (const h of n.hijos) visibles(h, out); return out; };
const plano = (n) => visibles(n).map((x) => x._texto || '').join(' ').replace(/\s+/g, ' ').trim();
const responder = (status, cuerpo) => ({ ok: status < 400, status, headers: { get: () => 'application/json' }, json: async () => structuredClone(cuerpo), blob: async () => ({}), text: async () => JSON.stringify(cuerpo) });
const L = (s) => Buffer.from(s, 'latin1');

/** «Listas de revisión», abierta. Leer va a la ruta de verdad; las listas guardadas y lo que se guarda, aquí. */
async function montar() {
  const vuelo = vigilarRed();
  const p = { red: null, si: true, preguntas: [], leidas: [], guardadas: [], avisos: [], foco: null };
  const fetch = async (url, o = {}) => {
    const { pathname } = new URL(String(url), 'http://banco');
    const ruta = `${String(o.method || 'GET').toUpperCase()} ${pathname.replace('/admin/maintenance', '')}`;
    if (ruta === 'GET /listas') return responder(200, { deSerie: [], listas: p.guardadas.map((l, i) => ({ id: i + 1, version: 1, standardRef: null, usedBy: { installations: 0, paused: 0 }, ...l })) });
    if (ruta === 'GET /revisiones/buscar') return responder(200, { hoy: '2026-12-29', total: 0, porPagina: 50, opciones: {}, revisiones: [] });
    if (ruta === 'POST /listas/propias') { p.guardadas.push(JSON.parse(o.body)); return responder(201, { id: p.guardadas.length }); }
    if (ruta !== 'POST /listas/leer') return responder(200, []);
    const cuerpo = JSON.parse(o.body);
    p.leidas.push(cuerpo);
    if (p.red === 'cortada') throw new TypeError('Failed to fetch');
    if (p.red === 'lenta') await new Promise((ok) => { p.contestar = ok; });
    if (typeof p.red === 'number') return responder(p.red, {});
    const r = await pedirCrudo('POST', pathname, o.body);
    return responder(r.status, r.cuerpo);
  };
  const b = cargarDashboard(RAIZ, { red: { fetch: vuelo.vigilar(fetch), navigator: { userAgent: 'banco', language: 'es-ES', onLine: true, serviceWorker: { register: async () => ({}) } } } });
  const { ctx } = b;
  ctx.appUserRole = 'admin';
  ctx.appZonaDelNegocio = 'Europe/Madrid';
  ctx.showToast = (t) => p.avisos.push(t);
  ctx.window.confirm = (t) => { p.preguntas.push(t); return p.si; };
  ctx.FileReader = class { readAsArrayBuffer(f) { this.result = f.bytes; this.onload(); } };
  const crear = ctx.document.createElement.bind(ctx.document);
  let v = { contenedor: null };
  ctx.document.createElement = (etiqueta) => { // lo del navegador que el banco no trae y esta pantalla usa
    const n = crear(etiqueta);
    const sube = (x, tope) => { while (x && x !== tope) x = x._padre; return Boolean(x); };
    n.select ??= () => {};
    n.after = (...x) => n._colocarAdyacente('afterend', x, 'after');
    n.focus = () => { p.foco = n; };
    n.contains ??= (otro) => sube(otro, n);
    if (!('isConnected' in n)) Object.defineProperty(n, 'isConnected', { get: () => sube(n, v.contenedor) || sube(n, ctx.document.body) });
    if (!('nextElementSibling' in n)) Object.defineProperty(n, 'nextElementSibling', { get: () => n.nextSibling });
    return n;
  };
  const deId = ctx.document.getElementById.bind(ctx.document);
  ctx.document.getElementById = (id) => (v.contenedor && todos(v.contenedor).find((n) => n.id === id)) || deId(id);
  const pila = [null];
  ctx.window.history = { pushState: (s) => { pila.push(s); }, replaceState: (s) => { pila[pila.length - 1] = s; }, get state() { return pila.at(-1); } };
  ctx.window.location.hash = '#mantenimientos?pestana=listas';
  v = await pintarVista(b, 'renderMantenimientosView');
  assert.equal(v.error, null, `🔴 la pantalla revienta: ${v.error && (v.error.stack || v.error)}`);
  await vuelo.enCalma();
  const respirar = async () => { for (let i = 0; i < 20; i++) await new Promise((r) => setImmediate(r)); };
  const nodos = () => visibles(v.contenedor);
  const los = (accion) => nodos().filter((n) => n.dataset && n.dataset.mant === accion);
  const campo = (nombre) => nodos().find((n) => n.name === nombre || n.id === nombre);
  const dentroDe = (n, clase) => { while (n && !(n.className || '').split(' ').includes(clase)) n = n._padre; return n; };
  Object.assign(p, {
    ctx, nodos, los, campo, respirar, pila,
    cual: (accion) => los(accion)[0],
    texto: () => plano(v.contenedor),
    todo: () => todos(v.contenedor),
    async pulsar(n) {
      if (typeof n === 'string') { const cual = los(n)[0]; assert.ok(cual, `🔴 no está «${n}»`); n = cual; }
      assert.ok(n && !n.disabled, '🔴 no se puede pulsar');
      n.click();
      if (p.red === 'lenta') await respirar(); else await vuelo.enCalma();
    },
    async subir(bytes, name = 'lista.xlsx', mas = {}) {
      const entrada = todos(v.contenedor).find((n) => n.tagName === 'INPUT' && n.type === 'file');
      entrada.files = [{ name, bytes, size: bytes.length, type: '', ...mas }];
      entrada.disparar('change');
      if (p.red === 'lenta') await respirar(); else await vuelo.enCalma();
    },
    async pegar(...lineas) {
      if (!campo('lista-pegada')) await p.pulsar('traer-lista');
      campo('lista-pegada').value = lineas.join('\n');
      await p.pulsar('leer-texto');
    },
    escribir(n, texto) { n.value = texto; n.disparar('input'); campo('name')._padre._padre.disparar('input'); },
    /** Las filas de un apartado del repaso: `[texto, lo que dice]`, abierto o no. */
    filas: (clave) => {
      const caja = clave === 'arreglar' ? nodos().find((n) => n.className === 'lista-repaso__arreglar') : nodos().find((n) => n.dataset && n.dataset.repaso === clave);
      return caja ? visibles(caja).filter((n) => n.className === 'lista-repaso__fila').map((f) => { const que = f.hijos[0].hijos.map(plano); return que; }) : [];
    },
    fila: (texto) => dentroDe(nodos().find((n) => n.className === 'lista-repaso__texto' && plano(n) === texto), 'lista-repaso__fila').hijos[1],
    bloques: () => nodos().filter((n) => n.dataset && n.dataset.bloque).map((x) => [x.nombre.value, x.filas.hijos.map((f) => f.texto.value)]),
    puntoDe: (texto) => nodos().find((n) => n.tagName === 'TEXTAREA' && n.value === texto),
    abierto: (n) => dentroDe(n, 'lista-bloque').plegable.open === true,
    async guardar(nombre = 'La mía', meses = '12') {
      campo('name').value = nombre;
      campo('intervalMonths').value = meses;
      nodos().find((n) => n.tagName === 'FORM').disparar('submit');
      await vuelo.enCalma();
    },
    async atras() { pila.pop(); for (const fn of (ctx._oyentes.popstate || []).slice()) fn({ state: pila.at(-1) }); await vuelo.enCalma(); },
    async soltar() { p.red = null; p.contestar(); await vuelo.enCalma(); },
  });
  return p;
}
const fila = (...celdas) => celdas;
const hoja = (nombre, ...filas) => ({ nombre, filas: filas.map((f, i) => [i + 1, f]) });

test('SCRUM-2198ax P1 · 🔴 se pega, se repasa en el editor de siempre y no se guarda nada hasta «Guardar»', async () => {
  const p = await montar();
  await p.pegar('BOMBA', '1. Mirar fugas', '2. Medir caudal', 'CUADRO', '1. Apretar bornes');
  assert.match(p.texto(), /Repasa tu lista Hemos leído 3 puntos en 2 bloques\./);
  assert.deepEqual(p.bloques(), [['BOMBA', ['Mirar fugas', 'Medir caudal']], ['CUADRO', ['Apretar bornes']]]);
  assert.deepEqual([p.guardadas, p.filas('arreglar'), p.filas('repetido')], [[], [], []]);
  p.si = false;
  await p.pulsar('cancelar');
  assert.deepEqual([p.preguntas, p.bloques().length], [['¿Salir sin guardar los cambios de la lista?'], 2], '🔴 se pierde la lista recién leída sin preguntar');
  p.si = true;
  await p.guardar();
  assert.equal(p.guardadas.length, 1);
  const { items, ...resto } = p.guardadas[0];
  assert.deepEqual(resto, { name: 'La mía', intervalMonths: 12, maxIntervalMonths: null });
  assert.equal(validarItems(items).ok, true);
  assert.deepEqual(items.map((x) => [x.seccion, x.texto, x.ambito]), [['BOMBA', 'Mirar fugas', 'instalacion'], ['BOMBA', 'Medir caudal', 'instalacion'], ['CUADRO', 'Apretar bornes', 'instalacion']]);
  assert.match(p.texto(), /Tus listas/);
  await p.pulsar('traer-lista');
  assert.equal(p.campo('lista-pegada').value, '', '🔴 la siguiente empieza con el texto de la que ya se guardó');
});

test('SCRUM-2198ax P2 · 🔴 un Excel y un CSV se leen al elegirlos; ni PDF ni foto se ofrecen; y sin nada puesto se dice', async () => {
  const p = await montar();
  await p.pulsar('traer-lista');
  assert.equal(p.todo().find((n) => n.type === 'file').accept, '.docx,.xlsx,.ods,.csv,.txt');
  await p.pulsar('leer-texto');
  assert.match(p.texto(), /Pega el texto de tu lista o elige un archivo\./);
  assert.deepEqual(p.leidas, []);
  await p.subir(await xlsxDe(hoja('Bombas', fila('Zona', 'Tarea'), fila('Bomba', 'Mirar fugas'), fila('Bomba', 'Medir caudal'))));
  assert.deepEqual(p.bloques(), [['Bomba', ['Mirar fugas', 'Medir caudal']]]);
  assert.equal(p.cual('leer-hoja'), undefined, 'con una sola hoja no hay nada que elegir');
  await p.atras();
  await p.subir(L('Zona;Tarea\nCuadro;Apretar bornes\nCuadro;Mirar luces'), 'lista.csv');
  assert.deepEqual(p.bloques(), [['Cuadro', ['Apretar bornes', 'Mirar luces']]]);
});

test('SCRUM-2198ax P3 · 🔴 lo que trae el archivo se pinta como texto, nunca como HTML', async () => {
  const p = await montar();
  const malo = (n) => `<img src=x onerror=alert(${n})>`;
  await p.pulsar('traer-lista');
  await p.subir(await xlsxDe(
    hoja(malo(1), fila(`Hoja ${malo(2)}`), fila('Cliente:', malo(3)), fila('Zona', 'Tarea', 'Cada cuánto'), fila(malo(4), `Mirar ${malo(5)}`, malo(6)), fila(malo(4), `Mirar ${malo(5)}`), fila('Cuadro', `Largo ${'a'.repeat(170)} ${malo(7)}`)),
    hoja('Otra', fila('Tarea', 'Sí'), fila('Mirar fugas', 'X')),
  ));
  const todo = p.todo();
  assert.deepEqual(todo.filter((n) => /^(IMG|SCRIPT)$/.test(n.tagName)), []);
  const conHtml = todo.filter((n) => /onerror/.test(n._html || n._innerHTML || '') || (/onerror/.test(n.innerHTML || '') && !/&lt;img/.test(n.innerHTML)));
  assert.deepEqual(conHtml.map((n) => n.tagName), [], '🔴 el texto del archivo entra como HTML');
  const visto = todo.map((n) => `${n._texto || ''} ${typeof n.value === 'string' ? n.value : ''}`).join(' ');
  for (const n of [1, 2, 3, 4, 5, 6, 7]) assert.ok(visto.includes(malo(n)), `🔴 no se enseña tal cual lo que traía (${n})`);
});

test('SCRUM-2198ax P4 · 🔴 cada código de error, cada duda y cada motivo de lo apartado tiene su frase', async () => {
  const p = await montar();
  const { ERRORES, DUDAS, APARTADO } = p.ctx.traerLista.textos;
  const de = (f) => fs.readFileSync(path.join(RAIZ, 'src/modules/maintenance/domain', f), 'utf8');
  const abrir = de('abrirArchivoDeLista.ts');
  const reglas = de('leerListaTraida.ts');
  const codigos = new Set([...abrir.matchAll(/'((?:pdf|foto|word|excel|archivo|formato|fichero|demasiad[oa]s?|hoja)_[a-z_]+)'/g)].map((m) => m[1]));
  const motivos = (tipo) => [...new RegExp(`type ${tipo} = \\{\\s*motivo:([^;]+);`).exec(reglas)[1].matchAll(/'(\w+)'/g)].map((m) => m[1]);
  assert.ok(codigos.size >= 11, `solo se han encontrado ${codigos.size} códigos`);
  assert.deepEqual([...codigos].filter((c) => !ERRORES[c]), []);
  assert.deepEqual(motivos('Apartado').filter((m) => !APARTADO[m]), []);
  // Lo que impide guardar no va por motivo: lo dice el editor, con lo que haya en cada momento.
  assert.deepEqual(motivos('Duda').filter((m) => !DUDAS[m]).sort(), ['bloque_largo', 'bloque_sin_nombre', 'demasiados_puntos', 'punto_largo']);
  await p.pulsar('traer-lista');
  for (const [frase, bytes] of [[/Todavía no leemos PDF/, L('%PDF-1.7 hola')], [/Todavía no leemos fotos/, L('\xff\xd8\xff\xe0 foto')], [/No hemos podido abrir el archivo/, L('PK\x03\x04 roto')]]) {
    await p.subir(bytes, 'lo-mio');
    assert.match(p.texto(), frase);
    assert.match(p.texto(), /lo-mio/);
    assert.equal(p.cual('repetir-archivo'), undefined, 'repetirlo no lo arregla');
  }
  p.campo('lista-pegada').value = 'Mirar\n'.repeat(2501);
  await p.pulsar('leer-texto');
  assert.match(p.texto(), /caben 2\.500 líneas/);
});

test('SCRUM-2198ax P5 · 🔴 sin conexión no se pierde ni lo pegado ni el archivo, y se repite con un toque', async () => {
  const p = await montar();
  p.red = 'cortada';
  await p.pegar('BOMBA', 'Mirar fugas');
  assert.match(p.texto(), /No hay conexión\. Lo que has puesto sigue aquí/);
  assert.equal(p.campo('lista-pegada').value, 'BOMBA\nMirar fugas');
  assert.deepEqual([p.cual('leer-texto').disabled, plano(p.cual('leer-texto'))], [false, 'Leer el texto']);
  await p.subir(L('Zona;Tarea\nCuadro;Apretar bornes\nCuadro;Mirar luces'), 'mi-lista.csv');
  assert.match(p.texto(), /mi-lista\.csv Volver a intentarlo/);
  p.red = 503;
  await p.pulsar('repetir-archivo');
  assert.match(p.texto(), /No hemos podido leerla\. Lo que has puesto sigue aquí/);
  p.red = null;
  await p.pulsar('repetir-archivo');
  assert.deepEqual(p.bloques(), [['Cuadro', ['Apretar bornes', 'Mirar luces']]]);
  assert.equal(p.leidas.at(-1).fichero, p.leidas[1].fichero);
  await p.atras();
  assert.equal(p.campo('lista-pegada').value, 'BOMBA\nMirar fugas');
  // Uno que no cabe no se manda: el servidor lo cortaría sin poder decir qué es.
  const antes = p.leidas.length;
  for (const [name, type, frase] of [['a.xlsx', '', /pesa/i], ['a.pdf', '', /Todavía no leemos PDF/], ['a.jpg', 'image/jpeg', /Todavía no leemos fotos/]]) {
    await p.subir(L('x'), name, { type, size: 1_600_000 });
    assert.match(p.texto(), frase);
  }
  assert.equal(p.leidas.length, antes);
});

test('SCRUM-2198ax P6 · 🔴 primero lo que impide guardar, siempre a la vista; cada duda lleva a su sitio y se va al arreglarla', async () => {
  const p = await montar();
  const largo = `Mirar ${'a'.repeat(160)}`;
  const nombre = 'BOMBAS DE LA SALA DE MÁQUINAS DEL SÓTANO DOS';
  await p.pegar('Mirar la puerta', 'Mirar la luz', '', nombre, 'Mirar fugas', largo, 'CUADRO', 'Mirar fugas', 'Mirar que no pierde agua por la', 'junta del eje', 'VALLA');
  assert.deepEqual(p.filas('arreglar'), [['Un bloque no tiene nombre'], [nombre, `Tiene ${nombre.length} letras y caben 40.`], [largo, 'Tiene 166 letras y caben 160.']]);
  assert.deepEqual([p.filas('repetido'), p.filas('titulo_sin_puntos'), p.filas('linea_juntada')], [[['Mirar fugas', 'Sale 2 veces.']], [['VALLA']], [['Mirar que no pierde agua por la junta del eje']]]);
  assert.ok(p.nodos().filter((n) => n.dataset && n.dataset.repaso).every((n) => !n.open), '🔴 lo que no impide nada sale desplegado');
  assert.match(p.texto(), /Arregla esto antes de guardar .* Mira si está bien/);

  await p.pulsar(p.fila('Un bloque no tiene nombre'));
  assert.deepEqual([p.foco.tagName, p.foco.value, p.abierto(p.foco)], ['INPUT', '', true]);
  p.escribir(p.foco, 'Entrada');
  await p.pulsar(p.fila(largo));
  assert.deepEqual([p.foco.value, p.abierto(p.foco)], [largo, true]);
  p.escribir(p.foco, 'Mirar el largo');
  await p.pulsar(p.fila(nombre));
  p.escribir(p.foco, 'Bombas');
  assert.deepEqual(p.filas('arreglar'), []);
  await p.pulsar(p.fila('Mirar fugas'));
  assert.equal(p.foco.id, 'mant-punto-nueva-p5', 'el repetido lleva al último de los dos');
  p.escribir(p.foco, 'Mirar fugas del cuadro');
  assert.deepEqual([p.filas('repetido'), p.filas('titulo_sin_puntos').length], [[], 1]);
  p.escribir(p.puntoDe('VALLA'), 'Mirar la valla');
  assert.deepEqual(p.filas('titulo_sin_puntos'), []);
  await p.guardar();
  assert.equal(validarItems(p.guardadas[0].items).ok, true);
});

test('SCRUM-2198ax P7 · dos listas juntas y columnas sin título también se dicen, y llevan a donde empiezan', async () => {
  const p = await montar();
  await p.pulsar('traer-lista');
  await p.subir(await xlsxDe(hoja('Dos', fila('BOMBA', 'CUADRO'), fila('Mirar fugas', 'Apretar bornes'), fila('Medir caudal', 'Mirar luces'))));
  assert.deepEqual(p.filas('dos_listas'), [['BOMBA']]);
  await p.pulsar(p.fila('BOMBA'));
  assert.equal(p.foco.value, 'Mirar fugas');
  await p.atras();
  await p.subir(await xlsxDe(hoja('Raras', fila('Mirar fugas de agua', 'Con linterna'), fila('Medir el caudal', 'Con caudalímetro'), fila('Limpiar el filtro', 'Con agua'))));
  assert.deepEqual(p.filas('columnas_sin_titulo'), [['Mirar fugas de agua']]);
});

test('SCRUM-2198ax P8 · 🔴 lo apartado se enseña y vuelve como punto detrás de lo que tenía encima; nada se pierde sin decirse', async () => {
  const p = await montar();
  const lineas = ['Hoja de la oficina', 'Cliente: Bar de Mentira', 'BOMBA', '1. Mirar fugas', 'Observaciones: ver el manual', '2. Medir caudal', 'CUADRO', '1. Apretar bornes', 'Firma:'];
  await p.pegar(...lineas);
  const visto = p.todo().map((n) => `${n._texto || ''} ${typeof n.value === 'string' ? n.value : ''}`).join('\n');
  for (const l of lineas) assert.ok(visto.includes(l.replace(/^\d\. /, '')), `🔴 «${l}» se ha perdido sin decirlo`);
  assert.match(p.texto(), /quitado la viñeta, el número o las casillas: 3\./);
  assert.equal(p.filas('apartado').length, 4);
  await p.pulsar(p.fila('Observaciones: ver el manual'));
  assert.deepEqual(p.bloques(), [['BOMBA', ['Mirar fugas', 'Observaciones: ver el manual', 'Medir caudal']], ['CUADRO', ['Apretar bornes']]]);
  assert.deepEqual([p.avisos.at(-1), p.filas('apartado').length], ['Punto añadido a «BOMBA».', 3]);
  await p.pulsar(p.fila('Hoja de la oficina')); // no tenía nada encima
  assert.equal(p.bloques()[0][1][0], 'Hoja de la oficina');
  await p.pulsar(p.fila('Firma:'));
  assert.deepEqual(p.bloques()[1][1], ['Apretar bornes', 'Firma:']);
  // Con cien ya no cabe: se dice, y sigue en lo apartado.
  const q = await montar();
  await q.pegar('BOMBA', ...Array.from({ length: 100 }, (_, i) => `Mirar la pieza ${i}`), 'Firma:');
  await q.pulsar(q.fila('Firma:'));
  assert.deepEqual([q.bloques()[0][1].length, q.filas('apartado'), q.avisos.at(-1)], [100, [['Firma:']], 'Una lista puede tener 100 puntos como mucho.']);
  // Solo hay cosas apartadas: se dice, y se enseñan sin tener que abrir nada.
  const r = await montar();
  await r.pegar('Cliente: Bar de Mentira');
  assert.match(r.texto(), /No hemos encontrado ningún punto\./);
  assert.equal(r.nodos().find((n) => n.dataset && n.dataset.repaso === 'apartado').open, true);
});

test('SCRUM-2198ax P9 · 🔴 con varias hojas se elige cuál; si se ha tocado algo pregunta, y si falla se queda la que estaba', async () => {
  const p = await montar();
  await p.pulsar('traer-lista');
  await p.subir(await xlsxDe(hoja('Bombas', fila('BOMBA'), fila('Mirar fugas'), fila('Medir caudal')), hoja('Cuadros', fila('CUADRO'), fila('Apretar bornes'), fila('Mirar luces')), hoja('Vacía')));
  const elegir = (n) => { const c = p.campo('hoja'); c.value = String(n); c.disparar('change'); };
  assert.deepEqual(p.campo('hoja').hijos.map((o) => o.textContent), ['Bombas', 'Cuadros', 'Vacía']);
  assert.equal(p.cual('leer-hoja').disabled, true);
  elegir(2);
  await p.pulsar('leer-hoja');
  assert.deepEqual([p.bloques(), p.preguntas, p.leidas.at(-1).hoja], [[['CUADRO', ['Apretar bornes', 'Mirar luces']]], [], 2]);
  p.escribir(p.puntoDe('Mirar luces'), 'Mirar las luces');
  elegir(1);
  p.si = false;
  await p.pulsar('leer-hoja');
  assert.deepEqual([p.preguntas, p.leidas.length, p.bloques()[0][0]], [['¿Leer otra hoja? Se pierde lo que has cambiado en esta.'], 2, 'CUADRO']);
  p.si = true;
  elegir(3);
  await p.pulsar('leer-hoja');
  assert.match(p.texto(), /No hemos encontrado nada escrito\./);
  assert.deepEqual(p.bloques(), [['CUADRO', ['Apretar bornes', 'Mirar las luces']]], '🔴 se ha perdido la que se estaba repasando');
});

test('SCRUM-2198ax P10 · 🔴 «atrás» no se lleva nada sin preguntar, y vuelve a lo pegado; una pestaña limpia el rastro', async () => {
  const p = await montar();
  await p.pegar('BOMBA', 'Mirar fugas');
  p.si = false;
  await p.atras();
  assert.deepEqual([p.preguntas.length, p.bloques()], [1, [['BOMBA', ['Mirar fugas']]]], '🔴 se ha ido sin preguntar');
  assert.deepEqual({ ...p.pila.at(-1) }, { lista: 'editor' }, '🔴 el siguiente «atrás» saldría de la pantalla');
  p.si = true;
  await p.atras();
  assert.equal(p.campo('lista-pegada').value, 'BOMBA\nMirar fugas');
  await p.atras();
  assert.match(p.texto(), /Tus listas/);
  // El editor de una vacía: sin tocar nada no pregunta; con algo escrito, sí.
  p.preguntas.length = 0;
  await p.pulsar('lista-vacia');
  await p.atras();
  assert.deepEqual([p.preguntas, p.cual('lista-vacia') !== undefined], [[], true]);
  await p.pulsar('lista-vacia');
  p.escribir(p.campo('name'), 'Otra');
  p.si = false;
  await p.atras();
  assert.deepEqual([p.preguntas.length, p.campo('name').value], [1, 'Otra']);
  p.si = true;
  await p.pulsar('cancelar');
  // De «traer» a otra pestaña y vuelta: sale la lista de listas.
  await p.pulsar('traer-lista');
  await p.pulsar('pestana-vence');
  await p.pulsar('pestana-listas');
  assert.match(p.texto(), /Tus listas/);
});

test('SCRUM-2198ax P11 · 🔴 si contesta cuando ya se ha salido, no abre nada encima; y un doble toque lee una vez', async () => {
  const p = await montar();
  p.red = 'lenta';
  await p.pegar('BOMBA', 'Mirar fugas');
  assert.deepEqual([p.cual('leer-texto').disabled, plano(p.cual('leer-texto')), p.leidas.length], [true, 'Leyendo…', 1]);
  p.cual('leer-texto').click();
  assert.equal(p.leidas.length, 1);
  await p.pulsar('cancelar');
  await p.soltar();
  assert.match(p.texto(), /Tus listas/);
  assert.doesNotMatch(p.texto(), /Repasa tu lista/);
});

test('SCRUM-2198ax P12 · 🔴 al guardar, lo que no cabe se dice donde está; y con muchas dudas solo salen tres', async () => {
  const p = await montar();
  const largo = (n) => `Mirar ${n} ${'a'.repeat(160)}`;
  await p.pegar('BOMBA', ...Array.from({ length: 97 }, (_, i) => `Mirar la pieza ${i}`), ...[1, 2, 3, 4, 5].map(largo));
  assert.deepEqual(p.filas('arreglar').map(([t]) => t), ['Sobran 2 puntos', largo(1), largo(2)]);
  assert.equal(plano(p.cual('ver-mas-dudas')), 'Ver 3 más');
  await p.pulsar('ver-mas-dudas');
  assert.equal(p.filas('arreglar').length, 6);
  await p.guardar();
  assert.match(p.texto(), /Este punto tiene 168 letras y caben 160\. Acórtalo o pártelo en dos\./);
  for (const n of [1, 2, 3, 4, 5]) p.escribir(p.puntoDe(largo(n)), `Mirar ${n}`);
  await p.guardar();
  assert.match(p.texto(), /Una lista puede tener 100 puntos como mucho\./);
  await p.pulsar(p.fila('Sobran 2 puntos'));
  assert.equal(p.foco.value, 'Mirar 5');
  for (const _ of [1, 2]) await p.pulsar(p.los('quitar-punto').at(-1));
  assert.deepEqual(p.filas('arreglar'), []);
  p.escribir(p.nodos().find((n) => n.tagName === 'INPUT' && n.value === 'BOMBA'), 'B'.repeat(41));
  await p.guardar();
  assert.match(p.texto(), /Este nombre tiene 41 letras y caben 40\. Acórtalo\./);
  assert.deepEqual(p.guardadas, []);
  p.escribir(p.nodos().find((n) => n.tagName === 'INPUT' && n.value === 'B'.repeat(41)), 'Bomba');
  await p.guardar();
  assert.equal(p.guardadas[0].items.length, 100);
});
