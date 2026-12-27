// SCRUM-1535f · al abrir «¿Emitir la factura de este parte?» el foco va a «Cancelar», que lleva la pregunta como descripción; y en la fila
// del albarán, «Emitir» y «Editar líneas» no van pegados.
//
// El botón pulsado se esconde y el foco caía en la página: el primer tabulador llevaba a «Emitir factura». La pieza es una y se ve en tres
// pantallas: aquí se montan las tres. La distancia, medida en navegador (docs/master/SCRUM-1535.md).
import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { cargarDashboard, pintarVista, todos } from './_banco-vistas.mjs';
import { leerFuente } from './_guard-texto.mjs';

const RAIZ = path.resolve(import.meta.dirname, '..');

export const MUTACIONES_QUE_ME_TUMBAN = [
  { fichero: 'public/dashboard/js/parteDetailView.js', de: '      cancelar.focus(); //', a: '      //', cae: 'SCRUM-1535f · al abrir' },
  { fichero: 'public/dashboard/js/parteDetailView.js', de: '      cancelar.focus(); //', a: '      emitir.focus(); //', cae: 'SCRUM-1535f · al abrir' },
  { fichero: 'public/dashboard/js/parteDetailView.js', de: '      confirmar.hidden = false;\n      cancelar.focus();', a: '      cancelar.focus();\n      confirmar.hidden = false;', cae: 'SCRUM-1535f · al abrir' },
  { fichero: 'public/dashboard/js/parteDetailView.js', de: "    cancelar.setAttribute('aria-describedby', pregunta.id);", a: '', cae: 'SCRUM-1535f · al abrir' },
  { fichero: 'public/dashboard/js/parteDetailView.js', de: "    pregunta.id = 'parte-emision-pregunta-' + parte.id;\n", a: '', cae: 'SCRUM-1535f · al abrir' },
  { fichero: 'public/dashboard/js/jobDetailView.js', de: "    if (acts.querySelectorAll('button').length > 1) {", a: '    if (false) {', cae: 'SCRUM-1535f · «Emitir»' },
  { fichero: 'public/dashboard/js/jobDetailView.js', de: "    if (acts.querySelectorAll('button').length > 1) {", a: '    if (true) {', cae: 'SCRUM-1535f · «Emitir»' },
  { fichero: 'public/dashboard/css/styles.css', de: '.jobdet-alb-juntos { display: flex; flex-wrap: wrap; gap: 8px; }', a: '.jobdet-alb-juntos { display: flex; flex-wrap: wrap; }', cae: 'SCRUM-1535f · «Emitir»' },
];

const PARTE = {
  id: 21, jobId: 77, customerId: 5, numero: 'PT-2026-021', clienteNombre: 'Los Olivos', fecha: '2026-12-03T08:00:00.000Z', obra: 'Garaje', estado: 'firmado',
  tecnicos: [], lineas: [{ id: 'l1', bloque: 'mano_obra', unds: 1, descripcion: 'Revisión', precioUnitario: 10, tipoIva: 21, importe: 10 }],
  firmoElCliente: true, firmoElTecnico: true, puedeEditarContenido: { ok: false, motivo: 'firmado' }, puedeEditarPrecios: { ok: true, motivo: null }, invoiceId: null, sinValorar: false,
};
const alb = (id, estado) => ({ id, numero: `AB26000${id}`, fecha: '2026-12-20T08:00:00Z', estado, modoValoracion: 'VALORADO', lineas: [{}], facturado: false, estadoFacturacion: 'pendiente' });
const JOB = {
  id: 77, status: 'en_curso', createdAt: '2026-12-01T09:00:00Z', titulo: 'Revisión', customer: { id: 5, name: 'Los Olivos' }, asignados: [], operario: null,
  albaranes: [alb(7, 'borrador'), alb(9, 'emitido')], gastos: [], notes: '', quote: null, direccion: null, partes: [PARTE],
};

async function montar(vista, opts) {
  const escrituras = [];
  const focos = [];
  const di = (c) => ({ ok: true, status: 200, headers: { get: () => 'application/json' }, json: async () => c, text: async () => JSON.stringify(c) });
  const fetch = async (url, o = {}) => {
    const u = String(url);
    if (String(o.method || 'GET').toUpperCase() !== 'GET') escrituras.push(u);
    if (/sin-facturar/.test(u)) return di({ partes: [PARTE], conPresupuesto: 0 });
    if (/oficina\/pendientes/.test(u)) return di({ pendientes: [], firmadosLeidos: 1 });
    if (/\/admin\/partes\/21/.test(u)) return di(PARTE);
    if (/\/admin\/jobs\/77$/.test(u)) return di(JOB);
    return di(/team|gastos|fotos/.test(u) ? [] : {});
  };
  const b = cargarDashboard(RAIZ, { red: { fetch, navigator: { userAgent: 'banco', language: 'es-ES', onLine: true, serviceWorker: { register: async () => ({}) } } } });
  b.ctx.window.appUserRole = 'admin';
  b.ctx.window.appDocumentoSuelto = 'factura';
  let nodos = () => [];
  const con = (attr) => nodos().find((n) => n.getAttribute && n.getAttribute(attr) === '21');
  const crear = b.ctx.document.createElement;
  b.ctx.document.createElement = function (...a) {
    const n = crear.apply(this, a);
    n.focus = () => { focos.push([n, con('data-parte-emision-confirmar') && con('data-parte-emision-confirmar').hidden]); };
    return n;
  };
  const v = await pintarVista(b, vista, opts);
  assert.equal(v.error, null, `🔴 la pantalla revienta: ${v.error && v.error.message}`);
  for (let i = 0; i < 40; i++) await new Promise((r) => setImmediate(r));
  nodos = () => todos(v.contenedor);
  return { nodos, con, focos, escrituras };
}

test('SCRUM-1535f · al abrir la pregunta, el foco va a «Cancelar», que la lleva como descripción, en las tres pantallas y sin emitir', async () => {
  const pantallas = [
    ['renderJobDetailView', 77],
    ['renderParteDetailView', 21],
    ['renderPartesOficinaView', { parteId: 21 }],
  ];
  for (const [vista, opts] of pantallas) {
    const p = await montar(vista, opts);
    assert.ok(p.con('data-parte-emision'), `🔴 CIEGO: «${vista}» no ofrece «+ Nueva factura»`);
    p.focos.length = 0;
    p.con('data-parte-emision').click();
    const cancelar = p.con('data-parte-emision-cancelar');
    assert.equal(p.focos.length, 1, `🔴 «${vista}»: al abrir, el foco se pierde`);
    assert.equal(p.focos[0][0] === cancelar, true, `🔴 «${vista}»: el foco no va a «Cancelar»`);
    assert.equal(p.focos[0][1], false, `🔴 «${vista}»: pide el foco con la pregunta todavía escondida, y el navegador no lo da`);
    const descripcion = cancelar.getAttribute('aria-describedby');
    const pregunta = p.nodos().filter((n) => n.id && n.id === descripcion);
    assert.equal(pregunta.length, 1, `🔴 «${vista}»: el lector de pantalla no lee la pregunta`);
    assert.match(pregunta[0].textContent, /^¿Emitir la factura de este parte\?/);
    assert.deepEqual(p.escrituras, [], '🔴 abrir la pregunta escribe algo');
  }
});

test('SCRUM-1535f · «Emitir» y «Editar líneas» van juntos en su caja, a 8 px, y la fila con un solo botón no cambia', async () => {
  const p = await montar('renderJobDetailView', 77);
  const celdas = p.nodos().filter((n) => /\bjobdet-alb-actions\b/.test(n.className || ''));
  const botones = (n) => todos(n).filter((x) => x.tagName === 'BUTTON').map((x) => x.textContent);
  const dos = celdas.find((c) => botones(c).length === 2);
  assert.ok(dos, '🔴 CIEGO: ningún albarán ofrece dos botones');
  assert.deepEqual(botones(dos), ['Emitir', 'Editar líneas'], '🔴 cambian los botones o su orden');
  assert.deepEqual([...dos.children].map((n) => n.className), ['jobdet-alb-juntos'], '🔴 los botones cuelgan pegados de la celda');
  const uno = celdas.find((c) => botones(c).length === 1);
  assert.equal(uno && uno.children[0].tagName, 'BUTTON', '🔴 la fila con un solo botón cambia');
  const css = leerFuente(path.join(RAIZ, 'public/dashboard/css/styles.css'), { ancla: '.jobdet-alb-estado' });
  assert.ok(css.includes('.jobdet-alb-juntos { display: flex; flex-wrap: wrap; gap: 8px; }'), '🔴 la caja no los separa');
});
