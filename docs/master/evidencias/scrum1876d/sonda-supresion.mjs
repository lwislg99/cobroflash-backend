// docs/master/evidencias/scrum1876d/sonda-supresion.mjs — SCRUM-1876d
//
// Se ejecuta `suprimirMerchant` (el de `dist/`) contra una base de mentira que GUARDA filas y
// aplica el `data` de cada `updateMany`; la fila de cliente lleva `callbackNote` con un nombre dentro.
// Control negativo: `callbackOn` (la fecha) no está en la lista y tiene que quedarse como estaba.
// Las mutaciones van en el catálogo de scrum497, no aquí.
//
//     node docs/master/evidencias/scrum1876d/sonda-supresion.mjs
//
// Salidas: 0 redactado · 1 algo en claro.
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../../..');
const imp = (r) => import(pathToFileURL(path.join(RAIZ, r)).href);

const { suprimirMerchant } = await imp('dist/modules/system/domain/supresionMerchant.service.js');
const { REDACTADO } = await imp('dist/modules/system/domain/anonimizarMerchant.js');
const ANTES = 'llamar a Sonia el martes por la tarde';
const cliente = { merchantId: 77, name: 'x', callbackNote: ANTES, callbackOn: '2026-12-01' };
const db = new Proxy({}, { get: (_d, modelo) => ({
  updateMany: async ({ data }) => { if (modelo === 'customer') Object.assign(cliente, data); return { count: 1 }; },
}) });
const r = await suprimirMerchant({ merchantId: 77, actor: { tipo: 'merchant', teamMemberId: null }, db, auditar: async () => ({ id: 1 }) });
console.log(`SONDA · ok=${r.ok} · callbackNote=${JSON.stringify(cliente.callbackNote)} · callbackOn=${cliente.callbackOn}`);
const sondaBien = r.ok && cliente.callbackNote === REDACTADO && !JSON.stringify(cliente).includes('Sonia') && cliente.callbackOn === '2026-12-01';

console.log(`sonda ${sondaBien ? 'bien' : 'MAL'}`);
process.exitCode = sondaBien ? 0 : 1;
