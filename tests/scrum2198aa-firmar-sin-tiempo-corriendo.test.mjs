// SCRUM-2198aa · FIRMAR CON EL TIEMPO CORRIENDO EN OTRO MÓVIL, y cuatro restos de 2198z. Nueve casos fallan con el código de 2198z; los otros cuatro son controles.
//
// ① Antes de abrir la firma se relee el tiempo: si corre en YaQu, no se abre. Sin cobertura, si falla o si tarda, decide lo del móvil. Dos toques, un pad.
// ② La copia con la cuenta en el nombre caduca a los siete días aunque su dueño no vuelva. ③ Lo dictado que ya entró en el parte no sale como no guardado.
// ④ Lo que una pestaña quita de la caja, la otra no lo vuelve a guardar. ⑤ Una foto que no se quita o un texto que no se guarda, se dice; y el tiempo a mano
// de un parte ya firmado dice la frase de YaQu.
import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { cargarDashboard, todos } from './_banco-vistas.mjs';

const RAIZ = path.resolve(import.meta.dirname, '..');

export const MUTACIONES_QUE_ME_TUMBAN = [
  { fichero: 'public/dashboard/js/parteDetailView.js', de: 'try { await releerElTiempo(); } finally', a: 'try { } finally', cae: '① arrancado en otro móvil' },
  { fichero: 'public/dashboard/js/parteDetailView.js', de: 'repintarElTiempo(contenedor, parte, parteId, pedir, enYaqu);', a: ';', cae: '① arrancado en otro móvil' },
  { fichero: 'public/dashboard/js/parteDetailView.js', de: "esperarLoQueLaRed(pedir('/admin/partes/' + parteId), ESPERA_ANTES_DE_FIRMAR_MS)", a: "esperarLoQueLaRed(pedir('/admin/partes/' + parteId))", cae: '① sin cobertura' },
  { fichero: 'public/dashboard/js/parteDetailView.js', de: "if (navigator.onLine === false || typeof window.esperarLoQueLaRed !== 'function') return;", a: '', cae: '① sin cobertura' },
  { fichero: 'public/dashboard/js/parteDetailView.js', de: '|| parte.tiempo !== elDeAntes) return;', a: ') return;', cae: '① parado aquí' },
  { fichero: 'public/dashboard/js/parteDetailView.js', de: 'if (abriendoLaFirma || hayPadDeFirmaAbierto()) return;', a: '', cae: '① dos toques' },
  { fichero: 'public/dashboard/js/parteDetailView.js', de: 'finally { abriendoLaFirma = false; }', a: 'finally { }', cae: '① dos toques' },
  { fichero: 'public/dashboard/js/parteDetailView.js', de: 'fresco.tiempoRecienLeido = true;', a: '', cae: '① con el parte cambiado' },
  { fichero: 'public/dashboard/js/parteDetailView.js', de: '    tirarLasCaducadas();\n', a: '', cae: '② la copia' },
  { fichero: 'public/dashboard/js/parteDetailView.js', de: 'if (g && !(Number(g.guardadoEn) > Date.now() - VIDA_DEL_BORRADOR_MS)) window.localStorage.removeItem(k);', a: 'window.localStorage.removeItem(k);', cae: '② la copia' },
  { fichero: 'public/dashboard/js/parteDetailView.js', de: 'loDictadoYaEntro(escrito.sueltos.dictado, parte) ? {} :', a: '', cae: '③ lo dictado que' },
  { fichero: 'public/dashboard/js/parteDetailView.js', de: 'guardarBorradorDelDictado(parteId, { mandado:', a: 'void (parteId, { mandado:', cae: '③ lo dictado que' },
  { fichero: 'public/dashboard/js/parteDetailView.js', de: 'if (confirmadas.lineas.length && !confirmadas.sinCantidad) guardar', a: 'if (confirmadas.lineas.length) guardar', cae: '③ con la menor duda' },
  { fichero: 'public/dashboard/js/parteDetailView.js', de: 'JSON.stringify(b[p]) !== JSON.stringify(cambios[p]); })) delete b.mandado;', a: 'JSON.stringify(b[p]) !== JSON.stringify(cambios[p]); })) void 0;', cae: '③ con la menor duda' },
  { fichero: 'public/dashboard/js/parteDetailView.js', de: 'parte, m.sabidas).length === 0;', a: 'parte, []).length === 0;', cae: '③ con la menor duda' },
  { fichero: 'public/dashboard/js/parteDetailView.js', de: '      olvidarLoQuitadoEnOtraPestana(parteId, yaEscrito, suelto);\n', a: '', cae: '④ «Quitar»' },
  { fichero: 'public/dashboard/js/parteDetailView.js', de: 'if (e.sueltos && !hay.sueltos && igual(e.sueltos, mio.sueltos)) e.sueltos = null;', a: '', cae: '④ «Quitar»' },
  { fichero: 'public/dashboard/js/parteDetailView.js', de: 'if (!hay[que][k] && igual(e[que][k], mio[que][k])) delete e[que][k];', a: '', cae: '④ «Quitar»' },
  { fichero: 'public/dashboard/js/parteDetailView.js', de: 'return esta(hay.nuevas, f) || !esta(mio.nuevas, f);', a: 'return true;', cae: '④ «Quitar»' },
  { fichero: 'public/dashboard/js/parteDetailView.js', de: "if (e.punto && !hay.punto && e.punto === mio.punto) e.punto = '';", a: '', cae: '④ «Quitar»' },
  { fichero: 'public/dashboard/js/parteDetailView.js', de: "&& !leerBorradorDelDictado(parteId)) suelto.dictado = '';", a: '&& !leerBorradorDelDictado(parteId)) void 0;', cae: '④ la que aún tenía' },
  { fichero: 'public/dashboard/js/parteDetailView.js', de: 'LO_MIO[clave] = loDeAhora; // solo lo que ha quedado', a: '// solo lo que ha quedado', cae: '④ «Quitar»' },
  { fichero: 'public/dashboard/js/parteDetailView.js', de: '      var loDeAhora = JSON.stringify(e);\n', a: '      var loDeAhora = JSON.stringify(e); LO_MIO[clave] = loDeAhora;\n', cae: '④ lo que no cupo' },
  { fichero: 'public/dashboard/js/parteFotos.js', de: "return fraseDelError(e) || (window.PARTE_TEXTOS || {}).noSeGuardoElCambio || '';", a: 'return fraseDelError(e);', cae: '⑤ una foto' },
  { fichero: 'public/dashboard/js/parteFotos.js', de: "if (!quitada && e && e.code === 'not_found')", a: 'if (false)', cae: '⑤ una foto' },
  { fichero: 'public/dashboard/js/parteFotos.js', de: 'quitada ? fraseDelError(e) : fraseDeNoGuardado(e)', a: 'fraseDeNoGuardado(e)', cae: '⑤ una foto' },
  { fichero: 'public/dashboard/js/parteDetailView.js', de: 'suFrase || TEXTOS.noSeGuardoElCambio', a: 'TEXTOS.noSeGuardoElCambio', cae: '⑤ el tiempo a mano' },
  { fichero: 'public/dashboard/js/parteDetailView.js', de: "var suFrase = e && e.code === 'parte_locked' &&", a: 'var suFrase = e &&', cae: '⑤ el tiempo a mano' },
];

const PARA_ANTES = 'Para el tiempo antes de firmar';
const NO_SE_GUARDO = 'No se ha podido guardar el cambio — vuelve a intentarlo';
const ANA = '1:titular:admin';
const DIA = 24 * 3600 * 1000;
const copia = (x) => JSON.parse(JSON.stringify(x));
const attr = (n, a) => (n && n.getAttribute ? n.getAttribute(a) : null);
const con = (c, a, v) => todos(c).filter((x) => attr(x, a) !== null && (v === undefined || attr(x, a) === v));
const texto = (n) => [n, ...todos(n)].map((x) => (x.children && x.children.length ? '' : x.textContent || '')).join(' ');
const pausa = (ms = 20) => new Promise((r) => setTimeout(r, ms));
const no = (status, code, data) => Object.assign(new Error(`API ${status}`), { status, code, data });
const sinRed = () => Object.assign(new Error('Failed to fetch'), { sinRed: true });
const perdida = () => Object.assign(new Error('vencida'), { incierto: true });

const tiempo = (corre) => ({
  hoy: '2026-12-28', zona: 'Europe/Madrid', totalCerradosMin: corre ? 0 : 45, tramos: [{ id: 3, inicio: '2026-12-28T08:00:00.000Z', fin: corre ? null : '2026-12-28T08:45:00.000Z',
    minutos: null, origen: 'fichaje', dia: '2026-12-28', inicioHora: '09:00', finHora: corre ? null : '09:45', inicioPared: '2026-12-28T09:00', corriendo: corre, duracionMin: corre ? null : 45 }],
});
const PROPUESTA = { propuesta: { vacia: false, sinBloque: [], datosRetirados: [], mano_obra: [{ unds: 1, descripcion: 'Purgado' }], materiales: [{ unds: 2, descripcion: 'Codo' }] }, avisos: {} };

function servidor(mas = {}) {
  const s = { lecturas: 0, alLeer: null, alMandar: null, mandado: [], parte: {
    id: 7, numero: 'PT-7', clienteNombre: 'Cliente', jobId: 70, fecha: '2026-12-28T08:00:00.000Z', obra: 'Obra', referencia: '', entrada: '08:00', salida: '', tecnicos: [], tipo: null, notas: '',
    lineas: [{ id: 'a', bloque: 'mano_obra', unds: 2, descripcion: 'Revisar' }], queHayQueHacerPropio: [], fotos: [], tiempo: tiempo(false), huella: 'H0',
    estado: 'borrador', firmoElCliente: false, firmoElTecnico: false, puedeEditarContenido: { ok: true, motivo: null }, puedeEditarPrecios: { ok: true, motivo: null }, ...mas } };
  s.firmar = () => { s.parte.estado = 'firmado'; s.parte.puedeEditarContenido = { ok: false, motivo: 'El parte está firmado.' }; };
  s.guardar = (b) => { Object.assign(s.parte, b); if (b.lineas) s.parte.lineas = b.lineas.map((l, i) => ({ ...l, id: l.id || `n${i}` })); };
  s.api = async (ruta, op = {}) => {
    if (!op.method || op.method === 'GET') {
      s.lecturas += 1;
      if (s.alLeer) { const r = await s.alLeer(ruta); if (r !== undefined) return r; }
      return copia(/\/fotos$/.test(ruta) ? s.parte.fotos : s.parte);
    }
    const b = op.body ? JSON.parse(op.body) : null;
    s.mandado.push([op.method, ruta.replace('/admin/partes/7', ''), b]);
    if (s.alMandar) { const r = await s.alMandar(op.method, ruta, b); if (r !== undefined) return r; }
    if (/\/dictado$/.test(ruta)) return copia(PROPUESTA);
    if (!s.parte.puedeEditarContenido.ok) throw no(409, 'parte_locked', { message: 'El parte está firmado.' });
    if (op.method === 'PATCH') s.guardar(b);
    return copia(s.parte);
  };
  return s;
}
/** Una pestaña con el parte abierto. `teclas` es el almacén del móvil: dos pestañas comparten el mismo. */
async function abrir(s, teclas = {}, { cuenta = ANA, lleno = null } = {}) {
  const b = cargarDashboard(RAIZ);
  b.ctx.localStorage = {
    get length() { return Object.keys(teclas).length; }, key: (i) => Object.keys(teclas)[i] ?? null, getItem: (k) => teclas[k] ?? null,
    setItem: (k, v) => { if (lleno && lleno.si) throw new Error('QuotaExceeded'); teclas[k] = String(v); }, removeItem: (k) => { delete teclas[k]; },
  };
  Object.assign(b.ctx, { appMerchantId: 1, appUserRole: 'admin', setInterval: () => 1, clearInterval() {} });
  b.ctx.cuentaDeEsteMovil = () => cuenta;
  b.ctx.confirm = () => true;
  const plazos = [];
  const deVerdad = b.ctx.esperarLoQueLaRed;
  assert.equal(typeof deVerdad, 'function', '🔴 SUELO: no está cargado `api.js`');
  b.ctx.esperarLoQueLaRed = (p, ms) => { plazos.push(ms); return deVerdad(p, ms && ms <= 5000 ? 40 : 60000); };
  const c = b.mk('div'); b.ctx.document.body.appendChild(c);
  const pads = [];
  const pintar = async () => { await b.ctx.renderParteDetailView(c, 7, { apiRequest: s.api, abrirPad: (p) => pads.push(p), firmar: async () => ({}) }); await pausa(); };
  await pintar();
  const f = {
    b, c, teclas, pads, plazos, pintar,
    uno: (a, v) => con(c, a, v)[0],
    pulsar: async (a, v) => { con(c, a, v)[0].disparar('click'); await pausa(80); },
    firma: (cual = '') => con(c, `data-parte-firmar${cual}`)[0],
    aviso: () => con(c, 'data-parte-firma-rechazada').map((x) => x.textContent),
    deTiempo: () => con(c, 'data-tramo-aviso').map((x) => x.textContent).join(''),
    deFotos: () => con(c, 'data-parte-fotos-aviso').map((x) => (x.hidden ? '' : x.textContent)).join(''),
    teclear: async (a, v) => { const x = con(c, a)[0]; x.value = v; x.disparar('input'); await pausa(); },
    escribir: async (x, v) => { x.value = v; x.disparar('input'); x.disparar('change'); await pausa(); },
    caja: () => { const k = con(c, 'data-parte-sin-subir')[0]; return k ? texto(k).replace(/\s+/g, ' ') : null; },
    quitar: async () => { con(c, 'data-parte-sin-subir-quitar')[0].disparar('click'); await pausa(); },
  };
  return f;
}

test('2198aa ① arrancado en otro móvil con la ficha abierta: ni el cliente ni el técnico firman, y se ve para poder pararlo', async () => {
  for (const cual of ['', '-tecnico']) {
    const s = servidor(); const f = await abrir(s);
    s.parte.tiempo = tiempo(true);
    f.firma(cual).disparar('click');
    assert.equal(f.firma(cual).disabled, true, 'mientras se pregunta, el botón está apagado');
    await pausa(80);
    assert.deepEqual([f.pads.length, f.aviso()], [0, [PARA_ANTES]], '🔴 se abre la firma con el tiempo corriendo');
    assert.ok(f.uno('data-tramo-parar'), '🔴 pide parar y no enseña con qué');
    assert.equal(f.firma(cual).disabled, false);
    assert.deepEqual(f.plazos, [3000]);
  }
  // Y al revés: aquí corría y ya lo ha parado otro.
  const s = servidor({ tiempo: tiempo(true) }); const f = await abrir(s);
  s.parte.tiempo = tiempo(false);
  await f.pulsar('data-parte-firmar');
  assert.deepEqual([f.pads.length, f.aviso()], [1, []]);
});

test('2198aa ① sin cobertura, si falla o si tarda, decide lo que hay en el móvil, y firmar no se queda esperando', async () => {
  for (const [corre, abre] of [[false, 1], [true, 0]]) {
    for (const alLeer of [() => { throw sinRed(); }, () => { throw no(503, 'x'); }, () => new Promise(() => {}), () => ({ ...copia(servidor().parte), tiempo: null })]) {
      const s = servidor({ tiempo: tiempo(corre) }); const f = await abrir(s);
      s.alLeer = alLeer;
      await f.pulsar('data-parte-firmar');
      assert.deepEqual([f.pads.length, f.aviso().length, f.firma().disabled], [abre, 1 - abre, false]);
    }
  }
  const s = servidor(); const f = await abrir(s);
  f.b.ctx.navigator.onLine = false; const antes = s.lecturas;
  await f.pulsar('data-parte-firmar');
  assert.deepEqual([s.lecturas - antes, f.pads.length], [0, 1], 'sin línea ni se pregunta');
});

test('2198aa ① parado aquí mientras se pregunta: vale lo de aquí, que es más nuevo', async () => {
  const s = servidor({ tiempo: tiempo(true) }); const f = await abrir(s);
  let suelta; s.alLeer = () => new Promise((r) => { suelta = () => r({ ...copia(s.parte), tiempo: tiempo(true) }); });
  f.firma().disparar('click'); await pausa(5);
  s.alMandar = () => ({ tiempo: tiempo(false) });
  f.uno('data-tramo-parar').disparar('click'); await pausa(10);
  assert.equal(f.uno('data-tramo-parar'), undefined, '🔴 SUELO: no se ha parado');
  suelta(); await pausa(60);
  assert.equal(f.uno('data-tramo-parar'), undefined, '🔴 vuelve a correr');
  assert.equal(f.pads.length, 1);
});

test('2198aa ① dos toques seguidos, en el mismo botón o en los dos, abren una firma; y después se puede volver a firmar', async () => {
  for (const cuales of [['', ''], ['', '-tecnico'], ['-tecnico', '']]) {
    const s = servidor(); const f = await abrir(s);
    cuales.forEach((x) => f.firma(x).disparar('click')); await pausa(80);
    assert.equal(f.pads.length, 1, '🔴 se han abierto dos firmas');
    await f.pulsar('data-parte-firmar');
    assert.equal(f.pads.length, 2);
  }
});

test('2198aa ① con el parte cambiado por otro se relee una vez, no dos', async () => {
  const s = servidor(); const f = await abrir(s);
  s.alMandar = (m, r, b) => { s.guardar(b); return { ...copia(s.parte), huella: 'H2', huellaDeAntes: 'H1' }; };
  await f.escribir(con(f.c, 'data-parte-campo', 'notas')[0], 'Mía');
  const antes = s.lecturas;
  await f.pulsar('data-parte-firmar');
  assert.deepEqual([s.lecturas - antes, f.pads.length], [1, 1]);
});

test('2198aa ② la copia con la cuenta en el nombre caduca a los siete días aunque su dueño no vuelva', async () => {
  const de = (dias) => JSON.stringify({ texto: 'De Luis', cambios: {}, cuenta: '1:9:tecnico', guardadoEn: Date.now() - dias * DIA });
  const teclas = {
    'yaqu_parte_dictado_7:1:9:tecnico': de(8), 'yaqu_parte_lista_7:1:9:tecnico': de(8), 'yaqu_parte_dictado_12:1:9:tecnico': de(8),
    'yaqu_parte_dictado_8:1:9:tecnico': de(6), 'yaqu_parte_lista_9:1:9:tecnico': '{roto', otra_7: de(8),
  };
  await abrir(servidor(), teclas);
  assert.deepEqual(Object.keys(teclas).sort(), ['otra_7', 'yaqu_parte_dictado_8:1:9:tecnico', 'yaqu_parte_lista_9:1:9:tecnico']);
});

/** Dictado, ordenado y «Añadir al parte» sin que vuelva la respuesta. `llega`: ¿entró en YaQu? */
async function dictadoSinRespuesta({ llega = true, sinCantidad = false } = {}) {
  const s = servidor(); const f = await abrir(s);
  await f.teclear('data-dictado-texto', 'Purgado y dos codos');
  await f.pulsar('data-dictado-ordenar');
  assert.equal(con(f.c, 'data-propuesta').length, 2, '🔴 SUELO: no hay propuesta');
  if (sinCantidad) { const u = con(f.c, 'data-propuesta-unds')[1]; u.value = ''; u.disparar('input'); await pausa(); }
  s.alMandar = (m, r, b) => { if (m === 'PATCH') { if (llega) s.guardar(b); throw perdida(); } };
  await f.pulsar('data-propuesta-confirmar');
  s.alMandar = null;
  return { s, f };
}
const FRASE = /El parte ya está firmado\. Esto que escribiste no se ha guardado\..*Purgado y dos codos/;

test('2198aa ③ lo dictado que ya entró como líneas no sale como no guardado, ni al firmarse ni al volver a abrir', async () => {
  const { s, f } = await dictadoSinRespuesta();
  assert.equal(s.parte.lineas.length, 3, '🔴 SUELO: no ha entrado');
  s.firmar(); await f.pintar();
  assert.equal(f.caja(), null, '🔴 dice que no se ha guardado lo que está en el parte');
  assert.deepEqual(Object.keys(f.teclas), []);
  // Con algo más que sí se ha perdido, se dice solo eso. Y con la app cerrada por medio.
  const o = await dictadoSinRespuesta();
  o.s.firmar(); o.f.uno('data-parte-punto-nuevo').value = 'Cambiar junta'; await o.f.pintar();
  assert.match(o.f.caja(), /Cambiar junta/); assert.doesNotMatch(o.f.caja(), /dos codos/);
  const g = await abrir(o.s, o.f.teclas);
  assert.match(g.caja(), /Cambiar junta/); assert.doesNotMatch(g.caja(), /dos codos/);
});

test('2198aa ③ con la menor duda se sigue avisando: no llegó, quedó una sin cantidad, se siguió dictando, o la línea ya estaba o es otra', async () => {
  const casos = {
    'no llegó': [{ llega: false }],
    'quedó una sin cantidad': [{ sinCantidad: true }],
    'se siguió dictando': [{}, async (s, f) => { await f.teclear('data-dictado-texto', 'Purgado y dos codos y una llave'); }],
    'se corrigió después': [{}, async (s, f) => { const u = con(f.c, 'data-propuesta-unds')[1]; u.value = '5'; u.disparar('input'); await pausa(); }],
    'la cambió la oficina': [{}, async (s) => { s.parte.lineas[2].unds = 9; }],
  };
  for (const [que, [como, luego]] of Object.entries(casos)) {
    const { s, f } = await dictadoSinRespuesta(como);
    if (luego) await luego(s, f);
    s.firmar(); await f.pintar();
    assert.match(f.caja() || '', FRASE, `🔴 ${que}: se calla`);
  }
  // Dos líneas iguales a las dictadas que ya estaban antes de mandarlas no son las dictadas.
  const s = servidor({ lineas: [{ id: 'x', bloque: 'mano_obra', unds: 1, descripcion: 'Purgado' }, { id: 'y', bloque: 'materiales', unds: 2, descripcion: 'Codo' }] }); const f = await abrir(s);
  await f.teclear('data-dictado-texto', 'Purgado y dos codos'); await f.pulsar('data-dictado-ordenar');
  s.alMandar = () => { throw perdida(); }; await f.pulsar('data-propuesta-confirmar'); s.alMandar = null;
  s.firmar(); await f.pintar();
  assert.match(f.caja() || '', FRASE);
});

test('2198aa ④ «Quitar» en una pestaña: la otra ni lo enseña ni lo vuelve a guardar', async () => {
  const s = servidor(); const teclas = {}; const f = await abrir(s, teclas);
  s.alMandar = () => { throw sinRed(); };
  await f.escribir(con(f.c, 'data-parte-campo', 'notas')[0], 'Mis notas');
  await f.escribir(con(f.c, 'data-linea-desc', '0')[0], 'Revisar todo');
  await f.pulsar('data-bloque', 'materiales');
  con(f.c, 'data-nueva-unds')[0].value = '5'; await f.escribir(con(f.c, 'data-nueva-desc')[0], 'Tubo'); con(f.c, 'data-nueva-desc')[0].disparar('blur'); await pausa(40);
  f.uno('data-parte-punto-nuevo').value = 'Junta'; await f.pulsar('data-parte-punto-anadir');
  await f.teclear('data-dictado-texto', 'He dictado esto');
  s.alMandar = null; s.firmar(); await f.pintar();
  for (const x of [/Mis notas/, /Revisar todo/, /5 × Tubo/, /Junta/, /He dictado esto/]) assert.match(f.caja(), x, '🔴 SUELO');
  const g = await abrir(s, teclas);
  assert.match(g.caja(), /Mis notas.*Revisar todo.*5 × Tubo.*Junta.*He dictado esto/);
  await g.quitar();
  await f.pintar();
  assert.deepEqual([f.caja(), Object.keys(teclas)], [null, []], '🔴 la otra pestaña lo ha vuelto a guardar');
});

test('2198aa ④ la que aún tenía lo dictado en su casilla, tampoco; pero lo que escribió después se dice', async () => {
  for (const [sigue, queda] of [[null, null], ['Dictado y algo más', /Dictado y algo más/]]) {
    const s = servidor(); const teclas = {}; const f = await abrir(s, teclas);
    await f.teclear('data-dictado-texto', 'Dictado'); s.firmar();
    const g = await abrir(s, teclas); await g.quitar();
    if (sigue) f.uno('data-dictado-texto').value = sigue;
    await f.pintar();
    if (queda) assert.match(f.caja() || '', queda); else assert.equal(f.caja(), null, '🔴 vuelve lo quitado');
  }
});

test('2198aa ④ lo que no cupo en el móvil no lo ha quitado nadie: se sigue diciendo', async () => {
  const s = servidor(); const lleno = { si: true }; const f = await abrir(s, {}, { lleno });
  s.alMandar = () => { throw sinRed(); };
  await f.escribir(con(f.c, 'data-parte-campo', 'notas')[0], 'Mis notas');
  s.alMandar = null; s.firmar(); await f.pintar();
  assert.match(f.caja() || '', /Mis notas/);
  await f.pintar();
  assert.match(f.caja() || '', /Mis notas/, '🔴 se ha perdido');
});

test('2198aa ⑤ una foto que no se quita o un texto que no se guarda, se dice; y si ya estaba quitada, se enseña lo que queda', async () => {
  const fotos = [{ id: 501, url: '/x.jpg', texto: 'Antes', createdAt: '2026-12-28T08:00:00.000Z' }, { id: 502, url: '/y.jpg', texto: '', createdAt: '2026-12-28T08:00:00.000Z' }];
  for (const fallo of [no(503, 'tiempo_agotado', { error: 'tiempo_agotado' }), sinRed(), perdida()]) {
    const s = servidor({ fotos }); const f = await abrir(s); s.alMandar = () => { throw fallo; };
    await f.pulsar('data-parte-foto-quitar', '501');
    assert.equal(f.deFotos(), NO_SE_GUARDO, '🔴 no se quita y no se dice');
    assert.equal(con(f.c, 'data-parte-foto').length, 2);
    const g = await abrir(s);
    await g.escribir(con(g.c, 'data-parte-foto-texto', '501')[0], 'Después');
    assert.equal(g.deFotos(), NO_SE_GUARDO, '🔴 no se guarda y no se dice');
  }
  // La frase de YaQu, si la trae, manda.
  const s = servidor({ fotos }); const f = await abrir(s); s.alMandar = () => { throw no(409, 'parte_locked', { message: 'El parte está firmado.' }); };
  await f.pulsar('data-parte-foto-quitar', '501');
  assert.equal(f.deFotos(), 'El parte está firmado.');
  // El intento de antes llegó y la respuesta no: repetirlo da 404.
  s.parte.fotos = [fotos[1]]; s.alMandar = () => { throw no(404, 'not_found'); };
  await f.pulsar('data-parte-foto-quitar', '501');
  assert.deepEqual([con(f.c, 'data-parte-foto').length, f.deFotos()], [1, '']);
  // Quitada, y lo que falla es releer: no es «no se ha podido guardar».
  s.alMandar = () => null; s.alLeer = () => { throw sinRed(); };
  await f.pulsar('data-parte-foto-quitar', '502');
  assert.equal(f.deFotos(), '');
});

test('2198aa ⑤ el tiempo a mano de un parte ya firmado dice la frase de YaQu; lo que se puede repetir, lo de siempre', async () => {
  for (const [fallo, dice] of [
    [no(409, 'parte_locked', { message: 'El parte está firmado.' }), 'El parte está firmado.'], [no(409, 'parte_locked', {}), NO_SE_GUARDO],
    [no(503, 'tiempo_agotado', { error: 'tiempo_agotado' }), NO_SE_GUARDO], [no(400, 'otra', { message: 'interno' }), NO_SE_GUARDO],
  ]) {
    const s = servidor(); const f = await abrir(s); s.alMandar = () => { throw fallo; };
    f.uno('data-a-mano-h').value = '1';
    await f.pulsar('data-a-mano-anadir');
    assert.equal(f.deTiempo(), dice);
  }
});
