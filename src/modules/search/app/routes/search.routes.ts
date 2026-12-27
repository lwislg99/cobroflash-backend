// src/modules/search/app/routes/search.routes.ts
import { cabeEnColumnaInt } from '../../../../core/validation/enteroDeColumna'; // SCRUM-1379
import { Router } from 'express';
import { prisma } from '../../../../core/db/prisma';
import { numeroVisibleDelPresupuesto, numeroBuscado } from '../../../quotes/domain/revision'; // SCRUM-1483
import { whereFacturasVisibles, quienPideDe } from '../../../../core/documentos/accesoALaFactura'; // SCRUM-1489
import { wherePresupuestosVisibles } from '../../../../core/documentos/accesoAlPresupuesto'; // SCRUM-1489
import { facturaEnUnaFila } from '../../../../core/documentos/facturaParaElRol'; // SCRUM-1762am
import { clienteDelDocumento } from '../../../invoicing/domain/clienteCongelado'; // SCRUM-1650
// SCRUM-2027 · trabajos, partes, gastos, conceptos y teléfono
import { seesOnlyOwnJobs } from '../../../../core/http/roleCapabilities';
import { whereSuyoElTrabajo } from '../../../jobs/domain/accesoAlTrabajo';
import { tituloDeTrabajo } from '../../../jobs/domain/trabajoDirecto';
import { whereGastosVisibles } from '../../../expenses/domain/accesoAlGasto';
import { trabajoDelPresupuesto } from '../../../expenses/domain/expenses.service';
import { finDelNumeroDeParte, partesPorConcepto, porTelefono, presupuestosPorConcepto, trozosDeTelefono } from '../../domain/terminoBuscado';

const router = Router();

const MAX_RESULTS = 5;
// Clientes cuyos trabajos y partes se buscan por el nombre o el teléfono del cliente.
const MAX_CLIENTES = 1000;

/**
 * GET /admin/search?q=text
 * Búsqueda global en clientes, presupuestos, facturas, trabajos, partes y gastos (SCRUM-2027).
 * Devuelve hasta 5 resultados por categoría.
 *
 * SCRUM-1489 · QUIÉN VE QUÉ. Presupuestos y facturas pasan por las MISMAS dos puertas que sus
 * listas y sus fichas (`wherePresupuestosVisibles`, `whereFacturasVisibles`): un Técnico encuentra
 * los suyos —autor, asignado o Trabajo— y el admin, todos. Esta ruta era la fila 9 del censo de
 * SCRUM-1390 y se había quedado fuera: filtraba por negocio y por nada más, y devolvía a un Técnico
 * el cliente, el total y el estado de los documentos de sus compañeros.
 *
 * SCRUM-2027 · Los trabajos, los partes y los gastos se recortan igual, con el criterio que ya tienen:
 * `whereSuyoElTrabajo` (el de sus listas) y `whereGastosVisibles` (el de los gastos de un trabajo).
 * Las NOTAS del trabajo no se buscan ni viajan: son solo del jefe (SCRUM-1662).
 *
 * Los CLIENTES no se recortan, y no es un olvido: el Técnico ve la cartera entera (`GET
 * /admin/customers`, con su misma búsqueda por nombre, teléfono y email; SCRUM-979) y aquí viajan
 * esos mismos datos, sin dinero. Necesita encontrar al cliente del trabajo que está haciendo.
 */
router.get('/', async (req, res) => {
  const q = String(req.query.q || '').trim();
  if (q.length < 2) return res.json({ customers: [], quotes: [], invoices: [], jobs: [], partes: [], expenses: [] });

  const mid = req.merchantId;
  const contiene = { contains: q, mode: 'insensitive' as const };
  const porNumero = numeroBuscado(q);
  const finDeParte = finDelNumeroDeParte(q);

  try {
    // SCRUM-1489 · el recorte de quien pregunta, pedido a las puertas (no se escribe aquí un
    // segundo criterio). `null` = ve todo el negocio. Van como `AND: [...]` dentro de un `where`
    // LITERAL (los censos de tenencia y de origen leen el filtro del texto); `undefined` = Prisma
    // no recibe el `AND` y la consulta del admin es la de siempre.
    const quien = quienPideDe(req);
    const soloLoSuyo = seesOnlyOwnJobs(quien.userRole);
    const [recortePresupuestos, recorteFacturas, recorteGastos, susTrabajos, presupuestosConEso, partesConEso, clientesConEso] = await Promise.all([
      wherePresupuestosVisibles(quien), whereFacturasVisibles(quien), whereGastosVisibles(quien),
      soloLoSuyo
        ? prisma.job.findMany({ where: { merchantId: mid, ...whereSuyoElTrabajo(quien.teamMemberId) }, select: { id: true } })
        : null,
      presupuestosPorConcepto(mid, q),
      partesPorConcepto(mid, q),
      prisma.customer.findMany({
        where: { merchantId: mid, OR: [{ name: contiene }, ...porTelefono(q)] },
        select: { id: true },
        take: MAX_CLIENTES,
        orderBy: { updatedAt: 'desc' },
      }),
    ]);
    const soloSusPresupuestos = recortePresupuestos ? [recortePresupuestos] : undefined;
    const soloSusFacturas = recorteFacturas ? [recorteFacturas] : undefined;
    const soloSusGastos = recorteGastos ? [recorteGastos] : undefined;
    const soloSusTrabajos = soloLoSuyo ? [whereSuyoElTrabajo(quien.teamMemberId)] : undefined;
    // El parte no tiene relación con el Trabajo en el esquema (SCRUM-992): se cruza por sus ids.
    const soloSusPartes = susTrabajos ? [{ jobId: { in: susTrabajos.map((j) => j.id) } }] : undefined;
    const deEsosClientes = { customerId: { in: clientesConEso.map((c) => c.id) } };

    const [customers, quotes, invoices, jobs, partes, expenses] = await Promise.all([
      // Clientes: nombre, teléfono (fijo o móvil), email y referencia, lo que promete su lista
      prisma.customer.findMany({
        where: {
          merchantId: mid,
          OR: [
            { name:  { contains: q, mode: 'insensitive' } },
            ...porTelefono(q),
            { email: { contains: q, mode: 'insensitive' } },
            { internalRef: { contains: q, mode: 'insensitive' } },
          ],
        },
        select: { id: true, name: true, phone: true, mobile: true, email: true },
        take: MAX_RESULTS,
        orderBy: { updatedAt: 'desc' },
      }),

      // Presupuestos: SU NÚMERO (el que el profesional ve), nombre de cliente o concepto (SCRUM-2027).
      // SCRUM-1483: se buscaba por `id`, la clave de la tabla, que es de toda la plataforma. Quien
      // tecleaba el «12» de su lista encontraba el presupuesto cuyo id es 12 — otro documento.
      prisma.quote.findMany({
        where: {
          merchantId: mid,
          AND: soloSusPresupuestos,
          OR: [
            ...(porNumero && cabeEnColumnaInt(porNumero.quoteNumber) ? [porNumero] : []),
            { customer: { name: { contains: q, mode: 'insensitive' } } },
            { id: { in: presupuestosConEso } },
          ],
        },
        select: {
          id: true, quoteNumber: true, revision: true,
          status: true, total: true, currency: true, createdAt: true,
          customer: { select: { name: true } },
        },
        take: MAX_RESULTS,
        orderBy: { createdAt: 'desc' },
      }),

      // Facturas: número, nombre de cliente
      prisma.invoice.findMany({
        where: {
          merchantId: mid,
          AND: soloSusFacturas,
          OR: [
            { number:   { contains: q, mode: 'insensitive' } },
            { customer: { name: { contains: q, mode: 'insensitive' } } },
          ],
        },
        select: {
          id: true, number: true, status: true, total: true, currency: true, createdAt: true,
          customer: { select: { name: true } },
          type: soloLoSuyo, // SCRUM-1762am · solo a quien se le dice qué documento es
          customerName: true, // SCRUM-1650 · el nombre que quedó escrito en la factura al emitirla
        },
        take: MAX_RESULTS,
        orderBy: { createdAt: 'desc' },
      }),

      // Trabajos: lo que dice el trabajo, su cliente o el concepto del presupuesto que lo abrió
      prisma.job.findMany({
        where: {
          merchantId: mid,
          AND: soloSusTrabajos,
          OR: [
            { titulo: contiene },
            { queHayQueHacer: contiene },
            { direccion: contiene },
            deEsosClientes,
            { quoteId: { in: presupuestosConEso } },
          ],
        },
        select: { id: true, titulo: true, status: true, customerId: true },
        take: MAX_RESULTS,
        orderBy: { createdAt: 'desc' },
      }),

      // Partes: su número (entero o «PT-020»), la obra, la referencia, el cliente o el texto de una línea
      prisma.parteTrabajo.findMany({
        where: {
          merchantId: mid,
          AND: soloSusPartes,
          OR: [
            { numero: contiene },
            ...(finDeParte ? [{ numero: { endsWith: finDeParte } }] : []),
            { obra: contiene },
            { referencia: contiene },
            deEsosClientes,
            { id: { in: partesConEso } },
          ],
        },
        select: { id: true, numero: true, obra: true, customerId: true },
        take: MAX_RESULTS,
        orderBy: [{ fecha: 'desc' }, { id: 'desc' }],
      }),

      // Gastos: el concepto, el proveedor o el número de su factura
      prisma.expense.findMany({
        where: {
          merchantId: mid,
          AND: soloSusGastos,
          OR: [
            { concept: contiene },
            { provider: { name: contiene } },
            { providerInvoiceNumber: contiene },
          ],
        },
        select: { id: true, concept: true, amount: true, currency: true, date: true, jobId: true, quoteId: true },
        take: MAX_RESULTS,
        orderBy: { date: 'desc' },
      }),
    ]);

    // `Job` y `ParteTrabajo` guardan `customerId` sin relación en el esquema: el nombre se pide aparte.
    const idsDeCliente = [...new Set([...jobs, ...partes].map((f) => f.customerId).filter((id): id is number => id != null))];
    const conNombre = idsDeCliente.length === 0 ? [] : await prisma.customer.findMany({
      where: { merchantId: mid, id: { in: idsDeCliente } },
      select: { id: true, name: true },
    });
    const clienteDe = (id: number | null) => {
      const c = conNombre.find((x) => x.id === id);
      return c ? { name: c.name } : null;
    };
    const trozos = trozosDeTelefono(q);

    return res.json({
      // La fila enseña UN teléfono: aquel por el que se ha encontrado; si no, el fijo o el móvil.
      customers: customers.map(({ mobile, ...resto }) => ({
        ...resto,
        phone: [resto.phone, mobile].find((t) => t && trozos.some((s) => t.includes(s))) ?? resto.phone ?? mobile,
      })),
      // SCRUM-1483: el número viaja HECHO (`numeroVisible`) y la secuencia en crudo NO viaja: con
      // ella en la mano el navegador compondría su propio número. El `id` sigue: abre la ficha.
      quotes: quotes.map(({ quoteNumber, revision, ...resto }) => ({
        ...resto,
        numeroVisible: numeroVisibleDelPresupuesto({ quoteNumber, revision }),
      })),
      // SCRUM-1650 · la factura se enseña con el cliente que lleva ESCRITO (el de su PDF y su XML,
      // `clienteDelDocumento`), no con la ficha de hoy. Se busca por la ficha viva a propósito:
      // eso es encontrar, no pintar. La columna cruda no viaja: la forma de la respuesta no cambia.
      // SCRUM-1762am · a quien solo ve lo suyo, sin importe ni estado de cobro.
      invoices: invoices.map(({ customerName, customer, ...resto }) => ({
        ...(soloLoSuyo ? facturaEnUnaFila(resto) : resto),
        customer: customerName != null || customer
          ? { name: clienteDelDocumento({ customerName }, customer).name }
          : customer,
      })),
      jobs: jobs.map(({ customerId, titulo, ...resto }) => {
        const customer = clienteDe(customerId);
        return { ...resto, titulo: tituloDeTrabajo({ titulo, customer, jobId: resto.id }), customer };
      }),
      partes: partes.map(({ customerId, ...resto }) => ({ ...resto, customer: clienteDe(customerId) })),
      // El trabajo del gasto: a quien solo ve lo suyo no se le abre la ficha del gasto, que es del jefe.
      expenses: await Promise.all(expenses.map(async ({ quoteId, ...resto }) => ({
        ...resto,
        jobId: resto.jobId ?? (quoteId != null ? await trabajoDelPresupuesto(mid, quoteId) : null),
      }))),
    });
  } catch (err) {
    console.error('[GET /admin/search]', err);
    return res.status(500).json({ error: 'internal_error' });
  }
});

export default router;
