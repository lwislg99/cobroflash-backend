// SCRUM-2196 · LOS PDF AGUANTAN UNA IMAGEN QUE NO SE PUEDE LEER.
//
//   ① Cada sitio que pinta una imagen de fuera (presupuesto, factura, albarán, parte), en un PROCESO APARTE: el papel
//     sale sin ella y el proceso sigue vivo.
//   ② Una imagen sana, entrelazada incluida, sigue saliendo.
//   ③ La que no se puede leer se rechaza al entrar: la firma del presupuesto y el logo, corridos; las del
//     parte y el albarán, leyendo que sus cuatro rutas preguntan antes de guardar.
//
// El logo de la factura entró después, con su permiso (SCRUM-2196b, docs/master/SCRUM-2196.md).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { imagenes, png, jpeg } from './_imagenes-de-prueba.mjs';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const imp = (p) => import(pathToFileURL(path.join(RAIZ, 'dist', p)).href);
const uri = (b, t = 'png') => `data:image/${t};base64,${b.toString('base64')}`;

export const MUTACIONES_QUE_ME_TUMBAN = [
  { fichero: 'src/modules/invoicing/infra/pdf/pdf.service.ts', de: 'exigirImagenLegible(logoBuf); ', a: '', cae: 'SCRUM-2196 ① presupuesto · logo' },
  { fichero: 'src/modules/invoicing/infra/pdf/pdf.service.ts', de: '    exigirImagenLegible(imgBuffer); // SCRUM-2196\n', a: '', cae: 'SCRUM-2196 ① presupuesto · firma' },
  { fichero: 'src/modules/invoicing/infra/pdf/pdf.service.ts', de: '      exigirImagenLegible(logoBuf);\n', a: '', cae: 'SCRUM-2196 ① factura · logo' },
  { fichero: 'src/modules/jobs/infra/albaranPdf.service.ts', de: 'exigirImagenLegible(logoBuf); ', a: '', cae: 'SCRUM-2196 ① albarán · logo' },
  { fichero: 'src/modules/jobs/infra/albaranPdf.service.ts', de: '      exigirImagenLegible(imgBuffer); // SCRUM-2196\n', a: '', cae: 'SCRUM-2196 ① albarán · firma' },
  { fichero: 'src/modules/jobs/infra/partePdf.service.ts', de: 'exigirImagenLegible(logoBuf); ', a: '', cae: 'SCRUM-2196 ① parte · logo' },
  { fichero: 'src/modules/jobs/infra/partePdf.service.ts', de: '        exigirImagenLegible(f.data as any); // SCRUM-2196\n', a: '', cae: 'SCRUM-2196 ① parte · foto' },
  { fichero: 'src/modules/jobs/infra/partePdf.service.ts', de: "          if (!firmaLegible(f.trazo)) throw new Error('imagen_ilegible'); // SCRUM-2196\n", a: '', cae: 'SCRUM-2196 ① parte · firma' },
  { fichero: 'src/core/validation/schemas.ts', de: '    .refine(logoLegible) // SCRUM-2196: el que no se puede leer no entra\n', a: '', cae: 'SCRUM-2196 ③ el logo que no se puede leer no entra' },
  { fichero: 'src/modules/quotes/domain/firmaConTrazo.ts', de: '  if (!imagenLegible(png)) return false; // SCRUM-2196: la que el PDF no puede pintar no entra\n', a: '', cae: 'SCRUM-2196 ③ la firma del presupuesto que no se puede leer no entra' },
];

const GUION = path.join(RAIZ, 'tests/_pdf-en-proceso-aparte.mjs');
/** Genera el papel en otro proceso. Devuelve cuántas imágenes lleva, o cómo murió. */
function generar(papel, sitio, imagen) {
  const r = spawnSync(process.execPath, [GUION, papel, sitio, imagen], { cwd: RAIZ, encoding: 'utf8', timeout: 60_000 });
  const m = /RESULTADO (\{.*\})/.exec(r.stdout || '');
  return { salida: r.status, ...(m ? JSON.parse(m[1]) : { murio: (r.stderr || '').split('\n').find((l) => /Error/.test(l)) }) };
}

const aguanta = (papel, sitio) => () => {
  const sana = generar(papel, sitio, 'sana');
  assert.deepEqual([sana.salida, sana.pdf], [0, true], `🔴 CIEGO: con una sana no sale: ${JSON.stringify(sana)}`);
  assert.ok(sana.imagenes > 0, '🔴 CIEGO: la imagen sana no llega al papel');
  for (const mala of Object.keys(imagenes.ilegibles)) {
    const r = generar(papel, sitio, mala);
    assert.deepEqual([r.salida, r.pdf, r.imagenes], [0, true, 0], `🔴 «${mala}»: ${JSON.stringify(r)}`);
  }
};
test('SCRUM-2196 ① presupuesto · logo', aguanta('presupuesto', 'logo'));
test('SCRUM-2196 ① presupuesto · firma', aguanta('presupuesto', 'firma'));
test('SCRUM-2196 ① factura · logo', aguanta('factura', 'logo'));
test('SCRUM-2196 ① albarán · logo', aguanta('albarán', 'logo'));
test('SCRUM-2196 ① albarán · firma', aguanta('albarán', 'firma'));
test('SCRUM-2196 ① parte · logo', aguanta('parte', 'logo'));
test('SCRUM-2196 ① parte · foto', aguanta('parte', 'foto'));
test('SCRUM-2196 ① parte · firma', aguanta('parte', 'firma'));

test('SCRUM-2196 ② una imagen sana se da por legible, entrelazada incluida', async () => {
  const { imagenLegible } = await imp('core/imagenes/imagenLegible.js');
  for (const [nombre, b] of Object.entries(imagenes.sanas)) assert.equal(imagenLegible(b), true, `🔴 ${nombre}`);
  for (const [nombre, b] of Object.entries(imagenes.ilegibles)) assert.equal(imagenLegible(b), false, `🔴 ${nombre}`);
  for (const b of [null, undefined, Buffer.alloc(0), Buffer.from('texto'), png().subarray(0, 60)]) assert.equal(imagenLegible(b), false);
});

test('SCRUM-2196 ② una sana entrelazada llega al papel', () => {
  const r = generar('parte', 'foto', 'entrelazada');
  assert.deepEqual([r.salida, r.pdf], [0, true], JSON.stringify(r));
  assert.ok(r.imagenes > 0, '🔴 la entrelazada ha dejado de salir');
});

test('SCRUM-2196 ③ el logo que no se puede leer no entra', async () => {
  const { merchantProfileUpdateSchema: e } = await imp('core/validation/schemas.js');
  const entra = (logoUrl) => e.safeParse({ logoUrl }).success;
  const webp = Buffer.concat([Buffer.from('RIFF'), Buffer.alloc(4), Buffer.from('WEBPVP8 '), Buffer.alloc(20)]);
  assert.deepEqual([uri(png()), uri(jpeg(), 'jpeg'), uri(webp, 'webp'), null].map(entra), [true, true, true, true]);
  for (const [nombre, b] of Object.entries(imagenes.ilegibles)) {
    assert.equal(entra(uri(b)), false, `🔴 entra «${nombre}»`);
    assert.equal(entra(uri(b, 'webp')), false, `🔴 entra «${nombre}» diciendo que es WebP`);
  }
});

test('SCRUM-2196 ③ la firma del presupuesto que no se puede leer no entra', async () => {
  const { firmaTieneTrazo } = await imp('modules/quotes/domain/firmaConTrazo.js');
  assert.equal(firmaTieneTrazo(uri(png({ alfa: true }))), true, 'control: una firma con trazo entra');
  for (const [nombre, b] of Object.entries(imagenes.ilegibles)) assert.equal(firmaTieneTrazo(uri(b)), false, `🔴 entra «${nombre}»`);
});

test('SCRUM-2196 ③ en el parte y el albarán no entra un PNG completo que no se puede leer', async () => {
  const { firmaAdmisible } = await imp('core/imagenes/imagenLegible.js');
  assert.equal(firmaAdmisible(uri(png({ alfa: true }))), true);
  assert.equal(firmaAdmisible(uri(jpeg(), 'jpeg')), true);
  assert.equal(firmaAdmisible(uri(Buffer.from('no es una imagen'))), true, 'control: esto ya entraba, y el papel sale sin trazo');
  for (const [nombre, b] of Object.entries(imagenes.ilegibles)) assert.equal(firmaAdmisible(uri(b)), false, `🔴 entra «${nombre}»`);
});

test('SCRUM-2196 ③ las cuatro rutas de firma del parte y del albarán preguntan antes de guardar', () => {
  for (const [f, n] of [
    ['partes', 2],
    ['albaranes', 1],
    ['albaranPublic', 1],
  ]) {
    const src = fs.readFileSync(path.join(RAIZ, `src/modules/jobs/app/routes/${f}.routes.ts`), 'utf8');
    assert.equal(src.split("const signatureData = String(req.body?.signatureData || '');").length - 1, n, `SUELO: ${f}`);
    assert.equal(src.split('!firmaAdmisible(signatureData)').length - 1, n, `🔴 ${f}: una ruta de firma no pregunta`);
  }
});
