// SCRUM-2200 · UN NEGOCIO DE ESPAÑA SIN ZONA GUARDADA LEE LA HORA DE MADRID EN SU PRESUPUESTO, no la UTC: la
// firma y el sello del PDF, y «Ya aceptaste… el» / «Rechazaste… el» de la página del cliente. Sigue a SCRUM-2187.
//
// El PDF se genera por el constructor de las puertas y se lee su texto; la página se pide por su ruta. El doble de
// la base APLICA el `select` del negocio: si la consulta no pide `country`, aquí tampoco llega.
//
// 🔴 LO QUE NO CAMBIA, y se fija: «Válido hasta el…» y «caducó el…». El panel guarda las 23:59:59 del reloj de quien
// lo escribe; con Madrid, un negocio canario sin zona guardada prometería un día de más.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import { createRequire } from 'node:module';
import { inyectarBase, moduloDeDist, MERCHANT } from './_envio-doblado.mjs';
import { textoDePdf } from './_pdf-texto.mjs';

const PAGINA = '../dist/modules/system/app/routes/quoteDecisionLanding.routes.js';
const express = createRequire(import.meta.url)('express');

export const MUTACIONES_QUE_ME_TUMBAN = [
  {
    fichero: 'src/modules/quotes/domain/presupuestoParaPdf.ts',
    de: '    zona: zonaAlPintar(merchant),\n',
    a: '    zona: zonaAlPintar({ ...merchant, country: null }),\n',
    cae: 'SCRUM-2200 · 🔴 PDF · España sin zona: la firma y su sello, a la hora de Madrid',
  },
  {
    fichero: 'src/modules/system/app/routes/quoteDecisionLanding.routes.ts',
    de: "new Date(quote.acceptedAt).toLocaleDateString('es-ES', {\n            timeZone: zonaAlPintar(",
    a: "new Date(quote.acceptedAt).toLocaleDateString('es-ES', {\n            timeZone: zonaDelMerchant(",
    cae: 'SCRUM-2200 · 🔴 PÁGINA · España sin zona: aceptado y rechazado, el día de Madrid',
  },
  {
    fichero: 'src/modules/system/app/routes/quoteDecisionLanding.routes.ts',
    de: "new Date(quote.rejectedAt).toLocaleDateString('es-ES', {\n            timeZone: zonaAlPintar(",
    a: "new Date(quote.rejectedAt).toLocaleDateString('es-ES', {\n            timeZone: zonaDelMerchant(",
    cae: 'SCRUM-2200 · 🔴 PÁGINA · España sin zona: aceptado y rechazado, el día de Madrid',
  },
  {
    // La validez, con Madrid supuesto: el canario sin zona promete un día de más.
    fichero: 'src/modules/quotes/domain/validez.ts',
    de: '    timeZone: zonaDelMerchant(f.merchant),\n',
    a: "    timeZone: 'Europe/Madrid',\n",
    cae: 'SCRUM-2200 · 🔴 VALIDEZ · el día que eligió el profesional, en la península y en Canarias, sin zona guardada',
  },
];

const TRAZO = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==';
const HUELLA = 'a1b2c3d4'.repeat(8);

/** El instante es el mismo; cambia la pared de cada zona. Los días van escritos A MANO. */
const INVIERNO = { at: '2026-12-23T23:30:00.000Z', madrid: '24 de diciembre de 2026', utc: '23 de diciembre de 2026', sello: '24/12/2026, 00:30:00 (hora peninsular)' };
const VERANO = { at: '2026-07-14T22:27:00.000Z', madrid: '15 de julio de 2026', utc: '14 de julio de 2026', sello: '15/07/2026, 00:27:00 (hora peninsular)' };
const ES_SIN_ZONA = { country: 'ES', timezone: null };
/** La zona guardada manda, y fuera de España sigue lo de siempre (UTC). */
const NO_CAMBIAN = [
  ['Canarias guardada', { country: 'ES', timezone: 'Atlantic/Canary' }, INVIERNO],
  ['Canarias guardada', { country: 'ES', timezone: 'Atlantic/Canary' }, VERANO],
  ['Portugal sin zona', { country: 'PT', timezone: null }, INVIERNO],
  ['sin país ni zona', { country: null, timezone: null }, VERANO],
];

let fila;
const conSelect = (f, select) => (select ? Object.fromEntries(Object.keys(select).map((k) => [k, f[k]])) : { ...f });
inyectarBase({
  'quote.findUnique': ({ include }) => ({ ...fila, merchant: conSelect(fila.merchant, include?.merchant?.select) }),
}, [PAGINA]);
const { quoteDecisionLandingRouter } = moduloDeDist(PAGINA);
const { paramsDePresupuestoParaPdf } = moduloDeDist('../dist/modules/quotes/domain/presupuestoParaPdf.js');
const { generateQuotePdf } = moduloDeDist('../dist/modules/invoicing/infra/pdf/pdf.service.js');

const presupuesto = (negocio, campos) => ({
  id: 2200001, merchantId: MERCHANT, quoteNumber: null, revision: 0, status: 'accepted', currency: 'EUR', total: '121.00',
  lines: [{ concept: 'Mano de obra', qty: 1, price: 100, tax: 0.21 }], createdAt: new Date('2026-06-01T10:00:00Z'),
  validUntil: null, acceptedAt: null, rejectedAt: null, signatureUrl: null, evidenciaFirma: null,
  merchant: { id: MERCHANT, name: 'Fontanería 2200', legalName: null, taxId: null, address: null, logoUrl: null, whatsappPhone: null, flags: null, clausulasPresupuesto: null, ...negocio },
  customer: { name: 'Ana Prueba' }, ...campos,
});

async function elPapel(q) {
  const { outPath } = await generateQuotePdf(paramsDePresupuestoParaPdf({ quote: q, merchant: q.merchant, customer: q.customer, fotos: [] }));
  const texto = textoDePdf(outPath);
  fs.rmSync(outPath, { force: true });
  return texto;
}
async function laPagina(q) {
  fila = q;
  const servidor = http.createServer(express().use('/pay', quoteDecisionLandingRouter));
  await new Promise((r) => servidor.listen(0, '127.0.0.1', r));
  try {
    // node:http con agent:false, no fetch (SCRUM-560).
    const r = await new Promise((resolve, reject) => {
      http.get({ host: '127.0.0.1', port: servidor.address().port, path: '/pay/quote/tok2200', agent: false }, (res) => {
        let cuerpo = '';
        res.setEncoding('utf8');
        res.on('data', (t) => { cuerpo += t; });
        res.on('end', () => resolve({ status: res.statusCode, cuerpo }));
      }).on('error', reject);
    });
    assert.equal(r.status, 200, `🔴 CIEGO: la página contesta ${r.status}`);
    return r.cuerpo;
  } finally { await new Promise((r) => servidor.close(r)); }
}
const junto = (t) => t.replace(/\s+/g, '');
const dice = (texto, aguja, quien) =>
  assert.equal(junto(texto).split(junto(aguja)).length - 1, 1, `🔴 ${quien}: no dice una vez «${aguja}» · ${texto.slice(-900)}`);

const firmado = (negocio, at) => presupuesto(negocio, {
  acceptedAt: new Date(at), signatureUrl: TRAZO,
  evidenciaFirma: { firmante: 'Ana Prueba', firmadoAt: at, canal: 'remoto', contentHash: HUELLA },
});
async function elPdfDice(negocio, { at }, dia, sello, quien) {
  const papel = await elPapel(firmado(negocio, at));
  dice(papel, `Firmado digitalmente por Ana Prueba el ${dia}`, quien);
  dice(papel, sello, quien);
  dice(papel, HUELLA, `${quien}, la huella`);
}
async function laPaginaDice(negocio, { at }, dia, quien) {
  const aceptada = await laPagina(presupuesto(negocio, { status: 'accepted', acceptedAt: new Date(at) }));
  assert.match(aceptada, new RegExp(`Ya aceptaste este [^<]* el ${dia}\\.`), `🔴 ${quien}: aceptado`);
  const rechazada = await laPagina(presupuesto(negocio, { status: 'rejected', rejectedAt: new Date(at) }));
  assert.match(rechazada, new RegExp(`<strong[^>]*>[^<]* el ${dia}\\.?</strong>`), `🔴 ${quien}: rechazado`);
}

test('SCRUM-2200 · 🔴 PDF · España sin zona: la firma y su sello, a la hora de Madrid, en invierno y en verano', async () => {
  await elPdfDice(ES_SIN_ZONA, INVIERNO, INVIERNO.madrid, INVIERNO.sello, 'invierno');
  await elPdfDice(ES_SIN_ZONA, VERANO, VERANO.madrid, VERANO.sello, 'verano');
});

test('SCRUM-2200 · 🔴 PÁGINA · España sin zona: aceptado y rechazado, el día de Madrid, en invierno y en verano', async () => {
  await laPaginaDice(ES_SIN_ZONA, INVIERNO, INVIERNO.madrid, 'invierno');
  await laPaginaDice(ES_SIN_ZONA, VERANO, VERANO.madrid, 'verano');
});

test('SCRUM-2200 · CONTROL · con Canarias guardada, o fuera de España, el PDF y la página dicen lo de siempre', async () => {
  const servidor = (at) => new Date(at).toLocaleString('es-ES', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit', second: '2-digit' });
  for (const [quien, negocio, cuando] of NO_CAMBIAN) {
    await elPdfDice(negocio, cuando, cuando.utc, `${servidor(cuando.at)} (hora del servidor)`, quien);
    await laPaginaDice(negocio, cuando, cuando.utc, quien);
  }
});

test('SCRUM-2200 · 🔴 VALIDEZ · el día que eligió el profesional, en la península y en Canarias, sin zona guardada', async () => {
  // Las 23:59:59 del día elegido, en el reloj del navegador (`quotesView.js`): Madrid y Canarias, invierno y verano.
  for (const [quien, hasta, dia] of [
    ['península, invierno', '2099-01-20T22:59:59.000Z', '20 de enero de 2099'], ['Canarias, invierno', '2099-01-20T23:59:59.000Z', '20 de enero de 2099'],
    ['península, verano', '2099-07-20T21:59:59.000Z', '20 de julio de 2099'], ['Canarias, verano', '2099-07-20T22:59:59.000Z', '20 de julio de 2099'],
  ]) {
    const q = presupuesto(ES_SIN_ZONA, { status: 'sent', validUntil: new Date(hasta) });
    dice(await laPagina(q), `Válido hasta el ${dia}`, `${quien}, la página`);
    dice(await elPapel(q), `Válido hasta el ${dia}`, `${quien}, el PDF`);
    const caducado = presupuesto(ES_SIN_ZONA, { status: 'sent', validUntil: new Date(hasta.replace('2099', '2026').replace('-07-', '-06-')) });
    dice(await laPagina(caducado), `caducó el ${dia.replace('2099', '2026').replace('julio', 'junio')}`, `${quien}, caducado`);
  }
});
