// src/modules/system/domain/anonimizarMerchant.ts — SCRUM-244 (RGPD-1) · el derecho al olvido,
// sin destruir la prueba fiscal.
//
// ─────────────────────────────────────────────────────────────────────────────────────────
// 🔴 EL RASTRO FISCAL SE ANONIMIZA, NO SE BORRA — decisión del fundador, 10-ago-2026
//
// El **art. 17.3.b RGPD** excluye del derecho de supresión lo necesario para cumplir una
// obligación legal, y el registro de facturación **hay obligación de conservarlo**. No hay
// conflicto entre las dos normas: se eliminan los **datos personales identificativos** y se
// **conserva el asiento con su encadenamiento intacto**.
//
// Borrar el `AuditLog` fiscal destruiría justo la prueba que SCRUM-207 y SCRUM-221 existen para
// poder dar — y que protege al FUNDADOR como productor del SIF, que es interés legítimo propio y
// no un dato del interesado. `borradoMerchant.ts` lo tenía escrito como **decisión abierta desde
// SCRUM-207**, con la lectura del contrato §9 D-4 (conservar las filas fiscales redactadas, con
// `plantilla`+`version`+`hash` intactos). Esto la cierra en ese sentido.
//
// ─────────────────────────────────────────────────────────────────────────────────────────
// ⚠️ LO QUE NO SE TOCA, Y ES LO QUE DECIDE SI ESTO VALE
//
// **Ni una huella.** `vfHash`, `vfPrevHash`, `vfAnulHash`, `number`, `total`, `qrData` y las
// `lines` selladas se quedan como están: lo sellado no se toca ni para arreglarlo (regla 29), y si
// la cadena se rompiera habríamos cambiado un problema legal por otro peor. Un test comprueba que
// **después de anonimizar la cadena sigue verificando**.
//
// Lo que se va son los identificativos: nombre, email, teléfono, NIF, dirección, notas.

import { randomUUID } from 'node:crypto';

/** El texto con el que se sustituye un dato personal. Reconocible y no confundible con un dato. */
export const REDACTADO = '[borrado a petición del interesado]';

/**
 * Campos personales por modelo. **Lista explícita a propósito**: una anonimización derivada «de
 * todo lo que parezca texto» borraría el concepto de una factura o el número de un albarán, que
 * son parte del asiento. Aquí cada campo está elegido, y lo que no está en la lista **no se toca**.
 */
export const CAMPOS_PERSONALES: Readonly<Record<string, readonly string[]>> = Object.freeze({
  // SCRUM-1569d · `bizumPhone`, `iban` y `clabe` (cómo cobra el profesional: un teléfono y dos cuentas
  // bancarias) y `customer.mobile` (el móvil al que se manda el WhatsApp, `canalDeWhatsApp.ts`, al
  // lado de `phone`, que ya se redactaba). Decisión del fundador, SCRUM-1569 c.20142: «Ok tu
  // recomendación». Ninguno lo lee el camino de emisión; sí la página de cobro de un comercio ya
  // suprimido, que pasa a pintar el texto de redacción (como ya hacía con `whatsappPhone`).
  // SCRUM-2167 · `slug` es su dirección web pública (`/p/<slug>`), que suele salir del nombre del negocio.
  // SCRUM-2198 · `licenseNumber` es su nº de autorización: si es un autónomo, lo identifica como el NIF.
  // SCRUM-2198u · `ownerIdentityDoc` es el DNI o NIE del dueño.
  merchant: ['name', 'email', 'legalName', 'taxId', 'address', 'whatsappPhone', 'bizumPhone', 'iban', 'clabe', 'ownerIdentityDoc', 'slug', 'licenseNumber'],
  // SCRUM-2167 · los EMPLEADOS de la empresa. La fila se conserva —de ella cuelgan asignaciones y firmas—
  // y desaparece quién era. `role` y `status` son el hecho, no la persona. Al irse el correo, tampoco
  // puede pedir un enlace de acceso: ese correo ya no lleva a ninguna cuenta.
  // SCRUM-2198 · `identityDoc` es su DNI o NIE. ⚠️ SIN DECIDIR (del fundador): el DNI que ya vaya DENTRO de un
  // parte firmado, porque taparlo rompe su huella. Aquí sólo se tapa el de la ficha.
  // SCRUM-2198u · ese DNI ya existe: `parteTrabajo.firmadoTecnicoDni`, en su columna y FUERA de la huella. Sigue sin decidir.
  teamMember: ['name', 'email', 'identityDoc'],
  // SCRUM-1876 · `callbackNote` es la nota libre de «volver a llamar»: puede nombrar a personas. Decisión
  // del fundador, SCRUM-1876 c.22997: «1-Sí».
  customer: ['name', 'phone', 'email', 'legalName', 'taxId', 'notes', 'mobile', 'callbackNote'],
  // SCRUM-497 · `email_messages` guarda la DIRECCIÓN a la que se mandó cada correo, y hasta hoy
  // sobrevivía intacta a una supresión: quedaba constancia de que el profesional ejerció su
  // derecho y las direcciones de sus clientes seguían en claro.
  //
  // 🔴 SE ANONIMIZA, NO SE BORRA, y es el mismo criterio que el resto de esta lista: la FILA es la
  // constancia de que se envió algo, cuándo y con qué resultado (art. 17.3.b), y eso sobrevive. Lo
  // que desaparece es la dirección. Un registro de envíos sin destinatario sigue acreditando el
  // envío, que es para lo que existe.
  //
  // ⚠️ Solo `toEmail`. `providerId` es el identificador que da el proveedor —no es un dato del
  // interesado y es lo que permite cruzar un rebote con su fila—, y `kind`/`status`/las fechas son
  // el hecho, no la persona.
  emailMessage: ['toEmail'],
  // SCRUM-1014 · el contacto EN OBRA (el portero, el inquilino) — una persona sin ficha propia
  // de cliente, así que su único rastro es este teléfono. `address` (la dirección del sitio)
  // queda SIN DECIDIR, misma pregunta que `job.direccion`.
  //
  // SCRUM-1569 · `contactName` es el NOMBRE de esa misma persona («Luis el portero»), y se
  // quedaba en claro junto a su teléfono redactado (medido en PGlite por J4, c.20092). Mismo
  // criterio que `phone`: SE ANONIMIZA. `city`/`postalCode`/`province`/`country` no entran aquí:
  // esperan decisión, como `address`.
  //
  // SCRUM-1569d · `name` estuvo FUERA desde SCRUM-1014 como «la etiqueta que el profesional le pone
  // al SITIO, no el nombre de una persona». El fundador decidió lo contrario («ok decidimos que sí»,
  // SCRUM-1569 c.20142): «Piso 3ºB» es media dirección. SE ANONIMIZA.
  customerSite: ['phone', 'contactName', 'name'],
  // SCRUM-2151 · la clave de IA de la empresa, cifrada. Es una credencial suya: redactada ya no descifra, y la
  // conexión se apaga (`clave_ilegible`).
  conexionIa: ['claveCifrada'],
  // SCRUM-529 · `whatsapp_messages.to_phone` guarda el NÚMERO al que se mandó cada WhatsApp: el
  // teléfono del cliente, fuera de `customers`. Sin esta línea se redacta `customer.phone` y el
  // mismo número queda en claro una tabla más allá.
  //
  // Mismo caso y mismo criterio que `emailMessage.toEmail`, justo arriba: SE ANONIMIZA, NO SE
  // BORRA. La fila acredita el envío (qué plantilla, cuándo, con qué resultado); lo que
  // desaparece es el destinatario.
  //
  // ⚠️ Solo `toPhone`. `waMessageId` es el identificador que da Meta —mismo papel que
  // `providerId` en el correo: no es un dato del interesado y es lo que cruza un webhook de
  // entrega con su fila—, y `type`/`templateName`/`status`/las fechas son el hecho, no la persona.
  whatsAppMessage: ['toPhone'],
  // SCRUM-914 · los EQUIPOS del cliente (la caldera, el cuadro, la alarma). Dos campos, y por dos
  // motivos distintos:
  //   · `serialNumber` IDENTIFICA un aparato concreto instalado en casa de una persona, y el
  //     registro de garantía del fabricante lo cruza con su dueño y su domicilio. Es un
  //     identificador indirecto aunque el cliente ya no tenga nombre en `customers`.
  //   · `name` es TEXTO LIBRE que el profesional escribe sobre el aparato de OTRA persona
  //     («Caldera de la Sra. Pérez»). NO es el caso de `product.name` ni de `quoteTemplate.name`,
  //     que nombran el catálogo del propio profesional, no algo de un tercero.
  //
  // ⚠️ NO entran `type`, `brand`, `modelName`, `installedOn` ni `warrantyUntil`. Tipo, marca y
  // modelo son de catálogo (miles de calderas iguales), y las dos fechas, sin número de serie ni
  // cliente con nombre, no señalan a nadie. Un test comprueba que siguen INTACTAS después de
  // suprimir, para que esta lista no anonimice de más sin que nadie lo decida.
  //
  // SCRUM-2198 · `contractRef` (el nº de contrato del cliente con el profesional) y `location` (en qué sitio
  // de la casa o del local está cada detector) señalan a la persona igual que el nº de serie. `externalRef` (la
  // referencia de la instalación en el Excel del profesional) también, y se VACÍA: es única por empresa.
  equipment: ['name', 'serialNumber', 'contractRef', 'location', 'externalRef'],
});

/**
 * SCRUM-2158 · Los campos personales que son `@unique` en el esquema: se VACÍAN en vez de llevar el
 * texto fijo. Con el mismo texto en todas, la segunda empresa suprimida chocaba con la primera y se
 * quedaba a medias, ya anotada. NULL no choca con NULL, no dice quién era y no parece una dirección a
 * la que escribir: quien manda correos al comercio ya comprueba si lo tiene.
 * SCRUM-2198 · `equipment.externalRef` es única DENTRO de cada empresa: con el mismo texto chocaban dos instalaciones suyas.
 */
const CAMPOS_QUE_SE_VACIAN: Readonly<Record<string, readonly string[]>> = Object.freeze({
  equipment: ['externalRef'],
  merchant: ['email', 'slug'],
});

/**
 * SCRUM-2167 · Los que son únicos Y obligatorios: ni admiten NULL ni el mismo texto en dos filas, así que
 * cada fila lleva un valor suyo. Al azar, y no derivado del id: nadie puede adivinarlo para pedir un
 * código de acceso ni ocuparlo antes para que la supresión choque. `.invalid` no resuelve nunca
 * (RFC 2606): a esa dirección no puede llegar ningún correo.
 */
const CAMPOS_CON_VALOR_PROPIO: Readonly<Record<string, Readonly<Record<string, () => string>>>> = Object.freeze({
  teamMember: { email: () => `suprimido-${randomUUID()}@suprimido.invalid` },
});

/** ¿Hay que escribir este modelo fila a fila, pidiendo una redacción nueva para cada una? */
export function seRedactaFilaAFila(modelo: string): boolean {
  return modelo in CAMPOS_CON_VALOR_PROPIO;
}

/** Lo que NUNCA se toca, con su motivo. Sirve de documentación y de guard a la vez. */
export const INTOCABLES: Readonly<Record<string, string>> = Object.freeze({
  vfHash: 'la huella sellada — regla 29',
  vfPrevHash: 'el eslabón anterior de la cadena',
  vfAnulHash: 'la huella del registro de anulación',
  vfAnulPrevHash: 'el eslabón anterior de la anulación',
  number: 'el número es la identidad fiscal del documento',
  total: 'el importe declarado',
  qrData: 'el QR entregado al cliente',
  lines: 'las líneas que entraron en la huella',
});

export interface PlanAnonimizado {
  /** Qué se va a redactar, modelo por modelo. */
  redacciones: { modelo: string; campos: readonly string[] }[];
  /** Qué se conserva y por qué. Viaja con el plan para que quede en el rastro. */
  conservado: { que: string; porque: string }[];
}

/**
 * El plan, calculado aparte de su ejecución para poder ANOTARLO ANTES de tocar nada.
 *
 * ⚠️ Ese orden es el ticket entero: si primero se ejecuta y luego se anota, un fallo a mitad deja
 * datos borrados sin constancia de quién lo pidió ni de qué se hizo.
 */
export function planDeAnonimizado(): PlanAnonimizado {
  return {
    redacciones: Object.entries(CAMPOS_PERSONALES).map(([modelo, campos]) => ({ modelo, campos })),
    conservado: [
      { que: 'el asiento fiscal (número, importe, fechas, líneas selladas)', porque: 'art. 17.3.b RGPD: obligación legal de conservación del registro de facturación' },
      { que: 'la cadena de huellas (vfHash / vfPrevHash)', porque: 'lo sellado no se toca ni para arreglarlo (regla 29); romperla invalidaría la prueba de todos los documentos siguientes' },
      { que: 'el rastro de AuditLog fiscal, con sus textos redactados', porque: 'es la defensa del productor del SIF (SCRUM-207/221), interés legítimo propio y no un dato del interesado' },
    ],
  };
}

/**
 * Los `data` de cada `updateMany`, derivados de la lista. No toca la base. Si `seRedactaFilaAFila(modelo)`,
 * el resultado vale para UNA fila: se pide otro para la siguiente.
 */
export function redaccionesPara(modelo: string): Record<string, string | null> | null {
  const campos = CAMPOS_PERSONALES[modelo];
  if (!campos) return null;
  const vacios = CAMPOS_QUE_SE_VACIAN[modelo] ?? [];
  const data: Record<string, string | null> = {};
  const propios = CAMPOS_CON_VALOR_PROPIO[modelo] ?? {};
  for (const c of campos) data[c] = vacios.includes(c) ? null : propios[c]?.() ?? REDACTADO;
  return data;
}

/**
 * ¿Este `data` de actualización toca algo intocable? Se usa como red antes de ejecutar.
 *
 * Existe porque la lista de campos personales la mantiene una persona: el día que alguien añada
 * `total` o `vfHash` «para limpiar bien», esto lo para antes de que llegue a la base.
 */
export function tocaIntocables(data: Record<string, unknown>): string[] {
  return Object.keys(data ?? {}).filter((k) => k in INTOCABLES);
}
