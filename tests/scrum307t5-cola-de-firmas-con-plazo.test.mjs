// SCRUM-307 (T5) · LA BASE DE LA COLA DE FIRMAS NO CONTESTA: ni bien ni mal.
//
// La ficha, la cola y el almacén REALES sobre `fake-indexeddb`; se dobla el servidor. Atascado, `yaqu` no abre; al
// soltarlo entra TODO lo pedido y en su orden, como en un navegador. Con el atasco de verdad (otra pestaña con una
// escritura que no acaba), medido en Edge: `docs/master/SCRUM-307.md`.
import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { IDBFactory } from 'fake-indexeddb';
import { todos } from './_banco-vistas.mjs';
import { montarAlmacen, porQueEstariaCiego } from './_banco-almacen-local.mjs';

const RAIZ = path.resolve(import.meta.dirname, '..');

export const MUTACIONES_QUE_ME_TUMBAN = [
  { fichero: 'public/dashboard/js/almacenLocal.js', de: 'return conPlazo(conElAlmacen((bd) => escribirConfirmando(bd, FIRMAS_PENDIENTES, firma)));', a: 'return conElAlmacen((bd) => escribirConfirmando(bd, FIRMAS_PENDIENTES, firma));',
    cae: 'con red la firma llega' },
  { fichero: 'public/dashboard/js/almacenLocal.js', de: "motivo: 'no_contesta', alFinal: abierta }", a: "motivo: 'no_contesta' }",
    cae: 'con red la firma llega' },
  { fichero: 'public/dashboard/js/almacenLocal.js', de: "resolve({ estado: FALLO, motivo: 'no_contesta', alFinal: abierta })", a: "resolve({ estado: GUARDADO, firmas: [], alFinal: abierta })",
    cae: 'no se dice «guardada»' },
  { fichero: 'public/dashboard/js/almacenLocal.js', de: 'hay.result.encoladaEn === encoladaEn', a: 'true',
    cae: 'la nueva no se pierde' },
  { fichero: 'public/dashboard/js/colaDeFirmas.js', de: 'await window.quitarFirmaPendiente(clave, encoladaEn);', a: '',
    cae: 'con red la firma llega' },
  { fichero: 'public/dashboard/js/colaDeFirmas.js', de: 'cuandoConteste(cola, () => esperarDrenadosEnVuelo().then(drenarSiNoSeEstaDrenando));', a: '',
    cae: 'al vaciar la cola' },
  { fichero: 'public/dashboard/js/colaDeFirmas.js', de: 'esperarDrenadosEnVuelo().then(drenarSiNoSeEstaDrenando)', a: 'drenarSiNoSeEstaDrenando()',
    cae: 'mientras aún acaba ese vaciado' },
  { fichero: 'public/dashboard/js/colaDeFirmas.js', de: 'Boolean(despues && despues.alFinal && resueltas === cola.firmas.length)', a: 'false',
    cae: 'se atasca después de subirla' },
  { fichero: 'public/dashboard/js/colaDeFirmas.js', de: 'Boolean(despues && despues.alFinal && resueltas === cola.firmas.length)', a: 'Boolean(despues && despues.alFinal)',
    cae: 'queda una sin subir' },
  { fichero: 'public/dashboard/js/colaDeFirmas.js', de: "    resueltas += 1;\n    cuandoConteste(quitada, () => avisarDeFirmasConfirmadas(", a: "    resueltas += 1;\n    cuandoConteste(null, () => avisarDeFirmasConfirmadas(",
    cae: 'se atasca después de subirla' },
  { fichero: 'public/dashboard/js/colaDeFirmas.js', de: 'if (!habiaCola && typeof', a: 'if (false && typeof',
    cae: 'con red la firma llega' },
  { fichero: 'public/dashboard/js/colaDeFirmas.js', de: 'if (!habiaCola && typeof', a: 'if (typeof',
    cae: 'la nueva no se pierde' },
  { fichero: 'public/dashboard/js/app.js', de: 'if (cola && cola.alFinal) cola = await cola.alFinal;', a: '',
    cae: 'cerrar sesión' },
  { fichero: 'public/dashboard/js/parteDetailView.js', de: '    var alCerrarElPad = async function () {', a: '    await pintarLoGuardadoAqui();\n    var alCerrarElPad = async function () {',
    cae: 'la ficha' },
  { fichero: 'public/dashboard/js/parteDetailView.js', de: 'if (cola && cola.alFinal) cola.alFinal.then(function () { return pintarLoGuardadoAqui(); }).catch(function () {});', a: '',
    cae: 'la ficha' },
];

const pausa = (ms = 25) => new Promise((r) => setTimeout(r, ms));
/** Espera a que pase, sin fiarse de lo rápida que vaya la máquina. Si no pasa en 3 s, sigue y lo dice el `assert`. */
const hasta = async (pasa) => { for (let i = 0; i < 300 && !(await pasa()); i++) await pausa(10); };
/** Si no acaba en 3 s, está colgado. */
const acaba = (p) => Promise.race([Promise.resolve(p).then((v) => ({ v })), pausa(3000).then(() => 'COLGADO')]);
const con = (c, a) => todos(c).filter((x) => x && x.getAttribute && x.getAttribute(a) !== null);
const sinRed = () => Object.assign(new Error('Failed to fetch'), { sinRed: true });
const SIN_ATASCO = 50_000; // 10 s para el almacén
const TRAZO = { signatureData: 'data:image/png;base64,AAAA', firmadoPorNombre: 'Vecino' };

/** Un móvil. `atascar(true)`: lo que se pida a `yaqu` se queda esperando. `atascar(false)`: entra todo, en su orden. */
function movil(disco = new IDBFactory()) {
  const esperando = []; let atascado = false;
  const abrir = (n, v) => {
    if (!atascado || n !== 'yaqu') return disco.open(n, v);
    const falsa = {};
    esperando.push(() => {
      const r = disco.open(n, v);
      for (const que of ['onupgradeneeded', 'onsuccess', 'onerror', 'onblocked']) r[que] = (ev) => { falsa.result = r.readyState === 'done' && !r.error ? r.result : undefined; falsa.error = r.error; if (falsa[que]) falsa[que](ev); };
    });
    return falsa;
  };
  const b = montarAlmacen(RAIZ, { indexedDB: { open: abrir } });
  assert.equal(porQueEstariaCiego(b, RAIZ), null, '🔴 SUELO');
  const m = {
    b, ctx: b.ctx, disco, red: true, llego: [], contesta: () => ({ ok: true }),
    // El plazo corto es para el almacén que NO contesta. Al que contesta se le deja el tope: con 60 ms también, y la máquina cargada,
    // una lectura normal vencía y la cola salía «no contesta» sin estar atascada.
    plazo: 300, // 60 ms para el almacén
    atascar: (si) => { atascado = si; b.ctx.PLAZO_RED_MS = si ? m.plazo : SIN_ATASCO; if (!si) for (const soltar of esperando.splice(0)) soltar(); },
    enCola: async () => (await b.ctx.leerFirmasPendientes()).firmas,
    marca: () => b.ctx.huboColaAlgunaVez(),
    firmar: (id, cuerpo = TRAZO, tipo = 'parte') => b.ctx.firmarConRedDeSeguridad(id, cuerpo, () => m.pedir(`/admin/${tipo}/${id}/firmar`, { method: 'POST', body: JSON.stringify(cuerpo) }), tipo),
    pedir: async (ruta, o = {}) => {
      if (!m.red) throw sinRed();
      if ((o.method || 'GET') === 'POST') m.llego.push(ruta.replace(/^\/admin\/(partes|parte)\//, ''));
      return m.contesta(ruta, o);
    },
  };
  Object.assign(b.ctx, { appMerchantId: 1, appTeamMemberId: 5, appUserRole: 'tecnico', apiRequest: m.pedir, PLAZO_RED_MS: SIN_ATASCO });
  return m;
}

test('SCRUM-307 T5 · 🔴 con red la firma llega aunque la cola no conteste, y no se queda dentro para mandarse otra vez', { timeout: 20000 }, async () => {
  const m = movil(); m.atascar(true);
  const r = await acaba(m.firmar(7));
  assert.notEqual(r, 'COLGADO', '🔴 la firma no sale del móvil');
  assert.deepEqual([r.v.estado, r.v.encolada, m.llego], [m.ctx.FIRMA_A_SALVO, false, ['7/firmar']]);
  assert.equal(m.marca(), false, '🔴 si YaQu se cierra ahora, avisará de firmas borradas que no hubo');
  m.atascar(false);
  await hasta(async () => !m.marca() && !(await m.enCola()).length);
  assert.deepEqual([(await m.enCola()).length, m.marca()], [0, false], '🔴 la que ya está en YaQu se queda en la cola');
  await m.ctx.drenarSiNoSeEstaDrenando();
  assert.equal(m.llego.length, 1, '🔴 se ha mandado dos veces');
});

test('SCRUM-307 T5 · 🔴 sin red no se dice «guardada» sin saberlo; y si acaba entrando, sube cuando vuelve la red', { timeout: 20000 }, async () => {
  const m = movil(); m.atascar(true); m.red = false;
  const r = await acaba(m.firmar(7));
  assert.notEqual(r, 'COLGADO');
  assert.deepEqual([r.v.estado, r.v.encolada, r.v.error.sinRed], [m.ctx.FIRMA_SOLO_EN_ESTE_MOVIL, false, true]);
  assert.equal(m.ctx.mensajeDeFalloAlFirmar(r.v.error, r.v), 'No se ha podido conectar. La firma sigue en pantalla: inténtalo otra vez cuando tengas señal.');
  m.atascar(false);
  await hasta(async () => (await m.enCola()).length === 1);
  assert.deepEqual([(await m.enCola()).map((f) => f.signatureData), m.marca()], [[TRAZO.signatureData], true], '🔴 la firma se ha perdido');
  m.red = true; await m.ctx.drenarSiNoSeEstaDrenando();
  assert.deepEqual([m.llego, (await m.enCola()).length], [['7/firmar'], 0]);
});

test('SCRUM-307 T5 · 🔴 rechazada con la cola atascada y vuelta a firmar sin red: la nueva no se pierde', { timeout: 20000 }, async () => {
  const m = movil(); m.atascar(true);
  m.contesta = () => { throw Object.assign(new Error('409'), { status: 409, code: 'parte_cambiado' }); };
  assert.equal((await m.firmar(7)).rechazada, true);
  m.red = false;
  await m.firmar(7, { ...TRAZO, signatureData: 'LA NUEVA' });
  m.contesta = () => ({ ok: true }); m.red = true; await m.firmar(9); m.red = false;
  assert.equal(m.marca(), true, 'con otra pendiente, la constancia no se toca');
  m.atascar(false); await pausa(300);
  assert.deepEqual((await m.enCola()).map((f) => f.signatureData), ['LA NUEVA']);
});

test('SCRUM-307 T5 · rechazada con la cola atascada: cuando entra, se quita, y no se vuelve a mandar', { timeout: 20000 }, async () => {
  const m = movil(); m.atascar(true);
  m.contesta = () => { throw Object.assign(new Error('409'), { status: 409, code: 'parte_cambiado' }); };
  await m.firmar(7); m.atascar(false);
  await hasta(async () => !m.marca() && !(await m.enCola()).length);
  await m.ctx.drenarSiNoSeEstaDrenando();
  assert.deepEqual([(await m.enCola()).length, m.llego.length], [0, 1]);
});

test('SCRUM-307 T5 · 🔴 al vaciar la cola, si no contesta no se da por vacía; y en cuanto contesta, sube sola', { timeout: 20000 }, async () => {
  const m = movil(); m.red = false; await m.firmar(7); await m.firmar(9, TRAZO, 'albaran');
  assert.equal((await m.enCola()).length, 2, 'SUELO');
  m.red = true; m.atascar(true);
  const r = await acaba(m.ctx.drenarSiNoSeEstaDrenando());
  assert.notEqual(r, 'COLGADO');
  assert.deepEqual([r.v.estado, r.v.quedan, m.llego, m.marca()], [m.ctx.FALLO, null, [], true]);
  assert.equal((await m.ctx.pendientesDeSubir()).texto, 'No hemos podido comprobar si te queda algo por subir.');
  assert.equal((await m.ctx.detectarDesalojo()).estado, m.ctx.ALMACEN_NO_SE_SABE, '🔴 avisa de firmas borradas');
  m.atascar(false);
  await hasta(async () => m.llego.length === 2 && !(await m.enCola()).length && !m.marca());
  assert.deepEqual([m.llego.length, (await m.enCola()).length, m.marca()], [2, 0, false], '🔴 se quedan esperando a que vuelva la red otra vez');
});

test('SCRUM-307 T5 · 🔴 si la cola contesta mientras aún acaba ese vaciado, el siguiente no se pierde', { timeout: 20000 }, async () => {
  const m = movil(); m.red = false; await m.firmar(7); m.red = true;
  let pintada; const pintando = new Promise((r) => { pintada = r; });
  m.ctx.pintarFirmasPendientesEnHome = () => { m.ctx.pintarFirmasPendientesEnHome = async () => {}; m.pintando = true; return pintando; };
  m.atascar(true); const primero = m.ctx.drenarSiNoSeEstaDrenando();
  await hasta(() => m.pintando); // ya ha vencido, y el vaciado sigue a medias
  m.atascar(false); await pausa(50); pintada(); await primero;
  await hasta(() => m.llego.length === 1);
  assert.deepEqual(m.llego, ['7/firmar']);
});

/** El almacén se atasca justo cuando el servidor recibe la firma. */
const atascaAlRecibir = (m) => { m.contesta = () => { m.atascar(true); return { ok: true }; }; };

test('SCRUM-307 T5 · 🔴 si se atasca después de subirla: no se avisa de firmas borradas, no se manda dos veces y la ficha se entera', { timeout: 20000 }, async () => {
  const m = movil(); m.red = false; await m.firmar(7); m.red = true;
  const oido = []; m.ctx.alConfirmarseFirmas((c) => oido.push(...c));
  atascaAlRecibir(m);
  const r = await acaba(m.ctx.drenarSiNoSeEstaDrenando());
  assert.notEqual(r, 'COLGADO');
  assert.deepEqual([r.v.subidas, r.v.quedan, m.marca(), oido.length], [0, null, false, 0]);
  m.contesta = () => ({ ok: true }); m.atascar(false);
  await hasta(() => oido.length); await m.ctx.drenarSiNoSeEstaDrenando();
  assert.deepEqual([m.llego, (await m.enCola()).length, oido.map((c) => [c.tipo, c.documentoId])], [['7/firmar'], 0, [['parte', 7]]]);
});

test('SCRUM-307 T5 · 🔴 si se atasca y queda una sin subir, la constancia de que hubo cola no se borra', { timeout: 20000 }, async () => {
  const m = movil(); m.red = false; await m.firmar(7); await pausa(5); await m.firmar(8); m.red = true;
  m.contesta = (ruta) => { if (/8\/firmar/.test(ruta)) throw Object.assign(new Error('500'), { status: 500 }); m.atascar(true); return { ok: true }; };
  await acaba(m.ctx.drenarSiNoSeEstaDrenando());
  assert.deepEqual([m.llego, m.marca()], [['7/firmar', '8/firmar'], true]);
  m.atascar(false); await hasta(async () => (await m.enCola()).length === 1);
  assert.deepEqual((await m.enCola()).map((f) => f.albaranId), [8]);
});

test('SCRUM-307 T5 · 🔴 cerrar sesión con la cola atascada no borra nada sin preguntar: espera, pregunta, y si dice que no, sigue ahí', { timeout: 20000 }, async () => {
  const m = movil(); m.red = false; await m.firmar(7); m.ctx.navigator.onLine = false;
  const preguntas = []; m.ctx.confirm = (t) => { preguntas.push(t); return false; };
  m.atascar(true);
  let sigue; const cierre = m.ctx.confirmarCierreConFirmasSinSubir().then((v) => { sigue = v; });
  await pausa(600);
  assert.deepEqual([sigue, preguntas], [undefined, []], '🔴 cierra sesión sin saber si quedaban firmas');
  m.atascar(false); await acaba(cierre);
  assert.deepEqual([sigue, preguntas], [false, ['Te queda 1 firma por subir. Si cierras sesión ahora, se borra de este móvil y habrá que volver a firmar. ¿Cerrar sesión?']]);
  assert.equal((await m.enCola()).length, 1);
});

test('SCRUM-307 T5 · 🔴 la ficha del parte deja firmar desde el principio, y cuando la cola contesta dice que hay una firma guardada', { timeout: 20000 }, async () => {
  const m = movil(); m.red = false; await m.firmar(7); m.red = true;
  m.contesta = () => ({ id: 7, numero: 'PT-7', clienteNombre: 'Cliente', jobId: 70, fecha: '2026-09-02T08:00:00.000Z', obra: 'Obra', tecnicos: [], estado: 'borrador',
    lineas: [{ id: 'l1', bloque: 'mano_obra', unds: 2, descripcion: 'Revisión' }], firmoElCliente: false, firmoElTecnico: false,
    puedeEditarContenido: { ok: true, motivo: null }, puedeEditarPrecios: { ok: true, motivo: null }, fotos: [], huella: 'h1' });
  const c = m.b.mk('div'); m.ctx.document.body.appendChild(c); const pads = [];
  m.plazo = 2500; // medio segundo: se pulsa con la lectura de la cola aún sin vencer
  m.atascar(true);
  const pinta = m.ctx.renderParteDetailView(c, 7, { apiRequest: m.pedir, abrirPad: (p) => pads.push(p) });
  await hasta(() => con(c, 'data-parte-firmar').length); await pausa(100);
  con(c, 'data-parte-firmar')[0].disparar('click'); await hasta(() => pads.length);
  assert.equal(pads.length, 1, '🔴 el botón de firmar no responde');
  assert.notEqual(await acaba(pinta), 'COLGADO');
  assert.equal(con(c, 'data-parte-firma-guardada').length, 0, 'sin haber mirado no se afirma nada');
  m.atascar(false); await hasta(() => con(c, 'data-parte-firma-guardada').length);
  assert.equal(con(c, 'data-parte-firma-guardada').length, 1);
});
