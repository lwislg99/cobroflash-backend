// SCRUM-2085 · el fichero roto y el «.xls» HTML en yaqu.app, SOLO en la cuenta de pruebas +qa (merchant 46).
//   node docs/master/evidencias/SCRUM-2085/destino-qa-2085.mjs
// Solo llama a ANALIZAR, que no escribe. La cookie la abre `node scripts/qa/sesion-panel.mjs login <correo de +qa>` y
// no se imprime. Los ficheros salen de `tests/fixtures/scrum1956t/` (clientes inventados, teléfonos imposibles).
import fs from 'node:fs';

const BASE = 'https://yaqu.app';
const MERCHANT = 46;
const cookie = fs.readFileSync('C:/Users/Admin/.yaqu-qa-sesion.txt', 'utf8').trim().split(';')[0];
const pedir = async (metodo, ruta, cuerpo) => {
  const r = await fetch(BASE + ruta, {
    method: metodo, redirect: 'manual',
    headers: { cookie, 'content-type': 'application/json' },
    body: cuerpo ? JSON.stringify(cuerpo) : undefined,
  });
  return { estado: r.status, hora: r.headers.get('date'), json: await r.json().catch(() => null) };
};
const parar = (...x) => { console.log('PARADO:', ...x); process.exit(2); };

const me = await pedir('GET', '/admin/me');
if (me.json?.merchantId !== MERCHANT) parar('la sesión no es la de QA (46)', me.estado);
const v = await pedir('GET', '/version');
console.log(`${v.hora} · /version → ${v.estado} ${JSON.stringify(v.json)}`);

const ods = fs.readFileSync(new URL('../../../../tests/fixtures/scrum1956t/clientes.ods', import.meta.url));
const FILAS = [['Nombre', 'Teléfono', 'Dirección'], ['Ana Gómez', '000550101', 'C/ Mayor 1']];
const html = `<html><body><table>${FILAS.map((f) => `<tr>${f.map((x) => `<td>${x}</td>`).join('')}</tr>`).join('')}</table></body></html>`;
const csv = FILAS.map((f) => f.join(';')).join('\r\n');
let mal = 0;
for (const que of ['customers', 'products', 'providers']) {
  for (const [nombre, bytes, estado, error] of [
    ['.ods cortado por la mitad', ods.subarray(0, ods.length >> 1), 400, 'fichero_ilegible'],
    ['«.xls» que por dentro es HTML', Buffer.from(html, 'utf8'), 400, 'formato_no_admitido'],
    ['CONTROL: un CSV bueno', Buffer.from(csv, 'utf8'), 200, undefined],
  ]) {
    const a = await pedir('POST', `/admin/${que}/import/analizar`, { fichero: bytes.toString('base64') });
    const ok = a.estado === estado && a.json?.error === error;
    if (!ok) mal++;
    console.log(`${a.hora} · ${ok ? 'OK ' : 'MAL'} · ${que} · ${nombre} → ${a.estado} ${a.json?.error ?? JSON.stringify(a.json?.recuento)}`);
  }
}
if (mal) parar(`${mal} de 9 no dan lo esperado`);
console.log('VEREDICTO: 9 de 9');
