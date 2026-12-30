// SCRUM-1762cd · Lo escrito en el parte que no se guarda no se pierde: el texto de una foto se queda en su casilla con el aviso pegado a ella,
// y un tiempo corregido queda en este móvil hasta que YaQu lo tenga. «Parar» sin red y salir también se dice. (QA del 30-dic-2026.)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { cargarDashboard, todos } from './_banco-vistas.mjs';

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), '..');
const NO_SE_GUARDO = 'No se ha podido guardar el cambio — vuelve a intentarlo';
const CLAVE = 'yaqu_parte_escrito_7';
const HOY = '2026-12-28';
const copia = (x) => JSON.parse(JSON.stringify(x));
const attr = (n, a) => (n && n.getAttribute ? n.getAttribute(a) : null);
const con = (c, a, v) => todos(c).filter((x) => attr(x, a) !== null && (v === undefined || attr(x, a) === v));
const pausa = (ms = 25) => new Promise((r) => setTimeout(r, ms));
const no = (status, code, data = {}) => Object.assign(new Error(`API ${status}`), { status, code, data });
const sinRed = () => Object.assign(new Error('Failed to fetch'), { sinRed: true });
const horas = (id, de, a) => ({ id, inicio: `${HOY}T08:00:00.000Z`, fin: `${HOY}T09:00:00.000Z`, minutos: null, origen: 'manual', dia: HOY, inicioHora: de, finHora: a, corriendo: false, duracionMin: 60 });
const rato = (id, minutos) => ({ id, inicio: null, fin: null, minutos, origen: 'manual', dia: HOY, inicioHora: null, finHora: null, corriendo: false, duracionMin: minutos });
const corriendo = () => ({ id: 3, inicio: `${HOY}T08:00:00.000Z`, fin: null, minutos: null, origen: 'fichaje', dia: HOY, inicioHora: '09:00', finHora: null, inicioPared: `${HOY}T09:00`, corriendo: true, duracionMin: null });
const vista = (tramos) => ({ hoy: HOY, zona: 'Europe/Madrid', totalCerradosMin: 0, tramos });
const foto = (id, texto) => ({ id, url: '/x.jpg', texto, createdAt: '2026-12-28T08:00:00.000Z' });

/** El servidor: `fallo` se consulta antes de escribir y `seCorta`, después (llegó, y la respuesta no). */
function servidor(mas = {}) {
  const s = { mandado: [], fallo: null, seCorta: null, espera: null, parte: {
    id: 7, numero: 'PT-7', clienteNombre: 'Cliente', jobId: 70, fecha: `${HOY}T08:00:00.000Z`, obra: 'Obra', referencia: '', entrada: '', salida: '', tecnicos: [], tipo: null, notas: '',
    lineas: [{ id: 'a', bloque: 'mano_obra', unds: 2, descripcion: 'Revisar' }], queHayQueHacerPropio: [], estado: 'borrador',
    fotos: [foto(501, 'Antes'), foto(502, '')], tiempo: vista([horas(1, '09:00', '10:00'), rato(2, 30)]),
    firmoElCliente: false, firmoElTecnico: false, puedeEditarContenido: { ok: true, motivo: null }, puedeEditarPrecios: { ok: true, motivo: null }, ...mas } };
  s.api = async (ruta, op = {}) => {
    const m = op.method || 'GET'; const b = op.body ? JSON.parse(op.body) : null;
    if (m === 'GET') return copia(/\/fotos$/.test(ruta) ? s.parte.fotos : s.parte);
    s.mandado.push([`${m} ${ruta.replace('/admin/partes/7', '')}`, b]);
    if (s.espera) await s.espera;
    if (s.fallo) throw s.fallo;
    const f = /\/fotos\/(\d+)$/.exec(ruta); const t = /\/tramos\/(\d+)$/.exec(ruta);
    if (f && m === 'PATCH') s.parte.fotos.find((x) => x.id === Number(f[1])).texto = b.texto;
    if (f && m === 'DELETE') s.parte.fotos = s.parte.fotos.filter((x) => x.id !== Number(f[1]));
    if (t && m === 'DELETE') s.parte.tiempo.tramos = s.parte.tiempo.tramos.filter((x) => x.id !== Number(t[1]));
    if (t && m === 'PATCH') Object.assign(s.parte.tiempo.tramos.find((x) => x.id === Number(t[1])), b.minutos ? { minutos: b.minutos, duracionMin: b.minutos } : { inicioHora: b.de, finHora: b.a });
    if (s.seCorta) throw s.seCorta;
    return copia(t ? { tiempo: s.parte.tiempo } : f ? s.parte.fotos : s.parte);
  };
  return s;
}

/** Una carga de la página. Con las mismas `teclas`, es volver a abrir YaQu en el mismo móvil. */
function movil(s, teclas = {}, cuenta = '1:titular:admin') {
  const b = cargarDashboard(RAIZ); const avisos = [];
  b.ctx.localStorage = { get length() { return Object.keys(teclas).length; }, key: (i) => Object.keys(teclas)[i] ?? null, getItem: (k) => teclas[k] ?? null, setItem: (k, v) => { teclas[k] = String(v); }, removeItem: (k) => { delete teclas[k]; } };
  Object.assign(b.ctx, { appMerchantId: 1, appUserRole: 'admin', setInterval: () => 1, clearInterval() {}, showToast: (t, k) => { avisos.push([t, k]); }, confirm: () => true, cuentaDeEsteMovil: () => cuenta });
  const c = b.mk('div'); b.ctx.document.body.appendChild(c);
  const uno = (a, v) => { const x = con(c, a, v)[0]; assert.ok(x, `SUELO: no está ${a}`); return x; };
  const f = {
    b, c, teclas, avisos, uno,
    abrir: async () => { assert.notEqual(await b.ctx.renderParteDetailView(c, 7, { apiRequest: s.api }), false, 'SUELO: el parte se pinta'); await pausa(); return f; },
    salir: () => { c.innerHTML = '<p data-lista="1">Partes por valorar</p>'; },
    escribir: async (a, v, valor) => { const x = uno(a, v); x.value = valor; assert.ok(x.disparar('change') > 0, `SUELO: nadie escucha ${a}`); await pausa(); },
    salirDeLaCasilla: async (a, v) => { assert.ok(uno(a, v).disparar('blur') > 0, `🔴 salir de ${a} no hace nada`); await pausa(); },
    pulsar: async (a, v) => { uno(a, v).disparar('click'); await pausa(); },
    texto: (id) => uno('data-parte-foto-texto', id).value,
    deLaFoto: (id) => con(uno('data-parte-foto', id), 'data-parte-fotos-aviso').map((x) => x.textContent).join('|'),
    deFotos: () => con(c, 'data-parte-fotos-aviso', '1').map((x) => (x.hidden ? '' : x.textContent)).join(''),
    deTiempo: () => con(c, 'data-tramo-aviso').map((x) => x.textContent).join(''),
    horas: (id) => [uno('data-tramo-ed-de', id).value, uno('data-tramo-ed-a', id).value],
    abierto: (id) => uno('data-tramo-editor', id).hidden !== true && attr(uno('data-tramo-editar', id), 'aria-expanded') === 'true',
    guardado: () => (teclas[CLAVE] ? JSON.parse(teclas[CLAVE]).tiempos : null),
  };
  return f;
}

test('SCRUM-1762cd A① · el texto de una foto que no se guarda se queda, con el aviso en esa foto, y salir de la casilla lo intenta otra vez', async () => {
  for (const fallo of [no(500, 'internal'), no(503, 'tiempo_agotado'), sinRed()]) {
    const s = servidor(); const f = await movil(s).abrir();
    s.fallo = fallo;
    const traidos = []; const crear = f.b.ctx.document.createElement;
    f.b.ctx.document.createElement = function (que) { const n = crear.call(this, que); n.scrollIntoView = (o) => { traidos.push([attr(n, 'data-parte-fotos-aviso'), o.block]); }; return n; };
    await f.escribir('data-parte-foto-texto', '501', 'Después');
    assert.deepEqual(traidos, [['501', 'nearest']], '🔴 el aviso se queda fuera de la vista');
    assert.equal(f.texto('501'), 'Después', '🔴 hay que volver a escribirlo');
    assert.deepEqual([f.deLaFoto('501'), f.deLaFoto('502'), f.deFotos()], [NO_SE_GUARDO, '', ''], '🔴 el aviso no está en su foto');
    await f.salirDeLaCasilla('data-parte-foto-texto', '501');
    assert.deepEqual([s.mandado.length, f.texto('501'), f.deLaFoto('501')], [2, 'Después', NO_SE_GUARDO], '🔴 parece guardado y no lo está');
    s.fallo = null;
    await f.salirDeLaCasilla('data-parte-foto-texto', '501');
    assert.deepEqual([s.parte.fotos[0].texto, f.deLaFoto('501')], ['Después', '']);
    await f.salirDeLaCasilla('data-parte-foto-texto', '501');
    assert.equal(s.mandado.length, 3, 'ya guardado, salir de la casilla no manda nada');
  }
});

test('SCRUM-1762cd A② · subir o quitar otra foto, o repintar el parte, no se lleva el texto sin guardar ni su aviso', async () => {
  const s = servidor(); const f = await movil(s).abrir();
  s.fallo = no(500, 'internal');
  await f.escribir('data-parte-foto-texto', '501', 'Después');
  s.fallo = null;
  await f.pulsar('data-parte-foto-quitar', '502');
  assert.equal(con(f.c, 'data-parte-foto').length, 1, 'SUELO: la otra foto se ha quitado');
  assert.deepEqual([f.texto('501'), f.deLaFoto('501')], ['Después', NO_SE_GUARDO]);
  await f.abrir();
  assert.deepEqual([f.texto('501'), f.deLaFoto('501')], ['Después', NO_SE_GUARDO]);
  // Llegó, y lo que se perdió fue la respuesta: al releer ya está, y no se dice que falta.
  s.parte.fotos[0].texto = 'Después';
  await f.abrir();
  assert.deepEqual([f.texto('501'), f.deLaFoto('501')], ['Después', '']);
  await f.salirDeLaCasilla('data-parte-foto-texto', '501');
  assert.equal(s.mandado.filter(([q]) => q.startsWith('PATCH')).length, 1);
});

test('SCRUM-1762cd A③ · volver al texto de antes también se manda si no se sabe qué quedó, y lo escrito mientras viaja sale detrás', async () => {
  const s = servidor(); const f = await movil(s).abrir();
  s.seCorta = sinRed();
  await f.escribir('data-parte-foto-texto', '501', 'Después');
  s.seCorta = null;
  await f.escribir('data-parte-foto-texto', '501', 'Antes');
  assert.deepEqual([s.parte.fotos[0].texto, f.deLaFoto('501')], ['Antes', ''], '🔴 en YaQu se queda lo otro');
  let suelta; s.espera = new Promise((r) => { suelta = r; });
  await f.escribir('data-parte-foto-texto', '501', 'Uno');
  await f.escribir('data-parte-foto-texto', '501', 'Dos');
  assert.equal(s.mandado.length, 3, 'de uno en uno');
  s.espera = null; suelta(); await pausa();
  assert.deepEqual([s.parte.fotos[0].texto, f.texto('501'), f.deLaFoto('501')], ['Dos', 'Dos', '']);
});

test('SCRUM-1762cd A④ · si YaQu lo rechaza de verdad, vuelve el texto de antes y se dice como siempre', async () => {
  for (const [fallo, frase] of [[no(409, 'parte_locked', { message: 'El parte está firmado.' }), 'El parte está firmado.'], [no(404, 'not_found'), NO_SE_GUARDO]]) {
    const s = servidor(); const f = await movil(s).abrir();
    s.fallo = no(500, 'internal');
    await f.escribir('data-parte-foto-texto', '501', 'Después');
    s.fallo = fallo;
    await f.salirDeLaCasilla('data-parte-foto-texto', '501');
    assert.deepEqual([f.texto('501'), f.deLaFoto('501'), f.deFotos()], ['Antes', '', frase]);
  }
});

test('SCRUM-1762cd A⑤ · si se ha salido del parte, el texto de la foto que no se guarda se dice en el aviso flotante', async () => {
  const s = servidor(); const f = await movil(s).abrir();
  let suelta; s.espera = new Promise((r) => { suelta = r; }); s.fallo = no(500, 'internal');
  await f.escribir('data-parte-foto-texto', '501', 'Después');
  f.salir(); suelta(); await pausa();
  assert.deepEqual(f.avisos, [[NO_SE_GUARDO, 'error']]);
  await f.abrir();
  assert.deepEqual([f.texto('501'), f.deLaFoto('501')], ['Después', NO_SE_GUARDO]);
});

test('SCRUM-1762cd B① · un tiempo corregido que no se guarda sigue ahí al volver, con su aviso, y no se manda solo', async () => {
  const s = servidor(); const teclas = {}; const f = await movil(s, teclas).abrir();
  s.fallo = sinRed();
  await f.escribir('data-tramo-ed-a', '1', '11:30');
  await f.escribir('data-tramo-ed-h', '2', '2');
  assert.deepEqual(f.guardado(), { 1: { de: '09:00', a: '11:30' }, 2: { minutos: 150 } });
  f.salir(); s.fallo = null;
  const g = await movil(s, teclas).abrir(); // YaQu cerrado y vuelto a abrir
  assert.deepEqual([g.horas('1'), g.uno('data-tramo-ed-h', '2').value, g.uno('data-tramo-ed-min', '2').value], [['09:00', '11:30'], '2', '30'], '🔴 no queda nada de lo escrito');
  assert.deepEqual([g.abierto('1'), g.abierto('2'), g.deTiempo()], [true, true, NO_SE_GUARDO]);
  assert.equal(s.mandado.length, 2, '🔴 se ha mandado solo');
  await g.salirDeLaCasilla('data-tramo-ed-a', '1');
  assert.deepEqual(s.mandado.at(-1), ['PATCH /tramos/1', { de: '09:00', a: '11:30' }]);
  assert.deepEqual([g.guardado(), g.deTiempo(), g.abierto('1'), g.abierto('2')], [{ 2: { minutos: 150 } }, NO_SE_GUARDO, false, true], 'queda el otro');
  await g.salirDeLaCasilla('data-tramo-ed-min', '2');
  assert.deepEqual([g.guardado(), g.deTiempo(), s.parte.tiempo.tramos[1].minutos], [null, '', 150]);
});

test('SCRUM-1762cd B② · si llegó y se perdió la respuesta, al releer el parte el borrador se borra y no se ofrece otra vez', async () => {
  const s = servidor(); const teclas = {}; const f = await movil(s, teclas).abrir();
  s.seCorta = sinRed();
  await f.escribir('data-tramo-ed-a', '1', '11:30');
  assert.deepEqual(f.guardado(), { 1: { de: '09:00', a: '11:30' } });
  f.salir(); s.seCorta = null;
  const g = await movil(s, teclas).abrir();
  assert.deepEqual([g.guardado(), g.deTiempo(), g.abierto('1'), g.horas('1'), s.mandado.length], [null, '', false, ['09:00', '11:30'], 1]);
  // Y si ese tiempo ya no está en el parte, tampoco queda nada suyo.
  s.fallo = sinRed();
  await g.escribir('data-tramo-ed-a', '1', '12:00');
  s.fallo = null; s.parte.tiempo.tramos = s.parte.tiempo.tramos.slice(1);
  const h = await movil(s, teclas).abrir();
  assert.deepEqual([h.guardado(), h.deTiempo()], [null, '']);
});

test('SCRUM-1762cd B③ · es de esta cuenta y de este parte, caduca a los siete días, y una copia de antes se lee igual', async () => {
  const s = servidor(); const teclas = {}; const f = await movil(s, teclas).abrir();
  s.fallo = sinRed();
  await f.escribir('data-tramo-ed-a', '1', '11:30');
  s.fallo = null;
  const suya = teclas[CLAVE];
  assert.equal(await f.b.ctx.hayCosasDelParteSinSubir(), true, '«Salir» pregunta antes de borrarlo');
  assert.deepEqual((await movil(s, { [CLAVE]: suya }, '1:otro:tecnico').abrir()).horas('1'), ['09:00', '10:00']);
  const vieja = JSON.stringify({ ...JSON.parse(suya), guardadoEn: Date.now() - 8 * 86400000 });
  assert.deepEqual((await movil(s, { [CLAVE]: vieja }).abrir()).horas('1'), ['09:00', '10:00']);
  // Lo que ya hubiera en el móvil, sin tiempos, y uno que no se entiende.
  const { tiempos, ...deAntes } = JSON.parse(suya);
  assert.ok(tiempos, 'SUELO: la copia lleva los tiempos');
  const conNotas = { ...deAntes, campos: { notas: { valor: 'Mis notas', antes: '' } } };
  const g = await movil(s, { [CLAVE]: JSON.stringify(conNotas) }).abrir();
  assert.equal(s.parte.notas === 'Mis notas' || g.uno('data-parte-campo', 'notas').value === 'Mis notas', true, '🔴 se pierde lo que ya había');
  assert.equal((await movil(s, { [CLAVE]: JSON.stringify({ ...deAntes, tiempos: { 1: { de: 'x', a: 3 }, 2: { minutos: -4 } } }) }).abrir()).deTiempo(), '');
});

test('SCRUM-1762cd B④ · si YaQu no lo quiere no se guarda, y firmado entre medias se enseña lo que no entró', async () => {
  const s = servidor(); const teclas = {}; const f = await movil(s, teclas).abrir();
  s.fallo = no(400, 'tramo_hora_invalida');
  await f.escribir('data-tramo-ed-a', '1', '11:30');
  assert.deepEqual([f.guardado(), f.deTiempo()], [null, NO_SE_GUARDO]);
  s.fallo = sinRed();
  await f.escribir('data-tramo-ed-a', '1', '11:45');
  s.fallo = null;
  Object.assign(s.parte, { estado: 'firmado', puedeEditarContenido: { ok: false, motivo: 'firmado' } });
  const g = await movil(s, teclas).abrir();
  assert.deepEqual(todos(g.uno('data-parte-sin-subir')).filter((x) => /^(DT|DD)$/.test(x.tagName)).map((x) => x.textContent), ['De una hora a otra', '09:00 – 11:45']);
});

test('SCRUM-1762cd B⑤ · salir de la casilla para pulsar «Quitar» no se come el botón', async () => {
  const s = servidor(); const f = await movil(s).abrir();
  s.fallo = sinRed();
  await f.escribir('data-tramo-ed-a', '1', '11:30');
  let suelta; s.espera = new Promise((r) => { suelta = r; });
  const quitar = f.uno('data-tramo-quitar', '1');
  f.uno('data-tramo-ed-a', '1').disparar('blur'); quitar.disparar('click');
  s.espera = null; suelta(); await pausa(5); s.fallo = null; await pausa();
  assert.deepEqual(s.mandado.map(([q]) => q), ['PATCH /tramos/1', 'PATCH /tramos/1', 'DELETE /tramos/1'], '🔴 el botón no ha hecho nada');
});

test('SCRUM-1762cd B⑥ · la hora se teclea cifra a cifra: lo último sale detrás de lo que estaba viajando', async () => {
  for (const conReintento of [false, true]) {
    const s = servidor(); const f = await movil(s).abrir();
    if (conReintento) { s.fallo = sinRed(); await f.escribir('data-tramo-ed-a', '1', '11:00'); s.fallo = null; s.mandado.length = 0; }
    let suelta; s.espera = new Promise((r) => { suelta = r; });
    if (conReintento) await f.salirDeLaCasilla('data-tramo-ed-a', '1'); else await f.escribir('data-tramo-ed-a', '1', '11:00');
    await f.escribir('data-tramo-ed-a', '1', '11:30');
    assert.equal(s.mandado.length, 1, 'SUELO: la primera sigue viajando');
    s.espera = null; suelta(); await pausa(60);
    assert.deepEqual([s.parte.tiempo.tramos[0].finHora, f.guardado(), f.deTiempo(), f.horas('1')], ['11:30', null, '', ['09:00', '11:30']], '🔴 en YaQu se queda a medias');
    await f.pulsar('data-tramo-quitar', '1');
    assert.equal(s.mandado.at(-1)[0], 'DELETE /tramos/1', '🔴 los botones del tiempo se han quedado esperando');
  }
});

test('SCRUM-1762cd C · parar sin red y salir enseguida: en la otra pantalla se dice que se ha parado y que subirá', async () => {
  for (const fuera of [true, false]) {
    const s = servidor({ tiempo: vista([corriendo()]) }); const f = await movil(s).abrir();
    let suelta; const espera = new Promise((r) => { suelta = r; });
    f.b.ctx.pararConRedDeSeguridad = async (paro) => { await espera; return { pendiente: { clave: 'x', parteId: 7, tramoId: paro.tramoId, pulsadoEn: Date.parse(`${HOY}T10:15:00.000Z`), mio: true } }; };
    await f.pulsar('data-tramo-parar');
    if (fuera) f.salir();
    suelta(); await pausa();
    assert.deepEqual(f.avisos, fuera ? [['Parado a las 11:15. Se subirá cuando vuelva la conexión.', 'warn']] : [], fuera ? '🔴 no se dice nada' : 'en la ficha ya se lee');
    if (!fuera) assert.equal(con(f.c, 'data-tramo-sin-subir').length, 1);
  }
});

export const MUTACIONES_QUE_ME_TUMBAN = [
  { fichero: 'public/dashboard/js/parteFotos.js', de: "if (dicho && dicho.scrollIntoView) dicho.scrollIntoView({ block: 'nearest' });", a: "", cae: 'SCRUM-1762cd A① · el texto de una foto que no se guarda se queda, con el aviso en esa foto, y salir de la casilla lo intenta otra vez' },
  { fichero: 'public/dashboard/js/parteDetailView.js', de: "return ultimo && ultimo !== c && !ocupado ? corregirTiempo(id, ultimo, true) : si;", a: "return si;", cae: 'SCRUM-1762cd B⑥ · la hora se teclea cifra a cifra: lo último sale detrás de lo que estaba viajando' },
  { fichero: 'public/dashboard/js/parteDetailView.js', de: "if (reintento && !esDelReintento) await reintento;", a: "if (reintento) await reintento;", cae: 'SCRUM-1762cd B⑥ · la hora se teclea cifra a cifra: lo último sale detrás de lo que estaba viajando' },
  { fichero: 'public/dashboard/js/parteFotos.js', de: "          } else if (est.texto === valor) {\n", a: "          } else if (est.texto === valor) {\n            if (laFoto(id)) laFoto(id).querySelector('[data-parte-foto-texto]').value = est.guardado;\n", cae: 'SCRUM-1762cd A① · el texto de una foto que no se guarda se queda, con el aviso en esa foto, y salir de la casilla lo intenta otra vez' },
  { fichero: 'public/dashboard/js/parteFotos.js', de: "if (est.texto !== null && !est.enviando) return guardarTexto(id, est, casilla.value);", a: "", cae: 'SCRUM-1762cd A① · el texto de una foto que no se guarda se queda, con el aviso en esa foto, y salir de la casilla lo intenta otra vez' },
  { fichero: 'public/dashboard/js/parteFotos.js', de: "else { casilla.value = est.texto; if (!est.enviando) avisarDelTexto(id, est.frase); }", a: "", cae: 'SCRUM-1762cd A② · subir o quitar otra foto, o repintar el parte, no se lleva el texto sin guardar ni su aviso' },
  { fichero: 'public/dashboard/js/parteFotos.js', de: "if (est.texto === casilla.value && !est.enviando) est.texto = null;", a: "", cae: 'SCRUM-1762cd A② · subir o quitar otra foto, o repintar el parte, no se lleva el texto sin guardar ni su aviso' },
  { fichero: 'public/dashboard/js/parteFotos.js', de: "if (casilla.value === est.guardado && est.texto === null) return;", a: "if (casilla.value === est.guardado) return;", cae: 'SCRUM-1762cd A③ · volver al texto de antes también se manda si no se sabe qué quedó, y lo escrito mientras viaja sale detrás' },
  { fichero: 'public/dashboard/js/parteFotos.js', de: "} while (est.texto !== null && est.texto !== valor);", a: "} while (false);", cae: 'SCRUM-1762cd A③ · volver al texto de antes también se manda si no se sabe qué quedó, y lo escrito mientras viaja sale detrás' },
  { fichero: 'public/dashboard/js/parteFotos.js', de: "return !!e && (e.status === 409 || ((e.status === 400 || e.status === 404) && !!e.code));", a: "return !!e && e.status === 409;", cae: 'SCRUM-1762cd A④ · si YaQu lo rechaza de verdad, vuelve el texto de antes y se dice como siempre' },
  { fichero: 'public/dashboard/js/parteFotos.js', de: "if (!avisarDelTexto(id, est.frase) && typeof window.showToast === 'function') window.showToast(est.frase, 'error');", a: "avisarDelTexto(id, est.frase);", cae: 'SCRUM-1762cd A⑤ · si se ha salido del parte, el texto de la foto que no se guarda se dice en el aviso flotante' },
  { fichero: 'public/dashboard/js/parteDetailView.js', de: "      escrito.tiempos[id] = c;\n", a: "", cae: 'SCRUM-1762cd B① · un tiempo corregido que no se guarda sigue ahí al volver, con su aviso, y no se manda solo' },
  { fichero: 'public/dashboard/js/parteDetailView.js', de: "    if (hayTiempoSinGuardar) avisarDelTiempo(contenedor, TEXTOS.noSeGuardoElCambio);\n", a: "", cae: 'SCRUM-1762cd B① · un tiempo corregido que no se guarda sigue ahí al volver, con su aviso, y no se manda solo' },
  { fichero: 'public/dashboard/js/parteDetailView.js', de: "if (casilla) casilla.addEventListener('blur', alSalir);", a: "if (casilla) alSalir();", cae: 'SCRUM-1762cd B① · un tiempo corregido que no se guarda sigue ahí al volver, con su aviso, y no se manda solo' },
  { fichero: 'public/dashboard/js/parteDetailView.js', de: "        if (yaEsta) { olvidarTiempo(id); suyo = null; }\n", a: "", cae: 'SCRUM-1762cd B② · si llegó y se perdió la respuesta, al releer el parte el borrador se borra y no se ofrece otra vez' },
  { fichero: 'public/dashboard/js/parteDetailView.js', de: "=== null) olvidarTiempo(id); });", a: "=== null) void 0; });", cae: 'SCRUM-1762cd B② · si llegó y se perdió la respuesta, al releer el parte el borrador se borra y no se ofrece otra vez' },
  { fichero: 'public/dashboard/js/parteDetailView.js', de: "var tiempos = esObjeto(g.tiempos) ? g.tiempos : {};", a: "var tiempos = g.tiempos;", cae: 'SCRUM-1762cd B③ · es de esta cuenta y de este parte, caduca a los siete días, y una copia de antes se lee igual' },
  { fichero: 'public/dashboard/js/parteDetailView.js', de: "else if (/^\\d\\d:\\d\\d$/.test(t.de) && /^\\d\\d:\\d\\d$/.test(t.a)) e.tiempos", a: "else e.tiempos", cae: 'SCRUM-1762cd B③ · es de esta cuenta y de este parte, caduca a los siete días, y una copia de antes se lee igual' },
  { fichero: 'public/dashboard/js/parteDetailView.js', de: "if (escrito.tiempos[id] === c && (noLoQuiere(e) ||", a: "if (false && (noLoQuiere(e) ||", cae: 'SCRUM-1762cd B④ · si YaQu no lo quiere no se guarda, y firmado entre medias se enseña lo que no entró' },
  { fichero: 'public/dashboard/js/parteDetailView.js', de: "if (tiempoCorregidoYaEsta(parte, id, t) !== true) filas.push(", a: "if (false) filas.push(", cae: 'SCRUM-1762cd B④ · si YaQu no lo quiere no se guarda, y firmado entre medias se enseña lo que no entró' },
  { fichero: 'public/dashboard/js/parteDetailView.js', de: "      if (reintento && !esDelReintento) await reintento; // SCRUM-1762cd · salir", a: "      // SCRUM-1762cd · salir", cae: 'SCRUM-1762cd B⑤ · salir de la casilla para pulsar «Quitar» no se come el botón' },
  { fichero: 'public/dashboard/js/parteDetailView.js', de: "if (!seVeElParte(contenedor, parteId) && typeof window.showToast === 'function') window.showToast(TEXTOS.paradoSinSubir", a: "if (false) window.showToast(TEXTOS.paradoSinSubir", cae: 'SCRUM-1762cd C · parar sin red y salir enseguida: en la otra pantalla se dice que se ha parado y que subirá' },
  { fichero: 'public/dashboard/js/parteDetailView.js', de: "if (!seVeElParte(contenedor, parteId) && typeof window.showToast === 'function') window.showToast(TEXTOS.paradoSinSubir", a: "if (typeof window.showToast === 'function') window.showToast(TEXTOS.paradoSinSubir", cae: 'SCRUM-1762cd C · parar sin red y salir enseguida: en la otra pantalla se dice que se ha parado y que subirá' },
];
