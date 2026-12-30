// SCRUM-1762ce · Corregir un tiempo del parte: la hora se teclea cifra a cifra y lo que llega a YaQu es lo último que se ve; mientras se está en la
// casilla no se repinta nada; y el botón que se pulsa detrás hace lo suyo, una vez y después del cambio. (QA del 30-dic-2026.)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { IDBFactory } from 'fake-indexeddb';
import { todos } from './_banco-vistas.mjs';
import { montarAlmacen, porQueEstariaCiego } from './_banco-almacen-local.mjs';

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), '..');
const NO_SE_GUARDO = 'No se ha podido guardar el cambio — vuelve a intentarlo';
const HOY = '2026-12-28';
const copia = (x) => JSON.parse(JSON.stringify(x));
const attr = (n, a) => (n && n.getAttribute ? n.getAttribute(a) : null);
const con = (c, a, v) => todos(c).filter((x) => attr(x, a) !== null && (v === undefined || attr(x, a) === v));
const pausa = (ms = 25) => new Promise((r) => setTimeout(r, ms));
const no = (status, code) => Object.assign(new Error(`API ${status}`), { status, code, data: {} });
const cerrado = (id = 1) => ({ id, inicio: `${HOY}T07:00:00.000Z`, fin: `${HOY}T09:00:00.000Z`, minutos: null, origen: 'manual', dia: HOY, inicioHora: '08:00', finHora: '10:00', corriendo: false, duracionMin: 120 });
const corriendo = () => ({ id: 3, inicio: `${HOY}T08:00:00.000Z`, fin: null, minutos: null, origen: 'fichaje', dia: HOY, inicioHora: '09:00', finHora: null, inicioPared: `${HOY}T09:00`, corriendo: true, duracionMin: null });
const CIFRAS = ['01:00', '11:00', '11:04', '11:45']; // lo que dice la casilla al teclear 1, 1, 4 y 5 (medido en Edge)

/** YaQu tarda `tarda` ms en contestar, y apunta cuándo le llega cada cosa. */
function yaqu(tramos = [cerrado()]) {
  const s = { mandado: [], tarda: 0, volando: 0, puerta: null, soloCambios: false, paros: [], fallo: null, parte: {
    id: 7, numero: 'PT-7', clienteNombre: 'Cliente', jobId: 70, fecha: `${HOY}T08:00:00.000Z`, obra: 'Obra', referencia: '', entrada: '', salida: '', tecnicos: [], tipo: null, notas: '',
    lineas: [{ id: 'l1', bloque: 'mano_obra', unds: 2, descripcion: 'Revisar' }], queHayQueHacerPropio: [], estado: 'borrador', fotos: [], tiempo: { hoy: HOY, zona: 'Europe/Madrid', totalCerradosMin: 0, tramos },
    firmoElCliente: false, firmoElTecnico: false, puedeEditarContenido: { ok: true, motivo: null }, puedeEditarPrecios: { ok: true, motivo: null } } };
  s.api = async (...x) => { s.volando += 1; try { return await contesta(...x); } finally { s.volando -= 1; } };
  /** Hasta que no quede nada en marcha: sin contar milisegundos, que con el ordenador cargado no llegan. */
  s.acabe = async (cuantos = 0) => {
    const tope = Date.now() + 15000;
    for (let quieto = 0; quieto < 3; quieto = s.volando || s.mandado.length < cuantos ? 0 : quieto + 1) { assert.ok(Date.now() < tope, `SUELO: no acaba (${s.mandado.join(' | ')})`); await pausa(15); }
  };
  const contesta = async (ruta, op = {}) => {
    const m = op.method || 'GET'; const b = op.body ? JSON.parse(op.body) : null;
    if (m === 'GET') return copia(/\/fotos$/.test(ruta) ? s.parte.fotos : s.parte);
    const que = ruta.replace('/admin/partes/7/tramos', ''); const t = s.parte.tiempo;
    s.mandado.push(`${m} ${que}${b && b.a ? ` ${b.de}-${b.a}` : ''}`);
    await pausa(s.tarda);
    if (que === '/parar') s.paros.push(b);
    if (s.puerta && (!s.soloCambios || m === 'PATCH')) await s.puerta;
    const f = typeof s.fallo === 'function' ? s.fallo(m) : s.fallo;
    if (f) throw f;
    if (m === 'PATCH') Object.assign(t.tramos.find((x) => `/${x.id}` === que), { inicioHora: b.de, finHora: b.a });
    else if (m === 'DELETE') t.tramos = t.tramos.filter((x) => `/${x.id}` !== que);
    else if (que === '/iniciar') t.tramos.push(corriendo());
    else if (que === '/parar') t.tramos = t.tramos.map((x) => (x.corriendo ? { ...x, corriendo: false, finHora: '10:00', duracionMin: 60 } : x));
    else t.tramos.push({ ...cerrado(9), minutos: b.minutos, inicio: null, fin: null, inicioHora: null, finHora: null });
    return copia({ tiempo: t });
  };
  return s;
}

/** `teclas` y `disco` son lo que queda en el móvil al cerrar YaQu. */
async function ficha(s, teclas = {}, disco = new IDBFactory()) {
  const b = montarAlmacen(RAIZ, { indexedDB: disco }); assert.equal(porQueEstariaCiego(b, RAIZ), null, 'SUELO'); const doc = b.ctx.document; const oye = {}; const avisos = [];
  b.ctx.localStorage = { get length() { return Object.keys(teclas).length; }, key: (i) => Object.keys(teclas)[i] ?? null, getItem: (k) => teclas[k] ?? null, setItem: (k, v) => { teclas[k] = String(v); }, removeItem: (k) => { delete teclas[k]; } };
  Object.assign(b.ctx, { appMerchantId: 1, appUserRole: 'admin', apiRequest: s.api, setInterval: () => 1, clearInterval() {}, showToast: (t) => { avisos.push(t); }, confirm: () => true, cuentaDeEsteMovil: () => '1:titular:admin' });
  doc.addEventListener = (t, fn) => { (oye[t] ||= []).push(fn); };
  doc.activeElement = doc.body; doc.visibilityState = 'visible';
  const c = b.mk('div'); doc.body.appendChild(c);
  const pads = [];
  const abrir = async () => { assert.notEqual(await b.ctx.renderParteDetailView(c, 7, { apiRequest: s.api, abrirPad: (p) => pads.push(p) }), false, 'SUELO: el parte se pinta'); await pausa(); };
  await abrir();
  const uno = (a, v) => { const x = con(c, a, v)[0]; assert.ok(x, `SUELO: no está ${a}`); return x; };
  const enElDocumento = (t) => { for (const fn of (oye[t] || []).slice()) fn({ type: t }); };
  const f = {
    b, c, disco, pads, abrir, uno, teclas, avisos, doc, enElDocumento,
    /** El cursor pasa de una casilla a otra (o a ninguna), como en el navegador. */
    irA(x, hacia = null) {
      const de = doc.activeElement;
      doc.activeElement = doc.body;
      if (de && de !== doc.body) {
        for (const fn of (de._oyentes.blur || []).slice()) fn.call(de, { type: 'blur', target: de, relatedTarget: hacia || x });
        const seccion = de.closest('[data-parte-tiempo]');
        if (seccion) seccion.disparar('focusout');
      }
      if (x) { doc.activeElement = x; x.disparar('focus'); }
    },
    async teclear(x, valores, cada) {
      if (doc.activeElement !== x) f.irA(x);
      for (const v of valores) {
        x.value = v; x.disparar('input');
        // Al completar la hora, dentro de la misma casilla el foco pasa a los minutos y `activeElement` es el <body> un instante (medido en Edge).
        doc.activeElement = doc.body; x.disparar('change'); doc.activeElement = x;
        await pausa(cada);
      }
    },
    /** Un toque de verdad: el dedo baja (la casilla pierde el cursor), pasa un rato y el clic cae en lo que siga ahí. */
    async tocar(x, apretado = 40) {
      enElDocumento('pointerdown'); f.irA(null);
      await pausa(apretado);
      enElDocumento('pointerup');
      if (!todos(c).includes(x)) return false;
      enElDocumento('click'); x.disparar('click');
      return true;
    },
    fin: (id = '1') => uno('data-tramo-ed-a', id),
    abrirElLapiz: (id = '1') => { uno('data-tramo-editar', id).disparar('click'); return f.fin(id); },
    abierto: (id = '1') => uno('data-tramo-editor', id).hidden !== true,
    salir: () => { doc.activeElement = doc.body; c.innerHTML = '<p>Otra pantalla</p>'; },
    paros: async () => (await b.ctx.leerParosPendientes()).paros,
    /** ¿Se abre el pad? Si no, por qué. */
    async intentarFirmar() { const n = pads.length; uno('data-parte-firmar').disparar('click'); await pausa(80); return pads.length > n; },
    corre: () => con(c, 'data-tramo-parar').length === 1,
    ocupado: () => { const x = con(c, 'data-tramo-parar')[0]; return !!x && x.disabled === true && attr(x, 'aria-busy') === 'true'; },
    dice: () => con(c, 'data-tramo-sin-subir').map((x) => x.textContent).join(''),
    aviso: () => con(c, 'data-tramo-aviso').map((x) => x.textContent).join(''),
    enElMovil: () => (teclas.yaqu_parte_escrito_7 ? JSON.parse(teclas.yaqu_parte_escrito_7).tiempos : null),
  };
  return f;
}

test('SCRUM-1762ce ① · la hora tecleada cifra a cifra llega entera, y con el cursor en la casilla no se cierra ni se repinta', async () => {
  for (const tarda of [20, 150, 250]) {
    const s = yaqu(); s.tarda = tarda; const f = await ficha(s);
    const casilla = f.abrirElLapiz();
    await f.teclear(casilla, CIFRAS, 130);
    assert.deepEqual([f.fin() === casilla, f.abierto(), casilla.value], [true, true, '11:45'], `🔴 con ${tarda} ms se cierra a media hora`);
    assert.deepEqual(s.mandado, [], '🔴 sale una hora a medias');
    f.irA(null); await s.acabe();
    assert.deepEqual([s.mandado, s.parte.tiempo.tramos[0].finHora], [['PATCH /1 08:00-11:45'], '11:45'], '🔴 en YaQu queda otra hora');
    assert.deepEqual([f.abierto(), f.fin().value, f.enElMovil(), f.aviso()], [false, '11:45', null, '']);
  }
});

test('SCRUM-1762ce ② · el selector del móvil puede no dejar la casilla: sale solo al dejar de tocarla, y la casilla sigue abierta', async () => {
  const s = yaqu(); const f = await ficha(s);
  const casilla = f.abrirElLapiz();
  await f.teclear(casilla, CIFRAS, 5);
  assert.deepEqual(f.enElMovil(), { 1: { de: '08:00', a: '11:45' } }, '🔴 si la app se cierra ahora se pierde');
  await s.acabe(1);
  assert.deepEqual([s.mandado, f.enElMovil()], [['PATCH /1 08:00-11:45'], null], '🔴 se queda sin guardar');
  assert.deepEqual([f.fin() === casilla, f.abierto()], [true, true], '🔴 se le cierra con el selector abierto');
  await f.teclear(casilla, ['12:15'], 5);
  f.irA(null); await s.acabe();
  assert.deepEqual([s.mandado.slice(1), f.fin().value, f.abierto()], [['PATCH /1 08:00-12:15'], '12:15', false]);
});

test('SCRUM-1762ce ③ · al dejar la app sale ya, sin decir nada a medias; y si no llega, al volver está en su casilla', async () => {
  const s = yaqu(); const teclas = {}; const f = await ficha(s, teclas);
  const casilla = f.abrirElLapiz();
  await f.teclear(casilla, ['07:00'], 5); // todavía antes que el inicio
  f.doc.visibilityState = 'hidden'; f.enElDocumento('visibilitychange'); await pausa();
  assert.deepEqual([s.mandado, f.aviso()], [[], '']);
  s.fallo = Object.assign(new Error('Failed to fetch'), { sinRed: true });
  await f.teclear(casilla, CIFRAS, 5);
  f.enElDocumento('visibilitychange'); await pausa();
  assert.deepEqual(s.mandado, ['PATCH /1 08:00-11:45'], '🔴 se cierra la app y no ha salido');
  s.fallo = null;
  const g = await ficha(s, teclas);
  assert.deepEqual([g.fin().value, g.abierto(), g.aviso()], ['11:45', true, NO_SE_GUARDO]);
});

const BOTONES = [
  ['data-tramo-empezar', undefined, 'POST /iniciar', () => [cerrado()]],
  ['data-tramo-parar', undefined, 'POST /parar', () => [cerrado(), corriendo()]],
  ['data-tramo-quitar', '1', 'DELETE /1', () => [cerrado()]],
  ['data-a-mano-anadir', undefined, 'POST ', () => [cerrado()]],
];
test('SCRUM-1762ce ④ · el botón pulsado con la hora recién escrita hace lo suyo, una vez y después del cambio', async () => {
  for (const [boton, valor, suyo, tramos] of BOTONES) for (const tarda of [5, 150]) {
    const s = yaqu(tramos()); s.tarda = tarda; const f = await ficha(s);
    f.uno('data-a-mano-h').value = '2';
    await f.teclear(f.abrirElLapiz(), CIFRAS, 5);
    const x = f.uno(boton, valor);
    assert.equal(await f.tocar(x), true, `🔴 ${boton}: se repinta entre apretar y soltar, y el toque cae en el vacío`);
    x.disparar('click'); // y otro toque seguido
    await s.acabe();
    assert.deepEqual(s.mandado, ['PATCH /1 08:00-11:45', suyo], `🔴 ${boton} con ${tarda} ms`);
    if (boton !== 'data-tramo-quitar') assert.deepEqual([f.fin().value, f.abierto(), f.aviso()], ['11:45', false, ''], 'y se ve lo que hay en YaQu');
    assert.equal(f.uno('data-a-mano-h').value, boton === 'data-a-mano-anadir' ? '' : '2', 'lo que estaba a medio añadir sigue, salvo si es lo que ha entrado');
  }
});

test('SCRUM-1762ce ⑤ · si el cambio no se guarda, el botón hace lo suyo igual, se dice y lo escrito sigue', async () => {
  for (const fallo of [no(500, 'internal'), no(400, 'tramo_hora_invalida')]) {
    const s = yaqu(); const f = await ficha(s);
    s.fallo = (m) => (m === 'PATCH' ? fallo : null);
    await f.teclear(f.abrirElLapiz(), CIFRAS, 5);
    await f.tocar(f.uno('data-tramo-empezar')); await s.acabe();
    assert.deepEqual(s.mandado, ['PATCH /1 08:00-11:45', 'POST /iniciar']);
    assert.ok(con(f.c, 'data-tramo-parar').length, 'SUELO: se ha repintado con el tiempo en marcha');
    assert.deepEqual([f.fin().value, f.abierto(), f.aviso()], ['11:45', true, NO_SE_GUARDO], '🔴 el repintado del botón se lleva lo escrito o el aviso');
  }
});

test('SCRUM-1762ce ⑥ · un cambio hecho con un botón en marcha espera su turno, y pasar a la otra casilla no manda la hora a medias', async () => {
  const s = yaqu(); const f = await ficha(s);
  let abrirLaPuerta; s.puerta = new Promise((ok) => { abrirLaPuerta = ok; });
  const casilla = f.abrirElLapiz();
  f.uno('data-tramo-empezar').disparar('click');
  await f.teclear(casilla, CIFRAS, 5); f.irA(null);
  assert.deepEqual(s.mandado, ['POST /iniciar'], '🔴 van a la vez');
  s.puerta = null; abrirLaPuerta(); await s.acabe();
  assert.deepEqual([s.mandado, f.fin().value, f.aviso()], [['POST /iniciar', 'PATCH /1 08:00-11:45'], '11:45', '']);
  // De 08:00–11:45 a 14:00–16:00: entre una casilla y otra el fin va antes que el inicio, y todavía no hay nada que decir.
  f.abrirElLapiz();
  const desde = f.uno('data-tramo-ed-de', '1');
  await f.teclear(desde, ['14:00'], 5);
  f.irA(f.fin()); await pausa();
  assert.deepEqual([s.mandado.length, f.aviso()], [2, '']);
  f.irA(null);
  assert.deepEqual([s.mandado.length, f.aviso()], [2, 'El fin es antes que el inicio'], 'al salir de las dos, sí');
  await f.teclear(f.fin(), ['16:00'], 5); f.irA(null); await s.acabe();
  assert.deepEqual([s.mandado.at(-1), s.mandado.length, f.aviso()], ['PATCH /1 14:00-16:00', 3, '']);
});

test('SCRUM-1762ce ⑦ · lo que se está escribiendo en «Añadir tiempo a mano» no se lo lleva la respuesta de otro cambio', async () => {
  const s = yaqu(); s.tarda = 60; const f = await ficha(s);
  f.uno('data-tramo-a-mano').open = true; f.uno('data-a-mano-modo', 'rango').checked = true;
  await f.teclear(f.abrirElLapiz(), CIFRAS, 5);
  const aMano = f.uno('data-a-mano-de');
  await f.teclear(aMano, ['09:00', '09:30'], 70); await s.acabe();
  assert.deepEqual([s.parte.tiempo.tramos[0].finHora, f.uno('data-a-mano-de') === aMano], ['11:45', true], '🔴 se le repinta con el cursor dentro');
  f.irA(null); await s.acabe();
  assert.notEqual(f.uno('data-a-mano-de'), aMano, 'SUELO: al salir sí se repinta');
  assert.deepEqual([f.uno('data-a-mano-de').value, f.uno('data-tramo-a-mano').open, f.uno('data-a-mano-modo', 'rango').checked, f.fin().value], ['09:30', true, true, '11:45']);
});

const hoyEnMadrid = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Madrid' }).format(new Date());
const PARADO = /^Parado a las \d\d:\d\d\. Se subirá cuando vuelva la conexión\.$/;
const sinRed = () => Object.assign(new Error('Failed to fetch'), { sinRed: true });
const enMarcha = (dia = hoyEnMadrid()) => ({ ...corriendo(), dia, inicio: new Date(Date.now() - 1800000).toISOString(), inicioPared: `${dia}T00:00` });
/** Un parte con un tiempo corriendo y otro cerrado. `cierra` deja sin contestar lo que diga: los cambios de hora o el paro. */
async function trabajando(tramos = [cerrado(), enMarcha()]) {
  const s = yaqu(tramos); s.parte.tiempo.hoy = hoyEnMadrid();
  const f = await ficha(s);
  let ok;
  return { s, f, cierra: (soloCambios) => { s.soloCambios = soloCambios; s.puerta = new Promise((r) => { ok = r; }); }, abre: () => { s.puerta = null; ok(); } };
}
const llegue = async (s, cuantos) => { const tope = Date.now() + 9000; while (s.mandado.length < cuantos && Date.now() < tope) await pausa(10); assert.equal(s.mandado.length, cuantos, 'SUELO: ha salido'); };

test('SCRUM-1762ce ⑧ · «Parar» con un cambio colgado queda en el móvil con la hora del toque, el botón se ve ocupado y sube detrás, una sola vez', async () => {
  for (const yaHabiaSalido of [false, true]) {
    const { s, f, cierra, abre } = await trabajando();
    cierra(true);
    await f.teclear(f.abrirElLapiz(), CIFRAS, 5);
    if (yaHabiaSalido) await llegue(s, 1);
    const toque = Date.now();
    await f.tocar(f.uno('data-tramo-parar'));
    await pausa(500);
    const [paro] = await f.paros();
    assert.ok(paro, '🔴 mientras espera no está en ningún sitio');
    assert.ok(paro.pulsadoEn >= toque && paro.pulsadoEn < toque + 1000, `🔴 la hora no es la del toque: ${paro.pulsadoEn - toque} ms`);
    assert.deepEqual([f.corre(), f.ocupado(), f.dice()], [true, true, ''], '🔴 aún no se sabe si ha parado');
    await f.b.ctx.drenarSiNoSeEstaDrenando(); // vuelve la red, o la pantalla, mientras espera
    assert.deepEqual(s.mandado, ['PATCH /1 08:00-11:45'], '🔴 el paro se adelanta al cambio');
    const espera = Date.now() - toque;
    abre(); await s.acabe(2);
    assert.deepEqual(s.mandado, ['PATCH /1 08:00-11:45', 'POST /parar']);
    assert.ok(s.paros[0].haceMs >= espera - 200, `🔴 dice que hace ${s.paros[0].haceMs} ms, y hace ${espera}`);
    assert.deepEqual([(await f.paros()).length, f.dice(), f.corre(), f.fin().value, f.aviso()], [0, '', false, '11:45', '']);
  }
});

test('SCRUM-1762ce ⑭ · con dos tiempos corregidos, «Parar» va detrás de los dos y no se queda nada esperando', async () => {
  const { s, f, cierra, abre } = await trabajando([cerrado(), cerrado(4), enMarcha()]);
  cierra(true);
  await f.teclear(f.abrirElLapiz('1'), CIFRAS, 5);
  await f.teclear(f.abrirElLapiz('4'), CIFRAS, 5);
  await f.tocar(f.uno('data-tramo-parar')); await pausa(60);
  abre(); await s.acabe(3);
  assert.deepEqual(s.mandado, ['PATCH /1 08:00-11:45', 'PATCH /4 08:00-11:45', 'POST /parar']);
  assert.deepEqual([f.fin('1').value, f.fin('4').value, f.corre(), f.aviso()], ['11:45', '11:45', false, '']);
});

test('SCRUM-1762ce ⑨ · si se cierra la página mientras «Parar» espera, al volver a abrir está parado a su hora, y sube', async () => {
  const { s, f, cierra } = await trabajando();
  cierra(true);
  await f.teclear(f.abrirElLapiz(), CIFRAS, 5);
  const toque = Date.now();
  await f.tocar(f.uno('data-tramo-parar'));
  await pausa(80); // y aquí se cierra: la página de antes no vuelve a mandar nada
  s.puerta = null; s.mandado.length = 0; s.volando = 0; // lo que tenía en marcha se muere con ella
  const g = await ficha(s, f.teclas, f.disco);
  await g.b.ctx.drenarSiNoSeEstaDrenando(); await s.acabe(1);
  assert.deepEqual(s.mandado, ['POST /parar'], '🔴 el paro se ha perdido');
  assert.ok(s.paros[0].haceMs >= 80 && s.paros[0].haceMs <= Date.now() - toque, 'cuenta desde el toque');
  assert.deepEqual([g.corre(), g.fin().value, g.aviso()], [false, '11:45', NO_SE_GUARDO], 'y la hora que no llegó sigue en su casilla');
});

test('SCRUM-1762ce ⑩ · la red falla casi un segundo después de «Parar»: el paro sigue en el móvil, se dice, deja firmar y sube al volver a abrir', async () => {
  for (const conCambio of [false, true]) {
    const { s, f } = await trabajando();
    s.tarda = 900; s.fallo = (m) => (m === 'POST' ? sinRed() : null);
    if (conCambio) await f.teclear(f.abrirElLapiz(), CIFRAS, 5);
    await f.tocar(f.uno('data-tramo-parar'));
    await pausa(600);
    assert.deepEqual([f.ocupado(), f.dice()], [true, ''], 'todavía no ha fallado nada');
    await s.acabe(1);
    assert.equal((await f.paros()).length, 1, '🔴 el paro se ha borrado del móvil');
    assert.match(f.dice(), PARADO);
    assert.equal(await f.intentarFirmar(), true, 'guardado tras un fallo de red, se puede firmar');
    s.tarda = 0; s.fallo = null; s.mandado.length = 0;
    const g = await ficha(s, f.teclas, f.disco);
    await g.b.ctx.drenarSiNoSeEstaDrenando(); await s.acabe(1);
    assert.deepEqual([s.mandado, (await g.paros()).length, g.corre()], [['POST /parar'], 0, false]);
  }
});

test('SCRUM-1762ce ⑪ · mientras «Parar» no tiene respuesta no se puede firmar, tampoco saliendo del parte y volviendo', async () => {
  for (const [fallo, saliendo] of [[null, false], [null, true], [sinRed(), true]]) {
    const { s, f, cierra, abre } = await trabajando();
    cierra(false);
    await f.tocar(f.uno('data-tramo-parar')); await llegue(s, 1);
    if (saliendo) { f.salir(); await f.abrir(); }
    assert.equal(await f.intentarFirmar(), false, '🔴 se firma con el tiempo en el aire');
    assert.deepEqual([f.corre(), f.ocupado(), f.dice()], [true, true, '']);
    f.uno('data-tramo-parar').disparar('click'); await pausa();
    assert.deepEqual(s.mandado, ['POST /parar'], 'ni se manda otra vez');
    s.fallo = fallo; abre(); await s.acabe();
    assert.deepEqual([f.corre(), PARADO.test(f.dice()), (await f.paros()).length], [false, !!fallo, fallo ? 1 : 0]);
    s.fallo = null;
    assert.equal(await f.intentarFirmar(), true, '🔴 parado, y no deja firmar');
  }
});

test('SCRUM-1762ce ⑮ · si YaQu rechaza el paro se dice en la ficha que se ve, el tiempo corre, y una firma que esperaba no sube', async () => {
  for (const saliendo of [false, true]) {
    const { s, f, cierra, abre } = await trabajando();
    const firmas = []; const api = s.api;
    f.b.ctx.apiRequest = async (ruta, op) => { if (/firmar/.test(ruta)) { firmas.push(s.parte.tiempo.tramos.some((t) => t.corriendo) ? 'corriendo' : 'parado'); return { ok: true }; } return api(ruta, op); };
    await f.b.ctx.encolarFirma(7, { firma: 'x' }, 'parte');
    cierra(false);
    await f.tocar(f.uno('data-tramo-parar')); await llegue(s, 1);
    if (saliendo) { f.salir(); await f.abrir(); }
    s.fallo = (m) => (m === 'POST' ? no(400, 'tramo_fin_en_el_futuro') : null);
    abre(); await s.acabe();
    assert.deepEqual([f.corre(), f.ocupado(), f.dice(), f.aviso()], [true, false, '', NO_SE_GUARDO], '🔴 no se sabe que sigue corriendo');
    assert.deepEqual((await f.paros()).map((p) => p.rechazado), ['tramo_fin_en_el_futuro']);
    assert.equal(await f.intentarFirmar(), false, 'corriendo no se firma');
    await f.b.ctx.drenarSiNoSeEstaDrenando(); await pausa(60);
    assert.deepEqual(firmas, [], '🔴 ha subido la firma con el tiempo corriendo, y ya no se puede parar');
    s.fallo = null;
    await f.tocar(f.uno('data-tramo-parar')); await s.acabe();
    const tope = Date.now() + 9000; while (!firmas.length && Date.now() < tope) await pausa(20);
    assert.deepEqual([firmas, (await f.paros()).length, f.corre()], [['parado'], 0, false], 'parado bien, sube');
  }
});

test('SCRUM-1762ce ⑯ · el tiempo de ayer pide su hora y no queda parado solo; con ella, falla la red y se conserva', async () => {
  const ayer = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Madrid' }).format(new Date(Date.now() - 86400000));
  // La ficha está abierta desde ayer: cree que hoy es ayer, y no hay casilla para la hora.
  const { s, f } = await trabajando([cerrado(), enMarcha(ayer)]);
  s.parte.tiempo.hoy = ayer; await f.abrir();
  assert.equal(con(f.c, 'data-tramo-fin').length, 0, 'SUELO');
  s.tarda = 900; s.fallo = sinRed();
  await f.tocar(f.uno('data-tramo-parar')); await s.acabe(1);
  assert.deepEqual([(await f.paros()).length, f.corre(), f.ocupado(), con(f.c, 'data-tramo-fin').length], [0, true, false, 1], 'sin su hora no se guarda nada');
  f.uno('data-tramo-fin').value = `${ayer}T18:00`;
  await f.tocar(f.uno('data-tramo-parar')); await s.acabe(2);
  assert.deepEqual([(await f.paros()).map((p) => p.fin), f.dice()], [[`${ayer}T18:00`], 'Parado a las 18:00. Se subirá cuando vuelva la conexión.']);
});

test('SCRUM-1762ce ⑰ · una firma hecha mientras «Parar» espera va detrás del paro y sube sola, aunque la cola esté con otras', async () => {
  for (const conOtras of [false, true]) {
    const { s, f, cierra, abre } = await trabajando();
    const orden = []; const api = s.api;
    let sueltaLaOtra; const otra = new Promise((r) => { sueltaLaOtra = r; });
    f.b.ctx.apiRequest = async (ruta, op) => {
      if (/partes\/99\/firmar/.test(ruta)) { await otra; return { ok: true }; }
      if (/firmar/.test(ruta)) { orden.push(`firma con ${s.paros.length} paro`); return { ok: true }; }
      return api(ruta, op);
    };
    cierra(true);
    await f.teclear(f.abrirElLapiz(), CIFRAS, 5);
    await f.tocar(f.uno('data-tramo-parar')); await pausa(60);
    await f.b.ctx.encolarFirma(7, { firma: 'x' }, 'parte');
    if (conOtras) await f.b.ctx.encolarFirma(99, { firma: 'x' }, 'parte');
    const pasada = f.b.ctx.drenarSiNoSeEstaDrenando();
    if (conOtras) await pausa(80); else await pasada;
    assert.deepEqual(orden, [], '🔴 la firma se adelanta al paro');
    abre(); await s.acabe(2); await pausa(60);
    if (conOtras) { assert.deepEqual(orden, [], 'SUELO: la cola sigue con la otra'); sueltaLaOtra(); }
    const tope = Date.now() + 2500; while (!orden.length && Date.now() < tope) await pausa(20);
    assert.deepEqual(orden, ['firma con 1 paro'], '🔴 se queda en la cola hasta el siguiente aviso de red');
  }
});

test('SCRUM-1762ce ⑱ · un botón que falla detrás de un cambio que entra lo dice, y el aviso no se lo lleva el repintado', async () => {
  for (const [boton, valor] of BOTONES) for (const conCambio of [false, true]) {
    const { s, f } = await trabajando(boton === 'data-tramo-parar' ? undefined : [cerrado()]);
    f.uno('data-a-mano-h').value = '2';
    s.tarda = 60; s.fallo = (m) => (m === 'PATCH' ? null : no(400, 'tramo_hora_invalida'));
    const casilla = f.abrirElLapiz();
    if (conCambio) await f.teclear(casilla, CIFRAS, 5);
    await f.tocar(f.uno(boton, valor)); await s.acabe(conCambio ? 2 : 1);
    assert.equal(f.aviso(), NO_SE_GUARDO, `🔴 ${boton} no hace nada y no lo dice`);
    if (!conCambio) continue;
    assert.equal(f.fin().value, '11:45');
    // Y otro cambio que entra después tampoco lo borra; el siguiente botón, sí.
    await f.teclear(f.abrirElLapiz(), ['11:50'], 5); f.irA(null); await s.acabe(3);
    assert.equal(f.aviso(), NO_SE_GUARDO);
    s.fallo = null;
    await f.tocar(f.uno('data-tramo-quitar', '1')); await s.acabe(4);
    assert.equal(f.aviso(), '');
  }
});

test('SCRUM-1762ce ⑫ · una hora que no se guardó y luego se borra no se manda: al salir se ve la que tiene YaQu', async () => {
  for (const viajando of [false, true]) {
    const s = yaqu(); const f = await ficha(s);
    const casilla = f.abrirElLapiz();
    let abrir; if (viajando) s.puerta = new Promise((ok) => { abrir = ok; });
    s.fallo = no(500, 'internal');
    await f.teclear(casilla, CIFRAS, 5);
    f.irA(null); if (!viajando) { await s.acabe(1); assert.equal(f.aviso(), NO_SE_GUARDO, 'SUELO'); } else await pausa();
    s.fallo = viajando ? s.fallo : null;
    await f.teclear(casilla, [''], 5);
    if (viajando) { abrir(); await s.acabe(); }
    const dicho = viajando ? NO_SE_GUARDO : ''; // si ya viajaba, puede haber entrado: se dice que no se sabe
    assert.deepEqual([casilla.value, f.enElMovil(), f.aviso()], ['', null, dicho]);
    s.fallo = null;
    f.irA(null); await s.acabe();
    assert.deepEqual([s.mandado, s.parte.tiempo.tramos[0].finHora], [['PATCH /1 08:00-11:45'], '10:00'], '🔴 se guarda una hora que ya no se veía');
    assert.deepEqual([f.fin().value, f.aviso()], ['10:00', dicho], '🔴 no se ve la que hay');
  }
});

test('SCRUM-1762ce ⑬ · el cambio que ya viaja no sale otra vez al dejar la casilla ni al pulsar un botón', async () => {
  for (const conBoton of [false, true]) {
    const s = yaqu(); const f = await ficha(s);
    let abrir; s.soloCambios = true; s.puerta = new Promise((ok) => { abrir = ok; });
    await f.teclear(f.abrirElLapiz(), CIFRAS, 5);
    const tope = Date.now() + 9000; while (!s.mandado.length && Date.now() < tope) await pausa(20);
    if (conBoton) await f.tocar(f.uno('data-tramo-empezar')); else f.irA(null);
    await pausa(60);
    s.puerta = null; abrir(); await s.acabe();
    assert.deepEqual(s.mandado, ['PATCH /1 08:00-11:45', ...(conBoton ? ['POST /iniciar'] : [])], '🔴 el mismo cambio, dos veces');
    assert.deepEqual([f.fin().value, f.aviso()], ['11:45', '']);
  }
});

export const MUTACIONES_QUE_ME_TUMBAN = [
  { fichero: 'public/dashboard/js/parteDetailView.js', de: "if (!conElCursor) mandarTiempo(id);", a: "mandarTiempo(id);", cae: 'SCRUM-1762ce ① · la hora tecleada cifra a cifra llega entera, y con el cursor en la casilla no se cierra ni se repinta' },
  { fichero: 'public/dashboard/js/parteDetailView.js', de: "if (!conElCursor) mandarTiempo(id);", a: "if (document.activeElement !== casilla) mandarTiempo(id);", cae: 'SCRUM-1762ce ① · la hora tecleada cifra a cifra llega entera, y con el cursor en la casilla no se cierra ni se repinta' },
  { fichero: 'public/dashboard/js/parteDetailView.js', de: "mandarTiempo(id); }, MANDAR_SIN_SALIR_MS);", a: "void 0; }, MANDAR_SIN_SALIR_MS);", cae: 'SCRUM-1762ce ② · el selector del móvil puede no dejar la casilla: sale solo al dejar de tocarla, y la casilla sigue abierta' },
  { fichero: 'public/dashboard/js/parteDetailView.js', de: " || !!casillaDeTiempoEnUso(v.seccion);", a: ";", cae: 'SCRUM-1762ce ② · el selector del móvil puede no dejar la casilla: sale solo al dejar de tocarla, y la casilla sigue abierta' },
  { fichero: 'public/dashboard/js/parteDetailView.js', de: "if (igual(escrito.tiempos[id], c)) olvidarTiempo(id);", a: "", cae: 'SCRUM-1762ce ② · el selector del móvil puede no dejar la casilla: sale solo al dejar de tocarla, y la casilla sigue abierta' },
  { fichero: 'public/dashboard/js/parteDetailView.js', de: "if (document.visibilityState === 'hidden') salir();", a: "", cae: 'SCRUM-1762ce ③ · al dejar la app sale ya, sin decir nada a medias; y si no llega, al volver está en su casilla' },
  { fichero: 'public/dashboard/js/parteDetailView.js', de: "if (callado) return marcha.mandando;", a: "", cae: 'SCRUM-1762ce ③ · al dejar la app sale ya, sin decir nada a medias; y si no llega, al volver está en su casilla' },
  { fichero: 'public/dashboard/js/parteDetailView.js', de: "      copiarLoEscrito(parteId, escrito);\n      var suyo = marcha", a: "      var suyo = marcha", cae: 'SCRUM-1762ce ③ · al dejar la app sale ya, sin decir nada a medias; y si no llega, al volver está en su casilla' },
  { fichero: 'public/dashboard/js/parteDetailView.js', de: "return DEDO_PUESTO || v.marcha", a: "return v.marcha", cae: 'SCRUM-1762ce ④ · el botón pulsado con la hora recién escrita hace lo suyo, una vez y después del cambio' },
  { fichero: 'public/dashboard/js/parteDetailView.js', de: "if (ocupado) return false;   // dos toques seguidos son UN gesto\n", a: "if (marcha.mandando) return false;\n", cae: 'SCRUM-1762ce ④ · el botón pulsado con la hora recién escrita hace lo suyo, una vez y después del cambio' },
  { fichero: 'public/dashboard/js/parteDetailView.js', de: "if (v && v.aMano.entro === JSON.stringify(aMano)) {", a: "if (false) {", cae: 'SCRUM-1762ce ④ · el botón pulsado con la hora recién escrita hace lo suyo, una vez y después del cambio' },
  { fichero: 'public/dashboard/js/parteDetailView.js', de: "if (esElUltimo && !escrito.tiempos[id] && porQueNo) v.rechazado", a: "if (false) v.rechazado", cae: 'SCRUM-1762ce ⑤ · si el cambio no se guarda, el botón hace lo suyo igual, se dice y lo escrito sigue' },
  { fichero: 'public/dashboard/js/parteDetailView.js', de: "if (!marcha.porMandar[id] && marcha.viajando !== id) loQueHayQueDecir", a: "if (false) loQueHayQueDecir", cae: 'SCRUM-1762ce ⑤ · si el cambio no se guarda, el botón hace lo suyo igual, se dice y lo escrito sigue' },
  { fichero: 'public/dashboard/js/parteDetailView.js', de: "if (marcha.mandando || (ocupado && !marcha.esperando) ||", a: "if (marcha.mandando ||", cae: 'SCRUM-1762ce ⑥ · un cambio hecho con un botón en marcha espera su turno, y pasar a la otra casilla no manda la hora a medias' },
  { fichero: 'public/dashboard/js/parteDetailView.js', de: "      ocupado = false;\n      mandarLoListo();\n", a: "      ocupado = false;\n", cae: 'SCRUM-1762ce ⑥ · un cambio hecho con un botón en marcha espera su turno, y pasar a la otra casilla no manda la hora a medias' },
  { fichero: 'public/dashboard/js/parteDetailView.js', de: "if (aSuPareja && (marcha.porMandar[id]", a: "if (false && (marcha.porMandar[id]", cae: 'SCRUM-1762ce ⑥ · un cambio hecho con un botón en marcha espera su turno, y pasar a la otra casilla no manda la hora a medias' },
  { fichero: 'public/dashboard/js/parteDetailView.js', de: "    if (nueva) ponerLoDeAMano(nueva, aMano);\n", a: "", cae: 'SCRUM-1762ce ⑦ · lo que se está escribiendo en «Añadir tiempo a mano» no se lo lleva la respuesta de otro cambio' },
  { fichero: 'public/dashboard/js/parteDetailView.js', de: "if (escrito.tiempos[id]) { olvidarTiempo(id); if (!Object", a: "if (marcha.porMandar[id]) { olvidarTiempo(id); if (!Object", cae: 'SCRUM-1762ce ⑫ · una hora que no se guardó y luego se borra no se manda: al salir se ve la que tiene YaQu' },
  { fichero: 'public/dashboard/js/parteDetailView.js', de: "if (!loQueSeVe()) { ponerLoDeYaqu(); return; }", a: "", cae: 'SCRUM-1762ce ⑫ · una hora que no se guardó y luego se borra no se manda: al salir se ve la que tiene YaQu' },
  { fichero: 'public/dashboard/js/parteDetailView.js', de: "if (marcha.viajando === id && igual(marcha.loQueViaja, c)) {", a: "if (false) {", cae: 'SCRUM-1762ce ⑬ · el cambio que ya viaja no sale otra vez al dejar la casilla ni al pulsar un botón' },
  { fichero: 'public/dashboard/js/colaDeFirmas.js', de: "  if (antes) await antes;\n", a: "", cae: 'SCRUM-1762ce ⑧ · «Parar» con un cambio colgado queda en el móvil con la hora del toque, el botón se ve ocupado y sube detrás, una sola vez' },
  { fichero: 'public/dashboard/js/colaDeFirmas.js', de: "pedir, { antes } = {}) {\n", a: "pedir, { antes } = {}) {\n  if (antes) await antes;\n", cae: 'SCRUM-1762ce ⑧ · «Parar» con un cambio colgado queda en el móvil con la hora del toque, el botón se ve ocupado y sube detrás, una sola vez' },
  { fichero: 'public/dashboard/js/colaDeFirmas.js', de: "if (!suya.sale) { apuntarElCorte(true); continue; }", a: "if (!suya.sale) { await intentarElParo(paro, window.apiRequest); continue; }", cae: 'SCRUM-1762ce ⑧ · «Parar» con un cambio colgado queda en el móvil con la hora del toque, el botón se ve ocupado y sube detrás, una sola vez' },
  { fichero: 'public/dashboard/js/colaDeFirmas.js', de: "    await window.guardarParoPendiente(rechazado);\n", a: "    await olvidarElParo(guardado.paro.clave);\n", cae: 'SCRUM-1762ce ⑮ · si YaQu rechaza el paro se dice en la ficha que se ve, el tiempo corre, y una firma que esperaba no sube' },
  { fichero: 'public/dashboard/js/colaDeFirmas.js', de: "  if (marcha.saltado) esperarDrenadosEnVuelo().then(() => drenarSiNoSeEstaDrenando());\n", a: "", cae: 'SCRUM-1762ce ⑰ · una firma hecha mientras «Parar» espera va detrás del paro y sube sola, aunque la cola esté con otras' },
  { fichero: 'public/dashboard/js/colaDeFirmas.js', de: "  if (marcha.saltado) esperarDrenadosEnVuelo().then(() => drenarSiNoSeEstaDrenando());\n", a: "  if (marcha.saltado) drenarSiNoSeEstaDrenando();\n", cae: 'SCRUM-1762ce ⑰ · una firma hecha mientras «Parar» espera va detrás del paro y sube sola, aunque la cola esté con otras' },
  { fichero: 'public/dashboard/js/parteDetailView.js', de: "      boton.disabled = marcha.parando;\n", a: "", cae: 'SCRUM-1762ce ⑧ · «Parar» con un cambio colgado queda en el móvil con la hora del toque, el botón se ve ocupado y sube detrás, una sola vez' },
  { fichero: 'public/dashboard/js/parteDetailView.js', de: "      marcha.parando = true;\n", a: "      marcha.parando = true;\n      if (antes) await antes;\n", cae: 'SCRUM-1762ce ⑨ · si se cierra la página mientras «Parar» espera, al volver a abrir está parado a su hora, y sube' },
  { fichero: 'public/dashboard/js/parteDetailView.js', de: "          parte.paroPendiente = r.pendiente;\n", a: "", cae: 'SCRUM-1762ce ⑩ · la red falla casi un segundo después de «Parar»: el paro sigue en el móvil, se dice, deja firmar y sube al volver a abrir' },
  { fichero: 'public/dashboard/js/parteDetailView.js', de: "if (parando) continue; if (paros", a: "if (paros", cae: 'SCRUM-1762ce ⑪ · mientras «Parar» no tiene respuesta no se puede firmar, tampoco saliendo del parte y volviendo' },
  { fichero: 'public/dashboard/js/parteDetailView.js', de: "      if (marcha.parando) ponerElBotonDeParar();\n", a: "", cae: 'SCRUM-1762ce ⑪ · mientras «Parar» no tiene respuesta no se puede firmar, tampoco saliendo del parte y volviendo' },
  { fichero: 'public/dashboard/js/parteDetailView.js', de: "if (otro && String(otro.id) === String(parte.id)) parte = otro;", a: "", cae: 'SCRUM-1762ce ⑪ · mientras «Parar» no tiene respuesta no se puede firmar, tampoco saliendo del parte y volviendo' },
  { fichero: 'public/dashboard/js/parteDetailView.js', de: "if (ocupado || marcha.parando) return;", a: "if (ocupado) return;", cae: 'SCRUM-1762ce ⑪ · mientras «Parar» no tiene respuesta no se puede firmar, tampoco saliendo del parte y volviendo' },
  { fichero: 'public/dashboard/js/parteDetailView.js', de: "    if (!loQueHayQueDecir) loQueHayQueDecir = marcha.delBoton;\n", a: "", cae: 'SCRUM-1762ce ⑱ · un botón que falla detrás de un cambio que entra lo dice, y el aviso no se lo lleva el repintado' },
];
