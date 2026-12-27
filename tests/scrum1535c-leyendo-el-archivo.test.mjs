// SCRUM-1535c · «Leyendo el archivo…» se ve en los dos importadores.
//
// Salía con la clase `alert` a secas, y `styles.css` oculta los avisos sin tono: medido, `display: none` a 390 y 1280.
import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { cargarDashboard, todos } from './_banco-vistas.mjs';

const RAIZ = path.resolve(import.meta.dirname, '..');

export const MUTACIONES_QUE_ME_TUMBAN = [
  { fichero: 'public/dashboard/js/importadorCatalogo.js', de: "setAlert('info', 'Leyendo el archivo…')", a: "setAlert(null, 'Leyendo el archivo…')", cae: 'SCRUM-1535c ④' },
  { fichero: 'public/dashboard/js/importadorCatalogo.js', de: "(tipo ? ' ' + tipo : '')", a: "(tipo === 'error' ? ' error' : '')", cae: 'SCRUM-1535c ④' },
  { fichero: 'public/dashboard/js/importadorVistaPrevia.js', de: "setAlert('info', 'Leyendo el archivo…')", a: "setAlert(null, 'Leyendo el archivo…')", cae: 'SCRUM-1535c ④' },
  { fichero: 'public/dashboard/js/importadorVistaPrevia.js', de: "(tipo ? ' ' + tipo : '')", a: "(tipo === 'error' ? ' error' : '')", cae: 'SCRUM-1535c ④' },
];

const espera = () => new Promise((r) => setTimeout(r, 15));

/** Abre un importador, le da un archivo y deja la lectura en el aire hasta `fallar()`. */
async function leyendo(abrir) {
  const b = cargarDashboard(RAIZ);
  let fallar;
  b.ctx.apiRequest = () => new Promise((_, no) => { fallar = () => no(Object.assign(new Error('x'), { status: 500, data: {} })); });
  b.ctx.FileReader = class { readAsArrayBuffer(f) { this.onload({ target: { result: f } }); } };
  abrir(b.ctx);
  const id = (x) => todos(b.ctx.document.body).find((n) => n.id === x);
  const aviso = id('imp-alert');
  const entrada = id('imp-fichero');
  assert.ok(aviso && entrada, '🔴 CIEGO: no encuentro el aviso o la casilla del archivo');
  const antes = aviso.className;
  entrada.files = [new TextEncoder().encode('Nombre;Precio\nA;1').buffer];
  entrada.disparar('change');
  await espera();
  assert.ok(fallar, '🔴 CIEGO: no se ha pedido leer el archivo');
  const durante = [aviso.className, aviso.textContent];
  fallar();
  await espera();
  return { antes, durante, despues: aviso.className };
}

test('SCRUM-1535c ④ · al importar productos, proveedores o clientes, mientras se lee el archivo se dice, con el tono informativo', async () => {
  for (const [cual, abrir] of [
    ['productos', (ctx) => ctx.abrirImportadorCatalogo('productos', {})],
    ['proveedores', (ctx) => ctx.abrirImportadorCatalogo('proveedores', {})],
    ['clientes', (ctx) => ctx.abrirImportadorVistaPrevia()],
  ]) {
    const { antes, durante, despues } = await leyendo(abrir);
    assert.equal(antes, 'alert csv-oculto', `🔴 ${cual}: el aviso sale antes de elegir nada`);
    assert.deepEqual(durante, ['alert info', 'Leyendo el archivo…'], `🔴 ${cual}: sin tono, \`styles.css\` lo oculta`);
    assert.equal(despues, 'alert error', `🔴 ${cual}: el fallo ya no sale como fallo`);
  }
});
