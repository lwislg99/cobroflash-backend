// tests/_pares-leidos-en-jira.mjs — SCRUM-1511h
//
// LA LISTA CONGELADA DE PARES (ticket, comentario) QUE ALGUIEN HA ABIERTO EN JIRA.
//
// `_respaldo-de-firma.mjs` sólo da el nivel «anclado» a una marca cuyos pares `SCRUM-N comentario M`
// están TODOS aquí. Un par que no esté baja la marca a «rastreable», con el motivo «par no leído», y
// `scrum921c` sale en rojo diciendo cómo se añade la fila. Decisión del fundador del 24-oct-2026:
// SCRUM-1511 comentario 20748 («Lista congelada en el árbol», la 3b de c.20743).
//
// ── POR QUÉ UNA LISTA Y NO UNA CONSULTA ─────────────────────────────────────────────────────────
// Hasta aquí «anclado» medía la FORMA de la cita, no que el par existiera: medido en c.20743, una
// marca fabricada con `SCRUM-6604 comentario 99999` (ticket inexistente, 404 recibido) subía las
// ancladas de 33 a 34 con el trinquete en verde. Consultar Jira desde CI pide credencial y da rojos
// cuando Jira no contesta; esta lista funciona sin red.
//
// ── CÓMO SE AÑADE UNA FILA ──────────────────────────────────────────────────────────────────────
// 1. Abres el ticket en Jira y lees el comentario: que exista y que sea DE ESE ticket.
// 2. Añades UNA fila por par, en una línea, con la fecha en que lo leíste (AAAA-MM-DD) y quién lo
//    leyó y dónde consta esa lectura (un comentario de Jira o un tramo de registro).
// 3. En el mismo PR que la marca que lo cita.
//
// ── LO QUE ESTA LISTA NO CAZA, DICHO AQUÍ ────────────────────────────────────────────────────────
// 🔴 Quien inventa la cita puede inventar también la fila. La lista no lee Jira: sólo obliga a que
// el par inventado quede escrito DOS veces, una de ellas en un fichero cuyo único oficio es decir
// «esto lo abrí», con fecha y nombre. Es más difícil de hacer sin querer y más fácil de ver en la
// revisión; no es imposible.
// · No caza el CONTENIDO: un comentario que existe y no es una firma pasa igual (el caso de
//   `scripts/guard-pasos-del-editor.mjs:1`, que citaba SCRUM-915 comentario 15790, una opinión
//   sobre la v1; medido en c.20743).
// · No caza un comentario EDITADO o BORRADO después de su lectura: la fecha dice cuándo constaba,
//   no que siga constando.
// · No caza una fila que nadie cita ya: una fila huérfana no da rojo.
//
// ── DE DÓNDE SALEN LAS FILAS DE HOY ─────────────────────────────────────────────────────────────
// Las 20 primeras, de la medición de jv-j4ac (SCRUM-1511 comentario 20743, tramo 1511g del
// registro): 17 tickets bajados con TODOS sus comentarios, 38 citas, 20 pares, 0 inexistentes. La 21.ª (SCRUM-1502 comentario 20690) la leyó
// jv-j6bo el mismo día: es el ancla del banco de `scrum1502h`. La 22.ª (SCRUM-1511 comentario
// 18924) también, porque a ella se re-ancla `guard-pasos-del-editor.mjs:1` (SCRUM-1511h). La 23.ª
// (SCRUM-769 comentario 14580) la leyó la S4 el 24-oct, con el ticket entero: es la firma de
// `jobsView.js:79` (tramo 1502m del registro de SCRUM-1502). La 24.ª (SCRUM-1502 comentario 20834)
// la leyó jv-j1ca el 24-oct, con el ticket entero: es la firma de seis marcas de `tests/` (tramo
// 1502o). La 25.ª (SCRUM-1502 comentario 20853) la leyó jv-j1cc el 26-oct, con el ticket entero:
// es la firma de las 17 parejas singular/plural que gobierna `scrum377:72` (tramo 1502p).
// La 26.ª (SCRUM-1402 comentario 20866) la leyó jv-j3bo el 26-oct, con el ticket entero: es la firma
// del T3 del 409 `subscription_exists`, anclada en `scrum601` (tramo 1402k).
// La 27.ª (SCRUM-1446 comentario 20917) la leyó jv-j1ck el 26-oct, con el ticket entero: es la firma de la
// cabecera «IMPORTE» del PDF de la factura (tramo 1446e).
// La 28.ª (SCRUM-1446 comentario 20939) la leyó jv-j1co el 26-oct, con el ticket entero: extiende esa
// cabecera «IMPORTE» al PDF del presupuesto (tramo 1446f).
// SCRUM-1251 comentario 20675 lo leyó la S2 el 27-oct, con el ticket entero: es la firma de los ocho
// textos de la tarjeta «Paquete del trimestre» de `exportView.js` (SCRUM-1602).
// SCRUM-1662 comentario 21548 lo leyó el orquestador de Luis el 17-nov, a petición de la S4 (que no
// tiene lectura de Jira): existe, es de ese ticket, del 11-nov, y dice literalmente el rótulo «Qué hay
// que hacer». Es la firma de `TEXTOS.queHayQueHacer` de `parteDetailView.js` (SCRUM-1662d).
//
// Una fila por línea (lo pide `tests/scrum710b`): dos tickets que añaden pares no se pisan.

const POR_1511G = 'jv-j4ac · SCRUM-1511 comentario 20743';
const POR_1511H = 'jv-j6bo · SCRUM-1511h';
const POR_1502M = 'S4 · SCRUM-1502m';
const POR_1502O = 'jv-j1ca · SCRUM-1502o';
const POR_1502P = 'jv-j1cc · SCRUM-1502p';
const POR_1402K = 'jv-j3bo · SCRUM-1402k';
const POR_1446E = 'jv-j1ck · SCRUM-1446e';
const POR_1446F = 'jv-j1co · SCRUM-1446f';
const POR_1322C = 'jv-j2bg · SCRUM-1322c';
const POR_1322D = 'jv-j2bh · SCRUM-1322d';
const POR_1602 = 'S2 · SCRUM-1602';
const POR_1640 = 'jv-j1dq · SCRUM-1640';
const POR_1618 = 'jv-j1dg · SCRUM-1618';
const POR_1662D = 'orquestador de Luis, a petición de S4 · SCRUM-1662d';
const POR_1800B = 'jv-j2em · SCRUM-1800b';
// SCRUM-1502x · el par (1502, c.22945) lo escribió y lo leyó el orquestador J el 27-nov-2026; la fila la añade él
// con el OK del fundador («El pendiente te doy el ok», 27-nov-2026 13:19:45Z).
const POR_1502X = 'orquestador J, con OK del fundador · SCRUM-1502x';
// SCRUM-1502y · 19 pares que ya citaban 92 marcas de main escritas al FINAL de una línea de código, y que
// el censo no veía hasta este tramo. Los leyó jv-j6gp el 28-nov-2026, cada ticket con todos sus
// comentarios (total == recibidos): los 19 existen y son de su ticket. Lo que dice cada uno, quién lo
// firma y lo que NO se leyó, en el tramo 1502y del registro.
const POR_1502Y = 'jv-j6gp · SCRUM-1502y';
// SCRUM-2002 · el par (2003, c.23348) lo leyó la S7 el 11-dic-2026 en Jira, con el ticket entero (5 de 5
// comentarios): existe, es de SCRUM-2003, y transcribe la firma nominal del fundador de los textos 1-3 que
// cita `public/consultoria/consultoria.js` (FIRMADOS). Registro: apéndice «pre-publicación» de docs/master/SCRUM-2002.md.
const POR_2002 = 'S7 · SCRUM-2002 (pre-publicación)';
// SCRUM-2008 · leído con getJiraIssue el 15-dic-2026: c.23359 es de SCRUM-2008 y transcribe el cambio D4-A → D4-B
// del fundador, «con los textos T7, T8 y T9 ya firmados» — lo que dicen las marcas de pasarTrabajo.js y jobHistorial.js.
const POR_2008 = 'S4 · SCRUM-2008';
// SCRUM-2040 · leídos con getJiraIssue el 16-dic-2026. c.23636 es de SCRUM-2040: la firma del orquestador (regla 39) de
// a) «Esta factura tiene que ir al mismo cliente que el trabajo. Cambia el cliente o factura desde el trabajo correcto.»,
// b) sin partes se omite su tramo, y c) «Del trabajo · 1 parte» tal cual. c.23410 es de SCRUM-2014 (11-dic): transcribe
// la respuesta «opcion-1» del fundador a `decision-2014-facturar`, que firma T1 «Abrir factura», T2 «Del trabajo … · n
// partes · m gastos» y T3 «Cambiar lo elegido». Es lo que dicen las marcas de presupuestoDelTrabajo.js.
const POR_2040 = 'S4 · SCRUM-2040';
// SCRUM-2016c · leído con getJiraIssue el 17-dic-2026: c.23750 es de SCRUM-1656 y firma «Junta varios trabajos:
// {parteDelTrabajo} son de este.» para la fila de la factura en la ficha del trabajo. Es lo que dice la marca de
// `avisoVariosTrabajos` (jobCobroHuecos.js).
const POR_2016C = 'S4 · SCRUM-2016 p.3';
// SCRUM-2127b · leído con getJiraIssue el 23-dic-2026: c.23354 es de SCRUM-2006 y transcribe la decisión del fundador, con T6
// «Archivar» · «Archivados» · «Desarchivar» «tal cual». Es lo que dicen las marcas de jobsView.js y jobDetailView.js.
const POR_2127B = 'S2 · SCRUM-2127b';
// SCRUM-1041 · leído con getJiraIssue el 24-dic-2026: c.17180 es de SCRUM-631 y firma «Ya tienes otro producto activo con
// ese nombre.», con PV_SIN_APROBAR de 2 a 1. Es lo que dice la marca de scrum755.
const POR_1041 = 'orquestador · SCRUM-1041';

export const PARES_LEIDOS = Object.freeze([
  { ticket: 299, comentario: 12188, leido: '2026-10-24', por: POR_1511G },
  { ticket: 593, comentario: 14262, leido: '2026-10-24', por: POR_1511G },
  { ticket: 825, comentario: 17446, leido: '2026-10-24', por: POR_1511G },
  { ticket: 887, comentario: 15675, leido: '2026-10-24', por: POR_1511G },
  { ticket: 895, comentario: 15699, leido: '2026-10-24', por: POR_1511G },
  { ticket: 915, comentario: 15790, leido: '2026-10-24', por: POR_1511G },
  { ticket: 915, comentario: 15868, leido: '2026-10-24', por: POR_1511G },
  { ticket: 920, comentario: 15992, leido: '2026-10-24', por: POR_1511G },
  { ticket: 1135, comentario: 17449, leido: '2026-10-24', por: POR_1511G },
  { ticket: 1216, comentario: 17347, leido: '2026-10-24', por: POR_1511G },
  { ticket: 1252, comentario: 17726, leido: '2026-10-24', por: POR_1511G },
  { ticket: 1257, comentario: 17444, leido: '2026-10-24', por: POR_1511G },
  { ticket: 1258, comentario: 17713, leido: '2026-10-24', por: POR_1511G },
  { ticket: 1260, comentario: 19616, leido: '2026-10-24', por: POR_1511G },
  { ticket: 1341, comentario: 17825, leido: '2026-10-24', por: POR_1511G },
  { ticket: 1404, comentario: 18840, leido: '2026-10-24', por: POR_1511G },
  { ticket: 1502, comentario: 18835, leido: '2026-10-24', por: POR_1511G },
  { ticket: 1502, comentario: 20514, leido: '2026-10-24', por: POR_1511G },
  { ticket: 1502, comentario: 20629, leido: '2026-10-24', por: POR_1511G },
  { ticket: 1502, comentario: 20702, leido: '2026-10-24', por: POR_1511G },
  { ticket: 1502, comentario: 20690, leido: '2026-10-24', por: POR_1511H },
  { ticket: 1511, comentario: 18924, leido: '2026-10-24', por: POR_1511H },
  { ticket: 769, comentario: 14580, leido: '2026-10-24', por: POR_1502M },
  { ticket: 1502, comentario: 20834, leido: '2026-10-24', por: POR_1502O },
  { ticket: 1502, comentario: 20853, leido: '2026-10-26', por: POR_1502P },
  { ticket: 1402, comentario: 20866, leido: '2026-10-26', por: POR_1402K },
  { ticket: 1446, comentario: 20917, leido: '2026-10-26', por: POR_1446E },
  { ticket: 1446, comentario: 20939, leido: '2026-10-26', por: POR_1446F },
  { ticket: 1322, comentario: 20957, leido: '2026-10-26', por: POR_1322C },
  { ticket: 1322, comentario: 20977, leido: '2026-10-26', por: POR_1322D },
  { ticket: 1251, comentario: 20675, leido: '2026-10-27', por: POR_1602 },
  { ticket: 1640, comentario: 21292, leido: '2026-10-30', por: POR_1640 },
  { ticket: 1618, comentario: 21183, leido: '2026-10-30', por: POR_1618 },
  { ticket: 1618, comentario: 21221, leido: '2026-10-30', por: POR_1618 },
  { ticket: 1662, comentario: 21548, leido: '2026-11-17', por: POR_1662D },
  { ticket: 1800, comentario: 22496, leido: '2026-11-24', por: POR_1800B },
  { ticket: 1502, comentario: 22945, leido: '2026-11-27', por: POR_1502X },
  { ticket: 653, comentario: 17354, leido: '2026-11-28', por: POR_1502Y },
  { ticket: 1005, comentario: 22192, leido: '2026-11-28', por: POR_1502Y },
  { ticket: 1043, comentario: 20536, leido: '2026-11-28', por: POR_1502Y },
  { ticket: 1055, comentario: 22857, leido: '2026-11-28', por: POR_1502Y },
  { ticket: 1132, comentario: 20435, leido: '2026-11-28', por: POR_1502Y },
  { ticket: 1145, comentario: 20592, leido: '2026-11-28', por: POR_1502Y },
  { ticket: 1145, comentario: 20598, leido: '2026-11-28', por: POR_1502Y },
  { ticket: 1215, comentario: 17367, leido: '2026-11-28', por: POR_1502Y },
  { ticket: 1215, comentario: 17494, leido: '2026-11-28', por: POR_1502Y },
  { ticket: 1215, comentario: 17496, leido: '2026-11-28', por: POR_1502Y },
  { ticket: 1215, comentario: 19084, leido: '2026-11-28', por: POR_1502Y },
  { ticket: 1656, comentario: 21408, leido: '2026-11-28', por: POR_1502Y },
  { ticket: 1686, comentario: 21471, leido: '2026-11-28', por: POR_1502Y },
  { ticket: 1717, comentario: 21705, leido: '2026-11-28', por: POR_1502Y },
  { ticket: 1722, comentario: 21708, leido: '2026-11-28', por: POR_1502Y },
  { ticket: 1833, comentario: 22811, leido: '2026-11-28', por: POR_1502Y },
  { ticket: 1868, comentario: 22850, leido: '2026-11-28', por: POR_1502Y },
  { ticket: 1868, comentario: 22867, leido: '2026-11-28', por: POR_1502Y },
  { ticket: 1868, comentario: 22916, leido: '2026-11-28', por: POR_1502Y },
  { ticket: 2003, comentario: 23348, leido: '2026-12-11', por: POR_2002 },
  { ticket: 2008, comentario: 23359, leido: '2026-12-15', por: POR_2008 },
  { ticket: 2014, comentario: 23410, leido: '2026-12-16', por: POR_2040 },
  { ticket: 2040, comentario: 23636, leido: '2026-12-16', por: POR_2040 },
  { ticket: 1656, comentario: 23750, leido: '2026-12-17', por: POR_2016C },
  { ticket: 2006, comentario: 23354, leido: '2026-12-23', por: POR_2127B },
  { ticket: 631, comentario: 17180, leido: '2026-12-24', por: POR_1041 },
].map(Object.freeze));
