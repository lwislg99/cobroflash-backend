// tests/scrum1823-cantidad-del-parte-en-la-oficina.test.mjs — SCRUM-1823
//
// LAS CANTIDADES DEL PARTE, CON COMA EN TODAS SUS PANTALLAS.
//
// El parte firmado, el pad de firma y el PDF ya escriben «0,5» (SCRUM-1683). La pantalla donde la
// oficina le pone precio («Partes por valorar») seguía escribiendo «0.5»: el mismo parte, con dos
// cantidades distintas según quién lo mirase. Se pinta con `fmtNumeroEs`, la gemela del PDF.
//
// QUÉ MIRA: la vista montada en el banco, abriendo el parte con su fila. Es sólo cómo se LEE: el último
// caso exige que el importe y el total sigan saliendo del número de verdad.
import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { cargarDashboard, pintarVista, todos } from './_banco-vistas.mjs';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

export const MUTACIONES_QUE_ME_TUMBAN = [
  {
    fichero: 'public/dashboard/js/parteOficinaView.js',
    de: "x.l.unds === null ? '—' : fmtNumeroEs(x.l.unds)",
    a: "x.l.unds === null ? '—' : String(x.l.unds)",
    cae: 'SCRUM-1823 · ① la oficina lee «0,5», como el parte firmado y su PDF',
  },
];

const NAV = { userAgent: 'banco', language: 'es-ES', onLine: true, serviceWorker: { register: async () => ({}) } };
const PARTE = {
  id: 1823, numero: 'PT-1823', clienteNombre: 'Cliente Ejemplo', obra: null,
  puedeEditarPrecios: { ok: true },
  lineas: [
    { id: 1, bloque: 'mano_obra', descripcion: 'ZZ media hora', unds: 0.5, precioUnitario: 30, importe: 15 },
    { id: 2, bloque: 'materiales', descripcion: 'ZZ tubo', unds: 2, precioUnitario: 3.5, importe: 7 },
    { id: 3, bloque: 'materiales', descripcion: 'ZZ sin cantidad', unds: null, precioUnitario: null, importe: null },
  ],
};

async function abrirElParte() {
  const fetch = async (url) => {
    const u = String(url);
    let cuerpo = [];
    if (/\/oficina\/pendientes$/.test(u)) cuerpo = { pendientes: [{ id: PARTE.id, numero: PARTE.numero, lineas: PARTE.lineas }], firmadosLeidos: 1 };
    else if (/\/admin\/partes\/1823\/oficina$/.test(u)) cuerpo = PARTE;
    return { ok: true, status: 200, headers: { get: () => 'application/json' }, json: async () => cuerpo, text: async () => JSON.stringify(cuerpo), blob: async () => ({}) };
  };
  const b = cargarDashboard(RAIZ, { red: { navigator: NAV, fetch } });
  const v = await pintarVista(b, 'renderPartesOficinaView');
  assert.equal(v.error, null, `🔴 la vista revienta: ${v.error && v.error.message}`);
  const fila = todos(v.contenedor).find((n) => n.className === 'customers-card' && (n._oyentes.click || []).length > 0);
  assert.ok(fila, 'CIEGO: la lista no pinta la fila del parte');
  fila.disparar('click');
  for (let i = 0; i < 25; i++) await new Promise((r) => setImmediate(r));
  return v.contenedor;
}

const deClase = (c, clase) => todos(c).filter((n) => String(n.className).split(/\s+/).includes(clase));
const textos = (c, clase) => deClase(c, clase).filter((n) => {
  const p = n.parentNode;
  return p && String(p.className).split(/\s+/).includes('po-linea');
}).map((n) => String(n.textContent).trim());

test('SCRUM-1823 · ① la oficina lee «0,5», como el parte firmado y su PDF', async () => {
  const cantidades = textos(await abrirElParte(), 'po-col-cant');
  // Tres líneas: si salen menos, el banco no ha pintado el parte y no hay nada que juzgar.
  assert.equal(cantidades.length, 3, `CIEGO: se esperaban 3 cantidades y el banco pinta ${cantidades.length}`);
  assert.deepEqual(cantidades, ['0,5', '2', '—'],
    '🔴 la cantidad no se lee con coma: el mismo parte dice «0,5» firmado y otra cosa en la oficina');
});

test('SCRUM-1823 · ② sólo cambia cómo se lee: el importe de la línea sale del número', async () => {
  const importes = textos(await abrirElParte(), 'po-col-importe').map((t) => t.replace(/\s/g, ' '));
  assert.deepEqual(importes, ['15,00 €', '7,00 €', '—'], '🔴 el importe de una línea ha cambiado');
});
