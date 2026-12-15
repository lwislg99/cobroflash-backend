// SCRUM-2050 · DESTINO del importador en yaqu.app, SOLO en la cuenta de pruebas +qa (merchant 46).
// Encargo del orquestador del 15-dic-2026. No emite nada: solo da de alta productos y proveedores de
// prueba, todos con el prefijo «[QA-2050]», y luego los quita.
//
//   node destino-qa.mjs probar    analizar (y medir que no escribe) → ejecutar → repetir → recuentos
//   node destino-qa.mjs limpiar   borra los proveedores creados y desactiva los productos creados
//
// Cerrojos: la sesión tiene que ser la del merchant 46 (si no, PARA); la limpieza solo toca los ids
// que `probar` vio NACER (no estaban antes y llevan el prefijo), guardados fuera del repo.
// La cookie la abre `node scripts/qa/sesion-panel.mjs login <correo de +qa>` y no se imprime.
import fs from 'node:fs';
import { xlsxDe } from '../../../../tests/_xlsx-de-prueba.mjs';

const BASE = 'https://yaqu.app';
const MERCHANT = 46;
const PREFIJO = '[QA-2050]';
const ESTADO = 'C:/Users/Admin/.yaqu-qa-2050-creados.json';
const cookie = fs.readFileSync('C:/Users/Admin/.yaqu-qa-sesion.txt', 'utf8').trim().split(';')[0];
const pedir = async (metodo, ruta, cuerpo) => {
  const r = await fetch(BASE + ruta, {
    method: metodo, redirect: 'manual',
    headers: { cookie, 'content-type': 'application/json' },
    body: cuerpo ? JSON.stringify(cuerpo) : undefined,
  });
  return { estado: r.status, hora: r.headers.get('date'), json: await r.json().catch(() => null) };
};
const ver = (etiqueta, r, extra = '') => console.log(`${r.hora} · ${etiqueta} → ${r.estado}${extra}`);

const me = await pedir('GET', '/admin/me');
if (me.json?.merchantId !== MERCHANT) { console.log('PARADO: la sesión no es la de QA (46):', me.estado); process.exit(2); }

const listar = async () => {
  const p = await pedir('GET', '/admin/products');
  const v = await pedir('GET', '/admin/providers');
  if (p.estado !== 200 || v.estado !== 200) { console.log('PARADO: no pude listar', p.estado, v.estado); process.exit(2); }
  return { productos: p.json.items, proveedores: v.json.items };
};
const resumenPlan = (j) => {
  const c = {};
  for (const f of j.filas || []) c[`${f.estado}${f.motivo ? ':' + f.motivo : ''}`] = (c[`${f.estado}${f.motivo ? ':' + f.motivo : ''}`] || 0) + 1;
  return JSON.stringify(c);
};

// ── Los dos ficheros ─────────────────────────────────────────────────────────────────────────
// Tarifa en CSV, a la española: «;», coma decimal, una columna «PVP» (ambigua: con o sin IVA) y la
// fila 4 repite la 2.
const CSV = [
  'Referencia;Descripción;PVP;Coste',
  `QA2050-1;${PREFIJO} Tubo de cobre 15 mm (prueba);12,50;8,00`,
  `QA2050-2;${PREFIJO} Codo de latón (prueba);3,63;1,20`,
  `QA2050-1;${PREFIJO} Tubo de cobre 15 mm (prueba);12,50;8,00`,
].join('\r\n') + '\r\n';
// Proveedores en .xlsx de verdad; la fila 4 es la 2 con otras mayúsculas y sin tilde.
const XLSX = await xlsxDe([
  [1, ['Nombre', 'Correo', 'Notas']],
  [2, [`${PREFIJO} Suministros Fontanería Prueba`, 'qa2050-uno@example.com', 'Proveedor de prueba, no es real']],
  [3, [`${PREFIJO} Almacén Eléctrico Prueba`, 'qa2050-dos@example.com', 'Proveedor de prueba, no es real']],
  [4, [`${PREFIJO} suministros fontaneria prueba`, 'qa2050-tres@example.com', 'Repetido a propósito']],
]);
const b64 = (x) => Buffer.from(x).toString('base64');

const [, , orden] = process.argv;

if (orden === 'probar') {
  const antes = await listar();
  console.log(`antes · productos ${antes.productos.length} · proveedores ${antes.proveedores.length}`);
  if ([...antes.productos, ...antes.proveedores].some((x) => String(x.name).startsWith(PREFIJO))) {
    console.log('PARADO: ya hay filas con el prefijo de esta prueba; limpia antes de repetir'); process.exit(2);
  }

  // 1 · ANALIZAR, sin mapeo: lo que propone el importador.
  const ap = await pedir('POST', '/admin/products/import/analizar', { fichero: b64(CSV) });
  ver('productos · analizar', ap, ` · columnas ${JSON.stringify(ap.json?.columnas?.map((c) => [c.cabecera, c.rol, c.pregunta ?? null]))} · ${resumenPlan(ap.json)}`);
  const av = await pedir('POST', '/admin/providers/import/analizar', { fichero: b64(XLSX) });
  ver('proveedores · analizar', av, ` · columnas ${JSON.stringify(av.json?.columnas?.map((c) => [c.cabecera, c.rol]))} · ${resumenPlan(av.json)}`);

  // 2 · Con la respuesta de la persona: «PVP» es CON IVA, al 21 %. Se analiza otra vez con ese mapeo.
  const mapeoP = { filaCabecera: ap.json.mapeo.filaCabecera, columnas: ap.json.mapeo.columnas.map((r, j) => (ap.json.columnas[j].cabecera === 'PVP' ? 'precio_con_iva' : r)) };
  const ap2 = await pedir('POST', '/admin/products/import/analizar', { fichero: b64(CSV), mapeo: mapeoP, iva: 0.21 });
  ver('productos · analizar con PVP = con IVA (21 %)', ap2, ` · ${resumenPlan(ap2.json)} · precios ${JSON.stringify((ap2.json?.filas || []).filter((f) => f.datos).map((f) => f.datos.price))}`);

  const trasAnalizar = await listar();
  const noEscribe = trasAnalizar.productos.length === antes.productos.length && trasAnalizar.proveedores.length === antes.proveedores.length;
  console.log(`tras analizar (3 veces) · productos ${trasAnalizar.productos.length} · proveedores ${trasAnalizar.proveedores.length} · ${noEscribe ? 'NO ESCRIBE' : '🔴 HA ESCRITO'}`);

  // 3 · EJECUTAR, con la huella que devolvió analizar.
  const ep = await pedir('POST', '/admin/products/import/ejecutar', { fichero: b64(CSV), huella: ap2.json.huella, mapeo: mapeoP, iva: 0.21 });
  ver('productos · ejecutar', ep, ` · recuento ${JSON.stringify(ep.json?.recuento)} · porMotivo ${JSON.stringify(ep.json?.porMotivo)}`);
  const ev = await pedir('POST', '/admin/providers/import/ejecutar', { fichero: b64(XLSX), huella: av.json.huella, mapeo: av.json.mapeo });
  ver('proveedores · ejecutar', ev, ` · recuento ${JSON.stringify(ev.json?.recuento)} · porMotivo ${JSON.stringify(ev.json?.porMotivo)}`);

  // 4 · REPETIR lo mismo: lo que ya está no se pisa ni se duplica.
  const rp = await pedir('POST', '/admin/products/import/ejecutar', { fichero: b64(CSV), huella: ap2.json.huella, mapeo: mapeoP, iva: 0.21 });
  ver('productos · ejecutar OTRA VEZ', rp, ` · recuento ${JSON.stringify(rp.json?.recuento)} · porMotivo ${JSON.stringify(rp.json?.porMotivo)}`);
  const rv = await pedir('POST', '/admin/providers/import/ejecutar', { fichero: b64(XLSX), huella: av.json.huella, mapeo: av.json.mapeo });
  ver('proveedores · ejecutar OTRA VEZ', rv, ` · recuento ${JSON.stringify(rv.json?.recuento)} · porMotivo ${JSON.stringify(rv.json?.porMotivo)}`);

  const despues = await listar();
  const idsAntes = { p: new Set(antes.productos.map((x) => x.id)), v: new Set(antes.proveedores.map((x) => x.id)) };
  const nuevosP = despues.productos.filter((x) => !idsAntes.p.has(x.id));
  const nuevosV = despues.proveedores.filter((x) => !idsAntes.v.has(x.id));
  console.log(`después · productos ${despues.productos.length} (+${nuevosP.length}) · proveedores ${despues.proveedores.length} (+${nuevosV.length})`);
  for (const x of nuevosP) console.log(`  producto #${x.id} «${x.name}» precio ${x.price} coste ${x.cost} ref ${x.sku} activo ${x.isActive}`);
  for (const x of nuevosV) console.log(`  proveedor #${x.id} «${x.name}»`);
  const ajenos = [...nuevosP, ...nuevosV].filter((x) => !String(x.name).startsWith(PREFIJO));
  if (ajenos.length) console.log(`⚠️ nacieron ${ajenos.length} filas SIN el prefijo durante la prueba (¿otra sesión?): no se limpiarán`);
  fs.writeFileSync(ESTADO, JSON.stringify({
    productos: nuevosP.filter((x) => String(x.name).startsWith(PREFIJO)).map((x) => x.id),
    proveedores: nuevosV.filter((x) => String(x.name).startsWith(PREFIJO)).map((x) => x.id),
  }));
} else if (orden === 'limpiar') {
  const { productos, proveedores } = JSON.parse(fs.readFileSync(ESTADO, 'utf8'));
  const hoy = await listar();
  for (const id of proveedores) {
    const x = hoy.proveedores.find((p) => p.id === id);
    if (!x || !String(x.name).startsWith(PREFIJO)) { console.log(`proveedor #${id}: no está o no es de la prueba, no se toca`); continue; }
    ver(`proveedor #${id} · DELETE`, await pedir('DELETE', `/admin/providers/${id}`));
  }
  // Productos: la app no tiene DELETE (los presupuestos los citan); lo que ofrece es desactivarlos.
  for (const id of productos) {
    const x = hoy.productos.find((p) => p.id === id);
    if (!x || !String(x.name).startsWith(PREFIJO)) { console.log(`producto #${id}: no está o no es de la prueba, no se toca`); continue; }
    ver(`producto #${id} · PUT isActive=false`, await pedir('PUT', `/admin/products/${id}`, { isActive: false }));
  }
  const fin = await listar();
  console.log(`tras limpiar · proveedores con el prefijo: ${fin.proveedores.filter((x) => String(x.name).startsWith(PREFIJO)).length}`
    + ` · productos con el prefijo: ${fin.productos.filter((x) => String(x.name).startsWith(PREFIJO)).map((x) => `#${x.id} activo=${x.isActive}`).join(', ') || 'ninguno'}`);
} else {
  console.log('orden: probar | limpiar'); process.exit(3);
}
