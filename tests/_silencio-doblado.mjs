// tests/_silencio-doblado.mjs — SCRUM-2041b
// Lo que el doble de la base (`_envio-doblado.mjs`) necesita para que un test BORRE un cliente: el borrado
// recoge su entrada de silenciados con `quitarSilencio`, que pide `$executeRaw` y lee los `flags` del comercio.
//
// Sólo contesta a DOS sentencias: la que escribe la lista de silenciados (se reconoce por la clave de la casa)
// y el cerrojo de transacción que ya imitaba el doble, que deja de hacerlo en cuanto se le declara un
// `$executeRaw` propio. Cualquier otra lanza: un doble que contesta a lo que no sabe da un verde falso.
// Qué hace el SQL con la lista lo mide `scrum2041b-borrar-cliente-limpia-silenciados.test.mjs`, contra Postgres.
import { createRequire } from 'node:module';

const requiere = createRequire(import.meta.url);

export const silencioDoblado = {
  'merchant.findUnique': () => ({ flags: null }),
  $executeRaw: (trozos, ...valores) => {
    // Perezoso a propósito: cargarlo arriba leería la base buena antes de que el test inyecte el doble.
    const { CLAVE_DE_SILENCIADOS } = requiere('../dist/core/envios/puertaDeEnvio.js');
    const sentencia = Array.isArray(trozos) ? trozos.join('?') : String(trozos);
    if (/^\s*SELECT pg_advisory_xact_lock\(/.test(sentencia)) return 0;
    if (sentencia.includes('jsonb_set') && valores.flat().includes(CLAVE_DE_SILENCIADOS)) return 1;
    throw new Error(`🔴 el doble del silencio no sabe imitar esta sentencia: ${sentencia.trim().slice(0, 80)}`);
  },
};
