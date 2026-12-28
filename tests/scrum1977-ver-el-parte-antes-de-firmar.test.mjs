// tests/scrum1977-ver-el-parte-antes-de-firmar.test.mjs — SCRUM-1977
//
// QUE EL CLIENTE VEA EL PARTE ANTES DE FIRMAR, y que firmado le lleve al PDF.
//
// Medido el 9-dic-2026: el pad del parte enseñaba cliente · fecha · obra y las líneas. El sello del
// parte (`contenidoCanonicoParte`, v:2) cubre ADEMÁS referencia, tipo, técnicos, entrada, salida,
// desplazamientos, km y notas, y el PDF los imprime: el cliente firmaba menos de lo que se sellaba.
//
//   ① el pad REAL pinta `albaran.datos` (rótulo · dato) y, sin ellos, es el de siempre (el albarán);
//   ② la ficha REAL del parte se los pasa, con los rótulos que ya pinta (cero texto nuevo) y sin vacíos;
//   ③ cerrado el pad CON firma, el foco va a «Descargar PDF» (SCRUM-1952); cancelado, no.
//
// Se ejecuta el código real sobre el banco del almacén; lo único fingido es el pad en ② y ③.
// Lo que NO mide: un navegador (el alto del pad lo mide `scripts/guard-pad-de-firma-cabe.mjs`).
import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { montarAlmacen, porQueEstariaCiego } from './_banco-almacen-local.mjs';
import { esperar, hastaQue } from './_hasta-que.mjs';
import { todos } from './_banco-vistas.mjs';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const ID = 7;
const TRAZO = 'data:image/png;base64,' + 'A'.repeat(300);

export const MUTACIONES_QUE_ME_TUMBAN = [
  { fichero: 'public/dashboard/js/signaturePad.js', de: 'if (datos.length) {', a: 'if (false) {', cae: 'SCRUM-1977 ①' },
  { fichero: 'public/dashboard/js/parteDetailView.js', de: 'datos: datosDelParteParaFirmar(parte),', a: '', cae: 'SCRUM-1977 ②' },
  { fichero: 'public/dashboard/js/parteDetailView.js', de: 'if (cierre && cierre.confirmada) llevarAlPdfFirmado(contenedor);', a: '', cae: 'SCRUM-1977 ③' },
];

function nuevaRed(parte) {
  const e = { firmado: false };
  const responder = (status, data) => ({
    ok: status >= 200 && status < 300, status, statusText: String(status),
    headers: { get: () => 'application/json' },
    json: async () => data, blob: async () => ({}), text: async () => JSON.stringify(data),
  });
  e.fetch = async (url, opts) => {
    const u = String(url);
    const metodo = (opts && opts.method) || 'GET';
    if (metodo === 'GET') {
      if (/\/admin\/partes\/\d+$/.test(u)) {
        return responder(200, {
          ...parte,
          estado: e.firmado ? 'firmado' : 'borrador',
          firmoElCliente: e.firmado, firmadoPorNombre: e.firmado ? 'Ana Ruiz' : null,
          puedeEditarContenido: e.firmado ? { ok: false, motivo: 'firmado' } : { ok: true, motivo: null },
        });
      }
      return responder(200, {});
    }
    if (new RegExp(`/admin/partes/${ID}/firmar$`).test(u)) e.firmado = true;
    return responder(200, { id: ID, estado: 'firmado' });
  };
  e.navigator = { userAgent: 'banco', language: 'es-ES', onLine: true, serviceWorker: { register: async () => ({}) } };
  return e;
}

const PARTE = {
  id: ID, numero: 'PT-2026-001', clienteNombre: 'Comunidad Los Olivos',
  fecha: '2026-09-16T08:00:00.000Z', obra: 'C/ Mayor 3', referencia: 'OT-55',
  entrada: '08:30', salida: '11:00', desplazamientos: 1, kilometros: 12.5,
  tecnicos: ['Ana Ruiz', 'Luis Gil'], tipo: 'mantenimiento', notas: 'Caldera <revisada>',
  lineas: [{ bloque: 'mano_obra', unds: 2, descripcion: 'Revisión de caldera' }],
  firmoElTecnico: false, firmadoTecnicoNombre: null,
  puedeEditarPrecios: { ok: true, motivo: null },
};

function padFingido() {
  const pad = { opts: null, abierto: false };
  pad.abrir = (opts) => { pad.opts = opts; pad.abierto = true; return { close: () => pad.cerrar(false) }; };
  pad.cerrar = async (confirmada) => {
    if (!pad.abierto) return;
    pad.abierto = false;
    if (typeof pad.opts.onClose === 'function') await pad.opts.onClose({ confirmada: !!confirmada });
  };
  return pad;
}

async function fichaConPad(parte) {
  const red = nuevaRed(parte);
  const b = montarAlmacen(RAIZ, { dashboard: { red } });
  assert.equal(porQueEstariaCiego(b, RAIZ), null, '🔴 BANCO CIEGO');
  const pad = padFingido();
  const cont = b.mk('div');
  assert.equal(await b.ctx.renderParteDetailView(cont, ID, { abrirPad: pad.abrir }), true, '🔴 SUELO: no se pinta la ficha');
  const boton = cont.querySelector('[data-parte-firmar]');
  assert.ok(boton, '🔴 SUELO: la ficha no ofrece firmar al cliente');
  boton.click();
  await hastaQue(() => pad.abierto);
  assert.equal(pad.abierto, true, '🔴 SUELO: el pad no se ha abierto');
  return { b, red, pad, cont };
}

test('SCRUM-1977 ① · el pad REAL pinta los datos que le pasan, escapados, y sin ellos es el de siempre', () => {
  const b = montarAlmacen(RAIZ, { dashboard: { red: nuevaRed(PARTE) } });
  const doc = b.ctx.document;
  const crear = doc.createElement.bind(doc);
  doc.createElement = (tag) => {
    const n = crear(tag);
    if (String(tag).toLowerCase() === 'canvas') n.getContext = () => new Proxy({}, { get: () => () => {}, set: () => true });
    return n;
  };
  const abrirYMirar = (albaran) => {
    const antes = new Set(doc.body.hijos);
    b.ctx.openSignaturePad({ onConfirm: async () => {}, albaran });
    const overlay = doc.body.hijos.find((h) => !antes.has(h));
    assert.ok(overlay, '🔴 SUELO: el pad no se monta');
    const nodos = todos(overlay);
    assert.ok(nodos.find((n) => n.getAttribute && n.getAttribute('data-firma-albaran')), '🔴 SUELO: el pad no pinta su resumen');
    return nodos.find((n) => n.getAttribute && n.getAttribute('data-firma-datos'));
  };

  const dl = abrirYMirar({ cliente: 'X', lineas: [], datos: [{ rotulo: 'REF', valor: 'OT-<1>' }, { rotulo: 'Notas', valor: '' }, { rotulo: 'Técnicos', valor: null }] });
  assert.ok(dl, '🔴 el pad no pinta los datos del documento');
  assert.match(dl.innerHTML, /<dt>REF<\/dt><dd>OT-&lt;1&gt;<\/dd>/, 'rótulo y dato, y el dato escapado');
  assert.doesNotMatch(dl.innerHTML, /Notas|Técnicos/, 'lo vacío no se pinta');

  assert.equal(abrirYMirar({ cliente: 'X', lineas: [] }), undefined, 'sin `datos` (el albarán) el pad es el de siempre');
});

test('SCRUM-1977 ② · la ficha del parte le pasa al pad lo que su PDF imprime, con sus rótulos y sin vacíos', async () => {
  const { pad } = await fichaConPad(PARTE);
  const datos = pad.opts.albaran && pad.opts.albaran.datos;
  assert.ok(Array.isArray(datos), '🔴 el pad del parte no recibe los datos del parte');
  assert.deepEqual(
    JSON.parse(JSON.stringify(datos.map((d) => [d.rotulo, String(d.valor)]))), // otro realm (vm): se compara el valor
    [
      ['REF', 'OT-55'],
      ['Tipo de intervención', 'Mantenimiento'],
      ['Técnicos', 'Ana Ruiz, Luis Gil'],
      ['Entrada', '08:30'],
      ['Salida', '11:00'],
      ['Desplazamientos (nº de viajes)', '1'],
      ['Kilómetros', '12,5 km'],
      ['Notas', 'Caldera <revisada>'],
    ],
  );
  assert.ok(!datos.some((d) => /€|importe|precio/i.test(String(d.rotulo) + String(d.valor))), 'sin importes: el parte no tiene ninguno');

  const vacio = await fichaConPad({ ...PARTE, referencia: null, entrada: '', salida: null, desplazamientos: null, kilometros: null, tecnicos: [], tipo: null, notas: '  ' });
  assert.equal(vacio.pad.opts.albaran.datos.length, 0, 'un parte sin esos datos no pinta rótulos vacíos');
});

test('SCRUM-1977 ③ · firmado, el foco va a «Descargar PDF»; cancelado, no', async () => {
  const { pad, cont } = await fichaConPad(PARTE);
  await pad.opts.onConfirm(TRAZO, { firmadoPorNombre: 'Ana Ruiz' });
  await hastaQue(() => cont.querySelector('[data-parte-pdf]'));
  const pdf = cont.querySelector('[data-parte-pdf]');
  assert.ok(pdf, '🔴 SUELO: firmado, la ficha repintada no ofrece «Descargar PDF» (SCRUM-1952)');
  let enfocado = false;
  pdf.focus = () => { enfocado = true; };
  await pad.cerrar(true);
  await hastaQue(() => enfocado);
  assert.equal(enfocado, true, '🔴 firmado, el foco no va a «Descargar PDF»');

  const otro = await fichaConPad(PARTE);
  let otroEnfocado = false;
  for (const n of todos(otro.cont)) if (n.getAttribute && n.getAttribute('data-parte-pdf')) n.focus = () => { otroEnfocado = true; };
  await otro.pad.cerrar(false);
  await esperar(20);
  assert.equal(otroEnfocado, false, 'cancelado, el foco no se mueve');
});
