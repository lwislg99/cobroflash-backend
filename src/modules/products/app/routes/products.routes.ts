import { cabeEnColumnaInt } from '../../../../core/validation/enteroDeColumna'; // SCRUM-1379
import { Router, type Request } from 'express';
import {
  createProduct, listProducts, getProductById, updateProduct,
  searchProducts, exportProductsCsv, ProductRefError,
} from '../../domain/products.service';
import { prisma } from '../../../../core/db/prisma';
import { getTradeCatalog } from '../../../../core/data/tradeCatalogs';
import { getCatalogFile, midPrice, orientativoLabel } from '../../../../core/data/catalogLoader';
import { getLocale } from '../../../../core/i18n/locales';
import { requireRole } from '../../../../core/http/authMiddleware';
import { itemKindSchema } from '../../../../core/validation/schemas'; // SCRUM-609 (CAT-01)
import { conceptosFrecuentes, VENTANA_DIAS } from '../../domain/frequentConcepts'; // SCRUM-162
// SCRUM-597 (DOC-07 · P-DOC-3): el coste del catálogo es economía del negocio. Quién lo ve se
// PREGUNTA aquí, nunca se decide en la ruta (mismo trato que `entitlements.ts`, regla 34).
import { veEconomiaDelNegocio, sinCosteDeCatalogoEnLista, sinCosteDeCatalogo } from '../../../../core/visibilidadEconomica';
// SCRUM-2050 · importar una tarifa (Excel o CSV) con vista previa.
import { prepararImportacion } from '../../../system/domain/importadorCatalogo/peticion';
import { fichaDeProductos, altaDeProducto } from '../../../system/domain/importadorCatalogo/productos';
import { ejecutarCatalogo } from '../../../system/domain/importadorCatalogo/ejecutar';
import { apuntarImportacion } from '../../../system/domain/apunteDeImportacion';
// SCRUM-2185 · y actualizar los precios de los que ya estaban: solo los que la persona marque.
import { compararConCatalogo, fichaDeActualizacion, leerPrecioEs } from '../../../system/domain/importadorCatalogo/compararPrecios';
import { actualizarPrecios, deshacerActualizacion, leerMarcados } from '../../../system/domain/importadorCatalogo/actualizarPrecios';
import { requestIp } from '../../../system/audit.service';

const router = Router();

// SCRUM-1008 · texto libre, sin lista cerrada (a diferencia de `itemKind`): un SKU, la
// referencia del proveedor o la unidad son del profesional, no un vocabulario que YaQu tenga que
// decidir. Igual longitud máxima que `AlbaranLinea.unidad` (`albaran.service.ts`) para `unit`,
// por ser el mismo tipo de dato; `sku`/`supplierRef` comparten el límite de una referencia corta.
type TextoOpcional = { ok: true; valor: string | null } | { ok: false; error: string };
export function textoOpcional(v: unknown, campo: string, max: number): TextoOpcional {
  if (v === undefined || v === null) return { ok: true, valor: null };
  if (typeof v !== 'string') return { ok: false, error: `${campo}_invalid` };
  const t = v.trim();
  if (t.length > max) return { ok: false, error: `${campo}_too_long` };
  return { ok: true, valor: t || null };
}

router.get('/ping', (_req, res) => res.json({ ok: true, module: 'products' }));

// Precargar catálogo de servicios típicos por oficio (onboarding).
// Idempotente: solo carga si el merchant tiene menos de 2 productos.
// A17.1 (ONBOARD-2): para España manda data/catalogs/{gremio}.json (schema del
// master, precios ORIENTATIVOS etiquetados, borrador hasta validación) y además
// siembra las plantillas frecuentes del gremio; LATAM sigue con el catálogo TS.
// SCRUM-365 · ADMIN. La asimetría que cierra este ticket: `/export` llevaba `requireRole` y estas
// dos no, así que lo protegido era LEER el tarifario y lo abierto, REESCRIBIRLO — al revés de como
// se protege cualquier cosa. Y detrás están los precios: un tarifario reescrito es cada
// presupuesto siguiente mal, y eso no se nota hasta que el cliente firma.
//
// EL CRITERIO NO SE INVENTA AQUÍ. Ya estaba escrito en `adminRouteDeclarations.ts:84`, donde
// `DELETE /admin/products/:id` SÍ es de Técnico y su motivo dice por qué: **«Simétrico del alta;
// una línea de catálogo, no el tarifario»**. Ésa es la frontera — línea suelta al presupuestar,
// trabajo de operario; catálogo entero, no.
router.post('/load-catalog', requireRole('admin'), async (req, res) => {
  try {
    const merchant = await prisma.merchant.findUnique({
      where: { id: req.merchantId },
      select: { country: true, trade: true },
    });
    if (!merchant) return res.status(404).json({ ok: false, error: 'merchant_not_found' });

    const trade = String(req.body?.trade || merchant.trade || '').toLowerCase();
    if (!trade) return res.status(400).json({ ok: false, error: 'trade_required' });

    const existingCount = await prisma.product.count({ where: { merchantId: req.merchantId } });
    if (existingCount >= 2) {
      return res.json({ ok: true, inserted: 0, skipped: 'already_has_products' });
    }

    // ═══════════════════════════════════════════════════════════════════════════════
    // 🔴 SCRUM-646 · AQUÍ SE ESTAMPABA UN TIPO DE IVA QUE NADIE HABÍA ELEGIDO.
    //
    // Estaba `const vat = getLocale(merchant.country).defaultVat`, y ese número se escribía
    // en CADA producto que nacía de la carga por gremio. No se proponía en pantalla: se
    // GRABABA. El profesional entra por el onboarding —con la casilla marcada por defecto
    // (`onboardingView.js:284`)— o por el botón del catálogo, y en ningún sitio se le pregunta
    // por el IVA. A partir de ahí el número viaja solo: a la línea, al documento, al PDF y al
    // importe que el cliente firma.
    //
    // Y el valor dependía del PAÍS: 0,21 · 0,16 (MX) · 0,18 (PE/CL) · 0,19 (CO). Canarias es
    // `ES`, así que a un canario —que repercute IGIC— le habría puesto 21.
    //
    // AHORA NACEN SIN TIPO, y eso NO rompe nada — medido, no supuesto:
    //   · `Product.vat` es `Decimal?`: el alta no falla;
    //   · la tabla del catálogo ya pinta «—» cuando es null (`productsView.js:586`);
    //   · el CSV de exportación ya saca vacío (`products.service.ts:97`);
    //   · y la LÍNEA cae al «IVA por defecto» del documento, que el profesional VE y puede
    //     cambiar. Es la regla que ya estaba escrita: «el general SIEMBRA, nunca PISA».
    //
    // El tipo lo elige quien crea la línea. Eso es lo que cambia: de un número grabado a
    // espaldas del profesional, a un número que elige delante.
    //
    // ⛔ NO se toca la tabla de locales: sigue sirviendo moneda, idioma y los rótulos del
    // documento. Lo que se retira es el CABLEADO del IVA, no la tabla.
    // ═══════════════════════════════════════════════════════════════════════════════
    const country = (merchant.country || 'ES').toUpperCase();
    const file = country === 'ES' ? getCatalogFile(trade) : null;
    let inserted = 0;
    let templates = 0;

    if (file) {
      const priceOf = new Map<string, number>();
      for (const item of file.items) {
        const price = midPrice(item);
        priceOf.set(item.nombre, price);
        try {
          await createProduct(req.merchantId, {
            name: item.nombre,
            description: orientativoLabel(item), // etiqueta VISIBLE (spec)
            price,
            // SCRUM-646 · sin `vat`: nace sin tipo y lo elige quien crea la línea.
          });
          inserted++;
        } catch (e: any) {
          if (e?.code !== 'P2002') throw e; // duplicado → idempotente
        }
      }

      // Plantillas frecuentes del gremio (3-5) sobre el sistema existente —
      // solo si el merchant aún no tiene ninguna (mismo espíritu idempotente).
      const existingTpl = await prisma.quoteTemplate.count({ where: { merchantId: req.merchantId } });
      if (existingTpl === 0 && Array.isArray(file.plantillas)) {
        for (const tpl of file.plantillas) {
          const lines = tpl.lines
            .map((l) => ({
              concept: l.concept,
              qty: l.qty,
              price: priceOf.get(l.priceFrom) ?? 0,
              // 🔴 SCRUM-646 · TERCER SITIO, y el que menos se veía: la PLANTILLA de presupuesto
              // también llevaba el tipo por país grabado. Vive dentro de un `.map`, así que la
              // propiedad NO está sintácticamente dentro de la llamada a Prisma — mi censo por
              // AST no lo vio: lo cazó el compilador al quitar la variable. Queda escrito porque
              // es exactamente la forma que un censo de escrituras se pierde.
              //
              // Sin `tax`, la línea de la plantilla cae al «IVA por defecto» del documento igual
              // que cualquier otra: `quotesView.js` mira `vat`, luego `tax`, luego el defecto.
            }))
            .filter((l) => l.price > 0);
          if (!lines.length) continue;
          await prisma.quoteTemplate.create({
            data: {
              merchantId: req.merchantId,
              name: tpl.nombre,
              currency: 'EUR',
              lines: lines as any,
              paymentTerms: tpl.paymentTerms ?? null,
            },
          });
          templates++;
        }
      }

      return res.json({
        ok: true, inserted, templates,
        source: 'data/catalogs', status: file.status, // borrador visible aguas arriba
      });
    }

    // Fallback (LATAM o gremio sin fichero): catálogo TS clásico
    const items = getTradeCatalog(trade, merchant.country);
    if (!items.length) {
      return res.json({ ok: true, inserted: 0, skipped: 'no_catalog_for_trade' });
    }
    for (const item of items) {
      try {
        await createProduct(req.merchantId, {
          name: item.name,
          description: item.description ?? null,
          price: item.price,
          // SCRUM-646 · sin `vat`: nace sin tipo y lo elige quien crea la línea.
        });
        inserted++;
      } catch (e: any) {
        if (e?.code !== 'P2002') throw e;
      }
    }

    return res.json({ ok: true, inserted, source: 'legacy' });
  } catch (err) {
    console.error('[POST /admin/products/load-catalog]', err);
    return res.status(500).json({ ok: false, error: 'internal_error' });
  }
});

router.get('/autocomplete', async (req, res) => {
  try {
    const q = String(req.query.q || '').trim();
    if (!q) return res.json({ ok: true, items: [] });
    const items = await searchProducts(req.merchantId, q);
    // El autocompletado de la línea del presupuesto: es POR AQUÍ por donde el coste llegaba al
    // formulario, así que taparlo sólo en la ficha habría dejado la puerta de al lado abierta.
    return res.json({ ok: true, items: veEconomiaDelNegocio(req.userRole) ? items : sinCosteDeCatalogoEnLista(items) });
  } catch (err) {
    console.error('[GET /admin/products/autocomplete]', err);
    return res.status(500).json({ ok: false, error: 'internal_error' });
  }
});

// SCRUM-162 — los conceptos que ESTE merchant repite de verdad, sacados de sus presupuestos.
// Vive junto al autocompletado porque alimenta el mismo campo, aunque el dato no salga del
// catálogo sino de `Quote.lines`: no hay contador en el esquema y, medido, no hace falta.
// La lista viene VACÍA mientras no haya señal suficiente (umbral en `conceptosFrecuentes`),
// y vacío significa que el front no enseña nada — nunca «enseña lo que haya».
router.get('/frequent-concepts', async (req, res) => {
  try {
    const desde = new Date(Date.now() - VENTANA_DIAS * 24 * 60 * 60 * 1000);
    // Regla 2: SIEMPRE acotado al tenant. Y acotado también en el tiempo: la ventana se
    // aplica en la consulta además de en la función pura, para no traerse a memoria un
    // histórico entero el día que lo haya.
    const presupuestos = await prisma.quote.findMany({
      where: { merchantId: req.merchantId, createdAt: { gte: desde } },
      select: { lines: true, createdAt: true },
      orderBy: { id: 'desc' },
      take: 500,
    });
    return res.json({ ok: true, items: conceptosFrecuentes(presupuestos) });
  } catch (err) {
    console.error('[GET /admin/products/frequent-concepts]', err);
    return res.status(500).json({ ok: false, error: 'internal_error' });
  }
});

// SCRUM-103: EXPORT del tarifario completo. S1 marca los exports como ❌ para Técnico
// y el resto ya estaban cerrados (/admin/exports/*.csv); esta se quedó fuera y siguió
// aparcada en PENDIENTE_CLASIFICAR con una "duda" que decía, ella misma, que S1 ya lo
// había decidido. La cazó el assert 2 de SCRUM-103 sobre datos reales — segundo caso
// del patrón de metrics/team, no un sabotaje de prueba.
router.get('/export', requireRole('admin'), async (req, res) => {
  try {
    const csv = await exportProductsCsv(req.merchantId);
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="products.csv"');
    return res.status(200).send(csv);
  } catch (err) {
    console.error('[GET /admin/products/export]', err);
    return res.status(500).json({ ok: false, error: 'internal_error' });
  }
});

// SCRUM-2121 · `POST /import` (el CSV viejo, con el texto en `csv`) se RETIRÓ: desde SCRUM-2050d su
// única pantalla importa por `/import/analizar` + `/import/ejecutar`, y una escritura en bloque del
// tarifario sin nadie que la llame es una puerta más que nadie mira. `importProductsCsv` se queda en el
// dominio, sin llamador: la sigue probando `scrum339`.

// ── SCRUM-2050 · importar una TARIFA de cualquier Excel o CSV: ANALIZAR (no escribe) y EJECUTAR ──
// Mismo contrato que el importador de clientes: `{ fichero: base64, huella, mapeo, excluidas }`, más
// `iva` (tanto por uno, si el precio lo lleva dentro) y `decimal` (si hay que aclarar «1.234»). Los
// errores van como CÓDIGO; los textos de pantalla los firma el fundador. Admin, por el criterio de
// SCRUM-365 (el bloque de Productos de `adminRouteDeclarations.ts`): esto escribe el tarifario en bloque.
router.post('/import/analizar', requireRole('admin'), async (req, res) => {
  try {
    const p = await prepararImportacion(req.body, fichaDeProductos, 'analizar');
    if (!p.ok) return res.status(p.status).json({ error: p.error, max: p.max });
    return res.json({ ok: true, huella: p.huella, codificacion: p.tabla.codificacion, ...p.plan });
  } catch (err) {
    console.error('[POST /admin/products/import/analizar]', (err as Error)?.message ?? err);
    return res.status(500).json({ error: 'internal_error' });
  }
});

router.post('/import/ejecutar', requireRole('admin'), async (req, res) => {
  try {
    const precioEs = leerPrecioEs(req.body);
    if (precioEs === undefined) return res.status(400).json({ error: 'precio_es_no_valido' });
    const p = await prepararImportacion(req.body, fichaDeProductos, 'ejecutar');
    if (!p.ok) return res.status(p.status).json({ error: p.error, max: p.max });
    const r = await ejecutarCatalogo(p.plan, (datos) => altaDeProducto(req.merchantId, datos, precioEs));
    apuntarImportacion(req, 'product', p.huella, r);
    return res.json({ ok: true, ...r });
  } catch (err) {
    console.error('[POST /admin/products/import/ejecutar]', (err as Error)?.message ?? err);
    return res.status(500).json({ error: 'internal_error' });
  }
});

// ── SCRUM-2185 · los productos que YA están: comparar (no escribe), actualizar los marcados y deshacer ──
// Aparte de `/import/ejecutar`, que sigue saltando lo que ya existe: actualizar es siempre un sí explícito.
// Admin, por el mismo criterio que el resto del importador (SCRUM-365). El contrato, en docs/master/SCRUM-2185.md.
const catalogoParaComparar = (merchantId: number) => prisma.product.findMany({
  where: { merchantId }, select: { id: true, name: true, sku: true, supplierRef: true, price: true, cost: true },
});
const quienEs = (req: Request) => ({ merchantId: req.merchantId, teamMemberId: req.teamMemberId ?? null, ip: requestIp(req) });

router.post('/import/comparar', requireRole('admin'), async (req, res) => {
  try {
    const precioEs = leerPrecioEs(req.body);
    if (precioEs === undefined) return res.status(400).json({ error: 'precio_es_no_valido' });
    const p = await prepararImportacion(req.body, fichaDeActualizacion, 'analizar', fichaDeProductos);
    if (!p.ok) return res.status(p.status).json({ error: p.error, max: p.max });
    const c = compararConCatalogo(p.plan, await catalogoParaComparar(req.merchantId), precioEs);
    return res.json({ ok: true, huella: p.huella, hoja: p.plan.hoja, mapeo: p.plan.mapeo, ...c });
  } catch (err) {
    console.error('[POST /admin/products/import/comparar]', (err as Error)?.message ?? err);
    return res.status(500).json({ error: 'internal_error' });
  }
});

router.post('/import/actualizar', requireRole('admin'), async (req, res) => {
  try {
    const precioEs = leerPrecioEs(req.body);
    if (precioEs === undefined) return res.status(400).json({ error: 'precio_es_no_valido' });
    const p = await prepararImportacion(req.body, fichaDeActualizacion, 'ejecutar', fichaDeProductos);
    if (!p.ok) return res.status(p.status).json({ error: p.error, max: p.max });
    const marcados = leerMarcados(req.body?.marcados);
    if (marcados === null) return res.status(400).json({ error: 'marcados_no_validos' });
    if (marcados.length === 0) return res.status(400).json({ error: 'nada_marcado' });
    const c = compararConCatalogo(p.plan, await catalogoParaComparar(req.merchantId), precioEs);
    if (c.preguntaPrecio && c.precioEs === null) return res.status(400).json({ error: 'falta_que_es_el_precio' });
    const r = await actualizarPrecios(quienEs(req), c.productos, marcados, { huella: p.huella, precioEs: c.precioEs });
    return res.json({ ok: true, ...r });
  } catch (err) {
    console.error('[POST /admin/products/import/actualizar]', (err as Error)?.message ?? err);
    return res.status(500).json({ error: 'internal_error' });
  }
});

router.post('/import/actualizar/deshacer', requireRole('admin'), async (req, res) => {
  try {
    const { lote } = req.body ?? {};
    if (typeof lote !== 'string' || lote === '') return res.status(400).json({ error: 'sin_lote' });
    const r = await deshacerActualizacion(quienEs(req), lote);
    if (!r.ok) return res.status(r.error === 'error_al_guardar' ? 500 : 409).json({ error: r.error });
    return res.json(r);
  } catch (err) {
    console.error('[POST /admin/products/import/actualizar/deshacer]', (err as Error)?.message ?? err);
    return res.status(500).json({ error: 'internal_error' });
  }
});

router.get('/', async (req, res) => {
  try {
    const items = await listProducts(req.merchantId);
    return res.json({ ok: true, items: veEconomiaDelNegocio(req.userRole) ? items : sinCosteDeCatalogoEnLista(items) });
  } catch (err) {
    console.error('[GET /admin/products]', err);
    return res.status(500).json({ ok: false, error: 'internal_error' });
  }
});

router.get('/:id', async (req, res) => {
  try {
    const id = Number(req.params.id);
    if (!cabeEnColumnaInt(id)) return res.status(400).json({ ok: false, error: 'invalid_id' });
    const item = await getProductById(req.merchantId, id);
    if (!item) return res.status(404).json({ ok: false, error: 'not_found' });
    return res.json({ ok: true, item: veEconomiaDelNegocio(req.userRole) ? item : sinCosteDeCatalogo(item) });
  } catch (err) {
    console.error('[GET /admin/products/:id]', err);
    return res.status(500).json({ ok: false, error: 'internal_error' });
  }
});

// ─────────────────────────────────────────────────────────────────────────────────────────
// SCRUM-614 · EL CATÁLOGO SE CIERRA A ESCRITURA. El Operario SÓLO VE.
//
// Esto DEROGA la decisión del 22-jul-2026 («Simétrico del alta; una línea de catálogo, no el
// tarifario»), que abría POST/PUT/DELETE al Técnico. Aquella decisión no era un error: era
// correcta MIENTRAS una fila del catálogo fuese una línea de catálogo — un nombre y un precio
// de venta para autocompletar. Con DOC-08 el coste y el margen salen del documento y pasan a
// vivir SÓLO aquí, así que la fila pasa a ser DONDE ESTÁ ESCRITO LO QUE GANA EL MERCHANT.
// Caducó la premisa; la decisión la sigue (fundador, 24-ago-2026).
//
// ⚠️ LA LECTURA NO SE TOCA, y no es un olvido: SCRUM-614 c.13976 (24-ago) recoge, sin sus palabras, la decisión del fundador de que coste y margen
// los ven TODOS los roles. `GET /` y `GET /:id` siguen abiertos y siguen devolviendo `cost`.
// Cerrar la lectura aquí sería ir contra esa decisión, no completarla.
//
// El registro de la derogación vive en `adminRouteDeclarations.ts`, donde estaba la entrada
// vieja, y lo vigila `tests/scrum365-permisos-tarifario.test.mjs` — el mismo guard que hasta hoy
// protegía lo contrario, INVERTIDO en este ticket en vez de borrado.
// ─────────────────────────────────────────────────────────────────────────────────────────
router.post('/', requireRole('admin'), async (req, res) => {
  try {
    const { name, description, price, cost, vat, providerId, isActive, itemKind } = req.body || {};
    // SCRUM-609 · el lado se valida contra la lista CERRADA. Un valor de fuera no entra:
    // una columna de texto libre acabaría con «producto», «Producto» y «PRODUCTOS» dentro.
    const ladoNuevo = itemKindSchema.safeParse(itemKind);
    if (!ladoNuevo.success) return res.status(400).json({ ok: false, error: 'item_kind_invalid' });
    if (!name || typeof name !== 'string') return res.status(400).json({ ok: false, error: 'name_required' });
    if (price == null || Number.isNaN(Number(price))) return res.status(400).json({ ok: false, error: 'price_required' });
    const priceNum = Number(price);
    if (priceNum <= 0) return res.status(400).json({ ok: false, error: 'price_invalid' });
    const sku = textoOpcional(req.body?.sku, 'sku', 60);
    if (!sku.ok) return res.status(400).json({ ok: false, error: sku.error });
    const supplierRef = textoOpcional(req.body?.supplierRef, 'supplier_ref', 60);
    if (!supplierRef.ok) return res.status(400).json({ ok: false, error: supplierRef.error });
    const unit = textoOpcional(req.body?.unit, 'unit', 40);
    if (!unit.ok) return res.status(400).json({ ok: false, error: unit.error });
    // SCRUM-1379 · el id del CUERPO va a la base igual que el de la URL.
    if (providerId != null && !cabeEnColumnaInt(Number(providerId))) return res.status(400).json({ ok: false, error: 'invalid_id' });
    const created = await createProduct(req.merchantId, {
      name, description,
      price: priceNum,
      // SCRUM-597 · mismo criterio que el PUT: quien no ve el coste no lo fija. `null` es «no se
      // sabe», que es exactamente lo que un alta hecha por un técnico puede afirmar.
      cost: veEconomiaDelNegocio(req.userRole) && cost != null ? Number(cost) : null,
      vat: vat == null ? null : Number(vat),
      providerId: providerId == null ? null : Number(providerId),
      isActive: isActive === undefined ? true : Boolean(isActive),
      itemKind: ladoNuevo.data ?? null,
      sku: sku.valor,
      supplierRef: supplierRef.valor,
      unit: unit.valor,
    });
    return res.status(201).json({ ok: true, item: created });
  } catch (err: any) {
    // SCRUM-1892 · proveedor que no es de este merchant: entrada inválida (400), no un 500.
    if (err instanceof ProductRefError) return res.status(400).json({ ok: false, error: err.code });
    if (err?.code === 'P2002') return res.status(409).json({ ok: false, error: 'name_duplicate' });
    console.error('[POST /admin/products]', err);
    return res.status(500).json({ ok: false, error: 'internal_error' });
  }
});

// SCRUM-614 · admin. Ver el bloque de `POST /`. Y ojo a lo que arrastra: «Desactivar» es ESTA
// ruta con `{ isActive: false }`, así que retirar un producto pasa a ser también de admin. Es
// coherente con la decisión —«el Operario SÓLO VE»— y se escribe aquí porque desde fuera parece
// otro botón: no lo es, es el mismo verbo.
router.put('/:id', requireRole('admin'), async (req, res) => {
  try {
    const id = Number(req.params.id);
    if (!cabeEnColumnaInt(id)) return res.status(400).json({ ok: false, error: 'invalid_id' });
    const body = req.body || {};
    const patch: any = {};
    if (body.name !== undefined)       patch.name = body.name;
    if (body.description !== undefined) patch.description = body.description;
    if (body.price !== undefined)      patch.price = Number(body.price);
    // SCRUM-597 · quien NO ve el coste tampoco lo escribe. No es celo: su formulario ya no trae
    // el campo, así que un `cost` en ESTE cuerpo sólo puede venir de un cliente que se lo inventa
    // — y aceptarlo dejaría que un técnico pusiera a null el coste de un artículo que ni siquiera
    // puede leer. Se IGNORA la clave (no se rechaza la petición entera): el resto del PUT es suyo.
    if (body.cost !== undefined && veEconomiaDelNegocio(req.userRole)) {
      patch.cost = body.cost == null ? null : Number(body.cost);
    }
    if (body.vat !== undefined)        patch.vat  = body.vat  == null ? null : Number(body.vat);
    if (body.isActive !== undefined)   patch.isActive = Boolean(body.isActive);
    if (body.providerId !== undefined) patch.providerId = body.providerId == null ? null : Number(body.providerId);
    // SCRUM-1379 · el id del CUERPO va a la base igual que el de la URL.
    if (patch.providerId != null && !cabeEnColumnaInt(patch.providerId)) return res.status(400).json({ ok: false, error: 'invalid_id' });
    // SCRUM-609 · misma lista cerrada que en el alta. `undefined` no toca la columna.
    if (body.itemKind !== undefined) {
      const lado = itemKindSchema.safeParse(body.itemKind);
      if (!lado.success) return res.status(400).json({ ok: false, error: 'item_kind_invalid' });
      patch.itemKind = lado.data ?? null;
    }
    // SCRUM-1008 · sólo toca la columna si la clave VIAJA, igual que el resto del PUT: no
    // enviarla deja el dato como estaba, y enviarla vacía SÍ borra (mismo trato que `description`).
    if (body.sku !== undefined) {
      const r = textoOpcional(body.sku, 'sku', 60);
      if (!r.ok) return res.status(400).json({ ok: false, error: r.error });
      patch.sku = r.valor;
    }
    if (body.supplierRef !== undefined) {
      const r = textoOpcional(body.supplierRef, 'supplier_ref', 60);
      if (!r.ok) return res.status(400).json({ ok: false, error: r.error });
      patch.supplierRef = r.valor;
    }
    if (body.unit !== undefined) {
      const r = textoOpcional(body.unit, 'unit', 40);
      if (!r.ok) return res.status(400).json({ ok: false, error: r.error });
      patch.unit = r.valor;
    }
    if (Object.keys(patch).length === 0) return res.status(400).json({ ok: false, error: 'empty_update' });
    const updated = await updateProduct(req.merchantId, id, patch);
    if (!updated) return res.status(404).json({ ok: false, error: 'not_found' });
    return res.json({ ok: true, item: updated });
  } catch (err: any) {
    // SCRUM-641 · el MISMO criterio que `POST /` unas líneas más arriba, copiado y no inventado:
    // una escritura de UNA fila que choca con el índice único no es un servidor roto, es un
    // nombre cogido. Antes caía al 500 de abajo, y un 500 dice «se ha roto algo» — mensaje
    // distinto para quien mira y arreglo distinto para quien programa.
    //
    // ⚠️ Las rutas MASIVAS (`POST /load-catalog`, `POST /import`) NO hacen esto y siguen igual:
    // ahí un duplicado se SALTA y la operación entera sigue siendo un éxito. El reparto es
    // masiva vs una sola fila, y `PUT /:id` es de las segundas.
    if (err instanceof ProductRefError) return res.status(400).json({ ok: false, error: err.code }); // SCRUM-1892
    if (err?.code === 'P2002') return res.status(409).json({ ok: false, error: 'name_duplicate' });
    console.error('[PUT /admin/products/:id]', err);
    return res.status(500).json({ ok: false, error: 'internal_error' });
  }
});

// ═══════════════════════════════════════════════════════════════════════════════════════════
// 🛑 SCRUM-614 · AQUÍ VIVÍA `DELETE /admin/products/:id`, Y SE HA RETIRADO.
//
// Era un borrado FÍSICO (`prisma.product.delete`) sin comprobar nada. Se retira por decisión del
// fundador delegada en el asesor (1-sep-2026), y el motivo salió de la propia medición del
// ticket: **«Desactivar» ya existía justo al lado** —`PUT` con `isActive`— y nada empujaba hacia
// la opción reversible.
//
// Lo irreversible es lo caro. Y con DOC-08 la fila pasa a ser donde está escrito el margen:
// `cost` NO sale por ninguna vía que el merchant pueda usar —`exportProductsCsv` lo filtra del
// `select`, y los seis datasets de `datos.zip`/`portabilidad.zip` no incluyen el catálogo—, así
// que un clic destruía el único registro del margen sin recuperación.
//
// ⚠️ NO SE SUSTITUYE POR UN BORRADO LÓGICO EN ESTA RUTA. «Desactivar» ya es `PUT /:id` con
// `isActive: false`: una segunda puerta que hiciera lo mismo sería otro sitio donde se decide lo
// mismo, y eso es lo que este ticket lleva toda la semana desmontando.
//
// 🛑 CONSECUENCIA VIVA Y DECLARADA, que no se tapa: `@@unique([merchantId, nameSearch])` **NO
// mira `isActive`**, así que un producto desactivado SIGUE OCUPANDO SU NOMBRE — recrearlo revienta
// y el importador CSV lo cuenta como `skipped`. Retirado el borrado, hoy **no queda ninguna forma
// de liberar un nombre**. El diff que lo arregla está PREPARADO Y PARADO: `prisma/schema.prisma`
// es de los fundadores. Está en `docs/master/SCRUM-614.md` con sus dos opciones y lo que cuesta
// cada una.
// ═══════════════════════════════════════════════════════════════════════════════════════════

export default router;
