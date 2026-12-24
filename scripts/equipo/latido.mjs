#!/usr/bin/env node
// SCRUM-1350 · EL LATIDO DEL ORQUESTADOR
//
//   node scripts/equipo/latido.mjs            → todas las secciones
//   node scripts/equipo/latido.mjs repartos   → el libro de repartos (quién mandó qué a quién)
//   node scripts/equipo/latido.mjs cierre     → el obligatorio del último push de ESTA rama
//   node scripts/equipo/latido.mjs contestada <id> <dónde>   → apunta en el libro que esa pregunta ya
//                                               tiene respuesta (SCRUM-1357), y DÓNDE está escrita
//   node scripts/equipo/latido.mjs contestada s<puesto> <dónde>   → (SCRUM-1474) lo mismo, para TODAS las
//                                               preguntas abiertas de ese puesto a la vez
//   node scripts/equipo/latido.mjs preguntas [s<puesto>]   → las preguntas sin marcar, ENTERAS (la sección las pliega)
//      (SCRUM-1815) en `contestada` y `preguntas`, `j<puesto>` (j1…j6) vale para el equipo de Javier.
//
// POR QUÉ EXISTE. El 29-sep-2026 se abrieron diez PR que NACIERON rojos y estuvieron dos días así
// con el auto-merge armado. Medido el 1-oct: los detectores EXISTÍAN y los vieron —`vigia-atascados`
// los metió en el issue #1241 y el avisador rojo despertó a Claude en los diez—, pero el aviso fue
// a dos buzones que ni el orquestador ni las sesiones abren. Faltaba el canal, no el detector.
//
//   >>> Esto NO detecta nada nuevo: pone delante de quien reparte lo que ya se sabía en otro sitio. <<<
//
// Por eso REUSA los clasificadores de `scripts/vigia-atascados.mjs` en vez de copiarlos: dos copias
// de «qué es un PR atascado» son la próxima contradicción con fecha puesta.
//
// LO QUE MIRA, y cada sección declara su POBLACIÓN o dice «NO PUDE MIRAR» (nunca cero filas mudas):
//   1 · PR       → obligatorio ROJO ≥ 2 h con lo que cayó · punta SIN check con la EDAD del push
//                  («sin check» a los 2 min de empujar es «aún no ha arrancado»: medido el 1-oct,
//                  y confundirlos costó tirar una corrida buena) · (SCRUM-1453) SIN auto-merge ≥ 2 h,
//                  con QUIÉN lo desarmó: el vigía ya lo clasificaba y aquí no se decía.
//   2 · SESIONES → bloqueadas con lo que esperan (`needs`/`detail` de su state.json) · y la que ya
//                  NO trabaja teniendo un PR suyo en rojo o sin veredicto: «nadie vuelve».
//   3 · TRASPASO → de cada sesión que ya no trabaja, ¿su traspaso existe y es posterior a su arranque?
//   4 · MAIN     → último commit con el obligatorio en VERDE y cuántos hay detrás sin veredicto.
//                  El color de la CORRIDA no se mira: medido el 1-oct, sale roja el 85 % de las
//                  veces que termina por los informativos, y 34 de 60 no ejecutan ningún job.
//   5 · DESPLIEGUE → `in_progress` más de 10 min. Medido sobre 100 despliegues: mediana 1,6 min;
//                  lo que tarda diez es un despliegue ATASCADO, no uno en cola.
//   6 · CEMENTERIO → (SCRUM-1357) la pregunta de TODA sesión bloqueada de más de 24 h, viva o muerta,
//                  con su edad. Medido el 1-oct: ocho, del 27 al 29-sep, ninguna contestada, y la
//                  sección 2 no las veía porque solo mira las de hoy. Una pregunta no caduca porque
//                  muera quien la hizo. Y un state.json que no se deja leer se DICE: antes se saltaba.
//                  (SCRUM-1474) Las que ya tienen relevo de su puesto salen PLEGADAS, un renglón por puesto
//                  con la orden que las marca: el 6-oct eran 25 renglones y la sección se saltaba entera.
//                  El relevo no apaga el aviso (medido: lo tienen 31 de 31): lo apaga la marca `contestada`.
//                  Y «nadie vuelve» (sección 2) sólo se dice si en ese puesto no TRABAJA una sesión posterior.
//   7 · CONTEXTO → (SCRUM-1282) cuánta ventana ocupa cada sesión viva, leído de SU jsonl. Antes solo
//                  lo daba `sesion.mjs contexto`, que es la copia INSTALADA: responde ALTERADO cada vez
//                  que un PR toca `sesion.mjs` en main (medido el 1-oct con #2002) y deja a todo el
//                  equipo sin la cifra. Aquí se lee desde un árbol y no se toca esa puerta.
//   8 · EXPERIMENTOS → (SCRUM-1413) todo run TERMINADO de una rama `exp-*` cuyo id no está citado en
//                  `docs/master/` de `origin/main`, con la fecha en que caducan sus artefactos. El
//                  1-oct-2026 se lanzó el de SCRUM-1384, nadie leyó el resultado y lo rescató el otro
//                  equipo antes de que caducara (el detalle, en `docs/master/SCRUM-1413.md`). «Citado
//                  en main» y no «comentado en Jira»: el latido no tiene credenciales de Jira, y un
//                  comentario no salva los datos.
//   9 · VIGÍA    → (SCRUM-1459) los avisos que `vigia-atascados` COMENTA en su issue y que nadie ha
//                  leído, con su edad, mientras alguno de sus PR siga abierto. Del 2 al 6-oct-2026 comentó
//                  tres veces sobre cuatro PR y nadie lo abrió. Y la línea de MAIN dice cuánto hace de
//                  su último commit. (SCRUM-1463) Y si el vigía lleva más de 12 h sin CORRER, o su última
//                  pasada no terminó bien, lo dice: un vigía parado no es «sin avisos». (SCRUM-1123d) Y el
//                  ÚLTIMO VEREDICTO del otro vigía, el de DESPLIEGUE: no cantó · no supo mirar · cantó
//                  CONGELADA y su aviso es el Issue #N · cantó y NO CONSTA su aviso (reabre SCRUM-1123).
//  10 · QA       → (SCRUM-1463) la sesión de la cuenta QA: VIVA hasta cuándo · MUERTA y quién la renueva ·
//                  NO SE PUEDE SABER. Pregunta a `scripts/qa/sesion-panel.mjs estado`; no entra ni renueva.
//  11 · DISCO    → (SCRUM-1473) el espacio libre de la unidad de la casa (transcripts, temporales) y de la de
//                  los árboles, con aviso por debajo de seis días de lo que se escribe en cada una; cuánto de
//                  lo ocupado es del EQUIPO y cuánto no; y lo que devolvería barrer los `tmp` de trabajos.
//                  El 6-oct-2026 la primera se quedó a 79 MB y se supo por un ENOSPC a mitad de una tanda.
//  12 · ARRANQUE → (SCRUM-1298b) el árbol donde ARRANCAN las sesiones contra la punta de `main`: cuántos commits
//                  va por detrás, cuántos hooks de `main` declara el `settings.json` que hay en disco, y cuántas
//                  de las piezas que una sesión carga al arrancar (CLAUDE.md, lo que importa, `.claude/`) son
//                  distintas. Avisa si falta UN hook o UNA pieza; el número de commits no avisa, se enseña.
//                  El 9-oct-2026 iba 2.582 por detrás con 1 hook de 5, y sólo se sabía midiéndolo a mano.
//  13 · CIERRES  → (SCRUM-1463c) los tickets con el comentario de cierre ESCRITO y el estado sin mover, leídos de
//                  lo que guardó `cierre-sin-clic.mjs` (el latido no tiene credenciales de Jira). El 13-oct-2026
//                  el guion existía y dependía de que alguien se acordara de correrlo: era el mismo fallo que
//                  venía a cazar. Si nadie lo ha corrido nunca en esta máquina, va como NOTA (no afirma nada);
//                  con una foto de más de 12 h, «no pude mirar». ⛔ Lista y calla: no cierra nada.
//  14 · VIGÍA DE MAIN → (SCRUM-1621) el último veredicto de `vigia-de-main.yml` en su Issue (#2641), con su hora,
//                  y si sigue corriendo. Del 22 al 23-oct-2026 escribió 123 «SIN veredicto» que nadie leyó; y su
//                  propio silencio no lo vigila nadie más (SCRUM-1324 c.17719).
//  15 · TANDA GATEADA → (SCRUM-1621, SCRUM-1599 diseño A) cuántos días lleva cada fichero gateado sin verde,
//                  juntando el recibo de TODOS los árboles. Umbral 1 (SCRUM-1621h): avisa cuando el último verde
//                  de un fichero tiene 48 h o más (también si su último veredicto fue verde y la tanda no ha
//                  vuelto a correr). ⚠️ NO es el vigía del parón de main (mira staging en local, no el CI).
//                  Sin ningún recibo con desglose, «no pude mirar».
//  16 · PUERTA  → (SCRUM-1549f) ¿la copia INSTALADA de `sesion.mjs` es idéntica a `origin/main`? Tres respuestas:
//                  AL DÍA · CERRADA (atrasada: qué versión es y el merge que la cerró; o ajena: si es main con BOM o
//                  UTF-16, lo dice), con la orden de refresco para `cmd`, nunca PowerShell · NO PUDE MIRAR. El
//                  29-oct-2026 estuvo cerrada 6 h 38 min y la puerta daba el mismo código 2 a «alterada» y a «no sé».
//
// ⚠️ LO QUE ESTO NO ARREGLA: el latido corre cuando ALGUIEN lo corre. Si nadie corre nada en tres días,
// no dice nada. El único que corre sin sesión es `vigia-atascados` (workflow), y escribe en GitHub.
//
// DE DÓNDE SALEN LAS SESIONES: del REGISTRO de trabajos (`~/.claude/jobs/*/state.json`), nunca del
// panel. Medido el 1-oct: dos sesiones lanzadas desde una carpeta nueva quedaron pidiendo un permiso,
// el lanzador dijo «backgrounded» con su id, `ListAgents` no las listaba y se las dio por trabajando
// una hora. El panel vacío se leyó como «no existe». Y el bloqueo no siempre está en `state`: una
// sesión con `state=working` puede llevar `tempo=blocked` y la pregunta en `needs`.
//
// SALIDA: 0 = nada que atender · 1 = hay algo · 2 = alguna sección NO PUDO MIRAR (y gana al 1:
// un «no sé» no se tapa con un «hay tres cosas»).
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import readline from 'node:readline';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import {
  esAsuntoDelVigia, causaDelAtasco, checksObligatoriosDeReglas, ultimaEjecucionPorCheck, GRACIA_MINUTOS,
  filaDeMain, MARCA_DE_MAIN_PARADO,
} from '../vigia-atascados.mjs';
// Solo las funciones PURAS de `sesion.mjs`. Su puerta de integridad guarda la CLI (lanzar, parar…), no
// estas: importarlas desde un árbol es leer, y por eso el latido da la ocupación aunque la copia
// instalada esté desfasada (SCRUM-1282).
import { contextoDelJsonl, buscarJsonl, fraseDeRelevo, UMBRAL_CONTEXTO, UMBRAL_CONTEXTO_A_MITAD, ESTADOS_TERMINALES } from './sesion.mjs';
// Qué ramas ha empujado una sesión: la función del hook de cierre (SCRUM-1356), la MISMA. Dos lectores
// distintos de «qué empujó» acabarían atribuyendo el mismo PR a dos sesiones distintas.
import { ramasEmpujadas } from '../../.claude/hooks/latido-cierre.mjs';
import { procesoDe } from '../clase-de-sesion.mjs';
// (SCRUM-1463) El estado de la sesión QA lo dice SU instrumento; aquí sólo se le pregunta `estado`.
import { ejecutar as ejecutarQA } from '../qa/sesion-panel.mjs';
// (SCRUM-1473) La máquina: el disco y lo que el barrido de `tmp` devolvería. El latido sólo mide; no borra.
import { seccionDisco, medirDisco } from './disco.mjs';
import { censar as censarTmp, candidatos as tmpBarribles, HORAS_SIN_ACTIVIDAD } from './barrer-jobs.mjs';
// (SCRUM-1298b) El árbol donde arrancan las sesiones contra la punta de main. Sólo lee; no cambia de rama.
import { seccionArranque, medirArranque } from './arranque.mjs';
// (SCRUM-1123d) Qué Issue lleva la marca del aviso se decide con la MISMA función que usa el workflow.
import { elegirIssueExistente } from '../vigia-despliegue-aviso.mjs';
// (SCRUM-1463c) Los cierres sin clic: la sección la escribe SU guion; aquí sólo se lee lo que guardó.
import { seccionCierres, leerGuardado, NOTA_SIN_CORRER } from './cierre-sin-clic.mjs';
// (SCRUM-1621) El vigía de main: su silencio se mide con la ventana de SU red, no con una nueva.
import { UMBRAL_HORAS_DE_CRON } from '../vigia-silencio-de-main.mjs';
// (SCRUM-1621) La edad de cada fichero gateado la calcula el dueño del recibo; aquí sólo se lee y se junta.
import { RUTA_RECIBO, diasSinVerde } from '../_evidencia-tanda.mjs';
// (SCRUM-1549f) La puerta del lanzador: se comparan los BYTES de la copia instalada; nunca se importa.
import { seccionPuerta, medirPuerta } from './puerta.mjs';

export const SALIDA_OK = 0;
export const SALIDA_AVISO = 1;
export const SALIDA_CIEGO = 2;

/** Un rojo más joven que esto todavía puede ser de alguien que lo está mirando. */
export const HORAS_DE_ROJO = 2;
/** 6× la mediana medida (1,6 min sobre 100 despliegues, 29-sep → 1-oct-2026). */
export const MINUTOS_DE_DESPLIEGUE = 10;
/** Cuántos commits de main se recorren buscando el último verde antes de rendirse (y decirlo). */
export const COMMITS_DE_MAIN = 20;
/** Una sesión sin tocar su state.json en más de esto ya no es «de hoy». */
export const HORAS_DE_SESION = 24;

const REPO = 'lwislg99/cobroflash-backend';
const OBLIGATORIO_POR_DEFECTO = 'build + tests';
const URL_DE_VERSION = 'https://yaqu.app/version';
/** El workflow cuyo job es el check obligatorio. Sus corridas por `push` a main son la única prueba del MERGE. */
const WORKFLOW_DEL_OBLIGATORIO = 'ci.yml';
const POBLACION_DE_MAIN = 'commits de main recorridos (sus corridas del CI por push, no los checks de las ramas)';

// ───────────────────────────── 1 · PR ─────────────────────────────

/** Nombres de test de la sección «✖ failing tests:» del log `spec`, sin duración. */
export function fallosDelLog(texto) {
  const lineas = String(texto || '').split('\n').map((l) => l.replace(/^\S+Z /, '').replace(/\x1b\[[0-9;]*m/g, '').trimEnd());
  const i = lineas.findIndex((l) => l.includes('✖ failing tests:'));
  if (i === -1) return null; // no llegó a su resumen: NO es «cero fallos»
  const vistos = new Set();
  for (const l of lineas.slice(i + 1)) {
    const m = l.match(/^✖ (.+?)(?: \([\d.]+ms\))?$/);
    if (m) vistos.add(m[1]);
  }
  return [...vistos];
}

/**
 * (SCRUM-1453) De dónde viene un «sin auto-merge», leído de la línea de tiempo del PR. Medido el 2 y el
 * 6-oct-2026 sobre #2128-#2131: los armó `yaqu-bot[bot]` y los desarmó una PERSONA a los 16-35 s. «Sin
 * armar» a secas se leyó TRES veces como «el paso que arma miente» y se encargó investigarlo las tres.
 * Manda el ÚLTIMO evento. Sin la lista no se sabe (`NO-PUDE-MIRAR`), y eso no es «nunca se armó».
 * @param {{event?:string, actor?:string, created_at?:string}[]|undefined} eventos
 */
export function origenDelSinArmar(eventos) {
  if (!Array.isArray(eventos)) return { tipo: 'NO-PUDE-MIRAR', texto: 'NO PUDE MIRAR quién lo desarmó, ni si llegó a armarse' };
  const suyos = eventos
    .filter((e) => e && (e.event === 'auto_merge_enabled' || e.event === 'auto_merge_disabled'))
    .sort((a, b) => String(a.created_at).localeCompare(String(b.created_at)));
  const ultimo = suyos[suyos.length - 1];
  if (!ultimo) return { tipo: 'NUNCA', texto: 'NUNCA se armó (ningún armado en su línea de tiempo)' };
  const quien = (e) => e.actor || 'actor DESCONOCIDO';
  const cuando = (e) => String(e.created_at || 'fecha DESCONOCIDA').slice(0, 16);
  if (ultimo.event === 'auto_merge_enabled') {
    return { tipo: 'DISCREPA', texto: `su línea de tiempo acaba en un ARMADO de ${quien(ultimo)} (${cuando(ultimo)}) y la lista lo da sin armar: NO SÉ cuál vale` };
  }
  const armado = suyos.filter((e) => e.event === 'auto_merge_enabled').pop();
  return {
    tipo: 'DESARMADO',
    texto: `lo DESARMÓ ${quien(ultimo)} el ${cuando(ultimo)}${armado ? ` (lo había armado ${quien(armado)}): el paso que arma hizo su trabajo` : ''}`,
  };
}

/**
 * @param {{prs:object[], reglas:any, checksDe:(n:number)=>object[]|undefined, minutosDesdePush:(n:number)=>number|undefined, eventosDeArmado?:(n:number)=>object[]|undefined, ahora?:number}} e
 */
export function seccionPRs({ prs, reglas, checksDe, minutosDesdePush, eventosDeArmado = () => undefined, ahora = Date.now() }) {
  if (!Array.isArray(prs)) return ciega('PR', 'la lista de PR abiertos no llegó');
  const obligatorios = checksObligatoriosDeReglas(reglas);
  const filas = [];
  let borradores = 0;
  for (const p of prs) {
    if (p.isDraft) borradores++;
    const v = esAsuntoDelVigia({
      autor: p.author && p.author.login, draft: p.isDraft,
      etiquetas: (p.labels || []).map((l) => l.name), autoMerge: !!p.autoMergeRequest,
    });
    if (!v.vigilar) continue;
    const checkRuns = checksDe(p.number);
    const min = minutosDesdePush(p.number);
    const c = causaDelAtasco({
      estado: p.mergeStateStatus || 'UNKNOWN',
      checks: Array.isArray(checkRuns) ? checkRuns.length : 0,
      minutosDesdePush: min,
      sondaConflicto: p.mergeable === 'CONFLICTING' ? true : p.mergeable === 'MERGEABLE' ? false : null,
      checkRuns, obligatorios, autoMerge: !!p.autoMergeRequest, ahora,
    });
    filas.push({ numero: p.number, rama: p.headRefName, causa: c.causa, detalle: c.detalle, minutos: min });
  }
  const alertas = [];
  for (const f of filas) {
    const h = Number.isFinite(f.minutos) ? f.minutos / 60 : null;
    const edad = h === null ? 'edad del push DESCONOCIDA' : h >= 1 ? `${h.toFixed(1)} h desde su último push` : `${Math.round(f.minutos)} min desde su último push`;
    if (/^ROJO/.test(f.causa) && (h === null || h >= HORAS_DE_ROJO)) {
      alertas.push({ ...f, linea: `#${f.numero} ${f.rama} · ${f.causa} · ${edad}` });
    } else if (f.causa === 'SIN-CHECKS') {
      // `causaDelAtasco` ya absuelve al recién empujado (RECIEN-EMPUJADO, ${GRACIA_MINUTOS} min): si llega aquí, es mudo de verdad.
      alertas.push({ ...f, linea: `#${f.numero} ${f.rama} · punta SIN ningún check · ${edad}` });
    } else if (/^(DIRTY|CONFLICTO)/.test(f.causa)) {
      alertas.push({ ...f, linea: `#${f.numero} ${f.rama} · CONFLICTO con main · ${edad}` });
    } else if (f.causa === 'SIN-AUTO-MERGE' && (h === null || h >= HORAS_DE_ROJO)) {
      // (SCRUM-1453) El clasificador ya lo decía y aquí se tiraba: cuatro PR, cuatro días, sección en ✅.
      const o = origenDelSinArmar(eventosDeArmado(f.numero));
      alertas.push({ ...f, origen: o.tipo, linea: `#${f.numero} ${f.rama} · SIN auto-merge: aunque todo pase a verde, nadie lo va a mergear · ${o.texto} · ${edad}` });
    } else if (f.causa === 'BLOQUEADO-SIN-CAUSA') {
      // (SCRUM-839i) El caso que nadie nota: #2449 estuvo dos días así. El clasificador sólo lo afirma si PERSISTE
      // (obligatorio en verde desde hace MINUTOS_PARA_AFIRMAR_SIN_CAUSA y aún BLOCKED), así que aquí no hace falta
      // otra espera: un BLOCKED pasajero llega como ESPERANDO y no suena.
      alertas.push({ ...f, linea: `#${f.numero} ${f.rama} · BLOQUEADO sin causa: ${f.detalle} · ${edad}` });
    }
  }
  return {
    nombre: 'PR', pudo: true, alertas, filas,
    poblacion: `${prs.length} PR abiertos (${borradores} en borrador, ${filas.length} vigilados) · obligatorios: ${obligatorios ? obligatorios.join(', ') : 'NO SE PUDO LEER la lista (un rojo sale ROJO-SIN-LISTA)'} · gracia ${GRACIA_MINUTOS} min`,
  };
}

// ───────────────────────────── 2 y 3 · SESIONES y TRASPASOS ─────────────────────────────

/**
 * `s3-1oct`, `sesion-3`, `s4-1octb` → 3 · `jv-j1iv`, `jv-j6fm` → 'J1', 'J6' · lo demás → null (no se inventa
 * un puesto). (SCRUM-1815) El puesto J es una CADENA a propósito: un número chocaría con el puesto S del mismo
 * número, y quien sólo sabe de S (el traspaso de esta máquina, `aparcar`) no lo confunde con uno suyo. La forma
 * `jv-jN` es la de `puestoDeNombre` de `scripts/_carriles.mjs` (SCRUM-1506c): N de 1 a 6, hasta 3 letras o `-…`.
 */
export function puestoDe(nombre) {
  const n = String(nombre || '').trim().toLowerCase();
  const m = n.match(/^(?:s|sesion-)(\d)(?:-|$)/);
  if (m) return Number(m[1]);
  const j = /^jv-j([1-6])(?:[a-z]{1,3}|-[a-z0-9-]+)?$/.exec(n);
  if (j) return `J${j[1]}`;
  return null;
}

/** (SCRUM-1815) Cómo se escribe un puesto en las órdenes y en los renglones: 3 → `s3`, 'J1' → `j1`. */
export const etiquetaDePuesto = (puesto) => (typeof puesto === 'number' ? `s${puesto}` : String(puesto).toLowerCase());
/** (SCRUM-1815) Lo contrario, para las órdenes: `s3` → 3, `j1` → 'J1', lo demás → null. */
export function puestoDeEtiqueta(texto) {
  const m = /^(?:s(\d)|j([1-6]))$/i.exec(String(texto ?? '').trim());
  if (!m) return null;
  return m[1] !== undefined ? Number(m[1]) : `J${m[2]}`;
}
/** Orden estable para plegar: primero los S por número, luego los J. */
const ordenDePuestos = (x, y) => (typeof x === typeof y ? (x < y ? -1 : x > y ? 1 : 0) : typeof x === 'number' ? -1 : 1);

/** El bloqueo vive en TRES campos y basta uno: `state`, `tempo` o una pregunta en `needs`. */
export function espera(s) {
  return s.estado === 'blocked' || s.tempo === 'blocked' || !!s.needs;
}

/** La pregunta, tal cual está en el registro. Si no hay, se dice: no se rellena con el `detail`. */
export function preguntaDe(s) {
  const n = s.needs;
  return n ? (typeof n === 'string' ? n : JSON.stringify(n)).replace(/\s+/g, ' ').trim() : '';
}

/**
 * (SCRUM-1474) Las sesiones del MISMO puesto que arrancaron después de `desde`, de la más vieja a la más nueva.
 * `null` = no se puede saber: el nombre no dice el puesto, o falta la fecha. Una sesión sin fecha de arranque
 * no cuenta como posterior a nada.
 *
 * ⚠️ QUE HAYA RELEVO NO DICE NADA DE LA PREGUNTA. Medido el 6-oct-2026 sobre 299 trabajos: las 31 preguntas
 * en el aire tenían TODAS una sesión posterior de su puesto, y las ocho del 27 al 29-sep por las que nació el
 * cementerio también (a las 0-40 h). Un puesto se relanza siempre. Por eso el relevo ORDENA la salida y no
 * apaga ningún aviso: lo único que saca una pregunta del 🔴 es la marca `contestada`.
 * @param {{id?:string, nombre:string, desde:number}} de
 */
export function relevosDe({ id, nombre, desde }, sesiones) {
  const puesto = puestoDe(nombre);
  if (puesto === null || !Number.isFinite(desde)) return null;
  return sesiones.filter((s) => s.id !== id && puestoDe(s.nombre) === puesto && Number.isFinite(s.creado) && s.creado > desde)
    .sort((a, b) => a.creado - b.creado);
}

/** La orden EXACTA que marca las preguntas de un puesto: se imprime donde se necesita, no se recuerda. */
export const ordenDeMarcar = (puesto) => `node scripts/equipo/latido.mjs contestada ${etiquetaDePuesto(puesto)} "<dónde está la respuesta>"`;
/** La orden impresa lleva un hueco entre ángulos: pegada sin rellenar no apunta nada. */
export const esElHueco = (donde) => /^<.*>$/.test(String(donde).trim());
const horaDe = (ms) => `${new Date(ms).toISOString().slice(0, 16)}Z`;

/**
 * (SCRUM-1474) Lo que a una sesión LE HAN DICHO, leído de su jsonl: su encargo (el primer mensaje de una
 * persona) y los mensajes que le llegaron de otras sesiones. No lo que ella leyó o ejecutó por su cuenta.
 * @returns {string|null} `null` = el jsonl no trae ni encargo ni mensajes
 */
export function loQueLeDijeron(jsonl) {
  const trozos = []; let encargo = false;
  for (const l of String(jsonl).split('\n')) {
    const esUsuario = !encargo && l.includes('"type":"user"');
    if (!esUsuario && !l.includes('cross-session-message')) continue;
    let o; try { o = JSON.parse(l); } catch { continue; }
    if (o.type === 'user' && !encargo && !o.isMeta && !o.isSidechain && o.message) {
      const c = o.message.content;
      const txt = typeof c === 'string' ? c : Array.isArray(c) ? c.filter((x) => x && x.type === 'text').map((x) => x.text).join('\n') : '';
      if (txt.trim()) { trozos.push(txt); encargo = true; }
    } else if (o.type === 'attachment' && o.attachment && o.attachment.prompt !== undefined) {
      const txt = typeof o.attachment.prompt === 'string' ? o.attachment.prompt : JSON.stringify(o.attachment.prompt);
      if (txt.includes('cross-session-message')) trozos.push(txt);
    }
  }
  return trozos.length ? trozos.join('\n') : null;
}

/**
 * ¿Ese texto nombra el PR? Por su número escrito como PR (`#2209`, `pull/2209`) o por su rama entera. Un
 * `2209` a secas no vale: es también un número de ticket, una hora o un trozo de SHA.
 * @returns {boolean|undefined} `undefined` = no hay texto que mirar
 */
export function nombraElPR(texto, { numero, rama }) {
  if (typeof texto !== 'string') return undefined;
  return (!!rama && texto.includes(rama)) || new RegExp(`(?:#|pull/)${Number(numero)}(?!\\d)`).test(texto);
}

/**
 * @param {{sesiones:{id:string,nombre:string,estado:string,tempo?:string,detalle?:string,needs?:any,actualizado:number,creado?:number}[], filasPR:{numero:number,rama:string,causa:string}[]|null, ramasDe?:(s:object)=>string[]|undefined, dichoA?:(s:object)=>string|null|undefined, libro?:object|null, ilegibles?:object[], ahora:number}} e
 * `ramasDe`: las ramas que esa sesión ha empujado · `undefined` = no se pudo leer su transcript (y es lo que
 * responde si nadie la pasa: sin saber qué empujó cada una, esta sección no atribuye nada).
 * `dichoA`: lo que a esa sesión le han dicho (`loQueLeDijeron`) · `undefined` = no se pudo leer · `null` = nada.
 * `conProceso`: ¿esa sesión tiene proceso? `undefined` = no se pudo mirar (SCRUM-1606). Sin ella, un reinicio deja
 * su state.json en «working» y su PR rojo se callaba. Sólo se pregunta si hay un PR que atribuirle.
 * `libro`: el del cementerio; una bloqueada de hoy cuya pregunta está marcada `contestada` no se vuelve a acusar.
 */
export function seccionSesiones({ sesiones, filasPR, ramasDe = () => undefined, dichoA = () => undefined, conProceso = () => undefined, libro = null, ilegibles = [], ahora }) {
  if (!Array.isArray(sesiones)) return ciega('SESIONES', 'no se pudo leer la carpeta de trabajos');
  const hoy = sesiones.filter((s) => (ahora - s.actualizado) / 36e5 <= HORAS_DE_SESION);
  const alertas = [];
  let marcadas = 0;
  for (const s of hoy) {
    const min = Math.round((ahora - s.actualizado) / 60000);
    if (espera(s)) {
      const a = libro && libro[s.id];
      if (a && a.contestada && a.needs === preguntaDe(s)) { marcadas++; continue; }
      // Quien lee «working» en el panel no mira más: si el bloqueo no está en `state`, se dice dónde está.
      const disfraz = s.estado === 'blocked' ? '' : ` · ⚠️ su state dice «${s.estado}»: el bloqueo está en ${s.tempo === 'blocked' ? 'tempo' : 'needs'}`;
      // (SCRUM-1474) A una sesión que ya salió no se le contesta: se relanza su puesto. Si eso ya pasó, se dice
      // y se da la orden que lo apunta. El relevo NO la quita de aquí: la quita la marca.
      const r = relevosDe({ id: s.id, nombre: s.nombre, desde: s.actualizado }, sesiones);
      const relevo = r && r.length ? ` · su puesto ya tiene relevo (${r[0].nombre}, arrancó ${horaDe(r[0].creado)}): si la respuesta fue en su encargo, apúntalo → ${ordenDeMarcar(puestoDe(s.nombre))}` : '';
      alertas.push({ sesion: s.nombre, linea: `${s.nombre} (${s.id}) BLOQUEADA hace ${min} min · espera: ${String(s.needs || s.detalle || 'no lo dice').slice(0, 200)}${disfraz}${relevo}` });
    }
  }
  // DE QUIÉN ES UN PR. De quien EMPUJÓ su rama, leído de los `git push` de su transcript: la misma
  // regla del hook de cierre (SCRUM-1356), no una segunda. Lo que NO vale es `children` del state.json:
  // son los PR que la sesión CITA (medido el 1-oct: el #1681 sale en cuatro sesiones que no lo abrieron),
  // y con eso esta sección acusaba a quien sólo lo había mencionado.
  const empujo = new Map(); const sinLeer = []; const sinTurno = [];
  for (const s of hoy) {
    const ramas = ramasDe(s);
    // `null`: su registro no apunta a ningún transcript y no hay ninguno con su id. Es el lanzamiento que no
    // cuajó (medido el 1-oct: s3-1octb y s1-1octb, paradas pidiendo un permiso): sin un turno no hay `git push`.
    if (ramas === null) { sinTurno.push(s); continue; }
    if (!Array.isArray(ramas)) { sinLeer.push(s); continue; }
    for (const r of ramas) empujo.set(r, [...(empujo.get(r) || []), s]);
  }
  const sinDuena = []; const retomados = []; const sinMirar = [];
  for (const f of filasPR || []) {
    const malo = /^ROJO|SIN-CHECKS|CONFLICTO|DIRTY/.test(f.causa);
    const duenas = empujo.get(f.rama) || [];
    // Sin nadie que la empujara no se acusa a nadie: se dice que no se supo.
    if (duenas.length === 0) { if (malo) sinDuena.push(`#${f.numero}`); continue; }
    // Si una de las que la empujó sigue trabajando, alguien vuelve: el relevo no hereda la culpa de su antecesora.
    // «working» lo dice el registro; que lo sea, sólo su proceso (SCRUM-1606). La duda cuenta como viva, y se dice.
    const dicenWorking = duenas.filter((s) => s.estado === 'working');
    const vivas = dicenWorking.filter((s) => conProceso(s) !== false);
    if (vivas.length) {
      if (malo && !vivas.some((s) => conProceso(s) === true)) sinMirar.push(`#${f.numero}`);
      continue;
    }
    const quien = duenas.map((s) => `${s.nombre} (${s.id}, ${s.estado}${dicenWorking.includes(s) ? ' SIN PROCESO' : ''})`).join(' y ');
    // (SCRUM-1474) «Nadie vuelve» es falso si en ese puesto TRABAJA una sesión posterior. Pero que trabaje no
    // basta: tiene que saber que el PR es suyo, y eso sí se puede mirar, porque un PR tiene número y rama.
    // Medido el 6-oct-2026 con el #2209 sobre las 19 sesiones del día: lo nombra el encargo de UNA, su relevo.
    const enElPuesto = [];
    for (const d of duenas) {
      for (const r of relevosDe({ id: d.id, nombre: d.nombre, desde: Number.isFinite(d.creado) ? d.creado : d.actualizado }, sesiones) || []) {
        if (r.estado === 'working' && conProceso(r) !== false && !enElPuesto.includes(r)) enElPuesto.push(r);
      }
    }
    const sabe = enElPuesto.map((r) => ({ r, nombra: nombraElPR(dichoA(r), f) }));
    const avisado = sabe.find((x) => x.nombra === true);
    if (avisado) { retomados.push(`#${f.numero} → ${avisado.r.nombre}, arrancó ${horaDe(avisado.r.creado)}`); continue; }
    const relevo = sabe.length ? `${sabe.map((x) => `${x.r.nombre} (arrancó ${horaDe(x.r.creado)})`).join(' y ')}` : '';
    const vuelve = !sabe.length ? 'nadie vuelve'
      : sabe.some((x) => x.nombra === undefined) ? `en su puesto trabaja ${relevo} y NO PUDE LEER qué se le ha dicho: no sé si sabe que es suyo`
        : `en su puesto trabaja ${relevo}, pero ni su encargo ni ningún mensaje que haya recibido nombran el #${f.numero} ni su rama: nadie le ha dicho que es suyo`;
    const sigue = malo ? `sigue ${f.causa}: ${vuelve}`
      // Abierto y sin rojo: todavía no hay veredicto. Cerrar así no es entregar (A10), y si luego sale rojo nadie lo verá.
      : `sigue ABIERTO sin veredicto (${f.causa}): si sale rojo, ${vuelve}`;
    alertas.push({ sesion: duenas[0].nombre, linea: `${quien} ya NO trabaja y el PR #${f.numero}, cuya rama ${f.rama} EMPUJÓ, ${sigue}` });
  }
  const cuenta = {};
  for (const s of hoy) cuenta[s.estado] = (cuenta[s.estado] || 0) + 1;
  const leidas = hoy.length - sinLeer.length - sinTurno.length;
  const poblacion = `${sesiones.length} trabajos con state.json · ${hoy.length} con actividad en ${HORAS_DE_SESION} h (${Object.entries(cuenta).map(([k, v]) => `${v} ${k}`).join(', ') || 'ninguno'}) · leído del REGISTRO, no del panel`
    + (filasPR ? ` · un PR es de quien EMPUJÓ su rama (\`git push\` en el transcript de ${leidas} sesión(es)), no de quien lo cita${sinTurno.length ? ` · ${sinTurno.length} sin transcript porque no llegaron a escribir un turno (${sinTurno.map((s) => s.nombre).join(', ')})` : ''}${sinDuena.length ? ` · ${sinDuena.length} PR con problema y NO SUPE DE QUIÉN SON (${sinDuena.join(', ')}): ninguna sesión leída de ${HORAS_DE_SESION} h empujó su rama, o lo hizo sin nombrarla — no acuso a nadie` : ''}` : ' · ⚠️ sin la sección PR no se pudo cruzar con sus PR')
    + (retomados.length ? ` · ${retomados.length} PR de una sesión que ya no trabaja lo lleva el relevo de su puesto, que TRABAJA y a quien se le ha nombrado (${retomados.join(' · ')}): eso dice que lo sabe, no que lo vaya a arreglar` : '')
    + (sinMirar.length ? ` · ⚠️ ${sinMirar.length} PR con problema cuya sesión dice «working» y NO PUDE MIRAR si tiene proceso (${sinMirar.join(', ')}): puede que no vuelva nadie` : '')
    + (marcadas ? ` · ${marcadas} bloqueada(s) de hoy con su pregunta marcada «contestada» (no se repiten aquí; siguen en el libro)` : '')
    + (ilegibles.length ? ` · ⚠️ ${ilegibles.length} state.json ILEGIBLES, que pueden ser de hoy (ver CEMENTERIO)` : '');
  // Una sesión cuyo transcript no se deja leer NO es una sesión que no empujó nada.
  // (Sin ningún PR abierto que cruzar no hay nada que atribuir, y no leerlo no esconde nada.)
  if (filasPR && filasPR.length && sinLeer.length) {
    return { nombre: 'SESIONES', pudo: false, alertas, poblacion: null, motivo: `no encontré o no pude leer el transcript de ${sinLeer.length} sesión(es) (${sinLeer.slice(0, 8).map((s) => `${s.nombre} (${s.id})`).join(', ')}): NO SÉ qué ramas empujaron, así que puede haber un PR suyo sin nadie detrás. Debajo va SOLO lo que sí pude leer: ${poblacion}` };
  }
  return { nombre: 'SESIONES', pudo: true, alertas, poblacion };
}

// ───────────────────────────── 6 · CEMENTERIO ─────────────────────────────

const edadDe = (ms) => (ms < 48 * 36e5 ? `${Math.round(ms / 36e5)} h` : `${(ms / (24 * 36e5)).toFixed(1)} días`);

/** Estados en los que una sesión ya no va a contestarse sola. `working`/`done` = siguió: alguien le contestó. */
const MUERTA = /^(stopped|failed)$/;

/**
 * EL LIBRO. El registro pierde la pregunta cuando alguien PARA la sesión (medido el 1-oct: 0 de 227
 * trabajos en done/failed/stopped conservan `needs`). Así que cada pasada copia aquí las preguntas que ve, y
 * una pregunta apuntada solo sale del libro si la sesión SIGUIÓ trabajando (se le contestó) o si
 * alguien la marca con `contestada`. Que la maten no la saca.
 * @param {Record<string,{nombre:string,needs:string,desde:number,contestada?:{cuando:number,donde:string}}>} libro
 */
export function actualizarLibro(libro, sesiones) {
  const nuevo = { ...libro };
  for (const s of sesiones) {
    const q = preguntaDe(s);
    if (espera(s) && q) {
      // Otra pregunta de la misma sesión es otra pregunta: la respuesta apuntada era de la anterior.
      if (!nuevo[s.id] || nuevo[s.id].needs !== q) nuevo[s.id] = { nombre: s.nombre, needs: q, desde: s.actualizado };
    } else if (nuevo[s.id] && !espera(s) && !MUERTA.test(s.estado)) {
      delete nuevo[s.id];
    }
  }
  return nuevo;
}

/**
 * @param {{sesiones:object[], ilegibles?:{id:string,motivo:string}[], sinEstado?:string[], libro:object|null|undefined, libroGuardado?:boolean, ahora:number}} e
 * `libro`: `undefined` si existe y no se pudo leer · `null` si todavía no existe (no es un fallo).
 */
/** (SCRUM-1474) La frase del límite: va escrita en la salida siempre que haya una RELEVADA. */
export const LIMITE_DE_RELEVADA = 'RELEVADA = el puesto siguió con otra sesión; NO dice que la pregunta se contestara';

/**
 * (SCRUM-1474) Todas las preguntas que se ven, las del registro y las que sólo conserva el libro, cada una
 * en su cubo. El cubo NO decide el aviso: lo decide la marca.
 *   MARCADA           → alguien apuntó dónde está la respuesta (`contestada`). Sigue en el libro.
 *   SIN RELEVO        → ninguna sesión posterior de su puesto: la pregunta está en el aire y no hay nadie.
 *   RELEVADA          → el puesto siguió con otra sesión. No dice que se contestara (ver `relevosDe`).
 *   NO SE PUEDE SABER → el nombre no dice el puesto, o la pregunta no tiene fecha.
 * @returns {{id:string,nombre:string,desde:number,q:string,deHoy:boolean,marcada:object|null,nota:string,relevos:object[]|null,cubo:string}[]} de la más vieja a la más nueva
 */
export function preguntasDelLibro({ sesiones, libro, ahora }) {
  const apuntado = libro || {};
  const filas = [];
  const enRegistro = new Map(sesiones.map((s) => [s.id, s]));
  for (const s of sesiones) {
    if (!espera(s)) continue;
    const q = preguntaDe(s);
    const a = apuntado[s.id];
    filas.push({ id: s.id, nombre: s.nombre, desde: s.actualizado, q, deHoy: (ahora - s.actualizado) / 36e5 <= HORAS_DE_SESION, marcada: a && a.contestada && a.needs === q ? a.contestada : null, nota: '' });
  }
  // Lo que el registro ya no enseña y el libro sí: la sesión fue parada (o borrada) con la pregunta dentro.
  for (const [id, a] of Object.entries(apuntado)) {
    const s = enRegistro.get(id);
    if (s && espera(s)) continue;
    filas.push({ id, nombre: a.nombre, desde: a.desde, q: a.needs, deHoy: false, marcada: a.contestada || null, nota: s ? `el registro ya la da por «${s.estado}» y ha BORRADO la pregunta` : 'su carpeta ya no existe' });
  }
  for (const f of filas) {
    f.relevos = relevosDe(f, sesiones);
    f.cubo = f.marcada ? 'MARCADA' : f.relevos === null ? 'NO SE PUEDE SABER' : f.relevos.length ? 'RELEVADA' : 'SIN RELEVO';
  }
  return filas.sort((x, y) => x.desde - y.desde);
}

export function seccionCementerio({ sesiones, ilegibles = [], sinEstado = [], libro, libroGuardado = true, ahora }) {
  if (!Array.isArray(sesiones)) return ciega('CEMENTERIO', 'no se pudo leer la carpeta de trabajos');
  const todas = preguntasDelLibro({ sesiones, libro, ahora });
  const deHoy = todas.filter((f) => f.deHoy).length;
  const viejas = todas.filter((f) => !f.deHoy);
  const contestadas = viejas.filter((f) => f.marcada).length;
  const linea = (f) => `${f.nombre} (${f.id}) · hace ${edadDe(ahora - f.desde)} · espera: ${f.q || 'NO LO DICE (bloqueada sin `needs`)'}${f.nota ? ` · ⚠️ ${f.nota}: sale del libro` : ''}`;
  const alertas = [];
  // Una por una, las que no tienen a nadie detrás y las que no se pueden colocar: son pocas y son las que más urgen.
  const sinRelevo = viejas.filter((f) => f.cubo === 'SIN RELEVO');
  for (const f of sinRelevo) alertas.push({ sesion: f.nombre, desde: f.desde, linea: linea(f) });
  const noSeSabe = viejas.filter((f) => f.cubo === 'NO SE PUEDE SABER');
  for (const f of noSeSabe) alertas.push({ sesion: f.nombre, desde: f.desde, linea: `${linea(f)} · NO SE PUEDE SABER si su puesto siguió: ${puestoDe(f.nombre) === null ? 'su nombre no dice de qué puesto es' : 'la pregunta no tiene fecha'}` });
  alertas.sort((x, y) => x.desde - y.desde);
  // (SCRUM-1474) Las RELEVADAS sin marcar, PLEGADAS: un renglón por puesto, con la orden que las marca y la
  // que las enseña enteras. Siguen siendo aviso (el relevo no contesta nada): lo que cambia es que caben.
  // El 6-oct-2026 eran 25 renglones y la sección se saltaba entera.
  const relevadas = viejas.filter((f) => f.cubo === 'RELEVADA');
  const porPuesto = new Map();
  for (const f of relevadas) { const p = puestoDe(f.nombre); porPuesto.set(p, [...(porPuesto.get(p) || []), f]); }
  for (const [p, fs_] of [...porPuesto.entries()].sort((x, y) => ordenDePuestos(x[0], y[0]))) {
    const nueva = fs_[fs_.length - 1];
    const edades = fs_.length === 1 ? `de hace ${edadDe(ahora - nueva.desde)}` : `la más vieja de hace ${edadDe(ahora - fs_[0].desde)}, la más nueva de hace ${edadDe(ahora - nueva.desde)}`;
    const e = etiquetaDePuesto(p);
    alertas.push({ sesion: e, desde: fs_[0].desde, puesto: p, linea: `${e} · ${fs_.length} pregunta(s) RELEVADA(S) y SIN MARCAR (${edades}) · la más nueva es de ${nueva.nombre} y su puesto siguió con ${nueva.relevos[0].nombre} (${horaDe(nueva.relevos[0].creado)}) · si ya están despachadas → ${ordenDeMarcar(p)} · para leerlas enteras → node scripts/equipo/latido.mjs preguntas ${e}` });
  }
  const sinContestar = sinRelevo.length + noSeSabe.length + relevadas.length;
  const poblacion = `${sesiones.length} trabajos leídos · ${sinContestar} pregunta(s) sin contestar (de más de ${HORAS_DE_SESION} h, o de una sesión ya parada): ${sinRelevo.length} SIN RELEVO · ${relevadas.length} RELEVADA(S) sin marcar, plegadas en ${porPuesto.size} puesto(s) · ${noSeSabe.length} que NO SE PUEDE SABER · ${deHoy} de hoy (están en SESIONES) · ${contestadas} marcada(s) como contestadas (siguen en el libro)${relevadas.length ? ` · ${LIMITE_DE_RELEVADA}: el aviso sólo lo quita la marca` : ''}${sinEstado.length ? ` · ${sinEstado.length} carpeta(s) de trabajo SIN state.json (${sinEstado.slice(0, 5).join(', ')}): lanzadas y sin registro` : ''}${libroGuardado ? '' : ' · ⚠️ NO pude guardar el libro: si paran una sesión bloqueada, su pregunta se pierde'}`;
  const ciegos = [];
  if (ilegibles.length) ciegos.push(`${ilegibles.length} state.json que NO se dejan leer (${ilegibles.slice(0, 5).map((i) => `${i.id}: ${i.motivo}`).join(' · ')})`);
  if (libro === undefined) ciegos.push('el libro de preguntas existe y no se deja leer (las contestadas y las de sesiones ya paradas NO están contadas)');
  if (ciegos.length) return { nombre: 'CEMENTERIO', pudo: false, motivo: `${ciegos.join(' · ')}. Debajo va SOLO lo que sí pude leer: ${poblacion}`, alertas, poblacion: null };
  return { nombre: 'CEMENTERIO', pudo: true, alertas, poblacion };
}

/**
 * @param {{sesiones:object[], mtimeDelTraspaso:(puesto:number)=>number|null|undefined, ahora:number}} e
 * `mtimeDelTraspaso` devuelve `undefined` si no pudo mirar, `null` si el fichero no existe.
 */
export function seccionTraspasos({ sesiones, mtimeDelTraspaso, ahora }) {
  if (!Array.isArray(sesiones)) return ciega('TRASPASO', 'no se pudo leer la carpeta de trabajos');
  const cerradas = sesiones.filter((s) => (ahora - s.actualizado) / 36e5 <= HORAS_DE_SESION && s.estado !== 'working' && s.estado !== 'blocked');
  const alertas = [];
  let sinPuesto = 0; let otroEquipo = 0;
  for (const s of cerradas) {
    const puesto = puestoDe(s.nombre);
    if (puesto === null) { sinPuesto++; continue; }
    // (SCRUM-1815) Un puesto J tiene su traspaso en la máquina de Javier: aquí no se puede medir.
    if (typeof puesto !== 'number') { otroEquipo++; continue; }
    const m = mtimeDelTraspaso(puesto);
    if (m === undefined) return ciega('TRASPASO', `no se pudo mirar el traspaso del puesto ${puesto}`);
    if (m === null) alertas.push({ sesion: s.nombre, linea: `${s.nombre} cerró (${s.estado}) y project_s${puesto}_traspaso.md NO EXISTE` });
    // El fichero se REUTILIZA entre relevos: que exista no dice nada. Tiene que ser posterior al arranque de ESTA sesión.
    else if (Number.isFinite(s.creado) && m < s.creado) {
      alertas.push({ sesion: s.nombre, linea: `${s.nombre} cerró (${s.estado}) y su traspaso es ANTERIOR a su arranque (${new Date(m).toISOString().slice(0, 16)}Z < ${new Date(s.creado).toISOString().slice(0, 16)}Z): es el de la sesión anterior` });
    }
  }
  return {
    nombre: 'TRASPASO', pudo: true, alertas,
    poblacion: `${cerradas.length} sesiones que ya no trabajan en ${HORAS_DE_SESION} h${sinPuesto ? ` · ${sinPuesto} sin puesto reconocible en el nombre (NO medidas)` : ''}${otroEquipo ? ` · ${otroEquipo} del equipo de Javier (su traspaso vive en su máquina; NO medidas)` : ''}`,
  };
}

// ───────────────────────────── 7 · CONTEXTO ─────────────────────────────

const enK = (n) => `${Math.round(n / 1000)}k`;

/**
 * La ocupación de ventana de cada sesión que sigue viva, leída de SU jsonl (SCRUM-1282).
 * @param {{sesiones:object[], contextoDe:(s:object)=>{tokens:number,cuando?:string}|null|undefined, sueltas?:{nombre:string,ctx:{tokens:number,cuando?:string}|null}[], ahora:number, umbral?:number}} e
 * `contextoDe`: `undefined` = no encontré o no pude leer su jsonl · `null` = lo leí y no trae ni un turno con uso.
 * `sueltas`: transcripts recientes que no son de ningún trabajo de fondo (el orquestador es uno).
 *
 * La A19 tiene DOS números y dos conductas (SCRUM-1484). Por encima de `umbral`, el relevo es AL TERMINAR la
 * entrega; por encima de `umbralAMitad`, YA, en el primer punto seguro. Hasta el 6-oct-2026 esta sección conocía
 * sólo el primero y a una sesión por encima del segundo le decía «al terminar», lo contrario de la norma.
 */
export function seccionContexto({ sesiones, contextoDe, sueltas = [], ahora, umbral = UMBRAL_CONTEXTO, umbralAMitad = UMBRAL_CONTEXTO_A_MITAD }) {
  if (!Array.isArray(sesiones)) return ciega('CONTEXTO', 'no se pudo leer la carpeta de trabajos');
  // Con los dos números al revés o iguales no hay tramo «al terminar»: cualquier frase que saliera sería inventada.
  if (!(umbralAMitad > umbral)) return ciega('CONTEXTO', `el umbral de «a mitad de entrega» (${umbralAMitad}) no es mayor que el de «al entregar» (${umbral}): no sé qué frase le toca a cada sesión`);
  const vivas = sesiones.filter((s) => !ESTADOS_TERMINALES.includes(s.estado) && (ahora - s.actualizado) / 36e5 <= HORAS_DE_SESION);
  const filas = []; const sinLeer = []; const sinUso = [];
  for (const s of vivas) {
    const c = contextoDe(s);
    if (c === undefined) sinLeer.push(`${s.nombre} (${s.id})`);
    else if (c === null) sinUso.push(`${s.nombre} (${s.id})`);
    else filas.push({ nombre: `${s.nombre} (${s.id})`, ...c });
  }
  for (const x of sueltas) { if (x.ctx) filas.push({ nombre: x.nombre, ...x.ctx }); else sinUso.push(x.nombre); }
  filas.sort((a, b) => b.tokens - a.tokens);
  const hace = (f) => (Number.isFinite(Date.parse(f.cuando)) ? ` · último turno hace ${Math.round((ahora - Date.parse(f.cuando)) / 60000)} min` : '');
  const alertas = filas.filter((f) => f.tokens > umbral)
    .map((f) => ({
      sesion: f.nombre,
      // La frase es la de `sesion.mjs`, la misma que da `contexto N` (SCRUM-1484b): aquí no se escribe otra.
      linea: `${f.nombre} · ${enK(f.tokens)} de ventana, ${fraseDeRelevo({ tokens: f.tokens, umbral, umbralAMitad })}${hace(f)}`,
    }));
  const poblacion = `${vivas.length} sesiones vivas en ${HORAS_DE_SESION} h + ${sueltas.length} transcript(s) reciente(s) sin trabajo de fondo · ${filas.length} leídas: ${filas.map((f) => `${f.nombre.split(' (')[0] || f.nombre} ${enK(f.tokens)}`).join(' · ') || 'ninguna'}${sinUso.length ? ` · ${sinUso.length} sin ningún turno con uso todavía (${sinUso.join(', ')})` : ''} · es la ventana del ÚLTIMO turno (entrada + caché), no lo gastado: al compactar BAJA`;
  // Una sesión viva cuyo jsonl no aparece NO ocupa cero: no se sabe cuánto ocupa.
  if (sinLeer.length) return { nombre: 'CONTEXTO', pudo: false, motivo: `no encontré o no pude leer el jsonl de ${sinLeer.length} sesión(es) viva(s): ${sinLeer.join(', ')}. Debajo va SOLO lo que sí pude leer: ${poblacion}`, alertas, poblacion: null };
  return { nombre: 'CONTEXTO', pudo: true, alertas, poblacion };
}

// ───────────────────────────── 4 · MAIN ─────────────────────────────

/**
 * SCRUM-1385 · de las corridas del workflow a lo que `seccionMain` recorre. SÓLO las de `main` por `push`.
 *
 * Antes se recorría `commits?sha=main` mirando los check-runs de cada commit. Esa lista trae todos los
 * commits ALCANZABLES desde main, también los de las ramas ya mergeadas, y la punta de un PR lleva el
 * verde de SU PR. Medido el 1-oct-2026: la sección dio «último verde de main: 4048a415», que es la punta
 * de la rama de #2093; sus seis check-suites son de esa rama y ninguna de main. «CI prueba el MERGE, no
 * la rama» (A10), y ese verde era de la rama.
 *
 * Una corrida CANCELADA no se abre: no tiene veredicto y casi siempre ni arrancó. Medido el mismo día:
 * 21 de las últimas 30 de main, con 0 jobs la que se miró. No es que `cancel-in-progress: false` falle:
 * GitHub guarda UNA sola corrida pendiente por grupo de concurrencia y la sustituye al llegar otro merge.
 *
 * @param {object[]|undefined} corridas  `workflow_runs` de la API, del más NUEVO al más viejo.
 * @param {(c:object)=>object[]|undefined} jobsDe  los jobs de una corrida · `undefined` = no se pudo leer.
 * @returns {{sha:string, checkRuns:object[]|undefined, cancelada:boolean}[]|undefined}
 */
export function commitsDeCorridas(corridas, jobsDe, obligatorio = OBLIGATORIO_POR_DEFECTO) {
  if (!Array.isArray(corridas)) return undefined;
  const commits = [];
  for (const c of corridas) {
    if (!c || c.event !== 'push' || c.head_branch !== 'main' || typeof c.head_sha !== 'string') continue;
    const cancelada = c.status === 'completed' && c.conclusion === 'cancelled';
    const checkRuns = cancelada ? [] : jobsDe(c);
    commits.push({ sha: c.head_sha, checkRuns, cancelada });
    // (SCRUM-1684) Se para en el primer VERDE, no en el primer veredicto: con main en rojo, la alarma de
    // `alarmaSinVerde` necesita la edad del último verde, que está DETRÁS de los rojos. Cuesta una lectura
    // de jobs más por cada rojo seguido (≤ COMMITS_DE_MAIN); `seccionMain` sigue parándose en el primero.
    if (Array.isArray(checkRuns) && checkRuns.some((r) => String(r.name || '').startsWith(obligatorio) && r.status === 'completed' && r.conclusion === 'success')) break;
  }
  return commits;
}

/** (SCRUM-1684) Sin un verde del obligatorio sobre main en más de esto, el latido da la alarma. Decisión del orquestador, 10-nov-2026. */
export const HORAS_SIN_VERDE_DE_MAIN = 48;
const ALARMA_SIN_VERDE = `ALARMA · main sin verde del obligatorio en más de ${HORAS_SIN_VERDE_DE_MAIN} h`;

const jobObligatorio = (c, obligatorio) => c.checkRuns.filter((r) => String(r.name || '').startsWith(obligatorio))
  .sort((a, b) => String(b.started_at || '').localeCompare(String(a.started_at || '')))[0];

/**
 * SCRUM-1684 · ¿cuánto hace del último VERDE del job obligatorio sobre main? Main estuvo 7 días congelada sin
 * que nada avisara. Reusa la lectura de la §4 (`commitsDeCorridas`), sin una segunda consulta.
 *
 * La edad es la del CIERRE del job obligatorio (`completed_at`): desde entonces es lo último que se sabe de main
 * en verde. El verde es el del JOB, no la conclusión de la corrida (un job informativo la pone en rojo).
 *
 * Tres casos, y cada uno lo DICE (letra del orquestador, SCRUM-1684):
 *  ① hubo corridas y están en rojo → nombra el PRIMER rojo (el más viejo de los que van detrás del verde);
 *  ② no hubo ninguna corrida → o las que hubo no terminaron (canceladas o en curso: «hubo N y ninguna
 *     terminó», decidido por el orquestador el 10-nov), o directamente no hubo ninguna;
 *  ③ no pude leer → la lista no llegó, los jobs de una corrida no se dejaron leer, o la página vino LLENA
 *     sin un verde dentro: entonces NO SÉ de cuándo es el último verde, y eso NUNCA se lee como ②.
 *
 * @param {{commits:object[]|undefined, obligatorio?:string, ahora:number, leidasTodas:boolean}} e
 *   `leidasTodas`: la API devolvió menos corridas que las pedidas (no hay más detrás). Sin un `true`
 *   explícito, el historial se da por cortado.
 * @returns {{caso:0|1|2|3, linea:string}}  `caso 0` = hay un verde de menos de HORAS_SIN_VERDE_DE_MAIN.
 */
export function alarmaSinVerde({ commits, obligatorio = OBLIGATORIO_POR_DEFECTO, ahora, leidasTodas }) {
  const H = HORAS_SIN_VERDE_DE_MAIN;
  const no = (por) => ({ caso: 3, linea: `${ALARMA_SIN_VERDE}? · caso ③ NO PUDE LEER: ${por}. NO SÉ de cuándo es el último verde; esto NO es «no hubo corridas»` });
  if (!Number.isFinite(ahora)) return no('no sé qué hora es');
  if (!Array.isArray(commits)) return no('la lista de corridas del CI sobre main (push) no llegó');
  const rojos = []; let sinTerminar = 0;
  const detras = () => `${rojos.length ? `${rojos.length} en ROJO, el PRIMER rojo: ${rojos[rojos.length - 1]}` : ''}${rojos.length && sinTerminar ? ' · ' : ''}${sinTerminar ? `${sinTerminar} sin terminar (canceladas o en curso)` : ''}`;
  for (const c of commits) {
    const sha = String(c.sha || '?').slice(0, 8);
    if (!Array.isArray(c.checkRuns)) return no(`los jobs de la corrida de ${sha} no se dejaron leer, y el último verde puede ser ése o estar detrás`);
    const job = jobObligatorio(c, obligatorio);
    const v = job && job.status === 'completed' ? job.conclusion : null;
    if (v === 'success') {
      const t = Date.parse(job.completed_at);
      if (!Number.isFinite(t)) return no(`el último verde (${sha}) no trae la hora de cierre del job: no sé su edad`);
      const h = (ahora - t) / 36e5;
      const edad = `${h >= 48 ? `${(h / 24).toFixed(1)} días (${Math.floor(h)} h)` : `${h.toFixed(1)} h`}`;
      const verde = `el último verde es ${sha} (${String(job.completed_at).slice(0, 16)}Z, hace ${edad})`;
      if (h < H) return { caso: 0, linea: `${verde}, dentro de las ${H} h` };
      if (rojos.length) return { caso: 1, linea: `${ALARMA_SIN_VERDE} · caso ① EN ROJO: ${verde}; detrás: ${detras()}` };
      if (sinTerminar) return { caso: 2, linea: `${ALARMA_SIN_VERDE} · caso ② SIN CORRIDAS QUE TERMINEN: ${verde}; detrás hubo ${sinTerminar} y NINGUNA terminó (canceladas o en curso)` };
      return { caso: 2, linea: `${ALARMA_SIN_VERDE} · caso ② SIN CORRIDAS: ${verde} y desde entonces no hubo NINGUNA corrida sobre main (main parada o el equipo parado)` };
    }
    if (v === 'failure') rojos.push(sha); else sinTerminar++;
  }
  // Ningún verde en lo leído.
  if (leidasTodas !== true) return no(`en las ${commits.length} corridas leídas (la página vino LLENA, per_page=${COMMITS_DE_MAIN}) no hay ningún verde${commits.length ? ` (${detras()})` : ''}, y el último puede estar detrás`);
  if (rojos.length) return { caso: 1, linea: `${ALARMA_SIN_VERDE} · caso ① EN ROJO: no hay NINGÚN verde en todo el historial leído (${commits.length} corridas, la API no tiene más); ${detras()}` };
  if (commits.length) return { caso: 2, linea: `${ALARMA_SIN_VERDE} · caso ② SIN CORRIDAS QUE TERMINEN: hubo ${commits.length} corridas sobre main y NINGUNA terminó (canceladas o en curso), sin ningún verde detrás` };
  return { caso: 2, linea: `${ALARMA_SIN_VERDE} · caso ② SIN CORRIDAS: la API no tiene NINGUNA corrida del CI sobre main por push` };
}

/**
 * (SCRUM-1459) Cuánto hace del último commit de main, para la línea de MAIN. Medido el 6-oct-2026: tras
 * 88 h sin un merge la línea decía «último con el obligatorio VERDE: …» igual que un martes cualquiera.
 * Sólo lo DICE: el aviso de parón es de `vigia-atascados` (S0), y dos umbrales para lo mismo divergen.
 * @param {{sha?:string, fecha?:string}} ultimo  @returns {string|null} `null` = la fecha no se deja leer.
 */
export function edadDelUltimoMerge(ultimo, ahora) {
  const t = Date.parse(ultimo && ultimo.fecha);
  if (!Number.isFinite(t) || !Number.isFinite(ahora)) return null;
  const h = (ahora - t) / 3600000;
  const cuanto = h >= 48 ? `${(h / 24).toFixed(1)} días (${Math.round(h)} h)` : h >= 1 ? `${h.toFixed(1)} h` : `${Math.max(0, Math.round(h * 60))} min`;
  return `main no recibe un commit desde hace ${cuanto} (${String(ultimo.sha || '?').slice(0, 8)}, ${String(ultimo.fecha).slice(0, 16)}Z)`;
}

/**
 * @param {{commits:{sha:string, checkRuns:object[]|undefined, cancelada?:boolean}[], obligatorio?:string, ultimoMerge?:{sha:string,fecha:string}|null, ahora?:number}} e
 *   commits de main, del más NUEVO al más viejo · `ultimoMerge`: `undefined` = no se pregunta · `null` = se preguntó y no se pudo leer.
 */
export function seccionMain({ commits, obligatorio = OBLIGATORIO_POR_DEFECTO, ultimoMerge, ahora, leidasTodas }) {
  // (SCRUM-1684) `leidasTodas`: `undefined` = no se pregunta por la alarma de 48 h · `true`/`false` = se juzga.
  // ③ sale CIEGA (salida 2) con lo que sí se leyó; ① y ② salen como aviso, delante de los demás.
  if (leidasTodas !== undefined) {
    const a = alarmaSinVerde({ commits, obligatorio, ahora, leidasTodas });
    if (a.caso === 2 && Array.isArray(commits) && commits.length === 0) {
      return { nombre: 'MAIN', pudo: true, alertas: [{ linea: a.linea }], poblacion: `0 ${POBLACION_DE_MAIN} (la API no tiene ninguna)` };
    }
    const s = seccionMain({ commits, obligatorio, ultimoMerge, ahora });
    if (a.caso === 3) return { nombre: 'MAIN', pudo: false, motivo: s.pudo ? `${a.linea} · lo que SÍ se leyó: ${s.poblacion}` : `${a.linea} · Y ADEMÁS: ${s.motivo}`, alertas: s.alertas, poblacion: null };
    if (a.caso === 0) return s.pudo ? { ...s, poblacion: `${s.poblacion} · ${a.linea}` } : s;
    return { ...s, alertas: [{ linea: a.linea }, ...s.alertas] };
  }
  if (!Array.isArray(commits) || commits.length === 0) return ciega('MAIN', 'no llegaron corridas del CI sobre main (push)');
  if (ultimoMerge !== undefined) {
    const edad = edadDelUltimoMerge(ultimoMerge, ahora);
    if (edad === null) return ciega('MAIN', 'no se pudo leer la fecha del último commit de main: no sé cuánto lleva parado');
    const s = seccionMain({ commits, obligatorio });
    return s.pudo ? { ...s, poblacion: `${edad} · ${s.poblacion}` } : s;
  }
  let detras = 0; let canceladas = 0;
  const alertas = [];
  // Cuántos de los que no tienen veredicto es porque su corrida se canceló: no es lo mismo que «aún corre».
  const sinVeredicto = () => `${detras} commit(s) más nuevos sin veredicto${canceladas ? ` (${canceladas} con su corrida CANCELADA: no se comprobaron ni se van a comprobar)` : ''}`;
  for (const c of commits) {
    if (!Array.isArray(c.checkRuns)) return ciega('MAIN', `no se pudieron leer los checks de ${c.sha.slice(0, 8)}`);
    const run = c.checkRuns.filter((r) => String(r.name || '').startsWith(obligatorio))
      .sort((a, b) => String(b.started_at || '').localeCompare(String(a.started_at || '')))[0];
    const veredicto = run && run.status === 'completed' ? run.conclusion : null;
    if (veredicto === 'success') {
      return {
        nombre: 'MAIN', pudo: true, alertas,
        poblacion: `${commits.length} ${POBLACION_DE_MAIN} · último con el obligatorio VERDE: ${c.sha.slice(0, 8)} · ${sinVeredicto()}`,
      };
    }
    if (veredicto === 'failure') {
      alertas.push({ linea: `main ${c.sha.slice(0, 8)} tiene el obligatorio en ROJO (${sinVeredicto()})` });
      return { nombre: 'MAIN', pudo: true, alertas, poblacion: `${commits.length} ${POBLACION_DE_MAIN}` };
    }
    detras++;
    if (c.cancelada) canceladas++;
  }
  alertas.push({ linea: `ninguno de los últimos ${commits.length} commits de main tiene veredicto del obligatorio${canceladas ? ` (${canceladas} con su corrida CANCELADA)` : ''}` });
  return { nombre: 'MAIN', pudo: true, alertas, poblacion: `${commits.length} ${POBLACION_DE_MAIN}, NINGUNO con veredicto` };
}

// ───────────────────────────── 5 · DESPLIEGUE ─────────────────────────────

/** `{"version":"<sha de 40>"}` de yaqu.app/version → el sha; cualquier otra cosa → undefined (no se adivina). */
export function shaDeVersion(texto) {
  const v = intentar(() => JSON.parse(String(texto || '')).version);
  return typeof v === 'string' && /^[0-9a-f]{40}$/.test(v) ? v : undefined;
}

/** Lo que SIRVE producción contra la punta de main, dicho de forma que «no lo sé» no se lea como «al día». */
function distanciaDeProd(servido) {
  if (!servido || !servido.sha) return 'NO PUDE LEER qué sirve producción (yaqu.app/version): NO SÉ cuántos commits va por detrás de main';
  const s = servido.sha.slice(0, 8);
  if (!Number.isFinite(servido.detras)) return `producción sirve ${s} y NO SUPE contar cuántos commits va por detrás de main`;
  return servido.detras === 0 ? `producción sirve ${s}, que ES la punta de main (0 commits por detrás)` : `producción sirve ${s}: ${servido.detras} commit(s) POR DETRÁS de main`;
}

/**
 * @param {{despliegues:{sha:string, creado:string, estados:string[]|undefined}[], servido?:{sha:string, detras?:number}, ahora:number}} e
 * `estados` del más NUEVO al más viejo. `servido`: el sha de yaqu.app/version y cuántos commits tiene main por delante de él;
 * `undefined` = no se pudo leer · `detras` sin número = se leyó el sha y no se pudo comparar con main.
 */
export function seccionDespliegue({ despliegues, servido, ahora }) {
  if (!Array.isArray(despliegues) || despliegues.length === 0) return ciega('DESPLIEGUE', 'la API no devolvió despliegues');
  const alertas = [];
  for (const d of despliegues) {
    if (!Array.isArray(d.estados)) return ciega('DESPLIEGUE', `no se pudieron leer los estados de ${d.sha.slice(0, 8)}`);
    const min = (ahora - Date.parse(d.creado)) / 60000;
    if (d.estados[0] === 'in_progress' && !d.estados.includes('success') && min > MINUTOS_DE_DESPLIEGUE) {
      alertas.push({ linea: `despliegue de ${d.sha.slice(0, 8)} lleva ${Math.round(min)} min en in_progress (umbral ${MINUTOS_DE_DESPLIEGUE}): ATASCADO, no en cola` });
    }
  }
  const u = despliegues[0];
  // SCRUM-1368 · sólo el MÁS NUEVO: un fallo viejo con un despliegue bueno detrás ya está superado.
  // Medido el 1-oct: 36071b72 falló a los 28 s y esta sección salió en verde con «→ failure» dentro.
  if (/^(failure|error)$/.test(u.estados[0] || '')) {
    alertas.unshift({ linea: `el ÚLTIMO despliegue (${u.sha.slice(0, 8)}) terminó en ${u.estados[0]}: main NO está desplegado · ${distanciaDeProd(servido)}` });
  }
  return {
    nombre: 'DESPLIEGUE', pudo: true, alertas,
    poblacion: `${despliegues.length} despliegues mirados · el último: ${u.sha.slice(0, 8)} → ${u.estados[0] || 'sin estado'} (lo que Railway le dice a GitHub) · ${distanciaDeProd(servido)} (leído de yaqu.app/version)`,
  };
}

// ───────────────────────────── 8 · EXPERIMENTOS ─────────────────────────────

/** Prefijo de las ramas de experimento: no empiezan por `scrum-`, así que el bot no les abre PR y nada las vigila. */
export const PREFIJO_DE_EXPERIMENTO = 'exp-';

/** ¿Está `id` en `texto` como número ENTERO? Una subcadena de otro número más largo no es una cita. */
export function citaElRun(texto, id) {
  return new RegExp(`(^|[^0-9])${String(id).replace(/[^0-9]/g, '')}([^0-9]|$)`).test(String(texto || ''));
}

/**
 * Un experimento es un run de una rama `exp-*`. Su resultado está LEÍDO cuando alguien lo escribió donde
 * no caduca: un fichero de `docs/master/` en main que cite el id del run.
 *
 * @param {{
 *   ramas: string[]|undefined,
 *   runsDe: (rama:string)=>{total:number, runs:{id:number|string, status:string, created_at?:string}[]}|undefined,
 *   artefactosDe: (id:number|string)=>{total:number, artefactos:{expired:boolean, expires_at:string}[]}|undefined,
 *   citadoEnMain: (id:number|string)=>boolean|undefined,
 *   ahora: number,
 * }} e — todo `undefined` es «no se pudo leer», y nunca se toma por «no hay».
 */
export function seccionExperimentos({ ramas, runsDe, artefactosDe, citadoEnMain, ahora }) {
  const N = 'EXPERIMENTOS';
  if (!Array.isArray(ramas)) return ciega(N, `no se pudieron listar las ramas \`${PREFIJO_DE_EXPERIMENTO}*\` del remoto`);
  let terminados = 0; let citados = 0; let corriendo = 0; let sinArtefactos = 0;
  const hallados = []; const sinRuns = [];
  for (const rama of ramas) {
    const r = runsDe(rama);
    if (!r || !Array.isArray(r.runs)) return ciega(N, `no se pudieron leer los runs de ${rama}`);
    if (!Number.isFinite(r.total) || r.total > r.runs.length) return ciega(N, `${rama} declara ${r.total} runs y llegaron ${r.runs.length}: la lista está cortada`);
    // Una rama de experimento sin ningún run no es «nada que leer». Medido el 2-oct-2026 al estrenar esta
    // sección: la API devolvió la lista VACÍA para una rama que tenía su run, y la pasada siguiente lo trajo.
    if (r.runs.length === 0) { sinRuns.push(rama); continue; }
    for (const run of r.runs) {
      if (run.status !== 'completed') { corriendo++; continue; }
      terminados++;
      const citado = citadoEnMain(run.id);
      if (citado === undefined) return ciega(N, `no se pudo buscar el run ${run.id} en docs/master de origin/main`);
      if (citado) { citados++; continue; }
      const a = artefactosDe(run.id);
      if (!a || !Array.isArray(a.artefactos)) return ciega(N, `no se pudieron leer los artefactos del run ${run.id} (${rama})`);
      if (!Number.isFinite(a.total) || a.total > a.artefactos.length) return ciega(N, `el run ${run.id} declara ${a.total} artefactos y llegaron ${a.artefactos.length}: la lista está cortada`);
      if (a.total === 0) { sinArtefactos++; continue; }
      const vivos = a.artefactos.filter((x) => !x.expired);
      const caduca = Math.min(...vivos.map((x) => Date.parse(x.expires_at)));
      if (vivos.length > 0 && !Number.isFinite(caduca)) return ciega(N, `algún artefacto del run ${run.id} no trae fecha de caducidad legible`);
      hallados.push({ rama, id: run.id, creado: run.created_at, total: a.total, vivos: vivos.length, caduca: vivos.length ? caduca : -Infinity });
    }
  }
  // Primero lo perdido, luego lo que caduca antes: es el orden en que hay que ir a leerlo.
  hallados.sort((x, y) => x.caduca - y.caduca);
  const alertas = hallados.map((h) => {
    const de = `${h.rama} · run ${h.id}${h.creado ? ` (${String(h.creado).slice(0, 16)}Z)` : ''}`;
    if (h.vivos === 0) return { linea: `${de} · PERDIDO: sus ${h.total} artefacto(s) YA CADUCARON y nadie escribió el resultado en docs/master de main` };
    const horas = (h.caduca - ahora) / 36e5;
    const falta = horas < 0 ? 'fecha ya pasada' : `faltan ${edadDe(horas * 36e5)}`;
    return { linea: `${de} · SIN LEER: no está citado en docs/master de main · ${h.vivos} de ${h.total} artefacto(s) vivos, el primero CADUCA el ${new Date(h.caduca).toISOString().slice(0, 16)}Z (${falta})` };
  });
  for (const rama of sinRuns) alertas.push({ linea: `${rama} · la API no devuelve NINGÚN run de esta rama: o nunca corrió, o la lista llegó vacía. NO es «nada que leer»: vuelve a mirar` });
  return {
    nombre: N, pudo: true, alertas,
    poblacion: `${ramas.length} rama(s) \`${PREFIJO_DE_EXPERIMENTO}*\` (${sinRuns.length} sin ningún run) · ${terminados} run(s) terminados: ${citados} citados en docs/master de main, ${hallados.length} sin citar con artefactos, ${sinArtefactos} sin citar y sin artefactos · ${corriendo} aún corriendo (no se juzgan)`,
  };
}

// ───────────────────────────── 9 · VIGÍA ─────────────────────────────

/** El título del issue donde escribe `vigia-atascados.yml` (su `TITULO`). Se busca por él, no por número. */
export const TITULO_DEL_VIGIA = '[vigía] PR atascados';
/** Así empieza cada aviso que el vigía COMENTA (lo demás lo reescribe en el cuerpo, sin notificar). */
const MARCA_DE_AVISO = 'la lista de PR atascados ha **EMPEORADO**';

/** Los PR que nombra un aviso del vigía: sus viñetas son `- **#2129 entra** …` / `- **#2129 cruza 24 h** …`. */
export function prsDelAviso(cuerpo) {
  return [...new Set([...String(cuerpo || '').matchAll(/^\s*-\s+\*\*#(\d+)\b/gm)].map((m) => Number(m[1])))];
}

/**
 * (SCRUM-1459) Los avisos del vigía que NADIE ha leído. Medido el 6-oct-2026: durante un parón de 88 h el
 * vigía comentó tres veces en su issue (2, 3 y 5-oct) nombrando #2128-#2131; los 43 comentarios del issue
 * tenían cero reacciones y ninguna respuesta. El vigía escribía donde nadie lee, y el latido no leía lo
 * que el vigía escribe.
 *
 * LEÍDO = el comentario tiene alguna reacción, o una PERSONA ha comentado después en el issue. GitHub no
 * guarda «visto»: es la única huella que deja quien lo abre, y se dice en la salida cómo dejarla.
 * VIVO  = nombra algún PR que sigue abierto. El que ya no, se cuenta y no se enseña: no hay nada que hacer.
 *
 * (SCRUM-1458) Un aviso puede hablar de `main` y de ningún PR: «`main` está PARADO». Ése sigue VIVO
 * mientras `main` siga parado, y eso se mide aquí con la fecha de su último commit y la MISMA regla del
 * vigía (`filaDeMain`): no hay un segundo umbral. Sin esa fecha no se da por resuelto: sale, y lo dice.
 *
 * @param {{issue:number|null|undefined, comentarios:{id:number, creado:string, autor:string, esBot:boolean, cuerpo:string, reacciones:number}[]|undefined, abiertos:number[]|undefined, ahora:number, ultimoMerge?:{fecha:string}|null}} e
 *   `issue`: `undefined` = no se pudo buscar · `null` = se buscó y no hay ninguno abierto con ese título.
 */
export function seccionVigia({ issue, comentarios, abiertos, ahora, pasadas, ultimoMerge, despliegue }) {
  // (SCRUM-1123d) `despliegue`: `undefined` = no se pregunta · cualquier otra cosa = se dice su veredicto.
  // Su ceguera ciega la sección, pero no tapa lo que la otra mitad sí leyó (ni al revés).
  if (despliegue !== undefined) {
    const d = veredictoDelVigiaDeDespliegue({ ...(despliegue || { corridas: null }), ahora });
    const s = seccionVigia({ issue, comentarios, abiertos, ahora, pasadas, ultimoMerge });
    const alertas = [...d.alertas, ...s.alertas];
    if (!d.ciego && s.pudo) return { ...s, alertas, poblacion: `${d.texto} · ${s.poblacion}` };
    const motivo = [d.ciego, s.pudo ? null : s.motivo].filter(Boolean).join(' · Y ADEMÁS: ');
    const leido = d.ciego ? (s.pudo ? s.poblacion : null) : d.texto;
    return { nombre: 'VIGÍA', pudo: false, motivo: leido ? `${motivo} · lo que SÍ se leyó: ${leido}` : motivo, alertas, poblacion: null };
  }
  // (SCRUM-1463) `pasadas`: `undefined` = no se pregunta (sólo los avisos) · cualquier otra cosa = se juzga.
  if (pasadas !== undefined) {
    const p = pasadaDelVigia(pasadas, ahora);
    if (p.ciego) return ciega('VIGÍA', p.ciego);
    const s = seccionVigia({ issue, comentarios, abiertos, ahora, ultimoMerge });
    if (!s.pudo) return s;
    return { ...s, alertas: [...p.alertas, ...s.alertas], poblacion: `${p.texto} · ${s.poblacion}` };
  }
  if (issue === undefined) return ciega('VIGÍA', `no se pudo buscar el issue «${TITULO_DEL_VIGIA}»`);
  if (issue === null) return ciega('VIGÍA', `no hay ningún issue ABIERTO titulado «${TITULO_DEL_VIGIA}»: o el vigía no ha corrido nunca, o alguien lo cerró`);
  if (!Array.isArray(comentarios)) return ciega('VIGÍA', `no se pudieron leer los comentarios del issue #${issue}`);
  if (!Array.isArray(abiertos)) return ciega('VIGÍA', 'la lista de PR abiertos no llegó: no sé qué avisos siguen vivos');
  const orden = [...comentarios].sort((a, b) => String(a.creado).localeCompare(String(b.creado)));
  const ultimaPersona = orden.filter((c) => !c.esBot).map((c) => String(c.creado)).pop() || '';
  const deMain = (c) => String(c.cuerpo || '').includes(MARCA_DE_MAIN_PARADO);
  const avisos = orden.filter((c) => c.esBot && (String(c.cuerpo || '').includes(MARCA_DE_AVISO) || deMain(c)));
  // Un aviso sin ningún PR legible no se da por «sin PR abierto»: el formato cambió y no sé leerlo.
  const ilegibles = avisos.filter((c) => prsDelAviso(c.cuerpo).length === 0 && !deMain(c));
  if (ilegibles.length) return ciega('VIGÍA', `${ilegibles.length} aviso(s) del issue #${issue} no nombran ningún PR que yo sepa leer (el primero, del ${String(ilegibles[0].creado).slice(0, 16)}Z): el formato del vigía ha cambiado`);
  const sinLeer = avisos.filter((c) => !(c.reacciones > 0) && String(c.creado) > ultimaPersona);
  const hoy = new Set(abiertos);
  // ¿Sigue `main` parado? `null` = no lo sé (no llegó la fecha, o no se deja leer).
  const main = ultimoMerge ? filaDeMain({ fecha: ultimoMerge.fecha, ahora }) : { leido: false };
  const mainSigue = main.leido ? main.parado : null;
  const alertas = []; let muertos = 0;
  for (const c of sinLeer) {
    const nombra = prsDelAviso(c.cuerpo);
    const siguen = nombra.filter((n) => hoy.has(n));
    const porMain = deMain(c) && mainSigue !== false;
    if (siguen.length === 0 && !porMain) { muertos++; continue; }
    const h = (ahora - Date.parse(c.creado)) / 3600000;
    const edad = !Number.isFinite(h) ? 'edad DESCONOCIDA' : h >= 48 ? `${(h / 24).toFixed(1)} días` : `${h.toFixed(1)} h`;
    const deQue = [
      ...(porMain ? [mainSigue ? `dice que main está PARADO, y SIGUE parado (${main.horas} h sin un merge)` : 'dice que main está PARADO, y no sé si sigue: no pude leer la fecha de su último commit'] : []),
      ...(nombra.length ? [`nombra ${nombra.length} PR, ${siguen.length} siguen abiertos${siguen.length ? `: ${siguen.map((n) => `#${n}`).join(' ')}` : ''}`] : []),
    ].join(' · ');
    alertas.push({
      id: c.id, siguen, porMain,
      linea: `aviso del ${String(c.creado).slice(0, 16)}Z SIN LEER desde hace ${edad} · ${deQue} · comentario ${c.id}`,
    });
  }
  return {
    nombre: 'VIGÍA', pudo: true, alertas,
    poblacion: `issue #${issue} · ${comentarios.length} comentarios, ${avisos.length} son avisos del vigía · ${sinLeer.length} sin leer (${alertas.length} con algún PR aún abierto, ${muertos} ya sin ninguno: no se enseñan) · «leído» = una reacción en el comentario o una respuesta posterior de una persona (\`gh api repos/${REPO}/issues/comments/<id>/reactions -f content=eyes\`)`,
  };
}

/** El workflow del vigía: sus CORRIDAS dicen cuándo miró. Sus comentarios no: sólo comenta si la lista empeora. */
const WORKFLOW_DEL_VIGIA = 'vigia-atascados.yml';
/**
 * Cuánto puede callar el vigía antes de que su silencio deje de ser «nada nuevo». Su cron pide cada 3 h y
 * GitHub lo retrasa: hueco mediano 4,9 h y máximo 9,8 h en 60 pasadas (SCRUM-1270, 17 → 29-sep-2026), y
 * máximo 10,1 h en las 30 del 29-sep al 6-oct. Doce horas queda por encima de todo lo medido.
 */
export const HORAS_DE_VIGIA_CALLADO = 12;

/**
 * (SCRUM-1463) ¿Sigue corriendo el vigía? Sin esto, un vigía parado y un vigía sin nada que decir dan la
 * misma sección en ✅: es «no pude mirar = no hay» en el instrumento que avisa.
 * @param {{created_at?:string, status?:string, conclusion?:string}[]|null} corridas  del más NUEVO al más viejo · `null` = no se pudieron leer
 * @returns {{ciego?:string, alertas:{linea:string}[], texto:string}}
 */
export function pasadaDelVigia(corridas, ahora) {
  if (!Array.isArray(corridas)) return { ciego: 'no se pudo leer cuándo corrió el vigía por última vez (las corridas de su workflow no llegaron): no sé si sigue mirando', alertas: [], texto: '' };
  const terminadas = corridas.filter((c) => c && c.status === 'completed' && Number.isFinite(Date.parse(c.created_at)));
  if (terminadas.length === 0) return { ciego: `ninguna de las ${corridas.length} corridas del vigía que llegaron está terminada y fechada: no sé cuándo miró por última vez`, alertas: [], texto: '' };
  const horas = (c) => (ahora - Date.parse(c.created_at)) / 3600000;
  const cuanto = (h) => (h >= 48 ? `${(h / 24).toFixed(1)} días (${Math.round(h)} h)` : `${h.toFixed(1)} h`);
  const ultima = terminadas[0];
  const buena = terminadas.find((c) => c.conclusion === 'success');
  const alertas = [];
  if (ultima.conclusion !== 'success') {
    alertas.push({ linea: `la última pasada del vigía (${String(ultima.created_at).slice(0, 16)}Z) terminó en ${String(ultima.conclusion).toUpperCase()}: NO miró. ${buena ? `La última buena es de hace ${cuanto(horas(buena))}` : `Ninguna buena entre las ${terminadas.length} que llegaron`}. Que no haya avisos nuevos NO es que no haya atascos` });
  } else if (horas(ultima) > HORAS_DE_VIGIA_CALLADO) {
    alertas.push({ linea: `el vigía NO CORRE desde hace ${cuanto(horas(ultima))} (${String(ultima.created_at).slice(0, 16)}Z) y se le pide cada 3 h (hueco mayor medido: 10,1 h; tope ${HORAS_DE_VIGIA_CALLADO} h). Que no haya avisos nuevos NO es que no haya atascos` });
  }
  return { alertas, texto: `última pasada del vigía hace ${cuanto(horas(ultima))} (${ultima.conclusion})` };
}

/** El OTRO vigía: el que mira si producción corre lo que hay en `main`. Su veredicto no está en ningún issue. */
export const WORKFLOW_DEL_VIGIA_DE_DESPLIEGUE = 'vigia-despliegue.yml';
/** Los dos pasos de su job que dicen el veredicto, y la marca del Issue que abre. Un test los ata al YAML. */
export const PASO_QUE_MIRA = '¿Está producción corriendo lo que hay en main?';
export const PASO_QUE_AVISA = 'Avisar de verdad si el vigía cantó (Issue de GitHub)';
export const MARCA_DE_CONGELADA = '<!-- vigia-despliegue:produccion-congelada -->';
/**
 * Su cron pide cada 2 h y GitHub lo retrasa: hueco mediano 4,7 h, p90 6,8 h y máximo 8,7 h en 189 huecos
 * (2-sep → 7-oct-2026, medido dos veces el 7-oct). Doce horas queda por encima de todo lo medido.
 */
export const HORAS_DE_VIGIA_DE_DESPLIEGUE_CALLADO = 12;
/**
 * (SCRUM-1542) Cómo empieza el título de una corrida que es un SIMULACRO del aviso. Sale en `failure`
 * con su paso de aviso corrido, igual que una CONGELADA de verdad, y su Issue se cierra solo: leída
 * como una corrida más diría «CANTÓ y NO CONSTA SU AVISO». Se aparta por el título que le pone el
 * `run-name` del workflow (un test ata las dos puntas) y se dice cuántas se apartaron.
 */
export const TITULO_DE_CORRIDA_DE_SIMULACRO = 'SIMULACRO del aviso del vigía';

/**
 * (SCRUM-1123d) El ÚLTIMO VEREDICTO del vigía de despliegue. Sin esto, cerrar SCRUM-1123 dejaba un ciego:
 * la rama «abre o comenta un Issue» no se ha ejecutado nunca en vivo, y un CONGELADO real que no dejara
 * su Issue no se habría visto en ningún sitio.
 *
 * La conclusión de la corrida NO basta: CONGELADA (salida 1) y «no supe mirar» (salida 2) son las dos
 * `failure`. Lo que las distingue son los PASOS del job: el de aviso lleva `if: … salida == '1'`, así que
 * sale `skipped` con 0 y con 2 y sólo corre con 1 (medido en la corrida 36684679677, 30-sep: salida 2,
 * aviso `skipped`). Con `success` no se piden los pasos: salida 0.
 *
 * @param {{corridas:{id?:number, created_at?:string, status?:string, conclusion?:string, html_url?:string}[]|null,
 *   pasosDe?:(id:number)=>{name:string, conclusion:string}[]|undefined, issuesAbiertos?:()=>object[]|undefined, ahora:number}} e
 *   `corridas` del más NUEVO al más viejo · `pasosDe` e `issuesAbiertos` devuelven `undefined` si no pudieron leer.
 * @returns {{ciego?:string, alertas:{linea:string}[], texto:string}}
 */
export function veredictoDelVigiaDeDespliegue({ corridas, pasosDe = () => undefined, issuesAbiertos = () => undefined, ahora }) {
  const V = 'vigía de DESPLIEGUE';
  if (!Array.isArray(corridas)) return { ciego: `no llegaron las corridas de \`${WORKFLOW_DEL_VIGIA_DE_DESPLIEGUE}\`: no sé cuál fue su último veredicto`, alertas: [], texto: '' };
  // (SCRUM-1542) Un simulacro no es una lectura de producción: no da veredicto. Se aparta y se cuenta.
  const esSimulacro = (c) => String((c && c.display_title) || '').startsWith(TITULO_DE_CORRIDA_DE_SIMULACRO);
  const simulacros = corridas.filter(esSimulacro).length;
  const aparte = simulacros ? ` (${simulacros} simulacro(s) del aviso apartado(s): no leen producción)` : '';
  const terminadas = corridas.filter((c) => c && !esSimulacro(c) && c.status === 'completed' && Number.isFinite(Date.parse(c.created_at)));
  if (terminadas.length === 0) return { ciego: `ninguna de las ${corridas.length} corridas de \`${WORKFLOW_DEL_VIGIA_DE_DESPLIEGUE}\` que llegaron está terminada y fechada${aparte}: no sé cuál fue su último veredicto`, alertas: [], texto: '' };
  const horas = (c) => (ahora - Date.parse(c.created_at)) / 3600000;
  const cuanto = (h) => (h >= 48 ? `${(h / 24).toFixed(1)} días (${Math.round(h)} h)` : `${h.toFixed(1)} h`);
  const ultima = terminadas[0];
  const cuando = `${String(ultima.created_at).slice(0, 16)}Z`;
  const donde = ultima.html_url ? ` · ${ultima.html_url}` : '';
  const buena = terminadas.find((c) => c.conclusion === 'success');
  const laBuena = buena ? `La última que no cantó es de hace ${cuanto(horas(buena))}` : `Ninguna en verde entre las ${terminadas.length} que llegaron`;
  const alertas = [];
  // Un veredicto viejo no es el estado de hoy: se dice delante, sea cual sea.
  if (horas(ultima) > HORAS_DE_VIGIA_DE_DESPLIEGUE_CALLADO) {
    alertas.push({ linea: `el ${V} NO CORRE desde hace ${cuanto(horas(ultima))} (${cuando}) y se le pide cada 2 h (hueco mayor medido: 8,7 h; tope ${HORAS_DE_VIGIA_DE_DESPLIEGUE_CALLADO} h). Su veredicto de abajo es de ENTONCES, no de hoy` });
  }
  const texto = (veredicto) => `${V}: última corrida hace ${cuanto(horas(ultima))}, veredicto ${veredicto}${aparte}`;
  if (ultima.conclusion === 'success') return { alertas, texto: texto('NO CANTÓ (salida 0: producción al día, o retrasada pero desplegando)') };
  if (ultima.conclusion !== 'failure') {
    alertas.push({ linea: `la última corrida del ${V} (${cuando}) terminó en ${String(ultima.conclusion).toUpperCase()}: NO DIO VEREDICTO. ${laBuena}${donde}` });
    return { alertas, texto: texto(`NINGUNO (${ultima.conclusion})`) };
  }
  // `failure`: son los pasos los que dicen si cantó o si no supo mirar.
  const pasos = pasosDe(ultima.id);
  if (!Array.isArray(pasos)) return { ciego: `la última corrida del ${V} (${cuando}) terminó en FAILURE y no pude leer sus pasos: no sé si cantó CONGELADA o si no supo mirar${donde}`, alertas, texto: '' };
  const mira = pasos.find((p) => p && p.name === PASO_QUE_MIRA);
  const avisa = pasos.find((p) => p && p.name === PASO_QUE_AVISA);
  if (!mira || !avisa) return { ciego: `la última corrida del ${V} (${cuando}) terminó en FAILURE y entre sus ${pasos.length} pasos no está «${!mira ? PASO_QUE_MIRA : PASO_QUE_AVISA}»: el workflow ha cambiado y no sé leer su veredicto${donde}`, alertas, texto: '' };
  if (avisa.conclusion === 'skipped') {
    const porque = mira.conclusion === 'failure'
      ? 'NO SUPO MIRAR (salida 2: su paso de aviso no corrió, que es lo que manda el diseño; por ceguera no abre Issue)'
      : `NO LLEGÓ A MIRAR (su paso «${PASO_QUE_MIRA}» quedó en ${String(mira.conclusion).toUpperCase()}: la corrida cayó antes)`;
    alertas.push({ linea: `el ${V} ${porque} en su última corrida (${cuando}). Que no haya aviso NO es que producción esté al día. ${laBuena}${donde}` });
    return { alertas, texto: texto(mira.conclusion === 'failure' ? 'NO SUPO MIRAR (salida 2)' : 'NINGUNO (cayó antes de mirar)') };
  }
  // El paso de aviso corrió: salida 1. ¿Dejó su aviso donde se ve?
  const canto = `el ${V} CANTÓ PRODUCCIÓN CONGELADA en su última corrida (${cuando})`;
  const issues = issuesAbiertos();
  if (!Array.isArray(issues)) {
    alertas.push({ linea: `${canto} · su paso de aviso terminó en ${String(avisa.conclusion).toUpperCase()}${donde}` });
    return { ciego: `${canto} y no pude leer los Issues abiertos: no sé si dejó su aviso`, alertas, texto: '' };
  }
  const numero = elegirIssueExistente(issues, MARCA_DE_CONGELADA);
  const elIssue = numero === null ? null : issues.find((i) => i && i.number === numero);
  const tocado = elIssue && Number.isFinite(Date.parse(elIssue.updated_at)) && Date.parse(elIssue.updated_at) >= Date.parse(ultima.created_at);
  const falta = numero === null ? 'ningún Issue ABIERTO lleva su marca'
    : avisa.conclusion !== 'success' ? `su paso de aviso terminó en ${String(avisa.conclusion).toUpperCase()} (el Issue #${numero} lleva la marca, y no consta que esa corrida escribiera en él)`
      : !tocado ? `el Issue #${numero} lleva la marca pero nadie lo ha tocado desde antes de esa corrida (${String(elIssue.updated_at).slice(0, 16)}Z)`
        : null;
  if (falta) {
    alertas.push({ linea: `${canto} y NO CONSTA SU AVISO: ${falta}. ESTO REABRE SCRUM-1123 (se cerró con la rama de aviso sin ejercer en vivo)${donde}` });
    return { alertas, texto: texto('CONGELADA, SIN AVISO') };
  }
  alertas.push({ linea: `${canto} · su aviso es el Issue #${numero}${donde}` });
  return { alertas, texto: texto(`CONGELADA (aviso: Issue #${numero})`) };
}

// ───────────────────────────── 14 · VIGÍA DE MAIN ─────────────────────────────

/** El tercer vigía: `vigia-de-main.yml` (SCRUM-1393c). Su título y su workflow; un test los ata al YAML. */
export const WORKFLOW_DEL_VIGIA_DE_MAIN = 'vigia-de-main.yml';
export const TITULO_DEL_VIGIA_DE_MAIN = '[vigía] main sin verificar';
/** Así empieza todo lo que escribe en su Issue: el aviso (`cuerpoDelAviso`) y el cierre (`accionDelIssue`). */
const CABECERA_DEL_VIGIA_DE_MAIN = '**Vigía de main**';
/**
 * Cuánto puede callar antes de que su silencio deje de ser «nada nuevo». NO es un número elegido aquí: es
 * la ventana con la que su propia red diaria mira hacia atrás (`desdeDeLaRed`: 24 h del cron + el retraso
 * de cron medido, `UMBRAL_HORAS_DE_CRON`). Con `main` quieto sólo corre su cron, y más tarde que eso, ni él
 * mismo se cubre. Medido el 27-oct-2026: sus 6 pasadas de cron llegaron entre 5 y 7 h tarde.
 */
export const HORAS_DE_VIGIA_DE_MAIN_CALLADO = 24 + UMBRAL_HORAS_DE_CRON;

/**
 * (SCRUM-1621, pieza 2 · decisión del fundador en SCRUM-1324 c.20782: «el latido muestra el último
 * veredicto del vigía de main (Issue #2641) y su hora».) Del 22 al 23-oct ese vigía escribió 123 veces
 * «SIN veredicto» en su Issue y nadie lo leyó: un detector que publica donde nadie lee equivale a uno ciego.
 *
 * Dos cosas distintas, y se dicen las dos:
 *   · SU VEREDICTO es lo último que escribió en el Issue. Abierto = hay commits de `main` sin verificar, y
 *     se enseña su recuento; cerrado = la última pasada que cerró juzgó la punta VERDE.
 *   · SI SIGUE MIRANDO lo dicen sus CORRIDAS, no el Issue: sólo comenta lo NUEVO, así que un Issue quieto
 *     se lee igual con `main` al día que con el vigía parado. Y su silencio no lo vigila nadie más
 *     (SCRUM-1324 c.17719): esta sección es lo único que lo enseña.
 *
 * @param {{ issue: {number:number, estado:string, cerradoEn?:string|null}|null|undefined,
 *   ultimo: {creado:string, cuerpo:string}|null|undefined,
 *   corridas: {status?:string, conclusion?:string, created_at?:string, html_url?:string}[]|null|undefined, ahora:number }} e
 *   `issue`: `undefined` = no se pudo buscar · `null` = se buscó y no hay ninguno con ese título.
 *   `ultimo`: lo último que escribió el vigía (su último comentario, o el cuerpo si no hay ninguno);
 *   `undefined` = no se pudo leer · `null` = no hay nada suyo. `corridas`: del más NUEVO al más viejo.
 */
export function seccionVigiaDeMain({ issue, ultimo, corridas, ahora }) {
  const N = 'VIGÍA DE MAIN';
  if (!Array.isArray(corridas)) return ciega(N, `no llegaron las corridas de \`${WORKFLOW_DEL_VIGIA_DE_MAIN}\`: no sé si sigue mirando, ni cuál fue su último veredicto`);
  const terminadas = corridas.filter((c) => c && c.status === 'completed' && Number.isFinite(Date.parse(c.created_at)));
  const enCola = corridas.filter((c) => c && c.status !== 'completed').length;
  if (terminadas.length === 0) return ciega(N, `ninguna de las ${corridas.length} corridas de \`${WORKFLOW_DEL_VIGIA_DE_MAIN}\` que llegaron está terminada y fechada: no sé cuándo miró por última vez`);
  const horas = (t) => (ahora - Date.parse(t)) / 3600000;
  const cuanto = (h) => (h >= 48 ? `${(h / 24).toFixed(1)} días (${Math.round(h)} h)` : `${h.toFixed(1)} h`);
  const ultima = terminadas[0];
  const cuando = `${String(ultima.created_at).slice(0, 16)}Z`;
  const alertas = [];
  if (ultima.conclusion !== 'success') {
    const buena = terminadas.find((c) => c.conclusion === 'success');
    alertas.push({ linea: `su última pasada (${cuando}) terminó en ${String(ultima.conclusion).toUpperCase()}: SIN VEREDICTO (SCRUM-1324d pone el job en rojo cuando el juez no lo da). ${buena ? `La última buena es de hace ${cuanto(horas(buena.created_at))}` : `Ninguna buena entre las ${terminadas.length} que llegaron`}. Lo de abajo NO es el estado de hoy${ultima.html_url ? ` · ${ultima.html_url}` : ''}` });
  } else if (horas(ultima.created_at) > HORAS_DE_VIGIA_DE_MAIN_CALLADO) {
    alertas.push({ linea: `el vigía NO CORRE desde hace ${cuanto(horas(ultima.created_at))} (${cuando}): corre al acabar cada CI de main y una vez al día por cron, y más de ${HORAS_DE_VIGIA_DE_MAIN_CALLADO} h es más de lo que su propia red cubre. Su silencio NO es que main esté verificado` });
  }
  const pasada = `última pasada hace ${cuanto(horas(ultima.created_at))} (${ultima.conclusion})${enCola ? ` · ${enCola} en cola o corriendo` : ''}`;
  if (issue === undefined) return { ...ciega(N, `no se pudo buscar el Issue «${TITULO_DEL_VIGIA_DE_MAIN}»: no sé su último veredicto · lo que SÍ se leyó: ${pasada}`), alertas };
  if (issue === null) return { nombre: N, pudo: true, alertas, poblacion: `${pasada} · no hay ningún Issue «${TITULO_DEL_VIGIA_DE_MAIN}»: el vigía no ha avisado nunca (o alguien lo borró)` };
  if (ultimo === undefined) return { ...ciega(N, `no pude leer lo último que escribió el vigía en el Issue #${issue.number}: no sé su último veredicto · lo que SÍ se leyó: ${pasada}`), alertas };
  // El aviso empieza por `**Vigía de main**`; el cierre, por `**Vigía de main · CERRADO**`.
  if (!ultimo || !String(ultimo.cuerpo || '').startsWith(CABECERA_DEL_VIGIA_DE_MAIN.slice(0, -2))) {
    return { ...ciega(N, `lo último del Issue #${issue.number} no lo escribió el vigía (no empieza por «${CABECERA_DEL_VIGIA_DE_MAIN}»): o lo comentó una persona después, o el formato ha cambiado; no sé su último veredicto · lo que SÍ se leyó: ${pasada}`), alertas };
  }
  const cuerpo = String(ultimo.cuerpo);
  // El recuento es la penúltima línea de `informeDeCommits`: en el aviso va sola; en el cierre, tras
  // «Población de esta pasada:». Se busca donde esté, y el ÚLTIMO (un cierre puede ir pegado a un aviso).
  const recuento = [...cuerpo.matchAll(/\d+ commits mirados · [^\n]*?\d+ verdes/g)].map((m) => m[0]).pop();
  if (!recuento) return { ...ciega(N, `lo último que escribió el vigía en el Issue #${issue.number} (${String(ultimo.creado).slice(0, 16)}Z) no trae su recuento «N commits mirados · … · V verdes»: el formato ha cambiado y no sé leer su veredicto · lo que SÍ se leyó: ${pasada}`), alertas };
  const dicho = `${String(ultimo.creado).slice(0, 16)}Z, hace ${cuanto(horas(ultimo.creado))}`;
  const esCierre = cuerpo.includes(`${CABECERA_DEL_VIGIA_DE_MAIN.slice(0, -2)} · CERRADO**`);
  if (issue.estado === 'CLOSED') {
    if (!esCierre) {
      alertas.push({ linea: `el Issue #${issue.number} está CERRADO, pero lo último que escribió el vigía (${dicho}) es un AVISO, no su cierre: lo cerró alguien a mano con commits sin verificar. Ese aviso dice «${recuento}» · https://github.com/${REPO}/issues/${issue.number}` });
      return { nombre: N, pudo: true, alertas, poblacion: `${pasada} · Issue #${issue.number} cerrado A MANO` };
    }
    return { nombre: N, pudo: true, alertas, poblacion: `${pasada} · Issue #${issue.number} CERRADO por el propio vigía (${dicho}): la punta de main salió VERDE sin ningún CIEGO pendiente · «${recuento}»` };
  }
  if (esCierre) {
    alertas.push({ linea: `el vigía escribió su CIERRE (${dicho}) y el Issue #${issue.number} sigue ABIERTO: su paso de cerrar no se ejecutó. Su recuento: «${recuento}» · https://github.com/${REPO}/issues/${issue.number}` });
    return { nombre: N, pudo: true, alertas, poblacion: `${pasada} · Issue #${issue.number} abierto con el cierre escrito` };
  }
  const avisados = cuerpo.split(/\r?\n/).map((l) => /^- \*\*([A-Z-]+)\*\* `([0-9a-f]+)`/.exec(l.trim())).filter(Boolean);
  const porEstado = [...new Set(avisados.map((m) => m[1]))].map((e) => `${avisados.filter((m) => m[1] === e).length} ${e}`).join(', ');
  alertas.push({ linea: `el Issue #${issue.number} está ABIERTO: main tiene commits SIN VERIFICAR. Último veredicto (${dicho}): «${recuento}»${avisados.length ? ` · ese aviso nombra ${avisados.length} commit(s) nuevo(s): ${porEstado}` : ''} · https://github.com/${REPO}/issues/${issue.number}` });
  return { nombre: N, pudo: true, alertas, poblacion: `${pasada} · Issue #${issue.number} abierto` };
}

// ───────────────────────────── 15 · TANDA GATEADA ─────────────────────────────

/**
 * (SCRUM-1621, pieza 4 · SCRUM-1599, diseño A, decisión del fundador c.20715 ②: «el latido dice N días sin
 * verde».) UMBRAL = 1 (SCRUM-1621h, 10-nov-2026): lo decidió el ORQUESTADOR bajo la delegación del fundador
 * del 3-nov, y es reversible si el fundador dice otra cosa (registro en docs/master/SCRUM-1621.md).
 * El grano: `diasSinVerde` avisa si floor(horas desde el último verde / 24) > umbral, o sea desde las 48 h, sea
 * cual sea el último veredicto: un fichero verde hace 3 días y sin tanda desde entonces también avisa. Avisan
 * siempre el que nunca fue verde y el CIEGO.
 * ⚠️ Lo que NO ve: mira la tanda gateada contra staging, desde los recibos LOCALES de los árboles de esta
 * máquina; no mira main ni el CI (eso es §14). Sin ningún recibo con desglose sale «no pude mirar» (medido el
 * 27-oct-2026: 1 recibo en 269 árboles, del 30-jul, sin desglose). Con `null`, enseña la edad con ⚪ y no avisa.
 */
export const UMBRAL_DIAS_SIN_VERDE = 1;

/**
 * Los recibos de TODOS los árboles, en uno. El recibo vive en `.claude/evidencia-tanda.json` del árbol que
 * corrió la tanda, y la corre cada sesión en el suyo: leer sólo el del árbol del latido sería mirar UNO de
 * cientos. Por fichero gana el veredicto más reciente; su último verde es el más reciente de todos. Pura.
 * @param {{arbol:string, texto:string}[]} recibos
 * (SCRUM-1877) Un recibo de MODO AUTOTEST (`autotest: true`: preflight omitido, unos pocos tests) NO fecha
 * «la última tanda»: es diagnóstico, no una tanda, y el validador del recibo ya lo rechaza por eso
 * (`_evidencia-tanda.mjs`, motivo `autotest`). Se lee y se CUENTA (`autotest`), no se esconde. Su desglose
 * sí se junta: el autotest copia el historial sin tocarlo (SCRUM-1599g), así que no trae veredictos propios.
 * @returns {{leidos:number, ilegibles:string[], conDesglose:number, autotest:number, ultimaTanda:string|null, texto:string|null}}
 */
export function fusionarRecibos(recibos) {
  const porFichero = {}; const ilegibles = []; let conDesglose = 0; let ultimaTanda = null; let autotest = 0;
  const masNueva = (a, b) => (!a ? b : !b ? a : Date.parse(b) > Date.parse(a) ? b : a);
  for (const { arbol, texto } of recibos) {
    let r; try { r = JSON.parse(texto); } catch { ilegibles.push(arbol); continue; }
    if (!r || typeof r !== 'object') { ilegibles.push(arbol); continue; }
    if (r.autotest === true) autotest++;
    else if (Number.isFinite(Date.parse(r.terminadaEn))) ultimaTanda = masNueva(ultimaTanda, r.terminadaEn);
    const pf = r.porFichero;
    if (!pf || typeof pf !== 'object' || Array.isArray(pf) || !Object.keys(pf).length) continue;
    conDesglose++;
    for (const [f, e] of Object.entries(pf)) {
      if (!e || typeof e !== 'object') continue;
      const antes = porFichero[f];
      const verde = masNueva(antes && antes.ultimoVerdeEn, e.ultimoVerdeEn) ?? null;
      porFichero[f] = !antes || Date.parse(e.veredictoEn) > Date.parse(antes.veredictoEn) ? { ...e, ultimoVerdeEn: verde } : { ...antes, ultimoVerdeEn: verde };
    }
  }
  return { leidos: recibos.length, ilegibles, conDesglose, autotest, ultimaTanda, texto: conDesglose ? JSON.stringify({ terminadaEn: ultimaTanda, porFichero }) : null };
}

/**
 * @param {{ recibos: {arbol:string, texto:string}[]|undefined, arboles: number|undefined, ahora:number, umbralDias?:number|null }} e
 *   `recibos`: `undefined` = no se pudo listar los árboles. `umbralDias` sólo para el test: en la orden manda la constante.
 */
export function seccionTandaGateada({ recibos, arboles, ahora, umbralDias = UMBRAL_DIAS_SIN_VERDE }) {
  const N = 'TANDA GATEADA';
  if (!Array.isArray(recibos)) return ciega(N, 'no pude listar los árboles de la máquina (`git worktree list`): no sé dónde buscar los recibos de la tanda gateada');
  const f = fusionarRecibos(recibos);
  const deDonde = `${f.leidos} recibo(s) en ${arboles ?? '?'} árboles${f.ilegibles.length ? ` (${f.ilegibles.length} ilegible(s): ${f.ilegibles.slice(0, 3).join(', ')})` : ''}, ${f.conDesglose} con desglose por fichero${f.autotest ? `, ${f.autotest} autotest (no cuenta como tanda: es diagnóstico)` : ''}`;
  const dias = (t) => Math.floor((ahora - Date.parse(t)) / 864e5);
  const ultimaTanda = f.ultimaTanda ? `última tanda gateada con recibo: ${f.ultimaTanda.slice(0, 16)}Z, hace ${dias(f.ultimaTanda)} días` : 'ningún recibo dice cuándo terminó';
  if (!f.leidos) return ciega(N, `ningún árbol de los ${arboles ?? '?'} de la máquina tiene recibo de la tanda gateada (\`npm run test:staging:gated\`): no sé cuánto lleva cada fichero sin verde`);
  if (!f.texto) return ciega(N, `${deDonde} · ${ultimaTanda} · ningún recibo trae el desglose por fichero (son anteriores a SCRUM-1599g): no sé cuánto lleva cada fichero sin verde`);
  const conUmbral = Number.isFinite(umbralDias);
  const d = diasSinVerde({ texto: f.texto, ahoraMs: ahora, ...(conUmbral ? { umbralDias } : {}) });
  if (d.estado !== 'OK') return ciega(N, `${deDonde} · ${d.motivo}`);
  const de = (e) => d.ficheros.filter((x) => x.estado === e).length;
  const malos = d.ficheros.filter((x) => x.estado !== 'verde')
    .sort((a, b) => (b.dias ?? Infinity) - (a.dias ?? Infinity) || a.fichero.localeCompare(b.fichero));
  const linea = (x) => `${x.fichero} · ${x.estado === 'sin-verde' ? `${x.dias} días sin verde (último verde ${String(x.ultimoVerdeEn).slice(0, 10)}, último veredicto ${x.veredicto})`
    : x.estado === 'verde' ? `${x.dias} días desde su último verde (${String(x.ultimoVerdeEn).slice(0, 10)}): la tanda no ha vuelto a correr`
    : x.estado === 'nunca-verde' ? 'NUNCA verde en ningún recibo (último veredicto rojo)' : x.estado === 'saltado' ? 'saltado: la tanda no lo mide' : 'CIEGO'}`;
  const poblacion = `${deDonde} · ${ultimaTanda} · ${d.poblacion} ficheros: ${de('verde')} verdes, ${de('sin-verde')} sin verde, ${de('nunca-verde')} nunca verdes, ${de('saltado')} saltados`;
  if (!conUmbral) {
    return { nombre: N, pudo: true, alertas: [], sinUmbral: true, lineas: malos.map(linea),
      poblacion: `${poblacion} · ⚠️ SIN UMBRAL DECIDIDO (SCRUM-1599 c.20713 ④, lo decide el fundador): se enseña la edad y NINGUNA avisa` };
  }
  return { nombre: N, pudo: true, alertas: d.avisos.map((x) => ({ linea: linea(x) })), poblacion: `${poblacion} · avisa por encima de ${umbralDias} días` };
}

// ───────────────────────────── 10 · QA ─────────────────────────────

/**
 * (SCRUM-1463) La sesión de la cuenta QA, dicha con las palabras de `scripts/qa/sesion-panel.mjs estado`
 * (se LLAMA, no se copia). Del 3 al 6-oct-2026 estuvo muerta y cuatro tickets con su código en producción
 * quedaron sin verificar; el orquestador dijo cuatro días que la renovaba el fundador, y la renovó él en
 * un comando. Por eso MUERTA dice QUIÉN. El latido sólo lee: no entra, no renueva, no cierra sesión.
 * @param {{codigo:number|undefined, lineas:string[]}} e  la salida de `estado`: 0 VIVA · 1 MUERTA · 2 NO SE PUEDE SABER
 */
export function seccionQA({ codigo, lineas = [] }) {
  const dicho = lineas.map((l) => String(l).trim()).filter(Boolean);
  const texto = dicho.join(' · ');
  if (codigo === 0 && /^VIVA\b/.test(dicho[0] || '')) return { nombre: 'QA', pudo: true, alertas: [], poblacion: `sesión de la cuenta QA: ${texto}` };
  if (codigo === 1 && /^MUERTA\b/.test(dicho[0] || '')) {
    return {
      nombre: 'QA', pudo: true, poblacion: 'sesión de la cuenta QA: MUERTA — nada de lo mergeado se puede ver en yaqu.app hasta renovarla',
      alertas: [{ linea: `${texto} · LA RENUEVA EL ORQUESTADOR, o cualquier sesión de esta máquina: el secreto está en disco y no hace falta el fundador. ⛔ Una vez viva, nadie prueba «cerrar sesión»: la mata para todas` }],
    };
  }
  return ciega('QA', codigo === 2 && texto ? texto : `\`sesion-panel.mjs estado\` no contestó ninguna de sus tres respuestas (código ${codigo === undefined ? 'ninguno: reventó' : codigo}${texto ? `, dijo: ${texto}` : ', sin texto'})`);
}

// ───────────────────────────── el veredicto ─────────────────────────────

function ciega(nombre, motivo) { return { nombre, pudo: false, motivo, alertas: [], poblacion: null }; }

export function salidaDe(secciones) {
  if (secciones.some((s) => !s.pudo)) return SALIDA_CIEGO;
  if (secciones.some((s) => s.alertas.length > 0)) return SALIDA_AVISO;
  return SALIDA_OK;
}

/**
 * (SCRUM-1463) Lo que el latido NO mide y hay que hacer a mano: se SEÑALA en cada pasada, para que no
 * dependa de que alguien se acuerde. Un puntero no afirma nada y no cuenta para la salida. El 6-oct-2026
 * el cruce de Jira se hizo a mano sobre 40 tickets «En curso» y 36 tenían su trabajo en main; el comando
 * que lo hace existía desde SCRUM-1259 y nadie lo corría.
 */
export const NOTAS_FIJAS = [
  'ℹ️ JIRA · el cruce «tickets abiertos con su trabajo ya en main» NO lo hace el latido: no tiene credenciales de Jira. Saca la foto con el conector (los que no están en Done, TODAS las páginas) y corre: node scripts/abierto-con-trabajo-en-main.mjs --jira <foto.json …> · la foto vale 12 h: con una más vieja el comando se declara CIEGO y sale 2 · «con trabajo en main» NO es «terminado» · esto es un puntero, no una medición: no cuenta para la salida',
];

/**
 * (SCRUM-1463c) Lo que el latido dice de los cierres sin clic. Pura. `guardado` es lo que devuelve `leerGuardado`:
 * `null` = nadie lo ha corrido en esta máquina → NO hay sección y va la nota (señala, no afirma, no cuenta para
 * la salida) · `undefined` = está y no se deja leer → sección CIEGA · un objeto → la sección de `seccionCierres`.
 * @returns {{seccion: object|null, notas: string[]}}
 */
export function cierresDelLatido({ guardado, ahora }) {
  const seccion = seccionCierres({ guardado, ahora });
  return seccion === null ? { seccion: null, notas: [NOTA_SIN_CORRER] } : { seccion, notas: [] };
}

export function informe(secciones, { ahora, fallosDe = () => undefined, notas = [] }) {
  const out = [`LATIDO · ${new Date(ahora).toISOString().slice(0, 16)}Z`];
  for (const s of secciones) {
    if (!s.pudo) { out.push('', `🔴 ${s.nombre} · NO PUDE MIRAR: ${s.motivo}`, '   Esto NO quiere decir que no haya nada.'); for (const a of s.alertas) out.push(`   · ${a.linea}`); continue; }
    // (SCRUM-1621) ⚪ = la sección miró, pero no tiene con qué juzgar (un umbral sin decidir): NO es un ✅.
    out.push('', `${s.alertas.length ? '🔴' : s.sinUmbral ? '⚪' : '✅'} ${s.nombre} · ${s.poblacion}`);
    for (const l of s.lineas || []) out.push(`   · ${l}`);
    for (const a of s.alertas) {
      out.push(`   · ${a.linea}`);
      const f = a.numero ? fallosDe(a.numero) : undefined;
      if (Array.isArray(f)) for (const t of f.slice(0, 6)) out.push(`       ✖ ${t}`);
      else if (f === null) out.push('       (no supe leer qué cayó: el log no llegó a su resumen)');
    }
  }
  if (notas.length) out.push('', ...notas);
  const c = salidaDe(secciones);
  out.push('', c === SALIDA_CIEGO ? '→ ALGUNA SECCIÓN NO PUDO MIRAR (salida 2)' : c === SALIDA_AVISO ? '→ HAY COSAS QUE ATENDER (salida 1)' : '→ nada que atender (salida 0)');
  return out.join('\n');
}

// ───────────────────────────── recogida (lo único que toca el mundo) ─────────────────────────────

/** @param {{nombre:string, ms:number, gh:number}[]} tramos */
export function tiempos(tramos) {
  const total = tramos.reduce((a, x) => a + x.ms, 0);
  const s = (ms) => `${(ms / 1000).toFixed(1)} s`;
  return `tardó ${s(total)} · ${tramos.map((x) => `${x.nombre} ${s(x.ms)}${x.gh ? ` (${x.gh} llamadas a gh)` : ''}`).join(' · ')}`;
}

function ghDe() {
  const cand = process.platform === 'win32' ? ['C:\\Program Files\\GitHub CLI\\gh.exe', 'gh'] : ['gh'];
  return cand.find((c) => c === 'gh' || fs.existsSync(c));
}
let llamadasGh = 0;
function gh(args) {
  llamadasGh++;
  const txt = execFileSync(ghDe(), args, { encoding: 'utf8', maxBuffer: 256 * 1024 * 1024, timeout: 60000, stdio: ['ignore', 'pipe', 'pipe'] });
  return txt.replace(/^\uFEFF/, '');
}
const ghJson = (args) => JSON.parse(gh(args));
const intentar = (f) => { try { return f(); } catch { return undefined; } };

function dirDeTrabajos() { return path.join(os.homedir(), '.claude', 'jobs'); }

/**
 * El registro entero, y lo que NO se pudo leer de él aparte: un state.json ilegible no es una sesión
 * que no existe (SCRUM-1357; antes se saltaba con un `continue` y nadie lo sabía).
 * @returns {{sesiones:object[], ilegibles:{id:string,motivo:string}[], sinEstado:string[]}|undefined}
 */
export function leerTrabajos(dir = dirDeTrabajos()) {
  if (!fs.existsSync(dir)) return undefined;
  const out = []; const ilegibles = []; const sinEstado = [];
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    if (!e.isDirectory()) continue;
    const id = e.name;
    const ruta = path.join(dir, id, 'state.json');
    if (!fs.existsSync(ruta)) { sinEstado.push(id); continue; }
    let s; try { s = JSON.parse(fs.readFileSync(ruta, 'utf8').replace(/^﻿/, '')); } catch (err) { ilegibles.push({ id, motivo: String(err.code || err.name || 'error') }); continue; }
    if (!s || typeof s !== 'object') { ilegibles.push({ id, motivo: 'no es un objeto' }); continue; }
    const flags = s.respawnFlags || [];
    const i = flags.indexOf('-n');
    out.push({
      id, nombre: s.name || (i >= 0 ? flags[i + 1] : id), estado: String(s.state || 'desconocido'), tempo: s.tempo, detalle: s.detail, needs: s.needs,
      actualizado: Date.parse(s.updatedAt) || fs.statSync(ruta).mtimeMs, creado: Date.parse(s.createdAt) || undefined,
      // `children` NO se lee: son los PR que la sesión cita, no los suyos. Los suyos salen de su transcript.
      transcript: s.linkScanPath, sessionId: s.sessionId,
    });
  }
  return { sesiones: out, ilegibles, sinEstado };
}

export function leerSesiones(dir = dirDeTrabajos()) {
  const t = leerTrabajos(dir);
  return t && t.sesiones;
}

/** Un transcript sin tocar en más de esto no es de una sesión que esté trabajando ahora. */
export const MINUTOS_DE_SUELTA = 60;

function dirDeProyectos() { return path.join(os.homedir(), '.claude', 'projects'); }

/** El jsonl de un trabajo: el que apunta su state.json, y si no está, por `sessionId` en todas las carpetas de proyecto. */
function jsonlDe(s) {
  if (s.transcript && fs.existsSync(s.transcript)) return s.transcript;
  const carpetas = intentar(() => fs.readdirSync(dirDeProyectos(), { withFileTypes: true }).filter((e) => e.isDirectory()).map((e) => path.join(dirDeProyectos(), e.name)));
  return buscarJsonl({ sessionId: s.sessionId, carpetas, existe: (p) => fs.existsSync(p) }) || undefined;
}

/** `undefined` = sin ruta o ilegible · `null` = leído y sin ningún turno con uso. */
export function contextoDeRuta(ruta) {
  if (!ruta) return undefined;
  const txt = intentar(() => fs.readFileSync(ruta, 'utf8'));
  return txt === undefined ? undefined : contextoDelJsonl(txt);
}

/** Los jsonl recientes que NO son de ningún trabajo de fondo: el orquestador y las sesiones abiertas a mano. */
function transcriptsSueltos(sesiones, ahora) {
  const clave = (r) => path.resolve(r).toLowerCase();
  const deTrabajo = new Set(sesiones.filter((s) => s.transcript).map((s) => clave(s.transcript)));
  const ids = new Set(sesiones.map((s) => s.sessionId).filter(Boolean));
  const out = []; const vistos = new Set();
  for (const d of new Set(sesiones.filter((s) => s.transcript).map((s) => clave(path.dirname(s.transcript))))) {
    for (const f of intentar(() => fs.readdirSync(d)) || []) {
      const r = path.join(d, f);
      if (!f.endsWith('.jsonl') || deTrabajo.has(clave(r)) || ids.has(f.slice(0, -6)) || vistos.has(clave(r))) continue;
      vistos.add(clave(r));
      const m = intentar(() => fs.statSync(r).mtimeMs);
      if (!m || (ahora - m) / 60000 > MINUTOS_DE_SUELTA) continue;
      const ctx = contextoDeRuta(r);
      if (ctx !== undefined) out.push({ nombre: `(sin trabajo de fondo: ${f.slice(0, 8)})`, ctx });
    }
  }
  return out;
}

function rutaDelLibro() {
  const base = process.env.LOCALAPPDATA ? path.join(process.env.LOCALAPPDATA, 'yaqu-equipo') : path.join(os.homedir(), '.yaqu-equipo');
  return path.join(base, 'cementerio.json');
}
/** `null` = todavía no existe · `undefined` = existe y no se deja leer. */
export function leerLibro(ruta = rutaDelLibro()) {
  if (!fs.existsSync(ruta)) return null;
  const l = intentar(() => JSON.parse(fs.readFileSync(ruta, 'utf8')));
  return l && typeof l === 'object' && !Array.isArray(l) ? l : undefined;
}
function guardarLibro(libro, ruta = rutaDelLibro()) {
  return intentar(() => { fs.mkdirSync(path.dirname(ruta), { recursive: true }); fs.writeFileSync(ruta, `${JSON.stringify(libro, null, 1)}\n`); return true; }) === true;
}

/**
 * (SCRUM-1474) Marca de una vez TODAS las preguntas abiertas de un puesto. Marcar de una en una existía desde
 * el 1-oct-2026 y el 6-oct llevaba CERO usos: el orquestador contesta relanzando el puesto, no sesión a sesión.
 * No borra nada: la pregunta sigue en el libro con dónde se contestó.
 * @returns {{libro:object, marcadas:string[]}}
 */
export function marcarPuesto(libro, puesto, { cuando, donde }) {
  const nuevo = { ...libro }; const marcadas = [];
  for (const [id, a] of Object.entries(libro)) {
    // Sólo lo que ya estaba preguntado: una pregunta posterior a la marca no queda contestada por adelantado.
    if (a.contestada || puestoDe(a.nombre) !== puesto || !(a.desde <= cuando)) continue;
    nuevo[id] = { ...a, contestada: { cuando, donde: String(donde) } };
    marcadas.push(id);
  }
  return { libro: nuevo, marcadas };
}

function contestada(id, donde) {
  if (!id || !donde) { console.log('uso: latido.mjs contestada <id del trabajo | s<puesto> | j<puesto>> <dónde está la respuesta: ticket, comentario, mensaje, encargo de qué sesión>'); return SALIDA_CIEGO; }
  if (esElHueco(donde)) { console.log(`🔴 «${donde}» es el hueco de la orden, no un sitio: di DÓNDE está la respuesta. No apunto nada.`); return SALIDA_CIEGO; }
  const t = leerTrabajos();
  const libro = leerLibro();
  if (!t || libro === undefined) { console.log('🔴 NO PUDE MIRAR: el registro de trabajos o el libro no se dejan leer. No apunto nada.'); return SALIDA_CIEGO; }
  const nuevo = actualizarLibro(libro || {}, t.sesiones);
  const elPuesto = puestoDeEtiqueta(id);
  if (elPuesto !== null) {
    const e = etiquetaDePuesto(elPuesto);
    const m = marcarPuesto(nuevo, elPuesto, { cuando: Date.now(), donde });
    if (m.marcadas.length === 0) { console.log(`🔴 el puesto ${e} no tiene ninguna pregunta abierta en el libro (${Object.keys(nuevo).length} apuntadas en total): no apunto nada.`); return SALIDA_AVISO; }
    if (!guardarLibro(m.libro)) { console.log('🔴 NO pude guardar el libro: las preguntas siguen contando como sin contestar.'); return SALIDA_CIEGO; }
    console.log(`✅ ${e}: ${m.marcadas.length} pregunta(s) marcadas como contestadas en ${donde} (siguen en el libro):`);
    for (const k of m.marcadas) console.log(`   · ${m.libro[k].nombre} (${k}): «${m.libro[k].needs.slice(0, 120)}»`);
    return SALIDA_OK;
  }
  const hallados = Object.keys(nuevo).filter((k) => k === id || nuevo[k].nombre === id);
  if (hallados.length !== 1) { console.log(`🔴 «${id}» casa con ${hallados.length} preguntas del libro: no apunto nada. Usa el id del trabajo (el de entre paréntesis).`); return SALIDA_AVISO; }
  nuevo[hallados[0]].contestada = { cuando: Date.now(), donde: String(donde) };
  if (!guardarLibro(nuevo)) { console.log('🔴 NO pude guardar el libro: la pregunta sigue contando como sin contestar.'); return SALIDA_CIEGO; }
  console.log(`✅ ${nuevo[hallados[0]].nombre} (${hallados[0]}): «${nuevo[hallados[0]].needs.slice(0, 120)}» → contestada en ${donde}`);
  return SALIDA_OK;
}

/** (SCRUM-1474) Las preguntas ENTERAS, que la sección pliega por puesto: lo plegado se tiene que poder leer. */
function preguntas(cual) {
  const t = leerTrabajos();
  const libro = leerLibro();
  if (!t || libro === undefined) { console.log('🔴 NO PUDE MIRAR: el registro de trabajos o el libro no se dejan leer.'); return SALIDA_CIEGO; }
  const elPuesto = cual ? puestoDeEtiqueta(cual) : null;
  if (cual && elPuesto === null) { console.log('uso: latido.mjs preguntas [s<puesto> | j<puesto>]'); return SALIDA_CIEGO; }
  const ahora = Date.now();
  const todas = preguntasDelLibro({ sesiones: t.sesiones, libro: actualizarLibro(libro || {}, t.sesiones), ahora })
    .filter((f) => elPuesto === null || puestoDe(f.nombre) === elPuesto);
  const abiertas = todas.filter((f) => !f.marcada);
  console.log(`PREGUNTAS${elPuesto !== null ? ` de ${etiquetaDePuesto(elPuesto)}` : ''} · ${todas.length} en el registro y el libro · ${abiertas.length} sin marcar · ${todas.length - abiertas.length} marcadas como contestadas`);
  for (const f of abiertas) {
    const r = f.relevos && f.relevos.length ? ` · su puesto siguió con ${f.relevos[0].nombre} (${horaDe(f.relevos[0].creado)})` : '';
    console.log(`· [${f.cubo}${f.deHoy ? ', de hoy' : ''}] ${f.nombre} (${f.id}) · hace ${edadDe(ahora - f.desde)}${r}\n    espera: ${f.q || 'NO LO DICE (bloqueada sin `needs`)'}`);
  }
  if (abiertas.some((f) => f.cubo === 'RELEVADA')) console.log(`\n${LIMITE_DE_RELEVADA}.`);
  if (elPuesto && abiertas.length) console.log(`Si ya están despachadas → ${ordenDeMarcar(elPuesto[1])}`);
  return abiertas.length ? SALIDA_AVISO : SALIDA_OK;
}

function dirDeTraspasos() {
  const cfg = path.join(process.env.LOCALAPPDATA || '', 'yaqu-equipo', 'config.json');
  const c = intentar(() => JSON.parse(fs.readFileSync(cfg, 'utf8')));
  return c && typeof c.traspasos === 'string' ? c.traspasos : undefined;
}

async function repartos({ horas = 12 } = {}) {
  const sesiones = leerSesiones();
  if (!sesiones) { console.log('🔴 NO PUDE MIRAR: no existe la carpeta de trabajos'); return SALIDA_CIEGO; }
  // El orquestador no es un trabajo de fondo: su transcript está con los demás, en la carpeta del proyecto.
  // La misma carpeta aparece escrita `D--…` y `d--…` según quién la abrió: se compara sin mayúsculas,
  // o el mismo transcript se lee dos veces (medido: 116 «mensajes» que eran 58).
  const clave = (r) => path.resolve(r).toLowerCase();
  const rutas = new Map(sesiones.filter((s) => s.transcript).map((s) => [clave(s.transcript), { ruta: s.transcript, nombre: s.nombre }]));
  for (const s of sesiones) {
    if (!s.transcript) continue;
    const d = path.dirname(s.transcript);
    for (const f of intentar(() => fs.readdirSync(d)) || []) {
      const r = path.join(d, f);
      if (f.endsWith('.jsonl') && !rutas.has(clave(r))) rutas.set(clave(r), { ruta: r, nombre: `(sin trabajo de fondo: ${f.slice(0, 8)})` });
    }
  }
  const corte = Date.now() - horas * 36e5;
  const filas = [];
  let leidos = 0;
  const vistos = new Set();
  for (const { ruta, nombre } of rutas.values()) {
    if (!fs.existsSync(ruta) || fs.statSync(ruta).mtimeMs < corte) continue;
    leidos++;
    const rl = readline.createInterface({ input: fs.createReadStream(ruta) });
    for await (const l of rl) {
      if (!l.includes('"SendMessage"')) continue;
      let o; try { o = JSON.parse(l); } catch { continue; }
      if (Date.parse(o.timestamp) < corte) continue;
      for (const c of (o.message?.content || [])) {
        // Un mismo `tool_use` puede estar escrito más de una vez en el transcript: se cuenta por su id.
        if (c.type !== 'tool_use' || c.name !== 'SendMessage' || vistos.has(c.id)) continue;
        vistos.add(c.id);
        filas.push({ t: o.timestamp, de: nombre, a: c.input?.to, que: String(c.input?.message || '').split('\n')[0].slice(0, 140) });
      }
    }
  }
  filas.sort((a, b) => a.t.localeCompare(b.t));
  console.log(`REPARTOS · ${leidos} transcripts leídos de ${rutas.size} conocidos · ${filas.length} mensajes en ${horas} h`);
  console.log('   (se ve lo que se MANDÓ; si el otro lo leyó no queda en ningún sitio: solo su respuesta, si la hay)');
  for (const f of filas) console.log(`${f.t.slice(11, 16)}Z  ${f.de} → ${f.a}  ·  ${f.que}`);
  if (leidos === 0) { console.log('🔴 NO PUDE MIRAR: ningún transcript reciente'); return SALIDA_CIEGO; }
  return SALIDA_OK;
}

function cierre() {
  const rama = intentar(() => execFileSync('git', ['rev-parse', '--abbrev-ref', 'HEAD'], { encoding: 'utf8' }).trim());
  const local = intentar(() => execFileSync('git', ['rev-parse', 'HEAD'], { encoding: 'utf8' }).trim());
  if (!rama || !local) { console.log('🔴 NO PUDE MIRAR: no sé en qué rama estoy'); return SALIDA_CIEGO; }
  const remoto = intentar(() => execFileSync('git', ['ls-remote', '--exit-code', 'origin', `refs/heads/${rama}`], { encoding: 'utf8' }).split(/\s/)[0]);
  if (!remoto) { console.log(`🔴 ${rama} NO está empujada: no hay nada que el CI pueda haber mirado`); return SALIDA_AVISO; }
  if (remoto !== local) { console.log(`🔴 ${rama}: tu HEAD (${local.slice(0, 8)}) NO es lo empujado (${remoto.slice(0, 8)}). El veredicto de abajo sería de otro commit: empuja o dilo.`); return SALIDA_AVISO; }
  const runs = intentar(() => ghJson(['api', `repos/${REPO}/commits/${remoto}/check-runs?per_page=100`]).check_runs);
  if (!Array.isArray(runs)) { console.log('🔴 NO PUDE MIRAR los checks (¿gh sin sesión?)'); return SALIDA_CIEGO; }
  const run = runs.filter((r) => String(r.name).startsWith(OBLIGATORIO_POR_DEFECTO)).sort((a, b) => String(b.started_at).localeCompare(String(a.started_at)))[0];
  if (!run) { console.log(`🔴 ${rama} ${remoto.slice(0, 8)}: el obligatorio NO ha arrancado (${runs.length} checks en total). No es verde: es «todavía no».`); return SALIDA_AVISO; }
  if (run.status !== 'completed') { console.log(`🟡 ${rama} ${remoto.slice(0, 8)}: obligatorio ${run.status} desde ${run.started_at}. No cierres diciendo «verde».`); return SALIDA_AVISO; }
  if (run.conclusion === 'success') { console.log(`✅ ${rama} ${remoto.slice(0, 8)}: obligatorio VERDE`); return SALIDA_OK; }
  console.log(`🔴 ${rama} ${remoto.slice(0, 8)}: obligatorio ${String(run.conclusion).toUpperCase()}`);
  const log = intentar(() => gh(['api', '--allow-escape-sequences', `repos/${REPO}/actions/jobs/${run.id}/logs`]));
  const f = log === undefined ? undefined : fallosDelLog(log);
  if (Array.isArray(f)) for (const t of f) console.log(`   ✖ ${t}`);
  else console.log('   (no supe leer qué cayó)');
  return SALIDA_AVISO;
}

async function todo() {
  const ahora = Date.now();
  // Cuánto tarda cada tramo y cuántas veces llamó a `gh`: un comando de cada turno que a veces tarda 4 min no se corre.
  const tramos = []; let t0 = Date.now(); let g0 = llamadasGh;
  const tramo = (nombre) => { tramos.push({ nombre, ms: Date.now() - t0, gh: llamadasGh - g0 }); t0 = Date.now(); g0 = llamadasGh; };
  // 1 · PR
  const prs = intentar(() => ghJson(['pr', 'list', '--state', 'open', '--limit', '100', '--json',
    'number,title,author,isDraft,labels,autoMergeRequest,createdAt,headRefOid,headRefName,mergeStateStatus,mergeable']));
  const reglas = intentar(() => ghJson(['api', `repos/${REPO}/rules/branches/main`])) ?? null;
  const checks = new Map(); const minutos = new Map();
  for (const p of prs || []) {
    checks.set(p.number, intentar(() => ghJson(['api', `repos/${REPO}/commits/${p.headRefOid}/check-runs?per_page=100`]).check_runs));
    const fecha = intentar(() => gh(['api', `repos/${REPO}/commits/${p.headRefOid}`, '-q', '.commit.committer.date']).trim());
    const t = Date.parse(fecha);
    minutos.set(p.number, Number.isFinite(t) ? (ahora - t) / 60000 : undefined);
  }
  // La línea de tiempo sólo se pide del PR que sale SIN auto-merge (una llamada por cada uno, no por todos).
  // Una línea JSON por evento: con `--paginate`, varias páginas pegadas no son UN JSON.
  const eventosDeArmado = (n) => intentar(() => gh(['api', '--paginate', `repos/${REPO}/issues/${n}/timeline?per_page=100`, '-q',
    '.[] | select(.event == "auto_merge_enabled" or .event == "auto_merge_disabled") | {event, actor: .actor.login, created_at}'])
    .split('\n').filter((l) => l.trim()).map((l) => JSON.parse(l)));
  const sPR = seccionPRs({ prs, reglas, checksDe: (n) => checks.get(n), minutosDesdePush: (n) => minutos.get(n), eventosDeArmado });
  tramo('PR');
  // 2 y 3 · sesiones y traspasos
  const trabajos = leerTrabajos();
  const sesiones = trabajos && trabajos.sesiones;
  const ramasDe = (s) => {
    const r = jsonlDe(s);
    // Sin ruta en su registro y sin jsonl con su id en ninguna carpeta: nunca escribió un turno (`null`).
    // Con ruta declarada y sin fichero, o con fichero que no se deja leer: no se sabe (`undefined`).
    if (!r) return s.transcript || !s.sessionId ? undefined : null;
    const t = intentar(() => fs.readFileSync(r, 'utf8'));
    return typeof t === 'string' ? ramasEmpujadas(t) : undefined;
  };
  // (SCRUM-1474) Lo que a una sesión le han dicho: su encargo y los mensajes de otras. Sólo se pide del relevo
  // de un puesto con un PR sin dueña que trabaje.
  const dichoA = (s) => {
    const r = jsonlDe(s);
    const t = r ? intentar(() => fs.readFileSync(r, 'utf8')) : undefined;
    return typeof t === 'string' ? loQueLeDijeron(t) : undefined;
  };
  // (SCRUM-1606) La lista de procesos cuesta segundos: se lee UNA vez y sólo si hay un PR que atribuir. Se lee
  // DESPUÉS de los state.json: al revés, una sesión lanzada entre medias saldría sin proceso.
  // `parados.mjs` importa de aquí: con un `import` arriba, el ciclo se carga siempre; así, sólo al medir.
  const { leerPanel } = await import('./parados.mjs');
  let panel;
  const conProceso = (s) => {
    if (panel === undefined) panel = leerPanel({ topeMs: 20_000 }).panel;
    const p = procesoDe(panel, s.id);
    return p === null ? undefined : p > 0;
  };
  // El libro se actualiza ANTES de informar: lo que se ve hoy tiene que sobrevivir a que la paren mañana.
  // Y antes de SESIONES: una bloqueada de hoy cuya pregunta ya está marcada no se vuelve a acusar.
  let libro = leerLibro();
  let libroGuardado = true;
  if (sesiones && libro !== undefined) { libro = actualizarLibro(libro || {}, sesiones); libroGuardado = guardarLibro(libro); }
  const sSes = seccionSesiones({ sesiones, filasPR: sPR.pudo ? sPR.filas : null, ramasDe, dichoA, conProceso, libro, ilegibles: trabajos ? trabajos.ilegibles : [], ahora });
  const dT = dirDeTraspasos();
  const sTra = dT === undefined ? ciega('TRASPASO', 'no encuentro la carpeta de traspasos en la instalación del equipo')
    : seccionTraspasos({ sesiones, ahora, mtimeDelTraspaso: (n) => { const r = path.join(dT, `project_s${n}_traspaso.md`); return fs.existsSync(r) ? fs.statSync(r).mtimeMs : null; } });
  tramo('sesiones');
  // 4 · main
  const corridas = intentar(() => ghJson(['api', `repos/${REPO}/actions/workflows/${WORKFLOW_DEL_OBLIGATORIO}/runs?branch=main&event=push&per_page=${COMMITS_DE_MAIN}`]).workflow_runs);
  const commits = commitsDeCorridas(corridas, (c) => intentar(() => ghJson(['api', `repos/${REPO}/actions/runs/${c.id}/jobs?per_page=100`]).jobs));
  // La punta de main, con su fecha: `null` si no se deja leer (y entonces la sección lo dice, no lo calla).
  const punta = intentar(() => ghJson(['api', `repos/${REPO}/commits/main`]));
  const ultimoMerge = punta && punta.sha && punta.commit && punta.commit.committer ? { sha: punta.sha, fecha: punta.commit.committer.date } : null;
  // (SCRUM-1684) Una página llena puede tener el último verde detrás: eso es «no sé», no «no hubo».
  const leidasTodas = Array.isArray(corridas) && corridas.length < COMMITS_DE_MAIN;
  const sMain = seccionMain({ commits, ultimoMerge, ahora, leidasTodas });
  tramo('main');
  // 5 · despliegue
  const ds = intentar(() => ghJson(['api', `repos/${REPO}/deployments?per_page=5`]));
  const despliegues = (ds || []).map((d) => ({ sha: d.sha, creado: d.created_at, estados: intentar(() => ghJson(['api', `repos/${REPO}/deployments/${d.id}/statuses?per_page=30`]).map((s) => s.state)) }));
  // Lo que SIRVE producción no lo sabe GitHub: se le pregunta a yaqu.app. Sin respuesta, la sección lo DICE.
  const sha = shaDeVersion(await fetch(URL_DE_VERSION, { headers: { 'cache-control': 'no-cache' }, signal: AbortSignal.timeout(15000) }).then((r) => r.text()).catch(() => undefined));
  const servido = sha && { sha, detras: intentar(() => Number(ghJson(['api', `repos/${REPO}/compare/${sha}...main`]).ahead_by)) };
  const sDep = seccionDespliegue({ despliegues, servido, ahora });
  tramo('despliegue');

  // Lo que cayó, solo de los PR en rojo (un log pesa ~1,5 MB: no se baja el de los verdes).
  const fallos = new Map();
  for (const a of sPR.alertas) {
    if (!/^ROJO/.test(a.causa)) continue;
    const rojo = ultimaEjecucionPorCheck(checks.get(a.numero) || []).find((r) => String(r.name).startsWith(OBLIGATORIO_POR_DEFECTO) && r.conclusion === 'failure');
    const id = rojo && rojo.id;
    const log = id ? intentar(() => gh(['api', '--allow-escape-sequences', `repos/${REPO}/actions/jobs/${id}/logs`])) : undefined;
    if (log !== undefined) fallos.set(a.numero, fallosDelLog(log));
  }
  tramo('logs de los rojos');
  // 6 · cementerio. Con el libro que se leyó y se guardó arriba, antes de SESIONES.
  const sCem = seccionCementerio({ sesiones, ilegibles: trabajos ? trabajos.ilegibles : [], sinEstado: trabajos ? trabajos.sinEstado : [], libro, libroGuardado, ahora });
  // 7 · contexto. Se lee el jsonl de cada una; nada de `claude agents` ni de la copia instalada.
  const sCtx = seccionContexto({ sesiones, contextoDe: (s) => contextoDeRuta(jsonlDe(s)), sueltas: sesiones ? transcriptsSueltos(sesiones, ahora) : [], ahora });
  tramo('cementerio y contexto');
  // 8 · experimentos. `main` se trae antes de buscar la cita: con un `origin/main` viejo, un resultado ya
  // escrito saldría como «sin leer». Si no se puede traer, la búsqueda no vale y la sección lo dice.
  const raiz = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
  const git = (args) => execFileSync('git', ['-C', raiz, ...args], { encoding: 'utf8', timeout: 60000, stdio: ['ignore', 'pipe', 'pipe'] });
  const mainTraido = intentar(() => { git(['fetch', '--quiet', 'origin', '+refs/heads/main:refs/remotes/origin/main']); return true; }) === true;
  const refs = intentar(() => ghJson(['api', `repos/${REPO}/git/matching-refs/heads/${PREFIJO_DE_EXPERIMENTO}?per_page=100`]));
  const sExp = seccionExperimentos({
    // Cien justas es una página llena: puede haber más, y entonces no se sabe.
    ramas: Array.isArray(refs) && refs.length < 100 ? refs.map((r) => String(r.ref).replace(/^refs\/heads\//, '')) : undefined,
    // Una lista vacía se pide OTRA vez antes de creérsela (ver `seccionExperimentos`); si repite, la sección lo dice.
    runsDe: (rama) => intentar(() => {
      const pedir = () => ghJson(['api', `repos/${REPO}/actions/runs?branch=${encodeURIComponent(rama)}&per_page=100`]);
      let j = pedir();
      if (Array.isArray(j.workflow_runs) && j.workflow_runs.length === 0) j = pedir();
      return { total: j.total_count, runs: j.workflow_runs };
    }),
    artefactosDe: (id) => intentar(() => { const j = ghJson(['api', `repos/${REPO}/actions/runs/${id}/artifacts?per_page=100`]); return { total: j.total_count, artefactos: j.artifacts }; }),
    citadoEnMain: (id) => {
      if (!mainTraido) return undefined;
      // `git grep` sale 1 cuando no hay ninguna coincidencia: eso es un «no», no un error.
      try { return citaElRun(git(['grep', '-h', '-F', String(id), 'origin/main', '--', 'docs/master']), id); } catch (e) { return e && e.status === 1 ? false : undefined; }
    },
    ahora,
  });
  tramo('experimentos');
  // 9 · vigía. El issue se busca por su título (el número no está escrito en ningún sitio del vigía).
  const issues = intentar(() => ghJson(['issue', 'list', '--state', 'open', '--search', `${TITULO_DEL_VIGIA} in:title`, '--json', 'number,title', '--limit', '20']));
  const elIssue = !Array.isArray(issues) ? undefined : (issues.find((i) => i.title === TITULO_DEL_VIGIA) || { number: null }).number;
  // Una línea JSON por comentario: con `--paginate`, varias páginas pegadas no son UN JSON.
  const comentarios = !elIssue ? undefined : intentar(() => gh(['api', '--paginate', `repos/${REPO}/issues/${elIssue}/comments?per_page=100`, '-q',
    '.[] | {id, creado: .created_at, autor: .user.login, esBot: (.user.type == "Bot"), cuerpo: .body, reacciones: .reactions.total_count}'])
    .split('\n').filter((l) => l.trim()).map((l) => JSON.parse(l)));
  // Cien justos es una página llena de PR abiertos: puede haber más, y entonces no sé cuáles siguen vivos.
  // Cuándo CORRIÓ: las corridas de su workflow. `null` si no llegan (la sección lo dice; no lo da por bueno).
  const pasadas = intentar(() => ghJson(['api', `repos/${REPO}/actions/workflows/${WORKFLOW_DEL_VIGIA}/runs?per_page=10`]).workflow_runs) ?? null;
  // (SCRUM-1123d) El vigía de DESPLIEGUE: sus corridas, y sólo si la última cayó, sus pasos y los Issues.
  const despliegue = {
    corridas: intentar(() => ghJson(['api', `repos/${REPO}/actions/workflows/${WORKFLOW_DEL_VIGIA_DE_DESPLIEGUE}/runs?per_page=10`]).workflow_runs) ?? null,
    pasosDe: (id) => intentar(() => ghJson(['api', `repos/${REPO}/actions/runs/${id}/jobs?per_page=100`]).jobs.flatMap((j) => j.steps || [])),
    issuesAbiertos: () => intentar(() => gh(['api', '--paginate', `repos/${REPO}/issues?state=open&per_page=100`, '-q', '.[] | {number, body, pull_request, updated_at}'])
      .split('\n').filter((l) => l.trim()).map((l) => JSON.parse(l))),
  };
  const sVig = seccionVigia({ issue: elIssue, comentarios, abiertos: Array.isArray(prs) && prs.length < 100 ? prs.map((p) => p.number) : undefined, ahora, pasadas, ultimoMerge, despliegue });
  tramo('vigía');
  // 10 · QA. Una petición GET a producción con la cookie guardada: lo mismo que `estado`. No entra ni renueva.
  const dichoQA = [];
  const codigoQA = await ejecutarQA(['estado'], { out: (s) => dichoQA.push(s), err: (s) => dichoQA.push(s) }).catch((e) => { dichoQA.push(`reventó: ${String((e && e.message) || e).split('\n')[0]}`); return undefined; });
  const sQA = seccionQA({ codigo: codigoQA, lineas: dichoQA });
  tramo('QA');
  // 11 · disco. La unidad de la casa (transcripts, temporales) y la de los árboles. Sólo lee.
  const disco = intentar(() => medirDisco({ arboles: raiz }));
  const censoTmp = intentar(() => censarTmp(dirDeTrabajos()));
  const barrible = censoTmp && censoTmp.pudo ? { bytes: tmpBarribles(censoTmp).reduce((a, f) => a + f.bytes, 0), trabajos: tmpBarribles(censoTmp).length, horas: HORAS_SIN_ACTIVIDAD } : null;
  const sDis = seccionDisco({ unidades: disco && disco.unidades, zonas: disco ? disco.zonas : [], barrible });
  tramo('disco');
  // 12 · arranque. Pregunta la punta al remoto (`ls-remote`, sin escribir referencias) y compara el árbol principal.
  const sArr = seccionArranque(intentar(() => medirArranque({ raiz })));
  tramo('arranque');
  // 13 · cierres sin clic. Sólo lee el fichero que dejó `cierre-sin-clic.mjs`; no toca Jira ni git.
  const cie = cierresDelLatido({ guardado: intentar(() => leerGuardado()), ahora });
  tramo('cierres');
  // 14 · vigía de main (SCRUM-1621). Su Issue se busca por título en TODOS los estados, como lo busca él; y
  // de lo que escribió sólo hace falta lo ÚLTIMO: una página de un comentario, la del final.
  const vmCorridas = intentar(() => ghJson(['api', `repos/${REPO}/actions/workflows/${WORKFLOW_DEL_VIGIA_DE_MAIN}/runs?per_page=20`]).workflow_runs) ?? null;
  const vmIssues = intentar(() => ghJson(['issue', 'list', '--state', 'all', '--search', `${TITULO_DEL_VIGIA_DE_MAIN} in:title`, '--json', 'number,title,state,closedAt', '--limit', '20']));
  const vmElegido = !Array.isArray(vmIssues) ? undefined
    : vmIssues.filter((i) => i.title === TITULO_DEL_VIGIA_DE_MAIN).sort((a, b) => (a.state !== 'OPEN') - (b.state !== 'OPEN') || b.number - a.number)[0] || null;
  const vmIssue = vmElegido && { number: vmElegido.number, estado: vmElegido.state, cerradoEn: vmElegido.closedAt };
  const vmUltimo = !vmElegido ? vmElegido : intentar(() => {
    const i = ghJson(['api', `repos/${REPO}/issues/${vmElegido.number}`]);
    if (!i.comments) return { creado: i.created_at, cuerpo: i.body };
    const [c] = ghJson(['api', `repos/${REPO}/issues/${vmElegido.number}/comments?per_page=1&page=${i.comments}`]);
    return c ? { creado: c.created_at, cuerpo: c.body } : undefined;
  });
  const sVM = seccionVigiaDeMain({ issue: vmIssue, ultimo: vmUltimo, corridas: vmCorridas, ahora });
  tramo('vigía de main');
  // 15 · tanda gateada (SCRUM-1621). El recibo de cada árbol de la máquina; uno solo sería mirar uno de cientos.
  const arbolesDeLaMaquina = intentar(() => git(['worktree', 'list', '--porcelain']).split(/\r?\n/).filter((l) => l.startsWith('worktree ')).map((l) => l.slice(9)));
  const recibos = arbolesDeLaMaquina && arbolesDeLaMaquina.flatMap((a) => {
    const texto = intentar(() => fs.readFileSync(path.join(a, RUTA_RECIBO), 'utf8'));
    return typeof texto === 'string' ? [{ arbol: a, texto }] : [];
  });
  const sTG = seccionTandaGateada({ recibos, arboles: arbolesDeLaMaquina && arbolesDeLaMaquina.length, ahora });
  tramo('tanda gateada');
  // 16 · puerta (SCRUM-1549f). DESPUÉS del `fetch` de experimentos: compara contra el `origin/main` que va a ver la
  // puerta. Sólo lee los bytes de la copia instalada; no la importa ni la ejecuta.
  const sPue = seccionPuerta(intentar(() => medirPuerta()));
  tramo('puerta');
  const secciones = [sPR, sSes, sTra, sMain, sDep, sCem, sCtx, sExp, sVig, sQA, sDis, sArr];
  if (cie.seccion) secciones.push(cie.seccion);
  secciones.push(sVM, sTG, sPue);
  console.log(informe(secciones, { ahora, fallosDe: (n) => fallos.get(n), notas: [...NOTAS_FIJAS, ...cie.notas] }));
  console.log(tiempos(tramos));
  return salidaDe(secciones);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const orden = process.argv[2];
  process.exitCode = orden === 'repartos' ? await repartos() : orden === 'cierre' ? cierre()
    : orden === 'contestada' ? contestada(process.argv[3], process.argv.slice(4).join(' '))
      : orden === 'preguntas' ? preguntas(process.argv[3]) : await todo();
}
