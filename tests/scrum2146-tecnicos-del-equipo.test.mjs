// tests/scrum2146-tecnicos-del-equipo.test.mjs — SCRUM-2146
//
// «Técnicos» del parte se elige de la gente del equipo de ESE negocio, y se puede escribir a otro a mano.
// La lista NO se inventa aquí: la sirven las rutas REALES (`GET /admin/team` y `GET /admin/jobs/companeros`)
// sobre una base doblada con DOS negocios, y lo que contestan se le da a la vista real. Así «ninguno de otro
// negocio» se comprueba de punta a punta y no sobre un JSON escrito a mano.
//
// Lo que NO mide: las cajas pintadas (docs/master/evidencias/SCRUM-2146/medir.mjs).
import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { createRequire } from 'node:module';
import { inyectarBase, moduloDeDist, MERCHANT } from './_envio-doblado.mjs';
import { reqDeSesion } from './_arnes-de-router.mjs';
import { cargarDashboard, todos } from './_banco-vistas.mjs';

const RAIZ = path.resolve(import.meta.dirname, '..');
const requiere = createRequire(path.join(RAIZ, 'package.json'));

export const MUTACIONES_QUE_ME_TUMBAN = [
  { fichero: 'public/dashboard/js/parteTecnicos.js', de: 'return veces[clave(n)] === 1;', a: 'return true;', cae: 'SCRUM-2146 ④' },
  { fichero: 'public/dashboard/js/parteTecnicos.js', de: 'if (suyo) marcados.push(suyo); else otros.push(n);', a: 'if (suyo) marcados.push(suyo);', cae: 'SCRUM-2146 ③' },
  { fichero: 'public/dashboard/js/parteDetailView.js', de: 'if (JSON.stringify(nombres) === tecnicosGuardados) return;', a: '', cae: 'SCRUM-2146 ③' },
  { fichero: 'public/dashboard/js/parteDetailView.js', de: 'if (document.activeElement === casillaTecnicos) {', a: 'if (false) {', cae: 'SCRUM-2146 ⑥' },
];

const OTRO = 9999;
const ANA = 11;
const EQUIPO = [
  { id: ANA, merchantId: MERCHANT, name: 'Ana Gil', status: 'active' },
  { id: 12, merchantId: MERCHANT, name: 'José Pérez', status: 'active' },
  { id: 14, merchantId: MERCHANT, name: 'De baja', status: 'inactive' },
  { id: 77, merchantId: OTRO, name: 'De otro negocio', status: 'active' },
].map((m) => ({ email: `u${m.id}@example.test`, role: 'tecnico', createdAt: new Date(0), ...m }));

const cumple = (f, where) => Object.entries(where).every(([k, v]) => (v && typeof v === 'object' ? f[k] !== v.not : f[k] === v));

/** Lo que contestan las dos rutas de verdad a quien pregunta. */
async function servir(ruta, { rol, tm }) {
  inyectarBase({
    'teamMember.findMany': ({ where }) => {
      assert.ok(where && where.merchantId, '🔴 el equipo se lee sin filtrar por negocio');
      return EQUIPO.filter((m) => cumple(m, where)).map((m) => ({ ...m }));
    },
    'merchant.findUnique': () => ({ name: 'Reformas Sol', email: 'n@example.test', defaultCurrency: 'EUR' }),
    'quote.groupBy': () => [],
    'job.groupBy': () => [],
  });
  const doble = requiere.resolve('./dist/core/db/prisma.js');
  for (const k of Object.keys(requiere.cache)) {
    if (k !== doble && k.includes(`${path.sep}dist${path.sep}`)) delete requiere.cache[k];
  }
  const [modulo, camino] = ruta === '/admin/team'
    ? ['../dist/modules/team/app/routes/team.routes.js', '/']
    : ['../dist/modules/jobs/app/routes/jobs.routes.js', '/companeros'];
  const m = moduloDeDist(modulo);
  const router = m.default ?? m.teamRouter;
  const capa = router.stack.find((l) => l.route && l.route.path === camino && l.route.methods.get);
  assert.ok(capa, `🔴 CIEGO: no encuentro GET ${ruta}`);
  let data;
  let status = 200;
  const res = { status(s) { status = s; return res; }, json(j) { data = JSON.parse(JSON.stringify(j)); return res; }, setHeader() {} };
  const req = reqDeSesion({ rol, merchantId: MERCHANT, teamMemberId: tm, params: {}, query: {} });
  for (const c of capa.route.stack) await c.handle(req, res, () => {});
  assert.equal(status, 200, JSON.stringify(data));
  return data;
}

const PARTE = {
  id: 7, numero: 'PT-2026-001', clienteNombre: 'Cliente QA', fecha: '2026-09-02T08:00:00.000Z', obra: '', referencia: '',
  entrada: '09:15', salida: '12:45', desplazamientos: 1, kilometros: 12, tecnicos: ['Ana Gil'], tipo: 'mantenimiento',
  lineas: [], notas: '', estado: 'borrador', firmoElCliente: false, firmoElTecnico: false,
  puedeEditarContenido: { ok: true, motivo: null }, puedeEditarPrecios: { ok: true, motivo: null },
};
const esperar = async (n = 20) => { for (let i = 0; i < n; i++) await new Promise((r) => setTimeout(r, 0)); };

async function ficha({ rol = 'admin', tecnicos = ['Ana Gil'], equipo, antesDelEquipo } = {}) {
  const enviadas = [];
  const pedidas = [];
  let soltar;
  const puerta = antesDelEquipo ? new Promise((r) => { soltar = r; }) : null;
  const banco = cargarDashboard(RAIZ, {
    datos: async (url, opts = {}) => {
      const metodo = String(opts.method || 'GET').toUpperCase();
      if (metodo === 'PATCH') { enviadas.push(JSON.parse(opts.body)); return {}; }
      if (/\/admin\/(team|jobs\/companeros)$/.test(String(url))) {
        pedidas.push(String(url));
        if (puerta) await puerta;
        if (equipo instanceof Error) throw equipo;
        return equipo;
      }
      if (/\/admin\/partes\/7$/.test(String(url))) return { ...PARTE, tecnicos };
      return {};
    },
  });
  banco.ctx.window.appUserRole = rol;
  banco.ctx.window.appUserName = rol === 'tecnico' ? 'Ana Gil' : 'Reformas Sol';
  const c = banco.mk('div');
  banco.ctx.document.body.appendChild(c);
  assert.equal(await banco.ctx.window.renderParteDetailView(c, 7), true, '🔴 CIEGO: la ficha no se pintó');
  const casilla = c.querySelector('[data-parte-campo="tecnicos"]');
  assert.deepEqual(pedidas, [], '🔴 la ficha pide el equipo sin que nadie abra «Técnicos» (contrato de SCRUM-1697)');
  assert.ok(c.querySelector('[data-parte-plegable="tecnicos"]').disparar('toggle') > 0, '🔴 abrir «Técnicos» no pide el equipo');
  if (antesDelEquipo) { await antesDelEquipo({ casilla, banco }); soltar(); }
  await esperar();
  const marcas = () => todos(c).filter((n) => n.getAttribute && n.getAttribute('data-parte-tecnico') !== null);
  return {
    c, enviadas, pedidas, casilla, banco,
    ofrecidos: () => marcas().map((n) => n.getAttribute('data-parte-tecnico')),
    marcados: () => marcas().filter((n) => n.checked).map((n) => n.getAttribute('data-parte-tecnico')),
    marcar: async (nombre, si = true) => {
      const m = marcas().find((n) => n.getAttribute('data-parte-tecnico') === nombre);
      m.checked = si; assert.ok(m.disparar('change') > 0, '🔴 CIEGO: nadie escucha'); await esperar();
    },
    escribir: async (texto) => { casilla.value = texto; assert.ok(casilla.disparar('change') > 0, '🔴 CIEGO: nadie escucha'); await esperar(); },
    resumen: () => c.querySelector('[data-parte-resumen="tecnicos"]').textContent,
  };
}

test('SCRUM-2146 ① · se ofrecen los del equipo de ESE negocio y ninguno de otro, al jefe y al técnico', async () => {
  const jefe = await ficha({ equipo: await servir('/admin/team', { rol: 'admin', tm: null }) });
  assert.deepEqual(jefe.pedidas, ['/admin/team']);
  assert.deepEqual(jefe.ofrecidos(), ['Ana Gil', 'José Pérez'], 'ni el de otro negocio, ni el de baja, ni el nombre del negocio');
  const tecnico = await ficha({ rol: 'tecnico', equipo: await servir('/admin/jobs/companeros', { rol: 'tecnico', tm: ANA }) });
  assert.deepEqual(tecnico.pedidas, ['/admin/jobs/companeros'], '/admin/team al técnico es un 403');
  assert.deepEqual(tecnico.ofrecidos(), ['Ana Gil', 'José Pérez'], 'él mismo y su compañero');
});

test('SCRUM-2146 ② · se guardan los elegidos y los escritos a mano, juntos', async () => {
  const f = await ficha({ equipo: await servir('/admin/team', { rol: 'admin', tm: null }) });
  await f.marcar('José Pérez');
  assert.deepEqual(f.enviadas.at(-1), { tecnicos: ['Ana Gil', 'José Pérez'] });
  await f.escribir('Paco, , Subcontrata Luz');
  assert.deepEqual(f.enviadas.at(-1), { tecnicos: ['Ana Gil', 'José Pérez', 'Paco', 'Subcontrata Luz'] });
  assert.equal(f.resumen(), 'Ana Gil, José Pérez, Paco, Subcontrata Luz');
  await f.marcar('Ana Gil', false);
  assert.deepEqual(f.enviadas.at(-1), { tecnicos: ['José Pérez', 'Paco', 'Subcontrata Luz'] });
  // A quien está en el equipo y se escribe a mano se le marca: ni repetido ni con otra grafía.
  await f.escribir('Paco, jose perez, ana gil');
  assert.deepEqual(f.enviadas.at(-1), { tecnicos: ['Ana Gil', 'José Pérez', 'Paco'] });
  assert.equal(f.casilla.value, 'Paco');
});

test('SCRUM-2146 ③ · un parte con nombres a mano se abre sin perder ninguno, y sin tocar nada no se guarda nada', async () => {
  const viejos = ['Paco', 'jose perez', 'Ayudante de Paco'];
  const f = await ficha({ tecnicos: viejos, equipo: await servir('/admin/team', { rol: 'admin', tm: null }) });
  assert.deepEqual(f.marcados(), ['José Pérez']);
  assert.equal(f.casilla.value, 'Paco, Ayudante de Paco');
  await f.escribir(f.casilla.value);     // entrar y salir del hueco
  assert.deepEqual(f.enviadas, [], '🔴 abrir y cerrar reescribe los nombres del parte');
  // Y al guardar OTRO campo, los técnicos ni se mandan: la base se queda byte a byte.
  const notas = f.c.querySelector('[data-parte-campo="notas"]');
  notas.value = 'Nota'; assert.ok(notas.disparar('change') > 0, '🔴 CIEGO: nadie escucha');
  await esperar();
  assert.deepEqual(f.enviadas, [{ notas: 'Nota' }]);
});

test('SCRUM-2146 ④ · un nombre que llevan dos personas no se ofrece: se queda en el hueco', async () => {
  const equipo = [{ id: 1, name: 'Juan', status: 'active' }, { id: 2, name: 'juan ', status: 'active' }, { id: 3, name: 'Eva', status: 'active' }];
  const f = await ficha({ tecnicos: ['Juan', 'Eva'], equipo });
  assert.deepEqual(f.ofrecidos(), ['Eva']);
  assert.deepEqual(f.marcados(), ['Eva']);
  assert.equal(f.casilla.value, 'Juan');
});

test('SCRUM-2146 ⑤ · si el equipo no se puede leer, o no hay a quien elegir, la casilla de hoy sigue igual', async () => {
  for (const equipo of [new Error('sin red'), {}, [], [{ id: null, name: 'Reformas Sol', isOwner: true }]]) {
    const f = await ficha({ tecnicos: ['Ana Gil', 'Paco'], equipo });
    assert.equal(f.pedidas.length, 1, '🔴 CIEGO: ni se ha pedido el equipo');
    assert.deepEqual(f.ofrecidos(), []);
    assert.equal(f.casilla.value, 'Ana Gil, Paco');
    assert.equal(f.casilla.getAttribute('placeholder'), 'Quién ha estado en la obra');
    await f.escribir('Ana Gil, Luis');
    assert.deepEqual(f.enviadas, [{ tecnicos: ['Ana Gil', 'Luis'] }]);
  }
});

test('SCRUM-2146 ⑥ · si el equipo llega mientras se escribe, no se toca lo que se está escribiendo', async () => {
  let doc;
  const f = await ficha({
    equipo: await servir('/admin/team', { rol: 'admin', tm: null }),
    antesDelEquipo: ({ casilla, banco }) => {
      doc = banco.ctx.document;
      doc.activeElement = casilla;
      casilla.value = 'Ana Gil, Pac';
    },
  });
  assert.equal(f.casilla.value, 'Ana Gil, Pac', '🔴 se le ha cambiado el texto al que teclea');
  assert.deepEqual(f.ofrecidos(), []);
  doc.activeElement = null;
  f.casilla.value = 'Ana Gil, Paco';
  assert.ok(f.casilla.disparar('change') > 0, '🔴 CIEGO: nadie escucha');
  assert.ok(f.casilla.disparar('blur') > 0, '🔴 CIEGO: nadie escucha');
  await esperar();
  assert.deepEqual(f.marcados(), ['Ana Gil']);
  assert.equal(f.casilla.value, 'Paco');
  assert.deepEqual(f.enviadas, [{ tecnicos: ['Ana Gil', 'Paco'] }]);
});
