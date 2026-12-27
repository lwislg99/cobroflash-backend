// tests/scrum2198p-dos-moviles-pantalla.test.mjs — SCRUM-2198p
//
// DOS MÓVILES CON EL MISMO PARTE, desde la pantalla. Cada uno es una carga entera del panel (su memoria, su almacén) y los dos
// hablan con un servidor que decide con el dominio REAL (`contestarLista`). Lo que NO mide: cajas, foco y teclado en un
// navegador de verdad (medido en `docs/master/SCRUM-2198.md`) ni dos escrituras a la vez (`scrum2198p-postgres.test.mjs`).
import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { cargarDashboard, todos, clasesDeLasHojas } from './_banco-vistas.mjs';
import { moduloDeDist } from './_envio-doblado.mjs';

const RAIZ = path.resolve(import.meta.dirname, '..');

export const MUTACIONES_QUE_ME_TUMBAN = [
  { fichero: 'public/dashboard/js/parteLista.js', de: 'filter(function (c) { return enviados[claveDe(c)]; }).map', a: 'filter(function (c) { return enviados[claveDe(c)] && (enviados[claveDe(c)].resultado || enviados[claveDe(c)].nota); }).map', cae: '① viaja solo lo tocado' },
  { fichero: 'public/dashboard/js/parteLista.js', de: 'if (m.piezas !== null) { cuerpo.piezas', a: 'if (true) { cuerpo.piezas', cae: '① viaja solo lo tocado' },
  { fichero: 'public/dashboard/js/parteLista.js', de: 'antes: r.antes }', a: 'antes: undefined }', cae: '③ el mismo punto' },
  { fichero: 'public/dashboard/js/parteLista.js', de: 'm.cambios[k] ? {} : { antes: hay ? loQueViaja(hay) : null }', a: '{ antes: hay ? loQueViaja(hay) : null }', cae: '⑤ lo que había' },
  { fichero: 'public/dashboard/js/parteLista.js', de: 'if (r && r.checklist) vista.parte.checklist', a: 'if (r && r.checklist) parte.checklist', cae: '④ repintar con un guardado' },
  { fichero: 'public/dashboard/js/parteLista.js', de: '        vista.ponerAlDia(seVeia);\n      } catch', a: '        vista.ponerAlDia(vista.loQueSeVe());\n      } catch', cae: '② cada uno sus puntos' },
  { fichero: 'public/dashboard/js/parteLista.js', de: 'm.cambios[k].antes = loQueViaja(enviados[k]);', a: '', cae: '④ cambiar de idea' },
  { fichero: 'public/dashboard/js/parteLista.js', de: 'if (hayQueMandar(m)) { await enviarLista(segundaVez); return; }', a: '', cae: '③ lo que no choca' },
  { fichero: 'public/dashboard/js/parteLista.js', de: 'if (hay) c.choque = true;', a: '', cae: '⑥ una copia de antes' },
  { fichero: 'public/dashboard/js/parteLista.js', de: "if (m.piezas && !m.piezasAntes) m.piezasAntes = [];", a: '', cae: '⑥ una copia de antes' },
  { fichero: 'public/dashboard/js/parteLista.js', de: 'if (m.piezas === null) m.piezasAntes = listaDe(parte).piezas || [];', a: '', cae: '⑦ piezas' },
  { fichero: 'public/dashboard/js/parteLista.js', de: '!!r && !r.choque && !!r.resultado', a: '!!r && !!r.resultado', cae: '③ el mismo punto' },
  { fichero: 'public/dashboard/js/parteLista.js', de: 'eran.indexOf(id) === -1 && hay.fotos.indexOf(id) === -1', a: 'false', cae: '③ elegir no quita' },
  { fichero: 'public/dashboard/js/parteLista.js', de: "en.hasAttribute('data-lista-nota')) { alSalir = k; return; }", a: 'false) { return; }', cae: '③ escribiendo la nota' },
  { fichero: 'public/dashboard/js/parteLista.js', de: 'm.vista.sigueEnPantalla() && await o.releer()', a: 'await window.renderParteDetailView(contenedor, parte.id, { apiRequest: o.pedir }) !== null', cae: '⑨ si ya se ha ido' },
  { fichero: 'public/dashboard/js/parteDetailView.js', de: 'if (cuerpo.huella) cuerpo.huella = huellaDeLoQueSeEnsena;', a: '', cae: '⑨ con el pad abierto' },
];

const lc = moduloDeDist('../dist/modules/jobs/domain/listaComprobacion.js');
const la = moduloDeDist('../dist/modules/jobs/domain/listasDeAlarmas.js');
const copia = (x) => JSON.parse(JSON.stringify(x));
const esperar = async (n = 40) => { for (let i = 0; i < n; i++) await new Promise((r) => setTimeout(r, 0)); };
const attr = (n, a) => (n && n.getAttribute ? n.getAttribute(a) : null);
const con = (c, a, v) => todos(c).filter((x) => attr(x, a) !== null && (v === undefined || attr(x, a) === String(v)));
const texto = (n) => todos(n).map((x) => x._texto || '').filter(Boolean).join(' ');
const CHOQUE = 'Este punto ha cambiado mientras lo contestabas. Mira lo que hay y elige.';

const ITEMS = ['red', 'bateria', 'sirena'].map((id) => ({ id, seccion: 'Alimentación', texto: `Punto ${id}`, ambito: 'instalacion' }));
const punto = (puntoId, resultado, nota = null, fotos = []) => ({ puntoId, elementoId: null, resultado, nota, fotos: fotos.map((id) => ({ id, sha256: 'a'.repeat(64) })) });

function servidor(respuestas = [], piezas = []) {
  const s = {
    n: 1, cuerpos: [], fotos: [],
    checklist: { lista: { id: 3, nombre: 'Revisión', version: 1, norma: null, fechaNorma: null, items: ITEMS }, instalacion: null, elementos: [], casillas: la.sinContestar(ITEMS, [], []), respuestas, piezas },
  };
  const parte = {
    id: 7, numero: 'PT-7', clienteNombre: 'Cliente', jobId: 70, fecha: '2026-09-02T08:00:00.000Z', obra: '', referencia: '', entrada: '', salida: '',
    desplazamientos: null, kilometros: null, tecnicos: [], tipo: null, notas: '', estado: 'borrador', lineas: [], firmoElCliente: false, firmoElTecnico: false,
    puedeEditarContenido: { ok: true, motivo: null }, puedeEditarPrecios: { ok: true, motivo: null },
  };
  const ver = () => copia({ ...parte, fotos: s.fotos, huella: `h${s.n}`, ...lc.listaParaVer({ checklist: s.checklist }) });
  const db = { attachment: { findMany: async ({ where }) => (where.id ? where.id.in : [1, 2, 3]).map((id) => ({ id, data: Buffer.from('x') })) } };
  s.firmar = () => Object.assign(parte, { estado: 'firmado', puedeEditarContenido: { ok: false, motivo: 'firmado' } });
  s.dicho = () => Object.fromEntries(s.checklist.respuestas.map((r) => [r.puntoId, [r.resultado, r.nota]]));
  s.pedir = (movil) => async (ruta, op = {}) => {
    if (movil.firmadoEnOtroSitio && op.method === 'PATCH') { movil.alCaer(); throw Object.assign(new Error('x'), { status: 409, code: 'parte_locked', data: {} }); }
    if (movil.sinRed) throw Object.assign(new Error('red'), { sinRed: true });
    if ((op.method || 'GET') === 'GET') return /fotos$/.test(ruta) ? copia(s.fotos) : ver();
    const cuerpo = JSON.parse(op.body);
    s.cuerpos.push(cuerpo.checklist);
    const v = await lc.contestarLista(db, { id: 7, merchantId: 71, checklist: s.checklist }, cuerpo.checklist);
    if (!v.ok) {
      const data = { error: v.error, ...(v.puntos ? { puntos: v.puntos, checklist: ver().checklist } : { donde: v.donde }) };
      throw Object.assign(new Error(v.error), { status: v.puntos ? 409 : 400, code: v.error, data });
    }
    s.checklist = v.valor;
    s.n += 1;
    if (movil.sePierdeLaVuelta) throw Object.assign(new Error('red'), { sinRed: true });
    if (movil.antesDeVolver) { const f = movil.antesDeVolver; movil.antesDeVolver = null; await f(); }
    return { ...ver(), huellaDeAntes: `h${s.n - 1}` };
  };
  return s;
}

/** Un móvil. Volver a abrir con el mismo `movil` es cerrar la app y entrar otra vez. */
async function abrir(s, movil = {}) {
  movil.almacen ||= {};
  const b = cargarDashboard(RAIZ);
  b.ctx.localStorage = {
    getItem: (k) => (k in movil.almacen ? movil.almacen[k] : null),
    setItem: (k, v) => { movil.almacen[k] = String(v); },
    removeItem: (k) => { delete movil.almacen[k]; },
  };
  const relojes = [];
  b.ctx.setInterval = (f, ms) => { relojes.push({ f, ms }); return relojes.length; };
  const c = b.mk('div');
  b.ctx.document.body.appendChild(c);
  const opciones = { apiRequest: s.pedir(movil), abrirPad: (p) => { movil.pad = p; }, firmar: async (_id, cuerpo) => { movil.firmado = cuerpo; return {}; } };
  await b.ctx.renderParteDetailView(c, 7, opciones);
  await esperar();
  const fila = (k) => con(c, 'data-lista-casilla', `${k}/`)[0];
  const m = {
    b, c, movil, fila,
    marcarYa: (k, valor) => todos(fila(k)).filter((x) => attr(x, 'type') === 'radio').forEach((x) => { x.checked = attr(x, 'value') === valor; if (x.checked) x.disparar('change'); }),
    repintar: () => b.ctx.renderParteDetailView(c, 7, opciones),
    marcar: async (k, valor) => {
      const radios = todos(fila(k)).filter((x) => attr(x, 'type') === 'radio');
      radios.forEach((x) => { x.checked = attr(x, 'value') === valor; });
      radios.find((x) => x.checked).disparar('change');
      await esperar();
    },
    escribir: (k, v) => { const n = con(fila(k), 'data-lista-nota')[0]; n.value = v; n.disparar('input'); return n; },
    pulsar: async (a, k) => { con(fila(k), a)[0].click(); await esperar(); },
    elegir: async (k, cual) => { con(fila(k), 'data-lista-elegir', cual)[0].click(); await esperar(); },
    marcado: (k) => { const r = todos(fila(k)).find((x) => attr(x, 'type') === 'radio' && x.checked); return r ? attr(r, 'value') : null; },
    ofrece: (k) => con(fila(k), 'data-lista-elegir').map((x) => [attr(x, 'data-lista-elegir'), texto(x).trim()]),
    faltan: () => con(c, 'data-lista-faltan')[0].textContent,
    volver: async () => { movil.sinRed = false; relojes.filter((r) => r.ms === 30000).at(-1).f(); await esperar(); },
  };
  return m;
}
const enElMovil = (m) => JSON.parse(m.movil.almacen.yaqu_parte_lista_7 || 'null');

test('2198p ① viaja solo lo tocado, con lo que había; y vaciar un punto lo vacía en YaQu', async () => {
  const s = servidor([punto('red', 'bien'), punto('sirena', 'mal', 'No suena')]);
  const m = await abrir(s);
  await m.marcar('bateria', 'bien');
  assert.deepEqual(s.cuerpos, [{ respuestas: [{ puntoId: 'bateria', elementoId: null, antes: null, resultado: 'bien', nota: null, fotos: [] }] }]);
  await m.pulsar('data-lista-mas', 'red');
  await m.pulsar('data-lista-borrar', 'red');
  assert.deepEqual(s.cuerpos[1].respuestas, [{ puntoId: 'red', elementoId: null, antes: { resultado: 'bien', nota: null, fotos: [] }, resultado: null, nota: null, fotos: [] }]);
  assert.deepEqual(s.dicho(), { sirena: ['mal', 'No suena'], bateria: ['bien', null] });
});

test('2198p ② cada uno sus puntos: quedan los de los dos, y al guardar se ve lo del otro', async () => {
  const s = servidor();
  const a = await abrir(s);
  const b = await abrir(s);
  await a.marcar('red', 'bien');
  await b.marcar('bateria', 'no_aplica');
  assert.deepEqual(s.dicho(), { bateria: ['no_aplica', null], red: ['bien', null] });
  assert.deepEqual([b.marcado('red'), b.marcado('bateria'), b.faltan()], ['bien', 'no_aplica', 'Falta 1 de 3']);
  // Y tocar después lo del otro, ya visto, no es un choque.
  await b.marcar('red', 'no_aplica');
  assert.deepEqual([s.dicho().red, b.ofrece('red')], [['no_aplica', null], []]);
});

test('2198p ③ el mismo punto de dos formas: nada se pierde, se ven las dos y vale la que se elige', async () => {
  for (const [cual, queda] of [['mia', ['bien', null]], ['suya', ['mal', 'Fundida']]]) {
    const s = servidor();
    const a = await abrir(s);
    const b = await abrir(s);
    await a.marcar('red', 'mal');
    a.escribir('red', 'Fundida').disparar('change');
    await esperar();
    await b.marcar('red', 'bien');
    assert.deepEqual(s.dicho().red, ['mal', 'Fundida'], 'lo del otro sigue en YaQu');
    assert.match(texto(b.fila('red')), new RegExp(CHOQUE.slice(0, 40)));
    assert.deepEqual(b.ofrece('red'), [['suya', 'Mal Guardado en YaQu Fundida'], ['mia', 'Bien Solo en este móvil']]);
    assert.equal(b.faltan(), 'Faltan 3 de 3', 'sin elegir no está contestado');
    assert.equal(con(b.c, 'data-parte-campo-no-guardado').length, 1, '«Firmar» lo cuenta');
    assert.equal(enElMovil(b).cambios['red/'].resultado, 'bien', 'y lo mío sigue en el móvil');
    await b.elegir('red', cual);
    assert.deepEqual([s.dicho().red, b.marcado('red'), b.ofrece('red'), enElMovil(b)], [queda, queda[0], [], null], cual);
  }
});

test('2198p ③ lo que no choca del mismo envío entra, y el choque sigue ahí al volver a abrir', async () => {
  const s = servidor();
  const a = await abrir(s);
  const b = await abrir(s);
  b.movil.sinRed = true;
  await b.marcar('red', 'bien');
  await b.marcar('bateria', 'bien');
  await a.marcar('red', 'no_aplica');
  await b.volver();
  assert.deepEqual(s.dicho(), { bateria: ['bien', null], red: ['no_aplica', null] });
  const otraVez = await abrir(s, b.movil);
  assert.deepEqual(otraVez.ofrece('red').map((x) => x[0]), ['suya', 'mia']);
  assert.equal(s.cuerpos.length, 3, 'un choque sin elegir no se manda');
  // Si el otro cambia a lo mismo que yo, ya no hay nada que elegir.
  await a.marcar('red', 'bien');
  assert.deepEqual((await abrir(s, b.movil)).ofrece('red'), []);
});

test('2198p ③ elegir no quita las fotos de nadie', async () => {
  for (const cual of ['mia', 'suya']) {
    const s = servidor([punto('red', 'bien', null, [1])]);
    const a = await abrir(s);
    const movil = { almacen: { yaqu_parte_lista_7: JSON.stringify({ guardadoEn: Date.now(), cambios: { 'red/': { puntoId: 'red', elementoId: null, resultado: 'no_aplica', nota: null, fotos: [1, 2], antes: { resultado: 'bien', nota: null, fotos: [1] } } } }) } };
    s.checklist.respuestas = [punto('red', 'mal', 'x', [1, 3])];
    const b = await abrir(s, movil);
    await b.elegir('red', cual);
    assert.deepEqual(s.checklist.respuestas[0].fotos.map((f) => f.id).sort(), [1, 2, 3].sort(), cual);
    assert.ok(a);
  }
});

test('2198p ③ escribiendo la nota no se quita de debajo: se enseña al salir', async () => {
  const s = servidor();
  const a = await abrir(s);
  const b = await abrir(s);
  await a.marcar('red', 'bien');
  b.movil.sinRed = true;
  await b.marcar('red', 'mal');
  const nota = b.escribir('red', 'Sin lu');
  b.b.ctx.document.activeElement = nota;
  await b.volver();
  assert.deepEqual([b.ofrece('red'), con(b.fila('red'), 'data-lista-nota')[0] === nota], [[], true]);
  nota.value = 'Sin luz';
  nota.disparar('input');
  b.b.ctx.document.activeElement = null;
  con(b.c, 'data-parte-lista')[0]._oyentes.focusout.forEach((f) => f({ target: nota })); // el banco no hace subir este gesto
  assert.deepEqual(b.ofrece('red').map((x) => x[1]), ['Bien Guardado en YaQu', 'Mal Solo en este móvil Sin luz']);
});

test('2198p ④ cambiar de idea con el guardado en el aire no es un choque conmigo mismo', async () => {
  const s = servidor();
  const m = await abrir(s);
  m.movil.antesDeVolver = () => m.marcarYa('red', 'no_aplica');
  await m.marcar('red', 'bien');
  await esperar();
  assert.deepEqual([s.dicho().red, m.ofrece('red'), enElMovil(m)], [['no_aplica', null], [], null]);
});

test('2198p ④ una respuesta que se pierde por el camino: repetirla entra, y cambiarla pregunta, porque no se sabe de quién es', async () => {
  const s = servidor();
  const m = await abrir(s);
  m.movil.sePierdeLaVuelta = true;
  await m.marcar('red', 'bien');
  assert.deepEqual(s.dicho().red, ['bien', null], 'CONTROL: llegó, y el móvil no lo sabe');
  m.movil.sePierdeLaVuelta = false;
  await m.volver();
  assert.deepEqual([s.dicho().red, m.ofrece('red'), enElMovil(m)], [['bien', null], [], null]);
  m.movil.sePierdeLaVuelta = true;
  await m.marcar('red', 'mal');
  m.movil.sePierdeLaVuelta = false;
  await m.marcar('red', 'no_aplica');
  assert.deepEqual(m.ofrece('red').map((x) => x[1]), ['Mal Guardado en YaQu', 'No aplica Solo en este móvil']);
});

test('2198p ④ repintar con un guardado en el aire: lo que entra se ve en la ficha nueva', async () => {
  const s = servidor();
  const m = await abrir(s);
  let vista = null;
  // La ficha se vuelve a leer con el guardado a medio camino: trae lo de antes.
  m.movil.antesDeVolver = async () => { const nueva = s.checklist; s.checklist = { ...nueva, respuestas: [] }; await m.repintar(); s.checklist = nueva; vista = m.marcado('red'); };
  await m.marcar('red', 'bien');
  await esperar();
  assert.equal(vista, 'bien', 'y mientras, sigue marcado');
  assert.deepEqual([m.marcado('red'), enElMovil(m)], ['bien', null]);
});

test('2198p ⑤ lo que había es lo del primer toque, aunque entre medias llegue lo del otro', async () => {
  const s = servidor();
  const a = await abrir(s);
  const b = await abrir(s);
  await a.marcar('bateria', 'mal');
  b.movil.antesDeVolver = () => { b.movil.sinRed = true; b.marcarYa('bateria', 'bien'); };
  await b.marcar('red', 'bien');
  await b.marcar('bateria', 'no_aplica');
  await b.volver();
  assert.deepEqual(s.dicho().bateria, ['mal', null], '🔴 el «mal» del otro se ha pisado sin que nadie lo viera');
  assert.deepEqual(b.ofrece('bateria').map((x) => x[0]), ['suya', 'mia']);
});

test('2198p ⑤ sin red: lo que había se guarda al primer toque, y dura aunque se cierre la app', async () => {
  const s = servidor([punto('red', 'bien')]);
  const a = await abrir(s);
  const b = await abrir(s);
  b.movil.sinRed = true;
  await b.marcar('red', 'no_aplica');
  await b.marcar('red', 'mal');
  assert.deepEqual(enElMovil(b).cambios['red/'].antes, { resultado: 'bien', nota: null, fotos: [] });
  await a.marcar('red', 'no_aplica');
  b.movil.sinRed = false;
  const c = await abrir(s, b.movil);
  assert.deepEqual(c.ofrece('red').map((x) => x[1]), ['No aplica Guardado en YaQu', 'Mal Solo en este móvil']);
  assert.deepEqual(s.dicho().red, ['no_aplica', null]);
});

test('2198p ⑥ una copia de antes, sin «antes»: sube lo que no pisa nada y pregunta lo demás', async () => {
  const cambio = (puntoId, resultado) => ({ [`${puntoId}/`]: { puntoId, elementoId: null, resultado, nota: null, fotos: [] } });
  const s = servidor([punto('red', 'mal', 'Fundida'), punto('sirena', 'bien')], [{ elementoId: null, descripcion: 'Cable', cantidad: 2 }]);
  const vieja = { guardadoEn: Date.now(), piezas: [{ elementoId: null, descripcion: 'Pila', cantidad: 1 }], piezaNueva: null, cambios: { ...cambio('red', 'bien'), ...cambio('bateria', 'bien'), ...cambio('sirena', 'bien') } };
  const m = await abrir(s, { almacen: { yaqu_parte_lista_7: JSON.stringify(vieja) } });
  assert.deepEqual(s.dicho(), { red: ['mal', 'Fundida'], bateria: ['bien', null], sirena: ['bien', null] });
  assert.deepEqual([m.ofrece('red').length, m.ofrece('sirena').length], [2, 0]);
  assert.deepEqual(s.checklist.piezas.map((p) => p.descripcion), ['Cable', 'Pila'], 'sin saber lo que había, no se quita ninguna');
});

test('2198p ⑦ piezas: cada uno añade la suya y quita la que ve', async () => {
  const s = servidor([], [{ elementoId: null, descripcion: 'Cable', cantidad: 2 }]);
  const a = await abrir(s);
  const b = await abrir(s);
  const anadir = async (m, que) => { con(m.c, 'data-lista-pieza', 'descripcion')[0].value = que; con(m.c, 'data-lista-pieza', 'cantidad')[0].value = '1'; con(m.c, 'data-lista-pieza-anadir')[0].click(); await esperar(); };
  await anadir(a, 'Pila');
  await anadir(b, 'Sirena');
  const puestas = () => s.checklist.piezas.map((p) => p.descripcion);
  assert.deepEqual(puestas(), ['Cable', 'Pila', 'Sirena']);
  assert.match(texto(con(b.c, 'data-lista-piezas')[0]), /Pila/, 'y se ve la del otro');
  con(b.c, 'data-lista-pieza-quitar', 0)[0].click();
  await esperar();
  assert.deepEqual(puestas(), ['Pila', 'Sirena']);
});

test('2198p ⑧ el choque tiene sus clases, y lo que escribió otra persona no se interpreta', async () => {
  const s = servidor();
  const b = await abrir(s);
  s.checklist.respuestas = [punto('red', 'mal', '<img src=x>')];
  await b.marcar('red', 'bien');
  const hay = clasesDeLasHojas(RAIZ);
  const tiene = (k) => (hay.has ? hay.has(k) : hay.clases.has(k));
  const clases = [...new Set(todos(b.fila('red')).flatMap((n) => String(n.className || '').split(/\s+/).filter((k) => k.startsWith('parte-lista'))))];
  assert.ok(clases.includes('parte-lista-elegir'));
  assert.deepEqual(clases.filter((k) => !tiene(k)), []);
  assert.equal(todos(b.fila('red')).filter((n) => n.tagName === 'IMG').length, 0);
  assert.deepEqual(con(b.fila('red'), 'data-lista-elegir').map((n) => attr(n, 'aria-describedby')), con(b.fila('red'), 'role', 'alert').flatMap((n) => [n._id || attr(n, 'id'), n._id || attr(n, 'id')]));
});

test('2198p ⑨ con el pad abierto la lista sube sola: se firma con la huella de lo que se enseñó', async () => {
  const s = servidor([punto('bateria', 'bien')]);
  const m = await abrir(s);
  m.movil.sinRed = true;
  await m.marcar('red', 'mal');
  con(m.c, 'data-parte-firmar-tecnico')[0].click();
  await esperar();
  assert.ok(m.movil.pad, 'CONTROL: el pad se abre');
  const ensenada = `h${s.n}`;
  await m.volver();
  assert.notEqual(`h${s.n}`, ensenada, 'CONTROL: el «mal» ha subido con el pad abierto');
  await m.movil.pad.onConfirm('data:image/png;base64,eA==', {}).catch(() => {});
  assert.equal(m.movil.firmado.huella, ensenada, '🔴 se firma un «mal» que el pad no enseñó');
});

test('2198p ⑨ si ya se ha ido a otra pantalla, el parte no se le pinta encima', async () => {
  const s = servidor();
  const m = await abrir(s);
  m.movil.firmadoEnOtroSitio = true;
  m.movil.alCaer = () => { s.firmar(); m.c.innerHTML = '<p data-otra-pantalla="1">Inicio</p>'; };
  m.marcarYa('red', 'bien');
  await esperar();
  assert.deepEqual([con(m.c, 'data-otra-pantalla').length, con(m.c, 'data-parte-lista').length], [1, 0]);
  assert.equal(enElMovil(m).cambios['red/'].resultado, 'bien', 'y lo suyo espera a que lo vuelva a abrir');
});
