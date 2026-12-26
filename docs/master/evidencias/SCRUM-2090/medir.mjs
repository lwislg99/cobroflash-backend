// docs/master/evidencias/SCRUM-2090/medir.mjs — cuántas columnas gana el importador de PROVEEDORES al mirar el
// contenido. Corre el motor compilado dos veces sobre los mismos ficheros: sin `comprobables` (lo de antes) y con
// ellos. No escribe nada ni abre la base.   Uso: npm run build && node docs/master/evidencias/SCRUM-2090/medir.mjs
//
// DOS POBLACIONES, y no se suman sin decirlo:
//   · BANCO: los ficheros de tests/fixtures/banco-ia-importador (títulos que NO escribí para esta tarea). Son listas
//     de clientes; aquí solo se mira si encuentra su teléfono, su correo y su NIF.
//   · PROPIOS: listas de proveedores inventadas para esta tarea, con sus trampas (fax, cuentas, códigos largos).
// `hay`: en qué columnas (desde 0) está de verdad cada cosa. Más de una = cualquiera vale. Lo escribí mirando los ficheros.
// No se mide `holdout4b`, que es un .xlsx sin su texto al lado.
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';
import { resolve } from 'node:path';

const RAIZ = resolve(import.meta.dirname, '../../../..');
const req = createRequire(resolve(RAIZ, 'package.json'));
const { leerFichero } = req('./dist/modules/system/domain/importadorClientes/motor.js');
const { analizarCatalogo } = req('./dist/modules/system/domain/importadorCatalogo/motor.js');
const { fichaDeProveedores } = req('./dist/modules/system/domain/importadorCatalogo/proveedores.js');

const dni = (n) => `${String(n).padStart(8, '0')}${'TRWAGMYFPDXBNJZSQVHLCKE'[n % 23]}`;
const tel = (n) => `000 000 ${String(n).padStart(3, '0')}`;

const BANCO = {
  'holdout.mjs': { telefono: [3], correo: [5], nif: [6] },
  'holdout2.mjs': { telefono: [2], correo: [3], nif: [4] },
  'holdout3a.mjs': { telefono: [4], correo: [5], nif: [0] },
  'holdout3b.mjs': { telefono: [2, 3], correo: [4], nif: [8] },
  'holdout4a.mjs': { telefono: [2], correo: [5], nif: [10] },
  'holdout5a.mjs': { telefono: [1], correo: [0], nif: [2] },
  'holdout5b.mjs': { telefono: [1], correo: [2], nif: [6] },
  'holdout5c.mjs': { telefono: [1], correo: [2], nif: [4] },
  'holdout5d.mjs': { telefono: [2], correo: [3], nif: [7] },
  'j/holdout-j0.mjs': { telefono: [1], correo: [2], nif: [3] },
  'j/holdout-j1.mjs': { telefono: [1], correo: [2], nif: [3] },
  'j/holdout-j2.mjs': { telefono: [2], correo: [3], nif: [5] },
  'j/holdout-j3.mjs': { correo: [1], nif: [2] }, // el teléfono va pegado al nombre: no es una columna
  'j/holdout-j4.mjs': { telefono: [1], correo: [2], nif: [6] },
  'j/holdout-j5.mjs': { telefono: [1], correo: [2], nif: [6] },
  'j/holdout-j6.mjs': { telefono: [1], correo: [2], nif: [6] },
};

const filas = (titulos, fila, n = 4) => [titulos, ...Array.from({ length: n }, (_, i) => fila(i + 1))].join('\n');
const PROPIOS = {
  'programa de gestión': [filas('Código;Nombre fiscal;N.I.F.;Teléfono 1;Fax;E-Mail 1;Cta. contable',
    (i) => `${1000 + i};Suministros ${i}, S.L.;${dni(i)};${tel(i)};${tel(50 + i)};p${i}@ejemplo.es;40000000${i}`), { nif: [2], telefono: [3], correo: [5] }],
  'agenda a mano': [filas('Proveedor;Tfno. contacto;Correo pedidos;Qué nos vende',
    (i) => `Almacén ${i};${tel(i)};${i === 2 ? '' : `p${i}@ejemplo.es`};tubo y grifería`), { telefono: [1], correo: [2] }],
  'dos teléfonos': [filas('Proveedor;Tel. fijo;Tel. móvil;Mail pedidos;CIF empresa',
    (i) => `Almacén ${i};${tel(i)};${tel(20 + i)};p${i}@ejemplo.es;${dni(i)}`), { telefono: [1, 2], correo: [3], nif: [4] }],
  'sin títulos': [filas(`Almacén 9;${tel(9)};p9@ejemplo.es;${dni(9)}`,
    (i) => `Almacén ${i};${tel(i)};p${i}@ejemplo.es;${dni(i)}`), { telefono: [1], correo: [2], nif: [3] }],
  'en inglés': [filas('Supplier;Contact phone;Contact email;VAT number;Bank account',
    (i) => `Almacén ${i};+44 20 7946 00${10 + i};p${i}@ejemplo.es;${dni(i)};GB00EJEM0000000000000${i}`), { telefono: [1], correo: [2], nif: [3] }],
  // Cada código en SU fichero: juntos competirían por el teléfono y ninguno ganaría, y no se vería si engañan.
  'código de barras': [filas('Proveedor;Notas;Cód. barras;C.P.;Alta', (i) => `Almacén ${i};nota;841234567890${i};2800${i};0${i}/02/2026`), {}],
  'cuenta de diez cifras': [filas('Proveedor;Notas;Nº cuenta', (i) => `Almacén ${i};nota;400000000${i}`), {}],
  'cuenta de nueve cifras': [filas('Proveedor;Notas;Nº cliente', (i) => `Almacén ${i};nota;90012345${i}`), {}],
  'solo el fax': [filas('Proveedor;Notas;Fax', (i) => `Almacén ${i};nota;${tel(i)}`), {}],
  'correo en la mitad': [filas('Proveedor;Notas;Contacto web',
    (i) => `Almacén ${i};nota;${i % 2 ? `p${i}@ejemplo.es` : 'www.ejemplo.es'}`), {}],
};

async function mirar(texto, hay) {
  const tabla = await leerFichero(Buffer.from(texto, 'utf8'));
  const con = fichaDeProveedores();
  const sin = { ...con, comprobables: undefined };
  return [sin, con].map((ficha) => {
    const p = analizarCatalogo(tabla, ficha);
    const puestas = p.columnas.filter((c) => ['telefono', 'correo', 'nif'].includes(c.rol));
    const acierta = (c) => (hay[c.rol] ?? []).includes(c.indice);
    return {
      aciertos: puestas.filter(acierta).length,
      // Solo lo que decide el CONTENIDO puede ser un error nuevo; lo del título ya estaba antes.
      malas: puestas.filter((c) => c.origen === 'contenido' && !acierta(c)).map((c) => `«${c.cabecera || 'sin título'}» como ${c.rol}`),
      titulos: p.mapeo.filaCabecera,
    };
  });
}

async function tanda(nombre, casos) {
  const t = { hay: 0, antes: 0, despues: 0, malas: 0 };
  console.log(`\n### ${nombre}\n\n| Fichero | Hay | Antes | Después | Mal puestas | Fila de títulos |\n| --- | ---: | ---: | ---: | --- | --- |`);
  for (const [fichero, texto, hay] of casos) {
    const [a, d] = await mirar(texto, hay);
    const n = Object.keys(hay).length;
    t.hay += n; t.antes += a.aciertos; t.despues += d.aciertos; t.malas += d.malas.length;
    console.log(`| ${fichero} | ${n} | ${a.aciertos} | ${d.aciertos} | ${d.malas.join(', ') || '0'} | ${a.titulos === d.titulos ? a.titulos ?? 'no hay' : `${a.titulos ?? 'no la veía'} → ${d.titulos}`} |`);
  }
  console.log(`| **Total** | **${t.hay}** | **${t.antes}** | **${t.despues}** | **${t.malas}** | |`);
  return t;
}

const delBanco = [];
for (const [f, hay] of Object.entries(BANCO)) {
  const { H_CSV } = await import(pathToFileURL(resolve(RAIZ, 'tests/fixtures/banco-ia-importador', f)));
  if (typeof H_CSV !== 'string' || H_CSV === '') throw new Error(`${f}: sin H_CSV, no se ha medido`);
  delBanco.push([f, H_CSV, hay]);
}
await tanda(`Banco (${delBanco.length} ficheros)`, delBanco);
await tanda(`Propios (${Object.keys(PROPIOS).length} ficheros)`, Object.entries(PROPIOS).map(([k, [texto, hay]]) => [k, texto, hay]));
process.exit(0);
