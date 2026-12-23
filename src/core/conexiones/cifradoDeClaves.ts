// src/core/conexiones/cifradoDeClaves.ts — SCRUM-2151 · LA CLAVE DE IA DE UNA EMPRESA, CIFRADA.
//
// AES-256-GCM de `node:crypto`. La clave maestra vive FUERA de la base (variable del servidor): una copia
// de la base sola no abre nada. Cada clave va atada a su empresa y a su proveedor con los datos
// autenticados de GCM: la fila de A copiada en B no descifra, da `null`.
//
// Aquí nada lanza por una maestra que falta o por un cifrado que no se deja abrir: se devuelve `null` y
// la función se apaga (el servidor no). Y ningún error lleva dentro lo que se intentaba cifrar.
import crypto from 'node:crypto';
import util from 'node:util';

const OCULTA = '[clave oculta]';
const VERSION = 'v1';
const LARGO_MAESTRA = 32;
const LARGO_VECTOR = 12;
const LARGO_SELLO = 16;

/**
 * Una clave en claro. No se imprime: ni como texto, ni como JSON, ni inspeccionada. Quien la necesita de
 * verdad (el proveedor, al armar la cabecera) lo dice con `paraLaCabecera()`, y ese nombre se busca.
 */
export class ClaveSecreta {
  readonly #valor: string;

  constructor(valor: string) { this.#valor = valor; }

  paraLaCabecera(): string { return this.#valor; }

  toString(): string { return OCULTA; }

  toJSON(): string { return OCULTA; }

  [util.inspect.custom](): string { return OCULTA; }
}

/** De quién es la clave. Entra en el sello, así que cambiar cualquiera de los dos la hace ilegible. */
export interface DuenoDeLaClave {
  merchantId: number;
  proveedor: string;
}

interface Maestra {
  id: string;
  clave: crypto.KeyObject;
}

/** La de cifrar y, mientras se cambia, la anterior (sólo para leer). */
export interface Maestras {
  actual: Maestra;
  anterior: Maestra | null;
}

function leerMaestra(base64: string | null | undefined): Maestra | null {
  const texto = String(base64 ?? '').trim();
  const bytes = Buffer.from(texto, 'base64');
  // `Buffer.from` se traga lo que no es base64: sólo vale si al volver a escribirlo sale lo mismo.
  if (bytes.length !== LARGO_MAESTRA || bytes.toString('base64') !== texto) return null;
  // El identificador va escrito en cada fila: sale de la clave, pero no la revela.
  const id = crypto.createHash('sha256').update('yaqu:id-de-maestra:').update(bytes).digest('hex').slice(0, 12);
  return { id, clave: crypto.createSecretKey(bytes) };
}

/** `null` si falta o está mal escrita la de cifrar. Una anterior mal escrita se ignora. */
export function leerMaestras(actual: string | null | undefined, anterior?: string | null): Maestras | null {
  const a = leerMaestra(actual);
  return a ? { actual: a, anterior: leerMaestra(anterior) } : null;
}

function atadura(dueno: DuenoDeLaClave): Buffer {
  return Buffer.from(`yaqu:conexion-ia:v1:${dueno.merchantId}:${dueno.proveedor}`, 'utf8');
}

/** `v1.<id de la maestra>.<vector>.<sello>.<cifrado>`. Vector nuevo cada vez. */
export function cifrarClave(maestras: Maestras, dueno: DuenoDeLaClave, clave: ClaveSecreta): string {
  const vector = crypto.randomBytes(LARGO_VECTOR);
  const c = crypto.createCipheriv('aes-256-gcm', maestras.actual.clave, vector, { authTagLength: LARGO_SELLO });
  c.setAAD(atadura(dueno));
  const cifrado = Buffer.concat([c.update(clave.paraLaCabecera(), 'utf8'), c.final()]);
  return [VERSION, maestras.actual.id, ...[vector, c.getAuthTag(), cifrado].map((b) => b.toString('base64url'))].join('.');
}

/** La clave, o `null` si no es de esta empresa, si la maestra ya no está o si alguien tocó la fila. */
export function descifrarClave(maestras: Maestras, dueno: DuenoDeLaClave, guardada: string): ClaveSecreta | null {
  const partes = guardada.split('.');
  if (partes.length !== 5 || partes[0] !== VERSION) return null;
  const maestra = [maestras.actual, maestras.anterior].find((m) => m?.id === partes[1]);
  if (!maestra) return null;
  const [vector, sello, cifrado] = partes.slice(2).map((p) => Buffer.from(p, 'base64url'));
  if (vector.length !== LARGO_VECTOR || sello.length !== LARGO_SELLO || cifrado.length === 0) return null;
  try {
    const d = crypto.createDecipheriv('aes-256-gcm', maestra.clave, vector, { authTagLength: LARGO_SELLO });
    d.setAAD(atadura(dueno));
    d.setAuthTag(sello);
    return new ClaveSecreta(Buffer.concat([d.update(cifrado), d.final()]).toString('utf8'));
  } catch {
    return null;
  }
}

/** ¿Se cifró con una maestra que ya no es la de ahora? Es lo que mira el guion que cambia la maestra. */
export function hayQueRecifrar(maestras: Maestras, guardada: string): boolean {
  return guardada.split('.')[1] !== maestras.actual.id;
}
