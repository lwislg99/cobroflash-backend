// SCRUM-1956t · los formatos en yaqu.app, SOLO en la cuenta de pruebas +qa (merchant 46). No emite nada.
//   node destino-qa-1956t.mjs analizar    solo analizar (no escribe)
//   node destino-qa-1956t.mjs importar    además importa el .ods, lee el lote y deshace ESE lote
// La cookie la abre `node scripts/qa/sesion-panel.mjs login <correo de +qa>` y no se imprime.
// Los ficheros son los de `tests/fixtures/scrum1956t/` (clientes inventados, teléfonos imposibles).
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
const muestra = (n) => fs.readFileSync(new URL(`../../../../tests/fixtures/scrum1956t/${n}`, import.meta.url)).toString('base64');

const me = await pedir('GET', '/admin/me');
if (me.json?.merchantId !== MERCHANT) parar('la sesión no es la de QA (46)', me.estado);
const v = await pedir('GET', '/version');
console.log(`${v.hora} · /version → ${v.estado} ${JSON.stringify(v.json)}`);

const foto = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0, 16]), Buffer.from('JFIF\0'), Buffer.alloc(900, 7)]).toString('base64');
let mal = 0;
for (const [nombre, fichero, esperado] of [
  ['clientes.ods', muestra('clientes.ods'), 'ods'], ['tabla.docx', muestra('tabla.docx'), 'docx'],
  ['clientes.xls', muestra('clientes.xls'), null], ['tabla.doc', muestra('tabla.doc'), null],
  ['tabla.pdf', muestra('tabla.pdf'), null], ['foto JPEG (sintética)', foto, null],
]) {
  const a = await pedir('POST', '/admin/customers/import/analizar', { fichero });
  const ok = esperado
    ? a.estado === 200 && a.json.origen === esperado && a.json.recuento.importar === 3
    : a.estado === 400 && a.json.error === 'formato_no_admitido';
  if (!ok) mal++;
  console.log(`${a.hora} · ${ok ? 'OK ' : 'MAL'} · ${nombre} → ${a.estado} ${a.estado === 200 ? `${a.json.origen} ${JSON.stringify(a.json.recuento)}` : JSON.stringify(a.json)}`);
}
if (mal) parar(`${mal} de 6 no dan lo esperado`);

if (process.argv[2] === 'importar') {
  const fichero = muestra('clientes.ods');
  const a = await pedir('POST', '/admin/customers/import/analizar', { fichero });
  const e = await pedir('POST', '/admin/customers/import/ejecutar', { fichero, huella: a.json.huella, mapeo: a.json.mapeo });
  console.log(`${e.hora} · ejecutar → ${e.estado} · ${JSON.stringify(e.json?.recuento)} · ${JSON.stringify(e.json?.porMotivo)}`);
  const lote = e.json?.lote;
  if (!lote) parar('sin lote en la respuesta: no puedo leer ni deshacer');
  const p = await pedir('GET', `/admin/customers/import/lote/${lote}/previa`);
  console.log(`${p.hora} · previa del lote → ${p.estado} · ${JSON.stringify(p.json).slice(0, 600)}`);
  const d = await pedir('POST', `/admin/customers/import/lote/${lote}/deshacer`);
  console.log(`${d.hora} · deshacer → ${d.estado} · ${JSON.stringify(d.json).slice(0, 600)}`);
}
