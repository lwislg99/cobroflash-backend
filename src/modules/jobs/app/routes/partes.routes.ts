// src/modules/jobs/app/routes/partes.routes.ts — SCRUM-652 (T3 fase C) · EL LLAMADOR DEL PARTE.
//
// El dominio (`parteTrabajo.ts`) llevaba desde la fase B construido, probado y SIN CONSUMIDOR:
// declarado en el trinquete de SCRUM-411 esperando este gate. Esto es el gate.
//
// El PARTE es documento NO FISCAL (regla 24), igual que el albarán: ni se sella contra VeriFactu
// ni sustituye a nada. Facturar desde el parte es T8 y está BLOQUEADO — aquí no hay ni un camino
// que lleve a emitir.
//
// Tenancy SIEMPRE `findFirst { id, merchantId }` → 404 (regla 2).
//
// ─────────────────────────────────────────────────────────────────────────────────────────
// 🔴 LO QUE DECIDE ESTE FICHERO: LOS IMPORTES NO SALEN DE AQUÍ. NUNCA.
//
// En el parte real firmado, la columna IMPORTE está EN BLANCO. El técnico firma en la obra sin
// precios y el jefe los pone en la oficina después. Así que este router **no tiene modo oficina**:
// no hay parámetro que lo desbloquee, no hay rama que los añada, y `serializeParteParaElTecnico`
// se construye con `lineasParaElTecnico`, que devuelve tres campos y ninguno es un precio.
//
// Es el mismo mecanismo que el albarán usa para firmar en el aparato: **que los importes no
// LLEGUEN a la pantalla es lo que hace imposible que se pinten por descuido.** Una pantalla que
// los recibe y decide no enseñarlos está a un `console.log` de enseñarlos. Una pantalla que nunca
// los recibe no puede enseñarlos ni queriendo.
//
// La pantalla de la oficina —la que sí valora— es otra ruta y otro ticket. Cuando llegue, tendrá
// que pedir los precios explícitamente, y eso se verá en su diff.
import { logoConTope, tamanoDelLogoEnDocumento } from '../../../../core/documentos/tamanoDelLogo'; // SCRUM-1921
import { cabeEnColumnaInt } from '../../../../core/validation/enteroDeColumna'; // SCRUM-1379
import { leerDesplazamientos, leerKilometros } from '../../domain/parteRango'; // SCRUM-1488
import { seesAllJobs, seesOnlyOwnJobs, adminOnlyParteField } from '../../../../core/http/roleCapabilities';
import { esSuyoElTrabajo, SELECT_DUENOS, whereSuyoElTrabajo } from '../../domain/accesoAlTrabajo'; // SCRUM-992
import { requireActivePlan, requireRole } from '../../../../core/http/authMiddleware';
import { bloquearTrabajoParaHijo, TrabajoDesaparecidoError } from '../../domain/cerrojoDelTrabajo'; // SCRUM-2013
import { veEconomiaDelNegocio } from '../../../../core/visibilidadEconomica'; // SCRUM-1994b
import { cuentaDeGastosDelTrabajo, quoteIdsDelTrabajo } from '../../../expenses/domain/expenses.service'; // SCRUM-1994b
import { randomUUID } from 'node:crypto';
import type { Prisma } from '@prisma/client';
import { Router, type NextFunction, type Response } from 'express';
import { firmaAdmisible } from '../../../../core/imagenes/imagenLegible'; // SCRUM-2196
import { prisma } from '../../../../core/db/prisma';
import {
  BLOQUES_PARTE,
  TIPOS_PARTE,
  casarLineasPorIdentidad,
  idDeLinea,
  computeParteContentHash,
  lineasParaElTecnico,
  puedeEditarContenido,
  puedeEditarPrecios,
  estadoTrasFirmar,
  permisoDeCampos,
  puedeFirmarse,
  puedeFirmarCliente,
  puedeFirmarTecnico,
  firmasCompletas,
  lineasSinValorar, // SCRUM-1908 (antes, local de este fichero)
  type BloqueParte,
  type EstadoParte,
  type LineaParte,
  type TipoParte,
} from '../../domain/parteTrabajo';
import { tipoParteDesdeIntervencion } from '../../domain/tipoParteDelTrabajo'; // SCRUM-1674
import { visitaDelParte, type VisitaDelParte } from '../../domain/visitaDelParte'; // SCRUM-1697 (b)
import { siguienteNumeroParte } from '../../domain/parteNumero';
import { diaDeLaRevision, empezarTrabajoAlAbrirParte, firmarYCompletarRevision } from '../../domain/job.service'; // SCRUM-1900 (obra B) · SCRUM-2198g
import { algoContestado, conLaFichaDeAhora, contestarLista, guardarLaFicha, listaDeAntesDeSubir, listaDelParte, llevaLosDatosDeLasFichas, listaParaLaVisita, listaParaVer, usaLaFoto, versionDeContenido } from '../../domain/listaComprobacion'; // SCRUM-2198g
import { zonaDeLaEmpresa } from '../../../maintenance/domain/agendaRevisiones'; // SCRUM-2198g
import { recordAudit, recordAuditOrThrow } from '../../../system/audit.service'; // SCRUM-2046 · SCRUM-2198x
import { zonaDelMerchant, diaNaturalEn } from '../../../../core/zonaDelMerchant'; // SCRUM-1093
import { zonaAlPintar } from '../../../../core/zonaAlPintar'; // SCRUM-2187
import { esCerrojoSaturado, ESTADO_CERROJO_SATURADO } from '../../../invoicing/domain/cerrojoSaturado'; // SCRUM-2198u
import { vistaDeTramos, leerHora, leerMinutos, leerPared, instanteEnPared, abiertoDeOtroDia, instanteDelParo, zonaDelTramo, leerDiaDelTiempo, claveDeEnvioValida, type ZonasDeTramos } from '../../domain/parteTramos'; // SCRUM-1939
import { dniDeQuienFirma } from '../../../team/domain/dniDelTecnico'; // SCRUM-2198u
import { mantenimientosEncendidos } from '../../../maintenance/domain/mantenimientosEncendidos'; // SCRUM-2198u
import { AVISOS_DEL_DICTADO } from '../../domain/parteDictado';
import { leerQueHayQueHacerPropio, puntosDelParte } from '../../domain/parteQueHayQueHacer'; // SCRUM-1940
import { ordenarDictadoConElCerebro } from '../../domain/dictadoConElCerebro'; // SCRUM-1996 ①
import { cerebroDelComercio } from '../../../../core/cerebro/delComercio'; // SCRUM-1951: la única puerta
import { exigirNombreFirmante, resolverCalidadFirmante } from '../../domain/albaranFirmante';
import { facturarParte } from '../../../invoicing/domain/facturaDesdeParte'; // SCRUM-1780c (J1)
import { fotoYaSubida } from '../../domain/fotoDuplicada'; // SCRUM-1938: la misma idempotencia que el albarán (SCRUM-382)
import {
  FOTO_MAX_BYTES_PARTE,
  FOTO_MIME_ALLOWLIST_PARTE,
  FOTOS_MAX_CON_LISTA,
  FOTOS_MAX_POR_PARTE,
  MENSAJES_FOTOS_DEL_PARTE,
  textoDeFoto,
} from '../../domain/fotosDelParte'; // SCRUM-1938
import { datosDeAlbaranDelParte, partesEnAlbaran, type DatosDeAlbaranDelParte } from '../../domain/albaranDeEsteParte'; // SCRUM-1695
import { firmasParaVer } from '../../domain/firmasDelParte'; // SCRUM-1952
import { congelarPapel, empresaDelPapel, papelCongelado, SELECT_EMPRESA_DEL_PAPEL } from '../../domain/papelDelParte'; // SCRUM-1762ar
import { partesSinFacturar } from '../../domain/partesSinFacturar'; // SCRUM-2198
import { getEmissionMode } from '../../../invoicing/domain/emission.service'; // SCRUM-2198: solo se lee
import { generatePartePdf, type PartePdfParams } from '../../infra/partePdf.service'; // SCRUM-1952
import { envioDelParteParaVer, sendParteFirmadoWhatsApp } from '../../domain/parteWhatsApp.service'; // SCRUM-1688
import { sendFailureBody, sendSuccessBody, type SendFailureReason } from '../../../../lib/sendOutcome'; // SCRUM-1688

const router = Router();

/** El mismo tope que la firma del albarán. */
const FIRMA_MAX_CHARS = 1_400_000;

type FindParteResult =
  | { ok: true; parte: any }
  | { ok: false; status: number };

// ── 🔴 SCRUM-992 · AQUÍ NO SE COMPROBABA DE QUIÉN ERA EL TRABAJO ──────────────────────────
//
// Esta es la puerta por la que pasan las SIETE rutas de `/admin/partes/:id` —leer, editar, las dos
// firmas, el dictado y la vista de oficina— y solo filtraba por merchant (regla 2). El efecto
// medido: un técnico abría, editaba y firmaba el parte de una obra que no era suya.
//
// 🔴 EL ARREGLO VA AQUÍ Y NO EN LAS SIETE RUTAS, por la razón de `findAlbaran` (SCRUM-849): siete
// copias de una comprobación de acceso divergen, y la que se queda atrás no da error, da ACCESO.
// Una ruta nueva que use `findParte` nace protegida.
//
// «Es suyo» son los TRES ejes de SCRUM-467/650 (`esSuyoElTrabajo`), y un parte SUELTO —sin trabajo—
// NO es de ningún técnico: `ParteTrabajo` no guarda quién lo abrió, así que no se le puede atribuir.
// Decisión del orquestador (21-sep-2026): ningún parte suelto para el técnico. Con el propietario y
// el admin no cambia nada: `seesOnlyOwnJobs('admin')` es false y no se pide el trabajo.
//
// 404 y no 403, como los albaranes: el código de estado no le dice si el parte existe.
async function findParte(req: any): Promise<FindParteResult> {
  const id = Number(req.params.id);
  if (!cabeEnColumnaInt(id)) return { ok: false, status: 400 };
  const parte = await prisma.parteTrabajo.findFirst({ where: { id, merchantId: req.merchantId } });
  if (!parte) return { ok: false, status: 404 };
  if (seesOnlyOwnJobs(req.userRole)) {
    const job = parte.jobId === null || parte.jobId === undefined
      ? null
      : await prisma.job.findFirst({
        where: { id: parte.jobId, merchantId: req.merchantId },
        select: SELECT_DUENOS,
      });
    if (!esSuyoElTrabajo(job, req.teamMemberId)) return { ok: false, status: 404 };
  }
  return { ok: true, parte: { ...parte, ...(await clienteDelParte(req.merchantId, parte)) } };
}

/**
 * El nombre y el NIF del cliente, que van EN EL PAPEL; el nombre, además, ENTRA EN EL SELLO.
 *
 * SCRUM-1762ar · si el parte lleva la copia de lo que se firmó, son los de la copia. Y se leen JUNTOS, para que
 * lo que se copie al firmar sea un solo cliente aunque su ficha cambie entre medias.
 *
 * `ParteTrabajo` no declara relación con `Customer` —columna suelta, como todo `merchantId` de
 * este schema—, asi que se resuelve con una consulta aparte, y CON tenancy: un `customerId` de
 * otro merchant no puede acabar impreso en este parte.
 *
 * Devuelve `null` si no hay cliente, y `null` es un valor legitimo: un parte puede abrirse antes
 * de saber a quien se factura. Lo que NO puede es sellar un nombre inventado.
 */
async function clienteDelParte(merchantId: number, parte: any): Promise<{ clienteNombre: string | null; clienteNif: string | null }> {
  const papel = papelCongelado(parte);
  if (papel) return { clienteNombre: papel.cliente.nombre, clienteNif: papel.cliente.nif };
  if (parte.customerId === null || parte.customerId === undefined) return { clienteNombre: null, clienteNif: null };
  const c = await prisma.customer.findFirst({
    where: { id: parte.customerId, merchantId },
    select: { name: true, taxId: true },
  });
  return { clienteNombre: c?.name ?? null, clienteNif: c?.taxId ?? null };
}

/** SCRUM-1762ar · la copia que guarda la PRIMERA firma; con la segunda, `undefined`: la columna no se escribe. */
async function papelAlFirmar(merchantId: number, parte: any) {
  if (parte.contenidoHash) return undefined;
  return congelarPapel(parte, await prisma.merchant.findUnique({ where: { id: merchantId }, select: SELECT_EMPRESA_DEL_PAPEL }));
}

/**
 * SCRUM-1691 · el nombre de `clienteDelParte` para una LISTA: el mismo criterio (id + merchantId, `null` si no hay
 * o si el cliente no es de este merchant), en UNA consulta para todas las filas, no una por parte.
 */
async function nombresDeClientes(merchantId: number, customerIds: Array<number | null | undefined>): Promise<Map<number, string>> {
  const ids = [...new Set(customerIds.filter((id): id is number => id !== null && id !== undefined))];
  if (!ids.length) return new Map();
  const clientes = await prisma.customer.findMany({
    where: { id: { in: ids }, merchantId },
    select: { id: true, name: true },
  });
  return new Map(clientes.filter((c) => c.name).map((c) => [c.id, c.name as string]));
}

/** El nombre de una fila de la lista: el que se firmó (SCRUM-1762ar) o, sin copia, el de la ficha. */
function nombreEnLaLista(p: { customerId?: number | null; papelCongelado?: unknown }, nombres: Map<number, string>): string | null {
  const papel = papelCongelado(p);
  if (papel) return papel.cliente.nombre;
  return p.customerId === null || p.customerId === undefined ? null : nombres.get(p.customerId) ?? null;
}

/**
 * 🔴 LO QUE VIAJA AL MÓVIL DEL TÉCNICO. Escrito ENTERO, campo a campo.
 *
 * No es un objeto extendido menos dos claves, y no es estilo: extendiendo la fila, el día que la
 * tabla gane una columna de dinero **saldría por aquí sin que nadie lo decidiera**. Así, lo que
 * sale es exactamente lo que está escrito abajo. Es la misma razón por la que
 * `lineasCanonicasParte` escribe la lista entera en vez de borrarle dos claves.
 */
function serializeParteParaElTecnico(parte: any) {
  return {
    id: parte.id,
    jobId: parte.jobId ?? null,
    customerId: parte.customerId ?? null,
    clienteNombre: parte.clienteNombre ?? null,
    numero: parte.numero,
    fecha: parte.fecha,
    obra: parte.obra ?? null,
    referencia: parte.referencia ?? null,
    entrada: parte.entrada ?? null,
    salida: parte.salida ?? null,
    desplazamientos: parte.desplazamientos ?? null,
    kilometros: parte.kilometros === null || parte.kilometros === undefined
      ? null
      : Number(parte.kilometros),
    tecnicos: Array.isArray(parte.tecnicos) ? parte.tecnicos : [],
    tipo: parte.tipo ?? null,
    // AQUÍ, y no en la vista: `lineasParaElTecnico` devuelve {bloque, unds, descripcion}.
    // `precioUnitario` y `tipoIva` se quedan en la fila y NO cruzan el cable.
    lineas: lineasParaElTecnico(Array.isArray(parte.lineas) ? parte.lineas : []),
    notas: parte.notas ?? null,
    // SCRUM-1940 · los «qué hay que hacer» propios del parte (la tarea del TRABAJO se añade en el GET).
    queHayQueHacerPropio: puntosDelParte(parte.queHayQueHacerPropio),
    estado: parte.estado,
    firmadoAt: parte.firmadoAt ?? null,
    firmadoPorNombre: parte.firmadoPorNombre ?? null,
    firmadoPorCalidad: parte.firmadoPorCalidad ?? null,
    // SCRUM-653 · el ESTADO de las dos firmas. **Los trazos NO viajan**: la pantalla
    // necesita saber si ya se firmó y quién, no repintar la imagen — y un data-URI por
    // firma engorda cada respuesta del listado con algo que nadie mira.
    firmadoTecnicoAt: parte.firmadoTecnicoAt ?? null,
    firmadoTecnicoNombre: parte.firmadoTecnicoNombre ?? null,
    firmoElCliente: parte.firmadoAt !== null && parte.firmadoAt !== undefined,
    firmoElTecnico: parte.firmadoTecnicoAt !== null && parte.firmadoTecnicoAt !== undefined,
    firmasCompletas: firmasCompletas(parte),
    contenidoHash: parte.contenidoHash ?? null,
    contenidoVersion: parte.contenidoVersion ?? null,
    // Los dos candados VIAJAN RESUELTOS, con su motivo: la pantalla no vuelve a decidir la regla.
    // Dos sitios decidiendo lo mismo acaban discrepando, y el que se equivoca es el de la pantalla.
    puedeEditarContenido: puedeEditarContenido(parte.estado as EstadoParte),
    puedeEditarPrecios: puedeEditarPrecios(parte.estado as EstadoParte, parte.invoiceId, parte.enAlbaran === true),
  };
}

/**
 * SCRUM-1780i · lo que la OFICINA necesita en la vista del técnico (la lista y el detalle), y solo ella.
 *
 * La lista (`GET /`) y el detalle (`GET /:id`) sirven `serializeParteParaElTecnico` a TODOS los roles.
 * Para el admin se le añaden a qué factura fue el parte (`invoiceId`) y si le falta algún precio
 * (`sinValorar`): sin ellos, la fila no sabe si ofrecer «Facturar» y la pantalla tendría que pedir el
 * parte uno a uno. 🔴 Al técnico NO le llegan: esa vista no le cuenta nada de dinero ni de facturas.
 * `sinValorar` es `lineasSinValorar`, la MISMA regla que usa la vista de oficina. Y aquí NO se llama a la
 * vista de oficina: solo se sirve detrás de una ruta con gate de rol (lo vigila tecnosel/5).
 */
function datosDeOficina(parte: any, rol: unknown): { invoiceId?: number | null; sinValorar?: boolean } {
  if (!seesAllJobs(rol as any)) return {};
  return { invoiceId: parte.invoiceId ?? null, sinValorar: lineasSinValorar(Array.isArray(parte.lineas) ? parte.lineas : []) };
}

/**
 * SCRUM-1695 · si este parte tiene ya un albarán y si se puede hacer uno con él. SOLO para la oficina: al
 * técnico las claves no le viajan (como `datosDeOficina`). Si no se puede leer, el parte se abre IGUAL y
 * sin las claves: la pantalla no ofrece el botón, nunca «no hay albarán».
 */
function datosDeAlbaran(parte: any): DatosDeAlbaranDelParte | Record<string, never> {
  return typeof parte.enAlbaran === 'boolean' ? datosDeAlbaranDelParte(parte, parte.enAlbaran) : {};
}

/**
 * SCRUM-2141 · los mismos partes con `enAlbaran` leído (UNA consulta para todos). De ahí salen las claves de
 * `datosDeAlbaran` y el candado de los precios de los dos serializadores. Sólo para la oficina. Si la lectura
 * falla, los partes vuelven SIN la marca: se pueden abrir, y quien cierra la escritura es el PATCH, que
 * vuelve a mirar por su cuenta y sin poder mirar no escribe.
 */
async function conSuAlbaran(req: any, partes: any[]): Promise<any[]> {
  if (!seesAllJobs(req.userRole) || partes.length === 0) return partes;
  try {
    const conAlbaran = await partesEnAlbaran(prisma, req.merchantId, partes.map((p) => p.id));
    return partes.map((p) => ({ ...p, enAlbaran: conAlbaran.has(p.id) }));
  } catch (e: any) {
    console.error('[partes] albarán del parte:', e?.message || e);
    return partes;
  }
}

// `lineasSinValorar` vive en `domain/parteTrabajo.ts` desde SCRUM-1908: la lee también el detalle del trabajo.
/**
 * LA OTRA VISTA DEL MISMO DOCUMENTO, y por eso es OTRO serializador.
 *
 * 🔴 NO es «el del técnico con dinero», ni un modo suyo: son dos públicos distintos y la
 * separación es lo único que garantiza que un cambio en esta vista no mande importes al móvil.
 * Se escribe campo a campo por el mismo motivo que el otro: extendiendo la fila, la columna de
 * dinero que se añada mañana saldría por aquí sin que nadie lo decidiera.
 *
 * Lo que ESTA añade y la del técnico no: `precioUnitario`, `tipoIva`, el `importe` de cada línea
 * y los totales. Y `sinValorar`, que es lo que el jefe necesita para encontrar su trabajo.
 */
function serializeParteParaLaOficina(parte: any) {
  const lineas: LineaParte[] = Array.isArray(parte.lineas) ? parte.lineas : [];
  // SCRUM-1302 (A) · la marca del dato inventado (SCRUM-1266) viaja TAMBIÉN aquí. El `PATCH` con rol
  // admin responde esta vista, y la ficha del parte repinta su aviso con lo que vuelve: sin la marca,
  // el dueño que editaba la descripción veía irse el aviso aunque la base la conservaba. Se toma de
  // `lineasParaElTecnico`, la MISMA función que la sirve al técnico: una sola regla de qué queda escrito.
  const marcas = lineasParaElTecnico(lineas);
  const conImporte = lineas.map((l: any, i: number) => {
    const precio = l.precioUnitario === null || l.precioUnitario === undefined ? null : Number(l.precioUnitario);
    const unds = l.unds === null || l.unds === undefined ? null : Number(l.unds);
    // El importe es DERIVADO y viaja calculado: si lo calculara la pantalla, habría dos sitios
    // haciendo la misma multiplicación y un día darían distinto.
    const importe = precio === null || unds === null || !Number.isFinite(precio * unds)
      ? null
      : Math.round(precio * unds * 100) / 100;
    return {
      // SCRUM-889 · la oficina valora POR IDENTIDAD: si la línea ya no está, su precio no cae en otra.
      id: idDeLinea(l, i),
      bloque: l.bloque ?? null,
      unds,
      descripcion: l.descripcion ?? null,
      precioUnitario: precio,
      tipoIva: l.tipoIva === null || l.tipoIva === undefined ? null : Number(l.tipoIva),
      importe,
      ...(marcas[i]?.datosNoRespaldados ? { datosNoRespaldados: marcas[i].datosNoRespaldados } : {}),
    };
  });
  // 🔴 «SIN VALORAR» ES POR LÍNEA, NO POR PARTE: un parte con tres líneas y dos precios está sin
  // valorar, y si se contara «tiene algún precio» desaparecería de la lista del jefe a medias.
  const sinValorar = lineasSinValorar(lineas);
  const base = conImporte.reduce((t, l) => t + (l.importe ?? 0), 0);
  return {
    id: parte.id,
    jobId: parte.jobId ?? null,
    customerId: parte.customerId ?? null,
    clienteNombre: parte.clienteNombre ?? null,
    numero: parte.numero,
    fecha: parte.fecha,
    obra: parte.obra ?? null,
    referencia: parte.referencia ?? null,
    tipo: parte.tipo ?? null,
    tecnicos: Array.isArray(parte.tecnicos) ? parte.tecnicos : [],
    lineas: conImporte,
    notas: parte.notas ?? null,
    queHayQueHacerPropio: puntosDelParte(parte.queHayQueHacerPropio), // SCRUM-1940 (el PATCH del admin responde esta vista)
    estado: parte.estado,
    firmadoAt: parte.firmadoAt ?? null,
    firmadoPorNombre: parte.firmadoPorNombre ?? null,
    sinValorar,
    totalBase: Math.round(base * 100) / 100,
    puedeEditarContenido: puedeEditarContenido(parte.estado as EstadoParte),
    puedeEditarPrecios: puedeEditarPrecios(parte.estado as EstadoParte, parte.invoiceId, parte.enAlbaran === true),
    invoiceId: parte.invoiceId ?? null, // SCRUM-1780i (oficina)
  };
}

/** Las líneas tal y como llegan del técnico: sin ni un precio. */
function validarLineasDelTecnico(
  entrada: any,
): { ok: true; lineas: LineaParte[] } | { ok: false; message: string } {
  if (!Array.isArray(entrada)) return { ok: false, message: 'Las líneas tienen que venir en una lista.' };
  const lineas: LineaParte[] = [];
  for (const l of entrada) {
    const bloque = String(l?.bloque || '');
    if (!(BLOQUES_PARTE as readonly string[]).includes(bloque)) {
      return { ok: false, message: `Bloque desconocido: ${bloque || '(vacío)'}.` };
    }
    const unds = Number(l?.unds);
    if (!Number.isFinite(unds)) return { ok: false, message: 'Las unidades tienen que ser un número.' };
    const descripcion = String(l?.descripcion ?? '').trim();
    if (!descripcion) return { ok: false, message: 'Cada línea necesita una descripción.' };
    // `precioUnitario` y `tipoIva` NO se leen del cuerpo. No es que se ignoren: es que este camino
    // no los acepta. Si el técnico mandara uno, no entra — los pone la oficina, en otra pantalla.
    // SCRUM-889 · el `id` sólo sirve para CASAR con una línea guardada; no se guarda el que manda el
    // cliente (`casarLineasPorIdentidad` guarda el de la base o uno nuevo).
    const id = l?.id === undefined || l?.id === null ? undefined : String(l.id);
    // SCRUM-1266 · la marca del dato inventado viaja con su línea. Sólo si es una lista: qué queda
    // de ella lo decide `casarLineasPorIdentidad` contra la descripción (`marcaQueSigue`).
    const marca = Array.isArray(l?.datosNoRespaldados) ? { datosNoRespaldados: l.datosNoRespaldados } : {};
    lineas.push({ ...(id === undefined ? {} : { id }), bloque: bloque as BloqueParte, unds, descripcion, ...marca });
  }
  return { ok: true, lineas };
}

/** Los parámetros del sello, sacados de la fila. Un solo sitio los arma. */
function paramsDeSello(parte: any, lineas: LineaParte[]) {
  return {
    numero: parte.numero,
    fecha: parte.fecha,
    cliente: parte.clienteNombre ?? null,
    obra: parte.obra ?? null,
    referencia: parte.referencia ?? null,
    entrada: parte.entrada ?? null,
    salida: parte.salida ?? null,
    desplazamientos: parte.desplazamientos ?? null,
    kilometros:
      parte.kilometros === null || parte.kilometros === undefined ? null : Number(parte.kilometros),
    tecnicos: Array.isArray(parte.tecnicos) ? parte.tecnicos : [],
    tipo: (parte.tipo ?? null) as TipoParte | null,
    lineas,
    notas: parte.notas ?? null,
    firmadoPorNombre: parte.firmadoPorNombre ?? null,
    firmadoPorCalidad: parte.firmadoPorCalidad ?? null,
    checklist: listaDelParte(parte), // SCRUM-2198g
  };
}

// ═══════════════════════════════════════════════════════════════════════════════════════════
// SCRUM-307 (T2) · SE FIRMA LO QUE SE VIO.
//
// Al firmar se sella lo que hay en la fila EN ESE MOMENTO, y entre que se abre el parte y se firma
// la oficina puede cambiarlo: el papel quedaba firmado con algo que el cliente no leyó.
//
// El servidor manda con el parte la HUELLA de su contenido; el móvil la devuelve con la firma, sin
// calcular nada. Si ya no es la de la fila, no se firma: `409 parte_cambiado`.
//
// La huella es la MISMA cuenta que el sello (`computeParteContentHash`), así que cubre exactamente
// lo que se sella: ni precios, ni fotos, ni tiempo. Se calcula siempre desde la fila, no desde
// `contenidoHash`, para que valga igual antes y después de la primera firma.
//
// Sin huella —una pestaña de antes, o una firma que ya esperaba en un móvil— se firma como siempre.
// ═══════════════════════════════════════════════════════════════════════════════════════════
function huellaDelParte(parte: any): string {
  return computeParteContentHash(paramsDeSello(parte, Array.isArray(parte.lineas) ? parte.lineas : []), versionDeContenido(parte));
}

/** La que manda quien firma, o `null` si no manda ninguna. Lo que no sea un texto no casará con nada. */
function huellaQueSeVio(huella: unknown): string | null {
  return huella === undefined || huella === null ? null : String(huella);
}

/**
 * SCRUM-2198ae · se firmó con respuestas de la lista que aún no habían subido: la huella que viaja es la de ANTES de
 * subirlas. Si con la lista de antes el parte da esa huella, y la que hay ahora es la que se enseñó, no ha cambiado nada
 * más: vale la de ahora. En cualquier otro caso, una que no casa con nada, y se contesta `parte_cambiado`.
 */
async function huellaTrasSubirLaLista(parte: any, huella: unknown, lista: unknown): Promise<string> {
  const antes = await listaDeAntesDeSubir(prisma, parte, lista);
  return antes && huellaDelParte({ ...parte, checklist: antes }) === huellaQueSeVio(huella) ? huellaDelParte(parte) : '';
}

/**
 * SCRUM-2198g · un parte con lista se comprueba SIEMPRE dentro de la transacción, aunque quien firma no mande huella: la
 * lista se guarda a cada toque, y un guardado colado entre leer y firmar dejaría un sello que no es el de lo guardado.
 */
function huellaParaFirmar(parte: any, vista: string | null): string | null {
  return vista ?? (listaDelParte(parte) ? huellaDelParte(parte) : null);
}

/** El parte ya no es el que se vio: lo cambió alguien entre leerlo y firmarlo. */
class ParteCambiadoError extends Error {}

/**
 * Comprobar la huella y firmar tienen que ser UNA cosa: entre leer la fila y escribir la firma cabe un
 * guardado de la oficina. Por eso, con huella, se comprueba OTRA VEZ sobre la fila que devuelve la propia
 * escritura: desde ahí está cerrada para los demás, y lo que se comprueba es lo que se ha firmado. Si no
 * es lo que se vio, la transacción se deshace entera y no queda ni firma ni sello. El guardado que llegue
 * mientras tanto espera, y al entrar encuentra el parte firmado (ver el `PATCH`).
 */
async function firmarLoQueSeVio(parte: any, huellaVista: string | null, escribir: (db: any) => Promise<any>): Promise<any> {
  if (huellaVista === null) return escribir(prisma);
  return prisma.$transaction(async (tx) => {
    const firmado = await escribir(tx);
    const esLoQueSeVio = firmado.customerId === parte.customerId
      && huellaDelParte({ ...firmado, clienteNombre: parte.clienteNombre }) === huellaVista;
    if (!esLoQueSeVio) throw new ParteCambiadoError();
    return firmado;
  });
}

/** SCRUM-2198ai · con la firma queda escrito lo que se copió de las fichas; si el parte cambió entre medias, no se firma. */
async function dejarLaFicha(tx: Prisma.TransactionClient, leido: any, ahora: any): Promise<void> {
  if (!(await guardarLaFicha(tx, leido, ahora))) throw new ParteCambiadoError();
}

/** Las veces que un guardado vuelve a empezar porque el parte cambió de estado mientras viajaba. */
const REINTENTOS_DEL_GUARDADO = 3;

// ── GET /admin/partes — los partes del merchant, los más recientes primero ───────────────
//
// 🔴 SCRUM-992 · El técnico recibe SOLO los partes de sus trabajos (los tres ejes) y ninguno suelto.
// Es el mismo recorte que `findParte` aplica al abrir uno: lo que la lista no enseña, el detalle
// tampoco lo abre. Se resuelve en DOS consultas porque `ParteTrabajo.jobId` es una columna suelta,
// sin relación con `Job` (como todo `merchantId` de este schema), y el `where` no puede cruzar.
router.get('/', async (req: any, res) => {
  try {
    const where: any = { merchantId: req.merchantId };
    if (seesOnlyOwnJobs(req.userRole)) {
      const suyos = await prisma.job.findMany({
        where: { merchantId: req.merchantId, ...whereSuyoElTrabajo(req.teamMemberId) },
        select: { id: true },
      });
      where.jobId = { in: suyos.map((j) => j.id) };
    }
    const partes = await conSuAlbaran(req, await prisma.parteTrabajo.findMany({
      where,
      orderBy: [{ fecha: 'desc' }, { id: 'desc' }],
      take: 200,
    }));
    return res.json({ partes: partes.map((p) => ({ ...serializeParteParaElTecnico(p), ...datosDeOficina(p, req.userRole) })) });
  } catch (err: any) {
    console.error('[GET /admin/partes]', err?.message || err);
    return res.status(500).json({ error: 'internal_error' });
  }
});

// ── GET /admin/partes/oficina/pendientes — LO QUE FALTA POR VALORAR ──────────────────────
//
// 🔴 VA ANTES DE `/:id` A PROPÓSITO: Express casa por orden, y declarada después, «oficina»
// entraría como `:id` y esto no existiría nunca.
//
// Es la respuesta a «¿cuáles me faltan?». Sin esta lista la pantalla no sirve: el jefe tendría
// que abrir los partes uno a uno para descubrir cuál está firmado y sin precios.
//
// SCRUM-2198 · con `?vista=sin-facturar`, lo OTRO que la oficina tiene pendiente: los partes firmados, con importe
// y sin factura. Mismo rol, y solo se lee si se pide, para no cargar el recuento del menú. Qué entra lo decide
// `partesSinFacturar`; la factura se hace con el botón que ya lleva el parte. Con las facturas del negocio
// apagadas no hay lista: el mismo portón y el mismo código que `POST /:id/facturar`.
router.get('/oficina/pendientes', requireRole('admin'), async (req: any, res) => {
  try {
    if (req.query?.vista === 'sin-facturar') {
      const merchant = await prisma.merchant.findUnique({
        where: { id: req.merchantId },
        select: { id: true, email: true, country: true, flags: true, llevaLibrosPorSii: true, timezone: true },
      });
      if (!merchant || getEmissionMode(merchant) === 'receipt') {
        return res.status(409).json({ error: 'facturacion_no_disponible' });
      }
      // El total es el de la ficha del parte, calculado por la misma función que ella.
      const { partes, conPresupuesto } = await partesSinFacturar(
        prisma, req.merchantId, (p) => serializeParteParaLaOficina(p).totalBase,
      );
      const nombres = await nombresDeClientes(req.merchantId, partes.map((p) => p.customerId));
      const zona = zonaAlPintar(merchant);
      return res.json({
        partes: partes.map((p) => ({
          id: p.id,
          numero: p.numero,
          clienteNombre: nombreEnLaLista(p, nombres),
          obra: p.obra,
          firmadoDia: p.firmadoAt ? diaNaturalEn(p.firmadoAt, papelCongelado(p)?.zonas.pintar ?? zona) : null, // el día del negocio, `YYYY-MM-DD`
          total: p.total,
        })),
        conPresupuesto,
      });
    }
    const partes = await prisma.parteTrabajo.findMany({
      where: { merchantId: req.merchantId, estado: 'firmado' },
      orderBy: [{ firmadoAt: 'desc' }, { id: 'desc' }],
      take: 200,
    });
    // SCRUM-1691 · la fila trae el cliente, como al abrir el parte (`findParte`): sin esto llegaba `null`
    // y la pantalla pintaba «—».
    const nombres = await nombresDeClientes(req.merchantId, partes.map((p) => p.customerId));
    const vistos = partes.map((p) => serializeParteParaLaOficina({
      ...p,
      clienteNombre: nombreEnLaLista(p, nombres),
    }));
    // SCRUM-2143 · el que ya está en un albarán no está pendiente: su precio se pone allí (SCRUM-1695). Sin red a
    // propósito: si los albaranes no se pueden leer, la lista falla entera y la pantalla lo dice.
    // SCRUM-2145 · es la ÚNICA lectura: la de `conSuAlbaran` sobraba (y se traga el error). Los que quedan no
    // están en ningún albarán, así que el candado de sus precios es el mismo sin la marca.
    const sinPrecios = vistos.filter((p) => p.sinValorar);
    const enAlbaran = await partesEnAlbaran(prisma, req.merchantId, sinPrecios.map((p) => p.id));
    const pendientes = sinPrecios.filter((p) => !enAlbaran.has(p.id));
    // 🔴 EL SUELO VIAJA CON EL DATO: un `0` no dice si no hay ninguno o si no se supo leer. Con
    // `firmadosLeidos` al lado, «0 de 12» y «0 de 0» dejan de ser el mismo número.
    return res.json({ pendientes, firmadosLeidos: vistos.length });
  } catch (err: any) {
    console.error('[GET /admin/partes/oficina/pendientes]', err?.message || err);
    return res.status(500).json({ error: 'internal_error' });
  }
});

// ── GET /admin/partes/:id/oficina — el parte CON dinero ──────────────────────────────────
//
// Puerta aparte y `admin` a propósito: el móvil del técnico no llega aquí ni por equivocación.
// La separación no es del serializador, es de la RUTA — así no depende de un `if` que alguien
// pueda invertir sin darse cuenta.
router.get('/:id/oficina', requireRole('admin'), async (req: any, res) => {
  try {
    const found = await findParte(req);
    if (!found.ok) {
      return res.status(found.status).json({ error: found.status === 400 ? 'invalid_id' : 'not_found' });
    }
    const [parte] = await conSuAlbaran(req, [found.parte]);
    return res.json({ ...serializeParteParaLaOficina(parte), ...datosDeAlbaran(parte) });
  } catch (err: any) {
    console.error('[GET /admin/partes/:id/oficina]', err?.message || err);
    return res.status(500).json({ error: 'internal_error' });
  }
});

// ── POST /admin/partes — abrir un parte, opcionalmente colgado de un trabajo ─────────────
router.post('/', async (req: any, res) => {
  try {
    const jobId =
      req.body?.jobId === undefined || req.body?.jobId === null ? null : Number(req.body.jobId);
    if (jobId !== null && !cabeEnColumnaInt(jobId)) {
      return res.status(400).json({ error: 'invalid_job', message: 'El trabajo no es válido.' });
    }
    // 🔴 SCRUM-992 · EL TÉCNICO NO ABRE UN PARTE SIN TRABAJO. Un parte suelto no es de ningún técnico
    // (`findParte`), así que uno que lo creara ya no podría volver a abrirlo: mejor decírselo aquí. Medido
    // el 21-sep-2026: la pantalla NUNCA lo hace —su único llamador (`jobDetailView.js`) manda siempre
    // `{ jobId: job.id }`—, así que esto solo cierra la llamada directa a la API. El propietario y el
    // admin siguen pudiendo abrirlo suelto, como hasta hoy.
    if (jobId === null && seesOnlyOwnJobs(req.userRole)) {
      return res.status(400).json({ error: 'job_required' });
    }
    let customerId: number | null = null;
    // 🔴 SCRUM-1674 · LA OBRA Y EL TIPO VIENEN DEL TRABAJO, COMO LOS TÉCNICOS (SCRUM-818) Y COMO EL
    // ALBARÁN (`jobDireccion` → `obra`). Se copian UNA vez, al crear; después son campos del parte.
    //
    // ⚠️ DOC-12 (SCRUM-602, «El suelo, adoptado literal») veta DOS cosas y esto no hace ninguna:
    //   · la fuente es `Job.direccion`, la dirección de OBRA que tecleó el jefe — NUNCA la de
    //     facturación del cliente ni un sitio guardado;
    //   · si el trabajo no tiene obra, el parte nace SIN obra: no se busca otra con que rellenar.
    let obraDelTrabajo: string | null = null;
    let tipoDelTrabajo: TipoParte | null = null;
    let revision: Parameters<typeof listaParaLaVisita>[2] | null = null; // SCRUM-2198g
    let estadoAntes: string | null = null; // SCRUM-2046: en qué estado estaba el trabajo al abrir el parte
    if (jobId !== null) {
      // Tenancy también para el trabajo del que cuelga: un parte no puede nacer colgado de un
      // trabajo de otro merchant.
      const job = await prisma.job.findFirst({
        where: { id: jobId, merchantId: req.merchantId },
        include: { assignees: { select: { teamMemberId: true } } }, // SCRUM-992: el tercer eje
      });
      if (!job) return res.status(404).json({ error: 'job_not_found' });
      // …y tampoco de un trabajo AJENO: el parte que un técnico abre sobre la obra de otro es un parte
      // que él no puede volver a abrir y que el dueño de la obra encuentra en su lista sin haberlo hecho.
      if (seesOnlyOwnJobs(req.userRole) && !esSuyoElTrabajo(job, req.teamMemberId)) {
        return res.status(404).json({ error: 'job_not_found' });
      }
      customerId = job.customerId ?? null;
      estadoAntes = job.status;
      revision = job;
      obraDelTrabajo = (job.direccion ?? '').trim() || null;
      tipoDelTrabajo = tipoParteDesdeIntervencion(job.tipoIntervencion);
    }

    // El tipo elegido al abrir manda; si no se elige, el del trabajo (SCRUM-1674).
    const tipo =
      req.body?.tipo === undefined || req.body?.tipo === null ? tipoDelTrabajo : String(req.body.tipo);
    if (tipo !== null && !(TIPOS_PARTE as readonly string[]).includes(tipo)) {
      return res
        .status(400)
        .json({ error: 'tipo_invalido', message: `Tipo de intervención desconocido: ${tipo}.` });
    }

    const fecha = new Date();
    // 🔴 SCRUM-818 · LOS TÉCNICOS VIENEN PRELLENADOS DE LOS ASIGNADOS DEL TRABAJO.
    //
    // Nadie teclea lo que el sistema ya sabe: si el jefe asignó a Israel y a Miguel (SCRUM-650),
    // el parte nace con sus nombres puestos. Antes nacía con `[]` y el técnico los reescribía de
    // pie y con una mano.
    //
    // ⚠️ SE COPIA UNA VEZ, AL CREARLO, Y DESPUÉS ES UN CAMPO SUYO — no un valor derivado que se
    // recalcule. El parte es la prueba de lo que PASÓ, no el registro de lo que se planeó, y lo
    // firma un cliente que puede discutirlo. Si el técnico lo cambia porque al final fue otro,
    // **eso no es un error: es el dato**, y nada lo revierte al guardar.
    //
    // Sin Trabajo detrás, o con un Trabajo sin nadie asignado, se queda vacío —que es lo que
    // había— y lo escribe el técnico. No se inventa un nombre.
    let tecnicosDelTrabajo: string[] = [];
    if (jobId !== null) {
      const asignados = await prisma.jobAssignee.findMany({
        where: { jobId },
        select: { teamMember: { select: { name: true } } },
      });
      tecnicosDelTrabajo = asignados
        .map((a) => (a.teamMember?.name ?? '').trim())
        .filter((n) => n !== '');
    }

    const { creado, empezado } = await prisma.$transaction(async (tx) => {
      // SCRUM-2013 · el cerrojo del trabajo, PRIMERO: contra un DELETE /admin/jobs/:id simultáneo, o nace el
      // parte y el borrado lo ve (409), o el trabajo ya no está y aquí no nace nada (404 de abajo).
      if (jobId !== null) await bloquearTrabajoParaHijo(tx, jobId, req.merchantId!);
      // Ver `parteNumero.ts` para lo que esta reserva SÍ garantiza y lo que NO.
      const yaHay = await tx.parteTrabajo.findMany({
        where: { merchantId: req.merchantId },
        select: { numero: true },
      });
      // SCRUM-1093 (mismo GO que SCRUM-735 y que presupuestos y albaranes): el AÑO de la serie sale
      // de la zona de ESTE merchant, no del reloj del PROCESO (Railway va en UTC). Sin zona declarada
      // cae a 'UTC': lo mismo que producción hacía hasta hoy.
      const m = await tx.merchant.findUnique({ where: { id: req.merchantId! }, select: { timezone: true } });
      const anio = Number(diaNaturalEn(fecha, zonaDelMerchant(m)).slice(0, 4));
      const numero = siguienteNumeroParte(yaHay.map((p) => p.numero), anio);
      // 🔴 SCRUM-1900 (obra B) · ABRIR EL PRIMER PARTE ES EMPEZAR (fila L firmada nº25, SCRUM-1656).
      // En la MISMA transacción que el parte: o nacen los dos o ninguno. Condiciones y fecha, en
      // `empezarTrabajoAlAbrirParte`; el alta es la `fecha` del parte.
      let empezado = false;
      if (jobId !== null) {
        empezado = await empezarTrabajoAlAbrirParte(tx, { jobId, merchantId: req.merchantId!, alta: fecha });
      }
      // SCRUM-2198g · si el trabajo es una revisión, el parte nace con su copia de la lista: entera en la primera
      // visita y, después, solo lo que quedó sin contestar.
      const checklist = revision && await listaParaLaVisita(tx, req.merchantId!, revision);
      const creado = await tx.parteTrabajo.create({
        data: {
          merchantId: req.merchantId,
          jobId,
          customerId,
          numero,
          fecha,
          obra: obraDelTrabajo,
          tipo,
          lineas: [],
          tecnicos: tecnicosDelTrabajo,
          estado: 'borrador',
          checklist: checklist ?? undefined,
        },
      });
      return { creado, empezado };
    });
    // SCRUM-2046 · al historial del trabajo, y DESPUÉS de confirmar: si la transacción se deshace, no ha
    // empezado nada. Solo el parte que lo empieza; los siguientes no cambian el estado.
    if (empezado && estadoAntes !== null) {
      recordAudit({
        merchantId: req.merchantId,
        teamMemberId: req.teamMemberId ?? null,
        action: 'trabajo_empezado',
        entityType: 'job',
        entityId: jobId,
        meta: { antes: estadoAntes, despues: 'en_curso' },
      });
    }
    return res.status(201).json({ ...serializeParteParaElTecnico(creado), ...listaParaVer(creado) });
  } catch (err: any) {
    // SCRUM-2013 · el trabajo se borró mientras esperábamos su cerrojo: el mismo «no existe» de arriba.
    if (err instanceof TrabajoDesaparecidoError) return res.status(404).json({ error: 'job_not_found' });
    console.error('[POST /admin/partes]', err?.message || err);
    return res.status(500).json({ error: 'internal_error' });
  }
});

// ── GET /admin/partes/:id ────────────────────────────────────────────────────────────────
router.get('/:id', async (req: any, res) => {
  try {
    const found = await findParte(req);
    if (!found.ok) {
      return res.status(found.status).json({ error: found.status === 400 ? 'invalid_id' : 'not_found' });
    }
    // SCRUM-1697 (b) · «Visita {n} de {m}» (M2 del máster) sale de AQUÍ, para que la pantalla del parte
    // no tenga que leer la ficha del trabajo (guard de SCRUM-366). Se cuentan TODOS los partes del
    // trabajo —también los borradores y los que el técnico no ve en su lista—, y SOLO los de este
    // merchant: `jobId` es una columna suelta, sin relación con `Job`, y sin el filtro un parte de otra
    // cuenta con el mismo número de trabajo sumaría aquí. El orden y el recuento, en `visitaDelParte`.
    //
    // 🔴 Y esta lectura lleva SU PROPIA puerta por rol (SCRUM-992): el técnico sólo cuenta partes de un
    // trabajo que es suyo. Hoy `findParte` ya lo ha comprobado, pero el recuento no se apoya en eso: si
    // `findParte` cambia, esto no puede quedarse contando los partes de un trabajo ajeno. La pertenencia
    // se decide en CÓDIGO (`esSuyoElTrabajo`), como en `findParte`, no en un `where` con `OR`.
    //
    // SCRUM-1662 (c) · c.21964 · «Qué hay que hacer» también sale de AQUÍ y por la MISMA puerta: se LEE
    // del trabajo en cada GET (c.21892), no se copia al parte, no lleva esquema y no entra en lo que
    // firma el cliente. Sin trabajo, sin tarea o sin acceso, `null`.
    let visita: VisitaDelParte = { visitaN: null, visitaM: null };
    let puedeContar = found.parte.jobId !== null && found.parte.jobId !== undefined;
    let trabajo: { id: number; quoteId: number | null; queHayQueHacer: string | null } | null = null;
    if (puedeContar) {
      const delJob = await prisma.job.findFirst({
        where: { id: found.parte.jobId, merchantId: req.merchantId },
        select: { ...SELECT_DUENOS, id: true, quoteId: true, queHayQueHacer: true },
      });
      if (seesOnlyOwnJobs(req.userRole)) puedeContar = esSuyoElTrabajo(delJob, req.teamMemberId);
      trabajo = delJob;
    }
    const queHayQueHacer = puedeContar ? (trabajo?.queHayQueHacer ?? null) : null;
    if (puedeContar) {
      const delTrabajo = await prisma.parteTrabajo.findMany({
        where: { merchantId: req.merchantId, jobId: found.parte.jobId },
        select: { id: true, fecha: true, numero: true },
      });
      visita = visitaDelParte(found.parte.id, delTrabajo);
    }
    // SCRUM-1994b · LA CUENTA DE GASTOS DEL TRABAJO viaja DENTRO del parte, como la visita y la tarea: el
    // rastro «N gastos en este trabajo» se pinta AL ABRIR sin una segunda petición (contrato de
    // SCRUM-1697). Por la MISMA puerta que la tarea (`puedeContar`, y el trabajo tiene que ser de este
    // merchant). La misma población que la pestaña «Gastos» (`cuentaDeGastosDelTrabajo`). El importe, solo
    // a quien ve la economía del negocio (`veEconomiaDelNegocio`); al técnico, solo la cuenta.
    // ⚠️ Si no se puede leer, el parte se abre IGUAL con `gastosDelTrabajo: null` («no pude mirar»): la
    // pantalla no pinta nada, nunca «0 gastos».
    const gastosDelTrabajo = puedeContar && trabajo
      ? await quoteIdsDelTrabajo(req.merchantId, trabajo)
        .then((quoteIds) => cuentaDeGastosDelTrabajo(req.merchantId, { jobId: trabajo!.id, quoteIds }, veEconomiaDelNegocio(req.userRole)))
        .catch((e: any) => {
          console.error('[GET /admin/partes/:id] gastos:', e?.message || e);
          return null;
        })
      : null;
    // SCRUM-1939 · los tramos viajan DENTRO del parte, como `visitaN` y la tarea: la pantalla no
    // estrena peticiones. Por la misma puerta (`findParte`), con merchant Y parte.
    // ⚠️ Si no se pueden leer, el parte se abre IGUAL y viaja `tiempo: null` («no pude mirar», que la
    // pantalla NO pinta como «no hay tramos»: sin la vista no ofrece ni el botón). El parte es el
    // documento que se firma; un fallo de los tramos no puede dejar al técnico sin él.
    let tiempo = null;
    try {
      tiempo = await tiempoDelParte(req.merchantId, found.parte.id, papelCongelado(found.parte)?.zonas);
    } catch (e: any) {
      console.error('[GET /admin/partes/:id] tramos:', e?.message || e);
    }
    // SCRUM-1938 · las FOTOS del parte viajan en su propio GET, como la visita: así la ficha del parte
    // sigue pidiendo UNA cosa al abrirse (contrato de SCRUM-1697 (b)). Mismo `where` que
    // `GET /:id/fotos`. Si la lectura falla, `null` («no pude mirar»), nunca `[]` («no hay»).
    const fotos = await fotosDelParte(req.merchantId, found.parte.id).catch((err: any) => {
      console.error('[GET /admin/partes/:id] fotos:', err?.message || err);
      return null;
    });
    // SCRUM-1952 · LAS FIRMAS, PARA VERLAS: trazo, quién, en calidad de qué y cuándo (en la zona del
    // negocio). SÓLO aquí, en el DETALLE: `serializeParteParaElTecnico` sigue sin trazos, que es lo que
    // sirven el listado y las escrituras (un data-URI por firma engordaría cada fila de la lista).
    // ⚠️ Sin la zona del negocio NO se adivina una (la hora saldría corrida): `firmas: null` («no pude
    // mirar»), y la ficha pinta lo de siempre, «Firmado por…». El parte se abre igual, como con los tramos.
    const firmas = await zonaDePintarDe(req.merchantId)
      .then((zona) => firmasParaVer(found.parte, papelCongelado(found.parte)?.zonas.pintar ?? zona))
      .catch((e: any) => {
        console.error('[GET /admin/partes/:id] firmas:', e?.message || e);
        return null;
      });
    // SCRUM-1688 · a quién se le mandaría la copia, y si ya salió. Si no se puede leer, `null`: sin botón.
    const envioWhatsApp = await zonaDePintarDe(req.merchantId)
      .then((zona) => envioDelParteParaVer(req.merchantId, found.parte, zona))
      .catch((e: any) => {
        console.error('[GET /admin/partes/:id] envío:', e?.message || e);
        return null;
      });
    const [conAlbaran] = await conSuAlbaran(req, [found.parte]); // SCRUM-1695 · SCRUM-2141
    const alDia = await conLaFichaDeAhora(prisma, found.parte); // SCRUM-2198ai · la huella, con lo que se firmaría ahora
    return res.json({ ...serializeParteParaElTecnico(conAlbaran), ...listaParaVer(alDia), huella: huellaDelParte(alDia), ...datosDeOficina(found.parte, req.userRole), ...datosDeAlbaran(conAlbaran), ...visita, queHayQueHacer, gastosDelTrabajo, fotos, tiempo, firmas, envioWhatsApp });
  } catch (err: any) {
    console.error('[GET /admin/partes/:id]', err?.message || err);
    return res.status(500).json({ error: 'internal_error' });
  }
});

/**
 * SCRUM-1688 · Lo que lleva el PDF del parte, de una sola fuente: lo que descarga el profesional y lo que
 * le llega al cliente por WhatsApp son el mismo papel. `parte` trae `clienteNombre` y `clienteNif` (`findParte`). Sólo LEE.
 */
async function datosDelPdf(merchantId: number, parte: any): Promise<PartePdfParams> {
  const merchant = await prisma.merchant.findUnique({
    where: { id: merchantId },
    select: { name: true, legalName: true, taxId: true, address: true, whatsappPhone: true, logoUrl: true, logoTamano: true, logoTamanoHistorial: true, timezone: true, country: true },
  });
  const papel = papelCongelado(parte); // SCRUM-1762ar · lo que se firmó manda sobre las fichas de hoy
  const zona = papel?.zonas.pintar ?? zonaAlPintar(merchant);
  // Las fotos, CON sus bytes (el GET del detalle no los manda): mismo `where` que `fotosDelParte`.
  const fotos = await prisma.attachment.findMany({
    where: { merchantId, entityType: 'parte', entityId: parte.id },
    orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
    select: { id: true, data: true, mime: true, texto: true, createdAt: true },
  });
  // SCRUM-2198ai · el DNI que se copió AL FIRMAR, nunca el de su ficha de ahora. La columna no sale en las lecturas: aquí se pide.
  // Solo en los partes que llevan los datos de las fichas: el papel de los firmados antes no cambia.
  const dniDelTecnico = llevaLosDatosDeLasFichas(parte)
    ? (await prisma.parteTrabajo.findFirst({ where: { id: parte.id, merchantId }, select: { firmadoTecnicoDni: true } }))?.firmadoTecnicoDni ?? null
    : undefined;
  let tiempo = null;
  try {
    // SCRUM-2187 · lo escrito a mano, con la zona con la que se GUARDÓ. Lo fichado, con la de pintar (2187d).
    tiempo = await tiempoDelParte(merchantId, parte.id, papel?.zonas ?? { aMano: zonaDelMerchant(merchant) });
  } catch (e: any) {
    console.error('[PDF del parte] tramos:', e?.message || e);
  }
  return {
    numero: parte.numero,
    fecha: parte.fecha,
    zona,
    emisor: {
      ...(papel?.empresa ?? empresaDelPapel(merchant)),
      logoUrl: merchant?.logoUrl ?? null,
      logoTamano: tamanoDelLogoEnDocumento(merchant, parte.firmadoAt), // SCRUM-1921
      logoConTope: logoConTope(parte.firmadoAt), // SCRUM-1921d
      // SCRUM-2198ab · con solo la firma del técnico ya está firmado: manda ese día. Si después firma el cliente, el suyo.
      ...(!parte.firmadoAt && parte.firmadoTecnicoAt ? {
        logoTamano: tamanoDelLogoEnDocumento(merchant, new Date(parte.firmadoTecnicoAt)),
        logoConTope: logoConTope(new Date(parte.firmadoTecnicoAt)),
      } : {}),
    },
    cliente: { nombre: parte.clienteNombre ?? null, nif: parte.clienteNif ?? null },
    obra: parte.obra ?? null,
    referencia: parte.referencia ?? null,
    tipo: parte.tipo ?? null,
    tecnicos: Array.isArray(parte.tecnicos) ? parte.tecnicos.map((t: unknown) => String(t)) : [],
    entrada: parte.entrada ?? null,
    salida: parte.salida ?? null,
    desplazamientos: parte.desplazamientos ?? null,
    kilometros: parte.kilometros === null || parte.kilometros === undefined ? null : Number(parte.kilometros),
    lineas: lineasParaElTecnico(Array.isArray(parte.lineas) ? parte.lineas : []),
    notas: parte.notas ?? null,
    tiempo,
    fotos,
    firmas: firmasParaVer(parte, zona),
    contenidoHash: parte.contenidoHash ?? null,
    lista: listaDelParte(parte), // SCRUM-2198k
    dniDelTecnico,
  };
}

// ── POST /admin/partes/:id/enviar-whatsapp — SCRUM-1688 · la copia firmada, al cliente ─────────
//
// MANUAL: sólo sale si alguien pulsa y confirma. Los permisos del albarán (`/:id/enviar-whatsapp`, SCRUM-47):
// plan activo y sin rol; `findParte` deja al técnico sólo los partes de sus trabajos.
router.post('/:id/enviar-whatsapp', requireActivePlan, async (req: any, res) => {
  try {
    const found = await findParte(req);
    if (!found.ok) return res.status(found.status).json({ error: found.status === 400 ? 'invalid_id' : 'not_found' });
    const parte = found.parte;
    const r = await sendParteFirmadoWhatsApp({
      merchantId: req.merchantId,
      parte,
      pdf: async () => generatePartePdf(await datosDelPdf(req.merchantId, parte)),
    });
    if (r.ok) return res.json(sendSuccessBody());
    if (r.status === 200) return res.json(sendFailureBody(r.reason as SendFailureReason, { message: r.message }));
    return res.status(r.status).json({ ok: false, error: r.reason, message: r.message });
  } catch (err: any) {
    console.error('[POST /admin/partes/:id/enviar-whatsapp]', err?.message || err);
    return res.status(500).json({ error: 'internal_error' });
  }
});

// ── GET /admin/partes/:id/pdf — SCRUM-1952 · el parte FIRMADO, en PDF ──────────────────────────
//
// Por la misma puerta que el detalle (`findParte`: merchant y, para el técnico, sus obras). Sólo LEE.
// 🔴 En BORRADOR no hay PDF (409): un papel de un parte a medio rellenar se parecería al firmado, y el
// parte sólo es un documento cuando alguien lo ha firmado (la primera firma lo pasa a `firmado`).
// Sin precios: las líneas son las del técnico (`lineasParaElTecnico`), como en la pantalla.
router.get('/:id/pdf', async (req: any, res) => {
  try {
    const found = await findParte(req);
    if (!found.ok) {
      return res.status(found.status).json({ error: found.status === 400 ? 'invalid_id' : 'not_found' });
    }
    if (found.parte.estado === 'borrador') return res.status(409).json({ error: 'parte_sin_firmar' });
    const parte = found.parte;
    const buf = await generatePartePdf(await datosDelPdf(req.merchantId, parte));
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `inline; filename="${String(parte.numero).replace(/[^\w.-]/g, '_')}.pdf"`);
    res.setHeader('Cache-Control', 'private, no-store');
    return res.send(buf);
  } catch (err: any) {
    console.error('[GET /admin/partes/:id/pdf]', err?.message || err);
    return res.status(500).json({ error: 'internal_error' });
  }
});

// ── PATCH /admin/partes/:id — el contenido, SOLO mientras sea borrador ───────────────────
router.patch('/:id', async function editarParte(req: any, res: Response, _next?: NextFunction, intento = 0): Promise<any> {
  try {
    const found = await findParte(req);
    if (!found.ok) {
      return res.status(found.status).json({ error: found.status === 400 ? 'invalid_id' : 'not_found' });
    }
    const parte = await conLaFichaDeAhora(prisma, found.parte); // SCRUM-2198ai

    // SCRUM-1078: `precios` es del admin; el técnico, con uno solo, ve rechazada la petición entera.
    if (!seesAllJobs(req.userRole)) {
      const campoAdmin = adminOnlyParteField(req.body);
      if (campoAdmin) {
        return res.status(403).json({ error: 'forbidden', required_role: 'admin', field: campoAdmin });
      }
    }

    // 🔴 EL PERMISO SE COMPRUEBA POR CAMPO, NO POR PETICIÓN.
    //
    // Antes esto era `puedeEditarContenido` para la petición entera, y por eso un parte FIRMADO
    // devolvía 409 a TODO — incluida una petición que solo tocaba precios. Ése era el agujero:
    // `puedeEditarPrecios` existía y no cerraba ninguna escritura, así que un parte firmado no
    // se podía valorar por ninguna vía, y sin valorar no se cobra.
    //
    // La regla vive en el dominio (`permisoDeCampos`) y aquí solo se aplica. Y si un campo lo
    // impide, **no se aplica NADA**: se rechaza entera, diciendo qué campo la tumbó.
    // SCRUM-2198g · en un parte sin lista, `checklist` es un campo que no existe y se ignora, como cualquier otro.
    const pedidos = Object.keys(req.body ?? {}).filter((c) => c !== 'checklist' || listaDelParte(parte));
    const permiso = permisoDeCampos(parte.estado as EstadoParte, pedidos, parte.invoiceId);
    if (!permiso.ok) {
      return res.status(409).json({
        error: 'parte_locked',
        campo: permiso.campo,
        grupo: permiso.grupo,
        message: permiso.motivo,
      });
    }
    // SCRUM-2141 · con precios en la petición se mira además si el parte ya está en un albarán, y se rechaza
    // ENTERA igual que arriba. Sin red a propósito: si no se puede leer, la petición falla y no se escribe nada.
    if (pedidos.includes('precios')) {
      const enAlbaran = (await partesEnAlbaran(prisma, req.merchantId, [parte.id])).has(parte.id);
      const precios = puedeEditarPrecios(parte.estado as EstadoParte, parte.invoiceId, enAlbaran);
      if (!precios.ok) {
        return res.status(409).json({ error: 'parte_locked', campo: 'precios', grupo: 'precios', message: precios.motivo });
      }
    }

    const data: any = {};
    for (const campo of ['obra', 'referencia', 'entrada', 'salida', 'notas'] as const) {
      if (req.body?.[campo] !== undefined) {
        const v = req.body[campo] === null ? null : String(req.body[campo]).trim();
        data[campo] = v === '' ? null : v;
      }
    }
    if (req.body?.tipo !== undefined) {
      const tipo = req.body.tipo === null ? null : String(req.body.tipo);
      if (tipo !== null && !(TIPOS_PARTE as readonly string[]).includes(tipo)) {
        return res
          .status(400)
          .json({ error: 'tipo_invalido', message: `Tipo de intervención desconocido: ${tipo}.` });
      }
      data.tipo = tipo;
    }
    // SCRUM-1488 · el rango de los dos se decide en `parteRango.ts`, no aquí: un código por causa.
    if (req.body?.desplazamientos !== undefined) {
      const desplazamientos = leerDesplazamientos(req.body.desplazamientos);
      if (!desplazamientos.ok) {
        return res.status(400).json({ error: desplazamientos.error, message: desplazamientos.message });
      }
      data.desplazamientos = desplazamientos.valor;
    }
    if (req.body?.kilometros !== undefined) {
      const kilometros = leerKilometros(req.body.kilometros);
      if (!kilometros.ok) return res.status(400).json({ error: kilometros.error, message: kilometros.message });
      data.kilometros = kilometros.valor;
    }
    if (req.body?.tecnicos !== undefined) {
      if (!Array.isArray(req.body.tecnicos)) {
        return res.status(400).json({ error: 'tecnicos_invalido', message: 'Los técnicos vienen en una lista.' });
      }
      data.tecnicos = req.body.tecnicos.map((t: any) => String(t).trim()).filter(Boolean);
    }
    // SCRUM-1940 · los «qué hay que hacer» propios: la lista ENTERA, del admin o del operario. El candado
    // (firmado = solo lectura) ya lo ha aplicado `permisoDeCampos` arriba.
    if (req.body?.queHayQueHacerPropio !== undefined) {
      const puntos = leerQueHayQueHacerPropio(req.body.queHayQueHacerPropio);
      if (!puntos.ok) return res.status(400).json({ error: puntos.error, message: puntos.message });
      data.queHayQueHacerPropio = puntos.puntos;
    }
    // SCRUM-2198g · lo contestado en la lista de comprobación, sobre lo que ya hay (SCRUM-2198p). Código y sitio del fallo, sin frase.
    if (pedidos.includes('checklist')) {
      const lista = await contestarLista(prisma, parte, req.body.checklist);
      // SCRUM-2198p · otro móvil contestó ese punto de otra forma: no se guarda nada y viaja lo que hay, para elegir.
      if (!lista.ok && 'puntos' in lista) return res.status(409).json({ error: lista.error, puntos: lista.puntos, ...listaParaVer(parte) });
      if (!lista.ok) return res.status(400).json({ error: lista.error, donde: lista.donde });
      data.checklist = lista.valor;
    }
    if (req.body?.lineas !== undefined) {
      const v = validarLineasDelTecnico(req.body.lineas);
      if (!v.ok) return res.status(400).json({ error: 'lineas_invalidas', message: v.message });
      // 🔴 LOS PRECIOS YA PUESTOS NO SE PIERDEN al editar el contenido. El técnico manda
      // {id, bloque, unds, descripcion}; si esa misma línea ya tenía precio de oficina, se conserva.
      // Sin esto, una corrección del técnico borraría la valoración del jefe EN SILENCIO.
      // SCRUM-889 · «esa misma línea» es la del mismo ID, no la de la misma posición: si no, quitar
      // una línea le movería el precio a la de detrás.
      const previas: LineaParte[] = Array.isArray(parte.lineas) ? (parte.lineas as any) : [];
      data.lineas = casarLineasPorIdentidad(previas, v.lineas, randomUUID);
    }

    // ── LOS PRECIOS DE LA OFICINA ────────────────────────────────────────────────────
    //
    // Viajan en su PROPIA clave y por índice de línea: `[{ indice, id?, precioUnitario, tipoIva }]`.
    // SCRUM-889 · con `id` manda el id: si esa línea ya no está (el técnico la quitó con la pantalla
    // de la oficina abierta), se rechaza — con el índice, el precio caería en la línea de detrás.
    // No se mezclan con `lineas` a propósito — mezclarlos haría que «esta petición toca precios»
    // fuera una cuestión de mirar dentro de un array, y entonces «mixta» sería opinable.
    if (req.body?.precios !== undefined) {
      if (!Array.isArray(req.body.precios)) {
        return res.status(400).json({ error: 'precios_invalidos', message: 'Los precios vienen en una lista.' });
      }
      const previas: LineaParte[] = Array.isArray(parte.lineas) ? (parte.lineas as any) : [];
      const conPrecio = previas.map((l) => ({ ...l }));
      for (const p of req.body.precios) {
        const i = p?.id === undefined || p?.id === null
          ? Number(p?.indice)
          : previas.findIndex((l, j) => idDeLinea(l, j) === String(p.id));
        if (!Number.isInteger(i) || i < 0 || i >= conPrecio.length) {
          return res.status(400).json({
            error: 'precio_sin_linea',
            message: `No hay ninguna línea ${String(p?.indice)} que valorar.`,
          });
        }
        if (p?.precioUnitario !== undefined) {
          const n = p.precioUnitario === null ? null : Number(p.precioUnitario);
          if (n !== null && (!Number.isFinite(n) || n < 0)) {
            return res.status(400).json({
              error: 'precio_invalido',
              message: 'Un precio es un número que no puede ser negativo.',
            });
          }
          conPrecio[i].precioUnitario = n;
        }
        // SCRUM-1998 · el IVA del parte va en PORCENTAJE (0-100): es la unidad que lee la emisión
        // (`lineasDelParteParaFactura`, `tipoIva / 100`) y la de la vista de oficina (`/ 100`). Hasta
        // aquí se validaba como FRACCIÓN 0-1, y un 0.21 guardado salía en la factura como «0,21 %».
        // Un valor ENTRE 0 y 1 (exclusivos) no es un tipo español: es una fracción que se cuela, y se
        // rechaza con su propio error en vez de guardarse (falla cerrado). 0 sí vale: exento.
        if (p?.tipoIva !== undefined) {
          const n = p.tipoIva === null ? null : Number(p.tipoIva);
          if (n !== null && (!Number.isFinite(n) || n < 0 || n > 100)) {
            return res.status(400).json({
              error: 'tipo_iva_invalido',
              message: 'El IVA es un porcentaje entre 0 y 100.',
            });
          }
          if (n !== null && n > 0 && n < 1) {
            return res.status(400).json({
              error: 'tipo_iva_en_fraccion',
              message: 'El IVA va en porcentaje (21), no en fracción (0,21).',
            });
          }
          conPrecio[i].tipoIva = n;
        }
      }
      data.lineas = conPrecio;
    }

    if (Object.keys(data).length === 0) return res.json({ ...serializeParteParaElTecnico(parte), ...listaParaVer(parte) });

    // SCRUM-307 (T2) · se escribe SÓLO si el parte sigue en el estado en que se leyó: un guardado que
    // empezó con el parte en borrador no puede acabar escribiendo sobre uno que acaban de firmar. Si no
    // casa se vuelve a empezar, y con el estado nuevo deciden los candados de arriba.
    // SCRUM-1535b · y sólo si sigue con la factura que se leyó (ninguna): facturar no cambia el estado.
    // SCRUM-2198p · y, si toca la lista, sólo si sigue siendo la que se leyó: el otro móvil pudo guardar entre medias.
    const laMismaLista = { equals: found.parte.checklist as Prisma.InputJsonValue };
    let updated;
    try {
      updated = data.checklist === undefined
        ? await prisma.parteTrabajo.update({ where: { id: parte.id, estado: parte.estado, invoiceId: parte.invoiceId }, data })
        : await prisma.parteTrabajo.update({ where: { id: parte.id, invoiceId: parte.invoiceId, estado: parte.estado, checklist: laMismaLista }, data });
    } catch (e: any) {
      if (e?.code !== 'P2025' || intento >= REINTENTOS_DEL_GUARDADO) throw e;
      return editarParte(req, res, _next, intento + 1);
    }
    // La huella de lo que había y la de lo que queda SI NADIE MÁS HA TOCADO NADA: lo leído más lo
    // guardado aquí, no la fila entera. Así el móvil sólo estrena huella si partía de la misma, y un
    // cambio de la oficina que su pantalla no enseña no se le cuela en la firma.
    const guardado = Object.fromEntries(Object.keys(data).map((c) => [c, (updated as any)[c]]));
    const huellas = { huellaDeAntes: huellaDelParte(parte), huella: huellaDelParte({ ...parte, ...guardado }) };
    const [visto] = await conSuAlbaran(req, [updated]);

    // 🔴 QUIÉN PREGUNTA DECIDE QUÉ SE DEVUELVE, y la condición es el ROL, no lo que venga en el
    // cuerpo. Con `admin` va la vista de oficina —el jefe tiene que VER lo que acaba de escribir,
    // que era justo lo que faltaba—; con cualquier otro rol, la del técnico.
    //
    // Se mira el rol y NO «si la petición traía precios» porque eso lo decide quien llama: un
    // técnico que mandara `precios` en un borrador recibiría importes en el móvil. El rol no lo
    // elige él.
    return res.json(
      seesAllJobs(req.userRole)
        ? { ...serializeParteParaLaOficina(visto), ...datosDeAlbaran(visto), ...listaParaVer(visto), ...huellas } // SCRUM-1695
        : { ...serializeParteParaElTecnico(updated), ...listaParaVer(updated), ...huellas },
    );
  } catch (err: any) {
    console.error('[PATCH /admin/partes/:id]', err?.message || err);
    return res.status(500).json({ error: 'internal_error' });
  }
});

/**
 * SCRUM-1302s · la firma perdida en la carrera (P2025: la ranura ya no está vacía, o la fila ya no
 * está). Se relee y se contesta lo que contestaría una petición nueva: el mismo `409 parte_locked`
 * con el mismo motivo de la puerta de arriba —la cola de firmas lo trata como ÉXITO al drenar—.
 */
async function respuestaTrasFirmaAjena(
  req: any,
  id: number,
  ranura: (p: any) => { ok: boolean; motivo: string | null },
): Promise<{ code: number; body: Record<string, unknown> }> {
  const ahora = await prisma.parteTrabajo.findFirst({
    where: { id, merchantId: req.merchantId },
    select: { firmadoAt: true, firmadoTecnicoAt: true },
  });
  if (!ahora) return { code: 404, body: { error: 'not_found' } };
  const r = ranura(ahora);
  // La única condición que se añadió al `where` es la ranura: si la fila sigue ahí, está firmada.
  // Si no lo está, no sé por qué no casó: LANZA (500), nunca un 409 que la cola daría por bueno.
  if (r.ok) throw new Error('parte_firma_p2025_con_la_ranura_vacia');
  return { code: 409, body: { error: 'parte_locked', message: r.motivo } };
}

// ───────────────────────────────────────────────────────
// POST /admin/partes/:id/firmar-tecnico · SCRUM-653
// ───────────────────────────────────────────────────────
//
// 🔴 RUTA PROPIA, no un parámetro de la de arriba. Las dos firmas escriben en columnas distintas
// y tienen candados distintos; con un `if (esTecnico)` dentro de una sola ruta, el día que una
// cambie habría que releer las dos para saber a cuál afecta. Además la cola de firmas encamina
// por TIPO (`firma:parte-tecnico:7`), y un tipo necesita una ruta.
//
// ⚠️ AQUÍ NO HAY `firmadoPorCalidad`, y no es un olvido: las seis opciones de `albaranFirmante.ts`
// existen porque quien firma POR EL CLIENTE puede ser cualquiera —«portero o conserje», «un
// familiar»—. El técnico es un empleado identificado del merchant; ofrecerle una ranura de
// «calidad» sería ofrecerle declarar que firma en nombre del cliente.
router.post('/:id/firmar-tecnico', async (req: any, res) => {
  let dni: string | null = null;
  try {
    const found = await findParte(req);
    if (!found.ok) {
      return res.status(found.status).json({ error: found.status === 400 ? 'invalid_id' : 'not_found' });
    }
    const parte = await conLaFichaDeAhora(prisma, found.parte); // SCRUM-2198ai

    // Mismo código `parte_locked` que la del cliente: la cola lo trata como ÉXITO al drenar.
    const ranura = puedeFirmarTecnico(parte);
    if (!ranura.ok) {
      return res.status(409).json({ error: 'parte_locked', message: ranura.motivo });
    }

    const lineas: LineaParte[] = Array.isArray(parte.lineas) ? (parte.lineas as any) : [];
    const sePuede = puedeFirmarse(lineas, algoContestado(parte));
    if (!sePuede.ok) return res.status(409).json({ error: 'parte_vacio', message: sePuede.motivo });

    const signatureData = String(req.body?.signatureData || '');
    if (!/^data:image\/(png|jpeg);base64,/.test(signatureData) || (signatureData.length <= FIRMA_MAX_CHARS && !firmaAdmisible(signatureData))) {
      return res
        .status(400)
        .json({ error: 'firma_invalida', message: 'La firma debe ser una imagen PNG o JPEG (data-URI base64).' });
    }
    if (signatureData.length > FIRMA_MAX_CHARS) {
      return res
        .status(413)
        .json({ error: 'firma_demasiado_grande', message: 'La firma supera el tamaño máximo permitido.' });
    }

    // El nombre es OBLIGATORIO, con la misma regla que el del cliente (SCRUM-300): el acto de
    // firmar lo exige aunque la columna sea nullable por las filas viejas.
    if (req.body?.lista !== undefined) req.body.huella = await huellaTrasSubirLaLista(parte, req.body.huella, req.body.lista); // SCRUM-2198ae
    const nombre = exigirNombreFirmante(req.body?.firmadoTecnicoNombre);
    if (!nombre.ok) return res.status(400).json({ error: nombre.error, message: nombre.message });

    // SCRUM-307 (T2) · con lo demás ya en regla: ¿es lo que tenía delante quien firma?
    const huellaVista = huellaQueSeVio(req.body?.huella);
    if (huellaVista !== null && huellaVista !== huellaDelParte(parte)) return res.status(409).json({ error: 'parte_cambiado' });

    // El sello, sólo si no lo había: v:2 sella CONTENIDO, así que firme quien firme primero la
    // huella es la misma. Recalcularla no la cambiaría, pero reescribirla haría pensar que sí.
    const contenidoHash = parte.contenidoHash
      ? parte.contenidoHash
      : computeParteContentHash(paramsDeSello(parte, lineas), versionDeContenido(parte));

    const papel = await papelAlFirmar(req.merchantId, parte); // SCRUM-1762ar

    // SCRUM-1302s: la firma se escribe SÓLO si la ranura sigue VACÍA, como se leyó. Con
    // `where: { id }`, dos peticiones a la vez (el reintento de la firma, o la cola sin cobertura al
    // volver la red) leían las dos la ranura vacía y escribían las dos: quedaba el SEGUNDO trazo y el
    // primero recibía un 200 de una firma que ya no estaba. Medido el 14-oct-2026. Mismo patrón que
    // la firma del albarán en obra (SCRUM-1302k).
    const firmadoTecnicoAt = new Date();
    // SCRUM-2198g · si lleva la lista de una revisión, con la firma se mira si queda completa. Ahí siempre hay
    // transacción: `huellaParaFirmar` da una huella a todo parte con lista.
    const lista = listaDelParte(parte);
    const zona = lista ? await zonaDeLaEmpresa(req.merchantId) : '';
    // SCRUM-2198u · y en ese parte se copia el DNI de quien firma, si consta: el de su ficha puede cambiar después.
    if (lista && await mantenimientosEncendidos(req.merchantId)) {
      dni = await dniDeQuienFirma({
        merchantId: req.merchantId, teamMemberId: req.teamMemberId ?? null, nombre: nombre.nombre,
        soloElMismo: seesOnlyOwnJobs(req.userRole), esElDueno: req.body?.firmaElTitular === true,
      });
    }
    const conSuRevision = (tx: Prisma.TransactionClient, firmar: (tx: Prisma.TransactionClient) => Promise<any>): Promise<any> => (lista
      ? firmarYCompletarRevision(tx, { merchantId: req.merchantId, jobId: parte.jobId, lista, firmadoEl: diaDeLaRevision(req.body?.firmadaHaceMs, firmadoTecnicoAt), zona }, firmar)
      : firmar(tx));
    let updated;
    try {
    updated = await firmarLoQueSeVio(parte, huellaParaFirmar(parte, huellaVista), (db: Prisma.TransactionClient) => conSuRevision(db, async (tx: Prisma.TransactionClient) => (await dejarLaFicha(tx, found.parte, parte), tx.parteTrabajo.update({
      where: { id: parte.id, firmadoTecnicoAt: null },
      data: {
        // El contenido se congela con la PRIMERA firma, sea de quien sea. Si firma el técnico
        // primero, el estado pasa a `firmado` aquí y el cliente firma después sobre su ranura.
        // SCRUM-1226: sube, nunca baja. Los precios de un parte facturado los cierra `invoiceId`, que aquí no se escribe.
        estado: estadoTrasFirmar(parte.estado as EstadoParte),
        firmadoTecnicoAt,
        firmadoTecnicoNombre: nombre.nombre,
        firmadoTecnicoDni: dni ?? undefined, // sin DNI, la columna no se escribe
        signatureTecnicoUrl: signatureData,
        contenidoHash,
        contenidoVersion: parte.contenidoVersion ?? versionDeContenido(parte),
        papelCongelado: papel,
      },
    }))));
    } catch (e: any) {
      if (e instanceof ParteCambiadoError) return res.status(409).json({ error: 'parte_cambiado' });
      if (e?.code !== 'P2025') throw e;
      const r = await respuestaTrasFirmaAjena(req, parte.id, puedeFirmarTecnico);
      return res.status(r.code).json(r.body);
    }
    return res.json({ ...serializeParteParaElTecnico(updated), ...listaParaVer(updated) });
  } catch (err: any) {
    // Prisma escribe en el error lo que se iba a guardar: el DNI no va al registro.
    const queFallo = String(err?.message || err);
    console.error('[POST /admin/partes/:id/firmar-tecnico]', dni ? queFallo.replaceAll(dni, '[dni]') : queFallo);
    return res.status(500).json({ error: 'internal_error' });
  }
});

// ── POST /admin/partes/:id/firmar ────────────────────────────────────────────────────────
router.post('/:id/firmar', async (req: any, res) => {
  try {
    const found = await findParte(req);
    if (!found.ok) {
      return res.status(found.status).json({ error: found.status === 400 ? 'invalid_id' : 'not_found' });
    }
    const parte = await conLaFichaDeAhora(prisma, found.parte); // SCRUM-2198ai

    // 🔴 SCRUM-653 · EL CANDADO PASA A SER POR RANURA, NO POR ESTADO.
    //
    // Antes bastaba `estado !== 'borrador'`, y con UNA firma daba igual. Con DOS no: en cuanto el
    // TÉCNICO firma, el estado ya es `firmado`, y con el candado viejo **el cliente no podría
    // firmar después** — el segundo firmante se quedaría fuera según el orden, que es justo lo que
    // `ordenDeFirmaExigido()` dice que NO se exige.
    //
    // `parte_locked` se conserva como código: la cola de firmas lo trata como ÉXITO al drenar
    // (`elServidorYaLaTiene`), así que un reintento cuya petición anterior sí llegó sale de la cola
    // en vez de dar vueltas para siempre.
    const ranura = puedeFirmarCliente(parte);
    if (!ranura.ok) {
      return res.status(409).json({ error: 'parte_locked', message: ranura.motivo });
    }

    const lineas: LineaParte[] = Array.isArray(parte.lineas) ? (parte.lineas as any) : [];
    const sePuede = puedeFirmarse(lineas, algoContestado(parte));
    if (!sePuede.ok) return res.status(409).json({ error: 'parte_vacio', message: sePuede.motivo });

    const signatureData = String(req.body?.signatureData || '');
    if (!/^data:image\/(png|jpeg);base64,/.test(signatureData) || (signatureData.length <= FIRMA_MAX_CHARS && !firmaAdmisible(signatureData))) {
      return res
        .status(400)
        .json({ error: 'firma_invalida', message: 'La firma debe ser una imagen PNG o JPEG (data-URI base64).' });
    }
    if (signatureData.length > FIRMA_MAX_CHARS) {
      return res
        .status(413)
        .json({ error: 'firma_demasiado_grande', message: 'La firma supera el tamaño máximo permitido.' });
    }

    // Quién firma y en calidad de qué, con la MISMA fuente que el albarán (SCRUM-300): las seis
    // opciones ya existen y «portero o conserje» está entre ellas. Se resuelven ANTES de sellar.
    const calidad = resolverCalidadFirmante({
      ranura: req.body?.firmadoPorCalidad,
      textoLibre: req.body?.firmadoPorCalidadOtro,
    });
    if (!calidad.ok) return res.status(400).json({ error: calidad.error, message: calidad.message });
    if (req.body?.lista !== undefined) req.body.huella = await huellaTrasSubirLaLista(parte, req.body.huella, req.body.lista); // SCRUM-2198ae
    const nombre = exigirNombreFirmante(req.body?.firmadoPorNombre);
    if (!nombre.ok) return res.status(400).json({ error: nombre.error, message: nombre.message });

    // SCRUM-307 (T2) · con lo demás ya en regla: ¿es lo que tenía delante quien firma?
    const huellaVista = huellaQueSeVio(req.body?.huella);
    if (huellaVista !== null && huellaVista !== huellaDelParte(parte)) return res.status(409).json({ error: 'parte_cambiado' });

    const firmadoAt = new Date();
    // 🔴 SCRUM-653 · EL SELLO YA NO LLEVA AL FIRMANTE (v:2). Con dos firmas, sellar la identidad
    // hacía que la huella dependiera de quién firmara primero — ver `contenidoCanonicoParte`.
    // Se sella el CONTENIDO, y por eso el sello **no se recalcula** cuando firma el segundo.
    //
    // ⚠️ Y sólo se sella si NO había sello: si el técnico firmó antes, la huella ya está puesta y
    // volver a calcularla no puede cambiarla —pero escribirla otra vez haría pensar que sí—.
    const contenidoHash = parte.contenidoHash
      ? parte.contenidoHash
      : computeParteContentHash(paramsDeSello(parte, lineas), versionDeContenido(parte));

    const papel = await papelAlFirmar(req.merchantId, parte); // SCRUM-1762ar

    // SCRUM-1302s: la ranura del cliente, leída vacía, va en el `where` (ver `/firmar-tecnico`).
    let updated;
    try {
    updated = await firmarLoQueSeVio(parte, huellaParaFirmar(parte, huellaVista), async (db: Prisma.TransactionClient) => (await dejarLaFicha(db, found.parte, parte), db.parteTrabajo.update({
      where: { id: parte.id, firmadoAt: null },
      data: {
        // SCRUM-1226: sube, nunca baja. Los precios de un parte facturado los cierra `invoiceId`, que aquí no se escribe.
        estado: estadoTrasFirmar(parte.estado as EstadoParte),
        firmadoAt,
        firmadoPorNombre: nombre.nombre,
        firmadoPorCalidad: calidad.valor,
        // 🔴 EL TRAZO SE GUARDA. Hasta SCRUM-653 se validaba y se TIRABA: el parte guardaba que
        // se firmó y quién dijo ser, y no la firma. Defecto de la fase C, arreglado aquí.
        signatureUrl: signatureData,
        contenidoHash,
        contenidoVersion: parte.contenidoVersion ?? versionDeContenido(parte),
        papelCongelado: papel,
      },
    })));
    } catch (e: any) {
      if (e instanceof ParteCambiadoError) return res.status(409).json({ error: 'parte_cambiado' });
      if (e?.code !== 'P2025') throw e;
      const r = await respuestaTrasFirmaAjena(req, parte.id, puedeFirmarCliente);
      return res.status(r.code).json(r.body);
    }
    return res.json({ ...serializeParteParaElTecnico(updated), ...listaParaVer(updated) });
  } catch (err: any) {
    console.error('[POST /admin/partes/:id/firmar]', err?.message || err);
    return res.status(500).json({ error: 'internal_error' });
  }
});

// ═══════════════════════════════════════════════════════════════════════════════════════════
// SCRUM-1938 · LAS FOTOS DEL PARTE (antes / después), con fecha y texto opcional.
//
// 🔴 CALCO DEL ALBARÁN (`POST /admin/albaranes/:id/fotos`, MEDIA-1 / SCRUM-382), con `entityType:
// 'parte'`: mismo almacén, mismos topes (`fotosDelParte.ts`), la misma idempotencia por bytes y el
// mismo servido (`GET /admin/attachments/:id`). Las tres pasan por `findParte` (SCRUM-992): merchant
// y «es suyo el trabajo» en los tres ejes, y un parte suelto no es de ningún técnico.
//
// El candado es el del CONTENIDO (`puedeEditarContenido`): con la primera firma el parte deja de ser
// borrador y no admite fotos nuevas ni cambiar sus textos. El servidor lo cierra con un 409; la
// pantalla solo deja de ofrecerlo.
//
// ⚠️ El sellado (`contenidoHash`) NO cubre las fotos: son adjunto, no contenido firmado (como
// `equipmentId`). Fuera de v1: borrar fotos, fotos tras la firma, fotos en el PDF, fecha EXIF.
// SCRUM-1945 (v2, pedida por el fundador): borrar SÍ, solo en borrador — `DELETE …/fotos/:fotoId`.
// ═══════════════════════════════════════════════════════════════════════════════════════════

/** Lo que viaja de cada foto: ni los bytes ni el sha. La fecha es la de subida. */
const SELECT_FOTO_DEL_PARTE = { id: true, url: true, mime: true, texto: true, createdAt: true } as const;

function fotosDelParte(merchantId: number, parteId: number) {
  return prisma.attachment.findMany({
    where: { merchantId, entityType: 'parte', entityId: parteId },
    orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
    select: SELECT_FOTO_DEL_PARTE,
  });
}

/** El parte se firmó entre leerlo y escribir en él. El mensaje es el motivo del 409. */
class ParteFirmadoError extends Error {}

/**
 * SCRUM-1762aw · Las fotos y el tiempo del parte van en otras tablas: leerlo en borrador no impide que lo firmen antes de
 * escribir. Aquí se escribe con la fila del parte cogida: quien firme espera a que acabe, y si ya está firmado no se escribe nada.
 * Siempre el parte PRIMERO, y detrás lo suyo.
 */
async function conElParteAbierto<T>(req: any, parte: any, escribir: (tx: Prisma.TransactionClient) => Promise<T>, motivo?: string): Promise<T> {
  return prisma.$transaction(async (tx) => {
    // Como `reclamarParteParaAlbaran`: si otro tiene la fila, espera y vuelve a mirar el `where`; escribe `updatedAt` con el valor que tenía.
    const sigue = await tx.parteTrabajo.updateMany({ where: { id: parte.id, merchantId: req.merchantId, estado: parte.estado }, data: { updatedAt: parte.updatedAt } });
    if (sigue.count !== 1) throw new ParteFirmadoError(motivo ?? puedeEditarContenido('firmado').motivo ?? '');
    return escribir(tx);
  });
}

/** Lo que se contesta cuando `conElParteAbierto` no ha escrito. `donde` va al log; una firma que llegó antes no es un fallo. */
function noSeEscribioEnElParte(res: Response, err: any, donde: string) {
  if (err instanceof ParteFirmadoError) return res.status(409).json({ error: 'parte_locked', message: err.message });
  console.error(donde, err?.message || err);
  // SCRUM-2198u · otro ha tenido el parte bloqueado más de lo que espera la transacción: no se ha escrito nada y se puede repetir.
  if (esCerrojoSaturado(err)) return res.status(ESTADO_CERROJO_SATURADO).json({ error: 'tiempo_agotado' });
  return res.status(500).json({ error: 'internal_error' });
}

// ── POST /admin/partes/:id/fotos — sube una foto (y su texto, opcional) ──────────────────────
router.post('/:id/fotos', async (req: any, res) => {
  try {
    const found = await findParte(req);
    if (!found.ok) {
      return res.status(found.status).json({ error: found.status === 400 ? 'invalid_id' : 'not_found' });
    }
    const { parte } = found;
    const candado = puedeEditarContenido(parte.estado as EstadoParte);
    if (!candado.ok) {
      return res.status(409).json({ error: 'parte_locked', message: MENSAJES_FOTOS_DEL_PARTE.congelado });
    }

    const mime = String(req.body?.mime || '');
    if (!FOTO_MIME_ALLOWLIST_PARTE.includes(mime)) {
      return res.status(415).json({ error: 'mime_no_permitido', message: MENSAJES_FOTOS_DEL_PARTE.formato });
    }
    const texto = textoDeFoto(req.body?.texto);
    if (!texto.ok) return res.status(400).json({ error: 'texto_no_valido' });
    // data: base64 puro o data-URI (se tolera el prefijo y se recorta), como el albarán.
    const rawB64 = String(req.body?.data || '').replace(/^data:[^;]+;base64,/, '');
    if (!rawB64) return res.status(400).json({ error: 'foto_vacia', message: MENSAJES_FOTOS_DEL_PARTE.vacia });
    const buffer = Buffer.from(rawB64, 'base64');
    if (buffer.length === 0) return res.status(400).json({ error: 'foto_vacia' });
    if (buffer.length > FOTO_MAX_BYTES_PARTE) {
      return res.status(413).json({ error: 'foto_demasiado_grande', message: MENSAJES_FOTOS_DEL_PARTE.demasiadoGrande });
    }

    // SCRUM-382: las que YA están, con sus bytes, ANTES del tope: una repetida no consume plaza.
    // SCRUM-2198p · los bytes, sólo de las que pesan lo mismo: con treinta fotos, leerlas todas eran 10 MB por subida.
    const yaEstan = await prisma.attachment.findMany({
      where: { merchantId: req.merchantId, entityType: 'parte', entityId: parte.id },
      select: { id: true },
    });
    const mismoPeso = await prisma.attachment.findMany({
      where: { merchantId: req.merchantId, entityType: 'parte', entityId: parte.id, OR: [{ sizeBytes: buffer.length }, { sizeBytes: null }] },
      select: { id: true, data: true },
    });
    // 🔴 IDEMPOTENTE: la misma foto dos veces (el pulgar, el «¿ha subido?» a pleno sol) devuelve la
    // primera, con 200 y sin texto nuevo. El texto que viniera con la repetida NO pisa el guardado:
    // para eso está el PATCH.
    const duplicada = fotoYaSubida(buffer, mismoPeso);
    if (duplicada !== null) {
      return res.json({ ok: true, already: true, attachmentId: duplicada, url: `/admin/attachments/${duplicada}` });
    }
    const conLista = listaDelParte(parte) !== null; // SCRUM-2198p
    if (yaEstan.length >= (conLista ? FOTOS_MAX_CON_LISTA : FOTOS_MAX_POR_PARTE)) {
      return res.status(409).json({ error: 'max_fotos', message: conLista ? MENSAJES_FOTOS_DEL_PARTE.topeConLista : MENSAJES_FOTOS_DEL_PARTE.tope });
    }

    // Patrón MEDIA-1: create + url al endpoint con tenencia.
    const att = await conElParteAbierto(req, parte, async (prisma) => {
      const creada = await prisma.attachment.create({
        data: {
          merchantId: req.merchantId,
          entityType: 'parte',
          entityId: parte.id,
          kind: 'photo',
          url: '',
          data: new Uint8Array(buffer),
          mime,
          sizeBytes: buffer.length,
          texto: texto.valor,
        },
        select: { id: true },
      });
      await prisma.attachment.update({ where: { id: creada.id }, data: { url: `/admin/attachments/${creada.id}` } });
      return creada;
    }, MENSAJES_FOTOS_DEL_PARTE.congelado);
    return res.status(201).json({ ok: true, attachmentId: att.id, url: `/admin/attachments/${att.id}` });
  } catch (err: any) {
    return noSeEscribioEnElParte(res, err, '[POST /admin/partes/:id/fotos]');
  }
});

// ── GET /admin/partes/:id/fotos — la galería, cronológica (la de la pantalla tras subir) ──────
router.get('/:id/fotos', async (req: any, res) => {
  try {
    const found = await findParte(req);
    if (!found.ok) {
      return res.status(found.status).json({ error: found.status === 400 ? 'invalid_id' : 'not_found' });
    }
    return res.json(await fotosDelParte(req.merchantId, found.parte.id));
  } catch (err: any) {
    console.error('[GET /admin/partes/:id/fotos]', err?.message || err);
    return res.status(500).json({ error: 'internal_error' });
  }
});

// ── PATCH /admin/partes/:id/fotos/:fotoId — SOLO el texto, SOLO en borrador ──────────────────
router.patch('/:id/fotos/:fotoId', async (req: any, res) => {
  try {
    const found = await findParte(req);
    if (!found.ok) {
      return res.status(found.status).json({ error: found.status === 400 ? 'invalid_id' : 'not_found' });
    }
    const { parte } = found;
    const fotoId = Number(req.params.fotoId);
    if (!cabeEnColumnaInt(fotoId)) return res.status(400).json({ error: 'invalid_id' });
    // La foto tiene que ser DE ESTE parte y de este merchant: un id de otro parte da 404, no se edita.
    const foto = await prisma.attachment.findFirst({
      where: { id: fotoId, merchantId: req.merchantId, entityType: 'parte', entityId: parte.id },
      select: { id: true },
    });
    if (!foto) return res.status(404).json({ error: 'not_found' });
    const candado = puedeEditarContenido(parte.estado as EstadoParte);
    if (!candado.ok) return res.status(409).json({ error: 'parte_locked', message: candado.motivo });
    // Solo `texto`: cualquier otra clave se rechaza entera, como el PATCH del parte.
    const otras = Object.keys(req.body ?? {}).filter((k) => k !== 'texto');
    if (otras.length) return res.status(400).json({ error: 'campo_no_editable', field: otras[0] });
    const texto = textoDeFoto(req.body?.texto);
    if (!texto.ok) return res.status(400).json({ error: 'texto_no_valido' });
    const hecha = await conElParteAbierto(req, parte, (tx) => tx.attachment.update({
      where: { id: foto.id },
      data: { texto: texto.valor },
      select: SELECT_FOTO_DEL_PARTE,
    }));
    return res.json(hecha);
  } catch (err: any) {
    return noSeEscribioEnElParte(res, err, '[PATCH /admin/partes/:id/fotos/:fotoId]');
  }
});

// ── DELETE /admin/partes/:id/fotos/:fotoId — SCRUM-1945 · «Quitar» una foto, SOLO en borrador ──────
//
// Medido antes de escribirlo: el albarán NO tiene DELETE de adjunto (el único de la casa es el de los
// documentos del cliente, de admin), así que es endpoint NUEVO y aditivo, calcado del DELETE de tramos:
// `findParte` (merchant + «es suyo», SCRUM-992) → candado del contenido (409 con el motivo de siempre,
// la foto NO se borra) → `deleteMany` atado a merchant + `entityType: 'parte'` + ESTE parte (un id de
// otro parte o de otro merchant borra 0 filas = 404). Devuelve la galería que queda, para repintar.
// El histórico del trabajo (`GET /admin/jobs/:id/fotos`) lee la misma tabla: el borrado se refleja solo.
router.delete('/:id/fotos/:fotoId', async (req: any, res) => {
  try {
    const found = await findParte(req);
    if (!found.ok) {
      return res.status(found.status).json({ error: found.status === 400 ? 'invalid_id' : 'not_found' });
    }
    const { parte } = found;
    // SCRUM-2198g · la lista no puede acabar firmada apuntando a una foto que ya no está: primero se quita del punto.
    if (parte.estado === 'borrador' && usaLaFoto(parte, Number(req.params.fotoId))) {
      return res.status(409).json({ error: 'foto_en_la_lista' });
    }
    const candado = puedeEditarContenido(parte.estado as EstadoParte);
    if (!candado.ok) return res.status(409).json({ error: 'parte_locked', message: candado.motivo });
    const fotoId = Number(req.params.fotoId);
    if (!cabeEnColumnaInt(fotoId)) return res.status(400).json({ error: 'invalid_id' });
    const r = await conElParteAbierto(req, parte, (prisma) => prisma.attachment.deleteMany({
      where: { id: fotoId, merchantId: req.merchantId, entityType: 'parte', entityId: parte.id },
    }));
    if (r.count === 0) return res.status(404).json({ error: 'not_found' });
    return res.json(await fotosDelParte(req.merchantId, parte.id));
  } catch (err: any) {
    return noSeEscribioEnElParte(res, err, '[DELETE /admin/partes/:id/fotos/:fotoId]');
  }
});

// ═════════════════════════════════════════════════════════════════════════════════════════
// SCRUM-1939 · LOS TRAMOS DE TIEMPO DEL PARTE — «Empezar a trabajar» ⇄ «Parar», y lo apuntado a mano
// ═════════════════════════════════════════════════════════════════════════════════════════
//
// 🔴 POR LA MISMA PUERTA QUE LAS DEMÁS: `findParte` (tenencia + «es suyo», SCRUM-992), llamada en CADA
// handler y no desde un auxiliar (es donde la buscan los censos de SCRUM-992 y SCRUM-849). Un tramo solo
// se toca a través de un parte que el que pregunta puede abrir, y TODA query de tramos lleva
// `merchantId` Y `parteId` (regla 2): un `tramoId` de otro parte, aunque sea del mismo merchant, no casa.
//
// 🔴 SOLO EN BORRADOR (`puedeEditarContenido`, el mismo candado que el PATCH): un parte firmado no se
// edita. Y los tramos NO entran en el sello (`contenido_hash`): `paramsDeSello` no los lee.
//
// ⚠️ EL RELOJ ES EL DEL SERVIDOR: `inicio`/`fin` del fichaje = `new Date()` aquí, nunca la hora del
// móvil. La red de «como mucho UN tramo corriendo» es el índice único PARCIAL de la base
// (`parte_tramos_uno_abierto`): dos «Empezar» a la vez → el segundo revienta (P2002) → 409.
//
// Las respuestas llevan CÓDIGOS, no frases: los textos que ve el técnico están firmados y viven en
// la pantalla (SCRUM-1656 c.23182). Cada respuesta trae la vista entera (`tiempo`), para repintar.

// ⚠️ SCRUM-2187 · 2187d · LAS DOS ZONAS DE LOS TRAMOS. `aMano` es la de lo escrito a mano: con ella se GUARDA
// («09:00») y con ella se vuelve a pintar; cambiar sólo una de las dos lo sacaría corrido una o dos horas.
// `pintar` es la de lo fichado y la de «hoy», la misma de las firmas.
async function zonasDe(merchantId: number): Promise<ZonasDeTramos> {
  const m = await prisma.merchant.findUnique({ where: { id: merchantId }, select: { timezone: true, country: true } });
  return { pintar: zonaAlPintar(m), aMano: zonaDelMerchant(m) };
}

/** SCRUM-2187 · la zona de lo que sólo se PINTA (firmas y envío): sin zona guardada, España es Madrid. */
async function zonaDePintarDe(merchantId: number): Promise<string> {
  return zonaAlPintar(await prisma.merchant.findUnique({ where: { id: merchantId }, select: { timezone: true, country: true } }));
}

/** Los tramos del parte, ya en la hora del negocio. Tenencia: merchant Y parte. */
async function tiempoDelParte(merchantId: number, parteId: number, conEstas?: Partial<ZonasDeTramos>) {
  const zonas = await zonasDe(merchantId);
  const filas = await prisma.parteTramo.findMany({
    where: { merchantId, parteId },
    select: { id: true, inicio: true, fin: true, minutos: true, origen: true, createdAt: true, dia: true },
  });
  return vistaDeTramos(filas, { ...zonas, ...conEstas }, new Date());
}

function tramoIdDe(req: any): number | null {
  const id = Number(req.params.tramoId);
  return cabeEnColumnaInt(id) ? id : null;
}

// ── POST /admin/partes/:id/tramos/iniciar ────────────────────────────────────────────────
router.post('/:id/tramos/iniciar', async (req: any, res) => {
  try {
    const found = await findParte(req);
    if (!found.ok) {
      return res.status(found.status).json({ error: found.status === 400 ? 'invalid_id' : 'not_found' });
    }
    const { parte } = found;
    const candado = puedeEditarContenido(parte.estado as EstadoParte);
    if (!candado.ok) return res.status(409).json({ error: 'parte_locked', message: candado.motivo });
    try {
      await conElParteAbierto(req, parte, (tx) => tx.parteTramo.create({
        data: {
          merchantId: req.merchantId,
          parteId: parte.id,
          inicio: new Date(),
          origen: 'fichaje',
          creadoPor: req.teamMemberId ?? null,
        },
      }));
    } catch (e: any) {
      // El índice parcial: ya había uno corriendo (otra pestaña, o dos toques). No es un fallo del
      // técnico: la pantalla repinta lo que hay.
      if (e?.code !== 'P2002') throw e;
      return res.status(409).json({ error: 'tramo_ya_corriendo', tiempo: await tiempoDelParte(req.merchantId, parte.id) });
    }
    return res.status(201).json({ tiempo: await tiempoDelParte(req.merchantId, parte.id) });
  } catch (err: any) {
    return noSeEscribioEnElParte(res, err, '[POST /admin/partes/:id/tramos/iniciar]');
  }
});

// ── POST /admin/partes/:id/tramos/parar — { fin?: 'YYYY-MM-DDTHH:MM', tramoId?, haceMs? } ────
//
// SCRUM-307 (T4) · `tramoId` y `haceMs` los manda un «Parar» que quizá se pulsó sin cobertura. Con `tramoId`
// solo se para ESE tramo: uno que llegue tarde no puede parar otro que se empezó después. Con `haceMs` el fin es
// cuando se pulsó, según el reloj de aquí, y pasa por las mismas reglas: el mismo día y después del inicio.
//
// Sin `fin`, ahora. 🔴 TRAMO OLVIDADO (opción (a) del diseño, nada automático): si el tramo abierto
// empezó OTRO día, parar a ciegas apuntaría las horas de la noche. Entonces se EXIGE la hora real
// (`tramo_pide_hora_de_fin`), y la pantalla la pide. No se inventa un fin.
router.post('/:id/tramos/parar', async (req: any, res) => {
  try {
    const found = await findParte(req);
    if (!found.ok) {
      return res.status(found.status).json({ error: found.status === 400 ? 'invalid_id' : 'not_found' });
    }
    const { parte } = found;
    const candado = puedeEditarContenido(parte.estado as EstadoParte);
    if (!candado.ok) return res.status(409).json({ error: 'parte_locked', message: candado.motivo });
    // Lo que corre es siempre fichado: la hora que se escribe para pararlo es de la misma pared que su inicio.
    const zona = (await zonasDe(req.merchantId)).pintar;
    const ahora = new Date();
    const abierto = await prisma.parteTramo.findFirst({
      where: { merchantId: req.merchantId, parteId: parte.id, fin: null, inicio: { not: null } },
    });
    const tramoId = req.body?.tramoId;
    if (tramoId !== undefined && !cabeEnColumnaInt(tramoId)) return res.status(400).json({ error: 'invalid_id' });
    if (!abierto || (tramoId !== undefined && abierto.id !== tramoId)) {
      return res.status(409).json({ error: 'tramo_no_corriendo', tiempo: await tiempoDelParte(req.merchantId, parte.id) });
    }
    const pulsado = req.body?.haceMs === undefined ? ahora : instanteDelParo(req.body.haceMs, ahora);
    if (!pulsado) return res.status(400).json({ error: 'tramo_hora_invalida' });
    let fin = pulsado;
    if (req.body?.fin !== undefined && req.body?.fin !== null && req.body?.fin !== '') {
      const p = leerPared(req.body.fin);
      if (!p) return res.status(400).json({ error: 'tramo_hora_invalida' });
      fin = instanteEnPared(p.dia, p.minutos, zona);
      // Un minuto de holgura por la diferencia entre el reloj del móvil y el del servidor.
      if (fin.getTime() > ahora.getTime() + 60_000) return res.status(400).json({ error: 'tramo_fin_en_el_futuro' });
    } else if (abiertoDeOtroDia(abierto, zona, pulsado)) {
      return res.status(400).json({ error: 'tramo_pide_hora_de_fin', tiempo: await tiempoDelParte(req.merchantId, parte.id) });
    }
    if (fin.getTime() <= (abierto.inicio as Date).getTime()) {
      return res.status(400).json({ error: 'tramo_fin_antes_que_inicio' });
    }
    // Solo si sigue abierto, como se leyó: dos «Parar» a la vez no escriben dos fines.
    const r = await conElParteAbierto(req, parte, (tx) => tx.parteTramo.updateMany({
      where: { id: abierto.id, merchantId: req.merchantId, parteId: parte.id, fin: null },
      data: { fin },
    }));
    if (r.count === 0) {
      return res.status(409).json({ error: 'tramo_no_corriendo', tiempo: await tiempoDelParte(req.merchantId, parte.id) });
    }
    return res.json({ tiempo: await tiempoDelParte(req.merchantId, parte.id) });
  } catch (err: any) {
    return noSeEscribioEnElParte(res, err, '[POST /admin/partes/:id/tramos/parar]');
  }
});

/**
 * Lo que manda la pantalla a mano: `{ de, a }` (HH:MM, «De una hora a otra») o `{ minutos }` («Un
 * rato»). Nunca las dos cosas: la base tampoco admite un tramo a medias (CHECK `parte_tramos_forma`).
 * `dia` es el día de las horas y `zona`, la de lo escrito a mano (`zonasDe`).
 */
function leerTiempoAMano(body: any, dia: string, zona: string):
  | { ok: true; data: { inicio: Date; fin: Date } | { minutos: number } }
  | { ok: false; error: string } {
  const conHoras = body?.de !== undefined || body?.a !== undefined;
  const conMinutos = body?.minutos !== undefined;
  if (conHoras === conMinutos) return { ok: false, error: 'tramo_forma_invalida' };
  if (conMinutos) {
    const minutos = leerMinutos(body.minutos);
    return minutos === null ? { ok: false, error: 'tramo_minutos_invalidos' } : { ok: true, data: { minutos } };
  }
  const de = leerHora(body.de);
  const a = leerHora(body.a);
  if (de === null || a === null) return { ok: false, error: 'tramo_hora_invalida' };
  if (a <= de) return { ok: false, error: 'tramo_fin_antes_que_inicio' };
  const inicio = instanteEnPared(dia, de, zona), fin = instanteEnPared(dia, a, zona);
  // La noche del cambio a verano, de 02:00 a 03:00 no hay hora: un tramo que cae ahí no dura nada, y la base no lo admite.
  if (fin <= inicio) return { ok: false, error: 'tramo_hora_invalida' };
  return { ok: true, data: { inicio, fin } };
}

/**
 * SCRUM-2198x · El parte del que se quitó el tiempo que llegó con esta clave, o `null`. Se fía del rastro porque «Quitar» lo escribe en
 * la misma transacción que borra. Lo sirve el índice por empresa y acción: solo mira lo quitado en esta empresa.
 */
async function parteDelQuitado(db: Pick<typeof prisma, 'auditLog'>, merchantId: number, claveEnvio: string): Promise<number | null> {
  const fila = await db.auditLog.findFirst({
    where: { merchantId, action: 'tramo_quitado', meta: { path: ['claveEnvio'], equals: claveEnvio } }, select: { entityId: true },
  });
  return fila?.entityId ?? null;
}

/**
 * SCRUM-2198u · ¿Está ya apuntado el envío con esta clave? `null` = no. Si es el mismo tiempo, del mismo día y en el mismo
 * parte, 201 y la vista; si no, la clave se usó para otra cosa. El día que no se dijo es el de cuando se apuntó. Si después se
 * corrigió (✎), lo que se envió ya no está para compararlo: basta el parte, el día y que sean horas o un rato. Manda lo corregido.
 * Y si se quitó, tampoco vuelve: 201 y el tiempo del parte tal como está (SCRUM-2198x).
 */
async function envioYaApuntado(merchantId: number, parteId: number, claveEnvio: string, escrito: any, diaPedido: unknown): Promise<{ code: number; body: Record<string, unknown> } | null> {
  const ya = await prisma.parteTramo.findFirst({
    where: { merchantId, claveEnvio }, select: { parteId: true, inicio: true, fin: true, minutos: true, dia: true, createdAt: true, updatedAt: true },
  });
  if (!ya) {
    const suParte = await parteDelQuitado(prisma, merchantId, claveEnvio);
    if (suParte === null) return null;
    return suParte === parteId
      ? { code: 201, body: { tiempo: await tiempoDelParte(merchantId, parteId) } }
      : { code: 409, body: { error: 'tramo_clave_repetida' } };
  }
  const zonas = await zonasDe(merchantId);
  const suDia = ya.dia ? ya.dia.toISOString().slice(0, 10) : diaNaturalEn(ya.createdAt, zonas.pintar);
  const leido = leerTiempoAMano(escrito, suDia, zonas.aMano);
  const esElMismo = ya.parteId === parteId && (diaPedido ?? suDia) === suDia && leido.ok
    && ('minutos' in leido.data) === (ya.minutos !== null)
    && (ya.updatedAt > ya.createdAt || ('minutos' in leido.data
      ? leido.data.minutos === ya.minutos
      : leido.data.inicio.getTime() === ya.inicio?.getTime() && leido.data.fin.getTime() === ya.fin?.getTime()));
  return esElMismo
    ? { code: 201, body: { tiempo: await tiempoDelParte(merchantId, parteId) } }
    : { code: 409, body: { error: 'tramo_clave_repetida' } };
}

/** El tiempo de este envío se quitó mientras se volvía a apuntar. */
class TramoQuitadoError extends Error {}

// ── POST /admin/partes/:id/tramos — el tiempo a mano: { de, a } o { minutos }, y { dia?, claveEnvio? } ──
//
// SCRUM-2198u · Sin `dia`, el de hoy. Con él, de hoy a siete días atrás en la hora del negocio. `claveEnvio` la pone el
// móvil cuando apunta sin cobertura: si ese envío ya está apuntado, 201 sin escribir nada, AUNQUE el parte se haya
// firmado entretanto; si la clave ya se usó para otra cosa, 409. Uno nuevo en un parte firmado se niega siempre.
router.post('/:id/tramos', async (req: any, res) => {
  try {
    const found = await findParte(req);
    if (!found.ok) {
      return res.status(found.status).json({ error: found.status === 400 ? 'invalid_id' : 'not_found' });
    }
    const { parte } = found;
    const claveEnvio = req.body?.claveEnvio ?? null;
    if (claveEnvio !== null && !claveDeEnvioValida(claveEnvio)) return res.status(400).json({ error: 'tramo_clave_invalida' });
    const escrito = { de: req.body?.de, a: req.body?.a, minutos: req.body?.minutos };
    const diaPedido = req.body?.dia ?? null;
    if (claveEnvio !== null) {
      const ya = await envioYaApuntado(req.merchantId, parte.id, claveEnvio, escrito, diaPedido);
      if (ya) return res.status(ya.code).json(ya.body);
    }
    const candado = puedeEditarContenido(parte.estado as EstadoParte);
    if (!candado.ok) return res.status(409).json({ error: 'parte_locked', message: candado.motivo });
    const zonas = await zonasDe(req.merchantId);
    const hoy = diaNaturalEn(new Date(), zonas.pintar);
    const dia = diaPedido === null ? hoy : leerDiaDelTiempo(diaPedido, hoy);
    if (dia === null) return res.status(400).json({ error: 'tramo_dia_invalido' });
    const leido = leerTiempoAMano(escrito, dia, zonas.aMano);
    if (!leido.ok) return res.status(400).json({ error: leido.error });
    const data = {
      merchantId: req.merchantId,
      parteId: parte.id,
      ...leido.data,
      origen: 'manual',
      creadoPor: req.teamMemberId ?? null,
      ...(diaPedido !== null && { dia: new Date(`${dia}T00:00:00Z`) }),
    };
    if (claveEnvio === null) {
      await conElParteAbierto(req, parte, (tx) => tx.parteTramo.create({ data }));
    } else {
      try {
        await conElParteAbierto(req, parte, async (tx) => {
          await tx.parteTramo.create({ data: { ...data, claveEnvio } });
          // Si lo estaban quitando, el índice único ha hecho esperar a que acabaran: ahora se ve, y esto se deshace.
          if (await parteDelQuitado(tx, req.merchantId, claveEnvio) !== null) throw new TramoQuitadoError();
        });
      } catch (e: any) {
        if (e instanceof TramoQuitadoError) {
          const quitado = await envioYaApuntado(req.merchantId, parte.id, claveEnvio, escrito, diaPedido);
          if (quitado) return res.status(quitado.code).json(quitado.body);
        }
        // El mismo envío dos veces a la vez: el otro ha llegado antes, y se contesta lo que contestaría ahora.
        const ya = e?.code === 'P2002' && await envioYaApuntado(req.merchantId, parte.id, claveEnvio, escrito, diaPedido);
        if (!ya) throw e;
        return res.status(ya.code).json(ya.body);
      }
    }
    return res.status(201).json({ tiempo: await tiempoDelParte(req.merchantId, parte.id) });
  } catch (err: any) {
    return noSeEscribioEnElParte(res, err, '[POST /admin/partes/:id/tramos]');
  }
});

// ── PATCH /admin/partes/:id/tramos/:tramoId — corregir (✎) ───────────────────────────────────
//
// Un tramo con horas se corrige con horas, en SU día; uno de «un rato», con minutos. El que corre no
// se corrige: se para. 🔴 Corregido = APUNTADO: pasa a `origen: 'manual'`, porque sus horas ya no son
// las que marcó el servidor, y la oficina tiene que ver qué fue fichado y qué apuntado (diseño §2.3).
router.patch('/:id/tramos/:tramoId', async (req: any, res) => {
  try {
    const found = await findParte(req);
    if (!found.ok) {
      return res.status(found.status).json({ error: found.status === 400 ? 'invalid_id' : 'not_found' });
    }
    const { parte } = found;
    const candado = puedeEditarContenido(parte.estado as EstadoParte);
    if (!candado.ok) return res.status(409).json({ error: 'parte_locked', message: candado.motivo });
    const tramoId = tramoIdDe(req);
    if (tramoId === null) return res.status(400).json({ error: 'invalid_id' });
    // SCRUM-860/SCRUM-1939: sólo las columnas que este handler lee (el tramo no sale en la respuesta).
    const tramo = await prisma.parteTramo.findFirst({
      where: { id: tramoId, merchantId: req.merchantId, parteId: parte.id },
      select: { id: true, inicio: true, fin: true, origen: true, createdAt: true },
    });
    if (!tramo) return res.status(404).json({ error: 'not_found' });
    if (tramo.inicio !== null && tramo.fin === null) return res.status(409).json({ error: 'tramo_corriendo' });
    // SU día es el que se ve. Corregido pasa a ser «a mano», y así se guardan sus dos horas.
    const zonas = await zonasDe(req.merchantId);
    const dia = diaNaturalEn(tramo.inicio ?? tramo.createdAt, zonaDelTramo(tramo, zonas));
    const leido = leerTiempoAMano({ de: req.body?.de, a: req.body?.a, minutos: req.body?.minutos }, dia, zonas.aMano);
    if (!leido.ok) return res.status(400).json({ error: leido.error });
    // La forma no cambia al corregir: con horas sigue con horas, «un rato» sigue siendo un rato.
    if (('minutos' in leido.data) !== (tramo.inicio === null)) return res.status(400).json({ error: 'tramo_forma_invalida' });
    const r = await conElParteAbierto(req, parte, (tx) => tx.parteTramo.updateMany({
      where: { id: tramo.id, merchantId: req.merchantId, parteId: parte.id },
      data: { ...leido.data, origen: 'manual' },
    }));
    if (r.count === 0) return res.status(404).json({ error: 'not_found' });
    return res.json({ tiempo: await tiempoDelParte(req.merchantId, parte.id) });
  } catch (err: any) {
    return noSeEscribioEnElParte(res, err, '[PATCH /admin/partes/:id/tramos/:tramoId]');
  }
});

// ── DELETE /admin/partes/:id/tramos/:tramoId — «Quitar» (también descartar el que corre) ─────
router.delete('/:id/tramos/:tramoId', async (req: any, res) => {
  try {
    const found = await findParte(req);
    if (!found.ok) {
      return res.status(found.status).json({ error: found.status === 400 ? 'invalid_id' : 'not_found' });
    }
    const { parte } = found;
    const candado = puedeEditarContenido(parte.estado as EstadoParte);
    if (!candado.ok) return res.status(409).json({ error: 'parte_locked', message: candado.motivo });
    const tramoId = tramoIdDe(req);
    if (tramoId === null) return res.status(400).json({ error: 'invalid_id' });
    // SCRUM-2198x · Con su rastro o nada. Dentro, `prisma` ES la transacción.
    const quitado = await conElParteAbierto(req, parte, async (prisma) => {
      const tramo = await prisma.parteTramo.findFirst({ where: { id: tramoId, merchantId: req.merchantId, parteId: parte.id }, select: { claveEnvio: true } });
      const r = await prisma.parteTramo.deleteMany({ where: { id: tramoId, merchantId: req.merchantId, parteId: parte.id } });
      if (r.count === 0) return false;
      await recordAuditOrThrow({
        merchantId: req.merchantId, teamMemberId: req.teamMemberId ?? null, action: 'tramo_quitado', entityType: 'parte', entityId: parte.id,
        meta: tramo?.claveEnvio ? { claveEnvio: tramo.claveEnvio } : null,
      }, prisma);
      return true;
    });
    if (!quitado) return res.status(404).json({ error: 'not_found' });
    return res.json({ tiempo: await tiempoDelParte(req.merchantId, parte.id) });
  } catch (err: any) {
    return noSeEscribioEnElParte(res, err, '[DELETE /admin/partes/:id/tramos/:tramoId]');
  }
});

/**
 * SCRUM-683 · EL DICTADO SE ORDENA, Y NO ENTRA EN EL PARTE.
 *
 * 🔴 ESTA RUTA NO ESCRIBE NADA. Devuelve una PROPUESTA y se acabó: el técnico la corrige y la
 * confirma con el `PATCH` de siempre, que es el único sitio donde se escriben líneas. Si esta ruta
 * guardara, una cantidad que ha leído una máquina entraría en un documento que se firma y se
 * factura sin que nadie la haya mirado.
 *
 * ⚠️ Y NO ES UN `GET` PORQUE MANDA UN CUERPO, no porque cambie estado: el dictado es un párrafo
 * largo y una URL no es sitio para el texto de una obra.
 *
 * ⛔ NI UN IMPORTE, en ninguna dirección — ver la cabecera del fichero.
 */
router.post('/:id/dictado', async (req: any, res) => {
  try {
    const found = await findParte(req);
    if (!found.ok) {
      return res.status(found.status).json({ error: found.status === 400 ? 'invalid_id' : 'not_found' });
    }
    const { parte } = found;

    // El mismo candado que el PATCH, y por el mismo motivo: proponerle líneas a un parte FIRMADO
    // es ofrecerle al técnico un camino que el siguiente paso le va a cerrar.
    const candado = puedeEditarContenido(parte.estado as EstadoParte);
    if (!candado.ok) return res.status(409).json({ error: 'parte_locked', message: candado.motivo });

    const dictado = String(req.body?.dictado ?? '').trim();

    // SCRUM-1996 ① · Se ordena con NUESTRO cerebro (tarea `parte.ordenar_dictado`), pedido por la única
    // puerta del comercio; ya no con el modelo externo. 🔴 SIN CEREBRO QUE LA SIRVA (hoy: ninguno), CON
    // EL MODELO CAÍDO O FUERA DE PLAZO: NO SE BLOQUEA EL PARTE. Se devuelve la propuesta VACÍA con su
    // motivo y un 200, porque el técnico puede seguir escribiendo a mano — el dictado del teclado de su
    // móvil funciona sin nosotros y ordenar es un extra que puede faltar. `ordenarDictadoConElCerebro`
    // no lanza, y todo lo que devuelve ha pasado por `sanearDictadoDelParte`.
    const { propuesta, fallo } = await ordenarDictadoConElCerebro(cerebroDelComercio(req.merchantId), dictado);

    // SCRUM-1856b · El cerebro no contestó A TIEMPO (`tiempo_agotado`): la propuesta sigue vacía y con
    // su `motivo` de siempre, y además se dice APARTE que no contestó, para que la pantalla no le pida
    // al técnico «escríbelas tú» por algo que se cura reintentando. Cualquier otro fallo (no servida,
    // esquema inválido, error, presupuesto) NO: reintentar no lo cura. Reapuntado en SCRUM-1996 desde
    // `esCaidaTransitoria(err)` de Gemini, con GO del orquestador (regla 41).
    const noContesto = fallo === 'tiempo_agotado';

    // Los textos viajan CON la propuesta para que la pantalla no los reteclee: son microcopy
    // aprobada (regla 30) y un texto aprobado que se copia a mano deja de ser el aprobado.
    return res.json(noContesto
      ? { propuesta, avisos: AVISOS_DEL_DICTADO, noContesto: true }
      : { propuesta, avisos: AVISOS_DEL_DICTADO });
  } catch (err: any) {
    console.error('[POST /admin/partes/:id/dictado]', err?.message || err);
    return res.status(500).json({ error: 'internal_error' });
  }
});

// SCRUM-1780c · factura desde el parte firmado (GO del fundador, SCRUM-1780 c.22237); la lógica es de J1
router.post('/:id/facturar', requireRole('admin'), facturarParte);

export default router;
