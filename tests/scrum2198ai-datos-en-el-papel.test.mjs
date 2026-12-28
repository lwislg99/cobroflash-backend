// tests/scrum2198ai-datos-en-el-papel.test.mjs — SCRUM-2198ai
//
// LOS DATOS DE LAS FICHAS EN LO QUE SE FIRMA Y EN EL PAPEL: marca, modelo y nº de serie, nº de autorización y DNI del técnico.
// Aquí, la huella y el PDF de verdad. Las rutas, la ficha que cambia y la cola van en `scrum2198ai-postgres.test.mjs`.
import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import zlib from 'node:zlib';
import { moduloDeDist } from './_envio-doblado.mjs';
import { bien, listaDe, parteBase } from './_parte-con-lista.mjs';

const { generatePartePdf } = moduloDeDist('../dist/modules/jobs/infra/partePdf.service.js');
const { computeParteContentHash } = moduloDeDist('../dist/modules/jobs/domain/parteTrabajo.js');
const { versionDeContenido } = moduloDeDist('../dist/modules/jobs/domain/listaComprobacion.js');

export const MUTACIONES_QUE_ME_TUMBAN = [
  { fichero: 'src/modules/jobs/domain/listaComprobacion.ts', de: 'llevaLosDatosDeLasFichas(parte) ? 4 :', a: 'listaDelParte(parte) ? 4 :', cae: 'la versión la dice la copia' },
  { fichero: 'src/modules/jobs/domain/parteTrabajo.ts', de: 'marca: e.marca ?? null, modelo', a: 'modelo', cae: 'cambiar cualquier dato' },
  { fichero: 'src/modules/jobs/domain/parteTrabajo.ts', de: 'serie: e.serie ?? null,', a: '', cae: 'cambiar cualquier dato' },
  { fichero: 'src/modules/jobs/domain/parteTrabajo.ts', de: '    autorizacion: c.autorizacion,\n', a: '', cae: 'cambiar cualquier dato' },
  { fichero: 'src/modules/jobs/domain/parteTrabajo.ts', de: 'if (version === 4 || params.checklist?.autorizacion !== undefined)', a: 'if (version === 4)', cae: 'la versión la dice la copia' },
  { fichero: 'src/modules/jobs/infra/partePdfLista.ts', de: "if (l.autorizacion !== undefined && l.elementos.length) {", a: 'if (l.elementos.length) {', cae: 'firmado antes' },
  { fichero: 'src/modules/jobs/infra/partePdfLista.ts', de: 'if (conNorma && l.instalacion && l.autorizacion !== undefined) {', a: 'if (conNorma && l.instalacion) {', cae: 'firmado antes' },
  { fichero: 'src/modules/jobs/infra/partePdfLista.ts', de: "      if (salta) doc.addPage();\n      if (salta || i === 0) banda(", a: "      if (salta) doc.addPage();\n      if (i === 0) banda(", cae: '45 aparatos' },
  { fichero: 'src/modules/jobs/infra/partePdfLista.ts', de: "filter(Boolean).join(' ') || R.noConsta;", a: "filter(Boolean).join(' ');", cae: 'sin datos' },
  { fichero: 'src/modules/jobs/infra/partePdf.service.ts', de: 'rotuloValor(R.nif, dni || R.lista.noConsta)', a: 'rotuloValor(R.nif, dni || \'\')', cae: 'el DNI del técnico' },
  { fichero: 'src/modules/jobs/infra/partePdf.service.ts', de: 'if (dni !== undefined) rotuloValor', a: 'if (true) rotuloValor', cae: 'firmado antes' },
];

function flujos(buf) {
  const crudo = buf.toString('latin1');
  const todos = [];
  for (let i = 0; (i = crudo.indexOf('stream\n', i)) !== -1;) {
    const fin = crudo.indexOf('\nendstream', i + 7);
    const bytes = buf.subarray(i + 7, fin);
    let dentro = bytes;
    try { dentro = zlib.inflateSync(bytes); } catch { /* un JPEG va tal cual */ }
    todos.push(dentro);
    i = fin + 10;
  }
  return todos;
}
const huellaDelPapel = async (p) => {
  const h = crypto.createHash('sha256');
  for (const x of flujos(await generatePartePdf(p))) h.update(`${x.length}:`).update(x);
  return h.digest('hex');
};
/** Cada hoja, en renglones de izquierda a derecha, con su altura (crece hacia arriba). */
async function hojas(p) {
  const dec = new TextDecoder('windows-1252');
  return flujos(await generatePartePdf(p)).map((f) => f.toString('latin1')).filter((c) => /TJ/.test(c)).map((c) => {
    const filas = new Map();
    for (const m of c.matchAll(/1 0 0 -?1 ([\d.]+) ([\d.]+) Tm[\s\S]*?\[([^\]]*)\]\s*TJ/g)) {
      const t = dec.decode(Buffer.from([...m[3].matchAll(/<([0-9a-fA-F]*)>/g)].map((h) => h[1]).join(''), 'hex'));
      const y = Number(m[2]).toFixed(1);
      filas.set(y, [...(filas.get(y) ?? []), { x: Number(m[1]), t }]);
    }
    return [...filas].map(([y, r]) => ({ y: Number(y), t: r.sort((a, b) => a.x - b.x).map((e) => e.t.trim()).join(' | ') }));
  });
}
const renglones = async (p) => (await hojas(p)).flat().map((r) => r.t);

const SIN = { marca: null, modelo: null, serie: null };
/** La lista de siempre, con los datos de las fichas. Todos inventados. */
const conFichas = (n, extra = {}, de = (i) => ({ marca: 'Marca', modelo: `Volumétrico ${i + 1}`, serie: `SN-${1000 + i}` })) => {
  const l = listaDe('alarma_trimestral', n, bien);
  return { ...l, instalacion: { ...l.instalacion, marca: 'Marca', modelo: 'Central 2', serie: '00A1B2C3' }, elementos: l.elementos.map((e, i) => ({ ...e, ...de(i) })), autorizacion: 'AUT-9999', ...extra };
};
const huella = (checklist, version = versionDeContenido({ checklist })) => computeParteContentHash({ ...parteBase(), cliente: 'Tienda de Prueba', checklist }, version);

test('la versión la dice la copia: 4 con los datos de las fichas, 3 sin ellos y 2 sin lista; y no se mezclan', () => {
  const vieja = listaDe('alarma_trimestral', 2, bien);
  assert.deepEqual([conFichas(2), conFichas(2, { autorizacion: null }), vieja, null].map((checklist) => versionDeContenido({ checklist })), [4, 4, 3, 2]);
  // Calculada el 28-dic-2026 con el código anterior (c09ea5948). No se regenera: es la huella de los partes ya firmados.
  assert.equal(huella(vieja), '32ddfc173dbda89e4cef4869a3a119a4ee1ac2bab53acad4d4274cdb59f5fbdb', '🔴 un parte firmado antes deja de valer');
  assert.throws(() => huella(conFichas(2), 3), /van juntos/, '🔴 sella con la 3 y deja la marca fuera sin decirlo');
  assert.throws(() => huella(vieja, 4), /van juntos/);
  assert.throws(() => huella(null, 4), /van juntos/);
});

test('cambiar cualquier dato de la copia cambia la huella, y el orden de las claves no', () => {
  const l = JSON.parse(JSON.stringify(conFichas(2, { piezas: [{ elementoId: 101, descripcion: 'Pila', cantidad: 1 }] })));
  const base = huella(l);
  let hojasVistas = 0;
  const recorrer = (nodo, donde) => {
    for (const [k, v] of Object.entries(nodo)) {
      if (v && typeof v === 'object') { recorrer(v, `${donde}.${k}`); continue; }
      nodo[k] = typeof v === 'number' ? v + 1 : `${v}x`;
      assert.notEqual(huella(l), base, `🔴 ${donde}.${k} no entra en lo firmado`);
      nodo[k] = v;
      hojasVistas += 1;
    }
  };
  recorrer(l, 'lista');
  assert.ok(hojasVistas > 30, `CIEGO: ${hojasVistas}`);
  const alReves = (v) => (Array.isArray(v) ? v.map(alReves) : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).reverse().map(([k, x]) => [k, alReves(x)])) : v);
  assert.equal(huella(alReves(l)), base);
});

test('el papel de uno firmado antes es el de siempre, byte a byte', async () => {
  // Calculadas el 28-dic-2026 con el código anterior (c09ea5948). No se regeneran: son papeles ya firmados.
  for (const [n, esperada] of [[3, '0ff08aed1464ba85b9b28ffb0fd672898a13035fe5e766796a4f371edcb44282'], [45, '66d1bc2d2c6ea5b9943efdb35204bbbe0cb73e44990f0085679fb8daaf888b6f']]) {
    assert.equal(await huellaDelPapel(parteBase({ lista: listaDe('alarma_anual', n, bien) })), esperada, `🔴 ha cambiado el papel (${n} detectores)`);
  }
});

test('con datos: la central, la tabla de aparatos, el nº de autorización y el NIF del técnico', async () => {
  const r = await renglones(parteBase({ lista: conFichas(2), dniDelTecnico: '00000000T' }));
  for (const visto of ['Nº de autorización: AUT-9999', 'Marca y modelo: | Marca Central 2 · | Número de serie: | 00A1B2C3', 'Aparatos de la instalación',
    'Aparato | Marca y modelo | Número de serie', 'Detector 1 · Entrada | Marca Volumétrico 1 | SN-1000', 'Detector 2 · Pasillo | Marca Volumétrico 2 | SN-1001']) {
    assert.ok(r.includes(visto), `🔴 no sale «${visto}»\n${r.join('\n')}`);
  }
  assert.equal(r.filter((x) => x.includes('00000000T')).length, 1);
  const papel = r.join('\n');
  assert.match(papel, /Norma de referencia/, 'CIEGO');
  assert.doesNotMatch(papel, /certifica|cumpl|homologa|oficial|conform/i);
});

test('sin datos se dice «No consta»; sin nº de autorización no sale su línea, y sin aparatos no sale la tabla', async () => {
  const l = conFichas(1, { autorizacion: null }, () => SIN);
  const r = await renglones(parteBase({ lista: { ...l, instalacion: { ...l.instalacion, ...SIN } } }));
  assert.ok(r.includes('Marca y modelo: | No consta · | Número de serie: | No consta'), r.join('\n'));
  assert.ok(r.includes('Detector 1 · Entrada | No consta | No consta'));
  assert.ok(!r.some((x) => x.includes('autorización')));
  const solo = await renglones(parteBase({ lista: conFichas(0) }));
  assert.ok(solo.some((x) => x.startsWith('Marca y modelo')) && !solo.includes('Aparatos de la instalación'));
  const media = await renglones(parteBase({ lista: conFichas(1, {}, () => ({ ...SIN, modelo: 'Solo modelo' })) }));
  assert.ok(media.includes('Detector 1 · Entrada | Solo modelo | No consta'));
});

test('el DNI del técnico: el copiado, «No consta» si no hay, y nada si aún no ha firmado', async () => {
  const nif = async (extra) => (await renglones(parteBase({ lista: conFichas(1), ...extra }))).filter((x) => /NIF: \| /.test(x)).map((x) => x.replace(/^.*NIF: \| /, ''));
  assert.deepEqual(await nif({ dniDelTecnico: '00000000T' }), ['00000000T']);
  assert.deepEqual(await nif({ dniDelTecnico: null }), ['No consta']);
  const { cliente } = parteBase().firmas;
  assert.deepEqual(await nif({ dniDelTecnico: null, firmas: { cliente, tecnico: null } }), []);
});

test('45 aparatos con textos largos: salen todos, cada hoja repite la cabecera y nada se sale por abajo', async () => {
  const largo = 'Detector volumétrico de doble tecnología con antimáscara';
  for (const n of [1, 12, 13, 14, 15, 16, 17, 18, 19, 20, 45]) {
    const l = conFichas(n, {}, (i) => (i % 3 ? { marca: 'Marca', modelo: 'M', serie: `SN-${1000 + i}` } : { marca: 'Marca', modelo: largo, serie: `SN-${1000 + i}` }));
    const hs = await hojas(parteBase({ lista: l }));
    const series = hs.flat().filter((r) => /SN-1\d{3}/.test(r.t)).length;
    assert.equal(series, n, `🔴 con ${n} aparatos salen ${series}`);
    hs.forEach((h, i) => {
      const primera = h.findIndex((r) => /SN-1\d{3}/.test(r.t));
      const titulo = h.findIndex((r) => r.t === 'Aparatos de la instalación');
      if (titulo !== -1) assert.ok(primera > titulo, `🔴 con ${n}, el título se queda solo en la hoja ${i + 1}`);
      if (primera === -1) return;
      const cab = h.findIndex((r) => r.t === 'Aparato | Marca y modelo | Número de serie');
      assert.ok(cab !== -1 && cab < primera, `🔴 con ${n}, la hoja ${i + 1} no repite la cabecera`);
      for (const r of h.filter((x) => /SN-1\d{3}/.test(x.t))) assert.ok(r.y > 50 && r.y < 800, `🔴 fila fuera de la hoja: ${r.y}`);
    });
  }
});
