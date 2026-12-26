// SCRUM-307 (T1) · EL PAD ENSEÑA LO GUARDADO, Y SIN COBERTURA LA FICHA NO SE PIERDE.
//
// Medido el 24-dic-2026 con el panel de verdad en Edge (`docs/master/SCRUM-307.md`):
//   · cambiar un campo y abrir el pad enseñaba el valor de ANTES, y se sellaba el nuevo;
//   · cambiar un campo sin cobertura cambiaba la ficha entera por «No se ha podido cargar el parte»;
//   · una foto que no se subía no decía nada.
//
// Se monta la ficha REAL en el banco de vistas; se dobla el servidor (`apiRequest`) y el pad.
import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { cargarDashboard, todos } from './_banco-vistas.mjs';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

export const MUTACIONES_QUE_ME_TUMBAN = [
  { fichero: 'public/dashboard/js/parteDetailView.js', de: 'parte[nombre] = r && Object.prototype.hasOwnProperty.call(r, nombre) ? r[nombre] : cuerpo[nombre];', a: '',
    cae: 'el pad enseña la obra y las notas que se acaban de guardar' },
  { fichero: 'public/dashboard/js/parteDetailView.js', de: '? r[nombre] : cuerpo[nombre];', a: '? cuerpo[nombre] : cuerpo[nombre];',
    cae: 'lo que se enseña es lo que dice el SERVIDOR' },
  { fichero: 'public/dashboard/js/parteDetailView.js', de: 'try { await enMarcha; } finally', a: 'try { void enMarcha; } finally',
    cae: 'tocar «Firmar» con el guardado de camino espera' },
  { fichero: 'public/dashboard/js/parteDetailView.js', de: 'COLAS_DEL_PARTE.get(parte)) || Promise.resolve();', a: 'false) || Promise.resolve();',
    cae: 'dos cambios seguidos del mismo campo' },
  { fichero: 'public/dashboard/js/parteDetailView.js', de: 'if (fallo && (fallo.sinRed === true || fallo.status >= 500)) return false;', a: '',
    cae: 'sin cobertura no se relee' },
  { fichero: 'public/dashboard/js/parteDetailView.js', de: 'if (e && e.sinRed === true) return false;', a: '',
    cae: 'con cobertura floja' },
  { fichero: 'public/dashboard/js/parteDetailView.js', de: '!sigueEnPantalla() || cuantosSinGuardar() > avisosDeAntes', a: 'false',
    cae: 'si el guardado falla al ir a firmar' },
  { fichero: 'public/dashboard/js/parteDetailView.js', de: 'Object.keys(sinGuardar).forEach(function (nombre) { guardarCampo(nombre, sinGuardar[nombre]); });', a: '',
    cae: 'vuelve la señal y se toca «Firmar»' },
  { fichero: 'public/dashboard/js/parteDetailView.js', de: "if (tieneSinGuardar(casilla.getAttribute('data-parte-campo'))) alCambiar();", a: '',
    cae: 'salir otra vez de la casilla reintenta' },
  { fichero: 'public/dashboard/js/parteDetailView.js', de: 'if (await repintarSiSePuedeLeer(falloDeLasLineas)) return;', a: 'await renderParteDetailView(contenedor, parteId, o); return;',
    cae: 'corregir una línea sin cobertura' },
  { fichero: 'public/dashboard/js/parteDetailView.js', de: 'if (lineasSinGuardar) guardarLineasEnOrden(null);', a: '',
    cae: 'corregir una línea sin cobertura' },
  { fichero: 'public/dashboard/js/parteDetailView.js', de: 'else if (casilla) casilla.value = Array.isArray(valor)', a: 'else if (false) casilla.value = Array.isArray(valor)',
    cae: 'un repintado no se lleva lo que seguía sin guardar' },
  { fichero: 'public/dashboard/js/parteFotos.js', de: "return fraseDelError(e) || 'No se pudo subir la foto.';", a: 'return fraseDelError(e);',
    cae: 'una foto que no se sube, se dice' },
  { fichero: 'public/dashboard/js/parteFotos.js', de: 'decir(subida ? fraseDelError(e) : fraseDeNoSubida(e)); // subida', a: 'decir(fraseDeNoSubida(e)); // subida',
    cae: 'subida y sin poder releer' },
  { fichero: 'public/dashboard/js/parteFotos.js', de: "pintarLista(listaDeFotos(r2 && r2.fotos));\n          } catch (e) {\n            decir(subida ? fraseDelError(e) : fraseDeNoSubida(e));",
    a: "pintarLista(listaDeFotos(r2 && r2.fotos));\n          } catch (e) {\n            decir(fraseDelError(e));",
    cae: 'en el trabajo y en el presupuesto' },
  { fichero: 'public/dashboard/js/parteFotos.js', de: "await repintar();\n          } catch (e) {\n            decir(subida ? fraseDelError(e) : fraseDeNoSubida(e));",
    a: "await repintar();\n          } catch (e) {\n            decir(fraseDelError(e));",
    cae: 'en el trabajo y en el presupuesto' },
];

const AVISO_CAMPO = 'No se ha podido guardar el cambio — vuelve a intentarlo';
const AVISO_LINEAS = 'No se han podido guardar las líneas — vuelve a intentarlo';
const AVISO_FOTO = 'No se pudo subir la foto.';

const BASE = Object.freeze({
  id: 7, numero: 'PT-2026-007', clienteNombre: 'Cliente Banco', jobId: 70,
  fecha: '2026-09-02T08:00:00.000Z', obra: 'Obra de antes', referencia: 'R-9',
  entrada: '08:00', salida: '11:30', desplazamientos: 1, kilometros: 12,
  tecnicos: ['Uno'], tipo: 'mantenimiento',
  lineas: [{ id: 'l1', bloque: 'mano_obra', unds: 2, descripcion: 'Revisión' }],
  notas: 'Notas de antes', estado: 'borrador', firmoElCliente: false, firmoElTecnico: false, fotos: [],
  puedeEditarContenido: { ok: true, motivo: null }, puedeEditarPrecios: { ok: true, motivo: null },
});
const attr = (n, a) => (n && n.getAttribute ? n.getAttribute(a) : null);
const con = (c, a, v) => todos(c).filter((x) => attr(x, a) !== null && (v === undefined || attr(x, a) === v));
const pausa = (ms = 5) => new Promise((r) => setTimeout(r, ms));
const sinRed = () => Object.assign(new Error('Failed to fetch'), { sinRed: true });
const incierto = () => Object.assign(new Error('no se pudo confirmar'), { incierto: true, vencido: true });

/** Un servidor con interruptor: `red=false` corta todo; `patch`/`foto`/`get` ponen otro fallo o una espera. */
function servidor() {
  const s = { red: true, guardado: { ...BASE }, patches: [], gets: 0, fotos: 0, patch: null, foto: null, get: null };
  s.pedir = async (ruta, opts = {}) => {
    const metodo = opts.method || 'GET';
    if (!s.red) { if (metodo === 'GET') s.gets += 1; throw sinRed(); }
    if (metodo === 'POST' && /\/fotos$/.test(ruta)) { s.fotos += 1; if (s.foto) await s.foto(); return { ok: true, attachmentId: 1 }; }
    if (metodo === 'GET') { s.gets += 1; if (s.get) await s.get(ruta); return /\/fotos$/.test(ruta) ? [] : { ...s.guardado }; }
    const cuerpo = JSON.parse(opts.body);
    s.patches.push(cuerpo);
    if (s.patch) await s.patch(cuerpo);
    s.guardado = { ...s.guardado, ...cuerpo };
    return { ...s.guardado, ...(s.normaliza || {}) };
  };
  return s;
}

async function montar(s) {
  const b = cargarDashboard(RAIZ);
  const c = b.mk('div');
  b.ctx.document.body.appendChild(c);
  const pads = [];
  b.ctx.leerFirmasPendientes = async () => ({ estado: b.ctx.GUARDADO, firmas: [] });
  const ok = await b.ctx.renderParteDetailView(c, 7, {
    apiRequest: s.pedir, abrirPad: (p) => { pads.push(p.albaran); }, firmar: async () => ({}),
  });
  assert.notEqual(ok, false, '🔴 SUELO: la ficha no se ha montado');
  const casilla = (n) => con(c, 'data-parte-campo', n)[0];
  return {
    b, c, pads, casilla,
    escribir: (n, v) => { casilla(n).value = v; assert.ok(casilla(n).disparar('change') > 0, `🔴 SUELO: nadie escucha «${n}»`); },
    firmar: (cual = 'data-parte-firmar') => { const boton = con(c, cual)[0]; assert.ok(boton, '🔴 SUELO: no hay botón de firmar'); boton.disparar('click'); return boton; },
    avisos: (a) => con(c, a).map((x) => x.textContent),
    rota: () => con(c, 'data-parte-error').length > 0,
  };
}
const dato = (pad, v) => pad.datos.some((d) => d.valor === v);

test('SCRUM-307 T1 · 🔴 el pad enseña la obra y las notas que se acaban de guardar, a los dos que firman', async () => {
  const s = servidor(); const f = await montar(s);
  f.escribir('obra', 'Obra nueva'); f.escribir('notas', 'Notas nuevas');
  await pausa();
  f.firmar(); await pausa(); f.firmar('data-parte-firmar-tecnico'); await pausa();
  assert.equal(f.pads.length, 2, '🔴 SUELO: no se han abierto los dos pads');
  for (const pad of f.pads) {
    assert.equal(pad.lugar, 'Obra nueva', '🔴 el pad enseña la obra de antes y se sella la nueva');
    assert.ok(dato(pad, 'Notas nuevas'), '🔴 el pad enseña las notas de antes');
  }
});

test('SCRUM-307 T1 · lo que se enseña es lo que dice el SERVIDOR, no lo que se mandó', async () => {
  const s = servidor(); s.normaliza = { obra: 'Como la dejó el servidor' };
  const f = await montar(s);
  f.escribir('obra', '  como sea '); await pausa(); f.firmar(); await pausa();
  assert.equal(f.pads[0].lugar, 'Como la dejó el servidor');
});

test('SCRUM-307 T1 · 🔴 tocar «Firmar» con el guardado de camino espera a que acabe, y el pad ya lo trae', async () => {
  const s = servidor(); let suelta; s.patch = () => new Promise((r) => { suelta = r; });
  const f = await montar(s);
  f.escribir('obra', 'Obra nueva');
  const boton = f.firmar(); await pausa();
  assert.equal(f.pads.length, 0, '🔴 el pad se ha abierto con lo de antes');
  assert.equal(boton.disabled, true);
  suelta(); await pausa();
  assert.equal(f.pads.length, 1, '🔴 guardado, y el pad no se abre');
  assert.equal(f.pads[0].lugar, 'Obra nueva');
  assert.equal(boton.disabled, false);
});

test('SCRUM-307 T1 · dos cambios seguidos del mismo campo: manda el último, aunque el primero tarde', async () => {
  const s = servidor(); let n = 0; s.patch = () => (n++ === 0 ? pausa(30) : null);
  const f = await montar(s);
  f.escribir('obra', 'Primera'); f.escribir('obra', 'Segunda');
  f.firmar(); await pausa(60);
  assert.equal(s.guardado.obra, 'Segunda', '🔴 el que llegó tarde ha pisado al último');
  assert.equal(f.pads[0].lugar, 'Segunda');
});

test('SCRUM-307 T1 · 🔴 sin cobertura no se relee: la ficha sigue, con lo tecleado, su aviso y el botón de firmar', async () => {
  const s = servidor(); const f = await montar(s);
  s.red = false; const antes = s.gets;
  f.escribir('notas', 'Escrito sin cobertura'); await pausa();
  assert.equal(f.rota(), false, '🔴 la ficha entera se ha cambiado por el error de carga');
  assert.equal(s.gets, antes, 'sin cobertura no hay nada que releer');
  assert.equal(f.casilla('notas').value, 'Escrito sin cobertura');
  assert.deepEqual(f.avisos('data-parte-campo-no-guardado'), [AVISO_CAMPO]);
  f.firmar(); await pausa();
  assert.equal(f.pads.length, 1, '🔴 con el aviso ya visto no deja firmar');
  assert.ok(dato(f.pads[0], 'Notas de antes'), '🔴 el pad enseña algo que el servidor no tiene');
});

test('SCRUM-307 T1 · con cobertura floja (el guardado vence y releer tampoco sale) la ficha tampoco se pierde', async () => {
  const s = servidor(); const f = await montar(s);
  s.patch = async () => { throw incierto(); }; s.get = async () => { throw sinRed(); };
  f.escribir('notas', 'Escrito a medias'); await pausa();
  assert.equal(f.rota(), false);
  assert.equal(f.casilla('notas').value, 'Escrito a medias');
  assert.deepEqual(f.avisos('data-parte-campo-no-guardado'), [AVISO_CAMPO]);
});

test('SCRUM-307 T1 · 🔴 si el guardado falla al ir a firmar, el pad no tapa el aviso; al segundo toque se abre', async () => {
  const s = servidor(); const f = await montar(s);
  s.red = false;
  f.escribir('notas', 'Escrito sin cobertura'); f.firmar(); await pausa();
  assert.equal(f.pads.length, 0, '🔴 el pad se ha puesto encima de un aviso que nadie ha leído');
  f.firmar(); await pausa();
  assert.equal(f.pads.length, 1);
});

test('SCRUM-307 T1 · 🔴 vuelve la señal y se toca «Firmar»: lo tecleado se guarda y el pad lo enseña', async () => {
  const s = servidor(); const f = await montar(s);
  s.red = false; f.escribir('notas', 'Escrito sin cobertura'); await pausa();
  s.red = true; f.firmar(); await pausa();
  assert.equal(s.guardado.notas, 'Escrito sin cobertura');
  assert.ok(dato(f.pads[0], 'Escrito sin cobertura'));
  assert.deepEqual(f.avisos('data-parte-campo-no-guardado'), [], '🔴 ya está guardado y se sigue diciendo que no');
});

test('SCRUM-307 T1 · salir otra vez de la casilla reintenta lo que no se guardó, y sin nada pendiente no manda nada', async () => {
  const s = servidor(); const f = await montar(s);
  f.casilla('notas').disparar('blur'); await pausa();
  assert.equal(s.patches.length, 0, 'CONTROL: entrar y salir sin tocar no escribe');
  s.red = false; f.escribir('notas', 'Otra'); await pausa(); s.red = true;
  f.casilla('notas').disparar('blur'); await pausa();
  assert.equal(s.guardado.notas, 'Otra');
  assert.equal(s.patches.length, 1);
});

test('SCRUM-307 T1 · 🔴 corregir una línea sin cobertura: se queda en pantalla con su aviso, y al volver la señal «Firmar» la guarda', async () => {
  const s = servidor(); const f = await montar(s);
  s.red = false;
  const unds = con(f.c, 'data-linea-unds', '0')[0];
  unds.value = '5'; assert.ok(unds.disparar('change') > 0); await pausa();
  assert.equal(f.rota(), false, '🔴 la ficha entera se ha cambiado por el error de carga');
  assert.equal(unds.value, '5');
  assert.deepEqual(f.avisos('data-linea-no-guardada'), [AVISO_LINEAS]);
  s.red = true; f.firmar(); await pausa();
  assert.equal(s.guardado.lineas[0].unds, 5);
  assert.equal(f.pads[0].lineas[0].cantidad, 5);
  assert.deepEqual(f.avisos('data-linea-no-guardada'), []);
});

test('SCRUM-307 T1 · un repintado no se lleva lo que seguía sin guardar: vuelve a su casilla y se guarda', async () => {
  const s = servidor(); const f = await montar(s);
  s.red = false; f.escribir('notas', 'Escrito sin cobertura'); await pausa();
  s.red = true; s.patch = async (c) => { if ('obra' in c) throw new Error('API 500'); };
  f.escribir('obra', 'Otra obra'); await pausa(20);
  assert.equal(f.casilla('obra').value, 'Obra de antes', 'CONTROL: la ficha se ha repintado desde el servidor');
  assert.equal(f.casilla('notas').value, 'Escrito sin cobertura', '🔴 el repintado se ha llevado lo tecleado');
  assert.equal(s.guardado.notas, 'Escrito sin cobertura');
});

test('SCRUM-307 T1 · CONTROL: sin nada pendiente, «Firmar» no espera ni pide nada', async () => {
  const s = servidor(); const f = await montar(s); const gets = s.gets;
  const boton = f.firmar();
  assert.equal(boton.disabled, false);
  await pausa();
  assert.equal(f.pads.length, 1);
  assert.equal(s.patches.length, 0); assert.equal(s.gets, gets);
});

async function subirFoto(f) {
  f.b.ctx.fotoParaGuardar = async () => 'data:image/jpeg;base64,AA==';
  const fichero = con(f.c, 'data-parte-foto-fichero')[0];
  assert.ok(fichero, '🔴 SUELO: no hay casilla de foto');
  fichero.files = [{ type: 'image/jpeg', name: 'x.jpg' }];
  assert.ok(fichero.disparar('change') > 0); await pausa(10);
  return con(f.c, 'data-parte-fotos-aviso')[0];
}

test('SCRUM-307 T1 · 🔴 una foto que no se sube, se dice: sin cobertura y con un error del servidor', async () => {
  for (const [caso, romper] of [
    ['sin cobertura', (s) => { s.red = false; }],
    ['error del servidor', (s) => { s.foto = async () => { throw Object.assign(new Error('API 500'), { status: 500, data: { error: 'internal_error' } }); }; }],
  ]) {
    const s = servidor(); const f = await montar(s); romper(s);
    const aviso = await subirFoto(f);
    assert.equal(aviso.textContent, AVISO_FOTO, `🔴 ${caso}: la foto se pierde sin una palabra`);
    assert.equal(aviso.hidden, false);
  }
  const s = servidor(); const f = await montar(s);
  s.foto = async () => { throw Object.assign(new Error('x'), { status: 409, data: { error: 'max_fotos', message: 'La frase del servidor.' } }); };
  assert.equal((await subirFoto(f)).textContent, 'La frase del servidor.', 'si el servidor dice por qué, manda su frase');
});

test('SCRUM-307 T1 · subida y sin poder releer la galería: NO se dice que no se ha subido', async () => {
  const s = servidor(); const f = await montar(s); s.get = async () => { throw sinRed(); };
  const aviso = await subirFoto(f);
  assert.equal(s.fotos, 1);
  assert.notEqual(aviso.textContent, AVISO_FOTO, '🔴 la foto está en el servidor');
});

test('SCRUM-307 T1 · en el trabajo y en el presupuesto, la foto que no se sube también se dice', async () => {
  const b = cargarDashboard(RAIZ);
  b.ctx.fotoParaGuardar = async () => 'data:image/jpeg;base64,AA==';
  const pedir = async (_ruta, o = {}) => { if (o.method === 'POST') throw sinRed(); return { editable: true, fotos: [], grupos: [], delTrabajo: [], destino: { tipo: 'trabajo' } }; };
  for (const [cual, pintar] of [
    ['trabajo', (c) => b.ctx.trabajoPintarFotos(c, 70, pedir)],
    ['documento', (c) => b.ctx.documentoPintarFotos(c, { apiRequest: pedir, url: '/admin/quotes/1/fotos', rutaQuitar: () => '', confirmarQuitar: '' })],
  ]) {
    const c = b.mk('div'); await pintar(c);
    const fichero = con(c, `data-${cual}-foto-fichero`)[0];
    assert.ok(fichero, `🔴 SUELO: ${cual} no ofrece subir foto`);
    fichero.files = [{ type: 'image/jpeg' }]; fichero.disparar('change'); await pausa(10);
    assert.equal(con(c, `data-${cual}-fotos-aviso`)[0].textContent, AVISO_FOTO, `🔴 ${cual}: la foto se pierde sin una palabra`);
  }
});
