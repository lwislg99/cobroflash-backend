// SCRUM-1938 · FOTOS EN EL PARTE (antes / después), con fecha y texto, y su histórico en el trabajo.
//
// Pedido del piloto (instalador): en el PARTE, el operario añade fotos —cómo estaba el sitio y cómo
// queda—, ordenadas, con FECHA y un TEXTO opcional; y se ven también en el TRABAJO. Diseño (opción A,
// `DISEÑO-1938-FOTOS-PARTE.md`, SCRUM-1938 c.23184): el camino del ALBARÁN con `entityType: 'parte'`
// + la columna aditiva `attachments.texto`. Textos firmados: SCRUM-1656 c.23182 (nº48).
//
// Tres mitades:
//   · DOMINIO y CALCO (sin banco): los topes son los del albarán, el texto se normaliza, el histórico
//     se agrupa por parte sin colar fotos ajenas;
//   · PANTALLA (banco de vistas, sin red): la sección «Fotos» del parte entre Materiales y las firmas,
//     con los rótulos firmados; solo lectura en un parte firmado; la subida y el texto por su ruta; la
//     pestaña «Fotos» del trabajo;
//   · RUTAS contra Postgres de verdad (`LIBRO_PG_URL`, banco DESECHABLE: loopback y base `*_test`):
//     subir, idempotencia, tope, candado, texto, tenencia y rol, y el histórico del trabajo.
import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { cargarDashboard, todos } from './_banco-vistas.mjs';
import { soloCodigo } from './_solo-codigo.mjs'; // SCRUM-694: el filtro de comentarios es éste
import { parseBDSegura } from '../scripts/_db-guard.mjs';
import { withMerchant } from './_merchant-fixture.mjs'; // SCRUM-113

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DIST = pathToFileURL(path.join(RAIZ, 'dist')).href + '/';
const leer = (rel) => fs.readFileSync(path.join(RAIZ, rel), 'utf8');

// Mutaciones del catálogo (meta-guard, A3): cada una tumba al menos un test de este fichero.
export const MUTACIONES_QUE_ME_TUMBAN = [
  {
    fichero: 'src/modules/jobs/domain/fotosDelParte.ts',
    de: 'export const FOTOS_MAX_POR_PARTE = 10;',
    a: 'export const FOTOS_MAX_POR_PARTE = 12;',
    cae: 'los topes y los formatos del parte son LOS DEL ALBARÁN',
  },
  {
    fichero: 'src/modules/jobs/domain/fotosDelParte.ts',
    de: '  for (const p of partes) {',
    a: '  for (const p of [...partes].reverse()) {',
    cae: 'el histórico: un grupo por parte en el orden de los partes',
  },
  {
    fichero: 'public/dashboard/js/parteFotos.js',
    de: "    if (!editable && !(fotos && fotos.length)) return '';",
    a: '',
    cae: 'FIRMADO y sin fotos: no se pinta la sección',
  },
  {
    fichero: 'public/dashboard/js/parteDetailView.js',
    de: "      (typeof window.partePintarFotosHtml === 'function' ? window.partePintarFotosHtml(parte, editable) : '') +\n",
    a: '',
    cae: 'BORRADOR: la sección «Fotos» va entre Materiales y las firmas',
  },
  {
    // El candado del servidor desaparece: un parte firmado admitiría fotos nuevas.
    fichero: 'src/modules/jobs/app/routes/partes.routes.ts',
    de: "      return res.status(409).json({ error: 'parte_locked', message: MENSAJES_FOTOS_DEL_PARTE.congelado });",
    a: '      void 0;',
    // El meta-guard corre SIN banco: el caso «RUTAS» sale saltado y la mutación quedaría CIEGA. La mata el
    // caso estructural, que corre siempre; el de RUTAS la mata también cuando hay LIBRO_PG_URL.
    cae: 'el POST de fotos cierra con 409 si el parte ya no es borrador',
  },
];

// ═══ DOMINIO Y CALCO ═══════════════════════════════════════════════════════════════════════════
const dom = await import(DIST + 'modules/jobs/domain/fotosDelParte.js');

test('SCRUM-1938 · los topes y los formatos del parte son LOS DEL ALBARÁN (una regla, dos pantallas)', () => {
  const alb = leer('src/modules/jobs/app/routes/albaranes.routes.ts');
  // SUELO: el instrumento ve las tres constantes del albarán; si no, no está comparando nada.
  const mime = /const FOTO_MIME_ALLOWLIST = \[([^\]]+)\]/.exec(alb);
  const bytes = /const FOTO_MAX_BYTES = ([\d\s*]+);/.exec(alb);
  const tope = /const FOTOS_MAX_POR_ALBARAN = (\d+);/.exec(alb);
  assert.ok(mime && bytes && tope, 'SUELO: no se encuentran las constantes del albarán');
  assert.deepEqual([...dom.FOTO_MIME_ALLOWLIST_PARTE], mime[1].split(',').map((s) => s.trim().replace(/'/g, '')));
  assert.equal(dom.FOTO_MAX_BYTES_PARTE, Function(`return ${bytes[1]}`)());
  assert.equal(dom.FOTOS_MAX_POR_PARTE, Number(tope[1]));
  // Los literales reutilizados son, letra a letra, los del albarán.
  for (const k of ['demasiadoGrande', 'formato', 'vacia']) {
    assert.ok(alb.includes(`'${dom.MENSAJES_FOTOS_DEL_PARTE[k]}'`), `🔴 «${dom.MENSAJES_FOTOS_DEL_PARTE[k]}» no es el literal del albarán`);
  }
});

test('SCRUM-1938 · los dos 409 son los FIRMADOS (nº48), letra a letra', () => {
  assert.equal(dom.MENSAJES_FOTOS_DEL_PARTE.congelado, 'Un parte firmado está congelado: no admite fotos nuevas.');
  assert.equal(dom.MENSAJES_FOTOS_DEL_PARTE.tope, 'Máximo 10 fotos por parte.');
  assert.ok(dom.MENSAJES_FOTOS_DEL_PARTE.tope.includes(` ${dom.FOTOS_MAX_POR_PARTE} `), '🔴 la frase del tope dice otro número que el tope');
});

test('SCRUM-1938 · el texto de la foto: vacío = null (foto sin texto), se recorta, y lo que no es texto o pasa del tope se rechaza', () => {
  assert.deepEqual(dom.textoDeFoto(undefined), { ok: true, valor: null });
  assert.deepEqual(dom.textoDeFoto(null), { ok: true, valor: null });
  assert.deepEqual(dom.textoDeFoto('   '), { ok: true, valor: null });
  assert.deepEqual(dom.textoDeFoto('  Antes  '), { ok: true, valor: 'Antes' });
  assert.deepEqual(dom.textoDeFoto(7), { ok: false });
  assert.deepEqual(dom.textoDeFoto('x'.repeat(dom.TEXTO_FOTO_MAX)), { ok: true, valor: 'x'.repeat(dom.TEXTO_FOTO_MAX) });
  assert.deepEqual(dom.textoDeFoto('x'.repeat(dom.TEXTO_FOTO_MAX + 1)), { ok: false }, '🔴 no se recorta en silencio');
});

test('SCRUM-1938 · el histórico: un grupo por parte en el orden de los partes, sin grupos vacíos y sin fotos ajenas', () => {
  const partes = [{ id: 3, numero: 'PT-3', fecha: '2026-12-03' }, { id: 2, numero: 'PT-2', fecha: '2026-12-02' }, { id: 1, numero: 'PT-1', fecha: '2026-12-01' }];
  const f = (id, entityId) => ({ id, entityId, url: `/admin/attachments/${id}`, mime: 'image/jpeg', texto: null, createdAt: `2026-12-0${entityId}T10:0${id % 10}:00Z` });
  const grupos = dom.agruparFotosPorParte(partes, [f(10, 1), f(11, 3), f(12, 1), f(99, 42)]);
  assert.deepEqual(grupos.map((g) => g.parteId), [3, 1], '🔴 un grupo por parte CON fotos, en el orden de los partes');
  assert.deepEqual(grupos[1].fotos.map((x) => x.id), [10, 12], 'dentro del grupo, en el orden en que llegan');
  assert.ok(!grupos.some((g) => g.fotos.some((x) => x.id === 99)), '🔴 la foto de un parte que no es de este trabajo no se cuela');
  assert.deepEqual(dom.agruparFotosPorParte(partes, []), []);
});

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

function pintar(parte) {
  const b = cargarDashboard(RAIZ);
  const c = b.mk('div');
  assert.equal(b.ctx.renderParte(c, parte), true, '🔴 SUELO: la vista se negó a pintar');
  return { b, c };
}

test('SCRUM-1938 · los cuatro rótulos de la pantalla son los firmados (nº48), letra a letra', () => {
  const b = cargarDashboard(RAIZ);
  assert.deepEqual({ ...b.ctx.TEXTOS_FOTOS_DEL_PARTE }, {
    titulo: 'Fotos', hacerFoto: '📷 Hacer o elegir foto', queSeVe: '¿Qué se ve? (opcional)', sinFotos: 'Aún no hay fotos.',
  });
  // Cada uno con su firma EN SU LÍNEA (SCRUM-1215f).
  const fuente = leer('public/dashboard/js/parteFotos.js');
  // El del botón cambió de letra en SCRUM-2045, con SU firma: la vieja (23182) ya no lo ampara.
  for (const [t, firma] of [
    ['📷 Hacer o elegir foto', 23478],
    ['¿Qué se ve? (opcional)', 23182],
    ['Aún no hay fotos.', 23182],
  ]) {
    const linea = fuente.split('\n').find((l) => l.includes(`'${t}'`));
    assert.ok(linea && new RegExp(`APROBADO .*SCRUM-1656 comentario ${firma}\\b`).test(linea), `🔴 «${t}» sin su firma en la línea`);
  }
});

test('SCRUM-1938 · BORRADOR: la sección «Fotos» va entre Materiales y las firmas, con «📷 Hacer o elegir foto» y la galería en orden', () => {
  const { c } = pintar(PARTE);
  const orden = todos(c).filter((n) => attr(n, 'data-parte-bloque') === 'materiales' || attr(n, 'data-parte-fotos') === '1' || attr(n, 'data-parte-lateral') === '1')
    .map((n) => attr(n, 'data-parte-bloque') || (attr(n, 'data-parte-fotos') ? 'fotos' : 'lateral'));
  assert.deepEqual(orden, ['materiales', 'fotos', 'lateral'], '🔴 las fotos van DESPUÉS de Materiales y ANTES de las firmas');
  const sec = conAttr(c, 'data-parte-fotos', '1')[0];
  assert.ok(textoDe(sec).startsWith('Fotos'), 'el título de la sección');
  assert.equal(conAttr(sec, 'data-parte-foto-hacer', '1').length, 1, '🔴 falta «📷 Hacer o elegir foto»');
  assert.equal(textoDe(conAttr(sec, 'data-parte-foto-hacer', '1')[0]), '📷 Hacer o elegir foto');
  const fichero = conAttr(sec, 'data-parte-foto-fichero', '1')[0];
  assert.ok(fichero, 'falta el input de cámara');
  // SCRUM-2045 (petición del PILOTO-1, 11-dic-2026): sin `capture`, el móvil deja hacer la foto O
  // elegirla de la galería. Hasta entonces este test fijaba lo contrario (abrir la cámara trasera).
  assert.equal(attr(fichero, 'capture'), null, '🔴 lleva capture: en el móvil no deja elegir de la galería');
  assert.deepEqual(conAttr(sec, 'data-parte-foto').map((n) => attr(n, 'data-parte-foto')), ['501', '502'], 'cronológico, como llegan');
  const casillas = conAttr(sec, 'data-parte-foto-texto');
  assert.equal(casillas.length, 2, '🔴 en borrador cada foto tiene su casilla de texto');
  assert.equal(attr(casillas[0], 'placeholder'), '¿Qué se ve? (opcional)');
  assert.equal(attr(casillas[0], 'value'), 'Antes');
  const img = todos(sec).find((n) => n.tagName === 'IMG');
  assert.equal(attr(img, 'src'), '/admin/attachments/501', 'la miniatura se sirve por la ruta con tenencia');
});

test('SCRUM-1938 · FIRMADO: misma galería en SOLO LECTURA (ni botón ni casillas), con el texto o «—»', () => {
  const { c } = pintar(FIRMADO);
  const sec = conAttr(c, 'data-parte-fotos', '1')[0];
  assert.ok(sec, '🔴 un parte firmado CON fotos las enseña');
  assert.equal(conAttr(sec, 'data-parte-foto-hacer').length, 0, '🔴 un parte firmado no ofrece «Hacer o elegir foto» (el servidor diría 409)');
  assert.equal(conAttr(sec, 'data-parte-foto-texto').length, 0, '🔴 ni deja cambiar el texto');
  const pies = todos(sec).filter((n) => String(n.className || '').includes('parte-foto-pie')).map(textoDe);
  assert.deepEqual(pies, ['Antes', '—']);
});

test('SCRUM-1938 · FIRMADO y sin fotos: no se pinta la sección · BORRADOR sin poder leerlas (`null`): botón y sin galería', () => {
  assert.equal(conAttr(pintar({ ...FIRMADO, fotos: [] }).c, 'data-parte-fotos').length, 0);
  assert.equal(conAttr(pintar({ ...FIRMADO, fotos: null }).c, 'data-parte-fotos').length, 0);
  const { c } = pintar({ ...PARTE, fotos: null });
  assert.equal(conAttr(c, 'data-parte-foto-hacer', '1').length, 1, 'el botón sigue: hacer una foto no depende de leer las de antes');
  assert.equal(conAttr(c, 'data-parte-foto').length, 0);
});

test('SCRUM-1938 · subir: reduce con `fotoParaGuardar`, manda POST a SU parte y repinta la galería con lo que dice el servidor', async () => {
  const b = cargarDashboard(RAIZ);
  const c = b.mk('div');
  const pedidas = [];
  let fotos = FOTOS.slice(0, 1);
  const apiRequest = async (ruta, o = {}) => {
    pedidas.push({ metodo: (o.method || 'GET').toUpperCase(), ruta, cuerpo: o.body ? JSON.parse(o.body) : null });
    if (ruta === '/admin/partes/17' && !o.method) return { ...PARTE, fotos };
    if (ruta === '/admin/partes/17/fotos' && o.method === 'POST') { fotos = FOTOS.slice(); return { ok: true, attachmentId: 502 }; }
    if (ruta === '/admin/partes/17/fotos' && !o.method) return fotos;
    throw new Error('ruta no esperada: ' + ruta);
  };
  let reducida = 0;
  b.ctx.fotoParaGuardar = async () => { reducida++; return 'data:image/jpeg;base64,/9j/AAAA'; };
  assert.equal(await b.ctx.renderParteDetailView(c, 17, { apiRequest }), true, 'SUELO: la ficha no se pintó');
  assert.deepEqual(pedidas.map((p) => `${p.metodo} ${p.ruta}`), ['GET /admin/partes/17'], 'al abrir, la ficha pide UNA cosa (contrato de SCRUM-1697): las fotos vienen con el parte');
  const fichero = conAttr(c, 'data-parte-foto-fichero', '1')[0];
  fichero.files = [{ name: 'obra.jpg', type: 'image/jpeg', size: 1234 }];
  fichero.disparar('change');
  await esperar();
  assert.equal(reducida, 1, '🔴 la foto no pasó por `fotoParaGuardar` (la misma regla de tamaño que el gasto)');
  const post = pedidas.find((p) => p.metodo === 'POST');
  assert.ok(post, '🔴 no se subió nada');
  assert.equal(post.ruta, '/admin/partes/17/fotos');
  assert.deepEqual(post.cuerpo, { data: 'data:image/jpeg;base64,/9j/AAAA', mime: 'image/jpeg' });
  assert.deepEqual(conAttr(c, 'data-parte-foto').map((n) => attr(n, 'data-parte-foto')), ['501', '502'], '🔴 la foto subida no aparece al final');
});

test('SCRUM-1938 · el 409 del servidor se DICE con su frase firmada, y el texto que no se guardó vuelve a lo guardado', async () => {
  const b = cargarDashboard(RAIZ);
  const c = b.mk('div');
  const pedidas = [];
  const error409 = (message) => Object.assign(new Error(message), { status: 409, data: { error: 'parte_locked', message } });
  const apiRequest = async (ruta, o = {}) => {
    pedidas.push({ metodo: (o.method || 'GET').toUpperCase(), ruta, cuerpo: o.body ? JSON.parse(o.body) : null });
    if (ruta === '/admin/partes/17' && !o.method) return { ...PARTE };
    if (ruta === '/admin/partes/17/fotos' && o.method === 'POST') throw error409('Un parte firmado está congelado: no admite fotos nuevas.');
    if (ruta === '/admin/partes/17/fotos/501' && o.method === 'PATCH') throw error409('firmado');
    throw new Error('ruta no esperada: ' + ruta);
  };
  b.ctx.fotoParaGuardar = async () => 'data:image/png;base64,iVBORw0KGgo=';
  await b.ctx.renderParteDetailView(c, 17, { apiRequest });
  const fichero = conAttr(c, 'data-parte-foto-fichero', '1')[0];
  fichero.files = [{ name: 'x.png', type: 'image/png', size: 10 }];
  fichero.disparar('change');
  await esperar();
  const aviso = conAttr(c, 'data-parte-fotos-aviso', '1')[0];
  assert.equal(aviso.hidden, false, '🔴 el rechazo no se enseña');
  assert.equal(textoDe(aviso), 'Un parte firmado está congelado: no admite fotos nuevas.');

  const casilla = conAttr(c, 'data-parte-foto-texto', '501')[0];
  casilla.value = 'Después';
  casilla.disparar('change');
  await esperar();
  const patch = pedidas.find((p) => p.metodo === 'PATCH');
  assert.deepEqual(patch && patch.cuerpo, { texto: 'Después' }, 'el PATCH lleva SOLO el texto');
  assert.equal(casilla.value, 'Antes', '🔴 el texto que el servidor rechazó se quedaba en pantalla como guardado');
});

test('SCRUM-1938 · el TRABAJO: pestaña «Fotos» tras «Partes», agrupada por parte, y «Aún no hay fotos.» si no hay', async () => {
  const montar = async (grupos) => {
    const b = cargarDashboard(RAIZ);
    const job = {
      id: 7, status: 'en_curso', createdAt: '2026-12-01T09:00:00Z', titulo: 'Avería calentador',
      customer: { id: 3, name: 'Sr. Ruiz' }, asignados: [], operario: null, quoteId: null, quote: null,
      albaranes: [], partes: [{ id: 17, numero: 'PT-2026-009', fecha: '2026-12-03T08:00:00Z', estado: 'borrador' }],
      notes: '', direccion: null, invoices: [],
    };
    const pedidas = [];
    b.ctx.apiRequest = async (u) => {
      pedidas.push(u);
      if (/^\/admin\/jobs\/7\/fotos$/.test(u)) return { grupos };
      if (/\/admin\/jobs\/7\/gastos$/.test(u)) return { gastos: [] };
      if (/^\/admin\/jobs\/7$/.test(u)) return job;
      if (/\/admin\/team/.test(u)) return [];
      if (/\/admin\/partes/.test(u)) return { partes: [] };
      return {};
    };
    b.ctx.appUserRole = 'tecnico';
    const { pintarVista } = await import('./_banco-vistas.mjs');
    const r = await pintarVista(b, 'renderJobDetailView', 7);
    assert.equal(r.error, null, `SUELO: la ficha no monta (${r.error && r.error.message})`);
    await esperar();
    return { cuerpo: b.ctx.document.body, pedidas };
  };
  const { cuerpo, pedidas } = await montar([{ parteId: 17, numero: 'PT-2026-009', fecha: '2026-12-03T08:00:00Z', fotos: FOTOS }]);
  assert.ok(pedidas.includes('/admin/jobs/7/fotos'), '🔴 la ficha no pide el histórico de fotos');
  const pestanas = todos(cuerpo).filter((n) => attr(n, 'role') === 'tab').map(textoDe);
  const iP = pestanas.indexOf('Partes');
  assert.ok(iP >= 0, 'SUELO: hay pestaña «Partes»');
  assert.equal(pestanas[iP + 1], 'Fotos', `🔴 la pestaña «Fotos» va tras «Partes» (${pestanas.join(' · ')})`);
  const grupo = conAttr(cuerpo, 'data-trabajo-fotos-parte', '17')[0];
  assert.ok(grupo, '🔴 no hay grupo del parte');
  assert.ok(textoDe(grupo).startsWith('PT-2026-009 · '), 'el grupo se rotula con el número del parte y su fecha');
  assert.equal(conAttr(grupo, 'data-parte-foto').length, 2);
  assert.equal(conAttr(grupo, 'data-parte-foto-texto').length, 0, 'en el trabajo, solo lectura');

  const vacio = await montar([]);
  const p = conAttr(vacio.cuerpo, 'data-trabajo-fotos-vacio', '1')[0];
  assert.equal(p && textoDe(p), 'Aún no hay fotos.');
});

test('SCRUM-1938 · sin `style=` en línea ni `cssText` en la pieza nueva (regla 4 / A7)', () => {
  const fuente = leer('public/dashboard/js/parteFotos.js');
  assert.ok(fuente.includes('parte-fotos-galeria'), 'SUELO: es el fichero de la pieza');
  // SCRUM-694: los comentarios fuera con `soloCodigo` (las cadenas se quedan: ahí vive el `style=` del HTML).
  assert.ok(!/style\s*=|cssText|\.style\./.test(soloCodigo(fuente, 'parteFotos.js')), '🔴 estilo en línea en parteFotos.js');
});

// Sin banco, por el FUENTE: el candado del POST está y responde la frase firmada. El comportamiento entero
// (un parte firmado devuelve 409 y no escribe) lo mide el caso de RUTAS contra Postgres desechable.
test('SCRUM-1938 · el POST de fotos cierra con 409 si el parte ya no es borrador (sin banco, por el fuente)', () => {
  const src = soloCodigo(leer('src/modules/jobs/app/routes/partes.routes.ts'), 'partes.routes.ts');
  const ini = src.indexOf("router.post('/:id/fotos'");
  const fin = src.indexOf("router.get('/:id/fotos'", ini);
  assert.ok(ini > 0 && fin > ini, '🔴 CIEGO: no encuentro el POST de fotos o su final');
  const cuerpo = src.slice(ini, fin);
  const candado = cuerpo.indexOf('puedeEditarContenido(');
  const cierre = cuerpo.indexOf("res.status(409).json({ error: 'parte_locked', message: MENSAJES_FOTOS_DEL_PARTE.congelado })");
  assert.ok(candado > 0, '🔴 el POST de fotos no pregunta por el candado del contenido');
  assert.ok(cierre > candado, '🔴 el POST de fotos no cierra con el 409 firmado tras el candado: un parte firmado admitiría fotos');
  assert.ok(cierre < cuerpo.indexOf('prisma.attachment.create('), '🔴 el 409 llega DESPUÉS de escribir la foto');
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

// Bytes de verdad, distintos entre sí (los suficientes para que no casen por tamaño por accidente).
const foto = (semilla) => crypto.createHash('sha256').update(String(semilla)).digest().toString('base64');

test('SCRUM-1938 · RUTAS: subir, idempotencia, tope, candado, texto, tenencia y rol, e histórico del trabajo',
  { skip: !URL_BANCO && 'sin LIBRO_PG_URL (banco desechable) · receta en docs/RUNBOOKS.md' }, async () => {
    const { prisma } = await import(DIST + 'core/db/prisma.js');
    const { app } = await import(DIST + 'app.js');
    const server = app.listen(0);
    await new Promise((r) => server.once('listening', r));
    const base = `http://127.0.0.1:${server.address().port}`;
    const stamp = Date.now();
    try {
      await withMerchant(prisma, { name: 'QA 1938', email: `qa-1938-${stamp}@test.local` }, async (m) => {
        await withMerchant(prisma, { name: 'QA 1938 otro', email: `qa-1938b-${stamp}@test.local` }, async (otro) => {
          const tecA = await prisma.teamMember.create({ data: { merchantId: m.id, name: 'Técnico A', email: `tec-1938-a-${stamp}@test.local`, role: 'tecnico', status: 'active' } });
          const tecB = await prisma.teamMember.create({ data: { merchantId: m.id, name: 'Técnico B', email: `tec-1938-b-${stamp}@test.local`, role: 'tecnico', status: 'active' } });
          const cliente = await prisma.customer.create({ data: { merchantId: m.id, name: 'Cliente 1938' } });
          const jobA = await prisma.job.create({ data: { merchantId: m.id, customerId: cliente.id, status: 'en_curso', titulo: 'De A', operarioId: tecA.id } });
          const jobB = await prisma.job.create({ data: { merchantId: m.id, customerId: cliente.id, status: 'en_curso', titulo: 'De B', operarioId: tecB.id } });
          let n = 0;
          const parte = (jobId, extra = {}) => prisma.parteTrabajo.create({
            data: { merchantId: m.id, jobId, customerId: cliente.id, numero: `T1938-${++n}`, fecha: new Date(Date.now() + n * 1000),
              lineas: [{ bloque: 'mano_obra', unds: 1, descripcion: 'Grifo' }], tecnicos: [], estado: 'borrador', ...extra },
          });
          const p1 = await parte(jobA.id);
          const p2 = await parte(jobA.id);
          const pFirmado = await parte(jobA.id, { estado: 'firmado' });
          const pDeB = await parte(jobB.id);

          const mkCookie = async (merchantId, teamMemberId) => {
            const token = 'qa1938-' + crypto.randomBytes(12).toString('hex');
            await prisma.authSession.create({ data: { merchantId, teamMemberId, token, type: 'magic_link', expiresAt: new Date(Date.now() + 600000) } });
            const res = await pedirSinAgente(`${base}/auth/verify?token=${token}`);
            const cookie = (res.headers.get('set-cookie') || '').split(';')[0];
            assert.ok(cookie.startsWith('pf_session='), 'no se obtuvo cookie de sesión');
            return cookie;
          };
          const cA = await mkCookie(m.id, tecA.id);
          const cAdmin = await mkCookie(m.id, null);
          const cOtro = await mkCookie(otro.id, null);
          const llamar = async (cookie, metodo, ruta, cuerpo) => {
            const r = await pedirSinAgente(`${base}${ruta}`, {
              method: metodo, headers: { cookie, 'content-type': 'application/json' },
              ...(cuerpo === undefined ? {} : { body: JSON.stringify(cuerpo) }),
            });
            return { status: r.status, body: await r.json().catch(() => null) };
          };
          const subir = (cookie, parteId, semilla, extra = {}) => llamar(cookie, 'POST', `/admin/partes/${parteId}/fotos`, { mime: 'image/jpeg', data: foto(semilla), ...extra });
          const filas = (parteId) => prisma.attachment.findMany({ where: { merchantId: m.id, entityType: 'parte', entityId: parteId }, orderBy: { id: 'asc' } });

          // ── SUBIR (el técnico, en SU parte) ─────────────────────────────────────────────
          const r1 = await subir(cA, p1.id, 'a', { texto: '  Antes  ' });
          assert.equal(r1.status, 201, `control: A sube a su parte (${JSON.stringify(r1.body)})`);
          const [f1] = await filas(p1.id);
          assert.equal(f1.texto, 'Antes', 'el texto viaja con la foto, recortado');
          assert.equal(f1.kind, 'photo');
          assert.equal(f1.url, `/admin/attachments/${f1.id}`);
          // ── IDEMPOTENTE ────────────────────────────────────────────────────────────────
          const rDup = await subir(cA, p1.id, 'a', { texto: 'otro' });
          assert.equal(rDup.status, 200, '🔴 la misma foto dos veces crea otra fila');
          assert.equal(rDup.body.already, true);
          assert.equal(rDup.body.attachmentId, f1.id);
          assert.equal((await filas(p1.id)).length, 1);
          assert.equal((await filas(p1.id))[0].texto, 'Antes', 'la repetida no pisa el texto');
          // ── FORMATO Y TAMAÑO (literales del albarán) ────────────────────────────────────
          const rMime = await llamar(cA, 'POST', `/admin/partes/${p1.id}/fotos`, { mime: 'image/gif', data: foto('g') });
          assert.equal(rMime.status, 415);
          assert.equal(rMime.body.message, 'Formatos permitidos: JPEG, PNG o WebP.');
          // ── GET: lista y detalle ───────────────────────────────────────────────────────
          await subir(cA, p1.id, 'b');
          const lista = await llamar(cA, 'GET', `/admin/partes/${p1.id}/fotos`);
          assert.equal(lista.status, 200);
          assert.deepEqual(lista.body.map((x) => x.texto), ['Antes', null], 'cronológico, con su texto');
          assert.deepEqual(Object.keys(lista.body[0]).sort(), ['createdAt', 'id', 'mime', 'texto', 'url'], '🔴 ni bytes ni sha en el cable');
          const detalle = await llamar(cA, 'GET', `/admin/partes/${p1.id}`);
          assert.deepEqual(detalle.body.fotos.map((x) => x.id), lista.body.map((x) => x.id), 'el GET del parte trae las MISMAS fotos');
          // ── TEXTO (PATCH) ──────────────────────────────────────────────────────────────
          const fId = lista.body[1].id;
          const rTexto = await llamar(cA, 'PATCH', `/admin/partes/${p1.id}/fotos/${fId}`, { texto: 'Después' });
          assert.equal(rTexto.status, 200);
          assert.equal(rTexto.body.texto, 'Después');
          assert.equal((await llamar(cA, 'PATCH', `/admin/partes/${p1.id}/fotos/${fId}`, { texto: 'x', mime: 'image/png' })).status, 400, 'solo el texto');
          assert.equal((await llamar(cA, 'PATCH', `/admin/partes/${p2.id}/fotos/${fId}`, { texto: 'x' })).status, 404, '🔴 la foto de OTRO parte no se edita por este');
          // ── TOPE: 10 ───────────────────────────────────────────────────────────────────
          for (let i = 0; i < 8; i++) assert.equal((await subir(cA, p1.id, `t${i}`)).status, 201);
          const rTope = await subir(cA, p1.id, 'once');
          assert.equal(rTope.status, 409);
          assert.equal(rTope.body.error, 'max_fotos');
          assert.equal(rTope.body.message, 'Máximo 10 fotos por parte.');
          assert.equal((await subir(cA, p1.id, 'a')).status, 200, 'una repetida con el cupo lleno sigue siendo idempotente, no un 409');
          // ── CANDADO: un parte FIRMADO ──────────────────────────────────────────────────
          const rFirm = await subir(cA, pFirmado.id, 'f');
          assert.equal(rFirm.status, 409);
          assert.equal(rFirm.body.error, 'parte_locked');
          assert.equal(rFirm.body.message, 'Un parte firmado está congelado: no admite fotos nuevas.');
          assert.equal((await filas(pFirmado.id)).length, 0, '🔴 el 409 dejó fila');
          await prisma.attachment.create({ data: { merchantId: m.id, entityType: 'parte', entityId: pFirmado.id, kind: 'photo', url: '', mime: 'image/jpeg', texto: 'vieja' } });
          const [vieja] = await filas(pFirmado.id);
          const rTextoFirm = await llamar(cA, 'PATCH', `/admin/partes/${pFirmado.id}/fotos/${vieja.id}`, { texto: 'cambio' });
          assert.equal(rTextoFirm.status, 409, '🔴 el texto de un parte firmado se cambia');
          assert.equal((await filas(pFirmado.id))[0].texto, 'vieja');
          // ── TENENCIA Y ROL ─────────────────────────────────────────────────────────────
          const fallos = [];
          const fuga = (fn) => { try { fn(); } catch (e) { fallos.push(String(e.message).split('\n')[0]); } };
          const rAjena = await subir(cA, pDeB.id, 'ajena');
          fuga(() => assert.equal(rAjena.status, 404, '🔴 A sube fotos al parte de B'));
          const vistasDeA = await llamar(cA, 'GET', `/admin/partes/${pDeB.id}/fotos`);
          fuga(() => assert.equal(vistasDeA.status, 404, '🔴 A lista las fotos del parte de B'));
          const rOtro = await subir(cOtro, p1.id, 'otro-merchant');
          fuga(() => assert.equal(rOtro.status, 404, '🔴 otro merchant sube al parte'));
          const lOtro = await llamar(cOtro, 'GET', `/admin/partes/${p1.id}/fotos`);
          fuga(() => assert.equal(lOtro.status, 404, '🔴 otro merchant lista las fotos'));
          const pOtro = await llamar(cOtro, 'PATCH', `/admin/partes/${p1.id}/fotos/${fId}`, { texto: 'pisado' });
          fuga(() => assert.equal(pOtro.status, 404, '🔴 otro merchant cambia un texto'));
          assert.equal((await subir(cAdmin, pDeB.id, 'admin')).status, 201, 'control: el propietario sube a cualquiera de su empresa');
          // ── HISTÓRICO DEL TRABAJO ──────────────────────────────────────────────────────
          await subir(cA, p2.id, 'p2-a', { texto: 'Cuadro' });
          const hist = await llamar(cA, 'GET', `/admin/jobs/${jobA.id}/fotos`);
          assert.equal(hist.status, 200);
          // p2 es más reciente que p1 (fecha); pFirmado más aún, con la foto vieja.
          assert.deepEqual(hist.body.grupos.map((g) => g.parteId), [pFirmado.id, p2.id, p1.id], 'partes más recientes primero, solo los que tienen fotos');
          assert.equal(hist.body.grupos[2].fotos.length, 10);
          assert.equal(hist.body.grupos[1].fotos[0].texto, 'Cuadro');
          const histB = await llamar(cA, 'GET', `/admin/jobs/${jobB.id}/fotos`);
          fuga(() => assert.equal(histB.status, 404, '🔴 A ve el histórico del trabajo de B'));
          const histOtro = await llamar(cOtro, 'GET', `/admin/jobs/${jobA.id}/fotos`);
          fuga(() => assert.equal(histOtro.status, 404, '🔴 otro merchant ve el histórico'));
          const histAdminB = await llamar(cAdmin, 'GET', `/admin/jobs/${jobB.id}/fotos`);
          assert.deepEqual(histAdminB.body.grupos.map((g) => g.parteId), [pDeB.id], 'control: el propietario ve el de B');
          assert.deepEqual(fallos, [], `🔴 ${fallos.length} fuga(s):\n  ${fallos.join('\n  ')}`);
          await prisma.attachment.deleteMany({ where: { merchantId: { in: [m.id, otro.id] } } });
        });
      });
    } finally {
      server.closeAllConnections?.();
      server.close();
      await prisma.$disconnect().catch(() => {});
    }
  });
