// SCRUM-1945 · FOTOS DEL PARTE, v2 — verlas en GRANDE sin salir de la pantalla y QUITAR una en borrador.
//
// Literal del fundador (4-dic, probando SCRUM-1938): «las fotos no se pueden eliminar y se abren como en otra
// pantalla; molaría en esa misma modal, ¿no?».
//
//   ① VISOR: tocar una miniatura abre la foto en el modal de la casa (`.modal-overlay` + `cabeceraModal`), con
//     su fecha y su texto; se cierra con ✕, tocando fuera, con Esc y con el «atrás» del móvil; ‹ › para pasar
//     de una a otra. En el parte (borrador y firmado) y en la pestaña «Fotos» del trabajo. Ninguna miniatura
//     es ya un enlace a otra página.
//   ② QUITAR: «Quitar» bajo cada foto SOLO en borrador, con «¿Quitar esta foto del parte?» antes; el servidor
//     cierra con 409 si el parte está firmado y la foto NO se borra (banco de pantallas + rutas).
//
// Tres textos nuevos, firmados por delegación del fundador (SCRUM-1656 c.23193, firma nº51).
//
// Dos bancos: PANTALLA (`_banco-vistas.mjs`, siempre) y RUTAS contra Postgres desechable (`LIBRO_PG_URL`).
import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { cargarDashboard, todos, pintarVista } from './_banco-vistas.mjs';
import { soloCodigo } from './_solo-codigo.mjs';
import { parseBDSegura } from '../scripts/_db-guard.mjs';
import { withMerchant } from './_merchant-fixture.mjs';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DIST = pathToFileURL(path.join(RAIZ, 'dist')).href + '/';
const leer = (rel) => fs.readFileSync(path.join(RAIZ, rel), 'utf8');

// Mutaciones del catálogo (meta-guard, A3): cada una tumba al menos un test de este fichero.
export const MUTACIONES_QUE_ME_TUMBAN = [
  {
    // El candado del DELETE desaparece: un parte firmado perdería sus fotos.
    fichero: 'src/modules/jobs/app/routes/partes.routes.ts',
    de: "    if (!candado.ok) return res.status(409).json({ error: 'parte_locked', message: candado.motivo });\n    const fotoId = Number(req.params.fotoId);\n    if (!cabeEnColumnaInt(fotoId)) return res.status(400).json({ error: 'invalid_id' });\n    const r = await conElParteAbierto(req, parte, (prisma) => prisma.attachment.deleteMany({",
    a: "    const fotoId = Number(req.params.fotoId);\n    if (!cabeEnColumnaInt(fotoId)) return res.status(400).json({ error: 'invalid_id' });\n    const r = await conElParteAbierto(req, parte, (prisma) => prisma.attachment.deleteMany({",
    cae: 'el DELETE de una foto cierra con 409 si el parte no es borrador',
  },
  {
    fichero: 'public/dashboard/js/parteFotos.js',
    de: "    if (!window.confirm(TEXTOS_VISOR_FOTOS.confirmarQuitar)) return;",
    a: '',
    cae: 'QUITAR en borrador: pregunta antes',
  },
  {
    fichero: 'public/dashboard/js/parteFotos.js',
    de: "      (editable\n        ? '<button type=\"button\" class=\"parte-foto-quitar\"",
    a: "      (true\n        ? '<button type=\"button\" class=\"parte-foto-quitar\"",
    cae: 'FIRMADO: el visor abre, pero no hay «Quitar»',
  },
];

// ═══ PANTALLA ══════════════════════════════════════════════════════════════════════════════════
const attr = (n, a) => (n && n.getAttribute ? n.getAttribute(a) : null);
const textoDe = (n) => todos(n).map((x) => x._texto || '').join('').replace(/\s+/g, ' ').trim();
const conAttr = (raiz, a, v) => todos(raiz).filter((x) => attr(x, a) !== null && (v === undefined || attr(x, a) === v));
const esperar = async (veces = 8) => { for (let i = 0; i < veces; i++) await new Promise((r) => setTimeout(r, 0)); };

const FOTOS = [
  { id: 501, url: '/admin/attachments/501', mime: 'image/jpeg', texto: 'Antes', createdAt: '2026-12-03T09:00:00.000Z' },
  { id: 502, url: '/admin/attachments/502', mime: 'image/jpeg', texto: null, createdAt: '2026-12-03T11:30:00.000Z' },
];
const PARTE = Object.freeze({
  id: 17, numero: 'PT-2026-009', clienteNombre: 'Cliente de pruebas', jobId: 77,
  fecha: '2026-12-03T08:00:00.000Z', obra: null, referencia: null,
  entrada: '09:10', salida: '11:40', desplazamientos: 1, kilometros: 8,
  tecnicos: [], tipo: null,
  lineas: [{ bloque: 'mano_obra', unds: 1, descripcion: 'Revisión' }],
  notas: null, estado: 'borrador', firmoElCliente: false, firmoElTecnico: false,
  puedeEditarContenido: { ok: true, motivo: null }, puedeEditarPrecios: { ok: true, motivo: null },
  visitaN: null, visitaM: null, fotos: FOTOS,
});
const FIRMADO = Object.freeze({ ...PARTE, estado: 'firmado', firmoElCliente: true, puedeEditarContenido: { ok: false, motivo: 'firmado' } });

/** La ficha del parte montada en el banco, con un `apiRequest` que apunta lo pedido. */
async function ficha(parte, rutas = {}) {
  const b = cargarDashboard(RAIZ);
  const c = b.mk('div');
  b.ctx.document.body.appendChild(c);
  const pedidas = [];
  const apiRequest = async (ruta, o = {}) => {
    const metodo = (o.method || 'GET').toUpperCase();
    pedidas.push(`${metodo} ${ruta}`);
    if (ruta === '/admin/partes/17' && metodo === 'GET') return { ...parte };
    const f = rutas[`${metodo} ${ruta}`];
    if (f) return f();
    throw new Error('ruta no esperada: ' + metodo + ' ' + ruta);
  };
  assert.equal(await b.ctx.renderParteDetailView(c, 17, { apiRequest }), true, 'SUELO: la ficha no se pintó');
  return { b, c, pedidas };
}

const visores = (b) => conAttr(b.ctx.document.body, 'data-foto-visor', '1');
const miniatura = (raiz, id) => conAttr(raiz, 'data-parte-foto-ver', String(id))[0];
const imgDelVisor = (v) => conAttr(v, 'data-foto-visor-img', '1')[0];

test('SCRUM-1945 · los tres rótulos nuevos son los firmados (nº51), letra a letra y con su firma en la línea', () => {
  const b = cargarDashboard(RAIZ);
  assert.deepEqual({ ...b.ctx.TEXTOS_VISOR_FOTOS }, {
    anterior: 'Foto anterior', siguiente: 'Foto siguiente', confirmarQuitar: '¿Quitar esta foto del parte?',
  });
  const fuente = leer('public/dashboard/js/parteFotos.js');
  for (const t of Object.values(b.ctx.TEXTOS_VISOR_FOTOS)) {
    const linea = fuente.split('\n').find((l) => l.includes(`'${t}'`));
    assert.ok(linea && /APROBADO .*SCRUM-1656 comentario 23193 \(nº51\)/.test(linea), `🔴 «${t}» sin su firma en la línea`);
  }
});

test('SCRUM-1945 · ninguna miniatura es ya un enlace que abre otra página (nada de `target=_blank`)', async () => {
  const { c } = await ficha(PARTE);
  const sec = conAttr(c, 'data-parte-fotos', '1')[0];
  assert.ok(sec, 'SUELO: la sección de fotos existe');
  assert.equal(todos(sec).filter((n) => n.tagName === 'A').length, 0, '🔴 la miniatura sigue siendo un <a> a otra pantalla');
  const boton = miniatura(sec, 501);
  assert.ok(boton, '🔴 la miniatura no es un botón que abre el visor');
  assert.equal(boton.tagName, 'BUTTON');
  assert.equal(attr(todos(boton).find((n) => n.tagName === 'IMG'), 'src'), '/admin/attachments/501', 'la miniatura se sigue sirviendo por la ruta con tenencia');
});

test('SCRUM-1945 · VISOR en el parte: abre la foto tocada en el modal de la casa, con su fecha y su texto, y pasa con ‹ ›', async () => {
  const { b, c, pedidas } = await ficha(PARTE);
  assert.equal(visores(b).length, 0, 'SUELO: no hay visor antes de tocar');
  miniatura(c, 502).disparar('click');
  const [v] = visores(b);
  assert.ok(v, '🔴 tocar la miniatura no abre el visor');
  assert.ok(String(v.className).includes('modal-overlay'), '🔴 no es el modal de la casa (`.modal-overlay`)');
  assert.equal(conAttr(v, 'role', 'dialog').length, 1, 'el visor es un diálogo');
  assert.ok(todos(v).some((n) => String(n.className || '').includes('modal-header')), '🔴 sin la cabecera de la casa (`cabeceraModal`)');
  assert.equal(attr(imgDelVisor(v), 'src'), '/admin/attachments/502', '🔴 no abre la foto TOCADA');
  assert.equal(textoDe(conAttr(v, 'data-foto-visor-texto', '1')[0]), '—', 'sin texto: el guion de siempre');
  assert.equal(textoDe(conAttr(v, 'data-foto-visor-fecha', '1')[0]), new Date(FOTOS[1].createdAt).toLocaleDateString('es-ES', { day: 'numeric', month: 'short', year: 'numeric' }));
  const ant = conAttr(v, 'data-foto-visor-anterior', '1')[0];
  const sig = conAttr(v, 'data-foto-visor-siguiente', '1')[0];
  assert.ok(ant && sig, '🔴 con dos fotos faltan ‹ ›');
  assert.equal(attr(ant, 'aria-label'), 'Foto anterior');
  assert.equal(attr(sig, 'aria-label'), 'Foto siguiente');
  assert.equal(sig.disabled, true, 'en la última, «siguiente» no lleva a ningún sitio');
  ant.disparar('click');
  assert.equal(attr(imgDelVisor(v), 'src'), '/admin/attachments/501', '🔴 ‹ no pasa a la anterior');
  assert.equal(textoDe(conAttr(v, 'data-foto-visor-texto', '1')[0]), 'Antes');
  assert.equal(ant.disabled, true);
  assert.equal(sig.disabled, false);
  assert.deepEqual(pedidas, ['GET /admin/partes/17'], '🔴 ver una foto no pide nada al servidor (ni navega)');
});

test('SCRUM-1945 · VISOR: se cierra con ✕, tocando FUERA y con el «atrás» del móvil (sin dejar oyentes)', async () => {
  const { b, c } = await ficha(PARTE);
  // ✕
  miniatura(c, 501).disparar('click');
  const cerrar = todos(visores(b)[0]).find((n) => String(n.className || '').includes('modal-close'));
  assert.ok(cerrar, 'SUELO: el ✕ de la cabecera');
  assert.equal(attr(cerrar, 'aria-label'), 'Cerrar');
  cerrar.disparar('click');
  assert.equal(visores(b).length, 0, '🔴 el ✕ no cierra');
  // fuera (el propio fondo); tocar la foto NO cierra
  miniatura(c, 501).disparar('click');
  imgDelVisor(visores(b)[0]).disparar('click');
  assert.equal(visores(b).length, 1, '🔴 tocar la foto cierra el visor');
  visores(b)[0].disparar('click');
  assert.equal(visores(b).length, 0, '🔴 tocar fuera no cierra');
  // atrás: el visor apila una entrada en el historial y el `popstate` lo cierra
  const apiladas = [];
  b.ctx.history = { state: null, pushState(s) { apiladas.push(s); this.state = s; }, back() { this.state = null; for (const f of (b.ctx._oyentes.popstate || []).slice()) f({ state: null }); } };
  miniatura(c, 501).disparar('click');
  assert.equal(apiladas.length, 1, '🔴 abrir el visor no apila nada: el «atrás» del móvil sacaría de la ficha');
  b.ctx.history.state = null;
  for (const f of (b.ctx._oyentes.popstate || []).slice()) f({ state: null });
  assert.equal(visores(b).length, 0, '🔴 el «atrás» no cierra el visor');
  assert.equal((b.ctx._oyentes.popstate || []).length, 0, '🔴 el visor cerrado deja su oyente de `popstate`');
  // cerrar con ✕ CONSUME la entrada apilada (un «atrás» después no se queda en la misma pantalla)
  let atras = 0;
  const back = b.ctx.history.back.bind(b.ctx.history);
  b.ctx.history.back = () => { atras++; back(); };
  miniatura(c, 501).disparar('click');
  todos(visores(b)[0]).find((n) => String(n.className || '').includes('modal-close')).disparar('click');
  assert.equal(atras, 1, '🔴 cerrar con ✕ deja una entrada muerta en el historial');
  assert.equal(visores(b).length, 0);
});

test('SCRUM-1945 · VISOR con UNA sola foto: sin ‹ › (no hay a dónde pasar)', async () => {
  const { b, c } = await ficha({ ...PARTE, fotos: FOTOS.slice(0, 1) });
  miniatura(c, 501).disparar('click');
  const [v] = visores(b);
  assert.ok(v, 'SUELO: abre');
  assert.equal(conAttr(v, 'data-foto-visor-anterior').length + conAttr(v, 'data-foto-visor-siguiente').length, 0);
});

test('SCRUM-1945 · FIRMADO: el visor abre, pero no hay «Quitar»', async () => {
  const { b, c } = await ficha(FIRMADO);
  assert.equal(conAttr(c, 'data-parte-foto-quitar').length, 0, '🔴 un parte firmado ofrece «Quitar» (el servidor diría 409)');
  miniatura(c, 502).disparar('click');
  assert.equal(visores(b).length, 1, '🔴 en un parte firmado las fotos ya no se pueden ver en grande');
  assert.equal(attr(imgDelVisor(visores(b)[0]), 'src'), '/admin/attachments/502');
});

test('SCRUM-1945 · QUITAR en borrador: pregunta antes, manda DELETE a SU parte y repinta con lo que queda', async () => {
  let fotos = FOTOS.slice();
  const { b, c, pedidas } = await ficha(PARTE, {
    'DELETE /admin/partes/17/fotos/501': () => { fotos = fotos.filter((f) => f.id !== 501); return fotos; },
  });
  const quitar = conAttr(c, 'data-parte-foto-quitar', '501')[0];
  assert.ok(quitar, '🔴 en borrador no hay «Quitar» bajo la foto');
  assert.equal(textoDe(quitar), 'Quitar', 'reutiliza el «Quitar» firmado de los tramos (c.23182)');
  const preguntas = [];
  b.ctx.confirm = (t) => { preguntas.push(t); return false; };
  quitar.disparar('click');
  await esperar();
  assert.deepEqual(preguntas, ['¿Quitar esta foto del parte?'], '🔴 no pregunta antes de quitar');
  assert.ok(!pedidas.some((p) => p.startsWith('DELETE')), '🔴 «Cancelar» borró la foto igualmente');
  b.ctx.confirm = () => true;
  quitar.disparar('click');
  await esperar();
  assert.ok(pedidas.includes('DELETE /admin/partes/17/fotos/501'), '🔴 no se pidió el DELETE');
  assert.deepEqual(conAttr(c, 'data-parte-foto').map((n) => attr(n, 'data-parte-foto')), ['502'], '🔴 la foto quitada sigue en pantalla');
  // la galería repintada sigue viva: el visor abre y Quitar sigue atado
  miniatura(c, 502).disparar('click');
  assert.equal(visores(b).length, 1, '🔴 tras quitar, la miniatura que queda ya no abre el visor');
  assert.equal(conAttr(visores(b)[0], 'data-foto-visor-siguiente').length, 0, 'el visor ve la galería NUEVA (una foto)');
});

test('SCRUM-1945 · QUITAR rechazado (409): se DICE la frase del servidor y la foto se queda', async () => {
  const motivo = 'el parte está firmado: su contenido es lo que el cliente firmó y no se puede cambiar';
  const { b, c } = await ficha(PARTE, {
    'DELETE /admin/partes/17/fotos/501': () => { throw Object.assign(new Error(motivo), { status: 409, data: { error: 'parte_locked', message: motivo } }); },
  });
  b.ctx.confirm = () => true;
  conAttr(c, 'data-parte-foto-quitar', '501')[0].disparar('click');
  await esperar();
  const aviso = conAttr(c, 'data-parte-fotos-aviso', '1')[0];
  assert.equal(aviso.hidden, false, '🔴 el rechazo no se enseña');
  assert.equal(textoDe(aviso), motivo);
  assert.deepEqual(conAttr(c, 'data-parte-foto').map((n) => attr(n, 'data-parte-foto')), ['501', '502'], '🔴 la foto que el servidor NO borró desapareció de la pantalla');
});

test('SCRUM-1945 · el TRABAJO: la pestaña «Fotos» abre el visor con las fotos de ESE parte, y sin «Quitar»', async () => {
  const b = cargarDashboard(RAIZ);
  const job = {
    id: 7, status: 'en_curso', createdAt: '2026-12-01T09:00:00Z', titulo: 'Avería calentador',
    customer: { id: 3, name: 'Sr. Ruiz' }, asignados: [], operario: null, quoteId: null, quote: null,
    albaranes: [], partes: [{ id: 17, numero: 'PT-2026-009', fecha: '2026-12-03T08:00:00Z', estado: 'borrador' }],
    notes: '', direccion: null, invoices: [],
  };
  const OTRA = { id: 601, url: '/admin/attachments/601', mime: 'image/jpeg', texto: 'Otro parte', createdAt: '2026-12-02T09:00:00.000Z' };
  b.ctx.apiRequest = async (u) => {
    if (/^\/admin\/jobs\/7\/fotos$/.test(u)) {
      return { grupos: [
        { parteId: 17, numero: 'PT-2026-009', fecha: '2026-12-03T08:00:00Z', fotos: FOTOS },
        { parteId: 18, numero: 'PT-2026-008', fecha: '2026-12-02T08:00:00Z', fotos: [OTRA] },
      ] };
    }
    if (/\/admin\/jobs\/7\/gastos$/.test(u)) return { gastos: [] };
    if (/^\/admin\/jobs\/7$/.test(u)) return job;
    if (/\/admin\/team/.test(u)) return [];
    if (/\/admin\/partes/.test(u)) return { partes: [] };
    return {};
  };
  b.ctx.appUserRole = 'tecnico';
  const r = await pintarVista(b, 'renderJobDetailView', 7);
  assert.equal(r.error, null, `SUELO: la ficha no monta (${r.error && r.error.message})`);
  await esperar();
  const cuerpo = b.ctx.document.body;
  const grupo = conAttr(cuerpo, 'data-trabajo-fotos-parte', '17')[0];
  assert.ok(grupo, 'SUELO: el grupo del parte 17');
  assert.equal(conAttr(cuerpo, 'data-parte-foto-quitar').length, 0, '🔴 el histórico del trabajo es solo lectura');
  miniatura(grupo, 501).disparar('click');
  const [v] = visores(b);
  assert.ok(v, '🔴 en la pestaña «Fotos» del trabajo la miniatura no abre el visor');
  assert.equal(attr(imgDelVisor(v), 'src'), '/admin/attachments/501');
  conAttr(v, 'data-foto-visor-siguiente', '1')[0].disparar('click');
  assert.equal(attr(imgDelVisor(v), 'src'), '/admin/attachments/502', 'pasa a la siguiente DEL MISMO parte');
  assert.equal(conAttr(v, 'data-foto-visor-siguiente', '1')[0].disabled, true, '🔴 el visor salta a las fotos de OTRO parte');
});

test('SCRUM-1945 · sin `style=` en línea ni `cssText` en la pieza (regla 4 / A7), y el visor tiene su CSS', () => {
  const fuente = leer('public/dashboard/js/parteFotos.js');
  assert.ok(fuente.includes('data-foto-visor'), 'SUELO: es el fichero de la pieza');
  assert.ok(!/style\s*=|cssText|\.style\./.test(soloCodigo(fuente, 'parteFotos.js')), '🔴 estilo en línea en parteFotos.js');
  const css = leer('public/dashboard/css/styles.css');
  for (const clase of ['.foto-visor', '.foto-visor-img', '.foto-visor-nav', '.parte-foto-quitar']) {
    assert.ok(css.includes(clase + ' ') || css.includes(clase + '{') || css.includes(clase + ','), `🔴 falta el CSS de ${clase}`);
  }
});

// Sin banco, por el FUENTE: el DELETE pasa por `findParte`, cierra con 409 ANTES de borrar y borra atado al
// merchant, al tipo y a ESTE parte. El comportamiento entero lo mide el caso de RUTAS contra Postgres.
test('SCRUM-1945 · el DELETE de una foto cierra con 409 si el parte no es borrador (sin banco, por el fuente)', () => {
  const src = soloCodigo(leer('src/modules/jobs/app/routes/partes.routes.ts'), 'partes.routes.ts');
  const ini = src.indexOf("router.delete('/:id/fotos/:fotoId'");
  assert.ok(ini > 0, '🔴 no hay DELETE de fotos del parte');
  const fin = src.indexOf('router.', ini + 10);
  const cuerpo = src.slice(ini, fin > ini ? fin : undefined);
  const puerta = cuerpo.indexOf('findParte(req)');
  const candado = cuerpo.indexOf('puedeEditarContenido(');
  const cierre = cuerpo.indexOf("res.status(409).json({ error: 'parte_locked'");
  const borra = cuerpo.indexOf('prisma.attachment.deleteMany(');
  assert.ok(puerta > 0, '🔴 el DELETE no pasa por `findParte` (tenencia + «es suyo»)');
  assert.ok(candado > puerta && cierre > candado, '🔴 el DELETE no cierra con 409 tras el candado del contenido');
  assert.ok(borra > cierre, '🔴 el DELETE borra ANTES de mirar el candado: un parte firmado perdería fotos');
  const donde = cuerpo.slice(borra, cuerpo.indexOf('})', borra));
  for (const k of ['merchantId: req.merchantId', "entityType: 'parte'", 'entityId: parte.id']) {
    assert.ok(donde.includes(k), `🔴 el borrado no está atado a «${k}» (regla 2)`);
  }
});

// ═══ RUTAS CONTRA POSTGRES (banco desechable) ══════════════════════════════════════════════════
const URL_BANCO = process.env.LIBRO_PG_URL || '';
if (URL_BANCO) {
  const p = parseBDSegura(URL_BANCO);
  if (!p || !['127.0.0.1', 'localhost', '::1'].includes(p.host) || !p.base.endsWith('_test')) {
    throw new Error('🔴 LIBRO_PG_URL no es un banco desechable (loopback y base «*_test»). No se toca nada.');
  }
  process.env.DATABASE_URL = URL_BANCO;
}

const pedirSinAgente = (url, { method = 'GET', headers = {}, body } = {}) => new Promise((ok, mal) => {
  const u = new URL(url);
  const cabeceras = { ...headers };
  if (body !== undefined) cabeceras['content-length'] = Buffer.byteLength(body);
  const req = http.request({ host: u.hostname, port: u.port, path: u.pathname + u.search, method, headers: cabeceras, agent: false }, (r) => {
    let d = ''; r.setEncoding('utf8');
    r.on('data', (t) => { d += t; });
    r.on('end', () => ok({
      status: r.statusCode,
      headers: { get: (n) => { const v = r.headers[n.toLowerCase()]; return v === undefined ? null : [].concat(v).join(', '); } },
      json: async () => JSON.parse(d),
    }));
  });
  req.on('error', mal);
  req.end(body);
});

test('SCRUM-1945 · RUTAS: quitar en borrador, 409 en firmado (la foto SE QUEDA), tenencia, rol e histórico del trabajo',
  { skip: !URL_BANCO && 'sin LIBRO_PG_URL (banco desechable) · receta en docs/RUNBOOKS.md' }, async () => {
    const { prisma } = await import(DIST + 'core/db/prisma.js');
    const { app } = await import(DIST + 'app.js');
    const server = app.listen(0);
    await new Promise((r) => server.once('listening', r));
    const base = `http://127.0.0.1:${server.address().port}`;
    const stamp = Date.now();
    try {
      await withMerchant(prisma, { name: 'QA 1945', email: `qa-1945-${stamp}@test.local` }, async (m) => {
        await withMerchant(prisma, { name: 'QA 1945 otro', email: `qa-1945b-${stamp}@test.local` }, async (otro) => {
          const tecA = await prisma.teamMember.create({ data: { merchantId: m.id, name: 'Técnico A', email: `tec-1945-a-${stamp}@test.local`, role: 'tecnico', status: 'active' } });
          const tecB = await prisma.teamMember.create({ data: { merchantId: m.id, name: 'Técnico B', email: `tec-1945-b-${stamp}@test.local`, role: 'tecnico', status: 'active' } });
          const cliente = await prisma.customer.create({ data: { merchantId: m.id, name: 'Cliente 1945' } });
          const jobA = await prisma.job.create({ data: { merchantId: m.id, customerId: cliente.id, status: 'en_curso', titulo: 'De A', operarioId: tecA.id } });
          const jobB = await prisma.job.create({ data: { merchantId: m.id, customerId: cliente.id, status: 'en_curso', titulo: 'De B', operarioId: tecB.id } });
          let n = 0;
          const parte = (jobId, extra = {}) => prisma.parteTrabajo.create({
            data: { merchantId: m.id, jobId, customerId: cliente.id, numero: `T1945-${++n}`, fecha: new Date(Date.now() + n * 1000),
              lineas: [{ bloque: 'mano_obra', unds: 1, descripcion: 'Grifo' }], tecnicos: [], estado: 'borrador', ...extra },
          });
          const p1 = await parte(jobA.id);
          const p2 = await parte(jobA.id);
          const pFirmado = await parte(jobA.id, { estado: 'firmado' });
          const pDeB = await parte(jobB.id);
          const fotoEn = (parteId, texto) => prisma.attachment.create({
            data: { merchantId: m.id, entityType: 'parte', entityId: parteId, kind: 'photo', url: '', mime: 'image/jpeg', texto },
          });

          const mkCookie = async (merchantId, teamMemberId) => {
            const token = 'qa1945-' + crypto.randomBytes(12).toString('hex');
            await prisma.authSession.create({ data: { merchantId, teamMemberId, token, type: 'magic_link', expiresAt: new Date(Date.now() + 600000) } });
            const res = await pedirSinAgente(`${base}/auth/verify?token=${token}`);
            const cookie = (res.headers.get('set-cookie') || '').split(';')[0];
            assert.ok(cookie.startsWith('pf_session='), 'no se obtuvo cookie de sesión');
            return cookie;
          };
          const cA = await mkCookie(m.id, tecA.id);
          const cOtro = await mkCookie(otro.id, null);
          const llamar = async (cookie, metodo, ruta) => {
            const r = await pedirSinAgente(`${base}${ruta}`, { method: metodo, headers: { cookie, 'content-type': 'application/json' } });
            return { status: r.status, body: await r.json().catch(() => null) };
          };
          const existe = async (id) => (await prisma.attachment.count({ where: { id } })) === 1;

          // ── QUITAR en borrador (el técnico, en SU parte) ───────────────────────────────────────
          const f1 = await fotoEn(p1.id, 'Antes');
          const f2 = await fotoEn(p1.id, 'Después');
          const r1 = await llamar(cA, 'DELETE', `/admin/partes/${p1.id}/fotos/${f1.id}`);
          assert.equal(r1.status, 200, `control: A quita una foto de su parte en borrador (${JSON.stringify(r1.body)})`);
          assert.deepEqual(r1.body.map((x) => x.id), [f2.id], 'devuelve la galería que queda');
          assert.equal(await existe(f1.id), false, '🔴 el 200 no borró la fila');
          assert.equal((await llamar(cA, 'DELETE', `/admin/partes/${p1.id}/fotos/${f1.id}`)).status, 404, 'quitarla otra vez: ya no está');
          // ── el histórico del trabajo lo refleja solo ───────────────────────────────────────────
          const hist = await llamar(cA, 'GET', `/admin/jobs/${jobA.id}/fotos`);
          assert.equal(hist.status, 200);
          const ids = hist.body.grupos.flatMap((g) => g.fotos.map((x) => x.id));
          assert.ok(!ids.includes(f1.id) && ids.includes(f2.id), '🔴 el histórico del trabajo sigue enseñando la foto quitada');
          // ── CANDADO: un parte FIRMADO — la foto NO se borra ───────────────────────────────────
          const fFirm = await fotoEn(pFirmado.id, 'firmada');
          const rFirm = await llamar(cA, 'DELETE', `/admin/partes/${pFirmado.id}/fotos/${fFirm.id}`);
          assert.equal(rFirm.status, 409, '🔴 una foto de un parte FIRMADO se quita');
          assert.equal(rFirm.body.error, 'parte_locked');
          assert.equal(await existe(fFirm.id), true, '🔴 el 409 borró la foto igualmente');
          // ── TENENCIA Y ROL ─────────────────────────────────────────────────────────────────────
          const fDeB = await fotoEn(pDeB.id, 'de B');
          const fallos = [];
          const fuga = (fn) => { try { fn(); } catch (e) { fallos.push(String(e.message).split('\n')[0]); } };
          const rAjena = await llamar(cA, 'DELETE', `/admin/partes/${pDeB.id}/fotos/${fDeB.id}`);
          fuga(() => assert.equal(rAjena.status, 404, '🔴 A quita una foto del parte de B'));
          const rCruzada = await llamar(cA, 'DELETE', `/admin/partes/${p2.id}/fotos/${f2.id}`);
          fuga(() => assert.equal(rCruzada.status, 404, '🔴 la foto de OTRO parte se quita por éste'));
          const rOtro = await llamar(cOtro, 'DELETE', `/admin/partes/${p1.id}/fotos/${f2.id}`);
          fuga(() => assert.equal(rOtro.status, 404, '🔴 otro merchant quita una foto'));
          assert.deepEqual(fallos, [], fallos.join(' · '));
          assert.equal(await existe(fDeB.id), true, '🔴 la foto de B desapareció');
          assert.equal(await existe(f2.id), true, '🔴 la foto de A desapareció por una ruta ajena');
        });
      });
    } finally {
      server.close();
    }
  });
