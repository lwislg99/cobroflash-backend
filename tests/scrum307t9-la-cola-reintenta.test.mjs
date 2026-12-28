// tests/scrum307t9-la-cola-reintenta.test.mjs — SCRUM-307t9
//
// AL VOLVER LA RED, LA COLA INSISTE UN POCO, Y NUNCA DOS A LA VEZ. El navegador avisa de que hay red antes de que la haya: el único
// intento fallaba en milisegundos y la firma se quedaba en el móvil hasta el siguiente gesto.
//
// El dashboard REAL con un IndexedDB que cumple el estándar. Dos pestañas son dos dashboards con la misma base. Los cerrojos y el
// canal entre pestañas son dobles con lo que el código usa; los de verdad se miden en Chromium (`docs/master/SCRUM-307.md`). Las
// esperas largas se acortan, y se apunta cuánto se pidió esperar.
import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { IDBFactory } from 'fake-indexeddb';
import ts from 'typescript';
import fs from 'node:fs';
import { montarAlmacen, porQueEstariaCiego } from './_banco-almacen-local.mjs';

const RAIZ = path.resolve(import.meta.dirname, '..');
const REINTENTOS = [3000, 10000, 30000];
const ACORTADAS = { 3000: 30, 10000: 40, 30000: 50, 60000: 600 };

export const MUTACIONES_QUE_ME_TUMBAN = [
  { fichero: 'public/dashboard/js/colaDeFirmas.js', de: 'for (const espera of [0, ...REINTENTOS_DE_LA_COLA_MS])', a: 'for (const espera of [0])', cae: '① falla el primero' },
  { fichero: 'public/dashboard/js/colaDeFirmas.js', de: "w.addEventListener('online', () => { insistirConLaCola(drenarSiNoSeEstaDrenando()); });", a: "w.addEventListener('online', () => { drenarSiNoSeEstaDrenando(); });", cae: '① falla el primero' },
  { fichero: 'public/dashboard/js/colaDeFirmas.js', de: "=== 'visible') insistirConLaCola(drenarSiNoSeEstaDrenando());", a: "=== 'visible') drenarSiNoSeEstaDrenando();", cae: '① al sacar el móvil' },
  { fichero: 'public/dashboard/js/colaDeFirmas.js', de: 'const REINTENTOS_DE_LA_COLA_MS = [3000, 10000, 30000];', a: 'const REINTENTOS_DE_LA_COLA_MS = [3000, 10000, 30000, 30000];', cae: '② la red no llega' },
  { fichero: 'public/dashboard/js/colaDeFirmas.js', de: 'if (!seCortoLaRed) return;', a: '', cae: '③ si YaQu contesta' },
  { fichero: 'public/dashboard/js/colaDeFirmas.js', de: '  seCortoLaRed = false;\n', a: '', cae: '① falla el primero' },
  { fichero: 'public/dashboard/js/colaDeFirmas.js', de: 'apuntarElCorte(r.error ? esDeLaRed(r.error) :', a: 'apuntarElCorte(r.error ? true :', cae: '③ si YaQu contesta' },
  { fichero: 'public/dashboard/js/colaDeFirmas.js', de: 'e.incierto === true || ', a: '', cae: '④ YaQu no contesta a tiempo' },
  { fichero: 'public/dashboard/js/colaDeFirmas.js', de: ': !window.confirmaElServidor(r.valor)); // sin', a: ': false); // sin', cae: '④ el vaciado se cansa antes' },
  { fichero: 'public/dashboard/js/colaDeFirmas.js', de: ': !window.confirmaElServidor(r.valor)); // sin', a: ': !!r.vencio); // sin', cae: '④ contesta algo que no es' },
  { fichero: 'public/dashboard/js/colaDeFirmas.js', de: " || e.name === 'SyntaxError'", a: '', cae: '④ un portal cautivo' },
  { fichero: 'public/dashboard/js/colaDeFirmas.js', de: " || e.name === 'TypeError'", a: '', cae: '④ la respuesta se corta' },
  { fichero: 'public/dashboard/js/colaDeFirmas.js', de: 'apuntarElCorte(!r.error || esDeLaRed(r.error)); continue;', a: 'continue;', cae: '⑤ el paro' },
  { fichero: 'public/dashboard/js/colaDeFirmas.js', de: 'if (mia !== vuelta || ', a: 'if (', cae: '⑥ otra señal' },
  { fichero: 'public/dashboard/js/colaDeFirmas.js', de: 'window.navigator.onLine === false || window.cuentaDeEsteMovil', a: 'window.cuentaDeEsteMovil', cae: '⑥ se pierde la red' },
  { fichero: 'public/dashboard/js/colaDeFirmas.js', de: ' || window.cuentaDeEsteMovil() !== quien) return;', a: ') return;', cae: '⑥ entra otra cuenta' },
  { fichero: 'public/dashboard/js/colaDeFirmas.js', de: 'antes.length ? Promise.allSettled(antes).then(cuandoNoVacieOtraPestana) : cuandoNoVacieOtraPestana()', a: 'cuandoNoVacieOtraPestana()', cae: '⑦ el vaciado del arranque' },
  { fichero: 'public/dashboard/js/colaDeFirmas.js', de: "return conCerrojo('yaqu-cola', { signal: rendirse.signal }, () =>", a: "return conCerrojo('otro' + Math.random(), { signal: rendirse.signal }, () =>", cae: '⑧ dos pestañas' },
  { fichero: 'public/dashboard/js/colaDeFirmas.js', de: 'lasOtrasPestanas.postMessage({ confirmadas, rechazadas: sinEntrar });', a: '{}', cae: '⑧ dos pestañas' },
  { fichero: 'public/dashboard/js/colaDeFirmas.js', de: 'avisarDeFirmasConfirmadas(e.data.confirmadas);', a: '', cae: '⑧ dos pestañas' },
  { fichero: 'public/dashboard/js/colaDeFirmas.js', de: 'avisarDeRechazos(e.data.rechazadas);', a: '', cae: '⑧ la rechazada' },
  { fichero: 'public/dashboard/js/colaDeFirmas.js', de: 'oirALasOtrasPestanas(w); // SCRUM-307t9', a: '', cae: '⑧ dos pestañas' },
  { fichero: 'public/dashboard/js/colaDeFirmas.js', de: 'if (!mio && alVaciar) throw', a: 'if (false) throw', cae: '⑨ se está mandando' },
  { fichero: 'public/dashboard/js/colaDeFirmas.js', de: 'if (!mio && alVaciar) throw', a: 'if (!mio) throw', cae: '⑨ la del recuadro' },
  { fichero: 'public/dashboard/js/colaDeFirmas.js', de: "setTimeout(() => rendirse.abort(), ESPERA_A_LA_OTRA_PESTANA_MS)", a: '0', cae: '⑩ la otra pestaña no acaba' },
  { fichero: 'public/dashboard/js/colaDeFirmas.js', de: 'drenarAlAbrirDeVerdad(rendirse.signal.aborted)', a: 'null', cae: '⑩ la otra pestaña no acaba' },
  { fichero: 'public/dashboard/js/colaDeFirmas.js', de: 'drenarAlAbrirDeVerdad(rendirse.signal.aborted)', a: 'drenarAlAbrirDeVerdad()', cae: '⑩ la otra pestaña se ha parado' },
  { fichero: 'public/dashboard/js/colaDeFirmas.js', de: 'drenarAlAbrirDeVerdad(rendirse.signal.aborted)', a: 'null', cae: '⑫ el navegador no da el cerrojo' },
  { fichero: 'public/dashboard/js/colaDeFirmas.js', de: '    if (empezado) throw e;\n    return sinCerrojo();', a: '    throw e;', cae: '⑫ el navegador no da el cerrojo' },
  { fichero: 'public/dashboard/js/colaDeFirmas.js', de: '    if (empezado) throw e;\n', a: '', cae: '⑫ lo que ya ha empezado' },
  { fichero: 'public/dashboard/js/colaDeFirmas.js', de: 'if (c.entro && c.entro === las.ultimaEn) las.vale = las.ultima;', a: '', cae: '⑬ la que ha entrado es la última' },
  { fichero: 'public/dashboard/js/colaDeFirmas.js', de: 'if (c.entro && c.entro === las.ultimaEn)', a: 'if (true)', cae: '⑬ la que vale es la anterior' },
  { fichero: 'public/dashboard/js/colaDeFirmas.js', de: 'confirmada(firma, firma.encoladaEn);', a: 'confirmada(firma);', cae: '⑬ la que ha entrado es la última' },
  { fichero: 'public/dashboard/js/app.js', de: 'window.insistirConLaCola(vaciado);', a: ';', cae: '⑪ al abrir, app.js' },
  { fichero: 'public/dashboard/js/app.js', de: "if (typeof window.insistirConLaCola === 'function') window.insistirConLaCola(vaciado);", a: 'window.insistirConLaCola(vaciado);', cae: '⑪ al abrir, app.js' },
  { fichero: 'public/dashboard/js/app.js', de: "if (typeof window.insistirConLaCola === 'function') window.insistirConLaCola(window.drenarSi", a: 'window.insistirConLaCola(window.drenarSi', cae: '⑪ con la cola de antes' },
  { fichero: 'public/dashboard/js/app.js', de: 'window.insistirConLaCola(window.drenarSiNoSeEstaDrenando());', a: ';', cae: '⑪ YaQu contesta por fin' },
  { fichero: 'public/dashboard/js/colaDeFirmas.js', de: '(espera ? drenarSiNoSeEstaDrenando() : primero)', a: '(espera ? null : primero)', cae: '⑪ al abrir falla' },
];

const esperar = (ms) => new Promise((r) => setTimeout(r, ms));
async function hasta(que, ms = 6000) {
  for (const fin = Date.now() + ms; Date.now() < fin; await esperar(5)) if (await que()) return true;
  return false;
}

/** Los cerrojos del navegador: uno por nombre, en fila, con `ifAvailable` y `signal`. Comunes a todas las pestañas. */
function cerrojos() {
  const filas = new Map();
  return {
    request(nombre, opciones, hacer) {
      const fila = filas.get(nombre) || { ocupado: false, cola: [] };
      filas.set(nombre, fila);
      const con = (algo) => new Promise((r) => r(hacer(algo)));
      const usar = () => {
        fila.ocupado = true;
        return con({ name: nombre }).finally(() => { fila.ocupado = false; const otro = fila.cola.shift(); if (otro) otro(); });
      };
      if (!fila.ocupado) return usar();
      if (opciones.ifAvailable) return con(null);
      return new Promise((bien, mal) => {
        const turno = () => usar().then(bien, mal);
        fila.cola.push(turno);
        if (opciones.signal) opciones.signal.addEventListener('abort', () => { fila.cola = fila.cola.filter((t) => t !== turno); mal(new Error('AbortError')); });
      });
    },
  };
}

/** Un canal: lo que se dice lo oyen los demás, no quien lo dice. */
function canal() {
  const todos = [];
  return class {
    constructor() { todos.push(this); }
    postMessage(data) { for (const c of todos) if (c !== this) setTimeout(() => c.onmessage({ data: structuredClone(data) }), 0); }
  };
}

/**
 * YaQu y la red, comunes a todas las pestañas. `contesta(n, ruta)` dice qué pasa con el envío `n`: `'corte'`, `'calla'` o
 * `[estado, cuerpo]`. Si el cuerpo es un error, leer la respuesta falla con él.
 */
function yaqu(contesta) {
  const y = { envios: [], aLaVez: 0, maximo: 0, tarda: 15 };
  y.fetch = async (url, o = {}) => {
    const res = (status, data) => ({
      ok: status < 300, status, statusText: String(status), headers: { get: () => 'application/json' },
      json: async () => { if (data instanceof Error) throw data; return data; }, blob: async () => ({}), text: async () => JSON.stringify(data),
    });
    if ((o.method || 'GET') !== 'POST') return res(200, {});
    y.envios.push(String(url));
    const que = contesta(y.envios.length, String(url));
    y.aLaVez += 1; y.maximo = Math.max(y.maximo, y.aLaVez);
    try {
      if (que === 'calla') await new Promise((_r, no) => o.signal.addEventListener('abort', () => no(new Error('abortada'))));
      await esperar(y.tarda);
      if (que === 'corte') throw new TypeError('Failed to fetch');
      return res(...que);
    } finally { y.aLaVez -= 1; }
  };
  return y;
}

const VALE = [200, { id: 7, estado: 'firmado' }];

/** Una pestaña con YaQu abierto. */
async function pestana(y, { base = new IDBFactory(), locks, Canal, plazo = 2000 } = {}) {
  const navigator = { userAgent: 'banco', language: 'es-ES', onLine: true, serviceWorker: { register: async () => ({}) }, ...(locks ? { locks } : {}) };
  const b = montarAlmacen(RAIZ, { indexedDB: base, dashboard: { red: { fetch: y.fetch, navigator } } });
  assert.equal(porQueEstariaCiego(b, RAIZ), null);
  const { ctx } = b;
  const esperas = [];
  ctx.PLAZO_RED_MS = plazo;
  ctx.AbortController = AbortController;
  ctx.appMerchantId = 1;
  ctx.setTimeout = (fn, ms) => { if (ACORTADAS[ms]) esperas.push(ms); return setTimeout(fn, ACORTADAS[ms] || ms); };
  const oyentes = {};
  const oir = (tipo, fn) => { oyentes[tipo] = fn; };
  const doc = { visibilityState: 'hidden', addEventListener: oir };
  assert.equal(ctx.activarDrenadoAlVolver({ addEventListener: oir, BroadcastChannel: Canal }, doc), true);
  const oido = { confirmadas: [], rechazadas: [] };
  ctx.alConfirmarseFirmas((c) => oido.confirmadas.push(...c));
  ctx.alRechazarseFirmas((c) => oido.rechazadas.push(...c));
  return {
    ctx, navigator, esperas, oido, base,
    vuelveLaRed: () => oyentes.online(),
    saleDelBolsillo: () => { doc.visibilityState = 'visible'; oyentes.visibilitychange(); },
    guardar: (id = 7, tipo = 'albaran') => ctx.encolarFirma(id, { signatureData: 'data:image/png;base64,AAAA', firmadoPorNombre: 'Ana Prueba' }, tipo),
    cola: async () => (await ctx.leerFirmasPendientes()).firmas.length,
  };
}
/** Se ha quedado quieto: ni se manda nada ni hay nada por esperar. */
const quieto = async (y) => { let n = -1; while (n !== y.envios.length) { n = y.envios.length; await esperar(200); } };

test('307t9 ① falla el primero por la red y el segundo sube, a los tres segundos', async () => {
  const y = yaqu((n) => (n === 1 ? 'corte' : VALE));
  const t = await pestana(y);
  await t.guardar();
  t.vuelveLaRed();
  assert.ok(await hasta(async () => (await t.cola()) === 0), 'la firma se ha quedado en el móvil');
  await quieto(y);
  assert.equal(y.envios.length, 2);
  assert.deepEqual(t.esperas, [3000]);
});

test('307t9 ① al sacar el móvil del bolsillo, lo mismo', async () => {
  const y = yaqu((n) => (n === 1 ? 'corte' : VALE));
  const t = await pestana(y);
  await t.guardar();
  t.saleDelBolsillo();
  assert.ok(await hasta(async () => (await t.cola()) === 0), 'la firma se ha quedado en el móvil');
});

test('307t9 ② la red no llega: tres veces más, cada vez más separadas, y para', async () => {
  const y = yaqu(() => 'corte');
  const t = await pestana(y);
  await t.guardar();
  t.vuelveLaRed();
  await hasta(() => y.envios.length === 4);
  await quieto(y);
  assert.equal(y.envios.length, 4);
  assert.deepEqual(t.esperas, REINTENTOS);
  assert.equal(await t.cola(), 1, 'la firma sigue guardada');
});

test('307t9 ③ si YaQu contesta que no, sea lo que sea, no se vuelve a mandar', async () => {
  for (const [estado, code] of [[409, 'invalid_transition'], [409, 'parte_cambiado'], [400, 'otro'], [401, 'unauthorized'], [404, 'not_found'], [500, 'internal']]) {
    const y = yaqu(() => [estado, { error: code, code }]);
    const t = await pestana(y);
    await t.guardar();
    t.vuelveLaRed();
    assert.ok(await hasta(() => y.envios.length === 1));
    await quieto(y);
    assert.equal(y.envios.length, 1, `${estado} ${code}`);
    assert.deepEqual(t.esperas, [], `${estado} ${code}`);
  }
});

test('307t9 ④ YaQu no contesta a tiempo: se vuelve a intentar', async () => {
  const y = yaqu((n) => (n === 1 ? 'calla' : VALE));
  const t = await pestana(y, { plazo: 1000 });
  const deVerdad = t.ctx.esperarLoQueLaRed;
  t.ctx.esperarLoQueLaRed = (p) => deVerdad(p, 5000); // gana el corte de la petición, no el del vaciado
  await t.guardar();
  t.vuelveLaRed();
  assert.ok(await hasta(async () => (await t.cola()) === 0), 'la firma se ha quedado en el móvil');
});

test('307t9 ④ el vaciado se cansa antes que la petición: se vuelve a intentar', async () => {
  const y = yaqu(() => VALE);
  const t = await pestana(y);
  const deVerdad = t.ctx.esperarLoQueLaRed;
  let n = 0;
  t.ctx.esperarLoQueLaRed = (p) => (++n === 1 ? Promise.resolve({ vencio: true }) : deVerdad(p, 5000));
  await t.guardar();
  t.vuelveLaRed();
  assert.ok(await hasta(async () => (await t.cola()) === 0), 'la firma se ha quedado en el móvil');
});

/** El primer envío contesta 200 con `cuerpo`, y los demás, bien. La firma sube al segundo. */
async function alPrimero(cuerpo) {
  const y = yaqu((n) => (n === 1 ? [200, cuerpo] : VALE));
  const t = await pestana(y);
  await t.guardar();
  t.vuelveLaRed();
  assert.ok(await hasta(async () => (await t.cola()) === 0), 'la firma se ha quedado en el móvil');
  assert.equal(y.envios.length, 2);
}
/** El error de verdad de leer una página como si fuera una respuesta. */
const deLeerUnaPagina = () => { try { return JSON.parse('<html>Acepta las condiciones</html>'); } catch (e) { return e; } };
test('307t9 ④ un portal cautivo no es YaQu: su página no se puede leer, y se vuelve a intentar', () => alPrimero(deLeerUnaPagina()));
test('307t9 ④ la respuesta se corta a medias: se vuelve a intentar', () => alPrimero(new TypeError('network error')));
test('307t9 ④ contesta algo que no es la firma: se vuelve a intentar', () => alPrimero(null));
test('307t9 ④ el paro del tiempo se encuentra un portal cautivo: también se repite', async () => {
  const y = yaqu((n, ruta) => (n === 1 ? [200, deLeerUnaPagina()] : ruta.endsWith('/parar') ? [200, { tiempo: { tramos: [] } }] : VALE));
  const t = await pestana(y);
  await t.ctx.guardarParoPendiente({ parteId: 7, tramoId: 3, pulsadoEn: Date.now() });
  await t.guardar(7, 'parte-tecnico');
  t.vuelveLaRed();
  assert.ok(await hasta(async () => (await t.cola()) === 0), 'la firma se ha quedado en el móvil');
});

test('307t9 ⑤ el paro del tiempo falla por la red: se repite, y detrás la firma de su parte', async () => {
  const y = yaqu((n, ruta) => (n === 1 ? 'corte' : ruta.endsWith('/parar') ? [200, { tiempo: { tramos: [] } }] : VALE));
  const t = await pestana(y);
  assert.equal((await t.ctx.guardarParoPendiente({ parteId: 7, tramoId: 3, pulsadoEn: Date.now() })).estado, t.ctx.GUARDADO);
  await t.guardar(7, 'parte-tecnico');
  t.vuelveLaRed();
  assert.ok(await hasta(async () => (await t.cola()) === 0), 'la firma se ha quedado en el móvil');
  assert.deepEqual(y.envios.map((u) => u.split('/').pop()), ['parar', 'parar', 'firmar-tecnico']);
});

test('307t9 ⑥ otra señal mientras se espera: manda la nueva, y no se suman', async () => {
  const y = yaqu(() => 'corte');
  const t = await pestana(y);
  await t.guardar();
  t.vuelveLaRed();
  assert.ok(await hasta(() => t.esperas.length === 2));
  t.vuelveLaRed();
  await hasta(() => y.envios.length >= 6);
  await quieto(y);
  assert.deepEqual(t.esperas, [3000, 10000, ...REINTENTOS]);
  assert.equal(y.envios.length, 6);
});

async function mientrasSeEspera(cambia) {
  const y = yaqu(() => 'corte');
  const t = await pestana(y);
  await t.guardar();
  t.vuelveLaRed();
  assert.ok(await hasta(() => t.esperas.length === 1));
  cambia(t);
  await quieto(y);
  assert.equal(y.envios.length, 1);
  assert.equal(await t.cola(), 1, 'la firma sigue guardada');
}
test('307t9 ⑥ se pierde la red mientras se espera: no se insiste', () => mientrasSeEspera((t) => { t.navigator.onLine = false; }));
test('307t9 ⑥ entra otra cuenta mientras se espera: no se insiste', () => mientrasSeEspera((t) => { t.ctx.appMerchantId = 2; }));

test('307t9 ⑦ el vaciado del arranque y la vuelta de la red no van a la vez', async () => {
  const y = yaqu(() => VALE);
  y.tarda = 80;
  const t = await pestana(y);
  await t.guardar();
  t.ctx.drenarAlAbrir();
  assert.ok(await hasta(() => y.envios.length === 1));
  t.vuelveLaRed();
  assert.ok(await hasta(async () => (await t.cola()) === 0));
  await quieto(y);
  assert.equal(y.envios.length, 1, 'la misma firma, dos veces');
});

async function dosPestanas(y) {
  const comun = { base: new IDBFactory(), locks: cerrojos(), Canal: canal() };
  return [await pestana(y, comun), await pestana(y, comun)];
}

test('307t9 ⑧ dos pestañas: la firma se manda una vez y las dos se enteran', async () => {
  const y = yaqu(() => VALE);
  y.tarda = 80;
  const [a, b] = await dosPestanas(y);
  await a.guardar(7);
  await a.guardar(8);
  a.vuelveLaRed(); b.vuelveLaRed();
  assert.ok(await hasta(() => a.oido.confirmadas.length === 2 && b.oido.confirmadas.length === 2), 'una pestaña no se ha enterado');
  await quieto(y);
  assert.equal(y.envios.length, 2, 'dos firmas, un envío cada una');
  assert.equal(y.maximo, 1);
  assert.equal(await b.cola(), 0);
});

test('307t9 ⑧ la rechazada también se dice en las dos', async () => {
  const y = yaqu(() => [409, { error: 'parte_cambiado', code: 'parte_cambiado' }]);
  const [a, b] = await dosPestanas(y);
  await a.guardar(7, 'parte');
  a.vuelveLaRed();
  assert.ok(await hasta(() => a.oido.rechazadas.length === 1 && b.oido.rechazadas.length === 1), 'una pestaña no se ha enterado');
});

/** Se da en el recuadro de `t`, con YaQu tardando en contestar. */
const firmarEnElRecuadro = (t, id = 7) => t.ctx.firmarConRedDeSeguridad(id, { signatureData: 'data:image/png;base64,BBBB', firmadoPorNombre: 'Ana Prueba' },
  () => t.ctx.apiRequest(`/admin/albaranes/${id}/firmar`, { method: 'POST', body: '{}' }), 'albaran');

test('307t9 ⑨ se está mandando desde el recuadro de otra pestaña: el vaciado no la manda también', async () => {
  const y = yaqu(() => VALE);
  y.tarda = 150;
  const [a, b] = await dosPestanas(y);
  const firma = firmarEnElRecuadro(a);
  assert.ok(await hasta(() => y.envios.length === 1));
  b.vuelveLaRed();
  assert.equal((await firma).estado, a.ctx.FIRMA_A_SALVO);
  await quieto(y);
  assert.equal(y.envios.length, 1, 'la misma firma, dos veces');
  assert.equal(await b.cola(), 0);
});

test('307t9 ⑨ la del recuadro no espera a nadie', async () => {
  const y = yaqu(() => VALE);
  y.tarda = 150;
  const [a, b] = await dosPestanas(y);
  await b.guardar();
  b.vuelveLaRed();
  assert.ok(await hasta(() => y.envios.length === 1));
  assert.equal((await firmarEnElRecuadro(a)).estado, a.ctx.FIRMA_A_SALVO);
});

test('307t9 ⑩ la otra pestaña no acaba nunca: a su minuto se vacía igual', async () => {
  const y = yaqu(() => VALE);
  const locks = cerrojos();
  const t = await pestana(y, { locks });
  await t.guardar();
  locks.request('yaqu-cola', {}, () => new Promise(() => {}));
  const r = await Promise.race([t.ctx.drenarSiNoSeEstaDrenando(), esperar(3000).then(() => 'sigue esperando')]);
  assert.equal(r && r.subidas, 1);
  assert.deepEqual(t.esperas, [60000]);
  assert.equal(y.envios.length, 1);
  assert.equal(await t.cola(), 0);
});

/** La otra pestaña tiene los dos cerrojos y no sigue: a su minuto se manda desde aquí, y YaQu contesta que ya la tiene. */
async function laOtraSeHaParado(tipo, code) {
  const y = yaqu(() => [409, { error: code }]);
  const locks = cerrojos();
  const t = await pestana(y, { locks });
  await t.guardar(7, tipo);
  const parada = () => new Promise(() => {});
  locks.request('yaqu-cola', {}, parada);
  locks.request(`yaqu-${t.ctx.claveDeFirma(7, tipo)}`, {}, parada);
  t.vuelveLaRed();
  assert.ok(await hasta(async () => (await t.cola()) === 0), 'la firma se ha quedado en el móvil');
  await quieto(y);
  assert.equal(y.envios.length, 1);
  assert.deepEqual(t.oido.confirmadas.map((c) => ({ ...c })), [{ tipo, documentoId: 7 }]);
  assert.deepEqual(t.oido.rechazadas, []);
}
test('307t9 ⑩ la otra pestaña se ha parado mandando la de un albarán: a su minuto sale', () => laOtraSeHaParado('albaran', 'albaran_locked'));
test('307t9 ⑩ la otra pestaña se ha parado mandando la del cliente de un parte: a su minuto sale', () => laOtraSeHaParado('parte', 'parte_locked'));
test('307t9 ⑩ la otra pestaña se ha parado mandando la del técnico: a su minuto sale', () => laOtraSeHaParado('parte-tecnico', 'parte_locked'));

test('307t9 ⑫ el navegador no da el cerrojo: la firma sale igual, al vaciar y desde el recuadro', async () => {
  for (const falla of ['yaqu-cola', 'yaqu-firma', 'yaqu-']) {
    for (const como of [() => Promise.reject(new Error('SecurityError')), () => { throw new Error('InvalidStateError'); }]) {
      const deVerdad = cerrojos();
      const locks = { request: (nombre, o, hacer) => (nombre.startsWith(falla) ? como() : deVerdad.request(nombre, o, hacer)) };
      const y = yaqu(() => VALE);
      const t = await pestana(y, { locks });
      await t.guardar();
      t.vuelveLaRed();
      assert.ok(await hasta(async () => (await t.cola()) === 0), `${falla}: la firma se ha quedado en el móvil`);
      assert.equal((await firmarEnElRecuadro(t, 8)).estado, t.ctx.FIRMA_A_SALVO, falla);
      await quieto(y);
      assert.equal(y.envios.length, 2, falla);
    }
  }
});

test('307t9 ⑫ lo que ya ha empezado no se repite: ni si falla la firma ni si se pierde el cerrojo', async () => {
  const seQuita = { request: async (_n, _o, hacer) => { await hacer({}); throw new Error('AbortError'); } };
  for (const [locks, contesta] of [[cerrojos(), () => 'corte'], [seQuita, () => VALE]]) {
    const y = yaqu(contesta);
    const t = await pestana(y, { locks });
    await firmarEnElRecuadro(t);
    await quieto(y);
    assert.equal(y.envios.length, 1, 'la misma firma, dos veces');
  }
});

/** En la pestaña B se da P1 y se corta, y luego P2 con el móvil sin red. Lo que sube después lo sube A. */
async function dosFirmasEnB(contesta) {
  const y = yaqu(contesta);
  const [a, b] = await dosPestanas(y);
  const dice = [];
  b.ctx.showToast = (m) => dice.push(m);
  const firma = (trazo) => b.ctx.firmarConRedDeSeguridad(9, { signatureData: trazo, firmadoPorNombre: 'Ana Prueba' }, async () => { throw Object.assign(new Error('corte'), { sinRed: true }); }, 'albaran');
  await firma('P1');
  await esperar(5);
  b.navigator.onLine = false;
  await firma('P2');
  a.vuelveLaRed();
  assert.ok(await hasta(() => b.oido.confirmadas.length === 1), 'SUELO: B se ha enterado');
  return dice;
}
test('307t9 ⑬ la que ha entrado es la última que se dio en la otra pestaña: no se dice que valga la anterior', async () => {
  assert.deepEqual(await dosFirmasEnB(() => VALE), []);
});
test('307t9 ⑬ la que vale es la anterior: se dice también en la otra pestaña', async () => {
  assert.deepEqual(await dosFirmasEnB(() => [409, { error: 'albaran_locked' }]), ['Ya había subido la firma anterior. Es la que vale.']);
});

test('307t9 ⑪ al abrir falla por la red, y el navegador cree que la hay: se insiste sin que avise nadie', async () => {
  const y = yaqu((n) => (n <= 2 ? 'corte' : VALE));
  const t = await pestana(y);
  await t.guardar();
  t.ctx.insistirConLaCola(t.ctx.drenarAlAbrir());
  assert.ok(await hasta(async () => (await t.cola()) === 0), 'la firma se ha quedado en el móvil');
  assert.equal(y.envios.length, 3);
  assert.deepEqual(t.esperas, [3000, 10000]);
});

/** El trozo de app.js que vacía la cola al abrir, tal cual, con el `window` que se le dé. */
function alAbrir(window) {
  const rel = 'public/dashboard/js/app.js';
  const sf = ts.createSourceFile(rel, fs.readFileSync(path.join(RAIZ, rel), 'utf8'), ts.ScriptTarget.Latest, true);
  const trozos = [];
  const mirar = (n) => {
    if (ts.isIfStatement(n) && n.expression.getText(sf) === "typeof window.drenarAlAbrir === 'function'") trozos.push(n.getText(sf));
    ts.forEachChild(n, mirar);
  };
  mirar(sf);
  assert.equal(trozos.length, 1, 'CIEGO: no se encuentra el vaciado del arranque');
  new Function('window', trozos[0])(window);
}
test('307t9 ⑪ al abrir, app.js insiste con el vaciado del arranque; con la cola de antes, vacía y no falla', () => {
  const hecho = [];
  const deAntes = { drenarAlAbrir: () => { hecho.push('vacía'); return 'el vaciado'; } };
  alAbrir({ ...deAntes, insistirConLaCola: (p) => hecho.push(p) });
  assert.deepEqual(hecho, ['vacía', 'el vaciado']);
  alAbrir(deAntes);
  assert.deepEqual(hecho, ['vacía', 'el vaciado', 'vacía']);
});

test('307t9 ⑪ YaQu contesta por fin tras abrir sin él: suben las firmas guardadas', async () => {
  const y = yaqu(() => VALE);
  const t = await pestana(y);
  await t.guardar();
  t.ctx.apiRequest = ((deVerdad) => async (url, o) => (url === '/admin/me' ? { merchantId: 71 } : deVerdad(url, o)))(t.ctx.apiRequest);
  t.ctx.esperarOGesto = async () => false;
  t.ctx.history = {};
  const sesion = await t.ctx.esperarAlServidor(Object.assign(new Error('corte'), { sinRed: true }));
  assert.equal(sesion && sesion.merchantId, 71, 'SUELO: YaQu ha contestado');
  assert.ok(await hasta(async () => (await t.cola()) === 0), 'la firma se ha quedado en el móvil');
});

test('307t9 ⑪ con la cola de antes, YaQu contesta por fin y la sesión sigue', async () => {
  const t = await pestana(yaqu(() => VALE));
  t.ctx.insistirConLaCola = undefined;
  t.ctx.apiRequest = async () => ({ merchantId: 71 });
  t.ctx.esperarOGesto = async () => false;
  t.ctx.history = {};
  const sesion = await t.ctx.esperarAlServidor(Object.assign(new Error('corte'), { sinRed: true }));
  assert.equal(sesion && sesion.merchantId, 71);
});
