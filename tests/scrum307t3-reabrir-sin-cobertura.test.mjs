// SCRUM-307 (T3) · UN PARTE QUE YA SE ABRIÓ EN ESTE MÓVIL SE VUELVE A ABRIR SIN COBERTURA.
//
// La ficha y el almacén REALES sobre `fake-indexeddb` (`_banco-almacen-local.mjs`); se dobla el servidor.
// El corte de verdad, en Edge a 390 px, está medido en `docs/master/SCRUM-307.md`.
import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { IDBFactory } from 'fake-indexeddb';
import { todos } from './_banco-vistas.mjs';
import { montarAlmacen, porQueEstariaCiego } from './_banco-almacen-local.mjs';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

export const MUTACIONES_QUE_ME_TUMBAN = [
  { fichero: 'public/dashboard/js/parteDetailView.js', de: 'parte = noSeLlegaAYaqu(e) ? await parteDeLaCopia(parteId) : null;', a: 'parte = null;',
    cae: 'se vuelve a abrir sin cobertura' },
  { fichero: 'public/dashboard/js/parteDetailView.js', de: 'if (parte.copiaDe) pintarQueEsUnaCopia(contenedor, parte);', a: '',
    cae: 'se vuelve a abrir sin cobertura' },
  { fichero: 'public/dashboard/js/parteDetailView.js', de: 'return !!e && (e.sinRed === true || e.status >= 500);', a: 'return !!e;',
    cae: 'si el servidor dice que ya no es suyo' },
  { fichero: 'public/dashboard/js/parteDetailView.js', de: 'if (yaNoEsSuyo(e) && typeof window.olvidarCopiaDeParte', a: 'if (false && typeof window.olvidarCopiaDeParte',
    cae: 'si el servidor dice que ya no es suyo' },
  { fichero: 'public/dashboard/js/parteDetailView.js', de: '    alDiaLaCopia(parte, r);\n    if (!r', a: '    if (!r',
    cae: 'la copia va al día con lo que se guarda' },
  { fichero: 'public/dashboard/js/parteDetailView.js', de: 'parte.hayQueReleer = true;\n      // El día', a: '// El día',
    cae: 'firmar sobre una copia' },
  { fichero: 'public/dashboard/js/parteDetailView.js', de: 'if (sigueEnPantalla() && !hayAlgoEntreManos()) await', a: 'if (false) await',
    cae: 'al volver la cobertura se relee' },
  { fichero: 'public/dashboard/js/parteDetailView.js', de: 'return hayPadDeFirmaAbierto() || lineasSinGuardar', a: 'return lineasSinGuardar',
    cae: 'no se le quita nada de las manos' },
  { fichero: 'public/dashboard/js/parteDetailView.js', de: 'parte.tiempo.hoy < hoy) parte.tiempo.hoy = hoy;', a: 'false) parte.tiempo.hoy = hoy;',
    cae: 'una copia de ayer' },
  { fichero: 'public/dashboard/js/almacenLocal.js', de: "'visitaN', 'visitaM', 'tiempo', 'huella',\n];", a: "'visitaN', 'visitaM', 'tiempo', 'huella', 'envioWhatsApp',\n];",
    cae: 'no se guarda lo que no se ve' },
  { fichero: 'public/dashboard/js/almacenLocal.js', de: 'parte.lineas.map((l) => soloCampos(l, CAMPOS_DE_UNA_LINEA))', a: 'parte.lineas',
    cae: 'no se guarda lo que no se ve' },
  { fichero: 'public/dashboard/js/almacenLocal.js', de: 'if (c.cuenta === cuenta && Math.abs', a: 'if (Math.abs',
    cae: 'la copia de una cuenta no se ve en otra' },
  { fichero: 'public/dashboard/js/almacenLocal.js', de: "return [negocio, window.appTeamMemberId ?? 'titular', window.appUserRole || ''].join(':');", a: 'return [negocio].join();',
    cae: 'la copia de una cuenta no se ve en otra' },
  { fichero: 'public/dashboard/js/almacenLocal.js', de: ' && Math.abs(ahora - c.guardadaEn) < COPIA_CADUCA_MS', a: '',
    cae: 'caducan y tienen tope' },
  { fichero: 'public/dashboard/js/colaDeFirmas.js', de: 'window.leerCopiasDePartes().catch(() => {});', a: '{}',
    cae: 'se van al abrir YaQu' },
  { fichero: 'public/dashboard/js/almacenLocal.js', de: 'for (const sobra of quedan.splice(COPIAS_COMO_MUCHO)) almacen.delete(sobra.clave);', a: '',
    cae: 'caducan y tienen tope' },
  { fichero: 'public/dashboard/js/almacenLocal.js', de: 'respuesta.huellaDeAntes !== copia.parte.huella) return null;', a: 'false) return null;',
    cae: 'si alguien más lo ha tocado' },
  { fichero: 'public/dashboard/js/almacenLocal.js', de: 'soloCampos(loQueCabeEnLaCopia(respuesta), CAMPOS_QUE_SE_GUARDAN)', a: 'loQueCabeEnLaCopia(respuesta)',
    cae: 'la copia va al día con lo que se guarda' },
  { fichero: 'public/dashboard/js/almacenLocal.js', de: 'await conLaBaseDePartes(vaciar([COPIAS_DE_PARTES, PAROS_PENDIENTES]), PLAZO_RED_MS);', a: '{ estado: GUARDADO };',
    cae: 'cerrar sesión borra las copias' },
  { fichero: 'public/dashboard/js/almacenLocal.js', de: '  copiasCerradas = true;\n', a: '',
    cae: 'cerrar sesión borra las copias' },
  { fichero: 'public/dashboard/js/jobsView.js', de: 'await pintarPartesDeEsteMovil(list);', a: '',
    cae: 'en Trabajos sin cobertura' },
];

const T_FIRMA = 'data-parte-firmar';
const PARTE = Object.freeze({
  id: 7, numero: 'PT-2026-007', clienteNombre: 'Cliente Banco', customerId: 50, jobId: 70, fecha: '2026-09-02T08:00:00.000Z',
  obra: 'Obra de antes', referencia: 'R-9', entrada: '08:00', salida: '11:30', desplazamientos: 1, kilometros: 12,
  tecnicos: ['Uno'], tipo: 'mantenimiento', notas: 'Notas de antes', estado: 'borrador',
  lineas: [{ id: 'l1', bloque: 'mano_obra', unds: 2, descripcion: 'Revisión', precioUnitario: 987654, tipoIva: 21 }],
  firmoElCliente: false, firmoElTecnico: false, firmadoPorCalidad: 'inquilino', contenidoHash: 'HASH-SECRETO',
  puedeEditarContenido: { ok: true, motivo: null }, puedeEditarPrecios: { ok: true, motivo: null },
  fotos: [{ id: 1, url: 'data:image/png;base64,FOTO-SECRETA', fecha: '1' }], firmas: { cliente: { trazo: 'TRAZO-SECRETO' } },
  envioWhatsApp: { nombre: 'Cliente Banco', telefono: '34600111222' }, gastosDelTrabajo: { cuenta: 2, importe: 555444, moneda: 'EUR' },
  invoiceId: 31337, sinValorar: true, situacionAlbaran: 'OFICINA-SECRETA', tiempo: { hoy: '2099-01-01', tramos: [], totalCerradosMin: 0 },
  huella: 'h1',
});
const attr = (n, a) => (n && n.getAttribute ? n.getAttribute(a) : null);
const con = (c, a, v) => todos(c).filter((x) => attr(x, a) !== null && (v === undefined || attr(x, a) === v));
const pausa = (ms = 25) => new Promise((r) => setTimeout(r, ms));
/** Espera a que pase, sin fiarse de lo rápida que vaya la máquina. Si no pasa en 3 s, sigue y lo dice el `assert`. */
const hasta = async (pasa) => { for (let i = 0; i < 300 && !pasa(); i++) await pausa(10); };
const sinRed = () => Object.assign(new Error('Failed to fetch'), { sinRed: true });

/** Un móvil: `disco` es su IndexedDB, que sobrevive a cerrar la app; `quien`, la cuenta que está dentro. */
async function movil(disco = new IDBFactory(), quien = {}) {
  const b = montarAlmacen(RAIZ, { indexedDB: disco });
  assert.equal(porQueEstariaCiego(b, RAIZ), null, '🔴 SUELO');
  Object.assign(b.ctx, { appMerchantId: 1, appTeamMemberId: 5, appUserRole: 'tecnico' }, quien);
  const s = { red: true, fallo: null, parte: JSON.parse(JSON.stringify(PARTE)), n: 1, gets: 0, pads: [], firmas: [] };
  s.pedir = async (_ruta, opts = {}) => {
    const get = (opts.method || 'GET') === 'GET';
    if (get) s.gets += 1;
    if (!s.red) throw sinRed();
    if (s.fallo) throw s.fallo;
    if (get) return JSON.parse(JSON.stringify(s.parte));
    const huellaDeAntes = s.parte.huella;
    Object.assign(s.parte, JSON.parse(opts.body), { huella: `h${++s.n}` });
    return { ...s.parte, clienteNombre: null, huellaDeAntes }; // como el de verdad: el PATCH no trae el nombre
  };
  const c = b.mk('div');
  b.ctx.document.body.appendChild(c);
  const abrir = async (id = 7) => {
    const ok = await b.ctx.renderParteDetailView(c, id, {
      apiRequest: s.pedir, abrirPad: (p) => s.pads.push(p), firmar: async (_id, cuerpo) => { s.firmas.push(cuerpo); return {}; },
    });
    await pausa();
    return ok;
  };
  const casilla = (n) => con(c, 'data-parte-campo', n)[0];
  return {
    b, s, c, disco, abrir, casilla,
    aviso: () => con(c, 'data-parte-copia').map((x) => x.textContent)[0] || null,
    copias: async () => (await b.ctx.leerCopiasDePartes()).copias,
    escribir: async (n, v) => { casilla(n).value = v; assert.ok(casilla(n).disparar('change') > 0); await pausa(); },
    volver: async () => { s.red = true; b.ctx.disparar?.('online'); for (const f of [...(b.ctx._oyentes.online || [])]) f(); await pausa(); await b.ctx.esperarDrenadosEnVuelo(); await pausa(); },
  };
}

test('SCRUM-307 T3 · 🔴 un parte ya abierto se vuelve a abrir sin cobertura, con lo que tenía, y dice que es una copia y de cuándo', async () => {
  const ayer = await movil();
  assert.equal(await ayer.abrir(), true);
  assert.equal(ayer.aviso(), null, 'con cobertura no es una copia');
  // Se cierra la app y se vuelve a abrir en el sótano: mismo disco, otra página.
  for (const corte of [sinRed(), Object.assign(new Error('API 503'), { status: 503 })]) {
    const f = await movil(ayer.disco); f.s.fallo = corte;
    assert.equal(await f.abrir(), true, '🔴 no se abre');
    assert.equal(f.casilla('obra').value, 'Obra de antes');
    assert.equal(con(f.c, 'data-linea-desc', '0')[0].value, 'Revisión');
    assert.match(f.aviso(), /^Esto es una copia guardada en este móvil el \d+\/\d+\/\d{4} a las \d\d:\d\d, sin las fotos\./);
    assert.equal(await f.abrir(8), false, 'CONTROL: uno que nunca se abrió sigue sin poderse abrir');
  }
});

test('SCRUM-307 T3 · 🔴 no se guarda lo que no se ve: ni importes, ni teléfono, ni trazos, ni fotos, ni datos de oficina', async () => {
  const f = await movil(new IDBFactory(), { appTeamMemberId: null, appUserRole: 'admin' });
  await f.abrir(); await f.escribir('notas', 'Otra nota');
  const [copia] = await f.copias();
  assert.equal(copia.parte.notas, 'Otra nota', '🔴 SUELO: no hay copia que mirar');
  const guardado = JSON.stringify(copia);
  for (const secreto of ['987654', 'tipoIva', '34600111222', 'TRAZO', 'FOTO-SECRETA', '555444', '31337', 'OFICINA', 'HASH-SECRETO', 'inquilino']) {
    assert.ok(!guardado.includes(secreto), `🔴 en el móvil se ha guardado «${secreto}»`);
  }
});

test('SCRUM-307 T3 · la copia va al día con lo que se guarda, con su huella nueva y sin perder el nombre del cliente', async () => {
  const f = await movil();
  await f.abrir(); await f.escribir('obra', 'Obra nueva');
  const unds = con(f.c, 'data-linea-unds', '0')[0];
  unds.value = '6'; unds.disparar('change'); await pausa();
  const [{ parte }] = await f.copias();
  assert.deepEqual([parte.obra, parte.lineas[0].unds, parte.huella, parte.clienteNombre], ['Obra nueva', 6, 'h3', 'Cliente Banco']);
});

test('SCRUM-307 T3 · 🔴 si alguien más lo ha tocado, la copia no estrena huella: se queda con la de lo que se vio', async () => {
  const f = await movil();
  await f.abrir();
  Object.assign(f.s.parte, { obra: 'DE LA OFICINA', huella: 'oficina' });
  await f.escribir('notas', 'Mi nota');
  const [{ parte }] = await f.copias();
  assert.deepEqual([parte.huella, parte.obra], ['h1', 'Obra de antes']);
});

test('SCRUM-307 T3 · 🔴 firmar sobre una copia: con red se relee antes de abrir el pad; sin red viaja la huella de lo que se vio', async () => {
  const uno = await movil(); await uno.abrir();
  const f = await movil(uno.disco); f.s.red = false; await f.abrir();
  con(f.c, T_FIRMA)[0].disparar('click'); await hasta(() => f.s.pads.length === 1);
  assert.equal(f.s.pads.length, 1, '🔴 sin cobertura no deja firmar');
  await f.s.pads[0].onConfirm('data:x', { firmadoPorNombre: 'V' }).catch(() => {});
  assert.equal(f.s.firmas[0].huella, 'h1');
  f.s.red = true; Object.assign(f.s.parte, { obra: 'DE LA OFICINA', huella: 'h9' });
  con(f.c, T_FIRMA)[0].disparar('click'); await hasta(() => f.s.pads.length === 2);
  assert.equal(f.s.pads.length, 2);
  assert.equal(f.s.pads[1].albaran.lugar, 'DE LA OFICINA', '🔴 con red, el pad enseña la copia vieja');
});

test('SCRUM-307 T3 · 🔴 al volver la cobertura se relee: se ve lo del servidor, se guarda lo que faltaba y se quita el aviso', async () => {
  const uno = await movil(); await uno.abrir();
  const f = await movil(uno.disco); f.s.red = false; await f.abrir();
  await f.escribir('notas', 'Escrito en el sótano');
  f.s.parte.obra = 'DE LA OFICINA';
  await f.volver();
  assert.equal(f.aviso(), null);
  assert.equal(f.casilla('obra').value, 'DE LA OFICINA');
  assert.equal(f.casilla('notas').value, 'Escrito en el sótano');
  assert.equal(f.s.parte.notas, 'Escrito en el sótano');
  const gets = f.s.gets; await f.volver();
  assert.equal(f.s.gets, gets, 'puesto al día, ya no se vuelve a preguntar');
});

test('SCRUM-307 T3 · al volver la cobertura no se le quita nada de las manos a quien firma o escribe', async () => {
  const uno = await movil(); await uno.abrir();
  const f = await movil(uno.disco); f.s.red = false; await f.abrir();
  const pad = f.b.mk('p'); pad.setAttribute('data-sp-aviso', ''); f.b.ctx.document.body.appendChild(pad);
  await f.volver();
  assert.ok(f.aviso(), '🔴 se ha repintado con el pad abierto');
  pad.remove();
  await f.volver();
  assert.equal(f.aviso(), null, 'cerrado el pad, a la siguiente sí');
});

test('SCRUM-307 T3 · 🔴 si el servidor dice que ya no es suyo, no se enseña la copia y se borra', async () => {
  for (const status of [404, 403]) {
    const uno = await movil(); await uno.abrir();
    assert.equal((await uno.copias()).length, 1, '🔴 SUELO');
    uno.s.fallo = Object.assign(new Error('API'), { status });
    assert.equal(await uno.abrir(), false);
    assert.equal(uno.aviso(), null);
    assert.equal((await uno.copias()).length, 0);
  }
});

test('SCRUM-307 T3 · 🔴 la copia de una cuenta no se ve en otra, y se borra al entrar la otra', async () => {
  for (const otra of [{ appMerchantId: 2 }, { appTeamMemberId: 6 }, { appUserRole: 'admin' }]) {
    const uno = await movil(); await uno.abrir();
    const f = await movil(uno.disco, otra); f.s.red = false;
    assert.equal(await f.abrir(), false, `🔴 ${JSON.stringify(otra)} ve el parte de otro`);
    assert.equal((await uno.copias()).length, 0);
  }
  const nadie = await movil(new IDBFactory(), { appMerchantId: undefined });
  await nadie.abrir();
  nadie.b.ctx.appMerchantId = 1;
  assert.equal((await nadie.copias()).length, 0, 'sin saber quién está dentro no se guarda nada');
});

test('SCRUM-307 T3 · 🔴 cerrar sesión borra las copias, y una respuesta que llegue tarde no las vuelve a escribir', async () => {
  const f = await movil(); await f.abrir();
  assert.equal((await f.copias()).length, 1, '🔴 SUELO');
  const r = await f.b.ctx.purgarDatosLocales();
  assert.deepEqual([r.estado, [...r.partes].sort()], ['GUARDADO', ['copias', 'parosPendientes']]);
  await f.b.ctx.guardarCopiaDeParte(PARTE);
  assert.equal((await (await movil(f.disco)).copias()).length, 0);
});

test('SCRUM-307 T3 · caducan y tienen tope: a los 7 días fuera, y no más de 20', async () => {
  const f = await movil();
  for (let id = 1; id <= 23; id++) await f.b.ctx.guardarCopiaDeParte({ ...PARTE, id });
  assert.equal((await f.copias()).length, 20);
  const bd = await f.b.ctx.abrirAlmacen('yaqu-partes', 1);
  await new Promise((r) => {
    const tx = bd.transaction('copias', 'readwrite'); const a = tx.objectStore('copias');
    a.getAll().onsuccess = (e) => e.target.result.slice(0, 15).forEach((c) => a.put({ ...c, guardadaEn: Date.now() - 8 * 864e5 }));
    tx.oncomplete = r;
  });
  bd.close();
  assert.equal((await f.copias()).length, 5);
});

/** Lo que hay de verdad en el disco: `copias()` ya borra lo caducado al leer. */
async function enElDisco(f, cambiar) {
  const bd = await f.b.ctx.abrirAlmacen('yaqu-partes', 1);
  const todas = await new Promise((r) => {
    const tx = bd.transaction('copias', 'readwrite'); const a = tx.objectStore('copias'); let hay;
    a.getAll().onsuccess = (e) => { hay = e.target.result; if (cambiar) hay.forEach((c) => a.put(cambiar(c))); };
    tx.oncomplete = () => r(hay);
  });
  bd.close();
  return todas.length;
}

test('SCRUM-307 T3 · 🔴 las copias caducadas se van al abrir YaQu, aunque no se abra ningún parte', async () => {
  const f = await movil(); await f.abrir();
  await enElDisco(f, (c) => ({ ...c, guardadaEn: Date.now() - 8 * 864e5 }));
  const otroDia = await movil(f.disco);
  assert.equal(await enElDisco(otroDia), 1, '🔴 SUELO: no hay copia caducada que borrar');
  await otroDia.b.ctx.drenarAlAbrir(); await pausa(100);
  assert.equal(await enElDisco(otroDia), 0);
});

test('SCRUM-307 T3 · en una copia de ayer, el tramo que sigue corriendo es de otro día y «Parar» pide la hora', async () => {
  const uno = await movil();
  uno.s.parte.tiempo = { hoy: '2026-01-05', totalCerradosMin: 0, tramos: [{ id: 3, inicio: '2026-01-05T08:00:00.000Z', fin: null, minutos: null, origen: 'fichaje', dia: '2026-01-05', inicioHora: '09:00', finHora: null, inicioPared: '2026-01-05T09:00', corriendo: true, duracionMin: null }] };
  await uno.abrir();
  assert.equal(con(uno.c, 'data-tramo-fin').length, 0, 'CONTROL: el día que se guardó no la pedía');
  const f = await movil(uno.disco); f.s.red = false; await f.abrir();
  assert.equal(con(f.c, 'data-tramo-fin').length, 1);
});

test('SCRUM-307 T3 · en Trabajos sin cobertura salen los partes de este móvil, y con cobertura no', async () => {
  const uno = await movil(); await uno.abrir();
  const f = await movil(uno.disco);
  const lista = f.b.mk('div'); f.b.ctx.document.body.appendChild(lista);
  const idos = []; f.b.ctx.renderAppView = (v, o) => idos.push([v, o.parteId]);
  f.b.ctx.apiRequest = async () => { throw sinRed(); };
  await f.b.ctx.renderJobsView(lista); await pausa();
  const [boton] = con(f.b.ctx.document.body, 'data-parte-de-este-movil');
  assert.equal(boton?.textContent, 'PT-2026-007 · Cliente Banco · Obra de antes');
  boton.disparar('click');
  assert.deepEqual(idos, [['parte-detail', 7]]);
  f.b.ctx.apiRequest = async () => { throw Object.assign(new Error('API 403'), { status: 403 }); };
  await f.b.ctx.renderJobsView(lista); await pausa();
  assert.equal(con(f.b.ctx.document.body, 'data-parte-de-este-movil').length, 0, 'un «no» del servidor no es falta de cobertura');
});
