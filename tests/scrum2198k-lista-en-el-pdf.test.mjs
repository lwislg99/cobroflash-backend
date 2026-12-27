// tests/scrum2198k-lista-en-el-pdf.test.mjs — SCRUM-2198k
//
// LA LISTA DE COMPROBACIÓN EN EL PDF DEL PARTE, mirada en el PDF de verdad: qué pone, en qué hoja y a qué altura.
// Y que un parte SIN lista da el papel de siempre.
import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import zlib from 'node:zlib';
import { inyectarBase, moduloDeDist, MERCHANT } from './_envio-doblado.mjs';
import { reqDeSesion } from './_arnes-de-router.mjs';
import { imagenes } from './_imagenes-de-prueba.mjs';
import { bien, foto, listaDe, parteBase } from './_parte-con-lista.mjs';

const RUTAS = '../dist/modules/jobs/app/routes/partes.routes.js';
const LISTA_TS = 'src/modules/jobs/infra/partePdfLista.ts';
const PDF_TS = 'src/modules/jobs/infra/partePdf.service.ts';

export const MUTACIONES_QUE_ME_TUMBAN = [
  { fichero: PDF_TS, de: 'bufferPages: !!p.lista })', a: 'bufferPages: true })', cae: 'un parte SIN lista da el papel de siempre' },
  { fichero: PDF_TS, de: 'const pie = [p.lista ? rellenar(', a: 'const pie = [true ? rellenar(', cae: 'un parte SIN lista da el papel de siempre' },
  { fichero: PDF_TS, de: 'if (p.lista && doc.page !== hojaDeAntes) pintarResumen(p.lista, lienzo);', a: '', cae: 'las firmas no se parten ni se quedan solas' },
  { fichero: PDF_TS, de: 'if (!puesta && p.lista) {', a: 'if (false) {', cae: 'cada foto se nombra en su punto' },
  { fichero: LISTA_TS, de: 'if (salta || i === 0) cabecera();', a: 'if (i === 0) cabecera();', cae: 'cada hoja repite la cabecera' },
  { fichero: LISTA_TS, de: 'if (salta || abreSeccion) seccionDe(', a: 'if (abreSeccion) seccionDe(', cae: 'cada hoja repite la cabecera' },
  { fichero: LISTA_TS, de: '    const salta = doc.y + (i === 0 ? CABECERA : 0) + altoTitulos + alto > z.abajo();\n    if (salta) doc.addPage();\n    if (salta || i === 0) cabecera();', a: '    const salta = false;\n    if (i === 0) cabecera();', cae: 'cada hoja repite la cabecera' },
  { fichero: LISTA_TS, de: '    if (i > 0) doc.text(', a: '    if (false) doc.text(', cae: 'cada hoja repite la cabecera' },
  { fichero: LISTA_TS, de: 'R.resultados[r.resultado] : R.sinContestar;', a: "R.resultados[r.resultado] : '';", cae: 'lo que quedó sin contestar' },
  { fichero: LISTA_TS, de: 'x.resultado === r && !pendientes.has(clave(x))', a: 'x.resultado === r', cae: 'lo que quedó sin contestar' },
  { fichero: LISTA_TS, de: 'r?.nota ? R.nota + r.nota : null,', a: '', cae: 'lo que quedó sin contestar' },
  { fichero: LISTA_TS, de: 'if (l.casillas.length < sinContestar(', a: 'if (l.casillas.length > sinContestar(', cae: 'la segunda visita' },
  { fichero: LISTA_TS, de: 'if (donde) doc.fontSize(9)', a: 'if (false) doc.fontSize(9)', cae: 'las piezas cambiadas' },
  { fichero: 'src/modules/jobs/app/routes/partes.routes.ts', de: '    lista: listaDelParte(parte), // SCRUM-2198k\n', a: '', cae: 'la ruta le pasa al papel' },
  { fichero: 'src/modules/jobs/app/routes/partes.routes.ts', de: 'select: { id: true, data: true, mime: true, texto: true, createdAt: true },', a: 'select: { data: true, mime: true, texto: true, createdAt: true },', cae: 'la ruta le pasa al papel' },
];

const { generatePartePdf } = moduloDeDist('../dist/modules/jobs/infra/partePdf.service.js');

/** Los flujos del PDF, inflados: lo que se pinta, sin depender de cómo comprima cada versión de Node. */
function flujos(buf) {
  const crudo = buf.toString('latin1');
  const todos = [];
  for (let i = 0; (i = crudo.indexOf('stream\n', i)) !== -1;) {
    const ini = i + 7;
    const fin = crudo.indexOf('\nendstream', ini);
    assert.notEqual(fin, -1, 'CIEGO: un flujo sin final');
    const bytes = buf.subarray(ini, fin);
    let dentro = bytes;
    try { dentro = zlib.inflateSync(bytes); } catch { /* un JPEG va tal cual */ }
    todos.push(dentro);
    i = fin + 10;
  }
  return todos;
}
/** Cada hoja con sus textos, dónde están (la `y` crece hacia ARRIBA) y sus renglones de izquierda a derecha. */
function hojas(buf) {
  const dec = new TextDecoder('windows-1252');
  return flujos(buf).map((f) => f.toString('latin1')).filter((c) => /TJ/.test(c)).map((c) => {
    const textos = [...c.matchAll(/1 0 0 -?1 ([\d.]+) ([\d.]+) Tm[\s\S]*?\[([^\]]*)\]\s*TJ/g)].map((m) => ({
      x: Number(m[1]), y: Number(m[2]),
      t: dec.decode(Buffer.from([...m[3].matchAll(/<([0-9a-fA-F]*)>/g)].map((h) => h[1]).join(''), 'hex')),
    }));
    const porAltura = new Map();
    for (const e of textos) porAltura.set(e.y.toFixed(1), [...(porAltura.get(e.y.toFixed(1)) ?? []), e]);
    return { textos, renglones: [...porAltura.values()].map((r) => r.sort((a, b) => a.x - b.x).map((e) => e.t.trim()).join(' | ')) };
  });
}
const pintar = async (extra) => hojas(await generatePartePdf(parteBase(extra)));
const renglones = (hs) => hs.flatMap((h) => h.renglones);

// ═══ SIN LISTA ═════════════════════════════════════════════════════════════════════════════════

test('un parte SIN lista da el papel de siempre', async () => {
  const lineas = (n) => Array.from({ length: n }, (_, i) => ({ bloque: i % 2 ? 'materiales' : 'mano_obra', unds: i + 1, descripcion: `Línea ${i + 1}` }));
  // Calculadas el 27-dic-2026 con el código anterior (43b2c99af). No se regeneran: son los papeles de los partes firmados.
  const CASOS = [
    [{}, '2081af13ca9cb0d676fd377a5ab89bd6f72dbf042b27c9a555aeb1a5fa301d33'],
    [{ lineas: lineas(60), notas: 'Todo probado' }, '38010aef77ba339184669bbca8b365c7e46b3428220ece2c2d5b21842a5f57fb'],
    [{ fotos: [foto(1, 'Antes'), foto(2, null, imagenes.ilegibles['ilegible 1']), foto(3)], firmas: { cliente: null, tecnico: null }, contenidoHash: null }, '0228a9592fe6df886a68fdd05eef03a80f75da65d463c197759eb3fa84073a78'],
  ];
  for (const [i, [extra, esperada]] of CASOS.entries()) {
    for (const mas of [{}, { lista: null }]) {
      const f = flujos(await generatePartePdf(parteBase({ ...extra, ...mas })));
      assert.ok(f.length > 0, 'CIEGO: no leo el PDF');
      const h = crypto.createHash('sha256');
      for (const x of f) h.update(`${x.length}:`).update(x);
      assert.equal(h.digest('hex'), esperada, `🔴 ha cambiado el papel de un parte sin lista (caso ${i})`);
    }
  }
  // Y no se guardan las hojas para el final, que cambia el orden en que se escriben.
  const crudo = (await generatePartePdf(parteBase({ lineas: lineas(60) }))).toString('latin1');
  assert.deepEqual([...crudo.matchAll(/\n(\d+) 0 obj\n<<\n\/Type \/Page\n/g)].map((m) => m[1]), ['7', '12', '15']);
});

// ═══ CON LISTA ═════════════════════════════════════════════════════════════════════════════════

test('salen la lista, su norma, la instalación y todos los puntos con su resultado, detector a detector', async () => {
  const lista = listaDe('alarma_anual', 30, (c) => (c.puntoId === 'tamper-central' ? { resultado: 'no_aplica' } : bien()));
  const r = renglones(await pintar({ lista }));
  for (const visto of ['Lista: | Revisión anual de alarma · versión 4', 'Norma de referencia: | Orden INT/316/2011, anexo II · texto del 09/09/2020',
    'Instalación: | Alarma de la tienda · Cuadro de la trastienda', `Resultado: | Bien: ${lista.casillas.length - 1} · Mal: 0 · No aplica: 1 · Sin contestar: 0`,
    'Detector 1 · Entrada | Bien', 'Detector 30 · Escaparate | Bien', 'El tamper funciona (grados 2 y 3) | No aplica']) {
    assert.ok(r.includes(visto), `🔴 no sale «${visto}»`);
  }
  assert.equal(lista.casillas.length, 69);
  assert.equal(r.filter((x) => /\| (Bien|No aplica)$/.test(x)).length, 69, '🔴 no salen todos los puntos');
  assert.ok(!r.some((x) => x.startsWith('En esta visita')), 'en la primera visita salen todos');
});

test('cada hoja repite la cabecera, ninguna fila se corta y ningún título se queda solo al pie', async () => {
  const cuantas = new Set();
  for (let n = 0; n <= 45; n++) {
    const lista = listaDe('alarma_anual', n, (c, i) => (i % 9 === 4 ? { resultado: 'mal', nota: 'No responde y habrá que volver con otra pieza. '.repeat(1 + (i % 5)).trim() } : bien()));
    const hs = await pintar({ lista, notas: 'x' });
    cuantas.add(hs.length);
    const filas = renglones(hs).filter((x) => /\| (Bien|Mal)$/.test(x)).length;
    assert.equal(filas, lista.casillas.length, `🔴 con ${n} detectores salen ${filas} filas de ${lista.casillas.length}`);
    hs.forEach((h, k) => {
      const donde = `con ${n} detectores, hoja ${k + 1} de ${hs.length}`;
      assert.ok(h.renglones.includes(`Página ${k + 1} de ${hs.length}`), `🔴 ${donde}: sin número de hoja`);
      if (k > 0) assert.ok(h.renglones.some((x) => x === 'Parte PT-2027-0042 · 14/01/2027 · Revisión anual de alarma'), `🔴 ${donde}: no dice de qué parte es`);
      const cuerpo = h.renglones.filter((x) => !/^(Página \d|Parte PT)/.test(x));
      const primera = cuerpo.findIndex((x) => /\| (Bien|Mal)$/.test(x));
      if (primera === -1) return;
      const cab = cuerpo.indexOf('Punto | Resultado');
      assert.ok(cab !== -1 && cab < primera, `🔴 ${donde}: filas sin cabecera`);
      if (k > 0) assert.equal(cab, 0, `🔴 ${donde}: la cabecera no es lo primero`);
      assert.ok(lista.lista.items.some((p) => p.seccion === cuerpo[cab + 1]), `🔴 ${donde}: no dice de qué apartado son las filas («${cuerpo[cab + 1]}»)`);
      if (cuerpo[primera].startsWith('Detector ')) assert.equal(cuerpo[primera - 1], 'Probado y funciona', `🔴 ${donde}: detectores sin decir qué se miró`);
      assert.ok(!lista.lista.items.some((p) => p.seccion === cuerpo.at(-1)) && cuerpo.at(-1) !== 'Probado y funciona', `🔴 ${donde}: un título solo al pie`);
      // pdfkit parte en dos lo que no cabe: si pasara, la nota seguiría en la hoja siguiente antes de la cabecera, o por debajo del margen.
      const bajo = Math.min(...h.textos.filter((e) => !/^Página/.test(e.t)).map((e) => e.y));
      assert.ok(bajo > 50, `🔴 ${donde}: hay texto en el margen de abajo (${bajo})`);
    });
  }
  assert.ok(cuantas.size > 1 && Math.max(...cuantas) >= 4, `CIEGO: el barrido no cambia de número de hojas (${[...cuantas]})`);
});

test('las firmas no se parten ni se quedan solas en su hoja', async () => {
  let saltos = 0;
  for (let n = 0; n <= 45; n++) {
    const hs = await pintar({ lista: listaDe('alarma_trimestral', n, bien) });
    const con = (s) => hs.findIndex((h) => h.renglones.some((x) => x.includes(s)));
    const donde = ['Firma del cliente', 'Firmado por: | Clienta Dos', 'Huella del contenido', 'Generado con YaQu'].map(con);
    assert.ok(donde[0] !== -1, 'CIEGO: no veo las firmas');
    assert.equal(new Set(donde).size, 1, `🔴 con ${n} detectores las firmas se parten: ${donde}`);
    const cuerpo = hs[donde[0]].renglones.filter((x) => !/^(Página \d|Parte PT)/.test(x));
    assert.notEqual(cuerpo[0], 'Firmas', `🔴 con ${n} detectores las firmas van solas, sin decir qué se firma`);
    if (cuerpo[0].startsWith('Lista: ') && donde[0] > 0) {
      saltos += 1;
      assert.ok(cuerpo.indexOf('Firmas') > cuerpo.findIndex((x) => x.startsWith('Resultado: | Bien: ')), '🔴 el resumen no va sobre las firmas');
    }
  }
  assert.ok(saltos > 0, 'CIEGO: en ningún caso saltan las firmas de hoja');
});

test('lo que quedó sin contestar se dice, y un «mal» sin su nota cuenta como sin contestar', async () => {
  const lista = listaDe('alarma_trimestral', 2, (c) => ({
    bateria: { resultado: 'mal', nota: 'No aguanta' },
    'aviso-red': { resultado: 'mal' },
    'aviso-bateria': { nota: 'No dio tiempo' },
  })[c.puntoId] ?? (c.puntoId === 'red-electrica' ? null : bien()));
  const r = renglones(await pintar({ lista }));
  const tras = (fila) => { const i = r.indexOf(fila); assert.notEqual(i, -1, `🔴 no sale «${fila}»`); return r[i + 1]; };
  tras('Llega corriente de la red | Sin contestar');
  assert.equal(tras('La batería funciona | Mal'), 'Nota: No aguanta');
  assert.equal(tras('Un fallo de red llega a la central receptora (puede tardar) | Mal'), 'Falta decir qué falla: cuenta como sin contestar.');
  assert.equal(tras('Un fallo de batería llega a la central receptora | Sin contestar'), 'Nota: No dio tiempo');
  assert.ok(r.includes(`Resultado: | Bien: ${lista.casillas.length - 4} · Mal: 1 · No aplica: 0 · Sin contestar: 3`), r.find((x) => x.startsWith('Resultado: ')));
});

test('la segunda visita trae solo lo suyo, y lo dice', async () => {
  const casillas = [{ puntoId: 'bateria', elementoId: null }, { puntoId: 'elemento-probado', elementoId: 102 }];
  const r = renglones(await pintar({ lista: listaDe('alarma_trimestral', 3, bien, { casillas }) }));
  assert.ok(r.includes('En esta visita solo se miran los puntos que quedaron pendientes.'));
  assert.deepEqual(r.filter((x) => /\| Bien$/.test(x)), ['La batería funciona | Bien', 'Detector 2 · Pasillo | Bien']);
});

test('las piezas cambiadas, con su cantidad y el aparato; y si no hay, se dice', async () => {
  const de = async (piezas) => {
    const r = renglones(await pintar({ lista: listaDe('alarma_trimestral', 3, bien, { piezas }) }));
    return r.slice(r.indexOf('Piezas cambiadas') + 1, r.indexOf('Mano de obra'));
  };
  assert.deepEqual(await de([{ elementoId: null, descripcion: 'Batería 12 V', cantidad: 1 }, { elementoId: 102, descripcion: 'Pila', cantidad: 2.5 }]),
    ['Cant. | Descripción', '1 | Batería 12 V', '2,5 | Pila', 'Detector 2 · Pasillo']);
  assert.deepEqual(await de([]), ['No se apuntó nada en este apartado.']);
});

test('cada foto se nombra en su punto con el número que lleva debajo, también la que no se puede imprimir', async () => {
  const lista = listaDe('alarma_trimestral', 2, (c) => ({ resultado: 'bien', fotos: c.puntoId === 'bateria' ? [{ id: 9 }, { id: 7 }] : [] }));
  const r = renglones(await pintar({ lista, fotos: [foto(7, 'Batería'), foto(8), foto(9, null, imagenes.ilegibles['ilegible 1'])] }));
  assert.equal(r[r.indexOf('La batería funciona | Bien') + 1], 'Fotos: 1, 3');
  const pies = r.join('\n');
  for (const visto of ['Foto 1 · Batería', 'Foto 2 · 14/01/2027', 'Foto 3 · 14/01/2027', 'Esta foto no se puede']) assert.ok(pies.includes(visto), `🔴 no sale «${visto}»`);
});

test('el papel no dice que YaQu certifique, ni que se cumpla la norma, ni que sea un libro oficial', async () => {
  const t = renglones(await pintar({ lista: listaDe('alarma_anual', 3, bien) })).join('\n');
  assert.ok(t.includes('Norma de referencia'), 'CIEGO');
  assert.doesNotMatch(t, /certifica|cumpl|homologa|libro|oficial|conform/i);
});

// ═══ LA RUTA ═══════════════════════════════════════════════════════════════════════════════════

test('la ruta le pasa al papel la lista que se firmó y las fotos con su número', async () => {
  const lista = listaDe('alarma_trimestral', 2, (c) => ({ resultado: 'bien', fotos: c.puntoId === 'bateria' ? [{ id: 9 }] : [] }));
  const fila = {
    id: 7, merchantId: MERCHANT, jobId: 21, customerId: null, numero: 'PT-2027-0007', fecha: '2027-01-14T08:00:00.000Z', tecnicos: [], lineas: [],
    estado: 'firmado', firmadoTecnicoAt: '2027-01-14T11:40:00.000Z', firmadoTecnicoNombre: 'Técnico Uno', contenidoHash: 'd'.repeat(64), checklist: lista,
  };
  const elegir = (f, select) => Object.fromEntries(Object.keys(select).map((k) => [k, f[k]]));
  inyectarBase({
    'parteTrabajo.findFirst': async () => structuredClone(fila),
    'merchant.findUnique': async () => ({ id: MERCHANT, name: 'Alarmas de Prueba', country: 'ES', timezone: null, flags: {} }),
    'attachment.findMany': async ({ select }) => [foto(8), foto(9)].map((f) => elegir(f, select)),
  }, [RUTAS]);
  const capa = moduloDeDist(RUTAS).default.stack.find((l) => l.route?.path === '/:id/pdf' && l.route.methods.get);
  let enviado = null;
  const res = { status(s) { this.codigo = s; return this; }, json(j) { enviado = j; return this; }, setHeader() {}, send(b) { enviado = b; return this; } };
  await capa.route.stack.at(-1).handle(reqDeSesion({ rol: 'admin', merchantId: MERCHANT, params: { id: '7' }, headers: {} }), res);
  assert.ok(Buffer.isBuffer(enviado), `CIEGO: la ruta no da un PDF (${res.codigo} ${JSON.stringify(enviado)})`);
  const r = renglones(hojas(enviado));
  assert.equal(r[r.indexOf('La batería funciona | Bien') + 1], 'Fotos: 2', '🔴 la lista o el número de la foto no llegan al papel');
});
