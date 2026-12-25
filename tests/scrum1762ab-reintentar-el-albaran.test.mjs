// SCRUM-1762ab · en la hoja del albarán, al volver a pulsar se va el fallo de antes: se quedaba puesto mientras guardaba.
import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { cargarDashboard, todos } from './_banco-vistas.mjs';

const RAIZ = path.resolve(import.meta.dirname, '..');

export const MUTACIONES_QUE_ME_TUMBAN = [
  { fichero: 'public/dashboard/js/jobDetailView.js', de: "    if (onError) onError(''); // SCRUM-1762ab · el fallo", a: '    // SCRUM-1762ab · el fallo', cae: 'SCRUM-1762ab ⑫' },
  { fichero: 'public/dashboard/js/jobDetailView.js', de: "  caja.style.display = msg ? 'block' : 'none';", a: "  caja.style.display = 'block';", cae: 'SCRUM-1762ab ⑫' },
  { fichero: 'public/dashboard/js/jobDetailView.js', de: "      if (onError) onError(''); // SCRUM-1762ab\n", a: '', cae: 'SCRUM-1762ab ⑬' },
];

const espera = () => new Promise((r) => setTimeout(r, 15));
const LINEA = { concepto: 'Cable', cantidad: 1, unidad: 'ud', precioUnitario: 10, tipoIva: 21 };
const ALBARAN = { id: 5, numero: 'AB260005', estado: 'borrador', modoValoracion: 'VALORADO', version: 1, notas: '', lineas: [LINEA] };

test('SCRUM-1762ab ⑫ · «Guardar»: mientras se reintenta no hay aviso, y si vuelve a fallar sale otra vez', async () => {
  const b = cargarDashboard(RAIZ);
  const aire = [];
  b.ctx.apiRequest = async (ruta, o) => (o && o.method && o.method !== 'GET' ? new Promise((_, no) => aire.push(no)) : []);
  b.ctx.openAlbEditorSheet(ALBARAN, { cur: 'EUR', refresh() {}, setStatus() {} });
  const todo = todos(b.ctx.document.body);
  const caja = todo.find((x) => x.className === 'alert error' && !x.id);
  const guardar = todo.find((x) => x.tagName === 'BUTTON' && /^Guardar/.test(x.textContent));
  assert.ok(caja && guardar, '🔴 CIEGO: no encuentro la hoja');
  const visto = () => [caja.textContent, caja.style.display];
  for (let i = 0; i < 2; i += 1) {
    guardar.disparar('click');
    await espera();
    assert.deepEqual(visto(), ['', 'none'], '🔴 está guardando y sigue puesto el fallo de antes');
    aire.pop()(new TypeError('Failed to fetch'));
    await espera();
    assert.deepEqual(visto(), ['No se pudo guardar el albarán.', 'block']);
  }
});

test('SCRUM-1762ab ⑬ · «Entregar y enviar a firmar» también quita el fallo de antes al pulsar', async () => {
  const b = cargarDashboard(RAIZ);
  const caja = b.mk('div');
  b.ctx.document.body.appendChild(caja);
  const dicho = [];
  let fallar;
  b.ctx.buildAlbEditor(caja, ALBARAN, { onClose() {}, onError: (m) => dicho.push(m), onGuardar: async () => {}, onEntregarYFirmar: () => new Promise((_, no) => { fallar = no; }), textoConfirmarEntrega: 'x' }, { cur: 'EUR', refresh() {}, setStatus() {} });
  const seguir = todos(caja).find((x) => x.id === 'alb-confirmar-continuar');
  assert.ok(seguir, '🔴 CIEGO: no encuentro el botón');
  seguir.disparar('click');
  await espera();
  assert.deepEqual(dicho, ['']);
  fallar(new TypeError('Failed to fetch'));
  await espera();
  assert.deepEqual(dicho, ['', 'No se pudo completar la entrega.']);
});
