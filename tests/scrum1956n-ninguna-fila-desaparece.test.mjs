// SCRUM-1956n (S1) · NINGUNA FILA DESAPARECE: el invariante del importador, sobre muchos ficheros GENERADOS.
//
// Encargo del orquestador (11-dic-2026, tras la PARADA 2 de 1956n): «para CUALQUIER fichero, toda fila no vacía de
// entrada termina importada, ignorada con motivo o rechazada con motivo. Ninguna desaparece». Y se busca el caso que
// pierde SIN mirar el examen H6: generando ficheros con las formas nuevas (ca/eu/gl/pt/en), castellano, abreviaturas,
// sin títulos, dos columnas de nombre, columnas vacías, «|», filas de título, totales y duplicados.
//
// Dos invariantes, sobre cada fichero:
//   ① CUENTA: el plan tiene UNA fila por cada fila del fichero; cada una con estado, y la ignorada o rechazada con
//      motivo. La vacía puede ser `fila_vacia`; ninguna con algo escrito lo es.
//   ② CONTACTO: una fila con un dato de contacto (correo, teléfono o NIF válido) que sale IGNORADA solo puede serlo
//      por `duplicada_en_el_fichero` (y entonces otra fila importada lleva su misma clave) o por
//      `cabecera_repetida` sin datos. Cualquier otro motivo con un contacto dentro es una pérdida en silencio.
// (El banco, `perdidasEnSilencio`, cuenta TODA ignorada con contacto, también la duplicada: H5d da 1 antes y
// después. ② es más estricto donde importa y no confunde un duplicado con una pérdida.)
//
// Motor real de `dist/`, sin red ni base; datos 100 % sintéticos (correos @example.com, teléfonos 000…).

import test from 'node:test';
import assert from 'node:assert/strict';
import * as motor from '../dist/modules/system/domain/importadorClientes/motor.js';
import { crearCerebro } from '../dist/core/cerebro/cerebro.js';
import { telefonosDe } from '../dist/modules/system/domain/importadorClientes/motor.js';
import { nifEsValido } from './_banco-ia-importador.mjs';

export const MUTACIONES_QUE_ME_TUMBAN = [
  { // el primer pase vuelve a aceptar una fila con datos como fila de títulos: 56 ficheros pierden una fila.
    fichero: 'dist/modules/system/domain/importadorClientes/motor.js',
    de: 'return; // SCRUM-1956n',
    a: '; // SCRUM-1956n',
    cae: 'SCRUM-1956n · ninguna fila desaparece: ① cuenta y ② contacto, sobre todos los ficheros generados',
  },
  { // un duplicado deja de comprobarse: la fila repetida entra dos veces (no viola ②) — CONTROL de que ② no
    // se cumple sobre el vacío: el «duplicada» deja de salir y la cuenta de ficheros sigue siendo la misma.
    fichero: 'dist/modules/system/domain/importadorClientes/motor.js',
    de: "if (claves.some((k) => vistas.has(k)))",
    a: 'if (false)',
    cae: 'SCRUM-1956n · CONTROL del invariante: el generador produce duplicados y el motor los marca',
  },
];

const { leerFichero, analizar } = motor;

// ── Las formas de títulos: por campo, en cada «idioma» del generador ──
const CAMPOS = ['nombre', 'apellidos', 'telefono', 'correo', 'nif', 'direccion', 'cp', 'ciudad', 'notas'];
const TITULOS = {
  es: ['Nombre', 'Apellidos', 'Teléfono', 'Email', 'NIF', 'Dirección', 'CP', 'Ciudad', 'Notas'],
  abrev: ['NOM.', 'Apell.', 'TLF.', 'E-mail', 'DNI', 'Domic.', 'C.P.', 'Pobl.', 'Obs.'],
  ca: ['Nom', 'Cognoms', 'Telèfon', 'Correu electrònic', 'NIF', 'Adreça', 'Codi postal', 'Ciutat', 'Observacions'],
  eu: ['Izena', 'Abizenak', 'Telefonoa', 'Posta elektronikoa', 'IFZ', 'Helbidea', 'Posta kodea', 'Herria', 'Oharrak'],
  gl: ['Nome', 'Apelidos', 'Móbil', 'Correo electrónico', 'NIF', 'Enderezo', 'Código postal', 'Cidade', 'Observacións'],
  pt: ['Nome', 'Apelidos', 'Telemóvel', 'Correio eletrónico', 'Contribuinte', 'Morada', 'Código postal', 'Localidade', 'Observações'],
  en: ['First Name', 'Last Name', 'Phone Number', 'Email Address', 'VAT number', 'Street Address', 'Zip Code', 'Town', 'Comments'],
  raros: ['Quién', 'Familia', 'Llamar a', 'Escribir a', 'Hacienda', 'Dónde', 'Buzón', 'Sitio', 'Cosas'],
};

// ── 6 clientes sintéticos (NIF con control válido; teléfonos 000…) ──
const LETRAS = 'TRWAGMYFPDXBNJZSQVHLCKE';
const dni = (n) => `${String(n).padStart(8, '0')}${LETRAS[n % 23]}`;
const CLIENTES = [
  ['Ana', 'Gómez Ruiz', '000550101', 'ana@example.com', dni(55000001), 'C/ Mayor 1', '28001', 'Alcalá', 'portal 2'],
  ['Eva', 'Martín', '000550102', '', dni(55000002), 'Avda. de la Paz 22', '04001', 'Níjar', ''],
  ['Luis', 'Pardo Gil', '', 'luis@example.com', '', 'Plaza Real 3', '08001', 'Getafe', ''],
  ['Marta', 'Vidal', '000550104', 'marta@example.com', '', '', '', '', 'llamar tarde'],
  ['Jon', 'Etxeberria', '000550105', '', '', 'Kale Nagusia 7', '20001', 'Donostia', ''],
  ['Rita', 'Sousa', '', 'rita@example.com', dni(55000006), 'Rua das Flores 7', '', 'Braga', ''],
];

const SEPARADORES = [';', ',', '|', '\t'];
/** Las DISPOSICIONES de columnas: qué campo va en cada columna (null = columna vacía). */
const DISPOSICIONES = {
  completa: CAMPOS,
  minima: ['nombre', 'telefono', 'correo'],
  nombreEntero: ['nombreEntero', 'telefono', 'correo', 'ciudad'],
  enteroYPartes: ['nombreEntero', 'nombre', 'apellidos', 'correo', 'telefono'],
  conHuecos: ['nombre', null, 'apellidos', 'correo', null, 'telefono', 'cp'],
  desordenada: ['correo', 'ciudad', 'nombre', 'nif', 'telefono', 'apellidos'],
  // Columnas de tipo y de etiqueta, como en una agenda exportada: sus VALORES («Customer», «Mobile») son palabras
  // exactas del diccionario. Es el caso que destapó la regla del primer pase de 1956n (su control positivo).
  conEtiquetas: ['nombreEntero', 'tipo', 'etiqueta', 'telefono', 'correo'],
};
/** Lo que se pone ENCIMA, DEBAJO o EN MEDIO de los datos. */
const ADORNOS = {
  nada: {},
  titulo: { encima: [['Listado de clientes']] },
  dosTitulos: { encima: [['Clientes 2026'], ['']] },
  totales: { debajo: [['Total', '6 clientes']] },
  duplicado: { duplica: 0 },
  filaVaciaEnMedio: { enMedio: [['']] },
  basuraConContacto: { encima: [['Exportado por soporte@example.com']] },
};

const valor = (campo, c) => {
  const [nom, ape, tel, correo, nif, dir, cp, ciu, notas] = c;
  const tipo = c === CLIENTES[1] ? 'Supplier' : 'Customer';
  return { nombre: nom, apellidos: ape, nombreEntero: `${nom} ${ape}`, telefono: tel, correo, nif, direccion: dir, cp, ciudad: ciu, notas,
    tipo, etiqueta: tel ? 'Mobile' : 'Home' }[campo] ?? '';
};
const titulo = (campo, idioma) => {
  if (campo === 'tipo') return 'Tipo';
  if (campo === 'etiqueta') return 'Etiqueta';
  return campo === 'nombreEntero'
    ? ({ es: 'Nombre completo', abrev: 'Nom. completo', ca: 'Nom complet', eu: 'Izen osoa', gl: 'Nome completo', pt: 'Nome completo', en: 'Full Name', raros: 'Persona' }[idioma])
    : TITULOS[idioma][CAMPOS.indexOf(campo)];
};
const celda = (s, sep) => (sep === ',' && /[,"]/.test(s)) ? `"${s.replaceAll('"', '""')}"` : s;

/** Todos los ficheros: idioma (o sin títulos) × separador × disposición × adorno. */
function* ficheros() {
  for (const idioma of [...Object.keys(TITULOS), 'sinTitulos']) {
    for (const sep of SEPARADORES) {
      for (const [dn, disp] of Object.entries(DISPOSICIONES)) {
        for (const [an, ad] of Object.entries(ADORNOS)) {
          const filas = [];
          for (const f of ad.encima ?? []) filas.push(f);
          if (idioma !== 'sinTitulos') filas.push(disp.map((c) => (c ? titulo(c, idioma) : '')));
          const datos = CLIENTES.map((c) => disp.map((campo) => (campo ? valor(campo, c) : '')));
          if (ad.duplica !== undefined) datos.push([...datos[ad.duplica]]);
          datos.forEach((d, i) => { filas.push(d); if (i === 2) for (const f of ad.enMedio ?? []) filas.push(f); });
          for (const f of ad.debajo ?? []) filas.push(f);
          const texto = filas.map((f) => f.map((x) => celda(x, sep)).join(sep)).join('\n');
          yield { id: `${idioma}/${JSON.stringify(sep)}/${dn}/${an}`, texto };
        }
      }
    }
  }
}

const RE_CORREO = /[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)*\.[A-Za-z]{2,}/;
const conContacto = (fila) => (fila ?? []).some((c) => RE_CORREO.test(c) || telefonosDe(c).length > 0 || c.split(/\s+/).some(nifEsValido));
/** Los contactos de un cliente importado, y los de una fila CRUDA (la duplicada sale con `cliente: null`). */
const claveDe = (cl) => [cl.email && `e:${cl.email.toLowerCase()}`, cl.mobile && `t:${cl.mobile}`, cl.phone && `t:${cl.phone}`].filter(Boolean);
const contactosCrudos = (fila) => fila.flatMap((c) => [
  ...[...String(c).matchAll(new RegExp(RE_CORREO.source, 'g'))].map((m) => `e:${m[0].toLowerCase()}`),
  ...telefonosDe(String(c)).map((t) => `t:${t.numero}`),
]);

/** Las violaciones de ① y ② de un fichero (vacío = cumple). */
async function violaciones(texto) {
  const tabla = await leerFichero(Buffer.from(texto, 'utf8'));
  return comprobar(tabla, await analizar(tabla, { cerebro: crearCerebro() }));
}

/** El detector: la tabla leída y su plan → violaciones. */
function comprobar(tabla, p) {
  const malas = [];
  if (p.filas.length !== tabla.filas.length) malas.push(`① ${tabla.filas.length} filas en el fichero y ${p.filas.length} en el plan`);
  const importadas = new Set(p.filas.filter((f) => f.estado === 'importar').flatMap((f) => claveDe(f.cliente)));
  for (const f of p.filas) {
    const cruda = tabla.filas[f.fila - 1] ?? [];
    const escrita = cruda.some((c) => String(c).trim() !== '');
    if (!['importar', 'ignorada', 'rechazada'].includes(f.estado)) malas.push(`① fila ${f.fila}: estado «${f.estado}»`);
    if (f.estado !== 'importar' && !f.motivo) malas.push(`① fila ${f.fila}: ${f.estado} sin motivo`);
    if (escrita && f.motivo === 'fila_vacia') malas.push(`① fila ${f.fila}: escrita y «fila_vacia»`);
    if (f.estado === 'ignorada' && conContacto(cruda)) {
      if (f.motivo === 'duplicada_en_el_fichero') {
        if (!contactosCrudos(cruda).some((k) => importadas.has(k))) malas.push(`② fila ${f.fila}: «duplicada» de nada importado`);
      } else malas.push(`② fila ${f.fila}: ignorada por «${f.motivo}» con un contacto dentro`);
    }
  }
  return malas;
}

test('SCRUM-1956n · ninguna fila desaparece: ① cuenta y ② contacto, sobre todos los ficheros generados', async () => {
  let n = 0;
  const fallos = [];
  for (const { id, texto } of ficheros()) {
    n += 1;
    const v = await violaciones(texto);
    if (v.length) fallos.push(`${id}: ${v.join(' · ')}`);
  }
  // Población declarada: 9 idiomas (8 con títulos y sin títulos) × 4 separadores × 7 disposiciones × 7 adornos.
  assert.equal(n, 9 * 4 * 7 * 7, 'ficheros generados');
  assert.deepEqual(fallos.slice(0, 15), [], `${fallos.length} de ${n} ficheros violan el invariante`);
});

test('SCRUM-1956n · CONTROL del invariante: ve una pérdida, una cuenta rota y un duplicado de nada', async () => {
  // El detector, sobre planes fabricados a mano: si no ve estas tres, un «0 violaciones» no vale nada.
  const tabla = await leerFichero(Buffer.from('Nombre;Email\nAna;ana@example.com\nEva;eva@example.com', 'utf8'));
  const p = await analizar(tabla, { cerebro: crearCerebro() });
  assert.deepEqual(p.filas.map((f) => f.estado), ['ignorada', 'importar', 'importar'], 'CONTROL de partida');
  const marca = (malas) => malas.map((m) => m.slice(0, 1));
  assert.deepEqual(comprobar(tabla, p), [], 'el plan real cumple');
  assert.deepEqual(marca(comprobar(tabla, { filas: [p.filas[0], { ...p.filas[1], estado: 'ignorada', motivo: 'cabecera' }, p.filas[2]] })), ['②'], 'pérdida');
  assert.deepEqual(marca(comprobar(tabla, { filas: p.filas.slice(0, 2) })), ['①'], 'cuenta rota');
  assert.deepEqual(marca(comprobar(tabla, { filas: [p.filas[0], { ...p.filas[1], estado: 'rechazada', motivo: undefined }, p.filas[2]] })), ['①'], 'sin motivo');
  const sinNadaImportado = { filas: [p.filas[0], { ...p.filas[1], estado: 'ignorada', motivo: 'duplicada_en_el_fichero' }, { ...p.filas[2], estado: 'rechazada', motivo: 'x' }] };
  assert.deepEqual(marca(comprobar(tabla, sinNadaImportado)), ['②'], 'duplicada de nada');
});

test('SCRUM-1956n · CONTROL del invariante: el generador produce duplicados y el motor los marca', async () => {
  // ② tiene una rama para la duplicada: si el generador no produjera ninguna, esa rama se cumpliría sobre el vacío.
  let duplicadas = 0;
  let ignoradasConContacto = 0;
  for (const { id, texto } of ficheros()) {
    if (!id.endsWith('/duplicado')) continue;
    const tabla = await leerFichero(Buffer.from(texto, 'utf8'));
    const p = await analizar(tabla, { cerebro: crearCerebro() });
    duplicadas += p.filas.filter((f) => f.motivo === 'duplicada_en_el_fichero').length;
    ignoradasConContacto += p.filas.filter((f) => f.estado === 'ignorada' && conContacto(tabla.filas[f.fila - 1])).length;
  }
  assert.ok(duplicadas >= 100, `el motor marca ${duplicadas} filas duplicadas en los ficheros con duplicado`);
  assert.equal(ignoradasConContacto, duplicadas, 'en esos ficheros, toda ignorada con contacto es la duplicada');
});
