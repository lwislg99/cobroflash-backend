// SCRUM-307 (T3b) · LA FIRMA RECIÉN HECHA QUE NO VALE PORQUE EL PARTE HA CAMBIADO: qué se dice, y dónde.
//
// Lo vio la QA de T2 en yaqu.app: el aviso hablaba de «la firma que quedó pendiente», y no había ninguna; y a
// 1280 lo que había cambiado quedaba fuera de la vista. Ficha y cola REALES; se dobla el servidor.
import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { cargarDashboard, todos } from './_banco-vistas.mjs';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

export const MUTACIONES_QUE_ME_TUMBAN = [
  { fichero: 'public/dashboard/js/parteDetailView.js', de: 'avisar(TEXTOS.parteCambiadoAlFirmar, bloque)', a: 'avisar(TEXTOS.firmaRechazada, bloque)',
    cae: 'el técnico firma y la oficina ha cambiado las líneas' },
  { fichero: 'public/dashboard/js/parteDetailView.js', de: '.map(function (l) { return [l.unds, l.descripcion]; });', a: '.map(function () { return 0; });',
    cae: 'el técnico firma y la oficina ha cambiado las líneas' },
  { fichero: 'public/dashboard/js/parteDetailView.js', de: 'if (arribaDe) arribaDe.insertBefore(aviso, arribaDe.firstChild);\n      else seccion', a: 'seccion',
    cae: 'el aviso va en lo que ha cambiado' },
  { fichero: 'public/dashboard/js/parteDetailView.js', de: "if (linea) linea.setAttribute('open', '');\n    });\n    for", a: '});\n    for',
    cae: 'el aviso va en lo que ha cambiado' },
  { fichero: 'public/dashboard/js/parteDetailView.js', de: "behavior: quieto ? 'auto' : 'smooth'", a: "behavior: 'smooth'",
    cae: 'se trae a la vista' },
  { fichero: 'public/dashboard/js/parteDetailView.js', de: ' ? TEXTOS.parteVacioNoSeFirma : TEXTOS.firmaRechazada);\n          return;', a: ' ? TEXTOS.parteVacioNoSeFirma : TEXTOS.parteCambiadoAlFirmar);\n          return;',
    cae: 'la que sí estaba esperando' },
];

const RECIEN = 'El parte ha cambiado mientras se firmaba. Revísalo y vuelve a firmar.';
const EN_COLA = 'La firma que quedó pendiente no se ha podido registrar. Vuelve a firmar el parte.';
const L1 = { id: 'l1', bloque: 'mano_obra', unds: 2, descripcion: 'Revisión' };
const L2 = { id: 'l2', bloque: 'materiales', unds: 1, descripcion: 'Diferencial' };
const PARTE = Object.freeze({
  id: 7, numero: 'PT-2026-007', clienteNombre: 'Cliente Banco', jobId: 70, fecha: '2026-09-02T08:00:00.000Z',
  obra: 'Sótano -2', referencia: null, entrada: '08:00', salida: '11:30', desplazamientos: 1, kilometros: 12,
  tecnicos: ['Uno'], tipo: 'mantenimiento', lineas: [L1, L2], notas: null, estado: 'borrador',
  firmoElCliente: false, firmoElTecnico: false, fotos: [], huella: 'h0',
  puedeEditarContenido: { ok: true, motivo: null }, puedeEditarPrecios: { ok: true, motivo: null },
});
const attr = (n, a) => (n && n.getAttribute ? n.getAttribute(a) : null);
const con = (c, a, v) => todos(c).filter((x) => attr(x, a) !== null && (v === undefined || attr(x, a) === v));
const hasta = async (pasa) => { for (let i = 0; i < 300 && !pasa(); i++) await new Promise((r) => setTimeout(r, 10)); };
const QUIENES = { cliente: 'data-parte-firmar', 'técnico': 'data-parte-firmar-tecnico' };

/** Abre el pad de `quien`, la oficina cambia el parte, y se confirma la firma. */
async function firmarConCambio(quien, cambio, { quieto = false, rechazos = [] } = {}) {
  const s = { fila: { ...PARTE }, rutas: [] };
  const b = cargarDashboard(RAIZ);
  const c = b.mk('div'); b.ctx.document.body.appendChild(c);
  const cola = new Map(); const vistos = [];
  const crear = b.ctx.document.createElement;
  b.ctx.document.createElement = function (t) { const n = crear.call(this, t); n.scrollIntoView = (o) => vistos.push({ n, o }); return n; };
  Object.assign(b.ctx, {
    matchMedia: () => ({ matches: quieto, addEventListener() {}, addListener() {} }),
    leerRechazosDeFirma: async () => ({ estado: b.ctx.GUARDADO, rechazos }),
    leerFirmasPendientes: async () => ({ estado: b.ctx.GUARDADO, firmas: [...cola.values()] }),
    guardarFirmaPendiente: async (f) => { cola.set(f.claveIdempotencia, f); return { estado: b.ctx.GUARDADO }; },
    quitarFirmaPendiente: async (k) => { cola.delete(k); return { estado: b.ctx.GUARDADO }; },
  });
  const pads = [];
  const pedir = async (ruta, o = {}) => {
    if ((o.method || 'GET') === 'GET') return JSON.parse(JSON.stringify(s.fila));
    s.rutas.push(ruta);
    assert.notEqual(JSON.parse(o.body).huella, s.fila.huella, '🔴 SUELO: el parte no había cambiado');
    throw Object.assign(new Error('409'), { status: 409, code: 'parte_cambiado', data: { error: 'parte_cambiado' } });
  };
  await b.ctx.renderParteDetailView(c, 7, { apiRequest: pedir, abrirPad: (p) => pads.push(p) });
  const alAbrir = con(c, 'data-parte-firma-rechazada').map((x) => x.textContent);
  con(c, QUIENES[quien])[0].disparar('click'); await hasta(() => pads.length);
  s.fila = { ...s.fila, ...cambio, huella: 'h1' };
  vistos.length = 0;
  await pads[0].onConfirm('data:image/png;base64,AA==', { firmadoPorNombre: 'Ana', firmadoPorCalidad: 'el_propio_cliente' });
  const avisos = con(c, 'data-parte-firma-rechazada');
  return { s, c, cola, vistos, alAbrir, avisos, textos: avisos.map((x) => x.textContent), donde: avisos[0] && avisos[0].parentNode };
}

test('SCRUM-307 T3b · 🔴 el técnico firma y la oficina ha cambiado las líneas: no vale, se dice qué ha pasado y se enseña el bloque', async () => {
  for (const quien of Object.keys(QUIENES)) {
    const f = await firmarConCambio(quien, { lineas: [{ ...L1, unds: 9 }, L2] });
    assert.match(f.s.rutas[0], quien === 'cliente' ? /\/firmar$/ : /\/firmar-tecnico$/);
    assert.equal(f.cola.size, 0, '🔴 la firma desechada se queda en la cola');
    assert.equal(con(f.c, 'data-linea-unds', '0')[0].value, '9');
    assert.deepEqual(f.textos, [RECIEN]);
    assert.equal(attr(f.donde, 'data-parte-bloque'), 'mano_obra');
  }
});

test('SCRUM-307 T3b · 🔴 el aviso va en lo que ha cambiado; lo plegado se abre; y sin saber qué ha sido, «Datos del parte»', async () => {
  const materiales = await firmarConCambio('técnico', { lineas: [L1, L2, { id: 'l3', bloque: 'materiales', unds: 3, descripcion: 'Cable' }] });
  assert.equal(attr(materiales.donde, 'data-parte-bloque'), 'materiales');
  assert.match((await firmarConCambio('cliente', { salida: '13:00', notas: 'y esto' })).donde.className, /parte-horas/, 'con varios, el de más arriba');
  const notas = await firmarConCambio('cliente', { notas: 'Falta un remate' });
  assert.notEqual(attr(notas.donde, 'data-parte-datos-del-parte'), null);
  assert.deepEqual(con(notas.c, 'data-parte-plegable').filter((x) => attr(x, 'open') !== null).map((x) => attr(x, 'data-parte-plegable')), ['notas']);
  const nada = await firmarConCambio('cliente', { numero: 'PT-2026-008' });
  assert.notEqual(attr(nada.donde, 'data-parte-datos-del-parte'), null);
});

test('SCRUM-307 T3b · se trae a la vista, y sin animación para quien la ha quitado', async () => {
  for (const [quieto, behavior] of [[false, 'smooth'], [true, 'auto']]) {
    const f = await firmarConCambio('cliente', { obra: 'Otra' }, { quieto });
    const ultimo = f.vistos[f.vistos.length - 1];
    assert.equal(ultimo?.n, f.avisos[0], '🔴 lo que ha cambiado no se lleva a la vista');
    assert.equal(ultimo.o.behavior, behavior);
  }
});

test('SCRUM-307 T3b · la que sí estaba esperando conserva su texto, y el nuevo la sustituye sin dejar dos', async () => {
  const f = await firmarConCambio('cliente', { obra: 'Otra' }, { rechazos: [{ clave: 'firma:parte:7', codigo: 'parte_cambiado' }] });
  assert.deepEqual(f.alAbrir, [EN_COLA]);
  assert.deepEqual(f.textos, [RECIEN]);
});
