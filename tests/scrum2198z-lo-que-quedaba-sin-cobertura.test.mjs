// SCRUM-2198z · LO QUE QUEDABA DE LO ESCRITO SIN COBERTURA. Cada caso falla con el código de 2198w.
//
// ① «Quitar» un punto que falló, y otra vez después: se relee. ② Un número a medio teclear no sube solo. ③ No se pregunta contra algo que mandó
// este móvil. ④ Lo que se escribe mientras viaja un «Quitar» se queda. ⑤ Un parte firmado por otro se dice aunque se esté escribiendo.
// ⑥ Lo que ya no puede subir no se pregunta al salir. ⑦ La lista y el dictado dicen de qué cuenta son.
// ⑧ El aviso sin cobertura, también en las líneas: solo sin red y con la copia guardada de verdad. ⑨ En las horas, cada aviso dice de qué casilla es.
// ⑩ Firmado por otro, lo que estaba sin añadir (el dictado, un punto, una fila a medias) también se enseña, y no se quita de debajo. ⑪ Dos cuentas en un
// móvil: nadie pisa ni borra lo del otro. ⑫ Con la red de vuelta no se queda «Sin conexión». ⑬ La cantidad de una línea nueva, a medias cuando le toca.
// ⑭ Lo corregido que viaja con una línea nueva o con una «×» también es de este móvil. ⑮ «Solo en este móvil» no se queda sobre lo que hay en YaQu.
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
  { fichero: 'public/dashboard/js/parteDetailView.js', de: 'return fallo && fallo.sinRed === true && !fallo.hayOtraCosa && enElMovil && guardada ?', a: 'return false ?', cae: '⑧ una línea sin red' },
  { fichero: 'public/dashboard/js/parteDetailView.js', de: 'return fallo && fallo.sinRed === true && !fallo.hayOtraCosa && enElMovil && guardada ?', a: 'return fallo && fallo.sinRed === true ?', cae: '⑧ una línea sin red' },
  { fichero: 'public/dashboard/js/parteDetailView.js', de: 'return fallo && fallo.sinRed === true && !fallo.hayOtraCosa && enElMovil && guardada ?', a: 'return enElMovil && guardada ?', cae: '⑧ una línea sin red' },
  { fichero: 'public/dashboard/js/parteDetailView.js', de: "yaHayConexion(dicho.querySelector('td'), TEXTOS.noSeGuardo);", a: ';', cae: '⑧ una línea sin red' },
  { fichero: 'public/dashboard/js/parteDetailView.js', de: 'if (!fallo || !fallo.sinRed) yaHayConexion(dicho, solo);', a: '', cae: '⑧ en un campo' },
  { fichero: 'public/dashboard/js/parteDetailView.js', de: "aviso.setAttribute('data-de-que-casilla', ROTULO_DEL_CAMPO[nombre]);", a: '', cae: '⑨ los avisos' },
  { fichero: 'public/dashboard/js/parteDetailView.js', de: "nombre === 'salida' ? 'entrada' : nombre === 'kilometros' ? 'desplazamientos' : ''", a: "''", cae: '⑨ los avisos' },
  { fichero: 'public/dashboard/js/parteDetailView.js', de: "guardarLoSuelto(parte, yaEscrito, suelto, porEscribir);", a: ";", cae: '⑩ firmado por otro' },
  { fichero: 'public/dashboard/js/parteDetailView.js', de: "if (!f.ultima && (f.unds || f.desc.trim())) escrito.nuevas.push(", a: "if (false) escrito.nuevas.push(", cae: '⑩ firmado por otro' },
  { fichero: 'public/dashboard/js/parteDetailView.js', de: "if (yaNoSeToca && esperarAQueAcabe()) return 'luego';", a: "", cae: '⑩ con el cursor' },
  { fichero: 'public/dashboard/js/parteDetailView.js', de: "&& esperarAQueAcabe()) return false;", a: "&& false) return false;", cae: '⑩ con el cursor' },
  { fichero: 'public/dashboard/js/parteDetailView.js', de: "          await renderParteDetailView(contenedor, parteId, o, fresco);\n        } catch (_e) { /* no se llega: el reintento", a: "        } catch (_e) { /* no se llega: el reintento", cae: '⑩ con el cursor' },
  { fichero: 'public/dashboard/js/parteDetailView.js', de: "suelto.punto = suelto.punto || yaEscrito.sueltos.punto;", a: "", cae: '⑩ si se vuelve' },
  { fichero: 'public/dashboard/js/parteDetailView.js', de: "guardarBorradorDelDictado(parteId, yaEscrito.sueltos.dictado);", a: ";", cae: '⑩ si se vuelve' },
  { fichero: 'public/dashboard/js/parteDetailView.js', de: "if (dondeElPunto && !dondeElPunto.value) dondeElPunto.value = suelto.punto;", a: "", cae: '⑩ si se vuelve' },
  { fichero: 'public/dashboard/js/parteDetailView.js', de: "if (!g || !esDeOtraCuenta(g)) return n;", a: "return n;", cae: '⑪ dos cuentas' },
  { fichero: 'public/dashboard/js/parteDetailView.js', de: "if (window.localStorage.getItem(prefijo + suyo) !== null) return suyo;", a: "", cae: '⑪ dos cuentas' },
  { fichero: 'public/dashboard/js/parteDetailView.js', de: "      window.localStorage.removeItem(prefijo + n);\n", a: "", cae: '⑪ lo caducado' },
  { fichero: 'public/dashboard/js/parteDetailView.js', de: "return cuentaDeAhora() === null ? null : suyo;", a: "return suyo;", cae: '⑪ lo caducado' },
  { fichero: 'public/dashboard/js/parteLista.js', de: "window.parteSitioEnEsteMovil('yaqu_parte_lista_', n) : n;", a: "n : n;", cae: '⑪ dos cuentas' },
  { fichero: 'public/dashboard/js/parteDetailView.js', de: "(!falloDeLasLineas.sinRed || falloDeLasLineas.hayOtraCosa)", a: "!falloDeLasLineas.sinRed", cae: '⑫ con la red' },
  { fichero: 'public/dashboard/js/parteDetailView.js', de: "if (enLinea) yaHayConexion(contenedor.querySelector(", a: "if (false) yaHayConexion(contenedor.querySelector(", cae: '⑫ con el cursor' },
  { fichero: 'public/dashboard/js/parteDetailView.js', de: "if (enLinea) Array.prototype.forEach.call(", a: "if (false) Array.prototype.forEach.call(", cae: '⑫ con el cursor' },
  { fichero: 'public/dashboard/js/parteDetailView.js', de: "if (!e.sinRed) yaHayConexion(dicho, TEXTOS.noSeGuardoElCambio);", a: "", cae: '⑫ un punto' },
  { fichero: 'public/dashboard/js/parteDetailView.js', de: "if (navigator.onLine !== false) yaHayConexion(contenedor.querySelector('[data-parte-punto-aviso]')", a: "if (false) yaHayConexion(contenedor.querySelector('[data-parte-punto-aviso]')", cae: '⑫ un punto' },
  { fichero: 'public/dashboard/js/parteDetailView.js', de: "        if (aMedias()) return;\n        if (seQuedoAtras", a: "        if (seQuedoAtras", cae: '⑬ una línea nueva' },
  { fichero: 'public/dashboard/js/parteDetailView.js', de: "          if (aMedias()) return;\n          soltarCorregidas(noVale);", a: "          soltarCorregidas(noVale);", cae: '⑬ una línea nueva' },
  { fichero: 'public/dashboard/js/parteDetailView.js', de: "quitarSoloAqui(c.unds); apuntarLineas(); guardarNueva(fila);", a: "quitarSoloAqui(c.unds); guardarNueva(fila);", cae: '⑬ la cantidad' },
  { fichero: 'public/dashboard/js/parteDetailView.js', de: "apuntarMandadas(lista); // y lo corregido que viaja con ella", a: "", cae: '⑭ lo corregido' },
  { fichero: 'public/dashboard/js/parteDetailView.js', de: "apuntarMandadas(sinElla);", a: "", cae: '⑭ lo corregido' },
  { fichero: 'public/dashboard/js/parteDetailView.js', de: "          quitarSoloAqui(unds);\n          unds.value =", a: "          unds.value =", cae: '⑮ la cantidad' },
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
    if (!op.method && s.leyendo) await s.leyendo;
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

const nodo = (f, a, v) => con(f.c, a, v)[0];
const dentroDe = (f, x) => { x.tagName = x.tagName || 'TEXTAREA'; f.b.ctx.document.activeElement = x; f.c.contains = () => true; };
const salirDe = async (f, x) => { f.b.ctx.document.activeElement = null; await f.pasar(x); };
const enLaCaja = (f) => { const c = nodo(f, 'data-parte-sin-subir'); return c ? todos(c).filter((x) => /^dd$/i.test(x.tagName)).map((x) => x.textContent) : null; };
const nueva = async (f, bloque = 'materiales') => {
  todos(f.c).find((x) => attr(x, 'data-bloque') === bloque && String(x.className).includes('parte-anadir')).click(); await pausa();
  return { unds: con(f.c, 'data-nueva-unds').at(-1), desc: con(f.c, 'data-nueva-desc').at(-1) };
};
const roto = () => Object.assign(new Error('API'), { status: 500, code: 'error' });

test('2198z ⑩ firmado por otro: el dictado, el punto y la fila a medias salen en la caja, y siguen ahí al volver', async () => {
  const s = servidor(); const f = await abrir(s);
  s.falla = sinRed(); await f.escribir(f.campo('notas'), 'Mía');
  await f.teclear(nodo(f, 'data-dictado-texto'), 'He cambiado el termo');
  await f.teclear(nodo(f, 'data-parte-punto-nuevo'), 'Pedir la junta');
  const fila = await nueva(f); await f.teclear(fila.desc, 'Tubo');
  s.falla = null; s.firmar(); await f.late();
  const todo = ['Mía', '— × Tubo', 'He cambiado el termo', 'Pedir la junta'];
  assert.deepEqual(enLaCaja(f), todo);
  assert.equal(f.teclas.yaqu_parte_dictado_7, undefined, 'lo dictado ya no se ofrece para añadir (SCRUM-1675)');
  const g = await abrir(s, f.teclas);
  assert.deepEqual(enLaCaja(g), todo, '🔴 al volver a abrirlo ya no está');
  assert.equal(await g.alSalir(), false);
  nodo(g, 'data-parte-sin-subir-quitar').click();
  assert.deepEqual(Object.keys(g.teclas), []);
});

test('2198z ⑩ con el cursor en el dictado o en el punto no se repinta a mitad de la frase; al salir, sí, con todo', async () => {
  for (const cual of ['data-dictado-texto', 'data-parte-punto-nuevo']) {
    for (const como of ['tarde', 'de primeras']) { // lo ve un reintento, o el guardado que estaba saliendo
      const s = servidor(); const f = await abrir(s);
      const x = nodo(f, cual);
      if (como === 'tarde') { s.falla = sinRed(); await f.escribir(f.campo('notas'), 'Mía'); s.falla = null; }
      dentroDe(f, x); await f.teclear(x, 'He cambiado');
      s.firmar();
      if (como === 'tarde') await f.late(); else await f.escribir(f.campo('notas'), 'Mía');
      await pausa(40);
      assert.equal(nodo(f, cual), x, '🔴 se ha quitado de debajo');
      assert.equal(enLaCaja(f), null);
      await f.teclear(x, 'He cambiado el termo');
      await salirDe(f, x); await pausa(40);
      assert.deepEqual(enLaCaja(f), ['Mía', 'He cambiado el termo'], como);
    }
  }
});

test('2198z ⑩ si se vuelve a poder tocar, cada cosa vuelve a su casilla y no sube sola', async () => {
  const s = servidor(); const f = await abrir(s);
  s.falla = sinRed(); await f.escribir(f.campo('notas'), 'Mía');
  await f.teclear(nodo(f, 'data-dictado-texto'), 'Dictado'); await f.teclear(nodo(f, 'data-parte-punto-nuevo'), 'Punto');
  s.falla = null; s.firmar(); await f.late();
  assert.deepEqual(enLaCaja(f), ['Mía', 'Dictado', 'Punto']);
  s.parte.estado = 'borrador'; s.parte.puedeEditarContenido = { ok: true, motivo: null };
  const g = await abrir(s, f.teclas); await pausa(40);
  assert.deepEqual([nodo(g, 'data-dictado-texto').value, nodo(g, 'data-parte-punto-nuevo').value], ['Dictado', 'Punto']);
  assert.deepEqual(s.parte.queHayQueHacerPropio, ['Caldera']);
});

test('2198z ⑪ dos cuentas en el mismo móvil: ninguna ve, sube, pisa ni borra lo de la otra', async () => {
  const ana = '1:titular:admin'; const luis = '1:9:tecnico'; const teclas = {};
  const s = servidor({ checklist: LISTA() });
  const marcar = async (f, v) => { const x = con(nodo(f, 'data-parte-lista'), 'type', 'radio').find((y) => attr(y, 'value') === v); x.checked = true; x.disparar('change'); await pausa(); };
  const marcado = (f) => con(nodo(f, 'data-parte-lista'), 'type', 'radio').filter((y) => attr(y, 'checked') !== null).map((y) => attr(y, 'value'));
  const cuadro = (f) => nodo(f, 'data-dictado-texto');
  const deQuien = (c) => Object.values(teclas).map((x) => JSON.parse(x)).filter((g) => g.cuenta === c).length;
  const patches = () => s.puestos.length;
  s.espera = null; const sinSubir = async (f, v, t) => { s.falla = sinRed(); await marcar(f, v); await f.teclear(cuadro(f), t); s.falla = null; };
  await sinSubir(await abrir(s, teclas, ana), 'bien', 'De Ana');
  const antes = { ...teclas };
  const l = await abrir(s, teclas, luis); await pausa(40);
  assert.deepEqual([marcado(l), cuadro(l).value, patches(), await l.alSalir()], [[], '', 0, false]);
  await sinSubir(l, 'mal', 'De Luis');
  for (const k of Object.keys(antes)) assert.equal(teclas[k], antes[k], '🔴 ha pisado lo de Ana');
  assert.deepEqual([deQuien(ana), deQuien(luis)], [2, 2]);

  s.falla = null; s.espera = new Promise(() => {});
  const l2 = await abrir(s, teclas, luis);
  assert.deepEqual([marcado(l2), cuadro(l2).value], [['mal'], 'De Luis']);
  // Luis acaba con lo suyo: lo de Ana sigue.
  await l2.teclear(cuadro(l2), '');
  assert.deepEqual([deQuien(ana), deQuien(luis)], [2, 1]);
  const a2 = await abrir(s, teclas, ana);
  assert.deepEqual([marcado(a2), cuadro(a2).value], [['bien'], 'De Ana']);
  // Firmado: el que abre se lleva lo suyo, y solo lo suyo.
  s.espera = null; s.firmar(); await abrir(s, teclas, luis);
  assert.deepEqual([deQuien(ana), deQuien(luis)], [2, 0]);
  // Ana acaba con lo suyo y Luis, que tenía el suyo aparte, lo sigue teniendo.
  const t = servidor(); const m = {};
  await (async (f) => f.teclear(cuadro(f), 'A'))(await abrir(t, m, ana)); await (async (f) => f.teclear(cuadro(f), 'L'))(await abrir(t, m, luis));
  await (async (f) => f.teclear(cuadro(f), ''))(await abrir(t, m, ana));
  assert.equal(cuadro(await abrir(t, m, luis)).value, 'L');
});

test('2198z ⑪ lo caducado de otra cuenta se quita, y sin saber quién es no se toca lo de nadie', async () => {
  const s = servidor(); const cuadro = (f) => nodo(f, 'data-dictado-texto');
  const suya = (dias) => ({ yaqu_parte_dictado_7: JSON.stringify({ texto: 'De otra', cuenta: '1:9:tecnico', guardadoEn: Date.now() - dias * 24 * 3600 * 1000 }) });
  const lista = JSON.stringify({ cambios: {}, piezas: [], cuenta: '1:9:tecnico', guardadoEn: Date.now() - 8 * 24 * 3600 * 1000 });
  const f = await abrir(servidor({ checklist: LISTA() }), { ...suya(8), yaqu_parte_lista_7: lista });
  assert.deepEqual(Object.keys(f.teclas), []);
  const g = await abrir(s, suya(1), null);
  await g.teclear(cuadro(g), 'x');
  assert.equal(Object.keys(g.teclas).length, 1, '🔴 no se sabe de quién es: no se guarda');
  await g.teclear(cuadro(g), '');
  assert.deepEqual([Object.keys(g.teclas), JSON.parse(g.teclas.yaqu_parte_dictado_7).texto], [['yaqu_parte_dictado_7'], 'De otra']);
});

test('2198z ⑫ con la red de vuelta y otra cosa en YaQu no se queda «Sin conexión», aunque se esté escribiendo en otro sitio', async () => {
  const s = servidor(); const f = await abrir(s);
  const lineas = () => con(f.c, 'data-linea-no-guardada').map((x) => x.textContent);
  const campos = () => con(f.c, 'data-parte-campo-no-guardado').map((x) => x.textContent);
  s.falla = sinRed(); await f.escribir(con(f.c, 'data-linea-desc', '0')[0], 'Revisar todo'); await f.escribir(f.campo('obra'), 'Mía');
  assert.deepEqual([lineas(), campos()], [[SIN_RED], [SIN_RED]]);
  s.falla = null; s.parte.lineas[1].unds = 8; s.parte.obra = 'De otro';
  dentroDe(f, f.campo('notas')); await f.late();
  assert.deepEqual([lineas(), campos()], [[LINEAS], [f.b.ctx.PARTE_LISTA_TEXTOS.sinSubir]]);
});

test('2198z ⑫ con el cursor en su casilla no se intenta: tampoco se queda «Sin conexión» si el móvil vuelve a estar en línea', async () => {
  for (const enLinea of [false, true]) {
    const s = servidor(); const f = await abrir(s); f.b.ctx.navigator.onLine = enLinea;
    const desc = con(f.c, 'data-linea-desc', '0')[0];
    s.falla = sinRed(); await f.escribir(desc, 'Revisar todo'); await f.escribir(f.campo('obra'), 'Mía');
    dentroDe(f, f.campo('obra')); await f.teclear(f.campo('obra'), 'Mía y más');
    await f.late();
    assert.deepEqual(con(f.c, 'data-parte-campo-no-guardado').map((x) => x.textContent), [enLinea ? f.b.ctx.PARTE_LISTA_TEXTOS.sinSubir : SIN_RED]);
    dentroDe(f, desc); await f.late();
    assert.deepEqual(con(f.c, 'data-linea-no-guardada').map((x) => x.textContent), [enLinea ? LINEAS : SIN_RED]);
  }
});

test('2198z ⑫ un punto que no subió: con otro fallo, o corrigiéndolo ya en línea, deja de decir que no hay conexión', async () => {
  for (const corrigiendo of [false, true]) {
    const s = servidor(); const f = await abrir(s); f.b.ctx.navigator.onLine = true;
    s.falla = sinRed(); nodo(f, 'data-parte-punto-nuevo').value = 'Mío'; nodo(f, 'data-parte-punto-anadir').click(); await pausa(40);
    assert.equal(nodo(f, 'data-parte-punto-aviso').textContent, SIN_RED);
    const x = nodo(f, 'data-parte-punto-nuevo');
    if (corrigiendo) { dentroDe(f, x); await f.teclear(x, 'Mío, corregido'); } else s.falla = roto();
    await f.late();
    assert.equal(nodo(f, 'data-parte-punto-aviso').textContent, f.b.ctx.PARTE_TEXTOS.noSeGuardoElCambio);
  }
});

test('2198z ⑬ una línea nueva a cuya cantidad se ha vuelto no sube a medias cuando le llega el turno ni tras releer', async () => {
  // Esperando a otro guardado.
  const s = servidor(); const f = await abrir(s);
  let soltar; s.espera = new Promise((r) => { soltar = r; });
  await f.escribir(f.campo('notas'), 'N');
  const a = await nueva(f); a.unds.value = '5'; await f.escribir(a.desc, 'Tubo');
  await f.teclear(a.unds, '1'); s.espera = null; soltar(); await pausa(40);
  assert.equal(s.parte.lineas.length, 2, '🔴 ha subido «1» de «12»');
  await f.teclear(a.unds, '12'); await f.pasar(a.unds);
  assert.deepEqual(s.parte.lineas.at(-1).unds, 12);
  // Mientras se relee.
  const t = servidor(); const g = await abrir(t);
  t.falla = sinRed(); const b = await nueva(g); b.unds.value = '5'; await g.escribir(b.desc, 'Tubo'); t.falla = null;
  let leido; t.leyendo = new Promise((r) => { leido = r; });
  await g.late(); await g.teclear(b.unds, '1'); t.leyendo = null; leido(); await pausa(40);
  assert.equal(t.parte.lineas.length, 2, '🔴 ha subido «1» de «12» tras releer');
  await g.pasar(b.unds);
  assert.equal(t.parte.lineas.at(-1).unds, 1, 'al salir de ella, sí');
});

test('2198z ⑬ la cantidad cambiada mientras la línea viajaba, y dejada, sube sola al reabrir si aquello falló', async () => {
  const s = servidor(); const f = await abrir(s);
  const a = await nueva(f); a.unds.value = '5';
  let soltar; s.espera = new Promise((_, no) => { soltar = no; });
  await f.escribir(a.desc, 'Tubo');
  await f.teclear(a.unds, '6'); await f.pasar(a.unds);
  s.espera = null; soltar(roto()); await pausa(40);
  const g = await abrir(s, f.teclas); await pausa(40);
  assert.deepEqual([g.soloAqui(), s.parte.lineas.at(-1).unds], [[], 6]);
});

test('2198z ⑭ lo corregido que viajó con una línea nueva o con una «×» sin que volviera la respuesta: no se pregunta contra lo propio', async () => {
  for (const via of ['nueva', '×']) {
    const s = servidor(); const f = await abrir(s);
    const desc = con(f.c, 'data-linea-desc', '0')[0];
    const a = via === 'nueva' ? await nueva(f) : null; if (a) a.unds.value = '5';
    await f.teclear(desc, 'Revisar todo'); // sin salir de ella: viaja con lo otro
    s.trasGuardar = perdida(); s.seCae = true;
    if (a) await f.escribir(a.desc, 'Tubo'); else { todos(f.c).find((x) => attr(x, 'data-indice') === '1').click(); await pausa(40); }
    assert.equal(s.parte.lineas[0].descripcion, 'Revisar todo', '🔴 SUELO: no viajó');
    await f.escribir(desc, 'Revisar todo y limpiar'); await pausa(40);
    s.falla = null; await f.late(); await f.late();
    assert.equal(f.preguntas(), 0, via);
    assert.equal(s.parte.lineas[0].descripcion, 'Revisar todo y limpiar', via);
  }
});

test('2198z ⑮ la cantidad que vuelve a la de YaQu no se queda con «Solo en este móvil»', async () => {
  const s = servidor(); s.espera = null;
  const teclas = { yaqu_parte_escrito_7: JSON.stringify({ cuenta: '1:titular:admin', guardadoEn: Date.now(), campos: {}, nuevas: [], sabidas: ['a', 'b'], punto: '',
    corregidas: { a: { bloque: 'mano_obra', unds: '7', descripcion: '', aMedias: true, antes: { unds: 2, descripcion: 'Revisar' } } } }) };
  const f = await abrir(s, teclas); await pausa(40);
  assert.deepEqual([con(f.c, 'data-linea-unds', '0')[0].value, f.soloAqui()], ['2', []]);
});
