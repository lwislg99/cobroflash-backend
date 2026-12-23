// tests/scrum2117-pdf-sin-congelar-con-sif-apagado.test.mjs — SCRUM-2117
//
// Sin gate: ni BD, ni red, ni certificado. EJECUTA `sellarTrasEmision` de `dist/` con un doble de la BASE
// (no del camino de emisión) y un `congelarPdf` espía, que es la entrada que la propia función ofrece
// (`opciones.congelarPdf`, SCRUM-665e).
//
// QUÉ EXIGE: con `SIF_ENABLED` en OFF, la factura queda en `no_aplica` Y su PDF se congela AL EMITIR, no la
// primera vez que alguien lo abre. `sellarTrasEmision` tiene DOS salidas que dejan `no_aplica`:
//   · salida 1 — el documento no entra en la cadena (comercio no español, sin NIF, o justificante `J-`).
//   · salida 2 — entra en la cadena pero `SIF_ENABLED` está en OFF (SCRUM-1779d). Ésta no congelaba.
//
// Hasta el 23-dic-2026 este fichero era el trinquete del defecto DECLARADO (`DEFECTO_CONOCIDO`, A23 · 7). La
// declaración se retiró en el mismo cambio que lo arregla. El control sembrado (el MISMO doble por la salida
// 1) sigue: si no ve el congelado, el espía está CIEGO y el caso principal no prueba nada.
delete process.env.SIF_ENABLED; // el flag lo decide el override del comercio del doble, no el entorno
import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { createRequire } from 'node:module';

const RAIZ = path.resolve(import.meta.dirname, '..');
const requiere = createRequire(path.join(RAIZ, 'package.json'));
const { sellarTrasEmision } = requiere(path.join(RAIZ, 'dist/modules/invoicing/domain/selladoEstado.js'));

export const MUTACIONES_QUE_ME_TUMBAN = [
  {
    // Se quita el arreglo: la salida 2 vuelve a dejar el PDF sin congelar.
    fichero: 'src/modules/invoicing/domain/selladoEstado.ts',
    de: '    await congelarTrasEmitir(invoice, prismaClient, congelarPdf); // SCRUM-2117',
    a: '    // sin congelar',
    cae: 'SCRUM-2117 · con SIF_ENABLED en OFF la emisión deja no_aplica y congela el PDF al emitir',
  },
  {
    // El espía deja de ser el que recibe la llamada: el control sembrado ya no ve el congelado → CIEGO.
    fichero: 'src/modules/invoicing/domain/selladoEstado.ts',
    de: '  const congelarPdf = opciones.congelarPdf ?? congelarPdfDeLaCasa;',
    a: '  const congelarPdf = congelarPdfDeLaCasa;',
    cae: 'SCRUM-2117 · control sembrado: el MISMO doble por la salida 1 (comercio no español) SÍ congela',
  },
];
/** Doble de la BASE: sólo lo que `sellarTrasEmision` lee y escribe antes de sellar. Lo demás no existe. */
function doble({ country }) {
  const fila = { id: 21170, number: 'F262117', total: { toString: () => '121.00' },
    createdAt: new Date('2026-12-02T10:00:00Z'), merchantId: 77, type: 'F1',
    vfEstado: 'pendiente_de_sellado', vfHash: null, pdfSha256: null };
  const vistos = [];
  const congelados = [];
  const cliente = {
    invoice: { update: async (a) => { vistos.push('invoice.update'); Object.assign(fila, a?.data ?? {}); return fila; } },
    // El override del comercio decide el flag (`flags.ts`: ES → override booleano → entorno → defecto).
    merchant: { findUnique: async () => { vistos.push('merchant.findUnique'); return { country, flags: { SIF_ENABLED: false } }; } },
  };
  const congelarPdf = async (id) => { congelados.push({ id, estadoAlCongelar: fila.vfEstado }); };
  const emitir = () => sellarTrasEmision(
    { id: fila.id, number: fila.number, total: fila.total, createdAt: fila.createdAt, merchantId: fila.merchantId, type: fila.type },
    { country, taxId: 'B12345678' }, cliente, { congelarPdf });
  return { fila, vistos, congelados, emitir };
}

test('SCRUM-2117 · con SIF_ENABLED en OFF la emisión deja no_aplica y congela el PDF al emitir', async () => {
  const d = doble({ country: 'ES' });
  const r = await d.emitir();
  // CIEGO si no llegó a la salida 2: tiene que haber pasado la 1 (leer el flag del comercio) y dejar `no_aplica`.
  assert.ok(d.vistos.includes('merchant.findUnique'),
    `🔴 CIEGO: no se leyó el flag del comercio, así que no se llegó a la salida 2 (vistos: ${d.vistos.join(', ')})`);
  assert.deepEqual(r, { estado: 'no_aplica' }, `🔴 CIEGO: la salida no fue no_aplica (${JSON.stringify(r)})`);
  assert.equal(d.fila.vfEstado, 'no_aplica', '🔴 CIEGO: la fila no quedó en no_aplica');

  // `estadoAlCongelar`: el PDF se pide con la factura YA en `no_aplica`; antes, el portón no deja salir documento.
  assert.deepEqual(d.congelados, [{ id: d.fila.id, estadoAlCongelar: 'no_aplica' }],
    '🔴 con SIF_ENABLED en OFF la emisión no congela el PDF (o lo pide antes de dejar la factura en no_aplica): '
      + 'queda sin huella hasta que alguien lo abra (SCRUM-2117)');
});

test('SCRUM-2117 · control sembrado: el MISMO doble por la salida 1 (comercio no español) SÍ congela', async () => {
  const d = doble({ country: 'PT' });
  const r = await d.emitir();
  assert.deepEqual(r, { estado: 'no_aplica' }, `🔴 CIEGO: la salida 1 no dejó no_aplica (${JSON.stringify(r)})`);
  assert.ok(!d.vistos.includes('merchant.findUnique'), '🔴 CIEGO: el comercio no español llegó a leer el flag (no es la salida 1)');
  assert.deepEqual(d.congelados, [{ id: d.fila.id, estadoAlCongelar: 'no_aplica' }],
    '🔴 CIEGO: por la salida 1 el espía no vio el congelado, así que el caso de arriba no puede afirmar que la 2 no congela');
});
