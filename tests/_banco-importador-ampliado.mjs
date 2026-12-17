// SCRUM-2094 (S5) · EL EXAMEN AMPLIADO DEL IMPORTADOR: clientes, productos y proveedores, contra el motor REAL.
//
// Amplía `tests/_banco-ia-importador.mjs` (SCRUM-1949) sin tocarlo:
//   · CLIENTES se mide con SU `medirJuego` y su corrector, tal cual los exporta: la misma vara que H, H2… y J;
//   · PRODUCTOS y PROVEEDORES no tenían examen. Se pasan por `prepararImportacion`, que es lo que contesta la pantalla
//     al analizar, y se corrigen aquí campo a campo, emparejando por nombre con el `empareja` de aquel banco.
// Los casos visibles viven en `fixtures/banco-ia-importador/ampliado/`. Los ciegos, fuera del repo: los pasa
// `scripts/banco-ciego-h7.mjs` con este mismo módulo. No escribe nada: ni base ni ficheros.
//
// Cada caso exporta TIPO, PORQUE, ESPERADO y su entrada: FICHERO (texto) o LIBRO (un .xlsx/.ods al lado, hecho de HOJAS).
import { readFileSync } from 'node:fs';
import { CAMPOS, empareja, medirJuego, sha256 } from './_banco-ia-importador.mjs';
import { prepararImportacion } from '../dist/modules/system/domain/importadorCatalogo/peticion.js';
import { mapeoValido, planConMapeo } from '../dist/modules/system/domain/importadorCatalogo/motor.js';
import { fichaDeProductos } from '../dist/modules/system/domain/importadorCatalogo/productos.js';
import { fichaDeProveedores } from '../dist/modules/system/domain/importadorCatalogo/proveedores.js';

export const DIR_AMPLIADO = new URL('./fixtures/banco-ia-importador/ampliado/', import.meta.url);
export const CASOS_VISIBLES = [
  'clientes-1', 'clientes-2', 'clientes-3', 'clientes-4', 'clientes-5',
  'productos-0', 'productos-1', 'productos-2', 'productos-3',
  'proveedores-0', 'proveedores-1', 'proveedores-2', 'proveedores-3',
];

export const CAMPOS_DE = {
  clientes: CAMPOS,
  productos: ['name', 'description', 'price', 'cost', 'sku', 'supplierRef', 'unit', 'isActive'],
  proveedores: ['name', 'legalName', 'taxId', 'phone', 'email', 'notes'],
};
const FICHA_DE = { productos: fichaDeProductos, proveedores: fichaDeProveedores };

// ── El corrector de productos y proveedores ──
const texto = (v) => (v == null ? null : String(v).normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/[^a-z0-9]/g, '') || null);
const correo = (v) => (v == null ? null : String(v).trim().toLowerCase() || null);
const telefono = (v) => (v == null ? null : String(v).replace(/\D/g, '').replace(/^(00)?34(?=\d{9}$)/, '') || null);
/** Importes y «activo» se comparan EXACTOS: 8,47 no es «más o menos 8,47». */
const exacto = (v) => v ?? null;
const COMPARA = { price: exacto, cost: exacto, isActive: exacto, email: correo, phone: telefono };

/**
 * Un punto por campo. `sobrantes`: filas importadas que no son de nadie. `inventados`: campos que traen un valor que no
 * es el bueno (con la casilla vacía se pierde el punto, pero no se inventa nada).
 */
export function corrigeCatalogo(tipo, esperado, datos) {
  const campos = CAMPOS_DE[tipo];
  const pareja = empareja(esperado, datos.map((d) => d?.name));
  let ok = 0, inventados = 0; const fallos = [];
  esperado.forEach((esp, e) => {
    if (pareja[e] < 0) { fallos.push(`${esp.name}: FILA AUSENTE`); return; }
    const dado = datos[pareja[e]];
    for (const c of campos) {
      const igual = COMPARA[c] ?? texto, a = igual(dado[c]), b = igual(esp[c]);
      if (a === b) { ok++; continue; }
      if (a != null) inventados++;
      fallos.push(`${esp.name}.${c}: «${dado[c]}» ≠ «${esp[c]}»`);
    }
  });
  return { ok, total: esperado.length * campos.length, sobrantes: datos.length - pareja.filter((i) => i >= 0).length, inventados, fallos };
}

/** Lee un caso de `dir` (URL acabada en «/»), con las huellas de su módulo y de los bytes que se le dan al motor. */
export async function traeCaso(dir, id) {
  const url = new URL(`${id}.mjs`, dir);
  const mjs = readFileSync(url);
  const m = await import(url.href);
  const bytes = m.LIBRO ? readFileSync(new URL(m.LIBRO, dir)) : Buffer.from(m.FICHERO, 'utf8');
  return { id, tipo: m.TIPO, control: m.CONTROL === true, porque: m.PORQUE, esperado: m.ESPERADO, bytes, cabecera: mjs.toString('utf8'), sha256: sha256(mjs), shaFichero: sha256(bytes) };
}

/**
 * La nota de un caso, de 0 a 1: CADA CASO PESA LO MISMO, tenga 3 filas o 200. Si lo correcto era no importar a nadie,
 * vale 1 cuando no importa a nadie y 0 cuando se inventa a alguien.
 */
export const notaDe = ({ ok, total, sobrantes }) => (total === 0 ? Number(sobrantes === 0) : ok / total);

const sinOpciones = { iva: null, decimal: null };
const datosDe = (plan) => plan.filas.filter((f) => f.estado === 'importar').map((f) => f.datos);
const objetivo = (n) => n.ok - 8 * n.sobrantes;
/** La mejor nota con UNA corrección en la vista previa (cambiar una columna o la fila de la cabecera), como en clientes. */
function conUnaCorreccion(caso, tabla, ficha, m0, n0) {
  let mejor = n0;
  const prueba = (m) => {
    if (!mapeoValido(tabla, ficha, m)) return;
    const n = corrigeCatalogo(caso.tipo, caso.esperado, datosDe(planConMapeo(tabla, ficha, m)));
    if (objetivo(n) > objetivo(mejor)) mejor = n;
  };
  m0.columnas.forEach((rol, j) => { for (const r of [...ficha.roles, 'ignorar']) if (r !== rol) prueba({ ...m0, columnas: m0.columnas.map((x, k) => (k === j ? r : x)) }); });
  for (const c of [null, ...Array.from({ length: Math.min(tabla.filas.length, 21) }, (_, i) => i + 1)]) if (c !== m0.filaCabecera) prueba({ ...m0, filaCabecera: c });
  return mejor;
}

const INVENTA = ['campo:sobrante', 'campo:valor_distinto', 'campo:en_otro_campo'];
/** Examina UN caso: `{ ok, total, sobrantes, silencio, inventados, ok1, entero }` (ok1 = con una corrección) y el detalle. */
export async function pasaCaso(caso) {
  let r;
  if (caso.tipo === 'clientes') {
    // Sin grabación del modelo: la cinta va vacía, y por eso aquí no hay cifra «aceptando al modelo».
    const { cifras, detalle } = await medirJuego(caso, 'talCual', { columnas: [] });
    r = { ok: cifras.puntos0, total: cifras.total, sobrantes: cifras.sobrantes0, silencio: cifras.perdidasEnSilencio0, ok1: cifras.puntos1,
      inventados: INVENTA.reduce((s, k) => s + (detalle.causas0.causas[k] ?? 0), 0), fallos: detalle.fallos0 };
  } else {
    const p = await prepararImportacion({ fichero: caso.bytes.toString('base64') }, FICHA_DE[caso.tipo], 'analizar');
    const n0 = corrigeCatalogo(caso.tipo, caso.esperado, p.ok ? datosDe(p.plan) : []);
    r = { ...n0, silencio: null, ok1: n0.ok };
    if (!p.ok) r.fallos.unshift(`el importador no lo lee: ${p.error}`);
    else {
      r.ok1 = conUnaCorreccion(caso, p.tabla, FICHA_DE[caso.tipo](sinOpciones), p.plan.mapeo, n0).ok;
      r.motivos = p.plan.filas.filter((f) => f.estado !== 'importar').map((f) => `fila ${f.fila}: ${f.motivo}`);
    }
  }
  const { fallos, motivos = [], ...cifras } = r;
  return { cifras: { ...cifras, entero: cifras.ok === cifras.total && cifras.sobrantes === 0 }, fallos, motivos };
}
