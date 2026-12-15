#!/usr/bin/env node
// SCRUM-1956m (S1) · EL LABORATORIO DE FORMAS DE H6, SIN EL EXAMEN.
//
//   node docs/master/evidencias/SCRUM-1956/lab-h6-formas.mjs <árbol con dist/> [juego]
//
// Ficheros PROPIOS con las FORMAS que describe el registro de 1956f para H6 (cabeceras en otros idiomas,
// separadores coma-con-comillas y barra, cabecera partida en dos filas, sin cabecera, filas basura). NO lee el examen
// H6 ni su carpeta. Mide cada forma con `medirJuego` del banco del árbol (0 y 1 edición) e imprime el mapeo y la
// mejor edición. Con un juego como segundo argumento, además, el desglose por causa.
// Datos 100 % sintéticos (@ejemplo.test, NIF con el control recalculado). Los teléfonos tienen forma de móvil y de fijo
// a propósito (el motor solo llama móvil a un 6/7): son funciones puras, sin base ni red, como los holdouts del banco.
import path from 'node:path';
import { pathToFileURL } from 'node:url';
const arbol = process.argv[2];
const solo = process.argv[3];
const banco = await import(pathToFileURL(path.join(arbol, 'tests/_banco-ia-importador.mjs')).href);
const { nifConControl } = banco;

// 7 clientes sintéticos. NIF con control calculado; teléfonos con forma de móvil/fijo (solo en el tmp).
const C = [
  ['Ana', 'Gómez Ruiz', '612000101', '910000101', 'ana@ejemplo.test', '12345678A', 'C/ Mayor 1', '28001', 'Madrid'],
  ['Eva', 'Martín Sanz', '622000102', '', 'eva@ejemplo.test', '23456789B', 'Avda. de la Paz 22', '04001', 'Almería'],
  ['Luis', 'Pardo Gil', '633000103', '930000103', '', '34567890C', 'Plaza Real 3', '08001', 'Barcelona'],
  ['Marta', 'Vidal Roca', '', '940000104', 'marta@ejemplo.test', 'B1234567X', 'C/ Industria 5', '48001', 'Bilbao'],
  ['Jon', 'Etxeberria', '644000105', '', 'jon@ejemplo.test', '', 'Kale Nagusia 7', '20001', 'Donostia'],
  ['Rosa', 'Ferrer Puig', '655000106', '960000106', 'rosa@ejemplo.test', '45678901D', 'C/ Colón 9', '46001', 'València'],
  ['Pau', 'Serra Mas', '666000107', '', 'pau@ejemplo.test', 'X1234567L', 'Rambla 11', '17001', 'Girona'],
].map((c) => { c[5] = c[5] ? nifConControl(c[5]) : ''; return c; });
const esperado = C.map(([n, a, m, f, e, nif, dir, cp, ciu]) => ({
  name: `${n} ${a}`, mobile: m ? `34${m}` : null, phone: f ? `34${f}` : null, email: e || null, taxId: nif || null,
  billingAddress: dir, billingPostalCode: cp, billingCity: ciu,
}));
const filas = (sep, q = (x) => x) => C.map((c) => c.map(q).join(sep));
const qq = (x) => `"${x}"`;

const JUEGOS = {
  base_es: ['Nombre;Apellidos;Móvil;Teléfono;Email;NIF;Dirección;CP;Población', ...filas(';')],
  barra: ['Nombre|Apellidos|Móvil|Teléfono|Email|NIF|Dirección|CP|Población', ...filas('|')],
  coma_comillas: [['Nombre', 'Apellidos', 'Móvil', 'Teléfono', 'Email', 'NIF', 'Dirección', 'CP', 'Población'].map(qq).join(','),
    ...C.map((c) => c.map((x, j) => qq(j === 6 ? `${x}, bajo` : x)).join(','))],
  ingles_agenda: ['First Name,Last Name,Mobile Phone,Home Phone,E-mail Address,Tax ID,Home Street,Home Postal Code,Home City', ...filas(',')],
  catalan: ['Nom;Cognoms;Mòbil;Telèfon;Correu electrònic;NIF;Adreça;Codi postal;Població', ...filas(';')],
  euskera: ['Izena;Abizenak;Mugikorra;Telefonoa;Posta elektronikoa;NAN;Helbidea;Posta kodea;Herria', ...filas(';')],
  portugues: ['Nome;Apelido;Telemóvel;Telefone;E-mail;NIF;Morada;Código postal;Localidade', ...filas(';')],
  partida_dos_filas: ['Cliente;;Contacto;;;Fiscal;Domicilio;;', 'Nombre;Apellidos;Móvil;Fijo;Correo;NIF;Calle;CP;Ciudad', ...filas(';')],
  partida_dos_filas_b: ['Nombre;;Teléfonos;;Correo;;Dirección;;', ';Apellidos;Móvil;Fijo;electrónico;NIF;;CP;Población', ...filas(';')],
  sin_cabecera: filas(';'),
  basura: ['LISTADO DE CLIENTES - EMPRESA X', 'Fecha: 01/12/2026;;Página 1', '', 'Nombre;Apellidos;Móvil;Teléfono;Email;NIF;Dirección;CP;Población',
    ...filas(';').slice(0, 4), '--------;--------', 'Subtotal;4', ...filas(';').slice(4), 'Total clientes: 7'],
  barra_espacios: ['Nombre | Apellidos | Móvil | Teléfono | Email | NIF | Dirección | CP | Población', ...filas(' | ')],
  barra_markdown: ['| Nombre | Apellidos | Móvil | Teléfono | Email | NIF | Dirección | CP | Población |', '|---|---|---|---|---|---|---|---|---|', ...filas(' | ').map((l) => `| ${l} |`)],
  barra_con_pyc: ['Nombre|Apellidos|Móvil|Teléfono|Email|NIF|Dirección|CP|Población', ...filas('|').map((l, i) => i === 2 ? l.replace('Plaza Real 3', 'Plaza Real 3; 2º') : l)],
  barra_euskera: ['Izena|Abizenak|Mugikorra|Telefonoa|Posta elektronikoa|NAN|Helbidea|Posta kodea|Herria', ...filas('|')],
  barra_portugues: ['Nome|Apelido|Telemóvel|Telefone|E-mail|NIF|Morada|Código postal|Localidade', ...filas('|')],
  barra_comillas: [['Nombre', 'Apellidos', 'Móvil', 'Teléfono', 'Email', 'NIF', 'Dirección', 'CP', 'Población'].map(qq).join('|'), ...filas('|', qq)],
  euskera_comas: ['Izena,Abizenak,Mugikorra,Telefonoa,Posta elektronikoa,NAN,Helbidea,Posta kodea,Herria', ...filas(',')],
};
for (const [id, lineas] of Object.entries(JUEGOS)) {
  if (solo && id !== solo) continue;
  const juego = { id, bytes: Buffer.from(lineas.join('\n'), 'utf8'), esperado };
  const { cifras: c, detalle: d } = await banco.medirJuego(juego, 'talCual', { columnas: [], filaCabeceraV4: null });
  console.log(`${id.padEnd(20)} p0 ${String(c.puntos0).padStart(2)}/${c.total} p1 ${String(c.puntos1).padStart(2)} sob ${c.sobrantes0} sil ${c.perdidasEnSilencio0} · ncol ${d.ncol} cab ${d.mapeo.filaCabecera} · ${d.mapeo.columnas.join(',')} · ed1 ${d.edicion1}`);
  if (solo) console.log(JSON.stringify(d.causas0.causas), JSON.stringify(d.recuento));
}
