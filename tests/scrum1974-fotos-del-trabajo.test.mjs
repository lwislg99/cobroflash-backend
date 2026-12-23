// SCRUM-1974 · FOTOS DEL TRABAJO — añadir y quitar desde la pestaña «Fotos» de la ficha del trabajo.
//
// Literal del fundador (8-dic, probando staging): «las fotos no se pueden añadir ni eliminar en el trabajo
// completo». La pestaña era un escaparate de las fotos de los partes.
//
//   ① «📷 Hacer foto» en la pestaña: al parte en BORRADOR más reciente (la ruta de SCRUM-1938, tal cual); si
//     no hay ninguno, al TRABAJO (`entityType: 'job'`, sin ALTER: `attachments` es polimórfico).
//   ② «Quitar» con las reglas de siempre: parte en borrador sí (con su pregunta; 409 si se firmó entretanto,
//     y la foto se queda), parte firmado no se ofrece; las del trabajo, con «¿Quitar esta foto del trabajo?».
//   ③ El visor de SCRUM-1945, tal cual, también sobre las fotos del trabajo.
//   ④ Tenencia: merchant + `findTrabajo` (técnico: SUS trabajos) en las tres rutas.
//
// Tres textos nuevos, firmados por delegación del fundador (SCRUM-1656 c.23245).
//
// Tres bancos: DOMINIO (dist), PANTALLA (`_banco-vistas.mjs`) y RUTAS contra Postgres desechable (`LIBRO_PG_URL`).
import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import ts from 'typescript'; // SCRUM-2013: el localizador de la escritura del POST, por AST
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
    // El DELETE del trabajo deja de atarse al tipo: borraría la foto de un PARTE (firmado incluido).
    fichero: 'src/modules/jobs/app/routes/jobs.routes.ts',
    de: "      where: { id: fotoId, merchantId: req.merchantId, entityType: 'job', entityId: job.id },",
    a: "      where: { id: fotoId, merchantId: req.merchantId, entityId: job.id },",
    cae: 'el POST y el DELETE del trabajo pasan por `findTrabajo` y quedan atados a merchant + tipo + ESTE trabajo',
  },
  {
    fichero: 'public/dashboard/js/parteFotos.js',
    // Un parte FIRMADO ofrecería «Quitar» en la pestaña del trabajo (el servidor diría 409).
    de: "            pintarGaleria(fotos, g.editable === true, false) + '</div>';",
    a: "            pintarGaleria(fotos, true, false) + '</div>';",
    cae: 'PANTALLA · parte en borrador: «Quitar» pregunta y va a la ruta del PARTE; parte firmado: sin «Quitar»',
  },
  {
    fichero: 'src/modules/jobs/domain/fotosDelParte.ts',
    de: '  const borrador = partes.find((p) => p.editable === true);',
    a: '  const borrador = partes.find((p) => p.editable !== undefined);',
    cae: 'DOMINIO · la foto va al parte en BORRADOR más reciente; sin ninguno, al trabajo',
  },
  {
    // SCRUM-2013 (a) · el POST escribe ANTES de `findTrabajo`: el candado llegaría tarde.
    fichero: 'src/modules/jobs/app/routes/jobs.routes.ts',
    de: "router.post('/:id/fotos', async (req, res) => {\n  try {\n    const found = await findTrabajo(req);",
    a: "router.post('/:id/fotos', async (req, res) => {\n  try {\n    await prisma.attachment.create({ data: {} as any });\n    const found = await findTrabajo(req);",
    cae: 'el POST y el DELETE del trabajo pasan por `findTrabajo` y quedan atados a merchant + tipo + ESTE trabajo',
  },
  {
    // SCRUM-2013 (b) · `tx.attachment.create(` FUERA de cualquier `prisma.$transaction`: el `tx` ya no es una
    // transacción, y el localizador no lo puede aceptar.
    fichero: 'src/modules/jobs/app/routes/jobs.routes.ts',
    de: '    const att = await prisma.$transaction(async (tx) => {',
    a: '    const att: any = await (async (tx: any) => {',
    cae: 'el POST y el DELETE del trabajo pasan por `findTrabajo` y quedan atados a merchant + tipo + ESTE trabajo',
  },
];

// ═══ DOMINIO ═══════════════════════════════════════════════════════════════════════════════════
test('DOMINIO · la foto va al parte en BORRADOR más reciente; sin ninguno, al trabajo', async () => {
  const { destinoDeLaFoto } = await import(DIST + 'modules/jobs/domain/fotosDelParte.js');
  // Llegan como en la pestaña: más recientes primero.
  assert.deepEqual(destinoDeLaFoto([
    { id: 9, numero: 'PT-9', editable: false },
    { id: 8, numero: 'PT-8', editable: true },
    { id: 7, numero: 'PT-7', editable: true },
  ]), { tipo: 'parte', parteId: 8, numero: 'PT-8' }, '🔴 no elige el borrador más reciente (o elige uno firmado)');
  assert.deepEqual(destinoDeLaFoto([{ id: 9, numero: 'PT-9', editable: false }]), { tipo: 'trabajo' }, '🔴 con todo firmado no va al trabajo');
  assert.deepEqual(destinoDeLaFoto([]), { tipo: 'trabajo' }, '🔴 sin partes no va al trabajo');
});

test('DOMINIO · el cuerpo de la foto del trabajo se valida con las reglas y los textos del parte', async () => {
  const d = await import(DIST + 'modules/jobs/domain/fotosDelParte.js');
  const png = Buffer.from([0x89, 0x50, 0x4e, 0x47, 1, 2, 3]).toString('base64');
  const ok = d.fotoDelCuerpo({ mime: 'image/png', data: 'data:image/png;base64,' + png, texto: '  Antes  ' });
  assert.equal(ok.ok, true, 'control: una foto buena pasa');
  assert.equal(ok.texto, 'Antes');
  assert.equal(ok.buffer.length, 7, 'el prefijo data-URI se recorta');
  const mal = (b) => { const r = d.fotoDelCuerpo(b); return [r.status, r.error, r.message]; };
  assert.deepEqual(mal({ mime: 'image/gif', data: png }), [415, 'mime_no_permitido', d.MENSAJES_FOTOS_DEL_PARTE.formato]);
  assert.deepEqual(mal({ mime: 'image/png', data: '' }), [400, 'foto_vacia', d.MENSAJES_FOTOS_DEL_PARTE.vacia]);
  assert.deepEqual(mal({ mime: 'image/png', data: png, texto: 'x'.repeat(d.TEXTO_FOTO_MAX + 1) }), [400, 'texto_no_valido', undefined]);
  const grande = Buffer.alloc(d.FOTO_MAX_BYTES_PARTE + 1).toString('base64');
  assert.deepEqual(mal({ mime: 'image/png', data: grande }), [413, 'foto_demasiado_grande', d.MENSAJES_FOTOS_DEL_PARTE.demasiadoGrande]);
});

test('DOMINIO · el tope del trabajo es el de su frase firmada (c.23245), letra a letra', async () => {
  const d = await import(DIST + 'modules/jobs/domain/fotosDelParte.js');
  assert.equal(d.MENSAJES_FOTOS_DEL_TRABAJO.tope, 'Máximo 20 fotos por trabajo.');
  assert.ok(d.MENSAJES_FOTOS_DEL_TRABAJO.tope.includes(String(d.FOTOS_MAX_POR_TRABAJO) + ' '), '🔴 el número de la frase no es el tope');
  const linea = leer('src/modules/jobs/domain/fotosDelParte.ts').split('\n').find((l) => l.includes("'Máximo 20 fotos por trabajo.'"));
  assert.ok(linea && /APROBADO .*SCRUM-1656 comentario 23245/.test(linea), '🔴 la frase del tope sin su firma en la línea');
});

// ═══ PANTALLA ══════════════════════════════════════════════════════════════════════════════════
const attr = (n, a) => (n && n.getAttribute ? n.getAttribute(a) : null);
const textoDe = (n) => todos(n).map((x) => x._texto || '').join('').replace(/\s+/g, ' ').trim();
const conAttr = (raiz, a, v) => todos(raiz).filter((x) => attr(x, a) !== null && (v === undefined || attr(x, a) === v));
const esperar = async (veces = 12) => { for (let i = 0; i < veces; i++) await new Promise((r) => setTimeout(r, 0)); };

const foto = (id, texto = null) => ({ id, url: `/admin/attachments/${id}`, mime: 'image/jpeg', texto, createdAt: '2026-12-03T09:00:00.000Z' });
const JOB = {
  id: 7, status: 'en_curso', createdAt: '2026-12-01T09:00:00Z', titulo: 'Avería calentador',
  customer: { id: 3, name: 'Sr. Ruiz' }, asignados: [], operario: null, quoteId: null, quote: null,
  albaranes: [], partes: [], notes: '', direccion: null, invoices: [],
};

/** La ficha del trabajo montada con `fotos()` como respuesta de `GET /admin/jobs/7/fotos`. */
async function fichaDelTrabajo(fotos, rutas = {}) {
  const b = cargarDashboard(RAIZ);
  const pedidas = [];
  b.ctx.apiRequest = async (u, o = {}) => {
    const metodo = (o.method || 'GET').toUpperCase();
    if (/^\/admin\/jobs\/7\/fotos/.test(u) || /^\/admin\/partes\/\d+\/fotos/.test(u)) pedidas.push(`${metodo} ${u}`);
    const f = rutas[`${metodo} ${u}`];
    if (f) return f(o);
    if (metodo === 'GET' && u === '/admin/jobs/7/fotos') return fotos();
    if (/\/admin\/jobs\/7\/gastos$/.test(u)) return { gastos: [] };
    if (/^\/admin\/jobs\/7$/.test(u)) return JOB;
    if (/\/admin\/team/.test(u)) return [];
    if (/\/admin\/partes/.test(u)) return { partes: [] };
    return {};
  };
  b.ctx.appUserRole = 'tecnico';
  const r = await pintarVista(b, 'renderJobDetailView', 7);
  assert.equal(r.error, null, `SUELO: la ficha no monta (${r.error && r.error.message})`);
  await esperar();
  return { b, cuerpo: b.ctx.document.body, pedidas };
}

const subir = async (b, cuerpo) => {
  b.ctx.fotoParaGuardar = async () => 'data:image/jpeg;base64,AAAA';
  const fichero = conAttr(cuerpo, 'data-trabajo-foto-fichero', '1')[0];
  assert.ok(fichero, 'SUELO: el selector de la cámara');
  fichero.files = [{ type: 'image/jpeg', name: 'x.jpg' }];
  fichero.disparar('change');
  await esperar();
};

test('PANTALLA · los dos rótulos nuevos son los firmados (c.23245), letra a letra y con su firma en la línea', () => {
  const b = cargarDashboard(RAIZ);
  assert.deepEqual({ ...b.ctx.TEXTOS_FOTOS_DEL_TRABAJO }, { delTrabajo: 'Del trabajo', confirmarQuitar: '¿Quitar esta foto del trabajo?' });
  const fuente = leer('public/dashboard/js/parteFotos.js');
  for (const t of Object.values(b.ctx.TEXTOS_FOTOS_DEL_TRABAJO)) {
    const linea = fuente.split('\n').find((l) => l.includes(`'${t}'`));
    assert.ok(linea && /APROBADO .*SCRUM-1656 comentario 23245/.test(linea), `🔴 «${t}» sin su firma en la línea`);
  }
});

test('PANTALLA · con parte en BORRADOR: «Hacer foto» sube a ESE parte (la ruta de 1938) y repinta', async () => {
  let estado = { grupos: [], delTrabajo: [], destino: { tipo: 'parte', parteId: 17, numero: 'PT-2026-009' } };
  const cuerpos = [];
  const { b, cuerpo, pedidas } = await fichaDelTrabajo(() => estado, {
    'POST /admin/partes/17/fotos': (o) => {
      cuerpos.push(JSON.parse(o.body));
      estado = { ...estado, grupos: [{ parteId: 17, numero: 'PT-2026-009', fecha: null, editable: true, fotos: [foto(801)] }] };
      return { ok: true, attachmentId: 801 };
    },
  });
  const hacer = conAttr(cuerpo, 'data-trabajo-foto-hacer', '1')[0];
  assert.ok(hacer, '🔴 la pestaña Fotos del trabajo no ofrece «Hacer foto»');
  assert.equal(textoDe(hacer), '📷 Hacer o elegir foto', 'reutiliza el rótulo firmado del parte (c.23478)');
  assert.equal(conAttr(cuerpo, 'data-trabajo-fotos-vacio', '1').length, 1, 'SUELO: vacío antes de subir');
  await subir(b, cuerpo);
  assert.ok(pedidas.includes('POST /admin/partes/17/fotos'), `🔴 no subió al parte en borrador (${pedidas.join(' · ')})`);
  assert.ok(!pedidas.some((p) => p.startsWith('POST /admin/jobs/')), '🔴 con borrador, subió al trabajo');
  assert.deepEqual(cuerpos, [{ data: 'data:image/jpeg;base64,AAAA', mime: 'image/jpeg' }], 'el cuerpo de siempre (fotoParaGuardar)');
  assert.deepEqual(conAttr(cuerpo, 'data-parte-foto').map((n) => attr(n, 'data-parte-foto')), ['801'], '🔴 la foto subida no aparece');
  assert.equal(conAttr(cuerpo, 'data-trabajo-fotos-vacio', '1').length, 0);
});

test('PANTALLA · SIN parte en borrador: «Hacer foto» sube al TRABAJO y la foto sale en «Del trabajo»', async () => {
  let estado = { grupos: [], delTrabajo: [], destino: { tipo: 'trabajo' } };
  const { b, cuerpo, pedidas } = await fichaDelTrabajo(() => estado, {
    'POST /admin/jobs/7/fotos': () => { estado = { ...estado, delTrabajo: [foto(901, 'Cuadro')] }; return { ok: true, attachmentId: 901 }; },
  });
  await subir(b, cuerpo);
  assert.ok(pedidas.includes('POST /admin/jobs/7/fotos'), `🔴 sin borrador no subió al trabajo (${pedidas.join(' · ')})`);
  const grupo = conAttr(cuerpo, 'data-trabajo-fotos-trabajo', '1')[0];
  assert.ok(grupo, '🔴 las fotos del trabajo no se pintan');
  assert.ok(textoDe(grupo).startsWith('Del trabajo'), '🔴 el grupo sin su rótulo «Del trabajo»');
  assert.equal(conAttr(grupo, 'data-parte-foto-texto').length, 0, 'el texto no se edita en la pestaña del trabajo');
});

test('PANTALLA · el servidor no dice a dónde: NO se ofrece «Hacer foto» (un botón sin destino no se pinta)', async () => {
  const { cuerpo } = await fichaDelTrabajo(() => ({ grupos: [] }));
  assert.equal(conAttr(cuerpo, 'data-trabajo-foto-hacer').length, 0);
  assert.equal(conAttr(cuerpo, 'data-trabajo-fotos-vacio', '1').length, 1, 'el vacío de siempre');
});

test('PANTALLA · parte en borrador: «Quitar» pregunta y va a la ruta del PARTE; parte firmado: sin «Quitar»', async () => {
  let estado = {
    destino: { tipo: 'parte', parteId: 17, numero: 'PT-2026-009' }, delTrabajo: [],
    grupos: [
      { parteId: 17, numero: 'PT-2026-009', fecha: null, editable: true, fotos: [foto(501), foto(502)] },
      { parteId: 16, numero: 'PT-2026-008', fecha: null, editable: false, fotos: [foto(401)] },
    ],
  };
  const { b, cuerpo, pedidas } = await fichaDelTrabajo(() => estado, {
    'DELETE /admin/partes/17/fotos/501': () => {
      estado = { ...estado, grupos: [{ ...estado.grupos[0], fotos: [foto(502)] }, estado.grupos[1]] };
      return [foto(502)];
    },
  });
  const firmado = conAttr(cuerpo, 'data-trabajo-fotos-parte', '16')[0];
  assert.ok(firmado, 'SUELO: el grupo del parte firmado');
  assert.equal(conAttr(firmado, 'data-parte-foto-quitar').length, 0, '🔴 un parte firmado ofrece «Quitar» (el servidor diría 409)');
  const quitar = conAttr(conAttr(cuerpo, 'data-trabajo-fotos-parte', '17')[0], 'data-parte-foto-quitar', '501')[0];
  assert.ok(quitar, '🔴 la foto de un parte en borrador no se puede quitar desde el trabajo');
  assert.equal(textoDe(quitar), 'Quitar');
  const preguntas = [];
  b.ctx.confirm = (t) => { preguntas.push(t); return false; };
  quitar.disparar('click');
  await esperar();
  assert.deepEqual(preguntas, ['¿Quitar esta foto del parte?'], '🔴 no pregunta (o pregunta lo que no es) antes de quitar');
  assert.ok(!pedidas.some((p) => p.startsWith('DELETE')), '🔴 «Cancelar» borró la foto igualmente');
  b.ctx.confirm = () => true;
  quitar.disparar('click');
  await esperar();
  assert.ok(pedidas.includes('DELETE /admin/partes/17/fotos/501'), `🔴 no se pidió el DELETE del parte (${pedidas.join(' · ')})`);
  assert.deepEqual(conAttr(cuerpo, 'data-parte-foto').map((n) => attr(n, 'data-parte-foto')), ['502', '401'], '🔴 la foto quitada sigue en pantalla');
});

test('PANTALLA · quitar rechazado (409, el parte se firmó en otro móvil): se DICE la frase y la foto se queda', async () => {
  const motivo = 'el parte está firmado: su contenido es lo que el cliente firmó y no se puede cambiar';
  const { b, cuerpo } = await fichaDelTrabajo(() => ({
    destino: { tipo: 'trabajo' }, delTrabajo: [],
    grupos: [{ parteId: 17, numero: 'PT-2026-009', fecha: null, editable: true, fotos: [foto(501)] }],
  }), {
    'DELETE /admin/partes/17/fotos/501': () => { throw Object.assign(new Error(motivo), { status: 409, data: { error: 'parte_locked', message: motivo } }); },
  });
  b.ctx.confirm = () => true;
  conAttr(cuerpo, 'data-parte-foto-quitar', '501')[0].disparar('click');
  await esperar();
  const aviso = conAttr(cuerpo, 'data-trabajo-fotos-aviso', '1')[0];
  assert.equal(aviso.hidden, false, '🔴 el rechazo no se enseña');
  assert.equal(textoDe(aviso), motivo);
  assert.deepEqual(conAttr(cuerpo, 'data-parte-foto').map((n) => attr(n, 'data-parte-foto')), ['501'], '🔴 la foto que el servidor NO borró desapareció');
});

test('PANTALLA · foto del TRABAJO: «Quitar» con su pregunta, a SU ruta; y el visor de 1945 abre sobre ellas', async () => {
  let estado = { destino: { tipo: 'trabajo' }, grupos: [], delTrabajo: [foto(901, 'Cuadro'), foto(902)] };
  const { b, cuerpo, pedidas } = await fichaDelTrabajo(() => estado, {
    'DELETE /admin/jobs/7/fotos/901': () => { estado = { ...estado, delTrabajo: [foto(902)] }; return [foto(902)]; },
  });
  const grupo = conAttr(cuerpo, 'data-trabajo-fotos-trabajo', '1')[0];
  conAttr(grupo, 'data-parte-foto-ver', '901')[0].disparar('click');
  const visor = conAttr(b.ctx.document.body, 'data-foto-visor', '1')[0];
  assert.ok(visor, '🔴 la miniatura de una foto del trabajo no abre el visor');
  assert.equal(attr(conAttr(visor, 'data-foto-visor-img', '1')[0], 'src'), '/admin/attachments/901');
  assert.equal(conAttr(visor, 'data-foto-visor-siguiente', '1').length, 1, 'con dos fotos, ‹ ›');
  visor.disparar('click'); // tocar fuera cierra
  const preguntas = [];
  b.ctx.confirm = (t) => { preguntas.push(t); return true; };
  conAttr(grupo, 'data-parte-foto-quitar', '901')[0].disparar('click');
  await esperar();
  assert.deepEqual(preguntas, ['¿Quitar esta foto del trabajo?']);
  assert.ok(pedidas.includes('DELETE /admin/jobs/7/fotos/901'), `🔴 no fue a la ruta del trabajo (${pedidas.join(' · ')})`);
  assert.deepEqual(conAttr(cuerpo, 'data-parte-foto').map((n) => attr(n, 'data-parte-foto')), ['902']);
});

test('PANTALLA · sin `style=` en línea en la pieza, y la lista de la pestaña tiene su CSS', () => {
  const fuente = leer('public/dashboard/js/parteFotos.js');
  assert.ok(fuente.includes('data-trabajo-foto-hacer'), 'SUELO: es el fichero de la pieza');
  assert.ok(!/style\s*=|cssText|\.style\./.test(soloCodigo(fuente, 'parteFotos.js')), '🔴 estilo en línea en parteFotos.js');
  assert.ok(leer('public/dashboard/css/styles.css').includes('.trabajo-fotos-lista {'), '🔴 falta el CSS de .trabajo-fotos-lista');
});

// ═══ RUTAS · por el FUENTE (sin banco) ═════════════════════════════════════════════════════════
/**
 * Dónde se escribe la foto dentro del texto `post` (el manejador, sin comentarios), o -1.
 *   · `prisma.attachment.create(` directo, como nació en SCRUM-1974; o
 *   · `<tx>.attachment.create(` DENTRO del callback de un `prisma.$transaction(async (<tx>) => …)` y con `<tx>`
 *     su parámetro (SCRUM-2013). Por AST: un `tx.attachment.create(` fuera de ese callback no cuenta.
 */
function dondeSeCreaLaFotoDelTrabajo(post) {
  const directa = post.indexOf('prisma.attachment.create(');
  if (directa >= 0) return directa;
  const sf = ts.createSourceFile('post.ts', post, ts.ScriptTarget.Latest, true);
  let donde = -1;
  (function w(n) {
    if (donde < 0 && ts.isCallExpression(n) && ts.isPropertyAccessExpression(n.expression)
        && n.expression.name.text === '$transaction' && n.expression.expression.getText(sf) === 'prisma') {
      const cb = n.arguments[0];
      if (cb && (ts.isArrowFunction(cb) || ts.isFunctionExpression(cb)) && cb.parameters.length === 1
          && ts.isIdentifier(cb.parameters[0].name)) {
        const tx = cb.parameters[0].name.text;
        (function v(m) {
          if (donde < 0 && ts.isCallExpression(m) && m.expression.getText(sf) === `${tx}.attachment.create`) donde = m.getStart(sf);
          ts.forEachChild(m, v);
        })(cb.body);
      }
    }
    ts.forEachChild(n, w);
  })(sf);
  return donde;
}

test('el POST y el DELETE del trabajo pasan por `findTrabajo` y quedan atados a merchant + tipo + ESTE trabajo', () => {
  const src = soloCodigo(leer('src/modules/jobs/app/routes/jobs.routes.ts'), 'jobs.routes.ts');
  const cuerpoDe = (marca) => {
    const ini = src.indexOf(marca);
    assert.ok(ini > 0, `🔴 no está ${marca}`);
    const fin = src.indexOf('router.', ini + 10);
    return src.slice(ini, fin > ini ? fin : undefined);
  };
  for (const marca of ["router.get('/:id/fotos'", "router.post('/:id/fotos'", "router.delete('/:id/fotos/:fotoId'"]) {
    const c = cuerpoDe(marca);
    assert.ok(c.indexOf('findTrabajo(req)') > 0, `🔴 ${marca} no pasa por findTrabajo (tenencia + «es suyo»)`);
  }
  const post = cuerpoDe("router.post('/:id/fotos'");
  // SCRUM-2013 (decisión del orquestador, 15-dic, registrada en docs/master/SCRUM-2013.md): el alta puede ir
  // dentro de una transacción, con el cerrojo del trabajo delante. El LOCALIZADOR acepta entonces
  // `<tx>.attachment.create(` SOLO si `<tx>` es el parámetro de un `prisma.$transaction(async (<tx>) => …)` del
  // mismo manejador y el create está DENTRO de ese callback (por AST). Lo que se EXIGE no cambia.
  const escritura = dondeSeCreaLaFotoDelTrabajo(post);
  assert.ok(escritura >= 0,
    '🔴 el POST no crea la foto con `prisma.attachment.create(` ni con el `tx` de un `prisma.$transaction` de este manejador');
  assert.ok(post.indexOf('findTrabajo(req)') < escritura, '🔴 el POST escribe antes del candado');
  for (const k of ['merchantId: req.merchantId', "entityType: 'job'", 'entityId: job.id']) {
    assert.ok(post.slice(escritura).includes(k), `🔴 la foto del trabajo no se crea con «${k}»`);
  }
  const del = cuerpoDe("router.delete('/:id/fotos/:fotoId'");
  const donde = del.slice(del.indexOf('prisma.attachment.deleteMany('), del.indexOf('})', del.indexOf('prisma.attachment.deleteMany(')));
  for (const k of ['merchantId: req.merchantId', "entityType: 'job'", 'entityId: job.id']) {
    assert.ok(donde.includes(k), `🔴 el borrado no está atado a «${k}» (una foto de PARTE, firmado incluido, se borraría por aquí)`);
  }
  const fn = src.slice(src.indexOf('async function findTrabajo('), src.indexOf("router.get('/:id/fotos'"));
  assert.ok(fn.includes('merchantId: req.merchantId') && fn.includes('seesOnlyOwnJobs(req.userRole)'), '🔴 findTrabajo sin tenencia o sin la regla del técnico');
});

test('las dos rutas nuevas están declaradas para el técnico (SUS trabajos), como el GET', () => {
  const decl = leer('src/core/http/adminRouteDeclarations.ts');
  assert.ok(/method: 'POST',\s+path: '\/admin\/jobs\/:id\/fotos'/.test(decl), '🔴 POST /admin/jobs/:id/fotos sin declarar');
  assert.ok(/method: 'DELETE',\s+path: '\/admin\/jobs\/:id\/fotos\/:fotoId'/.test(decl), '🔴 DELETE /admin/jobs/:id/fotos/:fotoId sin declarar');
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

test('RUTAS · destino, subir y quitar en el trabajo; la de un parte no se borra por aquí; tenencia y técnico',
  { skip: !URL_BANCO && 'sin LIBRO_PG_URL (banco desechable) · receta en docs/RUNBOOKS.md' }, async () => {
    const { prisma } = await import(DIST + 'core/db/prisma.js');
    const { app } = await import(DIST + 'app.js');
    const server = app.listen(0);
    await new Promise((r) => server.once('listening', r));
    const base = `http://127.0.0.1:${server.address().port}`;
    const stamp = Date.now();
    try {
      await withMerchant(prisma, { name: 'QA 1974', email: `qa-1974-${stamp}@test.local` }, async (m) => {
        await withMerchant(prisma, { name: 'QA 1974 otro', email: `qa-1974b-${stamp}@test.local` }, async (otro) => {
          const tecA = await prisma.teamMember.create({ data: { merchantId: m.id, name: 'Técnico A', email: `tec-1974-a-${stamp}@test.local`, role: 'tecnico', status: 'active' } });
          const tecB = await prisma.teamMember.create({ data: { merchantId: m.id, name: 'Técnico B', email: `tec-1974-b-${stamp}@test.local`, role: 'tecnico', status: 'active' } });
          const cliente = await prisma.customer.create({ data: { merchantId: m.id, name: 'Cliente 1974' } });
          const jobA = await prisma.job.create({ data: { merchantId: m.id, customerId: cliente.id, status: 'en_curso', titulo: 'De A', operarioId: tecA.id } });
          const jobB = await prisma.job.create({ data: { merchantId: m.id, customerId: cliente.id, status: 'en_curso', titulo: 'De B', operarioId: tecB.id } });
          let n = 0;
          const parte = (jobId, extra = {}) => prisma.parteTrabajo.create({
            data: { merchantId: m.id, jobId, customerId: cliente.id, numero: `T1974-${++n}`, fecha: new Date(Date.now() + n * 1000),
              lineas: [{ bloque: 'mano_obra', unds: 1, descripcion: 'Grifo' }], tecnicos: [], estado: 'borrador', ...extra },
          });
          const mkCookie = async (merchantId, teamMemberId) => {
            const token = 'qa1974-' + crypto.randomBytes(12).toString('hex');
            await prisma.authSession.create({ data: { merchantId, teamMemberId, token, type: 'magic_link', expiresAt: new Date(Date.now() + 600000) } });
            const res = await pedirSinAgente(`${base}/auth/verify?token=${token}`);
            const cookie = (res.headers.get('set-cookie') || '').split(';')[0];
            assert.ok(cookie.startsWith('pf_session='), 'no se obtuvo cookie de sesión');
            return cookie;
          };
          const cA = await mkCookie(m.id, tecA.id);
          const cOtro = await mkCookie(otro.id, null);
          const llamar = async (cookie, metodo, ruta, cuerpo) => {
            const r = await pedirSinAgente(`${base}${ruta}`, { method: metodo, headers: { cookie, 'content-type': 'application/json' }, body: cuerpo === undefined ? undefined : JSON.stringify(cuerpo) });
            return { status: r.status, body: await r.json().catch(() => null) };
          };
          const png = (k) => Buffer.from([0x89, 0x50, 0x4e, 0x47, k]).toString('base64');

          // ── DESTINO: sin partes → trabajo; con un firmado → trabajo; con borrador → ese parte ─────
          assert.deepEqual((await llamar(cA, 'GET', `/admin/jobs/${jobA.id}/fotos`)).body.destino, { tipo: 'trabajo' });
          const pFirmado = await parte(jobA.id, { estado: 'firmado' });
          assert.deepEqual((await llamar(cA, 'GET', `/admin/jobs/${jobA.id}/fotos`)).body.destino, { tipo: 'trabajo' }, '🔴 un parte firmado es destino');

          // ── SUBIR al trabajo (el técnico, en SU trabajo) e idempotencia ────────────────────────
          const s1 = await llamar(cA, 'POST', `/admin/jobs/${jobA.id}/fotos`, { mime: 'image/png', data: png(1), texto: 'Cuadro' });
          assert.equal(s1.status, 201, `control: A sube una foto a su trabajo (${JSON.stringify(s1.body)})`);
          const s1b = await llamar(cA, 'POST', `/admin/jobs/${jobA.id}/fotos`, { mime: 'image/png', data: png(1) });
          assert.equal(s1b.status, 200);
          assert.equal(s1b.body.already, true, '🔴 la misma foto dos veces crea dos filas');
          const fila = await prisma.attachment.findUnique({ where: { id: s1.body.attachmentId } });
          assert.equal(fila.entityType, 'job');
          assert.equal(fila.entityId, jobA.id);
          assert.equal(fila.texto, 'Cuadro');
          const hist = await llamar(cA, 'GET', `/admin/jobs/${jobA.id}/fotos`);
          assert.deepEqual(hist.body.delTrabajo.map((f) => f.id), [s1.body.attachmentId], '🔴 la foto del trabajo no sale en su pestaña');

          // ── con BORRADOR: destino ese parte, y los grupos dicen cuál es editable ─────────────────
          const pBorr = await parte(jobA.id);
          const fParte = await prisma.attachment.create({ data: { merchantId: m.id, entityType: 'parte', entityId: pBorr.id, kind: 'photo', url: '', mime: 'image/jpeg' } });
          const fFirm = await prisma.attachment.create({ data: { merchantId: m.id, entityType: 'parte', entityId: pFirmado.id, kind: 'photo', url: '', mime: 'image/jpeg' } });
          const h2 = (await llamar(cA, 'GET', `/admin/jobs/${jobA.id}/fotos`)).body;
          assert.deepEqual(h2.destino, { tipo: 'parte', parteId: pBorr.id, numero: pBorr.numero });
          const editables = Object.fromEntries(h2.grupos.map((g) => [g.parteId, g.editable]));
          assert.deepEqual(editables, { [pBorr.id]: true, [pFirmado.id]: false }, '🔴 los grupos no dicen qué parte admite quitar');

          // ── QUITAR por la ruta del trabajo: solo las del trabajo ────────────────────────────────
          const fallos = [];
          const fuga = (fn) => { try { fn(); } catch (e) { fallos.push(String(e.message).split('\n')[0]); } };
          const rParte = await llamar(cA, 'DELETE', `/admin/jobs/${jobA.id}/fotos/${fFirm.id}`);
          fuga(() => assert.equal(rParte.status, 404, '🔴 la foto de un parte FIRMADO se borra por la ruta del trabajo'));
          const rAjeno = await llamar(cA, 'DELETE', `/admin/jobs/${jobB.id}/fotos/${s1.body.attachmentId}`);
          fuga(() => assert.equal(rAjeno.status, 404, '🔴 A entra en el trabajo de B'));
          const rSubeAjeno = await llamar(cA, 'POST', `/admin/jobs/${jobB.id}/fotos`, { mime: 'image/png', data: png(2) });
          fuga(() => assert.equal(rSubeAjeno.status, 404, '🔴 A sube una foto al trabajo de B'));
          const rOtro = await llamar(cOtro, 'DELETE', `/admin/jobs/${jobA.id}/fotos/${s1.body.attachmentId}`);
          fuga(() => assert.equal(rOtro.status, 404, '🔴 otro merchant quita una foto'));
          assert.deepEqual(fallos, [], fallos.join(' · '));
          assert.equal(await prisma.attachment.count({ where: { id: { in: [fFirm.id, fParte.id, s1.body.attachmentId] } } }), 3, '🔴 una ruta ajena borró algo');
          const rOk = await llamar(cA, 'DELETE', `/admin/jobs/${jobA.id}/fotos/${s1.body.attachmentId}`);
          assert.equal(rOk.status, 200, `control: A quita la foto de su trabajo (${JSON.stringify(rOk.body)})`);
          assert.deepEqual(rOk.body, [], 'devuelve las que quedan');
          assert.equal(await prisma.attachment.count({ where: { id: s1.body.attachmentId } }), 0, '🔴 el 200 no borró la fila');
          await prisma.attachment.deleteMany({ where: { merchantId: m.id } });
        });
      });
    } finally {
      server.close();
    }
  });
