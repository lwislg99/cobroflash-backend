// scripts/_sql-despliegue.mjs — SCRUM-2005 (fase 2)
//
// LA LÓGICA DEL SQL QUE SE APLICA AL DESPLEGAR, SIN DISCO NI RED DENTRO DE LA TRANSACCIÓN: recibe
// un `tx` (el de `cliente.$transaction`, o uno falso en los tests) y la lista de ficheros ya leídos.
// La cáscara que conecta, toma el turno y habla es `aplicar-sql-despliegue.mjs`.
//
// ═════════════════════════════════════════════════════════════════════════════════════════
// LAS REGLAS, Y CADA UNA PARA SI NO SE CUMPLE
//
//   · Los ficheros viven en `docs/sql/despliegue/`, se llaman `NNNN-nombre.sql` y se aplican en ese
//     orden. El primero es SIEMPRE `0001-sql-aplicado.sql`: el registro de lo aplicado.
//   · Cada fichero pasa el MISMO filtro estricto de la fase 1 (`_filtro-sql-aditivo.mjs`). Lo hace
//     antes de conectar: uno que no lo pasa tumba el despliegue sin tocar la base.
//   · La huella se calcula con los finales de línea normalizados a `\n`. Así el mismo fichero da la
//     misma huella en una copia de Windows (CRLF) y en la imagen de Railway (LF).
//   · Todo va en UNA transacción, con `lock_timeout`, `statement_timeout` y
//     `pg_advisory_xact_lock`. Dos despliegues a la vez no se pisan, y un cerrojo ajeno no deja la
//     base colgada.
//   · Un nombre ya registrado con OTRA huella PARA, antes de tocar nada. Alguien cambió un
//     fichero ya aplicado, y eso no se arregla al desplegar.
//   · Un fichero no registrado cuyos objetos ya están TODOS en el catálogo se registra como
//     «ya_estaba» y no se lanza. Es el caso de lo que el fundador pegó a mano.
//   · Un fichero con PARTE de sus objetos en el catálogo PARA. Aquí no se aplica nada a medias:
//     es más estricto que la fase 1, porque esto corre en producción y sin nadie mirando.
//   · Después de aplicar, cada objeto se busca otra vez en el catálogo DENTRO de la transacción,
//     antes de registrarlo.

import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { filtrarEstricto, planificar } from './_filtro-sql-aditivo.mjs';

export const DIR_DESPLIEGUE = path.join('docs', 'sql', 'despliegue');
export const NOMBRE_VALIDO = /^\d{4}-[a-z0-9][a-z0-9-]*\.sql$/;
export const PRIMERO = '0001-sql-aplicado.sql';
export const TABLA_REGISTRO = 'sql_aplicado';
export const COLUMNAS_REGISTRO = Object.freeze(['nombre', 'sha256', 'estado', 'aplicado_en']);
export const CLAVE_CERROJO = 20050002;
export const LOCK_TIMEOUT = '5s';
export const STATEMENT_TIMEOUT = '60s';
export const INTERRUPTOR = 'SQL_AL_DESPLEGAR';

/** APAGADO por defecto: sólo el valor exacto `on` lo enciende. `1`, `true`, `ON`… lo dejan apagado. */
export function interruptorEncendido(env) {
  return env?.[INTERRUPTOR] === 'on';
}

/**
 * ¿Esto corre DENTRO de Railway? Las variables solas no lo dicen: `railway run` inyecta el proyecto y
 * el entorno en el PC, con el `DATABASE_URL` de producción (SCRUM-2077, medida B). El contenedor de
 * Railway es Linux; los PC del equipo, no.
 *
 * ⚠️ Queda un hueco: `railway run` desde un Linux o un WSL. Lo cerraría exigir `RAILWAY_REPLICA_ID`,
 * como hace `_recalcular-cobrado.mjs`, pero nadie ha medido si el Pre-deploy la lleva, y sin ella este
 * guion saldría 2 y Railway dejaría de desplegar. Esa medida sigue en SCRUM-2082.
 */
export function dentroDeRailway(env, plataforma = process.platform) {
  if (plataforma !== 'linux') return false;
  return Boolean(env?.RAILWAY_PROJECT_ID || env?.RAILWAY_ENVIRONMENT_ID);
}

export function huella(texto) {
  return crypto.createHash('sha256').update(String(texto).replace(/\r\n/g, '\n')).digest('hex');
}

/** Una parada a propósito: el estado no se entiende y no se aplica nada. */
export class Parada extends Error {
  constructor(mensaje) { super(mensaje); this.parada = true; }
}

/**
 * Lee y FILTRA el directorio, sin conectar con nada. Devuelve `{ ok: true, ficheros }` o
 * `{ ok: false, errores }`. Fail-closed: un directorio que no se puede leer, o vacío, es un error.
 */
export function leerFicheros(dir, fsImpl = fs) {
  const errores = [];
  let nombres;
  try { nombres = fsImpl.readdirSync(dir); } catch (e) { return { ok: false, errores: [`no pude leer ${dir}: ${e.message}`] }; }
  const sqls = [];
  for (const n of nombres) {
    if (n === 'README.md') continue;
    if (!n.endsWith('.sql')) { errores.push(`${n}: aquí sólo van ficheros .sql (y el README.md)`); continue; }
    if (!NOMBRE_VALIDO.test(n)) { errores.push(`${n}: el nombre tiene que ser NNNN-nombre.sql, en minúsculas`); continue; }
    sqls.push(n);
  }
  sqls.sort();
  if (!sqls.length) errores.push(`${dir}: no hay ningún .sql. Un directorio vacío no es «nada que aplicar»: es que no se pudo mirar`);
  else if (sqls[0] !== PRIMERO) errores.push(`el primero tiene que ser ${PRIMERO} (el registro), y es ${sqls[0]}`);
  const numeros = new Map();
  for (const n of sqls) {
    const num = n.slice(0, 4);
    if (numeros.has(num)) errores.push(`${n} y ${numeros.get(num)} llevan el mismo número`);
    numeros.set(num, n);
  }

  const ficheros = [];
  for (const nombre of sqls) {
    const sql = String(fsImpl.readFileSync(path.join(dir, nombre), 'utf8'));
    const filtro = filtrarEstricto(sql, { ruta: nombre });
    if (!filtro.ok) { errores.push(`${nombre}: FILTRO ESTRICTO\n${filtro.mensaje}`); continue; }
    if (!filtro.sentencias.length) { errores.push(`${nombre}: no tiene ninguna sentencia`); continue; }
    ficheros.push({ nombre, sql, sha: huella(sql), sentencias: filtro.sentencias });
  }

  const primero = ficheros.find((f) => f.nombre === PRIMERO);
  if (primero) {
    const tabla = primero.sentencias.length === 1 && primero.sentencias[0].objetos[0];
    const ok = tabla && tabla.tipo === 'tabla' && tabla.tabla === TABLA_REGISTRO &&
      COLUMNAS_REGISTRO.every((c) => tabla.columnas.includes(c));
    if (!ok) errores.push(`${PRIMERO} tiene que ser UN CREATE TABLE "${TABLA_REGISTRO}" con ${COLUMNAS_REGISTRO.join(', ')}`);
  }
  return errores.length ? { ok: false, errores } : { ok: true, ficheros };
}

/** ¿Está el objeto en el catálogo? Las mismas consultas que la fase 1. */
export async function existeObjeto(q, o) {
  if (o.tipo === 'columna') {
    const r = await q.$queryRawUnsafe('SELECT 1 FROM information_schema.columns WHERE table_schema = $1 AND table_name = $2 AND column_name = $3', o.esquema, o.tabla, o.columna);
    return r.length > 0;
  }
  if (o.tipo === 'tabla') {
    const r = await q.$queryRawUnsafe("SELECT 1 FROM information_schema.tables WHERE table_schema = $1 AND table_name = $2 AND table_type = 'BASE TABLE'", o.esquema, o.tabla);
    return r.length > 0;
  }
  const r = await q.$queryRawUnsafe('SELECT 1 FROM pg_indexes WHERE schemaname = $1 AND indexname = $2', o.esquema, o.indice);
  return r.length > 0;
}

/**
 * Corre DENTRO de la transacción. Devuelve `{ resultado: [{ nombre, estado }], huerfanos }`, donde
 * `estado` es `aplicado`, `ya_estaba` o `registrado`. Lanza `Parada` si el estado no se entiende;
 * quien llama deja que la transacción se deshaga.
 */
export async function aplicarEnTransaccion(tx, ficheros, log = () => {}) {
  await tx.$executeRawUnsafe(`SET LOCAL lock_timeout = '${LOCK_TIMEOUT}'`);
  await tx.$executeRawUnsafe(`SET LOCAL statement_timeout = '${STATEMENT_TIMEOUT}'`);
  await tx.$executeRawUnsafe(`SELECT pg_advisory_xact_lock(${CLAVE_CERROJO})`);
  log(`cerrojo ${CLAVE_CERROJO} tomado · lock_timeout ${LOCK_TIMEOUT} · statement_timeout ${STATEMENT_TIMEOUT}`);

  const registrados = new Map();
  if (await existeObjeto(tx, { tipo: 'tabla', esquema: 'public', tabla: TABLA_REGISTRO })) {
    for (const r of await tx.$queryRawUnsafe(`SELECT nombre, sha256 FROM "public"."${TABLA_REGISTRO}"`)) registrados.set(r.nombre, r.sha256);
  }
  log(`registro: ${registrados.size} fichero(s) ya aplicados`);

  // Otra huella con el mismo nombre: PARA antes de tocar nada.
  const cambiados = ficheros.filter((f) => registrados.has(f.nombre) && registrados.get(f.nombre) !== f.sha);
  if (cambiados.length) {
    throw new Parada(`${cambiados.length} fichero(s) YA APLICADOS han cambiado (mismo nombre, otra huella):\n` +
      cambiados.map((f) => `      ${f.nombre}: registrado ${registrados.get(f.nombre).slice(0, 16)}… · ahora ${f.sha.slice(0, 16)}…`).join('\n') +
      '\n   Un fichero aplicado no se edita: lo nuevo va en un fichero NUEVO.');
  }

  const resultado = [];
  for (const f of ficheros) {
    if (registrados.has(f.nombre)) { resultado.push({ nombre: f.nombre, estado: 'registrado' }); continue; }
    const vistos = new Map();
    for (const s of f.sentencias) for (const o of s.objetos) vistos.set(o, await existeObjeto(tx, o));
    const { aMedias, pendientes, yaEstan } = planificar(f.sentencias, (o) => vistos.get(o));
    if (aMedias.length || (pendientes.length && yaEstan.length)) {
      throw new Parada(`${f.nombre}: A MEDIAS (parte de sus objetos ya está en la base y parte no). No se entiende el estado y no se aplica nada.`);
    }
    let estado;
    if (!pendientes.length) {
      estado = 'ya_estaba';
    } else {
      for (const p of pendientes) await tx.$executeRawUnsafe(p.crudo);
      for (const s of f.sentencias) {
        for (const o of s.objetos) {
          if (!(await existeObjeto(tx, o))) throw new Parada(`${f.nombre}: después de lanzarlo, ${o.tipo} ${o.columna ?? o.indice ?? o.tabla} NO está en el catálogo`);
        }
      }
      estado = 'aplicado';
    }
    await tx.$executeRawUnsafe(`INSERT INTO "public"."${TABLA_REGISTRO}" ("nombre", "sha256", "estado") VALUES ($1, $2, $3)`, f.nombre, f.sha, estado);
    resultado.push({ nombre: f.nombre, estado });
    log(`${f.nombre}: ${estado}`);
  }
  const enDir = new Set(ficheros.map((f) => f.nombre));
  const huerfanos = [...registrados.keys()].filter((n) => !enDir.has(n));
  return { resultado, huerfanos };
}
