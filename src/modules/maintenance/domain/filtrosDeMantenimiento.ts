// src/modules/maintenance/domain/filtrosDeMantenimiento.ts — SCRUM-2198o
//
// LAS LISTAS DE MANTENIMIENTOS, FILTRADAS EN EL SERVIDOR: lo que vence y las instalaciones, con las opciones de cada
// filtro y cuántas hay de cada una.
//
// Se traen las filas de la empresa con lo justo y se filtra aquí, no en SQL. Cada opción cuenta con los DEMÁS filtros
// puestos: en SQL sería una consulta por filtro. Y buscar sin tildes pide una extensión que la base no tiene.
// Los textos son códigos o datos del profesional: las frases las pone la pantalla.
import { prisma } from '../../../core/db/prisma';
import { diaNaturalEn, inicioDelDiaEn } from '../../../core/zonaDelMerchant';
import { sinTildes } from '../../../core/texto/sinTildes';
import {
  COLUMNAS_DE_PLAN, instalacionesConNombres, planParaFuera, POR_PAGINA, SOLO_REVISIONES, sumarMeses, VISITA_ABIERTA,
  visitasAbiertas, zonaDeLaEmpresa,
} from './agendaRevisiones';

export const CUANDO = ['vencidas', 'este_mes', 'proximas', 'en_pausa'] as const;
type Cuando = (typeof CUANDO)[number];
const SIN_PAUSADAS: Cuando[] = ['vencidas', 'este_mes', 'proximas'];
export const VISITA = ['sin', 'con'] as const;
/** «Voy yo»: visita puesta sin técnico. El propietario no tiene ficha de técnico, así que no hay nombre que dar. */
const PROPIETARIO = '0';

/** Lo elegido en cada filtro, ya leído. Lo que no viene no filtra. */
export type Elegidos<K extends string> = { [k in K]?: string[] | undefined } & { q?: string | undefined; pagina: number };

// ── Las opciones ─────────────────────────────────────────────────────────────────────────────────────

type Valor = { valor: string; nombre: string };
export type Opcion = Valor & { n: number };
/** Un filtro: qué valores tiene cada fila. `fijas` salen siempre y en ese orden, aunque no haya ninguna. */
type Filtro<F> = { de: (fila: F) => Valor[]; fijas?: readonly string[] };

const ordenEs = new Intl.Collator('es', { numeric: true });
const porNombre = (a: Valor, b: Valor) => Number(a.nombre === '') - Number(b.nombre === '') || ordenEs.compare(a.nombre, b.nombre) || ordenEs.compare(a.valor, b.valor);
const codigo = (valor: string): Valor => ({ valor, nombre: valor });

/**
 * Deja las filas que cumplen TODOS los filtros, y cuenta cada opción con las que cumplen los DEMÁS. Una opción sin
 * filas no sale, salvo que esté elegida: si no, no se podría quitar.
 */
function filtrar<F, K extends string>(filas: F[], filtros: Record<K, Filtro<F>>, elegidos: { [k in NoInfer<K>]?: string[] | undefined }) {
  const nombres = Object.keys(filtros) as K[];
  const puestos = Object.fromEntries(nombres.map((k) => [k, elegidos[k] && new Set(elegidos[k])])) as Record<K, Set<string> | undefined>;
  const cuenta = Object.fromEntries(nombres.map((k) => [k, new Map((filtros[k].fijas ?? []).map((v) => [v, { ...codigo(v), n: 0 }]))])) as Record<K, Map<string, Opcion>>;
  const quedan = filas.filter((fila) => {
    const suyos = nombres.map((k) => filtros[k].de(fila));
    const falla = nombres.map((k, i) => !!puestos[k] && !suyos[i].some((v) => puestos[k]!.has(v.valor)));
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

/** Los valores van separados por comas en la dirección: la de «Palmas, Las» pasa a espacio, y al comparar da igual. */
const sinComas = (texto: string) => texto.replace(/[\s,]+/g, ' ').trim();
export const claveDeTexto = (texto: string) => sinTildes(sinComas(texto));

/** «Getafe», «GETAFE» y «getafe » son la misma opción, con la forma más usada. Vacío es una opción propia. */
function opcionesDeTexto(textos: (string | null)[]): (texto: string | null) => Valor[] {
  const formas = new Map<string, Map<string, number>>();
  for (const t of textos) {
    const suyas = formas.get(claveDeTexto(t ?? '')) ?? new Map<string, number>();
    formas.set(claveDeTexto(t ?? ''), suyas.set(t?.trim() ?? '', (suyas.get(t?.trim() ?? '') ?? 0) + 1));
  }
  const elegida = new Map([...formas].map(([clave, suyas]) => {
    const [[nombre]] = [...suyas].sort(([a, x], [b, y]) => y - x || ordenEs.compare(a, b));
    return [clave, { valor: clave && sinComas(nombre), nombre: clave && nombre }];
  }));
  return (texto) => [elegida.get(claveDeTexto(texto ?? '')) ?? []].flat();
}
/** Lo elegido en un filtro de texto, dicho como lo dice la opción. Lo que no hay se queda y no casa con nada. */
const elegidosDeTexto = (elegidos: string[] | undefined, de: (t: string) => Valor[]) => elegidos?.map((t) => de(t)[0]?.valor ?? t);

// ── Las filas ────────────────────────────────────────────────────────────────────────────────────────

/** La población del sitio y, si no la tiene, la de la ficha del cliente. Si no hay ninguna, no se adivina de la dirección. */
const poblacion = (sitio: string | null | undefined, cliente: string | null) => sitio?.trim() || cliente?.trim() || null;

/** Las instalaciones de la empresa con lo que hace falta para filtrar: un detector no es una instalación. */
async function instalacionesParaFiltrar(merchantId: number) {
  const [filas, sitios] = await Promise.all([
    prisma.equipment.findMany({
      where: { merchantId, parentId: null }, orderBy: { id: 'asc' },
      select: { id: true, name: true, type: true, contractRef: true, customerId: true, customerSiteId: true, customer: { select: { name: true, billingCity: true } } },
    }),
    prisma.customerSite.findMany({ where: { merchantId }, select: { id: true, city: true } }),
  ]);
  const ciudad = new Map(sitios.map((s) => [s.id, s.city]));
  return filas.map(({ customer, ...f }) => ({
    ...f, customerName: customer.name, city: poblacion(ciudad.get(f.customerSiteId as number), customer.billingCity),
    buscable: [f.name, customer.name, f.contractRef ?? ''].map(sinTildes),
  }));
}
const contiene = (q: string | undefined) => (fila: { buscable: string[] }) => !q || fila.buscable.some((t) => t.includes(q));
const pagina = <F>(filas: F[], n: number) => filas.slice((n - 1) * POR_PAGINA, n * POR_PAGINA);

export type FiltroDeInstalaciones = 'clientes' | 'poblaciones' | 'tipos';

export async function listaDeInstalaciones(merchantId: number, elegidos: Elegidos<FiltroDeInstalaciones>) {
  const todas = await instalacionesParaFiltrar(merchantId);
  const [porPoblacion, porTipo] = [opcionesDeTexto(todas.map((i) => i.city)), opcionesDeTexto(todas.map((i) => i.type))];
  const { quedan, opciones } = filtrar(todas.filter(contiene(elegidos.q)), {
    clientes: { de: (i) => [{ valor: String(i.customerId), nombre: i.customerName }] },
    poblaciones: { de: (i) => porPoblacion(i.city) },
    tipos: { de: (i) => porTipo(i.type) },
  }, { clientes: elegidos.clientes, poblaciones: elegidosDeTexto(elegidos.poblaciones, porPoblacion), tipos: elegidosDeTexto(elegidos.tipos, porTipo) });
  const deLaPagina = pagina(quedan, elegidos.pagina);
  const ids = deLaPagina.map((i) => i.id);
  const [fichas, cuantos] = await Promise.all([
    instalacionesConNombres({ merchantId, id: { in: ids } }),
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
      select: { maintenancePlanId: true, assignedUserId: true, assignees: { select: { teamMemberId: true } } },
    }),
    prisma.teamMember.findMany({ where: { merchantId }, select: { id: true, name: true } }),
  ]);
  const nombre = new Map(equipo.map((t) => [t.id, t.name]));
  return new Map(trabajos.map((t) => {
    // Un trabajo asignado solo por la columna, sin filas en la tabla, también lo tiene alguien (`leerAsignados`).
    const ids = new Set([t.assignedUserId ?? [], t.assignees.map((a) => a.teamMemberId).sort((a, b) => a - b)].flat());
    return [t.maintenancePlanId, [...ids].flatMap((id) => (nombre.has(id) ? { id, name: nombre.get(id) as string } : []))];
  }));
}

export type FiltroDeRevisiones = 'cuando' | 'clientes' | 'poblaciones' | 'listas' | 'tecnicos' | 'visita';

/**
 * Lo que vence. Vencida es ANTES de hoy; este mes, de hoy al último día; próxima, después; y en pausa, esté donde esté
 * su fecha. Sin decir cuándo, las tres primeras.
 */
export async function listaDeRevisiones(merchantId: number, ahora: Date, elegidos: Elegidos<FiltroDeRevisiones> & { orden: 'vence' | 'cliente' }) {
  const [zona, planes, instalaciones, tecnicos, listas] = await Promise.all([
    zonaDeLaEmpresa(merchantId),
    prisma.maintenancePlan.findMany({ where: { merchantId, ...SOLO_REVISIONES }, orderBy: [{ nextDueAt: 'asc' }, { id: 'asc' }], select: COLUMNAS_DE_PLAN }),
    instalacionesParaFiltrar(merchantId),
    quienVa(merchantId),
    prisma.maintenanceChecklist.findMany({ where: { merchantId }, select: { id: true, name: true } }),
  ]);
  const hoy = diaNaturalEn(ahora, zona);
  const desdeHoy = inicioDelDiaEn(hoy, zona);
  const mesQueViene = inicioDelDiaEn(sumarMeses(`${hoy.slice(0, 7)}-01`, 1), zona);
  const cuandoVence = (p: { active: boolean; nextDueAt: Date }): Cuando =>
    !p.active ? 'en_pausa' : p.nextDueAt < desdeHoy ? 'vencidas' : p.nextDueAt < mesQueViene ? 'este_mes' : 'proximas';

  const suya = new Map(instalaciones.map((i) => [i.id, i]));
  const nombreDeLista = new Map(listas.map((l) => [l.id, l.name]));
  const filas = planes.map((plan) => {
    const instalacion = suya.get(plan.equipmentId as number);
    return {
      plan, cuando: cuandoVence(plan), city: instalacion?.city ?? null, customerName: instalacion?.customerName ?? '',
      buscable: instalacion?.buscable ?? [], tecnicos: tecnicos.get(plan.id), // sin visita, `undefined`; con ella y vacío, el propietario
    };
  });
  const porPoblacion = opcionesDeTexto(filas.map((f) => f.city));
  const { quedan, opciones } = filtrar(filas.filter(contiene(elegidos.q)), {
    cuando: { fijas: CUANDO, de: (f) => [codigo(f.cuando)] },
    clientes: { de: (f) => [{ valor: String(f.plan.customerId), nombre: f.customerName }] },
    poblaciones: { de: (f) => porPoblacion(f.city) },
    listas: { de: ({ plan: { checklistId } }) => (checklistId === null ? [] : [{ valor: String(checklistId), nombre: nombreDeLista.get(checklistId) ?? '' }]) },
    tecnicos: { de: ({ tecnicos: van }) => (van?.length === 0 ? [{ valor: PROPIETARIO, nombre: '' }] : (van ?? []).map((t) => ({ valor: String(t.id), nombre: t.name }))) },
    visita: { fijas: VISITA, de: (f) => [codigo(f.tecnicos ? 'con' : 'sin')] },
  }, { ...elegidos, cuando: elegidos.cuando ?? SIN_PAUSADAS, poblaciones: elegidosDeTexto(elegidos.poblaciones, porPoblacion) });
  // Ya vienen por fecha: ordenar es estable, y dentro de un cliente sigue primero lo que vence antes.
  if (elegidos.orden === 'cliente') quedan.sort((a, b) => ordenEs.compare(a.customerName, b.customerName) || a.plan.customerId - b.plan.customerId);

  const deLaPagina = pagina(quedan, elegidos.pagina);
  const [fichas, visitas] = await Promise.all([
    instalacionesConNombres({ merchantId, id: { in: deLaPagina.map((f) => f.plan.equipmentId as number) } }),
    visitasAbiertas(prisma, merchantId, deLaPagina.map((f) => f.plan.id)),
  ]);
  const ficha = new Map(fichas.map((i) => [i.id, i]));
  return {
    hoy, porPagina: POR_PAGINA, total: quedan.length,
    totales: Object.fromEntries(opciones.cuando.map((o) => [o.valor, o.n])) as Record<Cuando, number>,
    revisiones: deLaPagina.map((f) => ({
      ...planParaFuera(f.plan, zona), cuando: f.cuando, city: f.city, technicians: f.tecnicos ?? [],
      openVisit: visitas.get(f.plan.id) ?? null, installation: ficha.get(f.plan.equipmentId as number) ?? null,
    })),
    opciones,
  };
}
