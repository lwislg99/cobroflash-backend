// SCRUM-1818 · r42: SONDA IDEMPOTENTE del PUT del plan, UNA sola vez, sin reintento.
// 1) GET /admin/me de +qa → su merchantId y su plan ACTUAL.
// 2) PUT /admin/plataforma/merchants/<ese id>/plan con EXACTAMENTE ese plan (aunque pasara, no cambia nada).
//    Esperado: 403 `forbidden` (+qa no es dueña de plataforma: la puerta corta antes de leer el comercio).
// 3) GET /admin/me otra vez → el plan sigue igual.
// Sale 0 si fue 403; 1 si fue otra cosa (y NO se reintenta). La cookie no se imprime.
import fs from 'node:fs';
const BASE = 'https://yaqu.app';
const cookie = fs.readFileSync('C:/Users/Admin/.yaqu-qa-sesion.txt', 'utf8').trim();
const h = { cookie, accept: 'application/json' };

const me1 = await (await fetch(`${BASE}/admin/me`, { headers: h, redirect: 'manual' })).json();
const id = me1.merchantId, plan = me1.plan;
if (!Number.isInteger(id) || typeof plan !== 'string') { console.log('NO PUDE LEER el plan actual: no se hace el PUT'); process.exit(2); }
console.log(`antes: merchant ${id} plan=${JSON.stringify(plan)}`);

const r = await fetch(`${BASE}/admin/plataforma/merchants/${id}/plan`, {
  method: 'PUT', headers: { ...h, 'content-type': 'application/json' }, body: JSON.stringify({ plan }), redirect: 'manual',
});
const cuerpo = await r.text();
console.log(`PUT /admin/plataforma/merchants/${id}/plan {"plan":${JSON.stringify(plan)}} → ${r.status} ${cuerpo.slice(0, 300)}`);
console.log(`Date del servidor: ${r.headers.get('date')}`);

const me2 = await (await fetch(`${BASE}/admin/me`, { headers: h, redirect: 'manual' })).json();
console.log(`después: merchant ${me2.merchantId} plan=${JSON.stringify(me2.plan)} · igual=${me2.plan === plan}`);
process.exit(r.status === 403 ? 0 : 1);
