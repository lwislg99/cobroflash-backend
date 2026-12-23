// tests/scrum1667-pagina-de-firma-legible.test.mjs — SCRUM-1666 + SCRUM-1667 + SCRUM-1668 (S1)
//
// LA PÁGINA DONDE FIRMA EL CLIENTE SE LEE Y SE TOCA EN UN MÓVIL: la pista del lienzo con contraste,
// «Borrar» de 44 px, la tabla valorada con forma de móvil, y las cabeceras y la guía firmadas.
//
// ⚠️ LO QUE ESTE TEST NO MIDE: píxeles. Lee el CSS y el HTML que se sirven, no la caja pintada. La
// medida de navegador (390 y 1280, `getBoundingClientRect`) es
// `docs/master/evidencias/SCRUM-1667/medir-pagina-de-firma.mjs`.
import test from 'node:test';
import assert from 'node:assert/strict';
import { ALBARAN_FIRMA_CSS } from '../dist/modules/jobs/app/routes/albaranFirmaEstilo.js';
import { PRESUPUESTO_FIRMA_CSS } from '../dist/modules/system/app/routes/quoteDecisionEstilo.js';
import { renderLineasAlbaran } from '../dist/modules/jobs/app/routes/albaranPublicVista.js';
import { bancoDelParte } from './_banco-firma-del-parte.mjs';

/** Mutaciones que este test tiene que tumbar (se aplican con `aplicarUna`, scripts/meta-guard-mutaciones.mjs). */
export const MUTACIONES_QUE_ME_TUMBAN = [
  {
    fichero: 'src/modules/jobs/app/routes/albaranFirmaEstilo.ts',
    de: '  .sig-placeholder{position:absolute;top:50%;left:50%;transform:translate(-50%,-50%);color:#3f4a45;',
    a: '  .sig-placeholder{position:absolute;top:50%;left:50%;transform:translate(-50%,-50%);color:#cdd2cb;',
    cae: 'SCRUM-1667 · parte: la pista del lienzo da 4,5:1 o más contra su fondo',
  },
  {
    fichero: 'src/modules/jobs/app/routes/albaranFirmaEstilo.ts',
    de: '  .btn-clear{font-size:13px;min-height:44px;',
    a: '  .btn-clear{font-size:13px;',
    cae: 'SCRUM-1667 · parte: «Borrar» declara 44 px de alto',
  },
  {
    fichero: 'src/modules/jobs/app/routes/albaranFirmaEstilo.ts',
    de: '    .lines-valorado .lines-table th:first-child,.lines-valorado .lines-table td:first-child{grid-column:1/-1;padding-left:0}',
    a: '',
    cae: 'SCRUM-1666 · en móvil el concepto va en su línea y las cuatro columnas cortas debajo',
  },
  {
    fichero: 'src/modules/jobs/app/routes/albaranPublicVista.ts',
    de: '  return `<div class="lines-valorado">${tabla}</div>`',
    a: '  return tabla',
    cae: 'SCRUM-1666 · la tabla valorada lleva la caja de la que cuelga la forma de móvil, y la SIN_VALORAR no',
  },
];

/** La declaración `prop` de la regla `sel` (la primera, fuera de `@media`). */
function valor(css, sel, prop) {
  const esc = sel.replace(/[.]/g, '\\.');
  const regla = new RegExp(`(?:^|\\n)\\s*${esc}\\s*\\{([^}]*)\\}`).exec(css);
  assert.ok(regla, `CIEGO: no encuentro la regla ${sel}`);
  const d = regla[1].split(';').map((x) => x.split(':')).find(([p]) => p.trim() === prop);
  return d ? d[1].trim() : null;
}
const luz = (hex) => {
  const c = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
    .map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
};
const contraste = (a, b) => { const [x, y] = [luz(a), luz(b)].sort((m, n) => n - m); return (x + 0.05) / (y + 0.05); };

const LINEAS = [
  { concepto: 'Codo multicapa 20 mm a presión', cantidad: 4, unidad: 'ud', precioUnitario: 3.2, tipoIva: 21 },
  { concepto: 'Mano de obra', cantidad: 2.5, unidad: 'h', precioUnitario: 38, tipoIva: 21 },
];

test('control · el cálculo de contraste: negro sobre blanco 21, y el color viejo suspende', () => {
  assert.equal(Math.round(contraste('#000000', '#ffffff')), 21);
  assert.ok(contraste('#cdd2cb', '#f7f8f6') < 1.6);
});

const pistaLegible = (css) => {
  const r = contraste(valor(css, '.sig-placeholder', 'color'), valor(css, '.sig-wrapper', 'background'));
  assert.ok(r >= 4.5, `🔴 «Firma aquí» da ${r.toFixed(2)}:1 y hace falta 4,5:1.`);
};
const borrarSeToca = (css) => {
  assert.equal(valor(css, '.btn-clear', 'min-height'), '44px', '🔴 «Borrar» vuelve a medir 29 px.');
};

test('SCRUM-1667 · parte: la pista del lienzo da 4,5:1 o más contra su fondo', () => pistaLegible(ALBARAN_FIRMA_CSS));
test('SCRUM-1667 · parte: «Borrar» declara 44 px de alto', () => borrarSeToca(ALBARAN_FIRMA_CSS));
// El presupuesto lleva el mismo lienzo con el mismo defecto: mismo arreglo, misma vara.
test('SCRUM-1667 · presupuesto: la pista del lienzo da 4,5:1 o más contra su fondo', () => pistaLegible(PRESUPUESTO_FIRMA_CSS));
test('SCRUM-1667 · presupuesto: «Borrar» declara 44 px de alto', () => borrarSeToca(PRESUPUESTO_FIRMA_CSS));

test('SCRUM-1666 · en móvil el concepto va en su línea y las cuatro columnas cortas debajo', () => {
  const movil = ALBARAN_FIRMA_CSS.split('@media (max-width:491px){')[1];
  assert.ok(movil, '🔴 la página de firma no tiene forma de móvil para la tabla valorada.');
  assert.match(movil, /\.lines-valorado tr\{display:grid;grid-template-columns:(minmax\(0,[\d.]+fr\)\s?){4};/);
  assert.match(movil, /td:first-child\{grid-column:1\/-1/, '🔴 el concepto vuelve a compartir línea con los importes.');
});

test('SCRUM-1666 · la tabla valorada lleva la caja de la que cuelga la forma de móvil, y la SIN_VALORAR no', () => {
  assert.match(renderLineasAlbaran(LINEAS, 'VALORADO'), /<div class="lines-valorado"[^>]*><table class="lines-table"[^>]*>/);
  assert.equal(renderLineasAlbaran(LINEAS, 'SIN_VALORAR').includes('lines-valorado'), false);
});

test('SCRUM-1668 · las cinco cabeceras del valorado, en mayúsculas como el PDF', () => {
  const ths = [...renderLineasAlbaran(LINEAS, 'VALORADO').matchAll(/<th[^>]*>([^<]*)<\/th>/g)].map((m) => m[1]);
  assert.deepEqual(ths, ['CONCEPTO', 'CANTIDAD', 'UNIDAD', 'PRECIO UD.', 'IMPORTE']);
});

test('SCRUM-1668 · «¿En calidad de qué firma?» arranca con la guía y sin declarar nada', async () => {
  const { cuerpo } = await bancoDelParte().pagina();
  const select = /<select id="firmante-calidad"[^>]*>([\s\S]*?)<\/select>/.exec(cuerpo);
  assert.ok(select, 'CIEGO: la página no trae el selector.');
  assert.match(select[1], /^<option value="" selected[^>]*>Elige una opción<\/option>/);
  assert.equal(select[1].split(' selected').length - 1, 1, '🔴 hay una calidad premarcada: sería una declaración que nadie ha hecho.');
});
