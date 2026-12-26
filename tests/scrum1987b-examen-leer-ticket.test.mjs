// SCRUM-1987b (S5) · El examen de `gasto.leer_ticket` existe, está completo y su corrector ve lo que tiene que ver.
//
// Sostiene, sin navegador y sin modelo:
//   · POBLACIÓN: 20-30 casos inventados, con las clases y los tipos de IVA que pide el encargo, y los mismos ids en
//     casos.mjs, respuestas.json y manifiesto.json (CONJUNTOS, no cuentas);
//   · las respuestas cuadran con una aritmética INDEPENDIENTE (céntimos enteros, aquí) y los NIF tienen su control;
//   · lo que hay en disco es lo que se generó: respuestas.json = casos.mjs, y cada imagen con la huella del
//     manifiesto (con control: una imagen tocada se ve);
//   · el corrector: perfectas → N/N, cada campo estropeado → cae ese caso, sin respuesta → fallo contado.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { CASOS, nifValido } from '../scripts/examen-ticket/casos.mjs';
import { leerBanco, autoprueba, corregir, corregirJuego, DIR_BANCO } from '../scripts/examen-ticket/examen.mjs';
import { temporal, borrarTemporal } from './_temporal.mjs';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const BANCO = path.join(RAIZ, DIR_BANCO);
const leerJson = (f) => JSON.parse(fs.readFileSync(path.join(BANCO, f), 'utf8'));

test('SCRUM-1987b · población: 20-30 casos, las clases y los tipos del encargo, y los mismos ids en los tres sitios', () => {
  assert.ok(CASOS.length >= 20 && CASOS.length <= 30, `casos: ${CASOS.length}`);
  const ids = CASOS.map((c) => c.id).sort();
  assert.equal(new Set(ids).size, ids.length, 'ids únicos');
  assert.deepEqual(Object.keys(leerJson('respuestas.json')).sort(), ids, 'respuestas.json = casos.mjs');
  assert.deepEqual(leerJson('manifiesto.json').casos.map((c) => c.id).sort(), ids, 'manifiesto.json = casos.mjs');
  const clases = new Set(CASOS.map((c) => c.clase));
  for (const k of ['gasolinera', 'ferreteria', 'almacen_material', 'restaurante']) assert.ok(clases.has(k), `falta la clase ${k}`);
  const tipos = new Set(CASOS.flatMap((c) => c.respuesta.iva.map((x) => x.tipo)));
  assert.deepEqual([...tipos].sort((a, b) => a - b), [4, 10, 21]);
  assert.ok(CASOS.filter((c) => c.respuesta.iva.length >= 2).length >= 4, 'varios tipos en un ticket');
  assert.ok(CASOS.some((c) => c.respuesta.iva.length === 3), 'algún ticket con los tres tipos');
  const degradados = CASOS.filter((c) => c.aspecto.arrugas && c.aspecto.gastado && Math.abs(c.aspecto.rotar) >= 2);
  assert.ok(degradados.length >= 6, `torcidos, arrugados y gastados: ${degradados.length}`);
  assert.ok(CASOS.filter((c) => c.trampa).length >= 6, 'casos con trampa');
});

test('SCRUM-1987b · cada respuesta cuadra con sus líneas (aritmética propia, en céntimos) y su NIF tiene control', () => {
  // Control del validador antes de usarlo: uno bueno y uno malo de cada forma.
  assert.equal(nifValido('12345678Z'), true);
  assert.equal(nifValido('12345678A'), false);
  assert.equal(nifValido('B12345674'), true);
  assert.equal(nifValido('B12345675'), false);
  let mirados = 0;
  for (const c of CASOS) {
    const r = c.respuesta;
    const porTipo = {};
    for (const l of c.lineas) porTipo[l.tipo] = (porTipo[l.tipo] || 0) + Math.round(l.cant * l.pu * 100 + Number.EPSILON);
    assert.deepEqual(r.iva.map((x) => x.tipo).sort(), Object.keys(porTipo).map(Number).sort(), `${c.id}: tipos`);
    let base = 0;
    let total = 0;
    for (const x of r.iva) {
      const b = Math.round(x.base * 100);
      const q = Math.round(x.cuota * 100);
      assert.equal(b + q, porTipo[x.tipo], `${c.id}: base+cuota del ${x.tipo} % = sus líneas`);
      assert.ok(Math.abs(q - (b * x.tipo) / 100) <= 1, `${c.id}: la cuota del ${x.tipo} % es el ${x.tipo} % de su base`);
      base += b;
      total += b + q;
    }
    assert.equal(Math.round(r.base * 100), base, `${c.id}: base`);
    assert.equal(Math.round(r.total * 100), total, `${c.id}: total`);
    assert.ok(nifValido(r.nif), `${c.id}: NIF ${r.nif}`);
    assert.match(r.fecha, /^2026-(0[1-9]|1[0-2])-(0[1-9]|[12]\d)$/, `${c.id}: fecha`);
    assert.ok(typeof r.proveedor === 'string' && r.proveedor.length > 3, `${c.id}: proveedor`);
    mirados++;
  }
  assert.equal(mirados, CASOS.length);
});

test('SCRUM-1987b · lo que hay en disco es lo generado: respuestas.json = casos.mjs y cada imagen con su huella', () => {
  const resp = leerJson('respuestas.json');
  for (const c of CASOS) assert.deepEqual(resp[c.id].respuesta, c.respuesta, `${c.id}: respuestas.json y casos.mjs difieren`);
  const b = leerBanco();
  assert.equal(b.ok, true, b.motivo);
  assert.equal(b.casos.length, CASOS.length);
  // Control: la misma comprobación sobre una copia con UNA imagen tocada tiene que fallar.
  const dir = temporal('yaqu-1987b-');
  try {
    for (const f of fs.readdirSync(BANCO)) fs.copyFileSync(path.join(BANCO, f), path.join(dir, f));
    assert.equal(leerBanco(dir).ok, true, 'la copia intacta pasa');
    fs.appendFileSync(path.join(dir, 'caso-07.jpg'), Buffer.from([0]));
    const tocada = leerBanco(dir);
    assert.equal(tocada.ok, false);
    assert.match(tocada.motivo, /caso-07\.jpg: huella distinta/);
  } finally {
    borrarTemporal(dir);
  }
});

test('SCRUM-1987b · el corrector: perfectas N/N, cada campo estropeado se ve, y sin respuesta es fallo contado', () => {
  const b = leerBanco();
  const a = autoprueba(b.casos);
  assert.deepEqual(a.fallos, []);
  assert.equal(a.ok, true);
  const c = b.casos.find((x) => x.buena.iva.length === 3);
  assert.ok(c, 'hay un caso con tres tipos');
  // El orden del desglose no importa; un tipo de menos, sí.
  assert.equal(corregir(c.buena, { ...c.buena, iva: [...c.buena.iva].reverse() }).entero, true);
  const r = corregir(c.buena, { ...c.buena, iva: c.buena.iva.slice(1) });
  assert.equal(r.entero, false);
  assert.equal(r.campos.iva, false);
  const j = corregirJuego(b.casos, { [c.id]: c.buena });
  assert.equal(j.enteros, 1);
  assert.equal(j.sinRespuesta, b.casos.length - 1);
  assert.equal(j.poblacion, b.casos.length);
});
