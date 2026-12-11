// SCRUM-1956p/q (S1, 11-dic-2026) · LOS MISMOS FICHEROS GENERADOS, POR DOS MOTORES, CIFRA A CIFRA.
//   node docs/master/evidencias/SCRUM-1956/comparar-motores.mjs <base|p|q> <árbol A> <árbol B> [--n N] [--seed S] [--sin1] [--salida f.json] [--ver K]
// Cada árbol con su `npm run build` hecho; de cada uno se importa SU `tests/_banco-ia-importador.mjs` (que carga SU
// `dist/`) y se puntúa con su `corrige` y su `medirJuego` (0 y 1 edición), más el invariante de 1956n (copia del
// detector) y la huella del plan. Poblaciones: «base» = los 1.764 del invariante; «p» = los mismos con un «;» suelto
// en la dirección y la nota del primer cliente (separadores coma, barra y tabulador); «q» = N ficheros al azar
// (semilla fija) con títulos de `cabecerasOtrosIdiomas.ts` MEZCLADOS con castellano y con títulos fuera de la lista.
// El esperado sale de los VALORES generados, no de ningún motor. Datos 100 % sintéticos; no escribe nada salvo --salida.
import { pathToFileURL } from 'node:url';
import { writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';

const [poblacion, ...resto] = process.argv.slice(2);
const opt = (k, d) => { const i = resto.indexOf(k); return i >= 0 ? resto[i + 1] : d; };
const corte = resto.findIndex((x) => x.startsWith('--'));
const arboles = corte < 0 ? resto : resto.slice(0, corte);
const N = Number(opt('--n', 3000));
const SEED = Number(opt('--seed', 1));
const SIN1 = resto.includes('--sin1');
const SALIDA = opt('--salida', null);

// ── Clientes y campos (los del invariante de 1956n) ──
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
const DISPOSICIONES = {
  completa: CAMPOS,
  minima: ['nombre', 'telefono', 'correo'],
  nombreEntero: ['nombreEntero', 'telefono', 'correo', 'ciudad'],
  enteroYPartes: ['nombreEntero', 'nombre', 'apellidos', 'correo', 'telefono'],
  conHuecos: ['nombre', null, 'apellidos', 'correo', null, 'telefono', 'cp'],
  desordenada: ['correo', 'ciudad', 'nombre', 'nif', 'telefono', 'apellidos'],
  conEtiquetas: ['nombreEntero', 'tipo', 'etiqueta', 'telefono', 'correo'],
};
const ADORNOS = {
  nada: {},
  titulo: { encima: [['Listado de clientes']] },
  dosTitulos: { encima: [['Clientes 2026'], ['']] },
  totales: { debajo: [['Total', '6 clientes']] },
  duplicado: { duplica: 0 },
  filaVaciaEnMedio: { enMedio: [['']] },
  basuraConContacto: { encima: [['Exportado por soporte@example.com']] },
};
const valorDe = (campo, c, extra = {}) => {
  const [nom, ape, tel, correo, nif, dir, cp, ciu, notas] = c;
  const tipo = c === CLIENTES[1] ? 'Supplier' : 'Customer';
  const v = { nombre: nom, apellidos: ape, nombreEntero: `${nom} ${ape}`, telefono: tel, correo, nif, direccion: dir, cp, ciudad: ciu, notas,
    tipo, etiqueta: tel ? 'Mobile' : 'Home', empresa: c === CLIENTES[0] ? 'Talleres Sur' : '', grupo: '* myContacts', direccion2: c === CLIENTES[0] ? 'bajo B' : '',
    provincia: cp ? 'Madrid' : '', pais: 'España', cargo: c === CLIENTES[4] ? 'Gerente' : '', ...extra };
  return v[campo] ?? '';
};
const tituloBase = (campo, idioma) => {
  if (campo === 'tipo') return 'Tipo';
  if (campo === 'etiqueta') return 'Etiqueta';
  return campo === 'nombreEntero'
    ? ({ es: 'Nombre completo', abrev: 'Nom. completo', ca: 'Nom complet', eu: 'Izen osoa', gl: 'Nome completo', pt: 'Nome completo', en: 'Full Name', raros: 'Persona' }[idioma])
    : TITULOS[idioma][CAMPOS.indexOf(campo)];
};
const celda = (s, sep) => (sep === ',' && /[,"]/.test(s)) ? `"${s.replaceAll('"', '""')}"` : s;

/** El esperado, desde los VALORES (no desde ningún motor), en la forma del corrector del banco. */
function esperadoDe(disp, extra = {}) {
  const tiene = (c) => disp.includes(c);
  return CLIENTES.map((c) => {
    const v = (k) => valorDe(k, c, extra) || null;
    const name = tiene('nombreEntero') ? v('nombreEntero') : [tiene('nombre') ? v('nombre') : null, tiene('apellidos') ? v('apellidos') : null].filter(Boolean).join(' ') || null;
    const tel = tiene('telefono') ? v('telefono') : null;
    return { name, mobile: null, phone: tel ? `34${tel}` : null, email: tiene('correo') ? v('correo') : null, taxId: tiene('nif') ? v('nif') : null,
      billingAddress: tiene('direccion') ? v('direccion') : null, billingPostalCode: tiene('cp') ? v('cp') : null, billingCity: tiene('ciudad') ? v('ciudad') : null };
  }).filter((e) => e.name);
}

function montar({ encima = [], titulos, disp, sep, ad, extra = {} }) {
  const filas = [...encima, ...(ad.encima ?? [])];
  if (titulos) for (const t of titulos) filas.push(t);
  const datos = CLIENTES.map((c) => disp.map((campo) => (campo ? valorDe(campo, c, extra) : '')));
  if (ad.duplica !== undefined) datos.push([...datos[ad.duplica]]);
  datos.forEach((d, i) => { filas.push(d); if (i === 2) for (const f of ad.enMedio ?? []) filas.push(f); });
  for (const f of ad.debajo ?? []) filas.push(f);
  return filas.map((f) => f.map((x) => celda(x, sep)).join(sep)).join('\n');
}

// ── Población «base»: los 1.764 del invariante de 1956n. «p»: los mismos con un «;» suelto en una celda. ──
function* base(conPuntoYComa) {
  const seps = conPuntoYComa ? [',', '|', '\t'] : [';', ',', '|', '\t'];
  for (const idioma of [...Object.keys(TITULOS), 'sinTitulos']) for (const sep of seps) for (const [dn, disp] of Object.entries(DISPOSICIONES)) for (const [an, ad] of Object.entries(ADORNOS)) {
    const extra = conPuntoYComa ? { direccion: CLIENTES[0][5] + '; bajo', notas: 'portal 2; llamar tarde', nombreEntero: undefined } : {};
    if (conPuntoYComa) { delete extra.nombreEntero; }
    const ex = conPuntoYComa ? (c) => (c === CLIENTES[0] ? extra : {}) : () => ({});
    // el «;» solo en el cliente 0 (una o dos celdas, según la disposición)
    const filas = [...(ad.encima ?? [])];
    if (idioma !== 'sinTitulos') filas.push(disp.map((c) => (c ? tituloBase(c, idioma) : '')));
    const datos = CLIENTES.map((c) => disp.map((campo) => (campo ? valorDe(campo, c, ex(c)) : '')));
    if (ad.duplica !== undefined) datos.push([...datos[ad.duplica]]);
    datos.forEach((d, i) => { filas.push(d); if (i === 2) for (const f of ad.enMedio ?? []) filas.push(f); });
    for (const f of ad.debajo ?? []) filas.push(f);
    const texto = filas.map((f) => f.map((x) => celda(x, sep)).join(sep)).join('\n');
    const esperado = esperadoDe(disp).map((e, i) => (i === 0 && conPuntoYComa && e.billingAddress ? { ...e, billingAddress: e.billingAddress + '; bajo' } : e));
    yield { id: `${idioma}/${JSON.stringify(sep)}/${dn}/${an}`, texto, esperado };
  }
}

// ── Población «q»: títulos de cabecerasOtrosIdiomas.ts MEZCLADOS con castellano, columnas de agenda, adornos ──
function rng(seed) { let s = seed >>> 0; return () => { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
async function* mezcla(arbolLista) {
  const { CABECERAS_EN_OTROS_IDIOMAS: L } = await import(pathToFileURL(`${arbolLista}/dist/modules/system/domain/importadorClientes/cabecerasOtrosIdiomas.js`).href);
  const r = rng(SEED);
  const elige = (xs) => xs[Math.floor(r() * xs.length)];
  const ES = { nombre: ['Nombre', 'Cliente', 'Razón social', 'NOM.'], nombreEntero: ['Nombre completo', 'Nombre y apellidos'], apellidos: ['Apellidos', 'Apell.'],
    telefono: ['Teléfono', 'Móvil', 'Tel.', 'TLF.'], correo: ['Email', 'Correo', 'E-mail'], nif: ['NIF', 'DNI', 'CIF'], direccion: ['Dirección', 'Domicilio', 'Domic.'],
    cp: ['CP', 'Código postal', 'C.P.'], ciudad: ['Ciudad', 'Población', 'Localidad', 'Pobl.'], notas: ['Notas', 'Observaciones', 'Obs.'], provincia: ['Provincia'] };
  const otras = (campo) => Object.values(L).flatMap((x) => x[campo === 'nombreEntero' ? 'nombre' : campo] ?? []);
  // Títulos que NO están en ninguna lista (ambiguos o de agenda): los deja fuera la lista de 1956n.
  const FUERA = { empresa: ['Company', 'Organization', 'Empresa', 'Organization Name', 'Company name'], provincia: ['State', 'Region', 'Estado', 'Distrito', 'County'],
    direccion2: ['Address line 2', 'Address 2', 'Piso'], grupo: ['Group Membership', 'Grupo', 'Labels'], pais: ['Country', 'País', 'Herrialdea'], cargo: ['Job Title', 'Cargo', 'Title'],
    tipo: ['Type', 'Tipo', 'Mota'], etiqueta: ['Label', 'Phone 1 - Type', 'Etiqueta'], apellidos: ['Last Name', 'Surname', 'Sobrenome'], nombre: ['Name', 'Contact', 'Display Name'] };
  const camposBase = ['nombre', 'nombreEntero', 'apellidos', 'telefono', 'correo', 'nif', 'direccion', 'cp', 'ciudad', 'notas', 'provincia'];
  const extras = ['empresa', 'direccion2', 'grupo', 'pais', 'cargo', 'tipo', 'etiqueta'];
  const seps = [';', ',', '|', '\t'];
  const adornos = Object.entries(ADORNOS);
  for (let k = 0; k < N; k++) {
    // columnas: un subconjunto de campos (siempre con algo de nombre), más 0-3 extras, barajadas
    let campos = camposBase.filter(() => r() < 0.6);
    if (!campos.some((c) => ['nombre', 'nombreEntero', 'apellidos'].includes(c))) campos.unshift(elige(['nombre', 'nombreEntero']));
    if (campos.includes('nombreEntero') && r() < 0.5) campos = campos.filter((c) => c !== 'nombre' && c !== 'apellidos');
    for (const e of extras) if (r() < 0.2) campos.push(e);
    if (r() < 0.5) campos.sort(() => r() - 0.5);
    // cada título: castellano, otra lengua de la lista, o fuera de la lista
    const pEs = elige([0, 0.3, 0.5, 0.8]);
    const titulos = campos.map((c) => {
      const o = otras(c), es = ES[c] ?? [], fu = FUERA[c] ?? [];
      const x = r();
      if (x < pEs && es.length) return elige(es);
      if (x < 0.9 && o.length) return elige(o);
      if (fu.length) return elige(fu);
      return elige(o.length ? o : es.length ? es : ['Campo']);
    }).map((t) => (r() < 0.3 ? t.toUpperCase() : r() < 0.5 ? t.replace(/(^|\s)\p{L}/gu, (m) => m.toUpperCase()) : t));
    const sep = elige(seps);
    const [an, ad] = elige(adornos);
    // títulos partidos en dos filas (a veces), o una fila de grupo encima
    const forma = elige(['una', 'una', 'una', 'grupo', 'partida', 'sin']);
    let filasTit = [titulos];
    if (forma === 'grupo') filasTit = [campos.map((c, i) => (i === 0 ? 'Contact' : ['correo', 'telefono'].includes(c) ? elige(['Contacte', 'Kontaktua', 'Contato', 'Contact']) : '')), titulos];
    if (forma === 'partida') filasTit = [titulos.map((t) => t.split(' ')[0]), titulos.map((t) => t.split(' ').slice(1).join(' '))];
    if (forma === 'sin') filasTit = [];
    const texto = montar({ titulos: filasTit, disp: campos, sep, ad });
    yield { id: `q${k}/${JSON.stringify(sep)}/${forma}/${an}/${titulos.join('·')}`, texto, esperado: esperadoDe(campos) };
  }
}

// ── El invariante de 1956n (copia del detector) ──
const RE_CORREO = /[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)*\.[A-Za-z]{2,}/;

async function cargar(arbol) {
  const banco = await import(pathToFileURL(`${arbol}/tests/_banco-ia-importador.mjs`).href);
  const motor = await import(pathToFileURL(`${arbol}/dist/modules/system/domain/importadorClientes/motor.js`).href);
  const cerebro = await import(pathToFileURL(`${arbol}/dist/core/cerebro/cerebro.js`).href);
  const conContacto = (fila) => (fila ?? []).some((c) => RE_CORREO.test(c) || motor.telefonosDe(c).length > 0 || String(c).split(/\s+/).some(banco.nifEsValido));
  const claveDe = (cl) => [cl.email && `e:${cl.email.toLowerCase()}`, cl.mobile && `t:${cl.mobile}`, cl.phone && `t:${cl.phone}`].filter(Boolean);
  const contactosCrudos = (fila) => fila.flatMap((c) => [...[...String(c).matchAll(new RegExp(RE_CORREO.source, 'g'))].map((m) => `e:${m[0].toLowerCase()}`), ...motor.telefonosDe(String(c)).map((t) => `t:${t.numero}`)]);
  function invariante(tabla, p) {
    const malas = [];
    if (p.filas.length !== tabla.filas.length) malas.push('①cuenta');
    const imp = new Set(p.filas.filter((f) => f.estado === 'importar').flatMap((f) => claveDe(f.cliente)));
    for (const f of p.filas) {
      const cruda = tabla.filas[f.fila - 1] ?? [];
      if (f.estado !== 'importar' && !f.motivo) malas.push(`①${f.fila}sinMotivo`);
      if (cruda.some((c) => String(c).trim() !== '') && f.motivo === 'fila_vacia') malas.push(`①${f.fila}vacia`);
      if (f.estado === 'ignorada' && conContacto(cruda)) {
        if (f.motivo === 'duplicada_en_el_fichero') { if (!contactosCrudos(cruda).some((k) => imp.has(k))) malas.push(`②${f.fila}dupDeNada`); }
        else malas.push(`②${f.fila}:${f.motivo}`);
      }
    }
    return malas;
  }
  async function medir({ texto, esperado }) {
    const bytes = Buffer.from(texto, 'utf8');
    const tabla = await motor.leerFichero(bytes);
    const plan = await motor.analizar(tabla, { cerebro: cerebro.crearCerebro() });
    const n0 = banco.corrige(esperado, plan.filas.filter((f) => f.estado === 'importar').map((f) => f.cliente));
    let c = { puntos0: n0.ok, sobrantes0: n0.sobrantes, silencio0: banco.perdidasEnSilencio(tabla, plan) };
    if (!SIN1) {
      const j = await banco.medirJuego({ bytes, esperado }, 'talCual', { columnas: [], filaCabeceraV4: null });
      c = { ...c, puntos1: j.cifras.puntos1, sobrantes1: j.cifras.sobrantes1, edicion1: j.detalle.edicion1 };
    }
    return { c, ncol: tabla.filas.reduce((m, f) => Math.max(m, f.length), 0), mapeo: plan.mapeo, viol: invariante(tabla, plan),
      huella: createHash('sha1').update(JSON.stringify({ m: plan.mapeo, f: plan.filas })).digest('hex').slice(0, 10), plan };
  }
  return { medir };
}

const A = await cargar(arboles[0]);
const B = await cargar(arboles[1]);
const gen = poblacion === 'q' ? mezcla(arboles[1]) : base(poblacion === 'p');
const tot = { n: 0, igualesPlan: 0, A: {}, B: {}, violA: 0, violB: 0 };
const peor = []; const mejor = [];
const suma = (o, c) => { for (const [k, v] of Object.entries(c)) if (typeof v === 'number') o[k] = (o[k] ?? 0) + v; };
for await (const f of gen) {
  tot.n++;
  const a = await A.medir(f), b = await B.medir(f);
  suma(tot.A, a.c); suma(tot.B, b.c);
  if (a.viol.length) tot.violA++;
  if (b.viol.length) tot.violB++;
  if (a.huella === b.huella) { tot.igualesPlan++; continue; }
  const d = { id: f.id, texto: f.texto, A: { ...a.c, ncol: a.ncol, mapeo: a.mapeo, viol: a.viol }, B: { ...b.c, ncol: b.ncol, mapeo: b.mapeo, viol: b.viol } };
  const empeora = b.c.puntos0 < a.c.puntos0 || b.c.sobrantes0 > a.c.sobrantes0 || b.c.silencio0 > a.c.silencio0 || (!SIN1 && (b.c.puntos1 < a.c.puntos1 || b.c.sobrantes1 > a.c.sobrantes1));
  const mejora = b.c.puntos0 > a.c.puntos0 || b.c.sobrantes0 < a.c.sobrantes0 || (!SIN1 && b.c.puntos1 > a.c.puntos1);
  (empeora ? peor : mejor).push({ ...d, mejoraTambien: empeora && mejora });
}
console.log(JSON.stringify({ poblacion, A: arboles[0], B: arboles[1], ...tot, cambian: tot.n - tot.igualesPlan, empeoran: peor.length, mejoranOIgualCifra: mejor.length }, null, 1));
for (const p of peor.slice(0, Number(opt('--ver', 5)))) console.log('EMPEORA', p.id, JSON.stringify({ A: { p0: p.A.puntos0, s0: p.A.sobrantes0, si: p.A.silencio0, p1: p.A.puntos1, m: p.A.mapeo }, B: { p0: p.B.puntos0, s0: p.B.sobrantes0, si: p.B.silencio0, p1: p.B.puntos1, m: p.B.mapeo } }));
if (SALIDA) writeFileSync(SALIDA, JSON.stringify({ tot, peor, mejor }, null, 1));
