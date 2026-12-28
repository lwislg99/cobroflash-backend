// src/modules/system/domain/borradoMerchant.ts — SCRUM-192
//
// ─────────────────────────────────────────────────────────────────────────────────────────
// BORRAR UN MERCHANT SIN DEJAR HUÉRFANOS. Opción B (decisión del fundador): servicio
// explícito, SIN migración de FK.
//
// EL DATO QUE LO MOTIVA vive en UN SOLO SITIO: **`docs/CENSO_FK_MERCHANT.md`** (censo de
// SCRUM-192, medido contra la BD con dos catálogos independientes). Aquí no se repite, y la
// razón es este mismo comentario: enunció los números por su cuenta, se quedó desfasado cuando
// se corrigió la medición, y durante días mandó a quien lo leyera a razonar sobre un modelo de
// fallo que no existe. Tres copias, una corregida. Si el dato cambia, cambia allí y solo allí.
//
// EL MODELO DE FALLO, en una frase: **la red de FK no es uniforme**, así que borrar en mal orden
// revienta RUIDOSO en unas tablas y deja huérfanos MUDOS en otras — y lo ruidoso salta al final,
// cuando el daño mudo ya está hecho.
//
// Hoy no duele porque ninguna ruta borra merchants; el día que exista «dar de baja mi cuenta»
// (RGPD art. 17), **un borrado parcial de datos personales es peor que no borrarlos: creerías
// haber cumplido.**
//
// 🔑 POR QUÉ EL ORDEN SE DECLARA A MANO Y NO SE DERIVA DEL SCHEMA
//
// Es la trampa de este ticket y merece decirse entera. `MODELOS_POR_MERCHANT` **no es un
// conjunto: es una SECUENCIA de dependencias**, mantenida a mano porque **ninguna FK impone el
// orden ENTRE hijos**: las que hay solo obligan a que el merchant caiga el último, y de la
// secuencia interna no dicen nada. Su primera entrada existe por un motivo concreto (SCRUM-170): el libro de
// líneas facturadas cuelga de albarán y de factura, y si no se barre ANTES que ellos quedan
// filas huérfanas que nadie ve fallar.
//
// Un detector derivado del schema devuelve los modelos en **orden de declaración**, que no
// guarda ninguna relación con el orden seguro de borrado. Si el servicio borrase en ese orden,
// el peor caso sigue siendo el mismo —**dejar hijos huérfanos sin que nada protestase**— pero el
// motivo NO es que falte la red entera: es que **falta a trozos**, y justo en las tablas donde
// vive el trabajo y sus documentos. En las que sí tienen red el borrado revienta a mitad, y ese
// estruendo tapa que las mudas ya se quedaron atrás. Exactamente el fallo que este fichero cierra.
//
// Por eso se hacen LAS DOS COSAS, que es lo que da la garantía sin copiar la lista:
//   · la **COBERTURA** se deriva del schema (guard de SCRUM-172: no se puede olvidar un modelo);
//   · el **ORDEN** se declara aquí, porque no se puede derivar;
//   · y un guard exige que **todo modelo derivado aparezca en el orden declarado** — si falta
//     uno, rojo. Así esta lista declara ORDEN, no pertenencia.
// ─────────────────────────────────────────────────────────────────────────────────────────

/**
 * ORDEN DE BORRADO. Hijos primero, padres después. Cada bloque tiene su porqué.
 *
 * ⚠️ Añadir un modelo aquí NO es opcional cuando aparece en el schema con `merchantId`: el
 * guard de `tests/scrum192-borrado-merchant.test.mjs` lo exige. Lo que hay que pensar es DÓNDE
 * ponerlo, y eso no lo puede decidir ninguna máquina.
 */
export const ORDEN_BORRADO_MERCHANT: readonly string[] = [
  // SCRUM-170: el libro de líneas facturadas va PRIMERO — cuelga de albarán Y de factura, y
  // ninguna FK lo cascadea. Si no se barre antes que ellos, quedan huérfanas invisibles.
  'albaranLineaFacturada',
  // Rastros y adjuntos: no los referencia nadie, así que caen pronto y sin ruido.
  //
  // 🚩 SCRUM-207 · PUNTO DE ENGANCHE DE D-4 — DECISIÓN ABIERTA, NO IMPLEMENTADA AQUÍ.
  // Ese comentario de arriba era verdad y desde SCRUM-207 ya NO lo es del todo: `auditLog`
  // contiene ahora el registro FISCAL (`factura_emitida`, `factura_anulada`, `sellado_fallido`…),
  // que es la prueba que protege al FUNDADOR como productor del SIF — interés legítimo propio,
  // no un dato del interesado. Borrarlo con el merchant destruye su propia defensa.
  // Y a la vez contiene datos personales, y el RGPD publicado todavía no lo contempla en su
  // tabla de tratamientos ni en el ROPA.
  // Lectura del contrato (§9 D-4, NO vinculante): conservar las filas fiscales con el texto y
  // las variables REDACTADOS, y `plantilla`+`version`+`hash` intactos.
  // La decide el fundador con el asesor. Hasta entonces el comportamiento NO se cambia: se
  // sigue borrando todo, igual que antes, para no dejar a medias una política de conservación.
  //
  // SCRUM-497 · `emailMessage` va en este bloque y ANTES de `invoice`/`quote`/`customer`: sus
  // `related_type`/`related_id` apuntan a una factura o a un presupuesto, y su `customer_id` a un
  // cliente, **todo sin FK ninguna** (el modelo no declara relaciones). Si cayera después, quedarían
  // filas apuntando a ids que ya no existen y nada protestaría.
  //
  // ⚠️ AQUÍ SE BORRA, Y NO CONTRADICE QUE LA SUPRESIÓN DEL ART. 17 LO ANONIMICE. Son dos caminos
  // distintos y esta lista no es el del art. 17:
  //   · `suprimirMerchant` (el camino RGPD vivo) NO usa esta lista: usa `CAMPOS_PERSONALES`, y ahí
  //     `toEmail` se ANONIMIZA conservando la fila, porque la fila es la constancia del envío.
  //   · esta lista la usan `borrarMerchant` —gateado OFF, y su retirada la paró SCRUM-485— y
  //     `barridoDemo`, que resetea los datos de EJEMPLO para que el seed los vuelva a poner.
  //     MEDIDO: `barridoDemo` no es una supresión del art. 17 y el merchant demo sobrevive; dejar
  //     filas redactadas acumulándose ahí haría MENTIR al botón «Eliminar datos de ejemplo», que es
  //     justo el defecto que SCRUM-314 cerró. Para el demo, borrar de verdad es lo correcto.
  //
  // SCRUM-674 · `parteTrabajo` va en ESTE bloque y por el MISMO motivo que `emailMessage`, no por
  // parecido: medido sobre el schema, el modelo declara **CERO** `@relation`, y sus `job_id` y
  // `customer_id` son columnas sueltas que apuntan a `jobs` y a `customers` SIN FK. Si cayera
  // después de ellos quedarían partes apuntando a ids que ya no existen, y ninguna FK protestaría.
  // Al revés no hay riesgo: **nadie apunta a `ParteTrabajo`** (también medido), así que adelantarlo
  // no puede romper ningún borrado posterior.
  //
  // Y no estar aquí no era «no tocar el RGPD», era incumplirlo: un parte huérfano conserva el
  // nombre del cliente, la dirección de la obra y lo que se hizo dentro.
  //
  // SCRUM-1014 · `customerSite` (agenda de sitios) lleva datos PERSONALES propios — nombre y
  // teléfono del contacto EN OBRA, la dirección — y tiene FK RESTRICT a `customer`. Desde SCRUM-914
  // ya NO va en este bloque: va al final, justo antes de `customer` y DESPUÉS de `equipment`, que
  // le apunta sin FK (ver allí).
  'auditLog', 'whatsAppMessage', 'legalAcceptance', 'customerEvent', 'attachment', 'emailMessage',
  // SCRUM-1939 · `parteTramo` cuelga de su parte por `parte_id` SIN FK (docs/sql/scrum-1939-parte-tramos.sql)
  // y no le apunta nadie: va ANTES que `parteTrabajo`, para que un fallo a mitad no deje tramos de un
  // parte que ya no existe.
  'parteTramo',
  'parteTrabajo',
  // Documentos: albarán antes que factura (el albarán apunta a la factura que lo consolidó).
  // SCRUM-1732 · `invoicePayment` antes que `invoice` y `charge`: cuelga de los dos con FK RESTRICT.
  // SCRUM-2198 · `maintenancePlan` va DESPUÉS de `job`, que desde ahora le apunta por `maintenance_plan_id` SIN FK;
  // y `maintenanceChecklist` después de él, que le apunta por `checklist_id`, también SIN FK.
  // SCRUM-2198ak · la cuota de una instalación y sus periodos, SIN FK: el periodo apunta a su cuota y a `invoice`; la cuota, a `equipment`.
  'maintenanceFeePeriod', 'maintenanceFee',
  'invoicePayment', 'albaran', 'invoice', 'charge', 'job', 'maintenancePlan', 'maintenanceChecklist', 'quote', 'quoteRequest',
  // Catálogo y operativa: nadie cuelga de ellos a estas alturas.
  'quoteTemplate', 'expense', 'fiscalPlazoEstado', 'product', 'provider', 'authSession', 'teamMember',
  // SCRUM-914 · los EQUIPOS del cliente, y su sitio detrás. La posición sale de a quién apunta
  // cada uno (`docs/sql/scrum-914-equipos-del-cliente.sql`), no de parecido:
  //   · a `equipment` le apuntan `job`, `maintenancePlan`, `albaran` y `parteTrabajo` por su
  //     `equipment_id`, SIN FK → va DESPUÉS de los cuatro. Si cayera antes y el bucle fallara a
  //     mitad, quedarían documentos apuntando a un equipo que ya no existe y nada protestaría.
  //   · `equipment` apunta a `customerSite` por `customer_site_id`, SIN FK → el sitio va DESPUÉS
  //     del equipo, por el mismo motivo. Y a `customerSite` no le apunta nadie más (medido en el
  //     schema), así que retrasarlo no rompe ningún borrado posterior.
  //   · `equipment` y `customerSite` apuntan a `customer` con FK RESTRICT → los dos, antes que él.
  //     Sin `equipment` en esta lista, el `deleteMany` de `customer` y el del merchant FALLAN.
  'equipment', 'customerSite',
  // SCRUM-2151 · la conexión de IA (con su clave cifrada) y sus usos. No apuntan a nada ni les apunta nadie.
  'conexionIa', 'usoIa',
  // El cliente al FINAL: media casa le apunta.
  'customer',
];

/**
 * Modelos que quedan FUERA del barrido genérico, con su motivo.
 *
 * Se declaran en vez de omitirse en silencio: una ausencia sin explicación es indistinguible
 * de un olvido, y el guard obliga a que cada modelo derivado esté o en el orden o aquí.
 *
 * 🔑 SCRUM-1305 · QUÉ ES «GENÉRICO» Y QUÉ ES «FUERA», porque el nombre no lo dice solo.
 *
 * «Barrido genérico» es un paso concreto: el `deleteMany({ where: { merchantId } })` que recorre
 * `ORDEN_BORRADO_MERCHANT`. Estar aquí significa **no pasar por ESE paso**, y nada más. NO dice
 * si el modelo se borra o no, y las entradas de hoy tienen tres destinos distintos:
 *   · se borra POR OTRA VÍA — `botSession`, por teléfono;
 *   · cae EN CASCADA con su padre — los `*Assignee`, que además no tienen `merchantId`;
 *   · NO se borra — `vfSubmission`, por política (SCRUM-1127b, decisión 3).
 *
 * ⚠️ ESTA LISTA NO LA LEE NADIE AL EJECUTARSE. Ni `borrarMerchant` ni `barridoDemo` la
 * recorren: la leen los guards (`scrum192`, `scrum244`), que la aceptan como COBERTURA
 * DECLARADA. El de `barridoDemo` (`scrum314`) no: exige que el demo BORRE de verdad todo modelo
 * con `merchantId`. Así que **toda entrada nueva con `merchantId` necesita decidir qué hace el
 * demo con ella y escribirle su paso en `barridoDemo`**, como `botSession` y `vfSubmission`.
 *
 * Y ese rojo es a propósito, no un rodeo: con una exclusión por política («esto no se borra de
 * un comercio real»), qué hacer en el demo es una pregunta que hay que hacerse cada vez — para la
 * cola de la AEAT, la respuesta buena puede ser que el demo no encole nunca. Derivarla de esta
 * lista la contestaría sola, una vez y para todos. Se decidió no hacerlo (SCRUM-1305, opción C).
 */
export const FUERA_DEL_BARRIDO_GENERICO: Readonly<Record<string, string>> = {
  // SCRUM-174: `BotSession.merchantId` es NULLABLE a propósito — la sesión de primer contacto
  // nace antes de saber de qué merchant es. Un `deleteMany({ where: { merchantId } })` no toca
  // esas filas, así que el barrido genérico daría una falsa sensación de limpieza. Se borra
  // por TELÉFONO, que es lo que de verdad identifica la conversación (ver `borrarMerchant`).
  botSession: 'merchantId nullable (SCRUM-174): se barre por teléfono, no por merchant',
  // SCRUM-650 (T1): la asignación de un trabajo a un empleado. No tiene `merchantId` —cuelga de
  // `Job` y de `TeamMember`, que sí lo tienen— y NO necesita paso propio en el orden de borrado:
  // sus DOS `@relation` declaran `onDelete: Cascade`, así que Postgres barre las filas cuando cae
  // cualquiera de los dos padres. Es la diferencia con los colgados de `Charge` de abajo, que son
  // RESTRICT y por eso sí necesitan ir antes que su padre.
  jobAssignee: 'cascada por sus dos padres (SCRUM-650): Job y TeamMember declaran onDelete Cascade',
  // SCRUM-597 (DOC-07): quién LLEVA el documento. Mismo caso exacto que `jobAssignee` justo
  // arriba y por el mismo motivo — no tienen `merchantId` (cuelgan de `Quote`/`Invoice` y de
  // `TeamMember`, que sí lo tienen) y sus DOS `@relation` declaran `onDelete: Cascade`, así que
  // Postgres barre las filas cuando cae cualquiera de los dos padres. No necesitan paso propio.
  //
  // ⚠️ Y NO SON COMO LOS COLGADOS DE `Charge` de abajo, que son RESTRICT y por eso sí van antes
  // que su padre. La diferencia se decidió en el ALTER (`docs/sql/scrum-597-…`), no aquí.
  quoteAssignee: 'cascada por sus dos padres (SCRUM-597): Quote y TeamMember declaran onDelete Cascade',
  invoiceAssignee: 'cascada por sus dos padres (SCRUM-597): Invoice y TeamMember declaran onDelete Cascade',
  // SCRUM-1296: la cola de remisión a la AEAT. NO se barre, y es la decisión del fundador, no un
  // hueco: sus dos `@relation` son `onDelete: Restrict` (SCRUM-1127b, decisión 3). Con filas
  // dentro, el `deleteMany` de `invoice` revienta RUIDOSO — que es exactamente lo que se quiere.
  vfSubmission:
    'RESTRICT decidido en SCRUM-1127b (decisión 3): registros presentados ante la AEAT. ' +
    'Un comercio con envíos no se borra — el borrado falla ruidoso en invoice.',
};

/**
 * MODELOS QUE PERTENECEN A UN MERCHANT SIN TENER SU COLUMNA: cuelgan de `Charge`.
 *
 * 🔑 SCRUM-244 — por qué esto es una lista y no dos líneas sueltas. Estos modelos son
 * INVISIBLES para el guard de cobertura de SCRUM-172/192, que deriva del schema los modelos
 * **con columna `merchantId`**. Estos no la tienen, así que su verde nunca habló de ellos: el
 * único sitio donde existen es esta lista, y una lista suelta no avisa de lo que le falta.
 * Por eso está declarada aquí y la deriva un guard propio (`tests/scrum244-…`), que compara
 * contra el schema y sale en rojo el día que aparezca el tercero.
 *
 * ⚠️ Y no fallan callando, que es lo que los hace urgentes: ninguna de las dos `@relation`
 * declara `onDelete`, luego la FK es RESTRICT. Si uno de estos sobrevive, el `deleteMany` de
 * `charge` **falla** — con las tablas anteriores ya vacías. Van SIEMPRE antes que sus charges.
 */
export const COLGADOS_DE_CHARGE: Readonly<Record<string, string>> = {
  event: 'el histórico del cobro (SCRUM-192): cuelga de charge, sin merchantId propio',
  reconciliation:
    'la conciliación bancaria del cobro (SCRUM-244): mismo padre y mismo caso que event, ' +
    'pero se quedó fuera. Es rastro de DINERO del merchant y su FK bloquea el borrado.',
};

export interface ResultadoBorrado {
  ok: boolean;
  /** Filas borradas por modelo, para poder auditar QUÉ se fue — RGPD art. 17 pide poder decirlo. */
  borradas: Record<string, number>;
  errores: Array<{ modelo: string; error: string }>;
}

/**
 * Borra TODO lo de un merchant y el merchant. Pensado para ser el mecanismo del futuro «dar de
 * baja mi cuenta»; hoy no lo llama ninguna ruta (a propósito: exponerlo es otra decisión).
 *
 * NO va en una sola `$transaction` gigante a propósito: son 20+ `deleteMany` sobre tablas que
 * pueden tener mucho volumen, y una transacción larga bloquea escrituras del resto de merchants.
 * A cambio se acepta que un fallo a mitad deje el borrado incompleto — y por eso devuelve
 * `borradas` y `errores` en vez de lanzar: **un borrado parcial hay que poder verlo**, no
 * descubrirlo. Reintentar es seguro: `deleteMany` sobre lo ya borrado no hace nada.
 */
export async function borrarMerchant(
  prisma: any,
  merchantId: number,
  opciones: { telefonosBot?: string[] } = {},
): Promise<ResultadoBorrado> {
  const borradas: Record<string, number> = {};
  const errores: Array<{ modelo: string; error: string }> = [];

  // SCRUM-1307 · PRIMERO SE PREGUNTA, Y CON ENVÍOS A LA AEAT NO SE TOCA NADA.
  // Firma del fundador (Jira SCRUM-1307, comentario 17664, 1-oct-2026, «2-Firmo»), opción (a).
  // La decisión 3 de SCRUM-1127b dice que un comercio con envíos no se borra, y el RESTRICT de
  // `vfSubmission` solo lo cumplía para la fila de `invoice` y la del merchant. Medido en un
  // Postgres desechable: el bucle seguía tras el fallo de `invoice`, `charge` y `quote` caían, y
  // como `invoices.charge_id` / `invoices."quoteId"` son SET NULL (también en dev, staging y
  // producción), la factura PRESENTADA se quedaba sin enlace a su cobro y a su presupuesto
  // (regla 29), con `auditLog` —el registro fiscal— ya borrado.
  //
  // La negativa NO es un estado nuevo: devuelve la misma forma. Se distingue de «no había nada que
  // borrar» en que `borradas` queda VACÍO (no se recorrió ningún modelo; un recorrido apunta cada
  // uno, aunque sea con 0) y en que `errores` nombra `vfSubmission`.
  //
  // Y si la comprobación no se puede hacer, se niega igual: una pregunta que falla no es un permiso.
  let envios: number;
  try {
    envios = await prisma.vfSubmission.count({ where: { merchantId } });
  } catch (e: any) {
    return {
      ok: false,
      borradas: {},
      errores: [{
        modelo: 'vfSubmission',
        error: `NO SE HA BORRADO NADA: no se pudo comprobar si hay envíos a la AEAT (${e?.message || String(e)})`,
      }],
    };
  }
  if (envios > 0) {
    return {
      ok: false,
      borradas: {},
      errores: [{
        modelo: 'vfSubmission',
        error: `NO SE HA BORRADO NADA: el comercio tiene envíos a la AEAT (${envios} en la cola), y un comercio ` +
          'con envíos no se borra (SCRUM-1127b, decisión 3; SCRUM-1307)',
      }],
    };
  }

  const cuenta = async (clave: string, fn: () => Promise<{ count: number }>) => {
    try {
      const r = await fn();
      borradas[clave] = (borradas[clave] || 0) + (r?.count ?? 0);
    } catch (e: any) {
      errores.push({ modelo: clave, error: e?.message || String(e) });
    }
  };

  // Los colgados de `Charge` no tienen `merchantId` propio, así que no están en el orden
  // derivable: se filtran POR SU PADRE y van ANTES de que ese padre desaparezca (FK RESTRICT).
  for (const modelo of Object.keys(COLGADOS_DE_CHARGE)) {
    await cuenta(modelo, () => prisma[modelo].deleteMany({ where: { charge: { merchantId } } }));
  }

  for (const modelo of ORDEN_BORRADO_MERCHANT) {
    if (!prisma[modelo]?.deleteMany) {
      errores.push({ modelo, error: 'el cliente de Prisma no expone este modelo' });
      continue;
    }
    // AISLADO: el fallo de uno no cancela los siguientes. Sin esto, un borrado que falla a
    // mitad deja intacto todo lo de detrás — y con ello el merchant, que es lo peor de todo:
    // parecería que no se borró nada cuando en realidad se borró media cuenta.
    await cuenta(modelo, () => prisma[modelo].deleteMany({ where: { merchantId } }));
  }

  // BotSession: por teléfono (ver FUERA_DEL_BARRIDO_GENERICO). Si no se dan teléfonos no se
  // borra nada y se dice — mejor un hueco declarado que un cero que parece limpieza.
  const telefonos = (opciones.telefonosBot || []).filter(Boolean);
  if (telefonos.length) {
    await cuenta('botSession', () => prisma.botSession.deleteMany({ where: { phone: { in: telefonos } } }));
  } else {
    errores.push({
      modelo: 'botSession',
      error: 'sin teléfonos: las sesiones de bot NO se han tocado (merchantId es nullable, SCRUM-174)',
    });
  }

  await cuenta('merchant', () => prisma.merchant.deleteMany({ where: { id: merchantId } }));

  return { ok: errores.length === 0 && (borradas.merchant ?? 0) > 0, borradas, errores };
}
