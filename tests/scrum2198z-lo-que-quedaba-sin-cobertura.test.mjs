// SCRUM-2198z · LO QUE QUEDABA DE LO ESCRITO SIN COBERTURA. Cada caso falla con el código de 2198w.
//
// ① «Quitar» un punto que falló, y otra vez después: se relee. ② Un número a medio teclear no sube solo. ③ No se pregunta contra algo que mandó
// este móvil. ④ Lo que se escribe mientras viaja un «Quitar» se queda. ⑤ Un parte firmado por otro se dice aunque se esté escribiendo.
// ⑥ Lo que ya no puede subir no se pregunta al salir. ⑦ La lista y el dictado dicen de qué cuenta son.
// ⑧ El aviso sin cobertura, también en las líneas: solo sin red y con la copia guardada de verdad. ⑨ En las horas, cada aviso dice de qué casilla es.
import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { cargarDashboard, todos } from './_banco-vistas.mjs';

const RAIZ = path.resolve(import.meta.dirname, '..');

export const MUTACIONES_QUE_ME_TUMBAN = [
  { fichero: 'public/dashboard/js/parteDetailView.js', de: "if (movil && !noLoQuiere(e)) movil.listaVieja = true;", a: '', cae: '① «Quitar»' },
  { fichero: 'public/dashboard/js/parteDetailView.js', de: "else if (SUBE_AL_SALIR_DE_ELLA.indexOf(nombre) !== -1) apuntarCampo(nombre, valor).aMedias = true;", a: '', cae: '② un número' },
  { fichero: 'public/dashboard/js/parteDetailView.js', de: "if (c.aMedias === true && SUBE_AL_SALIR_DE_ELLA.indexOf(n) !== -1) e.campos[n].aMedias = true;", a: '', cae: '② un número' },
  { fichero: 'public/dashboard/js/parteDetailView.js', de: 'delete sinGuardar[nombre]; // no lo manda nadie más que quien pase por su casilla', a: '', cae: '② un número' },
  { fichero: 'public/dashboard/js/parteDetailView.js', de: "typeof unds.value === 'string' && !unds.hasAttribute('data-a-medias')) base.unds =", a: "typeof unds.value === 'string') base.unds =", cae: '② la cantidad de una línea' },
  { fichero: 'public/dashboard/js/parteDetailView.js', de: "|| !!contenedor.querySelector('[data-a-medias]')", a: '', cae: '② la cantidad de una línea' },
  { fichero: 'public/dashboard/js/parteDetailView.js', de: "        } else if (escrito.aMedias) {\n", a: '        } else if (false) {\n', cae: '② una línea nueva' },
  { fichero: 'public/dashboard/js/parteDetailView.js', de: 'apuntarMandado(deAhora(), cuerpo[nombre]);', a: '', cae: '③ un campo' },
  { fichero: 'public/dashboard/js/parteDetailView.js', de: 'apuntarMandadas(lista);\n', a: '\n', cae: '③ una línea' },
  { fichero: 'public/dashboard/js/parteDetailView.js', de: 'repintar(null, loDeLaCasilla());', a: "repintar(null, '');", cae: '④ lo que se escribe' },
  { fichero: 'public/dashboard/js/parteDetailView.js', de: "if (!tecleado) contenedor.querySelector('[data-parte-punto-nuevo]').value = aMedias;", a: '', cae: '④ lo que se escribe' },
  { fichero: 'public/dashboard/js/parteDetailView.js', de: 'if (!yaNoSeToca) if (', a: 'if (', cae: '⑤ un parte' },
  { fichero: 'public/dashboard/js/parteDetailView.js', de: ' && !LO_ESCRITO[k].yaNoSube;', a: ';', cae: '⑥ lo que ya no' },
  { fichero: 'public/dashboard/js/parteDetailView.js', de: 'return g.cuenta !== undefined && g.cuenta !== cuentaDeAhora();', a: 'return false;', cae: '⑦ la lista y el dictado' },
  { fichero: 'public/dashboard/js/parteLista.js', de: 'if (g && !deOtraCuenta(g) && ', a: 'if (g && ', cae: '⑦ la lista y el dictado' },
  { fichero: 'public/dashboard/js/parteDetailView.js', de: 'return fallo && fallo.sinRed === true && !fallo.hayOtraCosa && enElMovil && guardada ?', a: 'return false ?', cae: '⑧ una línea sin red' },
  { fichero: 'public/dashboard/js/parteDetailView.js', de: 'return fallo && fallo.sinRed === true && !fallo.hayOtraCosa && enElMovil && guardada ?', a: 'return fallo && fallo.sinRed === true ?', cae: '⑧ una línea sin red' },
  { fichero: 'public/dashboard/js/parteDetailView.js', de: 'return fallo && fallo.sinRed === true && !fallo.hayOtraCosa && enElMovil && guardada ?', a: 'return enElMovil && guardada ?', cae: '⑧ una línea sin red' },
  { fichero: 'public/dashboard/js/parteDetailView.js', de: "yaHayConexion(dicho.querySelector('td'), TEXTOS.noSeGuardo);", a: ';', cae: '⑧ una línea sin red' },
  { fichero: 'public/dashboard/js/parteDetailView.js', de: 'if (fallo && !fallo.sinRed) yaHayConexion(dicho, solo);', a: '', cae: '⑧ en un campo' },
  { fichero: 'public/dashboard/js/parteDetailView.js', de: "aviso.setAttribute('data-de-que-casilla', ROTULO_DEL_CAMPO[nombre]);", a: '', cae: '⑨ los avisos' },
  { fichero: 'public/dashboard/js/parteDetailView.js', de: "nombre === 'salida' ? 'entrada' : nombre === 'kilometros' ? 'desplazamientos' : ''", a: "''", cae: '⑨ los avisos' },
];

const SIN_RED = 'Sin conexión. Se queda en este móvil y se guardará solo cuando vuelva.';
const LINEAS = 'No se han podido guardar las líneas — vuelve a intentarlo';
const copia = (x) => JSON.parse(JSON.stringify(x));
const attr = (n, a) => (n && n.getAttribute ? n.getAttribute(a) : null);
const con = (c, a, v) => todos(c).filter((x) => attr(x, a) !== null && (v === undefined || attr(x, a) === v));
const pausa = (ms = 20) => new Promise((r) => setTimeout(r, ms));
const sinRed = () => Object.assign(new Error('Failed to fetch'), { sinRed: true });
const perdida = () => Object.assign(new Error('vencida'), { incierto: true });

const LISTA = () => ({
  id: 3, nombre: 'Revisión anual', version: 1, norma: 'N', fechaNorma: '2020-09-09', items: [{ id: 'red', seccion: 'Alim', texto: 'Llega corriente', ambito: 'instalacion' }],
  instalacion: { id: 10, nombre: 'Alarma', ubicacion: 'P' }, elementos: [], casillas: [{ puntoId: 'red', elementoId: null }], respuestas: [], piezas: [], faltan: [],
});
function servidor(mas = {}) {
  const s = { falla: null, trasGuardar: null, espera: null, puestos: [], parte: {
    id: 7, numero: 'PT-7', clienteNombre: 'Cliente', jobId: 70, fecha: '2026-12-27T08:00:00.000Z', obra: 'Obra', referencia: '', entrada: '08:00', salida: '',
    desplazamientos: 1, kilometros: 12, tecnicos: ['Uno'], tipo: null, notas: '', estado: 'borrador', fotos: [], huella: 'h1', queHayQueHacerPropio: ['Caldera'],
    lineas: [{ id: 'a', bloque: 'mano_obra', unds: 2, descripcion: 'Revisar' }, { id: 'b', bloque: 'materiales', unds: 3, descripcion: 'Cable' }],
    firmoElCliente: false, firmoElTecnico: false, puedeEditarContenido: { ok: true, motivo: null }, puedeEditarPrecios: { ok: true, motivo: null }, ...mas,
  } };
  let n = 0;
  s.firmar = () => { s.parte.estado = 'firmado'; s.parte.puedeEditarContenido = { ok: false, motivo: 'El parte está firmado.' }; };
  s.api = async (ruta, op = {}) => {
    if (s.falla) throw s.falla;
    if (op.method && op.body) {
      if (s.espera) await s.espera;
      if (!s.parte.puedeEditarContenido.ok) throw Object.assign(new Error('x'), { status: 409, code: 'parte_locked' });
      const b = JSON.parse(op.body); s.puestos.push(b);
      if (b.lineas) b.lineas = b.lineas.map((l) => ({ ...l, id: l.id || `n${++n}` }));
      Object.assign(s.parte, b);
      if (s.trasGuardar) { const e = s.trasGuardar; s.trasGuardar = null; if (s.seCae) s.falla = sinRed(); throw e; }
    }
    return copia(s.parte);
  };
  return s;
}
/** Abre el parte en un móvil con `teclas`. Cada llamada es la app recién abierta: la memoria se pierde, el móvil no. */
async function abrir(s, teclas = {}, cuenta = '1:titular:admin') {
  const b = cargarDashboard(RAIZ);
  const relojes = [];
  const pads = [];
  b.ctx.localStorage = {
    get length() { return Object.keys(teclas).length; }, key: (i) => Object.keys(teclas)[i] ?? null, getItem: (k) => teclas[k] ?? null,
    setItem: (k, v) => { teclas[k] = String(v); }, removeItem: (k) => { delete teclas[k]; },
  };
  Object.assign(b.ctx, { appMerchantId: 1, appUserRole: 'admin', setInterval: (fn, ms) => { relojes.push([fn, ms]); return relojes.length; }, clearInterval() {} });
  b.ctx.cuentaDeEsteMovil = () => cuenta;
  const c = b.mk('div'); b.ctx.document.body.appendChild(c);
  await b.ctx.renderParteDetailView(c, 7, { apiRequest: s.api, abrirPad: (p) => { pads.push(p.albaran); }, firmar: async () => ({}) }); await pausa();
  const campo = (n) => con(c, 'data-parte-campo', n)[0];
  return {
    b, c, teclas, campo, pads,
    teclear: async (x, v) => { x.value = v; x.disparar('input'); await pausa(); },
    escribir: async (x, v) => { x.value = v; x.disparar('input'); x.disparar('change'); await pausa(); },
    pasar: async (x) => { x.disparar('blur'); await pausa(40); },
    soloAqui: () => con(c, 'data-parte-solo-aqui').map((x) => x.textContent),
    preguntas: () => con(c, 'data-escrito-elegir').length / 2,
    late: async () => { relojes.filter(([, ms]) => ms === 30000).forEach(([fn]) => fn()); await pausa(40); },
    alSalir: () => b.ctx.hayCosasDelParteSinSubir(),
  };
}

test('2198z ① «Quitar» que falló, y otra vez con la red de vuelta: no se lleva el punto que añadió otro', async () => {
  for (const fallo of [sinRed(), perdida()]) {
    const s = servidor(); const f = await abrir(s);
    s.falla = fallo;
    con(f.c, 'data-parte-punto-quitar', '0')[0].click(); await pausa();
    s.falla = null; s.parte.queHayQueHacerPropio.push('De otro');
    con(f.c, 'data-parte-punto-quitar', '0')[0].click(); await pausa(40);
    assert.deepEqual(s.parte.queHayQueHacerPropio, ['De otro']);
  }
  // Y si lo que sigue al «Quitar» fallido es añadir uno.
  const s = servidor(); const f = await abrir(s);
  s.falla = sinRed(); con(f.c, 'data-parte-punto-quitar', '0')[0].click(); await pausa();
  s.falla = null; s.parte.queHayQueHacerPropio.push('De otro');
  con(f.c, 'data-parte-punto-nuevo')[0].value = 'Mío'; con(f.c, 'data-parte-punto-anadir')[0].click(); await pausa(40);
  assert.deepEqual(s.parte.queHayQueHacerPropio, ['Caldera', 'De otro', 'Mío']);
});

test('2198z ② un número a medio teclear no sube solo al reabrir: vuelve a su casilla, se ve, y sube al pasar por ella', async () => {
  for (const [n, v, queda] of [['kilometros', '4', 4], ['desplazamientos', '2', 2], ['entrada', '07:05', '07:05'], ['salida', '12:10', '12:10']]) {
    const s = servidor(); const f = await abrir(s);
    await f.teclear(f.campo(n), v);
    const g = await abrir(s, f.teclas);
    await g.late();
    assert.deepEqual(s.puestos, [], `🔴 ${n} ha subido solo`);
    assert.equal(g.campo(n).value, v);
    assert.deepEqual(g.soloAqui(), ['Solo en este móvil']);
    assert.equal(await g.alSalir(), true, 'al salir se pregunta');
    await g.pasar(g.campo(n));
    assert.deepEqual(s.puestos, [{ [n]: queda }]);
    assert.deepEqual(g.soloAqui(), []);
    assert.equal(g.teclas.yaqu_parte_escrito_7, undefined);
  }
  // El que se escribió y se dejó no está a medias: sube, como hasta ahora. Y un texto largo, también.
  const s = servidor(); const f = await abrir(s);
  s.falla = sinRed(); await f.escribir(f.campo('kilometros'), '45'); await f.teclear(f.campo('notas'), 'Cuadro camb');
  s.falla = null; await abrir(s, f.teclas); await pausa(40);
  assert.deepEqual([s.parte.kilometros, s.parte.notas], [45, 'Cuadro camb']);
  // Con algo más pendiente, ni el reintento ni «Firmar» se lo llevan, y el cuadro de firma avisa.
  const t = servidor(); const h = await abrir(t);
  t.falla = sinRed(); await h.escribir(h.campo('notas'), 'Mía'); await h.teclear(h.campo('salida'), '12:10');
  t.falla = null; const k = await abrir(t, h.teclas); await k.late();
  con(k.c, 'data-parte-firmar')[0].click(); await pausa(60);
  assert.deepEqual([t.parte.notas, t.parte.salida], ['Mía', '']);
  assert.ok(k.pads.length === 1 && k.pads[0].aviso, '🔴 el cuadro de firma no avisa');
});

test('2198z ② la cantidad de una línea guardada, igual, y no se cuela con la lista al corregir otra', async () => {
  const s = servidor(); const f = await abrir(s);
  await f.teclear(con(f.c, 'data-linea-unds', '0')[0], '1');
  const g = await abrir(s, f.teclas);
  assert.deepEqual(s.puestos, []);
  assert.deepEqual([con(g.c, 'data-linea-unds', '0')[0].value, ...g.soloAqui()], ['1', 'Solo en este móvil']);
  await g.escribir(con(g.c, 'data-linea-desc', '1')[0], 'Cable gordo');
  assert.deepEqual(s.parte.lineas.map((l) => [l.unds, l.descripcion]), [[2, 'Revisar'], [3, 'Cable gordo']]);
  assert.deepEqual(g.soloAqui(), ['Solo en este móvil'], 'sigue sin subir');
  con(g.c, 'data-parte-firmar')[0].click(); await pausa(60);
  assert.ok(g.pads.length === 1 && g.pads[0].aviso, '🔴 el cuadro de firma no avisa');
  await g.pasar(con(g.c, 'data-linea-unds', '0')[0]);
  assert.equal(s.parte.lineas[0].unds, 1);
  assert.deepEqual(g.soloAqui(), []);
});

test('2198z ② una línea nueva con la cantidad a medias no se apunta sola', async () => {
  const s = servidor();
  const teclas = { yaqu_parte_escrito_7: JSON.stringify({ cuenta: '1:titular:admin', guardadoEn: Date.now(), campos: {}, corregidas: {}, punto: '', sabidas: ['a', 'b'],
    nuevas: [{ bloque: 'mano_obra', unds: '1', desc: 'Grifo', dudosa: false, aMedias: true }] }) };
  const g = await abrir(s, teclas); await g.late();
  assert.equal(s.parte.lineas.length, 2);
  assert.deepEqual(g.soloAqui(), ['Solo en este móvil']);
  await g.pasar(con(g.c, 'data-nueva-unds')[0]);
  assert.deepEqual(s.parte.lineas.slice(2).map((l) => [l.unds, l.descripcion]), [[1, 'Grifo']]);
  assert.deepEqual(g.soloAqui(), []);
});

test('2198z ③ un campo: si lo que hay en YaQu lo mandó este móvil, no se pregunta; si es de otro, sí', async () => {
  for (const otro of [false, true]) {
    const s = servidor(); const f = await abrir(s);
    s.trasGuardar = perdida(); s.seCae = true;
    await f.escribir(f.campo('notas'), 'Uno');
    if (otro) s.parte.notas = 'De la oficina';
    await f.escribir(f.campo('notas'), 'Uno dos'); s.falla = null;
    const g = await abrir(s, f.teclas); await pausa(40);
    assert.equal(g.preguntas(), otro ? 1 : 0);
    assert.equal(s.parte.notas, otro ? 'De la oficina' : 'Uno dos');
  }
});

test('2198z ③ una línea corregida, igual', async () => {
  for (const otro of [false, true]) {
    const s = servidor(); const f = await abrir(s);
    s.trasGuardar = perdida(); s.seCae = true;
    await f.escribir(con(f.c, 'data-linea-desc', '0')[0], 'Uno');
    if (otro) s.parte.lineas[0].descripcion = 'De la oficina';
    await f.escribir(con(f.c, 'data-linea-desc', '0')[0], 'Uno dos'); s.falla = null;
    const g = await abrir(s, f.teclas); await pausa(40);
    assert.equal(g.preguntas(), otro ? 1 : 0);
    assert.equal(s.parte.lineas[0].descripcion, otro ? 'De la oficina' : 'Uno dos');
  }
});

test('2198z ④ lo que se escribe en la casilla mientras viaja un «Quitar» se queda, llegue o no', async () => {
  for (const falla of [null, sinRed()]) {
    const s = servidor(); const f = await abrir(s);
    let suelta; s.espera = new Promise((r) => { suelta = r; });
    con(f.c, 'data-parte-punto-quitar', '0')[0].click(); await pausa();
    con(f.c, 'data-parte-punto-nuevo')[0].value = 'A medias';
    s.trasGuardar = falla; suelta(); await pausa(40);
    assert.equal(con(f.c, 'data-parte-punto-nuevo')[0].value, 'A medias');
  }
});

test('2198z ⑤ un parte que otro ha firmado se dice aunque el cursor esté en la casilla', async () => {
  const s = servidor(); const f = await abrir(s);
  s.falla = sinRed(); await f.escribir(f.campo('notas'), 'Mía'); s.falla = null; s.firmar();
  const casilla = f.campo('notas'); casilla.tagName = casilla.tagName || 'TEXTAREA'; f.b.ctx.document.activeElement = casilla; f.c.contains = () => true;
  await f.late();
  assert.equal(con(f.c, 'data-parte-sin-subir').length, 1);
  assert.ok(todos(con(f.c, 'data-parte-sin-subir')[0]).some((x) => x.textContent === 'Mía'));
});

test('2198z ⑥ lo que ya no puede subir (parte firmado) no se pregunta al salir', async () => {
  const s = servidor(); const f = await abrir(s);
  s.falla = sinRed(); await f.escribir(f.campo('notas'), 'Mía'); s.falla = null;
  assert.equal(await f.alSalir(), true);
  s.firmar();
  const g = await abrir(s, f.teclas);
  assert.equal(con(g.c, 'data-parte-sin-subir').length, 1, 'se dice al abrirlo');
  assert.equal(await g.alSalir(), false);
  s.parte.puedeEditarContenido = { ok: true, motivo: null };
  s.falla = null; s.espera = new Promise(() => {});
  const h = await abrir(s, g.teclas); // y si se vuelve a poder tocar, cuenta otra vez
  assert.equal(JSON.parse(h.teclas.yaqu_parte_escrito_7).yaNoSube, undefined);
});

test('2198z ⑦ la lista y el dictado dicen de qué cuenta son: lo de otra ni se enseña ni se pregunta', async () => {
  const s = servidor({ checklist: LISTA() });
  const lista = { cambios: { 'red/': { puntoId: 'red', elementoId: null, resultado: 'bien', nota: null, fotos: [], antes: null } }, piezas: null, guardadoEn: Date.now() };
  const dictado = { texto: 'He cambiado el cuadro', guardadoEn: Date.now() };
  const con7 = (cuenta) => ({ yaqu_parte_lista_7: JSON.stringify({ ...lista, cuenta }), yaqu_parte_dictado_7: JSON.stringify({ ...dictado, cuenta }) });
  s.falla = null; s.espera = new Promise(() => {}); // nada llega a subir
  const cuadro = (f) => con(f.c, 'data-dictado-texto')[0].value;
  const marcado = (f) => f.b.ctx.parteLista.quedaSinSubir();
  const otra = await abrir(s, con7('2:titular:admin'));
  assert.deepEqual([cuadro(otra), marcado(otra), await otra.alSalir()], ['', false, false]);
  for (const c of ['1:titular:admin', undefined]) { // la propia, y una de antes de esto
    const mia = await abrir(s, con7(c));
    assert.deepEqual([cuadro(mia), marcado(mia)], ['He cambiado el cuadro', true]);
  }
  // Y al guardarlas se apunta.
  const n = await abrir(servidor({ checklist: LISTA() }));
  const x = con(n.c, 'data-dictado-texto')[0]; await n.teclear(x, 'Algo'); await pausa(700);
  assert.equal(JSON.parse(n.teclas.yaqu_parte_dictado_7).cuenta, '1:titular:admin');
});

test('2198z ⑧ una línea sin red, corregida o nueva: se dice que se queda aquí, y es verdad', async () => {
  const avisos = (f) => con(f.c, 'data-linea-no-guardada').map((x) => x.textContent);
  const corregir = (f) => f.escribir(con(f.c, 'data-linea-desc', '0')[0], 'Revisar todo');
  const anadir = async (f) => {
    todos(f.c).find((x) => attr(x, 'data-bloque') === 'mano_obra' && String(x.className).includes('parte-anadir')).click(); await pausa();
    con(f.c, 'data-nueva-unds')[0].value = '1'; await f.escribir(con(f.c, 'data-nueva-desc')[0], 'Grifo');
  };
  for (const [hacer, ya] of [[corregir, (p) => p.lineas[0].descripcion === 'Revisar todo'], [anadir, (p) => p.lineas.some((l) => l.descripcion === 'Grifo')]]) {
    const s = servidor(); const f = await abrir(s);
    s.falla = sinRed(); await hacer(f);
    assert.deepEqual(avisos(f), [SIN_RED]);
    assert.ok(f.teclas.yaqu_parte_escrito_7, '🔴 dice que se queda y no está');
    await f.late();
    assert.deepEqual(avisos(f), [SIN_RED], 'sigue sin red');
    s.falla = Object.assign(new Error('API'), { status: 500, code: 'error' }); await f.late();
    assert.deepEqual(avisos(f), [LINEAS], 'ya hay conexión: el fallo es otro');
    s.falla = null; await f.late(); await f.late();
    assert.ok(ya(s.parte), '🔴 dice que se guardará solo y no se guarda');
    assert.deepEqual(avisos(f), []);

    // Con YaQu caído, con el móvil lleno, o si no se sabe si llegó: el de siempre.
    for (const [falla, lleno] of [[Object.assign(new Error('API'), { status: 500, code: 'error' }), false], [sinRed(), true]]) {
      const t = servidor(); const g = await abrir(t);
      if (lleno) g.b.ctx.localStorage.setItem = () => { throw new Error('QuotaExceededError'); };
      t.falla = falla; await hacer(g);
      assert.deepEqual(avisos(g), [LINEAS]);
    }
  }
});

test('2198z ⑧ «×» sin red no se conserva: el de siempre', async () => {
  const s = servidor(); const f = await abrir(s);
  s.falla = sinRed(); todos(f.c).find((x) => attr(x, 'data-indice') === '0').click(); await pausa(40);
  assert.deepEqual(con(f.c, 'data-linea-no-guardada').map((x) => x.textContent), [LINEAS]);
});

test('2198z ⑧ en un campo, si vuelve la conexión y falla otra cosa, deja de decir que no la hay', async () => {
  const s = servidor(); const f = await abrir(s);
  s.falla = sinRed(); await f.escribir(f.campo('notas'), 'Mía');
  const dice = () => con(f.c, 'data-parte-campo-no-guardado').map((x) => x.textContent);
  assert.deepEqual(dice(), [SIN_RED]);
  s.falla = Object.assign(new Error('API'), { status: 500, code: 'error' }); await f.late();
  assert.deepEqual(dice(), [f.b.ctx.PARTE_LISTA_TEXTOS.sinSubir]);
});

test('2198z ⑨ los avisos de las horas van detrás de su pareja de casillas, en orden y con su nombre; el texto y el anuncio, como siempre', async () => {
  const orden = ['entrada', 'salida', 'desplazamientos', 'kilometros'];
  for (const como of [orden, [...orden].reverse()]) {
    const s = servidor(); const f = await abrir(s);
    s.falla = sinRed();
    for (const n of como) await f.escribir(f.campo(n), { entrada: '07:05', salida: '12:10', desplazamientos: '2', kilometros: '45' }[n]);
    const horas = todos(f.c).find((x) => String(x.className) === 'parte-horas');
    const hijos = [...horas.children].map((x) => attr(x, 'data-parte-campo-no-guardado') || (String(x.className) === 'parte-horas-par' ? 'pareja' : '')).filter(Boolean);
    assert.deepEqual(hijos, ['pareja', 'entrada', 'salida', 'pareja', 'desplazamientos', 'kilometros']);
    const avisos = con(f.c, 'data-parte-campo-no-guardado'); // los cuenta «Firmar»: siguen siendo uno por campo
    assert.deepEqual(avisos.map((x) => attr(x, 'data-de-que-casilla')), ['Entrada', 'Salida', 'Desplazamientos (nº de viajes)', 'Kilómetros']);
    assert.ok(avisos.every((x) => attr(x, 'role') === 'alert' && x.textContent === SIN_RED));
  }
  // Fuera de las horas la línea abierta ya dice cuál es.
  const s = servidor(); const f = await abrir(s); s.falla = sinRed(); await f.escribir(f.campo('notas'), 'Mía');
  assert.equal(attr(con(f.c, 'data-parte-campo-no-guardado')[0], 'data-de-que-casilla'), null);
});
