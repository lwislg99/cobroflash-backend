// tests/scrum2198av-leer-la-lista.test.mjs — SCRUM-2198av
//
// La lista de revisión que trae una empresa (pegada, Excel, CSV, .ods, Word), convertida en un borrador para repasar. Por la ruta
// REAL y con archivos hechos aquí. Todas las listas son inventadas. Las reglas van en R, los archivos en A y la ruta en P.
import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { crc32, deflateRawSync } from 'node:zlib';
import { createRequire } from 'node:module';
import { inyectarBase, moduloDeDist } from './_envio-doblado.mjs';
import { reqDeSesion } from './_arnes-de-router.mjs';

const requiere = createRequire(import.meta.url);
delete process.env.MAINTENANCE_ENABLED; // el interruptor lo decide el negocio del banco

export const MUTACIONES_QUE_ME_TUMBAN = [
  { fichero: 'src/modules/maintenance/app/routes/maintenance.routes.ts', de: "router.post('/listas/leer', soloConMantenimientos, requireRole('admin'),", a: "router.post('/listas/leer', requireRole('admin'),", cae: 'SCRUM-2198av P1' },
  { fichero: 'src/modules/maintenance/app/routes/maintenance.routes.ts', de: "router.post('/listas/leer', soloConMantenimientos, requireRole('admin'),", a: "router.post('/listas/leer', soloConMantenimientos,", cae: 'SCRUM-2198av P1' },
  { fichero: 'src/modules/maintenance/app/routes/maintenance.routes.ts', de: '  z.strictObject({ texto: z.string().min(1) }),', a: '  z.object({ texto: z.string().min(1) }),', cae: 'SCRUM-2198av P2' },
  { fichero: 'src/modules/maintenance/domain/leerListaTraida.ts', de: "if (sirve.mayusculas && enMayusculas(l.texto) && !l.vineta) return 'mayusculas';", a: '', cae: 'SCRUM-2198av R1' },
  { fichero: 'src/modules/maintenance/domain/leerListaTraida.ts', de: 'mayusculas: pocas((l) => enMayusculas(l.texto), 0.75)', a: 'mayusculas: true', cae: 'SCRUM-2198av R1' },
  { fichero: 'src/modules/maintenance/domain/leerListaTraida.ts', de: "      dudas.push({ motivo: 'titulo_sin_puntos', lineas: l.ns, texto: l.texto, impide: false });\n", a: '', cae: 'SCRUM-2198av R2' },
  { fichero: 'src/modules/maintenance/domain/leerListaTraida.ts', de: 'const vale = lineas.filter(enMinuscula).length * 2 <= lineas.length;', a: 'const vale = true;', cae: 'SCRUM-2198av R3' },
  { fichero: 'src/modules/maintenance/domain/leerListaTraida.ts', de: "      else dudas.push({ motivo: 'linea_juntada', lineas: [...a.ns], texto: a.texto, impide: false });", a: '', cae: 'SCRUM-2198av R3' },
  { fichero: 'src/modules/maintenance/domain/leerListaTraida.ts', de: "if (clave !== '' && ps.length > 1) dudas.push", a: "if (clave !== '' && ps.length > 9) dudas.push", cae: 'SCRUM-2198av R4' },
  { fichero: 'src/modules/maintenance/domain/leerListaTraida.ts', de: 'if (p.texto.length > TEXTO_PUNTO_MAX) dudas.push', a: 'if (false) dudas.push', cae: 'SCRUM-2198av R5' },
  { fichero: 'src/modules/maintenance/domain/leerListaTraida.ts', de: 'if (puntos.length > PUNTOS_MAX) dudas.push', a: 'if (false) dudas.push', cae: 'SCRUM-2198av R5' },
  { fichero: 'src/modules/maintenance/domain/leerListaTraida.ts', de: 'conDosPuntos || enLaCabecera || antes.length === 1', a: 'true', cae: 'SCRUM-2198av R6' },
  { fichero: 'src/modules/maintenance/domain/leerListaTraida.ts', de: "      if (otras.length > 0) sale.apartado.push({ motivo: 'otra_columna', lineas: [f.n], texto: otras.map(({ x }) => x).join(' · ') });\n", a: '', cae: 'SCRUM-2198av R7' },
  { fichero: 'src/modules/maintenance/domain/leerListaTraida.ts', de: "...(l.crudo !== l.texto && { original: l.crudo })", a: '', cae: 'SCRUM-2198av R7' },
  { fichero: 'src/modules/maintenance/domain/leerListaTraida.ts', de: "if (!separadas) dudas.push({ motivo: 'dos_listas', lineas: [filas[i].n], impide: false });", a: '', cae: 'SCRUM-2198av R8' },
  { fichero: 'src/modules/maintenance/domain/leerListaTraida.ts', de: 'puntos = puntos.filter((j) => t[j] === t[puntos[0]]);', a: 'puntos = puntos.slice(0, 1);', cae: 'SCRUM-2198av R8' },
  { fichero: 'src/modules/maintenance/domain/leerListaTraida.ts', de: "s.replace(/\\p{Cf}/gu, '')", a: 's', cae: 'SCRUM-2198av R9' },
  { fichero: 'src/modules/maintenance/domain/abrirArchivoDeLista.ts', de: "if (nombre === 'w:t') enTexto = false;", a: '', cae: 'SCRUM-2198av A1' },
  { fichero: 'src/modules/maintenance/domain/abrirArchivoDeLista.ts', de: "case 'w:numPr': conVineta = true; break;", a: '', cae: 'SCRUM-2198av A1' },
  { fichero: 'src/modules/maintenance/domain/abrirArchivoDeLista.ts', de: 'return { ...b, apartado: [...b.apartado, ...encabezadosYPies(zip)]', a: 'return { ...b, apartado: b.apartado', cae: 'SCRUM-2198av A1' },
  { fichero: 'src/modules/maintenance/domain/abrirArchivoDeLista.ts', de: 'if (a && columnaDe(de) !== columnaDe(a)) unidas.add(de);', a: '', cae: 'SCRUM-2198av A2' },
  { fichero: 'src/modules/maintenance/domain/abrirArchivoDeLista.ts', de: 'if (cuantosPuntos(b) >= 2) return con(i, b);', a: 'return con(i, b);', cae: 'SCRUM-2198av A3' },
  { fichero: 'src/modules/maintenance/domain/abrirArchivoDeLista.ts', de: 'veces >= escritas.length * 0.8', a: 'true', cae: 'SCRUM-2198av A4' },
  { fichero: 'src/modules/maintenance/domain/abrirArchivoDeLista.ts', de: "if (lleva('EncryptedPackage')) return 'archivo_con_contrasena';", a: '', cae: 'SCRUM-2198av A5' },
  { fichero: 'src/modules/maintenance/domain/abrirArchivoDeLista.ts', de: 'const texto = contenido(b, e, queda);', a: 'const texto = contenido(b, e);', cae: 'SCRUM-2198av A6' },
  { fichero: 'src/modules/maintenance/domain/abrirArchivoDeLista.ts', de: 'queda = Math.max(1, queda - texto.length);', a: '', cae: 'SCRUM-2198av A6' },
  { fichero: 'src/modules/maintenance/domain/abrirArchivoDeLista.ts', de: "      if (columna >= COLUMNAS_MAX) throw new ListaIlegible('fichero_ilegible');\n", a: '', cae: 'SCRUM-2198av A6' },
];

const { leerLista, trozosDeTexto } = moduloDeDist('../dist/modules/maintenance/domain/leerListaTraida.js');
const { validarItems } = moduloDeDist('../dist/modules/jobs/domain/listasDeAlarmas.js');
const deTexto = (t) => leerLista(trozosDeTexto(t));
const deFilas = (filas) => leerLista(filas.map((celdas, i) => ({ n: i + 1, celdas, tabla: 1 })));
const bloques = (b) => b.bloques.map((x) => [x.nombre, x.puntos.map((p) => p.texto)]);
const dudas = (b, motivo) => b.dudas.filter((d) => d.motivo === motivo).map((d) => d.lineas);
const aparte = (b, motivo) => b.apartado.filter((a) => a.motivo === motivo).map((a) => a.texto);
/** Lo que mandaría la pantalla a `POST /listas/propias` sin tocar nada. */
const items = (b) => b.bloques.flatMap((x) => x.puntos.map((p) => ({ id: p.id, seccion: x.nombre, texto: p.texto, ambito: p.ambito })));

// ── R · Las reglas ───────────────────────────────────────────────────────────────────────────────────

test('SCRUM-2198av R1 · los títulos salen por mayúsculas, dos puntos, viñetas o número; si todo va en mayúsculas, eso no dice nada', () => {
  const esperado = [['Bomba', ['Mirar fugas', 'Medir caudal']], ['Depósito', ['Mirar la boya']]];
  for (const [porque, t] of Object.entries({
    mayusculas: 'BOMBA\nMirar fugas\nMedir caudal\nDEPÓSITO\nMirar la boya', dos_puntos: 'Bomba:\nMirar fugas\nMedir caudal\nDepósito:\nMirar la boya',
    vinetas: 'Bomba\n- Mirar fugas\n- Medir caudal\n\nDepósito\n- Mirar la boya', numeracion: '1. Bomba\n1.1 Mirar fugas\n1.2 Medir caudal\n2. Depósito\n2.1 Mirar la boya',
  })) {
    const b = deTexto(t);
    assert.deepEqual(bloques(b).map(([s, p]) => [s.toLowerCase(), p]), esperado.map(([s, p]) => [s.toLowerCase(), p]), porque);
    assert.deepEqual(b.bloques.map((x) => x.porque), [porque, porque]);
    assert.deepEqual(b.dudas, []);
    assert.equal(validarItems(items(b)).ok, true);
  }
  assert.deepEqual(bloques(deTexto('BOMBA:\nMIRAR FUGAS\nMEDIR CAUDAL\nDEPÓSITO:\nMIRAR LA BOYA')), [['BOMBA', ['MIRAR FUGAS', 'MEDIR CAUDAL']], ['DEPÓSITO', ['MIRAR LA BOYA']]]);
  // Sin ninguna señal no se inventa un bloque: se dice que falta su nombre, y sin él no se puede guardar.
  const sin = deTexto('Mirar fugas\nMedir caudal\nMirar la boya');
  assert.deepEqual(bloques(sin), [[null, ['Mirar fugas', 'Medir caudal', 'Mirar la boya']]]);
  assert.deepEqual(sin.dudas, [{ motivo: 'bloque_sin_nombre', lineas: [1, 2, 3], impide: true }]);
});

test('SCRUM-2198av R2 · un título sin puntos debajo se queda como punto, y se pregunta', () => {
  const b = deTexto('BOMBA\nMirar fugas\nCUADRO\nDEPÓSITO\nMirar la boya\nVALLA');
  assert.deepEqual(bloques(b), [['BOMBA', ['Mirar fugas', 'CUADRO']], ['DEPÓSITO', ['Mirar la boya', 'VALLA']]]);
  assert.deepEqual(dudas(b, 'titulo_sin_puntos'), [[3], [6]]);
  assert.ok(b.dudas.every((d) => !d.impide));
});

test('SCRUM-2198av R3 · una línea cortada se junta y se enseña; si todo va en minúsculas, no se junta nada', () => {
  const b = deTexto('BOMBA\n1. Mirar que no pierde agua por la\njunta ni por\nel eje\n2. Medir caudal.\n3. Limpiar');
  assert.deepEqual(bloques(b), [['BOMBA', ['Mirar que no pierde agua por la junta ni por el eje', 'Medir caudal.', 'Limpiar']]]);
  assert.deepEqual(b.dudas, [{ motivo: 'linea_juntada', lineas: [2, 3, 4], texto: 'Mirar que no pierde agua por la junta ni por el eje', impide: false }]);
  assert.equal(b.bloques[0].puntos[0].original, '1. Mirar que no pierde agua por la\njunta ni por\nel eje');
  assert.deepEqual(bloques(deTexto('BOMBA\nmirar fugas\nmedir caudal'))[0][1], ['mirar fugas', 'medir caudal']);
  assert.deepEqual(bloques(deTexto('BOMBA\nMirar fugas\n\nmedir caudal\nLimpiar'))[0][1], ['Mirar fugas', 'medir caudal', 'Limpiar'], 'con una línea en blanco en medio son dos');
});

test('SCRUM-2198av R4 · los repetidos se dejan todos y se avisa, sin mirar tildes ni mayúsculas; los parecidos no', () => {
  const b = deTexto('BOMBA\nMirar la presión\nMedir caudal\nDEPÓSITO\nmirar la presion\nMirar la presión del aire');
  assert.equal(items(b).length, 4);
  assert.deepEqual(dudas(b, 'repetido'), [[2, 5]]);
});

test('SCRUM-2198av R5 · lo que no cabe se señala entero, sin recortar: puntos de más de 160, más de 100 y nombres de más de 40', () => {
  const largo = `Mirar ${'a'.repeat(155)}`, justo = largo.slice(0, 160);
  const b = deTexto(['BOMBA', justo, largo, ...Array.from({ length: 98 }, (_, i) => `Mirar la pieza ${i}`)].join('\n'));
  assert.equal(b.bloques[0].puntos[1].texto, largo);
  assert.deepEqual(b.dudas, [{ motivo: 'punto_largo', lineas: [3], texto: largo, hay: 161, max: 160, impide: true }]);
  const muchos = deTexto(['BOMBA', ...Array.from({ length: 102 }, (_, i) => `Mirar la pieza ${i}`)].join('\n'));
  assert.equal(items(muchos).length, 102);
  assert.deepEqual(muchos.dudas, [{ motivo: 'demasiados_puntos', lineas: [102, 103], hay: 102, max: 100, impide: true }]);
  const nombre = 'BOMBAS DE LA SALA DE MÁQUINAS DEL SÓTANO DOS';
  assert.deepEqual(deTexto(`${nombre}\nMirar`).dudas.map((d) => [d.motivo, d.texto, d.hay, d.max, d.impide]), [['bloque_largo', nombre, nombre.length, 40, true]]);
});

test('SCRUM-2198av R6 · los datos de cada visita se apartan y se ven; un punto que habla de una fecha o de un cliente se queda', () => {
  const b = deTexto('Revisión de bombas\nCliente: Bar de Mentira   Tel: 600 000 000\nFecha: __/__/____\nBOMBA SI NO N/A\nMirar fugas ☐ ☐ ☐\nFecha y hora correctas\nTeléfono de avisos probado\nHora y fecha\nQue cierre bien\nObservaciones:\nFirma del cliente            Firma del técnico');
  assert.equal(b.nombre, 'Revisión de bombas');
  assert.deepEqual(bloques(b), [['BOMBA', ['Mirar fugas', 'Fecha y hora correctas', 'Teléfono de avisos probado', 'Hora y fecha', 'Que cierre bien']]]);
  assert.deepEqual(aparte(b, 'nombre_de_la_hoja'), ['Revisión de bombas']);
  assert.deepEqual(aparte(b, 'datos_de_la_hoja'), ['Cliente: Bar de Mentira Tel: 600 000 000', 'Fecha: __/__/____', 'Observaciones:', 'Firma del cliente Firma del técnico']);
  assert.deepEqual([b.bloques[0].original, b.bloques[0].puntos[0].original], ['BOMBA SI NO N/A', 'Mirar fugas ☐ ☐ ☐']);
  // Con puntos encima no es el nombre de la hoja, aunque la firma venga enseguida.
  assert.deepEqual(bloques(deTexto('BOMBA\nMirar fugas\nFirma:\nCUADRO\nApretar bornes')), [['BOMBA', ['Mirar fugas']], ['CUADRO', ['Apretar bornes']]]);
});

/** Cada palabra de cada línea que entra tiene que verse en algo que diga que sale de esa línea. */
function loQueFalta(trozos, b) {
  const sale = new Map();
  const suma = (lineas, ...textos) => { for (const n of lineas) sale.set(n, `${sale.get(n) ?? ''} ${textos.join(' ')}`); };
  for (const x of b.bloques) {
    suma(x.lineas, x.original ?? x.nombre ?? '');
    for (const p of x.puntos) suma(p.lineas, p.original ?? p.texto, x.nombre ?? '');
  }
  for (const a of b.apartado) suma(a.lineas, a.texto);
  const trocear = (s) => s.split(/[\s·]+/).filter((x) => /[\p{L}\p{N}☐]/u.test(x)).map((x) => x.replace(/:$/, ''));
  return trozos.flatMap((t) => { const hay = new Set(trocear(sale.get(t.n) ?? '')); return t.celdas.flatMap(trocear).filter((x) => !hay.has(x)).map((x) => `${t.n}: ${x}`); });
}

test('SCRUM-2198av R7 · NADA se pierde: con 3.000 hojas al azar, cada palabra de cada línea sale en un punto, un bloque o lo apartado', () => {
  let semilla = 2198;
  const azar = (n) => { semilla = (semilla * 1103515245 + 12345) % 2147483648; return Math.floor((semilla / 2147483648) * n); };
  const una = (l) => l[azar(l.length)];
  let cuenta = 0;
  const palabra = () => `${una(['Mirar', 'mirar', 'MIRAR', 'Probar', 'nivel'])} ${una(['x', 'X'])}${++cuenta}`;
  const celda = () => una([
    () => '', () => '', () => palabra(), () => palabra(), () => `${palabra()}:`, () => `- ${palabra()}`, () => `${azar(9) + 1}. ${palabra()}`, () => `${azar(3) + 1}.${azar(9) + 1} ${palabra()}`,
    () => `${palabra()} SI NO`, () => `${palabra()} ☐ ☐`, () => 'BOMBA', () => 'Cuadro', () => 'Cliente:', () => `Fecha: ${palabra()}`, () => 'Firma', () => 'Sí', () => 'NO', () => '☐', () => String(azar(20)),
    () => una(['Punto', 'Bloque', 'Nº', 'Sí', 'No', 'Observaciones', 'Zona', 'Tarea']), () => `${palabra()}\n${palabra()}`, () => `${palabra()}\n${palabra()}\n${palabra()}`,
  ])();
  const cabeceras = [['Bloque', 'Punto', 'Sí', 'No'], ['Nº', 'Tarea', 'OK', 'Notas'], ['Punto', 'Sí', '', 'Punto', 'Sí'], ['BOMBA', '', 'CUADRO', '']];
  let conPuntos = 0;
  for (let hoja = 0; hoja < 3000; hoja++) {
    const ancho = 1 + azar(5), tabla = azar(3) > 0;
    const trozos = Array.from({ length: 1 + azar(14) }, (_, i) => ({
      n: i + 1, celdas: tabla && azar(8) === 0 ? una(cabeceras) : Array.from({ length: tabla ? ancho : 1 }, celda),
      ...(tabla && azar(12) > 0 && { tabla: 1 }), ...(azar(12) === 0 && { titulo: una(['fila_unida', 'estilo']) }),
    }));
    const b = leerLista(trozos);
    assert.deepEqual(loQueFalta(trozos, b), [], JSON.stringify(trozos));
    const hay = items(b);
    conPuntos += hay.length > 0 ? 1 : 0;
    // Y si no dice que algo lo impide, se puede guardar tal cual.
    assert.ok(hay.length === 0 || b.dudas.some((d) => d.impide) || validarItems(hay).ok, JSON.stringify(b));
  }
  assert.ok(conPuntos > 2000, `CONTROL: ${conPuntos} hojas con puntos`);
  const t = trozosDeTexto('BOMBA\nMirar fugas');
  assert.deepEqual(loQueFalta(t, { bloques: [], apartado: [] }), ['1: BOMBA', '2: Mirar', '2: fugas'], 'CONTROL: el instrumento ve lo que falta');
});

test('SCRUM-2198av R8 · dos listas lado a lado se leen una detrás de otra; si no está claro que sean dos, se pregunta', () => {
  const dos = [['BOMBA', ['Mirar fugas', 'Medir caudal']], ['CUADRO', ['Apretar bornes', 'Mirar luces']]];
  const separadas = deFilas([['BOMBA', '', 'CUADRO'], ['Mirar fugas', '', 'Apretar bornes'], ['Medir caudal', '', 'Mirar luces']]);
  assert.deepEqual([bloques(separadas), separadas.dudas], [dos, []]);
  const pegadas = deFilas([['BOMBA', 'CUADRO'], ['Mirar fugas', 'Apretar bornes'], ['Medir caudal', 'Mirar luces']]);
  assert.deepEqual([bloques(pegadas), dudas(pegadas, 'dos_listas')], [dos, [[1]]]);
  const conCabecera = deFilas([['Bomba', '', 'Cuadro'], ['Punto', 'Sí', 'Punto', 'Sí'], ['Mirar fugas', '', 'Apretar bornes'], ['Medir caudal', '', 'Mirar luces']]);
  assert.deepEqual(bloques(conCabecera), dos.map(([s, p]) => [s === 'BOMBA' ? 'Bomba' : 'Cuadro', p]));
  // Dos columnas de texto sin título: se coge una, la otra se enseña aparte, y se pregunta.
  const que = deFilas([['Mirar fugas de agua', 'Con linterna'], ['Medir el caudal', 'Con caudalímetro'], ['Limpiar el filtro', 'Con agua']]);
  assert.deepEqual([bloques(que)[0][1], aparte(que, 'otra_columna'), dudas(que, 'columnas_sin_titulo')], [['Mirar fugas de agua', 'Medir el caudal', 'Limpiar el filtro'], ['Con linterna', 'Con caudalímetro', 'Con agua'], [[1, 2, 3]]]);
});

test('SCRUM-2198av R9 · la columna de bloque vale repetida, en blanco o sin puntos; y lo que no se ve en el texto se quita', () => {
  const b = deFilas([['Zona', 'Tarea', 'Sí', 'Cada cuánto'], ['Bomba', 'Mirar fugas', '', 'Mensual'], ['', 'Medir caudal'], ['Valla', ''], ['Cuadro', 'Apretar bornes'], ['Bomba', 'Mirar el eje', 'X']]);
  assert.deepEqual(bloques(b), [['Bomba', ['Mirar fugas', 'Medir caudal', 'Valla', 'Mirar el eje']], ['Cuadro', ['Apretar bornes']]]);
  assert.deepEqual([dudas(b, 'titulo_sin_puntos'), aparte(b, 'cabecera'), aparte(b, 'otra_columna')], [[[4]], ['Zona · Tarea · Sí · Cada cuánto'], ['Mensual', 'X']]);
  const raro = deTexto('BOMBA\nMirar\u200B fu\u0000gas \uD800<b>ya</b>');
  assert.deepEqual(bloques(raro), [['BOMBA', ['Mirar fu gas <b>ya</b>']]]);
});

// ── A · Los archivos ─────────────────────────────────────────────────────────────────────────────────

function zip(piezas) {
  const locales = [], indice = [];
  let donde = 0;
  for (const [nombre, texto] of Object.entries(piezas)) {
    const d = Buffer.from(texto), z = deflateRawSync(d), n = Buffer.from(nombre), l = Buffer.alloc(30), c = Buffer.alloc(46);
    l.write('PK\x03\x04', 0, 'latin1'); l.writeUInt16LE(8, 8); l.writeUInt32LE(crc32(d), 14); l.writeUInt32LE(z.length, 18); l.writeUInt32LE(d.length, 22); l.writeUInt16LE(n.length, 26);
    c.write('PK\x01\x02', 0, 'latin1'); c.writeUInt16LE(8, 10); c.writeUInt32LE(z.length, 20); c.writeUInt32LE(d.length, 24); c.writeUInt16LE(n.length, 28); c.writeUInt32LE(donde, 42);
    locales.push(l, n, z); indice.push(c, n);
    donde += 30 + n.length + z.length;
  }
  const i = Buffer.concat(indice), fin = Buffer.alloc(22);
  fin.write('PK\x05\x06', 0, 'latin1'); fin.writeUInt16LE(Object.keys(piezas).length, 8); fin.writeUInt16LE(Object.keys(piezas).length, 10); fin.writeUInt32LE(i.length, 12); fin.writeUInt32LE(donde, 16);
  return Buffer.concat([...locales, i, fin]);
}
const parrafo = (t, props = '', trozo = '') => `<w:p><w:pPr>${props}</w:pPr><w:r><w:rPr>${trozo}</w:rPr><w:t>${t}</w:t></w:r></w:p>`;
const vineta = (t) => parrafo(t, '<w:numPr/>'), titulo = (t) => parrafo(t, '<w:pStyle w:val="Ttulo1"/>');
const celdaW = (t, ancho = 1) => `<w:tc><w:tcPr><w:gridSpan w:val="${ancho}"/></w:tcPr>${parrafo(t)}</w:tc>`;
const tablaW = (...filas) => `<w:tbl>${filas.map((f) => `<w:tr>${f.join('')}</w:tr>`).join('')}</w:tbl>`;
const word = (cuerpo, mas = {}) => zip({ 'word/document.xml': `<w:document><w:body>${cuerpo}</w:body></w:document>`, ...mas });
const celdaX = (ref, t) => `<c r="${ref}" t="inlineStr"><is><t>${t}</t></is></c>`;
const hojaX = (filas, unidas = []) => `<worksheet><sheetData>${filas.map((f, i) => `<row r="${i + 1}">${f.map((t, j) => (t === '' ? '' : celdaX(`${'ABCDEF'[j]}${i + 1}`, t))).join('')}</row>`).join('')}</sheetData><mergeCells>${unidas.map((u) => `<mergeCell ref="${u}"/>`).join('')}</mergeCells></worksheet>`;
const excel = (hojas) => zip({
  'xl/workbook.xml': `<workbook><sheets>${Object.keys(hojas).map((n, i) => `<sheet name="${n}" sheetId="${i + 1}" r:id="r${i}"/>`).join('')}</sheets></workbook>`,
  'xl/_rels/workbook.xml.rels': `<Relationships>${Object.keys(hojas).map((_, i) => `<Relationship Id="r${i}" Target="worksheets/h${i}.xml"/>`).join('')}</Relationships>`,
  ...Object.fromEntries(Object.values(hojas).map((x, i) => [`xl/worksheets/h${i}.xml`, x])),
});

const A = 7, APAGADA = 9;
inyectarBase({ 'merchant.findUnique': ({ where }) => ({ id: where.id, country: 'ES', flags: where.id === APAGADA ? {} : { MAINTENANCE_ENABLED: true } }) });
const router = moduloDeDist('../dist/modules/maintenance/app/routes/maintenance.routes.js').default;
const express = requiere('express');
async function pedir(cuerpo, { de = A, rol = 'admin' } = {}) {
  const app = express();
  app.use(express.json({ limit: '2mb' }));
  app.use((req, _res, next) => { Object.assign(req, reqDeSesion({ rol, merchantId: de })); next(); });
  app.use('/admin/maintenance', router);
  const srv = await new Promise((ok) => { const s = app.listen(0, '127.0.0.1', () => ok(s)); });
  try {
    return await new Promise((ok, ko) => {
      const pet = http.request({ host: '127.0.0.1', port: srv.address().port, path: '/admin/maintenance/listas/leer', method: 'POST', agent: false, headers: { 'content-type': 'application/json' } }, (res) => {
        const trozos = [];
        res.on('data', (c) => trozos.push(c));
        res.on('end', () => ok({ status: res.statusCode, cuerpo: JSON.parse(Buffer.concat(trozos).toString('utf8')) }));
      });
      pet.on('error', ko);
      pet.end(JSON.stringify(cuerpo));
    });
  } finally { await new Promise((ok) => srv.close(ok)); }
}
const subir = async (bytes, mas = {}) => (await pedir({ fichero: Buffer.from(bytes).toString('base64'), ...mas })).cuerpo;

test('SCRUM-2198av A1 · Word: párrafos y tablas en su orden, con lo de fuera de la tabla, y el encabezado aparte', async () => {
  const b = await subir(word([
    titulo('Hoja de bombas'), parrafo('Cliente: Bar de Mentira'), parrafo('Bomba', '', '<w:b/>'), vineta('Mirar fugas'), vineta('Medir caudal'), '<w:p><w:r><w:instrText>PAGE</w:instrText></w:r></w:p>', titulo('Cuadro'),
    tablaW([celdaW('Tarea'), celdaW('Sí'), celdaW('No')], [celdaW('Apretar bornes'), celdaW(''), celdaW('')], [celdaW('Mirar luces'), celdaW(''), celdaW('')], [celdaW('Depósito', 3)], [celdaW('Mirar la boya'), celdaW(''), celdaW('')]),
    parrafo('Al acabar'), vineta('Dejar todo limpio'), parrafo('<!-- -->Firma:'),
  ].join(''), { 'word/header1.xml': `<w:hdr>${parrafo('Taller Inventado')}</w:hdr>` }));
  assert.equal(b.origen, 'docx');
  assert.equal(b.nombre, 'Hoja de bombas');
  assert.deepEqual(bloques(b), [['Bomba', ['Mirar fugas', 'Medir caudal']], ['Cuadro', ['Apretar bornes', 'Mirar luces']], ['Depósito', ['Mirar la boya']], ['Al acabar', ['Dejar todo limpio']]]);
  assert.deepEqual([aparte(b, 'datos_de_la_hoja'), aparte(b, 'encabezado_o_pie'), b.dudas], [['Cliente: Bar de Mentira', 'Firma:'], ['Taller Inventado'], []]);
  // Una página partida en dos con una tabla: cada celda por su lado, sin cruzarlas.
  const dentro = (...t) => `<w:tc>${t.join('')}</w:tc>`;
  const partida = await subir(word(tablaW([dentro(parrafo('BOMBA'), vineta('Mirar fugas'), vineta('Medir caudal')), dentro(parrafo('CUADRO'), tablaW([celdaW('Apretar bornes')], [celdaW('Mirar luces')]))])));
  assert.deepEqual(bloques(partida), [['BOMBA', ['Mirar fugas', 'Medir caudal']], ['CUADRO', ['Apretar bornes', 'Mirar luces']]]);
});

test('SCRUM-2198av A2 · Excel: una fila unida de lado a lado es un bloque, y cada punto dice su fila', async () => {
  const b = await subir(excel({ Hoja: hojaX([['Nº', 'Tarea', 'Sí', 'No'], ['Bomba'], ['1', 'Mirar fugas'], ['2', 'Medir caudal &amp; presión'], [], ['Cuadro'], ['', 'Apretar bornes'], ['', 'Mirar luces']], ['A2:D2', 'A6:D6']) }));
  assert.deepEqual([b.origen, bloques(b), b.dudas], ['xlsx', [['Bomba', ['Mirar fugas', 'Medir caudal & presión']], ['Cuadro', ['Apretar bornes', 'Mirar luces']]], []]);
  assert.deepEqual(b.bloques[0].puntos[0], { id: 'p1', texto: 'Mirar fugas', ambito: 'instalacion', lineas: [3], original: '1 Mirar fugas' });
});

test('SCRUM-2198av A3 · un libro con varias hojas: la primera que tenga una lista, se dice cuáles hay y se puede pedir otra', async () => {
  const libro = excel({ Portada: hojaX([['Hecho por la oficina']]), Bombas: hojaX([['BOMBA'], ['Mirar fugas'], ['Medir caudal']]), Cuadros: hojaX([['CUADRO'], ['Apretar bornes'], ['Mirar luces']]) });
  const nombres = ['Portada', 'Bombas', 'Cuadros'];
  const b = await subir(libro);
  assert.deepEqual([bloques(b)[0][0], b.hoja], ['BOMBA', { numero: 2, nombre: 'Bombas', total: 3, nombres }]);
  assert.deepEqual((await subir(libro, { hoja: 3 })).hoja, { numero: 3, nombre: 'Cuadros', total: 3, nombres });
  assert.deepEqual(await subir(libro, { hoja: 4 }), { error: 'hoja_no_valida', details: { max: 3 } });
  const ods = await subir(zip({ mimetype: 'application/vnd.oasis.opendocument.spreadsheet',
    'content.xml': `<office:document-content>${['Portada', 'Bombas'].map((n) => `<table:table table:name="${n}">${(n === 'Portada' ? ['Hola'] : ['BOMBA', 'Mirar fugas', 'Medir caudal']).map((t) => `<table:table-row><table:table-cell><text:p>${t}</text:p></table:table-cell></table:table-row>`).join('')}</table:table>`).join('')}</office:document-content>` }));
  assert.deepEqual([ods.origen, bloques(ods), ods.hoja], ['ods', [['BOMBA', ['Mirar fugas', 'Medir caudal']]], { numero: 2, nombre: 'Bombas', total: 2, nombres: ['Portada', 'Bombas'] }]);
});

test('SCRUM-2198av A4 · un CSV se parte por columnas; un texto con comas, no', async () => {
  const csv = await subir(Buffer.from('Zona;Tarea;Sí\nBomba;Presión, caudal y fugas;\nBomba;"Eje; mirar holgura";\n', 'latin1'));
  assert.deepEqual([csv.origen, bloques(csv)], ['csv', [['Bomba', ['Presión, caudal y fugas', 'Eje; mirar holgura']]]]);
  const texto = await subir('BOMBA\nMirar presión, caudal y fugas\nLimpiar\nMirar eje, junta\nMedir agua, aire\n');
  assert.deepEqual([texto.origen, bloques(texto)], ['texto', [['BOMBA', ['Mirar presión, caudal y fugas', 'Limpiar', 'Mirar eje, junta', 'Medir agua, aire']]]]);
});

test('SCRUM-2198av A5 · lo que no se puede leer dice qué es', async () => {
  const ole = (nombre) => Buffer.concat([Buffer.from('\xd0\xcf\x11\xe0\xa1\xb1\x1a\xe1', 'latin1'), Buffer.alloc(600), Buffer.from(nombre, 'utf16le')]);
  const L = (s) => Buffer.from(s, 'latin1');
  for (const [error, ...archivos] of [
    ['pdf_no_se_lee', L('%PDF-1.7 hola')], ['foto_no_se_lee', L('\xff\xd8\xff\xe0 foto'), L('\x89PNG\r\n foto'), L('\x00\x00\x00\x18ftypheic')],
    ['word_antiguo', ole('WordDocument')], ['excel_antiguo', ole('Workbook')], ['archivo_con_contrasena', Buffer.concat([ole('EncryptedPackage'), Buffer.from('Workbook', 'utf16le')])],
    ['formato_no_admitido', L('{\\rtf1 hola}'), L('<html><table>'), L('hola\0\0'), zip({ 'ppt/presentation.xml': '<a/>' })],
    ['fichero_ilegible', L('PK\x03\x04 roto'), word('<w:p>').subarray(0, 60)], ['fichero_vacio', word(''), excel({ Hoja: hojaX([]) }), L(' \n ')],
  ]) for (const a of archivos) assert.deepEqual(await pedir({ fichero: a.toString('base64') }), { status: 400, cuerpo: { error } }, `${error}: ${a.toString('latin1', 0, 12)}`);
});

test('SCRUM-2198av A6 · lo que no cabe se rechaza con su código, no se lee a medias', async () => {
  const relleno = (mb) => ' '.repeat(mb * 1024 * 1024);
  const ilegible = { error: 'fichero_ilegible' };
  assert.deepEqual(await subir(word(relleno(17) + parrafo('Mirar fugas'))), ilegible);
  assert.deepEqual(await subir(excel({ Una: relleno(9) + hojaX([['Hola']]), Otra: relleno(9) + hojaX([['BOMBA'], ['Mirar fugas'], ['Medir caudal']]) })), ilegible, 'el tope es del archivo entero, no de cada hoja');
  assert.deepEqual(await subir(excel({ Hoja: `<worksheet><sheetData><row r="1">${celdaX('XFD1', 'Mirar fugas')}</row></sheetData></worksheet>` })), ilegible);
  assert.equal(bloques(await subir(word(relleno(12) + parrafo('Mirar fugas')))).length, 1, 'CONTROL: por debajo del tope se lee');
  assert.deepEqual((await pedir({ texto: 'a'.repeat(200_001) })).cuerpo, { error: 'demasiado_texto', details: { max: 200_000 } });
  assert.deepEqual((await pedir({ texto: 'Mirar\n'.repeat(2501) })).cuerpo, { error: 'demasiadas_filas', details: { max: 2500 } });
});

// ── P · La ruta ──────────────────────────────────────────────────────────────────────────────────────

test('SCRUM-2198av P1 · apagado no existe para nadie; encendido, solo el administrador', async () => {
  const texto = 'BOMBA\nMirar fugas';
  for (const rol of ['admin', 'tecnico']) assert.deepEqual(await pedir({ texto }, { de: APAGADA, rol }), { status: 404, cuerpo: { error: 'not_found' } }, rol);
  assert.equal((await pedir({ texto }, { rol: 'tecnico' })).status, 403);
  assert.equal((await pedir({ texto })).status, 200, 'CONTROL');
});

test('SCRUM-2198av P2 · la respuesta entera, con una petición cerrada: texto o archivo, nunca los dos', async () => {
  assert.deepEqual(await pedir({ texto: 'BOMBA\n1. Mirar fugas\nFirma:' }), { status: 200, cuerpo: {
    nombre: null,
    bloques: [{ nombre: 'BOMBA', porque: 'mayusculas', lineas: [1], puntos: [{ id: 'p1', texto: 'Mirar fugas', ambito: 'instalacion', lineas: [2], original: '1. Mirar fugas' }] }],
    dudas: [], apartado: [{ motivo: 'datos_de_la_hoja', lineas: [3], texto: 'Firma:' }], origen: 'texto', hoja: null,
  } });
  for (const mal of [{}, { texto: '' }, { texto: 'a', fichero: 'a' }, { texto: 'a', merchantId: 8 }, { fichero: 'a', hoja: 0 }, { texto: 7 }]) {
    const r = await pedir(mal);
    assert.deepEqual([r.status, r.cuerpo.error], [400, 'validation_error'], JSON.stringify(mal));
  }
});
