// tests/scrum2198j-lista-en-pantalla.test.mjs — SCRUM-2198 (tarea 10)
//
// LA LISTA DE COMPROBACIÓN EN LA HOJA DEL PARTE. La vista real sobre el mini-DOM, contra lo que decide el dominio
// REAL del servidor (`contestarLista`, `listaParaVer`): si la pantalla manda algo que la ruta no admite, cae aquí.
// Lo que NO mide: cajas, desbordes, teclado y lo que tarda un toque. Eso está medido en `docs/master/SCRUM-2198.md`.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { cargarDashboard, todos, clasesDeLasHojas } from './_banco-vistas.mjs';
import { moduloDeDist } from './_envio-doblado.mjs';

const RAIZ = path.resolve(import.meta.dirname, '..');

export const MUTACIONES_QUE_ME_TUMBAN = [
  { fichero: 'public/dashboard/js/parteLista.js', de: "if (!lista) return '';", a: "if (!lista) return '<p></p>';", cae: '① sin lista' },
  { fichero: 'public/dashboard/js/parteLista.js', de: "(r.resultado !== 'mal' || !!(r.nota && r.nota.trim()))", a: 'true', cae: '② lo que falta' },
  { fichero: 'public/dashboard/js/parteLista.js', de: 'if (g.repetidos.length === 1) {', a: 'if (false) {', cae: '③ por sección y por detector' },
  { fichero: 'public/dashboard/js/parteLista.js', de: "if (m.cambios[k] === enviados[k]) delete m.cambios[k];", a: 'delete m.cambios[k];', cae: '④ lo que se toca con un guardado en el aire' },
  { fichero: 'public/dashboard/js/parteLista.js', de: 'await m.enVuelo; // el de la ficha', a: '// el de la ficha', cae: '④ repintar la ficha' },
  // Que caiga en la ficha de ANTES del repintado lo mide scrum2198p-dos-moviles-pantalla: aquí el envío siguiente ya lo repone.
  { fichero: 'public/dashboard/js/parteLista.js', de: 'if (r && r.checklist) vista.parte.checklist', a: 'if (false) vista.parte.checklist', cae: '④ repintar la ficha' },
  { fichero: 'public/dashboard/js/parteLista.js', de: 'if (suyo) dejarDeReintentar(); else volverAIntentarlo();', a: '', cae: '⑤ sin red' },
  { fichero: 'public/dashboard/js/parteLista.js', de: 'window.localStorage.setItem(`yaqu_parte_lista_${n}`', a: 'void (`yaqu_parte_lista_${n}`', cae: '⑤ sin red' },
  { fichero: 'public/dashboard/js/parteLista.js', de: 'TEXTOS_LISTA.sinSubir : TEXTOS_LISTA.sinSubirNiCopia', a: 'TEXTOS_LISTA.sinSubir : TEXTOS_LISTA.sinSubir', cae: '⑤ si el móvil no deja guardar' },
  { fichero: 'public/dashboard/js/parteLista.js', de: 'if (perdido) avisar(TEXTOS_LISTA.yaFirmado);', a: '', cae: '⑥ firmado en otro sitio' },
  { fichero: 'public/dashboard/js/parteLista.js', de: "if (soltadas) { await enviarLista(true); return; }", a: '', cae: '⑦ una foto que ya no está' },
  { fichero: 'public/dashboard/js/parteLista.js', de: '    casilla_repetida: TEXTOS_LISTA.listaCambiada,\n', a: '', cae: '⑧ cada rechazo' },
  { fichero: 'public/dashboard/js/parteFotos.js', de: "e.code === 'foto_en_la_lista'", a: 'false', cae: '⑦ borrar de la galería' },
  { fichero: 'public/dashboard/js/parteDetailView.js', de: '!(window.parteLista && window.parteLista.algoContestado(parte))', a: 'true', cae: '⑨ con un punto contestado' },
  { fichero: 'public/dashboard/js/parteDetailView.js', de: 'alGuardar: function (r) { apuntarHuella(parte, r); ponerFirmasAlDia(); }', a: 'alGuardar: function () {}', cae: '⑨ guardado con cobertura' },
  { fichero: 'public/dashboard/js/parteDetailView.js', de: 'alGuardar: function (r) { apuntarHuella(parte, r); ponerFirmasAlDia(); }', a: 'alGuardar: function (r) { apuntarHuella(parte, r); }', cae: '⑨ lo contestado en otro móvil' },
  { fichero: 'public/dashboard/js/parteDetailView.js', de: ' || !!(laLista && laLista.haySinGuardar())', a: '', cae: '⑨ firmar con una pieza a medio escribir' },
  { fichero: 'public/dashboard/js/parteDetailView.js', de: '.concat(window.parteLista ? window.parteLista.paraFirmar(p) : [])', a: '', cae: '⑨ con un punto contestado' },
  { fichero: 'public/dashboard/js/almacenLocal.js', de: "'queHayQueHacer', 'queHayQueHacerPropio', 'checklist',", a: "'queHayQueHacer', 'queHayQueHacerPropio',", cae: '⑩ la copia' },
];

const lc = moduloDeDist('../dist/modules/jobs/domain/listaComprobacion.js');
const la = moduloDeDist('../dist/modules/jobs/domain/listasDeAlarmas.js');
const copia = (x) => JSON.parse(JSON.stringify(x));
const esperar = async (n = 12) => { for (let i = 0; i < n; i++) await new Promise((r) => setTimeout(r, 0)); };
const attr = (n, a) => (n && n.getAttribute ? n.getAttribute(a) : null);
const con = (c, a, v) => todos(c).filter((x) => attr(x, a) !== null && (v === undefined || attr(x, a) === String(v)));
const texto = (n) => todos(n).map((x) => x._texto || '').join('');

const ITEMS = [
  { id: 'red', seccion: 'Alimentación', texto: 'Llega corriente', ambito: 'instalacion' },
  { id: 'bateria', seccion: 'Alimentación', texto: 'La batería funciona', ambito: 'instalacion' },
  { id: 'probado', seccion: 'Detectores', texto: 'Probado y funciona', ambito: 'elemento' },
  { id: 'sirena', seccion: 'Detectores', texto: 'Suenan las sirenas', ambito: 'instalacion' },
];
const EQUIPOS = [
  { id: 11, nombre: 'Volumétrico', ubicacion: 'Pasillo' },
  { id: 12, nombre: 'Contacto', ubicacion: null },
];
function listaCon(respuestas = [], items = ITEMS) {
  return {
    lista: { id: 3, nombre: 'Revisión anual', version: 1, norma: 'Una norma', fechaNorma: '2020-09-09', items },
    instalacion: { id: 10, nombre: 'Alarma', ubicacion: 'Portal' }, elementos: EQUIPOS,
    casillas: la.sinContestar(items, EQUIPOS.map((e) => e.id), []), respuestas, piezas: [],
  };
}
const dicho = (puntoId, resultado, nota = null, fotos = [], elementoId = null) => ({ puntoId, elementoId, resultado, nota, fotos });
const HUELLA = 'a'.repeat(64);

/** Un servidor con UN parte: valida y enseña la lista con el dominio de verdad. */
function servidor(checklist, extra = {}) {
  const s = {
    checklist, cuerpos: [], fallo: null, antes: null, n: 1, fotos: [], pads: [], firmas: [], movil: extra.movil || {},
    parte: {
      id: 7, numero: 'PT-7', clienteNombre: 'Cliente', jobId: 70, fecha: '2026-09-02T08:00:00.000Z', obra: '', referencia: '', entrada: '', salida: '',
      desplazamientos: null, kilometros: null, tecnicos: [], tipo: null, notas: '', estado: 'borrador', lineas: [], firmoElCliente: false, firmoElTecnico: false,
      puedeEditarContenido: { ok: true, motivo: null }, puedeEditarPrecios: { ok: true, motivo: null },
    },
  };
  const ver = () => copia({ ...s.parte, fotos: s.fotos, huella: `h${s.n}`, ...lc.listaParaVer({ checklist: s.checklist }) });
  const error = (status, data) => Object.assign(new Error(data.error), { status, code: data.error, data });
  const db = { attachment: { findMany: async ({ where }) => s.fotos.filter((f) => !where.id || where.id.in.includes(f.id)).map((f) => ({ id: f.id, data: Buffer.from('x') })) } };
  s.pedir = async (ruta, op = {}) => {
    const metodo = op.method || 'GET';
    if (metodo === 'PATCH' && s.antes) { const f = s.antes; s.antes = null; await f(); }
    if (s.fallo) throw s.fallo;
    if (ruta === '/admin/partes/7/fotos' && metodo === 'POST') { const id = 50 + s.fotos.length; s.fotos.push({ id, texto: null, createdAt: null }); return { attachmentId: id }; }
    if (ruta === '/admin/partes/7/fotos') return copia(s.fotos);
    if (metodo === 'DELETE') throw error(409, { error: 'foto_en_la_lista' });
    if (metodo === 'GET') return ver();
    if (!s.parte.puedeEditarContenido.ok) throw error(409, { error: 'parte_locked', message: 'firmado' });
    const cuerpo = JSON.parse(op.body);
    s.cuerpos.push(cuerpo);
    const v = await lc.contestarLista(db, { id: 7, merchantId: 71, checklist: s.checklist }, cuerpo.checklist);
    if (!v.ok) throw error(400, { error: v.error, donde: v.donde });
    s.checklist = v.valor;
    s.n += 1;
    return { ...ver(), huellaDeAntes: `h${s.n - 1}` };
  };
  s.firmar = () => Object.assign(s.parte, { estado: 'firmado', firmoElTecnico: true, puedeEditarContenido: { ok: false, motivo: 'firmado' } });
  return s;
}

/** Abre la ficha. Cada `abrir` es otra carga de la página; lo que haya en `s.movil` sobrevive. */
async function abrir(s) {
  const b = cargarDashboard(RAIZ);
  b.ctx.localStorage = {
    getItem: (k) => (k in s.movil ? s.movil[k] : null),
    setItem: (k, v) => { if (s.movilLleno) throw new Error('lleno'); s.movil[k] = String(v); },
    removeItem: (k) => { delete s.movil[k]; },
  };
  b.ctx.confirm = () => true;
  const relojes = [];
  b.ctx.setInterval = (f, ms) => { relojes.push({ f, ms }); return relojes.length; };
  const c = b.mk('div');
  b.ctx.document.body.appendChild(c);
  const o = { apiRequest: s.pedir, abrirPad: (p) => s.pads.push(p), firmar: async (_id, cuerpo) => { s.firmas.push(copia(cuerpo)); return {}; } };
  const pintar = () => b.ctx.renderParteDetailView(c, 7, o);
  await pintar();
  await esperar();
  const fila = (k) => con(c, 'data-lista-casilla', k)[0];
  return {
    b, c, fila, pintar, relojes,
    marcar: (k, valor) => {
      const r = todos(fila(k)).find((x) => attr(x, 'type') === 'radio' && attr(x, 'value') === valor);
      todos(fila(k)).filter((x) => attr(x, 'type') === 'radio').forEach((x) => { x.checked = x === r; });
      r.disparar('change');
    },
    anotar: (k, v) => { const n = con(fila(k), 'data-lista-nota')[0]; n.value = v; n.disparar('input'); n.disparar('change'); },
    pulsar: (a, k) => con(k ? fila(k) : c, a)[0].click(),
    marcado: (k) => { const r = todos(fila(k)).find((x) => attr(x, 'type') === 'radio' && x.checked); return r ? attr(r, 'value') : null; },
    faltan: () => con(c, 'data-lista-faltan')[0].textContent,
    aviso: () => con(c, 'data-lista-aviso').map((x) => x.textContent)[0] || null,
    T: b.ctx.PARTE_LISTA_TEXTOS,
  };
}
const guardado = (s) => Object.fromEntries(s.checklist.respuestas.map((r) => [r.puntoId + '/' + (r.elementoId ?? ''), [r.resultado, r.nota]]));

test('2198j ① sin lista no se pinta nada y no se ata nada', async () => {
  const s = servidor(null);
  const f = await abrir(s);
  assert.equal(f.b.ctx.parteLista.pintar(s.parte, true), '');
  assert.equal(con(f.c, 'data-parte-lista').length, 0);
  assert.deepEqual(copia(f.b.ctx.parteLista.paraFirmar(s.parte)), []);
  // Control: con lista, sí.
  assert.equal(con((await abrir(servidor(listaCon()))).c, 'data-parte-lista').length, 1);
});

test('2198j ② lo que falta es lo que dice el servidor, también con un «mal» sin nota', async () => {
  for (const r of [[], [dicho('red', 'bien')], [dicho('red', 'mal')], [dicho('red', 'mal', '  ')], [dicho('red', 'mal', 'Sin luz')], [dicho('red', null, 'nota')], [dicho('red', 'no_aplica')]]) {
    const s = servidor(listaCon(r));
    const faltan = lc.listaParaVer({ checklist: s.checklist }).checklist.faltan.length;
    assert.equal((await abrir(s)).faltan(), `Faltan ${faltan} de 5`, JSON.stringify(r));
  }
  const f = await abrir(servidor(listaCon([dicho('red', 'bien'), dicho('bateria', 'bien'), dicho('probado', 'bien', null, [], 11), dicho('probado', 'bien', null, [], 12)])));
  assert.equal(f.faltan(), 'Falta 1 de 5');
  f.marcar('sirena/', 'bien');
  assert.equal(f.faltan(), 'Todo contestado');
  assert.equal(con(f.c, 'data-lista-siguiente')[0].hidden, true);
});

test('2198j ③ por sección y por detector: cada casilla una vez, y con su nombre entero para el lector de pantalla', async () => {
  const f = await abrir(servidor(listaCon()));
  assert.deepEqual(con(f.c, 'data-lista-casilla').map((n) => attr(n, 'data-lista-casilla')), ['red/', 'bateria/', 'probado/11', 'probado/12', 'sirena/']);
  assert.deepEqual(con(f.c, 'role', 'radiogroup').map((n) => attr(n, 'aria-label')), [
    'Llega corriente', 'La batería funciona', 'Probado y funciona, Volumétrico · Pasillo', 'Probado y funciona, Contacto', 'Suenan las sirenas']);
  const comunes = (c) => todos(c).filter((n) => n.className === 'parte-lista-comun').map(texto);
  assert.deepEqual(comunes(f.c), ['Probado y funciona']);
  // Con dos puntos por detector, se agrupan por detector.
  const items = [...ITEMS, { id: 'pila', seccion: 'Detectores', texto: 'Pila nueva', ambito: 'elemento' }];
  const g = await abrir(servidor(listaCon([], items)));
  assert.deepEqual(comunes(g.c), ['Volumétrico · Pasillo', 'Contacto']);
  assert.deepEqual(con(g.c, 'data-lista-casilla').map((n) => attr(n, 'data-lista-casilla')).slice(2), ['probado/11', 'pila/11', 'probado/12', 'pila/12', 'sirena/']);
});

test('2198j ④ lo que se toca con un guardado en el aire no se pierde, y el siguiente lleva las dos cosas', async () => {
  const s = servidor(listaCon());
  const f = await abrir(s);
  s.antes = async () => { f.marcar('red/', 'mal'); f.anotar('red/', 'Sin luz'); f.marcar('sirena/', 'no_aplica'); };
  f.marcar('red/', 'bien');
  await esperar(30);
  assert.deepEqual(guardado(s), { 'red/': ['mal', 'Sin luz'], 'sirena/': ['no_aplica', null] });
  assert.equal(s.cuerpos.length, 2, 'lo que se junta mientras espera va en un solo envío');
  assert.deepEqual(s.movil, {}, 'guardado todo, no queda nada en el móvil');
});

test('2198j ④ repintar la ficha con un guardado en el aire no lo adelanta ni borra lo contestado', async () => {
  const s = servidor(listaCon());
  const f = await abrir(s);
  let soltar;
  s.antes = () => new Promise((r) => { soltar = r; });
  f.marcar('red/', 'bien');
  await esperar();
  await f.pintar();
  f.marcar('bateria/', 'bien');
  await esperar();
  assert.equal(s.cuerpos.length, 0, 'el segundo espera al primero');
  soltar();
  await esperar(30);
  assert.deepEqual(Object.keys(guardado(s)), ['red/', 'bateria/']);
  assert.deepEqual([f.marcado('red/'), f.faltan()], ['bien', 'Faltan 3 de 5']);
});

test('2198j ⑤ sin red se dice, sobrevive a cerrar la app y sube después', async () => {
  const s = servidor(listaCon());
  const f = await abrir(s);
  s.fallo = Object.assign(new Error('red'), { sinRed: true });
  f.marcar('red/', 'mal');
  f.anotar('red/', 'Sin luz');
  await esperar();
  assert.equal(f.aviso(), f.T.sinSubir);
  assert.equal(attr(con(f.c, 'data-lista-aviso')[0], 'data-parte-campo-no-guardado'), 'checklist', '«Firmar» cuenta este aviso');
  assert.deepEqual([f.marcado('red/'), f.relojes.filter((r) => r.ms === 30000).length], ['mal', 1], 'y se vuelve a intentar solo');
  s.fallo = null;
  const g = await abrir(s); // otra carga de la página, con lo que quedó en el móvil
  await esperar();
  assert.deepEqual(guardado(s), { 'red/': ['mal', 'Sin luz'] });
  assert.deepEqual([g.marcado('red/'), g.aviso(), s.movil], ['mal', null, {}]);
});

test('2198j ⑤ si el móvil no deja guardar, no se dice que está en el móvil', async () => {
  const s = servidor(listaCon());
  const f = await abrir(s);
  s.movilLleno = true;
  s.fallo = Object.assign(new Error('caído'), { status: 503 });
  f.marcar('red/', 'bien');
  await esperar();
  assert.equal(f.aviso(), f.T.sinSubirNiCopia);
});

test('2198j ⑥ firmado: se lee todo y no se puede tocar nada', async () => {
  const s = servidor(listaCon([dicho('red', 'mal', 'Sin luz', [{ id: 5, sha256: HUELLA }]), dicho('bateria', 'bien')]));
  s.checklist.piezas = [{ elementoId: 11, descripcion: 'Pila', cantidad: 1.5 }];
  s.firmar();
  const f = await abrir(s);
  const sec = con(f.c, 'data-parte-lista')[0];
  const dichos = todos(sec).filter((n) => n.className === 'parte-lista-dicho').map(texto);
  assert.deepEqual(dichos, ['Mal', 'Bien', 'Sin contestar', 'Sin contestar', 'Sin contestar']);
  assert.match(texto(sec), /Sin luz/);
  assert.match(texto(sec), /1,5 × PilaVolumétrico · Pasillo/);
  assert.equal(con(sec, 'data-lista-foto-ver', 5).length, 1);
  const seToca = (raiz) => todos(raiz).filter((n) => ['INPUT', 'TEXTAREA', 'SELECT'].includes(n.tagName) || (n.tagName === 'BUTTON' && attr(n, 'data-lista-foto-ver') === null)).length;
  assert.equal(seToca(sec), 0);
  assert.ok(seToca(con((await abrir(servidor(listaCon()))).c, 'data-parte-lista')[0]) > 10, 'CONTROL: en borrador sí hay qué tocar');
});

test('2198j ⑥ firmado en otro sitio: lo que no entró se dice, y no se queda guardado en el móvil', async () => {
  const s = servidor(listaCon());
  const f = await abrir(s);
  s.firmar();
  f.marcar('red/', 'bien');
  await esperar(30);
  assert.equal(f.aviso(), f.T.yaFirmado);
  assert.deepEqual(s.movil, {});
  assert.deepEqual(guardado(s), {});
});

test('2198j ⑦ la foto se sube una vez, entra en su punto y sale en la galería', async () => {
  const s = servidor(listaCon());
  const f = await abrir(s);
  f.b.ctx.fotoParaGuardar = async () => 'data:image/jpeg;base64,eA==';
  f.pulsar('data-lista-mas', 'probado/12');
  f.pulsar('data-lista-foto', 'probado/12');
  const fichero = con(f.c, 'data-lista-fichero')[0];
  fichero.files = [{ type: 'image/jpeg' }];
  fichero.disparar('change');
  await esperar(30);
  assert.deepEqual(s.checklist.respuestas.map((r) => [r.puntoId, r.elementoId, r.fotos.map((x) => x.id)]), [['probado', 12, [50]]]);
  assert.equal(con(f.c, 'data-parte-foto', 50).length, 1);
  f.pulsar('data-lista-foto-quitar', 'probado/12');
  await esperar(30);
  assert.deepEqual([s.checklist.respuestas, s.fotos.length], [[], 1], 'quitarla del punto no la borra del parte');
});

test('2198j ⑦ borrar de la galería una foto de la lista: se dice qué hacer', async () => {
  const s = servidor(listaCon([dicho('red', 'bien', null, [{ id: 5, sha256: HUELLA }])]));
  s.fotos = [{ id: 5, texto: null, createdAt: null }];
  const f = await abrir(s);
  f.pulsar('data-parte-foto-quitar');
  await esperar();
  assert.match(con(f.c, 'data-parte-fotos-aviso')[0].textContent, /está en la lista de comprobación/);
});

test('2198j ⑦ una foto que ya no está en el parte se quita del punto y lo demás se guarda', async () => {
  const s = servidor(listaCon([dicho('red', 'bien', null, [{ id: 5, sha256: HUELLA }])]));
  const f = await abrir(s);
  f.marcar('bateria/', 'bien');
  await esperar(30);
  assert.deepEqual(s.checklist.respuestas.map((r) => `${r.puntoId} ${r.fotos.length}`), ['red 0', 'bateria 0']);
  assert.equal(f.aviso(), f.T.fotoQuitada);
});

test('2198j ⑧ cada rechazo de la lista tiene su texto, y ninguno se queda reintentando', async () => {
  const fuente = fs.readFileSync(path.join(RAIZ, 'src/modules/jobs/domain/listasDeAlarmas.ts'), 'utf8');
  const codigos = [...new Set([...fuente.slice(fuente.indexOf('export function validarContestada')).matchAll(/mal\('(\w+)'/g)].map((m) => m[1]))];
  assert.ok(codigos.length >= 9, `🔴 CIEGO: solo leo ${codigos.length} códigos`);
  for (const code of codigos) {
    const s = servidor(listaCon());
    const f = await abrir(s);
    s.fallo = Object.assign(new Error(code), { status: 400, code });
    f.marcar('red/', 'bien');
    await esperar(20);
    assert.ok(f.aviso() && f.aviso() !== f.T.sinSubir, `${code}: ${f.aviso()}`);
    assert.equal(f.relojes.filter((r) => r.ms === 30000).length, 0, code);
  }
});

test('2198j ⑨ con un punto contestado se firma sin material, y quien firma ve la lista', async () => {
  const s = servidor(listaCon());
  const f = await abrir(s);
  assert.equal(con(f.c, 'data-parte-firma-en-espera').length, 2);
  f.pulsar('data-parte-firmar-tecnico');
  await esperar();
  assert.equal(s.pads.length, 0, 'sin nada contestado el parte está vacío');
  f.marcar('red/', 'mal');
  f.anotar('red/', 'Sin luz');
  await esperar(20);
  assert.equal(con(f.c, 'data-parte-firma-en-espera').length, 0);
  f.pulsar('data-parte-firmar-tecnico');
  await esperar(20);
  assert.equal(s.pads.length, 1);
  const datos = copia(s.pads[0].albaran.datos);
  assert.deepEqual(datos.slice(-2), [
    { rotulo: 'Revisión anual', valor: '0 bien · 1 mal · 0 no aplica · 4 sin contestar' }, { rotulo: 'Mal', valor: 'Llega corriente: Sin luz' }]);
  assert.equal(s.pads[0].albaran.aviso, '');
  // Un parte vacío y sin lista sigue sin abrir el pad.
  const t = servidor(null);
  (await abrir(t)).pulsar('data-parte-firmar-tecnico');
  await esperar();
  assert.equal(t.pads.length, 0);
});

test('2198j ⑨ firmar con algo sin subir: se avisa antes de trazar', async () => {
  const s = servidor(listaCon([dicho('red', 'bien')]));
  const f = await abrir(s);
  s.fallo = Object.assign(new Error('red'), { sinRed: true });
  f.marcar('bateria/', 'bien');
  await esperar();
  f.pulsar('data-parte-firmar-tecnico');
  await esperar(20);
  assert.equal(s.pads.length, 1);
  assert.match(s.pads[0].albaran.aviso, /sin guardar/);
});

test('2198j ⑨ guardado con cobertura, la firma lleva la huella de lo guardado y no la de antes', async () => {
  const s = servidor(listaCon());
  const f = await abrir(s);
  f.marcar('red/', 'bien');
  await esperar(20);
  assert.deepEqual(guardado(s), { 'red/': ['bien', null] }, 'SUELO: lo contestado está en YaQu');
  f.pulsar('data-parte-firmar-tecnico');
  await esperar(20);
  await s.pads[0].onConfirm('data:image/png;base64,eA==', { firmadoPorNombre: 'Teo' }).catch(() => {}); // aquí la firma no llega a subir: se mira lo que manda
  assert.deepEqual(s.firmas.map((x) => x.huella), [`h${s.n}`], '🔴 con la huella de antes, YaQu rechazaría la firma');
});

test('2198j ⑨ lo contestado en otro móvil llega al guardar aquí una pieza, y ya se puede firmar', async () => {
  const s = servidor(listaCon());
  const f = await abrir(s);
  assert.equal(con(f.c, 'data-parte-firma-en-espera').length, 2, 'SUELO: aquí no hay nada contestado');
  s.checklist.respuestas = [dicho('red', 'bien')];
  con(f.c, 'data-lista-pieza', 'descripcion')[0].value = 'Pila';
  f.pulsar('data-lista-pieza-anadir');
  await esperar(20);
  assert.deepEqual([s.checklist.piezas.length, f.marcado('red/')], [1, 'bien'], 'SUELO: la pieza ha entrado y se ve lo del otro móvil');
  assert.equal(con(f.c, 'data-parte-firma-en-espera').length, 0);
});

test('2198j ⑨ firmar con una pieza a medio escribir: se avisa antes de trazar', async () => {
  const s = servidor(listaCon([dicho('red', 'bien')]));
  const f = await abrir(s);
  const pieza = con(f.c, 'data-lista-pieza', 'descripcion')[0];
  pieza.value = 'Pila';
  pieza.disparar('input');
  f.pulsar('data-parte-firmar-tecnico');
  await esperar(20);
  assert.equal(s.pads.length, 1);
  assert.equal(s.pads[0].albaran.aviso, f.b.ctx.PARTE_TEXTOS.cambioSinGuardarAlFirmar);
});

test('2198j ⑩ la copia para abrir sin cobertura lleva la lista, y cerrar sesión borra lo pendiente', () => {
  const b = cargarDashboard(RAIZ);
  assert.ok(b.ctx.CLAVES_LOCALES.some((c) => c.patron.test('yaqu_parte_lista_7') && c.purga && c.almacen === 'localStorage'));
  const f = fs.readFileSync(path.join(RAIZ, 'public/dashboard/js/almacenLocal.js'), 'utf8');
  for (const lista of ['CAMPOS_DE_LA_COPIA', 'CAMPOS_QUE_SE_GUARDAN']) assert.match(new RegExp(`const ${lista} = \\[([^\\]]*)\\]`).exec(f)[1], /'checklist'/, lista);
});

test('2198j ⑩ las clases pintadas tienen regla y no hay estilos en línea', async () => {
  const f = await abrir(servidor(listaCon([dicho('red', 'mal', 'x')])));
  const hay = clasesDeLasHojas(RAIZ);
  const tiene = (k) => (hay.has ? hay.has(k) : hay.clases.has(k));
  const nodos = todos(con(f.c, 'data-parte-lista')[0]);
  const clases = [...new Set(nodos.flatMap((n) => String(n.className || '').split(/\s+/).filter((k) => k.startsWith('parte-lista'))))];
  assert.ok(clases.length > 10);
  assert.deepEqual(clases.filter((k) => !tiene(k)), []);
  assert.equal(nodos.filter((n) => attr(n, 'style')).length, 0);
});
