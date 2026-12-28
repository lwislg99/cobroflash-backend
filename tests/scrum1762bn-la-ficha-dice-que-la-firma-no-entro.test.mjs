// tests/scrum1762bn-la-ficha-dice-que-la-firma-no-entro.test.mjs — SCRUM-1762bn
//
// A · Una firma hecha sin red y RECHAZADA al subir: la ficha abierta seguía diciendo «La firma está guardada solo en este móvil»
//     en los partes sin lista y en los albaranes. Ahora dice que hay que volver a firmar, y a la vista.
// B · La firma entra y el cambio no: lo que no se guardó se dice arriba, y se trae a la vista una vez.
// Las fichas, la cola, `api.js` y el almacén son los reales; la red, el pad del parte y el foco, dobles.
// Lo que NO mide: el sitio exacto en un navegador (medido a 390 y 1280, en `docs/master/SCRUM-1762.md`).
import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { createRequire } from 'node:module';
import { montarAlmacen, porQueEstariaCiego } from './_banco-almacen-local.mjs';
import { firmaDePrueba } from './_imagenes-de-prueba.mjs';
import { todos } from './_banco-vistas.mjs';
import { hastaQue, esperar } from './_hasta-que.mjs';

const RAIZ = path.resolve(import.meta.dirname, '..');
const dom = createRequire(import.meta.url)('../dist/modules/jobs/domain/albaranFirmante.js');
export const MUTACIONES_QUE_ME_TUMBAN = [
  { fichero: 'public/dashboard/js/parteDetailView.js', de: "if (seccionDeFirmas && tiposQueEspera.length && typeof window.alRechazarseFirmas", a: "if (seccionDeFirmas && parte.checklist && tiposQueEspera.length && typeof window.alRechazarseFirmas", cae: 'A · el cliente firmó' },
  { fichero: 'public/dashboard/js/parteDetailView.js', de: "if (aviso && aviso.scrollIntoView) aviso.scrollIntoView({ block: 'center' });\n      });", a: '});', cae: 'A · el técnico firmó' },
  { fichero: 'public/dashboard/js/parteDetailView.js', de: 'if (laRechazo && seEstaEscribiendo()) return;', a: '', cae: 'A · mientras se escribe' },
  { fichero: 'public/dashboard/js/parteDetailView.js', de: "document.activeElement.addEventListener('blur'", a: "document.activeElement.addEventListener('nunca'", cae: 'A · mientras se escribe' },
  { fichero: 'public/dashboard/js/parteDetailView.js', de: 'if (n.enLugarDe) n.parentNode', a: 'if (false) n.parentNode', cae: 'A · mientras se escribe' },
  { fichero: 'public/dashboard/js/parteDetailView.js', de: 'Array.isArray(leidos.rechazos)) return;\n      parte.hayQueReleer = true;', a: 'Array.isArray(leidos.rechazos)) return;', cae: 'A · mientras se escribe' },
  { fichero: 'public/dashboard/js/parteDetailView.js', de: 'await enOrdenDelParte(parte, ponerseAlDia);\n        await decirElRechazoAqui();', a: 'await enOrdenDelParte(parte, ponerseAlDia);', cae: 'A · si no se puede leer' },
  { fichero: 'public/dashboard/js/parteDetailView.js', de: 'if (sigueEnPantalla()) await ponerseAlDia();\n        await decirElRechazoAqui();\n        ensenarElRechazo();', a: 'if (sigueEnPantalla()) await ponerseAlDia();', cae: 'A · con el recuadro abierto' },
  { fichero: 'public/dashboard/js/parteDetailView.js', de: 'if (guardadas[quien] || !leidos', a: 'if (!leidos', cae: 'A · dos firmas' },
  { fichero: 'public/dashboard/js/parteDetailView.js', de: '|| !leidos.rechazos.some(function (x) { return x && x.clave === clave; })) return;', a: ') return;', cae: 'A · la otra firma subió' },
  { fichero: 'public/dashboard/js/parteDetailView.js', de: 'if (escrito.yaNoSube && !yaSeDijo)', a: 'if (false)', cae: 'B · la firma entra' },
  { fichero: 'public/dashboard/js/parteDetailView.js', de: 'if (escrito.yaNoSube && !yaSeDijo)', a: 'if (escrito.yaNoSube)', cae: 'B · una vez' },
  { fichero: 'public/dashboard/js/parteDetailView.js', de: '        o.sinSubirPorEnsenar = false;\n', a: '', cae: 'B · una vez' },
  { fichero: 'public/dashboard/js/parteDetailView.js', de: '      if (hayPadDeFirmaAbierto()) return;\n      if (!seEstaEscribiendo())', a: '      if (!seEstaEscribiendo())', cae: 'B · con el recuadro abierto' },
  { fichero: 'public/dashboard/js/parteDetailView.js', de: '      await pintarLoGuardadoAqui();\n      ensenarLoQueNoSubio();', a: '      await pintarLoGuardadoAqui();', cae: 'B · con el recuadro abierto' },
  { fichero: 'public/dashboard/js/albaranDetailView.js', de: "if (typeof window.alRechazarseFirmas === 'function') oyentes", a: 'if (false) oyentes', cae: 'A · el albarán' },
  { fichero: 'public/dashboard/js/albaranDetailView.js', de: '      await refrescar();\n      ensenarElRechazo();', a: '      await refrescar();', cae: 'A · el albarán' },
  { fichero: 'public/dashboard/js/albaranDetailView.js', de: '          ensenarElRechazo();\n', a: '', cae: 'A · el albarán con el recuadro' },
  { fichero: 'public/dashboard/js/albaranDetailView.js', de: 'const dejar = () => oyentes.forEach((soltar) => soltar());', a: 'const dejar = () => oyentes[0]();', cae: 'A · un albarán que ya no se ve' },
];

const ID = 7;
const SELECTOR = { cliente: '[data-parte-firmar]', tecnico: '[data-parte-firmar-tecnico]' };

/** YaQu con un parte y un albarán, los dos con el número 7. La firma vale si se hizo sobre la huella que hay. */
function montar() {
  const e = { conRed: true, sinLeer: false, huella: 'h0', notas: null, cliente: false, tecnico: false, rechaza: null, lecturas: 0 };
  const parte = () => ({
    id: ID, numero: 'PT-7', clienteNombre: 'Cliente', fecha: '2026-12-28T08:00:00.000Z', obra: 'Garaje', referencia: null, entrada: null, salida: null,
    desplazamientos: null, kilometros: null, tecnicos: [], tipo: 'reparacion_asistencia', notas: e.notas, estado: e.cliente || e.tecnico ? 'firmado' : 'borrador', huella: e.huella,
    lineas: [{ id: 'l1', bloque: 'materiales', unds: 2, descripcion: 'Cable' }], firmoElCliente: e.cliente, firmoElTecnico: e.tecnico,
    puedeEditarContenido: { ok: !(e.cliente || e.tecnico), motivo: null }, puedeEditarPrecios: { ok: true, motivo: null },
  });
  const albaran = () => ({
    id: ID, numero: 'ALB-7', estado: 'emitido', fecha: '2026-12-28T08:00:00.000Z', lugarEntrega: 'C/ Mayor 3', lineas: [{ concepto: 'Cable', cantidad: 1, unidad: 'ud' }],
    customer: { name: 'Cliente' }, job: { id: 3, titulo: 'Garaje', direccion: 'C/ Mayor 3' }, estadoFacturacion: 'sin_facturar', modoValoracion: 'SIN_VALORAR', pendientes: [], enviadoParaFirma: false,
  });
  const da = (status, data) => ({ ok: status < 300, status, statusText: String(status), headers: { get: () => 'application/json' }, json: async () => data, blob: async () => ({}), text: async () => JSON.stringify(data) });
  e.fetch = async (url, o = {}) => {
    const u = String(url); const metodo = o.method || 'GET';
    if (!e.conRed) throw new TypeError('Failed to fetch');
    const otra = e.alPedir && e.alPedir(u, metodo, da);
    if (otra) return otra;
    if (metodo === 'GET') {
      if (/\/admin\/partes\/7$/.test(u)) { e.lecturas += 1; if (e.sinLeer) throw new TypeError('Failed to fetch'); return da(200, parte()); }
      if (/\/admin\/albaranes\/7$/.test(u)) { e.lecturas += 1; return da(200, albaran()); }
      return da(200, /fotos/.test(u) ? [] : {});
    }
    const b = o.body ? JSON.parse(o.body) : {};
    if (/firmar(-tecnico)?$/.test(u)) {
      if (e.rechaza) return da(e.rechaza[0], { error: e.rechaza[1] });
      if (/partes/.test(u) && b.huella !== e.huella) return da(409, { error: 'parte_cambiado' });
      e[/tecnico$/.test(u) ? 'tecnico' : 'cliente'] = true;
      return da(200, { id: ID, estado: 'firmado' });
    }
    return metodo === 'PATCH' && (e.cliente || e.tecnico) ? da(409, { error: 'parte_locked' }) : da(200, {});
  };
  e.navigator = { userAgent: 'banco', language: 'es-ES', onLine: true, serviceWorker: { register: async () => ({}) } };
  const b = montarAlmacen(RAIZ, { dashboard: { red: e } });
  assert.equal(porQueEstariaCiego(b, RAIZ), null);
  const vistas = []; // lo que se ha traído a la vista
  const crear = b.ctx.document.createElement.bind(b.ctx.document);
  b.ctx.document.createElement = (t) => { const n = crear(t); n.scrollIntoView = () => vistas.push(n); return n; };
  b.ctx.confirm = () => true;
  Object.assign(b.ctx, { appAlbaranRotulos: dom.ALBARAN_ROTULOS, appAlbaranAyudas: dom.ALBARAN_AYUDAS, appAlbaranFirmanteOpciones: dom.firmanteCalidadOpciones() });
  b.ctx.setInterval = () => 1;
  const c = b.mk('div');
  c.contains = (n) => todos(c).includes(n);
  b.ctx.document.body.appendChild(c);
  const pads = [];
  let recuadro = null;
  const m = {
    e, b, c, pads, vistas,
    ve: (s) => c.querySelector(s),
    dice: () => (c.querySelector('[data-parte-firma-rechazada]') || {}).textContent || null,
    guardada: (q) => !!c.querySelector(`[data-parte-firma-guardada="${q}"]`),
    traidas: (a) => vistas.filter((n) => n.getAttribute(a) !== null).length,
    abrir: async () => { await b.ctx.renderParteDetailView(c, ID, { abrirPad: (p) => pads.push(p) }); await esperar(30); },
    abrirRecuadro() { recuadro = crear('p'); recuadro.setAttribute('data-sp-aviso', ''); b.ctx.document.body.appendChild(recuadro); },
    cerrarRecuadro: async () => { if (recuadro) recuadro.remove(); recuadro = null; pads.at(-1).onClose({ confirmada: false }); await esperar(60); },
    async firmarSinRed(quien) {
      e.conRed = false;
      const antes = pads.length;
      c.querySelector(SELECTOR[quien]).click();
      await hastaQue(() => pads.length > antes);
      m.abrirRecuadro();
      await assert.rejects(pads.at(-1).onConfirm(firmaDePrueba(quien), { firmadoPorNombre: quien, firmadoPorCalidad: 'el_propio_cliente' }));
    },
    async escribirNota(texto) {
      e.conRed = false;
      const n = c.querySelector('[data-parte-campo="notas"]');
      n.value = texto; n.disparar('input'); n.disparar('change');
      await esperar(30);
    },
    async vuelveLaRed() { e.conRed = true; const r = await b.ctx.drenarAlAbrir(); await esperar(80); return r; },
  };
  return m;
}

async function firmaYSeRechaza(quien) {
  const m = montar();
  await m.abrir();
  await m.firmarSinRed(quien);
  await m.cerrarRecuadro();
  assert.equal(m.guardada(quien), true, 'SUELO: dice que está guardada en este móvil');
  Object.assign(m.e, { huella: 'h1', notas: 'La nota ha entrado antes' });
  const r = await m.vuelveLaRed();
  assert.deepEqual(Array.from(r.rechazadas, (x) => x.codigo), ['parte_cambiado'], 'SUELO: YaQu la ha rechazado');
  assert.equal(m.guardada(quien), false, '🔴 sigue diciendo que la firma está guardada en este móvil');
  assert.equal(m.dice(), m.b.ctx.PARTE_TEXTOS.firmaRechazada);
  assert.equal(m.traidas('data-parte-firma-rechazada'), 1, 'y a la vista');
  assert.ok(m.ve(SELECTOR[quien]), 'se puede volver a firmar');
}
test('1762bn A · el cliente firmó sin red y se rechaza: la ficha abierta lo dice', () => firmaYSeRechaza('cliente'));
test('1762bn A · el técnico firmó sin red y se rechaza: la ficha abierta lo dice', () => firmaYSeRechaza('tecnico'));

test('1762bn A · con el recuadro abierto no se toca nada debajo: se dice al cerrarlo', async () => {
  const m = montar();
  await m.abrir();
  await m.firmarSinRed('cliente');
  const firmas = m.ve('[data-parte-firmas]');
  m.e.huella = 'h1';
  await m.vuelveLaRed();
  assert.equal(m.ve('[data-parte-firmas]'), firmas, 'no se ha repintado la ficha');
  assert.equal(m.dice(), null, 'ni se ha puesto nada debajo del recuadro');
  assert.equal(m.vistas.length, 0, 'ni se ha movido la página');
  await m.cerrarRecuadro();
  assert.equal(m.dice(), m.b.ctx.PARTE_TEXTOS.firmaRechazada);
  assert.equal(m.traidas('data-parte-firma-rechazada'), 1);
});

test('1762bn A · mientras se escribe no se quita la casilla ni se mueve la página; al salir, a la vista', async () => {
  const m = montar();
  await m.abrir();
  await m.firmarSinRed('cliente');
  await m.cerrarRecuadro();
  const casilla = m.ve('[data-parte-campo="notas"]');
  const falta = () => !!m.ve('[data-parte-caja-firma="cliente"] [data-parte-falta-firma]');
  assert.equal(falta(), false, 'SUELO: con la firma guardada no se dice que falta');
  m.b.ctx.document.activeElement = casilla;
  casilla.value = 'A medio escrib';
  m.e.huella = 'h1';
  await m.vuelveLaRed();
  assert.equal(m.ve('[data-parte-campo="notas"]'), casilla, '🔴 se ha quitado la casilla de debajo');
  assert.equal(casilla.value, 'A medio escrib');
  assert.equal(m.dice(), m.b.ctx.PARTE_TEXTOS.firmaRechazada, 'se dice igual');
  assert.equal(m.guardada('cliente'), false);
  assert.equal(falta(), true, 'y vuelve a faltar');
  assert.equal(m.vistas.length, 0, 'sin mover la página');
  m.b.ctx.document.activeElement = null;
  casilla.disparar('blur');
  await esperar(400);
  assert.equal(m.traidas('data-parte-firma-rechazada'), 1, 'al salir de la casilla, a la vista');
  const antes = m.e.lecturas;
  m.ve(SELECTOR.cliente).click();
  await hastaQue(() => m.pads.length === 2);
  assert.equal(m.e.lecturas, antes + 1, 'y al volver a firmar se lee antes lo que hay en YaQu');
});

test('1762bn A · si no se puede leer el parte, la ficha tampoco se queda diciendo que está guardada', async () => {
  const m = montar();
  await m.abrir();
  await m.firmarSinRed('cliente');
  await m.cerrarRecuadro();
  Object.assign(m.e, { huella: 'h1', sinLeer: true });
  await m.vuelveLaRed();
  assert.equal(m.guardada('cliente'), false);
  assert.equal(m.dice(), m.b.ctx.PARTE_TEXTOS.firmaRechazada);
  assert.ok(m.ve('[data-parte-campo="notas"]'), 'y la ficha sigue puesta');
});

test('1762bn A · dos firmas: se rechaza una y la otra sigue esperando, y de cada una se dice lo suyo', async () => {
  const m = montar();
  await m.abrir();
  await m.firmarSinRed('tecnico');
  await m.cerrarRecuadro();
  await m.firmarSinRed('cliente');
  await m.cerrarRecuadro();
  // A la del cliente ya se le dijo que no una vez: la que espera ahora es otra.
  const [suya] = (await m.b.ctx.leerFirmasPendientes()).firmas.filter((f) => f.firmadoPorNombre === 'cliente');
  await m.b.ctx.guardarRechazoDeFirma({ clave: suya.claveIdempotencia, codigo: 'parte_cambiado' });
  Object.assign(m.e, { sinLeer: true });
  m.e.alPedir = (u) => { if (/firmar$/.test(u)) throw new TypeError('Failed to fetch'); };
  m.e.huella = 'h1';
  await m.vuelveLaRed();
  assert.equal(m.guardada('tecnico'), false);
  assert.equal(m.guardada('cliente'), true, '🔴 la del cliente sigue en este móvil');
});

test('1762bn A · la otra firma subió y no se puede leer: de esa no se dice que falta', async () => {
  const m = montar();
  await m.abrir();
  await m.firmarSinRed('tecnico');
  await m.cerrarRecuadro();
  await m.firmarSinRed('cliente');
  await m.cerrarRecuadro();
  Object.assign(m.e, { sinLeer: true });
  m.e.alPedir = (u, _m, da) => (/firmar-tecnico$/.test(u) ? da(409, { error: 'parte_cambiado' }) : null);
  await m.vuelveLaRed();
  assert.equal(m.e.cliente, true, 'SUELO: la del cliente ha entrado');
  assert.equal(m.guardada('tecnico'), false, 'SUELO: la del técnico no');
  assert.equal(!!m.ve('[data-parte-caja-firma="cliente"] [data-parte-falta-firma]'), false, '🔴 dice que falta una firma que está puesta');
});

test('1762bn A · ya firmado por otro: la ficha enseña la firma de YaQu y no pide repetirla', async () => {
  const m = montar();
  await m.abrir();
  await m.firmarSinRed('cliente');
  await m.cerrarRecuadro();
  Object.assign(m.e, { cliente: true, rechaza: [409, 'parte_locked'] });
  await m.vuelveLaRed();
  assert.ok(m.ve('[data-parte-firmar-hecha]'));
  assert.equal(m.dice(), null);
  assert.equal(m.guardada('cliente'), false);
});

test('1762bn A · un 404 no es definitivo: la firma sigue en la cola y la ficha lo dice', async () => {
  const m = montar();
  await m.abrir();
  await m.firmarSinRed('cliente');
  await m.cerrarRecuadro();
  m.e.rechaza = [404, 'not_found'];
  await m.vuelveLaRed();
  assert.equal((await m.b.ctx.leerFirmasPendientes()).firmas.length, 1);
  assert.equal(m.guardada('cliente'), true);
  assert.equal(m.dice(), null);
});

const FUERA = 'Escrito sin red';
/** Firma con una nota sin subir y la firma entra antes. */
async function entraLaFirmaYNoLaNota() {
  const m = montar();
  await m.abrir();
  await m.escribirNota(FUERA);
  await m.firmarSinRed('cliente');
  await m.cerrarRecuadro();
  await m.vuelveLaRed();
  assert.equal(m.e.cliente, true, 'SUELO: la firma ha entrado');
  assert.match(m.ve('[data-parte-sin-subir]').innerHTML, /Escrito sin red/, 'SUELO: lo escrito está en la ficha');
  return m;
}
test('1762bn B · la firma entra y la nota no: el aviso se trae a la vista, con lo escrito', async () => {
  const m = await entraLaFirmaYNoLaNota();
  assert.equal(m.traidas('data-parte-sin-subir'), 1);
});
test('1762bn B · una vez: al repintarse o volver a entrar ya no se mueve la página', async () => {
  const m = await entraLaFirmaYNoLaNota();
  await m.firmarSinRed('tecnico');
  await m.cerrarRecuadro();
  await m.vuelveLaRed();
  assert.equal(m.e.tecnico, true, 'SUELO: se ha repintado con la otra firma');
  await m.abrir();
  assert.ok(m.ve('[data-parte-sin-subir]'), 'el aviso sigue puesto');
  assert.equal(m.traidas('data-parte-sin-subir'), 1);
});
test('1762bn B · con el recuadro abierto la página no se mueve; al cerrarlo, a la vista', async () => {
  const m = montar();
  await m.abrir();
  await m.escribirNota(FUERA);
  Object.assign(m.e, { cliente: true, conRed: true });
  // El recuadro del técnico se abre mientras la ficha se está leyendo.
  let abierto = false;
  m.e.alPedir = (u, metodo) => { if (!abierto && metodo === 'GET' && /\/admin\/partes\/7$/.test(u)) { abierto = true; m.abrirRecuadro(); } };
  await m.abrir();
  assert.ok(abierto && m.ve('[data-parte-sin-subir]'), 'SUELO: el aviso está puesto con el recuadro delante');
  assert.equal(m.traidas('data-parte-sin-subir'), 0, '🔴 la página se ha movido con el recuadro abierto');
  m.b.ctx.document.body.querySelector('[data-sp-aviso]').remove();
  m.ve(SELECTOR.tecnico).click();
  await hastaQue(() => m.pads.length === 1);
  await m.cerrarRecuadro();
  assert.equal(m.traidas('data-parte-sin-subir'), 1);
});

/** El albarán 7 abierto, con su firma en la cola. */
async function albaranConFirmaGuardada() {
  const m = montar();
  const { alRechazarseFirmas } = m.b.ctx;
  m.escuchan = 0;
  m.b.ctx.alRechazarseFirmas = (fn) => { m.escuchan += 1; const soltar = alRechazarseFirmas(fn); return () => { m.escuchan -= 1; soltar(); }; };
  await m.b.ctx.encolarFirma(ID, { signatureData: firmaDePrueba('cliente'), firmadoPorNombre: 'Ana', firmadoPorCalidad: 'el_propio_cliente' }, 'albaran');
  await m.b.ctx.renderAlbaranDetailView(m.c, ID);
  await esperar(50);
  assert.ok(m.ve('[data-firma-guardada-aqui]'), 'SUELO: el albarán dice que la firma está guardada en este móvil');
  return m;
}
test('1762bn A · el albarán también lo dice con la ficha abierta, y a la vista', async () => {
  const m = await albaranConFirmaGuardada();
  m.e.rechaza = [400, 'firma_invalida'];
  await m.vuelveLaRed();
  assert.equal(!!m.ve('[data-firma-guardada-aqui]'), false, '🔴 sigue diciendo que la firma está guardada en este móvil');
  const aviso = m.ve('[data-firma-rechazada]');
  assert.equal(aviso && aviso.textContent, m.b.ctx.TEXTO_FIRMA_RECHAZADA_ALBARAN);
  assert.equal(m.vistas.filter((n) => n === aviso).length, 1);
});
test('1762bn A · el albarán con el recuadro abierto no se toca: se dice al cerrarlo, y a la vista', async () => {
  const m = await albaranConFirmaGuardada();
  m.b.ctx.openSignaturePad = (p) => { m.pads.push(p); m.abrirRecuadro(); };
  todos(m.c).find((n) => n.dataset && n.dataset.accion === 'btnFirmarAqui').click();
  await hastaQue(() => m.pads.length === 1);
  m.e.rechaza = [400, 'firma_invalida'];
  await m.vuelveLaRed();
  assert.ok(m.ve('[data-firma-guardada-aqui]'), 'SUELO: no se ha repintado debajo del recuadro');
  await m.cerrarRecuadro();
  const aviso = m.ve('[data-firma-rechazada]');
  assert.ok(aviso);
  assert.equal(m.vistas.filter((n) => n === aviso).length, 1);
});
test('1762bn A · un albarán que ya no se ve no se vuelve a pedir ni a pintar', async () => {
  const m = await albaranConFirmaGuardada();
  assert.equal(m.escuchan, 1, 'SUELO');
  m.c.innerHTML = '';
  const antes = m.e.lecturas;
  m.e.rechaza = [400, 'firma_invalida'];
  await m.vuelveLaRed();
  assert.equal(m.e.lecturas, antes);
  assert.equal(m.ve('.detail-page'), null);
  assert.equal(m.escuchan, 0, '🔴 sigue escuchando');
});
