// SCRUM-1762au · EL ATAJO «PENDIENTES DE COBRO» DEL INICIO, SOLO PARA EL ADMINISTRADOR. Al operario le llevaba a una lista
// que desde SCRUM-1762as ya no le dice cuáles se deben. Sus otros dos atajos se quedan, y la rejilla no deja hueco.
import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { leerFuente } from './_guard-texto.mjs';
import { cargarDashboard, pintarVista, todos } from './_banco-vistas.mjs';

const RAIZ = path.resolve(import.meta.dirname, '..');
export const MUTACIONES_QUE_ME_TUMBAN = [
  { fichero: 'public/dashboard/js/homeView.js', de: "if (window.appModoEmision === 'receipt' || !veNegocio) document", a: "if (window.appModoEmision === 'receipt') document", cae: 'SCRUM-1762au · 🔴 el operario tiene sus dos atajos, y ninguno habla de cobro' },
  { fichero: 'public/dashboard/js/homeView.js', de: "if (window.appModoEmision === 'receipt' || !veNegocio) document", a: 'if (true) document', cae: 'SCRUM-1762au · CONTROL: el administrador conserva los tres, y el suyo abre Facturas' },
  { fichero: 'public/dashboard/css/styles.css', de: '  .home-quick-actions:not(:has(> :nth-child(3))) { grid-template-columns: repeat(2, 1fr); }', a: '', cae: 'SCRUM-1762au · con dos atajos la rejilla es de dos columnas: sin hueco a la derecha' },
];

async function inicio(rol, modo) {
  const banco = cargarDashboard(RAIZ, { rol });
  banco.ctx.appModoEmision = modo;
  const abiertas = [];
  banco.ctx.renderAppView = (vista) => abiertas.push(vista);
  const r = await pintarVista(banco, 'renderHomeView');
  assert.equal(r.error, null, `🔴 CIEGO: ${rol}: el Inicio revienta: ${r.error && r.error.message}`);
  const nodos = todos(r.contenedor);
  const atajos = nodos.filter((n) => String(n.className || '').split(' ').includes('home-action'));
  return { atajos, abiertas, ids: atajos.map((n) => n._id) };
}

test('SCRUM-1762au · 🔴 el operario tiene sus dos atajos, y ninguno habla de cobro', async () => {
  for (const rol of ['tecnico', 'contable']) for (const modo of ['fiscal', 'demo', 'receipt', null]) {
    const { ids } = await inicio(rol, modo);
    assert.deepEqual(ids, ['btn-quick-quote', 'btn-add-customer'], `🔴 ${rol} · ${modo}`);
  }
});

test('SCRUM-1762au · CONTROL: el administrador conserva los tres, y el suyo abre Facturas', async () => {
  for (const modo of ['fiscal', 'demo', null]) {
    const { ids, atajos, abiertas } = await inicio('admin', modo);
    assert.deepEqual(ids, ['btn-quick-quote', 'btn-add-customer', 'btn-view-pending'], `🔴 admin · ${modo}`);
    atajos[2].click();
    assert.deepEqual(abiertas, ['invoices']);
  }
});

test('SCRUM-1762au · con dos atajos la rejilla es de dos columnas: sin hueco a la derecha', () => {
  const css = leerFuente(path.join(RAIZ, 'public/dashboard/css/styles.css'), { ancla: '.home-quick-actions {' });
  assert.ok(css.includes('.home-quick-actions:not(:has(> :nth-child(3))) { grid-template-columns: repeat(2, 1fr); }'));
});
