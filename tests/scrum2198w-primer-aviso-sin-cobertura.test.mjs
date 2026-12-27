// SCRUM-2198w · EL PRIMER AVISO SIN COBERTURA DICE QUE NO SE HA PERDIDO, Y SOLO DONDE ES VERDAD.
//
// Desde 2198r lo escrito en un parte sin red se queda en el móvil y sube solo, pero el aviso seguía mandando repetirlo. Texto aprobado
// por el fundador el 27-dic-2026. Sale si es fallo de red, si la copia ha quedado de verdad y si eso se reintenta solo; si no, el de siempre.
import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { cargarDashboard, todos } from './_banco-vistas.mjs';

const RAIZ = path.resolve(import.meta.dirname, '..');

export const MUTACIONES_QUE_ME_TUMBAN = [
  { fichero: 'public/dashboard/js/parteDetailView.js', de: 'if (seGuardaraSolo && fallo && fallo.sinRed === true) return TEXTOS.sinConexionSeQuedaAqui;', a: '', cae: '① un campo' },
  { fichero: 'public/dashboard/js/parteDetailView.js', de: 'if (seGuardaraSolo && fallo && fallo.sinRed === true) return TEXTOS.sinConexionSeQuedaAqui;', a: 'if (seGuardaraSolo) return TEXTOS.sinConexionSeQuedaAqui;', cae: '② un fallo de YaQu' },
  { fichero: 'public/dashboard/js/parteDetailView.js', de: 'solo && textoDelReintento(), enElMovil && !!escrito.campos[nombre]);', a: 'solo && textoDelReintento(), true);', cae: '② si el móvil no lo ha podido guardar' },
  { fichero: 'public/dashboard/js/parteDetailView.js', de: 'repintar(e && e.sinRed === true && enElMovil ? TEXTOS.sinConexionSeQuedaAqui : TEXTOS.noSeGuardoElCambio, tecleado);', a: 'repintar(TEXTOS.noSeGuardoElCambio, tecleado);', cae: '① un punto' },
  { fichero: 'public/dashboard/js/parteDetailView.js', de: 'repintar(e && e.sinRed === true && enElMovil ? TEXTOS.sinConexionSeQuedaAqui : TEXTOS.noSeGuardoElCambio, tecleado);', a: 'repintar(e && e.sinRed === true ? TEXTOS.sinConexionSeQuedaAqui : TEXTOS.noSeGuardoElCambio, tecleado);', cae: '② si el móvil no lo ha podido guardar' },
  { fichero: 'public/dashboard/js/parteDetailView.js', de: 'repintar(e && e.sinRed === true && enElMovil ? ', a: 'repintar(enElMovil ? ', cae: '② un fallo de YaQu' },
];

const NUEVO = 'Sin conexión. Se queda en este móvil y se guardará solo cuando vuelva.';
const SIEMPRE = 'No se ha podido guardar el cambio — vuelve a intentarlo';
const copia = (x) => JSON.parse(JSON.stringify(x));
const attr = (n, a) => (n && n.getAttribute ? n.getAttribute(a) : null);
const con = (c, a, v) => todos(c).filter((x) => attr(x, a) !== null && (v === undefined || attr(x, a) === v));
const pausa = (ms = 15) => new Promise((r) => setTimeout(r, ms));
const sinRed = () => Object.assign(new Error('Failed to fetch'), { sinRed: true });
const HOY = '2026-12-27';

async function abrir({ lleno = false, tiempo } = {}) {
  const s = { falla: null, parte: {
    id: 7, numero: 'PT-7', clienteNombre: 'Cliente', jobId: 70, fecha: `${HOY}T08:00:00.000Z`, obra: 'Obra', referencia: '', entrada: '', salida: '',
    desplazamientos: 1, kilometros: null, tecnicos: ['Uno'], tipo: null, notas: '', estado: 'borrador', lineas: [], fotos: [], huella: 'h1', queHayQueHacerPropio: ['Caldera'],
    firmoElCliente: false, firmoElTecnico: false, puedeEditarContenido: { ok: true, motivo: null }, puedeEditarPrecios: { ok: true, motivo: null }, ...(tiempo ? { tiempo } : {}),
  } };
  const b = cargarDashboard(RAIZ);
  const teclas = {}; const relojes = [];
  b.ctx.localStorage = {
    get length() { return Object.keys(teclas).length; }, key: (i) => Object.keys(teclas)[i] ?? null, getItem: (k) => teclas[k] ?? null,
    setItem: (k, v) => { if (lleno) throw new Error('QuotaExceededError'); teclas[k] = String(v); }, removeItem: (k) => { delete teclas[k]; },
  };
  Object.assign(b.ctx, { appMerchantId: 1, appUserRole: 'admin', setInterval: (fn, ms) => { relojes.push([fn, ms]); return relojes.length; }, clearInterval() {} });
  const c = b.mk('div'); b.ctx.document.body.appendChild(c);
  const apiRequest = async (ruta, op = {}) => {
    if (s.falla) throw s.falla;
    if (op.method && op.body) Object.assign(s.parte, JSON.parse(op.body));
    return copia(s.parte);
  };
  await b.ctx.renderParteDetailView(c, 7, { apiRequest }); await pausa();
  return {
    s, c, teclas,
    escribir: async (n, v) => { const x = con(c, 'data-parte-campo', n)[0]; x.value = v; x.disparar('change'); await pausa(); },
    punto: async (v) => { con(c, 'data-parte-punto-nuevo')[0].value = v; con(c, 'data-parte-punto-anadir')[0].click(); await pausa(); },
    avisos: (a = 'data-parte-campo-no-guardado') => con(c, a).map((x) => x.textContent).filter(Boolean),
    vuelve: async () => { s.falla = null; relojes.filter(([, ms]) => ms === 30000).forEach(([fn]) => fn()); await pausa(30); },
  };
}

test('2198w ① un campo escrito sin red: se dice que se queda aquí, y es verdad', async () => {
  for (const [n, v] of [['notas', 'Cuadro cambiado'], ['salida', '09:35'], ['desplazamientos', '3'], ['tecnicos', 'Uno, Dos']]) {
    const f = await abrir(); f.s.falla = sinRed();
    await f.escribir(n, v);
    assert.deepEqual(f.avisos(), [NUEVO], n);
    assert.ok(f.teclas.yaqu_parte_escrito_7, '🔴 dice que se queda y no está');
    await f.vuelve();
    assert.equal(String(f.s.parte[n]).replace(',', ', '), v, '🔴 dice que se guardará solo y no se guarda');
    assert.deepEqual(f.avisos(), []);
  }
});

test('2198w ① un punto añadido sin red, igual', async () => {
  const f = await abrir(); f.s.falla = sinRed();
  await f.punto('Mirar el cuadro');
  assert.deepEqual(f.avisos('data-parte-punto-aviso'), [NUEVO]);
  assert.match(f.teclas.yaqu_parte_escrito_7, /Mirar el cuadro/);
  await f.vuelve();
  assert.deepEqual(f.s.parte.queHayQueHacerPropio, ['Caldera', 'Mirar el cuadro']);
});

test('2198w ② un fallo de YaQu no es falta de conexión: el de siempre', async () => {
  // Con un 4xx la ficha se relee y dice lo suyo: lo cubren scrum1302b y scrum2198r.
  const f = await abrir(); f.s.falla = Object.assign(new Error('API'), { status: 500, code: 'error' });
  await f.escribir('notas', 'x');
  assert.deepEqual(f.avisos(), [SIEMPRE]);
  const g = await abrir(); g.s.falla = f.s.falla;
  await g.punto('y');
  assert.deepEqual(g.avisos('data-parte-punto-aviso'), [SIEMPRE]);
  const h = await abrir(); h.s.falla = Object.assign(new Error('vencida'), { incierto: true });
  await h.punto('y');
  assert.deepEqual(h.avisos('data-parte-punto-aviso'), [SIEMPRE], 'no se sabe si llegó');
});

test('2198w ② si el móvil no lo ha podido guardar, no se dice que se queda', async () => {
  const f = await abrir({ lleno: true }); f.s.falla = sinRed();
  await f.escribir('notas', 'x');
  assert.deepEqual(f.avisos(), [SIEMPRE]);
  const g = await abrir({ lleno: true }); g.s.falla = sinRed();
  await g.punto('y');
  assert.deepEqual(g.avisos('data-parte-punto-aviso'), [SIEMPRE]);
});

test('2198w ② los gestos que no se conservan siguen con el de siempre: quitar un punto y empezar el tiempo', async () => {
  const f = await abrir({ tiempo: { hoy: HOY, totalCerradosMin: 0, tramos: [] } }); f.s.falla = sinRed();
  con(f.c, 'data-parte-punto-quitar')[0].click(); await pausa();
  assert.deepEqual(f.avisos('data-parte-punto-aviso'), [SIEMPRE]);
  con(f.c, 'data-tramo-empezar')[0].click(); await pausa();
  assert.deepEqual(f.avisos('data-tramo-aviso'), [SIEMPRE]);
});
