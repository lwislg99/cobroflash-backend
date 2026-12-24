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
//     gasto sin retención se abre en «—» y nunca en «No».
import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { cargarDashboard } from './_banco-vistas.mjs';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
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

/** Abre el modal con el gasto dado (o en alta) y devuelve cómo mirarlo y cómo guardarlo. */
async function abrir(gasto, alGuardar = () => respuesta(200, {})) {
  const enviadas = [];
  const fetch = async (url, opts = {}) => {
    const metodo = (opts && opts.method) || 'GET';
    if (metodo === 'POST' || metodo === 'PUT') {
      enviadas.push({ url: String(url), metodo, cuerpo: JSON.parse(opts.body) });
      return alGuardar();
    }
    return respuesta(200, []);
  };
  const banco = cargarDashboard(RAIZ, { red: { fetch } });
  banco.ctx.openExpenseModal(gasto, { onSaved: async () => {} });
  await ticks();
  const $ = (id) => banco.ctx.document.getElementById(id);
  return {
    $,
    enviadas,
    elegir(valor) { $('exp-retencion').value = valor; $('exp-retencion').disparar('change'); },
    async guardar() {
      const oyentes = ($('exp-save')._oyentes && $('exp-save')._oyentes.click) || [];
      assert.ok(oyentes.length > 0, '🔴 CIEGO: «Guardar» no tiene oyente de clic');
      await Promise.all(oyentes.map((f) => f.call($('exp-save'), EV)));
      return enviadas[enviadas.length - 1];
    },
  };
}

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
    // Firmado por delegación: SCRUM-1721 c.24877.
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

export const MUTACIONES_QUE_ME_TUMBAN = [
  {
    // Sin el filtro, abrir y guardar reescribe la retención en cada edición.
    fichero: 'public/dashboard/js/expensesView.js',
    de: 'if (retSel.value !== retencionAlAbrir.tipo || retCuota.value !== retencionAlAbrir.cuota) {',
    a: 'if (true) {',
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
];
