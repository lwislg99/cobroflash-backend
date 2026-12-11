# SCRUM-2039 · nunca-mas.md, lecciones compartidas de los dos equipos

**Medido contra:** `origin/main` = `18dc354cc197faf1f42210ed825ec1d501c004b2` · 2026-12-11T13:17:25Z
A9: comprobación → `tests/scrum996d-a1-no-regenera-a-ciegas.test.mjs`

**Fecha:** 11-dic-2026 · **Carril:** S0 (normas y documentos del equipo) · **Gate:** commit LOCAL; el push lo
hace el orquestador después de revisar el diff

## La orden

Encargo del orquestador de Luis a la S0, 11-dic-2026. El fundador lo pidió ese día a las 13:12Z en el panel:
lo aprendido no debe viajar en mensajes sueltos entre orquestadores, sino en un único documento que lean los dos
equipos. El encargo trae las siete lecciones; ninguna sale de otro sitio.

## Lo que cambia

| fichero | qué |
|---|---|
| `docs/equipo/nunca-mas.md` | NUEVO. Siete lecciones con cinco campos cada una: qué pasó (fecha) · por qué importa · la regla · el mecanismo · quién lo vigila. Donde la regla ya estaba escrita, enlaza (regla 35) |
| `docs/equipo/00-normas-comunes.md` | UNA línea en A1, justo después del bloque de órdenes y de su primera frase: LECTURA OBLIGATORIA de `nunca-mas.md`. Va en A1 y no en la cabecera porque `norma.mjs --arranque` no imprime la cabecera y A1 sí. Ninguna otra norma cambia |
| `docs/equipo/dos-equipos.md` | §3.3: fila de dueño de `nunca-mas.md` → S0 |
| `.claude/carriles.json`, `.claude/rules/carril-s0.md` | REGENERADOS con `node scripts/carriles.mjs generar` |

`CLAUDE.md` NO se toca: es derivado del máster (regla 35) y ya manda a `norma.mjs --arranque`, que imprime A1.

## Lo que se comprobó antes de escribir

- Ninguna rama remota con «nunca» (`git ls-remote --heads origin`) y ningún ticket previo en Jira.
- Los mecanismos de las entradas 1, 2 y 6 existen, leídos en el código del panel (fuera de este repositorio):
  `decir.mjs` sale con «NO DICHO» si el mensaje habla de una tarjeta sin `--tarjeta=<id>` existente;
  `server.mjs` crea `auto-espera-<puesto>` con `ESPERA_MIN = 5` y el botón «Avisa al jefe»; el botón de modo de
  `index.html` escribe «Ahora: modo …» al pulsarlo.
- El reparto de la versión 1.8 «Banco de la IA» al equipo de Javier consta en la tarjeta del panel donde el
  fundador eligió el reparto.
- Reglas ya escritas que se ENLAZAN en vez de copiarse: `limites-del-fundador.md` («CÓMO VIAJA UN «SÍ» DEL
  FUNDADOR»), `orquestador-autonomo.md` §3, §5bis.5 y §7, `dos-equipos.md` §1, §3 y §4,
  `docs/producto/DECISIONES-DEL-FUNDADOR.md`, `cicatrices/S0.md` (18-oct), A8, A13 y A21 de
  `00-normas-comunes.md`. En `docs/ERRORES_ASESOR.md` no hay ninguna de las siete.
- No hay guard de lenguaje claro para `docs/equipo/` en la casa (buscado por nombre en `tests/` y `scripts/`).

## Lo que me salió mal (A9)

Puse la línea como PRIMERA de A1, delante del bloque de órdenes. `tests/scrum996d-a1-no-regenera-a-ciegas.test.mjs`
exige que A1 abra con ese bloque y cayó en rojo en mi árbol, antes de empujar («la A1 debería abrir con ≥ 2 órdenes
y veo 0»). Lo arreglé moviendo la línea, sin tocar el test (regla 41). Ya lo impide ese test.

## Pruebas

- `npm run guards:entrada`
- `node scripts/carriles.mjs comprobar`
- `tests/scrum1295-carriles.test.mjs`, `tests/scrum996-suelo-de-arranque.test.mjs`,
  `tests/scrum996d-a1-no-regenera-a-ciegas.test.mjs`, `tests/scrum514-aprobado-y-aplicado.test.mjs`,
  `tests/scrum2019-puestos-s6-s7.test.mjs`, `tests/scrum1294-a9-leccion-en-a10.test.mjs`
