// SCRUM-1762x · en Productos, una búsqueda o «Solo activos» que falla lo dice, y si dos se cruzan manda la última.
//
// Antes: `refresh().catch(() => {})` dejaba el esqueleto y «Cargando…» para siempre, sin una palabra.
import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { cargarDashboard, todos } from './_banco-vistas.mjs';

const RAIZ = path.resolve(import.meta.dirname, '..');

export const MUTACIONES_QUE_ME_TUMBAN = [
  { fichero: 'public/dashboard/js/productsView.js', de: 'clearTimeout(esperaDeBusqueda); ', a: '', cae: 'SCRUM-1762x ⑥' },
  { fichero: 'public/dashboard/js/productsView.js', de: 'esperaDeBusqueda = setTimeout(refresh, 300);', a: 'esperaDeBusqueda = setTimeout(() => leerLista().catch(() => {}), 300);', cae: 'SCRUM-1762x ①' },
  { fichero: 'public/dashboard/js/productsView.js', de: '    onlyActiveI.addEventListener("change", refresh);', a: '    onlyActiveI.addEventListener("change", () => leerLista().catch(() => {}));', cae: 'SCRUM-1762x ①' },
  { fichero: 'public/dashboard/js/productsView.js', de: '        dejarDeCargar();\n        avisarFalloDeCarga(e, "Error cargando productos.");', a: '        avisarFalloDeCarga(e, "Error cargando productos.");', cae: 'SCRUM-1762x ①' },
  { fichero: 'public/dashboard/js/productsView.js', de: 'setAlert("error", mensajeParaPersona(e, respaldo));', a: 'setAlert("error", mensajeDeErrorCatalogo(e && e.message, respaldo));', cae: 'SCRUM-1762x ①' },
  { fichero: 'public/dashboard/js/productsView.js', de: '      if (avisoDeCarga) setAlert(null, "");\n', a: '', cae: 'SCRUM-1762x ②' },
  { fichero: 'public/dashboard/js/productsView.js', de: '      if (avisoDeCarga) setAlert(null, "");\n', a: '      setAlert(null, "");\n', cae: 'SCRUM-1762x ③' },
  { fichero: 'public/dashboard/js/productsView.js', de: '      avisoDeCarga = false;\n      alert.textContent', a: '      alert.textContent', cae: 'SCRUM-1762x ③' },
  { fichero: 'public/dashboard/js/productsView.js', de: '        if (caducada()) return;\n        throw e;', a: '        throw e;', cae: 'SCRUM-1762x ④' },
  { fichero: 'public/dashboard/js/productsView.js', de: '      if (caducada()) return;\n      if (avisoDeCarga)', a: '      if (avisoDeCarga)', cae: 'SCRUM-1762x ⑤' },
];

const TEXTO = 'Error cargando productos.'; // el que ya decía la carga inicial
const P = (id, name, isActive = true) => ({ id, name, description: '', price: 10, vat: null, cost: null, provider: null, isActive });
const LISTA = [P(1, 'Enchufe doble'), P(2, 'Punto de luz', false)];
const espera = (ms = 10) => new Promise((r) => setTimeout(r, ms));

/** Monta la vista con la lista ya cargada. `p.siguiente(fn)`: cómo contestan las peticiones de productos desde ahora. */
async function montar() {
  const b = cargarDashboard(RAIZ);
  b.ctx.appUserRole = 'admin';
  let contesta = async () => LISTA;
  b.ctx.fetch = async (ruta) => {
    const r = String(ruta);
    const cuerpo = r.startsWith('/admin/products') ? { ok: true, items: await contesta() }
      : r.startsWith('/admin/providers') ? { ok: true, items: [] } : { id: 1 };
    return { ok: true, json: async () => cuerpo };
  };
  const c = b.mk('div');
  b.ctx.document.body.appendChild(c);
  b.ctx.renderProductsView(c);
  await espera(40);
  const con = (clase) => todos(c).filter((n) => String(n.className || '').split(/\s+/).includes(clase));
  const buscador = todos(c).find((n) => n.placeholder === 'Buscar producto…');
  const casilla = con('prod-solo-activos')[0].children[0];
  const p = {
    con, siguiente: (fn) => { contesta = fn; },
    buscar: (texto) => { buscador.value = texto; buscador.disparar('input'); },
    soloActivos: (v) => { casilla.checked = v; casilla.disparar('change'); },
    pulsar: (texto) => { const n = todos(c).find((x) => x.tagName === 'BUTTON' && x.textContent === texto); n.disparar('click'); },
    nombres: () => con('prod-nombre').map((n) => n.textContent),
    aviso: () => { const a = con('alert')[0]; return a.hidden ? null : a.textContent; },
    ve: () => ({ tabla: !con('table-scroll')[0].hidden, cuenta: con('prod-cuenta')[0].textContent, aviso: p.aviso() }),
  };
  assert.deepEqual(p.ve(), { tabla: true, cuenta: '2 productos', aviso: null }, '🔴 CIEGO: la lista no se ha cargado');
  return p;
}
const sinRed = async () => { throw new TypeError('Failed to fetch'); };
const FALLO = { tabla: false, cuenta: '', aviso: TEXTO };
/** Una respuesta que se contesta a mano. */
const pendiente = () => { let si; let no; const x = new Promise((a, b) => { si = a; no = b; }); return { x, si, no }; };

test('SCRUM-1762x ① · si falla la búsqueda o «Solo activos», fuera el esqueleto y se dice, sin el inglés del navegador', async () => {
  for (const [que, hacer] of [['la búsqueda', (p) => p.buscar('luz')], ['«Solo activos»', (p) => p.soloActivos(true)]]) {
    const p = await montar();
    p.siguiente(sinRed);
    hacer(p);
    await espera(340);
    assert.deepEqual(p.ve(), FALLO, `🔴 ha fallado ${que} y la pantalla no lo dice como la carga inicial`);
  }
});

test('SCRUM-1762x ② · al volver a buscar bien, el aviso se va y la lista vuelve', async () => {
  const p = await montar();
  p.siguiente(sinRed);
  p.buscar('luz');
  await espera(340);
  assert.deepEqual(p.ve(), FALLO, '🔴 CIEGO: no ha fallado');
  p.siguiente(async () => LISTA);
  p.buscar('enchufe');
  await espera(340);
  assert.deepEqual(p.ve(), { tabla: true, cuenta: '1 producto', aviso: null });
  assert.deepEqual(p.nombres(), ['Enchufe doble']);
});

test('SCRUM-1762x ③ · una búsqueda que va bien no borra un aviso que no es de carga, ni tras un fallo anterior', async () => {
  const p = await montar();
  p.siguiente(sinRed);
  p.buscar('luz');
  await espera(340);
  p.pulsar('Crear producto'); // sin nombre: aviso del formulario
  assert.equal(p.aviso(), 'El nombre es obligatorio.', '🔴 CIEGO: el formulario no ha avisado');
  p.siguiente(async () => LISTA);
  p.buscar('');
  await espera(340);
  assert.equal(p.aviso(), 'El nombre es obligatorio.', '🔴 buscar ha borrado un aviso que no era suyo');
});

test('SCRUM-1762x ④ · el fallo tardío de una búsqueda vieja no tapa la última', async () => {
  const p = await montar();
  const vieja = pendiente();
  p.siguiente(() => vieja.x);
  p.buscar('l');
  await espera(340); // que la petición vieja haya salido de verdad
  p.siguiente(async () => LISTA);
  p.buscar('luz');
  await espera(340);
  assert.deepEqual(p.nombres(), ['Punto de luz'], '🔴 CIEGO: la última no ha pintado');
  vieja.no(new TypeError('Failed to fetch'));
  await espera();
  assert.deepEqual(p.ve(), { tabla: true, cuenta: '1 producto', aviso: null }, '🔴 la respuesta vieja manda sobre la última');
});

test('SCRUM-1762x ⑤ · la respuesta tardía de una búsqueda vieja no pinta su lista ni quita el aviso de la última', async () => {
  const p = await montar();
  const vieja = pendiente();
  p.siguiente(() => vieja.x);
  p.buscar('l');
  await espera(340);
  p.siguiente(sinRed);
  p.buscar('luz');
  await espera(340);
  assert.deepEqual(p.ve(), FALLO, '🔴 CIEGO: la última no ha fallado');
  vieja.si([P(9, 'Luz vieja')]);
  await espera();
  assert.deepEqual(p.ve(), FALLO, '🔴 la respuesta vieja borra el aviso de la última');
  assert.deepEqual(p.nombres(), []);
});

test('SCRUM-1762x ⑥ · tecleando seguido se pide una sola vez, y «Solo activos» no espera', async () => {
  const p = await montar();
  let pedidas = 0;
  p.siguiente(async () => { pedidas += 1; return LISTA; });
  for (const q of ['l', 'lu', 'luz']) p.buscar(q);
  await espera(340);
  assert.equal(pedidas, 1, '🔴 cada tecla es una petición');
  p.soloActivos(true);
  await espera();
  assert.equal(pedidas, 2, '🔴 «Solo activos» espera como si se tecleara');
});
