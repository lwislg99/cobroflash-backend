// tests/scrum2026-inicio-franja-dice-lo-que-mide.test.mjs — SCRUM-2026
//
// LA VÍCTIMA: el profesional que entra al panel y lee en Inicio «No hay nada que llevarte: no tienes
// trabajos abiertos ni agendados.» justo encima de «PARA HOY · 1 trabajo», con 18 trabajos sin cerrar
// en Trabajos. Es lo primero que lee, y le dice lo contrario de lo que tiene (S6, 11-dic, cuenta +qa).
//
// LA CAUSA, medida en yaqu.app el 21-dic con la cuenta 46 (solo GET):
//   · la franja sale de la PRECARGA (`GET /admin/precarga`): albaranes EMITIDOS de los trabajos
//     agendados hoy o mañana o tocados en los últimos 7 días. Devolvió `LISTA` con 0 albaranes y
//     `trabajos.total = 1`, y el cliente lo convierte en `NADA_QUE_PRECARGAR`;
//   · «Para hoy» sale de `GET /admin/jobs` (en curso + agendado hoy): 20 trabajos, 18 sin cerrar.
// «No hay nada que llevarte» era cierto (cero albaranes por firmar). «No tienes trabajos abiertos ni
// agendados» no lo mide nadie: la precarga cuenta ALBARANES, no trabajos. La frase decía más de lo
// que mide su fuente.
//
// EL ARREGLO, sin texto nuevo: el texto firmado (SCRUM-357) solo se pinta cuando su segunda mitad es
// CIERTA, que es lo que sabe la lista de trabajos que Inicio ya pide para «Para hoy»: llegó, y no trae
// ninguno sin cerrar. Si trae alguno, o no se sabe (no llegó, falló o viene cortada en su tope), la
// franja no afirma nada. «Llevas N albaranes» y «No hemos podido…» no cambian.
import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { cargarDashboard, pintarVista, todos } from './_banco-vistas.mjs';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

export const MUTACIONES_QUE_ME_TUMBAN = [
  { // Se quita la condición: vuelve a pintarse el texto con trabajos abiertos.
    fichero: 'public/dashboard/js/homeView.js',
    de: 'if (medida && medida.estado === nada && trabajosSinCerrarDelInicio !== 0) {',
    a: 'if (false) {',
    cae: 'SCRUM-2026 · ① con trabajos sin cerrar, la franja no dice «no tienes trabajos abiertos» (la precarga llega antes)',
  },
  { // Lo desconocido se toma por cero: con la lista caída se afirma que no hay trabajos.
    fichero: 'public/dashboard/js/homeView.js',
    de: 'trabajosSinCerrarDelInicio !== 0) {',
    a: 'trabajosSinCerrarDelInicio !== 0 && trabajosSinCerrarDelInicio !== undefined) {',
    cae: 'SCRUM-2026 · ③ si la lista de trabajos no llega, la franja no afirma nada',
  },
  { // La lista cortada en su tope se lee como completa.
    fichero: 'public/dashboard/js/homeView.js',
    de: 'if (n === 0 && jobs.length >= TOPE_DE_LA_LISTA_DE_TRABAJOS) return undefined;',
    a: '',
    cae: 'SCRUM-2026 · ④ una lista cortada en su tope no prueba que no haya trabajos abiertos',
  },
  { // Al llegar la lista, la franja no se repinta.
    fichero: 'public/dashboard/js/homeView.js',
    de: '  trabajosSinCerrarDelInicio = contarTrabajosSinCerrar(jobs);\n  pintarPrecargaEnHome();',
    a: '  trabajosSinCerrarDelInicio = contarTrabajosSinCerrar(jobs);',
    cae: 'SCRUM-2026 · ② CONTROL POSITIVO: sin trabajos sin cerrar, el texto firmado sigue saliendo',
  },
];

const FRASE = 'no tienes trabajos abiertos ni agendados';

/** Mediodía LOCAL de hoy + `dias` (el «hoy» de `mismoDiaLocal`, jobsView.js). */
function mediodia(dias) {
  const d = new Date();
  d.setHours(12, 0, 0, 0);
  d.setDate(d.getDate() + dias);
  return d.toISOString();
}
const HOY = { id: 2, status: 'agendado', scheduledAt: mediodia(0), customer: { name: 'Ana Inventada' } };
const SIN_AGENDAR = { id: 3, status: 'pendiente_agendar', scheduledAt: null, customer: { name: 'Benito Prueba' } };
const CERRADO = { id: 4, status: 'cerrado', scheduledAt: mediodia(-9), customer: { name: 'Carmen Cerrada' } };

const respirar = async () => { for (let i = 0; i < 12; i++) await new Promise((r) => setImmediate(r)); };
const texto = (n) => todos(n).map((x) => String(x.textContent || '')).join(' ').replace(/\s+/g, ' ').trim();

/**
 * Monta Inicio con `rol`. `trabajos` = `{ status, cuerpo }` de `GET /admin/jobs`. `antes` = la medida de
 * la precarga que ya estaba cuando se montó (la precarga va sin `await` desde app.js: puede llegar antes
 * o después que la lista). Devuelve el banco y dos lectores: la franja y «Para hoy».
 */
async function montar({ rol = 'admin', trabajos, antes } = {}) {
  const fetch = async (url) => {
    const u = String(url);
    let status = 200;
    let cuerpo = [];
    if (/\/admin\/jobs(\?|$)/.test(u)) {
      if (trabajos.retener) await trabajos.retener; // la lista llega DESPUÉS que el resto de Inicio
      ({ status, cuerpo } = trabajos);
    }
    else if (/\/admin\/metrics\/(home|inicio)$/.test(u)) {
      cuerpo = { pendingCount: 0, quotesAwaiting: 0, pendingRequests: 0, weekly: {}, sparkline: [], recentActivity: [] };
    } else if (/\/admin\/merchant/.test(u)) cuerpo = { id: 1, name: 'Taller', defaultCurrency: 'EUR', country: 'ES' };
    else if (/\/admin\/metrics\/(team|actividad-equipo)$/.test(u)) cuerpo = { hasTeam: false, members: [], inactive: [], sinAsignar: null, totalCollected: 0 };
    return {
      ok: status >= 200 && status < 300, status,
      headers: { get: () => 'application/json' },
      json: async () => cuerpo, text: async () => JSON.stringify(cuerpo),
    };
  };
  const b = cargarDashboard(RAIZ, {
    rol,
    red: { navigator: { userAgent: 'banco', language: 'es-ES', onLine: true, serviceWorker: { register: async () => ({}) } }, fetch },
  });
  b.ctx.appMerchantId = 1;
  b.ctx.appDocumentoSuelto = 'no';
  b.ctx.renderAppView = () => {};
  for (const id of ['req-badge', 'nav-quotes-badge', 'nav-invoices-badge']) {
    const g = b.mk('span');
    g.id = id;
    b.ctx.document.body.appendChild(g);
  }
  if (antes !== undefined) b.ctx.precargaUltimoResultado = antes;
  const v = await pintarVista(b, 'renderHomeView');
  if (v.error || v.noMedida) throw new Error(`Inicio no monta con rol ${rol}: ${(v.error && v.error.message) || v.noMedida}`);
  await respirar();
  const porId = (id) => todos(v.contenedor).find((n) => n.id === id || (n.getAttribute && n.getAttribute('id') === id)) || null;
  const franja = () => { const c = porId('home-precarga'); assert.ok(c, 'CIEGO: Inicio no tiene #home-precarga'); return String(c.innerHTML || ''); };
  const paraHoy = () => { const c = porId('home-hoy'); return c ? texto(c) : ''; };
  return { b, franja, paraHoy };
}

/** Lo que haría app.js al terminar la precarga: guarda la medida y repinta. */
function llegaLaPrecarga(b, resultado) {
  b.ctx.precargaUltimoResultado = resultado;
  b.ctx.pintarPrecargaEnHome(resultado);
}

const nada = (b) => ({ estado: b.ctx.NADA_QUE_PRECARGAR, n: 0 });

test('SCRUM-2026 · SUELO: el banco tiene las piezas y el texto firmado sigue siendo el que era', async () => {
  const { b } = await montar({ trabajos: { status: 200, cuerpo: [] } });
  for (const n of ['pintarPrecarga', 'pintarPrecargaEnHome', 'TEXTO_PRECARGA', 'NADA_QUE_PRECARGAR', 'PRECARGADO', 'NO_SE_PUDO']) {
    assert.notEqual(b.ctx[n], undefined, `CIEGO: no está publicada \`${n}\``);
  }
  assert.ok(String(b.ctx.TEXTO_PRECARGA.nada).includes(FRASE),
    'SUELO: el texto firmado de SCRUM-357 ya no lleva la frase que este ticket vigila; esta prueba mediría otra cosa');
});

/** ① La precarga ya estaba al montar Inicio; la lista trae trabajos sin cerrar y uno de hoy. */
async function precargaAntesConTrabajos(rol) {
  const m = await montar({ rol, trabajos: { status: 200, cuerpo: [HOY, SIN_AGENDAR, CERRADO] }, antes: { estado: 'NADA_QUE_PRECARGAR', n: 0 } });
  assert.match(m.paraHoy(), /1 trabajo/, `SUELO: «Para hoy» no cuenta el trabajo agendado hoy (${m.paraHoy()})`);
  assert.equal(m.franja().includes(FRASE), false,
    `🔴 Inicio dice «${FRASE}» con «${m.paraHoy()}» al lado y dos trabajos sin cerrar en la lista`);
}

/** ①b La precarga llega cuando la lista ya está pintada (el orden de app.js al terminar). */
async function precargaDespuesConTrabajos(rol) {
  const m = await montar({ rol, trabajos: { status: 200, cuerpo: [HOY, SIN_AGENDAR] } });
  llegaLaPrecarga(m.b, nada(m.b));
  assert.equal(m.franja().includes(FRASE), false, `🔴 al llegar la precarga, Inicio dice «${FRASE}» con trabajos abiertos`);
}

test('SCRUM-2026 · ① con trabajos sin cerrar, la franja no dice «no tienes trabajos abiertos» (la precarga llega antes)', () => precargaAntesConTrabajos('admin'));
test('SCRUM-2026 · ① con trabajos sin cerrar, la franja no dice «no tienes trabajos abiertos» (la precarga llega antes) · operario', () => precargaAntesConTrabajos('tecnico'));
test('SCRUM-2026 · ①b lo mismo si la precarga llega DESPUÉS que la lista', () => precargaDespuesConTrabajos('admin'));
test('SCRUM-2026 · ①b lo mismo si la precarga llega DESPUÉS que la lista · operario', () => precargaDespuesConTrabajos('tecnico'));

test('SCRUM-2026 · ② CONTROL POSITIVO: sin trabajos sin cerrar, el texto firmado sigue saliendo', async () => {
  // La precarga llega ANTES y la lista la ÚLTIMA, después del resto de Inicio: mientras no llega no se
  // sabe y la franja calla; al llegar, tiene que aparecer el texto (lo repinta quien recibe la lista).
  let soltar;
  const retener = new Promise((r) => { soltar = r; });
  const m = await montar({ trabajos: { status: 200, cuerpo: [CERRADO], retener }, antes: { estado: 'NADA_QUE_PRECARGAR', n: 0 } });
  assert.equal(m.franja().includes(FRASE), false, '🔴 sin haber llegado la lista, la franja ya afirma que no hay trabajos abiertos');
  soltar();
  await respirar();
  assert.ok(m.franja().includes(m.b.ctx.TEXTO_PRECARGA.nada),
    `🔴 con la lista sin trabajos abiertos, la franja ya no dice el texto firmado (${m.franja()}). Ahí es CIERTO y es lo que necesita saber antes de bajar`);
  assert.match(m.franja(), /class="alert info"[^>]*role="status"/, '🔴 el texto cierto cambió de canal');
  // Y en el otro orden, con la lista vacía (un negocio sin trabajos).
  const m2 = await montar({ trabajos: { status: 200, cuerpo: [] } });
  llegaLaPrecarga(m2.b, nada(m2.b));
  assert.ok(m2.franja().includes(m2.b.ctx.TEXTO_PRECARGA.nada), `🔴 sin ningún trabajo, la franja calla (${m2.franja()})`);
});

test('SCRUM-2026 · ③ si la lista de trabajos no llega, la franja no afirma nada', async () => {
  const m = await montar({ trabajos: { status: 500, cuerpo: { error: 'internal_error' } } });
  llegaLaPrecarga(m.b, nada(m.b));
  assert.equal(m.franja().includes(FRASE), false,
    '🔴 sin poder leer los trabajos, Inicio afirma que no hay ninguno abierto. «No pude mirar» no es «no hay nada»');
});

test('SCRUM-2026 · ④ una lista cortada en su tope no prueba que no haya trabajos abiertos', async () => {
  // `GET /admin/jobs` corta en 200 (`take: 200`, jobs.routes.ts). 200 cerrados no dicen nada del 201.
  const cortada = Array.from({ length: 200 }, (_, i) => ({ ...CERRADO, id: 1000 + i }));
  const m = await montar({ trabajos: { status: 200, cuerpo: cortada } });
  llegaLaPrecarga(m.b, nada(m.b));
  assert.equal(m.franja().includes(FRASE), false, '🔴 una lista cortada se lee como completa y se afirma que no hay trabajos abiertos');
  // Control: con 199 cerrados (no llega al tope) sí se puede afirmar.
  const m2 = await montar({ trabajos: { status: 200, cuerpo: cortada.slice(1) } });
  llegaLaPrecarga(m2.b, nada(m2.b));
  assert.ok(m2.franja().includes(FRASE), 'SUELO: con 199 cerrados la lista está entera y el texto tiene que salir');
});

test('SCRUM-2026 · ⑤ «Llevas N» y «No hemos podido» no cambian aunque haya trabajos abiertos', async () => {
  const m = await montar({ trabajos: { status: 200, cuerpo: [HOY, SIN_AGENDAR] } });
  llegaLaPrecarga(m.b, { estado: m.b.ctx.PRECARGADO, n: 2 });
  assert.ok(m.franja().includes('Llevas 2 albaranes listos para firmar sin cobertura.'), `🔴 «Llevas 2» desapareció (${m.franja()})`);
  llegaLaPrecarga(m.b, { estado: m.b.ctx.NO_SE_PUDO, n: 0 });
  assert.ok(m.franja().includes(m.b.ctx.TEXTO_PRECARGA.noSePudo), `🔴 la avería ya no se dice (${m.franja()})`);
});
