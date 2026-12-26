// SCRUM-2176 · ABRIR YAQU MIENTRAS EL SERVIDOR NO ESTÁ NO ES NI «SESIÓN CADUCADA» NI «SIN COBERTURA».
//
// Medido el 23-dic-2026 con un corte de 10 s: un 502 mandaba al login con la sesión viva, sin respuesta
// salía «Sin cobertura» con el móvil conectado, y nada se recuperaba solo.
//
// Aquí se ejecuta `arranqueSinCobertura.js` de verdad con un reloj de mentira, y las funciones de `app.js`
// en el banco de vistas. El arranque ENTERO se ve en un navegador: `docs/master/SCRUM-2176.md`.
import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { createRequire } from 'node:module';
import { cargarDashboard } from './_banco-vistas.mjs';

const RAIZ = path.resolve(import.meta.dirname, '..');
const A = createRequire(import.meta.url)(path.join(RAIZ, 'public/dashboard/js/arranqueSinCobertura.js'));

/** Las mutaciones que tumban este test (contrato de `scripts/meta-guard-mutaciones.mjs`). */
export const MUTACIONES_QUE_ME_TUMBAN = [
  {
    fichero: 'public/dashboard/js/arranqueSinCobertura.js',
    de: 'var SERVIDOR_NO_DISPONIBLE = [502, 503, 504];',
    a: 'var SERVIDOR_NO_DISPONIBLE = [];',
    cae: 'SCRUM-2176 · 🔴 502, 503 y 504 no llevan al login; las demás respuestas, sí',
  },
  {
    fichero: 'public/dashboard/js/arranqueSinCobertura.js',
    de: 'error.sinRed === true && enLinea === false;',
    a: 'error.sinRed === true;',
    cae: 'SCRUM-2176 · 🔴 «Sin cobertura» es solo del móvil sin red',
  },
  {
    fichero: 'public/dashboard/js/arranqueSinCobertura.js',
    de: 'hechos < ESPERAS_DE_REINTENTO_MS.length;',
    a: 'true;',
    cae: 'SCRUM-2176 · 🔴 reintenta a los 2, 4, 8 y 15 s, para, y «Reintentar» empieza otra vez',
  },
  {
    fichero: 'public/dashboard/js/arranqueSinCobertura.js',
    de: 'return await pedir();',
    a: 'pedir().catch(() => {}); return await pedir();',
    cae: 'SCRUM-2176 · 🔴 nunca hay dos peticiones a la vez, ni pegadas, aunque el servidor no conteste',
  },
  {
    fichero: 'public/dashboard/js/arranqueSinCobertura.js',
    de: "if (decidirArranque(e, null).destino === 'login') { irAlLogin(); return null; }",
    a: '',
    cae: 'SCRUM-2176 · 🔴 si al reintentar contesta un 401, al login y se acabó',
  },
  {
    fichero: 'public/dashboard/js/app.js',
    de: "|| document.querySelector('.firma-pad')) return;",
    a: ') return;',
    cae: 'SCRUM-2176 · 🔴 al volver se carga el Inicio, salvo que escriba, firme, tenga una ventana o esté en otra pantalla',
  },
  {
    fichero: 'public/dashboard/js/app.js',
    de: 'if (!me || cerrandoSesion) return null;',
    a: 'if (!me) return null;',
    cae: 'SCRUM-2176 · 🔴 una respuesta que llega tras «Salir» no vuelve a guardar la sesión en el móvil',
  },
  {
    fichero: 'public/dashboard/js/app.js',
    de: "if (!window.atajoNuevo?.sePuedeDisparar({ key: 'n', target: document.activeElement }, document)) return;",
    a: '',
    cae: 'SCRUM-2176 · 🔴 al volver se carga el Inicio, salvo que escriba, firme, tenga una ventana o esté en otra pantalla',
  },
  {
    fichero: 'public/dashboard/js/app.js',
    de: '  precargaUltimoIntento = 0;\n',
    a: '',
    cae: 'SCRUM-2176 · 🔴 al contestar se quita el aviso, se piden los albaranes que fallaron y se suelta el desplazamiento',
  },
  {
    fichero: 'public/dashboard/js/app.js',
    de: "    history.scrollRestoration = 'manual';\n",
    a: '',
    cae: 'SCRUM-2176 · 🔴 al contestar se quita el aviso, se piden los albaranes que fallaron y se suelta el desplazamiento',
  },
  {
    fichero: 'public/dashboard/js/arranqueSinCobertura.js',
    de: '      hechos = 0;\n',
    a: '      hechos += 1;\n',
    cae: 'SCRUM-2176 · 🔴 reintenta a los 2, 4, 8 y 15 s, para, y «Reintentar» empieza otra vez',
  },
];

const sinRed = () => Object.assign(new Error('Failed to fetch'), { sinRed: true });
const conStatus = (s) => Object.assign(new Error('API ' + s), { status: s });
const ME = { merchantId: 7, name: 'QA', userRole: 'admin' };

/**
 * Reloj de mentira. `respuestas[i]` es lo que pasa en el intento i: un error (se lanza) o la sesión.
 * `gestos` dice en qué esperas SIN límite pulsa la persona; sin más gestos, la serie se queda parada.
 */
function banco(respuestas, { tarda = 0, gestos = 0, enLinea = () => true } = {}) {
  const v = { t: 0, pedidas: [], avisos: [], aLaVez: 0, maxALaVez: 0, login: 0, parada: false };
  let acabada;
  v.fin = new Promise((r) => { acabada = r; });
  A.insistirHastaQueConteste(respuestas.shift(), {
    enLinea,
    avisar: (a) => { if (v.avisos.at(-1) !== a) v.avisos.push(a); },
    irAlLogin: () => { v.login += 1; },
    esperar: async (ms) => {
      if (ms !== null) { v.t += ms; return false; }
      if (gestos-- > 0) return true;
      v.parada = true; acabada('parada');
      return new Promise(() => {});
    },
    pedir: async () => {
      if (v.pedidas.length > 40) { acabada('bucle'); return new Promise(() => {}); }
      v.pedidas.push(v.t / 1000);
      v.maxALaVez = Math.max(v.maxALaVez, ++v.aLaVez);
      await new Promise((r) => setImmediate(r));
      v.t += tarda; v.aLaVez -= 1;
      const r = respuestas.length > 1 ? respuestas.shift() : respuestas[0];
      if (r instanceof Error) throw r;
      return r;
    },
  }).then(acabada);
  return v;
}

test('SCRUM-2176 · los dos textos firmados, carácter a carácter', () => {
  assert.equal(A.AVISO_REINTENTANDO, 'YaQu no responde ahora mismo. Lo estamos intentando otra vez.');
  assert.equal(A.AVISO_NO_RESPONDE, 'YaQu no responde ahora mismo. Vuelve a intentarlo en un minuto.');
});

test('SCRUM-2176 · 🔴 502, 503 y 504 no llevan al login; las demás respuestas, sí', () => {
  for (const s of [502, 503, 504]) {
    assert.deepEqual(A.decidirArranque(conStatus(s), ME), { destino: 'servidor-no-responde', me: ME }, `🔴 un ${s} echa a la persona`);
    assert.deepEqual(A.decidirArranque(conStatus(s), null), { destino: 'servidor-no-responde', me: null });
  }
  for (const s of [400, 401, 403, 404, 429, 500, 501, 505]) {
    assert.deepEqual(A.decidirArranque(conStatus(s), ME), { destino: 'login' }, `🔴 un ${s} ya no manda al login`);
  }
});

test('SCRUM-2176 · 🔴 «Sin cobertura» es solo del móvil sin red', () => {
  assert.equal(A.esFaltaDeCobertura(sinRed(), false), true);
  assert.equal(A.esFaltaDeCobertura(sinRed(), true), false, '🔴 se culpa al móvil de un servidor que no contesta');
  assert.equal(A.esFaltaDeCobertura(conStatus(502), false), false, '🔴 un 502 es una respuesta: hay red');
});

test('SCRUM-2176 · 🔴 reintenta a los 2, 4, 8 y 15 s, para, y «Reintentar» empieza otra vez', async () => {
  const v = banco([conStatus(502), conStatus(502)]);
  assert.equal(await v.fin, 'parada', '🔴 no para nunca');
  assert.deepEqual(v.pedidas, [2, 4, 8, 15]);
  assert.deepEqual(v.avisos, ['reintentando', 'agotado']);

  const otra = banco([sinRed(), sinRed()], { gestos: 1 });
  assert.equal(await otra.fin, 'parada');
  assert.deepEqual(otra.pedidas, [2, 4, 8, 15, 15, 17, 19, 23, 30], '🔴 «Reintentar» no pide al momento y repite la serie');
  assert.deepEqual(otra.avisos, ['reintentando', 'agotado', 'reintentando', 'agotado']);
});

test('SCRUM-2176 · en cuanto contesta devuelve la sesión y no pide más', async () => {
  const v = banco([conStatus(503), conStatus(502), ME]);
  assert.deepEqual(await v.fin, ME);
  assert.deepEqual(v.pedidas, [2, 4]);
});

test('SCRUM-2176 · 🔴 nunca hay dos peticiones a la vez, ni pegadas, aunque el servidor no conteste', async () => {
  const v = banco([sinRed(), sinRed()], { tarda: 10000 });
  assert.equal(await v.fin, 'parada');
  assert.equal(v.maxALaVez, 1, '🔴 dos peticiones en paralelo');
  assert.deepEqual(v.pedidas, [2, 14, 28, 45], '🔴 los intentos salen pegados al vencer el anterior');
});

test('SCRUM-2176 · sin red de verdad no insiste: espera a la red, y si entonces falla el servidor cambia el aviso', async () => {
  const quieto = banco([sinRed(), ME], { enLinea: () => false });
  assert.equal(await quieto.fin, 'parada');
  assert.deepEqual([quieto.pedidas, quieto.avisos], [[], ['sin-cobertura']]);

  let red = false;
  const v = banco([sinRed(), conStatus(502), ME], { gestos: 1, enLinea: () => { const antes = red; red = true; return antes; } });
  assert.deepEqual(await v.fin, ME);
  assert.deepEqual(v.avisos, ['sin-cobertura', 'reintentando']);
});

test('SCRUM-2176 · 🔴 si al reintentar contesta un 401, al login y se acabó', async () => {
  const v = banco([conStatus(502), conStatus(401)]);
  assert.equal(await v.fin, null);
  assert.deepEqual([v.login, v.pedidas], [1, [2]]);
});

test('SCRUM-2176 · 🔴 al volver se carga el Inicio, salvo que escriba, firme, tenga una ventana o esté en otra pantalla', () => {
  const { ctx } = cargarDashboard(RAIZ);
  let cargas = 0;
  ctx.renderHomeView = () => { cargas += 1; };
  const prueba = (vista, foco, clase) => {
    cargas = 0;
    ctx.window.appState = { view: vista };
    ctx.document.activeElement = foco ? ctx.document.createElement(foco) : ctx.document.body;
    let caja = null;
    if (clase) { caja = ctx.document.createElement('div'); caja.className = clase; ctx.document.body.appendChild(caja); }
    ctx.repintarInicioSiNadieTrabaja();
    caja?.remove();
    return cargas;
  };
  assert.equal(prueba('home'), 1, 'SUELO: en Inicio y sin hacer nada, se carga');
  assert.equal(prueba('home', 'input'), 0, '🔴 está escribiendo');
  assert.equal(prueba('home', 'textarea'), 0, '🔴 está escribiendo');
  assert.equal(prueba('home', null, 'firma-pad'), 0, '🔴 está firmando');
  assert.equal(prueba('home', null, 'modal-overlay'), 0, '🔴 tiene una ventana abierta');
  assert.equal(prueba('jobs'), 0, '🔴 estaba en otra pantalla');
  assert.equal(prueba('home'), 1, 'SUELO: y después sigue cargándose');
});

test('SCRUM-2176 · 🔴 una respuesta que llega tras «Salir» no vuelve a guardar la sesión en el móvil', async () => {
  const guardadas = async (sale) => {
    const { ctx } = cargarDashboard(RAIZ);
    let n = 0;
    ctx.guardarCopiaDeSesion = () => { n += 1; };
    ctx.esperarOGesto = async () => false;
    ctx.history = {}; // el banco no lo trae
    ctx.apiRequest = async () => ME;
    ctx.purgarDatosLocales = async () => {};
    ctx.fetch = async () => ({ ok: true });
    if (sale) await ctx.logout();
    const r = await ctx.esperarAlServidor(conStatus(502));
    return { n, r };
  };
  assert.deepEqual(await guardadas(false), { n: 1, r: ME }, 'SUELO: sin salir, se guarda');
  assert.deepEqual(await guardadas(true), { n: 0, r: null });
});

test('SCRUM-2176 · 🔴 al contestar se quita el aviso, se piden los albaranes que fallaron y se suelta el desplazamiento', async () => {
  const { ctx } = cargarDashboard(RAIZ);
  let precargas = 0;
  ctx.precargarAlbaranes = async () => { precargas += 1; return { estado: 'NADA', n: 0 }; };
  ctx.history = {};
  await ctx.precargarSiTocaAhora();
  assert.equal(precargas, 1, 'SUELO: la del arranque, que es la que falló');
  const vistos = [];
  const aviso = () => ctx.document.getElementById('sin-cobertura-banner');
  ctx.esperarOGesto = async () => { vistos.push([!!aviso(), ctx.history.scrollRestoration]); return false; };
  ctx.apiRequest = async () => ME;
  await ctx.esperarAlServidor(conStatus(502));
  assert.deepEqual(vistos, [[true, 'manual']], '🔴 mientras se reintenta no hay aviso, o Chrome puede taparlo al recargar');
  assert.equal(aviso(), null, '🔴 el aviso se queda puesto');
  assert.equal(ctx.history.scrollRestoration, 'auto');
  assert.equal(precargas, 2, '🔴 el Inicio seguiría diciendo que no se han podido preparar los albaranes');
});
