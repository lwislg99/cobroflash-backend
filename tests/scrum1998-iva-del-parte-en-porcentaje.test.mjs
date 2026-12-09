// SCRUM-1998 · el IVA del parte en PORCENTAJE (0-100), en las tres piezas de la decisión del ticket:
//   ② el PATCH /admin/partes/:id acepta 0-100 y FALLA CERRADO con 400 `tipo_iva_en_fraccion` si 0<x<1;
//   ③ «Poner precios» preselecciona el IVA (el de las líneas si es uno; si no, el del documento);
//   ④ `sinValorar` exige también `tipoIva`, para que la ficha no ofrezca «+ Nueva factura» camino de un 409.
// La emisión NO se toca (regla 40): se lee que ya cuenta en porcentaje (`tipoIva / 100`).
//
// ── EL BANCO ──────────────────────────────────────────────────────────────────────────────────────
// La RUTA de verdad (`dist/…/partes.routes.js`) con la base doblada por `_envio-doblado.mjs`, como 889b.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { inyectarBase, moduloDeDist, MERCHANT } from './_envio-doblado.mjs';
import { reqDeSesion } from './_arnes-de-router.mjs';

const require = createRequire(import.meta.url);
const RAIZ = path.resolve(import.meta.dirname, '..');
const RUTAS = '../dist/modules/jobs/app/routes/partes.routes.js';
const copia = (x) => JSON.parse(JSON.stringify(x));
const PARTE_ID = 1998;

function parteFirmado() {
  return {
    id: PARTE_ID, merchantId: MERCHANT, jobId: null, customerId: null,
    numero: 'PT-2026-998', fecha: '2026-12-09T08:00:00.000Z', obra: 'C/ Mayor 3', referencia: null,
    entrada: '09:00', salida: '11:00', desplazamientos: null, kilometros: null, tecnicos: [],
    tipo: 'reparacion_asistencia',
    lineas: [{ id: 'l1', bloque: 'mano_obra', unds: 2, descripcion: 'Hora de oficial', precioUnitario: null, tipoIva: null }],
    notas: null, estado: 'firmado', invoiceId: null,
    firmadoAt: '2026-12-09T11:00:00.000Z', firmadoPorNombre: 'Ana', firmadoPorCalidad: null,
    firmadoTecnicoAt: null, firmadoTecnicoNombre: null, contenidoHash: 'h', contenidoVersion: 1,
  };
}

function banco() {
  const fila = parteFirmado();
  const escrituras = [];
  inyectarBase({
    'parteTrabajo.findFirst': ({ where }) => (where.id === fila.id && where.merchantId === MERCHANT ? copia(fila) : null),
    'job.findFirst': () => null,
    'parteTrabajo.update': ({ where, data }) => {
      assert.equal(where.id, fila.id);
      escrituras.push(copia(data));
      Object.assign(fila, copia(data));
      return copia(fila);
    },
  }, [RUTAS]);
  const router = moduloDeDist(RUTAS).default;
  const capa = router.stack.find((l) => l.route && l.route.path === '/:id' && l.route.methods.patch);
  assert.ok(capa, '🔴 CIEGO: no encuentro PATCH /:id en el router de partes');
  const h = capa.route.stack[capa.route.stack.length - 1].handle;
  const valora = async (tipoIva) => {
    const r = { status: 200, data: undefined };
    const res = { status(s) { r.status = s; return res; }, json(j) { r.data = copia(j); return res; } };
    await h(reqDeSesion({ rol: 'admin', merchantId: MERCHANT, teamMemberId: null, params: { id: String(PARTE_ID) },
      body: { precios: [{ indice: 0, id: 'l1', precioUnitario: 30, tipoIva }] } }), res);
    return r;
  };
  return { fila, escrituras, valora };
}

// ── ② EL PATCH ──────────────────────────────────────────────────────────────────────────────────

test('SCRUM-1998 ② · SUELO: 21 se guarda TAL CUAL, en porcentaje', async () => {
  const b = banco();
  const r = await b.valora(21);
  assert.equal(r.status, 200, `🔴 NO PUDE MIRAR: el PATCH no respondió 200 (${r.status} ${JSON.stringify(r.data)})`);
  assert.equal(b.escrituras.length, 1, '🔴 NO PUDE MIRAR: el PATCH no escribió');
  assert.equal(b.escrituras[0].lineas[0].tipoIva, 21);
  assert.equal(b.escrituras[0].lineas[0].precioUnitario, 30);
});

test('SCRUM-1998 ② · 0 vale (exento) y 100 es el tope', async () => {
  for (const v of [0, 4, 10, 100]) {
    const b = banco();
    const r = await b.valora(v);
    assert.equal(r.status, 200, `${v} debería aceptarse`);
    assert.equal(b.escrituras[0].lineas[0].tipoIva, v);
  }
});

test('SCRUM-1998 ② · 🔴 una FRACCIÓN (0<x<1) se rechaza con 400 tipo_iva_en_fraccion y NO se escribe', async () => {
  for (const v of [0.21, 0.1, 0.04, 0.5]) {
    const b = banco();
    const r = await b.valora(v);
    assert.equal(r.status, 400, `${v} se aceptó: es una fracción colada`);
    assert.equal(r.data.error, 'tipo_iva_en_fraccion', `${v}: error ${JSON.stringify(r.data)}`);
    assert.equal(b.escrituras.length, 0, `${v}: el rechazo escribió en la base`);
  }
});

test('SCRUM-1998 ② · fuera de 0-100 o no numérico: 400 tipo_iva_invalido', async () => {
  for (const v of [-1, 101, 'veintiuno']) {
    const b = banco();
    const r = await b.valora(v);
    assert.equal(r.status, 400, `${v} se aceptó`);
    assert.equal(r.data.error, 'tipo_iva_invalido', `${v}: error ${JSON.stringify(r.data)}`);
    assert.equal(b.escrituras.length, 0);
  }
});

// ── ④ sinValorar ─────────────────────────────────────────────────────────────────────────────────

const { lineasSinValorar } = require('../dist/modules/jobs/domain/parteTrabajo.js');

test('SCRUM-1998 ④ · una línea con precio y SIN IVA sigue «sin valorar»', () => {
  assert.equal(lineasSinValorar([{ precioUnitario: 30, tipoIva: null }]), true);
  assert.equal(lineasSinValorar([{ precioUnitario: 30 }]), true);
  assert.equal(lineasSinValorar([{ precioUnitario: null, tipoIva: 21 }]), true);
  assert.equal(lineasSinValorar([{ precioUnitario: 30, tipoIva: 21 }]), false);
  assert.equal(lineasSinValorar([{ precioUnitario: 30, tipoIva: 0 }]), false, 'el 0 (exento) es un IVA puesto');
  assert.equal(lineasSinValorar([{ precioUnitario: 30, tipoIva: 21 }, { precioUnitario: 5, tipoIva: null }]), true);
});

// ── ③ «Poner precios» ───────────────────────────────────────────────────────────────────────────

const { parteOficinaIvaInicial } = require('../public/dashboard/js/parteOficinaView.js');
const { TIPOS_ES } = require('../public/dashboard/js/tiposDeIva.js');

test('SCRUM-1998 ③ · el selector trae el IVA de las líneas si es uno; si no, el del documento', () => {
  assert.equal(TIPOS_ES[0], 21, '🔴 NO PUDE MIRAR: el primero de la lista ya no es el 21');
  assert.equal(parteOficinaIvaInicial([{ tipoIva: null }], TIPOS_ES), 21);
  assert.equal(parteOficinaIvaInicial([], TIPOS_ES), 21);
  assert.equal(parteOficinaIvaInicial([{ tipoIva: 10 }, { tipoIva: null }, { tipoIva: 10 }], TIPOS_ES), 10);
  assert.equal(parteOficinaIvaInicial([{ tipoIva: 10 }, { tipoIva: 4 }], TIPOS_ES), 21, 'mezclados: el del documento');
});

test('SCRUM-1998 ③ · «Guardar precios» manda el IVA del selector en cada línea', () => {
  const src = fs.readFileSync(path.join(RAIZ, 'public/dashboard/js/parteOficinaView.js'), 'utf8');
  assert.match(src, /p\.tipoIva = Number\(selectorIva\.select\.value\)/,
    'el guardado ya no manda el tipoIva del selector: el parte volvería a quedar «sin valorar»');
});

// ── AB6 · el toque de los dos selectores de IVA ──────────────────────────────────────────────────

test('SCRUM-1998 · AB6: los selectores de IVA (parte y gasto de la factura del trabajo) piden 44 px', () => {
  const css = fs.readFileSync(path.join(RAIZ, 'public/dashboard/css/styles.css'), 'utf8');
  assert.match(css, /#po-detalle \.po-iva > select \{[^}]*min-height: 44px/);
  assert.match(css, /\.gastos-editor__precio select \{[^}]*min-height: 44px/);
});
