// SCRUM-2090 · proveedores por contenido en yaqu.app, SOLO en la cuenta de pruebas +qa (merchant 46).
//   node docs/master/evidencias/SCRUM-2090/destino-qa-2090.mjs
// Solo llama a ANALIZAR, que no escribe. La cookie la abre `node scripts/qa/sesion-panel.mjs login <correo de +qa>` y
// no se imprime. Proveedores inventados, teléfonos imposibles.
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

const CASOS = [
  ['títulos desconocidos', 'providers', 'Proveedor;Tfnos;E-mial;Tax ID;C.P.\nFontasur;000 000 041;pedidos@ejemplo.es;00000001R;28001\nMaderas Ejemplo;000 000 042;ventas@ejemplo.es;00000002W;41010', 1, 'nombre,telefono,correo,nif,ignorar'],
  ['títulos en catalán', 'providers', 'Nom;Telèfon;Correu electrònic\nFontasur;000 000 041;pedidos@ejemplo.es\nMaderas Ejemplo;000 000 042;ventas@ejemplo.es', 1, 'ignorar,telefono,correo'],
  ['CONTROL: dos teléfonos, ninguno', 'providers', 'Proveedor;Notas;Tel. fijo;Tel. oficina\nFontasur;a;000 000 041;000 000 042', 1, 'nombre,notas,ignorar,ignorar'],
  ['CONTROL: en productos, nada', 'products', 'Producto;Referencia;Contacto\nGrifo;G-1;pedidos@ejemplo.es\nTubo;T-1;ventas@ejemplo.es', 1, null],
];
let mal = 0;
for (const [nombre, que, csv, fila, columnas] of CASOS) {
  const a = await pedir('POST', `/admin/${que}/import/analizar`, { fichero: Buffer.from(csv, 'utf8').toString('base64') });
  const m = a.json?.mapeo;
  const porDentro = (a.json?.columnas ?? []).filter((c) => c.origen === 'contenido').length;
  const ok = a.estado === 200 && m?.filaCabecera === fila && (columnas === null ? porDentro === 0 : m.columnas.join(',') === columnas);
  if (!ok) mal++;
  console.log(`${a.hora} · ${ok ? 'OK ' : 'MAL'} · ${nombre} → ${a.estado} fila ${m?.filaCabecera} · ${m?.columnas?.join(',')} · por contenido: ${porDentro}`);
}
if (mal) parar(`${mal} de ${CASOS.length} no dan lo esperado`);
console.log(`VEREDICTO: ${CASOS.length} de ${CASOS.length}`);
