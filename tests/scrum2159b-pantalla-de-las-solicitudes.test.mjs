// tests/scrum2159b-pantalla-de-las-solicitudes.test.mjs — SCRUM-2159 (puesto S4, 23-dic-2026)
//
// LA PANTALLA de las solicitudes de consultoría: tarjeta propia en Informes, encima de «Funnel de
// plataforma», que solo ve el dueño. La puerta vive en el servidor (S1, `solicitudesAdmin.routes.ts`):
// aquí se prueba que la pantalla no descubre la tarjeta a quien no la puede ver, y que lo que escribió
// una persona de fuera se pinta como TEXTO.
//
// MICROCOPY FIRMADA: SCRUM-1656 c.24246. Aquí se copia SOLO para compararla byte a byte.
// Todas las solicitudes son inventadas.
import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { cargarDashboard, pintarVista, todos } from './_banco-vistas.mjs';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

/** Las mutaciones que tienen que tumbarme (SCRUM-745). */
export const MUTACIONES_QUE_ME_TUMBAN = [
  {
    fichero: 'public/dashboard/js/reportsView.js',
    de: 'if (err.status === 403 || !(await embudoContesto)) return ocultar();',
    a: 'if (err.status === 403) return ocultar();',
    cae: 'SCRUM-2159 · 🔴 si fallan las solicitudes Y el embudo, no sale nada',
  },
  {
    fichero: 'public/dashboard/js/reportsView.js',
    de: 'if (err.status === 403 || !(await embudoContesto)) return ocultar();',
    a: 'if (!(await embudoContesto)) return ocultar();',
    cae: 'SCRUM-2159 · 🔴 con 403 no se pinta nada, ni el hueco',
  },
  {
    fichero: 'public/dashboard/js/reportsView.js',
    de: "if (!Array.isArray(data?.solicitudes)) throw new Error('solicitudes: respuesta sin lista');",
    a: 'if (!Array.isArray(data?.solicitudes)) data = { solicitudes: [] };',
    cae: 'SCRUM-2159 · 🔴 una respuesta sin lista es un error, no «Todavía no hay solicitudes.»',
  },
  {
    fichero: 'public/dashboard/js/reportsView.js',
    de: 'dd.textContent = valor;',
    a: 'dd.innerHTML = valor;',
    cae: 'SCRUM-2159 · 🔴 lo que escribió la persona es texto, nunca HTML',
  },
  {
    fichero: 'public/dashboard/js/reportsView.js',
    de: 'if (data.hayMas) card.appendChild(',
    a: 'if (false) card.appendChild(',
    cae: 'SCRUM-2159 · con hayMas lo dice, y sin él no',
  },
];

const RUTA = '/admin/plataforma/consultoria';
const TITULO = 'Solicitudes de consultoría';
const VACIA = 'Todavía no hay solicitudes.';
const ERROR = 'No se han podido cargar las solicitudes. Vuelve a intentarlo.';
const REINTENTAR = 'Reintentar';
const HAY_MAS = 'Se enseñan las 200 más recientes. Hay más.';

const SOLICITUDES = [
  { fecha: '2026-12-22T10:00:00.000Z', nombre: 'ZZMarta Inventada', empresa: 'ZZReformas Ficticias', contacto: 'marta@example.com', personas: '6-20', texto: 'Perdemos horas\ncon los partes.' },
  { fecha: '2026-12-20T10:00:00.000Z', nombre: 'ZZPedro Inventado', empresa: 'ZZClima Ficticio', contacto: '600 000 000', personas: '1-5', texto: null },
];
const FUNNEL = { steps: { registered: 1 }, paidVia: {}, quoteCreatedVia: {}, bySource: [], merchants: [] };

const fallo = (status) => { const e = new Error('texto del servidor'); e.status = status; throw e; };

/** `consultoria`: respuestas en orden (la última se repite); una función se ejecuta (para fallar). */
async function informes({ consultoria, embudo = () => FUNNEL }) {
  const banco = cargarDashboard(RAIZ, { rol: 'admin' });
  let veces = 0;
  banco.ctx.apiRequest = async (u) => {
    const url = String(u);
    if (url === RUTA) {
      const r = consultoria[Math.min(veces, consultoria.length - 1)];
      veces += 1;
      return typeof r === 'function' ? r() : r;
    }
    if (/\/admin\/metrics\/platform-funnel/.test(url)) return embudo();
    return {};
  };
  const r = await pintarVista(banco, 'renderReportsView');
  assert.equal(r.error, null, `🔴 SUELO: Informes no monta (${r.error && r.error.message})`);
  const asentar = () => new Promise((ok) => setTimeout(ok, 20)); // las tarjetas cargan sin `await`
  await asentar();
  const texto = (n) => String(n.textContent || '').trim();
  const tarjeta = () => todos(r.contenedor).find((n) => n.getAttribute?.('data-rol') === 'solicitudes-consultoria');
  const visible = () => { const t = tarjeta(); return !!t && t.hidden !== true; };
  const dentro = () => todos(tarjeta());
  const con = (t) => dentro().filter((n) => texto(n) === t);
  const pulsar = async (n) => {
    const fns = (n._oyentes && n._oyentes.click) || [];
    assert.ok(fns.length > 0, '🔴 CIEGO: el botón no tiene ningún oyente de clic');
    await Promise.all(fns.map((fn) => fn.call(n, { type: 'click', target: n, currentTarget: n, preventDefault() {} })));
    await asentar();
  };
  return { contenedor: r.contenedor, texto, tarjeta, visible, dentro, con, pulsar, veces: () => veces };
}

test('SCRUM-2159 · el dueño ve cada solicitud: nombre y fecha arriba, y sus campos con etiqueta', async () => {
  const f = await informes({ consultoria: [{ solicitudes: SOLICITUDES, hayMas: false }] });
  assert.ok(f.visible(), '🔴 la tarjeta no se ve');
  assert.equal(f.con(TITULO).filter((n) => n.tagName === 'H3').length, 1, '🔴 falta el título firmado');
  const filas = f.dentro().filter((n) => n.tagName === 'LI');
  assert.equal(filas.length, 2);
  const rotulos = (li) => todos(li).filter((n) => n.tagName === 'DT').map(f.texto);
  const valores = (li) => todos(li).filter((n) => n.tagName === 'DD').map(f.texto);
  assert.deepEqual(rotulos(filas[0]), ['Empresa', 'Contacto', 'Personas', 'Mensaje']);
  assert.deepEqual(valores(filas[0]), ['ZZReformas Ficticias', 'marta@example.com', '6-20', 'Perdemos horas\ncon los partes.']);
  assert.deepEqual(rotulos(filas[1]), ['Empresa', 'Contacto', 'Personas'], '🔴 sin mensaje, esa línea no sale');
  assert.ok(todos(filas[0]).some((n) => f.texto(n) === 'ZZMarta Inventada'), '🔴 falta el nombre');
  assert.ok(todos(filas[0]).some((n) => n.tagName === 'TIME' && /22.*2026/.test(f.texto(n))), '🔴 falta la fecha');
});

test('SCRUM-2159 · la tarjeta va justo encima de «Funnel de plataforma»', async () => {
  const f = await informes({ consultoria: [{ solicitudes: SOLICITUDES, hayMas: false }] });
  const hermanas = [...f.tarjeta().parentNode.children];
  const siguiente = hermanas[hermanas.indexOf(f.tarjeta()) + 1];
  assert.match(String(siguiente?.innerHTML || '') + f.texto(siguiente), /Funnel de plataforma/);
});

test('SCRUM-2159 · 🔴 lo que escribió la persona es texto, nunca HTML', async () => {
  const mala = '<b data-colado="1">hola</b>';
  const f = await informes({ consultoria: [{ solicitudes: [{ fecha: SOLICITUDES[0].fecha, nombre: mala, empresa: mala, contacto: mala, personas: mala, texto: mala }], hayMas: false }] });
  assert.ok(f.visible(), '🔴 CIEGO: la tarjeta no se ve');
  assert.equal(f.dentro().filter((n) => n.tagName === 'B').length, 0, '🔴 la etiqueta que escribió la persona se ha hecho elemento');
  assert.ok(f.con(mala).length >= 5, `🔴 los cinco campos tienen que leerse tal cual se escribieron (salen ${f.con(mala).length})`);
});

test('SCRUM-2159 · sin solicitudes lo dice', async () => {
  const f = await informes({ consultoria: [{ solicitudes: [], hayMas: false }] });
  assert.ok(f.visible());
  assert.equal(f.con(VACIA).length > 0, true, '🔴 falta el texto de vacía');
  assert.equal(f.dentro().filter((n) => n.tagName === 'LI').length, 0);
});

test('SCRUM-2159 · con hayMas lo dice, y sin él no', async () => {
  const si = await informes({ consultoria: [{ solicitudes: SOLICITUDES, hayMas: true }] });
  assert.ok(si.con(HAY_MAS).length > 0, '🔴 hay más y no lo dice');
  const no = await informes({ consultoria: [{ solicitudes: SOLICITUDES, hayMas: false }] });
  assert.ok(no.visible(), '🔴 CIEGO: la tarjeta no se ve');
  assert.equal(no.con(HAY_MAS).length, 0, '🔴 dice que hay más y no es verdad');
});

test('SCRUM-2159 · 🔴 con 403 no se pinta nada, ni el hueco', async () => {
  // El embudo contesta a propósito: así lo único que puede ocultarla es el 403.
  const f = await informes({ consultoria: [() => fallo(403)] });
  assert.equal(f.veces(), 1, '🔴 CIEGO: no se ha pedido la ruta');
  assert.equal(f.visible(), false, '🔴 a quien no es el dueño se le descubre la tarjeta');
  assert.equal(f.dentro().filter((n) => f.texto(n)).length, 0, '🔴 la tarjeta oculta lleva texto dentro');
});

test('SCRUM-2159 · 🔴 si fallan las solicitudes Y el embudo, no sale nada', async () => {
  const f = await informes({ consultoria: [() => fallo(undefined)], embudo: () => fallo(undefined) });
  assert.equal(f.veces(), 1, '🔴 CIEGO: no se ha pedido la ruta');
  assert.equal(f.visible(), false, '🔴 a un cliente sin red se le descubre la tarjeta');
});

test('SCRUM-2159 · si fallan las solicitudes y el embudo contesta: error firmado, y «Reintentar» las trae', async () => {
  const f = await informes({ consultoria: [() => fallo(500), { solicitudes: SOLICITUDES, hayMas: false }] });
  assert.ok(f.visible(), '🔴 el dueño no se entera de que ha fallado');
  assert.ok(f.con(ERROR).length > 0, '🔴 falta el texto de error firmado');
  assert.equal(f.dentro().some((n) => /texto del servidor/.test(f.texto(n))), false, '🔴 sale el texto del servidor');
  await f.pulsar(f.con(REINTENTAR).find((n) => n.tagName === 'BUTTON'));
  assert.equal(f.veces(), 2, '🔴 «Reintentar» no vuelve a pedir');
  assert.equal(f.con(ERROR).length, 0, '🔴 el error sigue puesto tras cargar bien');
  assert.equal(f.dentro().filter((n) => n.tagName === 'LI').length, 2);
});

test('SCRUM-2159 · 🔴 una respuesta sin lista es un error, no «Todavía no hay solicitudes.»', async () => {
  const f = await informes({ consultoria: [{}] });
  assert.equal(f.con(VACIA).length, 0, '🔴 no ha podido mirar y dice que no hay nada');
  assert.ok(f.con(ERROR).length > 0);
});
