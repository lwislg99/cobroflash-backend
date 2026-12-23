// tests/scrum1956k-marca-adivinado.test.mjs — SCRUM-1956k · IA propia 1.6 · S2 (pantalla).
//
// Decisión del fundador (panel, 2026-12-11T06:52:44Z, literal): «peus dria que las muy clara las adivine pero aun asi
// te deje modificarlo pro si se equivoca». El motor ADIVINA la columna por una abreviatura muy clara de su título
// (origen `abreviatura`, SCRUM-1956i). Esta pieza la MARCA en la vista previa para que se revise:
//   · junto al desplegable de ESA columna (la celda de notas, justo debajo), con texto: no depende del color;
//   · el desplegable la anuncia (`aria-describedby`), para quien no ve la tabla;
//   · al cambiar ESE desplegable a mano, la marca se va (y no vuelve aunque se elija otra vez lo mismo).
// Texto: «Lo hemos deducido del título «{cabecera}». Cámbialo si no es.», firmado por el orquestador por delegación
// del fundador, SCRUM-1656 c.23432. Ni un texto más.
// Motor intacto: se emula el servidor con el motor REAL de `dist/` (como SCRUM-1905b y 1975). 🔴 FIXTURES SINTÉTICOS.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { cargarDashboard } from './_banco-vistas.mjs';
import { vigilarRed } from './_red-en-calma.mjs';
import { aprobacionesDeMicrocopy } from './_microcopy-aprobada.mjs';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
// SCRUM-2124b · hasta que la red esté en calma, no 30 ms fijos (`_red-en-calma.mjs`).
const vuelo = vigilarRed();
const espera = () => vuelo.enCalma();
const VISTA = 'public/dashboard/js/importadorVistaPrevia.js';
// El nombre sigue la convención de SCRUM-709 (`SCRUM-<número>-<ranura>`, sin letra), como la de 1956c.
const FICHA = 'docs/microcopy/2026-12-11-SCRUM-1956-marca-adivinado.md';
const FIRMADO = 'Lo hemos deducido del título «{cabecera}». Cámbialo si no es.';

export const MUTACIONES_QUE_ME_TUMBAN = [
  { // La marca no sale nunca.
    fichero: 'public/dashboard/js/importadorVistaPrevia.js',
    de: "        if (ini.origen === 'abreviatura' && ini.cabecera && rolAhora === ini.rol && !est.tocadas[j]) {",
    a: "        if (ini.origen === 'nunca' && ini.cabecera && rolAhora === ini.rol && !est.tocadas[j]) {",
    cae: 'SCRUM-1956k · ② lo adivinado por abreviatura lleva la marca junto a SU desplegable, y lo demás no' },
  { // La marca sale también en lo reconocido por el diccionario.
    fichero: 'public/dashboard/js/importadorVistaPrevia.js',
    de: "        if (ini.origen === 'abreviatura' && ini.cabecera && rolAhora === ini.rol && !est.tocadas[j]) {",
    a: "        if (ini.origen !== 'ninguno' && ini.cabecera && rolAhora === ini.rol && !est.tocadas[j]) {",
    cae: 'SCRUM-1956k · ② lo adivinado por abreviatura lleva la marca junto a SU desplegable, y lo demás no' },
  { // Tocar el desplegable no la quita.
    fichero: 'public/dashboard/js/importadorVistaPrevia.js',
    de: "        sel.addEventListener('change', function () { est.tocadas[sel.getAttribute('data-col')] = true; });",
    a: '',
    cae: 'SCRUM-1956k · ③ al cambiar ESE desplegable a mano, su marca se va (y no vuelve), y las otras se quedan' },
  { // Volver a elegir lo mismo la trae de vuelta.
    fichero: 'public/dashboard/js/importadorVistaPrevia.js',
    de: "        if (ini.origen === 'abreviatura' && ini.cabecera && rolAhora === ini.rol && !est.tocadas[j]) {",
    a: "        if (ini.origen === 'abreviatura' && ini.cabecera && rolAhora === ini.rol) {",
    cae: 'SCRUM-1956k · ③ al cambiar ESE desplegable a mano, su marca se va (y no vuelve), y las otras se quedan' },
  { // El desplegable no la anuncia.
    fichero: 'public/dashboard/js/importadorVistaPrevia.js',
    de: "        if (sel && deducida) sel.setAttribute('aria-describedby', 'imp-deducida-' + j);",
    a: '',
    cae: 'SCRUM-1956k · ② lo adivinado por abreviatura lleva la marca junto a SU desplegable, y lo demás no' },
  { // Un título con «<» se pinta como HTML.
    fichero: 'public/dashboard/js/importadorVistaPrevia.js',
    de: "            + esc(TEXTO_DEDUCIDA(ini.cabecera)) + '</p>');",
    a: "            + TEXTO_DEDUCIDA(ini.cabecera) + '</p>');",
    cae: 'SCRUM-1956k · ④ el título va tal cual, escapado: un «<» del fichero no se pinta como HTML' },
];

let M = null;
let errorMotor = null;
try { M = await import('../dist/modules/system/domain/importadorClientes/motor.js'); } catch (e) { errorMotor = e; }
const motor = () => { assert.ok(M, `🔴 el motor no está en dist (${errorMotor && errorMotor.message})`); return M; };

// Lo de 1956i: «Email» y «Notas» las reconoce el diccionario; «NOM.», «Domic.», «Pobl.» se ADIVINAN.
const ABREVIADO = [
  'Email;NOM.;Domic.;Pobl.;Notas',
  'ana@example.com;Ana Gómez;C/ Mayor 1;Alcalá;cliente de prueba',
  'diego@example.com;Diego Olmo;Avda. Sol 4;Getafe;',
].join('\n');
const RECONOCIDO = ['Nombre;Telefono;Email', 'Ana Gómez;612345678;ana@example.com'].join('\n');

const huellaDe = (b64) => createHash('sha256').update(Buffer.from(b64, 'base64')).digest('hex');
function servidor(retocar) {
  const peticiones = [];
  const fetch = async (url, opts) => {
    const cuerpo = opts && opts.body ? JSON.parse(opts.body) : {};
    const ruta = String(url).replace(/^.*\/admin\/customers/, '');
    peticiones.push({ ruta, metodo: (opts && opts.method) || 'GET' });
    let body = [];
    if (ruta === '/import/analizar') {
      const m = motor();
      const tabla = await m.leerFichero(Buffer.from(cuerpo.fichero, 'base64'), cuerpo.codificacion);
      const plan = cuerpo.mapeo ? m.planConMapeo(tabla, cuerpo.mapeo, cuerpo.excluidas ?? []) : await m.analizar(tabla, {});
      if (retocar && !cuerpo.mapeo) retocar(plan);
      body = { ok: true, huella: huellaDe(cuerpo.fichero), codificacion: tabla.codificacion, ...plan };
    }
    return { ok: true, status: 200, statusText: '200', headers: { get: () => 'application/json' }, json: async () => body, text: async () => JSON.stringify(body), blob: async () => ({}) };
  };
  return { peticiones, red: { fetch: vuelo.vigilar(fetch) } };
}
async function abrir(csv, retocar) {
  const srv = servidor(retocar);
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
const planDelMotor = async (csv) => motor().analizar(await motor().leerFichero(Buffer.from(csv, 'utf8'), 'utf-8'), {});
const marcaDe = (body, j) => body.querySelector(`[data-nota-col="${j}"] [data-deducida-col="${j}"]`);
const selectDe = (body, j) => body.querySelector(`.imp-rol[data-col="${j}"]`);
const deducido = (cab) => FIRMADO.replace('{cabecera}', cab);
async function elegir(body, j, rol) { const s = selectDe(body, j); s.value = rol; await s.disparar('change'); await espera(); }

test('SCRUM-1956k · ① el literal es el firmado (SCRUM-1656 c.23432), con su firma en la línea y su ficha', () => {
  const b = cargarDashboard(RAIZ, { rol: 'admin' });
  const T = b.ctx.abrirImportadorVistaPrevia.textos;
  assert.equal(typeof T.DEDUCIDA, 'function', '🔴 el texto no está expuesto en `textos.DEDUCIDA`');
  assert.equal(T.DEDUCIDA('{cabecera}'), FIRMADO);
  assert.equal(T.DEDUCIDA('Domic.'), 'Lo hemos deducido del título «Domic.». Cámbialo si no es.');
  const linea = fs.readFileSync(path.join(RAIZ, VISTA), 'utf8').split('\n').filter((l) => /const TEXTO_DEDUCIDA\b/.test(l));
  assert.equal(linea.length, 1, 'SUELO: una sola definición');
  assert.match(linea[0], /APROBADO por delegación del fundador · SCRUM-1656 comentario 23432/, `🔴 sin su firma: ${linea[0]}`);
  const ficha = aprobacionesDeMicrocopy().find((a) => a.ruta.replace(/\\/g, '/').endsWith(FICHA));
  assert.ok(ficha, `🔴 no encuentro ${FICHA}`);
  assert.ok(ficha.literales.includes(FIRMADO), `🔴 «${FIRMADO}» no consta en la ficha`);
  assert.ok(!ficha.literales.includes('Lo hemos deducido del título'), 'CONTROL: un recorte del firmado NO consta');
});

test('SCRUM-1956k · ② lo adivinado por abreviatura lleva la marca junto a SU desplegable, y lo demás no', async () => {
  const plan = await planDelMotor(ABREVIADO);
  const adivinadas = plan.columnas.map((c, j) => (c.origen === 'abreviatura' ? j : -1)).filter((j) => j >= 0);
  assert.deepEqual(adivinadas, [1, 2, 3], 'CONTROL: el motor (1956i) adivina «NOM.», «Domic.» y «Pobl.»');
  assert.deepEqual([0, 4].map((j) => plan.columnas[j].origen), ['diccionario', 'diccionario'], 'CONTROL: «Email» y «Notas», reconocidas');

  const { body, peticiones } = await abrir(ABREVIADO);
  for (const j of adivinadas) {
    const m = marcaDe(body, j);
    assert.ok(m, `🔴 la columna ${j} («${plan.columnas[j].cabecera}») no lleva la marca`);
    assert.equal(m.textContent, deducido(plan.columnas[j].cabecera));
    assert.ok(m.classList.contains('imp-nota'), 'la forma es la de las notas de columna que ya existen');
    assert.equal(selectDe(body, j).getAttribute('aria-describedby'), m.getAttribute('id'), '🔴 el desplegable no la anuncia');
  }
  for (const j of [0, 4]) {
    assert.equal(marcaDe(body, j), null, `🔴 la columna ${j}, reconocida, lleva marca de adivinada`);
    assert.ok(!selectDe(body, j).getAttribute('aria-describedby'), `la columna ${j} no se describe con nada`);
  }
  assert.equal(body.querySelectorAll('[data-deducida-col]').length, 3, 'una marca por columna adivinada, ni una más');
  assert.ok(peticiones.every((p) => p.ruta === '/import/analizar'), 'solo se analiza: nada se importa');
});

test('SCRUM-1956k · ③ al cambiar ESE desplegable a mano, su marca se va (y no vuelve), y las otras se quedan', async () => {
  const { body } = await abrir(ABREVIADO);
  assert.ok(marcaDe(body, 3), 'CONTROL: «Pobl.» empieza marcada');
  await elegir(body, 3, 'provincia');
  assert.equal(marcaDe(body, 3), null, '🔴 la persona la cambió y la marca sigue');
  assert.ok(!selectDe(body, 3).getAttribute('aria-describedby'), '🔴 el desplegable sigue anunciando una marca que ya no está');
  assert.ok(marcaDe(body, 1) && marcaDe(body, 2), '🔴 cambiar una columna quitó la marca de otras');
  // Volver a lo adivinado es elegirlo a mano: ya no es «lo hemos deducido».
  await elegir(body, 3, 'ciudad');
  assert.equal(marcaDe(body, 3), null, '🔴 la marca volvió al elegir a mano lo mismo que se adivinó');
  // Y un fichero nuevo empieza de cero.
  body.querySelector('#imp-otro').onclick();
  body.querySelector('#imp-pegar').value = ABREVIADO;
  await body.querySelector('#imp-seguir').onclick();
  await espera();
  assert.ok(marcaDe(body, 3), '🔴 con otro fichero, lo tocado del anterior sigue contando');
});

test('SCRUM-1956k · ④ el título va tal cual, escapado: un «<» del fichero no se pinta como HTML', async () => {
  // `abreviaturaClara` no adivina un título con «<» (una palabra de letras), así que el servidor doblado devuelve el
  // plan REAL del motor con ESE título retocado: la pantalla escapa lo que le llegue, venga de donde venga.
  const RARO = 'Domic<b>x</b>';
  const { body } = await abrir(ABREVIADO, (plan) => { plan.columnas[2].cabecera = RARO; });
  const m = marcaDe(body, 2);
  assert.ok(m, 'CONTROL: la columna sigue con origen `abreviatura` y lleva marca');
  assert.equal(m.children.length, 0, '🔴 el título del fichero se ha pintado como HTML');
  // El banco no decodifica entidades en `textContent` (un navegador sí): aquí se ve el título ESCAPADO. Que en
  // pantalla sale tal cual («Domic<b>x</b>») se mide en el navegador (registro de 1956k).
  assert.equal(m.textContent, deducido('Domic&lt;b&gt;x&lt;/b&gt;'), 'el título, escapado y entero');
});

test('SCRUM-1956k · ⑤ sin nada adivinado, no hay marca', async () => {
  const plan = await planDelMotor(RECONOCIDO);
  assert.ok(plan.columnas.every((c) => c.origen !== 'abreviatura'), 'CONTROL: todo reconocido');
  const { body } = await abrir(RECONOCIDO);
  assert.equal(body.querySelectorAll('[data-deducida-col]').length, 0);
});
