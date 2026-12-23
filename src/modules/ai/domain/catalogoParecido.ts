// SCRUM-2186 · Qué productos del catálogo se le mandan a la IA de presupuestos.
//
// Antes iban los 40 primeros por orden alfabético: con 500 productos, lo que se pedía casi nunca
// estaba entre ellos. Aquí se eligen los que se parecen a lo escrito. Es puro: ni red ni base.
import { normalizeSearch } from '../../products/domain/products.service';

/** Cuántos productos como mucho viajan a la IA. */
const MAX_PRODUCTOS_PARA_LA_IA = 40;

/** Palabras que no nombran nada: sin quitarlas, «para» se parecería a «Soporte para TV». */
const PALABRAS_VACIAS = new Set((
  'al con de del el en es la las le les lo los me mi mis ni no os para pero por que se si sin su sus te tu un una unas uno unos ya '
  + 'dos tres cuatro cinco seis siete ocho nueve diez '
  + 'eh mira ponme apuntame eso esto sea '
  + 'cm kg km ml mm ud uds'
).split(' '));

/**
 * Los sinónimos que `SUGGEST_SYSTEM` ya le promete a la IA. Si el producto no viaja, la IA no puede
 * aplicarlos: por eso se buscan también aquí. Si cambian allí, cambian aquí.
 */
const SINONIMOS = new Map<string, string[]>([
  ['vater', ['cisterna']], ['inodoro', ['cisterna']],
  ['calentador', ['termo']], ['boiler', ['termo']],
  ['desague', ['desatasco']], ['atascado', ['desatasco']], ['embozado', ['desatasco']],
  ['perdida', ['fuga']], ['gotera', ['fuga']],
  ['mezclador', ['grifo', 'monomando']],
].map(([dicho, enCatalogo]) => [raiz(dicho as string), enCatalogo as string[]]));

/** Junta singular y plural: grifo/grifos, radiador/radiadores, llave/llaves, luz/luces. */
function raiz(palabra: string): string {
  let r = palabra;
  if (palabra.length > 3) {
    if (r.endsWith('s')) r = r.slice(0, -1);
    if (r.endsWith('e')) r = r.slice(0, -1);
  }
  return r.endsWith('z') ? `${r.slice(0, -1)}c` : r;
}

function palabras(texto: string): string[] {
  return normalizeSearch(texto).match(/[\p{L}\p{N}]+/gu) ?? [];
}

const empiezaPorCifra = (p: string) => /^\p{N}/u.test(p);

/**
 * Los productos que se parecen a `descripcion`, como mucho `limite` y en el orden en que llegaron.
 * Un catálogo que cabe entero no se recorta.
 * Si ninguno se parece, los `limite` primeros: lo mismo que se mandaba antes.
 */
export function elegirProductosParecidos<T extends { name: string }>(
  descripcion: string,
  productos: T[],
  limite: number = MAX_PRODUCTOS_PARA_LA_IA,
): T[] {
  // Si cabe entero, viaja entero: la IA relaciona «enchufe» con «Toma de corriente» y esto no.
  if (productos.length <= limite) return productos;

  const dichas = palabras(descripcion);
  // Una cifra sola no hace que un producto se parezca («unos 200»), pero desempata («termo de 80»).
  const cifras = new Set(dichas.filter(empiezaPorCifra));
  const buscadas = new Set<string>();
  for (const p of dichas.filter((d) => d.length > 1 && !empiezaPorCifra(d) && !PALABRAS_VACIAS.has(d)).map(raiz)) {
    buscadas.add(p);
    for (const s of SINONIMOS.get(p) ?? []) buscadas.add(raiz(s));
  }

  const porPalabra = new Map<string, number[]>();
  const coincidencias = productos.map((producto, i) => {
    const suyas = new Set(palabras(producto.name).map((p) => (empiezaPorCifra(p) ? p : raiz(p))));
    let n = 0;
    for (const p of suyas) {
      if (cifras.has(p)) n++;
      if (!buscadas.has(p)) continue;
      n++;
      const lista = porPalabra.get(p);
      if (lista) lista.push(i);
      else porPalabra.set(p, [i]);
    }
    return n;
  });

  const listas = [...porPalabra.values()];
  if (listas.length === 0) return productos.slice(0, limite);

  // Por turnos, un producto de cada palabra dicha y empezando por la más rara: si no, «grifo» con 60
  // productos llenaría el cupo y el zócalo que también se pidió se quedaría sin precio.
  listas.sort((a, b) => a.length - b.length);
  for (const lista of listas) lista.sort((a, b) => coincidencias[b] - coincidencias[a] || a - b);
  const elegidos = new Set<number>();
  const turnos = Math.max(...listas.map((l) => l.length));
  for (let turno = 0; turno < turnos; turno++) {
    for (const lista of listas) {
      if (elegidos.size >= limite) break;
      if (turno < lista.length) elegidos.add(lista[turno]);
    }
  }
  return [...elegidos].sort((a, b) => a - b).map((i) => productos[i]);
}
