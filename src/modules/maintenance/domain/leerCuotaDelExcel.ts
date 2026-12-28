// src/modules/maintenance/domain/leerCuotaDelExcel.ts — SCRUM-2198ap
//
// LA CUOTA DE UNA FILA, tal como la dice el Excel de instalaciones: sus importes, su IVA, cada cuánto se factura, hasta cuándo está
// facturada y si lleva la batería. No calcula precios ni mira la base: eso es de `cuotasDelExcel.ts`.
//
// Lo que no se entiende no se adivina: va en `dudas`, con la celda tal como venía, y con una duda esa cuota no se guarda.
import { invalidTipoIva } from '../../../core/validation/fiscalInput';
import { normalizarCabecera } from '../../system/domain/importarClientes.service';
import type { Duda } from '../../system/domain/importadorCatalogo/motor';
import { decimalDeLaColumna, leerImporte, type SignoDecimal } from '../../system/domain/importadorCatalogo/importeEs';
import { sumarMeses } from './agendaRevisiones';

type RolDeCuota = 'cuota' | 'cuota_conexion' | 'iva' | 'cada_factura' | 'facturado_hasta' | 'bateria';

/** `dia`: una fecha suelta. `siguiente`: el Excel trae el periodo entero y ya dice qué día empieza el que viene. */
type Hasta = { dia: string } | { siguiente: string };
export type CuotaLeida = {
  mantenimiento: number | null; conexion: number | null;
  /** En fracción (0.21). */
  iva: number | null; meses: number | null; hasta: Hasta | null; bateria: boolean | null;
  /** «Cuota anual» dice de cuántos meses es el importe. Vacío si los títulos no lo dicen. */
  mesesDelTitulo: number[];
  /** «1.250» sin nada en la columna que aclare si son mil o uno con veinticinco. También cuando la persona ya lo ha dicho. */
  dudoso: string | null;
  dudas: Duda[];
};
/** La fila no trae ningún importe: no hay cuota que poner. */
export const sinImporte = (c: CuotaLeida) => c.mantenimiento === null && c.conexion === null && c.dudas.length === 0;

const CADA = ['cuatrimestral', 'mensual', 'bimestral', 'trimestral', 'semestral', 'anual'];
const con = (que: string) => ['', 'de', 'dela', 'delacuotade'].map((d) => `${que}${d}mantenimiento`);
export const TITULOS_DE_CUOTA: Readonly<Record<RolDeCuota, readonly string[]>> = {
  cuota: ['cuota', 'cuotaabono', 'cuotadeabono', 'importecuota', 'importedelacuota', 'preciocuota', 'preciodelacuota', 'cuotasiniva', 'cuotaconiva', 'cuotaivaincluido',
    ...['cuota', 'importe', 'precio', 'coste'].flatMap(con), 'importedelmantenimiento', 'preciodelmantenimiento', 'mantenimientosiniva', 'mantenimientoconiva',
    ...CADA.flatMap((c) => [`cuota${c}`, `cuota${c}mantenimiento`, `cuota${c}demantenimiento`, `cuotamantenimiento${c}`, `cuotademantenimiento${c}`])],
  cuota_conexion: ['conexion', 'conexioncentral', 'conexionconlacentral', 'conexionalacentral', 'conexioncra', 'cuotacra', 'cuotacentral', 'cuotadelacentral', 'cuotaconexion',
    'cuotadeconexion', 'cuotaconexioncentral', 'cuotaconexionconlacentral', 'cuotadeconexionconlacentral', 'cuotadeconexionalacentral', 'cuotaconexioncra', 'cuotadeconexioncra',
    'importeconexion', 'importedeconexion', 'precioconexion', 'preciodeconexion', 'centralreceptora', 'cuotacentralreceptora'],
  iva: ['iva', 'ivacuota', 'ivadelacuota', 'tipoiva', 'tipodeiva', 'porcentajeiva', 'porcentajedeiva', 'ivaaplicable'],
  cada_factura: ['cadacuantosefactura', 'cadacuantosecobra', 'facturacion', 'facturacioncada', 'sefacturacada', 'tipofacturacion', 'tipodefacturacion', 'periododefacturacion',
    ...['periodicidad', 'frecuencia'].flatMap((q) => ['facturacion', 'defacturacion', 'factura', 'delafactura', 'cuota', 'delacuota', 'cobro', 'decobro'].map((d) => q + d)),
    'mesesfacturacion', 'mesesdefacturacion', 'mesesentrefacturas'],
  facturado_hasta: ['facturadohasta', 'facturadohastael', 'facturadahasta', 'cobradohasta', 'cobradohastael', 'pagadohasta', 'fechafacturadohasta', 'ultimoperiodofacturado',
    'periodofacturado', 'periodocobrado', 'findelperiodofacturado', 'finperiodofacturado', 'cubiertohasta'],
  bateria: ['bateriaincluida', 'bateriasincluidas', 'incluyebateria', 'incluyebaterias', 'incluyelabateria', 'bateriaenlacuota', 'bateriaincluidaenlacuota', 'cambiodebateriaincluido'],
};

const SI = ['si', 's', 'x', '1', 'true', 'verdadero', 'incluida', 'incluidas', 'incluido', 'incluye'];
const NO = ['no', 'n', '0', 'false', 'falso', 'aparte', 'noincluida', 'noincluidas', 'noincluido', 'noincluye', 'secobraaparte'];

/** «21», «21 %», «IVA 21%», «0,21» o el 0.21 que guarda Excel. En fracción; `null` si no es un tipo de IVA de los que hay. */
function leerIva(celda: string): number | null {
  const v = celda.toLowerCase();
  const r = leerImporte((v.startsWith('iva') ? v.slice(3) : v).replaceAll('%', ''));
  if (!r.ok || celda.includes('€')) return null;
  const tipo = r.valor >= 1 ? Number((r.valor / 100).toFixed(4)) : r.valor;
  return invalidTipoIva(tipo) === null ? tipo : null;
}

const alDiaSiguiente = (dia: string) => new Date(Date.parse(`${dia}T00:00:00Z`) + 86_400_000).toISOString().slice(0, 10);
/** ¿De un día a ESE MISMO día, unos meses después? Es como mucha gente escribe un periodo, y el siguiente empieza ese día. */
function delMismoDiaAlMismoDia(desde: string, hasta: string): boolean {
  const mes = (d: string) => Number(d.slice(0, 4)) * 12 + Number(d.slice(5, 7));
  const meses = mes(hasta) - mes(desde);
  return meses >= 1 && sumarMeses(desde, meses) === hasta;
}
const ENTRE_FECHAS = [' hasta el ', ' hasta ', ' al ', ' a ', ' - ', ' – ', ' — ', '–', '—'];
const DELANTE = ['desde el ', 'desde ', 'del ', 'de ', 'hasta el ', 'hasta ', 'al '];
type Fecha = { dia: string } | { motivo: string };

/** Una fecha, o el periodo entero: «01/07/2026 al 01/07/2027», «del 1 de julio de 2026 al 30 de junio de 2027». */
function leerHasta(celda: string, fecha: (v: string) => Fecha): Hasta | { motivo: string } {
  const v = celda.trim().toLowerCase().split(/\s+/).join(' ');
  const delante = DELANTE.find((d) => v.startsWith(d)) ?? '';
  const resto = v.slice(delante.length);
  // «01/07/2026-30/06/2027», sin espacios: con un guion entre dos fechas de barras no hay otra lectura.
  const pegadas = /^(\d{1,2}[/.]\d{1,2}[/.]\d{2,4})-(\d{1,2}[/.]\d{1,2}[/.]\d{2,4})$/.exec(resto);
  const entre = ENTRE_FECHAS.find((e) => resto.includes(e));
  const partes = pegadas ? pegadas.slice(1) : entre ? resto.split(entre) : [resto];
  const leidas = partes.map((p) => fecha(p));
  const mal = leidas.find((f) => 'motivo' in f);
  if (mal && 'motivo' in mal) return mal;
  const dias = leidas.flatMap((f) => ('dia' in f ? [f.dia] : []));
  if (dias.length === 1) return { dia: dias[0] };
  if (dias.length !== 2 || dias[1] < dias[0]) return { motivo: 'fecha_no_se_entiende' };
  return { siguiente: delMismoDiaAlMismoDia(dias[0], dias[1]) ? dias[1] : alDiaSiguiente(dias[1]) };
}

/** Lo que ya sabe leer `leerInstalaciones.ts`. */
type Lectores = { fecha: (v: string) => Fecha; cada: (v: string, titulo: string) => { meses: number } | { motivo: string }; vacia: (v: string) => boolean };

/** Cómo se lee la cuota de una fila. Si en todo el Excel no hay ningún importe, no hay cuotas: devuelve siempre `null`. */
export function lectorDeCuotas(
  columna: (rol: RolDeCuota) => string[], titulo: (rol: RolDeCuota) => string, decimal: SignoDecimal | null, leer: Lectores,
): (celda: (rol: RolDeCuota) => string) => CuotaLeida | null {
  const importes = [...columna('cuota'), ...columna('cuota_conexion')].filter((v) => !leer.vacia(v));
  if (importes.length === 0) return () => null;
  const deLaColumna = decimalDeLaColumna(importes);
  const mesesDelTitulo = (['cuota', 'cuota_conexion'] as const).flatMap((rol) => {
    const palabra = CADA.find((c) => titulo(rol).includes(c)); // la de cuatro meses va delante: lleva dentro la de tres
    const cada = palabra ? leer.cada(palabra, '') : null;
    return cada && 'meses' in cada ? [cada.meses] : [];
  });

  return (celda) => {
    const dudas: Duda[] = [];
    const duda = (motivo: string, rol: RolDeCuota) => { dudas.push({ motivo, valor: celda(rol), roles: [rol] }); return null; };
    let dudoso: string | null = null;
    const importe = (rol: 'cuota' | 'cuota_conexion'): number | null => {
      if (celda(rol) === '') return null;
      const solo = leerImporte(celda(rol), deLaColumna);
      if (!solo.ok && solo.motivo === 'dudoso') dudoso ??= celda(rol);
      const r = leerImporte(celda(rol), decimal ?? deLaColumna);
      if (r.ok && r.valor >= 0) return r.valor;
      return duda(r.ok || r.motivo === 'no_es_importe' ? 'cuota_importe_no_se_entiende' : r.motivo === 'dudoso' ? 'cuota_importe_dudoso' : 'cuota_con_mas_de_dos_decimales', rol);
    };
    const leida: CuotaLeida = {
      mantenimiento: importe('cuota'), conexion: importe('cuota_conexion'), iva: null, meses: null, hasta: null, bateria: null,
      mesesDelTitulo, dudoso, dudas,
    };
    if (sinImporte(leida)) return leida;
    if (celda('iva') !== '') leida.iva = leerIva(celda('iva')) ?? duda('cuota_iva_no_admitido', 'iva');
    if (celda('cada_factura') !== '') {
      const cada = leer.cada(celda('cada_factura'), titulo('cada_factura'));
      leida.meses = 'meses' in cada ? cada.meses : duda('cuota_cada_no_se_entiende', 'cada_factura');
    }
    if (celda('facturado_hasta') !== '') {
      const hasta = leerHasta(celda('facturado_hasta'), leer.fecha);
      leida.hasta = 'motivo' in hasta ? duda(hasta.motivo === 'fecha_dudosa' ? 'cuota_fecha_dudosa' : 'cuota_fecha_no_se_entiende', 'facturado_hasta') : hasta;
    }
    const bateria = normalizarCabecera(celda('bateria'));
    if (bateria !== '') leida.bateria = SI.includes(bateria) || (NO.includes(bateria) ? false : duda('cuota_bateria_no_se_entiende', 'bateria'));
    return leida;
  };
}
