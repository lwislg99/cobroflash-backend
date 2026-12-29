// tests/scrum2198ar-pantalla.test.mjs — SCRUM-2198ar
//
// LA PANTALLA «CUOTAS» DE MANTENIMIENTOS: elegir, repasar y emitir de una en una. Lo que se defiende es el dinero: que no salga ninguna sin
// pulsar, que cada petición lleve lo que se veía, que se pueda parar, y que una de la que no se sabe NUNCA se repita sola.
import test from 'node:test';
import assert from 'node:assert/strict';
import { HOY, montar, plano, respirar } from './_banco-mantenimientos.mjs';

export const MUTACIONES_QUE_ME_TUMBAN = [
  { fichero: 'public/dashboard/js/cuotasPorFacturar.js', de: "...(c.estado === 'toca' ? [suCasilla] : [])", a: '...[suCasilla]', cae: 'SCRUM-2198ar V1' },
  { fichero: 'public/dashboard/js/cuotasPorFacturar.js', de: 'enDia(alDiaSiguiente(c.periodEnd))', a: 'enDia(c.periodEnd)', cae: 'SCRUM-2198ar V1' },
  { fichero: 'public/dashboard/js/mantenimientosView.js', de: 'cuotas = null; // lo elegido', a: '// lo elegido', cae: 'SCRUM-2198ar V2' },
  { fichero: 'public/dashboard/js/cuotasPorFacturar.js', de: "if (c.estado === 'toca') elegidas.set(c.id, c); else elegidas.delete(c.id); }\n              seVen", a: '}\n              seVen', cae: 'SCRUM-2198ar V2' },
  { fichero: 'public/dashboard/js/cuotasPorFacturar.js', de: 'b.disabled = Boolean(bloqueo);', a: '', cae: 'SCRUM-2198ar V3' },
  { fichero: 'public/dashboard/js/cuotasPorFacturar.js', de: 'if (bloqueo) caja.appendChild(avisoDeBloqueo());', a: '', cae: 'SCRUM-2198ar V3' },
  { fichero: 'public/dashboard/js/cuotasPorFacturar.js', de: 'const sigue = await hacer(f);', a: 'const sigue = hacer(f);', cae: 'SCRUM-2198ar V4' },
  { fichero: 'public/dashboard/js/cuotasPorFacturar.js', de: 'total: f.amount.total, updatedAt', a: 'total: f.amount.base, updatedAt', cae: 'SCRUM-2198ar V4' },
  { fichero: 'public/dashboard/js/cuotasPorFacturar.js', de: 'if (hayQueParar || !nodo.isConnected) break;', a: 'if (!nodo.isConnected) break;', cae: 'SCRUM-2198ar V5' },
  { fichero: 'public/dashboard/js/cuotasPorFacturar.js', de: 'if (hayQueParar || !nodo.isConnected) break;', a: 'if (hayQueParar) break;', cae: 'SCRUM-2198ar V5' },
  { fichero: 'public/dashboard/js/cuotasPorFacturar.js', de: 'if (noSeSabe(err)) { await mirar(f); return false; }', a: 'if (noSeSabe(err)) return emitir(f);', cae: 'SCRUM-2198ar V6' },
  { fichero: 'public/dashboard/js/cuotasPorFacturar.js', de: 'if (noSeSabe(err)) { await mirar(f); return false; }', a: 'if (noSeSabe(err)) { await mirar(f); return true; }', cae: 'SCRUM-2198ar V6' },
  { fichero: 'public/dashboard/js/cuotasPorFacturar.js', de: 'if (p && p.invoice) salio(f, p.invoice, false);\n          else if', a: 'if', cae: 'SCRUM-2198ar V6' },
  { fichero: 'public/dashboard/js/cuotasPorFacturar.js', de: "catch (_e) { Object.assign(f, { paso: 'duda'", a: "catch (_e) { Object.assign(f, { paso: 'cola'", cae: 'SCRUM-2198ar V6' },
  { fichero: 'public/dashboard/js/cuotasPorFacturar.js', de: 'if (ya) { salio(f, ya, true); return true; }', a: '', cae: 'SCRUM-2198ar V7' },
  { fichero: 'public/dashboard/js/cuotasPorFacturar.js', de: 'return !DE_LA_EMPRESA.includes(err.code) && err.status < 500;', a: 'return true;', cae: 'SCRUM-2198ar V7' },
  { fichero: 'public/dashboard/js/cuotasPorFacturar.js', de: 'elegidas.delete(f.id); // intentada', a: '// intentada', cae: 'SCRUM-2198ar V7' },
  { fichero: 'public/dashboard/js/cuotasPorFacturar.js', de: 'if (marcado) elegidas.delete(c.id);', a: '', cae: 'SCRUM-2198ar V8' },
  { fichero: 'public/dashboard/js/cuotasPorFacturar.js', de: 'if (queda !== closedAs) throw', a: 'if (false) throw', cae: 'SCRUM-2198ar V8' },
  { fichero: 'public/dashboard/js/cuotasPorFacturar.js', de: 'if (repaso) { repaso.parar(); return repaso.nodo; }', a: '', cae: 'SCRUM-2198ar V5' },
];

const V1 = '2026-12-01T10:00:00.000Z';
const cuota = (id, name, extra = {}) => ({
  id, name, customerId: 5, customerName: 'Los Olivos', city: 'Getafe', contractRef: null, estado: 'toca', state: extra.estado || 'toca', periodStart: '2026-01-01', periodEnd: '2026-12-31',
  dueOn: '2025-12-25', alsoDue: 0, amount: { base: '100.00', vat: '21.00', total: '121.00' }, updatedAt: V1, ...extra,
});
const OPCIONES = { estado: [
  ['toca', 3],
  ['falta_algo', 1],
  ['esperando_revision', 1],
  ['aun_no', 1],
].map(([valor, n]) => ({ valor, nombre: valor, n })), clientes: [], poblaciones: [] };
const TRES = () => [cuota(1, 'Tienda'), cuota(2, 'Nave', { amount: { base: '50.10', vat: '10.52', total: '60.62' } }), cuota(3, 'Portal')];
const PERIODO = { periodStart: '2026-01-01', periodEnd: '2026-12-31' };
const ficha = (state, invoice = null, extra = {}) => ({ today: HOY, blockedBy: null, amount: { base: '100.00', vat: '21.00', total: '121.00', currency: 'EUR' }, updatedAt: V1, periods: [{ ...PERIODO, state, dueOn: null, sortOn: null, invoice }], ...extra });
const sale = (id) => ({ status: 201, cuerpo: { ok: true, factura: { id: 900 + id, number: `F26000${id}`, total: '121.00', currency: 'EUR' }, veriFactu: false } });
const no = (error, details, status = 409) => ({ status, cuerpo: { error, ...(details && { details }) } });
const corte = () => { throw new TypeError('Failed to fetch'); };

/** `emitir(id, veces)`, `periodos(id)` y `cerrar(id, cuerpo)` contestan; `lista()` da las cuotas. */
async function abrir({ lista = TRES, emitir = sale, periodos = () => ficha('toca'), cerrar, blockedBy = null, ...o } = {}) {
  const veces = {};
  const p = await montar((cual, _que, cuerpo) => {
    if (cual === 'GET /cuotas') { const cuotas = lista(); return { hoy: HOY, porPagina: 200, total: cuotas.length, blockedBy, currency: 'EUR', cuotas, opciones: OPCIONES }; }
    const [, metodo, id, que] = /^(\w+) \/instalaciones\/(\d+)\/cuota\/(\w+)$/.exec(cual) || [];
    if (que === 'facturar') { veces[id] = (veces[id] || 0) + 1; if (veces[id] > 4) return no('repite_sola'); return emitir(Number(id), veces[id]); }
    if (que === 'periodos') return metodo === 'GET' ? periodos(Number(id)) : cerrar(Number(id), cuerpo);
    return undefined;
  }, { hash: '#mantenimientos?pestana=cuotas', ...o });
  // El banco no sabe si un nodo sigue en la página, y de eso depende parar al salir: aquí se dice subiendo por sus padres.
  const pagina = p.nodos()[0];
  const enPagina = (n) => { for (let x = n; x; x = x._padre) if (x === pagina || x === p.ctx.document.body) return true; return false; };
  const conSitio = (n) => { if (!('isConnected' in n)) Object.defineProperty(n, 'isConnected', { get: () => enPagina(n) }); return n; };
  p.nodos().forEach(conSitio);
  const crear = p.ctx.document.createElement;
  p.ctx.document.createElement = (tag) => conSitio(crear(tag));
  const ir = async (estado) => { p.ctx.history.state = estado; for (const fn of p.ctx._oyentes.popstate || []) fn({ state: estado }); await respirar(); };
  const marcar = async (n) => { n.checked = !n.checked; n.disparar('change'); await new Promise((r) => setImmediate(r)); };
  return {
    ...p, pagina, ir,
    elegir: async (...ns) => { for (const n of ns) await marcar(p.los('elegir')[n]); },
    todas: () => marcar(p.cual('todas')),
    emitidas: () => p.mandado.filter(([c]) => c.startsWith('POST')).map(([c]) => Number(/instalaciones\/(\d+)/.exec(c)[1])),
    filas: () => p.nodos().filter((n) => n.tagName === 'TR' && /mant-tr( |$)/.test(n.className)).map((n) => plano(n)),
    clase: (c) => p.nodos().filter((n) => new RegExp(`(^| )${c}( |$)`).test(n.className || '')),
  };
}
const alRepaso = async (p) => { await p.todas(); await p.pulsar(p.cual('repasar')); };

test('SCRUM-2198ar V1 · la lista dice periodo, estado e importe, y solo se puede elegir lo que toca', async () => {
  const p = await abrir({ lista: () => [
    cuota(1, 'Tienda', { alsoDue: 2 }), cuota(2, 'Oficina', { estado: 'esperando_revision', dueOn: null }), cuota(3, 'Clínica', { estado: 'aun_no', dueOn: '2027-02-22' }),
    cuota(4, 'Garaje', { estado: 'falta_algo', state: 'falta_primer_dia', periodStart: null, periodEnd: null, dueOn: null }),
  ] });
  const [tienda, oficina, clinica, garaje] = p.filas();
  assert.match(tienda, /Tienda.*Los Olivos.*01\/01\/2026 al 01\/01\/2027.*Hace 12 meses · \+2 periodos.*121,00/);
  assert.match(oficina, /Falta la revisión/);
  assert.match(clinica, /Desde el 22\/02\/2027/);
  assert.match(garaje, /Falta desde cuándo se cobra/);
  assert.equal(p.los('elegir').length, 1);
  assert.equal(p.los('marcar').length, 2, 'sin periodo, o si aún no toca, no hay nada que marcar');
  assert.equal(p.mandado.length, 0, 'abrirla no manda nada');
});

test('SCRUM-2198ar V2 · lo elegido suma, aguanta un filtro y se pone al día con lo que llega; al volver a entrar no queda nada', async () => {
  let ahora = TRES();
  const p = await abrir({ lista: () => ahora });
  await p.todas();
  const barra = () => plano(p.clase('cuotas-barra')[0]);
  assert.match(barra(), /3 elegidas.*302,62/);
  ahora = [cuota(1, 'Tienda', { amount: { base: '200.00', vat: '42.00', total: '242.00' } })];
  await p.escribir(p.nodos().find((n) => n.id === 'mant-buscar'), 'tien');
  await p.pasarEspera();
  assert.match(p.ultima(), /q=tien/);
  assert.match(barra(), /3 elegidas.*423,62/, 'siguen las tres, y la que se ve con su importe de ahora');
  ahora = [cuota(1, 'Tienda', { estado: 'esperando_revision' })];
  await p.escribir(p.nodos().find((n) => n.id === 'mant-buscar'), 'tiend');
  await p.pasarEspera();
  assert.match(barra(), /2 elegidas/, 'la que ya no toca deja de estar elegida');
  p.ctx.window.renderMantenimientosView(p.pagina);
  await respirar();
  assert.deepEqual([p.clase('cuotas-barra').length, p.los('repasar').length], [1, 0]);
  assert.equal(p.mandado.length, 0);
});

test('SCRUM-2198ar V3 · 🔴 si la empresa no puede facturar se dice arriba, se puede repasar, y el botón de emitir está apagado', async () => {
  for (const [codigo, frase] of [['facturacion_no_disponible', /todavía no se pueden generar facturas/], ['sii_no_consta', /libros de IVA por el SII/]]) {
    const p = await abrir({ blockedBy: codigo });
    assert.match(p.texto(), frase);
    await alRepaso(p);
    assert.match(p.texto(), frase, 'y en el repaso');
    assert.equal(p.cual('emitir').disabled, true);
    assert.equal(p.mandado.length, 0);
  }
});

test('SCRUM-2198ar V4 · 🔴 una factura por instalación, en serie, con lo que se veía; y nada antes de pulsar', async () => {
  let dentro = 0;
  let aLaVez = 0;
  const p = await abrir({ emitir: (id) => ({ then: undefined, ...sale(id) }) });
  const pedir = p.ctx.fetch;
  p.ctx.fetch = async (u, o) => {
    if (!/facturar$/.test(String(u))) return pedir(u, o);
    aLaVez = Math.max(aLaVez, ++dentro);
    await new Promise((r) => setTimeout(r, 5));
    try { return await pedir(u, o); } finally { dentro -= 1; }
  };
  await alRepaso(p);
  assert.match(p.texto(), /Sin IVA.*250,10.*IVA.*52,52.*Total.*302,62/);
  assert.equal(p.mandado.length, 0, 'repasar no emite');
  assert.match(plano(p.cual('emitir')), /Emitir 3 facturas/);
  await p.pulsar(p.los('quitar')[2]);
  p.cual('emitir').click();
  const b = p.cual('emitir'); if (b) b.click(); // el doble clic
  await new Promise((r) => setTimeout(r, 150));
  assert.deepEqual([p.emitidas(), aLaVez], [[1, 2], 1]);
  assert.deepEqual(p.mandado[1], ['POST /admin/maintenance/instalaciones/2/cuota/facturar', { ...PERIODO, total: '60.62', updatedAt: V1 }]);
  assert.match(p.texto(), /2 emitidas.*F260001.*F260002/);
  await p.pulsar(p.cual('ver-factura'));
  assert.equal(p.abiertas.at(-1)[0], 'invoice-detail');
});

test('SCRUM-2198ar V5 · 🔴 «Parar», salir o volver «atrás» dejan acabar la que va y no empiezan otra', async () => {
  for (const como of ['parar', 'salir', 'atras y adelante']) {
    let soltar;
    const p = await abrir();
    const pedir = p.ctx.fetch;
    p.ctx.fetch = async (u, o) => { if (/facturar$/.test(String(u))) await new Promise((r) => { soltar = r; }); return pedir(u, o); };
    await alRepaso(p);
    const repaso = p.clase('cuotas-repaso')[0];
    await p.pulsar(p.cual('emitir'));
    assert.match(p.texto(), /Emitiendo la 1 de 3/);
    if (como === 'parar') await p.pulsar(p.cual('parar'));
    else {
      const estado = p.ctx.history.state;
      assert.equal(estado.repaso, true, 'CIEGO');
      await p.ir(null);
      assert.equal(repaso.isConnected, false, 'CIEGO: sigue en pantalla');
      // Vuelve a estar en pantalla antes de que conteste: aun así no sigue sola.
      if (como !== 'salir') { await p.ir(estado); assert.equal(repaso.isConnected, true, 'es la misma, con lo que llevaba'); }
    }
    soltar();
    await new Promise((r) => setTimeout(r, 60));
    assert.deepEqual(p.emitidas(), [1], como);
    if (como === 'salir') assert.match(p.avisos.join(' '), /Quedan 2 sin emitir/);
    if (como === 'parar') {
      assert.match(p.texto(), /1 emitida · 2 sin emitir/);
      p.ctx.fetch = pedir;
      await p.pulsar(p.cual('seguir'));
      assert.deepEqual(p.emitidas(), [1, 2, 3], 'las que faltan, y no la que ya salió');
    }
  }
});

test('SCRUM-2198ar V6 · 🔴 si no se sabe si salió, se mira su periodo, la serie se para y NO se repite sola', async () => {
  // Salió, y se perdió la respuesta.
  const a = await abrir({ emitir: (id) => (id === 1 ? corte() : sale(id)), periodos: () => ficha('facturado', { id: 77, number: 'F260077' }) });
  await alRepaso(a);
  await a.pulsar(a.cual('emitir'));
  assert.deepEqual(a.emitidas(), [1]);
  assert.match(a.texto(), /1 emitida · 2 sin emitir.*F260077/);

  // No consta: se ofrece repetir, y solo si se pulsa. Un 500 sin explicación es lo mismo.
  for (const fallo of [corte, () => no('internal_error', null, 500)]) {
    const b = await abrir({ emitir: (id, v) => (id === 1 && v === 1 ? fallo() : sale(id)) });
    await alRepaso(b);
    await b.pulsar(b.cual('emitir'));
    assert.deepEqual(b.emitidas(), [1]);
    assert.match(b.texto(), /1 sin saber si ha salido · 2 sin emitir.*No consta que haya salido/);
    await b.pulsar(b.cual('repetir'));
    assert.deepEqual(b.emitidas(), [1, 1], 'solo esa, y porque se ha pulsado');
    assert.match(b.texto(), /1 emitida · 2 sin emitir/);
  }

  // Ni siquiera se puede mirar: no se ofrece repetir, sino mirar.
  let hayRed = false;
  const c = await abrir({ emitir: corte, periodos: () => (hayRed ? ficha('toca') : corte()) });
  await alRepaso(c);
  await c.pulsar(c.cual('emitir'));
  assert.match(c.texto(), /No se sabe si ha salido/);
  assert.equal(c.los('repetir').length, 0);
  hayRed = true;
  await c.pulsar(c.cual('mirar'));
  assert.equal(c.los('repetir').length, 1);
  assert.deepEqual(c.emitidas(), [1]);
});

test('SCRUM-2198ar V7 · lo que una tenga no para a las demás; lo de la empresa sí; y lo intentado no se queda elegido', async () => {
  const p = await abrir({ emitir: (id) => [no('periodo_ya_facturado', { invoice: { id: 44, number: 'F260044' } }), no('cuota_cambiada'), sale(3)][id - 1] });
  await alRepaso(p);
  await p.pulsar(p.cual('emitir'));
  assert.deepEqual(p.emitidas(), [1, 2, 3]);
  assert.match(p.texto(), /2 emitidas · 1 no emitida.*Ya estaba facturada.*F260044.*La cuota ha cambiado mientras la mirabas/);
  assert.equal(p.los('repetir').length, 0);
  await p.pulsar(p.cual('volver'));
  assert.equal(p.los('repasar').length, 0, 'ninguna sigue elegida');

  for (const respuesta of [no('sii_declarado'), { status: 503, cuerpo: { error: 'serie_ocupada', message: 'Hay otra factura en marcha.' } }]) {
    const q = await abrir({ emitir: () => respuesta });
    await alRepaso(q);
    await q.pulsar(q.cual('emitir'));
    assert.deepEqual(q.emitidas(), [1]);
    assert.match(q.texto(), respuesta.status === 503 ? /Hay otra factura en marcha/ : /libros de IVA por el SII/);
    assert.equal(q.los('repetir').length, respuesta.status === 503 ? 1 : 0);
  }
});

test('SCRUM-2198ar V8 · marcar una como facturada fuera se queda en su sitio, sin recargar, y se deshace', async () => {
  let estado = 'toca';
  const p = await abrir({ cerrar: (_id, { closedAs }) => { estado = closedAs || 'toca'; return ficha(estado); }, periodos: () => ficha(estado) });
  await p.elegir(0, 1);
  const pedidas = p.pedidas.length;
  await p.pulsar(p.los('marcar')[0]);
  await p.pulsar(p.cual('fuera'));
  assert.deepEqual(p.mandado.at(-1), ['PUT /admin/maintenance/instalaciones/1/cuota/periodos', { ...PERIODO, closedAs: 'fuera_de_yaqu' }]);
  assert.match(p.filas()[0], /Ya facturado fuera de YaQu/);
  assert.match(plano(p.clase('cuotas-barra')[0]), /1 elegida/);
  await p.pulsar(p.cual('deshacer'));
  assert.equal(p.mandado.at(-1)[1].closedAs, null);
  assert.match(p.filas()[0], /Por facturar/);
  assert.equal(p.pedidas.length, pedidas + 2, 'la lista no se vuelve a pedir');

  // Se corta: se mira cómo ha quedado, y si no se guardó no se dice que sí.
  const q = await abrir({ cerrar: corte, periodos: () => ficha('toca') });
  await q.pulsar(q.los('marcar')[0]);
  await q.pulsar(q.cual('no-se-cobra'));
  assert.equal(q.avisos.length, 1);
  assert.match(q.filas()[0], /Por facturar/);
  assert.equal(q.los('deshacer').length, 0);
  assert.equal(q.emitidas().length, 0);
});
