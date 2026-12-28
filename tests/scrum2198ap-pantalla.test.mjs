// tests/scrum2198ap-pantalla.test.mjs — SCRUM-2198ap
//
// Las cuotas del Excel en la pantalla de traer instalaciones, pulsando y contra la ruta de VERDAD. Lo que promete: se pregunta lo que
// el Excel no dice y nada viene contestado; la vista previa enseña cuánto sumará cada factura y desde qué día; todo lo que el servidor
// puede decir tiene su frase; y un Excel sin cuotas se ve y se manda como antes. Datos inventados.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { A, banco, cerrar, empezar, pedirCrudo, poner } from './_banco-cuotas-del-excel.mjs';
import { cargarDashboard, pintarVista, todos } from './_banco-vistas.mjs';
import { vigilarRed } from './_red-en-calma.mjs';

const RAIZ = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
export const MUTACIONES_QUE_ME_TUMBAN = [
  { fichero: 'public/dashboard/js/traerInstalaciones.js', de: 'if (toca) { const q = huecos.get(id); q.pendiente = deCuota[cual] === null;', a: 'if (toca) { const q = huecos.get(id); q.pendiente = false;', cae: 'SCRUM-2198ap V2' },
  { fichero: 'public/dashboard/js/traerInstalaciones.js', de: "const SIN_CONTESTAR = { conIva: null,", a: 'const SIN_CONTESTAR = { conIva: true,', cae: 'SCRUM-2198ap V2' },
  { fichero: 'public/dashboard/js/traerInstalaciones.js', de: 'if (!conImportes().length) return {};', a: '', cae: 'SCRUM-2198ap V1' },
  { fichero: 'public/dashboard/js/traerInstalaciones.js', de: "if (conRol('iva').length) cuota.iva = null;", a: '', cae: 'SCRUM-2198ap V3' },
  { fichero: 'public/dashboard/js/traerInstalaciones.js', de: 'if (sinContestar) crear.disabled = true;', a: '', cae: 'SCRUM-2198ap V4' },
  { fichero: 'public/dashboard/js/traerInstalaciones.js', de: '              deCuota[cual] = antes;\n', a: '', cae: 'SCRUM-2198ap V4' },
  { fichero: 'public/dashboard/js/traerInstalaciones.js', de: 'if (deLasCuotas) zona.append(...preguntasDeLasCuotas(deLasCuotas));', a: '', cae: 'SCRUM-2198ap V4' },
  { fichero: 'public/dashboard/js/traerInstalaciones.js', de: 'f.cuota.firstPeriodStart && poner(CUOTAS.desde', a: 'false && poner(CUOTAS.desde', cae: 'SCRUM-2198ap V2' },
  { fichero: 'public/dashboard/js/traerInstalaciones.js', de: "if (ya) dice.push({ clave: 's-cuota', texto: CUOTAS.seCompleta });", a: '', cae: 'SCRUM-2198ap V5' },
  { fichero: 'public/dashboard/js/traerInstalaciones.js', de: '&& (x.cuotas || 0) === (previa.crear.cuotas || 0)', a: '', cae: 'SCRUM-2198ap V6' },
  { fichero: 'public/dashboard/js/traerInstalaciones.js', de: '...cuotasQueSeQuedan(r), ...losQueSeQuedan(seQuedan), pie);', a: '...losQueSeQuedan(seQuedan), pie);', cae: 'SCRUM-2198ap V5' },
  { fichero: 'public/dashboard/js/traerInstalaciones.js', de: "        deCuota = { ...SIN_CONTESTAR };\n        previa = null;", a: '        previa = null;', cae: 'SCRUM-2198ap V3' },
];

test.beforeEach(empezar);
test.after(cerrar);
const visibles = (n, out = []) => { if (n.hidden) return out; out.push(n); for (const h of n.hijos) visibles(h, out); return out; };
const plano = (n) => visibles(n).map((x) => x._texto || '').join(' ').replace(/\s+/g, ' ').trim();
const responder = (status, cuerpo) => ({ ok: status < 400, status, headers: { get: () => 'application/json' }, json: async () => structuredClone(cuerpo), blob: async () => ({}), text: async () => JSON.stringify(cuerpo) });

/** «Mantenimientos» abierto y pulsado «Traer de un Excel». `antes(ruta)` puede contestar en lugar del servidor. */
async function montar(antes = () => null) {
  const vuelo = vigilarRed();
  const pedidas = [];
  const fetch = async (url, o = {}) => {
    const { pathname } = new URL(String(url), 'http://banco');
    const metodo = String(o.method || 'GET').toUpperCase();
    if (!pathname.startsWith('/admin/maintenance')) return responder(200, []);
    const ruta = `${metodo} ${pathname.replace('/admin/maintenance', '')}`;
    if (ruta === 'GET /revisiones/buscar') return responder(200, { hoy: '2026-12-28', total: 0, porPagina: 50, opciones: {}, revisiones: [] });
    if (ruta.startsWith('GET /instalaciones')) return responder(200, { total: 0, porPagina: 50, opciones: {}, instalaciones: [] });
    pedidas.push([ruta, o.body ? JSON.parse(o.body) : null]);
    const suya = antes(ruta, pedidas);
    if (suya && suya !== 'cortar tras guardar') return responder(suya.status, suya.cuerpo);
    const r = await pedirCrudo(metodo, pathname, o.body);
    if (suya) throw new Error('se cortó');
    return responder(r.status, r.cuerpo);
  };
  const b = cargarDashboard(RAIZ, { red: { fetch: vuelo.vigilar(fetch), navigator: { userAgent: 'banco', language: 'es-ES', onLine: true, serviceWorker: { register: async () => ({}) } } } });
  const { ctx } = b;
  ctx.appUserRole = 'admin';
  ctx.appZonaDelNegocio = 'Europe/Madrid';
  ctx.FileReader = class { readAsArrayBuffer(f) { this.result = f; this.onload(); } };
  const crear = ctx.document.createElement.bind(ctx.document);
  let v = { contenedor: null };
  ctx.document.createElement = (etiqueta) => { // lo del navegador que el banco no trae y esta pantalla usa
    const n = crear(etiqueta);
    const sube = (x, tope) => { while (x && x !== tope) x = x._padre; return Boolean(x); };
    n.select ??= () => {};
    n.before ??= (nuevo) => n._padre.insertBefore(nuevo, n);
    n.contains ??= (otro) => sube(otro, n);
    if (!('isConnected' in n)) Object.defineProperty(n, 'isConnected', { get: () => sube(n, v.contenedor) || sube(n, ctx.document.body) });
    return n;
  };
  // La espera entre consulta y consulta, sin esperarla: adelanta el reloj de la pantalla.
  let adelanto = 0;
  ctx.Date = class extends Date { static now() { return Date.now() + adelanto; } };
  ctx.setTimeout = (fn, ms) => (ms === 2000 ? setImmediate(() => { adelanto += ms; fn(); }) : setTimeout(fn, ms));
  const pila = [null];
  ctx.window.history = { pushState: (s) => { pila.push(s); }, replaceState() {}, get state() { return pila.at(-1); } };
  ctx.window.location.hash = '#mantenimientos';
  v = await pintarVista(b, 'renderMantenimientosView');
  assert.equal(v.error, null, `🔴 la pantalla revienta: ${v.error && (v.error.stack || v.error)}`);
  await vuelo.enCalma();
  const nodos = () => visibles(v.contenedor);
  const cual = (accion) => nodos().find((n) => n.dataset && (n.dataset.traer === accion || n.dataset.mant === accion));
  const radio = (nombre, valor) => nodos().find((n) => n.tagName === 'INPUT' && n.type === 'radio' && n.name === `traer-cuota-${nombre}` && n.value === String(valor));
  const p = {
    ctx, pedidas, nodos, cual, radio, texto: () => plano(v.contenedor),
    async pulsar(accion) { const n = cual(accion); assert.ok(n, `🔴 no está el botón «${accion}»`); assert.ok(!n.disabled, `🔴 «${accion}» no se puede pulsar`); n.click(); await vuelo.enCalma(); },
    async elegir(...filas) {
      const entrada = todos(v.contenedor).find((n) => n.tagName === 'INPUT' && n.type === 'file');
      entrada.files = [new TextEncoder().encode(filas.join('\n'))];
      entrada.disparar('change');
      await vuelo.enCalma();
    },
    async contestar(nombre, valor) { const r = radio(nombre, valor); assert.ok(r, `🔴 no está la respuesta «${nombre}: ${valor}»`); r.checked = true; r.disparar('change'); await vuelo.enCalma(); },
    async escribir(clave, texto) {
      const c = nodos().find((n) => n.dataset && n.dataset.filtro === clave);
      assert.ok(c, `🔴 no está el campo «${clave}»`);
      c.disparar('click');
      c.value = texto;
      c.disparar('input');
      for (const fn of c._oyentes.keydown) fn({ key: 'Enter', target: c, preventDefault() {}, stopPropagation() {} });
      await vuelo.enCalma();
    },
    fila: (n) => plano(nodos().find((x) => x.dataset && x.dataset.fila === String(n))),
    /** Con IVA, al 21 %, una vez al año y al empezar. */
    async contestarTodo() { await p.contestar('conIva', true); await p.contestar('iva', 0.21); await p.escribir('cuota-meses', '12'); await p.contestar('cuando', 'al_empezar'); },
  };
  await p.pulsar('traer');
  return p;
}
const instalacion = (name) => poner('equipment', { merchantId: A, customerId: 1, type: 'alarma', name, createdAt: new Date(0), updatedAt: new Date(0) });

test('SCRUM-2198ap V0 · 🔴 todo lo que el servidor puede decir de una cuota tiene su frase', async () => {
  const p = await montar();
  const { AVISOS, NOTAS, SE_QUEDA } = p.ctx.window.traerInstalaciones.textos;
  const codigos = new Set();
  for (const f of ['cuotasDelExcel', 'leerCuotaDelExcel', 'importarInstalaciones']) {
    for (const [, c] of fs.readFileSync(path.join(RAIZ, `src/modules/maintenance/domain/${f}.ts`), 'utf8').matchAll(/'(ya_tiene_cuota|cuota_[a-z_]+)'/g)) codigos.add(c);
  }
  assert.ok(codigos.delete('cuota_conexion')); // es una columna, no un aviso
  assert.ok(codigos.size >= 24, `🔴 CIEGO: solo leo ${codigos.size}`);
  assert.deepEqual([...codigos].filter((c) => !AVISOS[c] && !NOTAS[c] && !SE_QUEDA[c]), [], '🔴 la pantalla se calla esto');
  assert.deepEqual([...Object.keys(AVISOS), ...Object.keys(NOTAS), ...Object.keys(SE_QUEDA)].filter((c) => /cuota/.test(c) && !codigos.has(c)), [], '🔴 frases que ya no dice nadie');
});

test('SCRUM-2198ap V1 · 🔴 sin cuotas en el Excel no se pregunta nada nuevo y se manda lo de siempre', async () => {
  const p = await montar();
  await p.elegir('Cliente;Alarma;Última revisión;Meses', 'Bar Sol;Barra;15/03/2026;12');
  assert.doesNotMatch(p.texto(), /¿Las cuotas|¿Qué IVA|se factura la cuota|¿Cuándo se factura/);
  await p.pulsar('seguir');
  assert.deepEqual(Object.keys(p.pedidas.at(-1)[1]).sort(), ['codificacion', 'crearSitios', 'fichero', 'mapeo', 'mesesSiNoDice']);
  assert.doesNotMatch(p.texto(), /cuota/i);
  await p.pulsar('crear');
  assert.doesNotMatch(p.texto(), /cuota/i);
});

test('SCRUM-2198ap V2 · 🔴 se pregunta lo que el Excel no dice, nada viene contestado, y la vista previa enseña cuánto y desde cuándo', async () => {
  const p = await montar();
  await p.elegir('Cliente;Alarma;Cuota;Facturado hasta', 'Bar Sol;Barra;121;30/06/2026', 'Hotel Luna;Hall;1.210,50 €;', 'Hotel Luna;Azotea;;');
  assert.match(p.texto(), /¿Las cuotas llevan el IVA incluido\? Por ejemplo: 121 .*¿Qué IVA lleva la cuota\?.*21 %.*10 %.*4 %.*0 %.*¿Cada cuánto se factura la cuota\?.*¿Cuándo se factura\? Al empezar el periodo Al acabar el periodo Después de la revisión/);
  assert.ok(p.nodos().filter((n) => n.type === 'radio').every((r) => !r.checked), '🔴 hay una respuesta puesta de antemano');
  const mandadas = p.pedidas.length;
  for (const contestar of [() => p.contestar('conIva', true), () => p.contestar('iva', 0.21), () => p.escribir('cuota-meses', '12'), () => p.contestar('cuando', 'al_empezar')]) {
    await p.pulsar('seguir');
    assert.equal(p.pedidas.length, mandadas, '🔴 sigue con preguntas sin contestar');
    assert.match(p.texto(), /Contesta esta pregunta para seguir\./);
    await contestar();
  }
  await p.pulsar('seguir');
  assert.deepEqual(p.pedidas.at(-1)[1].cuota, { conIva: true, iva: 0.21, meses: 12, cuando: 'al_empezar', hasta: null });
  assert.match(p.texto(), /Se van a crear 3 instalaciones .*Se ponen también 2 cuotas\. Poner una cuota no hace ninguna factura\. No se avisa a nadie\./);
  assert.match(p.fila(2), /Bar Sol.*Cuota de 121,00\s€ con IVA, cada 12 meses Se factura desde el 01\/07\/2026/);
  assert.match(p.fila(3), /Cuota de 1\.210,50\s€ con IVA, cada 12 meses.*Cuota sin fecha: no dice hasta cuándo está facturada Columna D «Facturado hasta»/);
  assert.doesNotMatch(p.fila(3), /Se factura desde/);
  assert.match(p.fila(4), /Sin cuota: no trae importe/);
  await p.pulsar('crear');
  assert.match(p.texto(), /Se han creado 3 instalaciones .*Se han puesto también 2 cuotas\./);
  assert.equal(banco.T.maintenanceFee.length, 2);
});

test('SCRUM-2198ap V3 · con sus columnas no se pregunta el IVA ni cada cuánto; y otro archivo empieza sin contestar', async () => {
  const p = await montar();
  await p.elegir('Cliente;Cuota;Facturado hasta', 'Bar Sol;121;30/06/2026');
  await p.contestarTodo();
  await p.escribir('columna-2', 'IVA de la cuota'); // ahora lo dice una columna
  assert.doesNotMatch(p.texto(), /¿Qué IVA lleva la cuota\?/);
  await p.pulsar('seguir');
  assert.deepEqual([p.pedidas.at(-1)[1].cuota.iva, p.pedidas.at(-1)[1].cuota.meses], [null, 12]);
  await p.pulsar('columnas');
  await p.pulsar('otro');
  await p.elegir('Cliente;Conexión central;IVA;Facturación', 'Bar Sol;12,10;21;mensual');
  assert.doesNotMatch(p.texto(), /¿Qué IVA|¿Cada cuánto se factura la cuota/);
  assert.ok(p.nodos().filter((n) => n.type === 'radio').every((r) => !r.checked), '🔴 arrastra lo contestado del archivo anterior');
});

test('SCRUM-2198ap V4 · 🔴 una fecha o un importe que se leen de dos formas se preguntan con su ejemplo, y hasta entonces no se crea', async () => {
  let falla = false;
  const p = await montar((ruta) => (falla && ruta === 'POST /import/analizar' ? { status: 500, cuerpo: { error: 'internal_error' } } : null));
  await p.elegir('Cliente;Alarma;Cuota;Facturado hasta', 'Bar Sol;Barra;1.250;01/07/2026', 'Bar Sol;Almacén;1.300;01/07/2026');
  await p.contestarTodo();
  await p.pulsar('seguir');
  assert.match(p.texto(), /Antes, contesta lo que falta de las cuotas\./);
  assert.match(p.texto(), /En “1\.250”, ¿el punto separa los miles o los decimales\? Miles: 1\.250,00\s€ Decimales: 1,25\s€ Hay 2 filas así\. La respuesta vale para todas\./);
  assert.equal(p.cual('crear').disabled, true, '🔴 deja crear sin saber qué importe es');
  await p.contestar('decimal', ',');
  assert.deepEqual([p.pedidas.at(-1)[1].decimal, p.radio('decimal', ',').checked], [',', true]);
  assert.match(p.texto(), /En «Facturado hasta» pone 01\/07\/2026\. ¿Ese día ya está facturado\? Sí: lo siguiente se factura desde el 02\/07\/2026 No: ese día empieza lo siguiente, el 01\/07\/2026/);
  assert.equal(p.cual('crear').disabled, true);
  // Si no se puede volver a comprobar, la respuesta se queda como estaba.
  falla = true;
  await p.contestar('hasta', 'cubierto');
  assert.match(p.texto(), /No se han podido comprobar las filas/);
  assert.deepEqual([p.radio('hasta', 'cubierto').checked, p.radio('hasta', 'empieza').checked], [false, false]);
  falla = false;
  await p.pulsar('columnas');
  await p.pulsar('seguir');
  assert.equal(p.pedidas.at(-1)[1].cuota.hasta, null, '🔴 se ha quedado con una respuesta que no se ve');
  await p.contestar('hasta', 'empieza');
  assert.equal(p.cual('crear').disabled, false);
  assert.match(p.fila(2), /Cuota de 1\.250,00\s€ con IVA, cada 12 meses Se factura desde el 01\/07\/2026/);
  await p.contestar('hasta', 'cubierto'); // y se puede cambiar de idea
  assert.match(p.fila(2), /Se factura desde el 02\/07\/2026/);
  await p.pulsar('crear');
  assert.deepEqual(banco.T.maintenanceFee.map((c) => c.firstPeriodStart.toISOString().slice(0, 10)), ['2026-07-02', '2026-07-02']);
});

test('SCRUM-2198ap V5 · 🔴 solo cuotas para instalaciones que ya estaban: se dice, y deshacer enseña cuáles se quitan y cuáles se quedan', async () => {
  for (const n of ['Barra', 'Almacén', 'Oficina']) instalacion(n);
  poner('maintenanceFee', { merchantId: A, equipmentId: banco.T.equipment[2].id, lines: [], createdAt: new Date(0), updatedAt: new Date(0) });
  const p = await montar();
  await p.elegir('Cliente;Alarma;Cuota;Facturado hasta', ...['Barra', 'Almacén', 'Oficina'].map((n) => `Bar Sol;${n};121;30/06/2026`));
  await p.contestarTodo();
  await p.pulsar('seguir');
  assert.match(p.texto(), /Se van a poner 2 cuotas En instalaciones que ya tenías sin cuota\./);
  assert.match(p.fila(2), /Barra Bar Sol Cuota de 121,00\s€.*Ya la tienes: solo se le pone la cuota/);
  assert.match(p.fila(4), /Se salta .*Ya tiene cuota: no se cambia/);
  assert.equal(p.cual('crear').textContent, 'Poner 2 cuotas');
  await p.pulsar('crear');
  assert.match(p.texto(), /Se han puesto 2 cuotas/);
  poner('maintenanceFeePeriod', { merchantId: A, feeId: banco.T.maintenanceFee[1].id, invoiceId: 5 });
  await p.pulsar('deshacer');
  assert.match(p.texto(), /Se quita 1 cuota\. Su instalación se queda\. .*1 cuota se queda, porque ya se ha usado o cambiado: Barra su cuota ya tiene algo facturado o cerrado/);
  assert.equal(banco.T.maintenanceFee.length, 3, '🔴 ha quitado antes de confirmar');
  assert.equal(p.cual('quitar-de-verdad').textContent, 'Quitar 1 cuota');
  await p.pulsar('quitar-de-verdad');
  assert.match(p.texto(), /Se ha quitado 1 cuota\. 1 cuota se queda/);
  assert.equal(banco.T.maintenanceFee.length, 2);
  await p.pulsar('otra');
  assert.match(p.texto(), /Importaciones anteriores El 28\/12\/2026 a las \d\d:\d\d 1 cuota Deshacer esta importación/);
});

test('SCRUM-2198ap V6 · 🔴 si se corta la respuesta solo se da por nuestro el lote con las mismas cuotas', async () => {
  const corta = (ruta) => (ruta === 'POST /import/ejecutar' ? 'cortar tras guardar' : null);
  const EXCEL = ['Cliente;Alarma;Cuota;Facturado hasta', 'Bar Sol;Barra;121;30/06/2026', 'Bar Sol;Nueva;121;30/06/2026'];
  instalacion('Barra');
  const p = await montar(corta);
  await p.elegir(...EXCEL);
  await p.contestarTodo();
  await p.pulsar('seguir');
  await p.pulsar('crear');
  assert.match(p.texto(), /Se ha creado 1 instalación .*Se han puesto también 2 cuotas\./);
  // Lo mismo, pero el lote que aparece trae una cuota menos: no es seguro que sea el nuestro.
  empezar();
  instalacion('Barra');
  const q = await montar((ruta, pedidas) => {
    if (ruta === 'POST /import/ejecutar') return corta(ruta);
    if (ruta === 'GET /import/lotes' && pedidas.some(([r]) => r === 'POST /import/ejecutar') && banco.T.maintenanceFee.length === 2) banco.T.maintenanceFee.shift(); // la de «Nueva»
    return null;
  });
  await q.elegir(...EXCEL);
  await q.contestarTodo();
  await q.pulsar('seguir');
  await q.pulsar('crear');
  assert.match(q.texto(), /No sabemos si se han creado\./);
});
