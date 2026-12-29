// src/modules/maintenance/domain/colocarPdf.ts — SCRUM-2198aw
//
// En un PDF no hay filas ni columnas: hay letras en un sitio de la hoja. Aquí se rehacen los renglones, las celdas y las
// columnas mirando dónde está cada cosa, y salen los mismos trozos que de un Excel o un Word. Qué es un bloque y qué un punto
// lo sigue diciendo `leerListaTraida.ts`. Cuando la colocación no está clara se lee igual y se dice: no se inventa.
//
// Corre dentro del hilo de `leerPdfEnHilo.ts`. Todas las medidas van en alturas de letra: valen para letra pequeña y grande.
import { cabecera, conMarcaDelante, esTexto, limpia, pareceTitulo, SOLO_NUMERO, type Apartado, type Duda, type Trozo } from './leerListaTraida';

/** Un trozo de texto. `y` es la base de la letra, desde arriba; `f`, qué letra es (un nombre interno, solo para comparar). */
export type LetraDePdf = { t: string; x: number; y: number; w: number; h: number; f: string; giro: number };
export type PaginaDePdf = { ancho: number; alto: number; letras: LetraDePdf[]; notas: string[] };
export type Colocado = { trozos: Trozo[]; dudas: Duda[]; apartado: Apartado[]; leidas: number };

/** Una celda, o un renglón de una celda. `n` es su renglón en el papel, contando desde el principio. */
type Tramo = { t: string; x: number; der: number; y: number; h: number; f: string; pagina: number; n: number };
/** Una celda ya entera: uno o varios renglones. */
type Celda = { t: string; y0: number; y1: number; ns: number[]; tramos: Tramo[] };

const mediana = (a: number[]) => [...a].sort((x, y) => x - y)[a.length >> 1] ?? 0;
const mayor = (a: number[]) => a.reduce((m, x) => Math.max(m, x), -Infinity);
const menor = (a: number[]) => a.reduce((m, x) => Math.min(m, x), Infinity);
const seLee = (t: Tramo) => esTexto(t.t);
/** Más lejos que cualquier hoja: dos páginas seguidas no se tocan. */
const OTRA_PAGINA = 1e6;

// ── De letras a renglones ────────────────────────────────────────────────────────────────────────────

/** Pone derecha una hoja escrita de lado: `giro` son los cuartos de vuelta de la letra. */
function derecha(l: LetraDePdf, giro: number, p: PaginaDePdf): LetraDePdf {
  if (giro === 1) return { ...l, x: l.y, y: p.ancho - l.x };
  if (giro === 2) return { ...l, x: p.ancho - l.x, y: p.alto - l.y };
  return giro === 3 ? { ...l, x: p.alto - l.y, y: l.x } : l;
}

function renglonesDe<T extends { x: number; y: number; h: number }>(cosas: T[]): T[][] {
  const filas: T[][] = [];
  for (const c of [...cosas].sort((a, b) => a.y - b.y)) {
    const f = filas.at(-1);
    if (f && c.y - f[0].y < 0.35 * Math.max(1, Math.min(c.h, f[0].h))) f.push(c); else filas.push([c]);
  }
  for (const f of filas) f.sort((a, b) => a.x - b.x);
  return filas;
}

/** Los renglones partidos por los huecos. Un hueco pequeño también parte si ahí empieza una columna que ya se ha visto. */
function tramosDe(letras: LetraDePdf[], pagina: number, desde: number): Tramo[] {
  const filas = renglonesDe(letras);
  const partir = (empieza: (x: number) => boolean) => filas.flatMap((fila, i) => {
    const sale: Tramo[] = [];
    let antes: LetraDePdf | null = null;
    for (const l of fila) {
      const a = sale.at(-1);
      // La misma letra pintada dos veces casi en el mismo sitio es una negrita hecha a mano.
      if (antes && antes.t === l.t && Math.abs(antes.x - l.x) < 0.12 * l.h) continue;
      antes = l;
      const hueco = a ? l.x - a.der : 0;
      if (!a || hueco > l.h || (hueco > 0.45 * l.h && empieza(l.x))) {
        sale.push({ t: l.t, x: l.x, der: l.x + l.w, y: l.y, h: l.h, f: l.f, pagina, n: desde + i });
        continue;
      }
      const junta = hueco <= 0.12 * l.h || a.t.endsWith(' ') || l.t.startsWith(' ');
      if (l.t.length > a.t.length) a.f = l.f;
      Object.assign(a, { t: `${a.t}${junta ? '' : ' '}${l.t}`, der: Math.max(a.der, l.x + l.w), h: Math.max(a.h, l.h) });
    }
    return sale;
  });
  const bordes = new Map<number, number>();
  for (const t of partir(() => false)) bordes.set(Math.round(t.x), (bordes.get(Math.round(t.x)) ?? 0) + 1);
  const visto = (x: number) => [-1, 0, 1].reduce((s, d) => s + (bordes.get(Math.round(x) + d) ?? 0), 0) >= 3;
  return partir(visto);
}

// ── Dos o tres columnas de página ────────────────────────────────────────────────────────────────────

/** Cuánto de seguro es que en `x` empieza otra columna de la hoja, y no otra columna de la misma tabla. */
function hayColumna(filas: Tramo[][], x: number): 'segura' | 'dudosa' | null {
  const lados = filas.map((f) => ({ f, izq: f.filter((t) => t.der <= x), der: f.filter((t) => t.x >= x), cruza: f.some((t) => t.x < x && t.der > x) }));
  const listas = lados.map((l) => cabecera(l.f.map((t) => t.t)));
  const i = listas.findIndex((c, k) => c !== null && lados[k].izq.some(seLee) && lados[k].der.length > 0);
  if (i >= 0) return listas[i]!.length > 1 && listas[i]!.some((c) => c.desde > 0 && Math.abs(lados[i].f[c.desde].x - x) < 1.5 * lados[i].f[0].h) ? 'segura' : null;

  const libres = lados.filter((l) => !l.cruza);
  const primero = (ts: Tramo[]) => ts.find(seLee);
  const izq = libres.flatMap((l) => primero(l.izq) ?? []), der = libres.flatMap((l) => primero(l.der) ?? []);
  if (izq.length < 3 || der.length < 3) return null;
  const conMarca = (ts: Tramo[]) => { const p = primero(ts); return p !== undefined && (conMarcaDelante(p.t) || (ts[0] !== p && !esTexto(ts[0].t) && p.x - ts[0].x < 4 * p.h)); };
  const casillasDetras = (ts: Tramo[]) => { const p = ts.findIndex(seLee); return p >= 0 && ts.slice(p + 1).some((t) => !seLee(t)); };
  const enLosDos = (cual: (ts: Tramo[]) => boolean) => Math.min(libres.filter((l) => cual(l.izq)).length, libres.filter((l) => cual(l.der)).length);
  if (enLosDos(conMarca) >= 3 && libres.filter((l) => conMarca(l.der)).length * 2 >= der.length) return 'segura';
  if (enLosDos(casillasDetras) >= 3) return 'segura';
  const titulos = (ts: Tramo[]) => ts.filter((t) => pareceTitulo(limpia(t.t))).length;
  const seParecen = Math.min(izq.length, der.length) * 2.5 >= Math.max(izq.length, der.length);
  if (titulos(izq) > 0 && titulos(der) > 0 && titulos(der) * 2 < der.length && seParecen) return 'segura';
  // Los renglones de un lado no van con los del otro: no es una tabla, pero tampoco hay nada que lo confirme.
  const solos = Math.min(libres.filter((l) => l.izq.some(seLee) && !l.der.some(seLee)).length, libres.filter((l) => !l.izq.some(seLee) && l.der.some(seLee)).length);
  const largo = (ts: Tramo[]) => mediana(ts.map((t) => t.t.length));
  return seParecen && solos >= 3 && largo(izq) >= 10 && largo(der) >= 10 ? 'dudosa' : null;
}

type Flujo = { tramos: Tramo[]; entera: boolean };
/** Parte la hoja en trozos que se leen de arriba abajo. Lo que cruza de lado a lado separa lo de encima y lo de debajo. */
function flujosDe(tramos: Tramo[], dudas: Duda[], nivel = 0): Flujo[] {
  const filas = renglonesDe(tramos);
  const bordes = new Map<number, number>();
  for (const f of filas) for (const t of f) if (seLee(t)) bordes.set(Math.round(t.x), (bordes.get(Math.round(t.x)) ?? 0) + 1);
  const izquierda = menor(tramos.map((t) => t.x));
  // Si las casillas van delante del texto, la columna empieza en la casilla.
  const antes = filas.filter((f) => f.length > 1 && !seLee(f[0]) && seLee(f[1])).length * 2 > filas.filter((f) => f.some(seLee)).length;
  const empieza = (x: number) => {
    const delante = filas.flatMap((f) => { const k = f.findIndex((t) => Math.abs(t.x - x) < 2); return antes && k > 0 && !seLee(f[k - 1]) && x - f[k - 1].x < 4 * f[k].h ? [f[k - 1].x] : []; });
    return delante.length >= 3 ? menor(delante) : x;
  };
  const posibles = [...bordes].filter(([x, n]) => n >= 3 && x > izquierda + 5 * (tramos[0]?.h ?? 0)).sort((a, b) => b[1] - a[1]).slice(0, 24).map(([x]) => { const e = empieza(x); return menor(tramos.filter((t) => Math.abs(t.x - e) < 0.8 * t.h).map((t) => t.x)) - 0.5; }).sort((a, b) => a - b);
  // De varios sitios posibles, el que menos renglones parte por la mitad.
  const cruces = (x: number) => filas.filter((f) => f.some((t) => t.x < x && t.der > x)).length;
  const mejor = (es: 'segura' | 'dudosa') => vistos.filter((v) => v.es === es).sort((a, b) => cruces(a.x) - cruces(b.x))[0];
  const vistos = posibles.map((x) => ({ x, es: hayColumna(filas, x) }));
  const corte = nivel < 2 ? mejor('segura') ?? mejor('dudosa') : undefined;
  if (!corte) return [{ tramos, entera: nivel === 0 }];

  const { x } = corte;
  if (corte.es === 'dudosa') dudas.push({ motivo: 'dos_columnas', lineas: [...new Set(tramos.map((t) => t.n))], impide: false });
  const sale: Flujo[] = [];
  let banda: Tramo[] = [];
  const soltar = () => {
    for (const lado of [banda.filter((t) => t.x < x), banda.filter((t) => t.x >= x)]) if (lado.length > 0) sale.push(...flujosDe(lado, dudas, nivel + 1).map((f) => ({ ...f, entera: false })));
    banda = [];
  };
  for (const f of filas) {
    if (!f.some((t) => t.x < x && t.der > x)) { banda.push(...f); continue; }
    soltar();
    const a = sale.at(-1);
    if (a?.entera) a.tramos.push(...f); else sale.push({ tramos: [...f], entera: true });
  }
  soltar();
  return sale;
}

// ── De un flujo a filas con sus celdas ───────────────────────────────────────────────────────────────

type Columna = { x: number; der: number };
const pisa = (a: Columna, b: Columna) => Math.min(a.der, b.der) - Math.max(a.x, b.x);

/** Las columnas de unas filas: lo que se pisa de arriba abajo es la misma. Lo que ocupa varias no las junta. */
function columnasDe(filas: Tramo[][]): Columna[] {
  let cols: Columna[] = [];
  const cuales = (t: Columna) => cols.flatMap((c, i) => (pisa(c, t) > 0 ? [i] : []));
  const varias = filas.filter((f) => f.length > 1);
  if (varias.length === 0) return [];
  for (const t of varias.flat().sort((a, b) => (a.der - a.x) - (b.der - b.x))) {
    const suyas = cuales(t);
    if (suyas.length === 0) cols.push({ x: t.x, der: t.der });
    else if (suyas.length === 1) Object.assign(cols[suyas[0]], { x: Math.min(cols[suyas[0]].x, t.x), der: Math.max(cols[suyas[0]].der, t.der) });
  }
  cols.sort((a, b) => a.x - b.x);
  // Dos que nunca coinciden en un renglón, y otro texto las pisa a la vez, eran la misma: uno corto a cada lado.
  const juntas = new Set<string>(), pisadas = new Set<string>();
  for (const f of varias) {
    const en = f.map(cuales);
    for (const e of en) if (e.length > 1) for (let k = 1; k < e.length; k++) pisadas.add(`${e[k - 1]}-${e[k]}`);
    const solas = [...new Set(en.flatMap((e) => (e.length === 1 ? e : [])))].sort((a, b) => a - b);
    for (let k = 1; k < solas.length; k++) juntas.add(`${solas[k - 1]}-${solas[k]}`);
  }
  cols = cols.reduce<(Columna & { i: number })[]>((s, c, i) => {
    const a = s.at(-1);
    if (a && a.i === i - 1 && pisadas.has(`${i - 1}-${i}`) && !juntas.has(`${i - 1}-${i}`)) Object.assign(a, { der: Math.max(a.der, c.der), i });
    else s.push({ ...c, i });
    return s;
  }, []);
  return cols;
}

/** ¿No cabía la primera palabra de `b` detrás de `a`? Media letra de ancho por cada una. */
const llegabaA = (a: Tramo, b: Tramo, borde: number) => a.der + (0.2 + 0.5 * b.t.trim().split(' ')[0].length) * a.h * 0.9 > borde;
/** Lo que hay de un punto al siguiente, medido donde seguro que son dos. */
function pasoDe(ts: Tramo[], borde: number): number {
  const saltos = ts.slice(1).flatMap((t, i) => (llegabaA(ts[i], t, borde) ? [] : [{ d: t.y - ts[i].y, h: t.h }]));
  return mediana(saltos.filter((s) => s.d > 0.5 * s.h && s.d < 6 * s.h).map((s) => s.d));
}

/** Los renglones de una columna, juntando los que son la misma celda: el de arriba llegaba al borde y el de abajo va pegado. */
function celdasDe(tramos: Tramo[], borde: number, dudas: Duda[], deFila?: number): Celda[] {
  const ts = [...tramos].sort((a, b) => a.y - b.y || a.x - b.x);
  const llegaba = (a: Tramo, b: Tramo) => llegabaA(a, b, borde);
  const normal = deFila ?? pasoDe(ts, borde);
  const izquierda = menor(ts.map((t) => t.x));
  const sale: Celda[] = [];
  for (const [i, t] of ts.entries()) {
    const c = sale.at(-1), a = ts[i - 1];
    const d = a ? t.y - a.y : Infinity;
    const minuscula = /^[\p{Ll}(]/u.test(t.t.trim()) || (c !== undefined && esTexto(c.t) && !/\p{L}/u.test(t.t) && !SOLO_NUMERO.test(limpia(t.t)));
    const pegado = d < 1.75 * t.h && (normal === 0 ? minuscula : d < 0.85 * normal || (minuscula && d < 1.1 * normal));
    const llega = llegaba(a ?? t, t) || (minuscula && normal > 0 && d < 0.85 * normal && a.der - izquierda > 0.6 * (borde - izquierda));
    if (c && pegado && pisa(c.tramos[0], t) > 0 && d > 0.5 * t.h && llega && a.t.trim().length > 3 && !conMarcaDelante(t.t) && Math.abs(a.h - t.h) < 0.15 * t.h && !pareceTitulo(limpia(c.t)) && !(minuscula ? false : /[.:;]$/.test(a.t.trim()))) {
      c.t = `${c.t.trimEnd()} ${t.t.trimStart()}`;
      c.y1 = t.y;
      c.ns.push(t.n);
      c.tramos.push(t);
      if (!minuscula) dudas.push({ motivo: 'linea_juntada', lineas: [...c.ns], texto: limpia(c.t), impide: false });
    } else sale.push({ t: t.t, y0: t.y, y1: t.y, ns: [t.n], tramos: [t] });
  }
  return sale;
}

type Fila = { celdas: (Celda | undefined)[]; y0: number; y1: number; pagina: number };
const centro = (c: { y0: number; y1: number }) => (c.y0 + c.y1) / 2;

/** Un nombre de bloque escrito a media altura de sus puntos sube al primero. Devuelve si se entiende de qué filas es cada uno. */
function subirBloques(filas: Fila[], bloque: number, punto: number, h: number): boolean {
  let bien = true;
  for (let i = 0; i < filas.length;) {
    let j = i;
    while (j < filas.length && filas[j].pagina === filas[i].pagina && (filas[j].celdas[punto] !== undefined || filas[j].celdas[bloque] !== undefined)) j++;
    const grupo = filas.slice(i, j).filter((f) => f.celdas[punto]);
    const nombres = filas.slice(i, j).flatMap((f) => (f.celdas[bloque] ? [{ c: f.celdas[bloque]!, f }] : []));
    i = Math.max(j, i + 1);
    if (nombres.length === 0 || grupo.length <= nombres.length) continue;
    const enSuFila = (c: Celda) => grupo.some((f) => Math.abs(f.celdas[punto]!.y0 - c.y0) < 0.35 * h);
    if (Math.abs(nombres[0].c.y0 - grupo[0].celdas[punto]!.y0) < 0.35 * h && nombres.every(({ c }) => enSuFila(c))) continue;
    const paso = (centro(grupo.at(-1)!) - centro(grupo[0])) / Math.max(1, grupo.length - 1);
    const inicios: number[] = [];
    let desde = 0;
    for (const { c } of nombres) {
      let mejor = -1, falta = Infinity;
      for (let k = desde; k < grupo.length; k++) {
        const f = Math.abs((grupo[desde].y0 + grupo[k].y1) / 2 - centro(c));
        if (f < falta) { falta = f; mejor = k; }
      }
      if (mejor < 0 || falta > 0.45 * paso) break;
      inicios.push(desde);
      desde = mejor + 1;
    }
    // Debajo de la tabla puede quedar alguna nota; con dos nombres bien puestos no hay duda.
    if (inicios.length < nombres.length || grupo.length - desde > (nombres.length > 1 ? 4 : 0)) { bien = false; continue; }
    for (const { f } of nombres) f.celdas[bloque] = undefined;
    nombres.forEach(({ c }, k) => { grupo[inicios[k]].celdas[bloque] = c; });
  }
  return bien;
}

/** De qué renglones del papel sale una fila. */
function renglones(suyos: number[]): Pick<Trozo, 'n' | 'ns'> {
  const ns = [...new Set(suyos)].sort((a, b) => a - b);
  return { n: ns[0], ...(ns.length > 1 && { ns }) };
}

type Hoja = { trozos: Trozo[]; dudas: Duda[]; tabla: number; esTitulo: (t: Tramo) => boolean };

function ponerSueltos(tramos: Tramo[], sale: Hoja): void {
  const borde = mayor(tramos.map((t) => t.der)), izquierda = menor(tramos.map((t) => t.x));
  const celdas = celdasDe(tramos, borde, sale.dudas);
  const paso = mediana(celdas.slice(1).map((c, i) => c.y0 - celdas[i].y1).filter((d) => d > 0));
  for (const [i, c] of celdas.entries()) {
    const salto = i > 0 ? c.y0 - celdas[i - 1].y1 : 0;
    if (salto > 1.4 * paso && salto > 1.8 * c.tramos[0].h) sale.trozos.push({ n: c.ns[0], celdas: [''] });
    const a = celdas[i - 1]?.tramos.at(-1);
    const corta = a !== undefined && a.der - izquierda < 0.6 * (borde - izquierda);
    sale.trozos.push({ ...renglones(c.ns), celdas: [c.t], ...(corta && { entera: true }), ...(c.tramos.every(sale.esTitulo) && { titulo: 'estilo' as const }) });
  }
}

function ponerTabla(filas: Tramo[][], sale: Hoja): void {
  const cols = columnasDe(filas);
  if (cols.length < 2) return ponerSueltos(filas.flat(), sale);
  const tabla = ++sale.tabla;
  // Un texto que empieza donde empieza su columna es de ella, aunque se alargue sobre la de al lado, que está vacía.
  const bordes = cols.map((_, i) => mediana(filas.filter((f) => f.length > 1).flatMap((f) => f.filter((t) => pisa(cols[i], t) > 0 && cols.filter((c) => pisa(c, t) > 0).length === 1).map((t) => t.x))));
  const alBorde = (t: Tramo) => (esTexto(t.t) ? bordes.findIndex((x) => Math.abs(x - t.x) < 0.6 * t.h) : -1);
  const enColumna = (t: Tramo) => { const b = alBorde(t); if (b >= 0) return b; let m = 0; for (const [i, c] of cols.entries()) if (pisa(c, t) > pisa(cols[m], t)) m = i; return m; };
  const titulos = cabecera(cols.map((_, i) => filas[0].filter((t) => enColumna(t) === i).map((t) => t.t).join(' ')));
  if (titulos) sale.trozos.push({ ...renglones(filas[0].map((t) => t.n)), tabla, celdas: cols.map((_, i) => filas[0].filter((t) => enColumna(t) === i).map((t) => t.t).join(' ')) });
  const cuerpo = (titulos ? filas.slice(1) : filas).flat();
  const h = mediana(cuerpo.map((t) => t.h));
  // Lo que cruza varias columnas es una fila por su cuenta: un título, una nota.
  const cruza = (t: Tramo) => alBorde(t) < 0 && cols.filter((c) => pisa(c, t) > 0.5 * h).length > 1;
  const suyosDe = cols.map((_, i) => cuerpo.filter((t) => !cruza(t) && enColumna(t) === i));
  const letras = suyosDe.map((ts) => ts.reduce((s, t) => s + (seLee(t) ? t.t.length : 0), 0));
  const punto = titulos ? titulos[0].punto : letras.indexOf(mayor(letras));
  const borde = (i: number) => mayor(suyosDe[i].map((t) => t.der));
  const paso = pasoDe(suyosDe[punto], borde(punto));
  const porColumna = suyosDe.map((ts, i) => celdasDe(ts, borde(i), sale.dudas, paso));
  const pagina = (c: Celda) => c.tramos[0].pagina;
  const fila = (c: Celda, i: number): Fila => ({ celdas: cols.map((_, k) => (k === i ? c : undefined)), y0: c.y0, y1: c.y1, pagina: pagina(c) });

  const suyas = porColumna[punto].map((c) => fila(c, punto));
  const sueltas: Fila[] = celdasDe(cuerpo.filter(cruza), mayor(cols.map((c) => c.der)), sale.dudas).map((c) => fila(c, enColumna(c.tramos[0])));
  for (const [i, cs] of porColumna.entries()) {
    if (i === punto) continue;
    let k = 0;
    for (const c of cs) {
      while (k + 1 < suyas.length && Math.abs(centro(suyas[k + 1]) - centro(c)) <= Math.abs(centro(suyas[k]) - centro(c))) k++;
      const f = suyas[k];
      const cerca = f && Math.max(f.y0 - c.y1, c.y0 - f.y1) < (esTexto(c.t) ? 0.4 : 0.9) * h;
      if (cerca && !f.celdas[i]) f.celdas[i] = c;
      else if (cerca) f.celdas[i] = { ...f.celdas[i]!, t: `${f.celdas[i]!.t}\n${c.t}`, ns: [...f.celdas[i]!.ns, ...c.ns], tramos: [...f.celdas[i]!.tramos, ...c.tramos] };
      else sueltas.push(fila(c, i));
    }
  }
  // Lo que ha quedado suelto a la misma altura vuelve a ser una fila.
  const todas = [...suyas];
  for (const f of sueltas.sort((a, b) => a.y0 - b.y0)) {
    const a = todas.length > suyas.length ? todas.at(-1)! : undefined;
    const i = f.celdas.findIndex(Boolean);
    if (a && Math.abs(a.y0 - f.y0) < 0.35 * h && !a.celdas[i]) a.celdas[i] = f.celdas[i]; else todas.push(f);
  }
  todas.sort((a, b) => a.y0 - b.y0);

  const textos = porColumna.map((cs, i) => (i < punto ? cs.filter((c) => esTexto(c.t)).length : 0));
  const deBloque = titulos ? titulos[0].bloque : textos.findIndex((n) => n > 0 && n * 3 <= porColumna[punto].length * 2);
  if (deBloque !== null && deBloque >= 0 && deBloque < punto && !subirBloques(todas, deBloque, punto, h)) {
    sale.dudas.push({ motivo: 'bloque_dudoso', lineas: porColumna[deBloque].flatMap((c) => c.ns), impide: false });
  }
  for (const f of todas) {
    const suyos = f.celdas.flatMap((c) => c ?? []);
    const conTexto = suyos.filter((c) => esTexto(c.t));
    sale.trozos.push({
      ...renglones(suyos.flatMap((c) => c.ns)), tabla, entera: true, celdas: f.celdas.map((c) => c?.t ?? ''),
      ...(conTexto.length > 0 && conTexto.every((c, i) => c.tramos.every(sale.esTitulo) && (i === 0 || c.t.length <= 14)) && { titulo: 'estilo' as const }),
    });
  }
}

/** Sin títulos de columnas, solo es tabla donde varios renglones tienen celdas en los mismos sitios. */
function ponerSinTitulos(filas: Tramo[][], sale: Hoja): void {
  const conCasillas = (f: Tramo[]) => f.filter(seLee).length < 2;
  const alineadas = (a: Tramo[], b: Tramo[]) => (conCasillas(a) && conCasillas(b)) || b.slice(1).some((t) => a.slice(1).some((u) => Math.abs(t.x - u.x) < t.h || Math.abs(t.der - u.der) < t.h || Math.abs(t.x + t.der - u.x - u.der) < 2 * t.h));
  let sueltas: Tramo[] = [], i = 0;
  const soltar = () => { if (sueltas.length > 0) ponerSueltos(sueltas, sale); sueltas = []; };
  while (i < filas.length) {
    const suelta = (f: Tramo[]) => f.length < 2 && seLee(f[0]);
    if (suelta(filas[i])) { sueltas.push(...filas[i++]); continue; }
    let fin = i, varias = 1;
    for (let j = i + 1; j < filas.length; j++) {
      if (suelta(filas[j])) continue;
      if (!alineadas(filas[fin], filas[j])) break;
      fin = j;
      varias++;
    }
    // Una celda de dos renglones asoma por encima y por debajo de los demás.
    const pegada = (a: Tramo[], b: Tramo[] | undefined, veces: number) => b?.length === 1 && Math.abs(b[0].y - a[0].y) < veces * b[0].h && a.some((t) => pisa(t, b[0]) > 0);
    if (varias >= 2) {
      while (pegada(filas[fin], filas[fin + 1], 1.5)) fin++;
      while (i > 0 && sueltas.length > 0 && filas[i][0].y - filas[i - 1][0].y < (filas[i].some(seLee) && filas[i].length > 1 ? 0.95 : 1.6) * filas[i][0].h) { sueltas.pop(); i--; }
    }
    soltar();
    if (varias >= 2) ponerTabla(filas.slice(i, fin + 1), sale);
    else sale.trozos.push({ ...renglones(filas[i].map((t) => t.n)), tabla: ++sale.tabla, celdas: filas[i].map((t) => t.t) });
    i = fin + 1;
  }
  soltar();
}

/** Los títulos de las columnas pueden ir en dos renglones: los que asoman justo encima o debajo son de la misma fila. */
function juntarTitulos(filas: Tramo[][]): Tramo[][] {
  const sale = [...filas];
  for (let i = 0; i < sale.length; i++) {
    if (cabecera(sale[i].map((t) => t.t)) === null) continue;
    for (const k of [i + 1, i - 1]) {
      const otra = sale[k];
      if (!otra || Math.abs(otra[0].y - sale[i][0].y) > 0.95 * otra[0].h || otra.length > sale[i].length) continue;
      const junta = sale[i].map((t) => ({ ...t }));
      for (const t of otra) {
        const c = junta.find((u) => pisa(u, t) > 0);
        if (c) Object.assign(c, { t: k > i ? `${c.t} ${t.t}` : `${t.t} ${c.t}`, x: Math.min(c.x, t.x), der: Math.max(c.der, t.der) }); else junta.push({ ...t });
      }
      if (cabecera(junta.sort((a, b) => a.x - b.x).map((t) => t.t)) === null) continue;
      for (const t of otra) t.n = sale[i][0].n;
      sale[i] = junta;
      sale.splice(k, 1);
      if (k < i) i--;
    }
  }
  return sale;
}

function ponerFlujo(tramos: Tramo[], sale: Hoja): void {
  // Una viñeta o una casilla delante del texto, sin nada antes, es de ese texto.
  const filas = juntarTitulos(renglonesDe(tramos));
  const conTitulos = filas.map((f) => cabecera(f.map((t) => t.t)) !== null);
  if (!conTitulos.includes(true)) {
    for (const f of filas) {
      if (f.length < 2 || esTexto(f[0].t) || !esTexto(f[1].t) || f[1].x - f[0].der > 3 * f[1].h) continue;
      if (!conMarcaDelante(`${f[0].t} ${f[1].t}`)) continue;
      f.splice(0, 2, { ...f[1], t: `${f[0].t} ${f[1].t}`, x: f[0].x });
    }
  }
  let desde = 0;
  for (let i = 0; i <= filas.length; i++) {
    if (i < filas.length && !conTitulos[i]) continue;
    const parte = filas.slice(desde, i);
    if (parte.length > 0 && conTitulos[desde]) ponerTabla(parte, sale);
    else ponerSinTitulos(parte, sale);
    desde = i;
  }
}

// ── La hoja entera ───────────────────────────────────────────────────────────────────────────────────

/** Lo que se repite arriba o abajo de varias páginas, a la misma altura. Los títulos de las columnas no: hacen falta. */
function repetidas(paginas: Tramo[][][], altos: number[]): Map<string, Tramo[][]> {
  const vistas = new Map<string, Tramo[][]>();
  for (const [p, filas] of paginas.entries()) {
    for (const f of filas) {
      const y = f[0].y - f[0].pagina * OTRA_PAGINA;
      if ((y > 0.14 * altos[p] && y < 0.88 * altos[p]) || cabecera(f.map((t) => t.t))) continue;
      // Lo único que puede cambiar es el número de la página.
      let numero = false;
      const texto = f.map((t) => t.t).join(' ').replace(/\d+/g, (d) => { if (numero || Number(d) !== p + 1) return d; numero = true; return '#'; });
      const clave = `${Math.round(y / 4)} ${texto}`;
      vistas.set(clave, [...(vistas.get(clave) ?? []), f]);
    }
  }
  for (const [clave, fs] of vistas) if (fs.length < 2 || fs.length * 2 < paginas.length) vistas.delete(clave);
  return vistas;
}

/** Un nombre escrito de lado puede venir en varios trozos, uno a continuación del otro. */
function juntarDeLado(letras: LetraDePdf[]): (LetraDePdf & { partes: LetraDePdf[] })[] {
  const sale: (LetraDePdf & { partes: LetraDePdf[] })[] = [];
  const avance = (l: LetraDePdf) => (l.giro === 1 ? l.y : -l.y);
  for (const l of [...letras].sort((a, b) => a.giro - b.giro || Math.round(a.x) - Math.round(b.x) || avance(a) - avance(b))) {
    const a = sale.at(-1);
    const hueco = a ? avance(l) - avance(a) - a.w : 0;
    if (a && a.giro === l.giro && Math.abs(a.x - l.x) < 1 && hueco > -l.h && hueco < l.h) {
      Object.assign(a, { t: `${a.t}${hueco > 0.12 * l.h ? ' ' : ''}${l.t}`, w: avance(l) + l.w - avance(a) });
      a.partes.push(l);
    } else sale.push({ ...l, partes: [l] });
  }
  return sale;
}

const sinHuecos = (s: string) => s.replaceAll('\0', '').replaceAll('\ufffd', '');
/** Una tilde puede venir suelta detrás de su letra, y la «í», con la letra sin punto. */
const conTildes = (s: string) => s.replaceAll('\u0131\u0301', '\u00ed').normalize('NFC');

export function colocarPdf(paginas: PaginaDePdf[]): Colocado {
  const dudas: Duda[] = [], apartado: Apartado[] = [];
  const porPagina: Tramo[][][] = [], altos: number[] = [];
  let n = 1;
  for (const [p, hoja] of paginas.entries()) {
    const pagina = { ...hoja, letras: hoja.letras.map((l) => ({ ...l, t: conTildes(l.t) })) };
    const giros = [0, 1, 2, 3].map((g) => pagina.letras.reduce((s, l) => s + (l.giro === g ? l.t.length : 0), 0));
    const giro = giros.indexOf(mayor(giros));
    altos.push(giro % 2 ? pagina.ancho : pagina.alto);
    const nombres: Tramo[] = [];
    let deLado = pagina.letras.filter((l) => l.giro !== giro);
    const tramos = tramosDe(pagina.letras.filter((l) => l.giro === giro).map((l) => derecha(l, giro, pagina)), p, n);
    // Escrito de lado y a la izquierda de sus filas es el nombre de un bloque: cuenta a media altura.
    const libre = (l: LetraDePdf, y: number) => !tramos.some((t) => t.x < l.x + l.h && t.der > l.x - l.h && Math.abs(t.y - y) < l.h) && tramos.some((t) => t.x >= l.x && t.x - l.x < 12 * l.h && Math.abs(t.y - y) < 2 * l.h);
    for (const l of giro === 0 ? juntarDeLado(deLado) : []) {
      const y = l.y + (l.giro === 1 ? l.w : -l.w) / 2 + 0.35 * l.h;
      if (l.giro === 2 || !esTexto(l.t) || !libre(l, y)) continue;
      nombres.push({ t: l.t, x: l.x - 0.5 * l.h, der: l.x + 0.5 * l.h, y, h: l.h, f: l.f, pagina: p, n: 0 });
      deLado = deLado.filter((x) => !l.partes.includes(x));
    }
    tramos.push(...nombres);
    for (const l of deLado) apartado.push({ motivo: 'texto_de_lado', lineas: [], texto: limpia(l.t) });
    for (const t of tramos) t.y += p * OTRA_PAGINA;
    const filas = renglonesDe(tramos);
    filas.forEach((f, i) => f.forEach((t) => { t.n = n + i; }));
    n += filas.length;
    porPagina.push(filas);
    for (const t of pagina.notas) apartado.push({ motivo: 'nota_o_formulario', lineas: [], texto: limpia(t) });
  }
  const vacias = paginas.flatMap((p, i) => (p.letras.length === 0 ? [i + 1] : []));
  if (vacias.length > 0) dudas.push({ motivo: 'paginas_sin_texto', lineas: [], texto: vacias.join(', '), impide: false });

  const fuera = new Set<Tramo[]>();
  for (const fs of repetidas(porPagina, altos).values()) {
    for (const f of fs) fuera.add(f);
    const porTexto = new Map<string, number[]>();
    for (const f of fs) { const texto = f.map((t) => limpia(t.t)).join(' · '); porTexto.set(texto, [...(porTexto.get(texto) ?? []), f[0].n]); }
    for (const [texto, lineas] of porTexto) apartado.push({ motivo: 'encabezado_o_pie', lineas, texto });
  }
  const suyos = porPagina.map((filas) => filas.filter((f) => !fuera.has(f)).flat());

  // La letra de casi todo: lo que va en otra, o más grande, y está solo en su renglón, puede ser un título.
  const deLetra = new Map<string, number>();
  const todos = suyos.flat().filter(seLee);
  for (const t of todos) deLetra.set(t.f, (deLetra.get(t.f) ?? 0) + t.t.length);
  const normal = [...deLetra].sort((a, b) => b[1] - a[1])[0]?.[0];
  const h = mediana(todos.map((t) => t.h));
  const sale: Hoja = {
    trozos: [], dudas, tabla: 0,
    esTitulo: (t) => (t.f !== normal || t.h > 1.15 * h) && t.h > 0.92 * h && /^[\p{Lu}\d]/u.test(t.t.trim()) && !/[.;]$/.test(t.t.trim()),
  };
  // Las páginas de una sola columna se leen seguidas: una tabla puede seguir en la otra.
  let seguido: Tramo[] = [];
  const soltar = () => { if (seguido.length > 0) ponerFlujo(seguido, sale); seguido = []; };
  for (const tramos of suyos) {
    for (const f of flujosDe(tramos, dudas)) {
      if (f.entera) { seguido.push(...f.tramos); continue; }
      soltar();
      ponerFlujo(f.tramos, sale);
    }
  }
  soltar();

  // Una letra que el archivo pinta y no dice cuál es: se quita, y se avisa de en qué línea falta.
  for (const t of sale.trozos) {
    if (!t.celdas.some((c) => c.includes('\0') || c.includes('\ufffd'))) continue;
    dudas.push({ motivo: 'letras_sin_leer', lineas: t.ns ?? [t.n], texto: limpia(t.celdas.map(sinHuecos).join(' ')), impide: false });
  }

  // Cada letra leída tiene que estar en algún trozo o en lo apartado. Lo que no, se enseña aparte.
  const letrasDe = (s: string) => s.replace(/\s+/g, '');
  const puestos = new Map<number, string>();
  for (const t of sale.trozos) for (const k of t.ns ?? [t.n]) puestos.set(k, (puestos.get(k) ?? '') + letrasDe(t.celdas.join('')));
  for (const t of suyos.flat()) if (!puestos.get(t.n)?.includes(letrasDe(t.t))) apartado.push({ motivo: 'sin_colocar', lineas: [t.n], texto: limpia(t.t) });
  return { trozos: sale.trozos.map((t) => ({ ...t, celdas: t.celdas.map(sinHuecos) })), dudas, apartado, leidas: n - 1 };
}
