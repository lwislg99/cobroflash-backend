// tests/scrum812-el-rotulo-declara-su-poblacion.test.mjs — SCRUM-812
//
// ═════════════════════════════════════════════════════════════════════════════════════════════
// EL INSTRUMENTO CONTABA BIEN Y NOMBRABA MAL, Y EL NOMBRE ERA LA MITAD DEL DEFECTO.
//
// `meta:mutaciones` publicaba una línea de censo que llamaba «guards» a los que DECLARAN y,
// debajo, «mudas 0». (La cifra no se copia aquí: SCRUM-737 ② — una frase sin número no se
// desincroniza, y este comentario envejecería con el árbol.)
// Las dos líneas juntas se leían como «todos los guards están cubiertos», y ninguna lo decía: el
// censo sale de `censoConPoblacion`, que sólo recoge a los que DECLARAN. Un guard que no declara
// no entra en el denominador ni para bien ni para mal.
//
// Este fichero vigila las tres piezas del arreglo:
//   ① la PALABRA .......... «ficheros DECLARANTES», no «guards»
//   ② el DENOMINADOR ...... «81 de 885», que el instrumento ya tenía delante
//   ③ el LÍMITE ........... pegado al subconjunto auto-declarado, para que no se lea como censo
// y pone un TRINQUETE en la cuarta: que la cobertura auto-declarada no baje en silencio.
//
// ⛔ LO QUE AQUÍ NO SE DEFINE: qué es un guard. El árbol no tiene esa definición y no es de esta
// sesión darla. Por eso se vigila que el rótulo DIGA que no es un censo de guards, en vez de
// intentar que lo sea.
// ═════════════════════════════════════════════════════════════════════════════════════════════
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  censoConPoblacion, seTitulaGuard, sueloDePoblacion, rotuloDelCenso, ocurrenciasDelAncla,
} from '../scripts/meta-guard-mutaciones.mjs';

const RAIZ = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const DIR_TESTS = path.join(RAIZ, 'tests');

/** Lo que el lector OFICIAL ve hoy en el árbol. Una sola pasada para todo el fichero. */
const HOY = censoConPoblacion(DIR_TESTS);

/** Los que se titulan GUARD *y* declaran, uno a uno — para que el rojo sea accionable. */
function tituladosQueDeclaran() {
  const declaran = new Set(HOY.censo.filter((c) => c.mutaciones.length).map((c) => c.guard));
  return fs.readdirSync(DIR_TESTS)
    .filter((f) => f.endsWith('.test.mjs') && declaran.has(f))
    .filter((f) => seTitulaGuard(fs.readFileSync(path.join(DIR_TESTS, f), 'utf8')));
}

/**
 * ═════════════════════════════════════════════════════════════════════════════════════════════
 * EL TRINQUETE · cuántos ficheros se titulan GUARD **y** declaran su mutación.
 *
 * ⚓ ANCLADO (SCRUM-737, escalón ④): medido sobre `origin/main` =
 * `f52ff943e5a0ddff5c07aa760dbd8bc07a6acd8d` — 17-sep-2026: 885 ficheros de test · 81
 * declarantes · 206 se titulan GUARD · **19** cumplen las dos cosas.
 *
 * Y **RE-MEDIDO sin cambio** tras mezclar `origin/main` en la rama — 17-sep-2026: 889 ficheros ·
 * 83 declarantes · 208 se titulan GUARD · **19** otra vez. Ése es el árbol sobre el que este
 * suelo se ENTREGA, y por eso se re-mide: un suelo anclado a un árbol anterior al merge está
 * anclado a un árbol que nadie va a ver.
 *
 * 🟢 Que el total creciera (más ficheros, más declarantes, más titulados) y el 19 NO se moviera
 * es justo la estabilidad que hacía falta para poder clavarlo aquí.
 *
 * ⚠️ **ESTE FICHERO ES UNO DE LOS 19, y hay que decirlo.** Titula sus tests GUARD y declara sus
 * mutaciones, así que entra en la población que mide. Medido antes de escribirlo eran 18; el 19
 * lo hace él. Un instrumento que se cuenta a sí mismo no está mal siempre que lo declare — lo
 * que estaría mal es publicar 18 después de haber añadido el decimonoveno.
 *
 * ── 🔴 POR QUÉ ESTE NÚMERO Y NO EL DEL HUECO, que era mi propuesta ──────────────────────────
 * La propuesta de SCRUM-812 pedía un trinquete «tipo `TOPE_PROSA_MUDA`», o sea un TOPE sobre la
 * zona ciega: los que se titulan GUARD y NO declaran, hoy 188. **Medido, ese tope no se puede
 * sostener:** nacen entre 7 y 12 al día (7 el 17-sep, 7 el 16, 12 el 15). Un tope ahí se pondría
 * rojo a diario, y las dos únicas salidas verdes serían
 *   ① escribir una declaración sin haber medido si imita el defecto que su guard vigila — que es
 *      justo lo que este ticket PROHÍBE, porque fabrica cobertura aparente; o
 *   ② subir el tope, que es apagar el aviso.
 * Un trinquete cuyas salidas son una acción prohibida o su propio interruptor no es un trinquete.
 * Y hay precedente de lo que cuesta: A12 — un barrido correcto dejó el check obligatorio en rojo
 * para los 22 PR abiertos a la vez.
 *
 * El 19, en cambio, sólo se mueve cuando alguien adopta el mecanismo en un guard nuevo (~1 al
 * día) o cuando alguien **QUITA** una declaración. Lo segundo es retirar cobertura en silencio, y
 * es exactamente el descuido que un trinquete debe convertir en decisión.
 *
 * ⛔ NO se sube este número escribiendo declaraciones a granel. Se sube de una en una, cada una
 * con su medición de que la mutación imita el defecto que su guard promete cazar.
 *
 * ⬆️ **20** (SCRUM-951d, 18-sep-2026): lo sube `scrum951d-ensayo-instalacion.test.mjs`, que titula
 * GUARD y declara 5 mutaciones medidas (5/5 caen, evidencia en `docs/master/evidencias/scrum951d/`).
 * Medido sobre la rama mezclada con `origin/main` = `988264d032840edcbf5b612d3d91d1c07e8f9f2f`.
 *
 * ⬆️ **22** (SCRUM-1179-B, 28-sep-2026): dos ficheros que YA declaraban ganan un test titulado
 * GUARD al añadir su control positivo — `scrum775-suelo-que-no-dispara.test.mjs` («…y un guard
 * opaco, metidos en el árbol real, salen») y `scrum808-el-arbol-que-queda-mutado.test.mjs` («el
 * meta-guard de antes de la red sale SIN RED; el de después, no»). Los dos ya estaban en el
 * denominador de declarantes; sólo cambia el subconjunto auto-titulado.
 * Medido sobre `origin/main` = `2b4db6a2948ba062909c38f3cac7e495c2b1e8cc` mezclado en la rama.
 *
 * ⬆️ **23** (SCRUM-1263, 29-sep-2026): `scrum834-puerta-avisador-rojo.test.mjs` pasa a DECLARAR
 * sus mutaciones (`MUTACIONES_QUE_ME_TUMBAN`, las dos de SCRUM-1263) y ya tenía tests titulados
 * GUARD («el guard SALTADO no es un guard verde…»). Entra al denominador y al subconjunto a la vez.
 * Medido sobre `origin/main` = `bd2964d9a4ebfc48a38f8d34cacc1db250ebd144` mezclado en la rama.
 *
 * ⬆️ **24** (SCRUM-1179-C, 29-sep-2026): entra `scrum1179c-censo-tactil-informativo.test.mjs`,
 * que declara su mutación y tiene un test titulado GUARD («las citas del guard ya no dicen…»).
 * Regenerado al mezclar la subida a 23 de SCRUM-1263 — no se eligió lado: se volvió a medir.
 *
 * ⬆️ **25** (SCRUM-1284, 29-sep-2026): entra `scrum1284-minutos-actions.test.mjs`, que declara
 * sus mutaciones y tiene un test que nombra el meta-guard en su título. Medido sobre `origin/main`
 * = `9977c40f2d36df05579f810866348d17719dd302` mezclado en la rama.
 *
 * ⬆️ **26** (SCRUM-1321, 1-oct-2026): `scrum836-ancla-de-mutacion-viva.test.mjs` pasa a DECLARAR
 * (la mutacion que apaga `ambiguedadDelAncla`) y ya tenia un test titulado GUARD («…se DENUNCIA,
 * con guard y fichero»). Medido sobre `origin/main` = `e9e71cab67574538943cd94392bdecf5f3dcbfa2`.
 *
 * ⬆️ **27** (SCRUM-1298, 1-oct-2026): entra `scrum1298-mesa-por-puesto.test.mjs`, que declara sus
 * mutaciones y nombra el guard en un título («el guard del segundo orquestador ve al equipo…»).
 * Medido sobre `origin/main` = `36f1eee3` mezclado en la rama.
 *
 * ⬆️ **28** (SCRUM-1343, 1-oct-2026): entra `scrum1343-un-hijo-que-no-arranca-es-ciego.test.mjs`,
 * que declara sus 14 mutaciones y tiene tests titulados GUARD («…lo que un guard SÍ dijo sigue
 * siendo rojo…»). Las dos ramas decían 27 y chocaron al mezclar: la cifra NO se eligió ni se sumó,
 * la dio este mismo test sobre el árbol fusionado con `origin/main` =
 * `762f4fbba51ea214fd6c2473baa577d69c088791`.
 *
 * ⬆️ **29** (SCRUM-1386, 1-oct-2026): `scrum976-guards-entrada-con-techo.test.mjs` pasa a DECLARAR
 * (seis mutaciones sobre `scripts/guards-entrada.mjs`) y ya nombraba los guards en un título. En su
 * rama decía 28, lo mismo que SCRUM-1343 en la suya; al mezclar, la cifra la dio este test sobre el
 * árbol fusionado con `origin/main` = `cae4c5cc6fb65aea21f7267525930ee44d8d4631`.
 *
 * ⬆️ **30** (SCRUM-1336, 1-oct-2026): entra `scrum1336-un-ciego-no-se-pinta-de-hallazgo.test.mjs`,
 * que declara sus 8 mutaciones y nombra los guards en sus títulos («…`guard-rastro-del-menu` sale
 * por `veredictoDe`…»). La cifra la dio este test sobre el árbol fusionado con `origin/main` =
 * `cadf00bcee699dc200ff142050986a62b692b3c4` (decía 29; subió a 30).
 *
 * ⬆️ **31** (SCRUM-1339d, 1-oct-2026): entra `scrum1339d-senal-de-nombres.test.mjs`, que declara
 * sus cinco mutaciones y nombra el meta-guard en un título («CASO REAL (meta-guard de main…»). En
 * su rama decía 30, lo mismo que SCRUM-1336 en la suya; al mezclar, la cifra la dio este test sobre
 * el árbol fusionado con `origin/main` = `b3b40554ed5441c285c780590a98d1665636e778`.
 *
 * ⬆️ **32** (SCRUM-1485, 6-oct-2026): entra `scrum1485-censo-rutas-de-maquina.test.mjs`, que declara
 * sus cuatro mutaciones y se nombra guard en un título («GUARD: en `tests/` ninguna ruta de
 * máquina…»). La cifra la dio este test sobre el árbol fusionado con `origin/main` =
 * `8f77f96dd12c0cc7cad87f94d166b58601741b5f` (decía 31; subió a 32).
 *
 * ⬆️ **33** (SCRUM-1302n, 14-oct-2026): `scrum1302m-el-total-y-la-leyenda.test.mjs` pasa a DECLARAR
 * (las cinco mutaciones de su banco, por el alta que pide SCRUM-1387). ⚠️ Cuenta como «titulado
 * GUARD» por una SUBCADENA: su título «el guardado sigue mandando…» casa con `/GUARD/i`; no se
 * llama guard a sí mismo. La cifra la dio este test sobre `origin/main` =
 * `cb30885dd69c4df7f33d3a0066fed93698926857` mezclado en la rama (decía 32; subió a 33).
 *
 * ⬆️ **34** (SCRUM-1257e, 14-oct-2026): entra `scrum1257e-modo-en-ajustes-tres-modos.test.mjs`, que
 * declara las cuatro mutaciones de su banco (SCRUM-1387). ⚠️ Cuenta como «titulado GUARD» por su caso
 * «el guard de navegador está declarado…», que NOMBRA al guard de navegador; el fichero no se llama
 * guard a sí mismo. La cifra la dio el obligatorio del PR #2439 sobre el merge con `origin/main`
 * (run 38534078867, «LA COBERTURA HA SUBIDO a 34»), y este test en local sobre la rama, base
 * `e2be1c9fda3b5ceac853b4d376f5664ac8e4df67` (decía 33; subió a 34).
 *
 * ⬇️ **30** (SCRUM-812d, 14-oct-2026): BAJA, y no porque nadie quitara una declaración: el matcher
 * contaba la SUBCADENA «guard», y desde hoy `seTitulaGuard` cuenta la PALABRA. Bajada aprobada por el
 * orquestador con una condición: que los que salen se nombren uno a uno. Son cuatro, los cuatro
 * declaran todavía, y ninguno se llama guard en un título:
 *   · `scrum1302m-el-total-y-la-leyenda.test.mjs` L146 — «el guardado sigue mandando…» (el importe
 *     guardado). Ya lo avisaba la entrada del 33.
 *   · `scrum880-el-empate-del-sello.test.mjs` L224 — «…recomputable desde el sello guardado».
 *   · `scrum951d-ensayo-instalacion.test.mjs` L110 — «la decisión guardada en la entrada del proyecto…».
 *     ⚠️ La entrada del 20 dice que este fichero «titula GUARD»: era esta misma subcadena.
 *   · `vigia-atascados.test.mjs` L573 — «la pasada lee reglas y checks, guarda el umbral…».
 * El total de titulados baja con ellos, de 303 a 154. Medido sobre `origin/main` =
 * `4f487bb177c42a7ee02042b0029f8c90b7e9e77e`. CONTROL POSITIVO: con el matcher viejo, los cuatro
 * vuelven a contarse y este trinquete da «HA SUBIDO a 34» (es la mutación ⑤ de abajo).
 *
 * ⬆️ **31** (SCRUM-1339r, 22-oct-2026): entra `scrum1339r-vigia-ciego-del-metaguard.test.mjs`, que
 * declara dos mutaciones sobre el vigía de `main`. Cuenta como «titulado GUARD» porque sus casos
 * nombran al «meta-guard»; el fichero es un test del vigía, no se llama guard a sí mismo. Este test
 * en local sobre la rama, base `75884928b170ec0ec02e35921426e5bd711cbb0f`: «LA COBERTURA HA SUBIDO a 31».
 *
 * ⬆️ **32** (SCRUM-1339u, 22-oct-2026): entra `scrum1339u-vigia-ciego-de-la-senal.test.mjs`, que
 * declara dos mutaciones sobre el vigía de `main`. Mismo motivo que el de arriba: un caso nombra al
 * «meta-guard». Este test en local sobre la rama, base `808af5b4466d2649a1006d4c554d1f22e7eba47c`:
 * «LA COBERTURA HA SUBIDO a 32».
 *
 * ⬆️ **33** (SCRUM-935d, 22-oct-2026, S3; regenerado al fundir main el 23-oct): entra
 * `scrum935d-el-corte-dice-lo-que-deja.test.mjs`, que declara cuatro mutaciones sobre el corte del
 * meta-guard. Las dos subidas a 32 (ésta y la de 1339u) chocaron al fundir; el número no se eligió
 * de un lado: este test en local sobre la rama fundida con `origin/main` = `6c8706dae`: «LA
 * COBERTURA HA SUBIDO a 33».
 *
 * ⬆️ **34** (SCRUM-1511h, 24-oct-2026): `scrum921c-firma-con-respaldo-en-codigo.test.mjs` pasa a
 * declarar una mutación (`MUTACIONES_QUE_ME_TUMBAN`, sobre `_respaldo-de-firma.mjs`) y sus casos
 * nombran al «meta-guard». Medido por el CI sobre la fusión con main, run 40088626951, job
 * meta-guard/build+tests: «LA COBERTURA HA SUBIDO a 34 (el suelo decía 33)».
 *
 * ⬆️ **35** (SCRUM-1603b, 24-oct-2026): entra `scrum1603-el-banco-mide-con-la-fuente-del-panel.test.mjs`,
 * que declara sus mutaciones y sus casos dicen CIEGO. Medido en local sobre la fusión con main
 * (`def9d33d3f973dc75bfd7076478523ea1ac06afe`, rama en `925b0ab44c6b819bb0f641a3c71afa2169807762`):
 * «LA COBERTURA HA SUBIDO a 35 (el suelo decía 34)», con el fichero nuevo en la lista.
 *
 * ⬆️ **36** (SCRUM-1404g, 26-oct-2026): entra `scrum1404g-el-409-del-pendiente-de-sellado.test.mjs`,
 * que declara sus mutaciones (`MUTACIONES_QUE_ME_TUMBAN`, 6) y cuenta como «titulado GUARD» por su
 * caso «guard de J5…». Lo dio el obligatorio del PR #2896 («LA COBERTURA HA SUBIDO a 36 (el suelo
 * decía 35)»). Re-medido en local con el lector de este fichero: sobre `origin/main` =
 * `268eb55ddf33547063a620009e505e4ed833ba35` da 35, y sobre la rama (`1afa6fb8d23a69c7f8ac2f56b564069e8b010123`)
 * da 36; la única diferencia entre las dos listas es el fichero nuevo. Población: 1.528 ficheros de test.
 *
 * ⬆️ **37** (SCRUM-1620, 27-oct-2026, S3): entra `scrum1620-el-censo-por-partes.test.mjs`, que declara
 * cinco mutaciones sobre el reparto del meta-guard en partes y cuenta como «titulado GUARD». Medido en
 * local con este mismo test sobre la rama `scrum-1620-metaguard-por-partes`, fundida con `origin/main` =
 * `efe2cc598dabd3072b650284e5be1b4aa36a0463`: «LA COBERTURA HA SUBIDO a 37 (el suelo decía 36)», con
 * el fichero nuevo en la lista.
 *
 * ⬆️ **38** (SCRUM-1620b, 29-oct-2026, S5): entra `scrum1620b-la-matriz-del-ci.test.mjs`, que declara
 * cinco mutaciones sobre la matriz de `ci.yml` y el recuento de guards juzgados, y cuenta como
 * «titulado GUARD». Medido en local con este mismo test sobre la rama `scrum-1620b-matriz-ci`, base
 * `origin/main` = `c93f26a765313ce7834ecf276ddc3c09673527cc`: «LA COBERTURA HA SUBIDO a 38 (el suelo
 * decía 37)», con el fichero nuevo en la lista.
 *
 * ⬆️ **39** (SCRUM-1643, 12-nov-2026): entra `scrum1643-informativo-cancelado-no-decide.test.mjs`, que
 * declara mutaciones sobre el vigía de main y cuenta como «titulado GUARD». Medido en el job
 * `meta-guard · parte 1 de 3` del run 43211175618 (merge de `b28a113831fa` con `ec7e19e64eab`):
 * «LA COBERTURA HA SUBIDO a 39 (el suelo decía 38)», con el fichero nuevo en la lista.
 *
 * ⬆️ **40** (SCRUM-1547b, 12-nov-2026): entra `scrum497-dato-personal-no-sobrevive.test.mjs`, que con
 * el trinquete de clasificación total declara mutaciones y cuenta como «titulado GUARD». Medido en el
 * job `build + tests` del run 43213903214 (rama sobre `c8195b2608c3`: «HA SUBIDO a 39 (el suelo decía
 * 38)», con scrum497 en la lista) y en local tras `git merge origin/main` = `ff2af3368930`: «LA
 * COBERTURA HA SUBIDO a 40 (el suelo decía 39)».
 *
 * ⬆️ **41** (SCRUM-1765a, 18-nov-2026, J6): entra `scrum1324-nadie-vigila-el-silencio.test.mjs`, que
 * declara las quince mutaciones del banco retirado `evidencias/SCRUM-1324/mutar.mjs`. Medido en local
 * con este mismo test sobre la rama `scrum-1765a-banco-1324-al-catalogo`, fundida con `origin/main` =
 * `29f570bba0b8d45540f14065f029571b13080b37`: «LA COBERTURA HA SUBIDO a 41 (el suelo decía 40)», con el
 * fichero nuevo en la lista.
 *
 * ⬆️ **42** (SCRUM-1765c, 19-nov-2026, J6): entra `scrum1392-un-hallazgo-visto-no-caduca.test.mjs`, que
 * declara las seis mutaciones del banco retirado `evidencias/scrum1392/mutar.mjs`. Medido en local con
 * este mismo test sobre la rama `scrum-1765c-banco-1392-al-catalogo`, sobre `origin/main` =
 * `e37a7051f87b195ceeae4852c56a02bc0d218438`: «LA COBERTURA HA SUBIDO a 42 (el suelo decía 41)», con el
 * fichero nuevo en la lista.
 *
 * ⬆️ **43** (SCRUM-1801, 24-nov-2026, J6): entra `scrum1801-guard-rama-con-numero.test.mjs`, que se titula
 * guard y declara sus mutaciones. Medido por el CI sobre el merge de la PR #3352 con `origin/main` =
 * `17fbc935191f31272f51c47a436ba9ed542a2b58` (run 45316312123): «LA COBERTURA HA SUBIDO a 43 (el suelo
 * decía 42)», con el fichero nuevo en la lista. No medido en local.
 *
 * ⬆️ **44** (SCRUM-1827b, 24-nov-2026, J6): entra `scrum1827-guard-rama-sin-typescript.test.mjs`, que se
 * titula guard y declara sus mutaciones. Medido en local con este mismo test sobre la rama
 * `scrum-1827b-suelo-de-812` (punta `1604f47c9a2c00fcae0355d17fc0c2895f51fc2b`, que lleva dentro
 * `origin/main` = `3bbce2b4045d2065da480af9c3564843e410e454`): «LA COBERTURA HA SUBIDO a 44 (el suelo
 * decía 43)», con el fichero nuevo en la lista. El obligatorio del PR #3376 (run 45387498344) cayó en
 * este mismo caso; eso lo leyó el orquestador, y la cifra de ese run no la he leído.
 *
 * ⬆️ **45** (SCRUM-1846b, 25-nov-2026, J6): entra `scrum1846-arranque-sin-dist-sale-2.test.mjs`, que se
 * titula guard y declara sus mutaciones. Medido en local con este mismo test sobre la rama
 * `scrum-1846-arranque-sin-dist-sale-2` (punta `fa029a9ded2263f08c909704155774acb8fd03aa`, que lleva
 * dentro `origin/main` = `e28f3582ec13e3c6102245a33bab02e4e7fa2370`): «LA COBERTURA HA SUBIDO a 45 (el
 * suelo decía 44)», con el fichero nuevo en la lista. Es el mismo rojo del obligatorio del PR #3432,
 * según el orquestador; ese run no lo he leído.
 *
 * ⬆️ **46** (SCRUM-1798c, 25-nov-2026, S3): entra `scrum1798c-meta-guard-ve-los-guards-de-navegador.test.mjs`,
 * que se titula guard y declara sus mutaciones. Medido en local con este mismo test sobre la rama
 * `scrum-1798c-medidor-mutaciones`, nacida de `origin/main` = `77c000deadc9fa6b80ae97b6b02752e18b2c9392`:
 * «LA COBERTURA HA SUBIDO a 46 (el suelo decía 45)», con el fichero nuevo en la lista.
 *
 * ⬆️ **47** (SCRUM-1534a, 27-nov-2026, J6; lo anota el orquestador J en el relevo del CI): entra
 * `scrum1534a-obligatorios-avisan-con-un-rojo.test.mjs`, que se titula guard y declara sus mutaciones.
 * Medido en el obligatorio del PR #3498 (run 46003102615) sobre la rama
 * `scrum-1534a-obligatorios-avisan-con-un-rojo` (punta `1f87c15e82acd62881fe6b9ce5215b653aaa8174`, nacida de
 * `origin/main` = `ba521b73339f1e56972c301a372101c8422f5120`): «LA COBERTURA HA SUBIDO a 47 (el suelo
 * decía 46)», con el fichero nuevo en la lista.
 *
 * ⬆️ **48** (SCRUM-1923, 3-dic-2026, S3): entra `scrum1923-telefono-de-reloj.test.mjs`, que se titula
 * guard y declara sus mutaciones. Medido en el obligatorio del PR #3562 (run 47179595848, «LA COBERTURA
 * HA SUBIDO a 48 (el suelo decía 47)») y otra vez en local con este mismo test sobre la rama
 * `scrum-1923-flakies-1405c-scrum50` tras mergear `origin/main` = `453b6b42e29201cc3acff87f536464681f7140bb`:
 * el mismo 48, con el fichero nuevo en la lista.
 *
 * ⬆️ **49** (SCRUM-1953, 4-dic-2026, J2): entra `scrum1953-la-puerta-corta-las-ocho-vias.test.mjs`, que se
 * titula guard y declara sus mutaciones. Medido en el obligatorio del PR #3584 (run 47381757102, «LA
 * COBERTURA HA SUBIDO a 49 (el suelo decía 48)») y otra vez en local con este mismo test sobre la rama
 * `scrum-1953-puerta-en-whatsapp` tras mergear `origin/main` = `69327a83897ba07adef8f8687d12dd6c0459ea43`:
 * el mismo 49, con el fichero nuevo en la lista.
 *
 * ⬆️ **50** (SCRUM-1960, 11-dic-2026, J2): entra `scrum1960-el-bot-respeta-el-silencio.test.mjs`, que se
 * titula guard y declara sus mutaciones. Medido en el obligatorio del PR #3653 (run 48828453859, «LA
 * COBERTURA HA SUBIDO a 50 (el suelo decía 49)») y otra vez en local con este mismo test sobre la rama
 * `scrum-1960-el-bot-pasa-customerid` tras mergear `origin/main` = `bdd3c0322d58b9bcf2e48d0419a58fc6ec1c7ce2`:
 * el mismo 50, con el fichero nuevo en la lista.
 *
 * ⬆️ **51** (SCRUM-2084, 17-dic-2026, S5): entra `scrum2084-contraste-mide-en-reposo.test.mjs`, que se
 * titula guard y declara sus mutaciones. Medido en el `pre-push` local («LA COBERTURA HA SUBIDO a 51 (el
 * suelo decía 50)») sobre la rama `scrum-2084-contraste-espera-por-estado` tras mergear `origin/main` =
 * `83b209afb975c8514a9968252714d7c620f72945`: 51, con el fichero nuevo en la lista.
 *
 * ⬆️ **52** (SCRUM-2031b, 21-dic-2026, S3): entra `scrum2031b-la-partida-fija-no-caduca.test.mjs`, que nombra
 * al guard en su título y declara sus mutaciones. Medido en el `pre-push` local («LA COBERTURA HA SUBIDO a 52
 * (el suelo decía 51)») sobre `origin/main` = `e7a71c1789201fbfdef36f2187be8a276b689776`: 52, con el fichero
 * nuevo en la lista.
 *
 * ⬆️ **53** (SCRUM-2129, 23-dic-2026, S3): entra `scrum2129-plazo-por-avance.test.mjs`, que nombra a los guards
 * en un título y declara sus mutaciones. Medido en local («LA COBERTURA HA SUBIDO a 53 (el suelo decía 52)»)
 * sobre `origin/main` = `141ab98a38b53c43d1866da24e914359ff610268`: 53, con el fichero nuevo en la lista.
 *
 * ⬆️ **54** (SCRUM-1603d, 23-dic-2026, S3): entra `scrum1603d-el-guard-imprime-la-caja.test.mjs`, que nombra al
 * guard en un título y declara sus mutaciones. Medido en local («LA COBERTURA HA SUBIDO a 54 (el suelo decía 53)»)
 * sobre `origin/main` = `c3488b3da5bcbd266fcff09e5bcc029534f64f94`: 54, con el fichero nuevo en la lista.
 *
 * ⬆️ **55** (SCRUM-1603e, 23-dic-2026, S3): entra `scrum1603e-la-cifra-de-un-guard-verde-sale-en-el-log.test.mjs`,
 * que nombra al guard en un título y declara sus mutaciones. Medido en local («LA COBERTURA HA SUBIDO a 55 (el
 * suelo decía 54)») sobre la rama de 1603d, `79b8fdcc1af239dcef355373b2ba29d8344a4681`: 55, con el fichero nuevo en la lista.
 *
 * ⬆️ **55** (SCRUM-1887, 23-dic-2026, S5): `scrum932-el-turno-tiene-mecanismo.test.mjs`, que ya nombraba al guard de
 * host en un título, pasa a declarar su mutación. Medido en local tras el merge («LA COBERTURA HA SUBIDO a 55 (el
 * suelo decía 54)») sobre `origin/main` = `13b8c10dd841b4f96b542567003c475088c9d1c1`: 55, con ese fichero en la lista.
 *
 * ⬆️ **56** (SCRUM-1887, 23-dic-2026, merge con main): las dos subidas a 55 de arriba se hicieron por separado
 * (1603e en main, 1887 en su rama) y cada una contaba su fichero sin el del otro; al juntarlas entran los dos,
 * `scrum1603e-la-cifra-de-un-guard-verde-sale-en-el-log.test.mjs` y `scrum932-el-turno-tiene-mecanismo.test.mjs`.
 * Medido en local con este mismo test sobre el merge de la rama `5ad09ead40565ba8b8898247ee11919950426123` con
 * `origin/main` = `3b17532318a1bbe8c172dfa2a387611278f520e3` («LA COBERTURA HA SUBIDO a 56 (el suelo decía 55)»):
 * 56, con los dos ficheros en la lista.
 *
 * ⬆️ **57** (SCRUM-2148, 23-dic-2026, S3): entra `scrum2148-preparado-cae-sin-envio.test.mjs`, que nombra a los
 * guards en un título y declara sus mutaciones. Medido en local («LA COBERTURA HA SUBIDO a 57 (el suelo decía
 * 56)») sobre `origin/main` = `26d4ac4da71e1cdbb84454caf886517ae02f75cb`: 57, con el fichero nuevo en la lista.
 *
 * ⬆️ **58** (SCRUM-2004, 24-dic-2026, S5): entra `scrum2004-vigilantes-de-consultoria.test.mjs`, que nombra a los
 * guards en un título y ahora declara sus mutaciones. Medido en local («LA COBERTURA HA SUBIDO a 58 (el suelo
 * decía 57)») sobre `origin/main` = `30528cce9724cdf48442ffbec9b6276f0ecb4f75`: 58, con ese fichero en la lista.
 *
 * ⬆️ **59** (SCRUM-1058d, 26-dic-2026, J2): entra `scrum878-poblacion-del-guard-29.test.mjs`, que ya nombraba a
 * los guards en un título y ahora declara sus mutaciones (commit `fce536ac0`: en `origin/main` declara 0, en la
 * rama 2). Medido en local («LA COBERTURA HA SUBIDO a 59 (el suelo decía 58)») sobre la rama
 * `74f8217525eb45c7f3b6e82eb7de2a66f6904cdf`, con `origin/main` = `58a354ed675862182de4a34daa9df2f4272eaf6c`:
 * 59, con ese fichero en la lista.
 * ═════════════════════════════════════════════════════════════════════════════════════════════
 */
export const SUELO_GUARD_QUE_DECLARAN = 59;

// ─────────────────────────────────────────────────────────────────────────────────────────────
// ① SUELO · ¿he mirado algo? Un cero de población no es «no hay»: es «no he mirado».
// ─────────────────────────────────────────────────────────────────────────────────────────────
test('SCRUM-812 · 🔴 SUELO del GUARD: sobre población CERO se declara CIEGO, no cero', () => {
  // El suelo es una función pura a propósito: así se le puede exigir el rojo en milisegundos, sin
  // pagar los minutos del trabajo entero. Un suelo al que nadie ha visto caer es una decoración.
  const motivo = sueloDePoblacion({ poblacion: 0 });
  assert.ok(motivo, '🔴 con CERO ficheros leídos el suelo calla, así que el censo publicaría un '
    + '«0 declarantes» que en realidad significa «no he mirado nada».');
  assert.match(motivo, /no he mirado nada/,
    '🔴 el motivo no distingue «no hay» de «no he mirado», que es la distinción entera.');

  // CONTROL POSITIVO: con población, el suelo calla.
  assert.equal(sueloDePoblacion({ poblacion: 1 }), null,
    '🔴 el suelo salta con población válida: sería un CIEGO permanente.');

  // Y el lector oficial VE el árbol de verdad — si esto fuera 0, todo lo de abajo sería una
  // tautología sobre el vacío.
  assert.ok(HOY.poblacion > 100,
    `🔴 CIEGO: el lector oficial sólo ve ${HOY.poblacion} ficheros en \`tests/\`.`);
  assert.ok(HOY.declarantes > 0 && HOY.titulados > 0,
    `🔴 CIEGO: declarantes=${HOY.declarantes}, titulados=${HOY.titulados}. Con un cero ahí, el `
    + 'rótulo de abajo no describe nada.');
});

// ─────────────────────────────────────────────────────────────────────────────────────────────
// ② EL GUARD DEL RÓTULO · la palabra y el denominador
//
// Se ejerce sobre cifras FABRICADAS, no sobre el árbol: un guard que necesita que el árbol tenga
// un número concreto para probarse se rompe cada vez que el árbol crece.
// ─────────────────────────────────────────────────────────────────────────────────────────────
const FABRICADO = {
  poblacion: 900, declarantes: 80, declaraciones: 240, titulados: 200, tituladosQueDeclaran: 20,
};

test('SCRUM-812 · 🔴 GUARD del rótulo: dice DECLARANTES y publica su DENOMINADOR', () => {
  const [primera] = rotuloDelCenso(FABRICADO);

  assert.match(primera, /ficheros DECLARANTES/,
    '🔴 el rótulo ha vuelto a llamar «guards» a los que DECLARAN. Es el defecto de SCRUM-812: el '
    + 'instrumento cuenta bien y nombra mal, y «N guards · mudas 0» se lee como «todos los '
    + 'guards están cubiertos».');
  assert.doesNotMatch(primera, /\d+ guards/,
    '🔴 el rótulo vuelve a decir «N guards». Nadie confunde «declarantes» con «todos»; «guards» '
    + 'sí se confunde, y por eso no puede volver.');
  // El denominador, y que sea el de VERDAD y no un literal: se pide el que se le pasó.
  assert.match(primera, /de 900 ficheros de test/,
    '🔴 el rótulo ha perdido su denominador. «80 declarantes» sin «de 900» es un numerador '
    + 'suelto: no se puede saber si cubre el árbol o una esquina (A3).');
  assert.match(primera, /\(9 %\)/,
    '🔴 falta el porcentaje derivado. 80 de 900 es 9 %: si no sale, el lector tiene que dividir.');
});

test('SCRUM-812 · 🔴 EL QUE DECIDE: el subconjunto auto-declarado lleva su LÍMITE PEGADO', () => {
  const lineas = rotuloDelCenso(FABRICADO);
  const texto = lineas.join('\n');

  // El subconjunto, como cifra propia.
  assert.match(texto, /subconjunto AUTODECLARADO/,
    '🔴 el subconjunto auto-declarado ya no se publica con su nombre, así que sus cifras se leen '
    + 'como si fueran del censo general.');
  assert.match(texto, /200 ficheros se titulan GUARD/,
    '🔴 el subconjunto no publica su propio denominador.');

  // 🔴 Y SU LÍMITE, que es lo que decide. Un subconjunto sin su límite al lado se lee como un
  // censo — el mismo defecto que la primera línea, dos líneas más abajo.
  assert.match(texto, /DÉBIL EN LAS DOS DIRECCIONES/,
    '🔴 el rótulo publica el subconjunto SIN decir que la señal es débil en las dos direcciones. '
    + 'Entonces «200 se titulan guard · 20 declaran» se lee como «hay 200 guards y 180 sin '
    + 'cubrir», y ninguna de las dos cosas está medida.');
  // La otra dirección, DERIVADA y no pegada a mano: 80 declarantes − 20 titulados = 60.
  assert.match(texto, /60 declaran SIN llamarse guard/,
    '🔴 falta la mitad del límite: que la mayoría de los que declaran NO se llaman guard. Sin '
    + 'eso, «20 de 200» parece la cobertura de los guards, y no lo es.');
  assert.match(texto, /no está definido en el árbol/,
    '🔴 el rótulo ya no dice que «guard» no está definido en el árbol. Publicar «X de Y guards» '
    + 'sin esa definición es cometer dentro del instrumento el defecto que vino a denunciar.');

  // SUELO del control: si `rotuloDelCenso` devolviera una sola línea, los `match` de arriba
  // podrían pasar todos sobre un texto que no publica nada aparte.
  assert.equal(lineas.length, 3,
    `🔴 el rótulo ya no son tres líneas (${lineas.length}): la del censo, la del subconjunto y la `
    + 'del límite. Si se fusionan, el límite deja de estar PEGADO al subconjunto.');
});

// ─────────────────────────────────────────────────────────────────────────────────────────────
// ③ EL TRINQUETE
// ─────────────────────────────────────────────────────────────────────────────────────────────
test('SCRUM-812 · 🔴 EL TRINQUETE del GUARD: la cobertura auto-declarada NO BAJA', () => {
  const lista = tituladosQueDeclaran();

  assert.ok(
    lista.length >= SUELO_GUARD_QUE_DECLARAN,
    `🔴 LA COBERTURA AUTO-DECLARADA HA BAJADO: ${lista.length} ficheros se titulan GUARD y `
      + `declaran, y el suelo es ${SUELO_GUARD_QUE_DECLARAN}.\n\n`
      + '  Alguien ha QUITADO una declaración de un fichero que se llama guard a sí mismo, o ha\n'
      + '  quitado el título. Las dos cosas retiran cobertura, y el meta-guard seguiría en verde\n'
      + '  porque su censo sólo mira a los que declaran: el que se va desaparece del\n'
      + '  denominador en vez de contar como hueco. Eso es el defecto de SCRUM-812 en marcha.\n\n'
      + '  ⛔ Y NO bajes el suelo: eso es apagar el aviso, no atenderlo.\n',
  );

  // Y si SUBE, se anota — un suelo que se queda por debajo del real es decoración, y esto está
  // medido en el propio árbol: `SUELO_GUARDS` dice 20 cuando la realidad son 81, y por eso ya no
  // puede cazar nada. Un trinquete no prohíbe el futuro; obliga a que pase por una decisión.
  assert.equal(
    lista.length, SUELO_GUARD_QUE_DECLARAN,
    `✋ LA COBERTURA HA SUBIDO a ${lista.length} (el suelo decía ${SUELO_GUARD_QUE_DECLARAN}). Es `
      + 'buena noticia y hay que ANOTARLA: sube `SUELO_GUARD_QUE_DECLARAN` y re-ancla su fecha y '
      + 'su sha en el comentario de arriba. Un suelo que se queda por debajo del real deja hueco '
      + 'para volver a bajar sin aviso — es lo que le pasó a `SUELO_GUARDS`, que dice 20 sobre un '
      + `árbol de ${HOY.declarantes} declarantes.\n  Los que hay hoy:\n    · `
      + lista.join('\n    · '),
  );
});

test('SCRUM-812d · 🔴 el título se cuenta por PALABRA: «guarda» y «guardado» no son un guard', () => {
  // Fabricado y no del árbol, como el rótulo: el caso no puede depender de qué títulos haya hoy.
  const titulo = (t) => `test('${t}', () => {});`;
  for (const t of ['el guardado sigue mandando', 'el sello guardado', 'la decisión guardada',
    'guarda el umbral', 'lo guardé ayer', 'la guardia']) {
    assert.equal(seTitulaGuard(titulo(t)), false,
      `🔴 «${t}» cuenta como «se titula GUARD». Es la subcadena de guardar: así entraron en el `
      + 'trinquete cuatro ficheros que nunca se llamaron guard (SCRUM-812d).');
  }
  // CONTROL POSITIVO: si esto no cuenta nada, el bucle de arriba pasaría con un matcher muerto.
  for (const t of ['GUARD: en tests/ ninguna ruta', 'el guard de navegador está declarado',
    'CASO REAL (meta-guard de main', 'los guards caen', 'guard_dangerous bloquea']) {
    assert.equal(seTitulaGuard(titulo(t)), true,
      `🔴 «${t}» ya NO cuenta como «se titula GUARD»: el matcher se ha quedado ciego, y el `
      + 'trinquete bajaría sin que nadie quitara nada.');
  }
});

test('SCRUM-812 · 🔴 mi ancla ④ muta la CONSTANTE, no el texto que la cita', () => {
  // El ancla de la mutación ④ aparece DOS veces en este fichero, y por construcción: la línea de
  // la constante, y la propia declaración que la copia para poder mutarla. El meta-guard hace
  // `texto.replace(de, a)`, que toma la PRIMERA — así que el ORDEN decide cuál se muta.
  //
  // 🔴 Si alguien moviera `MUTACIONES_QUE_ME_TUMBAN` por encima de la constante, la mutación
  // reescribiría el texto de la declaración, la constante seguiría en su valor, el trinquete
  // seguiría en verde y el veredicto saldría **MUDO** — acusando a este guard de no vigilar algo
  // que sí vigila. Es el defecto de SCRUM-839e (mutar un sitio por el que el test no pasa), y
  // aquí se cierra por el orden en vez de por la suerte.
  //
  // 🔴 SCRUM-812c · la comprobación ya NO vive aquí: la hace `ocurrenciasDelAncla`, en el módulo
  // dueño del contrato de mutación. Aquí vivía una copia, y `scrum758` necesitaba otra — dos
  // copias de la misma comprobación son la próxima contradicción con fecha puesta.
  const yo = fs.readFileSync(fileURLToPath(import.meta.url), 'utf8');
  const ANCLA = `export const SUELO_GUARD_QUE_DECLARAN = ${SUELO_GUARD_QUE_DECLARAN};`;
  const { veces, primeraEnLineaPropia } = ocurrenciasDelAncla(yo, ANCLA);

  // SUELO del control: que el ancla exista DOS veces, o lo de abajo sería cierto sobre la nada.
  assert.equal(veces, 2, `🔴 el ancla aparece ${veces} veces y se esperaban 2 (la constante y su `
    + 'declaración). Si aparece 1, la declaración ha dejado de citarla y la mutación ④ está '
    + 'CIEGA; si aparece 3, hay una copia de más y `replace` puede tocar cualquiera.');

  // EL QUE DECIDE: la PRIMERA ocurrencia es la línea de la constante. La copia de la declaración
  // va indentada dentro del array, así que nunca empieza en línea propia.
  assert.ok(primeraEnLineaPropia,
    '🔴 la PRIMERA ocurrencia del ancla ya no es la declaración de la constante: está indentada, '
    + 'o sea que es la copia de dentro de `MUTACIONES_QUE_ME_TUMBAN`. La mutación ④ mutaría ese '
    + 'texto en vez de la constante, el trinquete no caería y el meta-guard diría MUDO de un '
    + 'guard sano. Deja la constante ANTES del array.');
});

// ═════════════════════════════════════════════════════════════════════════════════════════════
// LA MUTACIÓN QUE ME TUMBA (SCRUM-745)
//
// Las cuatro primeras imitan el defecto de este ticket, cada una por su lado: el nombre, el
// denominador, el límite y el trinquete; la quinta (SCRUM-812d), el matcher que infla el subconjunto. Ninguna es un cambio cosmético — todas hacen que el instrumento
// vuelva a publicar una cifra que se lee mejor de lo que es.
// ═════════════════════════════════════════════════════════════════════════════════════════════
export const MUTACIONES_QUE_ME_TUMBAN = [
  {
    // ① El nombre vuelve atrás: cuenta a los declarantes y los llama «guards».
    fichero: 'scripts/meta-guard-mutaciones.mjs',
    de: 'censo · ${declarantes} ficheros DECLARANTES de ${poblacion} ficheros de test ',
    a: 'censo · ${declarantes} guards de ${poblacion} ficheros de test ',
    cae: 'SCRUM-812 · 🔴 GUARD del rótulo: dice DECLARANTES y publica su DENOMINADOR',
  },
  {
    // ② El límite se cae del rótulo y el subconjunto se queda solo, leyéndose como un censo.
    fichero: 'scripts/meta-guard-mutaciones.mjs',
    de: 'la señal es DÉBIL EN LAS DOS DIRECCIONES',
    a: 'la señal es buena',
    cae: 'SCRUM-812 · 🔴 EL QUE DECIDE: el subconjunto auto-declarado lleva su LÍMITE PEGADO',
  },
  {
    // ③ El suelo de población deja de distinguir «no hay» de «no he mirado»: sobre un `tests/`
    // vacío el censo publicaría «0 declarantes» como si fuera un dato del árbol.
    fichero: 'scripts/meta-guard-mutaciones.mjs',
    de: '  if (poblacion > 0) return null;',
    a: '  return null; // el suelo ya no distingue «no hay» de «no he mirado»',
    cae: 'SCRUM-812 · 🔴 SUELO del GUARD: sobre población CERO se declara CIEGO, no cero',
  },
  {
    // ④ El trinquete se afloja una unidad: deja hueco para que la cobertura baje sin aviso.
    fichero: 'tests/scrum812-el-rotulo-declara-su-poblacion.test.mjs',
    de: 'export const SUELO_GUARD_QUE_DECLARAN = 59;',
    a: 'export const SUELO_GUARD_QUE_DECLARAN = 58;',
    cae: 'SCRUM-812 · 🔴 EL TRINQUETE del GUARD: la cobertura auto-declarada NO BAJA',
  },
  {
    // ⑤ SCRUM-812d · el matcher vuelve a la subcadena: «guardado» vuelve a contar como guard.
    fichero: 'scripts/meta-guard-mutaciones.mjs',
    de: '[^`\'"]*GUARDS?(?![a-záéíóúüñ])/i',
    a: '[^`\'"]*GUARD/i',
    cae: 'SCRUM-812d · 🔴 el título se cuenta por PALABRA: «guarda» y «guardado» no son un guard',
  },
];
