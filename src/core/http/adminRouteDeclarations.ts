// src/core/http/adminRouteDeclarations.ts — SCRUM-55 (red fail-closed, S1)
//
// La tabla S1 dice: "ruta nueva = declara rol mínimo; default Admin-only".
// Aquí vive la mitad que NO se declara con requireRole: las rutas que un Técnico
// (Operario) SÍ puede usar. Toda ruta /admin debe estar en EXACTAMENTE uno de estos
// dos sitios, o el test tests/scrum55-admin-fail-closed.test.mjs falla nombrándola:
//
//   1. declara requireRole(...) en su montaje, en un router.use o en la propia ruta
//   2. está listada aquí abajo, con motivo
//
// Eso invierte el default: una ruta nueva sin declaración NO nace abierta, nace roja.
//
// ⚠️ Añadir una entrada a TECNICO_ALLOWED es una DECISIÓN DE PERMISOS, no un trámite
// para poner el test en verde. El motivo de cada línea es lo que revisa el humano.

export interface RouteDeclaration {
  method: string;
  /** Path tal y como lo monta Express, con sus params (:id). */
  path: string;
  /** Por qué el Técnico puede con esto. Una línea. Obligatorio. */
  why: string;
}

/**
 * Rutas /admin visibles para el rol Técnico ("Operario").
 * Criterio S1: "Quotes/clientes/productos crear-ver · enviar WA · ver landing" ✅,
 * "facturas: ver sí". Todo lo demás es Admin por defecto.
 */
export const TECNICO_ALLOWED: ReadonlyArray<RouteDeclaration> = [
  // Sesión y negocio (perfil REDUCIDO para técnico — el filtrado vive en app.ts)
  { method: 'GET', path: '/admin/me', why: 'Perfil de la propia sesión; no expone datos de otros' },
  // SCRUM-651 (T2) · DECISIÓN DE PERMISOS, no un trámite: abrir un Trabajo SIN presupuesto es
  // trabajo de CAMPO. El caso es una AVERÍA —el más frecuente del primer cliente real— y quien
  // la coge es el técnico, en la calle. Dejarlo admin-only obligaría a llamar a la oficina para
  // poder empezar, que es resolverlo para la persona equivocada (misma lección que SCRUM-464).
  //
  // Y no abre nada de dinero ni de reparto: esta ruta NO escribe ninguno de los campos con gate
  // (tipoOperacion, assignedUserId, cerrar), que siguen bloqueados en el PATCH. Además el Trabajo
  // nace con su autoria (operarioId) = quien lo abre, así que el técnico solo se crea trabajos SUYOS.
  { method: 'POST', path: '/admin/jobs', why: 'Abrir un Trabajo sin presupuesto (avería) es trabajo de campo del Operario; no toca campos de dinero ni de reparto' },
  // SCRUM-464 (H1 fase 4). DECISIÓN DEL FUNDADOR, no un trámite: el que baja al sótano es el
  // operario, así que dejar la precarga admin-only era resolver H1 para la persona equivocada. El
  // paquete que recibe va FILTRADO a sus trabajos —los que se le asignaron o los que creó él—,
  // porque darle el merchant entero era lo peor por RGPD: su móvil llevaría la cartera completa.
  { method: 'GET', path: '/admin/precarga', why: 'Lo que necesita llevarse a la obra para firmar sin red; FILTRADO a sus trabajos (SCRUM-464)' },
  // SCRUM-467. DECISIÓN DE PERMISOS, no un trámite, y **RE-DECLARA la de SCRUM-301 (C1)**: aquel
  // ticket cerró este listado por ser GLOBAL —le diría al técnico de qué obras AJENAS hay partes,
  // de qué clientes y con qué fechas— y dejó escrito que abrirlo era decisión de producto. Se ha
  // tomado, y con un motivo de campo: a SCRUM-464 le precargamos los albaranes en el móvil y **no
  // tenía ninguna pantalla desde la que abrirlos**. Lo que se abre NO es el listado global: va
  // FILTRADO a sus Trabajos —los que creó y los que le asignaron, los DOS ejes— y el filtro va en
  // la query. Un admin sigue viéndolo todo.
  { method: 'GET', path: '/admin/albaranes', why: 'Los partes de SUS obras, FILTRADO a sus Trabajos por los dos ejes (SCRUM-467); el listado global sigue siendo de admin' },
  // SCRUM-360 (H5 fase 2). DECISIÓN DE PERMISOS, no un trámite: escribe el entorno de LA PROPIA
  // sesión y de ninguna otra —el id sale de la cookie del que llama—, así que no es una capacidad
  // de administración. Y al revés: dejarlo admin-only dejaría SIN MEDIR justo a los técnicos, que
  // son los que más van a obra y por tanto los que más riesgo tienen de perder una firma.
  { method: 'POST', path: '/admin/entorno', why: 'Marca el entorno de su PROPIA sesión; el operario es quien más va a obra y sin él el recuento de riesgo sale sesgado' },
  // SCRUM-406. Pedir ayuda NO es una capacidad de administracion, y dejarlo admin-only callaria
  // justo al operario que esta en la obra, que es quien mas lo necesita. Mismo criterio que /admin/entorno.
  { method: 'POST', path: '/admin/soporte', why: 'Escribirnos desde dentro del producto; el operario en obra es quien mas lo necesita y no es capacidad de admin' },
  { method: 'GET', path: '/admin/merchant', why: 'Perfil del negocio REDUCIDO para técnico (sin NIF/IBAN/serie); el recorte vive en app.ts' },
  // SCRUM-1317 · DECISIÓN DE PERMISOS, no un trámite: es la portada del operario, y nace para
  // poder CERRAR `/admin/metrics/home`, que era su Inicio y devuelve el dinero del negocio (lo
  // que se debe, lo cobrado, gastos, beneficio, facturación por cliente). Ésta es una función
  // propia (`getInicioOperario`), no un recorte de aquélla: tres recuentos de listas que ya
  // puede abrir y los últimos presupuestos, que ya ve en Presupuestos. Ni un importe agregado.
  { method: 'GET', path: '/admin/metrics/inicio', why: 'SCRUM-1317: su portada — los tres recuentos de los globos del menú y los últimos presupuestos, que ya ve en Presupuestos; sin ningún importe agregado del negocio' },
  // SCRUM-1341 · DECISIÓN DE PERMISOS, no un trámite, y es del fundador («1-B», 1-oct-2026): el
  // Técnico ve la actividad de sus compañeros SIN importes. `/admin/metrics/team` reparte lo
  // COBRADO del mes por persona y se queda en admin, con su 403 exigido. Ésta es una función
  // propia (`getActividadEquipo`), no un recorte de aquélla: no consulta facturas, y no devuelve
  // el `id` de nadie, ni la estrella de «Mejor del mes», ni nada de «Sin asignar» (c.17825).
  { method: 'GET', path: '/admin/metrics/actividad-equipo', why: 'SCRUM-1341: la actividad de sus compañeros este mes — presupuestos enviados y aceptados por persona; sin ningún importe, sin el id de nadie y sin consultar facturas' },

  // Clientes — S1: "clientes crear-ver" ✅ (el BORRADO es admin, ver customersAdmin.routes.ts)
  { method: 'GET',  path: '/admin/customers', why: 'Ver la cartera de clientes es trabajo de campo' },
  { method: 'POST', path: '/admin/customers', why: 'S1: clientes crear-ver ✅' },
  { method: 'GET',  path: '/admin/customers/:id', why: 'S1: clientes crear-ver ✅' },
  { method: 'PUT',  path: '/admin/customers/:id', why: 'Corregir teléfono/dirección desde la obra' },
  // SCRUM-1138: mismo handler que el PUT de arriba (customerUpdateSchema ya es parcial), y el
  // caso que lo trae es justo el de campo: jobDetailView.js manda el NIF con PATCH antes de
  // emitir, desde la obra. Negarle el verbo al técnico y dárselo al PUT sería el mismo permiso
  // con dos puertas distintas.
  { method: 'PATCH', path: '/admin/customers/:id', why: 'SCRUM-1138: el NIF que se manda con PATCH antes de emitir, mismo caso que el PUT de arriba' },
  // SCRUM-578 (CONT-05): va con `POST`/`PUT` de clientes, que YA son de campo. Si el aviso de
  // duplicado fuera admin-only, el Operario podría seguir CREANDO clientes sin verlo nunca — y es
  // justo quien más los da de alta desde la obra, con el móvil y con prisa. El aviso quedaría
  // ciego para el único rol que lo necesita. Es SOLO LECTURA y no revela nada que no devuelva ya
  // `GET /admin/customers`, que también es de campo.
  { method: 'GET',  path: '/admin/customers/duplicados', why: 'Avisar del duplicado a quien da de alta desde la obra' },
  { method: 'GET',  path: '/admin/customers/:id/detail', why: 'Ficha e historial del cliente que va a visitar — la ficha entera; de sus documentos, sólo los suyos (SCRUM-1403)' },
  { method: 'GET',  path: '/admin/customers/:id/historial', why: 'SCRUM-980: los trabajos del cliente que va a visitar (solo los suyos)' },
  { method: 'GET',  path: '/admin/customers/:id/portal-url', why: 'Link del portal para dárselo al cliente en mano' },
  // SCRUM-1915 ②: VER si el cliente está silenciado (la insignia de su ficha). Silenciar y quitarlo
  // (POST/DELETE) son del jefe: `requireRole('admin')` en `silencio.routes.ts`.
  { method: 'GET',  path: '/admin/customers/:id/silencio', why: 'SCRUM-1915: saber, antes de visitarlo, que a este cliente no se le envía nada' },
  // SCRUM-1014 (CRM): la agenda de sitios (direcciones de obra) es la misma clase de dato que
  // `PUT /admin/customers/:id` de arriba — el técnico apunta o corrige un sitio DESDE la obra,
  // que es justo cuando más falta hace. No escribe `shippingAddress` de ningún documento
  // (P2/DOC-12 intacto): sólo la agenda.
  { method: 'GET',    path: '/admin/customers/:id/sites', why: 'Ver los sitios del cliente que va a visitar' },
  { method: 'POST',   path: '/admin/customers/:id/sites', why: 'Añadir un sitio desde la obra, igual que corregir la dirección del cliente' },
  { method: 'PUT',    path: '/admin/customers/:id/sites/:siteId', why: 'Corregir un sitio desde la obra, igual que el resto de la ficha' },
  { method: 'DELETE', path: '/admin/customers/:id/sites/:siteId', why: 'Quitar un sitio dado de alta por error, mismo nivel que crearlo' },
  // SCRUM-1005b · DECISIÓN DEL FUNDADOR, no un trámite (SCRUM-1005 c.22192, «ver y subir, todo el equipo;
  // borrar, solo admin»): el boletín, el contrato o el plano del cliente los necesita el técnico EN LA OBRA.
  // El DELETE de un documento NO está aquí: lleva `requireRole('admin')` en su ruta.
  { method: 'GET',  path: '/admin/customers/:id/documentos', why: 'Ver la lista de documentos del cliente que va a visitar (SCRUM-1005 c.22192)' },
  { method: 'POST', path: '/admin/customers/:id/documentos', why: 'Subir desde la obra el boletín o el plano del cliente; borrar sigue siendo de admin (SCRUM-1005 c.22192)' },
  { method: 'GET',  path: '/admin/customers/:id/documentos/:docId', why: 'Descargar un documento del cliente que va a visitar (SCRUM-1005 c.22192)' },
  // SCRUM-1833b · DECISIÓN DEL FUNDADOR (SCRUM-1833 c.22811 P4 ✅): ver, crear y editar los equipos, también
  // el técnico. El DELETE de un equipo NO está aquí: lleva `requireRole('admin')` en su ruta. Cruce J2→S1.
  { method: 'GET',  path: '/admin/customers/:id/equipos', why: 'Ver los equipos del cliente que va a visitar (SCRUM-1833 c.22811)' },
  { method: 'POST', path: '/admin/customers/:id/equipos', why: 'Dar de alta desde la obra el equipo que instala o revisa; borrar sigue siendo de admin (SCRUM-1833 c.22811)' },
  { method: 'PUT',  path: '/admin/customers/:id/equipos/:equipoId', why: 'Corregir desde la obra la marca, el modelo o el n.º de serie del equipo (SCRUM-1833 c.22811)' },

  // Presupuestos — S1: "quotes crear-ver · enviar WA" ✅. EMITIR FACTURA no (ver /invoice).
  { method: 'GET',  path: '/admin/quotes', why: 'S1: quotes crear-ver ✅ — SÓLO LOS SUYOS: autor, asignado o Trabajo suyo (SCRUM-1403)' },
  { method: 'GET',  path: '/admin/quotes/:id', why: 'S1: quotes crear-ver ✅ — sólo los suyos; 404 en el ajeno (SCRUM-1403)' },
  { method: 'GET',  path: '/admin/quotes/:id/pdf', why: 'Enseñar el presupuesto al cliente en la obra' },
  // SCRUM-1317 · DECISIÓN DE PERMISOS, no un trámite. Son plantillas de PRESUPUESTO
  // (`QuoteTemplate`: líneas, precios y condición de cobro), no de mensaje, y el operario crea
  // presupuestos: cerrarle la lectura le quitaba «Usar plantilla» y las plantillas rápidas del
  // editor. No enseña nada que no vea ya al presupuestar (los precios del catálogo son suyos en
  // lectura). CREAR, renombrar y borrar una plantilla es configuración y exige admin.
  { method: 'GET',  path: '/admin/templates', why: 'SCRUM-1317: usar una plantilla al montar el presupuesto (S1: quotes crear-ver); sólo lectura, crearlas y borrarlas es de admin' },
  { method: 'PUT',  path: '/admin/quotes/:id/notes', why: 'Notas internas del trabajo' },
  // SCRUM-1981 · la misma puerta que la ficha (`puedeVerElPresupuesto`: sólo los suyos, 404 en el ajeno).
  // Sin importes; el aceptado está congelado (409).
  { method: 'GET',    path: '/admin/quotes/:id/fotos', why: 'Ver las fotos de SU presupuesto (SCRUM-1981)' },
  { method: 'POST',   path: '/admin/quotes/:id/fotos', why: 'Añadir una foto a SU presupuesto no aceptado (SCRUM-1981)' },
  { method: 'DELETE', path: '/admin/quotes/:id/fotos/:fotoId', why: 'Quitar una foto de SU presupuesto no aceptado (SCRUM-1981)' },
  { method: 'PUT',    path: '/admin/quotes/:id/fotos/en-el-pdf', why: 'Decidir si las fotos de SU presupuesto no aceptado van en el PDF (SCRUM-1999)' },
  { method: 'POST', path: '/admin/quotes/:id/accept', why: 'Registrar la aceptación del cliente delante del cliente' },
  { method: 'POST', path: '/admin/quotes/:id/reject', why: 'Registrar el rechazo; simétrico de accept' },
  { method: 'POST', path: '/admin/quotes/:id/send-whatsapp', why: 'S1: "enviar WA" ✅ explícito' },
  { method: 'POST', path: '/admin/quotes/:id/send-email', why: 'Mismo envío que WA por otro canal' },
  { method: 'POST', path: '/admin/quotes/:id/enlace-copiado', why: 'Apunta que ha copiado el enlace de SU presupuesto: es entregarlo, como send-email (SCRUM-1297)' },
  { method: 'POST', path: '/admin/quotes/:id/enlace', why: 'El enlace de SU presupuesto cuando el envío ha fallado; mismo dato que ya le da la ficha (SCRUM-1653)' },

  // Facturas — S1: "Facturas: emitir/anular/R1 ❌ (VER SÍ)". Solo lectura.
  { method: 'GET', path: '/admin/invoices', why: 'S1: ver facturas ✅ — SÓLO LAS SUYAS: autor, Trabajo suyo o asignada (SCRUM-1397)' },
  { method: 'GET', path: '/admin/invoices/:id', why: 'S1: ver facturas ✅ — sólo las suyas; 404 en la ajena (SCRUM-1397)' },
  { method: 'GET', path: '/admin/invoices/:id/pdf', why: 'S1: ver facturas ✅ (solo lectura, no regenera) — sólo las suyas; 404 en la ajena (SCRUM-1397)' },

  // Trabajos — A13/JOB-1. Además hay filtro ROW-LEVEL por operarioId (SCRUM-23):
  // el técnico solo ve los suyos. Esa segunda capa la cubre tenancy-permisos.test.mjs.
  { method: 'GET',   path: '/admin/jobs', why: 'Su agenda; filtrada por operarioId (SCRUM-23)' },
  { method: 'GET',   path: '/admin/jobs/:id', why: 'Detalle de SU trabajo; 404 en el ajeno (SCRUM-23)' },
  { method: 'PATCH', path: '/admin/jobs/:id', why: 'Mover el estado del trabajo es su trabajo (FSM JOB-1)' },
  { method: 'GET',   path: '/admin/jobs/:id/ics', why: 'Su cita en el calendario del móvil' },
  // SCRUM-2008 · DECISIÓN DE PERMISOS del fundador (D4-B, SCRUM-2008 c.23359), no un trámite: el técnico
  // ASIGNADO puede pasar SU trabajo a un compañero mientras no esté terminado, si el dueño no lo apagó en
  // Ajustes. La ruta es ESTRECHA: solo se cambia a sí mismo (el resto de la lista no lo toca) y el PATCH
  // sigue cerrado a `assignedUserIds` (SCRUM-2012). La lista de compañeros va con id y nombre, sin más:
  // `GET /admin/team` sigue siendo del dueño.
  { method: 'POST',  path: '/admin/jobs/:id/pasar', why: 'El asignado se cambia a sí mismo por un compañero (SCRUM-2008, D4-B del fundador); interruptor del dueño' },
  { method: 'GET',   path: '/admin/jobs/companeros', why: 'A quién puede pasar SU trabajo: compañeros activos, solo id y nombre (SCRUM-2008); /admin/team sigue siendo del dueño' },
  // SCRUM-370 · DECISIÓN DE PERMISOS, no trámite: el técnico YA puede CREAR gastos en este
  // Trabajo (`POST /admin/expenses` está abierto a propósito desde SCRUM-135) y hasta hoy no podía
  // volver a verlos — `GET /admin/expenses` es admin-only y su nav está oculto. Quien puede crear
  // algo tiene que poder comprobarlo. Se abre por el TRABAJO y no por el listado global: así
  // hereda el candado de SCRUM-147 —un técnico solo ve SUS Trabajos— en vez de dejar enumerar
  // cotizaciones ajenas. SIN totales ni márgenes: eso sigue siendo admin-only en /admin/expenses.
  { method: 'GET',   path: '/admin/jobs/:id/gastos', why: 'Ver los gastos que ÉL acaba de meter en SU trabajo (SCRUM-370)' },
  // SCRUM-1938 · mismo candado que la de arriba (SUS trabajos): ve en el trabajo las fotos de los partes
  // que ya ve en la ficha. Sin importes.
  { method: 'GET',   path: '/admin/jobs/:id/fotos', why: 'Ver las fotos de los partes de SU trabajo, agrupadas por parte (SCRUM-1938)' },
  // SCRUM-1974 · mismo candado (`findTrabajo`, SUS trabajos): hace la foto desde la pestaña del trabajo
  // cuando no hay parte en borrador, y quita las que cuelgan del trabajo. Sin importes.
  { method: 'POST',  path: '/admin/jobs/:id/fotos', why: 'Hacer una foto en SU trabajo cuando no hay parte en borrador (SCRUM-1974)' },
  { method: 'DELETE', path: '/admin/jobs/:id/fotos/:fotoId', why: 'Quitar una foto que cuelga de SU trabajo (SCRUM-1974)' },
  { method: 'POST',  path: '/admin/jobs/:id/albaranes', why: 'Crear el parte de trabajo en la obra (albarán NO fiscal)' },

  // Albaranes — SCRUM-14/47/49: partes de trabajo NO fiscales, el caso de uso del
  // Operario por definición. Firmar/enviar es explícito en SCRUM-47.
  { method: 'PATCH', path: '/admin/albaranes/:id', why: 'Rellenar el parte en la obra (SCRUM-14)' },
  // SCRUM-302 (C2): la FICHA del albarán. Va al operario porque negarle LEER el parte mientras
  // puede rellenarlo, emitirlo y firmarlo (las líneas de al lado) sería incoherente: es la misma
  // pantalla de su trabajo de campo, solo que ahora tiene página propia en vez de ser una fila.
  // Solo lectura y filtrada por merchant, como el resto.
  { method: 'GET',   path: '/admin/albaranes/:id', why: 'Ver la ficha del parte que él mismo rellena y firma (SCRUM-302)' },
  { method: 'POST',  path: '/admin/albaranes/:id/emitir', why: 'Emitir ALBARÁN (no factura): documento NO fiscal' },
  { method: 'POST',  path: '/admin/albaranes/:id/firmar', why: 'Firma del cliente en el móvil del operario (SCRUM-49)' },

  // ── SCRUM-652 (T3 fase C) · EL PARTE DE TRABAJO ────────────────────────────────────────
  //
  // ⚠️ OJO CON EL NOMBRE: las entradas de arriba llaman «parte de trabajo» a los ALBARANES, por
  // herencia de cuando era lo único que había. Desde hoy hay un ParteTrabajo de verdad, con su
  // tabla (`partes_trabajo`) y sus rutas. Son DOS documentos distintos.
  //
  // Van a TECNICO_ALLOWED y no a admin, y no es una concesión: el parte ES el trabajo de campo
  // del Operario. Lo rellena él en la obra, lo firma el cliente delante de él, y lo hace sin
  // cobertura. Dejarlo admin-only sería entregar una pantalla que su único usuario no puede abrir.
  //
  // 🔴 Y NO ABRE NINGUNA PUERTA A DINERO: `/admin/partes` no sirve ni un importe en ninguna de sus
  // cinco rutas —`serializeParteParaElTecnico` se construye con `lineasParaElTecnico`— y no hay
  // ruta de facturar (eso es T8, bloqueado por regla 24). La valoración vive en la pantalla de
  // oficina, que todavía no existe y que cuando exista tendrá que declarar SU rol aquí.
  { method: 'GET',   path: '/admin/partes', why: 'Sus partes, para retomar el que dejó a medias en la obra' },
  { method: 'POST',  path: '/admin/partes', why: 'Abrir el parte al llegar a la obra (documento NO fiscal, sin importes)' },
  { method: 'GET',   path: '/admin/partes/:id', why: 'Ver el parte que él mismo rellena y firma; sin importes (SCRUM-652)' },
  { method: 'PATCH', path: '/admin/partes/:id', why: 'Rellenar el parte en la obra: horas, kilómetros, mano de obra y materiales. Sin precios: los pone la oficina después' },
  { method: 'POST',  path: '/admin/partes/:id/firmar', why: 'Firma del cliente en el móvil del operario, con la cola sin cobertura que ya existe (SCRUM-358)' },
  // SCRUM-653 · la SEGUNDA firma del papel. Va a TECNICO_ALLOWED por el mismo motivo que la
  // primera y con más razón: es LA SUYA. Dejarla admin-only sería pedirle al técnico que llame al
  // jefe para firmar su propio parte en la obra.
  //
  // ⚠️ Y no abre puerta a dinero: escribe en `signature_tecnico_url`, `firmado_tecnico_at` y
  // `firmado_tecnico_nombre`, y responde con el serializador del técnico, que no lleva importes.
  { method: 'POST',  path: '/admin/partes/:id/firmar-tecnico', why: 'La firma del PROPIO técnico en su parte, en la obra y sin cobertura (SCRUM-653)' },
  // SCRUM-683: trabajo de campo puro. El técnico dicta EN LA OBRA con el micro del teclado de su
  // móvil y esto solo ORDENA ese texto en las dos listas. No escribe en el parte —devuelve una
  // propuesta que él confirma— y no sirve ni un importe: el esquema que se le pide al modelo no
  // tiene campo de precio, y el saneador tampoco lo dejaría pasar.
  { method: 'POST',  path: '/admin/partes/:id/dictado', why: 'Ordenar en líneas lo que dictó en la obra; devuelve una PROPUESTA que él confirma, no escribe en el parte, y sin importes' },
  // SCRUM-1938 · las fotos del parte (antes / después). Trabajo de campo puro, como las del albarán dos
  // líneas más abajo: las hace él en la obra. Las tres pasan por `findParte` (sus partes, tres ejes) y
  // ninguna lleva importes. El texto solo se toca en borrador, como el resto del contenido.
  { method: 'POST',  path: '/admin/partes/:id/fotos', why: 'Fotos del antes y el después en el parte que él rellena en la obra (SCRUM-1938); solo en borrador' },
  { method: 'GET',   path: '/admin/partes/:id/fotos', why: 'Ver las fotos de su parte (SCRUM-1938)' },
  // SCRUM-1952 · el parte FIRMADO en PDF, como `/admin/albaranes/:id/pdf` más abajo: enseñarlo o
  // mandarlo desde la obra. Pasa por `findParte` (sus obras, tres ejes), 409 en borrador y sin importes
  // (las líneas son las del técnico). Sólo lee.
  { method: 'POST',  path: '/admin/partes/:id/enviar-whatsapp', why: 'Mandar al cliente la copia del parte que ha firmado, con confirmación; requireActivePlan, sin rol, como el albarán (SCRUM-1688)' },
  { method: 'GET',   path: '/admin/partes/:id/pdf', why: 'Ver/descargar en PDF el parte firmado de su obra, sin importes (SCRUM-1952)' },
  { method: 'PATCH', path: '/admin/partes/:id/fotos/:fotoId', why: 'Poner o cambiar el texto de una foto de su parte; solo el texto y solo en borrador (SCRUM-1938)' },
  // SCRUM-1945 · quitar una foto de SU parte: el mismo candado (solo en borrador, 409 si está firmado) y la
  // misma puerta (`findParte`). Es su trabajo de campo, como hacerla.
  { method: 'DELETE', path: '/admin/partes/:id/fotos/:fotoId', why: 'Quitar una foto de su parte; solo en borrador (SCRUM-1945)' },
  // SCRUM-1939 · el tiempo del parte: «Empezar a trabajar» ⇄ «Parar» y el tiempo a mano. Trabajo de
  // campo puro, del que está en la obra. Pasan por `findParte` (sus obras, SCRUM-992), solo en
  // borrador, y no sirven ni un importe: responden tramos (horas y minutos), nada más.
  { method: 'POST',   path: '/admin/partes/:id/tramos/iniciar', why: 'Empezar a contar el tiempo del parte en la obra (SCRUM-1939); sin importes' },
  { method: 'POST',   path: '/admin/partes/:id/tramos/parar', why: 'Parar el tiempo del parte (la comida, el final del día) (SCRUM-1939); sin importes' },
  { method: 'POST',   path: '/admin/partes/:id/tramos', why: 'Apuntar a mano el tiempo que se olvidó contar (SCRUM-1939); sin importes' },
  { method: 'PATCH',  path: '/admin/partes/:id/tramos/:tramoId', why: 'Corregir un tramo de tiempo de su parte en borrador (SCRUM-1939); sin importes' },
  { method: 'DELETE', path: '/admin/partes/:id/tramos/:tramoId', why: 'Quitar un tramo de tiempo de su parte en borrador (SCRUM-1939); sin importes' },
  { method: 'POST',  path: '/admin/albaranes/:id/duplicar', why: 'Duplicar el parte de ayer para el de hoy: el técnico rellena partes en obra, y el duplicado nace en BORRADOR sin firma ni evidencia (SCRUM-302)' },
  { method: 'GET',   path: '/admin/albaranes/:id/pdf', why: 'Enseñar/enviar el parte firmado' },
  { method: 'POST',  path: '/admin/albaranes/:id/fotos', why: 'Fotos del trabajo hecho (MEDIA-1)' },
  { method: 'GET',   path: '/admin/albaranes/:id/fotos', why: 'Ver las fotos que él mismo subió' },
  { method: 'POST',  path: '/admin/albaranes/:id/enviar-whatsapp', why: 'S1 "enviar WA" ✅; requireActivePlan, sin rol (SCRUM-47)' },
  { method: 'POST',  path: '/admin/albaranes/:id/enviar-para-firmar', why: 'Firma remota del albarán (SCRUM-47/49)' },
  // ⚠️ SCRUM-301: `GET /admin/albaranes` (el listado global) NO está en esta lista, y la razón
  // merece leerse antes de «arreglarlo» añadiéndola: es **admin-only con `requireRole`**.
  //
  // El criterio de «la misma información, agrupada» —el que justifica `consolidables` aquí abajo—
  // vale cuando la información YA era visible. Para el técnico no lo era: SCRUM-147 midió y cerró
  // que un técnico solo ve SUS Trabajos (`seesOnlyOwnJobs`, allowlist, rol desconocido restringido).
  // Los albaranes cuelgan de Trabajos, así que un listado global le enseñaría de qué obras AJENAS
  // hay partes, de qué clientes y con qué fechas: exactamente lo que la puerta principal le niega,
  // servido por la puerta de atrás. Cerrar de más es un incordio; abrir de más no se deshace.
  { method: 'GET',   path: '/admin/albaranes/pendientes-facturar', why: 'SCRUM-69: bandeja de facturación. Desde SCRUM-1346 (P1, c.20745) el técnico ve SOLO la de SUS Trabajos, con el mismo eje que GET /admin/albaranes (SCRUM-467); el "facturas: ver sí" de antes lo sustituyó la decisión B de SCRUM-1346' },
  // SCRUM-606 (ALB-01) · el buscador de presupuesto de «Nuevo albarán». Va aquí y no en admin-only
  // por COHERENCIA con el alta que abre: `POST /admin/jobs/:id/albaranes` está tres líneas más
  // arriba en esta misma lista, y con este motivo —«crear el parte de trabajo EN LA OBRA»—. Un
  // técnico que puede crear el albarán desde el Trabajo y no desde la pestaña Albaranes tendría
  // el mismo permiso por un camino y no por el otro, que es como se fabrica un 403 incomprensible.
  //
  // Y NO ABRE SUPERFICIE NUEVA: el contenido son presupuestos de `listQuotesAdmin`, la misma
  // función de `GET /admin/quotes` —declarada aquí arriba con «S1: quotes crear-ver ✅»—, así que
  // no enseña ni un presupuesto que el llamante no pudiera pedir por su cuenta. Lo que SÍ acota
  // por rol es a qué Trabajo puede aterrizar: `seesOnlyOwnJobs` marca como NO elegibles los
  // Trabajos que no son suyos (SCRUM-467), con su motivo y sin darle el `jobId`.
  { method: 'GET',   path: '/admin/albaranes/presupuestos', why: 'SCRUM-606: elegir de qué presupuesto nace el albarán que va a rellenar en la obra; mismo criterio que POST /admin/jobs/:id/albaranes' },
  { method: 'GET',   path: '/admin/albaranes/serie', why: 'SCRUM-1184: ver el siguiente número de la serie antes de crear el albarán; mismo criterio que POST /admin/jobs/:id/albaranes. Solo lectura, por merchant, no reserva número' },
  { method: 'GET',   path: '/admin/albaranes/consolidables', why: 'SCRUM-70: vista previa de la recapitulativa (cliente+mes). MISMO criterio que la bandeja de SCRUM-69 — es la misma información, agrupada: solo lectura y ningún dato que el técnico no vea ya ahí; desde SCRUM-1346 (P1, c.20745), solo de SUS Trabajos. NO emite.' },

  // ── Productos ──────────────────────────────────────────────────────────────────────────
  //
  // 🔴 SCRUM-614 (24-ago-2026) · EL CATÁLOGO SE CIERRA A ESCRITURA. **El Operario SÓLO VE.**
  //
  // AQUÍ HABÍA TRES ENTRADAS MÁS Y NO SE HAN BORRADO POR ESTORBAR — ESTÁN DEROGADAS. Eran:
  //
  //     POST   /admin/products      → 'S1: productos crear-ver ✅'
  //     PUT    /admin/products/:id  → 'Corregir un precio suelto al presupuestar'
  //     DELETE /admin/products/:id  → 'Simétrico del alta; una línea de catálogo, no el tarifario'
  //
  // Las tres se declararon el 22-jul-2026 (SCRUM-55) y la de DELETE fue además el CRITERIO con
  // el que SCRUM-365 cerró `import` y `load-catalog` («línea suelta al presupuestar → Técnico;
  // catálogo entero → Admin»). Hoy las tres exigen `requireRole('admin')` en
  // `products.routes.ts`, así que salen de esta lista: la red de SCRUM-55 exige que una ruta
  // esté en EXACTAMENTE UNO de los dos sitios, y tenerlas en los dos es rojo por «declarada dos
  // veces» — que es como se enteró este ticket de que iba bien.
  //
  // 🔴 POR QUÉ SE DEROGAN, que es lo único que no se puede reconstruir mirando el diff:
  // **aquella decisión era CORRECTA con la premisa de julio.** Una fila de `products` era una
  // línea de catálogo: un nombre y un precio de venta para autocompletar, y dejar que el
  // operario corrigiera una al presupuestar era trabajo de campo. Con DOC-08 el coste y el
  // margen SALEN DEL DOCUMENTO y pasan a vivir SÓLO en el catálogo, así que esa misma fila pasa
  // a ser **donde está escrito lo que gana el merchant**. No se relajó un criterio: se le
  // caducó el supuesto debajo, y la decisión lo sigue (fundador, 24-ago-2026).
  //
  // ⚠️ LA LECTURA SE QUEDA ABIERTA A PROPÓSITO. SCRUM-614 c.13976 (24-ago) recoge, sin sus palabras, la decisión del fundador de que coste y
  // margen los ven TODOS los roles, así que los `GET` de aquí abajo NO son un resto de la lista
  // vieja: son la otra mitad de la decisión. Cerrarlos sería ir contra ella.
  //
  // (El encabezado anterior decía además que el tarifario en bloque «NO está clasificado: ver
  // PENDIENTE_CLASIFICAR». Dejó de ser cierto en SCRUM-365, que lo clasificó con `requireRole`.)
  { method: 'GET',    path: '/admin/products', why: 'S1: productos crear-ver → ahora SOLO ver; y coste/margen los ve todo rol (fundador 24-ago-2026)' },
  { method: 'GET',    path: '/admin/products/:id', why: 'Ídem: la ficha del producto, en lectura' },
  { method: 'GET',    path: '/admin/products/autocomplete', why: 'Autocompletar al montar el presupuesto' },
  // SCRUM-162: misma familia que el autocompletado —alimenta el mismo campo del editor— y no
  // enseña nada que el técnico no vea ya: son conceptos de los presupuestos de SU merchant,
  // acotados por `req.merchantId`. Sin importes, sin clientes, sin datos de terceros.
  { method: 'GET',    path: '/admin/products/frequent-concepts', why: 'Sus conceptos más usados al montar el presupuesto' },
  { method: 'GET',    path: '/admin/products/ping', why: 'Healthcheck del módulo, sin datos' },
  { method: 'GET',    path: '/admin/providers/ping', why: 'Healthcheck del módulo, sin datos' },

  // Solicitudes entrantes, adjuntos, búsqueda y bot
  { method: 'GET',   path: '/admin/quote-requests', why: 'Solicitudes entrantes que va a presupuestar' },
  { method: 'PATCH', path: '/admin/quote-requests/:id', why: 'Marcar la solicitud como atendida' },
  // SCRUM-302: el motivo decía SOLO lo de las solicitudes, y esta ruta sirve DOS cosas desde hace
  // meses — también las fotos del albarán (la fila del Trabajo y la ficha del albarán las pintan
  // desde aquí). En un fichero de declaración de permisos eso no es cosmético: quien audita el rol
  // lee el motivo para decidir si es el que toca, y con la mitad escrita revisa sobre una premisa
  // falsa. El rol NO cambia; lo que se corrige es lo que dice servir.
  { method: 'GET',   path: '/admin/attachments/:id', why: 'Fotos que mandó el cliente con la solicitud y fotos del albarán del trabajo' },
  // SCRUM-1489: el motivo decía «todo ello ya es visible para él», y dejó de ser cierto el
  // 1-oct-2026 (SCRUM-1346 c.17952, SCRUM-1390 c.17962): de presupuestos y facturas ve los suyos.
  // El rol NO cambia; la ruta recorta con las puertas de SCRUM-1403 y SCRUM-1397.
  { method: 'GET',   path: '/admin/search', why: 'Busca clientes (la cartera entera) y, de presupuestos y facturas, sólo los suyos: autor, asignado o Trabajo' },
  { method: 'GET',   path: '/admin/bot/handoffs', why: 'Conversaciones del bot que piden persona (A8.3)' },

  // IA — ayuda a redactar/montar el presupuesto, que es su trabajo. Consume API de
  // pago: si algún día hay que limitarlo, es una cuota, no un permiso de rol.
  { method: 'POST', path: '/admin/ai/suggest-quote', why: 'Ayuda a montar el presupuesto (su trabajo)' },
  // SCRUM-71 (VOZ-ALB): el operario es JUSTO quien dicta esto, en obra y con una mano. No
  // escribe nada que no pudiera escribir a mano en el mismo albarán: devuelve líneas
  // propuestas, no las guarda. Y la ruta ya está cerrada por dos sitios más — el flag
  // VOICE_ALBARAN_ENABLED y que el albarán tiene que ser suyo y estar en borrador.
  { method: 'POST', path: '/admin/ai/suggest-albaran-lines', why: 'Dicta el parte en obra: es su trabajo' },
  // SCRUM-1925 (S1, 1.2·P4): NO es un permiso nuevo, es el reflejo de las tres de arriba. Dice qué
  // tareas sirve el cerebro (vacío con «ninguno»); sin él, la pantalla del técnico no sabe si ofrecer
  // los botones de IA que esas tres rutas ya le permiten. No lee base ni datos del comercio.
  { method: 'GET', path: '/admin/ia/disponible', why: 'Qué tareas de IA se sirven: decide si se pintan los botones que las rutas de arriba ya le permiten' },

  // Gastos — SCRUM-107. El fundador partió el router POR VERBO: CREAR es campo, LEER el
  // conjunto no. Solo estas dos quedan abiertas; las otras cinco llevan requireRole.
  { method: 'POST', path: '/admin/expenses', why: 'SCRUM-107: compra material en el almacén y lo registra desde la furgoneta' },
  { method: 'GET',  path: '/admin/expenses/categories', why: 'SCRUM-107: lista estática que necesita el formulario de alta; sin datos del negocio' },
  // SCRUM-912 · leer la foto del ticket es el PRIMER paso del alta de arriba (mismo permiso, plan
  // aprobado por el orquestador el 18-sep): LEE y NO GUARDA nada, y solo devuelve lo que está en el
  // papel que el técnico tiene en la mano. Ningún dato del negocio sale por aquí.
  { method: 'POST', path: '/admin/expenses/leer-ticket', why: 'SCRUM-912: lee la foto del ticket en el almacén para rellenar el alta; no guarda nada' },
  // SCRUM-1898 (decisión del fundador c.23115, «si que lo pueda corregir») · el técnico corrige o
  // borra SU gasto —el que lleva su `teamMemberId`— MIENTRAS NO ESTÉ VALORADO. Lo demás (gasto de
  // otro, del jefe, valorado o sin poder medirlo) le da el 403 de siempre: la puerta es por FILA,
  // dentro de la ruta (`puedeTocarSuGasto`), como el row-level de Trabajos (SCRUM-23).
  { method: 'PUT',    path: '/admin/expenses/:id', why: 'SCRUM-1898: corrige SU gasto mientras no está valorado; el ajeno, 403' },
  { method: 'DELETE', path: '/admin/expenses/:id', why: 'SCRUM-1898: borra SU gasto mientras no está valorado; el ajeno, 403' },
  // …y ve la FOTO de los gastos de SUS trabajos: la misma puerta que la lista
  // `GET /admin/jobs/:id/gastos` (SCRUM-370), por el trabajo del gasto (`puedeVerElGasto`).
  { method: 'GET',    path: '/admin/expenses/:id/foto', why: 'SCRUM-1898: la foto del ticket de un gasto de SU trabajo; la del ajeno, 404' },
];

// ─────────────────────────────────────────────────────────────────────────────
// ⚠️⚠️  LISTA TEMPORAL — TIENE QUE MENGUAR HASTA CERO  ⚠️⚠️
//
// Creada el 2026-07-22 (SCRUM-55) con 25 entradas. El fundador ordenó cerrar primero
// el Nivel 1 (dinero/fiscal) y el resto "por tandas" (D4). Estas son ese resto: NO
// están clasificadas, solo aparcadas, y hoy siguen ABIERTAS al Operario.
//
// Una lista de pendientes que nunca mengua es tener el test en verde sin hacer nada
// — exactamente el patrón que SCRUM-55 combate. Por eso el test impone DOS frenos:
//   · RATCHET: nunca puede crecer por encima de PENDIENTE_MAX. Ruta nueva → se
//     declara, no se aparca aquí.
//   · CADUCIDAD: pasada REVISAR_ANTES_DE el test FALLA. Mover la fecha es una
//     decisión consciente del fundador, no un despiste.
// ─────────────────────────────────────────────────────────────────────────────

export interface PendingDeclaration {
  method: string;
  path: string;
  /** Tanda en la que se clasifica. */
  tanda: 2 | 3;
  /** Qué hay que decidir. */
  duda: string;
}

export const PENDIENTE_CLASIFICAR: ReadonlyArray<PendingDeclaration> = [
  // TANDA 2 — economía del negocio.
  // /admin/expenses SALIÓ de aquí en SCRUM-107: era la única duda de producto real y la
  // resolvió el fundador partiendo el router POR VERBO (crear ✅ / leer 🔒), no en bloque.
  // Las 7 rutas están ahora declaradas: 2 abajo en TECNICO_ALLOWED, 5 con requireRole.

  // SCRUM-1317 (1-oct-2026): SALEN `/admin/metrics/home`, `/funnel`, `/services` y `/whatsapp`,
  // las cuatro con `requireRole('admin')`. `/home` era el Inicio del operario: antes de cerrarla
  // se le dio su propia ruta (`/admin/metrics/inicio`, arriba en TECNICO_ALLOWED), sin importes.
  //
  // Y SALE `/admin/metrics/platform-funnel`, también con `requireRole('admin')`. Su duda decía
  // que su puerta inline era «más estricta que admin», y no lo era: era OTRA pregunta.
  // `isVerifiedPlatformOwner` mira el MERCHANT (correo + marca en la base), no quién llama, así
  // que un operario del merchant dueño de la plataforma pasaba. La de rol va delante y la de
  // dueño se queda intacta detrás: ahora hacen falta las dos.

  // TANDA 3 — configuración y datos en bloque. Ninguna es flujo de campo evidente;
  // se aparcan por volumen y porque tocarlas mueve el nav del dashboard.
  // SCRUM-365: SALEN `/admin/products/import` y `/admin/products/load-catalog`, declaradas con
  // `requireRole('admin')`. No hacía falta decidir nada nuevo: su duda ya proponía admin y el
  // criterio estaba escrito arriba, en el motivo de `DELETE /admin/products/:id` («una línea de
  // catálogo, no el tarifario»). Lo que las mantenía aquí no era una duda, era la tarea sin hacer
  // — igual que le pasó a `/admin/products/export` en SCRUM-103.
  // SCRUM-312: y con ella sale `/admin/customers/import`, por el mismo criterio: un alta
  // MASIVA de clientes es catalogo entero, no una linea suelta.
  // SCRUM-1317 (1-oct-2026): LA TANDA 3 SE VACÍA. Las cuatro de `/admin/providers` y `POST`,
  // `PUT` y `DELETE` de `/admin/templates` llevan `requireRole('admin')`. `GET /admin/templates`
  // se queda con el operario, declarada arriba con su motivo verdadero — su nota de aquí decía
  // «plantillas de mensaje» y la ruta sirve plantillas de PRESUPUESTO.
];

/**
 * Tope del ratchet: la lista puede menguar, JAMÁS crecer. Bajarlo al vaciar cada tanda.
 *
 * 25 → 24 (SCRUM-55): sale /admin/metrics/team, cerrada con requireRole tras verla en 200
 * contra PRODUCCIÓN con sesión de Operario.
 *
 * 24 → 17 (SCRUM-107): salen las 7 de /admin/expenses, clasificadas por verbo.
 * 17 → 16 (SCRUM-103): sale /admin/products/export. No la sacó una revisión humana:
 * la cazó el assert nuevo, porque su propia "duda" decía que S1 ya lo había decidido.
 * 16 → 14 (SCRUM-365): salen /admin/products/import y /admin/products/load-catalog, las dos con
 * requireRole('admin'). Lo que las delató fue la ASIMETRÍA, no una revisión: `export` (leer el
 * tarifario) exigía admin desde SCRUM-103 y estas dos (reescribirlo) seguían abiertas — lo
 * protegido era leer y lo abierto, escribir. Y el criterio ya estaba escrito arriba, en el motivo
 * de DELETE /admin/products/:id: «una línea de catálogo, no el tarifario».
 *
 * BAJAR EL TOPE VA EN EL MISMO COMMIT QUE SACA LAS ENTRADAS, siempre. La lista va
 * SIEMPRE al límite exacto, sin holgura — es eso lo que hace que el ratchet muerda.
 * Dejarlo en 24 con 17 entradas NO pone el test en rojo: lo deja en verde con SIETE
 * huecos libres para aparcar sin que nadie se entere. El ratchet no protege por existir,
 * protege por ir apretado; un tope con holgura es el descuadre silencioso que este
 * fichero existe para evitar (ver SCRUM-103 sobre qué más no valida).
 */
// LAS TRES SALEN, y el numero es la suma de las dos bajadas, no la de una:
//   16 - 2 (SCRUM-365: /products/import y /products/load-catalog)
//      - 1 (SCRUM-312: /customers/import)  =  13
//
// Se resolvio asi porque quedarse en 14 o en 15 dejaria HOLGURA, y este mismo fichero dice
// por que eso es un defecto: «un tope con holgura deja huecos libres para aparcar sin que
// nadie se entere». Dos ramas bajaron el trinquete desde el mismo punto de partida y
// ninguna estaba mal; lo que estaria mal es resolver eligiendo una.
//
// 13 → 1 (SCRUM-1317, 1-oct-2026): salen doce. Once se cierran con requireRole('admin')
// —metrics/home, funnel, services y whatsapp; las cuatro de providers; POST, PUT y DELETE de
// templates— y GET /admin/templates pasa a TECNICO_ALLOWED.
//
// 1 → 0 (SCRUM-1317): sale /admin/metrics/platform-funnel, con requireRole('admin') delante de
// su puerta de dueño de plataforma. LA LISTA QUEDA VACÍA, y el tope en cero es lo que hace que
// siga mordiendo: una ruta nueva sin declarar ya no tiene dónde aparcarse.
export const PENDIENTE_MAX = 0;

/**
 * Fecha límite. Pasada esta fecha el test FALLA mientras queden pendientes.
 * Dos tandas desde el 2026-07-22. Si llega la fecha y la lista sigue llena, eso ES
 * la señal: el "por tandas" se convirtió en "nunca". Mover esta fecha requiere OK
 * del fundador y queda en el diff.
 *
 * MOVIDA del 2026-09-30 al 2026-11-01 por el fundador, el 1-oct-2026 (SCRUM-1318). Su frase
 * literal, transcrita por el orquestador del equipo de Javier en SCRUM-1317, comentario 17689:
 * «1-Sí mueve la fecha al 1 de noviembre».
 *   · Esto APLAZA, no ensancha: la lista NO crece y PENDIENTE_MAX se queda en 13.
 *   · Lo que la cierra es SCRUM-1317 (cerrar de verdad esas rutas al Operario).
 *   · El 1-nov es PLAZO, no estimación: si llega sin que SCRUM-1317 esté hecho, el test
 *     vuelve a caer, y eso es lo que se quiere. No se mueve otra vez sin otra decisión escrita.
 */
export const REVISAR_ANTES_DE = '2026-11-01';

/**
 * SCRUM-164 · GATES DE ROL POR CAMPO — enumerados a mano PORQUE la derivación no los ve.
 *
 * `scrum55-admin-fail-closed` deriva el árbol `/admin` reflejando los montajes y el marcador
 * `__requiredRole` que deja `requireRole`. Un gate que vive DENTRO del handler (porque depende
 * del cuerpo de la petición, no de la ruta) no deja marcador y es invisible para esa derivación
 * — y también para `ADMIN_ONLY_ROUTES`. Punto ciego compartido por los dos mecanismos.
 *
 * Esta lista existe para que dejen de ser invisibles: cualquier gate de rol escrito a mano en un
 * handler tiene que estar aquí, y hay un guard que lo comprueba contra el código
 * (`scrum164-gate-por-campo.test.mjs`). No es documentación: es lo que se compara.
 */
export const FIELD_LEVEL_ROLE_GATES: ReadonlyArray<{ method: string; path: string; campos: readonly string[]; why: string }> = [
  {
    method: 'PATCH',
    path: '/admin/jobs/:id',
    campos: ['tipoOperacion', 'assignedUserId', 'assignedUserIds', "status:'cerrado'", 'notes'],
    why: 'SCRUM-120: la ruta NO es admin-only (status/scheduledAt son del operario); lo reservado al admin son los campos que tocan facturación o dinero, y las notas internas, que son solo del jefe (SCRUM-1662 c.21555). Regla en roleCapabilities.adminOnlyJobField.',
  },
  {
    method: 'PATCH',
    path: '/admin/partes/:id',
    campos: ['precios'],
    why: 'SCRUM-1078: los importes de un parte son del admin; el técnico no los escribe. Regla en roleCapabilities.adminOnlyParteField.',
  },
  {
    method: 'POST',
    path: '/admin/jobs/:id/albaranes',
    campos: ['modoValoracion', 'precioUnitario', 'tipoIva', 'parteId'],
    why: 'SCRUM-1695: elegir de qué parte sale el albarán (`parteId`) es de la oficina. SCRUM-1712: el técnico crea su albarán en la obra, pero VALORARLO es del admin (como los importes del parte, SCRUM-1078). Regla en roleCapabilities.adminOnlyAlbaranField.',
  },
  {
    method: 'PATCH',
    path: '/admin/albaranes/:id',
    campos: ['modoValoracion', 'precioUnitario', 'tipoIva'],
    why: 'SCRUM-1712: el técnico rellena su albarán, pero ni lo valora, ni cambia el precio de la oficina, ni lo desvalora. Regla en roleCapabilities.adminOnlyAlbaranField.',
  },
  {
    method: 'PATCH',
    path: '/admin/quote-requests/:id',
    campos: ['visitaDesde', 'visitaHasta'],
    why: 'SCRUM-2063 ④: el técnico marca la solicitud gestionada, pero la fecha aproximada de visita, que es lo que ve el cliente en su página, la pone el admin (firma SCRUM-1656 c.23793, punto 4). Regla en roleCapabilities.adminOnlyQuoteRequestField.',
  },
];
