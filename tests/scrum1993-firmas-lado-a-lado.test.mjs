// SCRUM-1993 · EL PDF DEL PARTE: LAS DOS FIRMAS LADO A LADO, Y EL BLOQUE DE FIRMAS NO SE PARTE.
//
// Literal del fundador (9-dic-2026, con captura de su PDF de staging): «el pdf que descargas del parte
// salen las firmas en lista no horizontales». En su papel la firma del cliente quedaba al final de la
// página 1 y la del técnico caía SOLA a la página 2 con la huella.
//
// Medido ANTES de tocar (docs/master/SCRUM-1993.md, PASO 0), con el caso del fundador —2 fotos, tiempo y
// dos firmas— y de 0 a 30 líneas: con 1–6 líneas «Firma del técnico» caía en la página 2; con 7–12, el
// título «Firmas» quedaba solo en la página 1; con 0, la huella saltaba sola.
//
// Este fichero ata, sobre el PDF de verdad (pdfkit, sin banco), por página y por posición:
//   ① las dos celdas a la MISMA altura y en columnas distintas;
//   ② título, las dos celdas, la huella y el pie en la MISMA página, sea cual sea el largo del parte;
//   ③ el barrido cruza la frontera: hay casos en que el bloque cabe en la 1 y casos en que salta ENTERO.
import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath, pathToFileURL } from 'node:url';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DIST = pathToFileURL(path.join(RAIZ, 'dist')).href + '/';

// Mutaciones del catálogo (meta-guard, A3): cada una tumba al menos un test de este fichero.
export const MUTACIONES_QUE_ME_TUMBAN = [
  {
    // Sin el salto entero, pdfkit parte el bloque donde se acabe la página (el defecto del fundador).
    fichero: 'src/modules/jobs/infra/partePdf.service.ts',
    de: '  if (doc.y + altoBloque > abajo() && doc.y > doc.page.margins.top) doc.addPage();\n',
    a: '',
    cae: 'SCRUM-1993 · el bloque de firmas no se parte entre páginas',
  },
  {
    // La firma del técnico vuelve DEBAJO de la del cliente: en lista, como antes.
    fichero: 'src/modules/jobs/infra/partePdf.service.ts',
    de: '  const altoTec = celdaDeFirma(M + colFirma + HUECO_FIRMAS, yFirmas, R.firmaTecnico,',
    a: '  const altoTec = celdaDeFirma(M, yFirmas + altoCli + 12, R.firmaTecnico,',
    cae: 'SCRUM-1993 · las dos firmas lado a lado',
  },
];

const { generatePartePdf } = await import(DIST + 'modules/jobs/infra/partePdf.service.js');
const dom = await import(DIST + 'modules/jobs/domain/firmasDelParte.js');

// Un PNG de 1×1 de verdad (pdfkit lo decodifica).
const PNG = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==';
const TRAZO = `data:image/png;base64,${PNG}`;
const FILA_FIRMADA = Object.freeze({
  id: 13, estado: 'firmado',
  firmadoAt: new Date('2026-12-04T09:32:00.000Z'), firmadoPorNombre: 'Ana Pérez', firmadoPorCalidad: 'el_propio_cliente', signatureUrl: TRAZO,
  firmadoTecnicoAt: new Date('2026-12-04T09:40:00.000Z'), firmadoTecnicoNombre: 'Israel', signatureTecnicoUrl: TRAZO,
});

/** El caso del fundador: 2 fotos + tiempo + 2 firmas, con `n` líneas de mano de obra para mover el bloque. */
const casoDelFundador = (n, firmas = dom.firmasParaVer(FILA_FIRMADA, 'Europe/Madrid')) => ({
  numero: 'PT-2026-021', fecha: new Date('2026-12-09T08:00:00.000Z'), zona: 'Europe/Madrid',
  emisor: { nombre: 'Fontanería QA', nif: 'B00000000', direccion: 'C/ Mayor 1', telefono: '600000000', logoUrl: null },
  cliente: { nombre: 'Cliente 1993', nif: null },
  obra: 'C/ Obra 7', referencia: null, tipo: 'reparacion_asistencia', tecnicos: ['Israel'],
  entrada: '09:00', salida: '11:00', desplazamientos: 1, kilometros: 4,
  lineas: Array.from({ length: n }, (_, k) => ({ bloque: 'mano_obra', unds: 1, descripcion: `Trabajo ${k + 1}` })),
  notas: null,
  tiempo: {
    tramos: [{ dia: '2026-12-09', inicioHora: '09:00', finHora: '11:00', duracionMin: 120, origen: 'fichaje', corriendo: false }],
    totalCerradosMin: 120,
  },
  fotos: [0, 1].map((k) => ({ data: Buffer.from(PNG, 'base64'), mime: 'image/png', texto: `Foto ${k + 1}`, createdAt: new Date('2026-12-09T09:10:00.000Z') })),
  firmas,
  contenidoHash: 'b'.repeat(64),
});

/**
 * Las páginas de un PDF de pdfkit, cada una con sus textos y su POSICIÓN: un flujo de contenido por
 * página; cada texto, su `Tm` (x, y en coordenadas del PDF: y crece hacia ARRIBA) y su `TJ` en hex.
 * Los flujos de imagen no tienen `TJ` y no cuentan como página.
 */
function paginasDelPdf(buf) {
  const crudo = buf.toString('latin1');
  const dec = new TextDecoder('windows-1252');
  const paginas = [];
  let i = 0;
  while ((i = crudo.indexOf('stream', i)) !== -1) {
    let ini = i + 'stream'.length;
    if (crudo[ini] === '\r') ini++;
    if (crudo[ini] === '\n') ini++;
    const fin = crudo.indexOf('endstream', ini);
    if (fin === -1) break;
    let contenido = null;
    try { contenido = zlib.inflateSync(buf.subarray(ini, fin)).toString('latin1'); } catch { /* imagen u otro */ }
    if (contenido && /TJ/.test(contenido)) {
      const textos = [];
      for (const m of contenido.matchAll(/1 0 0 -?1 ([\d.]+) ([\d.]+) Tm[\s\S]*?\[([^\]]*)\]\s*TJ/g)) {
        const hex = [...m[3].matchAll(/<([0-9a-fA-F]*)>/g)].map((h) => h[1]).join('');
        textos.push({ x: Number(m[1]), y: Number(m[2]), t: dec.decode(Buffer.from(hex, 'hex')) });
      }
      paginas.push(textos);
    }
    i = fin + 'endstream'.length;
  }
  return paginas;
}

/** Dónde sale `s`: `{pag, x, y}` del primer texto que lo contiene, o `null`. */
function donde(paginas, s) {
  for (let k = 0; k < paginas.length; k++) {
    const e = paginas[k].find((x) => x.t.includes(s));
    if (e) return { pag: k + 1, x: e.x, y: e.y };
  }
  return null;
}

const BARRIDO = Array.from({ length: 31 }, (_, n) => n); // 0…30 líneas: cruza la frontera de la página 1

test('SCRUM-1993 · las dos firmas lado a lado: misma altura, columnas distintas', async () => {
  for (const n of BARRIDO) {
    const pags = paginasDelPdf(await generatePartePdf(casoDelFundador(n)));
    const cli = donde(pags, 'Firma del cliente');
    const tec = donde(pags, 'Firma del técnico');
    // Suelo del extractor: si no ve el rótulo, comparar posiciones sería comparar contra el vacío.
    assert.ok(cli && tec, `🔴 CIEGO (${n} líneas): el extractor no ve los rótulos de firma`);
    assert.equal(tec.pag, cli.pag, `🔴 (${n} líneas) las firmas en páginas distintas: cliente p${cli.pag}, técnico p${tec.pag}`);
    assert.ok(Math.abs(tec.y - cli.y) < 1, `🔴 (${n} líneas) las firmas no están a la misma altura (${cli.y} vs ${tec.y}): en lista`);
    assert.ok(tec.x > cli.x + 150, `🔴 (${n} líneas) la del técnico no está en la otra columna (x ${cli.x} vs ${tec.x})`);
    // Y lo de debajo de cada rótulo, en su columna: el nombre del técnico a la derecha.
    const israel = pags[tec.pag - 1].find((e) => e.t === 'Israel' && e.y < tec.y);
    assert.ok(israel && israel.x > cli.x + 150, `🔴 (${n} líneas) «Firmado por: Israel» no está bajo su rótulo`);
  }
});

test('SCRUM-1993 · el bloque de firmas no se parte entre páginas: título, firmas, huella y pie juntos', async () => {
  const regimenes = new Set();
  for (const n of BARRIDO) {
    const pags = paginasDelPdf(await generatePartePdf(casoDelFundador(n)));
    const sitios = {
      titulo: donde(pags, 'Firmas'), cliente: donde(pags, 'Firma del cliente'), tecnico: donde(pags, 'Firma del técnico'),
      huella: donde(pags, 'Huella del contenido (SHA-256): ' + 'b'.repeat(64)), pie: donde(pags, 'Generado con YaQu'),
    };
    for (const [k, v] of Object.entries(sitios)) assert.ok(v, `🔴 CIEGO (${n} líneas): no se ve «${k}»`);
    const pag = sitios.titulo.pag;
    for (const [k, v] of Object.entries(sitios)) {
      assert.equal(v.pag, pag, `🔴 (${n} líneas) el bloque se parte: «${k}» en la p${v.pag} y el título en la p${pag}`);
    }
    // El orden de arriba abajo: título > firmas > huella > pie (y del PDF crece hacia arriba).
    assert.ok(sitios.titulo.y > sitios.cliente.y && sitios.cliente.y > sitios.huella.y && sitios.huella.y > sitios.pie.y,
      `🔴 (${n} líneas) el pie del bloque no va debajo de las firmas`);
    regimenes.add(pag === 1 ? 'cabe en la 1' : 'salta entero');
  }
  // Control del barrido: si todos los casos cayeran del mismo lado, la frontera no se habría probado.
  assert.deepEqual([...regimenes].sort(), ['cabe en la 1', 'salta entero'],
    '🔴 el barrido no cruza la frontera de la página: no prueba el salto entero');
});

test('SCRUM-1993 · el caso del fundador (2 fotos + tiempo + 2 firmas) cabe en UNA página', async () => {
  const buf = await generatePartePdf(casoDelFundador(1));
  const pags = paginasDelPdf(buf);
  assert.ok(donde(pags, 'PT-2026-021'), '🔴 CIEGO: el extractor no ve el número');
  assert.equal(pags.length, 1, `🔴 el parte del fundador ocupa ${pags.length} páginas (gastaba papel con la firma sola)`);
});

test('SCRUM-1993 · sin una firma: el «falta» ocupa su columna, al lado de la que sí está', async () => {
  const firmas = dom.firmasParaVer({ ...FILA_FIRMADA, firmadoTecnicoAt: null }, 'Europe/Madrid');
  const pags = paginasDelPdf(await generatePartePdf(casoDelFundador(0, firmas)));
  const cli = donde(pags, 'Firma del cliente');
  const falta = donde(pags, 'Falta la firma del técnico.');
  assert.ok(cli && falta, '🔴 CIEGO: no se ven el rótulo ni el aviso');
  assert.equal(falta.pag, cli.pag);
  assert.ok(falta.x > cli.x + 150, `🔴 el «falta» no está en la columna del técnico (x ${falta.x})`);
});
