// tests/scrum2117-pdf-sin-congelar-con-sif-apagado.test.mjs — SCRUM-2117 (trinquete de un defecto declarado)
//
// Sin gate: ni BD, ni red, ni certificado. EJECUTA `sellarTrasEmision` de `dist/` con un doble de la BASE
// (no del camino de emisión) y un `congelarPdf` espía, que es la entrada que la propia función ofrece
// (`opciones.congelarPdf`, SCRUM-665e). No toca `src/`, ni el esquema, ni ninguna base (reglas 38 y 40):
// sólo LEE el camino de emisión.
//
// 🔴 ESTO NO ES UN VERDE QUE BENDICE EL COMPORTAMIENTO DE HOY. Es un TRINQUETE de UN defecto conocido:
//
//   El comentario de SCRUM-665e (`selladoEstado.ts`, encima de `congelarTrasEmitir`) dice que toda llamada a
//   `sellarTrasEmision` congela el PDF al emitir cuando la factura queda en `sellado` o `no_aplica`. Hay DOS
//   salidas que dejan `no_aplica`, y sólo una congela:
//     · salida 1 — el documento no entra en la cadena (comercio no español, sin NIF, o justificante `J-`):
//       `no_aplica` Y congela.
//     · salida 2 — entra en la cadena pero `SIF_ENABLED` está en OFF (SCRUM-1779d): `no_aplica` y vuelve
//       SIN congelar. El PDF se genera y se congela la primera vez que alguien lo pide (c.21191).
//   Es lo medido en las 7 facturas de +qa/46 (SCRUM-2000): `no_aplica`, `pdfUrl` PENDING_PDF y
//   `pdfSha256` null.
//
//   Nadie lo vio porque los bancos que miran el congelado ENCIENDEN el flag: `scrum665e` pone
//   `SIF_ENABLED=true` para todo el fichero desde que se juntó con 1779d, y su caso ⑨ (`no_aplica` congela)
//   usa un comercio portugués, o sea la salida 1. La salida 2 no la mira ninguno.
//
// 🔵 QUÉ TENDRÁ QUE CAMBIAR CUANDO SE DECIDA (STOP de SCRUM-2117: el arreglo toca el camino de emisión):
//    · el arreglo propuesto (una llamada a `congelarTrasEmitir` en la salida 2, después de escribir
//      `no_aplica`) hace que esto salga CAMBIADO y ROJO. El mismo PR retira la entrada de
//      `DEFECTO_CONOCIDO`, y con ella retirada este fichero pasa a exigir el congelado, y en `no_aplica`.
//
// Cómo trabaja (A23 · 7, igual que `scrum1054`, `scrum1732` y `scrum1730`):
//   · DECLARADO + defecto presente → verde, y dice que es un defecto conocido, no una conformidad.
//   · DECLARADO + el comportamiento cambió → ROJO.
//   · RETIRADO + defecto presente → ROJO: retirar la declaración no es arreglarlo.
//   · RETIRADO + arreglado → verde.
//   · el control sembrado (el MISMO doble por la salida 1 SÍ congela) no sale → CIEGO, ROJO.
delete process.env.SIF_ENABLED; // el flag lo decide el override del comercio del doble, no el entorno
import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { createRequire } from 'node:module';

const RAIZ = path.resolve(import.meta.dirname, '..');
const requiere = createRequire(path.join(RAIZ, 'package.json'));
const { sellarTrasEmision } = requiere(path.join(RAIZ, 'dist/modules/invoicing/domain/selladoEstado.js'));

/**
 * 🔴 LA DECLARACIÓN DEL DEFECTO. Quien lo arregle retira la entrada en el mismo cambio
 * (`declarado: false` o borrándola). Mientras esté, cualquier cambio de este comportamiento tumba esto.
 */
export const DEFECTO_CONOCIDO = {
  pdfSinCongelarConSifApagado: { declarado: true,
    tickets: ['SCRUM-2117'],
    que: 'con SIF_ENABLED en OFF, sellarTrasEmision deja la factura en no_aplica y vuelve sin congelar el PDF (pdfSha256 null hasta la primera vez que alguien lo pide), contra el comentario de SCRUM-665e' },
};

export const MUTACIONES_QUE_ME_TUMBAN = [
  {
    // El arreglo con la forma más corta: la salida 2 congela. → CAMBIADO.
    fichero: 'src/modules/invoicing/domain/selladoEstado.ts',
    de: '  if (!sifEncendido) {',
    a: '  if (!sifEncendido) { await congelarTrasEmitir(invoice, prismaClient, congelarPdf);',
    cae: 'SCRUM-2117 · con SIF_ENABLED en OFF la emisión deja no_aplica y NO congela el PDF: defecto declarado',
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

test('SCRUM-2117 · con SIF_ENABLED en OFF la emisión deja no_aplica y NO congela el PDF: defecto declarado', async () => {
  const d = doble({ country: 'ES' });
  const r = await d.emitir();
  // CIEGO si no llegó a la salida 2: tiene que haber pasado la 1 (leer el flag del comercio) y dejar `no_aplica`.
  assert.ok(d.vistos.includes('merchant.findUnique'),
    `🔴 CIEGO: no se leyó el flag del comercio, así que no se llegó a la salida 2 (vistos: ${d.vistos.join(', ')})`);
  assert.deepEqual(r, { estado: 'no_aplica' }, `🔴 CIEGO: la salida no fue no_aplica (${JSON.stringify(r)})`);
  assert.equal(d.fila.vfEstado, 'no_aplica', '🔴 CIEGO: la fila no quedó en no_aplica');

  const declarado = DEFECTO_CONOCIDO.pdfSinCongelarConSifApagado?.declarado === true;
  if (declarado) {
    assert.deepEqual(d.congelados, [],
      '🔴 CAMBIADO: con SIF_ENABLED en OFF la emisión YA congela el PDF. Si es el arreglo de SCRUM-2117, '
        + 'retira `DEFECTO_CONOCIDO.pdfSinCongelarConSifApagado` en el mismo cambio y este caso pasa a exigirlo.');
    console.log('ℹ️  SCRUM-2117: defecto CONOCIDO y declarado (no es una conformidad): la salida 2 no congela el PDF.');
  } else {
    assert.deepEqual(d.congelados, [{ id: d.fila.id, estadoAlCongelar: 'no_aplica' }],
      '🔴 la declaración está retirada y la emisión con SIF_ENABLED en OFF sigue sin congelar el PDF '
        + '(o lo congela antes de dejar la factura en no_aplica): retirar la declaración no es arreglarlo.');
  }
});

test('SCRUM-2117 · control sembrado: el MISMO doble por la salida 1 (comercio no español) SÍ congela', async () => {
  const d = doble({ country: 'PT' });
  const r = await d.emitir();
  assert.deepEqual(r, { estado: 'no_aplica' }, `🔴 CIEGO: la salida 1 no dejó no_aplica (${JSON.stringify(r)})`);
  assert.ok(!d.vistos.includes('merchant.findUnique'), '🔴 CIEGO: el comercio no español llegó a leer el flag (no es la salida 1)');
  assert.deepEqual(d.congelados, [{ id: d.fila.id, estadoAlCongelar: 'no_aplica' }],
    '🔴 CIEGO: por la salida 1 el espía no vio el congelado, así que el caso de arriba no puede afirmar que la 2 no congela');
});
