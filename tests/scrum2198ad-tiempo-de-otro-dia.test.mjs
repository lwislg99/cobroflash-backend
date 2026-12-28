// SCRUM-2198ad · APUNTAR EN EL PARTE TIEMPO DE OTRO DÍA, y «Parar» junto al aviso de las firmas.
//
// El servidor es el de 2198u: `dia` y `claveEnvio`. Lo de otro día solo sale con los mantenimientos encendidos; apagado, sale lo mismo que antes.
// «Parar» junto al aviso es para todas las empresas. Lo que se ve a 390 y a 1280 está medido en docs/master/SCRUM-2198.md: esto no pinta píxeles.
import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { cargarDashboard, todos } from './_banco-vistas.mjs';
import { claveDeEnvioValida, leerDiaDelTiempo } from '../dist/modules/jobs/domain/parteTramos.js';

const RAIZ = path.resolve(import.meta.dirname, '..');

export const MUTACIONES_QUE_ME_TUMBAN = [
  { fichero: 'public/dashboard/js/parteDetailView.js', de: "function hayOtroDia() { return window.appMantenimientosEncendidos === true; }", a: "function hayOtroDia() { return true; }", cae: "① apagado" },
  { fichero: 'public/dashboard/js/parteDetailView.js', de: "if (hayOtroDia() && e && (e.code === 'tramo_dia_invalido'", a: "if (e && (e.code === 'tramo_dia_invalido'", cae: "① apagado" },
  { fichero: 'public/dashboard/js/parteDetailView.js', de: "for (var i = 1; i <= 7; i++) {\n      var dia", a: "for (var i = 1; i <= 8; i++) {\n      var dia", cae: "② encendido" },
  { fichero: 'public/dashboard/js/parteDetailView.js', de: "(i === 1 ? nombreDelDia(dia, hoy) + ' · ' : '') + nombreDelDia(dia, dia)", a: "nombreDelDia(dia, hoy)", cae: "② encendido" },
  { fichero: 'public/dashboard/js/parteDetailView.js', de: "dia = (de('[data-a-mano-dia]') || {}).value || undefined;", a: "dia = undefined;", cae: "③ el tiempo va" },
  { fichero: 'public/dashboard/js/parteDetailView.js', de: "'<option value=\"\">' + esc(TEXTOS.tramosHoy)", a: "'<option value=\"' + hoy + '\">' + esc(TEXTOS.tramosHoy)", cae: "② encendido" },
  { fichero: 'public/dashboard/js/parteDetailView.js', de: "clave: claveDeUnTiempo() }", a: "clave: 'siempre-la-misma' }", cae: "④ cada tiempo" },
  { fichero: 'public/dashboard/js/parteDetailView.js', de: "return 't-' + Date.now()", a: "return 't.' + Date.now()", cae: "④ cada tiempo" },
  { fichero: 'public/dashboard/js/parteDetailView.js', de: "if (!envio || envio.que !== que) envio =", a: "envio =", cae: "⑤ el reintento" },
  { fichero: 'public/dashboard/js/parteDetailView.js', de: "if (!envio || envio.que !== que) envio =", a: "if (!envio) envio =", cae: "⑤ el reintento" },
  { fichero: 'public/dashboard/js/parteDetailView.js', de: "if (e && (e.status === 400 || e.status === 409)) envio = null;", a: "envio = null;", cae: "⑤ el reintento" },
  { fichero: 'public/dashboard/js/parteDetailView.js', de: "if (e && (e.status === 400 || e.status === 409)) envio = null;", a: "", cae: "⑥ lo que YaQu" },
  { fichero: 'public/dashboard/js/parteDetailView.js', de: "e.code === 'tramo_dia_invalido' ? TEXTOS.aManoDiaNoVale : TEXTOS.aManoHoraNoVale", a: "TEXTOS.aManoHoraNoVale", cae: "⑥ lo que YaQu" },
  { fichero: 'public/dashboard/js/parteDetailView.js', de: "if (texto === TEXTOS.pararAntesDeFirmar) ponerPararJuntoAlAviso(contenedor, aviso, seQuiereFirmarEn);", a: "", cae: "⑧ con el tiempo" },
  { fichero: 'public/dashboard/js/parteDetailView.js', de: "        seQuiereFirmarEn = par[0];\n", a: "", cae: "⑧ con el tiempo" },
  { fichero: 'public/dashboard/js/parteDetailView.js', de: "if (elParar && elParar.remove) elParar.remove();", a: "", cae: "⑧ con el tiempo" },
  { fichero: 'public/dashboard/js/parteDetailView.js', de: "if (!elTiempoImpideFirmar(parte)) quitarPararJuntoAlAviso(contenedor);", a: "", cae: "⑧ con el tiempo" },
  { fichero: 'public/dashboard/js/parteDetailView.js', de: "if (aviso && aviso.textContent === TEXTOS.pararAntesDeFirmar) aviso.remove();", a: "", cae: "⑧ con el tiempo" },
  { fichero: 'public/dashboard/js/parteDetailView.js', de: "traerALaVista(hueco, 'center');", a: "", cae: "⑨ si no se puede" },
  { fichero: 'public/dashboard/js/parteDetailView.js', de: "behavior: quieto ? 'instant' : 'smooth' });\n  }\n\n  /**\n   * SCRUM-2198ad", a: "behavior: 'smooth' });\n  }\n\n  /**\n   * SCRUM-2198ad", cae: "⑨ si no se puede" },
  { fichero: 'public/dashboard/js/parteDetailView.js', de: "var deAbajo = texto && hueco && contenedor.querySelector('[data-parar-para-firmar][data-pulsado]');", a: "var deAbajo = texto && hueco && contenedor.querySelector('[data-parar-para-firmar]');", cae: "⑨ si no se puede" },
  { fichero: 'public/dashboard/js/parteDetailView.js', de: "      elDeSiempre.click();\n", a: "      void 0;\n", cae: "⑩ si el tiempo" },
  { fichero: 'public/dashboard/js/parteDetailView.js', de: "      ocupado = true;\n      try {\n        // Con un paro", a: "      try {\n        // Con un paro", cae: "⑦ dos toques" },
];

const NO_SE_GUARDO = 'No se ha podido guardar el cambio — vuelve a intentarlo';
const PARA_ANTES = 'Para el tiempo antes de firmar';
const HOY = '2026-12-28';
const copia = (x) => JSON.parse(JSON.stringify(x));
const attr = (n, a) => (n && n.getAttribute ? n.getAttribute(a) : null);
const con = (c, a, v) => todos(c).filter((x) => attr(x, a) !== null && (v === undefined || attr(x, a) === v));
const pausa = (ms = 20) => new Promise((r) => setTimeout(r, ms));
const no = (status, code, data = {}) => Object.assign(new Error(`API ${status}`), { status, code, data });
const sinRed = () => Object.assign(new Error('Failed to fetch'), { sinRed: true });
const perdida = () => Object.assign(new Error('vencida'), { incierto: true });
const rato = (id, dia, minutos) => ({ id, inicio: null, fin: null, minutos, origen: 'manual', dia, corriendo: false, duracionMin: minutos });
const corriendo = (dia = HOY) => ({ id: 3, inicio: `${dia}T08:00:00.000Z`, fin: null, minutos: null, origen: 'fichaje', dia, inicioHora: '09:00', finHora: null, inicioPared: `${dia}T09:00`, corriendo: true, duracionMin: null });
const vista = (tramos) => ({ hoy: HOY, zona: 'Europe/Madrid', totalCerradosMin: tramos.reduce((n, t) => n + (t.duracionMin || 0), 0), tramos });

function servidor(tramos = [], mas = {}) {
  const s = { mandado: [], claves: new Map(), alMandar: null, parte: {
    id: 7, numero: 'PT-7', clienteNombre: 'Cliente', jobId: 70, fecha: '2026-12-28T08:00:00.000Z', obra: 'Obra', referencia: '', entrada: '08:00', salida: '', tecnicos: [], tipo: null, notas: '',
    lineas: [{ id: 'a', bloque: 'mano_obra', unds: 2, descripcion: 'Revisar' }], queHayQueHacerPropio: [], fotos: [], tiempo: vista(tramos), estado: 'borrador',
    firmoElCliente: false, firmoElTecnico: false, puedeEditarContenido: { ok: true, motivo: null }, puedeEditarPrecios: { ok: true, motivo: null }, ...mas } };
  const apuntar = (b) => {
    if (b.claveEnvio && s.claves.has(b.claveEnvio)) { if (s.claves.get(b.claveEnvio) !== JSON.stringify([b.dia, b.minutos, b.de, b.a])) throw no(409, 'tramo_clave_repetida'); return; }
    if (b.claveEnvio) s.claves.set(b.claveEnvio, JSON.stringify([b.dia, b.minutos, b.de, b.a]));
    s.parte.tiempo = vista([...s.parte.tiempo.tramos, rato(100 + s.parte.tiempo.tramos.length, b.dia || HOY, b.minutos || 60)]);
  };
  s.api = async (ruta, op = {}) => {
    const m = op.method || 'GET'; const b = op.body ? JSON.parse(op.body) : null;
    if (m === 'GET') return copia(/\/fotos$/.test(ruta) ? [] : s.parte);
    const hacer = () => { if (/\/tramos$/.test(ruta)) { apuntar(b); return { tiempo: copia(s.parte.tiempo) }; } if (/\/parar$/.test(ruta)) { s.parte.tiempo = vista([rato(3, HOY, 45)]); return { tiempo: copia(s.parte.tiempo) }; } return copia(s.parte); };
    s.mandado.push([`${m} ${ruta.replace('/admin/partes/7', '')}`, b]);
    if (s.alMandar) { const r = await s.alMandar(hacer); if (r !== undefined) return r; }
    return hacer();
  };
  s.tramos = () => s.parte.tiempo.tramos.map((t) => `${t.dia} ${t.duracionMin}`);
  return s;
}
async function abrir(s, { encendido = true, quieto = false, sinCrypto = false } = {}) {
  const b = cargarDashboard(RAIZ); const teclas = {};
  b.ctx.localStorage = { get length() { return Object.keys(teclas).length; }, key: (i) => Object.keys(teclas)[i] ?? null, getItem: (k) => teclas[k] ?? null, setItem: (k, v) => { teclas[k] = String(v); }, removeItem: (k) => { delete teclas[k]; } };
  Object.assign(b.ctx, { appMerchantId: 1, appUserRole: 'tecnico', appMantenimientosEncendidos: encendido, setInterval: () => 1, clearInterval() {} });
  if (sinCrypto) b.ctx.crypto = undefined; else b.ctx.crypto = globalThis.crypto;
  b.ctx.cuentaDeEsteMovil = () => '1:titular:admin'; b.ctx.confirm = () => true;
  b.ctx.matchMedia = () => ({ matches: quieto, addEventListener() {} });
  const c = b.mk('div'); b.ctx.document.body.appendChild(c); const pads = [];
  await b.ctx.renderParteDetailView(c, 7, { apiRequest: s.api, abrirPad: (p) => pads.push(p), firmar: async () => ({}) }); await pausa();
  const uno = (a, v) => con(c, a, v)[0];
  return {
    b, c, pads, uno,
    pulsar: async (a, v) => { uno(a, v).disparar('click'); await pausa(60); },
    apuntar: async (h, dia) => { uno('data-a-mano-h').value = String(h); if (dia !== undefined) uno('data-a-mano-dia').value = dia; uno('data-a-mano-anadir').disparar('click'); await pausa(60); },
    dias: () => con(c, 'data-a-mano-dia').flatMap((x) => todos(x)).filter((x) => x.tagName === 'OPTION').map((x) => [attr(x, 'value'), x.textContent]),
    deTiempo: () => con(c, 'data-tramo-aviso').map((x) => x.textContent).join(''),
    avisos: () => con(c, 'data-parte-firma-rechazada').map((x) => x.textContent),
    abajo: () => con(c, 'data-parar-para-firmar'),
  };
}
const cuerpos = (s) => s.mandado.map(([, b]) => b);

test('2198ad ① apagado, ni el día ni la clave: se ve y se manda lo de siempre', async () => {
  const s = servidor(); const f = await abrir(s, { encendido: false });
  assert.deepEqual(f.dias(), []);
  assert.equal(con(f.c, 'data-tramo-a-mano')[0].className, 'parte-a-mano');
  await f.apuntar(1);
  assert.deepEqual(s.mandado, [['POST /tramos', { minutos: 60 }]]);
  s.alMandar = () => { throw no(400, 'tramo_hora_invalida'); }; await f.apuntar(1);
  assert.equal(f.deTiempo(), NO_SE_GUARDO, '🔴 una empresa con los mantenimientos apagados ve un texto sin firmar');
});

test('2198ad ② encendido, se elige de hoy a siete días atrás, y todos los que se ofrecen los admite YaQu', async () => {
  const f = await abrir(servidor());
  const dias = f.dias();
  assert.deepEqual(dias.map((d) => d[0]), ['', '2026-12-27', '2026-12-26', '2026-12-25', '2026-12-24', '2026-12-23', '2026-12-22', '2026-12-21']);
  assert.equal(dias[0][1], 'Hoy');
  assert.match(dias[1][1], /^Ayer · dom.* 27 dic$/, '🔴 «Ayer» sin fecha: con la ficha abierta desde ayer es otro día');
  assert.match(dias[2][1], /^sáb.* 26 dic$/);
  for (const [d] of dias.slice(1)) assert.equal(leerDiaDelTiempo(d, HOY), d);
  // En el cambio de mes y de hora no se salta ni se repite ninguno.
  const s = servidor(); s.parte.tiempo.hoy = '2027-04-01';
  assert.deepEqual((await abrir(s)).dias().slice(1).map((d) => d[0]), ['2027-03-31', '2027-03-30', '2027-03-29', '2027-03-28', '2027-03-27', '2027-03-26', '2027-03-25']);
  // Firmado, nada que apuntar.
  const g = await abrir(servidor([rato(1, HOY, 30)], { estado: 'firmado', puedeEditarContenido: { ok: false, motivo: 'firmado' } }));
  assert.deepEqual([g.dias(), con(g.c, 'data-tramo-a-mano').length], [[], 0]);
});

test('2198ad ③ el tiempo va a su día, y el de hoy sin día: cuál es hoy lo sabe YaQu', async () => {
  const s = servidor(); const f = await abrir(s);
  await f.apuntar(2, '2026-12-25'); await f.apuntar(1);
  assert.deepEqual(s.tramos(), ['2026-12-25 120', '2026-12-28 60']);
  assert.deepEqual([cuerpos(s)[0].dia, 'dia' in cuerpos(s)[1]], ['2026-12-25', false]);
  f.uno('data-a-mano-modo', 'rango').checked = true; f.uno('data-a-mano-modo', 'rato').checked = false;
  f.uno('data-a-mano-de').value = '09:00'; f.uno('data-a-mano-a').value = '11:00'; f.uno('data-a-mano-dia').value = '2026-12-26';
  await f.pulsar('data-a-mano-anadir');
  const { claveEnvio, ...sinClave } = cuerpos(s)[2];
  assert.deepEqual(sinClave, { de: '09:00', a: '11:00', dia: '2026-12-26' });
});

test('2198ad ④ cada tiempo lleva una clave nueva, aunque diga lo mismo, y YaQu la admite', async () => {
  for (const sinCrypto of [false, true]) {
    const s = servidor(); const f = await abrir(s, { sinCrypto });
    for (let i = 0; i < 3; i += 1) await f.apuntar(1, '2026-12-27');
    const claves = cuerpos(s).map((b) => b.claveEnvio);
    assert.equal(new Set(claves).size, 3);
    assert.ok(claves.every(claveDeEnvioValida), `🔴 YaQu no admite ${claves}`);
    assert.equal(s.tramos().length, 3, '🔴 dos tiempos iguales de verdad cuentan como uno');
  }
});

test('2198ad ⑤ el reintento del mismo lleva la misma clave: no se apunta dos veces', async () => {
  for (const fallo of [perdida(), sinRed(), no(503, 'tiempo_agotado')]) {
    const s = servidor(); const f = await abrir(s);
    s.alMandar = (hacer) => { s.alMandar = null; hacer(); throw fallo; };
    await f.apuntar(2, '2026-12-27');
    assert.equal(f.deTiempo(), NO_SE_GUARDO);
    assert.deepEqual([f.uno('data-a-mano-h').value, f.uno('data-a-mano-dia').value], ['2', '2026-12-27'], 'lo escrito sigue ahí');
    await f.pulsar('data-a-mano-anadir');
    assert.equal(cuerpos(s)[0].claveEnvio, cuerpos(s)[1].claveEnvio);
    assert.deepEqual(s.tramos(), ['2026-12-27 120'], '🔴 apuntado dos veces');
    await f.apuntar(2, '2026-12-27');
    assert.equal(s.tramos().length, 2, 'y el siguiente ya es otro');
  }
  // Si se cambia lo escrito o el día, es otro tiempo: con la clave de antes, YaQu diría que no.
  const s = servidor(); const f = await abrir(s);
  s.alMandar = () => { throw sinRed(); };
  await f.apuntar(2, '2026-12-27'); await f.apuntar(3, '2026-12-27'); await f.apuntar(3, '2026-12-26');
  assert.equal(new Set(cuerpos(s).map((b) => b.claveEnvio)).size, 3);
});

test('2198ad ⑥ lo que YaQu no admite se dice con su frase, y el siguiente estrena clave', async () => {
  const T = (await abrir(servidor())).b.ctx.PARTE_TEXTOS;
  assert.ok(T.aManoDiaNoVale && T.aManoHoraNoVale, '🔴 CIEGO: no se leen los textos');
  for (const [fallo, dice] of [
    [no(400, 'tramo_dia_invalido'), T.aManoDiaNoVale], [no(400, 'tramo_hora_invalida'), T.aManoHoraNoVale], [no(409, 'parte_locked', { message: 'El parte está firmado.' }), 'El parte está firmado.'],
    [no(409, 'tramo_clave_repetida'), NO_SE_GUARDO], [no(400, 'tramo_clave_invalida'), NO_SE_GUARDO],
  ]) {
    const s = servidor(); const f = await abrir(s); s.alMandar = () => { s.alMandar = null; throw fallo; };
    await f.apuntar(1, '2026-12-27');
    assert.equal(f.deTiempo(), dice);
    await f.pulsar('data-a-mano-anadir');
    assert.notEqual(cuerpos(s)[0].claveEnvio, cuerpos(s)[1].claveEnvio);
    assert.equal(s.tramos().length, 1);
  }
});

test('2198ad ⑦ dos toques seguidos en «Añadir» son uno', async () => {
  const s = servidor(); const f = await abrir(s);
  f.uno('data-a-mano-h').value = '1'; const b = f.uno('data-a-mano-anadir');
  b.disparar('click'); b.disparar('click'); await pausa(60);
  assert.equal(s.tramos().length, 1);
  assert.equal(cuerpos(s).length, 1, 'y se manda una sola vez');
});

test('2198ad ⑧ con el tiempo corriendo, «Parar» sale junto al aviso; al pararlo se van los dos y se puede firmar', async () => {
  for (const cual of ['', '-tecnico']) {
    const s = servidor([corriendo()]); const f = await abrir(s, { encendido: false });
    assert.equal(f.abajo().length, 0);
    await f.pulsar(`data-parte-firmar${cual}`); await f.pulsar(`data-parte-firmar${cual}`);
    assert.deepEqual([f.avisos(), f.abajo().map((x) => x.textContent), f.pads.length], [[PARA_ANTES], ['Parar'], 0]);
    const padre = f.abajo()[0].parentNode; const hijos = todos(padre);
    assert.equal(hijos[hijos.indexOf(con(f.c, 'data-parte-firma-rechazada')[0]) + 1], f.abajo()[0], '🔴 no va justo debajo del aviso');
    const conFoco = []; f.uno(`data-parte-firmar${cual}`).focus = () => conFoco.push(cual);
    await f.pulsar('data-parar-para-firmar');
    assert.deepEqual(s.mandado.map((x) => x[0]), ['POST /tramos/parar']);
    assert.deepEqual([f.avisos(), f.abajo().length, conFoco], [[], 0, [cual]]);
    await f.pulsar(`data-parte-firmar${cual}`);
    assert.equal(f.pads.length, 1);
  }
  // Parado con el de siempre, el aviso tampoco se queda diciendo que pares.
  const s = servidor([corriendo()]); const f = await abrir(s);
  await f.pulsar('data-parte-firmar'); await f.pulsar('data-tramo-parar');
  assert.deepEqual([f.avisos(), f.abajo().length], [[], 0]);
});

test('2198ad ⑨ si no se puede parar se trae a la vista lo que se dice; con el movimiento reducido, de golpe', async () => {
  for (const [quieto, como] of [[false, 'smooth'], [true, 'instant']]) {
    const s = servidor([corriendo()]); const f = await abrir(s, { quieto });
    const vistas = [];
    f.uno('data-tramo-aviso').scrollIntoView = (o) => vistas.push([o.block, o.behavior]);
    await f.pulsar('data-parte-firmar');
    s.alMandar = () => { throw no(503, 'tiempo_agotado'); };
    await f.pulsar('data-parar-para-firmar');
    assert.deepEqual([f.deTiempo(), vistas, f.abajo().length, f.avisos()], [NO_SE_GUARDO, [['center', como]], 1, [PARA_ANTES]]);
    // Un fallo de otra cosa no mueve la página.
    await f.apuntar(1);
    assert.equal(vistas.length, 1);
  }
});

test('2198ad ⑩ si el tiempo es de otro día, «Parar» lleva a su hora real y no para a ciegas', async () => {
  const s = servidor([corriendo('2026-12-27')]); const f = await abrir(s);
  await f.pulsar('data-parte-firmar');
  let foco = 0; f.uno('data-tramo-fin').focus = () => { foco += 1; };
  await f.pulsar('data-parar-para-firmar');
  assert.deepEqual([foco, s.mandado.length, f.abajo().length], [1, 0, 1]);
});
