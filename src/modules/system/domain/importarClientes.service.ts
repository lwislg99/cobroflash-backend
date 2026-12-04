// src/modules/system/domain/importarClientes.service.ts — SCRUM-312 (D1) · recortado en SCRUM-1955
//
// LAS PIEZAS DEL IMPORTADOR VIEJO DE CLIENTES QUE SIGUEN EN USO.
//
// El importador viejo (`POST /admin/customers/import/preparar` + `POST /admin/customers/import`,
// con su modal `csvImport.js`) se retiró en SCRUM-1955: desde SCRUM-1905b la pantalla usa solo
// `/import/analizar` y `/import/ejecutar`, cuyo motor vive en `importadorClientes/`. Aquí queda lo
// que ese motor (o el export de clientes) todavía lee:
//
//   · `decodificarCsv` y `pareceXlsx` — la lectura de los bytes del fichero (`motor.ts: leerFichero`).
//   · `normalizarCabecera` — la comparación de cabeceras sin tildes ni separadores (`motor.ts`).
//   · `CAMPOS_CLIENTE` / `ETIQUETA_CAMPO` — el vocabulario de campos; `ETIQUETA_CAMPO.mobile` es el
//     rótulo de referencia de la columna «Móvil» del export (SCRUM-1578).
//
// El mapeo propuesto, la importación fila a fila y el CSV de rechazos se fueron con las rutas: sus
// equivalentes viven en `importadorClientes/motor.ts` (`analizar`, `planConMapeo`) y `ejecutar.ts`.

// ── ① Codificación ───────────────────────────────────────────────────────────

export type Codificacion = 'utf-8' | 'windows-1252';

/**
 * Decodifica los bytes del fichero y dice CON QUÉ lo ha hecho.
 *
 * La detección es determinista y no una corazonada: UTF-8 en modo `fatal` **lanza** ante bytes
 * que no son UTF-8 válido, y un CSV de Excel español (cp1252) los tiene en cuanto aparece una
 * tilde. Si UTF-8 estricto pasa, es UTF-8; si lanza, es Windows-1252.
 *
 * ⚠️ QUEDA UN CASO QUE NINGUNA HEURÍSTICA RESUELVE: un fichero SOLO-ASCII es idéntico en las
 * dos, y uno cp1252 puede ser UTF-8 válido por casualidad. Por eso esto NO decide solo: el
 * llamador enseña `primeraFila` y una persona lo juzga. «Si no se puede determinar, se
 * pregunta» — y aquí no se puede determinar SIEMPRE, así que se pregunta siempre.
 */
export function decodificarCsv(
  bytes: Uint8Array,
  forzar?: Codificacion,
): { texto: string; codificacion: Codificacion; alternativa: Codificacion; primeraFila: string } {
  const codificacion: Codificacion = forzar ?? (esUtf8Valido(bytes) ? 'utf-8' : 'windows-1252');
  const texto = new TextDecoder(codificacion).decode(bytes);
  return {
    texto,
    codificacion,
    alternativa: codificacion === 'utf-8' ? 'windows-1252' : 'utf-8',
    // La primera línea NO vacía: es la que el usuario va a mirar para decidir.
    primeraFila: texto.split(/\r?\n/).find((l) => l.trim() !== '') ?? '',
  };
}

function esUtf8Valido(bytes: Uint8Array): boolean {
  try {
    new TextDecoder('utf-8', { fatal: true }).decode(bytes);
    return true;
  } catch {
    return false;
  }
}

// ── ①b .xlsx (SCRUM-1022) ────────────────────────────────────────────────────

const FIRMA_ZIP = Buffer.from([0x50, 0x4b, 0x03, 0x04]); // 'PK\x03\x04': todo OOXML (.xlsx incluido) es un ZIP

/** ¿Son estos bytes un .xlsx (o cualquier Office moderno)? Se mira la firma, no la extensión. */
export function pareceXlsx(bytes: Uint8Array): boolean {
  return bytes.length >= 4 && Buffer.from(bytes.subarray(0, 4)).equals(FIRMA_ZIP);
}

// ── ② Vocabulario de campos ──────────────────────────────────────────────────

/**
 * Los campos de Cliente que rellenaba el importador viejo (SCRUM-1046 añadió NIF, móvil, etiquetas
 * y dirección fiscal; SCRUM-590 separó `mobile` de `phone`).
 */
export const CAMPOS_CLIENTE = [
  'name', 'phone', 'mobile', 'email', 'notes', 'taxId', 'tags',
  'billingAddress', 'billingCity', 'billingPostalCode', 'billingProvince', 'billingCountry',
] as const;
export type CampoCliente = (typeof CAMPOS_CLIENTE)[number];

/**
 * Etiqueta humana de cada campo. La pantalla de mapeo que la usaba se retiró (SCRUM-1955); hoy
 * `ETIQUETA_CAMPO.mobile` es el rótulo de referencia de «Móvil» en el export (SCRUM-1578).
 */
export const ETIQUETA_CAMPO: Record<CampoCliente, string> = {
  name: 'Nombre',
  phone: 'Teléfono',
  mobile: 'Móvil',
  email: 'Email',
  notes: 'Notas',
  taxId: 'NIF/CIF',
  tags: 'Etiquetas',
  billingAddress: 'Dirección fiscal',
  billingCity: 'Ciudad',
  billingPostalCode: 'Código postal',
  billingProvince: 'Provincia',
  billingCountry: 'País (ISO, ej. ES)',
};

/**
 * El nombre de una cabecera, NORMALIZADO para compararlo (minúsculas, sin tildes, sin
 * separadores). Lo usa el motor del importador (`importadorClientes/motor.ts`).
 */
export function normalizarCabecera(s: string): string {
  return String(s ?? '')
    .trim().toLowerCase()
    .normalize('NFD').replace(/[̀-ͯ]/g, '') // tildes fuera
    .replace(/[^a-z0-9]/g, '');                       // espacios, guiones, puntos
}
