// tests/scrum2198af-panel.test.mjs — SCRUM-2198af
//
// Lo que se ve y se manda desde el panel: el aviso al terminar una revisión a medias (ficha y lista), la instalación en el
// trabajo, lo que se mete en un filtro con la lista cerrada, y el paro sin subir junto a las firmas. El servidor va aparte
// (`scrum2198af-servidor`). Las medidas a 390 y 1280 están en docs/master/SCRUM-2198.md: esto no pinta píxeles.
import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { IDBFactory } from 'fake-indexeddb';
import { cargarDashboard, pintarVista, todos, verTodosLosTrabajos } from './_banco-vistas.mjs';
import { montarAlmacen, porQueEstariaCiego } from './_banco-almacen-local.mjs';
import { montar as montarMantenimientos, agenda, fila, plan } from './_banco-mantenimientos.mjs';
import { datosDelCenso } from '../scripts/_datos-del-censo.mjs';

const RAIZ = path.resolve(import.meta.dirname, '..');
export const MUTACIONES_QUE_ME_TUMBAN = [
  { fichero: 'public/dashboard/js/jobDetailView.js', de: 'if (preguntarSiTerminar(e, () => patchTrabajo({ ...cuerpo, aunqueFalten: true }, ok))) return;', a: '', cae: '2198af ① ficha' },
  { fichero: 'public/dashboard/js/jobsView.js', de: 'if (preguntarSiTerminar(err, () => patch({ ...body, aunqueFalten: true }, okMsg))) return;', a: '', cae: '2198af ① lista' },
  { fichero: 'public/dashboard/js/jobsCierreTrabajo.js', de: 'd.faltan === 1 ? TERMINAR_TEXTOS.faltaUno : TERMINAR_TEXTOS.faltanVarios', a: 'TERMINAR_TEXTOS.faltanVarios', cae: '2198af ① ficha' },
  { fichero: 'public/dashboard/js/jobsCierreTrabajo.js', de: '!d.faltan ? TERMINAR_TEXTOS.faltaLaFirma', a: 'false ? TERMINAR_TEXTOS.faltaLaFirma', cae: '2198af ① ficha' },
  { fichero: 'public/dashboard/js/jobsCierreTrabajo.js', de: "if (!d || d.error !== 'revision_incompleta') return false;", a: 'if (!d) return false;', cae: '2198af ② otro fallo' },
  { fichero: 'public/dashboard/js/jobsCierreTrabajo.js', de: 'if (enMarcha) return;', a: '', cae: '2198af ③ dos toques' },
  { fichero: 'public/dashboard/js/jobDetailView.js', de: "terminarBtn.addEventListener('click', deUnaVez(() => patchTrabajo({ status: 'terminado' }, '✅ Trabajo terminado')));", a: "terminarBtn.addEventListener('click', () => patchTrabajo({ status: 'terminado' }, '✅ Trabajo terminado'));", cae: '2198af ③ dos toques' },
  { fichero: 'public/dashboard/js/jobDetailView.js', de: "unirCon(' · ', job.instalacion.nombre, job.instalacion.sitio, job.instalacion.ubicacion)", a: 'job.instalacion.sitio', cae: '2198af ④ la ficha' },
  { fichero: 'public/dashboard/js/filtroDesplegable.js', de: '        if (!lista) abrir(campo.value.slice(', a: '        if (!lista) return;\n        if (!lista) abrir(campo.value.slice(', cae: '2198af ⑤ lo que se mete' },
  { fichero: 'public/dashboard/js/filtroDesplegable.js', de: 'const [antes, despues] = hueco || [0, 0];', a: 'const [antes, despues] = [0, 0];', cae: '2198af ⑤ lo que se mete' },
  { fichero: 'public/dashboard/js/filtroDesplegable.js', de: '        hueco = null;\n', a: '', cae: '2198af ⑤ lo que se mete' },
  { fichero: 'public/dashboard/js/filtroDesplegable.js', de: 'if (campo.value !== loEscrito) campo.value = loEscrito;', a: 'campo.value = loEscrito;', cae: '2198af ⑤ lo que se mete' },
  { fichero: 'public/dashboard/js/filtroDesplegable.js', de: 'if (seEscribe && document.activeElement === campo) campo.select();', a: '', cae: '2198af ⑤ lo que se mete' },
  { fichero: 'public/dashboard/js/parteDetailView.js', de: '    decirElParoDondeSePulso(contenedor, parte); // SCRUM-2198af\n', a: '', cae: '2198af ⑥ parado desde' },
  { fichero: 'public/dashboard/js/parteDetailView.js', de: "if (!arriba) { aqui.remove(); return; }\n    aqui.textContent", a: "if (!arriba) return;\n    aqui.textContent", cae: '2198af ⑥ parado desde' },
  { fichero: 'public/dashboard/js/parteDetailView.js', de: "    traerALaVista(aqui, 'nearest');\n", a: '', cae: '2198af ⑥ parado desde' },
  { fichero: 'public/dashboard/js/parteDetailView.js', de: "if (boton.hasAttribute('data-pulsado') && boton.insertAdjacentHTML)", a: 'if (boton.insertAdjacentHTML)', cae: '2198af ⑦ parado con el de siempre' },
];

const pausa = (ms = 25) => new Promise((r) => setTimeout(r, ms));
const EXPLICACION = 'Si terminas el trabajo ahora, la revisión no contará como hecha: seguirá pendiente y habrá que crear otra visita.';
const no = (status, data) => Object.assign(new Error(`API ${status}`), { status, code: data.error, data });
const botones = (n, texto) => todos(n).filter((x) => x.tagName === 'BUTTON' && String(x.textContent).trim() === texto);

/** La ficha o la lista, con un trabajo en curso. `servidor.alTerminar(cuerpo)` lanza si dice que no. */
async function pantalla(cual, servidor, mas = {}) {
  const dc = datosDelCenso();
  dc.enVista(cual === 'ficha' ? 'renderJobDetailView' : 'renderJobsView');
  const banco = cargarDashboard(RAIZ, { datos: dc.datos });
  const { ctx } = banco;
  servidor.mandado = []; servidor.avisos = [];
  const deSiempre = ctx.apiRequest;
  ctx.apiRequest = async (u, op = {}) => {
    if (op.method === 'PATCH') { const b = JSON.parse(op.body); servidor.mandado.push(b); await pausa(5); servidor.alTerminar(b); return {}; }
    if (cual === 'ficha' && /\/admin\/jobs\/[^/]+$/.test(String(u))) return { id: 42, status: 'en_curso', createdAt: '2026-09-01T09:00:00Z', titulo: 'Revisión anual', customer: { id: 5, name: 'Bar Sol' }, asignados: [], operario: null, albaranes: [], gastos: [], notes: '', quote: null, direccion: null, totalAceptado: 0, totalCobrado: 0, ...mas };
    if (cual === 'ficha' && /\/admin\/partes/.test(String(u))) return { partes: [] };
    if (cual === 'ficha' && /gastos|\/admin\/team/.test(String(u))) return [];
    return deSiempre(u, op);
  };
  ctx.showToast = (t) => servidor.avisos.push(t);
  ctx.appUserRole = 'admin';
  const r = await pintarVista(banco, cual === 'ficha' ? 'renderJobDetailView' : 'renderJobsView');
  assert.equal(r.error, null, `🔴 no monta: ${r.error && r.error.message}`);
  if (cual === 'lista') {
    verTodosLosTrabajos(r.contenedor);
    for (const b of todos(r.contenedor).filter((n) => /overflow-trigger/.test(n.className || ''))) { b.click(); if (botones(ctx.document.body, '✅ Marcar terminado').length) break; }
  }
  const caja = () => todos(ctx.document.body).find((n) => n.getAttribute && n.getAttribute('role') === 'dialog' && /jobs-modal/.test(n.className));
  const de = (t) => caja() ? botones(caja(), t)[0] : [...new Set(botones(r.contenedor, t).concat(botones(ctx.document.body, t)))][0];
  const boton = de(cual === 'ficha' ? 'Marcar terminado' : '✅ Marcar terminado');
  assert.ok(boton, 'CIEGO: no está el botón');
  return {
    boton, de, contenedor: r.contenedor,
    dialogo: () => (caja() ? todos(caja()).map((x) => x._texto).filter(Boolean) : null),
    texto: () => todos(r.contenedor).map((x) => x._texto).filter(Boolean).join('|'),
  };
}
const faltan = (n, total = 42) => (b) => { if (!b.aunqueFalten) throw no(409, { error: 'revision_incompleta', faltan: n, total }); };

async function terminarAMedias(cual) {
  for (const [n, titulo] of [[38, 'Faltan 38 puntos de 42 por contestar'], [1, 'Falta 1 punto de 42 por contestar'], [0, 'Falta la firma del técnico']]) {
    const s = { alTerminar: faltan(n) };
    const p = await pantalla(cual, s);
    p.boton.click(); await pausa(40);
    assert.deepEqual(p.dialogo(), [titulo, EXPLICACION, 'Cancelar', 'Terminar igualmente']);
    assert.deepEqual(s.avisos, [], '🔴 dice «Trabajo terminado» antes de terminarlo');
    p.de('Cancelar').click(); await pausa();
    assert.deepEqual([p.dialogo(), s.mandado.length], [null, 1]);
    p.boton.click(); await pausa(40);
    p.de('Terminar igualmente').click(); await pausa(60);
    assert.deepEqual([s.mandado.at(-1), p.dialogo(), s.avisos], [{ status: 'terminado', aunqueFalten: true }, null, ['✅ Trabajo terminado']]);
  }
}
test('2198af ① ficha · terminar a medias dice cuántos faltan y qué pasa; cancelar no hace nada y «Terminar igualmente» termina', () => terminarAMedias('ficha'));
test('2198af ① lista · lo mismo, desde el «⋯»', () => terminarAMedias('lista'));

test('2198af ② otro fallo se dice como siempre, y si no falta nada no se pregunta', async () => {
  for (const cual of ['ficha', 'lista']) {
    const s = { alTerminar: () => { throw no(409, { error: 'invalid_transition' }); } };
    const p = await pantalla(cual, s);
    p.boton.click(); await pausa(40);
    assert.equal(p.dialogo(), null);
    s.alTerminar = () => {};
    p.boton.click(); await pausa(60);
    assert.deepEqual([p.dialogo(), s.avisos.at(-1), s.mandado], [null, '✅ Trabajo terminado', [{ status: 'terminado' }, { status: 'terminado' }]]);
  }
});

test('2198af ③ dos toques seguidos son uno, al terminar y al confirmarlo', async () => {
  const s = { alTerminar: faltan(3) };
  const p = await pantalla('ficha', s);
  p.boton.click(); p.boton.click(); await pausa(60);
  assert.equal(s.mandado.length, 1, '🔴 dos avisos, uno encima de otro');
  const si = p.de('Terminar igualmente');
  si.click(); si.click(); await pausa(60);
  assert.equal(s.mandado.length, 2, '🔴 se termina dos veces');
});

test('2198af ④ la ficha del trabajo dice de qué instalación es, y sin ella no deja un hueco', async () => {
  const con = await pantalla('ficha', { alTerminar() {} }, { instalacion: { id: 31, nombre: 'Alarma de la tienda', sitio: 'Calle Mayor 1', ubicacion: null } });
  assert.match(con.texto(), /Instalación: Alarma de la tienda · Calle Mayor 1\|/);
  const sin = await pantalla('ficha', { alTerminar() {} });
  const linea = todos(sin.contenedor).find((n) => /detail-instalacion/.test(n.className || ''));
  assert.deepEqual([sin.texto().includes('Instalación'), linea.style.display], [false, 'none']);
});

test('2198af ⑤ lo que se mete en un filtro con la lista cerrada filtra: teclado del móvil, pegado o dictado', async () => {
  const p = await montarMantenimientos((cual) => (cual === 'GET /revisiones/buscar' ? agenda([fila(plan(11, 41, '2026-12-20'), 'Nave norte')]) : undefined));
  const campo = p.filtro('poblaciones');
  /** Como lo hace el navegador: `beforeinput` con el cursor donde estaba, y el texto en su sitio. */
  const tras = async (nuevo, de = campo.value.length, a = de) => {
    Object.assign(campo, { selectionStart: de, selectionEnd: a });
    for (const f of campo._oyentes.beforeinput || []) f({});
    await p.escribir(campo, campo.value.slice(0, de) + nuevo + campo.value.slice(a)); const ops = p.opciones(); await p.pasarEspera(); return [campo.value, ops, p.ultima()]; };
  let seleccionado = 0;
  campo.select = () => { seleccionado += 1; };
  p.ctx.document.activeElement = campo;
  await p.pulsar(campo); await p.escribir(campo, 'get'); seleccionado = 0; await p.tecla(campo, 'Enter');
  assert.equal(seleccionado, 1, '🔴 cerrada, el resumen no queda seleccionado: lo siguiente se mezcla con él');
  assert.equal(campo.value, 'Contiene get', 'CONTROL: cerrada tras Intro');
  assert.deepEqual(p.opciones(), []);
  // Sin `keydown`, como lo manda un móvil: la letra cae al final del resumen.
  assert.deepEqual((await tras('le'))[1], ['Leganés 2'], '🔴 se ve escrito y no filtra');
  assert.equal(p.ultima(), '/revisiones/buscar?poblacionTexto=le&pagina=1');
  await p.tecla(campo, 'Escape');
  // Pegado encima de todo, y pegado en medio.
  assert.deepEqual(await tras('Getafe', 0, campo.value.length), ['Getafe', ['Getafe 3'], '/revisiones/buscar?poblacionTexto=Getafe&pagina=1']);
  await p.tecla(campo, 'Enter');
  assert.equal(campo.value, 'Contiene Getafe');
  assert.equal((await tras('Leganés', 3))[2], '/revisiones/buscar?poblacionTexto=Leganés&pagina=1');
  // Borrar con la lista cerrada quita lo escrito.
  await p.tecla(campo, 'Escape');
  assert.equal((await tras('', campo.value.length - 1, campo.value.length))[2], '/revisiones/buscar?pagina=1');
  // Sin `beforeinput` (hay formas de escribir que no lo avisan), lo nuevo es lo que hay en el campo.
  await p.tecla(campo, 'Escape');
  await p.escribir(campo, 'Getafe'); assert.deepEqual(p.opciones(), ['Getafe 3']); await p.pasarEspera();
  // Lo escrito encima de todo no se vuelve a poner: cambiarlo a mitad corta la palabra que compone el teclado.
  await p.tecla(campo, 'Escape');
  let puesto = 'leg', cambios = 0;
  Object.defineProperty(campo, 'value', { configurable: true, enumerable: true, get: () => puesto, set: (v) => { puesto = v; cambios += 1; } });
  campo.disparar('input');
  assert.deepEqual([puesto, cambios, p.opciones()], ['leg', 0, ['Leganés 2']]);
  Object.defineProperty(campo, 'value', { configurable: true, enumerable: true, writable: true, value: puesto });
  await p.escribir(campo, ''); await p.pasarEspera();
  // Con algo marcado, escribir busca otra que añadir y no quita lo marcado.
  await p.pulsar(p.opcion('Getafe')); await p.tecla(campo, 'Escape');
  assert.equal(campo.value, 'Getafe');
  assert.deepEqual(await tras('leg'), ['leg', ['Leganés 2'], '/revisiones/buscar?poblaciones=Getafe&pagina=1']);
});

// ═══ EL PARO SIN SUBIR ═════════════════════════════════════════════════════════════════════════
const attr = (n, a) => (n && n.getAttribute ? n.getAttribute(a) : null);
const conA = (c, a) => todos(c).filter((x) => attr(x, a) !== null);
const HOY = (() => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; })();
const hasta = async (pasa) => { for (let i = 0; i < 300 && !(await pasa()); i += 1) await pausa(10); };
async function parteCorriendo(fallo) {
  const s = { corre: true, rompe: false };
  const tiempo = () => ({ hoy: HOY, totalCerradosMin: 0, tramos: [{ id: 3, inicio: new Date(Date.now() - 20 * 60000).toISOString(), fin: s.corre ? null : 'x', minutos: null, origen: 'fichaje', dia: HOY, inicioHora: '09:00', finHora: null, inicioPared: `${HOY}T00:00`, corriendo: s.corre, duracionMin: s.corre ? null : 20 }] });
  s.api = async (_ruta, op = {}) => {
    if (s.rompe) throw fallo;
    if ((op.method || 'GET') !== 'GET') { s.corre = false; return { tiempo: tiempo() }; }
    return { id: 7, numero: 'PT-7', clienteNombre: 'Cliente', jobId: 70, fecha: `${HOY}T08:00:00.000Z`, obra: 'Obra', tecnicos: [], estado: 'borrador', lineas: [{ id: 'l1', bloque: 'mano_obra', unds: 2, descripcion: 'Revisión' }], firmoElCliente: false, firmoElTecnico: false,
      puedeEditarContenido: { ok: true, motivo: null }, puedeEditarPrecios: { ok: true, motivo: null }, fotos: [], huella: 'h1', tiempo: tiempo() };
  };
  const b = montarAlmacen(RAIZ, { indexedDB: new IDBFactory() });
  assert.equal(porQueEstariaCiego(b, RAIZ), null, '🔴 SUELO');
  Object.assign(b.ctx, { appMerchantId: 1, appTeamMemberId: 5, appUserRole: 'tecnico', apiRequest: s.api });
  const vistas = [];
  const c = b.mk('div'); b.ctx.document.body.appendChild(c); const pads = [];
  const buscar = c.querySelector.bind(c);
  c.querySelector = (q) => { const n = buscar(q); if (n && q === '[data-parado-aqui]') n.scrollIntoView = (o) => vistas.push(o.block); return n; };
  await b.ctx.renderParteDetailView(c, 7, { apiRequest: s.api, abrirPad: (p) => pads.push(p) }); await pausa();
  return {
    s, c, pads, vistas,
    pulsar: (a) => conA(c, a)[0].disparar('click'),
    abajo: () => conA(c, 'data-parado-aqui').map((x) => [x.textContent, x.hidden === true || attr(x, 'hidden') !== null && x.hidden !== false]),
    arriba: () => conA(c, 'data-tramo-sin-subir').map((x) => x.textContent)[0] || null,
    nodoAbajo: () => conA(c, 'data-parado-aqui')[0],
    volver: async () => { s.rompe = false; await b.ctx.drenarSiNoSeEstaDrenando(); await pausa(); },
  };
}

test('2198af ⑥ parado desde las firmas sin poder subirlo: se dice donde se ha tocado, y se va cuando sube', async () => {
  for (const fallo of [Object.assign(new Error('Failed to fetch'), { sinRed: true }), no(503, { error: 'tiempo_agotado' })]) {
    const f = await parteCorriendo(fallo);
    f.pulsar('data-parte-firmar'); await pausa();
    f.s.rompe = true;
    f.pulsar('data-parar-para-firmar'); await hasta(() => f.arriba());
    assert.match(f.arriba() || '', /^Parado a las \d\d:\d\d\. Se subirá cuando vuelva la conexión\.$/, 'CIEGO: el paro no está en la cola');
    assert.deepEqual(f.abajo(), [[f.arriba(), false]], '🔴 donde se ha tocado no se dice nada: parece hecho');
    assert.equal(conA(f.c, 'data-parte-firma-rechazada').length, 0, 'y ya no pide que pares');
    const lista = todos(f.c);
    assert.ok(lista.indexOf(f.nodoAbajo()) > lista.indexOf(conA(f.c, 'data-tramo-sin-subir')[0]) + 5, '🔴 no está con las firmas');
    assert.equal(attr(f.nodoAbajo(), 'role'), null, 'en voz alta lo dice una vez, la de arriba');
    assert.deepEqual(f.vistas, ['nearest'], '🔴 no se trae a la vista, o se trae más de una vez');
    f.pulsar('data-parte-firmar'); await hasta(() => f.pads.length);
    assert.equal(f.pads.length, 1, '🔴 no deja firmar');
    await f.volver();
    assert.deepEqual([f.arriba(), f.abajo()], [null, []], '🔴 ha subido y sigue diciendo que no');
  }
});

test('2198af ⑦ parado con el de siempre, o si el paro sube, junto a las firmas no sale nada', async () => {
  const f = await parteCorriendo(Object.assign(new Error('Failed to fetch'), { sinRed: true }));
  f.pulsar('data-parte-firmar'); await pausa();
  f.s.rompe = true;
  f.pulsar('data-tramo-parar'); await hasta(() => f.arriba());
  assert.ok(f.arriba(), 'CIEGO'); assert.deepEqual(f.abajo(), []);
  const g = await parteCorriendo(null);
  g.pulsar('data-parte-firmar'); await pausa();
  g.pulsar('data-parar-para-firmar'); await hasta(() => !g.s.corre); await pausa();
  assert.deepEqual([g.arriba(), g.abajo()], [null, []]);
});
