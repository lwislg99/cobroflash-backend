// public/dashboard/js/jobRailBlocks.js — SCRUM-318 (G3)
//
// EL CONTENIDO DEL RAIL DEL TRABAJO. G1 dejó los cinco bloques declarados y la rejilla montada;
// esto los llena.
//
// ─────────────────────────────────────────────────────────────────────────────────────────
// POR QUÉ SON FUNCIONES PURAS Y NO DOM
//
// El ticket exige probar que **el `href` del mapa se construye con el MISMO dato que se pinta**.
// Con el enlace armado dentro del render, esa prueba obliga a montar un navegador y acaba siendo
// una que nadie ejecuta. Aquí cada bloque devuelve DATOS —texto y enlace juntos, de una sola
// variable— y la vista solo los pinta: el test compara los dos campos y no hay forma de que
// diverjan sin que salte.
//
// LA REGLA DEL HUECO (la misma de D4, G5 y del rail de G1): **o está el dato, o no está el
// bloque.** Nada de «—», ni «Sin datos», ni un bloque con el título y el cuerpo vacío. Un
// constructor sin dato devuelve `null` y desaparece.

// Rótulos APROBADOS por el fundador (regla 30): CLIENTE · DÓNDE · DINERO · PRESUPUESTO ·
// RESPONSABLE. Los que NO están aprobados llevan marcador — ver `MARCA_MICRO` abajo.
// Consta en: SCRUM-1502 comentario 20514.
const JOB_RAIL_TITULOS = {
  cliente: 'CLIENTE',
  donde: 'DÓNDE',
  dinero: 'DINERO',
  presupuesto: 'PRESUPUESTO',
  responsable: 'RESPONSABLE',
};

// SCRUM-424 · rótulo del enlace a mapa: APROBADO por el asesor el 10-ago-2026 (regla 30). Sale
// literalmente del diseño del bloque G («DÓNDE → abrir en mapa»), no se ha inventado aquí. Antes
// era `[PENDIENTE microcopy oficial]`, y ese marcador se descuenta del censo de SCRUM-402.
const ROTULO_ABRIR_EN_MAPA = 'Abrir en mapa';

// SCRUM-982 · rótulo de la nota del cliente en el bloque CLIENTE. FIRMADO por el orquestador por
// delegación del fundador (SCRUM-982, comentario 16065): etiqueta pequeña, sin dos puntos ni icono.
const ROTULO_NOTA_DEL_CLIENTE = 'Nota del cliente';

const limpio = (v) => (v == null ? '' : String(v).trim());

/**
 * CLIENTE — nombre y teléfono PULSABLE.
 *
 * «📞 34600000000» como texto plano es un número que hay que copiar a mano con las manos sucias;
 * pulsable es una llamada. El teléfono es opcional: sin él se pinta el bloque con el nombre solo,
 * no una línea de teléfono vacía.
 */
//
// SCRUM-1171 · A QUÉ NÚMERO SE LLAMA Y A CUÁL SE ESCRIBE, SIN UN TERCER CRITERIO. Antes todo salía de
// `phone`, así que un cliente con solo móvil se quedaba sin 📞 y sin 💬.
//   · 📞 — los `tel:` de `contactoDelCliente` (api.js, SCRUM-1032), el MISMO que usan la lista y la
//     ficha de Clientes: uno al fijo y otro al móvil (uno solo si son el mismo número).
//   · 💬 — `customer.numeroWhatsApp`, que el SERVIDOR resuelve con `canalDeWhatsApp` (el mismo criterio
//     que el envío real). El front no elige número: solo lo pasa por la normalización de `api.js`.
// `contacto` llega INYECTADO (como `fmtMoney`): este fichero sigue sin tocar `window`. Sin él no se pinta
// ningún enlace —nunca una normalización hecha aquí aparte—.
function bloqueCliente(job, contacto) {
  const cliente = (job && job.customer) || {};
  const nombre = limpio(cliente.name);
  const k = typeof contacto === 'function' ? contacto(cliente) : null;
  const wa = typeof contacto === 'function' && limpio(cliente.numeroWhatsApp)
    ? contacto({ mobile: cliente.numeroWhatsApp }).whatsapp : null;
  const telefonos = k ? [k.telefono, k.movil].filter(Boolean) : [];
  // SCRUM-982 · la nota del cliente, tal cual la escribió el profesional: se recortan los extremos
  // y NADA más — los saltos de línea de dentro son suyos y se pintan. Sin nota, sin línea.
  const nota = limpio(cliente.notes);
  if (!nombre && !telefonos.length && !wa && !nota) return null;

  const lineas = [];
  if (nombre) lineas.push({ texto: nombre, fuerte: true });
  // SCRUM-1762b · `icono` es el NOMBRE del icono del set del menú (lo dibuja el CSS), no un emoji.
  for (const t of telefonos) lineas.push({ texto: t.texto, icono: 'telefono', href: t.href });
  if (wa) lineas.push({ texto: 'WhatsApp', icono: 'whatsapp', href: wa.href });
  if (nota) lineas.push({ texto: nota, etiqueta: ROTULO_NOTA_DEL_CLIENTE, nota: true });
  return { id: 'cliente', titulo: JOB_RAIL_TITULOS.cliente, lineas };
}

/**
 * DÓNDE — la dirección de la OBRA y el enlace a mapa.
 *
 * ✅ SCRUM-424 · YA SE PINTA. Hasta hoy no lo hacía nunca, y no era un fallo de este código:
 * **`Job.direccion` es campo propio y nadie lo escribía** — el bloque estaba construido y era
 * INALCANZABLE. El escritor lo abre `PATCH /admin/jobs/:id` (mismo patrón que `titulo` en
 * SCRUM-317) y se teclea en «Datos» del detalle del Trabajo.
 *
 * ⚠️ Y SIGUE SIN RELLENARSE CON LA DEL CLIENTE, que era la trampa evidente. Primero porque el
 * `Customer` **no tiene** dirección (medido: ni `address`, ni `city`, ni `postal`; `Quote` tampoco).
 * Y segundo porque, aunque la tuviera, sería la fiscal y no la de la obra: **un enlace a mapa que
 * lleva al sitio equivocado es peor que no tenerlo, porque el que no existe no se sigue.**
 *
 * La regla del hueco NO cambia: sin dato, no hay bloque y no hay enlace.
 */
function bloqueDonde(job) {
  const direccion = limpio(job && job.direccion);
  if (!direccion) return null; // sin dato → sin bloque → sin enlace a mapa

  // UNA sola variable para lo que se lee y para adonde se conduce. Si un día se pintara un texto y
  // se enlazara otro, el usuario leería una cosa y conduciría a otra.
  return {
    id: 'donde',
    titulo: JOB_RAIL_TITULOS.donde,
    lineas: [{ texto: direccion }],
    enlace: {
      texto: ROTULO_ABRIR_EN_MAPA,
      href: `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(direccion)}`,
      desde: direccion, // el dato del que sale el href, para que el guard lo compare con lo pintado
    },
  };
}

/**
 * DINERO — cobrado y pendiente.
 *
 * `Aceptado` NO se repite aquí: ya es el titular del cuerpo, a 2,2 rem. El mismo número dos veces
 * en la misma pantalla no informa, y en una columna de 220 px compite con lo que sí es nuevo.
 *
 * Una línea se pinta solo si tiene dato, y el bloque solo si le queda alguna. `Pendiente` exige
 * además un importe de referencia (`aceptado > 0`): sin él no hay nada contra lo que estar
 * pendiente, y afirmarlo es el defecto que SCRUM-363 arregló en el chip de cobro.
 */
/*
 * SCRUM-319 (G4) añade los JUSTIFICANTES DE COBRO, que salen de la pila de documentos y aterrizan
 * aquí enlazados. Es el criterio de B4 aplicado a esta pantalla: un justificante y una factura son
 * dos documentos con significados legales distintos, y ordenarlos juntos por fecha los presenta
 * como si fueran lo mismo. El justificante es la prueba de un cobro, así que vive con el dinero.
 *
 * ⚠️ Solo el JUSTIFICANTE. Las facturas y las rectificativas NO entran: mandarlas aquí sería
 * cometer el mismo error de B4 en dirección contraria. Se quedan en su sección hasta que el
 * fundador decida (SCRUM-319, hallazgo).
 */
function bloqueDinero(job, fmt) {
  const aceptado = Number((job && job.totalAceptado) || 0);
  const cobrado = Number((job && job.totalCobrado) || 0);
  const moneda = (job && job.quote && job.quote.currency) || 'EUR';

  const lineas = [];
  // 🔴 SCRUM-917e (D) · «Cobrado» y «Pendiente» YA NO SE PINTAN AQUÍ. Los trajo SCRUM-318 (G3)
  // cuando el cuerpo sólo tenía el titular «Total aceptado»; desde que el cuerpo tiene la franja,
  // esta columna repetía dos de sus tres cifras. Medido: con las dos aquí, «590,00 €» se leía
  // siete veces en la pantalla. La misma verdad dicha dos veces no es redundancia útil, es la
  // pantalla que no elige.
  //
  // ⚠️ El aviso de cobro de más (SCRUM-907/887) TAMBIÉN se va de aquí, por lo mismo: se sigue
  // dando, entero y con su literal firmado, en «Qué falta para cobrar» — que es donde se explica,
  // y no en una columna de 220 px. `seccionCobroVisible` devuelve `true` cuando hay exceso
  // justamente para que esa sección exista aunque no haya ningún otro hueco, así que quitarlo de
  // aquí no lo deja sin decir en ningún sitio. Lo vigila `guard:detalle-trabajo-917` (D.10), que
  // falla RUIDOSAMENTE si el aviso desaparece de la pantalla.

  // Se clasifican con `tipoDeFactura`, la MISMA condición que usa la pila para repartir: si aquí
  // se repitiera el `startsWith('J-')` a mano, un cambio en una de las dos copias mandaría el
  // mismo documento a dos sitios, o a ninguno.
  const clasifica = (typeof tipoDeFactura === 'function')
    ? tipoDeFactura
    : (typeof require === 'function' ? require('./jobDocsReparto.js').tipoDeFactura : null);
  const invoices = Array.isArray(job && job.invoices) ? job.invoices : [];
  if (clasifica) {
    for (const inv of invoices) {
      if (clasifica(inv) !== 'justificante') continue;
      lineas.push({ texto: String(inv.number || ''), invoiceId: inv.id, icono: '🧾' });
    }
  }

  if (!lineas.length) return null;
  return { id: 'dinero', titulo: JOB_RAIL_TITULOS.dinero, lineas };
}

/**
 * PRESUPUESTO — el de origen, como atajo. La FILA del documento sigue en DOCUMENTOS (es de G4):
 * esto es el acceso rápido desde el contexto, no una segunda copia del documento.
 */
function bloquePresupuesto(job, fechaCorta) {
  const q = job && job.quote;
  if (!q || q.id == null) return null;
  const num = q.numeroVisible || (q.number != null ? `#${q.number}` : ''); // SCRUM-1444i: con su revisión, hecho por el servidor
  const fecha = fechaCorta ? limpio(fechaCorta(job.createdAt)) : '';
  const texto = [num, fecha].filter(Boolean).join(' · ');
  if (!texto) return null;
  return { id: 'presupuesto', titulo: JOB_RAIL_TITULOS.presupuesto, lineas: [{ texto, quoteId: q.id }] };
}

/**
 * RESPONSABLE — quién lleva este Trabajo: los asignados o «Sin asignar» (SCRUM-2029). Lo resuelve
 * la ficha, con la misma función que la línea «Quién lo ejecuta».
 */
function bloqueResponsable(nombre) {
  const n = limpio(nombre);
  if (!n) return null;
  return { id: 'responsable', titulo: JOB_RAIL_TITULOS.responsable, lineas: [{ texto: n, fuerte: true }] };
}

/**
 * Los cinco bloques, EN EL ORDEN del diseño. Los que no tienen dato salen como `null` y se filtran
 * en el render; devolverlos aquí y no antes deja que el guard vea cuáles se cayeron y por qué.
 */
function construirBloquesRail(job, ctx) {
  const c = ctx || {};
  const fmt = c.fmtMoney || ((n) => String(n));
  return [
    bloqueCliente(job, c.contacto),
    bloqueDonde(job),
    bloqueDinero(job, fmt),
    bloquePresupuesto(job, c.fechaCorta),
    bloqueResponsable(c.responsableName),
  ];
}

if (typeof window !== 'undefined') {
  window.construirBloquesRail = construirBloquesRail;
  window.JOB_RAIL_TITULOS = JOB_RAIL_TITULOS;
}
if (typeof module !== 'undefined' && module.exports) {
  module.exports = {
    construirBloquesRail, JOB_RAIL_TITULOS, ROTULO_NOTA_DEL_CLIENTE,
    bloqueCliente, bloqueDonde, bloqueDinero, bloquePresupuesto, bloqueResponsable,
  };
}
