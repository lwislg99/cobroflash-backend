// tests/scrum1721c-campo-retencion-del-gasto.test.mjs — SCRUM-1721, pieza ⑤ (S2)
//
// EL CAMPO «¿Le has retenido IRPF?» EN EL ALTA Y EN LA EDICIÓN DEL GASTO.
//
// El servidor lee la retención desde #3157 y ninguna pantalla la mandaba: el borrador 111/115 salía
// a cero en la práctica. Aquí se abre el modal de verdad (banco del dashboard entero), se elige, se
// guarda y se mira EL CUERPO que sale por la red.
//
// Lo que se fija del contrato (final de docs/master/SCRUM-1721.md):
//   · en la edición, clave ausente = no se toca y `null` = se borra;
//   · `retencionPracticadaDeclarada` no se manda: «No» todavía no se guarda como dato, así que un
//     gasto sin retención se abre en «—» y nunca en «No»;
//   · los porcentajes los manda el servidor en `/admin/me` (`scrum293`: ninguno a mano en el front),
//     y sin esa lista el campo no se pinta y la retención no viaja.
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import { cargarDashboard } from './_banco-vistas.mjs';
import { montarAppReal, bancoDePrisma, sesionesDe } from './_banco-camino-real.mjs';
import { opcionesDeRetencionPracticada } from '../dist/modules/expenses/domain/retencionPracticadaEntrada.js';
import { TIPOS_RETENCION_PRACTICADA_VALIDOS, construirBorradorRetenciones } from '../dist/modules/fiscal/retenciones/retencionesPracticadas.js';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const app = await montarAppReal();
after(() => app.cerrar());
const EV = { preventDefault() {}, stopPropagation() {} };

// Los textos, copiados de la descripción de SCRUM-1721 (firmados por el fundador, 12-nov-2026).
const PREGUNTA = '¿Le has retenido IRPF?';
const OPCIONES = ['—', 'No', 'Sí, 15 %', 'Sí, 7 %', 'Sí, 19 % (alquiler)'];
const IMPORTE = 'Importe retenido (€)';

function respuesta(status, cuerpo) {
  return {
    ok: status < 400, status, statusText: '', headers: { get: () => 'application/json' },
    json: async () => cuerpo, blob: async () => ({}), text: async () => JSON.stringify(cuerpo),
  };
}
async function ticks(n = 10) { for (let i = 0; i < n; i++) await new Promise((r) => setImmediate(r)); }

const GASTO = {
  id: 9, concept: 'Gestoría', amount: 106, date: '2026-12-01', category: 'otros',
  baseAmount: '100', vatRate: 21, vatAmount: '21',
  retencionPracticadaTipo: null, retencionPracticadaCuota: null, retencionPracticadaDeclarada: null,
};

/** Lo que `app.js` deja en `window` con esa respuesta de `/admin/me`: se corre SU sentencia. */
function loQueGuardaElPanel(me) {
  const fuente = fs.readFileSync(path.join(RAIZ, 'public/dashboard/js/app.js'), 'utf8');
  const m = /window\.appRetencionPracticadaOpciones = [^;]*;/.exec(fuente);
  assert.ok(m, '🔴 CIEGO: app.js no guarda `appRetencionPracticadaOpciones`');
  const ctx = { window: {}, me };
  vm.runInNewContext(m[0], ctx);
  return ctx.window.appRetencionPracticadaOpciones;
}

/**
 * Abre el modal con el gasto dado (o en alta) y devuelve cómo mirarlo y cómo guardarlo.
 * `me` es la respuesta de `/admin/me`; `null` = el panel no ha puesto nada en `window`.
 */
async function abrir(gasto, alGuardar = () => respuesta(200, {}), me = { retencionPracticadaOpciones: opcionesDeRetencionPracticada() }, proveedores = async () => respuesta(200, [])) {
  const enviadas = [];
  const fetch = async (url, opts = {}) => {
    const metodo = (opts && opts.method) || 'GET';
    if (metodo === 'POST' || metodo === 'PUT') {
      enviadas.push({ url: String(url), metodo, cuerpo: JSON.parse(opts.body) });
      return alGuardar();
    }
    if (String(url).includes('/admin/providers')) return proveedores();
    return respuesta(200, []);
  };
  const banco = cargarDashboard(RAIZ, { red: { fetch } });
  if (me) banco.ctx.appRetencionPracticadaOpciones = loQueGuardaElPanel(me);
  banco.ctx.openExpenseModal(gasto, { onSaved: async () => {} });
  await ticks();
  const $ = (id) => banco.ctx.document.getElementById(id);
  return {
    $,
    enviadas,
    elegir(valor) { $('exp-retencion').value = valor; $('exp-retencion').disparar('change'); },
    proveedor(id) { $('exp-providerid').value = id; $('exp-providerid').disparar('change'); },
    async guardar() {
      const oyentes = ($('exp-save')._oyentes && $('exp-save')._oyentes.click) || [];
      assert.ok(oyentes.length > 0, '🔴 CIEGO: «Guardar» no tiene oyente de clic');
      await Promise.all(oyentes.map((f) => f.call($('exp-save'), EV)));
      return enviadas[enviadas.length - 1];
    },
  };
}

test('SCRUM-1721c · /admin/me manda los tres tipos con su rótulo firmado', async () => {
  const ses = sesionesDe(1721, { id: 17, role: 'tecnico', merchantId: 1721 });
  const fila = { ...ses.merchant, country: 'ES', email: 'qa1721@test.local' };
  bancoDePrisma().programar({ authSession: ses.tabla, merchant: { findUnique: async () => fila } });
  const r = await app.pedir('/admin/me', { token: ses.PROPIETARIO });
  assert.equal(r.status, 200, `suelo: ${r.status} ${r.texto?.slice(0, 200)}`);
  assert.deepEqual(r.json.retencionPracticadaOpciones, [
    { tipo: 15, rotulo: 'Sí, 15 %' }, { tipo: 7, rotulo: 'Sí, 7 %' }, { tipo: 19, rotulo: 'Sí, 19 % (alquiler)' },
  ]);
});

test('SCRUM-1721c · ningún tipo válido se queda sin opción, y cada rótulo dice su tipo', () => {
  const opciones = opcionesDeRetencionPracticada();
  assert.deepEqual(opciones.map((o) => o.tipo), [...TIPOS_RETENCION_PRACTICADA_VALIDOS]);
  for (const { tipo, rotulo } of opciones) assert.match(rotulo, new RegExp(`^Sí, ${tipo} %`));
});

test('SCRUM-1721c · sin la lista del servidor no hay campo, y el gasto que tenía retención no la pierde', async () => {
  for (const me of [null, {}, { retencionPracticadaOpciones: [] }]) {
    const m = await abrir({ ...GASTO, retencionPracticadaTipo: 15, retencionPracticadaCuota: '15' }, undefined, me);
    assert.equal(m.$('exp-retencion-caja'), null, '🔴 se pinta el campo sin opciones');
    assert.equal(m.$('exp-retcuota'), null);
    const { metodo, cuerpo } = await m.guardar();
    assert.equal(metodo, 'PUT');
    assert.equal(cuerpo.concept, 'Gestoría', 'suelo: el resto del gasto sí viaja');
    assert.deepEqual(Object.keys(cuerpo).filter((k) => /^retencion/.test(k)), [], '🔴 la retención viaja: la borraría');
  }
});

test('SCRUM-1721c · los textos son los firmados, y sin elegir nada no se enseña el importe', async () => {
  const m = await abrir(null);
  const sel = m.$('exp-retencion');
  assert.ok(sel, '🔴 el alta no tiene el campo de la retención');
  assert.deepEqual([...sel.querySelectorAll('option')].map((o) => o.textContent), OPCIONES);
  const caja = m.$('exp-retencion-caja');
  assert.deepEqual([...caja.querySelectorAll('label')].map((l) => l.textContent), [PREGUNTA, IMPORTE]);
  assert.equal(m.$('exp-retencion-importe').hidden, true);
});

test('SCRUM-1721c · el importe aparece con un «Sí» y se va con «No»', async () => {
  const m = await abrir(null);
  m.elegir('15');
  assert.equal(m.$('exp-retencion-importe').hidden, false);
  m.elegir('no');
  assert.equal(m.$('exp-retencion-importe').hidden, true);
});

test('SCRUM-1721c · un alta con «Sí, 15 %» manda el tipo y el importe', async () => {
  const m = await abrir(null);
  m.$('exp-concept').value = 'Gestoría';
  m.$('exp-amount').value = '106';
  m.elegir('15');
  m.$('exp-retcuota').value = '15.50';
  const { metodo, cuerpo } = await m.guardar();
  assert.equal(metodo, 'POST');
  assert.equal(cuerpo.retencionPracticadaTipo, 15);
  assert.equal(cuerpo.retencionPracticadaCuota, 15.5);
  assert.equal('retencionPracticadaDeclarada' in cuerpo, false, '🔴 «declarada» no la lee el servidor todavía');
});

test('SCRUM-1721c · un gasto con retención se abre con lo suyo, y guardar sin tocarla no la manda', async () => {
  const m = await abrir({ ...GASTO, retencionPracticadaTipo: 19, retencionPracticadaCuota: '114' });
  assert.equal(String(m.$('exp-retencion').value), '19');
  assert.equal(String(m.$('exp-retcuota').value), '114');
  assert.equal(m.$('exp-retencion-importe').hidden, false);
  const { metodo, cuerpo } = await m.guardar();
  assert.equal(metodo, 'PUT');
  assert.equal('retencionPracticadaTipo' in cuerpo, false, '🔴 el tipo viaja sin haberlo tocado');
  assert.equal('retencionPracticadaCuota' in cuerpo, false, '🔴 la cuota viaja sin haberla tocado');
});

test('SCRUM-1721c · corregir solo el importe manda el importe', async () => {
  const m = await abrir({ ...GASTO, retencionPracticadaTipo: 15, retencionPracticadaCuota: '15' });
  m.$('exp-retcuota').value = '14';
  const { cuerpo } = await m.guardar();
  assert.equal(cuerpo.retencionPracticadaTipo, 15);
  assert.equal(cuerpo.retencionPracticadaCuota, 14);
});

test('SCRUM-1721c · pasar a «No» borra el tipo y el importe guardados', async () => {
  const m = await abrir({ ...GASTO, retencionPracticadaTipo: 15, retencionPracticadaCuota: '15' });
  m.elegir('no');
  const { cuerpo } = await m.guardar();
  assert.equal(cuerpo.retencionPracticadaTipo, null);
  assert.equal(cuerpo.retencionPracticadaCuota, null);
});

test('SCRUM-1721c · un gasto sin retención se abre en «—»: «No» no está guardado en ningún sitio', async () => {
  const m = await abrir(GASTO);
  assert.equal(String(m.$('exp-retencion').value || ''), '');
  assert.equal(m.$('exp-retencion').querySelectorAll('option')[0].textContent, '—');
});

test('SCRUM-1721c · los dos 400 de la retención no salen en crudo', async () => {
  const avisos = {
    retencion_tipo_invalido: 'Error al guardar.',
    // Firmado por delegación: SCRUM-1721 c.24876.
    retencion_cuota_invalida: 'Revisa el importe retenido: no puede ser negativo ni llevar más de dos decimales.',
  };
  for (const [codigo, aviso] of Object.entries(avisos)) {
    const m = await abrir(GASTO, () => respuesta(400, { ok: false, error: codigo }));
    m.elegir('15');
    m.$('exp-retcuota').value = '15.555';
    await m.guardar();
    assert.equal(m.$('exp-error').textContent, aviso, codigo);
    assert.ok(m.$('exp-modal'), '🔴 el modal se ha cerrado con el gasto sin guardar');
  }
});

// SCRUM-1721g · el aviso de la retención sin proveedor. Texto firmado por el fundador (24-dic-2026).
const SIN_PROVEEDOR = 'Elige también el proveedor. Sin él, esta retención no entra en los modelos 111 y 115.';
const UN_PROVEEDOR = async () => respuesta(200, [{ id: 12, name: 'Gestoría Sol', taxId: null }]);
const seVeElAviso = (m) => {
  const p = m.$('exp-retencion-sin-proveedor');
  assert.ok(p, '🔴 el modal no tiene el aviso');
  assert.equal(p.textContent, SIN_PROVEEDOR);
  return !p.hidden;
};

test('SCRUM-1721g · el aviso sale con un «Sí» sin proveedor, y se va al elegirlo o al quitar el «Sí»', async () => {
  const m = await abrir(null, undefined, undefined, UN_PROVEEDOR);
  assert.equal(seVeElAviso(m), false, 'sin elegir nada no hay de qué avisar');
  for (const tipo of ['15', '7', '19']) { m.elegir(tipo); assert.equal(seVeElAviso(m), true, `«Sí, ${tipo} %»`); }
  m.proveedor('12');
  assert.equal(seVeElAviso(m), false, '🔴 con proveedor sigue avisando');
  m.proveedor('');
  assert.equal(seVeElAviso(m), true, '🔴 al quitar el proveedor no vuelve');
  m.elegir('no');
  assert.equal(seVeElAviso(m), false, '🔴 con «No» sigue avisando');
  m.elegir('15');
  m.elegir('');
  assert.equal(seVeElAviso(m), false, '🔴 con «—» sigue avisando');
});

test('SCRUM-1721g · avisa pero deja guardar', async () => {
  const m = await abrir(null, undefined, undefined, UN_PROVEEDOR);
  m.$('exp-concept').value = 'Gestoría';
  m.$('exp-amount').value = '106';
  m.elegir('15');
  m.$('exp-retcuota').value = '15';
  assert.equal(seVeElAviso(m), true, 'suelo');
  const { metodo, cuerpo } = await m.guardar();
  assert.equal(metodo, 'POST');
  assert.equal(cuerpo.providerId, null);
  assert.equal(cuerpo.retencionPracticadaTipo, 15);
});

test('SCRUM-1721g · al editar: avisa si el gasto guardado no tiene proveedor; si lo tiene no, ni mientras carga la lista', async () => {
  const con = { ...GASTO, retencionPracticadaTipo: 15, retencionPracticadaCuota: '15' };
  assert.equal(seVeElAviso(await abrir(con, undefined, undefined, UN_PROVEEDOR)), true);
  const suyo = { ...con, providerId: 12, provider: { id: 12, name: 'Gestoría Sol' } };
  const cargando = await abrir(suyo, undefined, undefined, () => new Promise(() => {}));
  assert.equal(seVeElAviso(cargando), false, '🔴 avisa de que falta un proveedor que el gasto sí tiene');
  // Con la lista ya cargada no se mira aquí: este mini-DOM no lleva `<option selected>` al `.value` del
  // desplegable. Lo mira en navegador docs/master/evidencias/SCRUM-1721/capturas-1721d-borrador-y-aviso.mjs.
});

test('SCRUM-1721g · lo que dice el aviso es lo que hace el borrador: con un «Sí» y sin proveedor, fuera de los dos modelos', () => {
  for (const tipo of TIPOS_RETENCION_PRACTICADA_VALIDOS) {
    const gasto = {
      id: 1, merchantId: 71, date: '2026-12-01', providerId: null, category: tipo === 19 ? 'alquiler' : 'otros',
      baseAmount: '100', retencionPracticadaTipo: tipo, retencionPracticadaCuota: '10', retencionPracticadaDeclarada: null,
    };
    const de = (g) => construirBorradorRetenciones({ gastos: [g], merchantId: 71, año: 2026, trimestre: 4 });
    const colocado = (b) => b.modelo111.resultado.valor + b.modelo115.resultado.valor;
    assert.deepEqual(de(gasto).sinClasificar.map((g) => g.motivo), ['sin_perceptor'], String(tipo));
    assert.equal(colocado(de(gasto)), 0);
    assert.equal(colocado(de({ ...gasto, providerId: 12 })), 10, 'suelo: con proveedor sí entra');
  }
});

export const MUTACIONES_QUE_ME_TUMBAN = [
  {
    fichero: 'public/dashboard/js/expensesView.js',
    de: "retSel.addEventListener('change', avisarRetencionSinProveedor);",
    a: '',
    cae: 'SCRUM-1721g · el aviso sale con un «Sí» sin proveedor, y se va al elegirlo o al quitar el «Sí»',
  },
  {
    // No se entera de que se ha elegido proveedor.
    fichero: 'public/dashboard/js/expensesView.js',
    de: 'ayudaNif.hidden = hayProveedor;\n    avisarRetencionSinProveedor();',
    a: 'ayudaNif.hidden = hayProveedor;',
    cae: 'SCRUM-1721g · el aviso sale con un «Sí» sin proveedor, y se va al elegirlo o al quitar el «Sí»',
  },
  {
    // Avisa sin que haya retención.
    fichero: 'public/dashboard/js/expensesView.js',
    de: "aviso.hidden = ayudaNif.hidden || numeroONull(document.getElementById('exp-retencion').value) === null;",
    a: 'aviso.hidden = ayudaNif.hidden;',
    cae: 'SCRUM-1721g · el aviso sale con un «Sí» sin proveedor, y se va al elegirlo o al quitar el «Sí»',
  },
  {
    // Mira el desplegable, que está vacío mientras carga la lista.
    fichero: 'public/dashboard/js/expensesView.js',
    de: 'aviso.hidden = ayudaNif.hidden ||',
    a: 'aviso.hidden = !!provSel.value ||',
    cae: 'SCRUM-1721g · al editar: avisa si el gasto guardado no tiene proveedor; si lo tiene no, ni mientras carga la lista',
  },
  {
    // Sin el filtro, abrir y guardar reescribe la retención en cada edición.
    fichero: 'public/dashboard/js/expensesView.js',
    de: 'if (retSel && (retSel.value !== retencionAlAbrir.tipo || retCuota.value !== retencionAlAbrir.cuota)) {',
    a: 'if (retSel) {',
    cae: 'SCRUM-1721c · un gasto con retención se abre con lo suyo, y guardar sin tocarla no la manda',
  },
  {
    // «No» dejaría la cuota puesta sin tipo: el borrador la contaría como «sin colocar».
    fichero: 'public/dashboard/js/expensesView.js',
    de: 'payload.retencionPracticadaCuota = tipoRetenido === null ? null : numeroONull(retCuota.value);',
    a: 'payload.retencionPracticadaCuota = numeroONull(retCuota.value);',
    cae: 'SCRUM-1721c · pasar a «No» borra el tipo y el importe guardados',
  },
  {
    fichero: 'public/dashboard/js/expensesView.js',
    de: "retSel.addEventListener('change', mostrarImporteRetenido);",
    a: '',
    cae: 'SCRUM-1721c · el importe aparece con un «Sí» y se va con «No»',
  },
  {
    // El código del servidor, en crudo en la pantalla.
    fichero: 'public/dashboard/js/expensesView.js',
    de: "showExpError(mensajeParaPersona(err, 'Error al guardar.'));",
    a: 'showExpError(err.message);',
    cae: 'SCRUM-1721c · los dos 400 de la retención no salen en crudo',
  },
  {
    // Sin la rama, un importe malo dice «Error al guardar.» y no qué hay que corregir.
    fichero: 'public/dashboard/js/expensesView.js',
    de: "err.code === 'retencion_cuota_invalida'",
    a: 'false',
    cae: 'SCRUM-1721c · los dos 400 de la retención no salen en crudo',
  },
  {
    // Sin lista, un desplegable sin porcentajes: el gasto con retención se abriría en «—».
    fichero: 'public/dashboard/js/expensesView.js',
    de: "opcionesRetencion.length === 0 ? '' :",
    a: "false ? '' :",
    cae: 'SCRUM-1721c · sin la lista del servidor no hay campo, y el gasto que tenía retención no la pierde',
  },
  {
    // El panel no guarda la lista: el campo desaparece para todos.
    fichero: 'public/dashboard/js/app.js',
    de: 'Array.isArray(me.retencionPracticadaOpciones)',
    a: 'Array.isArray(me.retencionPracticada)',
    cae: 'SCRUM-1721c · un alta con «Sí, 15 %» manda el tipo y el importe',
  },
];
