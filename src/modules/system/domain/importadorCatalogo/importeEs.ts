// src/modules/system/domain/importadorCatalogo/importeEs.ts — SCRUM-2050 (parte A)
//
// UN PRECIO ESCRITO A MANO EN UNA TARIFA → un número, o el motivo por el que no se puede saber.
//
// Lo que no se sabe NO se adivina. «1.234» es mil doscientos treinta y cuatro o uno con doscientos
// treinta y cuatro según quién lo escriba: sale `dudoso`, y lo aclara el resto de la columna
// (`decimalDeLaColumna`) o la persona. Tampoco se redondea en silencio: `Product.price` guarda dos
// decimales, y 0,0125 € por tornillo guardado como 0,01 es otro precio.

export type SignoDecimal = ',' | '.';
export type MotivoImporte = 'vacio' | 'no_es_importe' | 'mas_de_dos_decimales' | 'dudoso';
export type Importe = { ok: true; valor: number } | { ok: false; motivo: MotivoImporte };

const NO_ES: Importe = { ok: false, motivo: 'no_es_importe' };
const ESPACIOS_Y_EURO = ' \t  €';
const esDigito = (c: string): boolean => c >= '0' && c <= '9';

/** La celda sin espacios, sin «€» ni «EUR», y su signo aparte. */
function limpiar(celda: string): { negativo: boolean; texto: string } {
  let t = [...String(celda ?? '')].filter((c) => !ESPACIOS_Y_EURO.includes(c)).join('').toUpperCase();
  if (t.endsWith('EUR')) t = t.slice(0, -3);
  else if (t.startsWith('EUR')) t = t.slice(3);
  const negativo = t.startsWith('-');
  return { negativo, texto: negativo ? t.slice(1) : t };
}

const entero = (digitos: string): Importe => ({ ok: true, valor: Number(digitos) });

/** Parte entera con separador de miles: el primer grupo de 1 a 3 cifras y los demás de 3. */
function sinMiles(texto: string, miles: SignoDecimal): string | null {
  const grupos = texto.split(miles);
  if (grupos.length === 1) return texto;
  if (grupos[0].length < 1 || grupos[0].length > 3) return null;
  return grupos.slice(1).every((g) => g.length === 3) ? grupos.join('') : null;
}

function conDecimales(antes: string, decimales: string, signo: SignoDecimal): Importe {
  if (decimales === '') return NO_ES;
  const valor = Number(`${antes || '0'}.${decimales}`);
  let n = decimales.length;
  while (n > 0 && decimales[n - 1] === '0') n--;
  if (n <= 2) return { ok: true, valor };
  // Una celda numérica de Excel puede llegar como 12.100000000000001: es 12,10 con el ruido del
  // formato, no un precio con quince decimales.
  const redondo = Math.round(valor * 100) / 100;
  if (signo === '.' && Math.abs(valor - redondo) < 1e-9) return { ok: true, valor: redondo };
  return { ok: false, motivo: 'mas_de_dos_decimales' };
}

/** ¿Pueden ser miles las tres cifras de detrás del único signo? «0,125», no: ningún millar empieza por 0. */
const puedeSerMiles = (antes: string, despues: string): boolean =>
  despues.length === 3 && antes.length >= 1 && antes.length <= 3 && antes[0] !== '0';

function leerSinSigno(t: string, decimal?: SignoDecimal | null): Importe {
  if (t === '') return { ok: false, motivo: 'vacio' };
  if (![...t].every((c) => esDigito(c) || c === ',' || c === '.') || ![...t].some(esDigito)) return NO_ES;
  const comas = t.split(',').length - 1;
  const puntos = t.split('.').length - 1;
  if (comas + puntos === 0) return entero(t);

  if (comas > 0 && puntos > 0) {
    const signo: SignoDecimal = t.lastIndexOf(',') > t.lastIndexOf('.') ? ',' : '.';
    const corte = t.lastIndexOf(signo);
    const antes = sinMiles(t.slice(0, corte), signo === ',' ? '.' : ',');
    return antes === null || antes.includes(signo) ? NO_ES : conDecimales(antes, t.slice(corte + 1), signo);
  }

  const signo: SignoDecimal = comas > 0 ? ',' : '.';
  if (comas + puntos > 1) {
    const junto = sinMiles(t, signo);
    return junto === null ? NO_ES : entero(junto);
  }
  const [antes, despues] = t.split(signo);
  if (puedeSerMiles(antes, despues)) {
    if (!decimal) return { ok: false, motivo: 'dudoso' };
    if (decimal !== signo) return entero(antes + despues);
  }
  return conDecimales(antes, despues, signo);
}

export function leerImporte(celda: string, decimal?: SignoDecimal | null): Importe {
  const { negativo, texto } = limpiar(celda);
  if (negativo && texto === '') return NO_ES;
  const r = leerSinSigno(texto, decimal);
  return r.ok && negativo ? { ok: true, valor: -r.valor } : r;
}

/** Qué signo es el decimal en ESTA celda, si ella sola lo deja claro. */
function decimalDeLaCelda(celda: string): SignoDecimal | null {
  const { texto: t } = limpiar(celda);
  if (!leerSinSigno(t, null).ok) return null;
  const comas = t.split(',').length - 1;
  const puntos = t.split('.').length - 1;
  if (comas + puntos === 0) return null;
  if (comas > 0 && puntos > 0) return t.lastIndexOf(',') > t.lastIndexOf('.') ? ',' : '.';
  if (comas + puntos === 1) return comas > 0 ? ',' : '.';
  return comas > 0 ? '.' : ','; // repetido solo puede ser el de miles: el decimal es el otro
}

/** El signo decimal de una columna entera, o `null` si nada lo aclara o si se contradice. */
export function decimalDeLaColumna(celdas: readonly string[]): SignoDecimal | null {
  const vistos = new Set<SignoDecimal>();
  for (const c of celdas) {
    const d = decimalDeLaCelda(c);
    if (d) vistos.add(d);
  }
  return vistos.size === 1 ? [...vistos][0] : null;
}
