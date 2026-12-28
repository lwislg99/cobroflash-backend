// tests/scrum1762be-firma-con-cambio-sin-subir.test.mjs — SCRUM-1762be
//
// Al firmar un parte CORRIENTE sin cobertura, con una nota o una línea sin subir, se decía «No hace falta volver a firmar». Si el
// cambio sube antes que la firma, sí hace falta. La pantalla y la cola son las reales; la red y el almacén del móvil, dobles.
// Lo que NO mide: el orden en que sube cada cosa, que no cambia. El parte con lista está en `scrum2198ae`.
import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { firmaDePrueba } from './_imagenes-de-prueba.mjs';
import { cargarDashboard, todos } from './_banco-vistas.mjs';

const RAIZ = path.resolve(import.meta.dirname, '..');
export const MUTACIONES_QUE_ME_TUMBAN = [
  { fichero: 'public/dashboard/js/parteDetailView.js', de: 'quedaAlgoSinSubir: !!(o.hayCambioSinGuardar === true', a: 'quedaAlgoSinSubir: !!(parte.checklist && o.hayCambioSinGuardar === true', cae: 'una nota sin subir' },
  { fichero: 'public/dashboard/js/parteDetailView.js', de: 'quedaAlgoSinSubir: !!(o.hayCambioSinGuardar === true', a: 'quedaAlgoSinSubir: !!(true', cae: 'sin nada pendiente' },
  { fichero: 'public/dashboard/js/albaranDetailView.js', de: 'estado && estado.encolada && estado.quedaAlgoSinSubir) return', a: 'estado && estado.quedaAlgoSinSubir) return', cae: 'si la firma no se pudo guardar' },
];
const VALE = 'Sin conexión. La firma está guardada en este móvil y se enviará cuando vuelva la señal con YaQu abierto. No hace falta volver a firmar.';
const QUIZA_NO = 'Sin conexión. La firma está guardada en este móvil. Hay un cambio del parte sin subir: puede que tengas que volver a firmar.';
const SIGUE_EN_PANTALLA = 'No se ha podido conectar. La firma sigue en pantalla: inténtalo otra vez cuando tengas señal.';
const PARTE = {
  id: 7, numero: 'PT-7', clienteNombre: 'Cliente', fecha: '2026-12-28T08:00:00.000Z', obra: 'Garaje', referencia: null, entrada: null, salida: null,
  desplazamientos: null, kilometros: null, tecnicos: [], tipo: 'reparacion_asistencia', notas: null, estado: 'borrador', huella: 'h0',
  lineas: [{ id: 'l1', bloque: 'materiales', unds: 2, descripcion: 'Cable' }], firmoElCliente: false, firmoElTecnico: false,
  puedeEditarContenido: { ok: true, motivo: null }, puedeEditarPrecios: { ok: true, motivo: null },
};
const esperar = async (n = 40) => { for (let i = 0; i < n; i++) await new Promise((r) => setTimeout(r, 0)); };
const con = (c, a, v) => todos(c).filter((x) => x.getAttribute && x.getAttribute(a) !== null && (v === undefined || x.getAttribute(a) === v));

/** Abre el parte con red, la quita, hace `cambio` y firma `quien`. Devuelve lo que dice el pad y la cola. */
async function firmarSinRed(quien, cambio, { sinAlmacen = false } = {}) {
  const b = cargarDashboard(RAIZ);
  const G = b.ctx.GUARDADO;
  const cola = [];
  let hayRed = true;
  const pedir = async (url) => {
    if (!hayRed) throw Object.assign(new Error('red'), { sinRed: true });
    return /^\/admin\/partes\/7$/.test(url) ? JSON.parse(JSON.stringify(PARTE)) : [];
  };
  const almacen = {};
  Object.assign(b.ctx, {
    localStorage: { getItem: (k) => (k in almacen ? almacen[k] : null), setItem: (k, v) => { almacen[k] = String(v); }, removeItem: (k) => { delete almacen[k]; } },
    leerFirmasPendientes: async () => ({ estado: G, firmas: cola.slice() }),
    guardarFirmaPendiente: async (f) => { if (sinAlmacen) return { estado: 'NO_GUARDADO' }; cola.push(f); return { estado: G }; },
    quitarFirmaPendiente: async () => ({ estado: G }), leerRechazosDeFirma: async () => ({ estado: G, rechazos: [] }), guardarRechazoDeFirma: async () => ({ estado: G }),
    olvidarRechazoDeFirma: async () => ({ estado: G }), hayEspacioParaOtraFirma: async () => ({ estado: 'hay' }), confirm: () => true, apiRequest: pedir,
  });
  b.ctx.setInterval = () => 1;
  const c = b.mk('div');
  b.ctx.document.body.appendChild(c);
  const pads = [];
  await b.ctx.renderParteDetailView(c, 7, { apiRequest: pedir, abrirPad: (p) => pads.push(p) });
  await esperar();
  hayRed = false;
  if (cambio) {
    const [campo, cual, valor] = cambio;
    const casilla = con(c, campo, cual)[0];
    assert.ok(casilla, `SUELO: no hay ${campo}`);
    casilla.value = valor; casilla.disparar('input'); casilla.disparar('change');
    await esperar();
  }
  con(c, quien === 'cliente' ? 'data-parte-firmar' : 'data-parte-firmar-tecnico')[0].disparar('click');
  await esperar();
  assert.equal(pads.length, 1, 'SUELO: el pad no se ha abierto');
  let dice = null;
  try { await pads[0].onConfirm(firmaDePrueba(quien), { firmadoPorNombre: quien, firmadoPorCalidad: 'el_propio_cliente' }); } catch (e) { dice = e.message; }
  return { dice, cola, aviso: pads[0].albaran.aviso, T: b.ctx.PARTE_TEXTOS };
}
const NOTA = ['data-parte-campo', 'notas', 'Escrito sin red'];
const LINEA = ['data-linea-unds', '0', '4'];

async function avisaDeQueQuizaNoValga(quien, cambio) {
  const r = await firmarSinRed(quien, cambio);
  assert.equal(r.dice, QUIZA_NO);
  assert.equal(r.aviso, r.T.cambioSinGuardarAlFirmar, 'antes de firmar avisa como siempre');
  assert.equal(r.cola.length, 1, 'la firma se guarda igual');
  assert.equal('lista' in r.cola[0], false, 'y viaja igual que antes');
  assert.equal(r.cola[0].huella, 'h0');
}
test('1762be · el cliente firma con una nota sin subir: no se promete que valga', () => avisaDeQueQuizaNoValga('cliente', NOTA));
test('1762be · el técnico firma con una nota sin subir: no se promete que valga', () => avisaDeQueQuizaNoValga('tecnico', NOTA));
test('1762be · el cliente firma con una línea sin subir: no se promete que valga', () => avisaDeQueQuizaNoValga('cliente', LINEA));

test('1762be · sin nada pendiente, la frase de siempre', async () => {
  const r = await firmarSinRed('cliente', null);
  assert.equal(r.dice, VALE);
  assert.equal(r.cola.length, 1);
});
test('1762be · si la firma no se pudo guardar en el móvil, no se dice que está guardada', async () => {
  const r = await firmarSinRed('cliente', NOTA, { sinAlmacen: true });
  assert.equal(r.dice, SIGUE_EN_PANTALLA);
  assert.equal(r.cola.length, 0);
});
