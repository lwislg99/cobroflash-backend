// tests/scrum1663-ficha-albaran-estado-y-primaria.test.mjs — SCRUM-1663 · SCRUM-1665 · SCRUM-1741
//
// Tres defectos de la MISMA ficha, medidos en yaqu.app con la cuenta QA:
//   · 1663 — el estado salía como un rótulo suelto (`status-pill` sin su color) en vez de la píldora
//     que la LISTA pinta para ese mismo albarán. Aquí no se escribe qué clase toca: se compara con la
//     que pinta la lista, que es lo que pide la aceptación;
//   · 1665 — la acción primaria de la pantalla llevaba la variante pequeña (`btn-sm`), que DESIGN.md §5
//     reserva a lo que NO es la primaria (SCRUM-412). El detector de 412 no la veía: va en un ternario;
//   · 1741 — sin título de trabajo se pintaba «TRABAJO —». Decisión en SCRUM-1741 c.21957: sin título
//     la fila no existe, y NO se deriva del nombre del cliente.
// La alineación de la barra con el título (1663) y la divisoria (1665) son píxeles: las mide en
// navegador `docs/master/evidencias/SCRUM-1663/medir-ficha.mjs`, no este fichero.
import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import { cargarDashboard, pintarVista, todos } from './_banco-vistas.mjs';

const RAIZ = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');

export const MUTACIONES_QUE_ME_TUMBAN = [
  { fichero: 'public/dashboard/js/albaranDetailView.js', de: '<span class="${clasePildoraDeEstado(alb.estado)}">', a: '<span class="status-pill">', cae: 'la MISMA píldora que la lista' },
  { fichero: 'public/dashboard/js/albaranDetailView.js', de: '<span class="${clasePildoraDeFacturacion(alb.estadoFacturacion)}">', a: '<span class="status-pill status-pill-draft">', cae: 'el MISMO color que en la lista' },
  { fichero: 'public/dashboard/js/albaranDetailView.js', de: "(valor === 'parcial'", a: "(valor !== 'parcial'", cae: 'el MISMO color que en la lista' },
  { fichero: 'public/dashboard/js/albaranDetailView.js', de: "destino === 'primaria' ? 'btn-primary'", a: "destino === 'primaria' ? 'btn-primary btn-sm'", cae: 'no usa la variante pequeña' },
  { fichero: 'public/dashboard/js/albaranDetailView.js', de: "(tituloDelTrabajo ? fila('Trabajo', tituloDelTrabajo) : '')", a: "fila('Trabajo', tituloDelTrabajo)", cae: 'la fila no existe' },
];

const albaran = (extra = {}) => ({
  id: 23, numero: 'AB260023', estado: 'borrador', modoValoracion: 'VALORADO', ocultarPreciosEnDocumento: false,
  estadoFacturacion: 'sin_facturar', quote: null, invoiceId: null,
  job: { id: 1, titulo: 'Reforma baño', direccion: 'C/ Mayor, 3' }, customer: { name: 'Ana Ruiz' }, pendientes: [],
  lineas: [{ concepto: 'Tubería', cantidad: 2, unidad: 'ml', precioUnitario: 10 }], totales: { base: 20, total: 24.2 },
  enviadoParaFirma: false, entregaParaFirmar: { estado: 'nunca_enviado', fallo: null, at: null }, firmaToken: null,
  ...extra,
});

const clases = (n) => (typeof n.className === 'string' ? n.className.split(/\s+/).filter(Boolean) : []);

/** Pinta una vista con el servidor contestando `rutas`; lo demás, lista vacía. */
async function pintar(vista, arg, rutas) {
  const resp = (data) => ({
    ok: true, status: 200, statusText: '200', headers: { get: () => 'application/json' },
    json: async () => data, blob: async () => ({}), text: async () => JSON.stringify(data),
  });
  const banco = cargarDashboard(RAIZ, {
    red: {
      fetch: async (url) => {
        const casa = rutas.find(([re]) => re.test(String(url)));
        return resp(casa ? casa[1] : []);
      },
      navigator: { userAgent: 'banco', language: 'es-ES', onLine: true, serviceWorker: { register: async () => ({}) } },
    },
  });
  banco.ctx.appModoEmision = 'fiscal';
  const v = await pintarVista(banco, vista, arg);
  assert.ok(!v.error, `🔴 SUELO: ${vista} no se pinta: ${v.error && v.error.message}`);
  await new Promise((r) => setTimeout(r, 20));
  return todos(v.contenedor);
}

const ficha = (alb) => pintar('renderAlbaranDetailView', alb.id, [[/\/admin\/albaranes\/23$/, alb]]);

const listaCon = (estado, estadoFacturacion) => pintar('renderAlbaranesView', undefined, [[/\/admin\/albaranes(\?|$)/, {
  filas: [{ id: 23, numero: 'AB260023', estado, modoValoracion: 'VALORADO', estadoFacturacion, quote: null,
    jobId: 1, jobTitulo: 'Reforma baño', clienteNombre: 'Ana Ruiz', fecha: '2026-12-08T10:00:00.000Z', total: 24.2 }],
  contadores: { total: 1, porEstado: { [estado]: 1 }, porCobro: { [estadoFacturacion]: 1 } },
  ejes: { estado: ['borrador', 'emitido', 'firmado'], cobro: ['sin_facturar', 'parcial', 'facturado'] },
}]]);

/** La clase de la primera marca (píldora o chip) cuyo texto es exactamente `texto`. */
function claseDe(nodos, texto, donde) {
  const n = nodos.find((x) => String(x.textContent || '').trim() === texto
    && clases(x).some((c) => c === 'status-pill' || c === 'badge'));
  assert.ok(n, `🔴 SUELO: no encuentro la marca «${texto}» en ${donde}`);
  return clases(n).filter((c) => c !== 'alb-chip-cobro').sort();
}

async function mismaPildora(estado) {
  const enLista = claseDe(await listaCon(estado, 'sin_facturar'), estado, 'la lista');
  const enFicha = claseDe(await ficha(albaran({ estado })), estado, 'la ficha');
  assert.ok(enLista.length >= 2, `🔴 SUELO: la lista no le da color a «${estado}»: no hay con qué comparar`);
  assert.deepEqual(enFicha, enLista, `🔴 «${estado}» no lleva en la ficha la píldora de la lista`);
}
test('SCRUM-1663 · 🔴 «borrador» lleva en la ficha la MISMA píldora que la lista', () => mismaPildora('borrador'));
test('SCRUM-1663 · 🔴 «emitido» lleva en la ficha la MISMA píldora que la lista', () => mismaPildora('emitido'));
test('SCRUM-1663 · 🔴 «firmado» lleva en la ficha la MISMA píldora que la lista', () => mismaPildora('firmado'));

// SCRUM-1663 (2.º tramo) · la marca de FACTURACIÓN, al lado del estado: en yaqu.app «Facturado» salía
// verde en la lista y gris en la ficha. La lista usa `badge` y la ficha `status-pill` (lo fija
// SCRUM-1375), así que no se compara la clase sino el COLOR que `styles.css` le da a cada una. Se
// recorren todos los estados del documento con todos los de facturación que tenga el mapa de la ficha.
const CSS = readFileSync(path.join(RAIZ, 'public/dashboard/css/styles.css'), 'utf8');
/** Fondo y letra que la hoja declara para esas clases (la última regla de una sola clase gana). */
function colorDe(cls) {
  const color = {};
  for (const [, clase, cuerpo] of CSS.matchAll(/^\.([\w-]+)\s*\{([^}]*)\}/gm)) {
    if (!cls.includes(clase)) continue;
    for (const [, prop, valor] of cuerpo.matchAll(/(?:^|;)\s*(background|color)\s*:\s*([^;]+)/g)) color[prop] = valor.trim();
  }
  return color;
}
const marcaCon = (nodos, texto) => nodos.some((x) => String(x.textContent || '').trim() === texto
  && clases(x).some((c) => c === 'status-pill' || c === 'badge'));

async function mismoColorDeFacturacion(estado) {
  const mapa = Object.entries(vm.runInContext('TEXTOS_FACTURACION_ALBARAN', cargarDashboard(RAIZ).ctx));
  const colores = new Set();
  for (const [valor, texto] of mapa) {
    const enLista = await listaCon(estado, valor);
    const enFicha = await ficha(albaran({ estado, estadoFacturacion: valor }));
    assert.equal(marcaCon(enFicha, texto), marcaCon(enLista, texto), `🔴 «${texto}» sale en una pantalla y en la otra no`);
    if (!marcaCon(enLista, texto)) continue;
    const deLaLista = colorDe(claseDe(enLista, texto, 'la lista'));
    assert.ok(deLaLista.background && deLaLista.color, `🔴 SUELO: no leo el color de «${texto}» en la lista`);
    assert.deepEqual(colorDe(claseDe(enFicha, texto, 'la ficha')), deLaLista, `🔴 «${texto}» no lleva en la ficha el color de la lista`);
    colores.add(deLaLista.background);
  }
  assert.ok(colores.size >= 2, `🔴 SUELO: esperaba al menos dos colores distintos que comparar y hay ${colores.size}`);
}
test('SCRUM-1663 · 🔴 «borrador»: la marca de facturación lleva en la ficha el MISMO color que en la lista', () => mismoColorDeFacturacion('borrador'));
test('SCRUM-1663 · 🔴 «emitido»: la marca de facturación lleva en la ficha el MISMO color que en la lista', () => mismoColorDeFacturacion('emitido'));
test('SCRUM-1663 · 🔴 «firmado»: la marca de facturación lleva en la ficha el MISMO color que en la lista', () => mismoColorDeFacturacion('firmado'));

async function primariaGrande(estado, accion) {
  const nodos = await ficha(albaran({ estado }));
  const b = nodos.find((n) => n.dataset && n.dataset.accion === accion);
  assert.ok(b, `🔴 SUELO: «${accion}» no está en la ficha en ${estado}`);
  assert.ok(clases(b).includes('btn-primary'), `🔴 SUELO: «${accion}» no es la primaria en ${estado} (${b.className})`);
  assert.ok(!clases(b).includes('btn-sm'), `🔴 la primaria «${accion}» lleva \`btn-sm\` (DESIGN.md §5, SCRUM-412)`);
  // CONTROL: lo que no es la primaria sigue pequeño. Si nada llevara `btn-sm`, lo de arriba no diría nada.
  assert.ok(nodos.some((n) => clases(n).includes('btn-secondary') && clases(n).includes('btn-sm')),
    '🔴 CONTROL: ninguna secundaria lleva `btn-sm`; se ha tocado más que la primaria');
  return b;
}
test('SCRUM-1665 · 🔴 «Emitir», primaria del borrador, no usa la variante pequeña y conserva sus 44 px', async () => {
  const b = await primariaGrande('borrador', 'btnEmitir');
  assert.ok(clases(b).includes('accion-irreversible-btn-44'), '🔴 «Emitir» pierde el objetivo táctil de SCRUM-786');
});
test('SCRUM-1665 · 🔴 «Facturar», primaria del firmado con precios, no usa la variante pequeña', async () => {
  const nodos = await ficha(albaran({ estado: 'firmado' }));
  const primaria = nodos.find((n) => n.dataset && n.dataset.accion && clases(n).includes('btn-primary'));
  assert.ok(primaria, '🔴 SUELO: el firmado con precios no tiene primaria');
  await primariaGrande('firmado', primaria.dataset.accion);
});

const pintaElRotuloTrabajo = (nodos) => nodos.some((n) => String(n.textContent || '').trim() === 'Trabajo');
test('SCRUM-1741 · CONTROL: con título de trabajo, la fila «Trabajo» sale con él', async () => {
  const nodos = await ficha(albaran());
  assert.ok(pintaElRotuloTrabajo(nodos), '🔴 con título, la fila «Trabajo» ha desaparecido');
  assert.ok(nodos.some((n) => String(n.textContent || '').trim() === 'Reforma baño'), '🔴 la fila no enseña el título');
});
async function sinTitulo(titulo) {
  const nodos = await ficha(albaran({ job: { id: 1, titulo, direccion: 'C/ Mayor, 3' } }));
  assert.ok(nodos.some((n) => String(n.textContent || '').trim() === 'Cliente'), '🔴 SUELO: el lateral no se ha pintado');
  assert.equal(pintaElRotuloTrabajo(nodos), false, '🔴 sin título sigue saliendo «TRABAJO —»');
}
test('SCRUM-1741 · 🔴 sin título (null), la fila no existe', () => sinTitulo(null));
test('SCRUM-1741 · 🔴 con el título en blanco, la fila no existe', () => sinTitulo('   '));
