// src/modules/maintenance/domain/leerListaTraida.ts — SCRUM-2198av
//
// De la lista de revisión que trae una empresa a un BORRADOR de bloques y puntos para repasar. Son reglas, sin IA, y no
// miran la base ni guardan nada. El archivo lo abre `abrirArchivoDeLista.ts`.
//
// NADA SE PIERDE EN SILENCIO: cada línea que entra acaba en un punto, en el nombre de un bloque o en lo apartado, y cada
// cosa dice de qué líneas sale. Lo dudoso se queda como punto. Los motivos son CÓDIGOS: la frase la pone la pantalla.
import { sinTildes } from '../../../core/texto/sinTildes';
import { PUNTOS_MAX, SECCION_MAX, TEXTO_PUNTO_MAX, type PuntoDeLista } from '../../jobs/domain/listasDeAlarmas';

/** Una línea de texto (una celda) o una fila de una tabla. `n` es lo que se le enseña a la persona: su línea o su fila. */
export type Trozo = {
  n: number;
  /** De un PDF: todos sus renglones, cuando son varios. */
  ns?: number[];
  /** No sigue a la de antes: se ha visto en el papel que aquella acababa ahí. */
  entera?: boolean;
  celdas: string[];
  /** Las filas seguidas con el mismo número son la misma tabla. */
  tabla?: number;
  /** Una celda unida de lado a lado, o un párrafo con estilo de título. */
  titulo?: 'fila_unida' | 'estilo';
};

type PorQueEsBloque = 'columna' | 'fila_unida' | 'estilo' | 'casillas' | 'numeracion' | 'dos_puntos' | 'mayusculas' | 'vinetas';
type PuntoLeido = Pick<PuntoDeLista, 'id' | 'texto' | 'ambito'> & {
  lineas: number[];
  /** Lo que ponía, si no es lo mismo: se han juntado líneas, o quitado la viñeta, el número o las casillas. */
  original?: string;
};
type BloqueLeido = { nombre: string | null; porque: PorQueEsBloque | null; lineas: number[]; original?: string; puntos: PuntoLeido[] };
export type Duda = {
  motivo: 'titulo_sin_puntos' | 'repetido' | 'linea_juntada' | 'punto_largo' | 'bloque_largo' | 'demasiados_puntos'
    | 'bloque_sin_nombre' | 'columnas_sin_titulo' | 'dos_listas'
    | 'dos_columnas' | 'bloque_dudoso' | 'paginas_sin_texto' | 'letras_sin_leer' | 'pdf_incompleto';
  lineas: number[];
  texto?: string;
  hay?: number;
  max?: number;
  /** Con esto sin arreglar, `validarItems` no la admite. */
  impide: boolean;
};
export type Apartado = {
  motivo: 'nombre_de_la_hoja' | 'datos_de_la_hoja' | 'casillas' | 'cabecera' | 'otra_columna' | 'encabezado_o_pie'
    | 'texto_de_lado' | 'nota_o_formulario' | 'sin_colocar';
  lineas: number[];
  texto: string;
};
export type Borrador = { nombre: string | null; bloques: BloqueLeido[]; dudas: Duda[]; apartado: Apartado[] };

// ── Palabras ─────────────────────────────────────────────────────────────────────────────────────────

const enLineas = (s: string) => s.split(/\r\n|\r|\n/);
const palabras = (s: string) => s.split(' ').filter(Boolean);
/** Minúsculas, sin tildes y con un solo espacio entre palabras. La «º» no es una minúscula: «Nº» queda en «n». */
const norm = (s: string) => (s === '' ? '' : sinTildes(s).replace(/[^\p{Ll}\p{N}]+/gu, ' ').trim());
const conjunto = (s: string) => new Set(s.split(',').map((x) => x.trim()));

const COLUMNA_PUNTO = conjunto(`punto,puntos,trabajo,trabajos,tarea,tareas,comprobacion,comprobaciones,revision,revisiones,descripcion,operacion,elemento revisado,elementos revisados,elemento a revisar,elementos a revisar,trabajo a realizar,trabajos a realizar,
operaciones,actuacion,actuaciones,accion,acciones,verificacion,verificaciones,actividad,control,controles,concepto,que se mira,que se revisa,que revisar,que se hace,que hacer,que hay que hacer,que comprobar,
punto de control,puntos de control,punto a revisar,puntos a revisar,puntos de revision,punto de revision,punto de inspeccion,puntos de inspeccion`);
const COLUMNA_BLOQUE = conjunto('bloque,zona,seccion,apartado,grupo,sistema,subsistema,elemento,equipo,area,parte,capitulo,conjunto,componente,categoria');
const COLUMNA_NUMERO = conjunto('n,num,numero,id,item,ref,codigo,cod,orden,pos');
const COLUMNA_CASILLA = conjunto(`si,no,n a,na,np,nc,c,b,m,r,bien,mal,ok,correcto,incorrecto,hecho,conforme,no conforme,apto,no apto,resultado,estado,realizado,
verificado,revisado,no aplica,no procede,observaciones,observacion,notas,comentarios,medida,valor,lectura`);
/** Las que se ven detrás de un punto en un texto pegado. */
const CASILLA = conjunto('si,no,n a,na,np,nc,bien,mal,ok,correcto,incorrecto,conforme,apto,observaciones');

// Lo que se rellena en cada visita. Con valor o sin él.
const DATO = conjunto(`cliente,direccion,domicilio,poblacion,localidad,provincia,cp,telefono,telefonos,tel,tlf,movil,email,correo,fecha,contacto,tecnico,
operario,firma,firmas,firmado,fdo,sello,dni,nif,cif,empresa,observaciones,nombre,apellidos,contrato,parte,albaran,importe,total,realizado,revisado,hora,inicio,fin,
persona,razon,social,mantenedor,titular,responsable,propietario,matricula,desplazamiento,km`);
/** Con un valor detrás son el sitio («Local: …»); a secas pueden ser el nombre de un bloque. */
const SITIO = conjunto('instalacion,local,finca,obra,comunidad,edificio,centro,ubicacion,lugar,sitio,modelo,marca,serie,referencia,equipo,planta,nave,vivienda');
const ENLACE = conjunto('de,del,la,el,los,las,y,e,o,n,no,num,numero,por,para');
/** Sin dos puntos solo cuentan en la cabecera de la hoja: más abajo «Dirección asistida» es un punto. */
const DATO_A_SECAS = conjunto('cliente,direccion,domicilio,telefono,tel,nif,cif,dni,fecha,poblacion,localidad,tecnico,empresa');
const FIRMA = conjunto('firma,firmas,firmado,fdo');

const TITULO_MAX = 60;
const MARCA = /^[☐☑☒□■❑❒✓✔✗✘_.…[\]()-]+$/;
/** `\p{Co}` son las viñetas de Word al copiarlas; `\p{Lo}`, la «º» de «1º». */
const VINETA = /^(?:[•·*▪►●○◦‣☐☑☒□■❑❒✓✔\p{Co}]|\[.?\]|[-–—](?=[ \p{L}]))\s*/u;
const NUMERADA = /^(?:(\d{1,3}(?:\.\d{1,3}){0,3}) ?[.)\p{Lo}-]{1,2}(?=[ \p{L}])|(\d{1,3}(?:\.\d{1,3}){1,3})(?= \p{Lu})|(\p{L})\)(?= )) ?/u;
export const SOLO_NUMERO = /^\d{1,3}(?:\.\d{1,3}){0,3}[.)\p{Lo}]?$/u;

/** Una línea sin caracteres invisibles: ni se ven al repasar ni los admite la base. */
export const limpia = (s: string) => (s === '' ? '' : s.replace(/\p{Cf}/gu, '').replace(/[\p{Cc}\p{Cs}\s]+/gu, ' ').trim());

export const conMarcaDelante = (s: string) => VINETA.test(limpia(s)) || NUMERADA.test(limpia(s));
const enMayusculas = (s: string) => s === s.toUpperCase() && (s.match(/\p{Lu}/gu)?.length ?? 0) >= 3;
const esCasilla = (s: string) => CASILLA.has(norm(s)) && /^\p{Lu}/u.test(s);

/** Quita las casillas del final. Una sola palabra no basta («que cierre bien»): hacen falta dos, o que sean marcas. */
function sinCasillas(linea: string): { texto: string; quitado: string; palabras: number } {
  const p = palabras(linea);
  let fin = p.length, deTexto = 0, corte = p.length;
  while (fin > 0) {
    const marca = MARCA.test(p[fin - 1]);
    if (!marca && !esCasilla(p[fin - 1])) break;
    fin--;
    if (!marca) deTexto++;
    if (deTexto !== 1) corte = fin;
    else if (marca && corte === fin + 1) corte = fin;
  }
  return { texto: p.slice(0, corte).join(' '), quitado: p.slice(corte).join(' '), palabras: deTexto >= 2 ? deTexto : 0 };
}

/** ¿Es de lo que se rellena en cada visita: cliente, fecha, firma…? */
function esDato(texto: string, enLaCabecera: boolean): boolean {
  const [, rotulo, valor] = /^([^:]*)(?::(.*))?$/s.exec(texto)!; // «Cliente: Bar Sol». Sin dos puntos, `valor` no está
  const conDosPuntos = valor !== undefined;
  const antes = palabras(norm(rotulo));
  if (antes.length === 0) return false;
  if (FIRMA.has(antes[0]) && antes.length <= 8) return true;
  const soloDe = (...listas: Set<string>[]) => antes.length <= 6 && antes.every((x) => ENLACE.has(x) || listas.some((l) => l.has(x)));
  if (soloDe(DATO) && antes.some((x) => DATO.has(x))) return conDosPuntos || enLaCabecera || antes.length === 1;
  if (conDosPuntos && valor.trim() !== '' && soloDe(DATO, SITIO)) return true;
  return enLaCabecera && !conDosPuntos && DATO_A_SECAS.has(antes[0]) && antes.length <= 8;
}
/** Un teléfono, un NIF, un correo o una fecha, sin nada más. */
const esDatoSuelto = (s: string) => s.length <= 60 && !s.includes(' ') ? /^(?:\p{L}?-?\d{7,8}-?\p{L}?|\+?\d{9,12}|\d{1,2}[/.-]\d{1,2}[/.-]\d{2,4}|[^@]+@[^@]+)$/u.test(s) : /^[\d +./-]{9,20}$/.test(s);

// ── De tablas a líneas ───────────────────────────────────────────────────────────────────────────────

type Linea = {
  n: number;
  crudo: string;
  texto: string;
  num: string | null;
  vineta: boolean;
  quitado: string;
  conCasillas: boolean;
  /** Va pegada a la anterior: sin una línea en blanco ni otra celda en medio. */
  seguida: boolean;
  titulo?: 'fila_unida' | 'estilo';
  /** Una fila entera de datos del cliente o de la firma. */
  dato?: boolean;
  /** Hay columna de bloque: no se busca si es un título. */
  bloque?: { nombre: string; n: number } | null;
};
type Salida = { lineas: Linea[]; dudas: Duda[]; apartado: Apartado[] };

function linea(n: number, crudo: string, mas: Partial<Linea> = {}): Linea {
  let texto = limpia(crudo), num: string | null = null, vineta = false;
  const v = VINETA.exec(texto);
  if (v && v[0].length < texto.length) { vineta = true; texto = texto.slice(v[0].length); }
  const m = NUMERADA.exec(texto);
  if (m && m[0].length < texto.length) { num = m[1] ?? m[2] ?? m[3]; texto = texto.slice(m[0].length); }
  const c = sinCasillas(texto);
  return { n, crudo: limpia(crudo), texto: c.texto, num, vineta, quitado: c.quitado, conCasillas: c.palabras > 0, seguida: false, ...mas };
}
/** Las líneas de una celda, cada una por su lado. */
const deCelda = (n: number, celda: string, mas: Partial<Linea> = {}): Linea[] =>
  enLineas(celda).filter((l) => limpia(l) !== '').map((l, i) => linea(n, l, { seguida: i > 0, ...(i === 0 ? mas : {}) }));

type Columnas = { punto: number; bloque: number | null; numero: number | null; desde: number; hasta: number };

/** ¿Es la fila de los títulos de las columnas? Una por cada lista: dos listas lado a lado repiten el título del punto. */
export function cabecera(celdas: string[]): Columnas[] | null {
  const t = celdas.map(norm);
  const conocidas = t.filter((x) => COLUMNA_PUNTO.has(x) || COLUMNA_BLOQUE.has(x) || COLUMNA_NUMERO.has(x) || COLUMNA_CASILLA.has(x)).length;
  if (conocidas < 2) return null;
  let puntos = t.flatMap((x, j) => (COLUMNA_PUNTO.has(x) ? [j] : []));
  if (puntos.length === 0) puntos = t.flatMap((x, j) => (COLUMNA_BLOQUE.has(x) ? [j] : [])).slice(0, 1);
  if (puntos.length === 0) return null;
  puntos = puntos.filter((j) => t[j] === t[puntos[0]]);
  const desde = puntos.map((j, i) => {
    let d = j;
    while (d > (i === 0 ? 0 : puntos[i - 1] + 1) && (COLUMNA_BLOQUE.has(t[d - 1]) || COLUMNA_NUMERO.has(t[d - 1]))) d--;
    return i === 0 ? 0 : d;
  });
  return puntos.map((punto, i) => {
    const hasta = desde[i + 1] ?? Infinity;
    const cual = (s: Set<string>) => { const j = t.findIndex((x, k) => k >= desde[i] && k < hasta && k !== punto && s.has(x)); return j < 0 ? null : j; };
    return { punto, bloque: cual(COLUMNA_BLOQUE), numero: cual(COLUMNA_NUMERO), desde: desde[i], hasta };
  });
}

export const pareceTitulo = (s: string) => s.length <= TITULO_MAX && (enMayusculas(s) || s.endsWith(':'));
export const esTexto = (c: string) => { const l = limpia(c); return /\p{L}/u.test(l) && !COLUMNA_CASILLA.has(norm(l)) && !SOLO_NUMERO.test(l); };

/** Las columnas de unas filas sin títulos, por lo que hay dentro. */
function columnasPorContenido(filas: Trozo[], dudas: Duda[]): Columnas[] {
  const una = (punto: number): Columnas => ({ punto, bloque: null, numero: null, desde: 0, hasta: Infinity });
  const varias = filas.filter((f) => f.celdas.filter(esTexto).length >= 2 && !f.celdas.some((c) => esDato(limpia(c), true)));
  if (varias.length === 0) return [una(-1)];
  const cols = [...new Set(varias.flatMap((f) => f.celdas.flatMap((c, j) => (esTexto(c) ? [j] : []))))].sort((a, b) => a - b);

  // Dos listas lado a lado: una fila con un título en cada una y, debajo, puntos en las dos.
  const i = filas.findIndex((f) => { const t = f.celdas.filter(esTexto); return t.length >= 2 && t.every((c) => pareceTitulo(limpia(c))); });
  if (i >= 0) {
    const inicios = filas[i].celdas.flatMap((c, j) => (esTexto(c) ? [j] : []));
    const debajo = filas.slice(i + 1).filter((f) => inicios.every((j) => esTexto(f.celdas[j] ?? '') && !pareceTitulo(limpia(f.celdas[j]))));
    if (debajo.length > 0) {
      const separadas = inicios.slice(1).every((j) => filas.every((f) => limpia(f.celdas[j - 1] ?? '') === ''));
      if (!separadas) dudas.push({ motivo: 'dos_listas', lineas: [filas[i].n], impide: false });
      return inicios.map((j, k) => ({ ...una(j), desde: k === 0 ? 0 : j, hasta: inicios[k + 1] ?? Infinity }));
    }
  }
  // Una columna de bloque: se repite, o se deja en blanco hasta el siguiente.
  if (cols.length >= 2) {
    const [a, b] = cols;
    const conPunto = filas.filter((f) => esTexto(f.celdas[b] ?? ''));
    const nombres = new Set(conPunto.map((f) => norm(f.celdas[a] ?? '')).filter(Boolean));
    if (conPunto.length >= 3 && nombres.size * 3 <= conPunto.length * 2 && [...nombres].every((x) => x.length <= SECCION_MAX)) return [{ ...una(b), bloque: a }];
  }
  dudas.push({ motivo: 'columnas_sin_titulo', lineas: varias.map((f) => f.n), impide: false });
  const letras = (j: number) => filas.reduce((s, f) => s + (f.celdas[j] ?? '').length, 0);
  return [una(cols.reduce((m, j) => (letras(j) > letras(m) ? j : m)))];
}

function leerTabla(filas: Trozo[], sale: Salida): void {
  type Grupo = { col: Columnas; lineas: Linea[]; bloque: { nombre: string; n: number; usado: boolean } | null };
  let grupos: Grupo[] = [];
  let conTitulos = false;
  /** Un bloque escrito en su columna y sin ningún punto: sale como línea, y se preguntará. */
  const soltar = (g: Grupo) => { if (g.bloque && !g.bloque.usado) g.lineas.push(linea(g.bloque.n, g.bloque.nombre, { titulo: 'fila_unida' })); g.bloque = null; };
  const cerrar = () => { for (const g of grupos) { soltar(g); sale.lineas.push(...g.lineas); } grupos = []; };
  const abrir = (c: Columnas[]) => { cerrar(); grupos = c.map((col) => ({ col, lineas: [], bloque: null })); };
  const titulosDe = filas.map((f) => cabecera(f.celdas));
  const primera = titulosDe.findIndex((t) => t !== null);
  /** Lo escrito justo encima de los títulos de las columnas es el nombre de esa lista, una por cada una. */
  const encima = (i: number): Linea[] | null => {
    const t = titulosDe[i + 1];
    if (!t || filas[i + 1].n !== filas[i].n + 1) return null;
    const porLista = t.map((c) => filas[i].celdas.filter((x, j) => j >= c.desde && j < c.hasta && limpia(x) !== ''));
    if (porLista.some((x) => x.length > 1 || (x.length === 1 && (!esTexto(x[0]) || esDato(limpia(x[0]), true))))) return null;
    return porLista.map((x) => linea(filas[i].n, x[0] ?? '', { titulo: 'fila_unida' }));
  };

  let titulos: Linea[] | null = null;
  for (const [i, f] of filas.entries()) {
    const escritas = f.celdas.map(limpia).filter((c) => c !== '');
    if (escritas.length === 0) continue;
    const suyos = titulosDe[i];
    if (suyos || (i === 0 && escritas.length === 1 && COLUMNA_PUNTO.has(norm(escritas[0])) && !escritas[0].endsWith(':'))) {
      sale.apartado.push({ motivo: 'cabecera', lineas: [f.n], texto: escritas.join(' · ') });
      if (suyos) {
        abrir(suyos);
        conTitulos = true;
        titulos?.forEach((l, g) => { if (l.crudo !== '') grupos[g].lineas.push(l); });
      }
      titulos = null;
      continue;
    }
    titulos = encima(i);
    if (titulos) continue;
    if (grupos.length === 0) abrir(columnasPorContenido(filas.slice(0, primera < 0 ? filas.length : primera), sale.dudas));
    // «Cliente | Pepe | Fecha | …»: la fila entera es de datos.
    const alPrincipio = grupos.reduce((n, g) => n + g.lineas.length, 0) < 3;
    if (!(conTitulos && grupos.some((g) => esTexto(f.celdas[g.col.punto] ?? ''))) && escritas.some((c) => esDato(c, alPrincipio))) {
      grupos[0].lineas.push({ ...linea(f.n, escritas.join(' · ')), dato: true });
      continue;
    }
    for (const g of grupos) {
      const c = g.col;
      const suyas = f.celdas.map((x, j) => ({ j, x: limpia(x) })).filter(({ j, x }) => j >= c.desde && j < c.hasta && x !== '');
      if (suyas.length === 0) continue;
      const conTexto = suyas.filter(({ x }) => esTexto(x));
      let punto = suyas.find(({ j, x }) => j === c.punto && esTexto(x));
      // La celda del punto está vacía y solo hay un texto: es una línea suelta (un título, una nota), esté donde esté.
      if (!punto && conTexto.length === 1 && conTexto[0].j !== c.bloque) punto = conTexto[0];
      const enBloque = suyas.find(({ j }) => j === c.bloque);
      if (enBloque) {
        const cambia = norm(g.bloque?.nombre ?? '') !== norm(enBloque.x);
        if (cambia) { soltar(g); g.bloque = { nombre: enBloque.x.replace(/ ?:$/, ''), n: f.n, usado: false }; }
        else if (!punto) sale.apartado.push({ motivo: 'otra_columna', lineas: [f.n], texto: enBloque.x });
      }
      const numero = punto && suyas.find(({ j, x }) => j !== punto!.j && (j === c.numero || (c.numero === null && j < punto!.j)) && SOLO_NUMERO.test(x));
      const resto = suyas.filter((x) => x !== punto && x !== enBloque && x !== numero);
      if (punto) {
        const nuevas = deCelda(f.n, f.celdas[punto.j], {
          ...(numero && { num: numero.x.replace(/\D$/, ''), crudo: `${numero.x} ${punto.x}` }), ...(f.titulo && { titulo: f.titulo }),
          ...(resto.filter(({ x }) => esCasilla(x)).length >= 2 && { conCasillas: true }),
        });
        const conBloque = c.bloque !== null && punto.j === c.punto;
        if (conBloque && g.bloque) g.bloque.usado = true;
        g.lineas.push(...(conBloque ? nuevas.map((l) => ({ ...l, bloque: g.bloque })) : nuevas));
      }
      const casillas = resto.filter(({ x }) => !esTexto(x)), otras = resto.filter(({ x }) => esTexto(x));
      if (casillas.length > 0) sale.apartado.push({ motivo: 'casillas', lineas: [f.n], texto: casillas.map(({ x }) => x).join(' · ') });
      if (otras.length > 0) sale.apartado.push({ motivo: 'otra_columna', lineas: [f.n], texto: otras.map(({ x }) => x).join(' · ') });
    }
  }
  cerrar();
}

/** Una fila que es un trozo de página: varias celdas con varias líneas cada una. Se lee celda a celda, sin cruzarlas. */
const esMaqueta = (f: Trozo) => f.celdas.filter((c) => enLineas(c).filter((l) => limpia(l) !== '').length >= 3).length >= 2;

// ── De líneas a borrador ─────────────────────────────────────────────────────────────────────────────

/** Una línea que empieza en minúscula y la de antes sin acabar: es la misma, cortada por el ancho del papel. */
function juntarCortadas(lineas: Linea[], dudas: Duda[]): (Linea & { ns: number[] })[] {
  const enMinuscula = (l: Linea) => /^\p{Ll}/u.test(l.texto) && !l.vineta && l.num === null;
  // Quien lo escribe todo en minúsculas no ha cortado nada.
  const vale = lineas.filter(enMinuscula).length * 2 <= lineas.length;
  const sale: (Linea & { ns: number[] })[] = [];
  const cabeMas = (l: Linea) => l.texto.length <= 4 * TEXTO_PUNTO_MAX;
  for (const l of lineas) {
    const a = sale.at(-1);
    if (vale && a && cabeMas(a) && l.seguida && enMinuscula(l) && !a.bloque && !l.bloque && a.quitado === '' && !/[.:;!?]$/.test(a.texto) && !pareceTitulo(a.texto) && !esDato(a.texto, false)) {
      Object.assign(a, { texto: `${a.texto} ${l.texto}`, crudo: `${a.crudo}\n${l.crudo}`, quitado: l.quitado, conCasillas: l.conCasillas });
      if (a.ns.at(-1) !== l.n) a.ns.push(l.n);
      const ya = dudas.at(-1);
      if (ya?.motivo === 'linea_juntada' && ya.lineas[0] === a.ns[0]) Object.assign(ya, { lineas: [...a.ns], texto: a.texto });
      else dudas.push({ motivo: 'linea_juntada', lineas: [...a.ns], texto: a.texto, impide: false });
    } else sale.push({ ...l, ns: [l.n] });
  }
  return sale;
}

export function leerLista(trozos: Trozo[]): Borrador {
  const sale: Salida = { lineas: [], dudas: [], apartado: [] };
  for (let i = 0; i < trozos.length;) {
    const t = trozos[i];
    if (t.tabla === undefined || esMaqueta(t)) {
      const anterior = trozos[i - 1], siguiente = trozos[i + 1];
      const pegada = t.tabla === undefined && anterior !== undefined && anterior.tabla === undefined && limpia(anterior.celdas.join('')) !== '';
      // Un párrafo justo encima de una tabla con sus títulos es el nombre de esa lista.
      const nombra = t.tabla === undefined && siguiente?.tabla !== undefined && cabecera(siguiente.celdas) !== null && !/[.;]$/.test(limpia(t.celdas[0]));
      const titulo = t.titulo ?? (nombra ? 'fila_unida' as const : undefined);
      for (const c of t.celdas) sale.lineas.push(...deCelda(t.n, c, { ...(titulo && { titulo }), seguida: pegada && !t.entera }));
      i++;
      continue;
    }
    let j = i;
    while (j < trozos.length && trozos[j].tabla === t.tabla && !esMaqueta(trozos[j])) j++;
    const antes = sale.lineas.length, enteras = new Set(trozos.slice(i, j).filter((f) => f.entera).map((f) => f.n));
    leerTabla(trozos.slice(i, j), sale);
    // En una tabla, dos filas seguidas de una sola columna también pueden ser una línea cortada.
    for (let k = antes + 1; k < sale.lineas.length; k++) if (sale.lineas[k].n === sale.lineas[k - 1].n + 1 && !enteras.has(sale.lineas[k].n)) sale.lineas[k].seguida = true;
    i = j;
  }

  const { dudas, apartado } = sale;
  const apartar = (motivo: Apartado['motivo'], l: { ns: number[]; crudo: string }) => apartado.push({ motivo, lineas: l.ns, texto: l.crudo });
  let lineas = juntarCortadas(sale.lineas, dudas);
  lineas = lineas.filter((l) => {
    if (l.texto !== '' && (l.bloque || esDato(l.texto, false) || !CASILLA.has(norm(l.texto)))) return true;
    apartar('casillas', l);
    return false;
  });
  // «PUNTO SI NO N/A», en un texto pegado.
  lineas = lineas.filter((l) => {
    if (!(l.conCasillas && COLUMNA_PUNTO.has(norm(l.texto)))) return true;
    apartar('cabecera', l);
    return false;
  });

  // Una señal que llevan casi todas las líneas no separa títulos de puntos.
  const libres = lineas.filter((l) => !l.bloque);
  const pocas = (cual: (l: Linea) => boolean, tope: number) => libres.filter(cual).length <= Math.max(1, libres.length * tope);
  const sirve = {
    mayusculas: pocas((l) => enMayusculas(l.texto), 0.75), casillas: pocas((l) => l.conCasillas, 0.4),
    fila_unida: pocas((l) => l.titulo === 'fila_unida', 0.5), estilo: pocas((l) => l.titulo === 'estilo', 0.5),
  };
  const conMarca = (l: Linea) => l.vineta || l.num !== null;
  const esBloque = (l: Linea, ant: Linea | undefined, sig: Linea | undefined): PorQueEsBloque | null => {
    if (l.bloque || l.texto.length > TITULO_MAX) return null;
    if (l.titulo && sirve[l.titulo] && !l.vineta) return l.titulo;
    if (l.conCasillas && sirve.casillas) return 'casillas';
    if (l.num !== null && sig?.num?.startsWith(`${l.num}.`)) return 'numeracion';
    if (l.texto.endsWith(':') && l.quitado === '') return 'dos_puntos';
    if (sirve.mayusculas && enMayusculas(l.texto) && !l.vineta) return 'mayusculas';
    // Sin marca, encima de líneas con marca. Debajo de otra sin marca, seguida, es un punto más de una lista que mezcla.
    const empieza = !ant || !l.seguida || conMarca(ant) || esDato(ant.texto, true);
    if (!conMarca(l) && l.quitado === '' && empieza && sig && !sig.bloque && conMarca(sig) && !/[.;]$/.test(l.texto)) return 'vinetas';
    return null;
  };

  type Clase = 'dato' | 'punto' | PorQueEsBloque;
  let enLaCabecera = true;
  const clases = lineas.map((l, i): Clase => {
    if (l.dato || (!l.bloque && !l.vineta && l.num === null && (esDato(l.texto, enLaCabecera) || esDatoSuelto(l.texto)))) return 'dato';
    if (i > 1) enLaCabecera = false;
    return esBloque(l, lineas[i - 1], lineas[i + 1]) ?? 'punto';
  });
  const esPunto = (i: number) => clases[i] === 'punto' && !lineas[i].bloque;
  const esTitulo = (i: number) => i < clases.length && clases[i] !== 'dato' && clases[i] !== 'punto';
  const suelta = (l: Linea) => !l.bloque && !conMarca(l);
  // El nombre de la hoja: lo que hay encima de los datos del cliente, o una primera línea que no tiene puntos suyos.
  let arriba = 0;
  const dato = clases.indexOf('dato');
  if (dato > 0 && dato <= 3 && clases.includes('punto', dato) && !clases.slice(0, dato).some((_, i) => esTitulo(i) && esPunto(i + 1))) arriba = dato;
  else if (esTitulo(0) ? lineas.length > 1 && !esPunto(1) : esTitulo(1) && lineas[0].texto.length <= TITULO_MAX) arriba = 1;
  if (!lineas.slice(0, arriba).every(suelta)) arriba = 0;
  const nombre = arriba > 0 ? lineas[0].texto.replace(/ ?:$/, '') : null;

  const bloques: BloqueLeido[] = [];
  const sinNombre = (): BloqueLeido => { const b: BloqueLeido = { nombre: null, porque: null, lineas: [], puntos: [] }; bloques.push(b); return b; };
  let ids = 0;
  const poner = (b: BloqueLeido, l: Linea & { ns: number[] }) => {
    b.puntos.push({ id: `p${++ids}`, texto: l.texto, ambito: 'instalacion', lineas: l.ns, ...(l.crudo !== l.texto && { original: l.crudo }) });
  };
  for (const [i, l] of lineas.entries()) {
    const clase = clases[i];
    if (i < arriba) apartar('nombre_de_la_hoja', l);
    else if (clase === 'dato') apartar('datos_de_la_hoja', l);
    else if (clase === 'punto') {
      if (l.bloque) {
        const { nombre: suyo, n } = l.bloque;
        let b = bloques.find((x) => x.porque === 'columna' && norm(x.nombre ?? '') === norm(suyo));
        if (!b) bloques.push(b = { nombre: suyo, porque: 'columna', lineas: [n], puntos: [] });
        poner(b, l);
      } else poner(bloques.at(-1) ?? sinNombre(), l);
    } else if (!esPunto(i + 1)) {
      // Sin puntos debajo se queda como punto, y se pregunta.
      poner(bloques.at(-1) ?? sinNombre(), l);
      dudas.push({ motivo: 'titulo_sin_puntos', lineas: l.ns, texto: l.texto, impide: false });
    } else {
      const suyo = l.texto.replace(/ ?:$/, '');
      bloques.push({ nombre: suyo, porque: clase, lineas: l.ns, ...(l.crudo !== suyo && { original: l.crudo }), puntos: [] });
    }
  }

  const puntos = bloques.flatMap((b) => b.puntos);
  const iguales = new Map<string, PuntoLeido[]>();
  for (const p of puntos) iguales.set(norm(p.texto), [...(iguales.get(norm(p.texto)) ?? []), p]);
  for (const [clave, ps] of iguales) if (clave !== '' && ps.length > 1) dudas.push({ motivo: 'repetido', lineas: ps.flatMap((p) => p.lineas), texto: ps[0].texto, impide: false });
  for (const p of puntos) if (p.texto.length > TEXTO_PUNTO_MAX) dudas.push({ motivo: 'punto_largo', lineas: p.lineas, texto: p.texto, hay: p.texto.length, max: TEXTO_PUNTO_MAX, impide: true });
  for (const b of bloques) {
    if (b.nombre === null) dudas.push({ motivo: 'bloque_sin_nombre', lineas: b.puntos.flatMap((p) => p.lineas), impide: true });
    else if (b.nombre.length > SECCION_MAX) dudas.push({ motivo: 'bloque_largo', lineas: b.lineas, texto: b.nombre, hay: b.nombre.length, max: SECCION_MAX, impide: true });
  }
  if (puntos.length > PUNTOS_MAX) dudas.push({ motivo: 'demasiados_puntos', lineas: puntos.slice(PUNTOS_MAX).flatMap((p) => p.lineas), hay: puntos.length, max: PUNTOS_MAX, impide: true });
  return { nombre, bloques, dudas, apartado };
}

/** Un texto pegado. Lo copiado de una hoja de cálculo trae tabuladores: entonces son filas, y si no, líneas. */
export function trozosDeTexto(texto: string): Trozo[] {
  const lineas = enLineas(texto);
  const escritas = lineas.filter((l) => l.trim() !== '');
  const enTabla = escritas.filter((l) => l.includes('\t')).length * 2 > escritas.length;
  return lineas.map((l, i) => (enTabla ? { n: i + 1, celdas: l.split('\t'), tabla: 1 } : { n: i + 1, celdas: [l] }));
}
