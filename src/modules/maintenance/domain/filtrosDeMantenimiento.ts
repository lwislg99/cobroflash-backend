// src/modules/maintenance/domain/filtrosDeMantenimiento.ts — SCRUM-2198o
//
// LAS LISTAS DE MANTENIMIENTOS, FILTRADAS EN EL SERVIDOR: lo que vence y las instalaciones, con las opciones de cada
// filtro y cuántas hay de cada una.
//
// Se traen las filas de la empresa con lo justo y se filtra aquí, no en SQL. Cada opción cuenta con los DEMÁS filtros
// puestos: en SQL sería una consulta por filtro. Y buscar sin tildes pide una extensión que la base no tiene.
// Los textos son códigos o datos del profesional: las frases las pone la pantalla.
import { prisma } from '../../../core/db/prisma';
import { diaNaturalEn } from '../../../core/zonaDelMerchant';
import { sinTildes } from '../../../core/texto/sinTildes';
import {
  aFecha, COLUMNAS_DE_PLAN, instalacionesConNombres, planParaFuera, POR_PAGINA, REFERENCIA_NUESTRA, revisionesParaFuera, SOLO_REVISIONES, sigueAbierta, VISITA_ABIERTA,
  zonaDeLaEmpresa,
} from './agendaRevisiones';
import { cuotasPendientes, ESTADO_DE_CUOTA, loQueImpideATodas } from './cuotasPorFacturar'; // SCRUM-2198ar

/**
 * `vencida` incluye a las que pasan del máximo: quien pide las vencidas las quiere todas. `sin_fecha` no es de una revisión, sino de una
 * instalación que no tiene ninguna (SCRUM-2198as): traída de un Excel sin fecha, no salía en ninguna lista de lo que toca.
 */
export const ESTADO = ['pasa_del_maximo', 'vencida', 'a_punto', 'mas_adelante', 'en_pausa', 'sin_fecha'] as const;
type Estado = (typeof ESTADO)[number];
const SIN_PAUSADAS: Estado[] = ['pasa_del_maximo', 'vencida', 'a_punto', 'mas_adelante'];
const DIAS_A_PUNTO = 30;
export const VISITA = ['sin', 'con'] as const;
export const ORDEN = ['vence', 'cliente', 'poblacion'] as const;
/** «Voy yo»: visita puesta sin técnico. El propietario no tiene ficha de técnico, así que no hay nombre que dar. */
const PROPIETARIO = '0';

/** Lo puesto en cada filtro, ya leído. Lo que no viene no filtra. */
type Puesto<K extends string> = { [k in K]?: string[] | undefined };
type Comunes = { q?: string | undefined; clienteTexto?: string | undefined; poblacionTexto?: string | undefined; pagina: number };

// ── Las opciones ─────────────────────────────────────────────────────────────────────────────────────

type Valor = { valor: string; nombre: string };
export type Opcion = Valor & { n: number };
/** Un filtro: qué valores tiene cada fila. `fijas` salen siempre y en ese orden, aunque no haya ninguna. */
type Filtro<F> = { de: (fila: F) => Valor[]; fijas?: readonly string[] };

const ordenEs = new Intl.Collator('es', { numeric: true });
/** Lo que no tiene nombre, al final. */
const porNombre = (a: Valor, b: Valor) => Number(a.nombre === '') - Number(b.nombre === '') || ordenEs.compare(a.nombre, b.nombre) || ordenEs.compare(a.valor, b.valor);
const codigo = (valor: string): Valor => ({ valor, nombre: valor });

/**
 * Deja las filas que cumplen TODOS los filtros. En un filtro con opciones marcadas y texto escrito, vale cualquiera de
 * los dos. Y cuenta cada opción con las que cumplen los DEMÁS. Una opción sin
 * filas no sale, salvo que esté elegida: si no, no se podría quitar.
 */
function filtrar<F, K extends string>(
  filas: F[], filtros: Record<K, Filtro<F>>, elegidos: Puesto<NoInfer<K>>, textos: { [k in NoInfer<K>]?: string | undefined },
) {
  const llanos = new Map<string, string>(); // el mismo nombre sale en muchas filas: se le quitan las tildes una vez
  const llano = (nombre: string) => llanos.get(nombre) ?? (llanos.set(nombre, sinTildes(nombre)).get(nombre) as string);
  const nombres = Object.keys(filtros) as K[];
  const puestos = Object.fromEntries(nombres.map((k) => [k, elegidos[k] && new Set(elegidos[k])])) as Record<K, Set<string> | undefined>;
  const cuenta = Object.fromEntries(nombres.map((k) => [k, new Map((filtros[k].fijas ?? []).map((v) => [v, { ...codigo(v), n: 0 }]))])) as Record<K, Map<string, Opcion>>;
  const quedan = filas.filter((fila) => {
    const suyos = nombres.map((k) => filtros[k].de(fila));
    const falla = nombres.map((k, i) => {
      const [marcadas, texto] = [puestos[k], textos[k]];
      return !!(marcadas || texto) && !suyos[i].some((v) => marcadas?.has(v.valor) || (!!texto && llano(v.nombre).includes(texto)));
    });
    const fallos = falla.filter(Boolean).length;
    nombres.forEach((k, i) => {
      const cuentaAqui = fallos === 0 || (fallos === 1 && falla[i]);
      for (const v of suyos[i]) {
        if (!cuentaAqui && !puestos[k]?.has(v.valor)) continue;
        const opcion = cuenta[k].get(v.valor) ?? { ...v, n: 0 };
        if (cuentaAqui) opcion.n += 1;
        cuenta[k].set(v.valor, opcion);
      }
    });
    return fallos === 0;
  });
  const opciones = Object.fromEntries(nombres.map((k) => {
    const suyas = [...cuenta[k].values()];
    return [k, filtros[k].fijas ? suyas : suyas.sort(porNombre)];
  })) as Record<K, Opcion[]>;
  return { quedan, opciones };
}

const claveDeTexto = (texto: string) => sinTildes(texto.replace(/\s+/g, ' ').trim());

/** «Getafe», «GETAFE» y «getafe » son la misma opción, con la forma más usada. Vacío es una opción propia. */
function opcionesDeTexto(textos: (string | null)[]): (texto: string | null) => Valor[] {
  const formas = new Map<string, Map<string, number>>();
  for (const t of textos) {
    const suyas = formas.get(claveDeTexto(t ?? '')) ?? new Map<string, number>();
    formas.set(claveDeTexto(t ?? ''), suyas.set(t?.trim() ?? '', (suyas.get(t?.trim() ?? '') ?? 0) + 1));
  }
  const elegida = new Map([...formas].map(([clave, suyas]) => {
    const [[nombre]] = [...suyas].sort(([a, x], [b, y]) => y - x || ordenEs.compare(a, b));
    return [clave, { valor: nombre, nombre }];
  }));
  return (texto) => [elegida.get(claveDeTexto(texto ?? '')) ?? []].flat();
}
/** Lo elegido en un filtro de texto, dicho como lo dice la opción. Lo que no hay se queda y no casa con nada. */
const elegidosDeTexto = (elegidos: string[] | undefined, de: (t: string) => Valor[]) => elegidos?.map((t) => de(t)[0]?.valor ?? t);

// ── Las filas ────────────────────────────────────────────────────────────────────────────────────────

/** La población del sitio y, si no la tiene, la de la ficha del cliente. Si no hay ninguna, no se adivina de la dirección. */
const poblacion = (sitio: string | null | undefined, cliente: string | null) => sitio?.trim() || cliente?.trim() || null;

/** Las instalaciones de la empresa con lo que hace falta para filtrar: un detector no es una instalación. */
async function instalacionesParaFiltrar(where: { merchantId: number; parentId: null; customerId?: number }) {
  const [filas, sitios] = await Promise.all([
    prisma.equipment.findMany({
      where, orderBy: { id: 'asc' },
      select: { id: true, name: true, type: true, contractRef: true, customerId: true, customerSiteId: true, externalRef: true, serialNumber: true, location: true, customer: { select: { name: true, billingCity: true } } },
    }),
    prisma.customerSite.findMany({ where: { merchantId: where.merchantId }, select: { id: true, city: true, address: true } }),
  ]);
  const porId = new Map(sitios.map((s) => [s.id, s]));
  return filas.map(({ customer, ...f }) => {
    const suSitio = porId.get(f.customerSiteId as number);
    return {
      ...f, customerName: customer.name, city: poblacion(suSitio?.city, customer.billingCity),
      // `location` también trae direcciones: las del Excel que no tenían sitio. La referencia que pone YaQu no la ve nadie.
      buscable: [suSitio?.address ?? '', f.location ?? '', f.serialNumber ?? '', f.externalRef?.startsWith(REFERENCIA_NUESTRA) ? '' : f.externalRef ?? '',
        f.name, customer.name, f.contractRef ?? ''].map(sinTildes),
    };
  });
}
const contiene = (q: string | undefined) => (fila: { buscable: string[] }) => !q || fila.buscable.some((t) => t.includes(q));
const pagina = <F>(filas: F[], n: number) => filas.slice((n - 1) * POR_PAGINA, n * POR_PAGINA);

type DeInstalaciones = Puesto<'clientes' | 'poblaciones' | 'tipos'> & Comunes & { customerId?: number | undefined };

export async function listaDeInstalaciones(merchantId: number, puesto: DeInstalaciones) {
  const where = { merchantId, parentId: null, ...(puesto.customerId && { customerId: puesto.customerId }) };
  const todas = await instalacionesParaFiltrar(where);
  const [porPoblacion, porTipo] = [opcionesDeTexto(todas.map((i) => i.city)), opcionesDeTexto(todas.map((i) => i.type))];
  const { quedan, opciones } = filtrar(todas.filter(contiene(puesto.q)), {
    clientes: { de: (i) => [{ valor: String(i.customerId), nombre: i.customerName }] },
    poblaciones: { de: (i) => porPoblacion(i.city) },
    tipos: { de: (i) => porTipo(i.type) },
  }, {
    clientes: puesto.clientes, poblaciones: elegidosDeTexto(puesto.poblaciones, porPoblacion), tipos: elegidosDeTexto(puesto.tipos, porTipo),
  }, { clientes: puesto.clienteTexto, poblaciones: puesto.poblacionTexto });
  const deLaPagina = pagina(quedan, puesto.pagina);
  const ids = deLaPagina.map((i) => i.id);
  const [fichas, cuantos] = await Promise.all([
    instalacionesConNombres({ ...where, id: { in: ids } }),
    prisma.equipment.groupBy({ by: ['parentId'], where: { merchantId, parentId: { in: ids } }, _count: { _all: true } }),
  ]);
  const ciudad = new Map(deLaPagina.map((i) => [i.id, i.city]));
  const elementos = new Map(cuantos.map((c) => [c.parentId, c._count._all]));
  return {
    total: quedan.length, porPagina: POR_PAGINA,
    instalaciones: fichas.map((i) => ({ ...i, city: ciudad.get(i.id) ?? null, elementCount: elementos.get(i.id) ?? 0 })),
    opciones,
  };
}

/** Quién va a cada visita abierta, el principal primero. Sin nadie, va el propietario. */
async function quienVa(merchantId: number) {
  const [trabajos, equipo] = await Promise.all([
    prisma.job.findMany({
      where: { merchantId, maintenancePlanId: { not: null }, ...VISITA_ABIERTA }, orderBy: { id: 'asc' },
      select: { status: true, maintenancePlanId: true, assignedUserId: true, assignees: { select: { teamMemberId: true } } },
    }),
    prisma.teamMember.findMany({ where: { merchantId }, select: { id: true, name: true } }),
  ]);
  const nombre = new Map(equipo.map((t) => [t.id, t.name]));
  return new Map(trabajos.filter(sigueAbierta).map((t) => {
    // Un trabajo asignado solo por la columna, sin filas en la tabla, también lo tiene alguien (`leerAsignados`).
    const ids = new Set([t.assignedUserId ?? [], t.assignees.map((a) => a.teamMemberId).sort((a, b) => a - b)].flat());
    return [t.maintenancePlanId, [...ids].flatMap((id) => (nombre.has(id) ? { id, name: nombre.get(id) as string } : []))];
  }));
}

type DeRevisiones = Puesto<'estado' | 'clientes' | 'poblaciones' | 'listas' | 'tecnicos' | 'visita'> & Comunes & {
  listaTexto?: string | undefined; tecnicoTexto?: string | undefined; desde?: string | undefined; hasta?: string | undefined; orden: (typeof ORDEN)[number];
};
const sumarDias = (dia: string, dias: number) => new Date(aFecha(dia).getTime() + dias * 86_400_000).toISOString().slice(0, 10);

/** La forma de una revisión, para la instalación que no tiene ninguna. */
const SIN_REVISION = {
  id: null, checklistId: null, title: '', intervalMonths: null, maxIntervalMonths: null, active: true, lastDoneOn: null, nextDueOn: null, limitOn: null, pastLimit: false, openVisit: null,
};

/**
 * El buscador de lo que vence. Cada revisión está en un estado: en pausa, manda sobre la fecha; pasada del máximo,
 * cuando han pasado más meses de los que admite su plan; vencida, ANTES de hoy; a punto, de hoy a dentro de 30 días; y
 * más adelante. Sin pedir ninguno, todas menos las pausadas y las que no tienen revisión.
 */
export async function buscarRevisiones(merchantId: number, ahora: Date, puesto: DeRevisiones) {
  const [zona, planes, instalaciones, tecnicos, listas] = await Promise.all([
    zonaDeLaEmpresa(merchantId),
    prisma.maintenancePlan.findMany({ where: { merchantId, ...SOLO_REVISIONES }, orderBy: [{ nextDueAt: 'asc' }, { id: 'asc' }], select: COLUMNAS_DE_PLAN }),
    instalacionesParaFiltrar({ merchantId, parentId: null }),
    quienVa(merchantId),
    prisma.maintenanceChecklist.findMany({ where: { merchantId }, select: { id: true, name: true } }),
  ]);
  const hoy = diaNaturalEn(ahora, zona);
  const aPuntoHasta = sumarDias(hoy, DIAS_A_PUNTO);
  const estadoDe = (p: ReturnType<typeof planParaFuera>): Estado => {
    if (!p.active) return 'en_pausa';
    if (p.limitOn !== null && p.limitOn < hoy) return 'pasa_del_maximo';
    if (p.nextDueOn < hoy) return 'vencida';
    return p.nextDueOn <= aPuntoHasta ? 'a_punto' : 'mas_adelante';
  };

  const suya = new Map(instalaciones.map((i) => [i.id, i]));
  const nombreDeLista = new Map(listas.map((l) => [l.id, l.name]));
  // Muchas vencen el mismo día y a la misma hora, y preguntarle a la zona qué día es cuesta más que todo lo demás.
  const dias = new Map<number, string>();
  const diaDe = (cuando: Date) => dias.get(cuando.getTime()) ?? (dias.set(cuando.getTime(), diaNaturalEn(cuando, zona)).get(cuando.getTime()) as string);
  const filas = planes.map((plan) => {
    const instalacion = suya.get(plan.equipmentId as number);
    const visto = planParaFuera(plan, zona, diaDe);
    return {
      plan, vence: visto.nextDueOn, estado: estadoDe(visto), city: instalacion?.city ?? null, customerId: plan.customerId, equipmentId: plan.equipmentId, customerName: instalacion?.customerName ?? '',
      buscable: instalacion?.buscable ?? [], tecnicos: tecnicos.get(plan.id), // sin visita, `undefined`; con ella y vacío, el propietario
    };
  });
  const conRevision = new Set(planes.map((p) => p.equipmentId));
  const sinRevision = instalaciones.filter((i) => !conRevision.has(i.id)).map((i) => ({
    plan: null, vence: '', estado: 'sin_fecha' as const, city: i.city, customerId: i.customerId, customerName: i.customerName, buscable: i.buscable, tecnicos: undefined, equipmentId: i.id,
  }));
  const todas = [...filas, ...sinRevision]; // detrás: ordenar es estable
  const porPoblacion = opcionesDeTexto(todas.map((f) => f.city));
  const enFecha = (f: { vence: string }) => (f.vence !== '' || !(puesto.desde || puesto.hasta)) && (!puesto.desde || f.vence >= puesto.desde) && (!puesto.hasta || f.vence <= puesto.hasta);
  const { quedan, opciones } = filtrar(todas.filter(contiene(puesto.q)).filter(enFecha), {
    estado: { fijas: ESTADO, de: (f) => (f.estado === 'pasa_del_maximo' ? [codigo(f.estado), codigo('vencida')] : [codigo(f.estado)]) },
    clientes: { de: (f) => [{ valor: String(f.customerId), nombre: f.customerName }] },
    poblaciones: { de: (f) => porPoblacion(f.city) },
    listas: { de: ({ plan }) => (plan === null || plan.checklistId === null ? [] : [{ valor: String(plan.checklistId), nombre: nombreDeLista.get(plan.checklistId) ?? '' }]) },
    tecnicos: { de: ({ tecnicos: van }) => (van?.length === 0 ? [{ valor: PROPIETARIO, nombre: '' }] : (van ?? []).map((t) => ({ valor: String(t.id), nombre: t.name }))) },
    visita: { fijas: VISITA, de: (f) => (f.plan ? [codigo(f.tecnicos ? 'con' : 'sin')] : []) },
  }, {
    estado: puesto.estado ?? SIN_PAUSADAS, clientes: puesto.clientes, poblaciones: elegidosDeTexto(puesto.poblaciones, porPoblacion),
    listas: puesto.listas, tecnicos: puesto.tecnicos, visita: puesto.visita,
  }, { clientes: puesto.clienteTexto, poblaciones: puesto.poblacionTexto, listas: puesto.listaTexto, tecnicos: puesto.tecnicoTexto });
  // Ya vienen por fecha: ordenar es estable, y dentro de un cliente o de una población sigue primero lo que vence antes.
  if (puesto.orden === 'cliente') quedan.sort((a, b) => ordenEs.compare(a.customerName, b.customerName) || a.customerId - b.customerId);
  if (puesto.orden === 'poblacion') quedan.sort((a, b) => porNombre(porPoblacion(a.city)[0], porPoblacion(b.city)[0]));

  const sinFecha = opciones.estado.splice(ESTADO.indexOf('sin_fecha'), 1)[0].n;
  const deLaPagina = pagina(quedan, puesto.pagina);
  const sinPlan = deLaPagina.flatMap((f) => (f.plan ? [] : [f.equipmentId as number]));
  const [revision, fichas] = await Promise.all([
    revisionesParaFuera(merchantId, deLaPagina.flatMap((f) => f.plan ?? []), zona),
    sinPlan.length > 0 ? instalacionesConNombres({ merchantId, id: { in: sinPlan } }) : [],
  ]);
  const ficha = new Map(fichas.map((i) => [i.id, i]));
  return {
    hoy, porPagina: POR_PAGINA, total: quedan.length,
    revisiones: deLaPagina.map((f) => {
      const vista = f.plan ? revision.get(f.plan.id)! : { ...SIN_REVISION, customerId: f.customerId, equipmentId: f.equipmentId, installation: ficha.get(f.equipmentId as number) ?? null };
      // La del sitio. La de la ficha del cliente es la de facturar: puede no ser donde está la alarma.
      return { ...vista, estado: f.estado, city: f.city, address: vista.installation?.site?.address?.trim() || null, technicians: f.tecnicos ?? [] };
    }),
    opciones, ...(sinFecha > 0 && { sinFecha }), // solo si hay alguna
  };
}

// ── SCRUM-2198ar · LAS CUOTAS QUE TOCA FACTURAR ──────────────────────────────────────────────────────

type DeCuotas = Puesto<'estado' | 'clientes' | 'poblaciones'> & Comunes & { desde?: string | undefined; hasta?: string | undefined; orden: (typeof ORDEN)[number] };

/**
 * Las instalaciones con una cuota pendiente, cada una con el periodo que toca. Las fechas son las del primer día de ese periodo, y con
 * ellas puestas no salen las que aún no dicen desde cuándo se cobran. Sin pedir otro orden, primero lo que toca, y de eso lo más atrasado.
 */
export async function buscarCuotas(merchantId: number, puesto: DeCuotas) {
  const zona = await zonaDeLaEmpresa(merchantId);
  const [pendientes, instalaciones] = await Promise.all([cuotasPendientes(merchantId, zona), instalacionesParaFiltrar({ merchantId, parentId: null })]);
  const filas = instalaciones.flatMap((i) => { const cuota = pendientes.get(i.id); return cuota ? [{ ...cuota, i, buscable: i.buscable }] : []; });
  const empresa = await loQueImpideATodas(merchantId, filas.map((f) => f.i.id));
  const porPoblacion = opcionesDeTexto(filas.map((f) => f.i.city));
  const { desde, hasta, orden } = puesto;
  const enFecha = ({ periodStart: dia }: { periodStart: string | null }) => (!desde && !hasta) || (dia !== null && (!desde || dia >= desde) && (!hasta || dia <= hasta));
  const { quedan, opciones } = filtrar(filas.filter(contiene(puesto.q)).filter(enFecha), {
    estado: { fijas: ESTADO_DE_CUOTA, de: (f) => [codigo(f.estado)] },
    clientes: { de: (f) => [{ valor: String(f.i.customerId), nombre: f.i.customerName }] },
    poblaciones: { de: (f) => porPoblacion(f.i.city) },
  }, {
    estado: puesto.estado, clientes: puesto.clientes, poblaciones: elegidosDeTexto(puesto.poblaciones, porPoblacion),
  }, { clientes: puesto.clienteTexto, poblaciones: puesto.poblacionTexto });
  const cuando = (f: (typeof quedan)[number]) => f.sortOn ?? f.periodStart ?? '';
  quedan.sort((a, b) => ESTADO_DE_CUOTA.indexOf(a.estado) - ESTADO_DE_CUOTA.indexOf(b.estado) || (cuando(a) < cuando(b) ? -1 : Number(cuando(a) > cuando(b))) || a.i.id - b.i.id);
  if (orden === 'cliente') quedan.sort((a, b) => ordenEs.compare(a.i.customerName, b.i.customerName) || a.i.customerId - b.i.customerId);
  if (orden === 'poblacion') quedan.sort((a, b) => porNombre(porPoblacion(a.i.city)[0], porPoblacion(b.i.city)[0]));
  return {
    hoy: diaNaturalEn(new Date(), zona), porPagina: POR_PAGINA, total: quedan.length, ...empresa,
    cuotas: pagina(quedan, puesto.pagina).map(({ i, buscable: _buscable, sortOn: _sortOn, ...cuota }) => ({
      id: i.id, name: i.name, customerId: i.customerId, customerName: i.customerName, city: i.city, contractRef: i.contractRef, ...cuota,
    })),
    opciones,
  };
}
