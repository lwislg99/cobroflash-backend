---
name: verificar-antes-de-hecho
description: Bucle de verificación ANTES de decir «hecho», «verde», «entregado» o «se puede cerrar» en YaQu. Usar al acabar una pieza de código o de docs, antes de empujar, antes de escribir el informe de entrega y antes de mover un ticket. Ordena las comprobaciones de la casa (build, tests con población, guards:entrada, diff, registro, aceptación, destino, check del push, regla 42) y da el parte en un formato fijo, con lo LOCAL separado de lo comprobado en DESTINO.
---

# Verificar antes de decir «hecho»

> Derivada del máster y de las normas comunes (regla 35). Aquí va solo el ORDEN y el PARTE; el
> porqué de cada paso vive en A3, A6, A8, A19 y la regla 42. Si esto y ellas divergen, ganan ellas.

**La idea que traemos de fuera:** un verificador que solo pide «todo en verde» se gana borrando el
test. Por eso cada vuelta lleva dos mitades: el criterio de HECHO **y la frontera** (lo que no vale
hacer para llegar a él). Y lo local no es el destino: un verde en tu árbol no dice nada de yaqu.app.

## Frontera — lo que no se hace para que salga verde
- Tocar un guard o un test para que pase: se arregla el código (regla 41, A7).
- Despachar un rojo como «preexistente» o «no relacionado» sin la prueba: el MISMO test rojo en
  `origin/main` sin tu cambio, con su comando y su salida.
- Recortar la salida para leerla (`| tail`, `| grep`): el código de salida pasa a ser el del recorte (A3).
- Dar por corrido un test gateado que se saltó (CLAUDE.md, «Comandos»: los `# SKIP`).

## Las fases, en orden — se para en la primera roja
1. **Build.** `npm run build` y su código de salida ANTES que cualquier test (A6). Roto = nada vale.
2. **Tests de lo que tocaste**, con población: «N de N», nunca «0 fallos» a secas. Si toca suite
   completa, antes la lista de A6 casilla a casilla (color, turno, memoria, TAP fuera del árbol).
3. **`npm run guards:entrada`** después del ÚLTIMO cambio, registro incluido. Si escribes el registro
   después, se repite.
4. **Diff contra la merge-base**, no contra la punta: `git diff origin/main...HEAD --stat`. ¿Hay algo
   que no pidió el encargo? ¿Un fichero de otro carril (§11bis de `docs/equipo/orquestador.md`)? ¿Un
   `style=`, un texto sin firma, `prisma/schema.prisma`, el camino de emisión? → fuera, o STOP.
5. **Registro** `docs/master/SCRUM-<n>.md`: ancla «Medido contra» (SHA de 40 y hora de GitHub) y su
   línea `A9:` (`docs/equipo/00-normas-siempre.md`). Un error propio se cuenta, no se calla.
6. **Aceptación → dónde se ve** (A8): una fila por línea de la aceptación, copiada literal. «Lo
   comprobé» no es un sitio; una fila sin sitio es `NO HECHO` y el ticket se parte (A18).
7. **Destino.** Si la aceptación es de producto: yaqu.app (o staging con el turno), midiendo el ESTADO
   después de pulsar, no una captura (A6). Si no aplica, se escribe «no aplica» y por qué.
8. **Después de empujar:** los checks obligatorios de TU último push (A10: «Empujar no es entregar»)
   y la regla 42: el ticket no se cierra con la rama sin mergear. El compare se COPIA de la salida de
   `git push` o de `npm run ramas:sin-mergear`; no se construye con el número del ticket.

## Frases que delatan un atajo — aviso, no bloqueo
Si te ves escribiendo una de estas, pon la prueba al lado o quítala: «lo dejo para luego»,
«preexistente», «no tiene que ver con mi cambio», «debería funcionar», «en teoría», «verde» sin
«N de N», «comprobado» sin el comando.

## El parte — va en el informe de entrega
```
PARTE DE VERIFICACIÓN · <hora de GitHub> · origin/main <sha40> · <rama> @ <sha40>
Build ......... OK | ROJO (código <n>)
Tests ......... <pasan>/<total> · ficheros: <lista> · saltados: <n y motivo>
guards:entrada  OK | ROJO (<n guards>, <n tests>)
Diff .......... <n> ficheros · fuera de carril: ninguno | <cuáles>
Registro ...... ancla OK · A9: comprobación | aviso | sin fallo
Aceptación .... <k> de <m> filas con sitio · NO HECHO: <cuáles → a quién>
Destino ....... VERIFICADO | FALLIDO | NO HECHO (<por qué, quién puede>) | NO APLICA
Checks del push verdes | rojos | sin mirar
Contexto ...... <cifra medida> (A19)
Siguiente paso permitido: <uno, concreto>
```
«Destino: NO HECHO» junto a un verde local es un parte honrado. «Hecho» sin la fila de destino, no.

---
Origen: Adaptado de ECC (github.com/affaan-m/ECC), MIT © 2026 Affaan Mustafa — ECC:skills/verification-loop/SKILL.md (fases y «target acceptance») · ECC:skills/loop-design-check/SKILL.md (criterio más frontera) · ECC:skills/delivery-gate/SKILL.md (frases de atajo como aviso, sin su hook)
