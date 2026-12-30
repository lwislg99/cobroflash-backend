// SCRUM-1762ca · La lista de comprobación del parte: lo que no se guarda se dice aunque se haya salido de él, con los textos que ya había. Con la ficha
// a la vista no hay aviso flotante. Lo que NO mide: el aviso flotante en sí ni la subida de la foto en el navegador.
import test from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { cargarDashboard, todos } from './_banco-vistas.mjs';

const RAIZ = fileURLToPath(new URL('..', import.meta.url));

export const MUTACIONES_QUE_ME_TUMBAN = [
  { fichero: 'public/dashboard/js/parteLista.js', de: '        else decirQueNoSubio(e);\n', a: '', cae: 'SCRUM-1762ca · lista ① · un punto que no sube se dice aunque se haya salido del parte' },
  { fichero: 'public/dashboard/js/parteLista.js', de: 'o.decirSiSeHaIdo(enElMovil ? TEXTOS_LISTA.sinSubir :', a: 'o.decirSiSeHaIdo(true ? TEXTOS_LISTA.sinSubir :', cae: 'SCRUM-1762ca · lista ① · un punto que no sube se dice aunque se haya salido del parte' },
  { fichero: 'public/dashboard/js/parteLista.js', de: '    var cambiar = function (k, que) {\n      loHanPedido = true;\n', a: '    var cambiar = function (k, que) {\n', cae: 'SCRUM-1762ca · lista ① · un punto que no sube se dice aunque se haya salido del parte' },
  { fichero: 'public/dashboard/js/parteLista.js', de: '      if (loHanPedido) o.decirSiSeHaIdo(enElMovil', a: '      if (true) o.decirSiSeHaIdo(enElMovil', cae: 'SCRUM-1762ca · lista ③ · lo que sube solo al abrir el parte, y lo que se ve en él, no saca aviso flotante' },
  { fichero: 'public/dashboard/js/parteLista.js', de: "        if (codigo === 'parte_locked') o.decirSiSeHaIdo(TEXTOS_LISTA.yaFirmado);\n        else if", a: '        if', cae: 'SCRUM-1762ca · lista ② · firmado entre medias, contestado por otro o una foto que no sube: también se dice' },
  { fichero: 'public/dashboard/js/parteLista.js', de: '          o.decirSiSeHaIdo(TEXTOS_LISTA.yaFirmado);\n          return;', a: '          return;', cae: 'SCRUM-1762ca · lista ② · firmado entre medias, contestado por otro o una foto que no sube: también se dice' },
  { fichero: 'public/dashboard/js/parteLista.js', de: '          if (loHanPedido) o.decirSiSeHaIdo(window.PARTE_TEXTOS.noSeGuardoElCambio, e);\n', a: '', cae: 'SCRUM-1762ca · lista ② · firmado entre medias, contestado por otro o una foto que no sube: también se dice' },
  { fichero: 'public/dashboard/js/parteLista.js', de: '          o.decirSiSeHaIdo(o.fotos.fraseDeNoSubida(err), err);\n', a: '', cae: 'SCRUM-1762ca · lista ② · firmado entre medias, contestado por otro o una foto que no sube: también se dice' },
];

// Con la forma de `listaParaVer`.
const PUNTOS = ['red', 'sirena'];
const LISTA = (red) => ({
  id: 3, nombre: 'Revisión', version: 1, norma: null, fechaNorma: null, instalacion: null, elementos: [], piezas: [], faltan: [],
  items: PUNTOS.map((id) => ({ id, seccion: 'Alimentación', texto: `Punto ${id}`, ambito: 'instalacion' })),
  casillas: PUNTOS.map((puntoId) => ({ puntoId, elementoId: null })),
  respuestas: red ? [{ puntoId: 'red', elementoId: null, nota: null, fotos: [], ...red }] : [],
});
const PARTE = (mas = {}) => ({
  id: 7, numero: 'PT-7', clienteNombre: 'Cliente', jobId: 70, fecha: '2026-09-02T08:00:00.000Z', obra: '', referencia: '', entrada: '', salida: '', desplazamientos: null, kilometros: null,
  tecnicos: [], tipo: null, notas: '', estado: 'borrador', lineas: [], fotos: [], firmoElCliente: false, firmoElTecnico: false, checklist: LISTA(),
  puedeEditarContenido: { ok: true, motivo: null }, puedeEditarPrecios: { ok: true, motivo: null }, ...mas,
});
const FIRMADO = () => PARTE({ estado: 'firmado', puedeEditarContenido: { ok: false, motivo: 'firmado' } });
const attr = (n, a) => (n && n.getAttribute ? n.getAttribute(a) : null);
const con = (c, a, v) => todos(c).filter((x) => attr(x, a) !== null && (v === undefined || attr(x, a) === v));
const pausa = (ms = 8) => new Promise((r) => setTimeout(r, ms));
const fallo = (status, code, data) => Object.assign(new Error(code), { status, code, data });

/** La ficha con su lista, y un servidor que contesta cuando se le dice. `sinSitio`: en el móvil no cabe la copia. */
async function abrir({ almacen = {}, sinSitio = false } = {}) {
  const b = cargarDashboard(RAIZ);
  b.ctx.localStorage = {
    getItem: (k) => almacen[k] ?? null, removeItem: (k) => { delete almacen[k]; },
    setItem: (k, v) => { if (sinSitio) throw new Error('sin sitio'); almacen[k] = String(v); },
  };
  b.ctx.leerFirmasPendientes = async () => ({ estado: b.ctx.GUARDADO, firmas: [] });
  b.ctx.setInterval = () => 1;
  b.ctx.fotoParaGuardar = async () => 'data:image/jpeg;base64,eA==';
  const avisos = [];
  b.ctx.showToast = (t) => { avisos.push(t); };
  const c = b.mk('div');
  b.ctx.document.body.appendChild(c);
  const cola = [];
  const p = {
    c, cola, avisos, almacen, L: b.ctx.PARTE_LISTA_TEXTOS, T: b.ctx.PARTE_TEXTOS,
    contesta: async (que, r) => { const x = cola.shift(); assert.equal(x && x.que, que, 'SUELO: la petición esperada'); if (r instanceof Error) x.no(r); else x.si(r); await pausa(); },
    marcar: async (k) => {
      const radios = todos(con(c, 'data-lista-casilla', `${k}/`)[0]).filter((x) => attr(x, 'type') === 'radio');
      radios.forEach((x) => { x.checked = attr(x, 'value') === 'bien'; });
      radios.find((x) => x.checked).disparar('change'); await pausa();
    },
    salir: () => { c.innerHTML = '<p data-lista-de-partes="1">Partes</p>'; },
    fuera: () => c.children.length === 1 && con(c, 'data-lista-de-partes').length === 1,
  };
  const hecho = b.ctx.renderParteDetailView(c, 7, { apiRequest: (ruta, o = {}) => new Promise((si, no) => { cola.push({ que: `${o.method || 'GET'} ${ruta}`, si, no }); }) });
  await p.contesta('GET /admin/partes/7', PARTE());
  assert.equal(await hecho, true, 'SUELO: el parte se pinta');
  avisos.length = 0;
  return p;
}
const GUARDAR = 'PATCH /admin/partes/7';

test('SCRUM-1762ca · lista ① · un punto que no sube se dice aunque se haya salido del parte', async () => {
  for (const sinSitio of [false, true]) {
    const p = await abrir({ sinSitio });
    await p.marcar('red');
    p.salir();
    await p.contesta(GUARDAR, fallo(500, 'internal'));
    assert.deepEqual([p.fuera(), p.avisos], [true, [sinSitio ? p.T.noSeGuardoElCambio : p.L.sinSubir]]);
  }
  const bien = await abrir();
  await bien.marcar('red');
  bien.salir();
  await bien.contesta(GUARDAR, { checklist: LISTA({ resultado: 'bien' }) });
  assert.deepEqual([bien.fuera(), bien.avisos], [true, []], '🔴 se ha guardado y se avisa');
});

test('SCRUM-1762ca · lista ② · firmado entre medias, contestado por otro o una foto que no sube: también se dice', async () => {
  const p = await abrir();
  await p.marcar('red');
  p.salir();
  await p.contesta(GUARDAR, fallo(409, 'parte_locked', {}));
  assert.deepEqual([p.fuera(), p.cola.length, p.avisos], [true, 0, [p.L.yaFirmado]]);
  // Se sale mientras se relee.
  const q = await abrir();
  await q.marcar('red');
  await q.contesta(GUARDAR, fallo(409, 'parte_locked', {}));
  q.salir();
  await q.contesta('GET /admin/partes/7', FIRMADO());
  assert.deepEqual([q.fuera(), q.avisos], [true, [q.L.yaFirmado]]);
  const r = await abrir();
  await r.marcar('red');
  r.salir();
  await r.contesta(GUARDAR, fallo(409, 'punto_cambiado', { puntos: [{ puntoId: 'red', elementoId: null }], checklist: LISTA({ resultado: 'mal', nota: 'Fundida' }) }));
  assert.deepEqual([r.fuera(), r.avisos], [true, [r.T.noSeGuardoElCambio]]);
  const s = await abrir();
  con(con(s.c, 'data-lista-casilla', 'red/')[0], 'data-lista-mas')[0].click();
  con(con(s.c, 'data-lista-casilla', 'red/')[0], 'data-lista-foto')[0].click();
  const fichero = con(s.c, 'data-lista-fichero')[0];
  fichero.files = [{ type: 'image/jpeg' }];
  fichero.disparar('change');
  await pausa();
  s.salir();
  await s.contesta('POST /admin/partes/7/fotos', fallo(500, 'internal'));
  assert.deepEqual([s.fuera(), s.avisos], [true, ['No se pudo subir la foto.']]);
});

test('SCRUM-1762ca · lista ③ · lo que sube solo al abrir el parte, y lo que se ve en él, no saca aviso flotante', async () => {
  const p = await abrir();
  await p.marcar('red');
  await p.contesta(GUARDAR, fallo(500, 'internal'));
  assert.equal(con(p.c, 'data-lista-aviso')[0].textContent, p.L.sinSubir, 'SUELO: el aviso de siempre, en su sitio');
  assert.deepEqual(p.avisos, []);
  // Al volver a abrirlo sale solo: nadie lo ha pedido.
  const q = await abrir({ almacen: p.almacen });
  q.salir();
  await q.contesta(GUARDAR, fallo(500, 'internal'));
  assert.deepEqual([q.fuera(), q.avisos], [true, []]);
  // Y firmado entre medias, con el parte a la vista, lo dice el parte.
  const r = await abrir();
  await r.marcar('red');
  await r.contesta(GUARDAR, fallo(409, 'parte_locked', {}));
  await r.contesta('GET /admin/partes/7', FIRMADO());
  assert.equal(con(r.c, 'data-lista-aviso')[0].textContent, r.L.yaFirmado);
  assert.deepEqual(r.avisos, []);
});
