// src/modules/jobs/domain/parteDictado.ts — SCRUM-683
//
// EL DICTADO DEL TÉCNICO → DOS LISTAS PROPUESTAS. Puro: sin BD, sin red, sin Express.
//
// ═════════════════════════════════════════════════════════════════════════════════════════
// 🔴 LA DIFERENCIA CON EL MOTOR QUE YA EXISTE, Y ES UNA DECISIÓN INVERTIDA
//
// `sanearLineasAlbaran` (`ai.service.ts:208`) ya convierte un dictado en líneas, ya aguanta
// muletillas y ya sabe no copiar precios en `SIN_VALORAR`. Este fichero NO lo reescribe: cambia
// **una** decisión, y por eso no puede reutilizarlo tal cual.
//
// Aquella pasa la cantidad por `cantidadUtilizable` (`lineasSugeridas.ts:42`), que devuelve **1**
// para todo lo que no sea un número positivo, y su prompt lo pide explícitamente
// (`ai.service.ts:244`: «Si no se dice, 1»). En un presupuesto eso es correcto y el fundador lo
// decidió así el 2-ago-2026: el número raro se ve, el profesional lo corrige y sigue.
//
// **En el parte no.** El parte se firma en obra y la oficina lo factura después: una cantidad
// inventada se convierte en una cantidad FACTURADA a un cliente que no la pidió. Aquí la regla es
// la contraria y no admite matiz:
//
//     UNA CANTIDAD QUE EL TEXTO NO DICE, NO APARECE. Ni 1, ni deducida, ni «probablemente 2».
//
// ═════════════════════════════════════════════════════════════════════════════════════════
// 🔴 Y ESO ES UN MECANISMO, NO UNA PETICIÓN AL MODELO
//
// Se le puede pedir al modelo que no invente. Un prompt es una PETICIÓN: si el modelo se despista,
// cambia de versión o alguien edita el texto, la petición deja de cumplirse **en silencio**. Es la
// lección que ya está escrita en `sanearLineasAlbaran`: «ES EL MECANISMO, NO EL PROMPT».
//
// El mecanismo aquí es comprobable sin red y sin modelo: **la cantidad propuesta tiene que APARECER
// EN EL TEXTO DICTADO**, en cifra o en palabra. Si el técnico no dijo un número, no hay número que
// encontrar, y da igual lo que devuelva el modelo. No decide una petición: decide el dictado.
//
// ⚠️ Esto NO garantiza que el número sea el correcto —«cable UTP cat 6» tiene un 6 que no es una
// cantidad—, y no pretende garantizarlo: **lo extraído se PROPONE y el técnico confirma**. Lo que
// sí garantiza es que no salga de la nada, que es donde nacen las facturas mal puestas.
//
// ⛔ AQUÍ NO SE TOCAN IMPORTES. El técnico no los conoce y no le corresponden: en el parte real
// firmado la columna IMPORTE va vacía. Este fichero no lee ni escribe `precioUnitario` ni `tipoIva`.
import type { BloqueParte, LineaParte } from './parteTrabajo';

/**
 * Una línea propuesta por el dictado.
 *
 * `unds` es OPCIONAL y ésa es la mitad del fichero: ausente significa «el técnico no lo dijo», y
 * es distinto de cero. No se rellena jamás.
 *
 * ⚠️ La línea NO lleva su bloque: **el bloque es la lista en la que está**. Es la misma decisión
 * que `parteTrabajo.ts` ya tomó para los dos bloques del papel («no son una etiqueta de la línea:
 * son su sitio»), y mantenerla evita que una línea pueda decir que es de un bloque y estar en otro.
 */
export interface LineaPropuesta {
  descripcion: string;
  unds?: number;
}

/** Un dato de la descripción —marca, modelo, referencia— que el dictado NO respalda. */
export interface DatoRetirado {
  descripcion: string;
  /** Los tokens concretos que sobran. En plural: una línea puede llevar marca Y modelo. */
  tokens: string[];
}

/** Una cantidad que el modelo propuso y el dictado NO respalda. No se aplica; se enseña. */
export interface CantidadRetirada {
  descripcion: string;
  /** Lo que el modelo dijo. Se conserva para poder explicar por qué no está. */
  propuesta: number;
}

/**
 * El resultado del dictado: las DOS listas del papel, y lo que no se pudo colocar.
 *
 * `sinBloque` existe para que **nada desaparezca en silencio**: si el modelo devuelve un bloque que
 * no es ninguno de los dos cerrados, la línea no se tira —el técnico hizo ese trabajo— pero tampoco
 * se adivina su sitio. Se propone aparte para que él la coloque.
 */
export interface PropuestaDelDictado {
  mano_obra: LineaPropuesta[];
  materiales: LineaPropuesta[];
  sinBloque: LineaPropuesta[];
  cantidadesRetiradas: CantidadRetirada[];
  /**
   * SCRUM-725 · Datos que el modelo puso en la DESCRIPCIÓN y el dictado no respalda: marcas,
   * modelos y referencias. Se ENSEÑAN, no se borran: quitar una palabra de mitad de una frase
   * deja el texto roto, y el técnico es quien sabe si dijo «Honeywell» o no.
   *
   * ⚠️ NO lleva texto de pantalla: el aviso visible necesita firma del fundador (regla 30) y
   * está pedido. Hasta que llegue, el dato viaja y la pantalla no lo pinta.
   */
  datosRetirados: DatoRetirado[];
  /**
   * SCRUM-1682 · Las horas de trabajo que el dictado dice, en minutos. Van al tiempo del parte y NO
   * crean línea (Javier, c.21938). Ausente = no se dijo, o se dijo de una forma que no se sabe leer
   * entera; nunca es una suposición.
   */
  minutosDichos?: number;
  /** Sin ni una línea. El parte se queda EN BLANCO y quien pinte esto tiene que DECIRLO. */
  vacia: boolean;
  /** Código, no texto de pantalla. La frase visible, APROBADA, está en `AVISOS_DEL_DICTADO`. */
  motivo: 'dictado_vacio' | 'sin_lineas_reconocidas' | null;
}

/**
 * ✅ MICROCOPY APROBADA por el fundador el 2-sep-2026 (regla 30). LITERAL: raya larga `—` de un
 * solo carácter, sin corchete de marcador.
 *
 * Está aquí, junto al código que la produce, para que la pantalla la COPIE de un sitio en vez de
 * volver a escribirla. Un texto aprobado que se reteclea en cada pantalla deja de ser el aprobado
 * sin que nadie lo decida — es el defecto que persigue `docs/MICROCOPY_APROBADA_SIN_APLICAR.md`.
 *
 * ⚠️ Las dos suenan parecidas y NO lo son, y por eso terminan en acciones distintas: en la primera
 * el dictado no se entendió y **volver a dictar puede funcionar**; en la segunda se entendió y aun
 * así no salió ninguna línea, así que repetir no arregla nada y la salida es escribirlas.
 *
 * 🔴 Y LA TERCERA ES SINGULAR PORQUE SE PINTA EN CADA LÍNEA, no como resumen: ver la nota de abajo,
 * que cuenta cómo llegó a serlo.
 */
export const AVISOS_DEL_DICTADO: Record<
  'dictado_vacio' | 'sin_lineas_reconocidas' | 'cantidadesRetiradas' | 'datosRetirados',
  string
> = {
  dictado_vacio: 'No se ha entendido el dictado — vuelve a dictar o escríbelo a mano',
  sin_lineas_reconocidas: 'No se ha podido sacar ninguna línea — escríbelas tú',
  // 🔴 SINGULAR y POR LÍNEA. Aprobado así el 2-sep-2026 DESPUÉS de medir que
  // `cantidadesRetiradas` trae una entrada por línea y puede traer exactamente una: el plural no
  // concordaba ni como resumen. Se pinta UNA VEZ EN CADA LÍNEA a la que le falta la cantidad.
  //
  // ⚠️ Si algún día hace falta ADEMÁS un resumen («3 líneas sin cantidad»), ése es un texto
  // DISTINTO y lo aprueba el fundador entonces. No se deriva de éste poniéndolo en plural.
  cantidadesRetiradas: 'Falta la cantidad — ponla tú',
  // ✅ APROBADA por el fundador el 7-sep-2026 (regla 30), registrada en
  // `docs/microcopy/2026-09-07-SCRUM-725-dato-no-dicho.md`. LITERAL, punto final incluido.
  //
  // Dice QUÉ pasa y LAS DOS SALIDAS —borrarlo o confirmarlo— sin culpar a nadie: no dice que la
  // máquina se lo haya inventado ni que el técnico se lo haya callado, porque desde aquí no se
  // sabe cuál de las dos. El único que puede decidirlo es el que estuvo en la obra.
  //
  // ⚠️ Va en SINGULAR y POR LÍNEA, como su hermana de arriba: `datosRetirados` trae una entrada
  // por línea. Un resumen sería otro texto y lo aprobaría el fundador entonces.
  datosRetirados: 'Esto no lo has dicho — bórralo o confírmalo.',
};

// ⚠️ EL TERCERO LLEGÓ EN SINGULAR, Y LA MEDICIÓN ES LA QUE LO DECIDIÓ. Se deja escrito porque el
// camino importa más que el resultado: el fundador lo aprobó primero en PLURAL —«Faltan las
// cantidades»— dando por hecho que era un resumen, y pidió parar si se pintaba por línea.
//
// Medido antes de aplicarlo: `cantidadesRetiradas` es un array con UNA ENTRADA POR LÍNEA, cada una
// con su `descripcion`, y **puede traer exactamente una** (comprobado ejecutándolo, no razonándolo).
// Con una sola línea el plural no concordaba ni como resumen. Se paró, se dijo, y él lo cambió.
//
// La lección para quien venga: **el dato manda el texto**, y una concordancia no se elige por el
// fundador desde el sitio que cablea.

// ─────────────────────────────────────────────────────────────────────────────────────────
// ① ¿EL TEXTO DICE ESA CANTIDAD?
// ─────────────────────────────────────────────────────────────────────────────────────────

/**
 * Los números en palabra que un técnico dice en obra. Cerrado a propósito: una lista abierta
 * («parsear cualquier numeral») acaba aceptando «un» de «un momento» como la cantidad 1.
 *
 * `medio`/`media` valen 0,5 porque «media hora» es normal en mano de obra y `unds` admite fracción.
 */
const NUMEROS_EN_PALABRA: Record<string, number> = {
  medio: 0.5, media: 0.5,
  dos: 2, tres: 3, cuatro: 4, cinco: 5, seis: 6, siete: 7, ocho: 8, nueve: 9, diez: 10,
  once: 11, doce: 12, trece: 13, catorce: 14, quince: 15, dieciseis: 16, diecisiete: 17,
  dieciocho: 18, diecinueve: 19, veinte: 20, treinta: 30, cuarenta: 40, cincuenta: 50,
  sesenta: 60, setenta: 70, ochenta: 80, noventa: 90, cien: 100, ciento: 100,
};

// ⚠️ `un`/`una` NO están en la tabla, y es deliberado: son las palabras más frecuentes del
// castellano hablado («una cámara», pero también «una vez», «uno de los puntos»). Aceptarlas a secas
// reintroduciría por la puerta de atrás justo el 1 que este fichero existe para impedir. Desde
// SCRUM-1682 valen 1 SÓLO junto a la cosa de esa línea («un/una + cosa = 1», Javier, c.21894): lo
// decide `dicenUnoDe`. Un «1» EN CIFRA se acepta siempre: nadie dicta «uno» en cifra por casualidad.

/** El texto, sin tildes y en minúsculas, para comparar palabras como se pronuncian. */
function normalizar(texto: string): string {
  return String(texto ?? '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '');
}

/**
 * 🔴 EL CONTROL QUE DECIDE EL TICKET: la cantidad sólo sobrevive si el dictado la contiene.
 *
 * ⚠️ NO SE EXPORTA, y es deliberado (SCRUM-411): su consumidor real es `sanearDictadoDelParte`,
 * aquí dentro. Exportarla «para el test» añade superficie pública que nadie de fuera usa, y el
 * censo de huérfanos la contaría como entregada. Se prueba POR LA SUPERFICIE: el test le pasa
 * una cantidad al saneador y mira si sobrevive, que es lo que de verdad le pasa en producción.
 *
 * Devuelve `undefined` —ausente, no cero— cuando el número no es utilizable o cuando el texto no
 * lo respalda. Cero y negativo son la misma clase de basura de dictado y reciben la misma
 * respuesta que lo inventado: no hay cantidad.
 */
function cantidadRespaldadaPorElTexto(bruto: unknown, dictado: string): number | undefined {
  const n = Number(bruto);
  if (!Number.isFinite(n) || n <= 0) return undefined;

  const texto = normalizar(dictado);
  if (texto.trim() === '') return undefined;

  // (a) En cifra. Se acepta la coma o el punto decimal, como se escribe en España.
  //     Se exige que no esté pegado a otro dígito: en «cat 6» el 6 vale, pero un 2 no se saca
  //     de «2026». `\b` no sirve con decimales, así que se acota a mano.
  const enCifra = new RegExp(
    `(?<![\\d.,])${String(n).replace('.', '[.,]').replace(/[.*+?^${}()|[\\]\\\\]/g, (m) => (m === '[.,]' ? m : `\\${m}`))}(?![\\d.,])`,
  );
  try {
    if (enCifra.test(texto)) return n;
  } catch {
    // Un número que no produce una expresión válida no se da por bueno: se cae al lado seguro.
  }

  // (b) En palabra, y sólo palabra COMPLETA: «seis» no se encuentra dentro de «seiscientos».
  for (const [palabra, valor] of Object.entries(NUMEROS_EN_PALABRA)) {
    if (valor !== n) continue;
    if (new RegExp(`(?<![a-z])${palabra}(?![a-z])`).test(texto)) return n;
  }

  // (c) SCRUM-1682 · «dos horas y media», «dos metros y medio»: el número, su cosa, y el medio detrás.
  const t = trozos(dictado);
  for (let i = 0; i + 3 < t.length; i++) {
    if (numeroEn(t, i) === n - 0.5 && t[i + 2] === 'y' && esMedio(t[i + 3])) return n;
  }

  return undefined;
}

// ─────────────────────────────────────────────────────────────────────────────────────────
// SCRUM-1682 · LO QUE SE DICE CON PALABRAS: «una llave» y «dos horas y media»
// ─────────────────────────────────────────────────────────────────────────────────────────

/** El dictado en números, palabras y signos. Los signos se quedan: «dos horas. Y media llave» no es 2,5. */
function trozos(texto: string): string[] {
  return normalizar(texto).match(/\d+(?:[.,]\d+)?|[a-z]+|[.,;:]/g) ?? [];
}

const esUno = (t: string | undefined): boolean => t === 'un' || t === 'una';
const esMedio = (t: string | undefined): boolean => t === 'medio' || t === 'media';

/** El valor de un trozo suelto. `undefined` si no es un número. */
function valorDe(t: string | undefined): number | undefined {
  if (t === undefined) return undefined;
  if (esUno(t)) return 1;
  if (Object.prototype.hasOwnProperty.call(NUMEROS_EN_PALABRA, t)) return NUMEROS_EN_PALABRA[t];
  const n = Number(t.replace(',', '.'));
  return Number.isFinite(n) ? n : undefined;
}

/** El número que empieza en `i`. La cola de uno compuesto («treinta y CINCO») no es un número. */
function numeroEn(t: string[], i: number): number | undefined {
  if (t[i - 1] === 'y' && valorDe(t[i - 2]) !== undefined) return undefined;
  return valorDe(t[i]);
}

/** Detrás de «un/una» no nombran UNA cosa: son relleno, o dicen otra cantidad. */
const NO_ES_COSA = new Set([
  'de', 'del', 'que', 'y', 'vez', 'poco', 'par', 'docena', 'decena', 'centenar', 'media', 'medio',
]);

/**
 * ¿Dice el dictado «un/una» de la cosa de ESTA línea? («un/una + cosa = 1», Javier, c.21894.)
 *
 * La cosa es la CABEZA de la descripción, no cualquiera de sus palabras: con «canaleta de cable» y «un
 * cable» en el dictado, la canaleta no lleva un 1. En mano de obra vale también lo que sigue a «de»
 * («Cambio de la llave»), porque ahí la cabeza es la acción.
 */
function dicenUnoDe(descripcion: string, bloque: BloqueParte | null, dictado: string): boolean {
  const palabras = trozos(descripcion).filter((p) => !esUno(p));
  const cabezas = [palabras[0]];
  if (bloque === 'mano_obra' && (palabras[1] === 'de' || palabras[1] === 'del')) {
    cabezas.push(palabras[2] === 'la' || palabras[2] === 'el' ? palabras[3] : palabras[2]);
  }
  const t = trozos(dictado);
  for (let i = 0; i + 1 < t.length; i++) {
    if (!esUno(t[i]) || numeroEn(t, i) === undefined) continue;
    const cosa = t[i + 1];
    if (NO_ES_COSA.has(cosa)) continue;
    if (!cabezas.includes(cosa)) continue;
    return true;
  }
  return false;
}

const esHora = (t: string | undefined): boolean => t === 'hora' || t === 'horas' || t === 'h';
const esMinuto = (t: string | undefined): boolean => t === 'minuto' || t === 'minutos' || t === 'min';

/** Lo que va delante de unas horas que NO son lo que se ha tardado («a las dos horas», «cada dos horas»). */
const ANTES_NO_ES_TIEMPO = new Set(['las', 'cada', 'hace']);
/** Y detrás de «de»: el desplazamiento tiene su casilla propia, y lo demás no es trabajo. */
const DESPUES_NO_ES_TRABAJO = new Set([
  'desplazamiento', 'viaje', 'camino', 'carretera', 'coche', 'ida', 'espera', 'garantia', 'autonomia',
]);

/**
 * Los minutos de trabajo que dice el dictado, o `undefined`.
 *
 * 🔴 Sólo si se dice UN tiempo. Con dos («dos horas en el baño y tres en la cocina») no se sabe si se
 * suman, se solapan o son de dos personas: elegir sería inventárselo, y las líneas se quedan como vengan.
 */
function minutosDeTrabajoDichos(dictado: string): number | undefined {
  const t = trozos(dictado);
  const dichos: number[] = [];
  for (let i = 0; i < t.length; i++) {
    if (!esHora(t[i])) continue;
    let desde = i - 1;
    let horas = numeroEn(t, desde);
    let fin = i + 1;
    if (horas === undefined) {
      // «hora y media», sin número delante. Con algo ilegible delante («treinta y cinco») no se adivina.
      if (valorDe(t[i - 1]) !== undefined || t[i] !== 'hora' || t[fin] !== 'y' || !esMedio(t[fin + 1])) {
        if (valorDe(t[i - 1]) !== undefined) return undefined;
        continue;
      }
      horas = 1;
      desde = i;
    }
    let minutos = horas * 60;
    const conY = t[fin] === 'y' ? fin + 1 : fin;
    if (t[fin] === 'y' && esMedio(t[conY])) { minutos += 30; fin = conY + 1; }
    else if (t[fin] === 'y' && t[conY] === 'cuarto') { minutos += 15; fin = conY + 1; }
    else if (valorDe(t[conY]) !== undefined && esMinuto(t[conY + 1])) {
      minutos += valorDe(t[conY]) as number;
      fin = conY + 2;
    }
    if (ANTES_NO_ES_TIEMPO.has(t[desde - 1])) continue;
    if (t[fin] === 'de' && DESPUES_NO_ES_TRABAJO.has(t[fin + 1])) continue;
    dichos.push(Math.round(minutos));
  }
  if (dichos.some((m) => m <= 0 || m >= 24 * 60)) return undefined;
  return dichos.length === 1 ? dichos[0] : undefined;
}

/** Las palabras con las que se nombra el tiempo y nada más. Una sola de fuera («limpieza») es trabajo. */
const SOLO_TIEMPO = new Set([
  'hora', 'horas', 'h', 'minuto', 'minutos', 'min', 'tiempo', 'trabajo', 'trabajadas', 'trabajado', 'mano',
  'obra', 'de', 'en', 'la', 'y', 'cuarto', 'total',
]);

/** ¿Esta línea sólo repite las horas dichas? «Horas de trabajo», o «Mano de obra» con esas mismas horas. */
function esLineaDeHoras(descripcion: string, unds: number, minutos: number): boolean {
  const palabras = trozos(descripcion);
  if (!palabras.every((p) => SOLO_TIEMPO.has(p) || valorDe(p) !== undefined || p === ',' || p === '.')) return false;
  return palabras.some((p) => esHora(p) || p === 'tiempo') || unds * 60 === minutos;
}

// ─────────────────────────────────────────────────────────────────────────────────────────
// ② EL SANEADO
// ─────────────────────────────────────────────────────────────────────────────────────────

/**
 * SCRUM-725 · UN DATO QUE EL TEXTO NO DICE, TAMPOCO APARECE EN LA DESCRIPCIÓN.
 *
 * ── EL HUECO, MEDIDO EL 4-sep-2026 ──────────────────────────────────────────────────────
 * `cantidadRespaldadaPorElTexto` cerró las CANTIDADES. La `descripcion` seguía pasando
 * **verbatim, sin comprobar nada**. Medido contra el mecanismo de entonces:
 *
 *     dictado: «reviso la central»
 *     salida:  «Revision de central Honeywell Galaxy G3-144»   ← marca, gama Y modelo, inventados
 *
 * El prompt ya lo prohibía (*«NUNCA completes marcas, modelos ni referencias»*), y por eso el
 * hueco es de la familia cara: **una prohibición sin mecanismo**. Un prompt no es un guard —
 * es una petición, y el modelo la incumple sin avisar.
 *
 * 🔒 Y aquí no acaba en una pantalla fea: la empresa es de SEGURIDAD. Ese `G3-144` es el modelo
 * de la central de alarma del cliente, escrito en un documento que el cliente FIRMA y que después
 * se factura. Un dato inventado en un parte es un dato facturado.
 *
 * ── QUÉ SE EXIGE, Y POR QUÉ NO SE EXIGE MÁS ─────────────────────────────────────────────
 * La tentación es pedir que TODA palabra esté en el dictado. Eso mataría la función: redactar es
 * exactamente cambiar «cambie los detectores» por «Cambio de detectores», y un token a token
 * declararía inventada cada conjugación. El listón se pone donde está el daño:
 *
 *   · **cualquier token con un DÍGITO** — `G3-144`, `20`, `2N`. Ahí viven modelos y medidas.
 *   · **cualquier token en Mayúscula que no abra la frase** — `Honeywell`, `Galaxy`. Ahí viven
 *     las marcas. El primer token se exime porque una frase redactada empieza en mayúscula
 *     SIEMPRE, y exigirlo daría un falso positivo en cada línea.
 *
 * Lo demás —minúsculas— es libre: es la redacción que se ha pedido.
 *
 * ── EL COTEJO ES POR RAÍZ, NO POR IGUALDAD ──────────────────────────────────────────────
 * `reviso` → `Revisión` es la misma palabra y el cotejo exacto la daría por inventada. Se compara
 * la RAÍZ (los primeros caracteres, sin tildes ni mayúsculas), que es lo que sobrevive a la
 * conjugación y al plural. Un cotejo exacto habría convertido el arreglo en un generador de
 * falsos positivos, y un guard ruidoso acaba apagado.
 */
const RAIZ_MINIMA = 4;

/** Sin tildes, en minúsculas — para comparar palabras, no grafías. */
function plana(s: string): string {
  return s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
}

/**
 * ¿Está esta palabra en el dictado? Por raíz, no por igualdad.
 *
 * Las palabras cortas (menos de `RAIZ_MINIMA`) se comparan enteras: de `2N` no se puede sacar una
 * raíz sin quedarse con nada, y truncar convertiría cualquier token corto en «respaldado».
 */
function respaldadaPorElTexto(palabra: string, dictado: string): boolean {
  const p = plana(palabra);
  if (!p) return true;
  const palabrasDelDictado = plana(dictado).split(/[^\p{L}\p{N}]+/u).filter(Boolean);
  if (p.length < RAIZ_MINIMA) return palabrasDelDictado.includes(p);
  const raiz = p.slice(0, RAIZ_MINIMA);
  return palabrasDelDictado.some((d) => d.startsWith(raiz) || p.startsWith(d.slice(0, RAIZ_MINIMA)));
}

/**
 * Los tokens de una descripción que el dictado NO respalda: números, referencias y marcas.
 *
 * Devuelve la LISTA, no un booleano, porque lo que hay que poder decir es CUÁL sobra. «Esta línea
 * lleva algo inventado» no es accionable; «lleva `Honeywell`» sí.
 */
function datosNoRespaldados(descripcion: string, dictado: string): string[] {
  const tokens = String(descripcion ?? '').split(/\s+/).filter(Boolean);
  const fuera: string[] = [];
  tokens.forEach((token, i) => {
    const limpio = token.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, '');
    if (!limpio) return;
    const llevaDigito = /\p{N}/u.test(limpio);
    // La primera palabra se exime de la regla de mayúscula, no de la del dígito: una frase
    // redactada empieza en mayúscula siempre, pero no empieza con un modelo por casualidad.
    const marcaProbable = i > 0 && /^\p{Lu}/u.test(limpio) && !llevaDigito;
    if (!llevaDigito && !marcaProbable) return;
    if (!respaldadaPorElTexto(limpio, dictado)) fuera.push(limpio);
  });
  return [...new Set(fuera)];
}

const BLOQUES: Record<string, BloqueParte> = {
  mano_obra: 'mano_obra', manoobra: 'mano_obra', mano: 'mano_obra', obra: 'mano_obra',
  trabajo: 'mano_obra', horas: 'mano_obra',
  materiales: 'materiales', material: 'materiales', piezas: 'materiales', pieza: 'materiales',
};

/** El bloque que dijo el modelo, o `null` si no es ninguno de los dos cerrados. No se adivina. */
function bloqueLegible(bruto: unknown): BloqueParte | null {
  const clave = normalizar(String(bruto ?? '')).replace(/[\s.-]/g, '');
  return BLOQUES[clave] ?? BLOQUES[clave.replace(/_/g, '')] ?? null;
}

/**
 * Convierte lo que devolvió el modelo en las dos listas propuestas.
 *
 * Recibe el `dictado` ORIGINAL porque sin él no se puede comprobar nada: es contra ese texto contra
 * el que se valida cada cantidad. Una versión que sólo mirase la respuesta del modelo estaría
 * confiando en el prompt, que es exactamente lo que este fichero no hace.
 */
export function sanearDictadoDelParte(crudo: unknown, dictado: string): PropuestaDelDictado {
  const vacio: PropuestaDelDictado = {
    mano_obra: [], materiales: [], sinBloque: [], cantidadesRetiradas: [], datosRetirados: [],
    vacia: true, motivo: 'dictado_vacio',
  };

  if (String(dictado ?? '').trim() === '') return vacio;
  if (!Array.isArray(crudo)) return { ...vacio, motivo: 'sin_lineas_reconocidas' };

  const salida: PropuestaDelDictado = {
    mano_obra: [], materiales: [], sinBloque: [], cantidadesRetiradas: [], datosRetirados: [],
    vacia: false, motivo: null,
  };

  // SCRUM-1682 · las horas dichas van al tiempo del parte, no a una línea (Javier, c.21938).
  const minutos = minutosDeTrabajoDichos(dictado);
  if (minutos !== undefined) salida.minutosDichos = minutos;

  for (const bruto of crudo as any[]) {
    const l = bruto as any;
    const descripcion = String(l?.descripcion ?? l?.concepto ?? l?.concept ?? '').trim();
    if (!descripcion) continue; // una línea sin descripción no dice qué se hizo

    const propuestaCruda = Number(l?.unds ?? l?.cantidad ?? l?.qty);
    if (minutos !== undefined && esLineaDeHoras(descripcion, propuestaCruda, minutos)) continue;

    const bloque = bloqueLegible(l?.bloque);
    let unds = cantidadRespaldadaPorElTexto(l?.unds ?? l?.cantidad ?? l?.qty, dictado);
    // SCRUM-1682 · «una llave» es 1, lo haya puesto el modelo o se lo haya callado (no es determinista).
    // Si propuso OTRO número, no se le cambia por un 1: se retira abajo, como siempre.
    const calladaOUno = !(propuestaCruda > 0) || propuestaCruda === 1;
    if (unds === undefined && calladaOUno && dicenUnoDe(descripcion, bloque, dictado)) unds = 1;

    // Si el modelo propuso una cantidad utilizable y el texto NO la respalda, se retira — y se
    // dice cuál era. Retirarla en silencio dejaría al técnico sin saber que hubo un número.
    if (unds === undefined && Number.isFinite(propuestaCruda) && propuestaCruda > 0) {
      salida.cantidadesRetiradas.push({ descripcion, propuesta: propuestaCruda });
    }

    // SCRUM-725 · lo mismo que con la cantidad, pero para lo que va DENTRO de la descripción.
    const sobran = datosNoRespaldados(descripcion, dictado);
    if (sobran.length) salida.datosRetirados.push({ descripcion, tokens: sobran });

    const linea: LineaPropuesta = unds === undefined ? { descripcion } : { descripcion, unds };
    if (bloque === 'mano_obra') salida.mano_obra.push(linea);
    else if (bloque === 'materiales') salida.materiales.push(linea);
    else salida.sinBloque.push(linea);
  }

  const cuantas = salida.mano_obra.length + salida.materiales.length + salida.sinBloque.length;
  if (cuantas === 0 && minutos === undefined) return { ...salida, vacia: true, motivo: 'sin_lineas_reconocidas' };
  return salida;
}

// ─────────────────────────────────────────────────────────────────────────────────────────
// ③ LA PUERTA: NADA PASA AL PARTE SIN QUE EL TÉCNICO LO CONFIRME
// ─────────────────────────────────────────────────────────────────────────────────────────

/**
 * 🔴 Una propuesta NO es una línea del parte, y esta función es el único paso entre las dos.
 *
 * Exige la cantidad CONFIRMADA por el técnico y **lanza** si no la hay, nombrando la línea. No es
 * una comprobación de más: sin ella, una `LineaPropuesta` sin `unds` se colaría como `LineaParte`
 * con `unds` a `undefined`, y lo que se firma acabaría llevando una cantidad que nadie puso.
 *
 * Lanza en vez de devolver un resultado ignorable por lo mismo que `contenidoCanonicoParte` lanza
 * ante una versión desconocida: lo que no se puede decidir bien no se decide a medias.
 */
export function aLineaDelParte(
  bloque: BloqueParte,
  propuesta: LineaPropuesta,
  undsConfirmadas: unknown,
): LineaParte {
  const n = Number(undsConfirmadas);
  if (!Number.isFinite(n) || n <= 0) {
    throw new Error(
      `parteDictado: «${propuesta.descripcion}» no lleva cantidad confirmada por el técnico. ` +
      'Lo que propone el dictado se PROPONE: una cantidad que nadie ha confirmado no entra en un ' +
      'parte que se firma y se factura.',
    );
  }
  return { bloque, unds: n, descripcion: propuesta.descripcion };
}

// ─────────────────────────────────────────────────────────────────────────────────────────
// ④ LA INSTRUCCIÓN PARA EL MODELO — PROPUESTA, PENDIENTE DEL FUNDADOR (regla 30)
// ─────────────────────────────────────────────────────────────────────────────────────────

/**
 * ✅ APROBADO por el fundador el 2-sep-2026 (regla 30), con la línea de «no completes marcas».
 *
 * 🔴 Y nada del mecanismo depende de estas palabras: si este prompt desapareciera o el modelo lo
 * ignorase, `sanearDictadoDelParte` seguiría retirando toda cantidad que el dictado no respalde.
 * Por eso se pide «null» y no «1»: es coherente con el mecanismo, no su sustituto.
 *
 * ═══════════════════════════════════════════════════════════════════════════════════════════
 * 🔴 LAS DOS MITADES NO ESTÁN PROTEGIDAS IGUAL, Y HAY QUE SABERLO ANTES DE LEER ESTE PROMPT
 *
 * Este texto prohíbe inventar trabajos y prohíbe inventar cantidades. Lo que NO prohibía —y por eso
 * se le añade una línea— es **COMPLETAR**: el técnico dice «dos cámaras» y el modelo devuelve «dos
 * cámaras minidomo Uniview», porque en un dictado de obra esas marcas aparecen. No es inventar de
 * cero, es **ENRIQUECER**, y acaba igual en una factura a un instituto público.
 *
 *     LA CANTIDAD    está protegida por MECANISMO: tiene que aparecer en el texto dictado
 *                    (`cantidadRespaldadaPorElTexto`), y da igual lo que devuelva el modelo.
 *
 *     LA DESCRIPCIÓN NO puede estarlo, y no es un descuido: **reformular es justo lo que se le
 *                    pide al modelo**. Un mecanismo que exigiera que cada palabra apareciera en el
 *                    dictado prohibiría lo que el modelo viene a hacer. Lo que la protege es que
 *                    **EL TÉCNICO CONFIRMA**, y nada más.
 *
 * ⚠️ Por eso la línea nueva de aquí abajo **es un consejo, no un mecanismo**. Una regla escrita
 * dentro de un prompt se cumple mientras el modelo quiera: no la lea nadie como una garantía.
 * ═══════════════════════════════════════════════════════════════════════════════════════════
 */
export const PROMPT_PARTE_APROBADO = `Eres un asistente para técnicos de instalaciones y \
mantenimiento en España. Recibes lo que el técnico ha DICTADO en obra con el teclado de su móvil.

Tu tarea: ordenar ese texto en las líneas de un PARTE DE TRABAJO, en DOS bloques separados.

Reglas:
- bloque: "mano_obra" (lo que se hizo: horas, desplazamientos, trabajo) o "materiales" (lo que se
  puso: aparatos, cable, piezas). Si no lo tienes claro, omite el campo; NO lo adivines.
- descripcion: lo que se hizo o se puso, específico y en su orden.
- unds: SOLO si el técnico la dice. Si no la dice, devuelve null. NUNCA pongas 1 por defecto.
- NUNCA añadas trabajos que no se hayan mencionado.
- NUNCA completes marcas, modelos ni referencias que el técnico no haya dicho. Si dijo «cámara», es «cámara».
- NO devuelvas precios ni IVA. El técnico no los conoce y no le corresponden.

El texto viene de voz: puede llegar sin puntuación, con muletillas (eh, mira, apúntame, o sea) y
con marcas mal escritas. Ignora las muletillas: NUNCA las conviertas en descripciones.

Formato — SOLO el JSON array, sin texto alrededor:
[{"bloque":"mano_obra|materiales","descripcion":"string","unds":number|null}]`;
