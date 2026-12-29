// tests/scrum2198ay-pdf-en-la-pantalla.test.mjs — SCRUM-2198ay
//
// Traer la lista de revisión en PDF, desde la pantalla: elegirlo, repasar lo que no está claro y saber qué puede faltar. Los PDF se
// hacen aquí con listas inventadas y los lee la ruta de VERDAD, con su hilo.
import test from 'node:test';
import assert from 'node:assert/strict';
import PDFDocument from 'pdfkit';
import { cerrar, empezar } from './_banco-cuotas-del-excel.mjs';
import { montar } from './_banco-traer-lista.mjs';
import { moduloDeDist } from './_envio-doblado.mjs';

export const MUTACIONES_QUE_ME_TUMBAN = [
  { fichero: 'public/dashboard/js/traerLista.js', de: "if (!deLaDuda[i].length) { mirar.push(", a: 'if (!deLaDuda[i].length) { [].push(', cae: 'SCRUM-2198ay V2' },
  { fichero: 'public/dashboard/js/traerLista.js', de: 'if (suyas.every((f) => !f.ir)) {', a: 'if (false) {', cae: 'SCRUM-2198ay V2' },
  { fichero: 'public/dashboard/js/traerLista.js', de: 'poner(ayuda, { texto: suyas[0].texto })', a: 'ayuda', cae: 'SCRUM-2198ay V2' },
  { fichero: 'public/dashboard/js/traerLista.js', de: '      if (!alPulsar) { li.appendChild(que); return li; }\n', a: '', cae: 'SCRUM-2198ay V4' },
  { fichero: 'public/dashboard/js/traerLista.js', de: ', enPuntos(() => true), enBloques(() => true)]', a: ']', cae: 'SCRUM-2198ay V4' },
  { fichero: 'public/dashboard/js/traerLista.js', de: "if (suyas[0].texto && !ayuda.includes('{texto}'))", a: 'if (false)', cae: 'SCRUM-2198ay V4' },
  { fichero: 'public/dashboard/js/traerLista.js', de: 'conFila.length ? conFila : todas', a: 'todas', cae: 'SCRUM-2198ay V4' },
  { fichero: 'public/dashboard/js/traerLista.js', de: '      cadaBloque: true,\n', a: '', cae: 'SCRUM-2198ay V3' },
  { fichero: 'public/dashboard/js/traerLista.js', de: 'if (bloque && bloques.bloqueDe(p.id) !== enUnaLinea(bloque)) return false;', a: '', cae: 'SCRUM-2198ay V3' },
  { fichero: 'public/dashboard/js/traerLista.js', de: 'conFrase(err) && err.status !== 503', a: 'conFrase(err)', cae: 'SCRUM-2198ay V6' },
  { fichero: 'public/dashboard/js/traerLista.js', de: "const frase = conFrase(err) ? ", a: 'const frase = esDelArchivo(err) ? ', cae: 'SCRUM-2198ay V6' },
  { fichero: 'public/dashboard/js/traerLista.js', de: " || archivo.type === 'application/pdf'", a: '', cae: 'SCRUM-2198ay V5' },
];

test.beforeEach(empezar);
test.after(cerrar);
const { abrirPdf } = moduloDeDist('../dist/modules/maintenance/domain/abrirPdf.js');

/** Un PDF de A4: `pinta(pon, doc)`, con `pon(x, y, texto, negrita)`. */
function hacerPdf(pinta, opciones = {}) {
  return new Promise((ok, mal) => {
    const doc = new PDFDocument({ size: 'A4', margin: 0, ...opciones });
    const trozos = [];
    doc.on('data', (d) => trozos.push(d)).on('end', () => ok(Buffer.concat(trozos))).on('error', mal);
    pinta((x, y, texto, negrita) => doc.font(negrita ? 'Helvetica-Bold' : 'Helvetica').fontSize(9).text(texto, x, y, { lineBreak: false }), doc);
    doc.end();
  });
}
const lista = (pon) => { pon(50, 60, 'BOMBA', true); pon(50, 80, 'Mirar fugas'); pon(50, 100, 'Medir el caudal'); };
const LEIDA = [['BOMBA', ['Mirar fugas', 'Medir el caudal']]];
async function conPdf(pinta, opciones) {
  const p = await montar();
  await p.pulsar('traer-lista');
  await p.subir(await hacerPdf(pinta, opciones), 'hoja.pdf');
  return p;
}
const avisos = (p) => p.nodos().filter((n) => n.dataset && n.dataset.repaso).map((n) => n.dataset.repaso);
const nota = (p, clave) => p.nodos().find((n) => n.className === 'lista-repaso__nota' && n.dataset.repaso === clave);

test('SCRUM-2198ay V1 · 🔴 un PDF con texto se elige, se lee y se guarda como cualquier otra lista; lo escrito con etiquetas sale tal cual', async () => {
  const p = await conPdf((pon) => { lista(pon); pon(50, 120, 'Limpiar <b>bien</b> el filtro'); });
  assert.match(p.texto(), /Repasa tu lista Hemos leído 3 puntos en 1 bloque\./);
  assert.deepEqual(p.bloques(), [['BOMBA', ['Mirar fugas', 'Medir el caudal', 'Limpiar <b>bien</b> el filtro']]]);
  assert.deepEqual(avisos(p), [], 'CONTROL: con todo claro no se pregunta nada');
  await p.guardar();
  assert.equal(p.guardadas[0].items.length, 3);
});

test('SCRUM-2198ay V2 · 🔴 lo que falta en el archivo se ve sin abrir nada, aunque no lleve a ningún punto, y no se va al escribir', async () => {
  const p = await conPdf((pon, doc) => { lista(pon); doc.addPage(); doc.rect(50, 50, 300, 300).fill(); doc.addPage(); doc.rect(50, 50, 300, 300).fill(); });
  assert.ok(nota(p, 'paginas_sin_texto'), '🔴 faltan dos páginas y no se dice');
  assert.match(p.texto(), /Mira si está bien Páginas sin leer No hay texto en estas páginas: 2, 3\. Si son una foto/);
  assert.equal(p.cual('ver-duda'), undefined, 'no hay a dónde ir: sin botón');
  p.escribir(p.puntoDe('Mirar fugas'), 'Mirar las fugas');
  assert.ok(nota(p, 'paginas_sin_texto'));

  const q = await montar();
  await q.pulsar('traer-lista');
  const entero = await hacerPdf(lista);
  await q.subir(entero.subarray(0, entero.lastIndexOf('%%EOF')), 'a-medias.pdf');
  assert.deepEqual([q.bloques(), avisos(q)], [LEIDA, ['pdf_incompleto']]);
  assert.match(q.texto(), /El PDF parece incompleto Puede faltar el final de la lista\./);
  await q.guardar();
  assert.equal(q.guardadas.length, 1, 'se avisa, pero no impide guardar');
});

test('SCRUM-2198ay V3 · dos columnas y bloques dudosos se preguntan y llevan a su sitio; el bloque deja de salir al cambiarlo', async () => {
  const p = await conPdf((pon) => {
    ['Mirar la boya del pozo', 'Limpiar la arqueta', 'Probar el flotador', 'Apretar la tapa'].forEach((x, i) => pon(50, 80 + i * 20, x));
    ['Medir el consumo', 'Probar el diferencial', 'Revisar el contactor', 'Leer el contador'].forEach((x, i) => pon(310, 88 + i * 20, x));
  });
  assert.deepEqual(p.filas('dos_columnas'), [['Mirar la boya del pozo']]);

  const q = await conPdf((pon) => {
    pon(50, 50, 'Zona', true); pon(150, 50, 'Trabajo', true); pon(400, 50, 'Bien', true);
    let y = 75;
    for (const [zona, puntos] of [['Bomba', ['Mirar fugas', 'Oír los rodamientos', 'Medir el caudal']], ['Cuadro', ['Apretar bornas', 'Probar el diferencial', 'Leer avisos', 'Limpiar el polvo', 'Mirar la puerta']]]) {
      pon(50, y + (puntos.length - 1) * 20, zona);
      for (const x of puntos) { pon(150, y, x); y += 20; }
    }
  });
  const antes = q.filas('bloque_dudoso').map(([x]) => x);
  assert.deepEqual(antes, ['Bomba', 'Cuadro']);
  await q.pulsar(q.fila('Cuadro'));
  assert.equal(q.abierto(q.foco), true);
  q.escribir(q.nodos().find((n) => n.tagName === 'INPUT' && n.value === 'Cuadro'), 'Cuadro eléctrico');
  assert.deepEqual(q.filas('bloque_dudoso'), [['Bomba']]);
});

test('SCRUM-2198ay V4 · 🔴 una duda cuyo texto no es el de ningún punto no desaparece: va por su línea y, si tampoco, se enseña sin botón', async () => {
  const p = await montar();
  p.leida = {
    nombre: null, origen: 'pdf', hoja: null, apartado: [],
    bloques: [{ nombre: 'BOMBA', porque: 'mayusculas', lineas: [1], puntos: [{ id: 'p1', texto: 'Mirar la vlvula', ambito: 'instalacion', lineas: [2] }] }],
    dudas: [{ motivo: 'letras_sin_leer', lineas: [2], texto: '1 Mirar la vlvula mensual', impide: false }],
  };
  await p.pegar('da igual');
  assert.deepEqual(p.filas('letras_sin_leer'), [['Mirar la vlvula']]);
  await p.pulsar(p.fila('Mirar la vlvula'));
  p.escribir(p.foco, 'Mirar la válvula');
  assert.deepEqual(p.filas('letras_sin_leer'), []);

  const q = await montar();
  q.leida = { ...p.leida, dudas: [{ motivo: 'letras_sin_leer', lineas: [9], texto: 'Frma del cliente', impide: false }] };
  await q.pegar('da igual');
  assert.ok(nota(q, 'letras_sin_leer'));
  assert.deepEqual(q.filas('letras_sin_leer'), [['Frma del cliente']]);
  const r = await montar(); // una con sitio y otra sin él: las dos
  r.leida = { ...p.leida, dudas: [...p.leida.dudas, ...q.leida.dudas] };
  await r.pegar('da igual');
  assert.deepEqual(r.filas('letras_sin_leer'), [['Mirar la vlvula'], ['Frma del cliente']]);
  assert.equal(r.los('ver-duda').length, 1);
  const s = await montar(); // y una que ni lleva a un sitio ni dice nada no deja una fila en blanco junto a las otras
  s.leida = { ...p.leida, dudas: [{ motivo: 'columnas_sin_titulo', lineas: [9], impide: false }, { motivo: 'columnas_sin_titulo', lineas: [2], impide: false }] };
  await s.pegar('da igual');
  assert.deepEqual(s.filas('columnas_sin_titulo'), [['Mirar la vlvula']]);
});

test('SCRUM-2198ay V5 · 🔴 el PDF que no se puede leer dice por qué y qué hacer; y el que no cabe no se manda', async () => {
  for (const [frase, pinta, opciones] of [
    [/Este PDF es una foto o un escaneado, sin texto que podamos leer\./, (_, doc) => doc.rect(50, 50, 200, 200).fill()],
    [/El archivo tiene contraseña\./, lista, { userPassword: 'secreta' }],
    [/El PDF tiene demasiadas páginas: caben 20\./, (pon, doc) => { lista(pon); for (let i = 0; i < 20; i++) doc.addPage(); }],
  ]) {
    const p = await conPdf(pinta, opciones);
    assert.match(p.texto(), frase);
    assert.deepEqual([p.cual('repetir-archivo'), p.bloques()], [undefined, []]);
  }
  const p = await montar();
  await p.pulsar('traer-lista');
  await p.subir(Buffer.from('x'), 'documento', { type: 'application/pdf', size: 1_600_000 }); // en un móvil puede venir sin «.pdf»
  assert.match(p.texto(), /Este PDF es demasiado grande\./);
  assert.deepEqual(p.leidas, []);
});

test('SCRUM-2198ay V6 · 🔴 con el lector ocupado o sin lector no es culpa del archivo: se dice y se puede repetir', async () => {
  const bueno = await hacerPdf(lista);
  const p = await montar();
  await p.pulsar('traer-lista');
  const otros = [1, 2].map(() => abrirPdf(bueno, 1000, (codigo) => new Error(codigo)));
  await p.subir(bueno, 'hoja.pdf');
  assert.match(p.texto(), /hoja\.pdf Volver a intentarlo Ahora mismo estamos leyendo otros PDF\./);
  await Promise.all(otros);
  Object.assign(p, { red: 503, codigo: 'lector_no_disponible' });
  await p.pulsar('repetir-archivo');
  assert.match(p.texto(), /hoja\.pdf Volver a intentarlo Ahora mismo no podemos leer PDF\./);
  p.red = null;
  await p.pulsar('repetir-archivo');
  assert.deepEqual(p.bloques(), LEIDA);
});

test('SCRUM-2198ay V7 · lo que el PDF trae fuera de la lista sale en lo apartado, y se puede añadir', async () => {
  const p = await conPdf((pon, doc) => {
    lista(pon);
    doc.save().rotate(-90, { origin: [20, 400] }).font('Helvetica').fontSize(7).text('Modelo de hoja 12', 20, 400, { lineBreak: false }).restore();
    doc.font('Helvetica').initForm();
    doc.formText('nota', 50, 140, 200, 20, { value: 'La junta va muy justa' });
  });
  assert.deepEqual(p.filas('apartado'), [['Modelo de hoja 12'], ['La junta va muy justa']]);
  assert.match(p.texto(), /Texto escrito de lado Modelo de hoja 12 Añadir Notas y campos rellenados La junta va muy justa Añadir/);
  await p.pulsar(p.fila('La junta va muy justa'));
  assert.ok(p.bloques()[0][1].includes('La junta va muy justa'));
});
