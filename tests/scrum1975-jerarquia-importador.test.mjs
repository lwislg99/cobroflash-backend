// tests/scrum1975-jerarquia-importador.test.mjs — SCRUM-1975 · Versión 1.10 (SCRUM-1973) · S2.
//
// Literal del fundador (8-dic): «hacer más bonito y cómodo lo de importar cuando ya has añadido el excel».
// La vista previa gana jerarquía: ARRIBA lo que no entrará (rechazadas por motivo) y las filas para revisar;
// SOBRE la tabla, «Columnas: N casadas · N con sugerencia · N sin destino», y una marca por columna.
// Motor intacto: se emula el servidor con el motor REAL (como SCRUM-1905b). Textos: SCRUM-1656 c.23296.
// 🔴 FIXTURES 100 % SINTÉTICOS.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { cargarDashboard, todos } from './_banco-vistas.mjs';
import { vigilarRed } from './_red-en-calma.mjs';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
// SCRUM-2124b · hasta que la red esté en calma, no 30 ms fijos (`_red-en-calma.mjs`).
const vuelo = vigilarRed();
const espera = () => vuelo.enCalma();

export const MUTACIONES_QUE_ME_TUMBAN = [
  { // Los problemas vuelven a quedarse SOLO en la lista del final.
    fichero: 'public/dashboard/js/importadorVistaPrevia.js',
    de: "      problemas.classList.toggle('csv-oculto', !motivos.length && !conDuda);",
    a: "      problemas.classList.add('csv-oculto');",
    cae: 'SCRUM-1975 · ② lo que NO entrará se dice ARRIBA, por motivo, y cuadra con el recuento; y las filas para revisar' },
  { // Una columna con sugerencia pendiente se cuenta como «sin destino» (la ✦ no se distingue).
    fichero: 'public/dashboard/js/importadorVistaPrevia.js',
    de: "    if (ini && ini.sugerencia && ROTULO_ROL[ini.sugerencia.rol] && rolAhora !== ini.sugerencia.rol && conIA) return 'sugerencia';",
    a: '',
    cae: 'SCRUM-1975 · ① con cerebro: la columna con sugerencia se cuenta aparte, y al elegirla pasa a casada' },
];

let M = null;
let errorMotor = null;
try { M = await import('../dist/modules/system/domain/importadorClientes/motor.js'); } catch (e) { errorMotor = e; }
const motor = () => { assert.ok(M, `🔴 el motor no está en dist (${errorMotor && errorMotor.message})`); return M; };

const dni = (n) => `${String(n).padStart(8, '0')}${'TRWAGMYFPDXBNJZSQVHLCKE'[n % 23]}`;
function cif(letra, siete) {
  const d = String(siete).split('').map(Number);
  let suma = 0;
  d.forEach((x, i) => { if (i % 2 === 0) { const y = x * 2; suma += Math.floor(y / 10) + (y % 10); } else suma += x; });
  const control = (10 - (suma % 10)) % 10;
  return `${letra}${siete}${'NPQRSW'.includes(letra) ? 'JABCDEFGHI'[control] : control}`;
}
// La forma del excel del piloto (SCRUM-1879) con datos inventados: «NOMBRE COMUNIDAD» no se reconoce.
const COMUNIDADES = [
  'RELACIÓN DE COMUNIDADES;;;;;', ';;;;;', ';;;;;',
  'NOMBRE COMUNIDAD;DIRECCION;CP;POBLACION;CIF;TELEFONO',
  `CDAD. PROP. CALLE OLMO 12;C/ Olmo 12;28001;Madrid;${cif('H', '2800001')};611 22 33 44`,
  `CDAD. PROP. AVDA. SOL 4;Avda. Sol 4;08001;Barcelona;${cif('H', '0800002')};622 33 44 55`,
  'CDAD. PROP. CAMINO REAL 9;Camino Real 9;08002;Barcelona;;644 55 66 77',
].join('\n');
// Con nombre reconocido, y filas que se rechazan por motivos distintos + una que entra con duda.
const MEZCLA = [
  `${dni(11111111)};Ana Pérez Gil;612345678;C/ Mayor 3, 28013 Madrid`,
  'NIF;NOMBRE;TELEFONO;DIRECCION',
  `${dni(22222222)};Diego Olmo;655111222;C/ Olmo 2, 50001 Zaragoza`,
  ';Solo Nombre;;',
  ';Otro Solo;;',
  '12345678Z;NIF Malo;611000000;C/ Sol 1',
  `${dni(33333333)};Eva Ruiz;622333444;Plaza Nueva 1`,
].join('\n');

const huellaDe = (b64) => createHash('sha256').update(Buffer.from(b64, 'base64')).digest('hex');
function servidor({ cerebro } = {}) {
  const peticiones = [];
  const fetch = async (url, opts) => {
    const cuerpo = opts && opts.body ? JSON.parse(opts.body) : {};
    const ruta = String(url).replace(/^.*\/admin\/customers/, '');
    peticiones.push({ ruta, cuerpo });
    let body = [];
    if (ruta === '/import/analizar') {
      const m = motor();
      const tabla = await m.leerFichero(Buffer.from(cuerpo.fichero, 'base64'), cuerpo.codificacion);
      const plan = cuerpo.mapeo ? m.planConMapeo(tabla, cuerpo.mapeo, cuerpo.excluidas ?? []) : await m.analizar(tabla, cerebro ? { cerebro } : {});
      body = { ok: true, huella: huellaDe(cuerpo.fichero), codificacion: tabla.codificacion, ...plan };
    }
    return { ok: true, status: 200, statusText: '200', headers: { get: () => 'application/json' }, json: async () => body, text: async () => JSON.stringify(body), blob: async () => ({}) };
  };
  return { peticiones, red: { fetch: vuelo.vigilar(fetch) } };
}
async function abrir(csv, opciones = {}) {
  const srv = servidor(opciones);
  const banco = cargarDashboard(RAIZ, { red: srv.red, rol: 'admin' });
  assert.deepEqual(banco.fallos, [], 'un script del panel no cargó');
  const { ctx } = banco;
  ctx.abrirImportadorVistaPrevia();
  const body = ctx.document.body;
  body.querySelector('#imp-pegar').value = csv;
  await body.querySelector('#imp-seguir').onclick();
  await espera();
  return { ...srv, ctx, body };
}
const texto = (n) => (n ? String(n.textContent) : null);
const estados = (body) => body.querySelectorAll('.imp-th').map((th) => th.getAttribute('data-col-estado'));
const planDelMotor = async (csv) => motor().analizar(await motor().leerFichero(Buffer.from(csv, 'utf8'), 'utf-8'));
function cerebroFalso(columnas) {
  return { adaptador: 'falso', async completar() {
    return { ok: true, salida: { filaCabecera: 4, columnas: Object.fromEntries(columnas.map((r, j) => [`c${j}`, r])) }, modelo: 'falso-1', tareaVersion: '1', coste: { msPared: 1, tokensEntrada: 1, tokensSalida: 1, euros: 0 } };
  } };
}

test('SCRUM-1975 · los literales nuevos son los firmados (c.23296), con su firma en la línea y su ficha', () => {
  const b = cargarDashboard(RAIZ, { rol: 'admin' });
  const J = b.ctx.abrirImportadorVistaPrevia.textos.JERARQUIA;
  assert.deepEqual([J.columnas, J.casadas(1), J.casadas(6), J.conSugerencia(2), J.sinDestino(1), J.noEntrara, J.paraRevisar(1), J.paraRevisar(3)],
    ['Columnas: ', '1 casada', '6 casadas', '2 con sugerencia', '1 sin destino', 'Lo que no entrará', '1 fila para revisar', '3 filas para revisar']);
  const fuente = fs.readFileSync(path.join(RAIZ, 'public/dashboard/js/importadorVistaPrevia.js'), 'utf8').split('\n');
  const lineas = fuente.filter((l) => /^\s{4}(columnas|casadas|conSugerencia|sinDestino|noEntrara|paraRevisar):/.test(l));
  assert.equal(lineas.length, 6, 'SUELO: las seis claves');
  for (const l of lineas) assert.ok(/APROBADO .*SCRUM-1656 comentario 23296/.test(l), `🔴 sin su firma: ${l.trim()}`);
  assert.ok(fs.existsSync(path.join(RAIZ, 'docs/microcopy/2026-12-09-SCRUM-1975-jerarquia-importador.md')), '🔴 sin ficha');
});

test('SCRUM-1975 · ① sin cerebro: «Columnas: …» cuenta casadas y sin destino, y cada columna lleva su marca', async () => {
  const { body } = await abrir(COMUNIDADES);
  const plan = await planDelMotor(COMUNIDADES);
  const sinDestino = plan.mapeo.columnas.filter((r) => r === 'ignorar').length;
  assert.ok(sinDestino >= 1, 'CONTROL: «NOMBRE COMUNIDAD» queda sin destino');
  const casadas = plan.ncol - sinDestino;
  assert.equal(texto(body.querySelector('#imp-columnas-resumen')),
    `Columnas: ${casadas === 1 ? '1 casada' : `${casadas} casadas`} · ${sinDestino} sin destino`);
  assert.deepEqual(estados(body), plan.mapeo.columnas.map((r) => (r === 'ignorar' ? 'sin_destino' : 'casada')));
  assert.equal(body.querySelectorAll('.ia-procedencia').length, 0, 'sin cerebro, ningún ✦');
});

test('SCRUM-1975 · ① con cerebro: la columna con sugerencia se cuenta aparte, y al elegirla pasa a casada', async () => {
  const cerebro = cerebroFalso(['nombre', 'direccion', 'cp', 'ciudad', 'nif', 'telefono']);
  const { body } = await abrir(COMUNIDADES, { cerebro });
  assert.equal(estados(body)[0], 'sugerencia', '🔴 la columna con ✦ pendiente no se distingue');
  assert.match(texto(body.querySelector('#imp-columnas-resumen')), / · 1 con sugerencia/);
  assert.ok(!/sin destino/.test(texto(body.querySelector('#imp-columnas-resumen'))), 'la propuesta no cuenta dos veces');
  assert.equal(body.querySelectorAll('.ia-procedencia').length, 2, 'el ✦ sigue siendo el de la leyenda y el de la sugerencia (1905b/1927)');
  await body.querySelector('.imp-sugerencia').onclick();
  await espera();
  assert.equal(estados(body)[0], 'casada');
  assert.ok(!/con sugerencia/.test(texto(body.querySelector('#imp-columnas-resumen'))));
});

test('SCRUM-1975 · ② lo que NO entrará se dice ARRIBA, por motivo, y cuadra con el recuento; y las filas para revisar', async () => {
  const plan = await planDelMotor(MEZCLA);
  const { body } = await abrir(MEZCLA);
  const caja = body.querySelector('#imp-problemas');
  assert.ok(!caja.classList.contains('csv-oculto'), '🔴 los problemas no se ven arriba');
  assert.equal(texto(caja.querySelector('.imp-problemas-titulo')), 'Lo que no entrará');
  const lineas = caja.querySelectorAll('li').map(texto);
  const suma = lineas.reduce((s, l) => s + Number(l.split(': ').at(-1)), 0);
  assert.equal(suma, plan.recuento.rechazadas, '🔴 los motivos no suman las rechazadas del recuento');
  assert.ok(plan.recuento.rechazadas >= 2, 'CONTROL: el fichero tiene rechazadas');
  const conDuda = plan.filas.filter((f) => f.estado === 'importar' && f.dudas.some((d) => d.motivo === 'antes_de_la_cabecera')).length;
  assert.ok(conDuda >= 1, 'CONTROL: la fila de encima de la cabecera entra con duda');
  assert.equal(texto(caja.querySelector('.imp-problemas-revisar')), conDuda === 1 ? '1 fila para revisar' : `${conDuda} filas para revisar`);
  // ORDEN: el bloque va antes de la tabla.
  const orden = todos(body);
  assert.ok(orden.indexOf(caja) < orden.indexOf(body.querySelector('.imp-tabla')), '🔴 los problemas siguen debajo');
});

test('SCRUM-1975 · ② sin rechazadas ni dudas, el bloque no se enseña', async () => {
  const limpio = ['NOMBRE;TELEFONO', 'Ana Pérez;612345678', 'Diego Olmo;655111222'].join('\n');
  const { body } = await abrir(limpio);
  assert.ok(body.querySelector('#imp-problemas').classList.contains('csv-oculto'));
});
