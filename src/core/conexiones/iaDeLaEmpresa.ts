// src/core/conexiones/iaDeLaEmpresa.ts — SCRUM-2151 · QUÉ IA TIENE ESTA EMPRESA, Y SÓLO ÉSA.
//
// La única puerta entre una función de YaQu y la clave de una empresa. Se le da el número de empresa y
// devuelve una conexión lista, o el motivo por el que no la hay. No recibe claves ni las devuelve.
//
// 🔴 NO HAY PLAN B: si la clave propia falla, no se prueba con la incluida ni con la de nadie. La función
//    se apaga y lo dice.
//
// El almacén y el libro se INYECTAN. Los de verdad, sobre la base, están en `almacenEnBase.ts`.
import { cifrarClave, descifrarClave, ClaveSecreta, type Maestras } from './cifradoDeClaves';
import { ErrorDeIa, type PeticionDeIa, type ProveedorIa, type ProveedorId, type RespuestaDeIa } from './proveedorIa';

export interface FilaDeConexion {
  merchantId: number;
  origen: string;
  proveedor: string;
  estado: string;
  claveCifrada: string | null;
  updatedAt?: Date;
}

export interface AlmacenDeConexiones {
  /** Filtra por empresa (regla 2). */
  leer(merchantId: number): Promise<FilaDeConexion | null>;
  /** Sólo si la guardada sigue siendo ESA: si entretanto pegó otra, la nueva no se toca. */
  marcarRechazada(merchantId: number, claveCifrada: string): Promise<void>;
}

export interface LibroDeUsos {
  /**
   * Apunta el uso ANTES de llamar, contando y escribiendo de una vez. `null` = tope alcanzado. Cuentan los
   * del mes en `ok` y los `reservado` recientes; un `fallo` NO cuenta (decisión del fundador, 23-dic-2026).
   * `topeDeIntentos` sí cuenta los fallidos: al llegar lanza `intentos_agotados` y no apunta nada.
   */
  reservar(uso: { merchantId: number; origen: string; proveedor: string; tarea: string; tope: number | null; topeDeIntentos: number | null }): Promise<number | null>;
  cerrar(merchantId: number, id: number, cierre: { resultado: 'ok' | 'fallo'; modelo: string | null; tokensEntrada: number | null; tokensSalida: number | null }): Promise<void>;
}

/** Usos al mes de la incluida, por empresa. Decisión del fundador, 23-dic-2026 (tarjeta conexiones-boceto-23dic). */
export const TOPE_INCLUIDA_AL_MES = 200;

/**
 * Intentos al mes de la incluida, por empresa, contando los fallidos: no gastan de los 200, pero el proveedor
 * puede cobrárnoslos. Decisión del orquestador, por prudencia, con su delegación (SCRUM-1656 c.21978, 23-dic-2026).
 */
export const TOPE_INTENTOS_INCLUIDA_AL_MES = 600;

export interface Dependencias {
  maestras: Maestras | null;
  /** La clave que pagamos nosotros y su tope al mes. Sin las dos cosas, no se sirve. */
  incluida: { clave: ClaveSecreta | null; tope: number | null };
  almacen: AlmacenDeConexiones;
  libro: LibroDeUsos;
  proveedores: Partial<Record<ProveedorId, ProveedorIa>>;
}

export type MotivoSinIa = 'sin_conexion' | 'clave_rechazada' | 'sin_maestra' | 'clave_ilegible' | 'incluida_sin_configurar' | 'proveedor_desconocido';

export type ConexionDeEmpresa =
  | { disponible: false; motivo: MotivoSinIa }
  | { disponible: true; origen: 'propia' | 'incluida'; proveedor: ProveedorId; completar(tarea: string, peticion: PeticionDeIa): Promise<RespuestaDeIa> };

const no = (motivo: MotivoSinIa): ConexionDeEmpresa => ({ disponible: false, motivo });

export function crearIaDeLaEmpresa(deps: Dependencias): (merchantId: number) => Promise<ConexionDeEmpresa> {
  return async (merchantId) => {
    if (!Number.isInteger(merchantId) || merchantId <= 0) return no('sin_conexion');
    const fila = await deps.almacen.leer(merchantId);
    if (!fila || fila.merchantId !== merchantId) return no('sin_conexion');
    if (fila.estado !== 'activa') return no('clave_rechazada');
    const proveedor = Object.values(deps.proveedores).find((p) => p.id === fila.proveedor);
    if (!proveedor) return no('proveedor_desconocido');

    if (fila.origen === 'incluida') {
      const { clave, tope } = deps.incluida;
      if (!clave || !Number.isInteger(tope) || (tope as number) <= 0) return no('incluida_sin_configurar');
      return conexion(deps, { merchantId, origen: 'incluida', proveedor, clave, tope, claveCifrada: null });
    }
    if (fila.origen !== 'propia' || !fila.claveCifrada) return no('sin_conexion');
    if (!deps.maestras) return no('sin_maestra');
    const clave = descifrarClave(deps.maestras, { merchantId, proveedor: fila.proveedor }, fila.claveCifrada);
    if (!clave) return no('clave_ilegible');
    return conexion(deps, { merchantId, origen: 'propia', proveedor, clave, tope: null, claveCifrada: fila.claveCifrada });
  };
}

function conexion(
  deps: Dependencias,
  c: { merchantId: number; origen: 'propia' | 'incluida'; proveedor: ProveedorIa; clave: ClaveSecreta; tope: number | null; claveCifrada: string | null },
): ConexionDeEmpresa {
  const { merchantId, origen, proveedor } = c;

  // El libro o el almacén fallando DESPUÉS de llamar no le quitan la respuesta a la persona. Se deja
  // dicho sin el error original, que puede citar la consulta.
  const sinTumbar = async (que: string, tarea: Promise<void>): Promise<void> => {
    try { await tarea; } catch { console.error(`[conexion-ia] empresa ${merchantId}: no se pudo ${que}`); }
  };

  return {
    disponible: true,
    origen,
    proveedor: proveedor.id,
    async completar(tarea, peticion) {
      let uso: number | null;
      try {
        uso = await deps.libro.reservar({ merchantId, origen, proveedor: proveedor.id, tarea, tope: c.tope, topeDeIntentos: origen === 'incluida' ? TOPE_INTENTOS_INCLUIDA_AL_MES : null });
      } catch (err) {
        if (err instanceof ErrorDeIa) throw err; // el tope de intentos: no es que no se haya podido apuntar
        console.error(`[conexion-ia] empresa ${merchantId}: no se pudo apuntar el uso, no se llama`);
        throw new ErrorDeIa('sin_registro');
      }
      if (uso === null) throw new ErrorDeIa('tope_alcanzado');
      try {
        const r = await proveedor.completar(c.clave, peticion);
        await sinTumbar('cerrar el uso', deps.libro.cerrar(merchantId, uso, { resultado: 'ok', modelo: r.modelo, tokensEntrada: r.tokensEntrada, tokensSalida: r.tokensSalida }));
        return r;
      } catch (err) {
        const fallo = err instanceof ErrorDeIa ? err : new ErrorDeIa('error_proveedor');
        await sinTumbar('cerrar el uso', deps.libro.cerrar(merchantId, uso, { resultado: 'fallo', modelo: null, tokensEntrada: null, tokensSalida: null }));
        if (c.claveCifrada && (fallo.codigo === 'clave_rechazada' || fallo.codigo === 'clave_gratuita')) {
          await sinTumbar('marcar la clave como rechazada', deps.almacen.marcarRechazada(merchantId, c.claveCifrada));
        }
        throw fallo;
      }
    },
  };
}

/** Letras, números y los signos que usan las claves: nada que pueda partir una cabecera. */
const FORMA_DE_CLAVE = /^[A-Za-z0-9._-]{20,256}$/;

/**
 * Prueba la clave que pega el dueño y la devuelve cifrada, lista para guardar. Nunca en claro.
 * Sin la casilla «es de pago» marcada no se prueba siquiera: Google no deja comprobarlo, así que lo dice él.
 */
export async function prepararClave(p: { maestras: Maestras | null; proveedor: ProveedorIa; merchantId: number; clave: unknown; esDePago: unknown }): Promise<
  { ok: true; claveCifrada: string } | { ok: false; motivo: 'formato' | 'sin_maestra' | 'falta_declarar_pago' | ErrorDeIa['codigo'] }
> {
  if (p.esDePago !== true) return { ok: false, motivo: 'falta_declarar_pago' };
  const texto = typeof p.clave === 'string' ? p.clave.trim() : '';
  if (!FORMA_DE_CLAVE.test(texto)) return { ok: false, motivo: 'formato' };
  if (!p.maestras) return { ok: false, motivo: 'sin_maestra' };
  const clave = new ClaveSecreta(texto);
  try {
    await p.proveedor.probar(clave);
  } catch (err) {
    return { ok: false, motivo: err instanceof ErrorDeIa ? err.codigo : 'error_proveedor' };
  }
  return { ok: true, claveCifrada: cifrarClave(p.maestras, { merchantId: p.merchantId, proveedor: p.proveedor.id }, clave) };
}

/** Lo único que ve la pantalla. Campo a campo: una columna nueva no se cuela sola. */
export function vistaDeConexion(fila: FilaDeConexion | null):
  { conectada: false } | { conectada: true; origen: string; proveedor: string; estado: string; desde: string | null } {
  if (!fila) return { conectada: false };
  return { conectada: true, origen: fila.origen, proveedor: fila.proveedor, estado: fila.estado, desde: fila.updatedAt?.toISOString() ?? null };
}
