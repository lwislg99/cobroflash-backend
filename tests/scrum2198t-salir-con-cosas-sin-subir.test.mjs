// SCRUM-2198t · CERRAR SESIÓN CON COSAS DE UN PARTE SIN SUBIR: se dice antes, y «Cancelar» no borra nada.
//
// «Salir» vacía el móvil a propósito (SCRUM-455). De las firmas y de un «Parar» ya se avisaba (SCRUM-1302, SCRUM-307); de lo
// escrito, contestado, dictado o fotografiado en un parte, no. Texto firmado en SCRUM-2198 comentario 25174.
//
// Ejecuta el `logout()` REAL de `app.js` con la ficha, la lista, las fotos y el almacén reales. No mide el `confirm` de un navegador.
import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { montarAlmacen, porQueEstariaCiego } from './_banco-almacen-local.mjs';
import { todos } from './_banco-vistas.mjs';

const RAIZ = path.resolve(import.meta.dirname, '..');

export const MUTACIONES_QUE_ME_TUMBAN = [
  { fichero: 'public/dashboard/js/app.js', de: 'if (delParte) preguntas.push(TEXTO_PARTE_SIN_SUBIR_AL_CERRAR);', a: '', cae: '① lo escrito sin red' },
  { fichero: 'public/dashboard/js/app.js', de: 'preguntasAlCerrarSesion(n, rechazadas, paros, delParte)', a: 'preguntasAlCerrarSesion(n, rechazadas, paros)', cae: '① lo escrito sin red' },
  { fichero: 'public/dashboard/js/app.js', de: 'try { return await window.hayCosasDelParteSinSubir(); } catch (_e) { return false; }', a: 'return await window.hayCosasDelParteSinSubir();', cae: '④ si no se puede mirar' },
  { fichero: 'public/dashboard/js/app.js', de: '|| preguntandoSiSeCierra) return;', a: ') return;', cae: '③ dos toques' },
  { fichero: 'public/dashboard/js/app.js', de: 'if (cerrandoSesion || ', a: 'if (', cae: '③ aceptado salir' },
  { fichero: 'public/dashboard/js/app.js', de: 'finally { preguntandoSiSeCierra = false; }', a: 'finally { }', cae: '① lo escrito sin red' },
  { fichero: 'public/dashboard/js/parteDetailView.js', de: "k.indexOf(cuenta + ':') === 0 && hayAlgoEscrito(LO_ESCRITO[k])", a: 'false', cae: '② si el móvil no deja guardar' },
  { fichero: 'public/dashboard/js/parteDetailView.js', de: 'return cuenta === g.cuenta && hayAlgoEscrito(loQueEncaja(g));', a: 'return false;', cae: '② lo que quedó de otro día' },
  { fichero: 'public/dashboard/js/parteDetailView.js', de: 'return cuenta === g.cuenta && hayAlgoEscrito(loQueEncaja(g));', a: 'return hayAlgoEscrito(loQueEncaja(g));', cae: '④ ni lo de otra cuenta' },
  { fichero: 'public/dashboard/js/parteDetailView.js', de: "return !!String(b.texto || '').trim() || !!b.respuesta;", a: 'return false;', cae: '② lo que quedó de otro día' },
  { fichero: 'public/dashboard/js/parteDetailView.js', de: 'if (g && hayAlgo(g) && Date.now() - Number(g.guardadoEn) < VIDA_DEL_BORRADOR_MS) return true;', a: 'if (g && hayAlgo(g)) return true;', cae: '④ ni lo de otra cuenta' },
  { fichero: 'public/dashboard/js/parteDetailView.js', de: 'catch (_e) { /* no se entiende: esa copia tampoco se podría recuperar */ }', a: 'finally { }', cae: '② una copia que no se entiende' },
  { fichero: 'public/dashboard/js/parteDetailView.js', de: 'while (subiendo() && navigator.onLine', a: 'while (false && navigator.onLine', cae: '③ con red se espera' },
  { fichero: 'public/dashboard/js/parteDetailView.js', de: '    apuntarLoQueSube(este);', a: '', cae: '③ con red se espera' },
  { fichero: 'public/dashboard/js/parteDetailView.js', de: 'navigator.onLine !== false && Date.now() < hasta', a: 'Date.now() < hasta', cae: '③ sin red no se espera' },
  { fichero: 'public/dashboard/js/parteDetailView.js', de: 'return subiendo() || SE_QUEDARON_FUERA > fuera ||', a: 'return SE_QUEDARON_FUERA > fuera ||', cae: '③ lo que sigue subiendo' },
  { fichero: 'public/dashboard/js/parteDetailView.js', de: 'return subiendo() || SE_QUEDARON_FUERA > fuera ||', a: 'return subiendo() ||', cae: '③ una foto que no llega' },
  { fichero: 'public/dashboard/js/parteDetailView.js', de: 'var fuera = SE_QUEDARON_FUERA;', a: 'var fuera = 0;', cae: '④ una foto que falló antes' },
  { fichero: 'public/dashboard/js/parteDetailView.js', de: "if (que[1] === '/tramos/parar') return apuntarElParo(r);", a: '', cae: '③ un «Parar» que no llega' },
  { fichero: 'public/dashboard/js/parteDetailView.js', de: 'var suelto = PARANDO > 0 && !(await hayParosGuardados());', a: 'var suelto = PARANDO > 0;', cae: '③ un «Parar» colgado' },
  { fichero: 'public/dashboard/js/parteDetailView.js', de: 'var suelto = PARANDO > 0 && !(await hayParosGuardados());', a: 'var suelto = false;', cae: '③ un «Parar» que el móvil no ha podido guardar' },
  { fichero: 'public/dashboard/js/parteDetailView.js', de: ' || (suelto && PAROS_FALLIDOS > paros)', a: '', cae: '③ un «Parar» que el móvil no ha podido guardar' },
  { fichero: 'public/dashboard/js/parteDetailView.js', de: 'return !!que[1] || (!!e && e.status === 400);', a: 'return !!que[1];', cae: '③ lo que YaQu rechaza' },
  { fichero: 'public/dashboard/js/parteDetailView.js', de: 'return !!que[1] || (!!e && e.status === 400);', a: 'return true;', cae: '③ lo que vuelve a salir y entra' },
  { fichero: 'public/dashboard/js/parteDetailView.js', de: "if (typeof window.sesionCerradaEnEsteMovil === 'function' && window.sesionCerradaEnEsteMovil()) return;", a: '', cae: '⑤ «Ordenar»' },
  { fichero: 'public/dashboard/js/parteLista.js', de: 'return haySinGuardar(MEMORIA[id]) || !!MEMORIA[id].piezaNueva;', a: 'return false;', cae: '② si el móvil no deja guardar' },
  { fichero: 'public/dashboard/js/parteLista.js', de: 'return Object.keys(g.cambios || {}).length > 0 || Array.isArray(g.piezas) || !!g.piezaNueva;', a: 'return false;', cae: '② lo que quedó de otro día' },
  { fichero: 'public/dashboard/js/parteFotos.js', de: 'await queSalirEspere(subirFoto(pedir, base, file));', a: 'await subirFoto(pedir, base, file);', cae: '③ la foto que se está reduciendo' },
  { fichero: 'public/dashboard/js/parteFotos.js', de: 'return queSalirEspere((async function () {', a: 'return ((async function () {', cae: '③ la foto de un punto' },
];

const AVISO = 'Hay cosas de un parte sin subir. Si cierras sesión, se pierden.';
const PARO = 'Has parado el tiempo de un parte y aún no se ha subido. Si cierras sesión ahora, se pierde la hora a la que paraste. ¿Cerrar sesión?';
const FIRMA = 'Te queda 1 firma por subir. Si cierras sesión ahora, se borra de este móvil y habrá que volver a firmar. ¿Cerrar sesión?';
const copia = (x) => JSON.parse(JSON.stringify(x));
const attr = (n, a) => (n && n.getAttribute ? n.getAttribute(a) : null);
const con = (c, a, v) => todos(c).filter((x) => attr(x, a) !== null && (v === undefined || attr(x, a) === v));
const pausa = (ms = 15) => new Promise((r) => setTimeout(r, ms));
const hasta = async (pasa) => { for (let i = 0; i < 300 && !pasa(); i++) await pausa(10); };
const sinRed = () => Object.assign(new Error('Failed to fetch'), { sinRed: true });
const fallo = (status, code, data) => Object.assign(new Error(code), { status, code, data });
const PUNTO = { id: 'red', seccion: 'Alimentación', texto: 'Punto red', ambito: 'instalacion' };
const HOY = '2026-12-27';
const TRAMO = { id: 3, inicio: `${HOY}T08:00:00.000Z`, fin: null, minutos: null, origen: 'fichaje', dia: HOY, inicioHora: '09:00', finHora: null, inicioPared: `${HOY}T09:00`, corriendo: true, duracionMin: null };

/** El teléfono con el parte 7 abierto. `teclas` es su localStorage; `red.escribir` decide qué pasa con cada escritura. */
async function abrir({ teclas = {}, corriendo = false, lleno = false, conFicha = true } = {}) {
  const red = { hay: true, llego: [], escribir: null, cierres: 0 };
  const parte = {
    id: 7, numero: 'PT-7', clienteNombre: 'Cliente', jobId: 70, fecha: '2026-12-27T08:00:00.000Z', obra: '', referencia: '', entrada: '', salida: '',
    desplazamientos: null, kilometros: null, tecnicos: [], tipo: null, notas: '', estado: 'borrador', lineas: [], fotos: [], huella: 'h1',
    firmoElCliente: false, firmoElTecnico: false, puedeEditarContenido: { ok: true, motivo: null }, puedeEditarPrecios: { ok: true, motivo: null },
    checklist: { id: 1, nombre: 'Revisión', version: 1, norma: null, fechaNorma: null, items: [PUNTO], instalacion: null, elementos: [], casillas: [{ puntoId: 'red', elementoId: null }], respuestas: [], piezas: [] },
  };
  if (corriendo) parte.tiempo = { hoy: HOY, totalCerradosMin: 0, tramos: [TRAMO] };
  const pedir = async (ruta, op = {}) => {
    if (!red.hay) throw sinRed();
    if (!op.method || op.method === 'GET') return /\/fotos$/.test(ruta) ? copia(parte.fotos) : copia(parte);
    const cuerpo = JSON.parse(op.body || '{}');
    red.llego.push([ruta, cuerpo]);
    if (red.escribir) { const r = await red.escribir(ruta, cuerpo); if (r) return r; }
    if (/\/fotos$/.test(ruta)) { parte.fotos.push({ id: 501, url: '/x', texto: null, createdAt: parte.fecha }); return { ok: true, attachmentId: 501 }; }
    if (cuerpo.checklist) parte.checklist = { ...parte.checklist, respuestas: cuerpo.checklist.respuestas.map(({ antes, ...r }) => r) };
    else Object.assign(parte, cuerpo);
    return copia(parte);
  };
  const b = montarAlmacen(RAIZ, { dashboard: { red: {
    navigator: { userAgent: 'banco', language: 'es-ES', onLine: true, serviceWorker: { register: async () => ({}) } },
    fetch: async (url) => { if (String(url).includes('/auth/logout')) red.cierres += 1; return { ok: true, status: 200, headers: { get: () => 'application/json' }, json: async () => ({}), text: async () => '{}' }; },
  } } });
  assert.equal(porQueEstariaCiego(b, RAIZ), null, '🔴 SUELO');
  b.ctx.localStorage = {
    get length() { return Object.keys(teclas).length; },
    key: (i) => Object.keys(teclas)[i] ?? null,
    getItem: (k) => (k in teclas ? teclas[k] : null),
    setItem: (k, v) => { if (lleno) throw new Error('QuotaExceededError'); teclas[k] = String(v); },
    removeItem: (k) => { delete teclas[k]; },
  };
  Object.assign(b.ctx, { appMerchantId: 1, appTeamMemberId: 5, appUserRole: 'tecnico', apiRequest: pedir, fotoParaGuardar: async () => 'data:image/png;base64,eA==' });
  const preguntas = [];
  const f = {
    b, red, parte, teclas, preguntas, acepta: false,
    cuenta: () => b.ctx.cuentaDeEsteMovil(),
    c: b.mk('div'),
    corta: () => { red.hay = false; b.ctx.navigator.onLine = false; },
    escribir: (v, campo = 'notas') => { const x = con(f.c, 'data-parte-campo', campo)[0]; x.value = v; assert.ok(x.disparar('input') + x.disparar('change') > 0, '🔴 SUELO'); },
    marcar: (v = 'bien') => { const x = con(con(f.c, 'data-parte-lista')[0], 'type', 'radio').find((y) => attr(y, 'value') === v); x.checked = true; x.disparar('change'); },
    foto: (en = con(f.c, 'data-parte-foto-fichero')[0]) => { en.files = [{ name: 'x.png', type: 'image/png', size: 9 }]; en.disparar('change'); },
    salir: async () => { preguntas.length = 0; await b.ctx.logout(); return [...preguntas]; },
    fuera: () => red.cierres > 0 && String(b.ctx.location.href).includes('/login.html'),
    delParte: () => Object.keys(teclas).filter((k) => k.startsWith('yaqu_parte_')),
  };
  b.ctx.confirm = (t) => { preguntas.push(String(t)); return f.acepta; };
  b.ctx.document.body.appendChild(f.c);
  if (conFicha) { assert.notEqual(await b.ctx.renderParteDetailView(f.c, 7, { apiRequest: pedir }), false, '🔴 SUELO: la ficha no se pinta'); await pausa(); }
  return f;
}
const colgada = () => new Promise(() => {});

test('2198t ① lo escrito sin red: pregunta; «Cancelar» ni cierra ni borra, y al aceptar se cierra como siempre', async () => {
  const f = await abrir();
  f.corta();
  f.escribir('Cuadro cambiado'); await pausa();
  assert.deepEqual(await f.salir(), [AVISO]);
  assert.equal(f.fuera(), false, '🔴 dijo que no y se ha cerrado');
  assert.match(f.teclas.yaqu_parte_escrito_7, /Cuadro cambiado/, '🔴 dijo que no y se ha borrado');
  f.acepta = true;
  assert.deepEqual(await f.salir(), [AVISO], '🔴 al volver a pulsar ya no pregunta');
  assert.equal(f.fuera(), true);
  assert.deepEqual(f.delParte(), [], '🔴 queda algo del parte en el móvil');
});

test('2198t ① lo contestado en la lista y lo dictado sin añadir también', async () => {
  const f = await abrir();
  f.corta(); f.marcar(); await pausa();
  assert.deepEqual(f.delParte(), ['yaqu_parte_lista_7'], '🔴 SUELO');
  assert.deepEqual(await f.salir(), [AVISO]);
  const g = await abrir();
  const cuadro = con(g.c, 'data-dictado-texto')[0]; cuadro.value = 'Dos horas de mano de obra'; cuadro.disparar('input');
  assert.deepEqual(g.delParte(), ['yaqu_parte_dictado_7'], '🔴 SUELO');
  assert.deepEqual(await g.salir(), [AVISO]);
});

test('2198t ① va detrás de las firmas y del «Parar», y al primer no se deja de preguntar', async () => {
  const f = await abrir();
  f.corta(); f.escribir('x'); await pausa();
  await f.b.ctx.encolarFirma(7, { signatureData: 'data:image/png;base64,AAAA', firmadoPorNombre: 'Ana' }, 'parte');
  await f.b.ctx.guardarParoPendiente({ parteId: 7, tramoId: 3, pulsadoEn: Date.now() });
  assert.deepEqual(await f.salir(), [FIRMA]);
  f.acepta = true;
  assert.deepEqual(await f.salir(), [FIRMA, PARO, AVISO]);
});

test('2198t ② lo que quedó de otro día, sin abrir el parte', async () => {
  const cuenta = (await abrir({ conFicha: false })).cuenta();
  const guardadoEn = Date.now() - 1000;
  const casos = {
    yaqu_parte_escrito_9: { cuenta, guardadoEn, campos: { notas: { valor: 'a', antes: '' } } },
    yaqu_parte_lista_9: { guardadoEn, cambios: { 'red/': { puntoId: 'red', resultado: 'bien' } } },
    yaqu_parte_dictado_9: { guardadoEn, texto: 'Una hora' },
  };
  for (const [k, v] of Object.entries(casos)) {
    const f = await abrir({ conFicha: false, teclas: { [k]: JSON.stringify(v) } });
    assert.deepEqual(await f.salir(), [AVISO], k);
    assert.deepEqual(f.delParte(), [k], '🔴 mirar lo ha borrado');
  }
});

test('2198t ② una copia que no se entiende no tapa a las demás ni impide salir', async () => {
  const f = await abrir({ conFicha: false, teclas: { yaqu_parte_lista_1: '{roto', yaqu_parte_dictado_2: '{roto', yaqu_parte_dictado_9: JSON.stringify({ guardadoEn: Date.now(), texto: 'Una hora' }) } });
  assert.deepEqual(await f.salir(), [AVISO]);
  const g = await abrir({ conFicha: false, teclas: { yaqu_parte_lista_1: '{roto' } });
  assert.deepEqual(await g.salir(), []);
  assert.equal(g.fuera(), true);
});

test('2198t ② si el móvil no deja guardar, lo que hay en pantalla cuenta igual', async () => {
  const f = await abrir({ lleno: true });
  f.corta(); f.escribir('x'); await pausa();
  assert.deepEqual([f.delParte(), await f.salir()], [[], [AVISO]]);
  const g = await abrir({ lleno: true });
  g.corta(); g.marcar(); await pausa();
  assert.deepEqual([g.delParte(), await g.salir()], [[], [AVISO]]);
});

test('2198t ③ con red se espera a lo que está subiendo y, si llega, se cierra sin preguntar', async () => {
  const f = await abrir();
  f.red.escribir = () => pausa(150);
  f.escribir('Cuadro cambiado');
  assert.deepEqual(await f.salir(), [], '🔴 pregunta por algo que ya ha llegado');
  assert.equal(f.parte.notas, 'Cuadro cambiado', '🔴 se ha cerrado antes de que llegue');
  assert.equal(f.fuera(), true);
});

test('2198t ③ lo que sigue subiendo al acabar la espera cuenta: la foto y el tiempo no están en ningún otro sitio', async () => {
  const f = await abrir();
  f.red.escribir = colgada;
  f.foto(); await pausa();
  assert.deepEqual(f.delParte(), [], 'SUELO: la foto no se guarda en el móvil');
  const antes = Date.now();
  assert.deepEqual(await f.salir(), [AVISO]);
  assert.ok(Date.now() - antes < 6000, '🔴 «Salir» se queda colgado');
});

test('2198t ③ sin red no se espera: se pregunta ya', async () => {
  const f = await abrir();
  f.red.escribir = colgada;
  f.foto(); await pausa();
  f.b.ctx.navigator.onLine = false;
  const antes = Date.now();
  assert.deepEqual(await f.salir(), [AVISO]);
  assert.ok(Date.now() - antes < 1500, '🔴 ha esperado sin red');
});

test('2198t ③ una foto que no llega mientras se espera: se pregunta, que no se ha visto que falló', async () => {
  const f = await abrir();
  f.red.escribir = async () => { await pausa(120); throw sinRed(); };
  f.foto(); await pausa();
  assert.deepEqual(await f.salir(), [AVISO]);
});

test('2198t ③ la foto que se está reduciendo todavía no viaja, y se espera igual', async () => {
  const f = await abrir();
  f.b.ctx.fotoParaGuardar = async () => { await pausa(150); return 'data:image/png;base64,eA=='; };
  f.foto(); await pausa();
  assert.equal(f.red.llego.length, 0, 'SUELO: aún no viaja');
  assert.deepEqual(await f.salir(), []);
  assert.equal(f.parte.fotos.length, 1, '🔴 se ha cerrado sin la foto');
});

test('2198t ③ la foto de un punto de la lista: se espera hasta que está en su punto', async () => {
  const f = await abrir();
  f.b.ctx.fotoParaGuardar = async () => { await pausa(150); return 'data:image/png;base64,eA=='; };
  con(f.c, 'data-lista-mas')[0].click(); con(f.c, 'data-lista-foto')[0].click();
  f.foto(con(f.c, 'data-lista-fichero')[0]); await pausa();
  assert.equal(f.red.llego.length, 0, 'SUELO: aún no viaja');
  await f.salir();
  const dePunto = f.red.llego.filter(([, c]) => c.checklist).map(([, c]) => c.checklist.respuestas[0].fotos);
  assert.ok(f.fuera() ? copia(dePunto).flat().includes(501) : f.preguntas.length === 1, '🔴 se ha cerrado con la foto suelta y sin decirlo');
});

test('2198t ③ un «Parar» que no llega se queda en los paros: una pregunta, no dos', async () => {
  const f = await abrir({ corriendo: true });
  f.red.escribir = async () => { await pausa(120); throw sinRed(); };
  f.b.ctx.drenarSiNoSeEstaDrenando = async () => {};
  con(f.c, 'data-tramo-parar')[0].disparar('click');
  await hasta(() => f.red.llego.length > 0);
  assert.equal(f.red.llego[0]?.[0], '/admin/partes/7/tramos/parar', '🔴 SUELO');
  f.acepta = true;
  assert.deepEqual(await f.salir(), [PARO]);
});

test('2198t ③ un «Parar» colgado con red, que ya está guardado en el móvil: una pregunta, y sin esperarlo aparte', async () => {
  const f = await abrir({ corriendo: true });
  f.red.escribir = colgada;
  f.b.ctx.drenarSiNoSeEstaDrenando = async () => {};
  con(f.c, 'data-tramo-parar')[0].disparar('click');
  await hasta(() => f.red.llego.length > 0);
  f.acepta = true;
  const antes = Date.now();
  assert.deepEqual(await f.salir(), [PARO]);
  assert.ok(Date.now() - antes < 2000, '🔴 espera a algo que ya está guardado');
});

test('2198t ③ un «Parar» que el móvil no ha podido guardar sí cuenta: no está en ningún otro sitio', async () => {
  for (const escribir of [colgada, async () => { await pausa(120); throw sinRed(); }]) {
    const f = await abrir({ corriendo: true });
    f.b.ctx.guardarParoPendiente = async () => ({ estado: f.b.ctx.FALLO });
    f.red.escribir = escribir;
    con(f.c, 'data-tramo-parar')[0].disparar('click');
    await hasta(() => f.red.llego.length > 0);
    assert.equal(f.red.llego.length, 1, '🔴 SUELO');
    assert.deepEqual(await f.salir(), [AVISO]);
  }
});

test('2198t ③ aceptado salir, otro toque mientras acaba no vuelve a preguntar', async () => {
  const f = await abrir();
  f.corta(); f.escribir('x'); await pausa();
  f.acepta = true;
  let soltar;
  const purgar = f.b.ctx.purgarDatosLocales;
  f.b.ctx.purgarDatosLocales = () => new Promise((r) => { soltar = r; }).then(purgar);
  const uno = f.b.ctx.logout();
  await hasta(() => !!soltar);
  f.acepta = false;
  await f.b.ctx.logout();
  assert.deepEqual(f.preguntas, [AVISO], '🔴 pregunta con el móvil ya vaciándose');
  soltar(); await uno;
  assert.equal(f.red.cierres, 1);
});

test('2198t ③ lo que YaQu rechaza mientras se espera: se pregunta, que tampoco se ha visto', async () => {
  const f = await abrir();
  f.red.escribir = async () => { await pausa(120); throw fallo(400, 'desplazamientos_negativo'); };
  f.escribir('-1', 'desplazamientos'); await pausa();
  assert.deepEqual(await f.salir(), [AVISO]);
});

test('2198t ③ lo que vuelve a salir y entra no se pregunta', async () => {
  const f = await abrir();
  let veces = 0;
  f.red.escribir = async () => {
    await pausa(80);
    if (++veces > 1) return;
    // Otro móvil contestó lo mismo entretanto: no hay nada que elegir y se vuelve a mandar solo.
    const otro = { puntoId: 'red', elementoId: null, resultado: 'bien', nota: null, fotos: [] };
    throw fallo(409, 'punto_cambiado', { checklist: { ...copia(f.parte.checklist), respuestas: [otro] }, puntos: [otro] });
  };
  f.marcar(); await pausa();
  assert.deepEqual(await f.salir(), []);
  assert.equal(veces, 2, '🔴 SUELO');
  assert.equal(f.parte.checklist.respuestas[0].resultado, 'bien');
});

test('2198t ③ dos toques en «Salir» mientras se espera: una sola pregunta', async () => {
  const f = await abrir();
  f.red.escribir = async () => { await pausa(150); throw sinRed(); };
  f.foto(); await pausa();
  await Promise.all([f.b.ctx.logout(), f.b.ctx.logout()]);
  assert.deepEqual(f.preguntas, [AVISO]);
});

test('2198t ④ sin nada pendiente, o con todo subido, se cierra sin preguntar ni esperar', async () => {
  const f = await abrir({ conFicha: false });
  assert.deepEqual([await f.salir(), f.fuera()], [[], true]);
  const g = await abrir();
  g.escribir('Subido'); g.marcar(); g.foto(); await hasta(() => g.red.llego.length === 3); await pausa(60);
  assert.deepEqual(g.delParte(), [], '🔴 SUELO: algo no ha subido');
  const antes = Date.now();
  assert.deepEqual([await g.salir(), g.fuera()], [[], true]);
  assert.ok(Date.now() - antes < 1000);
});

test('2198t ④ si no se puede mirar, «Salir» funciona igual y lo demás se sigue preguntando', async () => {
  const falla = [() => { throw new Error('roto'); }, async () => { throw new Error('roto'); }, undefined];
  for (const f0 of falla) {
    const f = await abrir({ conFicha: false });
    f.b.ctx.hayCosasDelParteSinSubir = f0;
    f.corta();
    await f.b.ctx.encolarFirma(7, { signatureData: 'data:image/png;base64,AAAA', firmadoPorNombre: 'Ana' }, 'parte');
    f.acepta = true;
    assert.deepEqual([await f.salir(), f.fuera()], [[FIRMA], true]);
  }
  // Y si lo que falla está dentro (la lista), tampoco se queda sin salir.
  const g = await abrir({ conFicha: false });
  g.b.ctx.parteLista.quedaSinSubir = () => { throw new Error('roto'); };
  assert.deepEqual([await g.salir(), g.fuera()], [[], true]);
});

test('2198t ④ ni lo de otra cuenta, ni lo caducado, ni lo vacío: nadie podría recuperarlo', async () => {
  const cuenta = (await abrir({ conFicha: false })).cuenta();
  const viejo = Date.now() - 8 * 24 * 60 * 60 * 1000;
  const campos = { notas: { valor: 'a', antes: '' } };
  const f = await abrir({ conFicha: false, teclas: {
    yaqu_parte_escrito_1: JSON.stringify({ cuenta: `${cuenta}9`, guardadoEn: Date.now(), campos }),
    yaqu_parte_escrito_2: JSON.stringify({ cuenta, guardadoEn: viejo, campos }),
    yaqu_parte_escrito_3: JSON.stringify({ cuenta, guardadoEn: Date.now(), campos: {} }),
    yaqu_parte_lista_4: JSON.stringify({ guardadoEn: Date.now(), cambios: {}, piezas: null }),
    yaqu_parte_dictado_5: JSON.stringify({ guardadoEn: Date.now(), texto: '  ' }),
  } });
  assert.deepEqual([await f.salir(), f.fuera()], [[], true]);
});

test('2198t ④ una foto que falló antes ya se dijo en su sitio: al salir no se pregunta por ella', async () => {
  const f = await abrir();
  f.red.escribir = async () => { throw sinRed(); };
  f.foto(); await pausa(40);
  assert.equal(con(f.c, 'data-parte-fotos-aviso')[0].hidden, false, 'SUELO: se dijo');
  assert.deepEqual([await f.salir(), f.fuera()], [[], true]);
});

test('2198t ⑤ «Ordenar» que acaba después de salir no vuelve a dejar lo dictado en el móvil', async () => {
  const f = await abrir();
  let soltar;
  f.red.escribir = () => new Promise((r) => { soltar = () => r({ propuesta: { vacia: false, manoObra: [{ descripcion: 'Revisión', unds: 2 }], materiales: [] } }); });
  const cuadro = con(f.c, 'data-dictado-texto')[0]; cuadro.value = 'Dos horas'; cuadro.disparar('input');
  const ordenar = f.b.ctx.parteOrdenarDictado(f.parte, f.c, { apiRequest: f.b.ctx.apiRequest });
  await hasta(() => !!soltar);
  f.acepta = true;
  assert.deepEqual(await f.salir(), [AVISO]);
  assert.deepEqual(f.delParte(), []);
  soltar(); await ordenar; await pausa();
  assert.deepEqual(f.delParte(), [], '🔴 lo dictado ha vuelto al móvil después de cerrar sesión');
});
