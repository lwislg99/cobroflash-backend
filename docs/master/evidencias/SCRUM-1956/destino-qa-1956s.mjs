// SCRUM-1956s · el fichero sintético en yaqu.app, SOLO en la cuenta de pruebas +qa (merchant 46). No emite nada.
//   node qa-1956s.mjs analizar    solo analizar (no escribe)
//   node qa-1956s.mjs importar    analizar → ejecutar → leer los clientes creados → deshacer ESE lote
// La cookie la abre `node scripts/qa/sesion-panel.mjs login <correo de +qa>` y no se imprime.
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

// Teléfonos del rango imposible (SCRUM-262); nombres SIN cifras (con cifras la columna no se decide sola).
const CSV = ['Columna1;Columna2',
  'Prueba QA Ana Gómez 000550101;C/ Mayor 1',
  'Prueba QA Eva Martín 000 550 102;Plaza Real 3',
  'Prueba QA Luis Pardo - 000550103;Avda. Sur 2'].join('\r\n') + '\r\n';
const fichero = Buffer.from(CSV, 'utf8').toString('base64');

const a = await pedir('POST', '/admin/customers/import/analizar', { fichero });
if (a.estado !== 200) parar('analizar', a.estado, JSON.stringify(a.json));
console.log(`${a.hora} · analizar → 200 · cabecera fila ${a.json.mapeo.filaCabecera} · columnas ${JSON.stringify(a.json.columnas.map((c) => [c.cabecera, c.rol, c.origen]))} · recuento ${JSON.stringify(a.json.recuento)}`);
for (const f of a.json.filas) console.log(`  fila ${f.fila}: ${f.estado}${f.motivo ? ' · ' + f.motivo : ''}${f.cliente ? ` · «${f.cliente.name}» tel ${f.cliente.phone ?? f.cliente.mobile}` : ''}`);

if (process.argv[2] === 'importar') {
  if (a.json.recuento.importar !== 3) parar('se esperaban 3 para importar; no ejecuto');
  const e = await pedir('POST', '/admin/customers/import/ejecutar', { fichero, huella: a.json.huella, codificacion: a.json.codificacion, mapeo: a.json.mapeo });
  const { ok, ...resto } = e.json ?? {};
  console.log(`${e.hora} · ejecutar → ${e.estado} · ${JSON.stringify(resto).slice(0, 900)}`);
  const lote = e.json?.lote;
  if (!lote) parar('sin lote en la respuesta: no puedo leer ni deshacer');
  const p = await pedir('GET', `/admin/customers/import/lote/${lote}/previa`);
  console.log(`${p.hora} · previa del lote → ${p.estado} · ${JSON.stringify(p.json).slice(0, 900)}`);
  const l = await pedir('GET', `/admin/customers?search=${encodeURIComponent('Prueba QA')}`);
  const items = l.json?.items ?? l.json?.customers ?? (Array.isArray(l.json) ? l.json : []);
  console.log(`${l.hora} · lista → ${l.estado} · ${JSON.stringify(items.filter((c) => /^Prueba QA (Ana|Eva|Luis) /.test(c.name)).map((c) => [c.id, c.name, c.phone, c.mobile ?? null, c.address ?? null]))}`);
  const d = await pedir('POST', `/admin/customers/import/lote/${lote}/deshacer`);
  console.log(`${d.hora} · deshacer → ${d.estado} · ${JSON.stringify(d.json).slice(0, 600)}`);
}
