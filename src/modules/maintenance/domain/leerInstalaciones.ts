// src/modules/maintenance/domain/leerInstalaciones.ts — SCRUM-2198m
//
// Qué es cada columna de un Excel de INSTALACIONES DE ALARMA y cómo se lee una fila. No mira la base: con qué cliente
// casa y qué existe ya lo dice `importarInstalaciones.ts`. El fichero, los títulos y el reparto de filas los llevan
// las piezas comunes de los importadores (`importadorCatalogo/motor.ts` y `peticion.ts`).
//
// Lo que no se entiende no se adivina: el dato se queda fuera y la duda lleva la celda tal como venía. Son CÓDIGOS.
import { diaExiste } from '../../../core/zonaDelMerchant';
import { sinTildes } from '../../../core/texto/sinTildes';
import { nifDe } from '../../system/domain/importadorClientes/motor';
import { normalizarCabecera } from '../../system/domain/importarClientes.service';
import type { Duda, Ficha } from '../../system/domain/importadorCatalogo/motor';
import type { OpcionesDeTarifa } from '../../system/domain/importadorCatalogo/productos';
import { lectorDeCuotas, TITULOS_DE_CUOTA, type CuotaLeida } from './leerCuotaDelExcel'; // SCRUM-2198ap

const ROLES = [
  'cliente', 'nif', 'sitio', 'direccion', 'cp', 'ciudad', 'nombre', 'referencia', 'contrato', 'marca', 'modelo', 'serie',
  'instalada', 'ultima', 'proxima', 'periodicidad', 'detectores',
  'cuota', 'cuota_conexion', 'iva', 'cada_factura', 'facturado_hasta', 'bateria', // SCRUM-2198ap
] as const;
export type RolInstalacion = (typeof ROLES)[number];

export type AparatoLeido = { type: string; name: string };
export type InstalacionLeida = {
  cliente: string; nif: string | null; sitio: string; direccion: string; cp: string; ciudad: string; nombre: string;
  referencia: string | null; contrato: string | null; marca: string | null; modelo: string | null; serie: string | null;
  instalada: string | null; ultima: string | null; proxima: string | null; meses: number | null;
  /** Había algo escrito y no se entendió: con otra respuesta en su lugar se contradiría al fichero. */
  sinLeer: { proxima: boolean; periodicidad: boolean };
  detectores: AparatoLeido[];
  /** SCRUM-2198ap · `null` si el Excel no trae ningún importe. */
  cuota: CuotaLeida | null;
};

export const TEXTO_MAX = 200; // el de la ficha del equipo (`equipoCreateSchema`)
const COPIAS_MAX = 100;

// ── Fechas ───────────────────────────────────────────────────────────────────────────────────────────

const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
const CON_BARRAS = /^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4}|\d{2})$/;
const CON_LETRAS = /^(\d{1,2})(?: de |[-/. ])([a-z]{3,10})\.?(?: de | del |[-/. ])(\d{4}|\d{2})$/;
const DIA_MS = 24 * 60 * 60 * 1000;
const dos = (n: number) => String(n).padStart(2, '0');
const enAnio = (a: string) => (a.length === 4 ? Number(a) : Number(a) + (Number(a) >= 70 ? 1900 : 2000));
/** La hora de detrás («15/03/2026 0:00:00», «2026-03-15T00:00») no dice nada de un día. */
const sinHora = (v: string) => v.trim().split(/\D(?=\d{1,2}:\d{2})/)[0];

/** ¿Hay en la columna una fecha que solo puede ser mes/día («12/25/2025»)? Entonces «03/04/2026» puede ser las dos cosas. */
const vieneMesDia = (columna: readonly string[]) => columna.some((v) => {
  const m = CON_BARRAS.exec(sinHora(v));
  return m !== null && Number(m[1]) <= 12 && Number(m[2]) > 12;
});

/** Una fecha a la española, de Excel (también su número de días) o AAAA-MM-DD. Entre 1970 y 2099. */
function leerFecha(celda: string, mesDia: boolean): { dia: string } | { motivo: 'fecha_no_se_entiende' | 'fecha_dudosa' } {
  const v = sinHora(celda);
  const vale = (dia: string) => (/^(19[7-9]\d|20\d{2})-/.test(dia) && diaExiste(dia) ? { dia } : { motivo: 'fecha_no_se_entiende' as const });
  if (/^\d{4}-\d{2}-\d{2}$/.test(v)) return vale(v);
  // El número de Excel: días desde el 30-dic-1899. Cinco cifras son de 1927 a 2173; `vale` recorta.
  if (/^\d{5}(\.\d+)?$/.test(v)) return vale(new Date(Date.UTC(1899, 11, 30) + Math.floor(Number(v)) * DIA_MS).toISOString().slice(0, 10));
  const barras = CON_BARRAS.exec(v);
  if (barras) {
    const [, d, m, a] = barras;
    if (mesDia && Number(d) <= 12 && Number(m) <= 12 && Number(d) !== Number(m)) return { motivo: 'fecha_dudosa' };
    return vale(`${enAnio(a)}-${dos(Number(m))}-${dos(Number(d))}`);
  }
  const letras = CON_LETRAS.exec(sinTildes(v));
  const mes = letras ? MESES.findIndex((n) => n.startsWith(letras[2])) + 1 : 0;
  return letras && mes > 0 ? vale(`${enAnio(letras[3])}-${dos(mes)}-${dos(Number(letras[1]))}`) : { motivo: 'fecha_no_se_entiende' };
}

// ── Cada cuánto ──────────────────────────────────────────────────────────────────────────────────────

const PERIODOS: Readonly<Record<string, number>> = {
  mensual: 1, bimestral: 2, trimestral: 3, cuatrimestral: 4, semestral: 6, anual: 12, bienal: 24, cadames: 1, cadaano: 12,
};
const EN_MESES = ['mes', 'meses', 'm', 'cadames', 'cadameses'];
const EN_ANIOS = ['ano', 'anos', 'cadaano', 'cadaanos'];
const AL_ANIO = ['alano', 'porano', 'vezalano', 'vecesalano', 'vecesporano', 'visitaalano', 'visitasalano', 'revisionalano', 'revisionesalano'];

/** Cada cuántos meses. Un «4» a secas puede ser cada 4 meses o 4 veces al año: si el título no lo dice, se pregunta. */
function leerPeriodicidad(celda: string, titulo: string): { meses: number } | { motivo: 'periodicidad_no_se_entiende' | 'periodicidad_dudosa' } {
  const v = normalizarCabecera(celda);
  const vale = (meses: number) => (Number.isInteger(meses) && meses >= 1 && meses <= 60 ? { meses } : { motivo: 'periodicidad_no_se_entiende' as const });
  if (Object.hasOwn(PERIODOS, v)) return vale(PERIODOS[v]);
  const n = Number(v.replace(/\D/g, '')), unidad = v.replace(/\d/g, '');
  if (AL_ANIO.includes(unidad) || (unidad === 'ano' && celda.includes('/'))) return vale(12 / n);
  if (EN_ANIOS.includes(unidad)) return vale(n * 12);
  if (EN_MESES.includes(unidad)) return vale(n);
  if (unidad !== '') return { motivo: 'periodicidad_no_se_entiende' };
  if (titulo.endsWith('alano')) return vale(12 / n);
  return !titulo.includes('mes') && [1, 2, 4].includes(n) ? { motivo: 'periodicidad_dudosa' } : vale(n);
}

// ── Detectores ───────────────────────────────────────────────────────────────────────────────────────

/** Los tipos que ofrece la pantalla (SCRUM-2198i); lo que no empieza por ninguno es un detector. */
const TIPOS_DE_APARATO = ['Sirena', 'Teclado', 'Central', 'Contacto de puerta', 'Pulsador de atraco', 'Detector'];
const aparato = (name: string): AparatoLeido =>
  ({ type: TIPOS_DE_APARATO.find((t) => normalizarCabecera(name).startsWith(normalizarCabecera(t))) ?? 'Detector', name });

/**
 * «PIR entrada; PIR pasillo; Sirena». «3 PIR» son tres y se numeran, y se dice. Un número a secas («12») no dice cuáles
 * son: no se crean doce aparatos sin nombre.
 */
function leerDetectores(celda: string, dudas: Duda[]): AparatoLeido[] {
  const roles: RolInstalacion[] = ['detectores'];
  return celda.split(/[;,|\n]|\s[+/]\s/).map((t) => t.trim()).filter((t) => !estaVacia(t)).flatMap((trozo) => {
    if (/^\d+$/.test(trozo)) { if (trozo !== '0') dudas.push({ motivo: 'detectores_solo_numero', valor: trozo, roles }); return []; }
    if (trozo.length > TEXTO_MAX) { dudas.push({ motivo: 'texto_demasiado_largo', valor: trozo.slice(0, TEXTO_MAX), roles }); return []; }
    const m = /^(\d{1,3})(\s*)(\p{L}.*)$/u.exec(trozo); // «3 PIR» o «3x PIR»; «2ª planta» no es una cantidad
    const conX = m !== null && m[3].toLowerCase().startsWith('x ');
    const cuantos = m && (conX || m[2] !== '') ? Number(m[1]) : 0;
    if (!m || cuantos === 0) return [aparato(trozo)];
    const que = conX ? m[3].slice(2).trim() : m[3];
    if (cuantos === 1) return [aparato(que)];
    if (cuantos > COPIAS_MAX) { dudas.push({ motivo: 'demasiados_detectores', valor: trozo, roles }); return []; }
    dudas.push({ motivo: 'detectores_numerados', valor: trozo, roles });
    return Array.from({ length: cuantos }, (_, i) => aparato(`${que} ${i + 1}`));
  });
}

// ── La ficha ─────────────────────────────────────────────────────────────────────────────────────────

/** Lo que la gente escribe para decir «nada». Con «s/n» como número de serie, dos alarmas distintas parecerían la misma. */
const NADA = ['n/a', 's/n', 'sn', 'no consta', 'ninguno', 'ninguna', 'sin datos'];
const estaVacia = (v: string) => !/[\p{L}\p{N}]/u.test(v) || NADA.includes(v.toLowerCase());

const FECHA_DE = (cual: string) => ['revision', 'rev', 'mantenimiento', 'mantto', 'visita'].flatMap((q) =>
  [cual, `${cual.slice(0, -1)}o`].flatMap((c) => [`${c}${q}`, `fecha${c}${q}`, `fechade${c}${q}`, `fechadela${c}${q}`, `fechadel${c}${q}`]));

/** `decimal`: solo para los importes de la cuota, si la persona aclara «1.250». */
export function fichaDeInstalaciones({ decimal }: Pick<OpcionesDeTarifa, 'decimal'> = { decimal: null }): Ficha<RolInstalacion, InstalacionLeida> {
  return {
    roles: ROLES,
    titulos: {
      cliente: ['cliente', 'nombrecliente', 'nombredelcliente', 'razonsocial', 'titular', 'nombrefiscal', 'empresa'],
      nif: ['nif', 'cif', 'nifcif', 'cifnif', 'dni', 'nie', 'cifcliente', 'nifcliente', 'cifdelcliente', 'nifdelcliente'],
      sitio: ['sitio', 'local', 'centro', 'sede', 'tienda', 'delegacion', 'centrodetrabajo', 'nombredelsitio'],
      direccion: ['direccion', 'direccioninstalacion', 'direcciondelainstalacion', 'domicilio', 'domicilioinstalacion', 'calle', 'ubicacion', 'emplazamiento'],
      cp: ['cp', 'codigopostal', 'cpostal'],
      ciudad: ['ciudad', 'poblacion', 'localidad', 'municipio'],
      nombre: ['instalacion', 'nombreinstalacion', 'nombredelainstalacion', 'alarma', 'nombrealarma', 'nombredelaalarma', 'sistema', 'equipo'],
      referencia: ['referencia', 'ref', 'refinstalacion', 'referenciainstalacion', 'codigoinstalacion', 'idinstalacion', 'nabonado', 'numabonado',
        'numeroabonado', 'numerodeabonado', 'ndeabonado', 'codigoabonado', 'codigodeabonado', 'codabonado'],
      contrato: ['contrato', 'ncontrato', 'numcontrato', 'nocontrato', 'numerocontrato', 'numerodecontrato', 'ndecontrato', 'refcontrato', 'codigocontrato'],
      marca: ['marca', 'fabricante', 'marcacentral', 'marcadelacentral'],
      modelo: ['modelo', 'modelocentral', 'modelodelacentral', 'central'],
      serie: ['serie', 'nserie', 'numserie', 'noserie', 'numeroserie', 'numerodeserie', 'ndeserie', 'sn', 'serialnumber'],
      instalada: ['fechainstalacion', 'fechadeinstalacion', 'fechadelainstalacion', 'fechainst', 'instaladael', 'fechamontaje', 'fechademontaje', 'puestaenmarcha'],
      ultima: FECHA_DE('ultima'),
      proxima: [...FECHA_DE('proxima'), 'siguienterevision', 'vencimiento', 'proximovencimiento', 'fechavencimiento'],
      periodicidad: ['periodicidad', 'periodicidadmeses', 'periodicidadenmeses', 'frecuencia', 'frecuenciameses', 'frecuenciaenmeses', 'meses',
        'cadacuantosmeses', 'cadacuanto', 'mesesentrerevisiones', 'tiporevision', 'tipoderevision', 'revisionesalano', 'visitasalano', 'vecesalano'],
      detectores: ['detectores', 'detector', 'elementos', 'elemento', 'dispositivos', 'dispositivo', 'sensores', 'zonas', 'aparatos'],
      ...TITULOS_DE_CUOTA,
    },
    // «Nombre» puede ser el del cliente o el de la alarma; «Revisión», la última o la próxima. Lo dice la persona.
    preguntas: new Map([
      ['nombre', 'nombre_de_quien'],
      ...['revision', 'fecharevision', 'fechaderevision', 'mantenimiento', 'fechamantenimiento'].map((t) => [t, 'ultima_o_proxima'] as const),
    ]),
    comprobables: { nif: (v) => nifDe(v) !== null },
    ajustar: (roles) => roles,
    basta: (roles) => roles.includes('cliente') || roles.includes('nif'),
    claves: (d) => [JSON.stringify(d)], // solo la fila calcada; las de una misma instalación se juntan después
    lector: (columna, titulo) => {
      const mesDia = vieneMesDia((['instalada', 'ultima', 'proxima'] as const).flatMap((r) => columna(r)));
      const mesDiaDeLaCuota = mesDia || vieneMesDia(columna('facturado_hasta'));
      const cuotaDe = lectorDeCuotas(columna, titulo, decimal, { vacia: estaVacia, cada: leerPeriodicidad, fecha: (v) => leerFecha(v, mesDiaDeLaCuota) });
      return (cruda) => {
        const dudas: Duda[] = [];
        const celda = (rol: RolInstalacion) => { const v = cruda(rol).replaceAll('\u0000', '').trim(); return estaVacia(v) ? '' : v; };
        const fecha = (rol: 'instalada' | 'ultima' | 'proxima'): string | null => {
          const v = celda(rol);
          if (v === '') return null;
          const r = leerFecha(v, mesDia);
          if ('dia' in r) return r.dia;
          dudas.push({ motivo: r.motivo, valor: v, roles: [rol] });
          return null;
        };
        const nif = nifDe(celda('nif'));
        if (celda('nif') !== '' && nif === null) dudas.push({ motivo: 'nif_no_valido', valor: celda('nif'), roles: ['nif'] });
        if (celda('cliente') === '' && nif === null) return { motivo: 'sin_cliente', dudas, roles: ['cliente', 'nif'] };
        const largas = ROLES.filter((r) => r !== 'detectores' && celda(r).length > TEXTO_MAX);
        if (largas.length > 0) return { motivo: 'texto_demasiado_largo', dudas, roles: largas };
        const cada = celda('periodicidad') === '' ? null : leerPeriodicidad(celda('periodicidad'), titulo('periodicidad'));
        if (cada && 'motivo' in cada) dudas.push({ motivo: cada.motivo, valor: celda('periodicidad'), roles: ['periodicidad'] });
        const instalada = fecha('instalada'), ultima = fecha('ultima'), proxima = fecha('proxima');
        return {
          datos: {
            cliente: celda('cliente'), nif, sitio: celda('sitio'), direccion: celda('direccion'), cp: celda('cp'), ciudad: celda('ciudad'),
            nombre: celda('nombre'), referencia: celda('referencia') || null, contrato: celda('contrato') || null,
            marca: celda('marca') || null, modelo: celda('modelo') || null, serie: celda('serie') || null,
            instalada, ultima, proxima, meses: cada && 'meses' in cada ? cada.meses : null,
            sinLeer: { proxima: celda('proxima') !== '' && proxima === null, periodicidad: cada !== null && 'motivo' in cada },
            detectores: leerDetectores(celda('detectores'), dudas),
            cuota: cuotaDe(celda),
          },
          dudas,
        };
      };
    },
  };
}

/** SCRUM-2198as · Cómo se llaman la alarma y el cliente en el Excel, para las filas que no se crean: sin eso solo queda su número. */
export function quienEsCadaFila(filas: readonly (readonly string[])[], columnas: readonly string[]) {
  return (fila: number): { nombre: string; cliente: string } => {
    const de = (...roles: RolInstalacion[]) => roles
      .map((r) => (columnas.includes(r) ? filas[fila - 1]?.[columnas.indexOf(r)] ?? '' : '').replaceAll('\u0000', '').trim()).find((v) => !estaVacia(v))?.slice(0, TEXTO_MAX) ?? '';
    return { nombre: de('nombre', 'sitio', 'direccion'), cliente: de('cliente', 'nif') };
  };
}
