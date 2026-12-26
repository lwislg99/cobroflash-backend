// SCRUM-1762z · dos defectos de SCRUM-1762w vistos en yaqu.app: a 320 px la etiqueta de facturación pisaba la fecha en Albaranes, y en
// columnas el proveedor de Productos no se cortaba (con 115 letras, una fila de 205 px).
//
// Lo que se ve está medido en navegador, en docs/master/SCRUM-1762.md. Aquí se guarda la regla que lo sostiene.
import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { leerFuente } from './_guard-texto.mjs';
import { cargarDashboard, todos } from './_banco-vistas.mjs';

const RAIZ = path.resolve(import.meta.dirname, '..');
const CSS = leerFuente(path.join(RAIZ, 'public/dashboard/css/styles.css'), { ancla: 'lista-albaranes' });

export const MUTACIONES_QUE_ME_TUMBAN = [
  { fichero: 'public/dashboard/css/styles.css', de: 'minmax(0, auto) max-content minmax(min-content, 1fr) auto', a: 'auto auto minmax(0, 1fr) auto', cae: 'SCRUM-1762z · etiqueta ①' },
  { fichero: 'public/dashboard/css/styles.css', de: 'tr.alb-fila > .cell-id { white-space: normal; overflow-wrap: anywhere; }', a: 'tr.alb-fila > .cell-id { white-space: nowrap; }', cae: 'SCRUM-1762z · etiqueta ①' },
  { fichero: 'public/dashboard/css/styles.css', de: '{ grid-area: 3 / 1 / auto / -1; justify-self: start; margin-top: 4px; }', a: '{ margin-top: 4px; }', cae: 'SCRUM-1762z · etiqueta ②' },
  { fichero: 'public/dashboard/css/styles.css', de: 'tr.alb-fila:has(.alb-chip-cobro) > .cell-trabajo { grid-row: 4; }', a: 'tr.alb-fila:has(.alb-chip-cobro) > .cell-trabajo { grid-row: 3; }', cae: 'SCRUM-1762z · etiqueta ②' },
  { fichero: 'public/dashboard/css/styles.css', de: 'tr.alb-fila:has(.alb-chip-cobro) > .cell-actions { grid-row: 5; }', a: 'tr.alb-fila:has(.alb-chip-cobro) > .cell-actions { grid-row: 4; }', cae: 'SCRUM-1762z · etiqueta ②' },
  { fichero: 'public/dashboard/css/styles.css', de: ':is(.prod-nombre, .prod-descripcion, .prod-fila-proveedor)', a: ':is(.prod-nombre, .prod-descripcion)', cae: 'SCRUM-1762z · proveedor ③' },
  { fichero: 'public/dashboard/js/productsView.js', de: '<td class="col-hide-mobile prod-fila-celda-proveedor"><div class="prod-fila-proveedor" data-label="Proveedor"></div></td>', a: '<td class="col-hide-mobile prod-fila-proveedor" data-label="Proveedor"></td>', cae: 'SCRUM-1762z · proveedor ④' },
];

/** Lo declarado para un selector que acaba en `fin`, dentro del trozo de hoja que se le da. */
function regla(trozo, fin) {
  const linea = trozo.split('\n').find((l) => l.includes(`${fin} {`));
  assert.ok(linea, `🔴 CIEGO: no encuentro «${fin}»`);
  return linea.slice(linea.indexOf('{') + 1, linea.lastIndexOf('}'));
}
/** Desde la apertura de un corte hasta su cierre, que en esta hoja va en la columna 0. */
function corte(cabecera, dentro) {
  const trozos = CSS.split(cabecera).slice(1).map((t) => t.slice(0, t.indexOf('\n}')));
  const suyo = trozos.find((t) => t.includes(dentro));
  assert.ok(suyo, `🔴 CIEGO: no encuentro «${cabecera}» con «${dentro}»`);
  return suyo;
}

test('SCRUM-1762z · etiqueta ① · en tarjeta el estado reserva su ancho y el que cede es el número', () => {
  const tarjeta = corte('@container lista-albaranes (max-width: 560px) {', 'alb-fila');
  const columnas = tarjeta.match(/grid-template-columns: ([^;]+);/)?.[1];
  assert.equal(columnas, 'minmax(0, auto) max-content minmax(min-content, 1fr) auto', '🔴 si el estado puede medir 0, su etiqueta se sale y pisa la fecha');
  assert.match(regla(tarjeta, 'tr.alb-fila > .cell-id'), /white-space: normal; overflow-wrap: anywhere;/, '🔴 un número largo no se parte y empuja la tarjeta');
});

test('SCRUM-1762z · etiqueta ② · a 320 px las dos etiquetas van en su propio renglón, y nada más cae en él', () => {
  const movil = corte('@media (max-width: 340px) {', 'alb-chip-cobro');
  assert.match(regla(movil, '.cell-status:has(.alb-chip-cobro)'), /grid-area: 3 \/ 1 \/ auto \/ -1;/, '🔴 las etiquetas siguen en el renglón del número y la fecha');
  const renglones = ['.cell-trabajo', '.cell-actions'].map((c) => regla(movil, `tr.alb-fila:has(.alb-chip-cobro) > ${c}`).match(/grid-row: (\d)/)?.[1]);
  assert.deepEqual(renglones, ['4', '5'], '🔴 el trabajo o los botones caen encima de las etiquetas');
});

test('SCRUM-1762z · proveedor ③ · se corta a dos renglones también en columnas', () => {
  const corta = CSS.split('\n').find((l) => l.startsWith('.prod-fila :is(') && l.includes('-webkit-line-clamp: 2'));
  assert.ok(corta, '🔴 CIEGO: no encuentro la regla que corta');
  assert.match(corta, /:is\([^)]*\.prod-fila-proveedor[^)]*\)/, '🔴 un proveedor largo vuelve a estirar la fila');
});

test('SCRUM-1762z · proveedor ④ · la pieza que se corta es la que lleva el nombre, entero en `title`', async () => {
  const largo = 'Suministros eléctricos y de fontanería del Mediterráneo Occidental';
  const item = (id, provider) => ({ id, name: `Producto ${id}`, description: null, price: 1, vat: 0.21, cost: 1, provider, isActive: true });
  const b = cargarDashboard(RAIZ);
  b.ctx.appUserRole = 'admin';
  b.ctx.fetch = async (ruta) => {
    const r = String(ruta);
    const items = [item(1, { name: largo }), item(2, null)];
    const cuerpo = r.startsWith('/admin/products') ? { ok: true, items } : r.startsWith('/admin/providers') ? { ok: true, items: [] } : { id: 1 };
    return { ok: true, json: async () => cuerpo };
  };
  const c = b.mk('div');
  b.ctx.document.body.appendChild(c);
  b.ctx.renderProductsView(c);
  await new Promise((r) => setTimeout(r, 40));
  const piezas = todos(c).filter((n) => String(n.className || '').split(/\s+/).includes('prod-fila-proveedor'));
  assert.deepEqual(piezas.map((n) => n.tagName), ['DIV', 'DIV'], '🔴 una celda de tabla no se puede cortar a dos renglones: tiene que ser una pieza de dentro');
  assert.deepEqual(piezas.map((n) => [n.textContent, n.title]), [[largo, largo], ['—', '—']], '🔴 el proveedor se corta y no hay dónde leerlo entero');
});
