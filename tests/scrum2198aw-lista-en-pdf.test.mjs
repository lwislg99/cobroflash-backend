// tests/scrum2198aw-lista-en-pdf.test.mjs — SCRUM-2198aw
//
// La lista de revisión que trae una empresa, en un PDF con texto. Los PDF se hacen aquí, con listas inventadas, y pasan por el
// lector de verdad en su hilo. La colocación va en C y lo que no se puede leer, en L.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import PDFDocument from 'pdfkit';
import { moduloDeDist } from './_envio-doblado.mjs';

export const MUTACIONES_QUE_ME_TUMBAN = [
  { fichero: 'src/modules/maintenance/domain/colocarPdf.ts', de: "  if (enLosDos(casillasDetras) >= 3) return 'segura';\n", a: '', cae: 'SCRUM-2198aw C2' },
  { fichero: 'src/modules/maintenance/domain/colocarPdf.ts', de: "dudas.push({ motivo: 'dos_columnas', lineas: [...new Set(tramos.map((t) => t.n))], impide: false });", a: '{}', cae: 'SCRUM-2198aw C3' },
  { fichero: 'src/modules/maintenance/domain/colocarPdf.ts', de: 'd < 0.85 * normal || (minuscula && d < 1.1 * normal)', a: 'false', cae: 'SCRUM-2198aw C4' },
  { fichero: 'src/modules/maintenance/domain/colocarPdf.ts', de: 'd < 0.85 * normal || (minuscula && d < 1.1 * normal)', a: 'true', cae: 'SCRUM-2198aw C4' },
  { fichero: 'src/modules/maintenance/domain/colocarPdf.ts', de: 'nombres.forEach(({ c }, k) => { grupo[inicios[k]].celdas[bloque] = c; });', a: 'nombres.forEach(({ c, f }) => { f.celdas[bloque] = c; });', cae: 'SCRUM-2198aw C5' },
  { fichero: 'src/modules/maintenance/domain/colocarPdf.ts', de: '{ bien = false; continue; }', a: 'continue;', cae: 'SCRUM-2198aw C5' },
  { fichero: 'src/modules/maintenance/domain/colocarPdf.ts', de: '    tramos.push(...nombres);\n', a: '', cae: 'SCRUM-2198aw C6' },
  { fichero: 'src/modules/maintenance/domain/colocarPdf.ts', de: "for (const l of deLado) apartado.push({ motivo: 'texto_de_lado', lineas: [], texto: limpia(l.t) });", a: '', cae: 'SCRUM-2198aw C6' },
  { fichero: 'src/modules/maintenance/domain/colocarPdf.ts', de: 'for (const f of fs) fuera.add(f);', a: '', cae: 'SCRUM-2198aw C7' },
  { fichero: 'src/modules/maintenance/domain/colocarPdf.ts', de: 'if (f.entera) { seguido.push(...f.tramos); continue; }', a: '', cae: 'SCRUM-2198aw C7' },
  { fichero: 'src/modules/maintenance/domain/colocarPdf.ts', de: 'if (vacias.length > 0) dudas.push', a: 'if (false) dudas.push', cae: 'SCRUM-2198aw C7' },
  { fichero: 'src/modules/maintenance/domain/colocarPdf.ts', de: "for (const t of pagina.notas) apartado.push({ motivo: 'nota_o_formulario', lineas: [], texto: limpia(t) });", a: '', cae: 'SCRUM-2198aw C8' },
  { fichero: 'src/modules/maintenance/domain/colocarPdf.ts', de: ' else sueltas.push(fila(c, i));', a: ' else apartado(c);', cae: 'SCRUM-2198aw C9' },
  { fichero: 'src/modules/maintenance/domain/colocarPdf.ts', de: "s.replaceAll('\\u0131\\u0301', '\\u00ed').normalize('NFC')", a: 's', cae: 'SCRUM-2198aw C9' },
  { fichero: 'src/modules/maintenance/domain/colocarPdf.ts', de: "dudas.push({ motivo: 'letras_sin_leer'", a: "[].push({ motivo: 'letras_sin_leer'", cae: 'SCRUM-2198aw C9' },
  { fichero: 'src/modules/maintenance/domain/abrirArchivoDeLista.ts', de: "if (texto !== '' && !puestas.has(t.n)) apartado.push", a: 'if (true) apartado.push', cae: 'SCRUM-2198aw C1' },
  { fichero: 'src/modules/maintenance/domain/leerPdfEnHilo.ts', de: "(err as Error)?.name === 'PasswordException' ? 'archivo_con_contrasena' : 'pdf_no_se_lee'", a: "'pdf_no_se_lee'", cae: 'SCRUM-2198aw L1' },
  { fichero: 'src/modules/maintenance/domain/leerPdfEnHilo.ts', de: "if (pdf.numPages > paginasMax) return { error: 'demasiadas_paginas', max: paginasMax };", a: '', cae: 'SCRUM-2198aw L1' },
  { fichero: 'src/modules/maintenance/domain/leerPdfEnHilo.ts', de: '< LETRAS_MIN)', a: '< 0)', cae: 'SCRUM-2198aw L1' },
  { fichero: 'src/modules/maintenance/domain/leerPdfEnHilo.ts', de: "if (!entero) colocado.dudas.push({ motivo: 'pdf_incompleto', lineas: [], impide: false });", a: '', cae: 'SCRUM-2198aw L2' },
  { fichero: 'src/modules/maintenance/domain/leerPdfEnHilo.ts', de: '++trozos <= trozosMax', a: '++trozos > 0', cae: 'SCRUM-2198aw L3' },
  { fichero: 'src/modules/maintenance/domain/abrirPdf.ts', de: 'Date.now() - desde > tiempoMax ||', a: '', cae: 'SCRUM-2198aw L3' },
  { fichero: 'src/modules/maintenance/domain/abrirPdf.ts', de: "if (leyendo >= A_LA_VEZ) throw no('lector_ocupado');", a: '', cae: 'SCRUM-2198aw L4' },
  { fichero: 'src/modules/maintenance/domain/abrirPdf.ts', de: '    leyendo--;\n', a: '', cae: 'SCRUM-2198aw L4' },
  { fichero: 'src/modules/maintenance/domain/leerPdfEnHilo.ts', de: 'pedir.cache[donde] = { id: donde, filename: donde, loaded: true, exports: {} } as NodeJS.Module;', a: '', cae: 'SCRUM-2198aw L5' },
];

const { leerListaTraida } = moduloDeDist('../dist/modules/maintenance/domain/abrirArchivoDeLista.js');
const { abrirPdf } = moduloDeDist('../dist/modules/maintenance/domain/abrirPdf.js');
const { colocarPdf } = moduloDeDist('../dist/modules/maintenance/domain/colocarPdf.js');

/** Un PDF de A4. `pinta` recibe una función que escribe un texto en su sitio y el documento. */
function hacerPdf(pinta, opciones = {}) {
  return new Promise((ok, mal) => {
    const doc = new PDFDocument({ size: 'A4', margin: 0, ...opciones });
    const trozos = [];
    doc.on('data', (d) => trozos.push(d)).on('end', () => ok(Buffer.concat(trozos))).on('error', mal);
    const pon = (x, y, texto, { negrita = false, cuerpo = 9 } = {}) => doc.font(negrita ? 'Helvetica-Bold' : 'Helvetica').fontSize(cuerpo).text(texto, x, y, { lineBreak: false });
    pinta(pon, doc);
    doc.end();
  });
}
const leer = (b) => leerListaTraida({ fichero: b.toString('base64') });
const leerHecho = async (pinta, opciones) => leer(await hacerPdf(pinta, opciones));
const bloques = (b) => b.bloques.map((x) => [x.nombre, x.puntos.map((p) => p.texto)]);
const motivos = (b) => b.dudas.map((d) => d.motivo);
const aparte = (b, motivo) => b.apartado.filter((a) => a.motivo === motivo).map((a) => a.texto);
const casilla = (doc, x, y) => doc.rect(x, y, 7, 7).stroke();
const titulo = { negrita: true };

// ── C · La colocación ────────────────────────────────────────────────────────────────────────────────

test('SCRUM-2198aw C1 · una hoja con sus títulos, sus puntos y sus casillas dibujadas; cada renglón leído acaba en algún sitio', async () => {
  const b = await leerHecho((pon, doc) => {
    pon(50, 40, 'Hoja de la bomba de riego', { negrita: true, cuerpo: 14 });
    pon(50, 65, 'Cliente: Huerta Imaginada');
    [['Aspiración', ['Mirar la rejilla', 'Limpiar el filtro de entrada']], ['Impulsión', ['Medir la presión', 'Apretar las bridas']]].forEach(([nombre, puntos], g) => {
      pon(50, 100 + g * 80, nombre, titulo);
      puntos.forEach((p, i) => { casilla(doc, 55, 120 + g * 80 + i * 18); pon(72, 120 + g * 80 + i * 18, p); });
    });
  });
  assert.deepEqual(bloques(b), [['Aspiración', ['Mirar la rejilla', 'Limpiar el filtro de entrada']], ['Impulsión', ['Medir la presión', 'Apretar las bridas']]]);
  assert.equal(b.nombre, 'Hoja de la bomba de riego');
  assert.equal(b.origen, 'pdf');
  assert.deepEqual(b.renglones, { leidos: 8, sinColocar: 0 });
  assert.deepEqual(b.apartado.map((a) => a.motivo), ['nombre_de_la_hoja', 'datos_de_la_hoja']);
  assert.deepEqual(b.dudas, []);
});

const IZQUIERDA = ['Mirar la boya del pozo', 'Limpiar la arqueta', 'Probar el flotador', 'Apretar la tapa'];
const DERECHA = ['Medir el consumo', 'Probar el diferencial', 'Revisar el contactor', 'Leer el contador'];

test('SCRUM-2198aw C2 · dos columnas de página: primero toda la izquierda y luego toda la derecha, cada punto en su bloque', async () => {
  const b = await leerHecho((pon) => {
    [[50, 'POZO', IZQUIERDA], [310, 'CUADRO', DERECHA]].forEach(([x, nombre, puntos], lado) => {
      pon(x, 60, nombre, titulo);
      // Los renglones de un lado no van a la altura de los del otro.
      puntos.forEach((p, i) => { pon(x, 80 + lado * 6 + i * 20, p); pon(x + 170, 80 + lado * 6 + i * 20, '[ ]'); pon(x + 195, 80 + lado * 6 + i * 20, '[ ]'); });
    });
    pon(50, 200, 'Firma del cliente:');
  });
  assert.deepEqual(bloques(b), [['POZO', IZQUIERDA], ['CUADRO', DERECHA]]);
  assert.ok(!motivos(b).includes('dos_columnas'));
  // Sin títulos, lo confirman las casillas.
  const sin = await leerHecho((pon) => {
    [[50, IZQUIERDA], [310, DERECHA]].forEach(([x, puntos]) => puntos.forEach((p, i) => { pon(x, 80 + i * 20, p); pon(x + 170, 80 + i * 20, '[ ]'); }));
  });
  assert.deepEqual(bloques(sin), [[null, [...IZQUIERDA, ...DERECHA]]]);
});

test('SCRUM-2198aw C3 · si nada confirma que son dos columnas, se separan y se pregunta', async () => {
  const b = await leerHecho((pon) => {
    IZQUIERDA.forEach((p, i) => pon(50, 80 + i * 20, p));
    DERECHA.forEach((p, i) => pon(310, 88 + i * 20, p));
  });
  assert.deepEqual(bloques(b), [[null, [...IZQUIERDA, ...DERECHA]]]);
  assert.ok(motivos(b).includes('dos_columnas'));
});

test('SCRUM-2198aw C4 · una celda de dos renglones es un punto; dos puntos seguidos y largos son dos', async () => {
  const largos = ['Comprobar que la rejilla de ventilación de la sala de bombas está sin tapar', 'Reapretar las abrazaderas de la tubería de impulsión y las de la aspiración'];
  const b = await leerHecho((pon, doc) => {
    pon(50, 50, 'Nº', titulo); pon(80, 50, 'Trabajo', titulo); pon(430, 50, 'Bien', titulo); pon(480, 50, 'Mal', titulo);
    pon(50, 80, '1'); pon(80, 80, 'Mirar fugas');
    largos.forEach((p, i) => { pon(50, 94 + i * 14, `${i + 2}`); pon(80, 94 + i * 14, p); });
    pon(50, 127, '4'); pon(80, 122, 'Anotar la presión de la red en el manómetro de la entrada y la que hay'); pon(80, 132, 'en el de la salida');
    pon(50, 146, '5'); pon(80, 146, 'Leer el contador');
    casilla(doc, 430, 80);
  });
  assert.deepEqual(bloques(b), [[null, ['Mirar fugas', ...largos, 'Anotar la presión de la red en el manómetro de la entrada y la que hay en el de la salida', 'Leer el contador']]]);
});

const POR_ZONA = [['Bomba', ['Mirar fugas', 'Oír los rodamientos', 'Medir el caudal']], ['Cuadro', ['Apretar bornas', 'Probar el diferencial', 'Leer avisos', 'Limpiar el polvo', 'Mirar la puerta']]];
const conZonas = (alturaDe) => (pon) => {
  pon(50, 50, 'Zona', titulo); pon(150, 50, 'Trabajo', titulo); pon(400, 50, 'Bien', titulo);
  let y = 75;
  for (const [zona, puntos] of POR_ZONA) {
    pon(50, alturaDe(y, y + (puntos.length - 1) * 20), zona);
    for (const p of puntos) { pon(150, y, p); y += 20; }
  }
};

test('SCRUM-2198aw C5 · el nombre del bloque a media altura de sus puntos, o en el primero; si no cuadra, se pregunta', async () => {
  for (const [como, alturaDe] of [['en medio', (a, z) => (a + z) / 2], ['arriba', (a) => a]]) {
    const b = await leerHecho(conZonas(alturaDe));
    assert.deepEqual(bloques(b), POR_ZONA, como);
    assert.ok(!motivos(b).includes('bloque_dudoso'), como);
  }
  const abajo = await leerHecho(conZonas((_, z) => z + 5));
  assert.ok(motivos(abajo).includes('bloque_dudoso'));
  const leidos = abajo.bloques.flatMap((x) => x.puntos.map((p) => p.texto));
  for (const p of POR_ZONA.flatMap(([, suyos]) => suyos)) assert.ok(leidos.includes(p), p);
});

test('SCRUM-2198aw C6 · el nombre del bloque escrito de lado; lo demás que vaya de lado se enseña aparte', async () => {
  const b = await leerHecho((pon, doc) => {
    pon(50, 50, 'Zona', titulo); pon(100, 50, 'Trabajo', titulo); pon(400, 50, 'Bien', titulo);
    let y = 75;
    for (const [zona, puntos] of POR_ZONA) {
      const medio = y + (puntos.length - 1) * 10 + 4;
      doc.save().font('Helvetica-Bold').fontSize(9).rotate(-90, { origin: [60, medio] });
      doc.text(zona, 60 - doc.widthOfString(zona) / 2, medio - 4, { lineBreak: false }).restore();
      for (const p of puntos) { pon(100, y, p); y += 20; }
    }
    doc.save().rotate(90, { origin: [560, 700] }).font('Helvetica').fontSize(6).text('Modelo de hoja 12', 560, 700, { lineBreak: false }).restore();
  });
  assert.deepEqual(bloques(b), POR_ZONA);
  assert.deepEqual(aparte(b, 'texto_de_lado'), ['Modelo de hoja 12']);
});

test('SCRUM-2198aw C7 · varias páginas: el encabezado y el pie se apartan una vez, la tabla sigue, y una página sin texto se dice', async () => {
  const puntos = Array.from({ length: 12 }, (_, i) => `Revisar la electroválvula del sector ${String.fromCharCode(65 + i)}`);
  const b = await leerHecho((pon, doc) => {
    [0, 1].forEach((p) => {
      if (p > 0) doc.addPage();
      pon(50, 30, 'Riegos de Mentira'); pon(500, 810, `Página ${p + 1} de 3`);
      if (p === 0) { pon(50, 70, 'Zona', titulo); pon(150, 70, 'Trabajo', titulo); pon(400, 70, 'Notas', titulo); }
      if (p === 0) pon(50, 95, 'Huerta');
      puntos.slice(p * 6, p * 6 + 6).forEach((x, i) => { pon(150, 95 + i * 20, x); pon(400, 95 + i * 20, i % 2 ? 'cada mes' : 'cada año'); });
    });
    doc.addPage();
    casilla(doc, 50, 50);
  });
  assert.deepEqual(bloques(b), [['Huerta', puntos]]);
  assert.deepEqual(aparte(b, 'encabezado_o_pie'), ['Riegos de Mentira', 'Página 1 de 3', 'Página 2 de 3']);
  assert.deepEqual(b.dudas.map((d) => [d.motivo, d.texto]), [['paginas_sin_texto', '3']]);
});

test('SCRUM-2198aw C8 · lo escrito en las casillas de un formulario se enseña aparte', async () => {
  const b = await leerHecho((pon, doc) => {
    pon(50, 60, 'BOMBA', titulo); pon(50, 80, 'Mirar fugas'); pon(50, 100, 'Medir el caudal');
    doc.font('Helvetica').initForm();
    doc.formText('nota', 50, 140, 200, 20, { value: 'La junta va muy justa' });
  });
  assert.deepEqual(bloques(b), [['BOMBA', ['Mirar fugas', 'Medir el caudal']]]);
  assert.deepEqual(aparte(b, 'nota_o_formulario'), ['La junta va muy justa']);
});

test('SCRUM-2198aw C9 · en 400 hojas al azar no se pierde ni un texto, y una letra que no se puede leer se dice', () => {
  let semilla = 7;
  const azar = (n) => { semilla = (semilla * 1103515245 + 12345) % 2147483648; return Math.floor(semilla / 65536) % n; };
  let sueltos = 0;
  for (let hoja = 0; hoja < 400; hoja++) {
    const letras = Array.from({ length: 5 + azar(60) }, (_, i) => {
      const t = azar(5) === 0 ? ['☐', 'SI', '12', 'Trabajo', 'ZONA'][azar(5)] : `marca${hoja}x${i}q ${'texto '.repeat(azar(6))}`.trim();
      return { t, x: azar(3) ? azar(4) * 140 + 40 : azar(560), y: azar(2) ? 40 + azar(38) * 20 : 40 + azar(760), w: t.length * 4.5, h: 9, f: `f${azar(2)}`, giro: azar(25) === 0 ? 1 + azar(3) : 0 };
    });
    const mitad = letras.length >> 1;
    const { trozos, apartado } = colocarPdf([letras.slice(0, mitad), letras.slice(mitad)].map((suyas) => ({ ancho: 595, alto: 842, letras: suyas, notas: [] })));
    const sale = [...trozos.flatMap((t) => t.celdas), ...apartado.map((a) => a.texto)].join(' ');
    for (const { t } of letras) for (const p of t.split(' ')) assert.ok(sale.includes(p), `hoja ${hoja}: falta «${p}»`);
    sueltos += apartado.filter((a) => a.motivo === 'sin_colocar').length;
  }
  assert.equal(sueltos, 0, 'nada queda sin colocar: el aviso es una red, no el camino');
  const letra = (t, y) => ({ t, x: 50, y, w: 80, h: 9, f: 'f', giro: 0 });
  const b = colocarPdf([{ ancho: 595, alto: 842, notas: [], letras: [letra('Va\0lvula de paso', 50), letra('Mirar la v\u0131\u0301a de agua', 70)] }]);
  assert.deepEqual(b.trozos.map((t) => t.celdas[0]), ['Valvula de paso', 'Mirar la vía de agua']);
  assert.deepEqual(b.dudas.map((d) => [d.motivo, d.lineas]), [['letras_sin_leer', [1]]]);
});

// ── L · Lo que no se puede leer ──────────────────────────────────────────────────────────────────────

const lista = (pon) => { pon(50, 60, 'BOMBA', titulo); pon(50, 80, 'Mirar fugas'); pon(50, 100, 'Medir el caudal'); };
const falla = (codigo, max) => (err) => { assert.deepEqual([err.codigo, err.max], [codigo, max]); return true; };

test('SCRUM-2198aw L1 · con contraseña, sin texto, con demasiadas páginas o roto: cada uno con su código', async () => {
  await assert.rejects(leerHecho(lista, { userPassword: 'secreta' }), falla('archivo_con_contrasena'));
  await assert.rejects(leerHecho((pon, doc) => { doc.rect(50, 50, 200, 200).fill(); pon(50, 800, 'Escáner'); }), falla('pdf_sin_texto'));
  await assert.rejects(leerHecho((pon, doc) => { for (let i = 0; i < 21; i++) { if (i > 0) doc.addPage(); lista(pon); } }), falla('demasiadas_paginas', 20));
  await assert.rejects(leer(Buffer.from('%PDF-1.7 esto no es un PDF')), falla('pdf_no_se_lee'));
});

test('SCRUM-2198aw L2 · un PDF sin su final se lee y se avisa', async () => {
  const entero = await hacerPdf(lista);
  const b = await leer(entero.subarray(0, entero.lastIndexOf('%%EOF')));
  assert.deepEqual(bloques(b), [['BOMBA', ['Mirar fugas', 'Medir el caudal']]]);
  assert.deepEqual(motivos(b), ['pdf_incompleto']);
  assert.deepEqual(motivos(await leer(entero)), []);
});

const no = (codigo, max) => Object.assign(new Error(codigo), { codigo, max });

test('SCRUM-2198aw L3 · lo que pasa de un tope se corta y se dice, y el siguiente se lee', async () => {
  const bueno = await hacerPdf(lista);
  await assert.rejects(abrirPdf(bueno, 10, no), falla('demasiado_texto', 10));
  await assert.rejects(abrirPdf(bueno, 1000, no, 1), falla('pdf_demasiado_grande'));
  const muchos = await hacerPdf((pon) => { for (let i = 0; i < 21_000; i++) pon((i % 50) * 11, 10 + Math.floor(i / 50) * 1.9, 'a', { cuerpo: 2 }); });
  await assert.rejects(leer(muchos), falla('pdf_demasiado_grande'));
  assert.equal((await abrirPdf(bueno, 1000, no)).leidas, 3);
});

test('SCRUM-2198aw L4 · dos a la vez; al tercero se le dice que vuelva a probar', async () => {
  const bueno = await hacerPdf(lista);
  const todos = await Promise.allSettled([leer(bueno), leer(bueno), leer(bueno)]);
  assert.deepEqual(todos.map((r) => r.reason?.codigo ?? 'leida'), ['leida', 'leida', 'lector_ocupado']);
  assert.equal(todos[2].reason.esNuestro, true);
  assert.equal((await leer(bueno)).origen, 'pdf');
});

test('SCRUM-2198aw L5 · el lector solo se carga al leer un PDF, en su hilo, y sin el programa nativo de dibujar', async () => {
  const pdf = (await hacerPdf(lista)).toString('base64');
  const domain = fileURLToPath(new URL('../dist/modules/maintenance/domain/', import.meta.url));
  const guion = `
    const { Worker } = require('node:worker_threads');
    const cargados = () => Object.keys(require.cache).filter((k) => k.includes('pdfjs-dist') || k.includes('napi-rs')).length;
    const nativos = () => process.report.getReport().sharedObjects.filter((x) => x.includes('skia')).length;
    const { leerListaTraida } = require(${JSON.stringify(`${domain}abrirArchivoDeLista.js`)});
    const antes = cargados();
    leerListaTraida({ fichero: '${pdf}' }).then((b) => {
      const despues = cargados();
      const bytes = new Uint8Array(Buffer.from('${pdf}', 'base64'));
      const w = new Worker(${JSON.stringify(`${domain}leerPdfEnHilo.js`)}, { workerData: { bytes, paginasMax: 20, trozosMax: 100, letrasMax: 1000 }, stderr: true });
      w.once('message', (m) => { console.log(JSON.stringify([antes, despues, b.origen, m.leidas, nativos()])); w.terminate(); });
    });`;
  const env = { ...process.env };
  delete env.FORCE_COLOR;
  delete env.NODE_OPTIONS;
  delete env.NODE_TEST_CONTEXT;
  const r = spawnSync(process.execPath, ['-e', guion], { encoding: 'utf8', env });
  assert.deepEqual(JSON.parse(r.stdout || '[]'), [0, 0, 'pdf', 3, 0], r.stderr);
  // La versión va clavada: subirla se decide, no ocurre sola.
  const pedida = JSON.parse(fs.readFileSync(new URL('../package.json', import.meta.url), 'utf8')).dependencies['pdfjs-dist'];
  assert.equal(pedida, createRequire(import.meta.url)('pdfjs-dist/package.json').version);
});
