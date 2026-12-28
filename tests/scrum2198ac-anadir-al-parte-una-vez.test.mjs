// SCRUM-2198ac · «AÑADIR AL PARTE» NO AÑADE DOS VECES. Si la respuesta se perdía y se volvía a pulsar con el parte ya releído (se había salido y
// vuelto a entrar, o la ficha se había repintado), las líneas dictadas entraban otra vez, y se podían cobrar dos veces.
//
// El servidor de aquí guarda la lista entera que le llega, como el de verdad: con `id`, la línea es la misma; sin él, es nueva.
import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { cargarDashboard, todos } from './_banco-vistas.mjs';

const RAIZ = path.resolve(import.meta.dirname, '..');

export const MUTACIONES_QUE_ME_TUMBAN = [
  { fichero: 'public/dashboard/js/parteDetailView.js', de: "anterior = intentoDelDictado(parteId);", a: "anterior = null;", cae: "② sin salir" },
  { fichero: 'public/dashboard/js/parteDetailView.js', de: "loDictadoYaEntro(leerBorradorDelDictado(parteId), parte)) {", a: "false) {", cae: "⑤ quien quiera" },
  { fichero: 'public/dashboard/js/parteDetailView.js', de: "|| LO_INTENTADO[cuentaDeAhora() + ':' + parteId] || null; }", a: "|| null; }", cae: "② sin salir" },
  { fichero: 'public/dashboard/js/parteDetailView.js', de: "hayQueRepintar = que.entro === 'si' || !mismasLineas(alli, parte);", a: "hayQueRepintar = false;", cae: "② sin salir" },
  { fichero: 'public/dashboard/js/parteDetailView.js', de: "          parte.lineas = alli.lineas;\n", a: "", cae: "③ no había entrado" },
  { fichero: 'public/dashboard/js/parteDetailView.js', de: "throw new Error('no se ha podido mirar qué hay en YaQu');", a: "{ alli = Object.assign({ lineas: [] }, parte); }", cae: "④ si no se puede mirar" },
  { fichero: 'public/dashboard/js/parteDetailView.js', de: "|| (anterior.minutos && !vistaDelTiempo(alli)))", a: ")", cae: "⑪ el tiempo" },
  { fichero: 'public/dashboard/js/parteDetailView.js', de: "        delete LO_INTENTADO[cuentaDeAhora() + ':' + parteId];\n        var sigueDictando", a: "        var sigueDictando", cae: "⑤ quien quiera" },
  { fichero: 'public/dashboard/js/parteDetailView.js', de: "que.corregidas[igual[k].id] = c;", a: "que.nuevas.push(c);", cae: "⑥ corregida" },
  { fichero: 'public/dashboard/js/parteDetailView.js', de: "Object.assign({}, que.corregidas[l.id], { id: l.id })", a: "que.corregidas[l.id]", cae: "⑥ corregida" },
  { fichero: 'public/dashboard/js/parteDetailView.js', de: "      if (k === -1) { que.nuevas.push(c);", a: "      if (k === -1) {", cae: "⑥ corregida" },
  { fichero: 'public/dashboard/js/parteDetailView.js', de: "{ otraPropuesta: true }", a: "{}", cae: "⑦ vuelta a ordenar" },
  { fichero: 'public/dashboard/js/parteDetailView.js', de: "if (contadas.indexOf(n) !== -1 || !esLaMisma(m)) return false;", a: "if (!esLaMisma(m)) return false;", cae: "⑦ vuelta a ordenar" },
  { fichero: 'public/dashboard/js/parteDetailView.js', de: "if (!seToca || que.entro === 'duda') {", a: "if (!seToca) {", cae: "⑧ con la duda" },
  { fichero: 'public/dashboard/js/parteDetailView.js', de: "if (seToca) apuntarIntentoDelDictado(parteId, null);", a: "", cae: "⑧ con la duda" },
  { fichero: 'public/dashboard/js/parteDetailView.js', de: "else que.entro = 'duda';", a: "", cae: "⑧ con la duda" },
  { fichero: 'public/dashboard/js/parteDetailView.js', de: "igual[k] || cambiada[k]; }).length", a: "igual[k]; }).length", cae: "⑧ con la duda" },
  { fichero: 'public/dashboard/js/parteDetailView.js', de: "if (seToca) avisarEnElDictado(contenedor, 'data-dictado-no-guardado', TEXTOS.noSeGuardo);", a: "", cae: "⑧ con la duda" },
  { fichero: 'public/dashboard/js/parteDetailView.js', de: "        LO_INTENTADO[cuentaDeAhora() + ':' + parteId] = anterior;\n        guardarBorradorDelDictado(parteId, { intento: anterior, mandado: null });", a: "", cae: "⑨ YaQu dijo que no" },
  { fichero: 'public/dashboard/js/parteDetailView.js', de: "(e.sinRed === true ? sinLinea : e.status >= 400 && e.status < 500)", a: "(e.status >= 400 && e.status < 500)", cae: "⑨ YaQu dijo que no" },
  { fichero: 'public/dashboard/js/parteDetailView.js', de: "(e.sinRed === true ? sinLinea : e.status >= 400 && e.status < 500)", a: "(e.sinRed === true || e.status >= 400)", cae: "① la respuesta" },
  { fichero: 'public/dashboard/js/parteDetailView.js', de: "if (deAquel.exacto) que = deAquel;", a: "", cae: "⑩ dos sin respuesta" },
  { fichero: 'public/dashboard/js/parteDetailView.js', de: "que.entro === 'si' ? que.intento\n", a: "que.entro === 'si' ? anterior\n", cae: "⑩ dos sin respuesta" },
  { fichero: 'public/dashboard/js/parteDetailView.js', de: "if (alli.tiempo) repintarElTiempo(contenedor, parte, parteId, pedir, alli.tiempo);", a: "", cae: "⑪ el tiempo" },
  { fichero: 'public/dashboard/js/parteDetailView.js', de: "var faltaElTiempo = que.entro !== 'si' && ", a: "var faltaElTiempo = ", cae: "⑪ el tiempo" },
  { fichero: 'public/dashboard/js/parteDetailView.js', de: "if (!seToca || que.entro", a: "if (que.entro", cae: "⑫ firmado" },
];

const NO_SE_GUARDO = 'No se han podido guardar las líneas — vuelve a intentarlo';
const copia = (x) => JSON.parse(JSON.stringify(x));
const attr = (n, a) => (n && n.getAttribute ? n.getAttribute(a) : null);
const con = (c, a, v) => todos(c).filter((x) => attr(x, a) !== null && (v === undefined || attr(x, a) === v));
const pausa = (ms = 20) => new Promise((r) => setTimeout(r, ms));
const no = (status, code) => Object.assign(new Error(`API ${status}`), { status, code, data: {} });
const cortada = () => Object.assign(new Error('Failed to fetch'), { sinRed: true });
const perdida = () => Object.assign(new Error('vencida'), { incierto: true });
const tiempo = (min) => ({ hoy: '2026-12-28', zona: 'Europe/Madrid', totalCerradosMin: min, tramos: min ? [{ id: 3, inicio: null, fin: null, minutos: min, origen: 'manual', dia: '2026-12-28', corriendo: false, duracionMin: min }] : [] });
const DOS = { mano_obra: [{ unds: 1, descripcion: 'Purgado' }], materiales: [{ unds: 2, descripcion: 'Codo' }] };

function servidor(mas = {}) {
  let n = 0;
  const s = { llamadas: [], alLeer: null, alMandar: null, propuesta: DOS, parte: {
    id: 7, numero: 'PT-7', clienteNombre: 'Cliente', jobId: 70, fecha: '2026-12-28T08:00:00.000Z', obra: 'Obra', referencia: '', entrada: '08:00', salida: '', tecnicos: [], tipo: null, notas: '',
    lineas: [{ id: 'a', bloque: 'mano_obra', unds: 2, descripcion: 'Revisar' }], queHayQueHacerPropio: [], fotos: [], tiempo: tiempo(0), estado: 'borrador',
    firmoElCliente: false, firmoElTecnico: false, puedeEditarContenido: { ok: true, motivo: null }, puedeEditarPrecios: { ok: true, motivo: null }, ...mas } };
  s.guardar = (b) => { Object.assign(s.parte, b); if (b.lineas) s.parte.lineas = b.lineas.map((l) => ({ ...l, id: l.id || `n${n += 1}` })); };
  s.lineas = () => s.parte.lineas.map((l) => `${l.unds} ${l.descripcion}`);
  s.mandados = (que = 'PATCH') => s.llamadas.filter((x) => x.startsWith(que)).length;
  s.api = async (ruta, op = {}) => {
    const m = op.method || 'GET'; const b = op.body ? JSON.parse(op.body) : null;
    s.llamadas.push(`${m} ${ruta.replace('/admin/partes/7', '')}`);
    if (m === 'GET') { if (s.alLeer) { const r = await s.alLeer(); if (r !== undefined) return r; } return copia(/\/fotos$/.test(ruta) ? [] : s.parte); }
    if (/\/dictado$/.test(ruta)) return copia({ propuesta: { vacia: false, sinBloque: [], datosRetirados: [], ...s.propuesta }, avisos: {} });
    const hacer = () => { if (/\/tramos$/.test(ruta)) s.parte.tiempo = tiempo(b.minutos); else s.guardar(b); };
    if (s.alMandar) await s.alMandar(ruta, hacer);
    hacer();
    return copia(s.parte);
  };
  /** La próxima vez entra (o no) y la respuesta no vuelve. */
  s.sinRespuesta = ({ llega = true, fallo = perdida, solo = /./ } = {}) => { s.alMandar = (ruta, hacer) => { if (!solo.test(ruta)) return; s.alMandar = null; if (llega) hacer(); throw fallo(); }; };
  return s;
}
/** El parte abierto. `teclas` es lo que hay guardado en el móvil. */
async function abrir(s, teclas = {}, { lleno = false } = {}) {
  const b = cargarDashboard(RAIZ);
  b.ctx.localStorage = {
    get length() { return Object.keys(teclas).length; }, key: (i) => Object.keys(teclas)[i] ?? null, getItem: (k) => teclas[k] ?? null,
    setItem: (k, v) => { if (lleno) throw new Error('QuotaExceeded'); teclas[k] = String(v); }, removeItem: (k) => { delete teclas[k]; },
  };
  Object.assign(b.ctx, { appMerchantId: 1, appUserRole: 'admin', setInterval: () => 1, clearInterval() {} });
  b.ctx.cuentaDeEsteMovil = () => '1:titular:admin';
  b.ctx.confirm = () => true;
  const c = b.mk('div'); b.ctx.document.body.appendChild(c);
  const pintar = async () => { await b.ctx.renderParteDetailView(c, 7, { apiRequest: s.api }); await pausa(); };
  await pintar();
  const f = {
    b, c, teclas, pintar,
    dictar: async (t = 'Purgado y dos codos') => { const x = con(c, 'data-dictado-texto')[0]; x.value = t; x.disparar('input'); con(c, 'data-dictado-ordenar')[0].disparar('click'); await pausa(); },
    anadir: async () => { con(c, 'data-propuesta-confirmar')[0].disparar('click'); await pausa(60); },
    unds: async (i, v) => { const u = con(c, 'data-propuesta-unds')[i]; u.value = v; u.disparar('input'); await pausa(); },
    propuesta: () => con(c, 'data-propuesta').length,
    cuadro: () => con(c, 'data-dictado-texto')[0].value,
    aviso: () => con(c, 'data-dictado-no-guardado').map((x) => x.textContent).join(''),
    enPantalla: () => con(c, 'data-linea-desc').map((x) => x.value),
  };
  return f;
}
const TRES = ['2 Revisar', '1 Purgado', '2 Codo'];
/** Se ha vuelto a leer el parte y se sigue pudiendo pulsar: se corrigió algo, así que la propuesta sigue ahí. */
async function perdidaYReleida(s, f, corrige = ['1', '5']) { await f.dictar(); s.sinRespuesta(); await f.anadir(); await f.unds(...corrige); await f.pintar(); }

test('2198ac ① la respuesta se pierde, se sale y se vuelve a entrar: las líneas están una vez, y ya no se ofrecen', async () => {
  for (const fallo of [perdida, cortada, () => no(502, null)]) {
    const s = servidor(); const teclas = {}; const f = await abrir(s, teclas);
    await f.dictar(); s.sinRespuesta({ fallo }); await f.anadir();
    assert.equal(f.aviso(), NO_SE_GUARDO);
    assert.deepEqual(s.lineas(), TRES, '🔴 SUELO: no ha entrado');
    const g = await abrir(s, teclas);
    if (g.propuesta()) await g.anadir();
    assert.deepEqual(s.lineas(), TRES, '🔴 lo dictado está dos veces en el parte');
    assert.deepEqual([g.propuesta(), g.cuadro(), Object.keys(teclas)], [0, '', []]);
    assert.deepEqual(g.enPantalla().sort(), ['Codo', 'Purgado', 'Revisar']);
  }
});

test('2198ac ② sin salir, se vuelve a pulsar: se mira, no se manda otra vez y queda como si hubiera salido bien', async () => {
  for (const lleno of [false, true]) {
    const s = servidor(); const f = await abrir(s, {}, { lleno });
    await f.dictar(); s.sinRespuesta(); await f.anadir();
    // Mientras, la oficina apunta otra: tampoco se pierde.
    s.parte.lineas.push({ id: 'z', bloque: 'materiales', unds: 7, descripcion: 'Tubo' });
    await f.anadir();
    assert.deepEqual([s.lineas(), s.mandados()], [[...TRES, '7 Tubo'], 1], '🔴 se ha mandado otra vez');
    assert.deepEqual([f.propuesta(), f.aviso(), f.enPantalla().length], [0, '', 4]);
  }
});

test('2198ac ③ no había entrado: se manda entero, una vez, sin pisar lo que otro haya apuntado', async () => {
  for (const otra of [false, true]) {
    const s = servidor(); const f = await abrir(s);
    await f.dictar(); s.sinRespuesta({ llega: false }); await f.anadir();
    if (otra) s.parte.lineas.push({ id: 'z', bloque: 'materiales', unds: 7, descripcion: 'Tubo' });
    await f.anadir();
    assert.deepEqual(s.lineas(), otra ? ['2 Revisar', '7 Tubo', '1 Purgado', '2 Codo'] : TRES);
    assert.deepEqual([f.propuesta(), f.aviso(), f.enPantalla().length], [0, '', otra ? 4 : 3]);
  }
});

test('2198ac ④ si no se puede mirar, no se manda a ciegas: lo dice y la propuesta sigue', async () => {
  for (const alLeer of [() => { throw cortada(); }, () => { throw no(503, 'x'); }, () => null, () => ({})]) {
    const s = servidor(); const f = await abrir(s);
    await f.dictar(); s.sinRespuesta(); await f.anadir();
    s.alLeer = alLeer; await f.anadir();
    assert.deepEqual([s.mandados(), f.aviso(), f.propuesta()], [1, NO_SE_GUARDO, 2], '🔴 reenvía sin saber');
    s.alLeer = null; await f.anadir();
    assert.deepEqual([s.lineas(), s.mandados()], [TRES, 1]);
  }
});

test('2198ac ⑤ quien quiera lo mismo dos veces, puede: el primero ya estaba contestado', async () => {
  const s = servidor(); const f = await abrir(s);
  await f.dictar(); await f.anadir(); await f.dictar(); const antes = s.llamadas.length; await f.anadir();
  assert.deepEqual(s.lineas(), [...TRES, '1 Purgado', '2 Codo']);
  assert.deepEqual(s.llamadas.slice(antes), ['PATCH '], 'sin nada en duda no se pregunta');
  // Y tras una perdida que ya se vio en el parte.
  await f.dictar(); s.sinRespuesta(); await f.anadir(); await f.pintar();
  assert.equal(s.lineas().length, 7);
  await f.dictar(); await f.anadir();
  assert.equal(s.lineas().length, 9, '🔴 no deja añadir otra vez lo mismo');
});

test('2198ac ⑥ corregida después de perderse la respuesta: se corrige la que entró, no se añade otra', async () => {
  const s = servidor(); const f = await abrir(s);
  await perdidaYReleida(s, f);
  assert.equal(f.propuesta(), 2, '🔴 SUELO: se ha perdido lo corregido');
  await f.anadir();
  assert.deepEqual(s.lineas(), ['2 Revisar', '1 Purgado', '5 Codo']);
  assert.deepEqual(s.parte.lineas.map((l) => l.id), ['a', 'n1', 'n2'], '🔴 pierde su id, y con él el precio de la oficina');
  // La que se quedó sin cantidad se añade ella sola.
  const t = servidor(); const g = await abrir(t);
  await g.dictar(); await g.unds(0, ''); t.sinRespuesta(); await g.anadir();
  assert.deepEqual(t.lineas(), ['2 Revisar', '2 Codo']);
  await g.unds(0, '3'); await g.pintar(); await g.anadir();
  assert.deepEqual(t.lineas(), ['2 Revisar', '2 Codo', '3 Purgado']);
});

test('2198ac ⑦ vuelta a ordenar tras perderse la respuesta: lo que ya está no se repite, y lo nuevo entra', async () => {
  const s = servidor(); const f = await abrir(s);
  await f.dictar(); s.sinRespuesta(); await f.anadir();
  s.propuesta = { mano_obra: [{ unds: 4, descripcion: 'Prueba' }, { unds: 1, descripcion: 'Purgado' }], materiales: [{ unds: 2, descripcion: 'Codo' }] };
  await f.dictar('Purgado y dos codos y cuatro pruebas'); await f.anadir();
  assert.deepEqual(s.lineas(), [...TRES, '4 Prueba']);
  // Dos codos más, dichos en la misma: el que ya está vale por uno.
  const t = servidor(); const g = await abrir(t);
  await g.dictar(); t.sinRespuesta(); await g.anadir();
  t.propuesta = { mano_obra: [], materiales: [{ unds: 2, descripcion: 'Codo' }, { unds: 2, descripcion: 'Codo' }] };
  await g.dictar('Dos codos y otros dos codos'); await g.anadir();
  assert.deepEqual(t.lineas(), [...TRES, '2 Codo']);
});

test('2198ac ⑧ con la duda no se manda ni se calla: se enseña lo que hay, y si se vuelve a pulsar, entra', async () => {
  const s = servidor(); const f = await abrir(s);
  await f.dictar(); s.sinRespuesta({ llega: false }); await f.anadir();
  s.parte.lineas.push({ id: 'z', bloque: 'materiales', unds: 2, descripcion: 'Codo' }); // ¿la mía o la de otro?
  await f.anadir();
  assert.deepEqual([s.mandados(), f.aviso(), f.propuesta(), f.enPantalla().length], [1, NO_SE_GUARDO, 2, 2]);
  await f.anadir();
  assert.deepEqual(s.lineas(), ['2 Revisar', '2 Codo', '1 Purgado', '2 Codo']);
  // La oficina cambió la cantidad de una que entró: entró, y manda la oficina.
  const t = servidor(); const g = await abrir(t);
  await g.dictar(); t.sinRespuesta(); await g.anadir(); t.parte.lineas[2].unds = 9; await g.anadir();
  assert.deepEqual([t.lineas(), t.mandados(), g.aviso(), g.propuesta()], [['2 Revisar', '1 Purgado', '9 Codo'], 1, '', 0]);
  // Y si además se corrigió aquí, no se elige por nadie.
  const u = servidor(); const h = await abrir(u);
  await perdidaYReleida(u, h); u.parte.lineas[2].unds = 9; await h.anadir();
  assert.deepEqual([u.lineas(), h.aviso()], [['2 Revisar', '1 Purgado', '9 Codo'], NO_SE_GUARDO]);
});

test('2198ac ⑨ YaQu dijo que no, o el móvil estaba sin línea: aquello no entró, y la igual de otro no lo sustituye', async () => {
  for (const [fallo, onLine] of [[() => no(400, 'lineas_invalidas'), true], [cortada, false]]) {
    const s = servidor(); const f = await abrir(s);
    f.b.ctx.navigator.onLine = onLine;
    await f.dictar(); s.sinRespuesta({ llega: false, fallo }); await f.anadir();
    f.b.ctx.navigator.onLine = true;
    s.parte.lineas.push({ id: 'x', bloque: 'mano_obra', unds: 1, descripcion: 'Purgado' }, { id: 'y', bloque: 'materiales', unds: 2, descripcion: 'Codo' });
    await f.pintar(); await f.anadir();
    assert.equal(s.lineas().length, 5, '🔴 se ha perdido lo dictado');
  }
});

test('2198ac ⑩ dos sin respuesta seguidas, haya entrado la segunda o no', async () => {
  for (const llega of [true, false]) {
    const s = servidor(); const f = await abrir(s);
    await perdidaYReleida(s, f);
    s.sinRespuesta({ llega }); await f.anadir();
    await f.anadir();
    assert.deepEqual([s.lineas(), f.aviso()], [['2 Revisar', '1 Purgado', '5 Codo'], ''], `la segunda ${llega ? 'entró' : 'no entró'}`);
  }
});

test('2198ac ⑪ el tiempo dicho tampoco se apunta dos veces, y si no se puede saber, no se manda', async () => {
  const con90 = { ...DOS, minutosDichos: 90 };
  const s = servidor(); s.propuesta = con90; const f = await abrir(s);
  await f.dictar(); s.sinRespuesta({ solo: /tramos/ }); await f.anadir();
  assert.deepEqual([s.mandados('POST /tramos'), s.mandados()], [1, 0], '🔴 SUELO');
  const sinTiempo = { ...copia(s.parte), tiempo: null };
  s.alLeer = () => sinTiempo; await f.anadir();
  assert.deepEqual([s.mandados('POST /tramos'), s.mandados(), f.aviso()], [1, 0, NO_SE_GUARDO]);
  s.alLeer = null; await f.anadir();
  assert.deepEqual([s.mandados('POST /tramos'), s.lineas()], [1, TRES], '🔴 el tiempo se ha apuntado dos veces');
  // Quitado por la oficina el tiempo que entró, con las líneas ya dentro: no vuelve.
  const t = servidor(); t.propuesta = con90; const g = await abrir(t);
  await g.dictar(); t.sinRespuesta({ solo: /7$/ }); await g.anadir(); t.parte.tiempo = tiempo(0); await g.anadir();
  assert.deepEqual([t.mandados('POST /tramos'), t.lineas()], [1, TRES]);
});

test('2198ac ⑫ firmado mientras tanto: se enseña el parte como está y no se manda nada', async () => {
  for (const llega of [true, false]) {
    const s = servidor(); const f = await abrir(s);
    await f.dictar(); s.sinRespuesta({ llega }); await f.anadir();
    s.parte.estado = 'firmado'; s.parte.puedeEditarContenido = { ok: false, motivo: 'firmado' };
    await f.anadir();
    assert.deepEqual([s.mandados(), con(f.c, 'data-propuesta-confirmar').length], [1, 0]);
    assert.equal(con(f.c, 'data-parte-sin-subir').length, llega ? 0 : 1, llega ? '🔴 dice que no se ha guardado lo que está' : '🔴 se ha perdido y no se dice');
  }
});

test('2198ac ⑬ una línea a mano cuya respuesta se pierde tampoco entra dos veces', async () => {
  for (const salir of [false, true]) {
    const s = servidor(); const teclas = {}; let f = await abrir(s, teclas);
    con(f.c, 'data-bloque', 'materiales')[0].disparar('click'); await pausa();
    const u = con(f.c, 'data-nueva-unds')[0]; const d = con(f.c, 'data-nueva-desc')[0];
    u.value = '5'; u.disparar('input'); d.value = 'Tubo'; d.disparar('input'); s.sinRespuesta(); u.disparar('change'); await pausa(60);
    assert.deepEqual(s.lineas(), ['2 Revisar', '5 Tubo'], '🔴 SUELO');
    if (salir) f = await abrir(s, teclas); else con(f.c, 'data-bloque', 'materiales')[0].disparar('click');
    await pausa(80);
    assert.deepEqual(s.lineas(), ['2 Revisar', '5 Tubo']);
  }
});
