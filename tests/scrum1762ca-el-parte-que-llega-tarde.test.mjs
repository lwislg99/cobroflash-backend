// SCRUM-1762ca · Se abre un parte, se da «Atrás» antes de que cargue, y se pintaba encima de la lista. Y al guardar, firmar o quitar una foto y
// salirse: lo que vuelve no se pinta en otra pantalla, pero lo que NO se ha guardado se dice. La ficha de verdad con un servidor que contesta cuando
// se le dice. Lo que NO mide: el aviso flotante en sí ni la dirección de la página (medido en navegador, `docs/master/SCRUM-1762.md`).
import test from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { cargarDashboard, todos } from './_banco-vistas.mjs';

const RAIZ = fileURLToPath(new URL('..', import.meta.url));
export const MUTACIONES_QUE_ME_TUMBAN = [
  { fichero: 'public/dashboard/js/parteDetailView.js', de: '    if (seHaSalido()) return false;', a: '    if (false) return false;', cae: 'SCRUM-1762ca ① · abrir un parte y salir antes de que llegue: ni el parte ni su error se pintan encima, ni se avisa' },
  { fichero: 'public/dashboard/js/parteDetailView.js', de: '!!hoja && contenedor.querySelector(\'[data-parte-cargando]\') !== hoja;', a: 'false;', cae: 'SCRUM-1762ca ① · abrir un parte y salir antes de que llegue: ni el parte ni su error se pintan encima, ni se avisa' },
  { fichero: 'public/dashboard/js/parteDetailView.js', de: '      contenedor.innerHTML = \'<div data-parte-cargando="1"></div>\';\n', a: '      contenedor.insertAdjacentHTML(\'beforeend\', \'<div data-parte-cargando="1"></div>\');\n', cae: 'SCRUM-1762ca ① · abrir un parte y salir antes de que llegue: ni el parte ni su error se pintan encima, ni se avisa' },
  { fichero: 'public/dashboard/js/parteDetailView.js', de: 'querySelector(\'[data-parte-cargando]\') !== hoja;', a: 'querySelector(\'[data-parte-cargando]\') === null;', cae: 'SCRUM-1762ca ② · dos partes seguidos, o el mismo dos veces: se queda el último que se abrió' },
  { fichero: 'public/dashboard/js/parteDetailView.js', de: '    if (!yaSeVe) {', a: '    if (true) {', cae: 'SCRUM-1762ca ③ · repintar el parte que se está viendo no se lleva lo que hay a medio escribir' },
  { fichero: 'public/dashboard/js/parteDetailView.js', de: '    if (seVeElParte(contenedor, parteId)) return false;\n    if (!(fallo', a: '    if (!(fallo', cae: 'SCRUM-1762ca ⑨ · con el parte a la vista no hay aviso flotante: cada cosa se dice en su sitio' },
  { fichero: 'public/dashboard/js/parteDetailView.js', de: 'fallo && fallo.handled === true) && typeof', a: 'false) && typeof', cae: 'SCRUM-1762ca ④ · un campo que no se guarda se dice aunque se haya salido del parte, y no se pinta en otra pantalla' },
  { fichero: 'public/dashboard/js/parteDetailView.js', de: 'fallo && fallo.code === \'parte_locked\' ? window.mensajeParaPersona(fallo, texto) : texto', a: 'texto', cae: 'SCRUM-1762ca ④ · un campo que no se guarda se dice aunque se haya salido del parte, y no se pinta en otra pantalla' },
  { fichero: 'public/dashboard/js/parteDetailView.js', de: '{ if (!solo) decirSiSeHaIdo(contenedor, parteId, textoDeCampoNoGuardado(nombre, e, enElMovil && !!escrito.campos[nombre]), e); return; }', a: 'return;', cae: 'SCRUM-1762ca ④ · un campo que no se guarda se dice aunque se haya salido del parte, y no se pinta en otra pantalla' },
  { fichero: 'public/dashboard/js/parteDetailView.js', de: '          if (decirSiSeHaIdo(contenedor, parteId, seQueda, falloDeLasLineas)) return; // SCRUM-1762ca\n', a: '', cae: 'SCRUM-1762ca ⑤ · una línea corregida, añadida o quitada que no llega: también se dice' },
  { fichero: 'public/dashboard/js/parteDetailView.js', de: 'if (alSalir) decirSiSeHaIdo(contenedor, parteId, alSalir, fallo); ', a: '', cae: 'SCRUM-1762ca ⑤ · una línea corregida, añadida o quitada que no llega: también se dice' },
  { fichero: 'public/dashboard/js/parteDetailView.js', de: '          else if (!guardada && (!seQuedoAtras || noLoQuiere(fallo))) decirSiSeHaIdo', a: '          else if (false) decirSiSeHaIdo', cae: 'SCRUM-1762ca ⑤ · una línea corregida, añadida o quitada que no llega: también se dice' },
  { fichero: 'public/dashboard/js/parteDetailView.js', de: '        if (esNueva(fila) && fila.parentNode && !seQuedoAtras) if', a: '        if (false) if', cae: 'SCRUM-1762ca ⑤ · una línea corregida, añadida o quitada que no llega: también se dice' },
  { fichero: 'public/dashboard/js/parteDetailView.js', de: '          if (decirSiSeHaIdo(contenedor, parteId, TEXTOS.noSeGuardo, e)) return; // SCRUM-1762ca\n          var filas', a: '          var filas', cae: 'SCRUM-1762ca ⑤ · una línea corregida, añadida o quitada que no llega: también se dice' },
  { fichero: 'public/dashboard/js/parteDetailView.js', de: '        if (!seVe()) { if (!solo || noLoQuiere(e)) decir', a: '        if (!seVe()) { if (false) decir', cae: 'SCRUM-1762ca ⑥ · un punto y el tiempo: se dice, y la sección de otro parte no se toca' },
  { fichero: 'public/dashboard/js/parteDetailView.js', de: '    if (!seVeElParte(contenedor, parteId)) return; // SCRUM-1762ca · la sección que haya es de otro parte\n', a: '', cae: 'SCRUM-1762ca ⑥ · un punto y el tiempo: se dice, y la sección de otro parte no se toca' },
  { fichero: 'public/dashboard/js/parteDetailView.js', de: '      if (decirSiSeHaIdo(contenedor, parteId, e && e.code === \'tramo_fin_antes_que_inicio\'', a: '      if (false && (e.code === \'tramo_fin_antes_que_inicio\'', cae: 'SCRUM-1762ca ⑥ · un punto y el tiempo: se dice, y la sección de otro parte no se toca' },
  { fichero: 'public/dashboard/js/parteFotos.js', de: '              if (!quitada) siSeHaIdo();\n', a: '', cae: 'SCRUM-1762ca ⑦ · la foto que no se quita se dice; la que se quita, no' },
  { fichero: 'public/dashboard/js/parteFotos.js', de: '              if (!quitada) siSeHaIdo();\n', a: '              siSeHaIdo();\n', cae: 'SCRUM-1762ca ⑦ · la foto que no se quita se dice; la que se quita, no' },
  { fichero: 'public/dashboard/js/parteDetailView.js', de: '(seccionDeFirmas ? repintarElParte : renderParteDetailView)(', a: 'renderParteDetailView(', cae: 'SCRUM-1762ca ⑧ · firmar: al volver no se pinta encima, y la firma que no ha valido se dice' },
  { fichero: 'public/dashboard/js/parteDetailView.js', de: '      if (decirSiSeHaIdo(contenedor, parteId, TEXTOS.parteCambiadoAlFirmar)) return; // SCRUM-1762ca · la firma no ha valido\n', a: '', cae: 'SCRUM-1762ca ⑧ · firmar: al volver no se pinta encima, y la firma que no ha valido se dice' },
  { fichero: 'public/dashboard/js/parteDetailView.js', de: '      if (decirSiSeHaIdo(contenedor, parteId, TEXTOS.noSeGuardo, e)) return false; // SCRUM-1762ca\n', a: '', cae: 'SCRUM-1762ca ⑩ · lo dictado que no se añade se dice, y no cae en el parte que se esté viendo' },
  { fichero: 'public/dashboard/js/parteDetailView.js', de: '!seVeElParte(contenedor, parteId)) return false;\n      var hueco', a: 'false) return false;\n      var hueco', cae: 'SCRUM-1762ca ⑩ · lo dictado que no se añade se dice, y no cae en el parte que se esté viendo' },
  { fichero: 'public/dashboard/js/parteDetailView.js', de: '        window.avisarSiNoSeVe(aviso); // SCRUM-1762ca\n', a: '', cae: 'SCRUM-1762ca ⑪ · WhatsApp y «Emitir factura»: el fallo se dice, y la factura hecha no te lleva de donde estés' },
  { fichero: 'public/dashboard/js/parteDetailView.js', de: '!seHaSalido()) ir(id);', a: 'true) ir(id);', cae: 'SCRUM-1762ca ⑪ · WhatsApp y «Emitir factura»: el fallo se dice, y la factura hecha no te lleva de donde estés' },
  { fichero: 'public/dashboard/js/parteDetailView.js', de: '      if (seHaSalido()) { avisar(TEXTOS.parteCambiadoAlEmitir, \'warn\'); return; }\n', a: '', cae: 'SCRUM-1762ca ⑪ · WhatsApp y «Emitir factura»: el fallo se dice, y la factura hecha no te lleva de donde estés' },
  { fichero: 'public/dashboard/js/parteDetailView.js', de: '          if (seccionDeFirmas && !sigueEnPantalla()) return; // SCRUM-1762ca', a: '          // SCRUM-1762ca', cae: 'SCRUM-1762ca ⑧ · firmar: al volver no se pinta encima, y la firma que no ha valido se dice' },
];

const TIEMPO = { hoy: '2026-12-02', ahora: '2026-12-02T10:00:00.000Z', zona: 'Europe/Madrid', tramos: [], minutosTotal: 0, corriendo: null };
const PARTE = (id, mas = {}) => ({
  id, numero: `PT-2026-00${id}`, clienteNombre: `Cliente ${id}`, jobId: 70, fecha: '2026-12-02T08:00:00.000Z', obra: `Obra ${id}`,
  referencia: null, entrada: '08:00', salida: '11:30', desplazamientos: 1, kilometros: 12, tecnicos: ['Uno'], tipo: 'mantenimiento',
  lineas: [{ id: `l${id}`, bloque: 'mano_obra', unds: 2, descripcion: `Línea del ${id}` }], notas: null, queHayQueHacerPropio: [],
  estado: 'borrador', firmoElCliente: false, firmoElTecnico: false, tiempo: structuredClone(TIEMPO),
  fotos: [{ id: 501, url: '/admin/attachments/501', mime: 'image/jpeg', texto: null, createdAt: '2026-12-02T09:00:00.000Z' }],
  puedeEditarContenido: { ok: true, motivo: null }, puedeEditarPrecios: { ok: true, motivo: null }, ...mas,
});
const attr = (n, a) => (n && n.getAttribute ? n.getAttribute(a) : null);
const con = (c, a, v) => todos(c).filter((x) => attr(x, a) !== null && (v === undefined || attr(x, a) === v));
const pausa = (ms = 8) => new Promise((r) => setTimeout(r, ms));
const sinRed = () => Object.assign(new Error('Failed to fetch'), { sinRed: true });
const fallo = (status, code, mas = {}) => Object.assign(new Error(code), { status, code }, mas);

/** El hueco común con la lista puesta y un servidor en el que cada petición espera a que se la conteste. */
function pantalla() {
  const b = cargarDashboard(RAIZ);
  const c = b.mk('div');
  b.ctx.document.body.appendChild(c);
  const avisos = [];
  b.ctx.showToast = (t) => { avisos.push(t); };
  b.ctx.confirm = () => true;
  b.ctx.appUserRole = 'admin';
  b.ctx.leerFirmasPendientes = async () => ({ estado: b.ctx.GUARDADO, firmas: [] });
  // El banco no trae `isConnected`: es estar, o no, colgado de `body`.
  const cuelga = (n) => { for (let x = n; x; x = x._padre) if (x === b.ctx.document.body) return true; return false; };
  const conectar = (n) => Object.defineProperty(n, 'isConnected', { configurable: true, get: () => cuelga(n) });
  const cola = [];
  const pads = [];
  const lista = () => { c.innerHTML = '<p data-lista="1">Partes por valorar</p>'; };
  lista();
  const op = () => ({
    apiRequest: (ruta, o = {}) => new Promise((si, no) => { cola.push({ que: `${o.method || 'GET'} ${ruta}`, si, no }); }),
    abrirPad: (x) => { pads.push(x); }, firmar: async (_id, _c, mandar) => mandar(),
  });
  const p = {
    b, c, avisos, cola, pads, lista, T: b.ctx.PARTE_TEXTOS,
    abrir: (id) => b.ctx.renderParteDetailView(c, id, op()),
    /** Contesta a la petición más antigua, que tiene que ser esa. */
    contesta: async (que, r) => { const x = cola.shift(); assert.equal(x && x.que, que, 'SUELO: la petición esperada'); if (r instanceof Error) x.no(r); else x.si(r); await pausa(); },
    visto: async (id, mas) => { const r = p.abrir(id); await p.contesta(`GET /admin/partes/${id}`, PARTE(id, mas)); assert.equal(await r, true, 'SUELO: el parte se pinta'); ['data-parte-fotos-aviso', 'data-parte-whatsapp-aviso'].forEach((a) => con(c, a).forEach(conectar)); avisos.length = 0; },
    enLaLista: () => c.children.length === 1 && con(c, 'data-lista').length === 1,
    escribir: async (n, v) => { const x = con(c, 'data-parte-campo', n)[0]; x.value = v; assert.ok(x.disparar('change') > 0); await pausa(); },
    pulsar: async (a, v) => { const x = con(c, a, v)[0]; assert.ok(x, `SUELO: ${a}`); x.disparar('click'); await pausa(); },
    anadir: async (desc) => {
      await p.pulsar('data-bloque', 'mano_obra');
      const fila = con(c, 'data-parte-linea-nueva').pop();
      con(fila, 'data-nueva-unds')[0].value = '1'; const d = con(fila, 'data-nueva-desc')[0]; d.value = desc; d.disparar('change'); await pausa();
    },
  };
  return p;
}

test('SCRUM-1762ca ① · abrir un parte y salir antes de que llegue: ni el parte ni su error se pintan encima, ni se avisa', async () => {
  for (const r of [PARTE(7), fallo(500, 'internal'), fallo(404, 'not_found'), sinRed()]) {
    const p = pantalla();
    const abierto = p.abrir(7);
    assert.equal(con(p.c, 'data-lista').length, 0, '🔴 mientras carga se sigue viendo la lista con el título del parte');
    p.lista();
    await p.contesta('GET /admin/partes/7', r);
    assert.equal(await abierto, false);
    assert.ok(p.enLaLista(), `🔴 ${r.code || 'el parte'}: se pinta encima de la lista`);
    assert.deepEqual(p.avisos, []);
  }
  // Y quedándose, el error se dice en la ficha como siempre.
  const q = pantalla();
  q.abrir(7);
  await q.contesta('GET /admin/partes/7', fallo(500, 'internal'));
  assert.equal(con(q.c, 'data-parte-error')[0].textContent, q.T.noSePudoCargar);
});

test('SCRUM-1762ca ② · dos partes seguidos, o el mismo dos veces: se queda el último que se abrió', async () => {
  for (const [ids, orden] of [[[7, 8], [0, 1]], [[7, 8], [1, 0]], [[7, 7], [0, 1]], [[7, 7], [1, 0]]]) {
    const p = pantalla();
    p.abrir(ids[0]);
    p.lista();
    p.abrir(ids[1]);
    const dos = p.cola.splice(0);
    for (const n of orden) { dos[n].si(PARTE(ids[n], { obra: `Leído ${n}` })); await pausa(); }
    assert.equal(con(p.c, 'data-parte-campo', 'obra').map((x) => x.value).join(), 'Leído 1', `🔴 ${ids} en el orden ${orden}: no se queda el último`);
  }
});

test('SCRUM-1762ca ③ · repintar el parte que se está viendo no se lleva lo que hay a medio escribir', async () => {
  const p = pantalla();
  await p.visto(7);
  await p.pulsar('data-bloque', 'mano_obra');
  con(p.c, 'data-nueva-desc')[0].value = 'A medio escribir';
  p.abrir(7);
  assert.equal(con(p.c, 'data-nueva-desc').length, 1, '🔴 se vacía la ficha que se está usando');
  await p.contesta('GET /admin/partes/7', PARTE(7));
  assert.equal(con(p.c, 'data-nueva-desc')[0].value, 'A medio escribir');
});

test('SCRUM-1762ca ④ · un campo que no se guarda se dice aunque se haya salido del parte, y no se pinta en otra pantalla', async () => {
  const firmado = fallo(409, 'parte_locked', { data: { message: 'Este parte ya está firmado.' } });
  for (const [e, dice] of [[fallo(500, 'internal'), (T) => T.noSeGuardoElCambio], [firmado, () => 'Este parte ya está firmado.'], [fallo(400, 'obra_invalida'), (T) => T.noSeGuardoElCambio]]) {
    const p = pantalla();
    await p.visto(7);
    await p.escribir('obra', 'Otra obra');
    p.lista();
    await p.contesta('PATCH /admin/partes/7', e);
    assert.deepEqual([p.enLaLista(), p.avisos], [true, [dice(p.T)]], `🔴 ${e.code}`);
    assert.equal(p.cola.length, 0, 'y no se vuelve a leer lo que ya no se ve');
  }
  // Se sale mientras se relee: igual.
  const q = pantalla();
  await q.visto(7);
  await q.escribir('obra', 'Otra obra');
  await q.contesta('PATCH /admin/partes/7', firmado);
  q.lista();
  await q.contesta('GET /admin/partes/7', PARTE(7));
  assert.deepEqual([q.enLaLista(), q.avisos], [true, ['Este parte ya está firmado.']]);
  // Lo que ya ha dicho otro (plan, sesión) no se repite, y lo que sí se guarda no avisa.
  for (const r of [fallo(403, 'plan', { handled: true }), { obra: 'Otra obra' }]) {
    const s = pantalla();
    await s.visto(7);
    await s.escribir('obra', 'Otra obra');
    s.lista();
    await s.contesta('PATCH /admin/partes/7', r);
    assert.deepEqual([s.enLaLista(), s.avisos], [true, []]);
  }
});

test('SCRUM-1762ca ⑤ · una línea corregida, añadida o quitada que no llega: también se dice', async () => {
  const corregir = async (p) => { const x = con(p.c, 'data-linea-desc', '0')[0]; x.value = 'Corregida'; x.disparar('change'); await pausa(); };
  for (const [cual, gesto] of [['corregir', corregir], ['añadir', (p) => p.anadir('Nueva')], ['quitar', (p) => p.pulsar('data-indice', '0')]]) {
    const p = pantalla();
    await p.visto(7);
    await gesto(p);
    p.lista();
    await p.contesta('PATCH /admin/partes/7', fallo(500, 'internal'));
    assert.deepEqual([p.enLaLista(), p.avisos], [true, [p.T.noSeGuardo]], `🔴 ${cual}`);
    // Con otro parte delante, ni una palabra en sus líneas.
    const q = pantalla();
    await q.visto(7);
    await gesto(q);
    const suya = q.cola.shift();
    await q.visto(8);
    suya.no(fallo(500, 'internal'));
    await pausa();
    assert.deepEqual([con(q.c, 'data-linea-no-guardada').length, q.avisos], [0, [q.T.noSeGuardo]], `🔴 ${cual}: sale en el parte de otro`);
  }
  // YaQu la rechaza y se sale mientras se relee el parte.
  const r = pantalla();
  await r.visto(7);
  await corregir(r);
  await r.contesta('PATCH /admin/partes/7', fallo(400, 'lineas_invalidas'));
  r.lista();
  await r.contesta('GET /admin/partes/7', PARTE(7));
  assert.deepEqual([r.enLaLista(), r.avisos], [true, [r.T.noSeGuardo]]);
  // La que esperaba su turno no ha llegado a salir.
  const s = pantalla();
  await s.visto(7);
  await s.escribir('obra', 'Otra obra');
  await s.anadir('En cola');
  s.lista();
  await s.contesta('PATCH /admin/partes/7', { obra: 'Otra obra' });
  assert.deepEqual([s.cola.length, s.avisos], [0, [s.T.noSeGuardo]], '🔴 la línea que esperaba no se guarda y no se dice');
});

test('SCRUM-1762ca ⑥ · un punto y el tiempo: se dice, y la sección de otro parte no se toca', async () => {
  const p = pantalla();
  await p.visto(7);
  con(p.c, 'data-parte-punto-nuevo')[0].value = 'Mirar la caldera';
  await p.pulsar('data-parte-punto-anadir');
  p.lista();
  await p.contesta('PATCH /admin/partes/7', fallo(500, 'internal'));
  assert.deepEqual([p.enLaLista(), p.avisos], [true, [p.T.noSeGuardoElCambio]]);
  // «Empezar» falla con la lista delante; y si llega con otro parte delante, su tiempo no se cambia.
  const q = pantalla();
  await q.visto(7);
  await q.pulsar('data-tramo-empezar');
  q.lista();
  await q.contesta('POST /admin/partes/7/tramos/iniciar', fallo(500, 'internal'));
  assert.deepEqual([q.enLaLista(), q.avisos], [true, [q.T.noSeGuardoElCambio]]);
  const r = pantalla();
  await r.visto(7);
  await r.pulsar('data-tramo-empezar');
  const suya = r.cola.shift();
  await r.visto(8);
  const seccion = con(r.c, 'data-parte-tiempo')[0];
  suya.si({ tiempo: structuredClone(TIEMPO) });
  await pausa();
  assert.ok(seccion && con(r.c, 'data-parte-tiempo')[0] === seccion, '🔴 el tiempo de un parte se pinta en otro');
});

test('SCRUM-1762ca ⑦ · la foto que no se quita se dice; la que se quita, no', async () => {
  const p = pantalla();
  await p.visto(7);
  await p.pulsar('data-parte-foto-quitar', '501');
  p.lista();
  await p.contesta('DELETE /admin/partes/7/fotos/501', fallo(500, 'internal'));
  assert.deepEqual([p.enLaLista(), p.avisos], [true, [p.T.noSeGuardoElCambio]]);
  // Quitada sí, y lo que falla es volver a leer: no hay nada sin guardar.
  const q = pantalla();
  await q.visto(7);
  await q.pulsar('data-parte-foto-quitar', '501');
  q.lista();
  await q.contesta('DELETE /admin/partes/7/fotos/501', {});
  await q.contesta('GET /admin/partes/7/fotos', fallo(500, 'internal', { data: { message: 'No se han podido leer las fotos.' } }));
  assert.deepEqual([q.enLaLista(), q.avisos], [true, []]);
});

test('SCRUM-1762ca ⑧ · firmar: al volver no se pinta encima, y la firma que no ha valido se dice', async () => {
  const firmar = async (r) => {
    const p = pantalla();
    await p.visto(7, { tiempo: null });
    await p.pulsar('data-parte-firmar');
    assert.equal(p.pads.length, 1, 'SUELO: se abre el recuadro');
    p.lista();
    const hecho = p.pads[0].onConfirm('data:image/png;base64,AAA', {});
    await pausa();
    await p.contesta('POST /admin/partes/7/firmar', r(p));
    await Promise.race([hecho, pausa(60)]);
    return p;
  };
  const bien = await firmar((p) => ({ estado: p.b.ctx.FIRMA_A_SALVO }));
  assert.deepEqual([bien.enLaLista(), bien.cola.length, bien.avisos], [true, 0, []], '🔴 firmado y fuera: el parte se pinta encima');
  // Se sale entre el toque y la lectura del almacén: el recuadro no se abre encima de la lista.
  const otra = pantalla();
  await otra.visto(7, { tiempo: null });
  let leido;
  otra.b.ctx.leerFirmasPendientes = () => new Promise((si) => { leido = si; });
  await otra.pulsar('data-parte-firmar');
  otra.lista();
  leido({ estado: otra.b.ctx.GUARDADO, firmas: [] });
  await pausa();
  assert.equal(otra.pads.length, 0, '🔴 el recuadro de firma se abre encima de otra pantalla');
  const mal = await firmar(() => ({ rechazada: true, error: { code: 'parte_cambiado' } }));
  assert.deepEqual([mal.enLaLista(), mal.avisos], [true, [mal.T.parteCambiadoAlFirmar]], '🔴 la firma no ha valido y no se dice');
});

test('SCRUM-1762ca ⑪ · WhatsApp y «Emitir factura»: el fallo se dice, y la factura hecha no te lleva de donde estés', async () => {
  const p = pantalla();
  p.b.ctx.confirmarEnvio = async () => true;
  await p.visto(7, { firmoElCliente: true, estado: 'firmado', puedeEditarContenido: { ok: false, motivo: 'firmado' }, envioWhatsApp: { nombre: 'Cliente', telefono: '600000000', enviado: null } });
  await p.pulsar('data-parte-whatsapp');
  p.lista();
  await p.contesta('POST /admin/partes/7/enviar-whatsapp', fallo(500, 'internal'));
  assert.deepEqual([p.enLaLista(), p.avisos.length], [true, 1], '🔴 no se sabe si salió, y no se dice');
  assert.equal(p.avisos[0], p.T.envioSinConfirmar);
  for (const [r, idas, dice] of [[{ factura: { id: 90 } }, 0, null], [fallo(409, 'parte_cambiado'), 0, 'parteCambiadoAlEmitir']]) {
    const q = pantalla();
    const ido = [];
    q.b.ctx.renderAppView = (v) => { ido.push(v); };
    q.b.ctx.appDocumentoSuelto = 'factura';
    await q.visto(7, { firmoElCliente: true, estado: 'firmado', invoiceId: null, sinValorar: false, puedeEditarContenido: { ok: false, motivo: 'firmado' }, lineas: [{ id: 'l7', bloque: 'mano_obra', unds: 2, descripcion: 'Revisión', precio: 30 }] });
    await q.pulsar('data-parte-emision');
    await q.pulsar('data-parte-emision-emitir');
    q.lista();
    await q.contesta('POST /admin/partes/7/facturar', r);
    if (dice) await q.contesta('GET /admin/partes/7', PARTE(7));
    assert.deepEqual([q.enLaLista(), ido.length], [true, idas], '🔴 la respuesta te lleva de donde estabas');
    if (dice) assert.deepEqual(q.avisos, [q.T[dice]]);
    else assert.equal(q.avisos.length, 1, 'que se ha emitido se dice');
  }
});

test('SCRUM-1762ca ⑨ · con el parte a la vista no hay aviso flotante: cada cosa se dice en su sitio', async () => {
  const p = pantalla();
  await p.visto(7);
  await p.escribir('obra', 'Otra obra');
  await p.contesta('PATCH /admin/partes/7', fallo(500, 'internal'));
  assert.equal(con(p.c, 'data-parte-campo-no-guardado', 'obra').length, 1, 'SUELO: el aviso de siempre');
  await p.anadir('Nueva');
  await p.contesta('PATCH /admin/partes/7', fallo(500, 'internal'));
  await p.pulsar('data-parte-foto-quitar', '501');
  await p.contesta('DELETE /admin/partes/7/fotos/501', fallo(500, 'internal'));
  assert.deepEqual(p.avisos, []);
});

test('SCRUM-1762ca ⑩ · lo dictado que no se añade se dice, y no cae en el parte que se esté viendo', async () => {
  const dictado = async () => {
    const p = pantalla();
    await p.visto(7);
    con(p.c, 'data-dictado-texto')[0].value = 'cambiar un grifo';
    await p.pulsar('data-dictado-ordenar');
    await p.contesta('POST /admin/partes/7/dictado', { propuesta: { vacia: false, mano_obra: [], materiales: [{ unds: 1, descripcion: 'Grifo' }], sinBloque: [], datosRetirados: [] }, avisos: {} });
    await p.pulsar('data-propuesta-confirmar');
    return p;
  };
  const p = await dictado();
  p.lista();
  await p.contesta('PATCH /admin/partes/7', fallo(500, 'internal'));
  assert.deepEqual([p.enLaLista(), p.avisos], [true, [p.T.noSeGuardo]]);
  const q = await dictado();
  const suya = q.cola.shift();
  await q.visto(8);
  suya.si({ lineas: [...PARTE(7).lineas, { id: 'n1', bloque: 'materiales', unds: 1, descripcion: 'Grifo' }] });
  await pausa();
  assert.deepEqual(con(q.c, 'data-linea-desc').map((x) => x.value), ['Línea del 8'], '🔴 lo dictado en un parte aparece en otro');
  assert.deepEqual([q.cola.length, q.avisos], [0, []]);
});
