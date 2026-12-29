// src/modules/maintenance/domain/importarInstalaciones.ts — SCRUM-2198m
//
// TRAER INSTALACIONES DE ALARMA DE UN EXCEL: qué pasaría con cada fila (`cotejar`, no escribe), crearlas (`importar`) y
// deshacer un lote (`previaDeDeshacer`, `deshacer`). Lo que dice el Excel lo lee `leerInstalaciones.ts`.
//
// · Nunca avisa a nadie ni crea presupuestos, trabajos, facturas ni CLIENTES: el que no está, se dice.
// · El mismo fichero dos veces no duplica. Cada instalación guarda su referencia (`Equipment.externalRef`, única por
//   empresa): la del Excel o, si no trae, una nuestra hecha con el cliente, el sitio, el nombre y el contrato.
// · Todo un fichero entra en UNA transacción y dentro del cerrojo de instalaciones, que lo pone la ruta.
// · SCRUM-2198u · Un sitio que no está en la ficha del cliente se crea SOLO si se pide (`crearSitios`), con el lote apuntado, y
//   al deshacer se quita si nadie más lo usa. Sin pedirlo, su dirección se guarda en la instalación, como antes.
// · SCRUM-2198ap · Si el Excel trae la cuota de mantenimiento se pone con su lote, también en una instalación que ya estaba y no tenía
//   (`completar`). Una que ya está no se pisa. Todo eso vive en `cuotasDelExcel.ts`; sin importes en el Excel, nada cambia.
// · SCRUM-2198at · La lista propia de la empresa vale para su plazo sin pedir la de YaQu. Con varias de ese plazo no se elige: se pregunta.
// · Los planes no guardan lote: son los que nacieron en el mismo instante que su instalación (`createdAt`).
import { createHash, randomUUID } from 'node:crypto';
import type { Prisma } from '@prisma/client';
import { normalizarCabecera } from '../../system/domain/importarClientes.service';
import { nifDe } from '../../system/domain/importadorClientes/motor';
import type { Duda, Plan } from '../../system/domain/importadorCatalogo/motor';
import { seCuenta } from '../../system/domain/importadorCatalogo/motor';
import { PLANTILLAS_DE_ALARMA } from '../../jobs/domain/listasDeAlarmas';
import { aFecha, REFERENCIA_NUESTRA, SOLO_REVISIONES, sumarMeses, venceElDia } from './agendaRevisiones';
import { cuotasDelArchivo, cuotasDelLote, cuotasPorLote, ponerCuotas, quitarCuotasDelLote, sujetarCuotasDelLote, sujetarInstalaciones, type CuotaQueNace, type RespuestasDeCuota } from './cuotasDelExcel'; // SCRUM-2198ap
import { sinImporte } from './leerCuotaDelExcel';
import { TEXTO_MAX, type AparatoLeido, type InstalacionLeida, type RolInstalacion } from './leerInstalaciones';

const LOTES_MAX = 50;
type Lector = Pick<Prisma.TransactionClient, 'customer' | 'customerSite' | 'equipment' | 'maintenanceChecklist' | 'maintenanceFee'>;
/** Lo que se lee para saber qué lotes hay y qué se puede quitar. No pide una transacción: solo lee. */
type LectorDelLote = Pick<Prisma.TransactionClient, 'customerSite' | 'equipment' | 'maintenancePlan' | 'maintenanceFee' | 'maintenanceFeePeriod' | 'job' | 'parteTrabajo' | 'albaran'>;
export type PlanLeido = Plan<RolInstalacion, InstalacionLeida>;
/** `mesesSiNoDice`: cada cuánto se revisa lo que el Excel no dice. Lo contesta la persona; sin eso, esas filas van sin plan. */
export type Contexto = { hoy: string; zona: string; mesesSiNoDice: number | null; crearSitios: boolean; cuota: RespuestasDeCuota; listas: { meses: number; checklistId: number }[]; leida: (fila: number) => { nombre: string; cliente: string } };
/** SCRUM-2198at · Con qué lista se revisa lo de esos meses. `elegida: null`: falta contestarlo. */
type PreguntaDeLista = { meses: number; filas: number; opciones: { id: number; name: string }[]; elegida: number | null };
type SitioNuevo = { name: string; address: string | null; postalCode: string | null; city: string | null };
type SitioDelCliente = { id: number; name: string } | { nuevo: SitioNuevo };

export type RevisionQueNace = { checklistId: number | null; clave: string | null; intervalMonths: number; lastDoneOn: string | null; nextDueOn: string };
export type LoQueNace = {
  /** La fila que crea la instalación a la que esta se suma (sus detectores, su otra revisión). `null` = la crea ella. */
  joinsRow: number | null;
  customerId: number; customerName: string; site: { id: number; name: string } | null;
  /** El que se creará para ella. Solo viaja si se han pedido (`crearSitios`). */
  newSite?: SitioNuevo | null;
  name: string; location: string | null; contractRef: string | null; externalRef: string | null;
  brand: string | null; modelName: string | null; serialNumber: string | null; installedOn: string | null;
  elements: AparatoLeido[]; plan: RevisionQueNace | null;
};
/** SCRUM-2198ah · `columnas`: en cuáles del archivo está lo que se dice (0 es la primera). Sin ella, no es de ninguna. */
type DondeEsta = { columnas?: number[] };
export type FilaCotejada = DondeEsta & {
  fila: number; estado: 'importar' | 'completar' | 'rechazada' | 'ignorada'; motivo: string | null; dudas: (Omit<Duda, 'roles'> & DondeEsta)[];
  crea: LoQueNace | null; instalacionId: number | null;
  /** SCRUM-2198ap · La cuota que pone esta fila. Con `completar`, en la instalación que ya estaba, que es `instalacion`. */
  cuota?: CuotaQueNace; instalacion?: { name: string; customerName: string };
  /** SCRUM-2198as · En las que no se crean, cómo las llama el Excel. */
  leida?: { nombre: string; cliente: string };
};
type Instalacion = {
  fila: number; ref: string; customerId: number; customerSiteId: number | null; sitioNuevo: SitioNuevo | null; name: string; location: string | null; contractRef: string | null;
  brand: string | null; modelName: string | null; serialNumber: string | null; installedOn: string | null;
  elements: AparatoLeido[]; planes: (RevisionQueNace & { title: string; maxIntervalMonths: number | null; lista: number })[];
  cuota: CuotaQueNace | null;
};

/** Sin tildes, mayúsculas, espacios ni signos: «Bar Sol, S.L.» = «BAR SOL SL». */
const igualado = (v: string | null | undefined) => normalizarCabecera(v ?? '') || (v ?? '').trim().toLowerCase();
const junto = (...v: (string | null | undefined)[]) => v.filter(Boolean).join(', ');
/**
 * En cuáles hay que decirlo: en las saltadas que son una alarma (no en un total ni en una fila vacía) y en las que no entran.
 * La del cliente que no se encuentra no: su cliente ya va en `clientesNoEncontrados`, y su forma está sujeta (SCRUM-2198ah).
 */
const llevaSuNombre = (estado: 'rechazada' | 'ignorada', motivo: string | null) =>
  (estado === 'rechazada' ? motivo !== 'cliente_no_encontrado' : motivo === 'ya_existe' || motivo === 'duplicada_en_el_fichero');
/** De esos datos de la fila, los que traen algo. */
const conAlgo = <K extends keyof InstalacionLeida>(d: InstalacionLeida, ...cuales: K[]): K[] => cuales.filter((k) => d[k] !== null && d[k] !== '');
type SinColumnas = Omit<FilaCotejada, 'columnas' | 'dudas'> & { dudas: Duda[]; roles?: readonly string[] };
function agrupar<T>(filas: readonly T[], claves: (f: T) => (string | null | undefined)[]) {
  const m = new Map<string, T[]>();
  for (const f of filas) for (const k of new Set(claves(f))) if (k) { const suyas = m.get(k); if (suyas) suyas.push(f); else m.set(k, [f]); }
  return (k: string | null | undefined) => (k ? m.get(k) ?? [] : []);
}

/** Qué pasaría con cada fila. No escribe nada: la vista previa y la importación llaman a esto mismo. */
export async function cotejar(db: Lector, merchantId: number, plan: PlanLeido, ctx: Contexto) {
  // Una detrás de otra: dentro de una transacción comparten conexión.
  const clientes = await db.customer.findMany({ where: { merchantId }, select: { id: true, name: true, legalName: true, taxId: true } });
  const sitios = (await db.customerSite.findMany({ where: { merchantId }, select: { id: true, customerId: true, name: true, address: true } }))
    .map((s) => ({ ...s, nombre: igualado(s.name), direccion: igualado(s.address) }));
  const equipos = await db.equipment.findMany({
    where: { merchantId, OR: [{ parentId: null }, { externalRef: { not: null } }] }, orderBy: { id: 'asc' },
    select: {
      id: true, customerId: true, customerSiteId: true, parentId: true, name: true, location: true, contractRef: true, serialNumber: true,
      externalRef: true, importLote: true,
    },
  });
  const listas = await db.maintenanceChecklist.findMany({
    where: { merchantId, archivedAt: null }, orderBy: { id: 'asc' }, select: { id: true, name: true, intervalMonths: true, maxIntervalMonths: true, standardRef: true },
  });
  const porNombre = agrupar(clientes, (c) => [igualado(c.name), igualado(c.legalName)]);
  const porNif = agrupar(clientes, (c) => [nifDe(c.taxId ?? '')]);
  const sitiosDe = agrupar(sitios, (s) => [String(s.customerId)]);
  // Por cliente y nº de serie, y por cliente y nombre, y ya igualadas: un cliente puede tener miles, y compararlas todas con cada
  // fila no cabe en los 5 s de la transacción.
  const instaladas = equipos.filter((e) => e.parentId === null)
    .map((e) => ({ ...e, nombre: igualado(e.name), serie: igualado(e.serialNumber), contrato: igualado(e.contractRef), lugar: igualado(e.location) }));
  const porSerie = agrupar(instaladas, (e) => [e.serie && `${e.customerId}|${e.serie}`]);
  const porSuNombre = agrupar(instaladas, (e) => [`${e.customerId}|${e.nombre}`]);
  const porReferencia = new Map(equipos.map((e) => [e.externalRef, e]));
  const sitioPorId = new Map(sitios.map((s) => [s.id, s]));

  function clienteDe(d: InstalacionLeida, dudas: Duda[]): (typeof clientes)[number] | string {
    const deEseNombre = porNombre(igualado(d.cliente));
    const deEseNif = porNif(d.nif);
    if (deEseNif.length > 0) {
      const cual = deEseNif.length === 1 ? deEseNif : deEseNif.filter((c) => deEseNombre.includes(c));
      if (cual.length !== 1) return 'cliente_dudoso';
      if (d.cliente !== '' && !deEseNombre.includes(cual[0])) dudas.push({ motivo: 'cliente_con_otro_nombre', valor: cual[0].name, roles: ['nif', 'cliente'] });
      return cual[0];
    }
    // Con un NIF que no está, un cliente que se llama igual pero tiene OTRO NIF es otra empresa.
    const cual = d.nif === null ? deEseNombre : deEseNombre.filter((c) => !c.taxId);
    if (cual.length !== 1) return cual.length === 0 ? 'cliente_no_encontrado' : 'cliente_dudoso';
    if (d.nif !== null) dudas.push({ motivo: 'cliente_sin_nif', valor: d.nif, roles: ['nif'] });
    return cual[0];
  }

  /** El sitio del cliente que casa por nombre (con varios, por el nombre Y la dirección) o, si no, por dirección. Uno que no está no se crea: se dice. */
  function sitioDe(d: InstalacionLeida, customerId: number, dudas: Duda[]): SitioDelCliente | null {
    if (d.sitio === '' && d.direccion === '') return null;
    const suyos = sitiosDe(String(customerId));
    const direcciones = [d.direccion, junto(d.direccion, d.cp, d.ciudad)].map(igualado).filter(Boolean);
    const elSuyo = igualado(d.sitio);
    const deEseNombre = elSuyo ? suyos.filter((s) => s.nombre === elSuyo) : [];
    const enEsaDireccion = (deEseNombre.length > 1 ? deEseNombre : suyos).filter((s) => direcciones.includes(s.direccion));
    const casan = deEseNombre.length === 0 || deEseNombre.length > 1 && enEsaDireccion.length === 1 ? enEsaDireccion : deEseNombre;
    if (casan.length === 1) return casan[0];
    if (casan.length === 0 && ctx.crearSitios) return { nuevo: sitioQueNace(d, customerId) };
    dudas.push({ motivo: casan.length > 1 ? 'sitio_dudoso' : 'sitio_no_encontrado', valor: junto(d.sitio, d.direccion, d.cp, d.ciudad), roles: conAlgo(d, 'sitio', 'direccion') });
    return null;
  }

  /** Los sitios que se crearán, por cliente. Dos filas del mismo sitio son uno; con el mismo nombre y otra dirección, son dos. */
  const sitiosNuevos = new Map<number, { sitio: SitioNuevo; igual: Record<keyof SitioNuevo, string> }[]>(); // `igual`: ya normalizado; hacerlo en cada comparación no cabía en los 5 s
  function sitioQueNace(d: InstalacionLeida, customerId: number): SitioNuevo {
    const deLaFila = { name: d.sitio || d.direccion, address: d.direccion || null, postalCode: d.cp || null, city: d.ciudad || null };
    const igual = { name: igualado(deLaFila.name), address: igualado(deLaFila.address), postalCode: igualado(deLaFila.postalCode), city: igualado(deLaFila.city) };
    const suyos = sitiosNuevos.get(customerId) ?? [];
    const campos = ['address', 'postalCode', 'city'] as const;
    const clave = d.sitio ? 'name' : 'address';
    const yaNace = suyos.find((s) => s.igual[clave] === igual[clave] && campos.every((c) => !s.igual[c] || !igual[c] || s.igual[c] === igual[c]));
    if (!yaNace) { suyos.push({ sitio: deLaFila, igual }); sitiosNuevos.set(customerId, suyos); return deLaFila; }
    for (const c of campos) { yaNace.sitio[c] ??= deLaFila[c]; yaNace.igual[c] ||= igual[c]; }
    return yaNace.sitio;
  }

  const preguntasDeLista = new Map<number, PreguntaDeLista>();
  /**
   * La lista que se pasa en la revisión. Si la empresa tiene una propia de esos meses, la única que haya de ellos o la que se conteste.
   * Si no, la copia de la de serie de esos meses o, si no hay de serie, la única que se haya dejado en esos meses.
   */
  function listaDe(meses: number): { clave: string | null; lista: (typeof listas)[number] | null } | null {
    const deEsosMeses = listas.filter((l) => l.intervalMonths === meses);
    if (deEsosMeses.some((l) => l.standardRef === null)) {
      if (deEsosMeses.length === 1) return { clave: null, lista: deEsosMeses[0] };
      // Una respuesta que no es ninguna de las suyas de esos meses no cuenta: se sigue preguntando.
      const lista = deEsosMeses.find((l) => ctx.listas.some((r) => r.meses === meses && r.checklistId === l.id)) ?? null;
      const { filas } = preguntasDeLista.get(meses) ?? { filas: 0 };
      preguntasDeLista.set(meses, { meses, filas: filas + 1, opciones: deEsosMeses.map(({ id, name }) => ({ id, name })), elegida: lista?.id ?? null });
      return { clave: null, lista };
    }
    const deSerie = PLANTILLAS_DE_ALARMA.find((p) => p.intervaloMeses === meses);
    if (deSerie) return { clave: deSerie.clave, lista: listas.find((l) => l.standardRef === deSerie.norma) ?? null };
    return deEsosMeses.length === 1 ? { clave: null, lista: deEsosMeses[0] } : null;
  }

  function revisionDe(d: InstalacionLeida, dudas: Duda[]): Instalacion['planes'][number] | null {
    const sinPlan = (motivo: string, roles: RolInstalacion[], valor?: string) => { dudas.push({ motivo, ...(valor && { valor }), roles }); return null; };
    let ultima = d.ultima;
    if (ultima !== null && ultima > ctx.hoy) { dudas.push({ motivo: 'ultima_en_el_futuro', valor: ultima, roles: ['ultima'] }); ultima = null; }
    if (d.sinLeer.proxima || d.sinLeer.periodicidad) return null; // ya está dicho, con lo que ponía
    const meses = d.meses ?? ctx.mesesSiNoDice;
    if (meses === null) return sinPlan('sin_periodicidad', ['periodicidad']);
    if (d.proxima !== null && ultima !== null && d.proxima <= ultima) return sinPlan('proxima_antes_de_la_ultima', ['proxima', 'ultima'], d.proxima);
    const nextDueOn = d.proxima ?? (ultima && sumarMeses(ultima, meses));
    if (!nextDueOn) return sinPlan('sin_fecha_de_revision', dudas.some((x) => x.roles?.includes('ultima')) ? ['proxima'] : ['proxima', 'ultima']); // la última que no vale ya está dicha
    if (nextDueOn < '2000') return sinPlan('fecha_no_se_entiende', [d.proxima ? 'proxima' : 'ultima'], nextDueOn);
    const cual = listaDe(meses);
    if (!cual) return sinPlan('sin_lista_de_esos_meses', conAlgo(d, 'meses').length ? ['periodicidad'] : [], String(meses));
    const tope = cual.lista?.maxIntervalMonths ?? null;
    return {
      checklistId: cual.lista?.id ?? null, clave: cual.clave, intervalMonths: meses, lastDoneOn: ultima, nextDueOn,
      title: cual.lista?.name ?? '', maxIntervalMonths: tope !== null && tope < meses ? null : tope, lista: cual.lista?.id ?? 0,
    };
  }

  const hayColumna = (rol: RolInstalacion) => plan.mapeo.columnas.includes(rol);
  const cuotas = await cuotasDelArchivo(db, merchantId, plan.filas.map((f) => f.datos?.cuota ?? null), { iva: hayColumna('iva'), meses: hayColumna('cada_factura') }, ctx.cuota, ctx.hoy);
  const completan: { equipmentId: number; cuota: CuotaQueNace }[] = [];

  /** Qué fila del Excel se ha quedado con cada una que se parece: dos filas distintas no pueden ser la misma. */
  const parecidas = new Map<number, string>();
  const nacen = new Map<string, Instalacion>();
  const faltanListas = new Set<string>();
  const sinCliente = new Map<string, { cliente: string; nif: string | null; filas: number[] }>();

  /** El Excel de la persona no sabe de papeles: lo que se dice va con SUS columnas. */
  const suColumna = (roles: readonly string[] = []): DondeEsta => {
    const columnas = roles.map((r) => plan.mapeo.columnas.findIndex((c) => c === r)).filter((i) => i >= 0);
    return columnas.length > 0 ? { columnas } : {};
  };
  const conSuColumna = ({ roles, dudas, ...f }: SinColumnas): FilaCotejada =>
    ({ ...f, dudas: dudas.map(({ roles: suyos, ...d }) => ({ ...d, ...suColumna(suyos) })), ...suColumna(roles) });

  const sinSusColumnas = plan.filas.map((f): SinColumnas => {
    const dudas = [...f.dudas];
    const no = (estado: 'rechazada' | 'ignorada', motivo: string | null, instalacionId: number | null = null, roles?: readonly string[]): SinColumnas =>
      ({ fila: f.fila, estado, motivo, dudas, crea: null, instalacionId, roles, ...(llevaSuNombre(estado, motivo) && { leida: ctx.leida(f.fila) }) });
    if (f.estado !== 'importar' || f.datos === null) return no(f.estado === 'rechazada' ? 'rechazada' : 'ignorada', f.motivo, null, f.roles);
    const d = f.datos;

    const cliente = clienteDe(d, dudas);
    if (typeof cliente === 'string') {
      const k = `${d.nif ?? ''}|${igualado(d.cliente)}`;
      if (cliente === 'cliente_no_encontrado') sinCliente.set(k, { cliente: d.cliente, nif: d.nif, ...sinCliente.get(k), filas: [...(sinCliente.get(k)?.filas ?? []), f.fila] });
      return no('rechazada', cliente, null, conAlgo(d, 'cliente', 'nif'));
    }
    const customerId = cliente.id;
    /** La instalación ya está: si no tiene cuota y la fila la trae, se le pone; si no, la fila se salta como siempre. */
    const completar = (e: (typeof equipos)[number], cual: 'la_suya' | 'dudosa' = 'la_suya'): SinColumnas | null => {
      if (!cuotas) return null;
      if (!cuotas.yaTiene(e.id) && d.cuota && !sinImporte(d.cuota) && (e.parentId !== null || cual === 'dudosa')) {
        dudas.push({ motivo: e.parentId !== null ? 'cuota_en_un_aparato' : 'cuota_instalacion_dudosa', roles: conAlgo(d, 'nombre', 'serie') });
        return null;
      }
      const cuota = cuotas.deLaFila(e.id, d.cuota, dudas);
      if (!cuota) return null;
      completan.push({ equipmentId: e.id, cuota });
      return { fila: f.fila, estado: 'completar', motivo: null, dudas, crea: null, instalacionId: e.id, cuota, instalacion: { name: e.name, customerName: cliente.name } };
    };
    const lugar = junto(d.sitio, d.direccion, d.cp, d.ciudad);
    if (lugar.length > TEXTO_MAX) return no('rechazada', 'texto_demasiado_largo', null, conAlgo(d, 'sitio', 'direccion', 'cp', 'ciudad'));
    const name = d.nombre || d.sitio || d.direccion || cliente.name;
    // La referencia nuestra no depende de lo que se corrige en un Excel: marca, serie, fechas, detectores.
    const ref = d.referencia ?? REFERENCIA_NUESTRA + createHash('sha256')
      .update([customerId, ...[d.sitio, d.direccion, d.nombre, d.contrato].map(igualado)].join('|')).digest('hex').slice(0, 32);

    const conEsaReferencia = porReferencia.get(ref);
    if (conEsaReferencia) {
      return conEsaReferencia.customerId === customerId ? completar(conEsaReferencia) ?? no('ignorada', 'ya_existe', conEsaReferencia.id) : no('rechazada', 'referencia_de_otro_cliente', null, ['referencia']);
    }
    // Dada de alta a mano, o traída antes con otros datos: mismo cliente y mismo nº de serie, o mismo nombre sin que nada lo desmienta.
    const compatible = (a: string, b: string) => !a || !b || a === b;
    const suyo = { nombre: igualado(name), serie: igualado(d.serie), contrato: igualado(d.contrato), sitio: igualado(d.sitio), direccion: igualado(d.direccion), lugar: igualado(lugar) };
    const deEsaSerie = suyo.serie ? porSerie(`${customerId}|${suyo.serie}`) : [], deEseNombre = porSuNombre(`${customerId}|${suyo.nombre}`);
    const candidatas = deEsaSerie.length > 0 ? [...deEsaSerie, ...deEseNombre].sort((a, b) => a.id - b.id) : deEseNombre;
    const encaja = (e: (typeof candidatas)[number]) => {
      if ((parecidas.get(e.id) ?? ref) !== ref) return false;
      if (d.referencia && e.externalRef && !e.externalRef.startsWith(REFERENCIA_NUESTRA)) return false;
      if (suyo.serie && suyo.serie === e.serie) return true;
      const suSitio = e.customerSiteId === null ? null : sitioPorId.get(e.customerSiteId);
      const mismoLugar = suSitio
        ? (d.sitio !== '' && suSitio.nombre === suyo.sitio) || (d.sitio === '' || suSitio.address !== null) && compatible(suSitio.direccion, suyo.direccion)
        : e.importLote === null || compatible(e.lugar, suyo.lugar); // a mano, `location` es «dónde dentro del sitio», no la dirección
      return e.nombre === suyo.nombre && compatible(e.contrato, suyo.contrato) && mismoLugar;
    };
    // Con cuotas importa CUÁL es: la de su número de serie va antes que una que solo se llama igual.
    const parecida = (cuotas && suyo.serie ? candidatas.find((e) => e.serie === suyo.serie && encaja(e)) : undefined) ?? candidatas.find(encaja);
    if (parecida) {
      parecidas.set(parecida.id, ref);
      dudas.push({ motivo: 'existe_una_parecida', valor: parecida.name });
      // Con dos que encajan igual no se sabe en cuál va el precio. Por el número de serie sí.
      const porLaSerie = suyo.serie !== '' && suyo.serie === parecida.serie;
      const seCompleta = completar(parecida, cuotas && !porLaSerie && candidatas.some((e) => e !== parecida && encaja(e)) ? 'dudosa' : 'la_suya');
      if (seCompleta) return seCompleta;
      return no('ignorada', 'ya_existe', parecida.id);
    }

    const primera = nacen.get(ref);
    if (primera && primera.customerId !== customerId) return no('rechazada', 'referencia_de_otro_cliente', null, ['referencia']);
    if (primera && d.detectores.length === 0 && d.serie && primera.serialNumber && igualado(d.serie) !== igualado(primera.serialNumber)) {
      return no('rechazada', 'misma_instalacion_con_otra_serie', null, ['serie']); // ¿dos alarmas con el mismo nombre, o una con la serie mal? No se adivina
    }
    const elSitio = sitioDe(d, customerId, dudas);
    const sitio = elSitio && 'id' in elSitio ? elSitio : null, sitioNuevo = elSitio && 'nuevo' in elSitio ? elSitio.nuevo : null;
    if (!d.nombre && !primera) dudas.push({ motivo: 'sin_nombre_de_instalacion', valor: name });
    const suya: Instalacion = primera ?? {
      fila: f.fila, ref, customerId, customerSiteId: sitio?.id ?? null, sitioNuevo, name, contractRef: d.contrato,
      // Sin un sitio al que colgarla, la dirección del Excel se guarda aquí: perderla sería peor.
      location: sitio ? null : lugar || null,
      brand: d.marca, modelName: d.modelo, serialNumber: d.serie, installedOn: d.instalada, elements: [], planes: [], cuota: null,
    };
    if (suya.sitioNuevo) suya.location = null; // la dirección va en el sitio
    const revision = revisionDe(d, dudas);
    const yaEsta = revision && suya.planes.find((p) => p.intervalMonths === revision.intervalMonths);
    const nueva = yaEsta ? null : revision;
    const cuota = cuotas?.deLaFila(ref, d.cuota, dudas) ?? null;
    if (primera) {
      for (const [campo, rol] of [['brand', 'marca'], ['modelName', 'modelo'], ['serialNumber', 'serie'], ['installedOn', 'instalada'], ['contractRef', 'contrato']] as const) {
        const valor = d[rol];
        if (valor && suya[campo] && igualado(valor) !== igualado(suya[campo])) dudas.push({ motivo: 'dato_distinto_en_otra_fila', valor, roles: [rol] });
        suya[campo] ??= valor;
      }
      if (yaEsta && (yaEsta.nextDueOn !== revision.nextDueOn || yaEsta.lastDoneOn !== revision.lastDoneOn)) dudas.push({ motivo: 'fechas_distintas_en_otra_fila', valor: revision.nextDueOn, roles: conAlgo(d, 'proxima', 'ultima') });
      if (d.detectores.length === 0 && !nueva && !cuota) return no('ignorada', 'duplicada_en_el_fichero');
    }
    nacen.set(ref, suya);
    suya.elements.push(...d.detectores);
    suya.cuota ??= cuota;
    if (nueva) {
      suya.planes.push(nueva);
      if (nueva.checklistId === null && nueva.clave) faltanListas.add(nueva.clave);
    }
    return {
      fila: f.fila, estado: 'importar', motivo: null, dudas, instalacionId: null, ...(cuota && { cuota }),
      crea: {
        joinsRow: primera ? primera.fila : null, customerId, customerName: cliente.name, site: sitio && { id: sitio.id, name: sitio.name },
        ...(ctx.crearSitios && { newSite: suya.sitioNuevo }),
        name: suya.name, location: suya.location, contractRef: d.contrato, externalRef: d.referencia, brand: d.marca, modelName: d.modelo,
        serialNumber: d.serie, installedOn: d.instalada, elements: d.detectores,
        plan: nueva && { checklistId: nueva.checklistId, clave: nueva.clave, intervalMonths: nueva.intervalMonths, lastDoneOn: nueva.lastDoneOn, nextDueOn: nueva.nextDueOn },
      },
    };
  });
  cuotas?.cerrar();
  const filas = sinSusColumnas.map(conSuColumna);

  const contadas = filas.filter(seCuenta);
  const n = (e: FilaCotejada['estado']) => contadas.filter((x) => x.estado === e).length;
  const instalaciones = [...nacen.values()];
  const conCuota = instalaciones.filter((i) => i.cuota).length;
  const suma = (f: (i: Instalacion) => number) => instalaciones.reduce((t, i) => t + f(i), 0);
  return {
    filas, instalaciones,
    recuento: { entrada: contadas.length, importar: n('importar'), rechazadas: n('rechazada'), ignoradas: n('ignorada'), ...(cuotas && { completar: n('completar') }) },
    crear: { instalaciones: instalaciones.length, detectores: suma((i) => i.elements.length), planes: suma((i) => i.planes.length), ...(ctx.crearSitios && { sitios: sitiosQueNacen(instalaciones).length }),
      ...(cuotas && { cuotas: conCuota + completan.length, cuotasEnLasQueYaEstan: completan.length }) },
    completan,
    /** SCRUM-2198ap · Lo que falta por contestar de las cuotas. Sin ello no se importa. Solo viaja si el Excel trae importes. */
    ...(cuotas && { preguntasDeCuota: cuotas.preguntas() }),
    /** SCRUM-2198at · Solo viaja si hay varias listas del mismo plazo y el Excel lo usa. Sin contestarlas no se importa. */
    ...(preguntasDeLista.size > 0 && { preguntasDeLista: [...preguntasDeLista.values()] }),
    clientesNoEncontrados: [...sinCliente.values()],
    /** Las listas de serie que la empresa aún no tiene. Se crean con `POST /listas`; sin ellas no se importa. */
    faltanListas: [...faltanListas],
  };
}

const mismoSitio = (s: SitioNuevo & { customerId: number }) => JSON.stringify([s.customerId, s.name, s.address, s.postalCode, s.city]);
/** Los sitios por crear, uno por cada uno distinto, con su cliente. Solo los que usa alguna instalación. */
const sitiosQueNacen = (instalaciones: readonly Instalacion[]) => [...new Map(
  instalaciones.flatMap((i) => (i.sitioNuevo ? [{ ...i.sitioNuevo, customerId: i.customerId }] : [])).map((s) => [mismoSitio(s), s] as const)).values()];

/** Crea lo que `cotejar` dice, todo o nada. Se llama con la transacción que ya tiene el cerrojo. */
export async function importar(tx: Prisma.TransactionClient, merchantId: number, plan: PlanLeido, ctx: Contexto) {
  let cotejado = await cotejar(tx, merchantId, plan, ctx);
  const { faltaContestar = [] } = cotejado.preguntasDeCuota ?? {};
  if (faltaContestar.length > 0) return { faltaContestar };
  // Si alguna de las que se completan se ha borrado entre medias, se vuelve a mirar: ahora es una que no está.
  while (!(await sujetarInstalaciones(tx, merchantId, cotejado.completan.map((c) => c.equipmentId)))) cotejado = await cotejar(tx, merchantId, plan, ctx);
  // Después de lo último que se ha mirado: al volver a mirar puede haber una lista más.
  if (cotejado.preguntasDeLista?.some((p) => p.elegida === null)) return { faltaContestar: ['listas'] };
  const { filas, instalaciones, recuento, crear, faltanListas, completan } = cotejado;
  if (faltanListas.length > 0) return { faltanListas };
  const lote = randomUUID();
  const ids = new Map<string | null, number>();
  // El mismo instante en todo y en las dos fechas: así se sabe luego si alguien tocó algo, y qué planes son de aquí.
  const alta = new Date();
  if (instalaciones.length > 0) {
    const deAqui = { merchantId, importLote: lote, createdAt: alta, updatedAt: alta };
    const sitios = sitiosQueNacen(instalaciones);
    const idDelSitio = new Map(sitios.length === 0 ? [] : (await tx.customerSite.createManyAndReturn({
      data: sitios.map((s) => ({ ...deAqui, ...s })), select: { id: true, customerId: true, name: true, address: true, postalCode: true, city: true },
    })).map((s) => [mismoSitio(s), s.id] as const));
    const sitioDeLa = (i: Instalacion) => {
      if (!i.sitioNuevo) return i.customerSiteId;
      const id = idDelSitio.get(mismoSitio({ ...i.sitioNuevo, customerId: i.customerId }));
      if (!id) throw new Error('sitio_sin_id');
      return id;
    };
    const creadas = await tx.equipment.createManyAndReturn({
      data: instalaciones.map((i) => ({
        ...deAqui, type: 'Alarma', customerId: i.customerId, customerSiteId: sitioDeLa(i), name: i.name, location: i.location, contractRef: i.contractRef,
        externalRef: i.ref, brand: i.brand, modelName: i.modelName, serialNumber: i.serialNumber, installedOn: i.installedOn ? aFecha(i.installedOn) : null,
      })),
      select: { id: true, externalRef: true },
    });
    for (const c of creadas) ids.set(c.externalRef, c.id);
    const idDe = (i: Instalacion) => { const id = ids.get(i.ref); if (!id) throw new Error('instalacion_sin_id'); return id; };
    // Los detectores son casi todo lo que se escribe (seis por alarma: 30.000). Con `createMany` tardan el triple y no caben en los
    // 5 s de la transacción. Lo demás lo heredan de su instalación, que es de ESTA empresa y de este lote.
    const detectores = instalaciones.flatMap((i) => i.elements.map((e) => ({ ...e, parentId: idDe(i) })));
    const puestos = detectores.length === 0 ? 0 : await tx.$executeRaw`
      INSERT INTO equipments (merchant_id, customer_id, parent_id, type, name, import_lote, created_at, updated_at)
      SELECT i.merchant_id, i.customer_id, i.id, d.type, d.name, i.import_lote, i.created_at, i.updated_at
      FROM unnest(${detectores.map((d) => d.parentId)}::int[], ${detectores.map((d) => d.type)}::text[], ${detectores.map((d) => d.name)}::text[])
        WITH ORDINALITY AS d(parent_id, type, name, orden)
      JOIN equipments i ON i.id = d.parent_id AND i.merchant_id = ${merchantId}::int AND i.import_lote = ${lote}
      ORDER BY d.orden`;
    if (puestos !== detectores.length) throw new Error('detectores_sin_poner');
    await tx.maintenancePlan.createMany({
      data: instalaciones.flatMap((i) => i.planes.map((p) => ({
        merchantId, customerId: i.customerId, equipmentId: idDe(i), checklistId: p.lista, title: p.title, intervalMonths: p.intervalMonths,
        maxIntervalMonths: p.maxIntervalMonths, lastDoneOn: p.lastDoneOn ? aFecha(p.lastDoneOn) : null, nextDueAt: venceElDia(p.nextDueOn, ctx.zona),
        proposeQuote: false, // SIEMPRE: por defecto la columna es `true`, y el aviso diario le haría un presupuesto
        createdAt: alta, updatedAt: alta,
      }))),
    });
    await ponerCuotas(tx, merchantId, lote, alta, instalaciones.flatMap((i) => (i.cuota ? [{ equipmentId: idDe(i), cuota: i.cuota }] : [])));
  }
  await ponerCuotas(tx, merchantId, lote, alta, completan);
  const porFila = new Map(instalaciones.map((i) => [i.fila, ids.get(i.ref) ?? null]));
  const { importar: creadas, completar: completadas, ...resto } = recuento;
  return {
    lote: instalaciones.length + completan.length > 0 ? lote : null,
    recuento: { ...resto, creadas, ...(completadas !== undefined && { completadas }) },
    creado: crear,
    filas: filas.map(({ crea, estado, instalacionId, ...f }) => ({
      ...f, estado: estado === 'importar' ? 'creada' as const : estado === 'completar' ? 'completada' as const : estado, instalacionId: crea ? porFila.get(crea.joinsRow ?? f.fila) ?? null : instalacionId,
    })),
  };
}

/** Los lotes que quedan en la empresa, del más nuevo al más viejo, y qué queda de cada uno. */
export async function lotesDeImportacion(db: LectorDelLote, merchantId: number) {
  const delLote = { merchantId, importLote: { not: null } };
  const lotes = await db.equipment.groupBy({
    by: ['importLote'], where: delLote, _count: { _all: true }, _min: { createdAt: true }, orderBy: [{ _min: { createdAt: 'desc' } }, { importLote: 'asc' }], take: LOTES_MAX,
  });
  const instalaciones = await db.equipment.groupBy({
    by: ['importLote'], where: { ...delLote, parentId: null, importLote: { in: lotes.flatMap((l) => l.importLote ?? []) } }, _count: { _all: true },
  });
  const planes = await db.maintenancePlan.groupBy({
    by: ['createdAt'], where: { merchantId, ...SOLO_REVISIONES, createdAt: { in: lotes.flatMap((l) => l._min.createdAt ?? []) } }, _count: { _all: true },
  });
  const raices = new Map(instalaciones.map((i) => [i.importLote, i._count._all]));
  const revisiones = new Map(planes.map((p) => [p.createdAt.getTime(), p._count._all]));
  // SCRUM-2198ap · un lote puede haber traído solo cuotas, para instalaciones que ya estaban.
  const cuotas = await cuotasPorLote(db, merchantId);
  const conInstalaciones = lotes.map((l) => {
    const suyas = raices.get(l.importLote) ?? 0, creado = l._min.createdAt, n = cuotas.get(l.importLote ?? '')?.cuotas;
    return { lote: l.importLote, createdAt: creado, instalaciones: suyas, detectores: l._count._all - suyas, planes: (creado && revisiones.get(creado.getTime())) ?? 0, ...(n && { cuotas: n }) };
  });
  const yaEstan = new Set(lotes.map((l) => l.importLote));
  const soloCuotas = [...cuotas].filter(([lote]) => !yaEstan.has(lote)).map(([lote, c]) => ({ lote, createdAt: c.createdAt, instalaciones: 0, detectores: 0, planes: 0, cuotas: c.cuotas }));
  if (soloCuotas.length === 0) return conInstalaciones;
  return [...conInstalaciones, ...soloCuotas].sort((a, b) => Number(b.createdAt) - Number(a.createdAt)).slice(0, LOTES_MAX);
}

// ── Deshacer ─────────────────────────────────────────────────────────────────────────────────────────

export type SeQueda = { id: number; name: string; motivos: string[] };

/** Qué se quitaría de un lote y qué no, y por qué. `null` si el lote no es de esta empresa o ya no queda nada. */
export async function previaDeDeshacer(db: LectorDelLote, merchantId: number, lote: string) {
  const columnas = { id: true, name: true, parentId: true, importLote: true, createdAt: true, updatedAt: true } as const;
  const delLote = await db.equipment.findMany({ where: { merchantId, importLote: lote }, orderBy: { id: 'asc' }, select: columnas });
  const cuotas = await cuotasDelLote(db, merchantId, lote);
  if (delLote.length === 0 && cuotas.length === 0) return null;
  const raices = delLote.filter((e) => e.parentId === null);
  const anadidos = await db.equipment.findMany({
    where: { merchantId, parentId: { in: raices.map((r) => r.id) }, OR: [{ importLote: null }, { importLote: { not: lote } }] }, orderBy: { id: 'asc' }, select: columnas,
  });
  const planes = await db.maintenancePlan.findMany({
    where: { merchantId, equipmentId: { in: raices.map((r) => r.id) } }, select: { id: true, equipmentId: true, createdAt: true, updatedAt: true },
  });
  // Lo que la empresa tiene apuntado a CUALQUIER aparato, y se cruza aquí: preguntar por miles de detectores uno a uno pasa de
  // los 32.767 parámetros que admite Postgres.
  const usan = { where: { merchantId, equipmentId: { not: null } }, select: { equipmentId: true } } as const;
  const trabajos = await db.job.findMany({
    where: { merchantId, OR: [{ equipmentId: { not: null } }, { maintenancePlanId: { not: null } }] }, select: { equipmentId: true, maintenancePlanId: true },
  });
  const partes = await db.parteTrabajo.findMany(usan);
  const albaranes = await db.albaran.findMany(usan);
  // SCRUM-2198ak · la cuota puesta a mano después: borrarla con la alarma sería perder un precio escrito. SCRUM-2198ap · la que trajo este
  // lote, no: se quita con él, si nadie la ha facturado ni cambiado.
  const suCuota = new Map(cuotas.map((c) => [c.equipmentId, c.motivo]));
  const conCuota = new Set((await db.maintenanceFee.findMany({ where: { merchantId }, select: { equipmentId: true } })).map((c) => c.equipmentId).filter((id) => !suCuota.has(id)));

  const editado = (e: { createdAt: Date; updatedAt: Date }) => e.updatedAt.getTime() !== e.createdAt.getTime();
  const hijosDe = agrupar([...delLote.filter((e) => e.parentId !== null), ...anadidos], (e) => [String(e.parentId)]);
  const planesDe = agrupar(planes, (p) => [String(p.equipmentId)]);
  const conTrabajo = new Set(trabajos.flatMap((t) => [`e${t.equipmentId}`, `p${t.maintenancePlanId}`]));
  const conParte = new Set(partes.map((p) => p.equipmentId)), conAlbaran = new Set(albaranes.map((a) => a.equipmentId));

  const seQuitan: { id: number; name: string; elementos: number[]; planes: number[] }[] = [];
  const seQuedan: SeQueda[] = [];
  for (const r of raices) {
    const elementos = hijosDe(String(r.id)), sus = planesDe(String(r.id));
    const todo = [r, ...elementos];
    const motivos = Object.entries({
      tiene_trabajos: todo.some((e) => conTrabajo.has(`e${e.id}`)) || sus.some((p) => conTrabajo.has(`p${p.id}`)),
      tiene_partes: todo.some((e) => conParte.has(e.id)),
      tiene_albaranes: todo.some((e) => conAlbaran.has(e.id)),
      detectores_anadidos: elementos.some((e) => e.importLote !== lote),
      plan_anadido: sus.some((p) => p.createdAt.getTime() !== r.createdAt.getTime()),
      editada: conCuota.has(r.id) || todo.some((e) => e.importLote === lote && editado(e)) || sus.some((p) => p.createdAt.getTime() === r.createdAt.getTime() && editado(p)),
    }).flatMap(([motivo, si]) => (si ? [motivo] : []));
    const deSuCuota = suCuota.get(r.id);
    if (deSuCuota) motivos.push(deSuCuota);
    if (motivos.length > 0) seQuedan.push({ id: r.id, name: r.name, motivos });
    else seQuitan.push({ id: r.id, name: r.name, elementos: elementos.map((e) => e.id), planes: sus.map((p) => p.id) });
  }
  // Lo que alguien colgó después de otra instalación ya no es de este lote.
  const deAqui = new Set(raices.map((r) => r.id));
  for (const e of delLote) if (e.parentId !== null && !deAqui.has(e.parentId)) seQuedan.push({ id: e.id, name: e.name, motivos: ['movido_a_otra_instalacion'] });
  return {
    seQuitan, seQuedan, sitios: await sitiosQueSobran(db, merchantId, lote, seQuitan.flatMap((i) => [i.id, ...i.elementos])),
    ...(cuotas.length > 0 && { cuotas: { seQuitan: cuotas.filter((c) => c.motivo === null), seQuedan: cuotas.filter((c) => c.motivo !== null) } }),
  };
}

/** Los sitios que creó el lote, que nadie ha tocado y donde no queda nada al quitar `seVan`. */
async function sitiosQueSobran(db: LectorDelLote, merchantId: number, lote: string, seVan: readonly number[]) {
  const suyos = (await db.customerSite.findMany({
    where: { importLote: lote, merchantId }, orderBy: { id: 'asc' }, select: { id: true, name: true, createdAt: true, updatedAt: true },
  })).filter((s) => s.updatedAt.getTime() === s.createdAt.getTime());
  if (suyos.length === 0) return [];
  const van = new Set(seVan);
  const ocupados = new Set((await db.equipment.findMany({
    where: { merchantId, customerSiteId: { in: suyos.map((s) => s.id) } }, select: { id: true, customerSiteId: true },
  })).filter((e) => !van.has(e.id)).map((e) => e.customerSiteId));
  return suyos.filter((s) => !ocupados.has(s.id)).map(({ id, name }) => ({ id, name }));
}

/** Quita lo del lote que nadie ha usado ni tocado; lo demás se queda y se dice. Con la transacción que tiene el cerrojo. */
export async function deshacer(tx: Prisma.TransactionClient, merchantId: number, lote: string) {
  await sujetarCuotasDelLote(tx, merchantId, lote);
  const previa = await previaDeDeshacer(tx, merchantId, lote);
  if (!previa) return null;
  await quitarCuotasDelLote(tx, merchantId, lote, (previa.cuotas?.seQuitan ?? []).map((c) => c.id));
  const { seQuitan, sitios } = previa;
  const suyas = seQuitan.map((i) => i.id);
  const susRevisiones = seQuitan.flatMap((i) => i.planes); // planes de REVISIÓN de una alarma, no el plan de la cuenta (scrum337)
  await tx.maintenancePlan.deleteMany({ where: { merchantId, ...SOLO_REVISIONES, id: { in: susRevisiones } } });
  await tx.equipment.deleteMany({ where: { merchantId, importLote: lote, parentId: { in: suyas } } });
  await tx.equipment.deleteMany({ where: { merchantId, importLote: lote, id: { in: suyas } } });
  if (sitios.length > 0) await tx.customerSite.deleteMany({ where: { merchantId, importLote: lote, id: { in: sitios.map((s) => s.id) } } });
  return previa;
}
