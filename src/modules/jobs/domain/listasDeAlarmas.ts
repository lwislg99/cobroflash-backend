// src/modules/jobs/domain/listasDeAlarmas.ts — SCRUM-2198e
//
// LAS DOS LISTAS DE COMPROBACIÓN DE FÁBRICA PARA ALARMAS (anual y trimestral) Y SU VALIDACIÓN. Módulo puro.
//
// Cada punto dice de dónde sale: `norma` (con su apartado) o `practica` (costumbre del oficio, que la norma NO
// pide). Un punto sin fuente no compila. Los anexos son una guía para que la empresa haga su impreso: por eso
// las listas se copian al comercio y se editan, y aquí nada afirma que con esto se cumpla la norma.
//
// Leído el 26-dic-2026 en el texto consolidado del BOE:
//   · Orden INT/316/2011, art. 5 y anexos II y III, vigentes desde el 18-ago-2011 (BOE-A-2011-3170).
//   · RD 2364/1994, art. 43, vigente desde el 11-mar-2010 (BOE-A-1995-608): los plazos.
//
// ⚠️ Dos «centrales» que no son la misma: «central» es el equipo de la pared (la CIE de la norma) y «central
// receptora» es quien recibe los avisos (la CRA).
import { FOTOS_MAX_POR_PARTE } from './fotosDelParte';

export type AmbitoPunto = 'instalacion' | 'elemento';
/** La forma de `MaintenanceChecklist.items`. Cerrada: ni una clave más. */
export type PuntoDeLista = { id: string; seccion: string; texto: string; ambito: AmbitoPunto };
export type FuentePunto = { tipo: 'norma'; cita: string } | { tipo: 'practica' };
type PuntoDeFabrica = PuntoDeLista & { fuente: FuentePunto };

export type PlantillaDeFabrica = {
  clave: 'alarma_anual' | 'alarma_trimestral';
  nombre: string;
  intervaloMeses: number;
  maximoMeses: number;
  citaDelPlazo: string;
  norma: string;
  /** Última actualización del texto consolidado que se leyó (AAAA-MM-DD). */
  fechaDelTexto: string;
  leidoEl: string;
  puntos: readonly PuntoDeFabrica[];
};

const PRACTICA: FuentePunto = { tipo: 'practica' };
const anexo2 = (apartado: string): FuentePunto => ({ tipo: 'norma', cita: `Orden INT/316/2011, anexo II, «${apartado}»` });
const anexo3 = (apartado: string): FuentePunto => ({ tipo: 'norma', cita: `Orden INT/316/2011, anexo III, «${apartado}»` });

/** Un tramo de lista: la misma sección y la misma fuente para varios puntos de la instalación. */
const tramo = (seccion: string, fuente: FuentePunto, puntos: ReadonlyArray<readonly [id: string, texto: string]>): PuntoDeFabrica[] =>
  puntos.map(([id, texto]) => ({ id, seccion, texto, ambito: 'instalacion', fuente }));
/** El único punto que se repite por cada detector, sirena o teclado. */
const cadaElemento = (fuente: FuentePunto): PuntoDeFabrica =>
  ({ id: 'elemento-probado', seccion: 'Detectores', texto: 'Probado y funciona', ambito: 'elemento', fuente });

const PUNTOS_ANUAL: readonly PuntoDeFabrica[] = [
  ...tramo('Antes de empezar', anexo2('Situación de pruebas'), [
    ['central-en-pruebas', 'La central receptora ha puesto el sistema en pruebas'],
    ['registro-inicial', 'Registro de incidencias sacado (últimos 15 días, si caben)'],
  ]),
  ...tramo('Alimentación', anexo2('Alimentación del sistema'), [
    ['anomalias-alimentacion', 'El registro no muestra fallos de alimentación'],
    ['red-electrica', 'Llega corriente de la red'],
    ['toma-tierra', 'Toma de tierra correcta'],
    ['salidas-con-red', 'Salidas auxiliares con red: unos 13,8 V (±5 %)'],
    ['salidas-sin-red', 'Salidas auxiliares solo con batería: unos 12 V (±5 %)'],
    ['carga-bateria', 'Carga de la batería: unos 13,8 V (±5 %)'],
    ['edad-bateria', 'La batería no pasa de 6 años (si pasa, cámbiala)'],
    ['fallo-red', 'Corte de red de 1 minuto: el fallo y la vuelta salen en el teclado y llegan a la central receptora'],
    ['fallo-bateria', 'Batería quitada 1 minuto: el fallo y la vuelta salen en el teclado y llegan a la central receptora'],
  ]),
  ...tramo('Central', anexo2('CIE o Central'), [
    ['tamper-central', 'El tamper funciona (grados 2 y 3)'],
    ['antidespegue-central', 'El antidespegue funciona, si lo lleva (grado 3)'],
    ['cierre-caja', 'Tornillos, bisagras y cerradura de la caja, bien'],
    ['interior-caja', 'Cables y conexiones por dentro, bien'],
  ]),
  ...tramo('Teclados', { tipo: 'norma', cita: 'Orden INT/316/2011, anexo II, apartado de los teclados (ACE)' }, [
    ['problemas-de-uso', 'Los usuarios no tienen problemas al usarla (pregúntales)'],
    ['teclado', 'Pantalla, teclas, luces y zumbador funcionan'],
    ['tamper-teclado', 'El tamper del teclado funciona (grados 2 y 3)'],
    ['antidespegue-teclado', 'El antidespegue del teclado funciona (grado 3)'],
  ]),
  cadaElemento(anexo2('Detectores y actuadores manuales')),
  ...tramo('Detectores', anexo2('Detectores y actuadores manuales'), [
    ['cobertura', 'Cubren su zona: no los tapan muebles, cajas ni carteles'],
    ['avisos-manuales', 'Pulsadores de atraco y otros avisos manuales funcionan'],
    ['tamper-detectores', 'Tamper de varios detectores, al azar: llega a la central receptora (grados 2 y 3)'],
    ['enmascaramiento', 'Al tapar los volumétricos antienmascaramiento, llega el aviso a la central receptora (grado 3)'],
    ['registro-detectores', 'Las pruebas de los detectores salen en el registro'],
  ]),
  ...tramo('Uso diario', anexo2('Operativa habitual'), [
    ['armado', 'Un usuario la conecta con su código, partición a partición'],
    ['tiempo-salida', 'El tiempo de salida es correcto'],
    ['sirena', 'Con una alarma de robo suenan las sirenas'],
    ['grabador', 'El grabador de vídeo responde a robo y a atraco'],
  ]),
  ...tramo('Comunicaciones', anexo2('Comunicaciones'), [
    ['envio-alarma', 'La alarma llega a tiempo a la central receptora: unos 20 s por línea fija o GSM, casi al momento por IP o GPRS'],
    ['llamada-entrante', 'Responde a una llamada entrante, aunque comparta línea'],
    ['corte-via-principal', 'Con dos vías: al cortar la principal, avisa por la otra en 1 minuto más o menos'],
    ['corte-antena-gsm', 'Con dos vías: al quitar la antena GSM y perder cobertura, avisa por la línea fija'],
    ['alarma-via-secundaria', 'Con dos vías: sin la principal, las alarmas llegan por la otra'],
    ['vias-reconectadas', 'Con dos vías: la principal está conectada otra vez'],
  ]),
  ...tramo('Comunicaciones', anexo2('Contacto bidireccional'), [
    ['acceso-remoto', 'La central receptora entra a distancia por todas las vías y puede manejar el sistema'],
  ]),
  ...tramo('Comunicaciones', anexo3('Funciones automáticas de test'), [
    ['test-automaticos', 'Las señales de test automático salen enviadas en el registro'],
  ]),
  ...tramo('Al terminar', anexo2('Situación de pruebas'), [
    ['senales-recibidas', 'La central receptora confirma que le han llegado todas las señales'],
  ]),
  ...tramo('Al terminar', anexo2('Registro final'), [
    ['registro-final', 'Registro final sacado: están todas las pruebas'],
  ]),
  ...tramo('Al terminar', PRACTICA, [
    ['fuera-de-pruebas', 'La central receptora ha quitado el modo de pruebas'],
  ]),
];

const PUNTOS_TRIMESTRAL: readonly PuntoDeFabrica[] = [
  ...tramo('Antes de empezar', PRACTICA, [
    ['central-en-pruebas', 'La central receptora ha puesto el sistema en pruebas'],
  ]),
  ...tramo('Alimentación', anexo3('Objetivos'), [
    ['red-electrica', 'Llega corriente de la red'],
    ['bateria', 'La batería funciona'],
  ]),
  ...tramo('Alimentación', anexo3('Funciones automáticas de test'), [
    ['aviso-red', 'Un fallo de red llega a la central receptora (puede tardar)'],
    ['aviso-bateria', 'Un fallo de batería llega a la central receptora'],
  ]),
  cadaElemento(anexo3('Objetivos')),
  ...tramo('Detectores', anexo3('Objetivos'), [
    ['avisos-manuales', 'Pulsadores de atraco y otros avisos manuales funcionan'],
    ['sirena', 'Las sirenas suenan'],
  ]),
  ...tramo('Comunicaciones', anexo3('Objetivos'), [
    ['avisos-por-todas-las-vias', 'Los avisos llegan a la central receptora por todas las vías'],
  ]),
  ...tramo('Comunicaciones', anexo3('Funciones automáticas de test'), [
    ['test-automaticos', 'Las señales de test automático salen enviadas en el registro'],
    ['registro-incidencias', 'Registro de incidencias sacado y revisado'],
  ]),
  ...tramo('Usuarios', anexo3('Objetivos'), [
    ['problemas-de-uso', 'Los usuarios no tienen problemas al usarla (pregúntales)'],
  ]),
  ...tramo('Solo si la haces a distancia', anexo3('Alternativa automatizada y bidireccional'), [
    ['distancia-certificada', 'La empresa que la instaló certificó las funciones de test'],
    ['distancia-cada-mes', 'La conexión a distancia se ha probado cada mes, por todas las vías'],
    ['distancia-colaboracion', 'El cliente, por teléfono, ha activado el atraco y los detectores'],
  ]),
  ...tramo('Al terminar', PRACTICA, [
    ['fuera-de-pruebas', 'La central receptora ha quitado el modo de pruebas'],
  ]),
];

const LEIDO = { fechaDelTexto: '2020-09-09', leidoEl: '2026-12-26' } as const;

export const PLANTILLAS_DE_ALARMA: readonly PlantillaDeFabrica[] = [
  {
    clave: 'alarma_anual',
    nombre: 'Revisión anual de alarma',
    intervaloMeses: 12,
    maximoMeses: 14,
    citaDelPlazo: 'RD 2364/1994, art. 43.2',
    norma: 'Orden INT/316/2011, anexo II',
    ...LEIDO,
    puntos: PUNTOS_ANUAL,
  },
  {
    clave: 'alarma_trimestral',
    nombre: 'Revisión trimestral de alarma',
    intervaloMeses: 3,
    maximoMeses: 4,
    citaDelPlazo: 'RD 2364/1994, art. 43.1',
    norma: 'Orden INT/316/2011, anexo III',
    ...LEIDO,
    puntos: PUNTOS_TRIMESTRAL,
  },
];

/** Los puntos de una plantilla con la forma que se guarda (sin la fuente), en una copia que se puede editar. */
export function itemsDeFabrica(plantilla: PlantillaDeFabrica): PuntoDeLista[] {
  return plantilla.puntos.map(({ id, seccion, texto, ambito }) => ({ id, seccion, texto, ambito }));
}

// ── VALIDACIÓN CERRADA ─────────────────────────────────────────────────────────────────────────────
// Devuelve un código y dónde está el fallo, sin frase: qué lee la persona lo decide quien pinta.

export const PUNTOS_MAX = 100;
export const SECCION_MAX = 40;
export const TEXTO_PUNTO_MAX = 160;
const NOTA_MAX = 500;
const PIEZAS_MAX = 100;
const PIEZA_MAX = 160;
const CANTIDAD_MAX = 9999;

export type Validado<T> = { ok: true; valor: T } | { ok: false; error: string; donde: string };
const mal = (error: string, donde: string) => ({ ok: false, error, donde }) as const;

/** Objeto plano con EXACTAMENTE esas claves: ni una de más ni una de menos. */
function conEstasClaves(bruto: unknown, claves: readonly string[]): Record<string, unknown> | null {
  if (typeof bruto !== 'object' || bruto === null || Array.isArray(bruto)) return null;
  const suyas = Object.keys(bruto);
  return suyas.length === claves.length && claves.every((c) => Object.hasOwn(bruto, c)) ? (bruto as Record<string, unknown>) : null;
}
/** Una línea de texto con algo dentro y sin pasar del tope. No se recorta en silencio. */
function linea(bruto: unknown, tope: number): string | null {
  if (typeof bruto !== 'string') return null;
  const t = bruto.replace(/\s+/g, ' ').trim();
  return t !== '' && t.length <= tope ? t : null;
}
const esIdDeFila = (v: unknown): v is number => Number.isSafeInteger(v) && (v as number) > 0;

/** `items` de una lista, de fábrica o editada por el profesional. */
export function validarItems(bruto: unknown): Validado<PuntoDeLista[]> {
  if (!Array.isArray(bruto) || bruto.length === 0 || bruto.length > PUNTOS_MAX) return mal('items_no_validos', 'items');
  const vistos = new Set<string>();
  const valor: PuntoDeLista[] = [];
  for (const [i, b] of bruto.entries()) {
    const donde = `items[${i}]`;
    const o = conEstasClaves(b, ['id', 'seccion', 'texto', 'ambito']);
    if (!o) return mal('forma_no_valida', donde);
    if (typeof o.id !== 'string' || !/^[a-z0-9][a-z0-9-]{0,39}$/.test(o.id)) return mal('id_no_valido', donde);
    if (vistos.has(o.id)) return mal('id_repetido', donde);
    const seccion = linea(o.seccion, SECCION_MAX);
    if (!seccion) return mal('seccion_no_valida', donde);
    const texto = linea(o.texto, TEXTO_PUNTO_MAX);
    if (!texto) return mal('texto_no_valido', donde);
    if (o.ambito !== 'instalacion' && o.ambito !== 'elemento') return mal('ambito_no_valido', donde);
    vistos.add(o.id);
    valor.push({ id: o.id, seccion, texto, ambito: o.ambito });
  }
  return { ok: true, valor };
}

const RESULTADOS_DE_PUNTO = ['bien', 'mal', 'no_aplica'] as const;
export type ResultadoPunto = (typeof RESULTADOS_DE_PUNTO)[number];
/** Dónde se contesta: un punto, y el elemento si se repite por cada uno. `null` = la instalación. */
export type Casilla = { puntoId: string; elementoId: number | null };
export type FotoDePunto = { id: number; sha256: string };
/** `resultado: null` = hay nota o foto pero aún no se ha dicho cómo está: sigue SIN contestar. */
export type RespuestaPunto = Casilla & { resultado: ResultadoPunto | null; nota: string | null; fotos: FotoDePunto[] };
export type PiezaPuesta = { elementoId: number | null; descripcion: string; cantidad: number };
export type ListaContestada = { respuestas: RespuestaPunto[]; piezas: PiezaPuesta[] };

const claveDe = (c: Casilla) => `${c.puntoId}/${c.elementoId ?? ''}`;

/**
 * Todo lo que hay que contestar, en el orden de la lista. Un punto «por elemento» en una instalación sin
 * elementos apuntados se contesta UNA vez para toda ella: si no diera casilla, la lista saldría completa sin que
 * nadie hubiera probado un solo detector.
 */
function casillasDe(items: readonly PuntoDeLista[], elementos: readonly number[]): Casilla[] {
  const ids = [...new Set(elementos)];
  return items.flatMap((p): Casilla[] =>
    p.ambito === 'elemento' && ids.length > 0
      ? ids.map((elementoId) => ({ puntoId: p.id, elementoId }))
      : [{ puntoId: p.id, elementoId: null }]);
}

function validarFotos(bruto: unknown): FotoDePunto[] | null {
  if (!Array.isArray(bruto) || bruto.length > FOTOS_MAX_POR_PARTE) return null;
  const vistas = new Set<number>();
  const fotos: FotoDePunto[] = [];
  for (const b of bruto) {
    const o = conEstasClaves(b, ['id', 'sha256']);
    if (!o || !esIdDeFila(o.id) || vistas.has(o.id)) return null;
    if (typeof o.sha256 !== 'string' || !/^[0-9a-f]{64}$/.test(o.sha256)) return null;
    vistas.add(o.id);
    fotos.push({ id: o.id, sha256: o.sha256 });
  }
  return fotos;
}

/**
 * Lo contestado en una visita, contra SU lista y SUS elementos. Sale en el orden de la lista, venga como venga:
 * dos envíos con lo mismo dan lo mismo. Que las fotos sean de ese parte lo comprueba quien tiene la base.
 */
export function validarContestada(
  bruto: unknown,
  items: readonly PuntoDeLista[],
  elementos: readonly number[],
): Validado<ListaContestada> {
  const o = conEstasClaves(bruto, ['respuestas', 'piezas']);
  if (!o || !Array.isArray(o.respuestas) || !Array.isArray(o.piezas)) return mal('forma_no_valida', 'lista');
  const casillas = casillasDe(items, elementos);
  const validas = new Set(casillas.map(claveDe));
  const porCasilla = new Map<string, RespuestaPunto>();
  for (const [i, b] of o.respuestas.entries()) {
    const donde = `respuestas[${i}]`;
    const r = conEstasClaves(b, ['puntoId', 'elementoId', 'resultado', 'nota', 'fotos']);
    if (!r) return mal('forma_no_valida', donde);
    if (typeof r.puntoId !== 'string' || (r.elementoId !== null && !esIdDeFila(r.elementoId))) return mal('casilla_no_valida', donde);
    const casilla: Casilla = { puntoId: r.puntoId, elementoId: r.elementoId };
    const clave = claveDe(casilla);
    if (!validas.has(clave)) return mal('casilla_no_valida', donde);
    if (porCasilla.has(clave)) return mal('casilla_repetida', donde);
    const resultado = r.resultado as ResultadoPunto | null;
    if (resultado !== null && !RESULTADOS_DE_PUNTO.includes(resultado)) return mal('resultado_no_valido', donde);
    if (r.nota !== null && (typeof r.nota !== 'string' || r.nota.trim().length > NOTA_MAX)) return mal('nota_no_valida', donde);
    const fotos = validarFotos(r.fotos);
    if (!fotos) return mal('fotos_no_validas', donde);
    porCasilla.set(clave, { ...casilla, resultado, nota: r.nota?.trim() || null, fotos });
  }
  if (o.piezas.length > PIEZAS_MAX) return mal('piezas_no_validas', 'piezas');
  const piezas: PiezaPuesta[] = [];
  for (const [i, b] of o.piezas.entries()) {
    const donde = `piezas[${i}]`;
    const p = conEstasClaves(b, ['elementoId', 'descripcion', 'cantidad']);
    if (!p) return mal('forma_no_valida', donde);
    if (p.elementoId !== null && !(esIdDeFila(p.elementoId) && elementos.includes(p.elementoId))) return mal('elemento_no_valido', donde);
    const descripcion = linea(p.descripcion, PIEZA_MAX);
    if (!descripcion) return mal('descripcion_no_valida', donde);
    if (typeof p.cantidad !== 'number' || !(p.cantidad > 0 && p.cantidad <= CANTIDAD_MAX)) return mal('cantidad_no_valida', donde);
    piezas.push({ elementoId: p.elementoId, descripcion, cantidad: p.cantidad });
  }
  return { ok: true, valor: { respuestas: casillas.flatMap((c) => porCasilla.get(claveDe(c)) ?? []), piezas } };
}

/**
 * ¿Cuenta como contestado? «Mal» exige nota: el papel tiene que decir qué falla (SCRUM-2198 c.25086). Sin ella se
 * GUARDA a medias —se marca y se escribe después—, pero el punto sigue pendiente.
 */
const contestado = (r: RespuestaPunto): boolean =>
  RESULTADOS_DE_PUNTO.includes(r.resultado as ResultadoPunto) && (r.resultado !== 'mal' || !!r.nota?.trim());

/** Lo que queda sin contestar. Un «mal» con su nota está contestado: la avería es otra cosa que la revisión. */
export function sinContestar(
  items: readonly PuntoDeLista[],
  elementos: readonly number[],
  respuestas: readonly RespuestaPunto[],
): Casilla[] {
  const hechas = new Set(respuestas.filter(contestado).map(claveDe));
  return casillasDe(items, elementos).filter((c) => !hechas.has(claveDe(c)));
}

/** ¿Está completa? = hay lista y no queda nada sin contestar. No dice que la alarma esté bien. */
export function estaCompleta(
  items: readonly PuntoDeLista[],
  elementos: readonly number[],
  respuestas: readonly RespuestaPunto[],
): boolean {
  return items.length > 0 && sinContestar(items, elementos, respuestas).length === 0;
}
